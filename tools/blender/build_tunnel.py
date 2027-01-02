"""
The title picture: the players' tunnel two minutes before kick-off, rendered with Cycles on the processor.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_tunnel.py -- <out dir> <format>
        [scale=1] [samples=256] [layers=back,coat,front,prize,club,floor,probe,out] [dummies]

Formats: wide (2560x1080 for every window that is wider than high; what is seen in 16:9 are its right three quarters) and upright
(1500x1688; a phone sees the middle, a tablet more). `phone` is the older picture for a phone held sideways. Players stand between two pictures:
    <format>-back    the place without players, club colours left neutral
    <format>-front   what stands in front of them, with alpha (upright only: the others have nothing there)
    wide-coat        the fresh paint the menu is lettered on, alone and with alpha
    <format>-prize   the cup with the board the page letters, alone and cut out, because the page decides where it stands (prize-club likewise)
    <format>-club    how much of every pixel belongs to the club colour: multiply the picture by it (front-club likewise)
    <format>-floor   red and blue: share of each floodlight, which a shadow takes away; green: how smooth and wet the floor is
    <format>-probe.hdr  the light around the players without the floodlights, as an environment map
    <format>-out, -out-club  what somebody sees who steps over the sill, a little wider than the page: the walk through the gate ends there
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
LAYERS = OPTIONS.get('layers', 'back,coat,front,prize,club,floor,probe,out').split(',')

# position, yaw to the right in degrees, and the picture's edges as tangents seen from the camera (the horizon is 0).
FORMATS = {
    # The left quarter is for windows of 21:9 only.
    'wide': dict(size=(2560, 1080), at=(-1.60, -10.0, 1.50), yaw=4.0, left=-.81333, half=.4880, top=.283, outside=7.6, out=dict(size=(1600, 900), half=.566, top=.328)),
    'phone': dict(size=(1688, 780), at=(-1.60, -10.0, 1.50), yaw=4.0, half=.5000, top=.245, outside=7.6),
    'upright': dict(size=(1500, 1688), at=(-.15, -9.20, 1.62), yaw=.6, half=.50385, top=.460, outside=.8, out=dict(size=(920, 900), half=.44, top=.43)),
}


def edges(view):
    """Left, right and lower edge of a picture as tangents; without `left` it is as wide to the left as to the right."""
    left, right = view.get('left', -view['half']), view['half']
    return left, right, view['top'] - (right - left) * view['size'][1] / view['size'][0]


VIEW = FORMATS[FORMAT]
WIDTH, HEIGHT = VIEW['size']
LEFT, RIGHT, BOTTOM = edges(VIEW)


def look_from(view):
    """Camera, projection and grading follow the globals; only the view from the sill changes them for a while."""
    global VIEW, WIDTH, HEIGHT, LEFT, RIGHT, BOTTOM
    VIEW = view
    WIDTH, HEIGHT = view['size']
    LEFT, RIGHT, BOTTOM = edges(view)


# Two masts behind the far stand shine through the mouth: direction towards them and strength. The first one lays one long wedge
# of light from the pitch to the viewer, and everybody's shadow into it; the second is only a breath, so that nobody throws two shadows.
FLOODS = [(np.array(d) / np.linalg.norm(d), power) for d, power in (((.05, 1, .31), 2.6), ((-.30, 1, .36), .45))]
FLOOD_COLOR = (.80, .91, 1.0)
WARM = (1.0, .69, .38)
KEY_LAMP = (-4.4, -6.4, 3.5)
MOUTH, SPRING, RISE, DEPTH = 1.85, 2.35, 1.0, 3.2
# How far the two ribs and the outer frame stand into the passage, and where: three steps into the depth.
RIBS, PORTAL = ((.85, 1.08, .060), (1.90, 2.13, .060)), (2.86, 3.2, .110)
# Where the grass begins, and the place a step behind the sill.
TURF = DEPTH + 1.1
SILL = (0, DEPTH + .35)
# A short pitch: nobody counts the metres, but everybody wants to see the faces on the far stand.
GOAL, STAND = 55.0, 60.5
# The camera on the sill: where the walk through the gate ends.
OUTLOOK = {**dict(size=VIEW['size'], half=VIEW['half'] * 1.16, top=VIEW['top'] * 1.16), **VIEW.get('out', {}), 'at': (*SILL, VIEW['at'][2]),
           'yaw': math.degrees(math.atan2(VIEW['outside'], STAND - SILL[1])), 'outside': VIEW['outside'], 'pool': .20}
# Top of the club's broad stripe along the hall; the explanation of the chosen entry is written on it.
STRIPE = {'wide': .42, 'phone': .50, 'upright': .34}.get(FORMAT, .34)
WALL_LEFT, WALL_RIGHT, CEILING = -9.0, 3.1, 6.0 if FORMAT == 'upright' else 4.6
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
    """A wall or floor to paint on: u to the right, v up, both in metres; `h` is the relief, `r` the roughness, `w` standing water."""

    def __init__(self, lo, hi, density, color, roughness):
        self.lo, self.hi = lo, hi
        self.shape = (int((hi[1] - lo[1]) * density), int((hi[0] - lo[0]) * density))
        self.v, self.u = np.meshgrid(np.linspace(lo[1], hi[1], self.shape[0]), np.linspace(lo[0], hi[0], self.shape[1]), indexing='ij')
        self.rgb = np.ones(self.shape + (3,)) * color
        self.r = np.full(self.shape, float(roughness))
        self.h = np.zeros(self.shape)
        self.w = np.zeros(self.shape)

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
        pixels[..., 0], pixels[..., 1], pixels[..., 2] = self.r, self.h, self.w
        data = bpy.data.images.new(name + '-data', self.shape[1], self.shape[0], float_buffer=True)
        data.colorspace_settings.name = 'Non-Color'
        data.pixels.foreach_set(pixels.ravel())
        return color, data


CREAM = srgb('#f2ead8')
CONCRETE = (.30, .28, .25)


# Where the menu is lettered: left, right, bottom, top in metres on the wall. Somebody gave it a fresh coat first; that coat is a picture of
# its own (layer `coat`), because the list needs more room in a small window than in a large one. The wall below it stays calm.
FRESH = {'wide': (-5.34, -2.14, .56, 2.40), 'phone': (-5.42, -2.05, .64, 2.96)}


def whitewash(wall):
    """A broad roller, two coats, no masking tape: every stroke begins and ends where it liked, and the last one was too wet."""
    x0, x1, z0, z1 = FRESH['wide']
    rng = np.random.default_rng(11)
    wide = .262
    grain, streaks = fbm(wall.shape, (150, 240), 3), fbm(wall.shape, (9, 170), 2)
    cover = np.zeros(wall.shape)
    for coat, (shift, strength) in enumerate(((0, .74), (.13, .58))):
        x = x0 + shift
        while x < x1 - .06:
            low, high = z0 + rng.uniform(-.050, .075), z1 + rng.uniform(-.10, .085)
            lean = rng.normal(0, .006)
            u = (wall.u - x - lean * (wall.v - z0)) / wide
            inside = smooth(-.012, .018, u + .05 * (grain - .5)) * smooth(1.012, .982, u + .05 * (grain - .5))
            # The roller runs dry towards the end: first the grain of the wall shows, then only threads of paint.
            left = np.minimum((wall.v - low) / .17, (high - wall.v) / .26)
            thread = smooth(.0, .55, left + .75 * (grain - .55) + .55 * (streaks - .5))
            ridge = 1 + .10 * (smooth(.10, .0, u) + smooth(.90, 1.0, u))
            cover = np.maximum(cover, 0) + (1 - np.maximum(cover, 0)) * inside * thread * strength * ridge
            x += wide * rng.uniform(.80, .97)
    # Runs below the wet strokes, each with its drop.
    for x, length, half in ((x0 + .52, .115, .0062), (x0 + .60, .055, .0048), (x0 + 1.34, .150, .0070), (x0 + 2.05, .070, .0052), (x0 + 2.71, .125, .0060)):
        end = z0 - .012 - length
        run = smooth(half, half * .55, np.abs(wall.u - x - .004 * np.sin(wall.v * 60))) * smooth(end, end + .004, wall.v) * smooth(z0 + .20, z0 + .08, wall.v)
        drop = smooth(half * 1.75, half * 1.2, np.hypot(wall.u - x - .004 * math.sin(end * 60), (wall.v - end - .006) * .7))
        cover = np.maximum(cover, .92 * np.maximum(run, drop))
    return np.clip(cover, 0, .95)


def coat():
    """The fresh paint alone, for the page to stretch behind its list: nine parts, the edges keep their width."""
    x0, x1, z0, z1 = FRESH['wide']
    sheet = Painting((x0 - .06, z0 - .20), (x1 + .24, z1 + .12), 260, CREAM, .6)
    cover = whitewash(sheet)
    light = .97 + .05 * (fbm(sheet.shape, (4, 60), 3) - .5)
    save(f'{FORMAT}-coat', np.concatenate([np.clip(np.array((1.0, .978, .935)) * light[..., None], 0, 1), cover[..., None]], 2)[::-1])


def paint_wall():
    """Cream over old concrete: rolled by hand, kicked at, knocked about near the floor, calm where the menu is written."""
    wall = Painting((WALL_LEFT, 0), (WALL_RIGHT + .1, CEILING), 190, CREAM, .62)
    broad, fine = fbm(wall.shape, (5, 12)), fbm(wall.shape, (60, 150), 3)
    wall.rgb *= (.78 + .11 * broad + .03 * fine)[..., None]
    # Damp from the floor and dust under the pipes.
    wall.over((.42, .36, .27), .42 * smooth(.75, 0, wall.v + .35 * (broad - .5)))
    wall.over((.45, .40, .32), .22 * smooth(4.0, 4.5, wall.v + .3 * (broad - .5)))
    for _ in range(26):
        x, z = RNG.uniform(-6.5, 3), RNG.uniform(.62, 1.0)
        a = RNG.normal(0, .25)
        length = RNG.uniform(.08, .45)
        wall.line((x, z), (x + length * math.cos(a), z + length * math.sin(a)), RNG.uniform(.004, .014), (.10, .09, .08), RNG.uniform(.2, .6))
    # Chips: concrete shows at the edge of the mouth, along the foot and here and there.
    edge = np.abs(np.abs(wall.u) - MOUTH - .18) + np.where(wall.v > SPRING, 1, 0)
    likely = .30 * smooth(.5, 0, wall.v) + .09 * smooth(.28, 0, edge)
    chips = smooth(.02, .05, likely + fbm(wall.shape, (26, 68), 4) - .86 - .2 * smooth(.9, 1.3, wall.v) * smooth(.1, .3, edge))
    if FORMAT in FRESH:
        x0, x1, z0, z1 = FRESH[FORMAT]
        chips *= 1 - smooth(x0 - .05, x0, wall.u) * smooth(x1 + .05, x1, wall.u) * smooth(z0 - .05, z0, wall.v)
    wall.over(CONCRETE, chips, .9)
    wall.h += .0035 * (1 - chips) + .0011 * fine + .002 * broad
    return wall


FLOOR = srgb('#a06a50')
# Where the men stand, and one place in the middle of the light that is still free: it belongs to whoever looks at the picture.
SPOTS, FREE = [(-1.50, -3.6), (.74, -2.60), (.03, .70), (.98, 1.15)], (-.22, -3.85)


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
    # A cross of tape for the one who is still missing.
    for x, y in (FREE,):
        for a in (.75, -.85):
            c, s = .10 * math.cos(a), .10 * math.sin(a)
            floor.over((.80, .78, .68), .9 * smooth(.021, .016, np.abs((floor.u - x) * -s + (floor.v - y) * c) / .10) * smooth(.105, .10, np.abs((floor.u - x) * c + (floor.v - y) * s) / .10))
    wet = np.zeros(floor.shape)
    for x, y, w, d in [] if FORMAT == 'upright' else [(-2.06, -1.76, .44, .34), (-2.46, -1.62, .26, .18), (-1.78, -1.94, .24, .16)]:
        wet = np.maximum(wet, 1 - np.hypot((floor.u - x) / w, (floor.v - y) / d))
    puddle = smooth(.0, .10, wet + .35 * (fbm(floor.shape, (14, 16), 4) - .60)) * smooth(0, .05, wet)
    damp = np.maximum(smooth(-.45, .1, wet + .5 * (broad - .5)) * .7, .45 * smooth(2.0, .4, np.abs(floor.u + .16 * floor.v)))
    floor.rgb *= (1 - .24 * damp)[..., None]
    # Water round the sign holds the cool light of the gate, more of it on the side that faces it.
    floor.over((.34, .42, .50), puddle * (.10 + .42 * smooth(-2.3, -1.4, floor.u)))
    # Never a mirror: what the floor shows melts away from the threshold to the viewer.
    floor.r = np.maximum(.27, floor.r * (1 - .25 * damp)) * (1 - puddle) + .035 * puddle
    floor.h = (.0022 * fine + .0012 * broad) * (1 - puddle)
    # Water stands in a skin: its rim is a narrow bright bow that catches the light from the gate, its face is a mirror.
    rim = smooth(.02, .30, puddle) * smooth(.98, .55, puddle)
    floor.over((.86, .92, .96), rim * .62)
    floor.h += .0016 * smooth(0, 1, puddle)
    floor.w = puddle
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
    return g.finish(g.add('BsdfPrincipled', {'Base Color': picture, 'Roughness': values.outputs[0], 'Specular IOR Level': shine, 'Normal': bump,
                                                'Coat Weight': values.outputs[2], 'Coat Roughness': .02, 'Coat IOR': 1.9}).outputs[0])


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
    """Mown in bands, worn and wet: fine blades near the threshold, a sheen where the floodlight comes towards the eye."""
    g = Nodes('turf')
    place = g.add('TexCoord').outputs['Object']
    y = g.add('SeparateXYZ', {0: place}).outputs[1]
    math_ = lambda kind, a, b: g.add('Math', {0: a, 1: b}, operation=kind).outputs[0]
    stripe = math_('GREATER_THAN', math_('FLOORED_MODULO', math_('DIVIDE', y, 4.6), 2), 1)
    broad = g.add('TexNoise', {'Vector': place, 'Scale': .55, 'Detail': 5}).outputs['Fac']
    blades = g.add('TexNoise', {'Vector': g.add('VectorMath', {0: place, 1: (46, 9, 1)}, operation='MULTIPLY').outputs[0], 'Scale': 1, 'Detail': 4}).outputs['Fac']
    mown = g.add('Mix', {0: stripe, 6: rgba(srgb('#2f6a3c')), 7: rgba(srgb('#6fa04e'))}, data_type='RGBA').outputs[2]
    worn = g.add('MapRange', {'Value': broad, 'From Min': .35, 'From Max': .68, 'To Min': .74, 'To Max': 1.18}).outputs[0]
    fine = g.add('MapRange', {'Value': blades, 'From Min': .32, 'From Max': .68, 'To Min': .55, 'To Max': 1.25}).outputs[0]
    color = g.add('VectorMath', {0: mown, 1: math_('MULTIPLY', worn, fine)}, operation='MULTIPLY').outputs[0]
    bump = g.add('Bump', {'Height': blades, 'Distance': .02, 'Strength': .7}).outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': .8, 'Specular IOR Level': .02, 'Normal': bump}).outputs[0])


def blade():
    g = Nodes('blade')
    tone_ = g.add('Attribute', attribute_name='tone').outputs['Fac']
    color = g.add('Mix', {0: tone_, 6: rgba(srgb('#2c6a35')), 7: rgba(srgb('#a4c860'))}, data_type='RGBA').outputs[2]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': .8, 'Specular IOR Level': .02}).outputs[0])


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
    colors = ['#efe6d2', '#16232e', '#e0a63a', '#f6f1e4', '#8c3a2e', '#1f3a52', '#e8dfcb', '#33241d', '#46565e']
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
        cream=plain('cream', CREAM, .6, wear=.15), plaster=plain('plaster', srgb('#e9dcc2'), .6, wear=.22, scale=5, bump=.003), cloth=plain('white cloth', srgb('#f5f2ea'), .85, wear=.06, scale=20, bump=.002),
        concrete=plain('concrete', CONCRETE, .85, wear=.35, scale=4, bump=.004), dark=plain('dark', (.03, .035, .035), .5), rubber=plain('rubber', (.088, .092, .094), .82, wear=.3, scale=30),
        steel=plain('steel', (.42, .43, .42), .32, 1, wear=.25, scale=14), enamel=plain('enamel', srgb('#1f4a4d'), .28, coat=.5, wear=.1), inside=plain('enamel inside', (.9, .86, .78), .4),
        locker=plain('locker', srgb('#7397aa'), .38, .0, wear=.18, scale=6, coat=.2), wood=plain('wood', srgb('#b07a45'), .45, wear=.35, scale=12), brass=plain('brass', (.80, .55, .22), .28, 1, wear=.2),
        yellow=plain('yellow', srgb('#f4b92c'), .38, wear=.1), black=plain('black', (.012, .014, .016), .45), leather=leather(), skin=plain('skin', srgb('#e2a27c'), .5), red=plain('red', srgb('#c8402c'), .45), blue=plain('blue', srgb('#2f5f8a'), .5), white=plain('white', srgb('#f4f1e8'), .6),
        pipe=plain('pipe', srgb('#b9ad93'), .4, wear=.08, scale=2), stand=plain('stand', (.17, .185, .19), .8), roof=plain('roof', (.06, .075, .085), .6), mast=plain('mast', (.30, .33, .38), .5), turf=turf(), blade=blade(), crowd=shirts(),
        satin=plain('satin', club, .30, club=True, wear=.05, coat=.3), glaze=plain('glaze', srgb('#f6f2e6'), .22, wear=.05, coat=.6), tea=plain('tea', (.045, .016, .005), .08),
        line=plain('line', (.9, .93, .9), .7, wear=.05), apron=plain('apron', (.20, .19, .18), .7, wear=.3), paper=plain('paper', srgb('#e9dfc4'), .7), photo=plain('photo', srgb('#6f8f6a'), .5),
        pane=glow('pane', (1.0, .72, .42), 1.5), bulb=glow('bulb', WARM, 60), lampGlass=glow('lamp glass', WARM, 15), flood=glow('flood', (.86, .94, 1), 150), ceilingLight=glow('ceiling light', (1, .86, .70), 8.2),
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
        s.box('stripe', (x0, -.008, .10), (x1, .01, STRIPE), M['club'], .002)
        s.box('fine stripe', (x0, -.007, STRIPE + .028), (x1, .01, STRIPE + .050), M['club'], .002)
        s.box('skirting', (x0, -.022, 0), (x1, .01, .08), M['dark'], .006)
    s.box('stripe right', (WALL_RIGHT - .008, -14, .10), (WALL_RIGHT + .01, 0, STRIPE), M['club'], .002)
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
        for y in (.50, 1.50, 2.50):
            bulkhead(s, (side * MOUTH, y, 2.02), side)
    for y0, y1, deep in RIBS:
        rib(s, 'rib', y0, y1, deep, M['plaster'])
    rib(s, 'portal', *PORTAL, M['clubGloss'])
    s.box('mat', (-MOUTH + .12, -.35, .0), (MOUTH - .12, DEPTH + .1, .014), M['rubber'], .006)
    for x in np.arange(-MOUTH + .2, MOUTH - .12, .085):
        s.box('rib', (x, -.33, .012), (x + .035, DEPTH + .08, .021), M['rubber'], .004)
    s.box('threshold', (-MOUTH, DEPTH + .1, 0), (MOUTH, DEPTH + .22, .025), M['yellow'], .006)
    # The building above the mouth, seen from the pitch: it keeps the evening out of the hall.
    top = [*arch(MOUTH, -PORTAL[2]), (12, 0), (12, 9), (-12, 9), (-12, 0)]
    s.mesh('outer wall', [(x, DEPTH, z) for x, z in top], [tuple(range(len(top)))], M['concrete'], 0)


def rib(s, name, y0, y1, deep, material):
    """An arch of plaster under the vault: a step in the depth that catches the light of the gate on its edge."""
    outer, inner = arch(MOUTH, .01), arch(MOUTH, -deep)
    outer[0][1] = outer[-1][1] = inner[0][1] = inner[-1][1] = 0
    soft = .018
    ring = [[(b[0], y0, b[1]), *[(a[0] + (b[0] - a[0]) * k, y, a[1] + (b[1] - a[1]) * k) for k, y in ((soft / deep, y0), (soft / deep * .3, y0 + soft * .3), (0, y0 + soft), (0, y1 - soft), (soft / deep * .3, y1 - soft * .3), (soft / deep, y1))], (b[0], y1, b[1])] for a, b in zip(inner, outer)]
    s.grid(name, ring, material, angle=40)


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


LAMPS = []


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
    lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = 120 * power, WARM, 2.3, .9, .17
    LAMPS.append((x, end[1] + .18 * math.sin(lean), end[2] - .18 * math.cos(lean), power))
    item = bpy.data.objects.new('sign lamp', lamp)
    item.location = (x, end[1] + .18 * math.sin(lean), end[2] - .18 * math.cos(lean))
    item.rotation_euler = (lean * 1.15, 0, 0)
    s.collection.objects.link(item)


def things(s):
    """What tells that people live here."""
    # Pipes under the ceiling, and the ball that has been stuck there since the cup run. The plates of the menu hang from the lower one.
    low = {'wide': 4.06, 'phone': 3.78, 'upright': 5.52}[FORMAT]
    for z, r in (low, .05), (low + .15, .035):
        s.tube('pipe', [(x, -.14, z) for x in np.linspace(WALL_LEFT, WALL_RIGHT, 20)], r, M['pipe'], 16)
        for x in np.arange(-8, 3, 1.55):
            s.tube('clamp', [(x, -.14, z), (x + .035, -.14, z)], r + .009, M['steel'], 16)
            s.box('clamp foot', (x, -.13, z - .012), (x + .03, .0, z + .012), M['steel'], .002)
    if FORMAT == 'wide':
        s.ball('stuck ball', (-1.55, -.30, low + .03), .11, .7)
    # High enough for the logo and eight entries between the lamps and the stripe; a flat phone has no room to show them.
    if FORMAT == 'upright':
        # The name has a lamp of its own, and the wall beside it stays in the dusk.
        gooseneck(s, -1.22, 5.20, .60, 1.9)
        wet_sign(s, (-2.45, -1.35), .5)
        bunting(s)
        # A phone never sees this; a tablet looks past the gate into the corner.
        gooseneck(s, 2.52, 3.16, .5, .9)
        pier(s)
        lockers(s)
        bench(s)
        return
    for x in (-5.0, -3.35):
        gooseneck(s, x, {'wide': 3.74, 'phone': 4.12}[FORMAT], power=1.9)
    if FORMAT == 'wide':
        dressing_room(s, -8.02, -7.04)
        gooseneck(s, -7.53, 3.16, .5, 1.25)
    if FORMAT == 'phone':
        trophy(s, -2.985, -2.050, 2.565, 2.835, 1.3)
    gooseneck(s, 2.52, 3.16 if FORMAT == 'wide' else 2.84, .5, 1.25)
    pier(s)
    lockers(s)
    bench(s)
    wet_sign(s, (-2.45, -1.30) if FORMAT == 'wide' else (-2.20, -1.20), .5)
    bunting(s)


def prize(s):
    """The cup and the board under it, at the place they are lit for; the page cuts them out and puts them where the word stands."""
    if FORMAT == 'wide':
        trophy(s, -2.985, -2.155, 1.80, 2.01, 1.9)
    if FORMAT == 'upright':
        top, y = PARAPET_TOP, PARAPET_Y
        pot(s, (.302, y + .06, top), .80)
        for x in (.219, .385):
            s.tube('cord', [(x, y - .012, top + .004), (x, y - .030, top - .006), (x, y - .032, top - .030)], .0022, M['dark'], 6)
        s.box('cup board', (.179, y - .036, top - .108), (.425, y - .026, top - .024), M['white'], .004)


def dressing_room(s, x0, x1):
    """Where the evening began: a door with a wired window, a plate without a word, and light under it, because somebody is always last."""
    top = 2.16
    for a, b, c, d in ((x0 - .11, x0, 0, top), (x1, x1 + .11, 0, top), (x0 - .13, x1 + .13, top, top + .13)):
        s.box('door frame', (a, -.055, c), (b, .02, d), M['clubGloss'], .010)
    s.box('dressing room door', (x0, -.020, .018), (x1, .02, top), M['locker'], .006)
    s.box('light under it', (x0 + .01, -.016, .0), (x1 - .01, -.002, .018), M['lampGlass'], 0)
    for z0, z1 in ((.16, .92),):
        s.box('door panel', (x0 + .13, -.034, z0), (x1 - .13, -.018, z1), M['locker'], .010)
    mid = (x0 + x1) / 2
    s.box('window frame', (mid - .25, -.036, 1.30), (mid + .25, -.016, 1.90), M['locker'], .010)
    s.box('window', (mid - .21, -.040, 1.34), (mid + .21, -.030, 1.86), M['pane'], 0)
    for x in np.linspace(mid - .21, mid + .21, 8):
        s.tube('wire', [(x, -.043, 1.34), (x, -.043, 1.86)], .0022, M['dark'], 4)
    for z in np.linspace(1.34, 1.86, 9):
        s.tube('wire', [(mid - .21, -.043, z), (mid + .21, -.043, z)], .0022, M['dark'], 4)
    s.box('kick plate', (x0 + .03, -.028, .04), (x1 - .03, -.016, .13), M['brass'], .003)
    s.tube('handle', [(x1 - .10, -.020, 1.06), (x1 - .10, -.075, 1.06), (x1 - .22, -.080, 1.055)], .011, M['brass'], 10)
    # Somebody's scarf on a nail beside it, in two colours.
    nail = x1 + .42
    s.round('nail', (nail, -.03, 1.93), .014, M['brass'])
    for side, length in ((-1, .74), (1, .58)):
        for k in range(6):
            a, b = k / 6, (k + 1) / 6
            s.grid('scarf on a nail', [[(nail + side * (.012 + .055 * min(1, v * 3)) + w * .050, -.045 - .016 * math.sin(v * 9 + w * 2 + side) - .012 * abs(w), 1.945 - v * length - .012 * w * w) for w in np.linspace(-1, 1, 7)] for v in np.linspace(a, b, 5)],
                   M['clubCloth'] if (k + (side > 0)) % 2 else M['cloth'], angle=180)


def pot(s, at, size):
    """The cup of ninety-six. Nobody may dust it."""
    s.lathe('cup', [(r * size, z * size) for r, z in ((0, 0), (.055, 0), (.055, .02), (.02, .035), (.014, .08), (.03, .10), (.062, .14), (.072, .21), (.066, .21), (.05, .14), (0, .11))], at, M['brass'])
    for side in (-1, 1):
        s.tube('ear', [(at[0] + side * (.062 + .035 * math.sin(a)) * size, at[1], at[2] + (.165 + .035 * math.cos(a)) * size) for a in np.linspace(0, math.pi, 12)], .006 * size, M['brass'], 8)
    ribbon(s, (at[0] - .088 * size, at[1] - .012 * size, at[2] + .158 * size), size)


def ribbon(s, knot, size):
    """Tied to the left ear years ago: a knot, two loops and two ends of satin that curl as they fall."""
    x, y, z = knot

    def strip(path, half, twist):
        path = np.asarray(path, float)
        t = np.linspace(0, 1, 40)
        line = np.stack([np.interp(t, np.linspace(0, 1, len(path)), path[:, i]) for i in range(3)], 1)
        for _ in range(4):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        a = twist[0] + twist[1] * t
        side = np.stack([np.cos(a), np.sin(a), .25 * np.sin(a * 1.7)], 1) * half
        s.grid('ribbon', [[(x + p[0] * size + w * d[0] * size, y + p[1] * size + w * d[1] * size, z + p[2] * size + w * d[2] * size) for w in (-1, -.4, .4, 1)] for p, d in zip(line, side)], M['satin'], angle=180)
    strip([(0, -.010, 0), (-.012, -.018, -.035), (.004, -.024, -.075), (-.016, -.022, -.120), (-.006, -.026, -.150)], .0135, (.1, 1.5))
    strip([(.002, -.008, 0), (.020, -.020, -.030), (.026, -.024, -.062), (.040, -.022, -.098)], .0125, (-.3, -1.3))
    strip([(0, -.010, 0), (-.030, -.016, .020), (-.052, -.014, .010), (-.034, -.018, -.010), (0, -.010, 0)], .0110, (1.2, .5))
    strip([(0, -.010, 0), (.026, -.018, .018), (.046, -.018, .004), (.028, -.020, -.010), (0, -.010, 0)], .0110, (1.3, -.5))
    s.round('knot', (x, y - .012 * size, z), .0095 * size, M['satin'], 12)


def mug(s, at, turn=0.0, size=1.0):
    """Enamel, white with a stripe in the club's colour and a dark, chipped rim. The tea has gone cold."""
    x, y, z = at
    put = lambda profile: [(r * size, h * size) for r, h in profile]
    s.lathe('mug', put([(0, .002), (.030, .002), (.0345, .006), (.0375, .014), (.0380, .030)]), at, M['glaze'])
    s.lathe('mug stripe', put([(.0381, .030), (.0384, .032), (.0384, .050), (.0381, .052)]), at, M['clubGloss'])
    s.lathe('mug', put([(.0380, .052), (.0382, .088)]), at, M['glaze'])
    s.lathe('mug rim', put([(.0384, .0865), (.0400, .0885), (.0402, .0910), (.0385, .0925), (.0362, .0915), (.0358, .0885)]), at, M['black'])
    s.lathe('mug inside', put([(.0360, .0890), (.0352, .060)]), at, M['glaze'])
    s.lathe('tea', put([(.0353, .0710), (0, .0710)]), at, M['tea'])
    c, d = math.cos(turn), math.sin(turn)
    a = np.linspace(-.15, math.pi + .15, 18)
    s.tube('mug ear', [(x + c * (.0365 + .0270 * math.sin(k)) * size, y + d * (.0365 + .0270 * math.sin(k)) * size, z + (.0490 + .0255 * math.cos(k)) * size) for k in a], .0052 * size, M['glaze'], 10)


