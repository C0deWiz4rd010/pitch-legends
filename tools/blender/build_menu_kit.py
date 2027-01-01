"""
Materials of the menu kit "from the dressing room": captain's armband, sports tape, red card, tin plates, substitution board,
paper, drawing pin, ball, and three tiles of cloth and wall. Everything is modelled here, nothing is downloaded.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_menu_kit.py -- <out folder> [only=band,tape]

The pictures are nine-slices for CSS `border-image`: corners keep their size, the middle carries no texture, so text stays
readable and a control may have any width and any number of lines. One lamp stands at the upper left for all of them, and the
soft shadow to the lower right is part of the picture. Colours are corrected after rendering so that the middle of every
surface has exactly the colour of its token in src/styles/_tokens.scss. slices.json lists the numbers CSS needs.
"""
import json
import math
import os
import sys
import tempfile

import bpy
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else '.'
ONLY = next((arg[5:].split(',') for arg in ARGS if arg.startswith('only=')), None)
SCALE = 2            # picture pixels per CSS pixel
SAMPLES = 96
LIME, SAND, RED, CHALK, ENAMEL, PAPER, CLOTH = '#c8fc67', '#ddd0b3', '#c93a50', '#f3f6ec', '#356670', '#ece2cb', '#2a3d44'
rng = np.random.default_rng(4)
os.makedirs(OUT, exist_ok=True)
SLICES_FILE = os.path.join(OUT, 'slices.json')
SLICES = json.load(open(SLICES_FILE)) if os.path.exists(SLICES_FILE) else {}


