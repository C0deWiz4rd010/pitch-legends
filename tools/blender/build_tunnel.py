"""
The title picture: the players' tunnel two minutes before kick-off, rendered with Cycles on the processor.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_tunnel.py -- <out dir> <format>
        [scale=1] [samples=256] [layers=back,front,club,floor,probe] [dummies]

Formats: wide (1920x1080), phone (844x390 at 2x), upright (390x844 at 2x). Live players stand between two pictures:
    <format>-back    the place without players, club colours left neutral
    <format>-front   what stands in front of them, with alpha
    <format>-club    how much of every pixel belongs to the club colour: multiply the picture by it (front-club likewise)
    <format>-floor   red and blue: share of each floodlight, which a shadow takes away; green: how smooth and wet the floor is
    <format>-probe.hdr  the light around the players without the floodlights, as an environment map
    <format>.json    camera, floodlights and places, in the game's axes (x right, y up, z towards the viewer)

Everything is modelled and painted here; nothing is loaded. Measures are metres in Blender's axes: the wall with the mouth stands
on y = 0, the hall with the viewer lies in front of it (y < 0), the pitch behind it. Meshes carry world coordinates, so that a
painted texture needs no unwrapping. Haze, glare and the tone curve are added afterwards on the linear picture.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
import mathutils
import numpy as np
import OpenImageIO as oiio

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(ARGS[0] if ARGS else 'tunnel')
FORMAT = ARGS[1] if len(ARGS) > 1 else 'wide'
OPTIONS = dict(arg.split('=', 1) if '=' in arg else (arg, '1') for arg in ARGS[2:])
SCALE, SAMPLES = float(OPTIONS.get('scale', 1)), int(OPTIONS.get('samples', 256))
LAYERS = OPTIONS.get('layers', 'back,front,club,floor,probe').split(',')

# position, yaw to the right in degrees, and the picture's edges as tangents seen from the camera (the horizon is 0).
FORMATS = {
    'wide': dict(size=(1920, 1080), at=(-1.60, -10.0, 1.50), yaw=4.0, half=.4880, top=.283, outside=12.0),
    'phone': dict(size=(1688, 780), at=(-1.60, -10.0, 1.50), yaw=4.0, half=.5000, top=.245, outside=12.0),
    'upright': dict(size=(780, 1688), at=(-.15, -9.20, 1.62), yaw=1.5, half=.2450, top=.369, outside=1.5),
}
VIEW = FORMATS[FORMAT]
WIDTH, HEIGHT = VIEW['size']
BOTTOM = VIEW['top'] - 2 * VIEW['half'] * HEIGHT / WIDTH

# Two masts behind the far stand shine through the mouth: direction towards them and strength. The first one lays one long wedge
# of light from the pitch to the viewer, and everybody's shadow into it; the second only softens it.
FLOODS = [(np.array(d) / np.linalg.norm(d), power) for d, power in (((.15, 1, .36), 2.3), ((-.34, 1, .41), .8))]
FLOOD_COLOR = (.80, .91, 1.0)
WARM = (1.0, .69, .38)
# The sign lamps on the left, as far as they reach the players' faces.
KEY = np.array([-.62, -.62, .48])
MOUTH, SPRING, RISE, DEPTH = 1.85, 2.35, 1.0, 2.6
WALL_LEFT, WALL_RIGHT, CEILING = -9.0, 3.1, 5.2 if FORMAT == 'upright' else 4.6
RNG = np.random.default_rng(1923)


def srgb(text):
    c = np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- painted textures
def noise(shape, cells, rng=RNG):
    """Smooth value noise from 0 to 1 with so many cells down and across."""
    grid = rng.random((cells[0] + 2, cells[1] + 2))
    y, x = np.linspace(0, cells[0], shape[0]), np.linspace(0, cells[1], shape[1])
    iy, ix = y.astype(int), x.astype(int)
    ty, tx = smooth(0, 1, y - iy)[:, None], smooth(0, 1, x - ix)[None]
    a, b = grid[iy][:, ix], grid[iy][:, ix + 1]
    c, d = grid[iy + 1][:, ix], grid[iy + 1][:, ix + 1]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(shape, cells, octaves=4):
    total = sum(noise(shape, (cells[0] << i, cells[1] << i)) / 2 ** i for i in range(octaves))
    return total / sum(1 / 2 ** i for i in range(octaves))


class Painting:
    """A wall or floor to paint on: u to the right, v up, both in metres; `h` is the relief, `r` the roughness."""

    def __init__(self, lo, hi, density, color, roughness):
        self.lo, self.hi = lo, hi
        self.shape = (int((hi[1] - lo[1]) * density), int((hi[0] - lo[0]) * density))
        self.v, self.u = np.meshgrid(np.linspace(lo[1], hi[1], self.shape[0]), np.linspace(lo[0], hi[0], self.shape[1]), indexing='ij')
        self.rgb = np.ones(self.shape + (3,)) * color
        self.r = np.full(self.shape, float(roughness))
        self.h = np.zeros(self.shape)

    def over(self, color, mask, roughness=None):
        self.rgb += (np.array(color) - self.rgb) * mask[..., None]
        if roughness is not None:
            self.r += (roughness - self.r) * mask

    def line(self, a, b, width, color, strength, ends=.3):
        """A scuff or a strip: soft at the ends, uneven along the way."""
        d = np.array(b, float) - a
        length = np.linalg.norm(d)
        d /= length
        s = (self.u - a[0]) * d[0] + (self.v - a[1]) * d[1]
        t = np.abs((self.u - a[0]) * -d[1] + (self.v - a[1]) * d[0])
        mask = smooth(width, width * .35, t) * smooth(0, length * ends, s) * smooth(length, length * (1 - ends), s)
        self.over(color, mask * strength * (.4 + .6 * noise(self.shape, (40, 60))))

    def ball_print(self, at, radius, strength):
        """What a wet ball leaves behind: dirt inside the panels, clean seams."""
        x, y = (self.u - at[0]) / radius, (self.v - at[1]) / radius
        rr = np.hypot(x, y)
        near = [np.hypot(x - q * math.cos(a), y - q * math.sin(a)) for q, a in
                [(0, 0)] + [(.62, i * math.tau / 5 + .3) for i in range(5)] + [(1.05, i * math.tau / 10) for i in range(10)]]
        first, second = np.partition(np.array(near), 1, axis=0)[:2]
        mask = smooth(1, .82, rr) * smooth(.02, .09, second - first) * (.45 + .55 * fbm(self.shape, (40, 50), 2))
        self.over((.16, .13, .09), mask * strength)

    def images(self, name):
        pixels = np.ones(self.shape + (4,), np.float32)
        pixels[..., :3] = np.clip(self.rgb, 0, 1)
        color = bpy.data.images.new(name, self.shape[1], self.shape[0], float_buffer=True)
        color.colorspace_settings.name = 'Linear Rec.709'
        color.pixels.foreach_set(pixels.ravel())
        pixels[..., 0], pixels[..., 1], pixels[..., 2] = self.r, self.h, 0
        data = bpy.data.images.new(name + '-data', self.shape[1], self.shape[0], float_buffer=True)
        data.colorspace_settings.name = 'Non-Color'
        data.pixels.foreach_set(pixels.ravel())
        return color, data


CREAM = srgb('#f2ead8')
CONCRETE = (.30, .28, .25)


def paint_wall():
    """Cream over old concrete: rolled by hand, kicked at, knocked about near the floor, calm where the menu is written."""
    wall = Painting((WALL_LEFT, 0), (WALL_RIGHT + .1, CEILING), 190, CREAM, .62)
    broad, fine = fbm(wall.shape, (5, 12)), fbm(wall.shape, (60, 150), 3)
    wall.rgb *= (.94 + .10 * broad + .03 * fine)[..., None]
    # Damp from the floor and dust under the pipes.
    wall.over((.42, .36, .27), .42 * smooth(.75, 0, wall.v + .35 * (broad - .5)))
    wall.over((.45, .40, .32), .22 * smooth(4.0, 4.5, wall.v + .3 * (broad - .5)))
    for _ in range(26):
        x, z = RNG.uniform(-6.5, 3), RNG.uniform(.62, 1.0)
        a = RNG.normal(0, .25)
        length = RNG.uniform(.08, .45)
        wall.line((x, z), (x + length * math.cos(a), z + length * math.sin(a)), RNG.uniform(.004, .014), (.10, .09, .08), RNG.uniform(.2, .6))
    # A goal drawn in charcoal, and where the ball went instead. Low on the wall, the menu stands above it.
    chalk = (.13, .14, .15)
    for a, b in [((-2.98, .46), (-2.98, .66)), ((-2.98, .66), (-2.64, .67)), ((-2.64, .67), (-2.65, .46))] if FORMAT == 'wide' else []:
        for _ in range(2):
            j = RNG.normal(0, .005, 4)
            wall.line((a[0] + j[0], a[1] - .03 + j[1]), (b[0] + j[2], b[1] + .03 + j[3]), .010, chalk, 1.3, .04)
        for at, strength in [((-3.14, .55), .16), ((-2.50, .62), .14)]:
            wall.ball_print(at, .068, strength)
    # Chips: concrete shows at the edge of the mouth, along the foot and here and there.
    edge = np.abs(np.abs(wall.u) - MOUTH - .18) + np.where(wall.v > SPRING, 1, 0)
    likely = .30 * smooth(.5, 0, wall.v) + .09 * smooth(.28, 0, edge)
    chips = smooth(.02, .05, likely + fbm(wall.shape, (26, 68), 4) - .86 - .2 * smooth(.9, 1.3, wall.v) * smooth(.1, .3, edge))
    wall.over(CONCRETE, chips, .9)
    wall.h = .0035 * (1 - chips) + .0011 * fine + .002 * broad
    return wall


FLOOR = srgb('#a06a50')
SPOTS = [(-1.41, -3.6), (-.15, -2.6), (.62, -3.9), (1.00, -2.60), (.05, -.9)]


def paint_floor():
    """Worn red floor paint and a walked-in path to the light; damp from boots, with a few small puddles beside the way."""
    floor = Painting((WALL_LEFT, -11), (WALL_RIGHT + .1, .05), 130, FLOOR, .42)
    broad, fine = fbm(floor.shape, (8, 9)), fbm(floor.shape, (90, 100), 3)
    path = smooth(1.7, .3, np.abs(floor.u + .12 * floor.v))
    floor.rgb *= (.80 + .30 * broad + .12 * fine)[..., None]
    floor.over((.34, .24, .17), .34 * path * smooth(.30, .80, fine * .4 + broad * .6))
    floor.r += .16 * (fine - .5) + .10 * (broad - .5)
    for _ in range(60):
        x, y, a = RNG.uniform(-5, 3), RNG.uniform(-6, -.2), RNG.normal(1.5, .7)
        length = RNG.uniform(.05, .35)
        floor.line((x, y), (x + length * math.cos(a), y + length * math.sin(a)), RNG.uniform(.004, .012), (.05, .05, .05), RNG.uniform(.25, .6))
    # A small cross of tape for everybody, so that the line-up looks as if nobody had to think about it.
    for x, y in SPOTS:
        for a in (.75, -.85):
            c, s = .10 * math.cos(a), .10 * math.sin(a)
            floor.over((.80, .78, .68), .9 * smooth(.021, .016, np.abs((floor.u - x) * -s + (floor.v - y) * c) / .10) * smooth(.105, .10, np.abs((floor.u - x) * c + (floor.v - y) * s) / .10))
    wet = np.zeros(floor.shape)
    for x, y, w, d in [(1.75, -3.6, .45, .18)]:
        wet = np.maximum(wet, 1 - np.hypot((floor.u - x) / w, (floor.v - y) / d))
    puddle = smooth(-.02, .14, wet + .5 * (fbm(floor.shape, (14, 16), 4) - .60))
    damp = np.maximum(smooth(-.45, .1, wet + .5 * (broad - .5)) * .7, .45 * smooth(2.0, .4, np.abs(floor.u + .16 * floor.v)))
    floor.rgb *= (1 - .24 * damp - .22 * puddle)[..., None]
    # Never a mirror: what the floor shows melts away from the threshold to the viewer.
    floor.r = np.maximum(.27, floor.r * (1 - .25 * damp)) * (1 - puddle) + .09 * puddle
    floor.h = (.0022 * fine + .0012 * broad) * (1 - puddle)
    return floor


# ---------------------------------------------------------------- materials
CLUB_NODES = []


class Nodes:
    """Just enough of a shader graph to write one line per step."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()

    def add(self, kind, inputs=None, **props):
        node = self.tree.nodes.new('ShaderNode' + kind)
        for key, value in props.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            socket = node.inputs[key]
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, socket)
            else:
                socket.default_value = value
        return node

    def finish(self, shader):
        self.add('OutputMaterial', {'Surface': shader})
        return self.material