def trophy(s, x0, x1, z0, z1, size):
    """A shelf of its own for what has been won; its front is a white board, the page letters it."""
    s.box('shelf', (x0 - .02, -.24, z1), (x1 + .02, 0, z1 + .035), M['wood'], .008)
    s.box('shelf front', (x0, -.225, z0), (x1, -.195, z1), M['white'], .008)
    for x in (x0 + .10, x1 - .10):
        s.box('bracket', (x - .012, -.19, z0 + .02), (x + .012, 0, z1), M['brass'], .003)
    mid = (x0 + x1) / 2
    pot(s, (mid, -.12, z1 + .035), size)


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
    mug(s, (x0 + .14, y0 + .15, z), 2.7, 1.1)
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
    s.box('apron', (-20, DEPTH + .2, -.05), (40, TURF, .0), M['apron'], 0)
    s.box('turf', (-90 + ox, TURF, -.05), (90 + ox, STAND, .012), M['turf'], 0)
    fringe(s)
    lines(s, ox)
    goal(s, ox, GOAL)
    stand(s, ox)


def fringe(s):
    """Real blades for the first metres of grass, so that it has an edge one can step over."""
    rng = np.random.default_rng(77)
    count = 52000
    y = TURF - .04 + 5.5 * rng.random(count) ** 1.5
    x = rng.uniform(-3.4, 4.6, count) + .12 * (y - TURF)
    high = rng.uniform(.016, .034, count) * (1 + .6 * (rng.random(count) > .985)) * smooth(TURF + 5.6, TURF + 1.8, y)
    a, lean = rng.uniform(0, math.tau, count), rng.uniform(.1, .7, count)
    half = .0032 + .0011 * (y - TURF)
    c, d = np.cos(a), np.sin(a)
    foot, tip = np.stack([x, y, np.full(count, .010)], 1), np.stack([x + d * lean * high, y + c * lean * high, .010 + high], 1)
    side = np.stack([half * np.abs(c).clip(.5), np.zeros(count), np.zeros(count)], 1)
    verts = np.stack([foot - side, foot + side, tip], 1).reshape(-1, 3)
    data = bpy.data.meshes.new('fringe')
    data.from_pydata(verts, [], np.arange(count * 3).reshape(-1, 3))
    data.materials.append(M['blade'])
    shade = np.stack([rng.random(count) * .35, rng.random(count) * .35, .35 + .65 * rng.random(count)], 1).ravel()
    data.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', shade.astype(np.float32))
    s.collection.objects.link(bpy.data.objects.new('fringe', data))