# ---------------------------------------------------------------- colour
def linear(c):
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def encoded(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def rgb(text):
    return linear([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])


# ---------------------------------------------------------------- scene
def reset(width, height):
    """Empty scene with an orthographic camera over width by height CSS pixels; one unit is one CSS pixel divided by ten."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = SAMPLES
    scene.cycles.seed = 7
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = width * SCALE, height * SCALE
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(width, height) / 10
    camera.location = (0, 0, 60)
    scene.collection.objects.link(camera)
    scene.camera = camera
    lamp = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'SUN'))
    lamp.data.energy, lamp.data.angle = 3.2, math.radians(16)
    lamp.rotation_euler = (math.radians(-38), math.radians(-34), 0)
    scene.collection.objects.link(lamp)
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.82, .9, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = .75
    scene.world = world
    return scene


def material(name, colour, rough=.7, spec=.3, bump=None, attribute=None, coat=0.0):
    """Plain surface; `bump` is (kind, size in CSS pixels, strength)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree, shader = m.node_tree, m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb(colour), 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Specular IOR Level'].default_value = spec
    shader.inputs['Coat Weight'].default_value = coat
    shader.inputs['Coat Roughness'].default_value = .12
    if attribute:
        node = tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = attribute
        tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    if bump:
        kind, size, strength = bump
        place = tree.nodes.new('ShaderNodeTexCoord')
        node = tree.nodes.new('ShaderNodeBump')
        node.inputs['Strength'].default_value = strength
        node.inputs['Distance'].default_value = .05
        if kind == 'weave':
            waves = []
            for axis in ('X', 'Y'):
                wave = tree.nodes.new('ShaderNodeTexWave')
                wave.bands_direction = axis
                wave.inputs['Scale'].default_value = 10 / size * 2 * math.pi / 20
                wave.inputs['Distortion'].default_value = .6
                tree.links.new(place.outputs['Object'], wave.inputs['Vector'])
                waves.append(wave)
            mix = tree.nodes.new('ShaderNodeMath')
            mix.operation = 'MAXIMUM'
            tree.links.new(waves[0].outputs['Fac'], mix.inputs[0])
            tree.links.new(waves[1].outputs['Fac'], mix.inputs[1])
            source = mix.outputs[0]
        else:
            noise = tree.nodes.new('ShaderNodeTexNoise')
            noise.inputs['Scale'].default_value = 10 / size
            noise.inputs['Detail'].default_value = 4
            tree.links.new(place.outputs['Object'], noise.inputs['Vector'])
            source = noise.outputs['Fac']
        tree.links.new(source, node.inputs['Height'])
        tree.links.new(node.outputs['Normal'], shader.inputs['Normal'])
    return m


def link(obj, mat):
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def outline(name, points, mat, thick=1.2, bevel=.5, z=0.0, holes=()):
    """Flat piece cut along `points` (CSS pixels), with a rounded edge."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.fill_mode = '2D', 'BOTH'
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = thick / 20, bevel / 10, 3
    for loop in (points, *holes):
        spline = curve.splines.new('POLY')
        spline.points.add(len(loop) - 1)
        for p, (x, y) in zip(spline.points, loop):
            p.co = (x / 10, y / 10, 0, 1)
        spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name, curve)
    obj.location.z = z / 10
    return link(obj, mat)


def grid(name, x, y, z, mat, colour=None, smooth=True):
    """Surface from arrays of positions in CSS pixels."""
    rows, cols = x.shape
    verts = np.stack([x, y, z], -1).reshape(-1, 3) / 10
    i = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    if smooth:
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), dtype=bool))
    if colour is not None:
        layer = mesh.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        layer.data.foreach_set('color', np.concatenate([colour.reshape(-1, 3), np.ones((rows * cols, 1))], -1).astype(np.float32).ravel())
    return link(bpy.data.objects.new(name, mesh), mat)


def box(w, h, r, n=8):
    """Rectangle with round corners around the origin."""
    points = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(start + 90 * k / n)
            points.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return points


def circle(x, y, r, n=28):
    return [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def wire(name, points, radius, mat):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', radius / 10, 3
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*(c / 10 for c in co), 1)
    return link(bpy.data.objects.new(name, curve), mat)


# ---------------------------------------------------------------- picture work
def render():
    scene = bpy.context.scene
    path = os.path.join(tempfile.gettempdir(), f'menu-kit-{os.getpid()}.exr')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = 'Non-Color'
    width, height = image.size
    a = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(a)
    bpy.data.images.remove(image)
    os.remove(path)
    return a.reshape(height, width, 4)[::-1].astype(np.float64)   # rows from the top, colour premultiplied


def tuned(a, colour, where):
    """Scales the light so that the patch `where` (x0, y0, x1, y1 in CSS pixels) has exactly `colour`."""
    x0, y0, x1, y1 = (v * SCALE for v in where)
    patch = a[y0:y1, x0:x1]
    mean = patch[..., :3].sum((0, 1)) / patch[..., 3].sum()
    a = a.copy()
    a[..., :3] *= rgb(colour) / mean
    return a


def blurred(m, radius):
    """Three box blurs, close to a Gaussian."""
    size = max(1, int(radius))
    for _ in range(3):
        for axis in (0, 1):
            pad = [(size, size) if i == axis else (0, 0) for i in (0, 1)]
            c = np.cumsum(np.pad(m, pad), axis=axis)
            c = np.concatenate([np.zeros_like(np.take(c, [0], axis)), c], axis)
            n = m.shape[axis]
            m = (np.take(c, np.arange(2 * size + 1, 2 * size + 1 + n).clip(0, c.shape[axis] - 1), axis) - np.take(c, np.arange(n), axis)) / (2 * size + 1)
    return m


def shadowed(a, dx=2, dy=4, radius=2.2, strength=.5):
    alpha = a[..., 3]
    s = np.zeros_like(alpha)
    ox, oy = dx * SCALE, dy * SCALE
    s[oy:, ox:] = alpha[:-oy or None, :-ox or None]
    s = blurred(s, radius * SCALE) * strength
    out = a.copy()
    out[..., :3] = a[..., :3] + rgb('#02090d') * (s * (1 - alpha))[..., None]
    out[..., 3] = alpha + s * (1 - alpha)
    return out


def calm(a, axis, start, stop, keep=4):
    """Replaces the middle between two slices by its mean, a few pixels long: nothing repeats there and the file gets small."""
    start, stop = start * SCALE, stop * SCALE
    a = np.moveaxis(a, axis, 0)
    middle = np.repeat(a[start:stop].mean(0, keepdims=True), keep, 0)
    return np.moveaxis(np.concatenate([a[:start], middle, a[stop:]]), 0, axis)


def save(name, a, quality=82, slices=None, straight=False):
    """Writes WebP from linear premultiplied colour (or from ready values with straight=True)."""
    if not straight:
        alpha = np.clip(a[..., 3:], 0, 1)
        a = np.concatenate([encoded(a[..., :3] / np.maximum(alpha, 1e-5)), alpha], -1)
        a[..., :3] = np.where(alpha > .004, a[..., :3], 0)
    height, width = a.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=True)
    image.alpha_mode = 'STRAIGHT'
    image.pixels.foreach_set(np.clip(a[::-1], 0, 1).astype(np.float32).ravel())
    path = os.path.join(OUT, name + '.webp')
    image.file_format = 'WEBP'
    image.filepath_raw = path
    image.save(filepath=path, quality=quality)
    SLICES[name] = {'width': width, 'height': height, 'bytes': os.path.getsize(path), 'slice': slices}
    print(f'KIT {name}: {width}x{height}, {os.path.getsize(path)} bytes')


# ---------------------------------------------------------------- the things
def band():
    """Captain's armband: an elastic loop seen from a little above, so the dark inside shows over the front edge."""
    width, height, tile, left, right = 172, 92, 32, 46, 46
    reset(width, height)
    radius, high, front = 15.0, 54.0, width / 2 - 12 - 15.0
    tint = rgb(LIME)

    def loop(offset, s0, s1, v0, v1, cols, rows, back=.34):
        """Point on the racetrack at arc length s (0 is the front middle, counted to the right)."""
        s = np.linspace(s0, s1, cols)[None, :].repeat(rows, 0)
        v = np.linspace(v0, v1, rows)[:, None].repeat(cols, 1)
        arc, r = math.pi * radius, radius + offset
        t = np.abs(s)
        angle = np.clip((t - front) / radius, 0, math.pi)
        behind = np.clip(t - front - arc, 0, None)
        x = np.where(t < front, t, front + r * np.sin(angle) - behind) * np.sign(s)
        z = r * np.cos(angle)
        edge = np.minimum(v, high - v)
        rib = np.cos(v * 2 * math.pi / 3.0) * np.interp(edge, [0, 3, 9, 14], [.1, .2, .16, .0])
        hem = -.9 * np.exp(-((edge - 5.4) / .9) ** 2) + .5 * np.exp(-((edge - 1.6) / 1.2) ** 2)
        fold = .9 * np.exp(-((t - front + 2) / 11) ** 2) * np.sin(v * .33 + t * .22)
        z = z + (rib + hem + fold) * np.cos(angle)
        x = x + (rib + hem) * np.sin(angle) * np.sign(s)
        y = v - high / 2
        shade = np.where(behind > 0, back, np.interp(angle, [0, 1.4, 2.2, math.pi], [1, .92, .55, back]))
        return x, y, z, tint * shade[..., None]

    cloth = material('cloth', LIME, .82, .2, attribute='tint')
    parts = []
    total = front + math.pi * radius + front
    x, y, z, c = loop(0, -total, total, 0, high, 900, 220)
    parts.append(grid('loop', x, y, z, cloth, c))
    x, y, z, c = loop(1.3, front - 15, front + radius * 1.5, 1.5, high - 1.5, 160, 220)
    parts.append(grid('strap', x, y, z, cloth, c * np.array([.93, .95, .9])))
    thread = material('thread', '#4f7d1c', .6, .3)
    marks = []
    for v in (5.4, high - 5.4):
        marks += [(s, v, 0.0, 'x') for s in np.arange(-front - 20, front + 20, 8) if s < front - 17 or s > front + 6]
    marks += [(front - 9, v, 1.3, 'y') for v in np.arange(9, high - 6, 7)]
    for s, v, offset, way in marks:
        t, angle = abs(s), min(max((abs(s) - front) / radius, 0), math.pi)
        r = radius + offset + .25
        px = math.copysign(min(t, front) + r * math.sin(angle), s)
        pz = r * math.cos(angle)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.1, location=(px / 10, (v - high / 2) / 10, pz / 10))
        stitch = bpy.context.object
        stitch.scale = (2.5, .62, .5) if way == 'x' else (.62, 2.4, .5)
        stitch.rotation_euler = (0, math.copysign(angle, s), .07)
        stitch.data.materials.append(thread)
        parts.append(stitch)
    lean = bpy.data.objects.new('lean', None)
    bpy.context.scene.collection.objects.link(lean)
    for part in parts:
        part.parent = lean
    lean.rotation_euler.x = math.radians(21)
    a = tuned(render(), LIME, (70, 42, 98, 56))
    a = shadowed(a, 2, 5, 2.6, .55)
    # The stitches repeat every 8 pixels, so the tile between the ends is cut out and repeated; up and down it only stretches.
    a = np.concatenate([a[:, :left * SCALE], a[:, 70 * SCALE:(70 + tile) * SCALE], a[:, -right * SCALE:]], 1)
    a = calm(a, 0, 36, 58, 4)
    save('band', a, 84, [36 * SCALE, right * SCALE, (height - 58) * SCALE, left * SCALE], None)