def rgba(color):
    return (*color[:3], 1)


def plain(name, color, roughness=.55, metallic=0, wear=.12, scale=9, emission=0, bump=.0, club=False, coat=0):
    """One colour with a little unevenness; `club` leaves the hue to the club and keeps only light and dark."""
    g = Nodes(name)
    place = g.add('TexCoord').outputs['Object']
    grain = g.add('TexNoise', {'Vector': place, 'Scale': scale, 'Detail': 4}).outputs['Fac']
    shade = g.add('MapRange', {'Value': grain, 'From Min': .3, 'From Max': .7, 'To Min': 1 - wear, 'To Max': 1}).outputs['Result']
    base = g.add('RGB')
    base.outputs[0].default_value = rgba(color)
    if club:
        CLUB_NODES.append(base)
    tint = g.add('VectorMath', {0: base.outputs[0], 1: shade}, operation='MULTIPLY').outputs[0]
    inputs = {'Base Color': tint, 'Roughness': roughness, 'Metallic': metallic, 'Coat Weight': coat}
    if emission:
        inputs.update({'Emission Color': tint, 'Emission Strength': emission})
    if bump:
        inputs['Normal'] = g.add('Bump', {'Height': grain, 'Distance': bump, 'Strength': 1}).outputs[0]
    return g.finish(g.add('BsdfPrincipled', inputs).outputs[0])


def glow(name, color, strength):
    g = Nodes(name)
    return g.finish(g.add('Emission', {'Color': rgba(color), 'Strength': strength}).outputs[0])


def painted(name, painting, axes, shine=.5):
    """The painting on a plane: `axes` names the world axes that are u and v."""
    color, data = painting.images(name)
    g = Nodes(name)
    place = g.add('SeparateXYZ', {0: g.add('TexCoord').outputs['Object']})
    uv = [g.add('MapRange', {'Value': place.outputs[axis], 'From Min': painting.lo[i], 'From Max': painting.hi[i]}).outputs[0] for i, axis in enumerate(axes)]
    at = g.add('CombineXYZ', {0: uv[0], 1: uv[1]}).outputs[0]
    picture = g.add('TexImage', {'Vector': at}, image=color, extension='EXTEND').outputs['Color']
    values = g.add('SeparateColor', {0: g.add('TexImage', {'Vector': at}, image=data, extension='EXTEND').outputs['Color']})
    bump = g.add('Bump', {'Height': values.outputs[1], 'Distance': 1, 'Strength': .8}).outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': picture, 'Roughness': values.outputs[0], 'Specular IOR Level': shine, 'Normal': bump}).outputs[0])