def lines(s, ox):
    def strip(x0, x1, y0, y1):
        s.box('line', (x0 + ox, y0, .008), (x1 + ox, y1, .016), M['line'], 0)
    near, far = 8.0, GOAL
    middle = (near + far) / 2
    for y in (near, far, middle):
        strip(-26, 26, y - .05, y + .05)
    for x in (-26, 26):
        strip(x - .06, x + .06, near, far)
    for end, way in ((near, 1), (far, -1)):
        for half, deep in ((13.5, 10.5), (6.4, 3.8)):
            y = end + way * deep
            strip(-half, half, y - .07, y + .07)
            for x in (-half, half):
                strip(x - .06, x + .06, min(end, y), max(end, y))
    a = np.linspace(0, math.tau, 80)
    s.grid('circle', [[(ox + r * math.cos(t), middle + r * math.sin(t), .016) for t in a] for r in (6.05, 6.25)], M['line'])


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
    poses = {'calm': ((.08, -.42), (.08, -.42)), 'cheer': ((.14, .48), (.14, .46)), 'one': ((.08, -.40), (.05, .54)), 'clap': ((-.12, -.12), (-.12, -.12)), 'scarf': ((.20, .42), (.20, .42))}
    moulds = [(person(name, arms, M['crowd']), person(name + ' club', arms, M['clubCrowd'])) for name, arms in poses.items()]
    y0, rows, wide = STAND, 11, 44
    held = y0 + 3 * .95, y0 + 6.2 * .95
    for i in range(rows):
        y, z = y0 + i * .95, 1.0 + i * .56
        s.box('row', (ox - wide, y, z - 1.2), (ox + wide, y + 1.0, z), M['stand'], 0)
        for x in np.arange(-wide, wide, .70):
            if abs((x + 200) % 15.5 - .6) < .62:
                continue
            # Supporters stand in blocks.
            fan = RNG.random() < .40 + .45 * smooth(.40, .6, math.sin(x * .22 + 1.2) * .5 + .5)
            pose = RNG.choice(5, p=(.20, .34, .18, .12, .16))
            item = bpy.data.objects.new('fan', moulds[pose][int(fan)])
            item.location = (ox + x + RNG.normal(0, .07), y + .35, z + RNG.normal(0, .05))
            grow = RNG.uniform(1.04, 1.32)
            item.scale = [grow] * 3
            item.rotation_euler = (0, 0, RNG.normal(0, .22))
            s.collection.objects.link(item)
            if pose == 4:
                scarf(s, item.location, grow, M['club'] if not fan or RNG.random() < .4 else M['white'], M['white'] if not fan or RNG.random() < .4 else M['club'])
    top = 1.0 + rows * .56
    banner(s, ox)
    s.box('back', (ox - wide, y0 + rows * .95, 0), (ox + wide, y0 + rows * .95 + .4, top + 1.1), M['roof'], 0)
    for x in np.arange(-wide, wide, 2.2):
        s.box('pennant pole', (ox + x, y0 + rows * .95 + .1, top + 1.0), (ox + x + .06, y0 + rows * .95 + .16, top + 2.5), M['white'], 0)
        s.grid('small flag', [[(ox + x + .06 + 1.05 * b, y0 + rows * .95 + .13 - .2 * math.sin(b * 5 + x), top + 2.5 - .68 * a - .12 * math.sin(b * 4 + x * 3)) for b in np.linspace(0, 1, 8)] for a in np.linspace(0, 1, 3)], M['club'] if int(round(x / 2.2)) % 2 else M['white'], angle=180)
    for x in np.arange(-wide - 1.2, wide, 6.0):
        kind = int((x + wide + 1.2) / 6 + .5) % 3
        s.box('board', (ox + x + .05, y0 - 2.0, .0), (ox + x + 5.95, y0 - 1.85, .95), (M['roof'], M['led'], M['ledClub'])[kind], 0)
        if kind == 1:
            for k in range(4):
                s.box('board mark', (ox + x + .8 + k * 1.25, y0 - 2.02, .15), (ox + x + 1.4 + k * 1.25, y0 - 1.98, .80), M['club'], 0, tilt=.35)
    for i, x in enumerate(np.linspace(-27, 27, 13)):
        left, wide = BANNER[:2]
        x += RNG.normal(0, 1.0)
        # Nobody waves in front of the crest: those who stood there have gone to both sides of it.
        if left - 3.6 < x < left + wide + .5:
            x = left - 3.6 - .9 * (i % 3) if x < left + wide / 2 else left + wide + .6 + 1.1 * (i % 3)
        flag(s, (ox + x, y0 + 1.5 + 7 * RNG.random(), 0), M['club'] if i % 3 else M['white'], M['white'] if i % 3 else M['club'], RNG.uniform(1.7, 2.7), i)
    # Both masts stand free in the mouth, seen from where the viewer is.
    for at in MASTS:
        mast(s, at)