def torn(x, sign, height, rough=1.5, step=.75):
    """Torn end of a strip: threads stand out unevenly."""
    points, y, drift = [], -height / 2, 0.0
    while y < height / 2:
        drift = .82 * drift + rng.normal(0, rough * .5)
        points.append((x + sign * (drift + rng.uniform(-.9, 1.3) + .09 * y), y))
        y += step * rng.uniform(.55, 1.3)
    points.append((x + sign * drift, height / 2))
    return points


def tape():
    """Zinc oxide tape from the kit man's bag, torn by hand at both ends."""
    width, height = 150, 72
    reset(width, height)
    w, h = 122, 50
    right, left = torn(w / 2, 1, h), torn(-w / 2, -1, h)
    mat = material('tape', SAND, .9, .15, ('weave', 2.2, .55))
    outline('tape', [*right, *reversed(left)], mat, .7, .25)
    # Two layers where the strip begins: the piece below peeps out.
    outline('below', [*torn(-w / 2 + 17, 1, h - 3), *reversed(torn(-w / 2 - 3.5, -1, h - 4))], material('tape2', '#c9ba99', .9, .1, ('weave', 2.2, .6)), .5, .2, -1)
    a = tuned(render(), SAND, (60, 28, 90, 44))
    # Soft creases across the ends, drawn as light and dark.
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] / SCALE
    crease = sum(k * np.exp(-(((xx - cx) + (yy - height / 2) * slope) / wide) ** 2) for cx, slope, wide, k in
                 ((27, .28, 1.5, -.10), (29.5, .28, 1.2, .09), (122, -.22, 1.4, -.10), (124, -.22, 1.2, .09), (115, .3, 1.1, -.05)))
    a[..., :3] *= (1 + crease)[..., None]
    a = shadowed(a, 1, 3, 1.6, .5)
    a = calm(calm(a, 1, 38, 108), 0, 24, 46)
    save('tape', a, 84, [24 * SCALE, (width - 108) * SCALE, (height - 46) * SCALE, 38 * SCALE], None)