def brick(name, color):
    """Painted brick on a surface with its own uv in metres."""
    g = Nodes(name)
    uv = g.add('UVMap').outputs[0]
    stones = g.add('TexBrick', {'Vector': uv, 'Color1': rgba(color), 'Color2': rgba([c * .88 for c in color]), 'Mortar': rgba([c * .62 for c in color]),
                                'Scale': 1, 'Mortar Size': .009, 'Mortar Smooth': .6, 'Brick Width': .29, 'Row Height': .095})
    grain = g.add('TexNoise', {'Vector': uv, 'Scale': 14, 'Detail': 5}).outputs['Fac']
    dirt = g.add('MapRange', {'Value': grain, 'From Min': .3, 'From Max': .75, 'To Min': .78, 'To Max': 1}).outputs[0]
    tint = g.add('VectorMath', {0: stones.outputs[0], 1: dirt}, operation='MULTIPLY').outputs[0]
    height = g.add('Math', {0: g.add('Math', {0: stones.outputs['Fac'], 1: -.0012}, operation='MULTIPLY').outputs[0], 1: g.add('Math', {0: grain, 1: .003}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': tint, 'Roughness': .5, 'Normal': g.add('Bump', {'Height': height, 'Distance': 1}).outputs[0]}).outputs[0])


def turf():
    g = Nodes('turf')
    place = g.add('TexCoord').outputs['Object']
    y = g.add('SeparateXYZ', {0: place}).outputs[1]
    stripe = g.add('Math', {0: g.add('Math', {0: g.add('Math', {0: y, 1: 5.6}, operation='DIVIDE').outputs[0], 1: 2}, operation='FLOORED_MODULO').outputs[0], 1: 1}, operation='GREATER_THAN').outputs[0]
    blades = g.add('TexNoise', {'Vector': place, 'Scale': 7, 'Detail': 6}).outputs['Fac']
    mown = g.add('Mix', {0: stripe, 6: rgba(srgb('#3a7048')), 7: rgba(srgb('#5d8f50'))}, data_type='RGBA').outputs[2]
    shade = g.add('MapRange', {'Value': blades, 'From Min': .3, 'From Max': .7, 'To Min': .78, 'To Max': 1.1}).outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': g.add('VectorMath', {0: mown, 1: shade}, operation='MULTIPLY').outputs[0], 'Roughness': 1, 'Specular IOR Level': 0}).outputs[0])


def leather(name='leather', shade=1.0):
    g = Nodes(name)
    dark = g.add('Attribute', attribute_name='panel').outputs['Fac']
    grain = g.add('TexNoise', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 22, 'Detail': 4}).outputs['Fac']
    dirt = g.add('MapRange', {'Value': grain, 'From Min': .35, 'From Max': .7, 'To Min': .8, 'To Max': 1}).outputs[0]
    color = g.add('Mix', {0: dark, 6: rgba(np.array(srgb('#f3efe2')) * shade), 7: rgba(np.array(srgb('#16323a')) * shade)}, data_type='RGBA').outputs[2]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': g.add('VectorMath', {0: color, 1: dirt}, operation='MULTIPLY').outputs[0], 'Roughness': .42}).outputs[0])


def shirts():
    """Every spectator brings his own colour."""
    g = Nodes('crowd')
    pick = g.add('ObjectInfo').outputs['Random']
    ramp = g.add('ValToRGB', {0: pick})
    colors = ['#a9a294', '#22313c', '#a5803a', '#857f76', '#7e3f35', '#34506a', '#bdb7a8', '#4b3329', '#5c6b72']
    while len(ramp.color_ramp.elements) < len(colors):
        ramp.color_ramp.elements.new(.5)
    ramp.color_ramp.interpolation = 'CONSTANT'
    for i, (element, color) in enumerate(zip(ramp.color_ramp.elements, colors)):
        element.position, element.color = i / len(colors), rgba(srgb(color))
    return g.finish(g.add('BsdfPrincipled', {'Base Color': ramp.outputs[0], 'Roughness': .8}).outputs[0])


# ---------------------------------------------------------------- shapes
class Shapes:
    """Builds meshes into one collection."""

    def __init__(self, name):
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)

    def mesh(self, name, verts, faces, material, smooth_angle=35, uv=None, bevel=0):
        data = bpy.data.meshes.new(name)
        data.from_pydata([tuple(map(float, p)) for p in verts], [], [tuple(f) for f in faces])
        data.materials.append(material)
        if uv is not None:
            layer = data.uv_layers.new()
            layer.data.foreach_set('uv', np.array([uv[loop.vertex_index] for loop in data.loops], np.float32).ravel())
        if smooth_angle:
            data.polygons.foreach_set('use_smooth', [True] * len(data.polygons))
            data.set_sharp_from_angle(angle=math.radians(smooth_angle))
        item = bpy.data.objects.new(name, data)
        self.collection.objects.link(item)
        if bevel:
            edge = item.modifiers.new('bevel', 'BEVEL')
            edge.width, edge.segments, edge.limit_method = bevel, 3, 'ANGLE'
        return item

    def box(self, name, lo, hi, material, bevel=.008, turn=0, tilt=0):
        """Axis-aligned, then turned about its own middle: `turn` about the upright axis, `tilt` about the line of sight."""
        lo, hi = np.array(lo, float), np.array(hi, float)
        mid = (lo + hi) / 2
        corners = np.array([[(lo, hi)[i >> a & 1][a] for a in range(3)] for i in range(8)]) - mid
        c, s = math.cos(tilt), math.sin(tilt)
        corners = corners @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        c, s = math.cos(turn), math.sin(turn)
        corners = corners @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + mid
        return self.mesh(name, corners, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], material, 35, bevel=min(bevel, .4 * float((hi - lo).min())))

    def grid(self, name, points, material, close_u=False, close_v=False, uv=None, angle=60):
        points = np.asarray(points, float)
        n, m = points.shape[:2]
        faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j)
                 for i in range(n if close_u else n - 1) for j in range(m if close_v else m - 1)]
        return self.mesh(name, points.reshape(-1, 3), faces, material, angle, None if uv is None else np.asarray(uv).reshape(-1, 2))

    def tube(self, name, path, radius, material, sides=12):
        path = np.asarray(path, float)
        radius = np.broadcast_to(radius, len(path))
        ahead = np.gradient(path, axis=0)
        ahead /= np.linalg.norm(ahead, axis=1)[:, None]
        side = np.cross(ahead[0], (0, 0, 1) if abs(ahead[0][2]) < .9 else (1, 0, 0))
        rings = []
        for p, d, r in zip(path, ahead, radius):
            side = side - d * np.dot(side, d)
            side /= np.linalg.norm(side)
            other = np.cross(d, side)
            rings.append([p + r * (side * math.cos(a) + other * math.sin(a)) for a in np.linspace(0, math.tau, sides, endpoint=False)])
        item = self.grid(name, rings, material, close_v=True)
        return item

    def round(self, name, at, radius, material, sides=20):
        t = np.linspace(0, math.pi, sides // 2 + 1)
        return self.lathe(name, [(radius * math.sin(a), -radius * math.cos(a)) for a in t], at, material, sides)

    def lathe(self, name, profile, at, material, sides=40, squash=1.0):
        a = np.linspace(0, math.tau, sides, endpoint=False)
        points = [[(at[0] + r * math.cos(t), at[1] + r * math.sin(t) * squash, at[2] + z) for t in a] for r, z in profile]
        return self.grid(name, points, material, close_v=True, angle=40)

    def ball(self, name, at, radius, turn=0.0, fine=6, material='leather'):
        """A football of twelve pentagons and twenty hexagons, seams pressed in; `panel` marks the dark ones."""
        phi = (1 + 5 ** .5) / 2
        poles = np.array([(0, a, b * phi) for a in (1, -1) for b in (1, -1)])
        poles = np.concatenate([poles, poles[:, [1, 2, 0]], poles[:, [2, 0, 1]]]) / math.hypot(1, phi)
        cube = np.array([(a, b, c) for a in (1, -1) for b in (1, -1) for c in (1, -1)])
        between = np.array([(0, a / phi, b * phi) for a in (1, -1) for b in (1, -1)])
        centres = np.concatenate([cube, between, between[:, [1, 2, 0]], between[:, [2, 0, 1]]]) / math.sqrt(3)
        # The icosahedron above and this dodecahedron are each other's duals only in the same setting.
        centres = centres[:, [1, 0, 2]] if np.sort(centres @ poles.T, 1)[0, -3] < .79 else centres
        spin = np.array(mathutils.Euler((turn, turn * .7, turn * .4)).to_matrix())
        data = bpy.data.meshes.new(name)
        shape = bmesh.new()
        bmesh.ops.create_icosphere(shape, subdivisions=fine, radius=1)
        shape.to_mesh(data)
        shape.free()
        co = np.zeros(len(data.vertices) * 3, np.float32)
        data.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        co /= np.linalg.norm(co, axis=1)[:, None]
        # The face of a truncated icosahedron that a point lies on: pentagons are a little further out than hexagons.
        reach = np.concatenate([co @ (poles @ spin).T / 2.3274, co @ (centres @ spin).T / 2.2673], 1)
        second, first = np.partition(reach, -2, axis=1)[:, -2:].T
        seam = np.exp(-((first - second) / .004) ** 2)
        dark = smooth(-.0012, .0012, reach[:, :12].max(1) - reach[:, 12:].max(1))
        data.vertices.foreach_set('co', (co * (radius * (1 - .03 * seam))[:, None] + np.array(at)).astype(np.float32).ravel())
        data.attributes.new('panel', 'FLOAT', 'POINT').data.foreach_set('value', np.maximum(dark, .55 * seam).astype(np.float32))
        data.materials.append(M[material])
        data.polygons.foreach_set('use_smooth', [True] * len(data.polygons))
        item = bpy.data.objects.new(name, data)
        self.collection.objects.link(item)
        return item


def arch(width, grow=0.0, steps=28):
    """The mouth's outline from the left foot over the crown to the right foot."""
    w, rise = width + grow, RISE + grow
    t = np.linspace(math.pi, 0, steps)
    return np.array([(-w, 0), *[(-w, z) for z in np.linspace(.2, SPRING, 8)], *[(w * math.cos(a), SPRING + rise * math.sin(a)) for a in t[1:-1]], *[(w, z) for z in np.linspace(SPRING, .2, 8)], (w, 0)])


# ---------------------------------------------------------------- the place
M = {}


def materials():
    club = (.80, .80, .80)
    M.update(
        club=plain('club', club, .5, club=True, wear=.22, scale=5), clubCloth=plain('club cloth', club, .85, club=True, wear=.18, scale=30, bump=.002),
        clubGloss=plain('club gloss', club, .3, club=True, wear=.06), clubCrowd=plain('club crowd', club, .8, club=True, wear=.02),
        cream=plain('cream', CREAM, .6, wear=.15), cloth=plain('white cloth', srgb('#f5f2ea'), .85, wear=.06, scale=20, bump=.002),
        concrete=plain('concrete', CONCRETE, .85, wear=.35, scale=4, bump=.004), dark=plain('dark', (.03, .035, .035), .5), rubber=plain('rubber', (.030, .034, .034), .9, wear=.4, scale=30),
        steel=plain('steel', (.42, .43, .42), .32, 1, wear=.25, scale=14), enamel=plain('enamel', srgb('#1f4a4d'), .28, coat=.5, wear=.1), inside=plain('enamel inside', (.9, .86, .78), .4),
        locker=plain('locker', srgb('#7397aa'), .38, .0, wear=.18, scale=6, coat=.2), wood=plain('wood', srgb('#b07a45'), .45, wear=.35, scale=12), brass=plain('brass', (.80, .55, .22), .28, 1, wear=.2),
        yellow=plain('yellow', srgb('#f4b92c'), .38, wear=.1), black=plain('black', (.012, .014, .016), .45), leather=leather(), oldLeather=leather('old leather', .42), skin=plain('skin', srgb('#e2a27c'), .5), red=plain('red', srgb('#c8402c'), .45), blue=plain('blue', srgb('#2f5f8a'), .5), white=plain('white', srgb('#f4f1e8'), .6),
        pipe=plain('pipe', srgb('#b9ad93'), .4, wear=.08, scale=2), stand=plain('stand', (.17, .185, .19), .8), roof=plain('roof', (.06, .075, .085), .6), turf=turf(), crowd=shirts(),
        line=plain('line', (.9, .93, .9), .7, wear=.05), apron=plain('apron', (.20, .19, .18), .7, wear=.3), paper=plain('paper', srgb('#e9dfc4'), .7), photo=plain('photo', srgb('#6f8f6a'), .5),
        bulb=glow('bulb', WARM, 60), lampGlass=glow('lamp glass', WARM, 22), flood=glow('flood', (.86, .94, 1), 150), ceilingLight=glow('ceiling light', (1, .88, .74), 13),
        led=plain('led', CREAM, .5, emission=.35), ledClub=plain('led club', club, .5, club=True, emission=.35), tape=plain('tape', srgb('#f0e7cf'), .6, wear=.1),
    )


def hall(s):
    wall = painted('wall', paint_wall(), (0, 2))
    outline = [*arch(MOUTH), (WALL_RIGHT, 0), (WALL_RIGHT, CEILING), (WALL_LEFT, CEILING), (WALL_LEFT, 0)]
    n = len(outline)
    s.mesh('front wall', [(x, y, z) for y in (0, .3) for x, z in outline], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], wall, 0)
    s.mesh('floor', [(WALL_LEFT, -14, 0), (WALL_RIGHT, -14, 0), (WALL_RIGHT, .02, 0), (WALL_LEFT, .02, 0)], [(0, 1, 2, 3)], painted('floor', paint_floor(), (0, 1), .30), 0)
    s.box('right wall', (WALL_RIGHT, -14, 0), (WALL_RIGHT + .2, .1, CEILING), M['cream'], 0)
    s.box('left wall', (WALL_LEFT - .2, -14, 0), (WALL_LEFT, .1, CEILING), M['cream'], 0)
    s.box('back wall', (WALL_LEFT, -14.2, 0), (WALL_RIGHT, -14, CEILING), M['cream'], 0)
    s.box('ceiling', (WALL_LEFT, -14, CEILING), (WALL_RIGHT + .2, 3.0, CEILING + .3), M['concrete'], 0)
    for y in (-2.6, -5.6, -8.6):
        s.box('beam', (WALL_LEFT, y - .18, CEILING - .32), (WALL_RIGHT, y + .18, CEILING), M['concrete'], .02)
    # The club's stripe runs along the wall, through the mouth and out to the light.
    for x0, x1 in ((WALL_LEFT, -MOUTH - .17), (MOUTH + .17, WALL_RIGHT)):
        s.box('stripe', (x0, -.008, .10), (x1, .01, .34), M['club'], .002)
        s.box('fine stripe', (x0, -.007, .368), (x1, .01, .390), M['club'], .002)
        s.box('skirting', (x0, -.022, 0), (x1, .01, .08), M['dark'], .006)
    s.box('stripe right', (WALL_RIGHT - .008, -14, .10), (WALL_RIGHT + .01, 0, .34), M['club'], .002)
    # Frame of the mouth, with a keystone and the horseshoe that nobody believes in and everybody touches.
    inner, outer = arch(MOUTH), arch(MOUTH, .17)
    outer[0][1] = outer[-1][1] = 0
    ring = [[(p[0], y, p[1]) for p, y in ((a, .02), (a, -.05), (a + (b - a) * .12, -.062), (a + (b - a) * .9, -.062), (b, -.05), (b, .01))] for a, b in zip(inner, outer)]
    s.grid('frame', ring, M['clubGloss'], angle=30)
    s.mesh('keystone', [(x * k, y, z) for y, k in ((-.095, 1), (.0, 1.05)) for x, z in ((-.13, SPRING + RISE - .03), (.13, SPRING + RISE - .03), (.18, SPRING + RISE + .30), (-.18, SPRING + RISE + .30))],
           [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], M['cream'], 0, bevel=.012)
    t = np.linspace(-.35, math.pi + .35, 24)
    s.tube('horseshoe', [(.082 * math.cos(a), -.112, SPRING + RISE + .135 - .09 * math.sin(a)) for a in t], .015, M['brass'], 10)
    # The passage: painted brick below, vault above.
    path = arch(MOUTH, .0, 28)
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    ys = np.linspace(.02, DEPTH, 10)
    s.grid('passage', [[(p[0], y, p[1]) for p in path] for y in ys], brick('brick', CREAM), uv=[[(y, w) for w in way] for y in ys], angle=60)
    for side in (-1, 1):
        x = side * (MOUTH - .006)
        s.box('passage stripe', (min(x, x - side * .01), .02, .10), (max(x, x - side * .01), DEPTH, .34), M['club'], .002)
        for y in (.75, 1.85):
            bulkhead(s, (side * MOUTH, y, 2.02), side)
    s.box('mat', (-MOUTH + .12, -.35, .0), (MOUTH - .12, DEPTH + .1, .014), M['rubber'], .006)
    for x in np.arange(-MOUTH + .2, MOUTH - .12, .085):
        s.box('rib', (x, -.33, .012), (x + .035, DEPTH + .08, .021), M['rubber'], .004)
    s.box('threshold', (-MOUTH, DEPTH + .1, 0), (MOUTH, DEPTH + .22, .025), M['yellow'], .006)
    # The building above the mouth, seen from the pitch: it keeps the evening out of the hall.
    top = [*arch(MOUTH), (12, 0), (12, 9), (-12, 9), (-12, 0)]
    s.mesh('outer wall', [(x, DEPTH, z) for x, z in top], [tuple(range(len(top)))], M['concrete'], 0)