def scarf(s, at, size, one, two):
    """Held up with both hands, in blocks of two colours, hanging a little in the middle."""
    x, y, z = at
    for k in range(5):
        u = np.linspace(k / 5, (k + 1) / 5, 3) * 2 - 1
        s.grid('scarf', [[(x + .62 * size * a, y - .14, z + size * (1.04 + .07 * a * a) - .17 * size * b) for a in u] for b in (0, 1)], two if k % 2 else one, angle=180)


# Left edge, width and height of the crest on the far stand.
BANNER = {'wide': (-5.4, 7.6, 3.5), 'phone': (-5.4, 7.6, 3.5), 'upright': (-4.0, 8.0, 3.4)}[FORMAT]


def banner(s, ox):
    """The whole block holds it up: the club's shield on a field of its colour, as wide as a house."""
    left, wide, high = BANNER
    left += ox
    row = lambda v: (STAND + 1.2 + 4.4 * v, 2.55 + 2.75 * v)

    def put(u, v, out=0.0):
        y, z = row(v)
        return (left + wide * u, y - .25 - out - .10 * math.sin(u * 9 + v * 2), z + .07 * math.sin(u * 6.5 + 1) + .05 * math.sin(v * 8 + u * 3))
    sheet_ = lambda name, u0, u1, v0, v1, m, out=0.0: s.grid(name, [[put(u, v, out) for u in np.linspace(u0, u1, 24)] for v in np.linspace(v0, v1, 12)], m, angle=180)
    sheet_('banner', 0, 1, 0, 1, M['clubCloth'])
    for u0, u1 in ((.0, .10), (.90, 1.0)):
        sheet_('banner stripe', u0, u1, 0, 1, M['white'], .03)
    a = np.linspace(0, math.tau, 72, endpoint=False)
    # Shield and ball, cut from bed sheets.
    def shield(t, size):
        x, z = math.sin(t), math.cos(t)
        x, z = np.clip(x * 1.5, -1, 1) * (1 if z > -.1 else 1 - .75 * ((-.1 - z) / .9) ** 1.6), np.clip(z * 1.3, -1.12, .9)
        return x * size, z * size
    def cut(name, outline, m, out):
        points = [put(.5 + px / wide, .5 + pz / high, out) for px, pz in outline]
        middle = np.mean(outline, axis=0)
        s.mesh(name, [put(.5 + middle[0] / wide, .5 + middle[1] / high, out), *points], [(0, 1 + i, 1 + (i + 1) % len(points)) for i in range(len(points))], m, 0)
    cut('banner shield', [shield(t, 1.42) for t in a], M['white'], .08)
    cut('banner shield', [shield(t, 1.20) for t in a], M['clubCloth'], .13)
    cut('banner ball', [(.74 * math.cos(t), .74 * math.sin(t) + .08) for t in a], M['white'], .18)
    five = lambda r, turn, x=0.0, z=0.0: [(x + r * math.cos(k * math.tau / 5 + turn), z + r * math.sin(k * math.tau / 5 + turn) + .08) for k in range(5)]
    cut('banner spot', five(.25, math.pi / 2), M['dark'], .22)
    for k in range(5):
        t = math.pi / 2 + k * math.tau / 5
        cut('banner spot', five(.17, t, .58 * math.cos(t), .58 * math.sin(t)), M['dark'], .22)