def card():
    """The referee's red card: stiff plastic, a little worn at the corners."""
    width, height = 110, 90
    reset(width, height)
    mat = material('card', RED, .42, .45, ('grain', 2, .12), coat=.25)
    outline('card', box(88, 68, 8), mat, 1.6, .8)
    a = tuned(render(), RED, (40, 34, 70, 56))
    a = shadowed(a, 2, 4, 2.4, .5)
    a = calm(calm(a, 1, 28, 78), 0, 28, 58)
    save('card', a, 84, [28 * SCALE, 32 * SCALE, 32 * SCALE, 28 * SCALE], None)


def plate(name, colour, rim):
    """Enamelled tin plate on two wire hooks, as they hang on lockers. Chipped where it was always knocked against the door."""
    width, height = 130, 88
    reset(width, height)
    w, h, top = 108, 52, -3
    shift = [(x, y + top) for x, y in box(w, h, 5)]
    eyes = [circle(sx * (w / 2 - 12), top + h / 2 - 7.5, 2.6)[::-1] for sx in (-1, 1)]
    enamel = material('enamel', colour, .2, .5, ('grain', 26, .25), coat=.7)
    outline('plate', shift, enamel, 1.4, .9, 0, eyes)
    # The raised rim of pressed tin.
    wire('rim', [(x * .955, (y - top) * .9 + top, .75) for x, y in [*box(w, h, 5), box(w, h, 5)[0]]], .75, material('rim', rim, .25, .5, coat=.6))
    steel = material('steel', '#9fb0b2', .28, .6)
    steel.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .85
    for sx in (-1, 1):
        cx, cy = sx * (w / 2 - 12), top + h / 2 - 7.5
        wire('hook', [(cx + 3.1 * math.sin(a) * .8, cy + 1 + 7.5 * (1 - math.cos(a)) / 1.0, 1.7 * math.cos(a * 2)) for a in np.linspace(-.5, 2 * math.pi - 1.6, 30)], .75, steel)
    chip = material('chip', '#3a2a22', .9, .1, ('grain', 2, .8))
    for cx, cy, r in ((w / 2 - 4, top - h / 2 + 3.5, 2.6), (w / 2 - 9.5, top - h / 2 + 1.6, 1.4), (-w / 2 + 2.2, top + h / 2 - 17, 1.5)):
        outline('chip', [(cx + r * rng.uniform(.6, 1.25) * math.cos(t), cy + r * rng.uniform(.6, 1.25) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 11)[:-1]], chip, .5, .1, 1.45)
    a = tuned(render(), colour, (50, 40, 80, 56))
    a = shadowed(a, 2, 4, 2.2, .5)
    a = calm(calm(a, 1, 36, 94), 0, 42, 56)
    save(name, a, 84, [42 * SCALE, 36 * SCALE, 32 * SCALE, 36 * SCALE], None)