def bulkhead(s, at, side):
    """An oval cage lamp as in every cellar; `side` is the wall it hangs on."""
    a = np.linspace(0, math.tau, 28, endpoint=False)
    out = lambda d: at[0] - side * d
    s.grid('lamp base', [[(out(d), at[1] + .13 * r * math.cos(t), at[2] + .085 * r * math.sin(t)) for t in a] for d, r in ((0, 1.1), (.03, 1.1), (.035, 1.0), (.035, .9))], M['enamel'], close_v=True)
    s.grid('lamp', [[(out(d), at[1] + .13 * r * math.cos(t), at[2] + .085 * r * math.sin(t)) for t in a] for d, r in ((.03, .92), (.06, .86), (.085, .6), (.095, .05))], M['lampGlass'], close_v=True)
    for k in (-.5, 0, .5):
        w = math.sqrt(1 - k * k)
        s.tube('cage', [(out(.035 + .07 * math.sin(t)), at[1] + .14 * k * 1.2, at[2] - .092 * w * math.cos(t)) for t in np.linspace(0, math.pi, 12)], .004, M['enamel'], 6)
    s.tube('cage', [(out(.035 + .07 * math.sin(t)), at[1] - .142 * math.cos(t), at[2]) for t in np.linspace(0, math.pi, 14)], .004, M['enamel'], 6)


def gooseneck(s, x, z, reach=.62, power=1.0):
    """The lamp over a pub sign: here it lights the club's wall."""
    t = np.linspace(0, math.pi * .86, 16)
    r = reach / 2
    path = [(x, -.01, z), (x, -.05, z + .02), *[(x, -.06 - r + r * math.cos(a), z + .06 + .20 * math.sin(a)) for a in t]]
    s.tube('neck', path, .013, M['brass'], 10)
    s.lathe('rose', [(.0, 0), (.055, 0)], (x, -.012, z), M['brass'])
    s.tube('rose', [(x, .0, z), (x, -.02, z)], .05, M['brass'], 20)
    end = np.array(path[-1])
    # The shade leans back to the wall.
    lean = .42
    a = np.linspace(0, math.tau, 40, endpoint=False)
    rings = []
    for radius, down in ((.028, -.03), (.035, .03), (.06, .055), (.135, .11), (.16, .15), (.158, .152), (.132, .114), (.05, .06)):
        rings.append([(x + radius * math.cos(k), end[1] + radius * math.sin(k) * math.cos(lean) + down * math.sin(lean), end[2] + radius * math.sin(k) * math.sin(lean) * 1 - down * math.cos(lean)) for k in a])
    s.grid('shade', rings[:5], M['enamel'], close_v=True, angle=50)
    s.grid('shade inside', rings[5:], M['inside'], close_v=True, angle=50)
    s.round('bulb', (x, end[1] + .12 * math.sin(lean), end[2] - .12 * math.cos(lean)), .042, M['bulb'])
    lamp = bpy.data.lights.new('sign lamp', 'SPOT')
    lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = 120 * power, WARM, 2.3, .9, .05
    item = bpy.data.objects.new('sign lamp', lamp)
    item.location = (x, end[1] + .18 * math.sin(lean), end[2] - .18 * math.cos(lean))
    item.rotation_euler = (lean * 1.15, 0, 0)
    s.collection.objects.link(item)


def things(s):
    """What tells that people live here."""
    # Pipes under the ceiling, and the ball that has been stuck there since the cup run. The plates of the menu hang from the lower one.
    low = {'wide': 4.06, 'phone': 3.78, 'upright': 4.46}[FORMAT]
    for z, r in (low, .05), (low + .15, .035):
        s.tube('pipe', [(x, -.14, z) for x in np.linspace(WALL_LEFT, WALL_RIGHT, 20)], r, M['pipe'], 16)
        for x in np.arange(-8, 3, 1.55):
            s.tube('clamp', [(x, -.14, z), (x + .035, -.14, z)], r + .009, M['steel'], 16)
            s.box('clamp foot', (x, -.13, z - .012), (x + .03, .0, z + .012), M['steel'], .002)
    if FORMAT == 'wide':
        s.ball('stuck ball', (-1.55, -.30, low + .03), .11, .7)
    # High enough for the logo and eight entries between the lamps and the stripe; a flat phone has no room to show them.
    for x in (-5.0, -3.35):
        gooseneck(s, x, {'wide': 3.74, 'phone': 4.12, 'upright': 3.42}[FORMAT], power=1.25 if FORMAT == 'upright' else 1.45)
    if FORMAT == 'upright':
        wet_sign(s, (-2.45, -1.35), .5)
        bunting(s)
        return
    gooseneck(s, 2.52, 3.16 if FORMAT == 'wide' else 2.84, .5, 1.25)
    pier(s)
    lockers(s)
    bench(s)
    wet_sign(s, (-2.45, -1.35), .5)
    bunting(s)


def pier(s):
    """Right of the mouth: the shirt of somebody who is late."""
    s.box('hook rail', (2.16, -.035, 2.24), (2.98, 0, 2.33), M['wood'], .008)
    for x in (2.28, 2.57, 2.86):
        s.tube('hook', [(x, -.03, 2.30), (x, -.09, 2.285), (x, -.115, 2.255), (x, -.10, 2.225), (x, -.07, 2.23)], .008, M['brass'], 8)
    shirt(s, (2.57, -.115, 2.235), M['cloth'], M['clubCloth'])


def shirt(s, hook, body, trim):
    """A football shirt that hangs by its collar: a soft flat tube with folds, two sleeves, a cuff in club colour."""
    x, y, z = hook
    a = np.linspace(0, math.tau, 72, endpoint=False)
    rows = []
    for t in np.linspace(0, 1, 40):
        # Narrow at the collar, out to the shoulders, straight down, a little wider at the hem.
        half = np.interp(t, (0, .03, .10, .20, .34, 1), (.060, .085, .150, .205, .212, .232))
        deep = np.interp(t, (0, .08, .25, 1), (.050, .05, .055, .050))
        fold = smooth(.05, .5, t) * .014
        rows.append([(x + half * math.cos(k) * (1 - .02 * math.sin(3 * t + k)) + .006 * math.sin(t * 6), y - .01 + deep * math.sin(k) * .8 - fold * math.sin(7 * k + 2.5 * t + 1.6 * math.sin(k)),
                      z - .01 - .70 * t - .05 * smooth(.02, .2, t) * abs(math.cos(k)) * (1 - t) - .006 * math.sin(5 * k) * t) for k in a])
    s.grid('shirt', rows, body, close_v=True, angle=180)
    s.grid('collar', [[(x + (.062 + d) * math.cos(k), y - .01 + (.045 + d) * math.sin(k), z + h - .02 * max(0, -math.sin(k))) for k in a] for d, h in ((.0, -.02), (.006, .006), (-.004, .008), (-.006, -.02))], trim, close_v=True, angle=180)
    for side in (-1, 1):
        rings = []
        for t in np.linspace(0, 1, 16):
            px, pz = x + side * (.165 + .115 * t), z - .115 - .21 * t
            rings.append([(px + side * (.074 - .004 * t) * math.cos(k) * .86, y - .012 + (.045 + .006 * math.sin(4 * k + 5 * t)) * math.sin(k), pz + (.074 - .004 * t) * math.cos(k) * .5) for k in a])
        s.grid('sleeve', rings[:13], body, close_v=True, angle=180)
        s.grid('cuff', rings[12:], trim, close_v=True, angle=180)


def lockers(s):
    """Three steel lockers on the right wall. The middle one met a free kick."""
    front, back = WALL_RIGHT - .46, WALL_RIGHT
    for i in range(3):
        y1 = -.12 - i * .46
        y0 = y1 - .445
        s.box('locker', (front + .015, y0, .09), (back, y1, 1.92), M['locker'], .01)
        n, m = 90, 30
        u, v = np.linspace(y0 + .02, y1 - .02, m), np.linspace(.13, 1.88, n)
        bow = np.zeros((n, m))
        if i == 1:
            d = np.hypot(u[None] - (y0 + y1) / 2 + .02, v[:, None] - 1.28)
            bow = .055 * np.exp(-(d / .085) ** 2) - .010 * np.exp(-((d - .14) / .035) ** 2)
        open_ = .16 if i == 2 else 0
        door = [[(front + bow[a, b] - open_ * (y1 - .02 - u[b]), u[b] + .02 * open_, v[a]) for b in range(m)] for a in range(n)]
        s.grid('door', door, M['locker'], angle=40)
        for z in (1.62, 1.66, 1.70, 1.74):
            s.box('slit', (front - .004 - open_ * .2, y0 + .12, z), (front + .004, y1 - .12, z + .012), M['black'], 0)
        s.box('handle', (front - .022, y0 + .055, .98), (front, y0 + .075, 1.12), M['steel'], .004)
        s.box('name plate', (front - .005 - open_ * .2, y0 + .13, 1.48), (front + .003, y1 - .13, 1.55), (M['tape'], M['paper'], M['club'])[i], .001)
    for y in (-.15, -1.45):
        s.box('foot', (front + .04, y - .02, 0), (front + .09, y + .03, .1), M['dark'], .004)
    gnome(s, (WALL_RIGHT - .30, -1.28, 1.92))