def flag(s, at, main, second, size, seed):
    x, y = at[0], at[1]
    z = 1.9 + (y - STAND) / .95 * .56
    lean = .35 * math.sin(seed * 2.1)
    s.tube('flag pole', [(x, y, z - .6), (x + lean * 2.4, y, z + 2.2 + size * .5)], .035, M['white'], 6)
    for part, (v0, v1, material) in enumerate(((0, .5, main), (.5, 1, second))):
        s.grid('flag', [[(x + lean * (1.2 + (1 - v) * size * .62) + size * 1.25 * u, y - .35 * math.sin(u * 7 + seed) * u, z + 2.1 - v * size * .72 + .16 * size * math.sin(u * 5 + seed * 1.3) * u) for u in np.linspace(0, 1, 16)] for v in np.linspace(v0, v1, 5)], material, angle=180)


MAST, MAST_HIGH = .078, 10.2
MASTS = [(VIEW['at'][0] + (STAND + 18 - VIEW['at'][1]) * (-VIEW['at'][0] / (DEPTH - VIEW['at'][1]) + side * MAST), STAND + 18) for side in (-1, 1)]


def mast(s, at):
    x, y = at
    high, k = MAST_HIGH, .78
    for d in (-.45, .45):
        s.tube('mast', [(x + d, y, 0), (x + d * .6, y, high)], .15, M['mast'], 8)
    for z in np.arange(3, high, 2.0):
        s.tube('brace', [(x - .42, y, z), (x + .42, y, z + 1.3)], .06, M['mast'], 6)
    s.box('lamp frame', (x - 2.7 * k, y - .3, high - .4 * k), (x + 2.7 * k, y, high + 2.7 * k), M['roof'], 0)
    for i in range(5):
        for j in range(3):
            s.round('lamp', (x + (-2.1 + i * 1.05) * k, y - .42, high + (.2 + j * .95) * k), .34 * k, M['flood'])