def board():
    """Housing of the fourth official's board: dark plastic with rubber corners."""
    width, height = 120, 96
    reset(width, height)
    shell = material('shell', '#20343b', .5, .4, ('grain', 1.6, .2))
    outline('shell', box(100, 74, 9), shell, 3, 1.6, 0, [box(84, 58, 4)[::-1]])
    outline('floor', box(92, 66, 4), material('floor', '#07141b', .8, .1), .4, .1, -3)
    rubber = material('rubber', '#0c1b21', .85, .15)
    for sx in (-1, 1):
        for sy in (-1, 1):
            path = [(sx * (50 - 9 + 9 * math.cos(t)), sy * (37 - 9 + 9 * math.sin(t)), 1.2) for t in np.linspace(-.35, math.pi / 2 + .35, 14)]
            wire('bumper', path, 2.3, rubber)
    a = render()
    a[..., :3] *= 1.15
    a = shadowed(a, 2, 4, 2.4, .5)
    a = calm(calm(a, 1, 30, 84), 0, 30, 60)
    save('board', a, 84, [30 * SCALE, 36 * SCALE, 36 * SCALE, 30 * SCALE], None)


def paper():
    """A sheet that has been in the coach's pocket: edges not quite straight, one corner stands up."""
    width, height = 150, 130
    reset(width, height)
    w, h, n = 124, 104, 150
    u, v = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(-.5, .5, n))
    near = lambda t, size: np.exp(-(((.5 - np.abs(t)) * size - 9) / 5) ** 2)      # unevenness sits beside the corners, so the slices meet
    x = u * w + 1.1 * near(v, h) * np.sin(v * 9 + 1) * (np.abs(u) * 2) ** 6
    y = v * h + 1.1 * near(u, w) * np.sin(u * 8 + 2) * (np.abs(v) * 2) ** 6
    # The lower right corner rolls up along a slanted line.
    d = np.clip(((u - .5) * w - (v + .5) * h + 21) / math.sqrt(2), 0, None)
    r = 7.5
    a = np.clip(d / r, 0, 1.9)
    back = d - r * np.sin(a)
    x, y = x - back / math.sqrt(2), y + back / math.sqrt(2)
    z = r * (1 - np.cos(a))
    grid('sheet', x, y, z, material('paper', PAPER, .95, .08, ('grain', 3, .1)))
    a = tuned(render(), PAPER, (50, 45, 90, 80))
    a = shadowed(a, 2, 4, 2.6, .45)
    a = calm(calm(a, 1, 30, 106), 0, 30, 88)
    save('paper', a, 84, [30 * SCALE, (width - 106) * SCALE, (height - 88) * SCALE, 30 * SCALE], None)