def gnome(s, at, size=1.4):
    """Unbeaten since he stands there."""
    x, y, z = at
    before = set(s.collection.objects)
    s.lathe('boots', [(.001, 0), (.055, 0), (.058, .02), (.045, .035)], at, M['dark'])
    s.lathe('coat', [(.045, .03), (.068, .05), (.072, .09), (.060, .135), (.036, .165)], at, M['blue'])
    s.lathe('belt', [(.0725, .083), (.0745, .088), (.0735, .102), (.071, .104)], at, M['black'])
    s.round('face', (x, y, z + .185), .040, M['skin'])
    s.round('beard', (x - .016, y - .014, z + .158), .038, M['white'])
    s.round('nose', (x - .034, y - .026, z + .188), .011, M['red'])
    s.lathe('hat', [(.046, .195), (.047, .204), (.036, .245), (.018, .30), (.004, .345)], at, M['clubGloss'])
    s.ball('ball', (x - .06, y - .045, z + .032), .032, .4)
    grow = mathutils.Matrix.Translation(at) @ mathutils.Matrix.Scale(size, 4) @ mathutils.Matrix.Translation(-mathutils.Vector(at))
    for item in set(s.collection.objects) - before:
        item.data.transform(grow)


BENCH = (1.55, 2.62, -1.95, -1.58, .46)


def bench(s):
    x0, x1, y0, y1, z = BENCH
    for i in range(4):
        d = (y1 - y0) / 4
        s.box('slat', (x0, y0 + i * d + .006, z - .035), (x1, y0 + (i + 1) * d - .006, z), M['wood'], .008)
    for x in (x0 + .12, x1 - .12):
        for y in (y0 + .03, y1 - .03):
            s.tube('leg', [(x, y, 0), (x, y, z - .03)], .018, M['dark'], 10)
        s.tube('foot bar', [(x, y0 + .03, .10), (x, y1 - .03, .10)], .012, M['dark'], 8)
    # Tea that has gone cold, and a pair of boots that waits underneath.
    s.lathe('mug', [(.0, 0), (.036, 0), (.040, .01), (.040, .09), (.036, .09), (.035, .07), (.0, .07)], (x0 + .13, y0 + .15, z), M['clubGloss'])
    s.tube('ear', [(x0 + .09 - .03 * math.sin(a), y0 + .15, z + .045 + .025 * math.cos(a)) for a in np.linspace(0, math.pi, 10)], .005, M['clubGloss'], 8)
    boot(s, (x0 + .32, y0 + .10, 0), .5, M['yellow'])
    boot(s, (x0 + .50, y0 + .16, 0), -.3, M['yellow'])


def boot(s, at, turn, material):
    """Upper, sole and the dark hole a foot belongs into."""
    x, y, z = at
    c, d = math.cos(turn), math.sin(turn)
    round_ = np.linspace(0, math.tau, 24, endpoint=False)
    t = np.linspace(0, 1, 22)
    half = .050 * np.maximum(.1, 1 - np.abs(2 * t - 1) ** 3.2) ** .5 * np.interp(t, (0, .28, .58, 1), (.95, 1.0, .78, .88))
    high = np.interp(t, (0, .06, .3, .5, .66, .8, .96, 1), (.012, .036, .050, .074, .102, .100, .104, .05))

    def put(wide, low, top, out):
        return [[(x + (w * math.cos(a) * c + p * d) * out, y + (w * math.cos(a) * d - p * c) * out, z + low + h * max(0, math.sin(a)) ** .7) for a in round_] for w, h, p in zip(wide, top, .14 * (1 - 2 * t))]
    s.grid('boot', put(half, .016, high, 1), material, close_v=True, angle=80)
    s.grid('boot sole', put(half * 1.06, 0, np.full(22, .020), 1.02), M['black'], close_v=True, angle=80)
    s.lathe('boot mouth', [(0, 0), (.030, 0), (.033, -.02)], (x - .065 * d, y + .065 * c, z + .124), M['black'], 20, 1.2)
    s.tube('boot stripe', [(x + (.052 * u) * c - .01 * d, y + (.052 * u) * d + .01 * c, z + .088 - .07 * abs(u) ** 2.5) for u in np.linspace(-.9, .9, 14)], .006, M['white'], 6)


def wet_sign(s, at, turn):
    """Caution, wet floor. The little man makes the best of it."""
    x, y = at
    c, d = math.cos(turn), math.sin(turn)

    def put(points):
        return [(x + px * c - py * d, y + px * d + py * c, pz) for px, py, pz in points]
    lean, high = .15, .62
    for side in (-1, 1):
        face = [(-.15, side * lean, 0), (.15, side * lean, 0), (.115, side * .012, high), (-.115, side * .012, high)]
        thick = [(px, py + side * .012, pz) for px, py, pz in face]
        s.mesh('sign', put(face + thick), [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], M['yellow'], 0, bevel=.006)

    def on(u, v):
        return put([(u, -lean + (lean - .012) * v / high - .0155, v)])[0]

    def stroke(points, r):
        s.tube('little man', [on(*p) for p in points], r, M['black'], 8)
    s.mesh('triangle', [on(*p) for p in ((-.115, .15), (.115, .15), (0, .0))], [(0, 1, 2)], M['yellow'], 0)
    # Overhead kick: trunk level, one leg up at the ball.
    stroke([(-.055, .30), (.015, .285)], .017)
    stroke([(.015, .285), (.035, .36), (.022, .435)], .0105)
    stroke([(.015, .285), (.065, .300), (.095, .255)], .0105)
    stroke([(-.05, .30), (-.075, .255), (-.055, .21)], .0085)
    s.tube('little head', [on(-.088, .318), on(-.087, .318)], .001, M['black'], 8)
    for (u, v), r in (((-.088, .322), .0235), ((-.002, .468), .018)):
        centre = on(u, v)
        s.round('little dot', centre, r, M['black'])
    stroke([(-.085, .165), (-.04, .175), (0, .165), (.045, .175), (.085, .165)], .007)


def bunting(s):
    """Pennants across the mouth, hung by somebody who had no ladder on the right-hand side."""
    t = np.linspace(0, 1, 60)
    line = lambda k: np.array((-1.98 + 3.98 * k, -.10 - .03 * math.sin(k * 9), 3.36 - .12 * k - .13 * 4 * k * (1 - k)))
    s.tube('string', [line(k) for k in t], .004, M['white'], 6)
    count = 15
    for i in range(count):
        k = (i + .5) / count
        p, half = line(k), .095
        sway = .05 * math.sin(i * 2.3)
        s.grid('pennant', [[(p[0] + half * (1 - a) * b + sway * a * .4, p[1] - .012 * math.sin(a * 3 + i) + .02 * b * math.sin(a * 2 + i * 1.7), p[2] - .20 * a - .01 * abs(b)) for b in np.linspace(-1, 1, 5)] for a in np.linspace(0, 1, 8)],
               M['clubCloth'] if i % 2 else M['cloth'], angle=180)


# ---------------------------------------------------------------- outside
def outside(s):
    ox = VIEW['outside']
    s.box('apron', (-20, DEPTH + .2, -.05), (40, 3.7, .0), M['apron'], 0)
    s.box('turf', (-90 + ox, 3.7, -.05), (90 + ox, 84, .012), M['turf'], 0)
    lines(s, ox)
    goal(s, ox, 78)
    stand(s, ox)


def lines(s, ox):
    def strip(x0, x1, y0, y1):
        s.box('line', (x0 + ox, y0, .008), (x1 + ox, y1, .016), M['line'], 0)
    near, far = 8.0, 78.0
    for y in (near, far, 43):
        strip(-34, 34, y - .06, y + .06)
    for x in (-34, 34):
        strip(x - .07, x + .07, near, far)
    for end, way in ((near, 1), (far, -1)):
        for half, deep in ((20.15, 16.5), (9.16, 5.5)):
            y = end + way * deep
            strip(-half, half, y - .09, y + .09)
            for x in (-half, half):
                strip(x - .07, x + .07, min(end, y), max(end, y))
    a = np.linspace(0, math.tau, 80)
    s.grid('circle', [[(ox + r * math.cos(t), 43 + r * math.sin(t), .016) for t in a] for r in (9.05, 9.3)], M['line'])


def goal(s, ox, y):
    r = .09
    s.tube('goal', [(ox - 3.66, y, 0), (ox - 3.66, y, 2.44), (ox - 3.60, y, 2.47), (ox + 3.60, y, 2.47), (ox + 3.66, y, 2.44), (ox + 3.66, y, 0)], r, M['white'], 10)
    for x in np.linspace(-3.66, 3.66, 25):
        s.tube('net', [(ox + x, y, 2.44), (ox + x, y + 1.0, 2.35), (ox + x, y + 2.0, 0)], .012, M['white'], 4)
    for t in np.linspace(.1, 1, 9):
        s.tube('net', [(ox + x, y + 1.0 + t, 2.35 * (1 - t)) for x in (-3.66, 3.66)], .012, M['white'], 4)


def person(name, arms, material):
    """A spectator, seen from eighty metres: trunk, head and what he does with his arms."""
    s = Shapes('mould')
    s.lathe('trunk', [(.0, 0), (.20, 0), (.19, .30), (.24, .52), (.20, .66), (.07, .72)], (0, 0, 0), material, 10, .62)
    s.round('head', (0, 0, .87), .135, PERSON_SKIN, 10)
    for side, (x, z) in zip((-1, 1), arms):
        s.tube('arm', [(side * .22, 0, .60), (side * (.22 + x * .5), -.05, .60 + z * .5), (side * (.22 + x), -.08, .60 + z)], (.06, .052, .045), material, 7)
    parts = list(s.collection.objects)
    joined = bpy.data.meshes.new(name)
    shape = bmesh.new()
    joined.materials.append(material)
    joined.materials.append(PERSON_SKIN)
    for part in parts:
        start = len(shape.faces)
        shape.from_mesh(part.data)
        shape.faces.ensure_lookup_table()
        for face in shape.faces[start:]:
            face.material_index = int(part.name.startswith('head'))
            face.smooth = True
    shape.to_mesh(joined)
    shape.free()
    for part in parts:
        bpy.data.objects.remove(part)
    bpy.data.collections.remove(s.collection)
    return joined


PERSON_SKIN = None