# ---------------------------------------------------------------- in front of the players
def foreground(s):
    if FORMAT == 'upright':
        parapet(s)


PARAPET_TOP, PARAPET_Y = 1.05, -6.90
# The stripe on the parapet, for the explanation of the chosen entry.
PARAPET_STRIPE = .252, .366


def parapet(s):
    """Upright the viewer looks over a painted wall; the menu is written on it."""
    top, y = PARAPET_TOP, PARAPET_Y
    wall = Painting((-1.6, -.2), (1.6, top), 480, CREAM, .6)
    broad, fine = fbm(wall.shape, (4, 6)), fbm(wall.shape, (70, 110), 3)
    wall.rgb = (wall.rgb * .35 + np.array(srgb('#fffaf0')) * .65) * (.95 + .07 * broad + .025 * fine)[..., None]
    for x, z, length in ((-.50, .88, .1), (.36, .80, .13), (.42, .42, .1), (-.50, .20, .08), (.2, .10, .2)):
        wall.line((x, z), (x + length, z + .02), .004, (.10, .09, .08), .35)
    chips = smooth(.02, .05, .06 * smooth(.10, 0, top - .02 - wall.v) + fbm(wall.shape, (22, 36), 4) - .87)
    wall.over(CONCRETE, chips, .9)
    wall.h = .0012 * (1 - chips) + .0004 * fine + .0008 * broad
    s.box('parapet', (-1.6, y, -.2), (1.6, y + .12, top - .045), painted('parapet', wall, (0, 2)), 0)
    s.box('parapet cap', (-1.6, y - .02, top - .045), (1.6, y + .14, top), M['clubGloss'], .012)
    s.box('parapet stripe', (-1.6, y - .004, PARAPET_STRIPE[0]), (1.6, y + .01, PARAPET_STRIPE[1]), M['club'], 0)
    mug(s, (-.168, y + .06, top), .35, 1.08)