def stitches(places, colour, z):
    """Thread seen from above: (x, y, angle, half length) for every stitch."""
    mat = material('thread', colour, .6, .3)
    for x, y, angle, half in places:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.1, location=(x / 10, y / 10, z / 10))
        stitch = bpy.context.object
        stitch.scale, stitch.rotation_euler = (half, .6, .5), (0, 0, angle)
        stitch.data.materials.append(mat)


def pocket():
    """Breast pocket of the referee's shirt; the red card waits behind it."""
    width, height, tile = 152, 84, 32
    reset(width, height)
    w, h = 128, 58
    shape = [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2 + 9), (-w / 2 + 11, -h / 2), (w / 2 - 11, -h / 2), (w / 2, -h / 2 + 9)]
    mat = material('cloth', CLOTH, .95, .1, ('weave', 2.4, .5))
    outline('pocket', shape, mat, 1.2, .9)
    outline('hem', [(w / 2 + .4, h / 2 + .6), (-w / 2 - .4, h / 2 + .6), (-w / 2 - .4, h / 2 - 10), (w / 2 + .4, h / 2 - 10)], mat, 1, .7, 1.4)
    places = [(x, h / 2 - 7.4, .06, 2.3) for x in np.arange(-w / 2 + 4, w / 2, 8)] + [(x, -h / 2 + 4, .06, 2.3) for x in np.arange(-w / 2 + 20, w / 2 - 16, 8)]
    places += [(sx * (w / 2 - 4), y, math.pi / 2, 2.1) for sx in (-1, 1) for y in np.arange(-h / 2 + 14, h / 2 - 12, 7)]
    stitches(places, '#93a7a8', 2.6)
    a = shadowed(tuned(render(), CLOTH, (60, 36, 92, 52)), 2, 4, 2.2, .5)
    a = np.concatenate([a[:, :44 * SCALE], a[:, 60 * SCALE:(60 + tile) * SCALE], a[:, -44 * SCALE:]], 1)
    a = calm(a, 0, 34, 50)
    save('pocket', a, 84, [34 * SCALE, 44 * SCALE, (height - 50) * SCALE, 44 * SCALE], None)