def stand(s, ox):
    """The far stand, full to the last seat, half of it in the club's colour."""
    global PERSON_SKIN
    g = Nodes('faces')
    ramp = g.add('ValToRGB', {0: g.add('ObjectInfo').outputs['Random']})
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = rgba(srgb('#f0bd98')), rgba(srgb('#6b4229'))
    PERSON_SKIN = g.finish(g.add('BsdfPrincipled', {'Base Color': ramp.outputs[0], 'Roughness': .7}).outputs[0])
    poses = {'calm': ((.08, -.42), (.08, -.42)), 'cheer': ((.14, .48), (.14, .46)), 'one': ((.08, -.40), (.05, .54)), 'clap': ((-.12, -.12), (-.12, -.12))}
    moulds = [(person(name, arms, M['crowd']), person(name + ' club', arms, M['clubCrowd'])) for name, arms in poses.items()]
    y0, rows, wide = 84.5, 14, 52
    for i in range(rows):
        y, z = y0 + i * .95, 1.0 + i * .52
        s.box('row', (ox - wide, y, z - 1.2), (ox + wide, y + 1.0, z), M['stand'], 0)
        for x in np.arange(-wide, wide, .66):
            if abs((x + 200) % 15.5 - .6) < .62:
                continue
            # Supporters stand in blocks.
            fan = RNG.random() < .12 + .44 * smooth(.45, .6, math.sin(x * .16 + 1.2) * .5 + .5)
            item = bpy.data.objects.new('fan', moulds[RNG.choice(4, p=(.34, .30, .18, .18))][int(fan)])
            item.location = (ox + x + RNG.normal(0, .07), y + .35, z + RNG.normal(0, .05))
            item.scale = [RNG.uniform(.98, 1.22)] * 3
            item.rotation_euler = (0, 0, RNG.normal(0, .25))
            s.collection.objects.link(item)
    top = 1.0 + rows * .52
    s.box('back', (ox - wide, y0 + rows * .95, 0), (ox + wide, y0 + rows * .95 + .4, top + 1.3), M['roof'], 0)
    for x in np.arange(-wide, wide, 2.6):
        s.box('pennant pole', (ox + x, y0 + rows * .95 + .1, top + 1.2), (ox + x + .07, y0 + rows * .95 + .17, top + 2.9), M['white'], 0)
        s.grid('small flag', [[(ox + x + .07 + 1.15 * b, y0 + rows * .95 + .13 - .2 * math.sin(b * 5 + x), top + 2.9 - .75 * a - .12 * math.sin(b * 4 + x * 3)) for b in np.linspace(0, 1, 8)] for a in np.linspace(0, 1, 3)], M['club'] if int(round(x / 2.6)) % 2 else M['white'], angle=180)
    for x in np.arange(-wide, wide, 7.0):
        kind = int((x + wide) / 7) % 3
        s.box('board', (ox + x + .05, y0 - 2.4, .0), (ox + x + 6.95, y0 - 2.25, 1.0), (M['roof'], M['led'], M['ledClub'])[kind], 0)
        if kind == 1:
            for k in range(4):
                s.box('board mark', (ox + x + 1 + k * 1.45, y0 - 2.42, .15), (ox + x + 1.7 + k * 1.45, y0 - 2.38, .85), M['club'], 0, tilt=.35)
    for i, x in enumerate(np.linspace(-34, 34, 9)):
        flag(s, (ox + x + RNG.normal(0, 1.5), y0 + 1.5 + 9 * RNG.random(), 0), M['club'] if i % 3 else M['white'], M['white'] if i % 3 else M['club'], RNG.uniform(1.7, 2.7), i)
    # Both masts stand free in the mouth, seen from where the viewer is.
    eye, y = VIEW['at'], y0 + 20
    for side in (-1, 1):
        mast(s, (eye[0] + (y - eye[1]) * (-eye[0] / (DEPTH - eye[1]) + side * MAST), y))


def flag(s, at, main, second, size, seed):
    x, y = at[0], at[1]
    z = 1.9 + (y - 84.5) / .95 * .52
    lean = .35 * math.sin(seed * 2.1)
    s.tube('flag pole', [(x, y, z - .6), (x + lean * 2.4, y, z + 2.2 + size * .5)], .035, M['white'], 6)
    for part, (v0, v1, material) in enumerate(((0, .5, main), (.5, 1, second))):
        s.grid('flag', [[(x + lean * (1.2 + (1 - v) * size * .62) + size * 1.25 * u, y - .35 * math.sin(u * 7 + seed) * u, z + 2.1 - v * size * .72 + .16 * size * math.sin(u * 5 + seed * 1.3) * u) for u in np.linspace(0, 1, 16)] for v in np.linspace(v0, v1, 5)], material, angle=180)


MAST, MAST_HIGH = .078, 13.0


def mast(s, at):
    x, y = at
    high = MAST_HIGH
    for d in (-.45, .45):
        s.tube('mast', [(x + d, y, 0), (x + d * .6, y, high)], .16, M['roof'], 8)
    for z in np.arange(3, high, 2.4):
        s.tube('brace', [(x - .42, y, z), (x + .42, y, z + 1.6)], .06, M['roof'], 6)
    s.box('lamp frame', (x - 2.7, y - .3, high - .4), (x + 2.7, y, high + 2.7), M['roof'], 0)
    for i in range(5):
        for j in range(3):
            s.round('lamp', (x - 2.1 + i * 1.05, y - .42, high + .2 + j * .95), .34, M['flood'])


# ---------------------------------------------------------------- in front of the players
def foreground(s):
    if FORMAT == 'upright':
        parapet(s)
        return
    if FORMAT == 'phone':
        return
    # Kit trunk with two old balls at the right edge, in the shade: it only gives depth.
    x, y = .34, -6.05
    high = .52
    s.box('trunk', (x, y, 0), (x + 1.3, y + .62, high), M['wood'], .02)
    for z in (.02, high - .05):
        s.box('trunk edge', (x - .008, y - .008, z), (x + 1.308, y + .628, z + .03), M['steel'], .004)
    for px in (x, x + .62):
        s.box('trunk edge', (px - .009, y - .009, .02), (px + .03, y + .02, high - .02), M['steel'], .004)
    s.box('trunk stripe', (x + .03, y - .006, .15), (x + 1.28, y + .01, .30), M['club'], .002)
    for px, py, pz, turn in ((.13, .36, .0, .3), (.36, .22, .0, 1.1)):
        s.ball('match ball', (x + px, y + py, high + .108 + pz), .11, turn, 7, 'oldLeather')
    net = [(x + .02 + .18 * k, y + .05 + .1 * math.sin(k * 2), high + .005) for k in range(6)]
    s.tube('net cord', net, .006, M['clubCloth'], 6)


PARAPET_TOP, PARAPET_Y = 1.05, -6.90


def parapet(s):
    """Upright the viewer looks over a painted wall; the menu is written on it."""
    top, y = PARAPET_TOP, PARAPET_Y
    wall = Painting((-1.2, -.2), (1.2, top), 480, CREAM, .6)
    broad, fine = fbm(wall.shape, (4, 6)), fbm(wall.shape, (70, 110), 3)
    wall.rgb *= (.95 + .07 * broad + .025 * fine)[..., None]
    for x, z, length in ((-.50, .88, .1), (.36, .80, .13), (.42, .42, .1), (-.50, .33, .08), (.2, .24, .2)):
        wall.line((x, z), (x + length, z + .02), .004, (.10, .09, .08), .35)
    chips = smooth(.02, .05, .06 * smooth(.10, 0, top - .02 - wall.v) + fbm(wall.shape, (22, 36), 4) - .87)
    wall.over(CONCRETE, chips, .9)
    wall.h = .0012 * (1 - chips) + .0004 * fine + .0008 * broad
    s.box('parapet', (-1.2, y, -.2), (1.2, y + .12, top - .045), painted('parapet', wall, (0, 2)), 0)
    s.box('parapet cap', (-1.2, y - .02, top - .045), (1.2, y + .14, top), M['clubGloss'], .012)
    s.box('parapet stripe', (-1.2, y - .004, .03), (1.2, y + .01, .12), M['club'], 0)
    s.lathe('mug', [(.0, 0), (.034, 0), (.038, .01), (.038, .088), (.034, .088), (.033, .07), (.0, .07)], (-.150, y + .06, top), M['clubGloss'])
    s.tube('ear', [(-.114 + .028 * math.sin(a), y + .06, top + .045 + .024 * math.cos(a)) for a in np.linspace(0, math.pi, 10)], .005, M['clubGloss'], 8)
    s.tube('tape roll', [(.335 + .034 * math.cos(a), y + .06 + .034 * math.sin(a), top + .014) for a in np.linspace(0, math.tau, 40)], .0135, M['tape'], 12)
    s.round('whistle', (.235, y + .055, top + .014), .014, M['brass'])
    s.box('whistle', (.190, y + .048, top + .014), (.235, y + .062, top + .027), M['brass'], .003)


def dummies(s):
    """Stand-ins for the players while the light is tried out."""
    for x, y in SPOTS[:5]:
        s.lathe('dummy', [(.0, 0), (.15, 0), (.11, .5), (.16, .95), (.22, 1.42), (.07, 1.53), (.07, 1.58), (.11, 1.68), (.07, 1.82), (0, 1.84)], (x, y, 0), M['club'], 24, .6)


# ---------------------------------------------------------------- light, camera, render
def sun(name, towards, color, power, angle):
    lamp = bpy.data.lights.new(name, 'SUN')
    lamp.energy, lamp.color, lamp.angle = power, color, math.radians(angle)
    item = bpy.data.objects.new(name, lamp)
    item.rotation_euler = mathutils.Vector(towards).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(item)
    return item