def dummies(s):
    """Stand-ins for the players while the light is tried out."""
    for x, y in SPOTS:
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
    # Red over the roof, then violet for a long way: also whoever steps out of the gate still walks into an evening and not into a night.
    stops = [(0, '#f0935a'), (.074, '#ee8a58'), (.090, '#cc6c78'), (.115, '#875d8e'), (.165, '#55528f'), (.25, '#38427f'), (1, '#16264f')]
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(.5)
    for element, (at, color) in zip(ramp.color_ramp.elements, stops):
        element.position, element.color = at, rgba(srgb(color))
    back.inputs[1].default_value = .85
    # Long tubes behind the viewer's head light the wall and the faces; they are outside the picture.
    for x0, x1, y in ((-6.5, -2.2, -4.2), (-1.4, 2.6, -4.6), (-5, 1.5, -8)):
        s.box('tube light', (x0, y - .09, 4.18), (x1, y + .09, 4.24), M['ceilingLight'], 0)
    # What the evening throws through the gate: a cool sheet of light from the sill, over ribs, bricks and floor into the hall.
    spill = bpy.data.lights.new('spill', 'AREA')
    spill.shape, spill.size, spill.size_y, spill.energy, spill.color, spill.spread = 'RECTANGLE', 3.3, 2.7, 80, FLOOD_COLOR, 2.4
    item = bpy.data.objects.new('spill', spill)
    item.location, item.rotation_euler = (0, DEPTH + .7, 1.55), (-math.pi / 2, 0, 0)
    item.visible_camera = item.visible_glossy = False
    s.collection.objects.link(item)
    # The next lamp of the row on the left, out of the picture: it lights the men from where the wall is bright.
    spots = [('key lamp', KEY_LAMP, (.2, -2.4, .9), 150, 1.1)]
    if FORMAT == 'upright':
        spots.append(('menu lamp', (0, -9.6, 2.9), (0, -6.9, .45), 360, 1.15))
    else:
        # The room lies in the dusk, the list does not: a soft cone on the fresh paint and nowhere else.
        x0, x1, z0, z1 = FRESH[FORMAT]
        spots.append(('list lamp', ((x0 + x1) / 2, -5.4, 3.3), ((x0 + x1) / 2, 0, (z0 + z1) / 2 - .05), 250, .80))
    for name, at, goal_, power, wide in spots:
        lamp = bpy.data.lights.new(name, 'SPOT')
        lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = power, (1, .82, .58), wide, 1, .25
        item = bpy.data.objects.new(name, lamp)
        item.location = at
        item.rotation_euler = (mathutils.Vector(at) - mathutils.Vector(goal_)).to_track_quat('Z', 'Y').to_euler()
        s.collection.objects.link(item)
    return floods


def camera():
    data = bpy.data.cameras.new('camera')
    data.sensor_fit, data.sensor_width = 'HORIZONTAL', 36
    data.lens = 36 / (RIGHT - LEFT)
    data.shift_x, data.shift_y = (RIGHT + LEFT) / 2 / (RIGHT - LEFT), (VIEW['top'] + BOTTOM) / 2 / (RIGHT - LEFT)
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


def distances(name='distance'):
    """How far away every pixel is, from rays instead of a pass: one picture of the scene in a depth shader."""
    g = Nodes('distance')
    far = g.add('CameraData').outputs['View Distance']
    override = g.finish(g.add('Emission', {'Color': far}).outputs[0])
    layer = bpy.context.view_layer
    layer.material_override = override
    scene = bpy.context.scene
    world, scene.world = scene.world, None
    bpy.context.scene.cycles.use_denoising = False
    picture = render(name, 1, 16)[..., 0]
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
    return (right / ahead - LEFT) / (RIGHT - LEFT), (VIEW['top'] - d[2] / ahead) / (VIEW['top'] - BOTTOM)


def unit(width):
    """Width the picture would have with the frame its grading was made for; blurs are shares of it."""
    return width / (RIGHT - LEFT) * {'wide': .976, 'phone': 1.0, 'upright': .524}[FORMAT] * (1.16 if VIEW['at'][1] > 0 else 1)


def evening(light, depth):
    """The outside steps back: a little out of focus, and the floodlight makes a pool on the grass that runs out to the sides.
    Only scales and blurs, so that it can be laid over the picture and over the club's share of it alike."""
    h, w = light.shape[:2]
    far = (np.where(depth <= 0, 999, depth) > DEPTH - VIEW['at'][1] + .9).astype(np.float32)[..., None]
    lens = smooth(30, 80, depth)[..., None] * (depth > 0)[..., None] * far
    sigma = .00042 * unit(w)
    light = light + (blur(light * lens, sigma) / np.maximum(blur(lens, sigma), 1e-3) - light) * lens
    x = np.linspace(LEFT, RIGHT, w)[None]
    y = np.linspace(VIEW['top'], BOTTOM, h)[:, None]
    middle = project((VIEW['outside'] * .45, GOAL, 0))[0] * (RIGHT - LEFT) + LEFT
    side = np.exp(-((x - middle) / VIEW.get('pool', .105)) ** 2)
    grass = smooth(.006, -.010, y)
    # The first rows of the stand sit in the light and the last ones under the dark sky.
    rows = 1.42 - .74 * smooth(.0, .085, y)
    pool = (.40 + .66 * side * (.72 + .28 * smooth(-.10, -.03, y))) * grass + (.70 + .42 * side) * rows * (1 - grass)
    sky = (depth <= 0)[..., None]
    light = light * np.where(sky, 1, 1 + (pool[..., None] - 1) * far)
    # The wedge on the floor is brightest at the sill, takes the colour of the evening and runs out before the viewer.
    reach = VIEW['at'][2] / np.maximum(-y, .02)
    nearer = smooth(.6, -5.6, VIEW['at'][1] + reach)[..., None]
    wedge = (light @ np.array((.3, .5, .2)))[..., None]
    wedge = smooth(.16, .55, wedge) * (1 - far) * (np.abs(depth - reach * np.sqrt(1 + x * x + y * y)) < .25)[..., None]
    return light * (1 + (np.array((.94, .97, 1.0)) * (.66 - .30 * nearer) - 1) * wedge)