def name():
    """Name strip of a shirt: twill, sewn on with a zigzag."""
    width, height, tile = 152, 72, 32
    reset(width, height)
    w, h = 136, 52
    outline('strip', box(w, h, 2.5), material('twill', '#eceadf', .95, .1, ('weave', 1.8, .25)), .9, .5)
    places = [(x, sy * (h / 2 - 3.2), (1 if k % 2 else -1) * .95, 2.5) for sy in (-1, 1) for k, x in enumerate(np.arange(-w / 2 + 4, w / 2 - 2, 4))]
    places += [(sx * (w / 2 - 3.2), y, math.pi / 2 + (1 if k % 2 else -1) * .62, 2.5) for sx in (-1, 1) for k, y in enumerate(np.arange(-h / 2 + 6, h / 2 - 4, 4))]
    stitches(places, '#3f7482', 1.3)
    a = shadowed(tuned(render(), '#eceadf', (50, 28, 100, 44)), 1, 2, 1.3, .5)
    a = np.concatenate([a[:, :32 * SCALE], a[:, 56 * SCALE:(56 + tile) * SCALE], a[:, -32 * SCALE:]], 1)
    save('name', a, 84, [30 * SCALE, 32 * SCALE, 30 * SCALE, 32 * SCALE], None)


def pin():
    size = 34
    reset(size, size)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.72, location=(-.1, .2, .35))
    head = bpy.context.object
    head.scale = (1, 1, .62)
    head.data.polygons.foreach_set('use_smooth', np.ones(len(head.data.polygons), dtype=bool))
    head.data.materials.append(material('pin', '#e9eee4', .25, .5, coat=.8))
    a = shadowed(render(), 2, 3, 1.3, .6)
    save('pin', a, 86)


def ball():
    """Eight pictures of the ball rolling one fifth of a turn; the pattern repeats after that, and the light stays where it is."""
    size, frames, strips = 40, 8, []
    phi = (1 + math.sqrt(5)) / 2
    ico = np.array([(0, a, b * phi) for a in (-1, 1) for b in (-1, 1)])
    penta = np.concatenate([ico, ico[:, [2, 0, 1]], ico[:, [1, 2, 0]]])
    penta = penta / np.linalg.norm(penta[0])
    hexa = []
    for i in range(12):
        for j in range(i):
            for k in range(j):
                if all(abs(np.dot(penta[p], penta[q]) - math.sqrt(.2)) < .01 for p, q in ((i, j), (j, k), (i, k))):
                    c = penta[i] + penta[j] + penta[k]
                    hexa.append(c / np.linalg.norm(c))
    faces = np.concatenate([penta, np.array(hexa)])
    weight = np.concatenate([np.full(12, .9393), np.full(20, .9150)])     # distance of the flat faces from the middle
    # One pentagon looks at the camera, so a fifth of a turn brings the ball back to itself.
    z = penta[3]
    side = np.cross([0, 1, 0], z)
    side /= np.linalg.norm(side)
    turn = np.stack([side, np.cross(z, side), z])
    faces = faces @ turn.T
    theta, psi = np.meshgrid(np.linspace(0, math.pi, 260), np.linspace(0, 2 * math.pi, 520))
    p = np.stack([np.sin(theta) * np.cos(psi), np.sin(theta) * np.sin(psi), np.cos(theta)], -1)
    d = p @ faces.T / weight
    order = np.sort(d, -1)
    gap = order[..., -1] - order[..., -2]
    dark = d.argmax(-1) < 12
    sink = .045 * np.exp(-(gap / .022) ** 2)
    tint = np.where(dark[..., None], rgb('#15303a'), rgb('#f6f7ef')) * np.interp(gap, [0, .02, .05], [.35, .8, 1])[..., None]
    for f in range(frames):
        reset(size, size)
        q = p * (1 - sink[..., None]) * 15
        obj = grid('ball', q[..., 0], q[..., 1], q[..., 2], material('ball', CHALK, .35, .4, attribute='tint', coat=.35), tint)
        obj.rotation_euler.z = -2 * math.pi / 5 * f / frames
        strips.append(shadowed(render(), 1, 2, 1.4, .5))
    save('ball', np.concatenate(strips, 1), 80, None, None)
    save('kick', strips[1], 80, None, None)