def lighting(s):
    floods = [sun('flood', towards, FLOOD_COLOR, power, 5) for towards, power in FLOODS]
    # The masts at this end: too steep to reach into the hall, they only light the pitch and the far stand.
    sun('masts', (-.35, -.72, .80), (.92, .97, 1.0), 2.2, 3)
    world = bpy.data.worlds.new('dusk')
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    new = lambda kind: tree.nodes.new('ShaderNode' + kind)
    place, split, ramp, back, out = new('TexCoord'), new('SeparateXYZ'), new('ValToRGB'), new('Background'), new('OutputWorld')
    tree.links.new(place.outputs['Generated'], split.inputs[0])
    tree.links.new(split.outputs[2], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], back.inputs[0])
    tree.links.new(back.outputs[0], out.inputs[0])
    stops = [(0, '#f0935a'), (.074, '#ee8a58'), (.088, '#c0667a'), (.106, '#56528c'), (.135, '#1d3470'), (1, '#0a1c40')]
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(.5)
    for element, (at, color) in zip(ramp.color_ramp.elements, stops):
        element.position, element.color = at, rgba(srgb(color))
    back.inputs[1].default_value = .85
    # Long tubes behind the viewer's head light the wall and the faces; they are outside the picture.
    for x0, x1, y in ((-6.5, -2.2, -4.2), (-1.4, 2.6, -4.6), (-5, 1.5, -8)):
        s.box('tube light', (x0, y - .09, 4.18), (x1, y + .09, 4.24), M['ceilingLight'], 0)
    if FORMAT == 'upright':
        # Sign lamps for the menu's wall and for the name over the mouth, outside the picture.
        for name, at, back, power, wide in (('menu lamp', (0, -9.6, 2.9), (0, -2.7, 2.45), 330, 1.15), ('name lamp', (0, -2.4, 5.05), (0, -2.4, .95), 210, 1.5)):
            lamp = bpy.data.lights.new(name, 'SPOT')
            lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = power, (1, .84, .62), wide, 1, .25
            item = bpy.data.objects.new(name, lamp)
            item.location = at
            item.rotation_euler = mathutils.Vector(back).to_track_quat('Z', 'Y').to_euler()
            s.collection.objects.link(item)
    return floods


def camera():
    data = bpy.data.cameras.new('camera')
    data.sensor_fit, data.sensor_width = 'HORIZONTAL', 36
    data.lens = 18 / VIEW['half']
    data.shift_y = (VIEW['top'] + BOTTOM) / 2 / (2 * VIEW['half'])
    data.clip_end = 400
    item = bpy.data.objects.new('camera', data)
    item.location = VIEW['at']
    item.rotation_euler = (math.pi / 2, 0, -math.radians(VIEW['yaw']))
    bpy.context.scene.collection.objects.link(item)
    bpy.context.scene.camera = item
    return item


def settings():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    cycles.device = 'CPU'
    bpy.context.preferences.addons['cycles'].preferences.compute_device_type = 'NONE'
    cycles.samples, cycles.use_adaptive_sampling, cycles.adaptive_threshold = SAMPLES, True, .012
    cycles.use_denoising, cycles.denoiser, cycles.denoising_use_gpu = True, 'OPENIMAGEDENOISE', False
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces = 7, 4, 4
    cycles.sample_clamp_indirect, cycles.caustics_reflective, cycles.caustics_refractive = 6, False, False
    cycles.seed = 4
    scene.render.use_persistent_data = True
    scene.render.use_compositing = scene.render.use_sequencer = False
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode, scene.render.image_settings.color_depth = 'RGBA', '32'
    scene.view_settings.view_transform = 'Raw'
    return scene


TIMES = {}


def render(name, scale=1.0, samples=None):
    """One linear picture as an array, top row first."""
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.resolution_percentage = max(1, round(100 * SCALE * scale))
    scene.cycles.samples = samples or SAMPLES
    path = os.path.join(OUT, 'raw', f'{FORMAT}-{name}.exr')
    scene.render.filepath = path
    begin = time.time()
    # `reuse` only develops the pictures again: the light is rendered already, the grading is not.
    if 'reuse' not in OPTIONS or not os.path.exists(path):
        bpy.ops.render.render(write_still=True)
    TIMES[name] = round(time.time() - begin, 1)
    return load(path)


def load(path):
    source = oiio.ImageInput.open(path)
    pixels = source.read_image(oiio.FLOAT)
    source.close()
    return np.asarray(pixels)


def distances():
    """How far away every pixel is, from rays instead of a pass: one picture of the scene in a depth shader."""
    g = Nodes('distance')
    far = g.add('CameraData').outputs['View Distance']
    override = g.finish(g.add('Emission', {'Color': far}).outputs[0])
    layer = bpy.context.view_layer
    layer.material_override = override
    scene = bpy.context.scene
    world, scene.world = scene.world, None
    bpy.context.scene.cycles.use_denoising = False
    picture = render('distance', 1, 16)[..., 0]
    scene.cycles.use_denoising = True
    layer.material_override, scene.world = None, world
    return picture


# ---------------------------------------------------------------- from light to picture
def resize(image, width, height):
    """Box filter down, bilinear up."""
    source = oiio.ImageBuf(np.ascontiguousarray(image.astype(np.float32)))
    return np.asarray(oiio.ImageBufAlgo.resize(source, filtername='triangle', roi=oiio.ROI(0, width, 0, height, 0, 1, 0, source.nchannels)).get_pixels(oiio.FLOAT)).reshape(height, width, -1)