def haze(light, depth):
    """Evening air between here and the far stand, glare of the lamps, their beams, and shafts that the mouth cuts out of them."""
    h, w = light.shape[:2]
    outside_ = (np.where(depth <= 0, 999, depth) > DEPTH - VIEW['at'][1] + .9).astype(np.float32)[..., None]
    sky = (depth <= 0)[..., None]
    x = np.linspace(LEFT, RIGHT, w)[None]
    y = np.linspace(VIEW['top'], BOTTOM, h)[:, None]
    low = smooth(.10, .0, np.abs(y - .045))[..., None]
    air = np.array((.30, .25, .33)) * low + np.array((.10, .16, .32)) * (1 - low)
    veil = np.where(sky, .10, (1 - np.exp(-np.maximum(0, depth - 20) / 480))[..., None])
    out = light + (air - light) * veil
    # Each bank throws three beams down to the grass in front of the mouth; they fade on the way.
    beams = np.zeros((h, w))
    rays = np.zeros((h, w))
    for side, at in zip((-1, 1), MASTS):
        lx, ly = project((*at, MAST_HIGH + .95))
        lx, lz = lx * (RIGHT - LEFT) + LEFT, VIEW['top'] - ly * (VIEW['top'] - BOTTOM)
        dx, dy = x - lx, lz - y
        reach = np.hypot(dx, dy)
        for lean, wide, strength in ((-side * .30, .10, .9), (-side * .75, .085, 1.0), (-side * 1.35, .10, .7), (side * .25, .08, .5)):
            angle = np.arctan2(dx, np.maximum(dy, 1e-4)) - math.atan(lean)
            beams += strength * np.exp(-(angle / wide) ** 2) * (dy > 0) * np.exp(-reach / .105) * smooth(0, .012, reach)
        # The same light seen through the dust of the hall: thin rays of uneven width round each bank.
        angle = np.arctan2(dx, dy)
        fan = sum(a * (.5 + .5 * np.cos(angle * n + p + side)) ** 3 for a, n, p in ((.5, 9, .4), (.35, 17, 2.1), (.25, 31, 4.0)))
        rays += fan * np.exp(-reach / .17) * smooth(.01, .09, reach)
    out = out + (beams[..., None] * outside_) * np.array((.62, .80, 1.0)) * .40
    bright = np.minimum(np.maximum(0, light - 2.2), 40)
    for sigma, share in ((.0022, .12), (.010, .07), (.045, .065), (.12, .052)):
        out = out + share * blur(bright, sigma * unit(w)) * np.array((.9, .97, 1.0))
    if VIEW['at'][1] > 0:
        return out + (rays[..., None] * .05) * np.array((.70, .86, 1.0))
    # Shafts: the bright opening smeared towards the viewer, away from the point where the floodlight hangs.
    sx, sy = project(np.array(VIEW['at']) + sum(towards * power for towards, power in FLOODS) * 1000)
    small = resize(np.concatenate([np.minimum(light, 3), np.where(depth <= 0, 125, depth)[..., None]], 2), w // 4, h // 4)
    sill = DEPTH - VIEW['at'][1]
    open_ = np.minimum(small[..., :3].mean(2), 1.2) * (small[..., 3] > sill - 1.1) * (small[..., 3] < 400)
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
    near = smooth(sill - .8, sill - 4.6, small[..., 3])
    shafts = resize((shafts * (.45 + .55 * near))[..., None], w, h)
    # The air in the gate itself glows, and the glow runs out into the hall: that is what pulls.
    gate = [project((gx_, 0, gz)) for gx_, gz in ((-MOUTH, 0), (MOUTH, SPRING + RISE))]
    cx, cy = (gate[0][0] + gate[1][0]) / 2, (gate[0][1] + gate[1][1]) / 2
    u, v = (np.linspace(0, 1, w)[None] - cx) / (gate[1][0] - gate[0][0]), (np.linspace(0, 1, h)[:, None] - cy) / (gate[0][1] - gate[1][1])
    halo = np.exp(-(np.hypot(u * 1.15, v) / .78) ** 2)[..., None]
    out = out + shafts * np.array((.70, .87, 1.0)) * .46 + halo * np.array((.030, .044, .062))
    return out + (rays[..., None] * shafts * np.array((.72, .88, 1.0))) * .9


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
    room, lamps, field, front, won = Shapes('room'), Shapes('lamps'), Shapes('field'), Shapes('front'), Shapes('prize')
    hall(room)
    things(room)
    outside(field)
    foreground(front)
    prize(won)
    for item in won.collection.objects:
        item.hide_render = True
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
    if 'coat' in LAYERS and FORMAT == 'wide':
        coat()
    if 'floor' in LAYERS:
        dull = []
        for i, flood in enumerate(floods):
            flood.hide_render = True
            dull.append(render(f'back-dull-{i}', .5, max(16, SAMPLES // 2))[..., :3])
            flood.hide_render = False
        save(f'{FORMAT}-floor', floor_shares(full, dull, plainly, picture))
    for name, part in (('front', front), ('prize', won)):
        if name not in LAYERS or not part.collection.objects:
            continue
        for item in part.collection.objects:
            item.hide_render = False
        show(part, True)
        others = [item for other in (room, lamps, field, front, won) if other is not part for item in other.collection.objects if item.visible_camera]
        for item in others:
            item.visible_camera = False
        scene.render.film_transparent = True
        cut_out(name)
        scene.render.film_transparent = False
        for item in others:
            item.visible_camera = True
        show(part, False)
        for item in won.collection.objects:
            item.hide_render = True
    if 'probe' in LAYERS:
        probe(scene, eye, floods)
    if 'out' in LAYERS:
        beyond(eye)
    describe()
    print('TIMES', json.dumps(TIMES))


def cut_out(name):
    """Things in front of everything else, with alpha; only the part of the picture that holds something is kept, its place is in the json."""
    near = render(name, 1, max(16, SAMPLES // 2))
    club(0)
    black = render(f'{name}-black', 1, max(16, SAMPLES // 3))
    club(.80)
    down, across = np.nonzero(near[..., 3] > .02)
    y0, y1, x0, x1 = down.min(), down.max() + 1, across.min(), across.max() + 1
    near, black = near[y0:y1, x0:x1], black[y0:y1, x0:x1]
    PLACES[name] = [round(float(value) / SCALE) for value in (x0, y0, x1 - x0, y1 - y0)]
    alpha = near[..., 3]
    solid = near[..., :3] / np.maximum(alpha, 1e-3)[..., None]
    save(f'{FORMAT}-{name}', np.concatenate([tone(solid, EXPOSURE), alpha[..., None]], 2))
    save(f'{FORMAT}-{name}-club', club_share(near[..., :3], black[..., :3], near[..., :3]) * smooth(.3, .9, alpha)[..., None])


PLACES = {}


def beyond(eye):
    """The view from the sill. Same evening, same grading, a wider picture, so that the walk towards it can begin far away."""
    before = VIEW
    look_from(OUTLOOK)
    scene = bpy.context.scene
    item = camera()
    samples = max(16, SAMPLES * 2 // 5)
    full = render('out', 1, samples)[..., :3]
    depth = distances('out-distance')
    plainly = evening(full, depth)
    picture = haze(plainly, depth)
    save(f'{FORMAT}-out', tone(picture, EXPOSURE))
    club(0)
    without = evening(render('out-black', 1, max(16, samples // 2))[..., :3], depth)
    club(.80)
    save(f'{FORMAT}-out-club', club_share(plainly, without, picture))
    look_from(before)
    bpy.data.objects.remove(item)
    scene.camera = eye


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
    tx = (np.arange(w) + .5) / w * (RIGHT - LEFT) + LEFT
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
                       'frustum': {'left': LEFT, 'right': RIGHT, 'top': VIEW['top'], 'bottom': round(BOTTOM, 5)}},
            'toneMapping': 'KhronosNeutral', 'exposure': EXPOSURE,
            'floods': [{'towards': game(towards), 'color': FLOOD_COLOR, 'intensity': power, 'angleDegrees': 5, 'floorChannel': 'rb'[i]} for i, (towards, power) in enumerate(FLOODS)],
            'lamps': [{'at': game(KEY_LAMP), 'color': (1, .82, .58), 'power': 1.0, 'note': 'out of the picture, lights the men from the front left'}] + [{'at': game(at), 'color': WARM, 'power': power} for *at, power in LAMPS],
            'masts': {'at': [game((*at, MAST_HIGH + .95)) for at in MASTS], 'color': FLOOD_COLOR, 'note': 'the two banks one sees: they draw the cool edge round everybody in the gate'},
            'environment': {'file': f'{FORMAT}-probe.hdr', 'at': game(PROBE), 'note': 'equirectangular in the axes of three.js, without the floodlight'},
            'mouth': {'half': MOUTH, 'spring': SPRING, 'rise': RISE, 'depth': DEPTH, 'portal': PORTAL[2], 'wall': [WALL_LEFT, WALL_RIGHT], 'ceiling': CEILING},
            'out': {'position': game(OUTLOOK['at']), 'yaw': round(-math.radians(OUTLOOK['yaw']), 5), 'stand': -STAND,
                    'size': OUTLOOK['size'], 'frustum': dict(zip(('left', 'right', 'bottom', 'top'), (*(round(edge, 5) for edge in edges(OUTLOOK)), OUTLOOK['top'])))},
            'floor': 0, 'mat': {'top': .021, 'near': .35, 'far': round(-DEPTH - .1, 3), 'half': round(MOUTH - .12, 3)}, 'spots': spots, 'places': PLACES, 'seconds': TIMES,
        }, file, indent=1)


main()