def relief(height, strength):
    """Light and shade of a small height field under the same lamp as everything else, as grey around .5."""
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    return np.clip(.5 + strength * (gx * .7 + gy * .8), 0, 1)


def tile(name, grey, quality):
    rgba = np.repeat(grey[..., None], 4, -1)
    rgba[..., 3] = 1
    save(name, rgba, quality, None, None, straight=True)


def tiles():
    """Three grey tiles that CSS lays over any club colour: knitted scarf, shirt mesh, painted block wall."""
    # Knit: every stitch is a V of two leaning grains.
    sw, sh, reps = 20, 18, 4
    yy, xx = np.mgrid[0:sh * reps, 0:sw * reps].astype(float)
    u, v = (xx % sw) / sw - .5, yy / sh
    lane = np.abs(u) - .25
    phase = (v + np.abs(u) * 1.1) % 1 - .5
    grain = np.sqrt(np.clip(1 - (lane / .24) ** 2 - (phase / .52) ** 2, 0, 1))
    tile('knit', np.clip(relief(grain * 9, .2) * (.35 + .65 * np.clip(grain * 1.8, 0, 1)) + .12 * grain, 0, 1), 72)
    # Mesh of a shirt: small holes in offset rows.
    yy, xx = np.mgrid[0:48, 0:48].astype(float)
    holes = np.zeros((48, 48))
    for ox, oy in ((0, 0), (6, 6)):
        dx, dy = (xx - ox + 6) % 12 - 6, (yy - oy + 6) % 12 - 6
        holes = np.maximum(holes, np.exp(-((dx / 1.9) ** 2 + (dy / 2.7) ** 2) ** 2))
    tile('mesh', np.clip(.56 + (relief(-holes * 4, .1) - .5) - holes * .2, 0, 1), 72)
    # Wall: painted blocks, two courses, the paint has filled the grain and runs softly into the joints.
    bw, bh = 192, 96
    yy, xx = np.mgrid[0:bh * 2, 0:bw * 2].astype(float)
    row = (yy // bh) % 2
    ex = np.minimum((xx + row * bw / 2) % bw, bw - (xx + row * bw / 2) % bw)
    ey = np.minimum(yy % bh, bh - yy % bh)
    joint = np.clip(np.minimum(ex, ey) / 5, 0, 1)
    joint = joint * joint * (3 - 2 * joint)
    noise = np.zeros((bh * 2, bw * 2))
    for size, k in ((3, .5), (7, .8), (18, 1.2)):
        raw = rng.normal(0, 1, noise.shape)
        pad = size * 4
        raw = np.pad(raw, pad, mode='wrap')
        raw = blurred(raw, size)[pad:-pad, pad:-pad]
        noise += raw / raw.std() * k
    block = rng.normal(0, .012, (2, 2))
    tone = block[row.astype(int), (((xx + row * bw / 2) // bw) % 2).astype(int)]
    grey = .5 + (relief(joint * 5 + noise * .3, .09) - .5) + tone - (1 - joint) * .04
    tile('wall', np.clip(grey, 0, 1), 74)


JOBS = {'band': band, 'tape': tape, 'card': card, 'plate': lambda: plate('plate', ENAMEL, '#a9c6c8'), 'plate-chosen': lambda: plate('plate-chosen', CHALK, '#ffffff'),
        'board': board, 'paper': paper, 'pocket': pocket, 'name': name, 'pin': pin, 'ball': ball, 'tiles': tiles}
for job, build in JOBS.items():
    if ONLY is None or job in ONLY:
        build()
with open(SLICES_FILE, 'w', encoding='utf-8') as file:
    json.dump(SLICES, file, indent=1, sort_keys=True)
print('KIT total', sum(entry['bytes'] for entry in SLICES.values()), 'bytes')