def blur(image, sigma):
    """Gaussian by a small picture: good enough for glare and much faster."""
    image = image if image.ndim == 3 else image[..., None]
    h, w = image.shape[:2]
    step = max(1, int(sigma / 3))
    small = resize(image, max(2, w // step), max(2, h // step)) if step > 1 else image
    r = sigma / step
    k = np.exp(-.5 * (np.arange(-int(3 * r) - 1, int(3 * r) + 2) / r) ** 2)
    k /= k.sum()
    pad = len(k) // 2
    for axis in (0, 1):
        wide = np.pad(small, [(pad, pad) if a == axis else (0, 0) for a in range(3)], 'edge')
        small = sum(weight * np.take(wide, range(i, i + small.shape[axis]), axis) for i, weight in enumerate(k))
    return resize(small, w, h) if step > 1 else small


def project(point):
    """Pixel of a place in the full picture, 0 to 1 from the left and from the top."""
    a = math.radians(VIEW['yaw'])
    d = np.array(point, float) - VIEW['at']
    ahead, right = d[1] * math.cos(a) + d[0] * math.sin(a), d[0] * math.cos(a) - d[1] * math.sin(a)
    return (right / ahead / VIEW['half'] + 1) / 2, (VIEW['top'] - d[2] / ahead) / (VIEW['top'] - BOTTOM)


def evening(light, depth):
    """The outside steps back: a little out of focus, and the floodlight makes a pool on the grass that runs out to the sides.
    Only scales and blurs, so that it can be laid over the picture and over the club's share of it alike."""
    h, w = light.shape[:2]
    far = (np.where(depth <= 0, 999, depth) > DEPTH - VIEW['at'][1] + 1.2).astype(np.float32)[..., None]
    lens = smooth(40, 92, depth)[..., None] * (depth > 0)[..., None] * far
    for sigma, mask in ((.00062, lens),):
        soft = blur(light * mask, sigma * w) / np.maximum(blur(mask, sigma * w), 1e-3)
        light = light + (soft - light) * mask
    x = np.linspace(-VIEW['half'], VIEW['half'], w)[None]
    y = np.linspace(VIEW['top'], BOTTOM, h)[:, None]
    middle = project((0, DEPTH, 0))[0] * 2 * VIEW['half'] - VIEW['half']
    side = np.exp(-((x - middle) / .105) ** 2)
    grass = smooth(.006, -.010, y)
    pool = (.42 + 1.55 * side * (.72 + .28 * smooth(-.10, -.03, y))) * grass + (.34 + .30 * side) * (1 - grass)
    sky = (depth <= 0)[..., None]
    light = light * np.where(sky, 1, 1 + (pool[..., None] - 1) * far)
    # The wedge on the floor is brightest at the sill, takes the colour of the evening and runs out before the viewer.
    reach = VIEW['at'][2] / np.maximum(-y, .02)
    nearer = smooth(-.3, -5.2, VIEW['at'][1] + reach)[..., None]
    wedge = (light @ np.array((.3, .5, .2)))[..., None]
    wedge = smooth(.16, .55, wedge) * (1 - far) * (np.abs(depth - reach * np.sqrt(1 + x * x + y * y)) < .25)[..., None]
    return light * (1 + (np.array((1.0, .90, .76)) * (.92 - .50 * nearer) - 1) * wedge)


def haze(light, depth):
    """Evening air between here and the far stand, glare of the lamps, their beams, and shafts that the mouth cuts out of them."""
    h, w = light.shape[:2]
    outside_ = (np.where(depth <= 0, 999, depth) > DEPTH - VIEW['at'][1] + .9).astype(np.float32)[..., None]
    sky = (depth <= 0)[..., None]
    x = np.linspace(-VIEW['half'], VIEW['half'], w)[None]
    y = np.linspace(VIEW['top'], BOTTOM, h)[:, None]
    low = smooth(.10, .0, np.abs(y - .045))[..., None]
    air = np.array((.50, .30, .27)) * low + np.array((.12, .17, .30)) * (1 - low)
    veil = np.where(sky, .10, (1 - np.exp(-np.maximum(0, depth - 14) / 150))[..., None])
    out = light + (air - light) * veil
    # Each bank throws three beams down to the grass in front of the mouth; they fade on the way.
    beams = np.zeros((h, w))
    eye = VIEW['at']
    far = 84.5 + 20 - eye[1]
    for side in (-1, 1):
        lx = project((eye[0] + far * (-eye[0] / (DEPTH - eye[1]) + side * MAST), eye[1] + far, 0))[0] * 2 * VIEW['half'] - VIEW['half']
        lz = (MAST_HIGH + 1.2 - eye[2]) / far
        for lean, wide, strength in ((-side * .30, .10, .9), (-side * .75, .085, 1.0), (-side * 1.35, .10, .7), (side * .25, .08, .5)):
            dx, dy = x - lx, lz - y
            reach = np.hypot(dx, dy)
            angle = np.arctan2(dx, np.maximum(dy, 1e-4)) - math.atan(lean)
            beams += strength * np.exp(-(angle / wide) ** 2) * (dy > 0) * np.exp(-reach / .085) * smooth(0, .012, reach)
    out = out + (beams[..., None] * outside_) * np.array((.62, .80, 1.0)) * .36
    bright = np.minimum(np.maximum(0, light - 2.2), 40)
    for sigma, share in ((.0022, .12), (.010, .07), (.045, .060), (.12, .040)):
        out = out + share * blur(bright, sigma * w) * np.array((.9, .97, 1.0))
    # Shafts: the bright opening smeared towards the viewer, away from the point where the floodlight hangs.
    sx, sy = project(np.array(VIEW['at']) + sum(towards * power for towards, power in FLOODS) * 1000)
    small = resize(np.concatenate([np.minimum(light, 3), np.where(depth <= 0, 125, depth)[..., None]], 2), w // 4, h // 4)
    open_ = np.minimum(small[..., :3].mean(2), 1.2) * (small[..., 3] > 11.5) * (small[..., 3] < 400)
    sh, sw = open_.shape
    gy, gx = np.meshgrid((np.arange(sh) + .5) / sh, (np.arange(sw) + .5) / sw, indexing='ij')
    total = np.zeros(open_.shape)
    steps = 48
    for i in range(steps):
        t = i / steps * .62
        ix, iy = ((gx + (sx - gx) * t) * sw).astype(int), ((gy + (sy - gy) * t) * sh).astype(int)
        inside = (ix >= 0) & (ix < sw) & (iy >= 0) & (iy < sh)
        total += np.where(inside, open_[np.clip(iy, 0, sh - 1), np.clip(ix, 0, sw - 1)], 0) * (1 - i / steps)
    shafts = blur(total / steps, 2.2)[..., 0]
    near = smooth(11.8, 8.5, small[..., 3])
    shafts = resize((shafts * (.35 + .65 * near))[..., None], w, h)
    return out + shafts * np.array((.72, .88, 1.0)) * .35


def tone(light, exposure=1.0):
    """Khronos PBR Neutral, the same curve three.js uses for the players."""
    c = np.maximum(0, light[..., :3] * exposure)
    start, desaturation = .8 - .04, .15
    low = c.min(2)
    c = c - np.where(low < .08, low - 6.25 * low * low, .04)[..., None]
    peak = c.max(2)
    d = 1 - start
    squeezed = 1 - d * d / (peak + d - start)
    g = 1 - 1 / (desaturation * (peak - squeezed) + 1)
    high = c * (squeezed / np.maximum(peak, 1e-6))[..., None]
    high = high + (squeezed[..., None] - high) * g[..., None]
    c = np.where((peak < start)[..., None], c, high)
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def save(name, pixels):
    """8 bit; the page packs it."""
    pixels = np.clip(pixels if pixels.ndim == 3 else pixels[..., None], 0, 1)
    # A trace of noise hides the steps in the sky and on the wall.
    if pixels.shape[2] == 3:
        pixels = np.clip(pixels + np.random.default_rng(1).uniform(-.5, .5, pixels.shape) / 255, 0, 1)
    pixels = np.ascontiguousarray((pixels * 255 + .5).astype(np.uint8))
    spec = oiio.ImageSpec(pixels.shape[1], pixels.shape[0], pixels.shape[2], oiio.UINT8)
    out = oiio.ImageOutput.create(name + '.png')
    out.open(os.path.join(OUT, name + '.png'), spec)
    out.write_image(pixels)
    out.close()


EXPOSURE = 1.0


def show(front, visible):
    """Front things always cast their shadows and mirror; only the eye sees them or not."""
    for item in front.collection.objects:
        item.visible_camera = visible


def club(value):
    for node in CLUB_NODES:
        node.outputs[0].default_value = (value, value, value, 1)


def main():
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item)
    begin = time.time()
    scene = settings()
    materials()
    room, lamps, field, front = Shapes('room'), Shapes('lamps'), Shapes('field'), Shapes('front')
    hall(room)
    things(room)
    outside(field)
    foreground(front)
    if 'dummies' in OPTIONS:
        dummies(room)
    floods = lighting(lamps)
    eye = camera()
    TIMES['build'] = round(time.time() - begin, 1)
    club(.80)
    show(front, False)
    depth = None
    if {'back', 'club', 'floor'} & set(LAYERS):
        full = render('back')[..., :3]
        depth = distances()
        plainly = evening(full, depth)
        picture = haze(plainly, depth)
        save(f'{FORMAT}-back', tone(picture, EXPOSURE))
    if 'club' in LAYERS:
        club(0)
        without = evening(render('back-black', 1, max(16, SAMPLES * 2 // 3))[..., :3], depth)
        club(.80)
        save(f'{FORMAT}-club', club_share(plainly, without, picture))
    if 'floor' in LAYERS:
        dull = []
        for i, flood in enumerate(floods):
            flood.hide_render = True
            dull.append(render(f'back-dull-{i}', .5, max(16, SAMPLES // 2))[..., :3])
            flood.hide_render = False
        save(f'{FORMAT}-floor', floor_shares(full, dull, plainly, picture))
    if 'front' in LAYERS:
        show(front, True)
        for other in (room, lamps, field):
            for item in other.collection.objects:
                item.visible_camera = False
        scene.render.film_transparent = True
        near = render('front', 1, max(16, SAMPLES // 2))
        club(0)
        black = render('front-black', 1, max(16, SAMPLES // 3))
        club(.80)
        alpha = near[..., 3]
        solid = near[..., :3] / np.maximum(alpha, 1e-3)[..., None]
        save(f'{FORMAT}-front', np.concatenate([tone(solid, EXPOSURE), alpha[..., None]], 2))
        save(f'{FORMAT}-front-club', club_share(near[..., :3], black[..., :3], near[..., :3]) * smooth(.3, .9, alpha)[..., None])
        scene.render.film_transparent = False
        for other in (room, lamps, field):
            for item in other.collection.objects:
                item.visible_camera = True
        show(front, False)
    if 'probe' in LAYERS:
        probe(scene, eye, floods)
    describe()
    print('TIMES', json.dumps(TIMES))


def club_share(white, black, shown):
    """What the club colour adds to each pixel, as a share of what the picture shows there (haze belongs to nobody)."""
    light = np.array((.3, .5, .2))
    share = np.maximum(0, white - black) @ light / np.maximum(shown @ light, 1e-3)
    return smooth(.04, .10, share)[..., None] * np.clip(share, 0, 1)[..., None]


def floor_shares(full, dull, graded, shown):
    """Red and blue: how much darker a place gets without the one or the other floodlight, as the eye sees it. Green: smoothness."""
    h, w = dull[0].shape[:2]
    light = np.array((.3, .5, .2))
    lit, seen = resize(full, w, h) @ light, resize(shown, w, h) @ light
    gain = np.clip((resize(graded, w, h) @ light) / np.maximum(lit, 1e-3), 0, 1)
    loss = [1 - (1 - np.clip((lit - part @ light) * gain / np.maximum(seen, 1e-3), 0, .80)) ** (1 / 2.2) for part in dull]
    wet = resize(wetness(full.shape)[..., None], w, h)[..., 0]
    return np.stack([loss[0], wet, loss[1]], 2)


def wetness(shape):
    """The painted floor's smoothness as the camera sees it."""
    h, w = shape[:2]
    tx = (np.arange(w) + .5) / w * 2 * VIEW['half'] - VIEW['half']
    tz = VIEW['top'] - (np.arange(h) + .5) / h * (VIEW['top'] - BOTTOM)
    a = math.radians(VIEW['yaw'])
    reach = np.where(tz < -.02, VIEW['at'][2] / np.maximum(-tz, .02), 1e6)[:, None]
    x = VIEW['at'][0] + reach * (tx[None] * math.cos(a) + math.sin(a))
    y = VIEW['at'][1] + reach * (math.cos(a) - tx[None] * math.sin(a))
    data = bpy.data.images['floor-data']
    values = np.zeros(data.size[0] * data.size[1] * 4, np.float32)
    data.pixels.foreach_get(values)
    rough = values.reshape(data.size[1], data.size[0], 4)[..., 0]
    u, v = (x - WALL_LEFT) / (WALL_RIGHT + .1 - WALL_LEFT), (y + 11) / 11.05
    inside = (u >= 0) & (u < 1) & (v >= 0) & (y < 0)
    at = rough[np.clip((v * data.size[1]).astype(int), 0, data.size[1] - 1), np.clip((u * data.size[0]).astype(int), 0, data.size[0] - 1)]
    return np.where(inside, 1 - np.clip(at / .5, 0, 1), 0)


PROBE = (.4, -2.9, 1.25)


def probe(scene, eye, floods):
    """The light around the players, as a sphere they can be lit with; the floodlights are lamps of their own."""
    for flood in floods:
        flood.hide_render = True
    data = bpy.data.cameras.new('probe')
    data.type = 'PANO'
    data.panorama_type = 'EQUIRECTANGULAR'
    data.clip_start = .3
    item = bpy.data.objects.new('probe', data)
    item.location, item.rotation_euler = PROBE, (math.pi / 2, 0, 0)
    scene.collection.objects.link(item)
    scene.camera = item
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 128, 64, 100
    scene.cycles.samples = 1024
    path = os.path.join(OUT, 'raw', f'{FORMAT}-probe.exr')
    scene.render.filepath = path
    begin = time.time()
    bpy.ops.render.render(write_still=True)
    TIMES['probe'] = round(time.time() - begin, 1)
    # Turned by a quarter, so that three.js finds the pitch at -z without an environment rotation.
    pixels = np.ascontiguousarray(np.roll(np.minimum(load(path)[..., :3], 60), -32, 1))
    out = oiio.ImageOutput.create('probe.hdr')
    out.open(os.path.join(OUT, f'{FORMAT}-probe.hdr'), oiio.ImageSpec(128, 64, 3, oiio.FLOAT))
    out.write_image(pixels)
    out.close()
    scene.camera = eye
    for flood in floods:
        flood.hide_render = False


def describe():
    """Camera and light in the game's axes: x right, y up, z towards the viewer."""
    game = lambda p: [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]
    spots = {'bench': {'at': game((2.12, -1.77, 0)), 'seat': BENCH[4]}, 'standing': [game((x, y, 0)) for x, y in SPOTS]}
    with open(os.path.join(OUT, f'{FORMAT}.json'), 'w') as file:
        json.dump({
            'size': [WIDTH, HEIGHT],
            'camera': {'position': game(VIEW['at']), 'yaw': round(-math.radians(VIEW['yaw']), 5),
                       'frustum': {'left': -VIEW['half'], 'right': VIEW['half'], 'top': VIEW['top'], 'bottom': round(BOTTOM, 5)}},
            'toneMapping': 'KhronosNeutral', 'exposure': EXPOSURE,
            'floods': [{'towards': game(towards), 'color': FLOOD_COLOR, 'intensity': power, 'angleDegrees': 5, 'floorChannel': 'rb'[i]} for i, (towards, power) in enumerate(FLOODS)],
            'key': {'towards': game(KEY), 'color': WARM, 'intensity': 1.5, 'note': 'for the players only: shapes the faces, throws no shadow'},
            'environment': {'file': f'{FORMAT}-probe.hdr', 'at': game(PROBE), 'note': 'equirectangular in the axes of three.js, without the floodlight'},
            'mouth': {'half': MOUTH, 'spring': SPRING, 'rise': RISE, 'depth': DEPTH, 'wall': [WALL_LEFT, WALL_RIGHT], 'ceiling': CEILING},
            'floor': 0, 'spots': spots, 'seconds': TIMES,
        }, file, indent=1)


main()
