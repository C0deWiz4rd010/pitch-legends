"""
The classroom of "Kolleg Endstation": home screen of the school story, rendered with Cycles on the processor. Shapes, materials and the way
from light to picture come from build_tunnel.py beside this file; this one furnishes the room, changes its seasons and cuts it into layers.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_classroom.py -- <raw dir> <format> <season> [scale=1] [samples=110] [layers=room,club,things,men]
    blender -b --factory-startup --python-exit-code 1 --python tools/blender/build_classroom.py -- <raw dir> pack <public dir>

Formats: wide (2560x1440, every window wider than high), flat (1940x950, a phone held sideways), upright (1266x1800, phone and tablet).
A page always shows the whole `core` of a format; the rest is for windows of another shape. Seasons: spring, summer, autumn, winter, and
night, the evening before a big match. What the game writes and paints itself is missing: map, lettering, photos and the two men.
    <format>-<season>          the room with a hole where the map hangs: the map lies behind it, whatever stands before the map in front
    <format>-<season>-light    light on the map (bars of the window, folds, curl, shadows): multiply the map with it
                               after the saturation and the three curves of `print` in room.json have toned it
    <format>-<season>-things   sheet of everything that is not always there: armband, bell, open book, plant, notches
    <format>-club, <format>-things-club   how much of every pixel belongs to the school's colour (luminance)
    roll, wear, chalk, men-shadow-*   the map that comes down, its worn folds, a piece of chalk, what the men take from the light
    room.json                  camera, light, corner points and where every piece of a sheet belongs, in pixels of the full picture
"""
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
split = sys.argv.index('--') + 1
OUT_DIR, PLACE, SEASON, *REST = sys.argv[split:]
sys.argv = sys.argv[:split] + [OUT_DIR, 'wide'] + [arg for arg in REST if '=' in arg]
source = open(os.path.join(HERE, 'build_tunnel.py'), encoding='utf8').read()
exec(compile(source[:source.rindex('\nmain()')], 'build_tunnel.py', 'exec'), globals())
SAMPLES = int(OPTIONS.get('samples', 110))
LAYERS = OPTIONS.get('layers', 'room,club,things,men').split(',')

# ---------------------------------------------------------------- views
# `k`: pixels per tangent; `core`: what every window shows; the eye looks straight at the wall from six metres, so that the map stays a rectangle.
VIEWS = {
    'wide': dict(size=(2560, 1440), k=2400, left=-320 / 2400 - .4, top=.2, at=(0, -6.0, 1.75), core=(320, 0, 1920, 1080)),
    'flat': dict(size=(1940, 950), k=1995, left=-.4841, top=.1911, at=(.46, -6.0, 1.75), core=(126, 0, 1688, 780)),
    'upright': dict(size=(1266, 1800), k=2662, left=-633 / 2662, top=.2015, at=(-.327, -6.0, 1.75), core=(263, 0, 740, 1688)),
}
if PLACE in VIEWS:
    VIEW = VIEWS[PLACE]
    VIEW.update(yaw=0, outside=12, half=VIEW['left'] + VIEW['size'][0] / VIEW['k'])
    look_from(VIEW)
    K, EYE, CORE = VIEW['k'], VIEW['at'], VIEW['core']
FORMAT = PLACE


def px(v, d=6.0):
    """Metres to the right for a pixel of the core, at a distance from the eye."""
    return EYE[0] + ((v + CORE[0]) / K + LEFT) * d


def pz(v, d=6.0):
    return EYE[2] + (VIEW['top'] - (v + CORE[1]) / K) * d


# The wall is measured in the pixels of the wide picture's core, where the concept was drawn.
X = lambda v: (v - 960) / 400
Z = lambda v: 1.75 + (480 - v) / 400
MAP = dict(x0=X(238), x1=X(1453), z1=Z(84), z0=Z(894))
WALL_END = 3.7
# What the empty cloth is: the land on the printed map. The light is measured on it.
PAPER = '#eedfbd'
# The colours the printed maps are made of and how much of a sheet each of them covers.
INKS = (('#e8dbbc', .152), ('#e2d2ab', .137), ('#99c0b8', .124), ('#91b7af', .118), ('#1d2725', .086), ('#d2c898', .078), ('#f1e7cf', .070),
        ('#b76740', .054), ('#b7b77b', .051), ('#8f9571', .041), ('#4c4537', .029), ('#506f64', .027), ('#6d938f', .020), ('#bbcfbd', .013))
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- seasons
# sun: where it stands, colour, strength, size; the others: colour and power; out: how the harbour is tinted; panes: lamps in its houses.
SEASONS = {
    'spring': dict(sun=((-.80, -.52, .36), (1.0, .86, .62), 6.0, .8), sky=((.72, .88, 1.0), 20), windows=((.88, .95, 1.0), 72), room=((1.0, .92, .80), 92), low=((1.0, .93, .84), 14),
                   stops=('#f6e6c4', '#cfe3e2', '#8ec3dc', '#5fa3cf'), cloud='#fff7e6', glow=1.55, out=(1, 1, 1), water='#5c9ba0', panes=0),
    'summer': dict(sun=((-.76, -.50, .47), (1.0, .93, .76), 8.4, .45), sky=((.70, .88, 1.0), 26), windows=((.90, .96, 1.0), 86), room=((1.0, .94, .84), 88), low=((1.0, .93, .80), 18),
                   stops=('#dff0ea', '#8fd0e6', '#3fa2dc', '#1f78c4'), cloud='#ffffff', glow=1.75, out=(1.12, 1.08, .98), water='#3f9fb0', panes=0),
    'autumn': dict(sun=((-.84, -.50, .15), (1.0, .60, .26), 6.2, 1.2), sky=((.95, .72, .66), 12), windows=((.86, .80, .92), 34), room=((1.0, .80, .56), 86), low=((1.0, .82, .60), 12),
                   stops=('#ffd08a', '#f79a5c', '#c9707e', '#6b5a96'), cloud='#ffb27a', glow=1.35, out=(.98, .72, .58), water='#a06f66', panes=1.6),
    'winter': dict(sun=((-.80, -.52, .36), (.52, .70, 1.0), .9, 2.5), sky=((.50, .68, 1.0), 12), windows=((.58, .72, 1.0), 24), room=((1.0, .80, .56), 70), low=((1.0, .82, .60), 12),
                   lamps=(((-.95, -1.55, 3.25), (-.72, 0, 1.55), (1.0, .80, .54), 104, 1.55), ((.75, -1.55, 3.25), (.62, 0, 1.55), (1.0, .80, .54), 98, 1.55), ((2.0, -1.5, 3.2), (1.85, 0, 2.0), (1.0, .80, .54), 58, 1.3)),
                   stops=('#c9d3e6', '#9db0d2', '#6d83b4', '#43578c'), cloud='#dfe6f2', glow=1.0, out=(.66, .74, .98), water='#5c7794', panes=2.2),
    'night': dict(sun=((-.80, -.52, .36), (.42, .60, 1.0), .55, 1.5), sky=((.30, .44, .90), 5), windows=((.38, .50, .90), 12), room=((1.0, .78, .54), 34), low=((1.0, .80, .58), 8),
                  lamps=(((-.20, -1.15, 3.15), (-.28, 0, 1.55), (1.0, .78, .50), 128, 1.95), ((1.78, -1.0, 3.1), (1.76, 0, 2.15), (1.0, .78, .50), 52, 1.25), ((.10, -2.6, 2.6), (-.1, -1.5, .75), (1.0, .72, .40), 42, 1.5)),
                  stops=('#3a4a78', '#26356a', '#172452', '#0c1538'), cloud='#33457c', glow=.85, out=(.13, .19, .36), water='#1c2f4e', panes=3.0),
}
NOW = SEASONS.get(SEASON, SEASONS['spring'])
WARM_DAYS = SEASON in ('spring', 'summer')


# ---------------------------------------------------------------- materials
def grain(name, light, dark, along=(1, 14, 14), scale=3.2, roughness=.42, coat=.15, bump=.0008):
    """Planed wood: long rings, pores, a little lacquer."""
    g = Nodes(name)
    place = g.add('TexCoord').outputs['Object']
    long = g.add('VectorMath', {0: place, 1: along}, operation='MULTIPLY').outputs[0]
    rings = g.add('TexNoise', {'Vector': long, 'Scale': scale, 'Detail': 6, 'Distortion': .6}).outputs['Fac']
    pores = g.add('TexNoise', {'Vector': g.add('VectorMath', {0: long, 1: (2.5, 9, 9)}, operation='MULTIPLY').outputs[0], 'Scale': scale, 'Detail': 3}).outputs['Fac']
    ramp = g.add('MapRange', {'Value': rings, 'From Min': .36, 'From Max': .64}).outputs[0]
    color = g.add('Mix', {0: ramp, 6: rgba(srgb(dark)), 7: rgba(srgb(light))}, data_type='RGBA').outputs[2]
    fine = g.add('MapRange', {'Value': pores, 'From Min': .35, 'From Max': .6, 'To Min': .80, 'To Max': 1.0}).outputs[0]
    color = g.add('VectorMath', {0: color, 1: fine}, operation='MULTIPLY').outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': roughness, 'Coat Weight': coat, 'Coat Roughness': .25, 'Normal': g.add('Bump', {'Height': pores, 'Distance': bump}).outputs[0]}).outputs[0])


def clubbed(name, factor=None, roughness=.6, coat=0, bump=0):
    """The school's colour: neutral here, light and dark from `factor`; the page tints it through the share of the club."""
    g = Nodes(name)
    base = g.add('RGB')
    base.outputs[0].default_value = (.8, .8, .8, 1)
    CLUB_NODES.append(base)
    color, inputs = base.outputs[0], {'Roughness': roughness, 'Coat Weight': coat}
    if factor:
        value = factor(g)
        color = g.add('VectorMath', {0: color, 1: value}, operation='MULTIPLY').outputs[0]
        if bump:
            inputs['Normal'] = g.add('Bump', {'Height': value, 'Distance': bump}).outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, **inputs}).outputs[0])


def marbled(g):
    """Paste paper: clouds with dark veins between them."""
    place = g.add('TexCoord').outputs['Object']
    cloud = g.add('TexNoise', {'Vector': place, 'Scale': 11, 'Detail': 8, 'Distortion': 1.1}).outputs['Fac']
    return g.add('MapRange', {'Value': cloud, 'From Min': .34, 'From Max': .68, 'To Min': .62, 'To Max': 1.62}).outputs[0]


def array_image(name, pixels, data=True):
    h, w = pixels.shape[:2]
    full = np.ones((h, w, 4), np.float32)
    full[..., :3] = pixels if pixels.ndim == 3 else pixels[..., None]
    image = bpy.data.images.new(name, w, h, float_buffer=True)
    if data:
        image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(full[::-1].ravel())
    return image


def creases(h=900, w=1350):
    """Where the map was once folded, rolled and nailed: height (blue) and wear (red)."""
    v, u = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing='ij')
    wob = (fbm((h, w), (5, 5)) - .5) * .006
    height, wear = np.zeros((h, w)), np.ones((h, w))
    for at in (.25, .5, .75):
        d = u - at + wob
        height += (-.0011 if at == .5 else .0011) * np.exp(-np.abs(d) / .004) + (.0016 if at != .5 else -.0016) * np.exp(-(d / .03) ** 2)
        wear -= .34 * np.exp(-(d / .0011) ** 2) * (.5 + fbm((h, w), (30, 30)))
    for at in (.335, .668):
        d = v - at + wob
        height += .0011 * np.exp(-np.abs(d) / .005) + .0014 * np.exp(-(d / .04) ** 2)
        wear -= .30 * np.exp(-(d / .0016) ** 2) * (.5 + fbm((h, w), (30, 30)))
    edge = np.minimum(np.minimum(u, 1 - u) * 1.5, np.minimum(v, 1 - v))
    wear -= .16 * np.exp(-edge / .018) * fbm((h, w), (12, 12))
    stain = np.hypot((u - .905) * 1.5, v - .42) - .040  # where the coach once put his cup down
    wear -= .11 * np.exp(-(stain / .0022) ** 2) * (.4 + fbm((h, w), (9, 9)))
    height += .0009 * fbm((h, w), (7, 7))
    return np.stack([np.clip(wear, 0, 1), height * 100 + .5, height * 0], 2)


def picture(name, pixels, roughness=.8):
    """Painted pixels (with alpha) on a sheet that brings its uv."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(np.ascontiguousarray(pixels[::-1], np.float32).ravel())
    g = Nodes(name)
    node = g.add('TexImage', {'Vector': g.add('UVMap').outputs[0]}, image=image, extension='EXTEND', interpolation='Cubic')
    shader = g.add('BsdfPrincipled', {'Base Color': node.outputs[0], 'Roughness': roughness, 'Specular IOR Level': .2}).outputs[0]
    return g.finish(g.add('MixShader', {0: node.outputs[1], 1: g.add('BsdfTransparent').outputs[0], 2: shader}).outputs[0])


class Ink:
    """Lines drawn by hand: every stroke wavers a little and presses unevenly. Measures in pixels."""

    def __init__(self, w, h, seed):
        self.cover = np.zeros((h, w), np.float32)
        self.rng = np.random.default_rng(seed)

    def line(self, points, width, strength=1.0, waver=1.0):
        points = np.array(points, float)
        fine = []
        for a, b in zip(points[:-1], points[1:]):
            n = max(2, int(np.hypot(*(b - a)) / 7))
            fine += [a + (b - a) * i / n for i in range(n)]
        fine = np.array([*fine, points[-1]])
        drift = self.rng.normal(0, 1, fine.shape)
        for _ in range(6):
            drift = (np.roll(drift, 1, 0) + drift + np.roll(drift, -1, 0)) / 3
        fine += drift * waver * width * .55
        press = 1 + .22 * np.sin(np.arange(len(fine)) * .37 + self.rng.uniform(0, 6))
        for a, b, r in zip(fine[:-1], fine[1:], press * width / 2):
            x0, y0 = np.maximum(0, np.minimum(a, b) - r - 2).astype(int)
            x1, y1 = np.ceil(np.maximum(a, b) + r + 2).astype(int)
            y1, x1 = min(y1, self.cover.shape[0]), min(x1, self.cover.shape[1])
            if x1 <= x0 or y1 <= y0:
                continue
            y, x = np.mgrid[y0:y1, x0:x1]
            d = b - a
            t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / max(1e-6, d @ d), 0, 1)
            far = np.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1])
            part = self.cover[y[:, 0][0]:y[:, 0][-1] + 1, x[0][0]:x[0][-1] + 1]
            np.maximum(part, np.clip(r + .5 - far, 0, 1) * strength, out=part)

    def ring(self, at, rx, ry=None, width=7, start=0.0, end=math.tau, **more):
        self.line([(at[0] + rx * math.cos(t), at[1] + (ry or rx) * math.sin(t)) for t in np.linspace(start, end, 40)], width, **more)


def lit(name, color, wear=.15, scale=2.0, low=.42):
    """Outside is its own day: shaded by the side a face looks to, a little haze, no lamp of the room reaches it."""
    g = Nodes(name)
    dot = g.add('VectorMath', {0: g.add('NewGeometry').outputs['Normal'], 1: (.42, -.62, .66)}, operation='DOT_PRODUCT').outputs['Value']
    shade = g.add('MapRange', {'Value': dot, 'From Min': -.3, 'From Max': .95, 'To Min': low, 'To Max': 1.12}).outputs[0]
    fleck = g.add('MapRange', {'Value': g.add('TexNoise', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': scale, 'Detail': 4}).outputs['Fac'], 'From Min': .3, 'From Max': .7, 'To Min': 1 - wear, 'To Max': 1}).outputs[0]
    tint = g.add('VectorMath', {0: g.add('VectorMath', {0: [a * b for a, b in zip(color, NOW['out'])], 1: shade}, operation='MULTIPLY').outputs[0], 1: fleck}, operation='MULTIPLY').outputs[0]
    return g.finish(g.add('Emission', {'Color': tint, 'Strength': 1.15}).outputs[0])


def far_glass(name):
    """Windows of the houses over there: by day a light board, in the dusk somebody is at home."""
    return glow(name, srgb('#ffc873'), NOW['panes']) if NOW['panes'] else lit(name, srgb('#f4e6c2'))


# ---------------------------------------------------------------- the map's place
def cloth(u, v):
    """Distance of the linen from the wall at u (left to right), v (top to bottom)."""
    return .030 + .0075 * math.sin(u * 7.4 + .5 + v * 1.1) * (.35 + .65 * v) + .005 * math.sin(u * 17 + 2.1 * v) * v + .020 * v ** 6 - .004 * math.sin(v * 9)


def on_map(mx, my, off=0.0):
    u, v = mx / 3000, my / 2000
    return np.array((MAP['x0'] + u * (MAP['x1'] - MAP['x0']), -cloth(u, v) - off, MAP['z1'] - v * (MAP['z1'] - MAP['z0'])))


def wall_map(s):
    """Empty linen with folds and curl between an upper slat and a turned rod; three more maps wait above, rolled up."""
    n, m = 150, 100
    rows = [[on_map(i / n * 3000, j / m * 2000) for i in range(n + 1)] for j in range(m + 1)]
    uv = [[(i / n, 1 - j / m) for i in range(n + 1)] for j in range(m + 1)]
    fold = array_image('folds', FOLDS)
    g = Nodes('map')
    uv_ = g.add('UVMap').outputs[0]
    values = g.add('SeparateColor', {0: g.add('TexImage', {'Vector': uv_}, image=fold).outputs[0]})
    weave = g.add('TexWave', {'Vector': uv_, 'Scale': 420, 'Distortion': 1.2}).outputs['Fac']
    weave2 = g.add('TexWave', {'Vector': uv_, 'Scale': 280, 'Distortion': 1.2}, bands_direction='Y').outputs['Fac']
    linen = g.add('Math', {0: g.add('Math', {0: weave, 1: weave2}, operation='ADD').outputs[0], 1: .00016}, operation='MULTIPLY').outputs[0]
    low = g.add('Math', {0: values.outputs[1], 1: .026}, operation='MULTIPLY').outputs[0]
    relief = g.add('Bump', {'Height': g.add('Math', {0: low, 1: linen}, operation='ADD').outputs[0], 'Distance': 1}).outputs[0]
    cloth_ = g.finish(g.add('BsdfPrincipled', {'Base Color': rgba(np.array(srgb(PAPER)) ** 1.46), 'Roughness': .82, 'Specular IOR Level': .22, 'Normal': relief}).outputs[0])
    TAGS['cloth'] = [s.grid('wall map', rows, cloth_, uv=uv, angle=180)]
    x0, x1, zt, zb = MAP['x0'] - .03, MAP['x1'] + .03, MAP['z1'], MAP['z0']
    s.box('slat', (x0, -.052, zt - .020), (x1, -.012, zt + .026), M['rail wood'], .006)
    for at in np.linspace(x0 + .15, x1 - .15, 9):
        s.round('tack', (at, -.053, zt + .003), .0065, M['brass'], 12)
    y = on_map(1500, 2000)[1] - .004
    s.tube('rod', [(x0 - .02, y, zb - .012), (x1 + .02, y, zb - .012)], .021, M['rail wood'], 20)
    for e, at in ((-1, x0 - .02), (1, x1 + .02)):
        s.tube('rod end', [(at + e * q, y, zb - .012) for q in (0, .012, .02, .05, .062)], [.021, .012, .029, .027, .004], M['rail wood'], 20)
    for at in (x0 + .35, x1 - .28):
        s.box('bracket', (at - .016, -.13, zt + .026), (at + .016, .0, zt + .045), M['black iron'], .003)
        s.tube('hook', [(at, -.032, zt + .05), (at, -.032, zt + .024)], .005, M['brass'], 8)
    for y, z, r, a0, a1 in ((.064, .078, .033, x0 - .01, x1 + .035), (.122, .118, .033, x0 + .05, x1 + .075), (.058, .150, .033, x0 + .02, x1 - .03)):
        rolled(s, y, zt + z, r, a0, a1)


def rolled(s, y, z, r, a0, a1, ribbons=True):
    spiral = [(r * (1 - .02 * t) * math.cos(t), r * (1 - .02 * t) * math.sin(t)) for t in np.linspace(-.6, 14, 90)]
    s.grid('roll', [[(at, -y + q[0], z + q[1]) for q in spiral] for at in np.linspace(a0, a1, 40)], M['linen'], angle=50)
    for e, at in ((-1, a0), (1, a1)):
        s.tube('core', [(at + .001 * e, -y, z), (at + e * .03, -y, z), (at + e * .034, -y, z)], [.011, .011, .006], M['rail wood'], 14)
    for at in np.linspace(a0 + .5, a1 - .5, 3) if ribbons else ():
        s.tube('ribbon', [(at, -y + (r + .002) * math.cos(t), z + (r + .002) * math.sin(t)) for t in np.linspace(0, math.tau, 30)], .004, M['ribbon'], 6)


# ---------------------------------------------------------------- what stands outside
def outside(s):
    """Harbour and sky. Everything lies on the line of sight through the window; another eye sees it shifted, so the harbour moves along."""
    sky = Nodes('sky')
    uv = sky.add('UVMap').outputs[0]
    v = sky.add('SeparateXYZ', {0: uv}).outputs[1]
    clouds = sky.add('TexNoise', {'Vector': sky.add('VectorMath', {0: uv, 1: (5, 14, 1)}, operation='MULTIPLY').outputs[0], 'Scale': 1.3, 'Detail': 6}).outputs['Fac']
    ramp = sky.add('ValToRGB', {0: v})
    while len(ramp.color_ramp.elements) < 4:
        ramp.color_ramp.elements.new(.5)
    for e, at, c in zip(ramp.color_ramp.elements, (0, .30, .65, 1), NOW['stops']):
        e.position, e.color = at, rgba(srgb(c))
    puff = sky.add('MapRange', {'Value': clouds, 'From Min': .52, 'From Max': .66}).outputs[0]
    mixed = sky.add('Mix', {0: puff, 6: ramp.outputs[0], 7: rgba(srgb(NOW['cloud']))}, data_type='RGBA').outputs[2]
    s.mesh('sky', [(-60, 10, -4), (-60, 260, -4), (-60, 260, 60), (-60, 10, 60)], [(0, 1, 2, 3)], sky.finish(sky.add('Emission', {'Color': mixed, 'Strength': NOW['glow']}).outputs[0]), 0, uv=[(0, 0), (4, 0), (4, 1), (0, 1)])
    shift = {'flat': -.085}.get(PLACE, 0)
    see = lambda tan, depth, z=0: np.array((EYE[0] + (tan + shift) * depth, depth - 6, z))
    far = lambda name, color, wear=.2: lit(name, srgb(color), wear)
    s.mesh('water', [(-90, 8, -3.2), (4, 8, -3.2), (4, 250, -3.2), (-90, 250, -3.2)], [(0, 1, 2, 3)], far('water', NOW['water'], .25), 0)
    bricks, roofs = [far('far ' + c, c) for c in ('#b5553b', '#cf8152', '#a4452f')], [far('far roof ' + c, c) for c in ('#8d3a2c', '#4f6d74')]
    glass = far_glass('far window')
    for i, tan in enumerate(np.arange(-.5645, -.345, .0155)):
        d = 64 + (i % 3) * 3
        w, h = d * .0150, .2 + ((i + 5) * 37 % 10) * .16
        x, y, _ = see(tan, d)
        s.box('house', (x - w / 2, y, -3), (x + w / 2, y + 5, h), bricks[i % 3], .02)
        s.mesh('roof', [(x + a * (w / 2 + .05), y + b, h + c * w * .75) for b in (-.05, 5) for a, c in ((-1, 0), (1, 0), (0, 1))], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], roofs[i % 2], 0)
        for row, fz in enumerate(np.arange(-2.2, h - .5, 1.0)):
            for col, fx in enumerate((-.27, 0, .27)):
                if NOW['panes'] and (i * 7 + row * 5 + col * 3) % 4 == 0:
                    continue
                s.box('pane', (x + fx * w - .09, y - .03, fz), (x + fx * w + .09, y, fz + .5), glass, 0)

    def crane(tan, d, size, color, turn=1):
        m, o = far('crane ' + color, color), see(tan, d, -3)
        p = lambda u, v, w=0: o + np.array((u, w, v)) * size
        for u in (-1, 1):
            for w in (-.7, .7):
                s.tube('leg', [p(u * 1.05, 0, w), p(u * .55, 4.2, w)], .11 * size, m, 6)
        s.box('deck', p(-.9, 4.1, -.8), p(.9, 4.45, .8), m, .01)
        s.box('cab', p(-.7, 4.5, -.6), p(.6, 5.8, .6), m, .03)
        s.box('weight', p(-1.5 * turn if turn > 0 else .6, 4.7, -.5), p(-.7 * turn if turn > 0 else 1.5, 5.5, .5), m, .03)
        a, b = p(.4 * turn, 5.7), p(4.6 * turn, 10.2)
        for w in (-.28, .28):
            s.tube('jib', [a + (0, w * size, 0), b], .07 * size, m, 6)
            s.tube('jib', [a + (-.55 * size * turn, w * size, .15 * size), b], .05 * size, m, 6)
        for i in range(9):
            t, q = i / 9, (i + 1) / 9
            s.tube('brace', [a + (b - a) * t, a + (-.55 * size * turn * (1 - q), 0, .15 * size) + (b - a) * q], .03 * size, m, 5)
        s.tube('rope', [b, b - np.array((0, 0, 5.2 * size))], .025 * size, m, 5)
        s.tube('mast', [p(-.3 * turn, 5.8), p(-.5 * turn, 8.0), b], .04 * size, m, 5)
    crane(-.338, 46, .78, '#cf5a38', -1)
    crane(-.372, 74, .80, '#4f8a90')
    crane(-.462, 58, .80, '#d8a040')

    def ship(tan, d, hull_, seed):
        hull, red, o = far('hull ' + hull_, hull_), far('water line', '#c9482f'), see(tan, d, -3.1)
        for z0, z1, m in ((-.1, .25, red), (.25, 1.35, hull)):
            s.mesh('hull', [o + np.array(q) for q in ((-3.1, 0, z0), (2.6, 0, z0), (2.9 + z1 * .3, 0, z1), (-3.2, 0, z1), (-3.1, 1.2, z0), (2.6, 1.2, z0), (2.9 + z1 * .3, .6, z1), (-3.2, 1.2, z1))], [(0, 1, 2, 3), (1, 5, 6, 2), (3, 2, 6, 7), (4, 7, 6, 5), (0, 3, 7, 4)], m, 0)
        for i in range(-2, 5):
            for k in range(2 + i % 2):
                s.box('box', o + np.array((-1.5 + i * .78, .1, 1.36 + k * .42)), o + np.array((-.78 + i * .78, .9, 1.76 + k * .42)), far(f'box {(i * 3 + k + seed) % 5}', ('#cf5f3e', '#e0b152', '#7fa39f', '#a9bc70', '#f1e5c9')[(i * 3 + k + seed) % 5]), .01)
    ship(-.345, 38, '#22343c', 0)
    ship(-.505, 40, '#7a2f2a', 2)
    if SEASON == 'summer':
        sail = far('sail', '#fff6e2', .05)
        for tan, d in ((-.325, 30), (-.415, 34), (-.452, 26)):
            o = see(tan, d, -3.0)
            s.mesh('sail', [o + np.array(q) for q in ((0, 0, .1), (0, 0, 2.3), (.95, 0, .25), (-.08, 0, .3), (-.08, 0, 1.9), (-.55, 0, .3))], [(0, 2, 1), (3, 4, 5)], sail, 0)
            s.box('boat', o + np.array((-.6, -.1, -.1)), o + np.array((.9, .2, .10)), far('boat', '#b5452f'), .03)
    if SEASON == 'winter':
        flakes = np.random.default_rng(5)
        white = lit('flake', srgb('#ffffff'), 0, low=.9)
        for _ in range(360):
            d = flakes.uniform(6.9, 16)
            at = see(flakes.uniform(-.56, -.28) - shift * (1 - 1 / d * 4), d, EYE[2] + flakes.uniform(-.20, .20) * d)
            s.round('flake', at, .0016 * d * flakes.uniform(.45, 1.15), white, 8)
    if SEASON == 'night':
        s.round('moon', see(-.372, 150, EYE[2] + .118 * 150), 2.1, glow('moon', srgb('#fff2cf'), 2.4), 32)


TWIGS = {
    # colours of the leaves, how many per step on the last twigs and the one before, size
    'spring': (('#f9cfcb', '#f6bdbd'), 5, 3, (.014, .021)), 'summer': (('#6fa84a', '#4c8c3c', '#93c05a'), 6, 4, (.022, .036)),
    'autumn': (('#e08a2c', '#cf5a2a', '#e8b640'), 2, 1, (.022, .038)), 'winter': ((), 0, 0, (0, 0)), 'night': ((), 0, 0, (0, 0)),
}


def branch(s, starts, seed=7, gobo=False, name=None):
    """A branch before the window, dressed for the season: blossom in fives, leaves, or a line of snow on bare wood."""
    own = np.random.default_rng(seed)
    colors, last, inner, (small, large) = TWIGS[SEASON]
    dress = [([], [], lit(f'leaf {c}', srgb(c), low=.62)) for c in colors]
    heart, bark, snow = lit('heart', srgb('#d9707a')), lit('bark', srgb('#6d5040')), lit('snow', srgb('#f4f8ff'), .04, low=.72)
    hearts, made = [], []

    def leaf(p, size):
        verts, faces, _ = dress[own.integers(len(dress))]
        n = own.normal(size=3); n[1] -= 1.1; n[0] += .8; n /= np.linalg.norm(n)
        a = np.cross(n, (0, 0, 1)); a /= np.linalg.norm(a); b = np.cross(n, a)
        if SEASON == 'spring':
            for k in range(5):
                t = k / 5 * math.tau + own.uniform(0, .3)
                d, e = a * math.cos(t) + b * math.sin(t), -a * math.sin(t) + b * math.cos(t)
                i = len(verts)
                verts.extend([p, p + (d * .55 + e * .40) * size + n * size * .2, p + (d + e * .22) * size + n * size * .32, p + (d - e * .22) * size + n * size * .32, p + (d * .55 - e * .40) * size + n * size * .2])
                faces.append((i, i + 1, i + 2, i + 3, i + 4))
            hearts.append(p)
            return
        t = own.uniform(0, math.tau)
        d, e = a * math.cos(t) + b * math.sin(t), -a * math.sin(t) + b * math.cos(t)
        i = len(verts)
        verts.extend([p, p + (d * .7 + e * .42) * size + n * size * .15, p + (d * 1.3 + e * .30) * size, p + d * 1.9 * size - n * size * .15, p + (d * 1.3 - e * .30) * size, p + (d * .7 - e * .42) * size + n * size * .15])
        faces.extend([(i, i + 1, i + 2, i + 3), (i, i + 3, i + 4, i + 5)])

    def grow(p, d, length, r, depth):
        points = [p]
        for _ in range(7):
            d = d + own.normal(size=3) * .16; d /= np.linalg.norm(d)
            points.append(points[-1] + d * length / 7)
        made.append(s.tube('twig', points, np.linspace(r, r * .55, 8), bark, 7))
        if SEASON == 'winter':
            made.append(s.tube('snow', [q + np.array((0, 0, r * .75)) for q in points], np.linspace(r * .95, r * .6, 8), snow, 7))
        if depth:
            for k in (3, 5, 7):
                grow(points[k], d + own.normal(size=3) * .55 + np.array((0, 0, -.12)), length * .62, r * .55, depth - 1)
        if depth < 2 and dress:
            for q in points[1:]:
                for _ in range(inner if depth else last):
                    leaf(q + own.normal(size=3) * .020, own.uniform(small, large))
    for at, way, length, r in starts:
        grow(np.array(at), np.array(way), length, r, 2)
    for verts, faces, material in dress:
        made.append(s.mesh('leaves', verts, faces, material, 0))
    for p in hearts if not gobo else ():
        s.round('heart', p, .0042, heart, 6)
    if gobo:
        for item in made:
            item.visible_camera = False


# ---------------------------------------------------------------- the window
CORNER, ALONG, OUTWARD = np.array((X(238), 0)), np.array((-.7071, -.7071)), np.array((-.7071, .7071))
SLANT = mathutils.Matrix(((ALONG[0], OUTWARD[0], 0, CORNER[0]), (ALONG[1], OUTWARD[1], 0, CORNER[1]), (0, 0, 1, 0), (0, 0, 0, 1)))
SILL_Z, LINTEL, DEEP = 1.00, 2.74, .22
PANES = ((.075, .600), (.735, 1.260))


def slanted(u, o, z):
    """The corner is cut off at 45 degrees and carries the windows: along the wall from the corner, outwards, up."""
    return np.array((*(CORNER + ALONG * u + OUTWARD * o), z))


def window(s):
    def box(name, lo, hi, material, bevel=.006, way=None):
        item = s.box(name, lo, hi, material, bevel)
        item.matrix_world = SLANT @ way if way else SLANT
    z0, z1, edge = SILL_Z, LINTEL, -.2
    for u0, u1 in (*PANES, (1.6, 1.6)):
        box('corner', (edge, 0, 1.18), (u0, DEEP, 3.4), M['wall'], 0); box('corner', (edge, 0, -1), (u0, DEEP, 1.18), M['lacquer'], 0)
        edge = u1
    for i, (u0, u1) in enumerate(PANES):
        box('under', (u0, 0, -1), (u1, DEEP, z0 - .02), M['lacquer'], 0); box('over', (u0, 0, z1), (u1, DEEP, 3.4), M['wall'], 0)
        f0, f1, m = .085, .130, (u0 + u1) / 2
        for lo, hi in (((u0, z0), (u0 + .034, z1)), ((u1 - .034, z0), (u1, z1)), ((u0 + .034, z0), (u1 - .034, z0 + .045)), ((u0 + .034, z1 - .034), (u1 - .034, z1)), ((m - .015, z0 + .045), (m + .015, z1 - .034))):
            box('frame', (lo[0], f0, lo[1]), (hi[0], f1, hi[1]), M['cream'], .005)
        for a, b in ((u0 + .034, m - .015), (m + .015, u1 - .034)):
            way = None
            if SEASON == 'summer' and a > m:
                # the sash on the side of the room stands wide open: a frame of its own, turned about its hinge
                way = mathutils.Matrix.Translation((b, f0, 0)) @ mathutils.Matrix.Rotation(math.radians(104), 4, 'Z') @ mathutils.Matrix.Translation((-b, -f0, 0))
                for lo, hi in (((a, z0 + .047), (a + .026, z1 - .036)), ((b - .026, z0 + .047), (b, z1 - .036)), ((a, z0 + .047), (b, z0 + .080)), ((a, z1 - .066), (b, z1 - .036))):
                    box('sash', (lo[0], f0 + .004, lo[1]), (hi[0], f1 - .004, hi[1]), M['cream'], .004, way)
            for z, h in ((z0 + 1.16, .034), (z0 + .58, .020)):
                box('bar', (a, f0 + .006, z), (b, f1 - .006, z + h), M['cream'], .004, way)
        box('handle', (m - .010, f0 - .03, z0 + .62), (m + .010, f0 - .002, z0 + .75), M['brass'], .004)
        if PLACE == 'upright':
            continue
        box('window sill', (u0 - .07, -.17, z0 - .036), (u1 + .07, DEEP - .02, z0), M['sill'], .010)
        if SEASON == 'winter':
            drift = np.random.default_rng(3 + i)
            n = 26
            for lo_z, deep0, deep1, high in ((z0, .135, .21, .060), (z0 + 1.194, f0 + .008, f1 - .008, .014), (z0 + .600, f0 + .008, f1 - .008, .012)):
                top = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, 7), drift.uniform(.55, 1.0, 7)) * high
                rows = [[slanted(u0 + .036 + (u1 - u0 - .072) * j / (n - 1), deep0 + (deep1 - deep0) * (.5 - .5 * math.cos(t)), lo_z + top[j] * math.sin(t) ** .6) for j in range(n)] for t in np.linspace(.001, math.pi - .001, 9)]
                s.grid('snow', rows, M['snow'], angle=180)


POT = (.13, -.085)


def plant(s, state='well'):
    """The geranium on the sill. Somebody waters it, or nobody does."""
    own = np.random.default_rng(21)
    at = slanted(*POT, SILL_Z)
    s.lathe('pot', [(0, 0), (.046, 0), (.060, .09), (.068, .09), (.068, .113), (.057, .113), (.053, .09), (0, .09)], at, M['clay'], 28)
    count, reach, low, high, size, blooms, droop = {'seedling': (9, .035, .11, .16, .016, 0, 0), 'well': (70, .10, .12, .25, .024, 8, 0), 'grown': (150, .145, .12, .40, .026, 17, 0), 'dry': (26, .11, .07, .20, .020, 2, 1)}[state]
    green = M['dry leaf'] if droop else M['leaf']
    for _ in range(count):
        a, q, h = own.uniform(0, math.tau), own.uniform(.01, reach), own.uniform(low, high)
        c = np.array((at[0] + q * math.cos(a), at[1] + q * math.sin(a), at[2] + max(.075 if droop else .11, h - q * (1.1 if droop else .4))))
        lean = own.normal(size=2) * (1.3 if droop else .5)
        s.mesh('leaf', [c + size * np.array((math.cos(k), math.sin(k), lean[0] * math.cos(k) + lean[1] * math.sin(k))) for k in np.linspace(0, math.tau, 9)[:-1]], [tuple(range(8))], green, 0)
        if count < 30:
            s.tube('stalk', [(at[0], at[1], at[2] + .09), (*((c[:2] + at[:2]) / 2), max(c[2], at[2] + .13) + .012 * droop), c], .0018, green, 5)
    for _ in range(blooms):
        a, q = own.uniform(0, math.tau), own.uniform(.0, reach * .8)
        c = np.array((at[0] + q * math.cos(a), at[1] + q * math.sin(a), at[2] + own.uniform(high, high + .08) - .10 * droop))
        s.tube('stalk', [(at[0], at[1], at[2] + .1), c], .002, green, 5)
        for _ in range(14 if not droop else 6):
            s.round('bloom', c + own.normal(size=3) * .012, .0078, M['dry bloom'] if droop else M['bloom'], 8)


def next_window(s):
    """The window beside it lies outside the picture; its cross falls on the map, and a little of the branch before it."""
    away, back = np.array(NOW['sun'][0]), .32
    x, y0, y1, z0, z1 = -2.62 - back, *(np.array((-1.95, -.86)) + away[1] / -away[0] * back), *(np.array((1.52, 3.40)) + away[2] / -away[0] * back)
    for lo, hi in (((x - .02, -7, -2), (x, y0, 4.4)), ((x - .02, y1, -2), (x, 3, 4.6)), ((x - .02, y0, -2), (x, y1, z0)), ((x - .02, y0, z1), (x, y1, 4.4)), ((x - .02, (y0 + y1) / 2 - .03, z0), (x, (y0 + y1) / 2 + .03, z1)), ((x - .02, y0, z0 + 1.18), (x, y1, z0 + 1.23)), ((x - .02, y0, z0 + .57), (x, y1, z0 + .595))):
        s.box('shade', lo, hi, M['cream'], 0).visible_camera = False


# ---------------------------------------------------------------- on the wall
QUAD = {}


def blackboard(s, a, b, c, d):
    """Slate that has been wiped for decades, its frame, and a tray for chalk, sponge and the armband."""
    g = Nodes('slate')
    place = g.add('TexCoord').outputs['Object']
    wipes = g.add('TexNoise', {'Vector': g.add('VectorMath', {0: place, 1: (1.0, 1, 3.4)}, operation='MULTIPLY').outputs[0], 'Scale': 2.1, 'Detail': 7, 'Distortion': 1.6}).outputs['Fac']
    dust = g.add('MapRange', {'Value': wipes, 'From Min': .42, 'From Max': .74, 'To Min': 0, 'To Max': .26}).outputs[0]
    color = g.add('Mix', {0: dust, 6: rgba(srgb('#1f4a41')), 7: rgba(srgb('#8fae9f'))}, data_type='RGBA').outputs[2]
    s.box('board', (a, -.030, c), (b, -.004, d), g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': .62, 'Specular IOR Level': .25}).outputs[0]), .002)
    w = .036
    for lo, hi in (((a - w, c - w), (a, d + w)), ((b, c - w), (b + w, d + w)), ((a - w, d), (b + w, d + w)), ((a - w, c - w), (b + w, c))):
        s.box('board frame', (lo[0], -.050, lo[1]), (hi[0], 0, hi[1]), M['oak'], .006)
    top = c - w + .010
    s.box('ledge', (a - w, -.135, top - .022), (b + w, -.0, top), M['oak'], .006)
    for at, color_, turn in ((a + .060, '#f5f2ea', .1), (a + .118, '#e7c04e', -.25)):
        q, e = np.array((at, -.098, top + .008)), np.array((math.cos(turn), math.sin(turn), 0)) * .028
        s.tube('chalk', [q - e, q + e], .0075, plain('chalk ' + color_, srgb(color_), .9), 12)
    s.box('sponge', (a + .165, -.115, top), (a + .255, -.045, top + .042), plain('sponge', srgb('#e3b04b'), .95, wear=.4, scale=60, bump=.006), .012)
    QUAD['board'] = [(a, -.030, d), (b, -.030, d), (b, -.030, c), (a, -.030, c)]
    QUAD['tray'] = [(a - w, -.135, top), (b + w, -.135, top), (b + w, -.135, top - .022), (a - w, -.135, top - .022)]
    BOARD.update(a=a, b=b, c=c, d=d, top=top)
    tucked(s, (b + .010, -.055, d + .022))


BOARD = {}


def tucked(s, at):
    """Every season somebody sticks something behind the corner of the board."""
    at = np.array(at, float)
    own = np.random.default_rng(12)
    flat_leaf = lambda c, way, size, material, wide=.45: s.mesh('leaf', [c, c + (way * .5 + np.array((-way[2], 0, way[0])) * wide) * size, c + way * size * 1.1 + np.array((0, -.006, 0)), c + (way * .5 - np.array((-way[2], 0, way[0])) * wide) * size], [(0, 1, 2, 3)], material, 0)
    if SEASON == 'summer':
        c = at + np.array((-.055, -.022, -.030))
        s.tube('stalk', [at + np.array((.03, .03, .12)), at + np.array((.012, -.004, .05)), c + np.array((0, .006, 0))], .006, M['stem'], 8)
        for ring, size, n in ((0, .062, 15), (1, .052, 13)):
            for k in range(n):
                t = k / n * math.tau + ring * .2
                flat_leaf(c + np.array((math.cos(t) * .022, -.004 * ring, math.sin(t) * .022)), np.array((math.cos(t), -.10 - .2 * ring, math.sin(t))), size, M['sunflower'], .30)
        blob(s, 'seeds', c + np.array((0, -.006, 0)), (.030, .014, .030), M['seeds'])
        flat_leaf(at + np.array((.01, -.006, .05)), np.array((.8, -.1, -.35)), .09, M['leaf'])
        return
    if SEASON == 'night':
        return
    if SEASON == 'winter':
        for way, long_ in ((np.array((-.95, -.06, -.30)), .24), (np.array((-.35, -.06, -.95)), .22), (np.array((-.75, -.08, -.72)), .17)):
            way /= np.linalg.norm(way)
            tip = at + way * long_
            s.tube('twig', [at + np.array((.01, .02, .03)), at, tip], .0035, M['twig'], 6)
            verts, faces = [], []
            for _ in range(240):
                p = at + way * long_ * own.uniform(.04, 1)
                side = np.array((-way[2], 0, way[0])) * own.choice((-1, 1)) + way * .9 + np.array((0, own.uniform(-.7, .15), 0))
                side /= np.linalg.norm(side)
                e, k = np.cross(side, (0, 1, 0)) * .0034, len(verts)
                verts += [p - e, p + e, p + side * own.uniform(.034, .050)]
                faces.append((k, k + 1, k + 2))
            s.mesh('needles', verts, faces, M['fir'], 0)
        c = at + np.array((-.075, -.030, -.075))
        for k in range(8):
            t = k / 8 * math.pi
            e = np.array((math.cos(t), 0, math.sin(t))) * (.052 if k % 2 else .040)
            s.tube('straw', [c - e, c + e], .0026, M['straw'], 6)
        s.round('star knot', c + np.array((0, -.004, 0)), .0070, M['ribbon'], 12)
        return
    for way, long_ in ((np.array((-.9, -.10, -.10)), .20), (np.array((-.55, -.10, -.75)), .24)):
        way /= np.linalg.norm(way)
        points = [at + np.array((.02, .02, .05)), at, at + way * long_ * .5 + np.array((0, -.006, .012)), at + way * long_]
        s.tube('twig', points, (.0045, .0042, .0032, .0018), M['twig'], 7)
        for k in range(9 if SEASON == 'spring' else 6):
            t = (k + 1) / (9 if SEASON == 'spring' else 6)
            p = at + way * long_ * t + np.array((own.uniform(-.014, .014), -.010, own.uniform(-.014, .014)))
            if SEASON == 'spring':
                for j in range(5):
                    a = j / 5 * math.tau + k
                    flat_leaf(p, np.array((math.cos(a), -.35, math.sin(a))), .018, M['petal'], .52)
                s.round('heart', p + np.array((0, -.004, 0)), .0042, M['ribbon'], 8)
            else:
                a = own.uniform(0, math.tau)
                for j, size in ((-1, .040), (0, .058), (1, .040)):
                    flat_leaf(p, np.array((math.cos(a + j * .75), -.22, math.sin(a + j * .75))), size, M[('leaf orange', 'leaf red', 'leaf yellow')[k % 3]], .34)


def cork_board(s, a, b, c, d):
    g = Nodes('cork')
    value = g.add('SeparateColor', {0: g.add('TexVoronoi', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 150}).outputs['Color']}).outputs[0]
    tone_ = g.add('Mix', {0: value, 6: rgba(srgb('#b07d4c')), 7: rgba(srgb('#d8ab74'))}, data_type='RGBA').outputs[2]
    m = g.finish(g.add('BsdfPrincipled', {'Base Color': tone_, 'Roughness': .95, 'Normal': g.add('Bump', {'Height': value, 'Distance': .0015}).outputs[0]}).outputs[0])
    w = min(.026, (b - a) * .07)
    s.box('cork frame', (a, -.026, c), (b, 0, d), M['oak'], .006)
    s.box('cork', (a + w, -.030, c + w), (b - w, -.01, d - w), m, 0)
    QUAD['notice'] = [(a + w, -.030, d - w), (b - w, -.030, d - w), (b - w, -.030, c + w), (a + w, -.030, c + w)]
    for x, z, color in ((b - w - .030, c + w + .028, 'pin red'), (b - w - .058, c + w + .020, 'pin blue')):
        s.round('spare pin', (x, -.036, z), .008, M[color], 14)


def hooks(s, x0, x1, z, size=1.0):
    """Jersey and scarf of somebody who has gone to the gym already."""
    s.box('hook rail', (x0, -.030, z - .045 * size), (x1, 0, z + .045 * size), M['oak'], .006)
    for t in (.28, .80):
        x = x0 + (x1 - x0) * t
        s.tube('hook', [(x, -.03, z), (x, -.085 * size, z - .012), (x, -.105 * size, z - .038), (x, -.09 * size, z - .064), (x, -.065 * size, z - .058)], .007 * size, M['brass'], 8)
    at = (x0 + (x1 - x0) * .28, -.105 * size, z - .050)
    put(s, lambda: shirt(s, (0, 0, 0), M['school cloth'], M['cloth']), SIZE(size), MOVE(at))
    nail = (x0 + (x1 - x0) * .80, -.085 * size, z - .045)
    for side, length in ((-1, .66), (1, .50)):
        for k in range(6):
            a, b = k / 6, (k + 1) / 6
            s.grid('scarf', [[(nail[0] + side * (.012 + .045 * min(1, v * 3)) * size + w * .046 * size, nail[1] - (.016 * math.sin(v * 9 + w * 2 + side) + .012 * abs(w)) * size, nail[2] - (v * length + .012 * w * w) * size) for w in np.linspace(-1, 1, 7)] for v in np.linspace(a, b, 5)], M['school cloth'] if (k + (side > 0)) % 2 else M['cloth'], angle=180)


def clock(s, x, z, r=.15):
    """Five to three. It has been five to three for years."""
    ring = lambda radius, y, n=48: [(x + radius * math.cos(t), y, z + radius * math.sin(t)) for t in np.linspace(0, math.tau, n, endpoint=False)]
    s.grid('clock rim', [ring(r, 0), ring(r, -.045), ring(r * .97, -.054), ring(r * .90, -.050), ring(r * .89, -.030)], M['oak'], close_v=True, angle=40)
    s.mesh('clock face', ring(r * .90, -.030), [tuple(range(48))], M['glaze'], 0)
    for k in range(12):
        t = k / 12 * math.tau
        s.tube('mark', [(x + q * r * math.cos(t), -.032, z + q * r * math.sin(t)) for q in ((.70, .82) if k % 3 == 0 else (.76, .82))], .0045 if k % 3 == 0 else .0028, M['black'], 6)
    for t, long_, thick in ((math.radians(90 - 87), .48, .0052), (math.radians(90 - 330), .70, .0038)):
        s.tube('hand', [(x - .1 * r * math.cos(t), -.038, z - .1 * r * math.sin(t)), (x + long_ * r * math.cos(t), -.038, z + long_ * r * math.sin(t))], thick, M['black'], 6)
    s.round('pin', (x, -.040, z), .008, M['ribbon'], 12)


# ---------------------------------------------------------------- things
def put(s, make, *steps):
    """Builds something at the origin and brings it to its place: scale, turns and moves one after the other."""
    before = set(s.collection.objects)
    make()
    way = mathutils.Matrix()
    for step in steps:
        way = step @ way
    for item in set(s.collection.objects) - before:
        item.data.transform(way)


MOVE = mathutils.Matrix.Translation
SIZE = lambda k: mathutils.Matrix.Scale(k, 4)
ROLL = lambda angle, axis: mathutils.Matrix.Rotation(angle, 4, axis)


def blob(s, name, at, radii, material, sides=28):
    t, a = np.linspace(.001, math.pi - .001, sides // 2), np.linspace(0, math.tau, sides, endpoint=False)
    return s.grid(name, [[(at[0] + radii[0] * math.sin(k) * math.cos(q), at[1] + radii[1] * math.sin(k) * math.sin(q), at[2] - radii[2] * math.cos(k)) for q in a] for k in t], material, close_v=True, angle=180)


def leaning(s, name, at, w, h, thick, tilt, material, turn=0.0, cover=None):
    """A book that leans back by `tilt`: lower front edge at `at`. Returns the four corners of its cover."""
    c, d = math.cos(tilt), math.sin(tilt)
    p = lambda u, v, q: np.array(at, float) + np.array((u, v * d + q * c, v * c - q * d + max(0, thick * d)))
    corners = [p(u, v, q) for q in (0, thick) for v in (0, h) for u in (-w / 2, w / 2)]
    s.mesh(name, corners, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], material, 30, bevel=.004)
    return [p(-w / 2, h, 0), p(w / 2, h, 0), p(w / 2, 0, 0), p(-w / 2, 0, 0)]


def sandwich(s, at, size=1.0, turn=0.0):
    """Two halves of a cheese roll, cut across: loaf with a crust, a frill of lettuce, tomato, cheese that hangs out."""
    crumb, crust = plain('crumb', srgb('#f1dba6'), .95, wear=.18, scale=160, bump=.0016), plain('crust', srgb('#a8672c'), .6, wear=.35, scale=22, bump=.001)
    green, tomato, cheese = plain('salad', srgb('#86ad3f'), .5, wear=.35, scale=30), plain('tomato', srgb('#cf3f2c'), .25, wear=.2, scale=40), plain('cheese', srgb('#f3c03c'), .4, wear=.08)
    c, d = math.cos(turn), math.sin(turn)
    def outline(k, grow=0.0):
        # a slice of a tin loaf, cut from corner to corner: rounded corners, the long side is the cut
        pts = []
        for (x, y), r in (((-.062, -.030), .010), ((.062, -.030), .010), ((.006, .052), .017)):
            n = 9
            a0 = {-.062: math.pi, .062: -math.pi / 2, .006: .55}[x]
            a1 = {-.062: math.pi * 1.5, .062: .55, .006: math.pi * 1.0 - .0}[x]
            for i in range(n):
                t = a0 + (a1 - a0) * i / (n - 1)
                pts.append((x + (r + grow) * math.cos(t), y + (r + grow) * math.sin(t)))
        return pts[:: 1]
    place = lambda x, y, z: (at[0] + (x * c - y * d) * size, at[1] + (x * d + y * c) * size, at[2] + z * size)
    def slab(z, h, grow, material, wave=0.0, puff=.0):
        rows = []
        for q, g_ in ((0, -.5), (0, -.004), (.18, 0), (.5, puff), (.82, 0), (1, -.004), (1, -.5)):
            ring = outline(0, grow + (g_ if g_ > -.4 else 0))
            if g_ < -.4:
                mid = np.mean(ring, 0); ring = [tuple(mid + (np.array(p) - mid) * .02) for p in ring]
            rows.append([place(x, y, z + q * h + (wave * math.sin(i * 1.9) if g_ > -.4 else 0)) for i, (x, y) in enumerate(ring)])
        s.grid('sandwich', rows, material, close_v=True, angle=60)
    z = .0
    def bread(z):
        slab(z, .017, .0, crumb, puff=.0015)
        ring = outline(0, .0008)
        loop = [place(x, y, z + .0085) for x, y in ring[8:]] + [place(*ring[0], z + .0085)]
        for w_ in (-.0055, 0, .0055):
            s.tube('crust', [np.array(p) + (0, 0, w_ * size) for p in loop], .0042 * size, crust, 8)
    bread(0)
    slab(.018, .003, .009, green, .0022); slab(.021, .002, .005, green, .003)
    for x, y in ((-.034, -.022), (.004, -.026), (.040, -.022), (.006, .016)):
        px, py, pz = place(x, y, .0235)
        s.lathe('tomato', [(0, 0), (.020 * size, 0), (.0222 * size, .0025 * size), (.020 * size, .005 * size), (0, .005 * size)], (px, py, pz), tomato, 24)
    slab(.0290, .0036, .0065, cheese, .0008)
    bread(.0330)


def crumpled(s, x0, x1, y0, y1, z):
    """Sandwich paper that has been folded and opened again."""
    n, rows, uv = 46, [], []
    bumps = fbm((n + 1, n + 1), (6, 6)) - .5
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            u, v = i / n, j / n
            edge = max(abs(u - .5), abs(v - .5)) * 2
            row.append((x0 + (x1 - x0) * u + .016 * math.sin(v * 9), y0 + (y1 - y0) * v + .012 * math.sin(u * 8 + 1), z + .004 * abs(bumps[j, i]) * 2 + .020 * max(0, edge - .72) ** 1.5 * (1 + 2 * bumps[j, i]) + .0015 * (abs((u * 3) % 1 - .5) < .05)))
            uv.append((u, v))
        rows.append(row)
    g = Nodes('sandwich paper')
    uv_ = g.add('SeparateXYZ', {0: g.add('UVMap').outputs[0]}).outputs
    m = lambda op, a, b=0: g.add('Math', {0: a, 1: b}, operation=op).outputs[0]
    check = m('MULTIPLY', m('ADD', m('GREATER_THAN', m('FRACT', m('MULTIPLY', uv_[0], 11)), .5), m('GREATER_THAN', m('FRACT', m('MULTIPLY', uv_[1], 11)), .5)), .5)
    color = g.add('Mix', {0: check, 6: rgba(srgb('#f6efdd')), 7: rgba(srgb('#e08a72'))}, data_type='RGBA').outputs[2]
    s.grid('sandwich paper', rows, g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': .6}).outputs[0]), uv=uv, angle=30)


def enamel(s, at, size, turn):
    at = np.array(at, float)
    wall = lambda profile: [(k * size, h * size) for k, h in profile]
    s.lathe('mug', wall([(0, 0), (.034, 0), (.0385, .003), (.0405, .010), (.0412, .092), (.0395, .092)]), tuple(at), M['mug blue'])
    s.lathe('mug band', wall([(.0411, .050), (.0419, .0505), (.0421, .0705), (.0413, .071)]), tuple(at), M['cloth'])
    s.lathe('mug inside', wall([(.0392, .093), (.0385, .030), (.030, .018), (0, .018)]), tuple(at), M['white'])
    s.tube('mug rim', [tuple(at + np.array((.0410 * math.cos(t), .0410 * math.sin(t), .0935)) * size) for t in np.linspace(0, math.tau, 49)], .0024 * size, M['dark'], 10)
    out = np.array((math.cos(turn), math.sin(turn), 0))
    ear = np.array(((.038, .080), (.050, .084), (.064, .080), (.071, .066), (.070, .048), (.060, .033), (.048, .026), (.038, .024)))
    soft = []
    for i in range(len(ear) - 1):
        a, b, c, d = ear[max(0, i - 1)], ear[i], ear[i + 1], ear[min(len(ear) - 1, i + 2)]
        soft += [.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q ** 3) for q in np.linspace(0, 1, 6, endpoint=False)]
    soft.append(ear[-1])
    s.tube('mug ear', [at + (out * r + np.array((0, 0, h))) * size for r, h in soft], .0055 * size, M['mug blue'], 14)


def book(s, at, w, h, tilt, swing=0.0):
    """The squad's exercise book leans on what is behind it. `swing` opens its cover about the spine on the left."""
    c, d, o = math.cos(tilt), math.sin(tilt), np.array(at, float)
    flat_ = lambda u, v, q: o + np.array((u, v * d + q * c, v * c - q * d + .03 * d))

    def cover(u, v, q):
        r, a = u + w / 2, swing
        return flat_(-w / 2 + r * math.cos(a) + q * math.sin(a), v, q * math.cos(a) - r * math.sin(a))

    def sheet(u0, u1, v0, v1, q, material, r=.012, p=flat_, thick=.0035):
        pts = []
        for cx, cy, a0 in ((u1 - r, v1 - r, 0), (u0 + r, v1 - r, 90), (u0 + r, v0 + r, 180), (u1 - r, v0 + r, 270)):
            pts += [(cx + r * math.cos(math.radians(a0 + k * 15)), cy + r * math.sin(math.radians(a0 + k * 15))) for k in range(7)]
        n = len(pts)
        s.mesh('leaf', [p(u, v, q) for u, v in pts] + [p(u, v, q + thick) for u, v in pts], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], material, 30, uv=[((u - u0) / (u1 - u0), (v - v0) / (v1 - v0)) for u, v in pts] * 2)
    for k in range(5):
        sheet(-w / 2 + .006, w / 2 - .005 - .001 * (k % 2), .005, h - .005, .0045 + k * .0036, M['ruled'] if k == 0 else M['pages'], .010)
    sheet(-w / 2, w / 2, 0, h, 0, M['marbled'], .012, cover)
    sheet(-w / 2, w / 2, 0, h, .024, M['school dark'], .012)
    # cloth spine, corners, label and the empty shield; the page writes and paints on them
    sheet(-w / 2, -w / 2 + .030, 0, h, -.0006, M['school dark'], .004, cover, .0006)
    for u, v, a, b in ((w / 2, h, -1, -1), (w / 2, 0, -1, 1)):
        tri = [cover(u + a * .034, v, -.0008), cover(u, v, -.0008), cover(u, v + b * .034, -.0008)]
        s.mesh('book corner', tri, [(0, 1, 2)], M['school dark'], 0)
    u0, u1, v0, v1 = -w * .375, w * .265, h * .47, h * .87
    lean = lambda u, v, q: cover(*(np.array((u, v)) @ np.array(((math.cos(.02), math.sin(.02)), (-math.sin(.02), math.cos(.02))))), q)
    sheet(u0, u1, v0, v1, -.0014, M['label edge'], .006, lean, .0006)
    sheet(u0 + .004, u1 - .004, v0 + .004, v1 - .004, -.0020, M['label'], .004, lean, .0006)
    shield = [(-.5, .5), (.5, .5), (.5, -.12), (.30, -.36), (0, -.56), (-.30, -.36), (-.5, -.12)]
    cu, cv, size = w * .335, h * .30, h * .34
    for grow, q, material in ((1.0, -.0014, 'label'), (.82, -.0020, 'school cloth')):
        s.mesh('shield', [cover(cu + x * size * .84 * grow, cv + z * size * grow, q) for x, z in shield], [tuple(range(7))], M[material], 0)
    if not swing:
        s.tube('elastic', [flat_(w / 2 - .030, v, q) for v, q in ((-.001, .020), (-.002, -.002), (h * .5, -.0045), (h + .002, -.002), (h + .001, .022))], .0034, M['elastic'], 8)
    if not swing and 'book' not in QUAD:
        corners = lambda u0, u1, v0, v1, p=cover, q=0.0: [tuple(p(u, v, q)) for u, v in ((u0, v1), (u1, v1), (u1, v0), (u0, v0))]
        QUAD['book'] = corners(-w / 2, w / 2, 0, h)
        QUAD['bookLabel'] = corners(u0 + .004, u1 - .004, v0 + .004, v1 - .004, lean)
        QUAD['bookShield'] = corners(cu - size * .42, cu + size * .42, cv - size * .56, cv + size * .5)
        QUAD['bookPage'] = corners(-w / 2 + .012, w / 2 - .006, .006, h - .006)
        for i, (u, turn, up) in enumerate(((-w * .281, .10, .090), (.002, -.05, .100), (w * .281, .07, .086))):
            a, b, e, f = .051 * math.cos(turn), .051 * math.sin(turn), .064 * math.cos(turn), .064 * math.sin(turn)
            QUAD[f'photo{i + 1}'] = [tuple(flat_(u + x * a - z * f, h + up - .064 + x * b + z * e, .010)) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]


def ruled(g):
    uv = g.add('SeparateXYZ', {0: g.add('UVMap').outputs[0]}).outputs
    m = lambda op, a, b=0: g.add('Math', {0: a, 1: b}, operation=op).outputs[0]
    lines = m('LESS_THAN', m('FRACT', m('MULTIPLY', uv[1], 13)), .07)
    paper = g.add('Mix', {0: m('MULTIPLY', lines, .55), 6: rgba(srgb('#f4ead2')), 7: rgba(srgb('#7fa9c4'))}, data_type='RGBA').outputs[2]
    margin = m('LESS_THAN', m('ABSOLUTE', m('SUBTRACT', uv[0], .13)), .005)
    return g.add('Mix', {0: margin, 6: paper, 7: rgba(srgb('#cf6a5c'))}, data_type='RGBA').outputs[2]


def calendar(s, at, w, h, tilt):
    """A tent of card with a spiral; the page prints the leaf."""
    c = QUAD['calendar'] = [tuple(p) for p in leaning(s, 'calendar', at, w, h, .006, tilt, M['card'])]
    leaning(s, 'calendar back', (at[0], at[1] + 2 * h * math.sin(tilt), at[2]), w, h, .004, -tilt, M['card'])
    for u in np.linspace(.06, .94, 14):
        p = np.array(c[0]) + (np.array(c[1]) - c[0]) * u
        s.tube('spiral', [p + np.array((0, .012 + .013 * math.cos(k), .015 * math.sin(k))) for k in np.linspace(0, math.tau, 14)], .0018, M['steel'], 6)


def bell(s, at, size, tilt=0.0):
    """The hand bell of the caretaker, who does not trust electricity."""
    def make():
        s.lathe('bell', [(.0, .083), (.012, .084), (.022, .080), (.027, .068), (.030, .045), (.036, .022), (.048, .006), (.050, .0), (.046, .0), (.033, .020), (.026, .045), (.022, .066), (0, .074)], (0, 0, 0), M['brass'], 40)
        s.lathe('handle', [(.007, .082), (.0075, .092), (.0095, .100), (.0085, .118), (.011, .140), (.0115, .152), (.007, .162), (0, .164)], (0, 0, 0), M['rail wood'], 24)
        s.round('clapper', (-tilt * .05, 0, .004), .009, M['dark'], 14)
    put(s, make, SIZE(size), MOVE((0, 0, .004 * size)), ROLL(tilt, 'Y'), MOVE(tuple(at)))


def armband(s, x0, x1, z0, high, y=-.055):
    """The captain's armband: a loop of padded elastic with two seams and a closed end, its back a little higher than its
    front, so that one looks into it. It waits on the tray until there is a next step."""
    w, deep, thick = x1 - x0, .052, .007
    bend = deep / 2
    seam = lambda v, at, soft: math.exp(-((v - at) / soft) ** 2)
    ends = (.026, .925, .972)

    def front(u, v):
        """How far the padding stands out at this spot of the front."""
        pad = .019 * (1 - abs(2 * v - 1) ** 5) * (1 - abs(2 * u - 1) ** 14)
        pulled = .0055 * (seam(v, .13, .035) + seam(v, .87, .035)) + .0050 * sum(seam(u, k, .006) for k in ends[1:])
        near = max(seam(v, .13, .16), seam(v, .87, .16), *(seam(u, k, .05) for k in ends[1:]))
        ripple = .0016 * near * math.sin(u * 88 + 3 * math.sin(u * 23)) + .0022 * math.sin(u * 9 + v * 3)
        return .004 + pad - pulled + ripple

    def rim(t, v, inside=0.0):
        """Once around: front from left to right, then back again behind."""
        long = w - 2 * bend
        way = t * 2 * (long + math.pi * bend)
        r = bend - inside
        if way < long:
            x, q, out = bend + way, -r, (0, -1)
        elif way < long + math.pi * bend:
            a = (way - long) / bend - math.pi / 2
            x, q, out = bend + long + r * math.cos(a), r * math.sin(a), (math.cos(a), math.sin(a))
        elif way < 2 * long + math.pi * bend:
            x, q, out = bend + long - (way - long - math.pi * bend), r, (0, 1)
        else:
            a = (way - 2 * long - math.pi * bend) / bend + math.pi / 2
            x, q, out = bend + r * math.cos(a), r * math.sin(a), (math.cos(a), math.sin(a))
        u, back = x / w, (q / bend + 1) / 2
        puff = 0 if inside else front(min(max(u, 0), 1), v) * max(0, -out[1])
        up = z0 + high * v * (.90 - .04 * back) + high * .19 * back + .004 * math.sin(u * 5) * (1 - back) - .006 * math.sin(u * math.pi) * back
        return (x0 + x + out[0] * puff, y + q + out[1] * puff, up)
    around_, up_ = 260, 30
    outer = [[rim(j / around_, i / up_) for i in range(up_ + 1)] + [rim(j / around_, 1, thick * .7)] for j in range(around_ + 1)]
    inner = [[rim(j / around_, i / up_, thick * .7) for i in range(up_, -1, -1)] for j in range(around_ + 1)]
    s.grid('armband', outer, M['lime cloth'], angle=70)
    s.grid('armband inside', inner, M['lime inside'], angle=70)
    share = lambda u: (w * u - bend) / (2 * (w - 2 * bend + math.pi * bend))
    face = lambda u, v, lift=0: np.array(rim(share(u), v)) + np.array((0, -lift, 0))
    for v in (.13, .87):
        count = int(w / .019)
        for k in range(count):
            u = (k + .5) / count
            if .075 < u < .925:
                s.tube('stitch', [face(u - .0055 / w, v, -.0004), face(u, v, .0014), face(u + .0055 / w, v, -.0004)], .0019, M['lime thread'], 5)
    for v in np.linspace(.19, .81, int(high / .018)):
        s.tube('stitch', [face(.924, v - .005 / high, -.0004), face(.924, v, .0014), face(.924, v + .005 / high, -.0004)], .0019, M['lime thread'], 5)
    QUAD['armband'] = [tuple(face(u, v)) for u, v in ((.09, .82), (.90, .82), (.90, .18), (.09, .18))]


def fruit(s, at):
    """Beside the cup lies what the season gives: an apple, lemonade, chestnuts, a tangerine."""
    x, y, z = at
    if SEASON in ('spring', 'night'):
        s.lathe('apple', [(0, .012), (.018, .004), (.032, .006), (.044, .028), (.046, .050), (.036, .072), (.018, .078), (0, .068)], at, M['apple'], 32)
        s.tube('stalk', [(x, y, z + .066), (x + .008, y, z + .095)], .003, M['rail wood'], 6)
    elif SEASON == 'summer':
        s.lathe('glass', [(0, .002), (.030, .002), (.033, .006), (.040, .122), (.0375, .122), (.031, .010), (0, .009)], at, M['tumbler'], 40)
        s.lathe('lemonade', [(0, .011), (.0300, .011), (.0365, .092), (0, .092)], at, M['lemonade'], 40)
        s.tube('straw', [(x - .020, y, z + .016), (x + .022, y - .006, z + .150), (x + .050, y - .008, z + .172)], .0042, M['ribbon'], 10)
        for k in range(10):
            t0, t1 = k / 10 * math.tau, (k + .84) / 10 * math.tau
            c, r = np.array((x + .036, y - .024, z + .122)), .024
            p = lambda q, t: c + np.array((q * math.cos(t) * .9, -.002 * (q > 0), q * math.sin(t)))
            s.mesh('lemon', [p(.002, t0), p(r * .84, t0), p(r * .84, (t0 + t1) / 2), p(r * .84, t1)], [(0, 1, 2, 3)], M['lemon'], 0)
        s.tube('lemon rim', [(x + .036 + .022 * math.cos(t), y - .0225, z + .122 + .024 * math.sin(t)) for t in np.linspace(0, math.tau, 30)], .0032, M['lemon rim'], 8)
    elif SEASON == 'autumn':
        for dx, dy, r, t in ((-.030, .0, .026, 0), (.028, .022, .024, 1), (.016, -.034, .021, 2)):
            blob(s, 'chestnut', (x + dx, y + dy, z + r * .78), (r, r * .9, r * .80), M['chestnut'])
            blob(s, 'chestnut eye', (x + dx - r * .35, y + dy - r * .62, z + r * 1.0), (r * .48, r * .30, r * .36), M['chestnut eye'])
        fallen(s, [(x + .085, y - .02, z)], .050, 3)
    else:
        s.lathe('tangerine', [(0, .006), (.022, .002), (.038, .012), (.046, .032), (.040, .052), (.022, .064), (.006, .062), (0, .059)], at, M['tangerine'], 36)
        blob(s, 'tangerine green', (x, y, z + .062), (.006, .006, .003), M['stem'])
        own = np.random.default_rng(4)
        for k in range(5):
            a = k / 5 * math.tau
            c = np.array((x - .085 + .024 * math.cos(a), y - .018 + .024 * math.sin(a), z + .003))
            s.grid('peel', [[c + np.array((.021 * q * math.cos(t), .021 * q * math.sin(t), .016 * q * q * (1 + .5 * math.sin(t * 2 + k)))) for t in np.linspace(0, math.tau, 12, endpoint=False)] for q in (.05, .5, 1)], M['tangerine'], close_v=True, angle=180)
            _ = own


def fallen(s, spots, size, seed):
    """Leaves or petals that came in through the window."""
    own = np.random.default_rng(seed)
    for x, y, z in spots:
        for _ in range(3 if SEASON == 'spring' else 1):
            a, r = own.uniform(0, math.tau), size * own.uniform(.8, 1.15) * (.34 if SEASON == 'spring' else 1)
            c = np.array((x, y, z + .003)) + (np.array((*own.normal(0, size * .7, 2), 0)) if SEASON == 'spring' else 0)
            lobes = ((0, 1.0),) if SEASON == 'spring' else ((-1.5, .62), (-.75, .88), (0, 1.1), (.75, .88), (1.5, .62))
            material = M['petal'] if SEASON == 'spring' else M[('leaf orange', 'leaf red', 'leaf yellow')[own.integers(3)]]
            for turn, long_ in lobes:
                t = a + turn
                d, e = np.array((math.cos(t), math.sin(t), 0)), np.array((-math.sin(t), math.cos(t), 0))
                s.mesh('fallen', [c, c + (d * .5 * long_ + e * .27) * r + (0, 0, r * .05), c + d * long_ * r + (0, 0, r * .22), c + (d * .5 * long_ - e * .27) * r + (0, 0, r * .05)], [(0, 1, 2, 3)], material, 0)
            if SEASON != 'spring':
                s.tube('leaf stalk', [c, c - np.array((math.cos(a), math.sin(a), -.1)) * r * .8], .0018, M['twig'], 5)


def flat_picture(s, name, pixels, x0, x1, y0, y1, z, roughness=.8, turn=0.0):
    c, d, mx, my = math.cos(turn), math.sin(turn), (x0 + x1) / 2, (y0 + y1) / 2
    q = [(mx + (x - mx) * c - (y - my) * d, my + (x - mx) * d + (y - my) * c, z) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    s.mesh(name, q, [(0, 1, 2, 3)], picture(name, pixels, roughness), 0, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])


def drawn(ink, color, strength):
    return np.concatenate([np.ones((*ink.cover.shape, 3), np.float32) * color, ink.cover[..., None] * strength], 2)


def old_marks():
    """What generations of pupils cut into the desk: a pitch, a heart, and the ink of somebody who was startled. 1000 pixels are a metre."""
    ink = Ink(2900, 1080, 2)
    x, y, w, h = 1560, 560, 330, 300
    for line in (((0, 0), (w, 0), (w, h), (0, h), (0, 0)), ((w / 2, 0), (w / 2, h)), ((0, 90), (46, 90), (46, 210), (0, 210)), ((w, 90), (w - 46, 90), (w - 46, 210), (w, 210))):
        ink.line([(x + a, y + b) for a, b in line], 8)
    ink.ring((x + w / 2, y + h / 2), 34, 51, 8)
    ink.line([(2230 + 62 * math.sin(t) ** 3, 800 - 1.35 * (52 * math.cos(t) - 20 * math.cos(2 * t) - 8 * math.cos(3 * t) - 4 * math.cos(4 * t))) for t in np.linspace(0, math.tau, 40)], 8)
    old = drawn(ink, srgb('#3a1f0c'), .5)
    blot = Ink(2900, 1080, 3)
    for at, rx, ry in (((1900, 905), 30, 32), ((1950, 940), 8, 10), ((1868, 950), 5, 7)):
        blot.ring(at, rx * .5, ry * .5, rx)
    wet = drawn(blot, srgb('#22344f'), .55)
    return np.where((wet[..., 3] > old[..., 3])[..., None], wet, old)


def year_mark(year):
    """One new joke in the desk for every year: the line that started it, the first win, a king, a cup, and sleep."""
    ink = Ink(2900, 1080, 40 + year)
    x, y = ((380, 735), (720, 735), (2010, 785), (2640, 735), (2800, 800))[year - 1]
    high = lambda q: y + (q - y) * 1.62
    line = lambda points, width=9: ink.line([(a, high(b)) for a, b in points], width, waver=.5)
    ring = lambda at, rx, ry, width, *arc: ink.ring((at[0], high(at[1])), rx, ry * 1.62, width, *arc)
    if year == 1:   # tram line 9
        line([(x, y), (x + 190, y), (x + 200, y + 150), (x - 10, y + 150), (x, y)]); line([(x + 8, y + 80), (x + 186, y + 80)]); line([(x + 62, y), (x + 62, y + 80)]); line([(x + 126, y), (x + 126, y + 80)])
        ring((x + 40, y + 158), 15, 22, 9); ring((x + 150, y + 158), 15, 22, 9)
        line([(x + 95, y), (x + 70, y - 60), (x + 120, y - 60)], 7); ring((x + 95, y + 112), 9, 13, 7); line([(x + 104, y + 112), (x + 102, y + 138)], 7)
    elif year == 2:  # one nil
        line([(x, y + 26), (x + 22, y), (x + 22, y + 130)], 12); ring((x + 56, y + 38), 3, 4, 9); ring((x + 56, y + 96), 3, 4, 9); ring((x + 108, y + 66), 26, 62, 12)
        line([(x - 10, y + 158), (x + 150, y + 150)], 8)
    elif year == 3:  # a small king with a ball
        ring((x, y), 26, 34, 8); line([(x - 26, y - 34), (x - 30, y - 86), (x - 10, y - 56), (x, y - 94), (x + 10, y - 56), (x + 30, y - 86), (x + 26, y - 34)]); line([(x, y + 34), (x, y + 100)]); line([(x - 40, y + 76), (x, y + 50), (x + 40, y + 20)])
        line([(x, y + 100), (x - 24, y + 156)]); line([(x, y + 100), (x + 40, y + 140)]); ring((x + 66, y + 146), 15, 20, 7)
    elif year == 4:  # a cup
        line([(x - 44, y), (x + 44, y), (x + 30, y + 78), (x, y + 96), (x - 30, y + 78), (x - 44, y)]); line([(x, y + 96), (x, y + 138)]); line([(x - 34, y + 142), (x + 34, y + 142)], 12)
        ring((x - 48, y + 30), 20, 26, 7, math.pi * .5, math.pi * 1.5); ring((x + 48, y + 30), 20, 26, 7, -math.pi * .5, math.pi * .5)
        for dx in (-70, 0, 70):
            line([(x + dx * .6, y - 24), (x + dx, y - 62)], 7)
    else:  # he sleeps again
        ring((x, y), 46, 60, 8); ring((x - 18, y - 8), 10, 9, 7, .1, math.pi - .1); ring((x + 18, y - 8), 10, 9, 7, .1, math.pi - .1); ring((x, y + 28), 8, 10, 7)
        for dx, dy, k in ((66, -50, 1.0), (104, -92, .75), (134, -126, .55)):
            line([(x + dx, y + dy), (x + dx + 34 * k, y + dy), (x + dx, y + dy + 46 * k), (x + dx + 34 * k, y + dy + 46 * k)], 7)
    # a fresh cut is bright, its upper edge lies in the shade
    dark = np.roll(ink.cover, -4, 0)
    pixels = drawn(ink, srgb('#efcf98'), .85)
    shade = np.clip(dark - ink.cover, 0, 1)[..., None]
    pixels[..., :3] += (np.array(srgb('#3a1f0c')) - pixels[..., :3]) * shade
    pixels[..., 3] = np.maximum(pixels[..., 3], shade[..., 0] * .7)
    return pixels


def tactics_sheet():
    """Squared paper with a plan that works as long as nobody else plays."""
    paper = np.ones((900, 900, 4), np.float32) * (*srgb('#fbf6e6'), 1)
    y, x = np.mgrid[0:900, 0:900]
    for mask, color in ((((x - 20) % 43 < 2.4) | ((y - 20) % 43 < 2.4), '#9cc0d6'), (np.abs(x - 130) < 2.5, '#d9827a')):
        paper[mask, :3] = srgb(color)
    for color, lines, rings in (('#24406e', (((190, 120), (790, 120), (790, 760), (190, 760), (190, 120)), ((190, 440), (790, 440)), ((380, 120), (380, 210), (600, 210), (600, 120)), ((380, 760), (380, 670), (600, 670), (600, 760))), ((490, 440, 80),)),
                                ('#b5402f', (((290, 560), (330, 600)), ((330, 560), (290, 600)), ((640, 560), (680, 600)), ((680, 560), (640, 600)), ((470, 320), (510, 360)), ((510, 320), (470, 360)), ((330, 540), (370, 440), (460, 360), (416, 368)), ((460, 360), (446, 404)), ((640, 540), (640, 400), (530, 330), (570, 360)), ((530, 330), (576, 314))), ())):
        ink = Ink(900, 900, 5)
        for line in lines:
            ink.line(line, 12)
        for cx, cy, r in rings:
            ink.ring((cx, cy), r, width=12)
        paper[..., :3] += (np.array(srgb(color), np.float32) - paper[..., :3]) * ink.cover[..., None]
    return paper


TAGS = {}


def tag(name, s, make):
    """Remembers what `make` builds, so that it can be taken away for a while."""
    before = set(s.collection.objects)
    make()
    TAGS[name] = list(set(s.collection.objects) - before)


# ---------------------------------------------------------------- the three rooms
def wide_things(s):
    t = .75
    blackboard(s, X(1476), X(1908), Z(500), Z(66))
    cork_board(s, X(1706), X(1904), Z(738), Z(560))
    hooks(s, 2.44, 3.16, 2.02)
    clock(s, 2.82, 2.52)
    s.box('desk', (-2.75, -3.6, t - .045), (1.02, -.72, t), M['desk'], .010)
    s.box('student table', (1.07, -1.55, t - .035), (3.65, -.80, t), M['desk light'], .012)
    for x in (1.12, 2.3, 3.4):
        s.tube('leg', [(x, -1.50, 0), (x, -1.50, t - .03)], .016, M['lacquer metal'], 12)
    s.tube('bar', [(1.12, -1.50, t - .09), (3.6, -1.50, t - .09)], .012, M['lacquer metal'], 12)
    flat_picture(s, 'old marks', old_marks(), -1.95, .95, -1.98, -.90, t + .0006, .55)
    flat_picture(s, 'tactics', tactics_sheet(), .30, .62, -1.62, -1.30, t + .0015, .8, .32)
    sandwich(s, (-.90, -1.57, t + .004), 1.25, .12); sandwich(s, (-.755, -1.50, t + .004), 1.25, 2.5)
    crumpled(s, -1.04, -.62, -1.73, -1.36, t + .0015)
    at = lambda v, d: px(v, d)
    z = t
    for i, (c, w, h) in enumerate((('#a8442f', .40, .052), ('#3f7f88', .37, .044), ('#d9a93f', .39, .036), ('#6f8f55', .34, .050))):
        x, y, m = at(560, 4.86) + (i % 2) * .02 - .01, -1.14, plain('book ' + c, srgb(c), .6, wear=.18)
        s.box('cover', (x - w / 2, y, z), (x + w / 2, y + .27, z + .005), m, .002); s.box('cover', (x - w / 2, y, z + h - .005), (x + w / 2, y + .27, z + h), m, .002); s.box('spine', (x - w / 2, y - .006, z), (x + w / 2, y + .004, z + h), m, .004)
        s.box('pages', (x - w / 2 + .008, y + .004, z + .005), (x + w / 2 - .008, y + .262, z + h - .005), M['pages'], .001)
        z += h
    PLACES_.update(book=((at(566, 4.74), -1.26, t), .42, .275, .42), bell=((at(1040, 4.62), -1.38, t), 1.0), plant=True)
    calendar(s, (at(905, 4.70), -1.30, t), .33, .25, .36)
    enamel(s, (at(1120, 4.62), -1.38, t), 1.25, -.5)
    fruit(s, (at(1216, 4.42), -1.58, t))
    for c, a, v in (('#e0b152', .5, 1010), ('#c8402c', .35, 1030)):
        q, e = np.array((at(v, 4.35), -1.65, t + .007)), np.array((math.cos(a), -math.sin(a) * .6, 0))
        s.tube('pencil', [q - e * .11, q + e * .07], .0068, plain('pencil ' + c, srgb(c), .35), 6)
        s.tube('tip', [q + e * .07, q + e * .092], [.0068, .0012], M['pages'], 6)
    s.box('ruler', (at(690, 4.3), -1.70, t), (at(930, 4.3), -1.65, t + .004), plain('ruler', srgb('#e2b866'), .4), .001, turn=-.04)
    if SEASON in ('spring', 'autumn'):
        fallen(s, [(at(v, d), d - 6, t) for v, d in (((360, 4.55), (760, 4.55), (1000, 4.75), (1330, 4.55), (1400, 4.3), (330, 4.3)) if SEASON == 'spring' else ((350, 4.5), (770, 4.5), (1370, 4.35)))], .052, 9)
    QUAD['desk'] = [(-1.95, -.90, t), (.95, -.90, t), (.95, -1.98, t), (-1.95, -1.98, t)]
    s.box('floor', (-3, -9, -.1), (WALL_END, .1, 0), M['desk'], 0)


def near_wall(s):
    s.mesh('low wall', [(-3, -.002, -4), (WALL_END, -.002, -4), (WALL_END, -.002, .1), (-3, -.002, .1)], [(0, 1, 2, 3)], M['lacquer'], 0)


def flat_things(s):
    """A phone held sideways: the map as large as it gets, and on the right everything the thumb needs, on a table close to the eye."""
    near_wall(s)
    blackboard(s, px(1136), px(1666), pz(424), pz(34))
    cork_board(s, px(1446), px(1676), pz(600), pz(476))
    s.box('desk', (-3.2, -3.6, .705), (1.35, -.72, .75), M['desk'], .010)
    d = 3.4
    t = pz(768, d)
    s.box('near table', (px(1088, 3.62), 2.1 - 6, t - .035), (3.4, -2.26, t), M['desk light'], .012)
    PLACES_.update(book=((px(1262, d), d - 6, t), .46, .315, .42), bell=((BOARD['b'] - .050, -.075, BOARD['top']), .80), plant=True)
    calendar(s, (px(1560, d), d - 6, t), .37, .262, .40)
    enamel(s, (px(1000, 5.05), -.95, .75), 1.25, -.5)
    fruit(s, (px(905, 4.95), -1.05, .75))
    s.box('ruler', (px(420, 4.95), -1.06, .75), (px(640, 4.95), -1.01, .754), plain('ruler', srgb('#e2b866'), .4), .001, turn=-.04)
    if SEASON in ('spring', 'autumn'):
        fallen(s, [(px(v, 5.0), -1.0, .75) for v in ((300, 480, 720, 830) if SEASON == 'spring' else (330, 740))] + [(px(1440, d - .1), d - 6.1, t)], .052, 9)
    hooks(s, px(1712), px(1900), pz(150), .62)


def upright_things(s):
    """A phone held upright: map above, board below it, a strip of desk. Left and right of the core a tablet finds the rest of the wall."""
    near_wall(s)
    blackboard(s, px(16), px(724), pz(1432), pz(1074))
    top = pz(1562, 5.2)
    cork_board(s, px(296), px(444), pz(1596), pz(1476))
    s.box('desk', (-3, -3.4, top - .05), (3, -.80, top), M['desk'], .010)
    d = 4.62
    PLACES_.update(book=((px(164, d), d - 6, top), .42, .250, .55), bell=((BOARD['b'] - .030, -.075, BOARD['top']), .80), plant=False)
    calendar(s, (px(572, d), d - 6, top), .42, .250, .50)
    enamel(s, (px(800, 4.7), -1.3, top), 1.25, -.5)
    fruit(s, (px(918, 4.6), -1.4, top))
    hooks(s, px(780), px(1000), pz(1090), .74)
    clock(s, px(-125), pz(1180), .14)
    if SEASON in ('spring', 'autumn'):
        fallen(s, [(px(v, e), e - 6, top) for v, e in ((368, 4.72), (30, 4.5), (700, 4.5), (-90, 4.6), (400, 4.5))], .046, 9)


PLACES_ = {}


def movable(s):
    (at, *shape), (spot, size) = PLACES_['book'], PLACES_['bell']
    tag('book', s, lambda: book(s, at, *shape))
    tag('bell', s, lambda: bell(s, spot, size, {'upright': 0}.get(PLACE, 0)))
    if PLACES_['plant']:
        tag('plant', s, lambda: plant(s))


def area(s, name, at, size, color, power, towards):
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = 'RECTANGLE', size[0], size[1], power, color
    item = bpy.data.objects.new(name, lamp)
    item.location = at
    item.rotation_euler = mathutils.Vector(towards).to_track_quat('-Z', 'Y').to_euler()
    item.visible_camera = item.visible_glossy = False
    s.collection.objects.link(item)


def light(s):
    world = bpy.data.worlds.new('room')
    bpy.context.scene.world = world
    world.color = (0, 0, 0)
    TAGS['sun'] = [sun('sun', *NOW['sun'])]
    area(s, 'sky', (-1.98, -.34, 1.9), (.5, 1.6), *NOW['sky'], (.75, -.62, -.10))
    area(s, 'more windows', (-1.9, -3.9, 2.1), (2.6, 1.8), *NOW['windows'], (.85, .8, -.12))
    area(s, 'room', (1.7, -4.4, 3.0), (2.4, 1.6), *NOW['room'], (-.10, .8, -.52))
    area(s, 'low', (.6, -5.6, 1.2), (3, 1.0), *NOW['low'], (0, 1, 0))
    for at, goal, color, power, wide in NOW.get('lamps', ()):
        lamp = bpy.data.lights.new('lamp', 'SPOT')
        lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = power, color, wide, 1, .16
        item = bpy.data.objects.new('lamp', lamp)
        item.location = at
        item.rotation_euler = (mathutils.Vector(at) - mathutils.Vector(goal)).to_track_quat('Z', 'Y').to_euler()
        item.visible_camera = item.visible_glossy = False
        s.collection.objects.link(item)
    for lo, hi in (((-3, -9, 3.4), (WALL_END, .1, 3.5)), ((WALL_END, -9, 0), (WALL_END + .1, .1, 3.4)), ((-3, -9.1, 0), (WALL_END, -9, 3.4))):
        s.box('shell', lo, hi, M['cream'], 0)


def paints():
    materials()
    c = lambda name, hexa, *a, **k: M.__setitem__(name, plain(name, srgb(hexa), *a, **k))
    c('wall', '#ecd9b2', .8, wear=.14, scale=2.2, bump=.003); c('lacquer', '#3f7d80', .32, wear=.16, scale=3, bump=.0025, coat=.25); c('lacquer line', '#1f3f45', .4); c('lacquer metal', '#35606b', .35, coat=.3)
    c('sill', '#efe6d0', .4, wear=.15); c('linen', '#e6d6b2', .9, wear=.16, scale=30, bump=.002); c('ribbon', '#a8442f', .6); c('black iron', '#20282b', .5)
    c('pages', '#f2e8d0', .8, wear=.12, scale=60); c('card', '#f5ecd6', .7, wear=.05); c('label', '#fbf3de', .8, wear=.05); c('label edge', '#24364a', .8); c('elastic', '#c43d33', .6)
    c('pin red', '#cf3a30', .16, wear=0, coat=.8); c('pin blue', '#2f63a8', .16, wear=0, coat=.8)
    c('clay', '#c0623d', .75, wear=.3); c('leaf', '#5f8b46', .6, wear=.3, scale=20); c('bloom', '#e0452f', .6); c('dry leaf', '#a98a4c', .8, wear=.35, scale=20); c('dry bloom', '#7d4a34', .8); c('stem', '#6d8f45', .6); c('twig', '#6d5040', .8)
    c('petal', '#f9cfcb', .7, wear=.06); c('leaf orange', '#dd8430', .6, wear=.25, scale=30); c('leaf red', '#c24e2a', .6, wear=.25, scale=30); c('leaf yellow', '#e3b03c', .6, wear=.25, scale=30)
    c('sunflower', '#f2b522', .6, wear=.12, scale=40); c('seeds', '#4a2f1c', .9, wear=.5, scale=160, bump=.004); c('fir', '#6f9f63', .6, wear=.3, scale=60); c('straw', '#e7c46e', .6); c('snow', '#f6f9ff', .7, wear=.05)
    c('apple', '#c8402c', .28, wear=.35, scale=6, coat=.4); c('chestnut', '#6e3016', .18, wear=.4, scale=14, coat=.7); c('chestnut eye', '#d8b98c', .7); c('tangerine', '#ee8420', .42, wear=.14, scale=120, bump=.0012)
    c('lemon', '#f6dc62', .4); c('lemon rim', '#efc62e', .5); c('lime cloth', '#c9fa7c', .80, wear=.07, scale=90, bump=.0012, emission=.2); next(n for n in M['lime cloth'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = {'upright': .20, 'flat': .16}.get(PLACE, .10)
    c('lime inside', '#86bd3c', .9, scale=90, bump=.0012)
    c('lime thread', '#55861c', .8)
    g = Nodes('tumbler')
    edge = g.add('LayerWeight', {'Blend': .25}).outputs['Facing']
    M['tumbler'] = g.finish(g.add('MixShader', {0: g.add('MapRange', {'Value': edge, 'To Min': .06, 'To Max': .62}).outputs[0], 1: g.add('BsdfTransparent').outputs[0], 2: g.add('BsdfGlossy', {'Color': (.92, .97, .96, 1), 'Roughness': .06}).outputs[0]}).outputs[0])
    g = Nodes('lemonade')
    M['lemonade'] = g.finish(g.add('BsdfPrincipled', {'Base Color': rgba(srgb('#f7dc74')), 'Roughness': .1, 'Emission Color': rgba(srgb('#f7dc74')), 'Emission Strength': .16}).outputs[0])
    g = Nodes('ruled')
    M['ruled'] = g.finish(g.add('BsdfPrincipled', {'Base Color': ruled(g), 'Roughness': .8}).outputs[0])
    M['mug blue'] = clubbed('school enamel', None, .3, .3)
    M['school cloth'] = clubbed('school cloth', lambda g: g.add('MapRange', {'Value': g.add('TexNoise', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 30, 'Detail': 4}).outputs['Fac'], 'From Min': .3, 'From Max': .7, 'To Min': .95, 'To Max': 1}).outputs[0], .85, bump=.002)
    M['school dark'] = clubbed('school dark', lambda g: g.add('Value').outputs[0], .7)
    next(n for n in M['school dark'].node_tree.nodes if n.type == 'VALUE').outputs[0].default_value = .50
    M['marbled'] = clubbed('marbled', marbled, .55, .1, .0006)
    M['rail wood'], M['oak'] = grain('rail wood', '#8a5530', '#5b3319'), grain('oak', '#c08a50', '#8f5c2e')
    M['desk'], M['desk light'] = grain('desk', '#b47a42', '#8a5528', (1, 9, 9), 2.6, .36, .3), grain('desk light', '#d0a063', '#ab7840', (1, 9, 9), 2.6, .36, .3)


def furnish():
    s = Shapes('room')
    for name, z0, z1, y in (('wall', 1.18, 3.4, 0), ('lacquer', 0, 1.18, -.001)):
        s.mesh('back ' + name, [(MAP['x0'], y, z0), (WALL_END, y, z0), (WALL_END, y, z1), (MAP['x0'], y, z1)], [(0, 1, 2, 3)], M[name], 0)
    s.box('line', (MAP['x0'], -.004, 1.168), (WALL_END, .0, 1.192), M['lacquer line'], .001)
    wall_map(s)
    light(s)
    next_window(s)
    window(s)
    outside(s)
    branch(s, [((-2.90, .55, 2.98), (.80, .05, -.34), .62, .016), ((-2.86, .75, 2.62), (.62, .02, -.30), .40, .012)])
    if PLACE == 'wide':
        branch(s, [((-3.75, .20, 2.95), (.70, .05, -.40), .62, .016)], 11)
    if TWIGS[SEASON][0]:
        # not too much of it, or nobody can read the map
        way = np.array(NOW['sun'][0]) / np.linalg.norm(NOW['sun'][0])
        branch(s, [(tuple(np.array((-2.62, -1.62, 3.55)) + way * .9), (.1, .8, -.7), .8, .016)], 5, gobo=True)
    {'wide': wide_things, 'flat': flat_things, 'upright': upright_things}[PLACE](s)
    movable(s)
    return s


# ---------------------------------------------------------------- pictures
def shot(name, samples=None, box=None, scale=1.0, denoise=True):
    """One linear picture; `box` is a part of it in pixels of the full picture at size 1."""
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.resolution_percentage = round(100 * SCALE * scale)
    w, h = (int(v * scene.render.resolution_percentage / 100) for v in (WIDTH, HEIGHT))
    scene.cycles.samples, scene.cycles.use_denoising = samples or SAMPLES, denoise
    scene.render.use_border = scene.render.use_crop_to_border = box is not None
    if box:
        x0, y0, x1, y1 = cut(box, (h, w))
        scene.render.border_min_x, scene.render.border_max_x = (x0 + .01) / w, (x1 + .01) / w
        scene.render.border_min_y, scene.render.border_max_y = 1 - (y1 - .01) / h, 1 - (y0 - .01) / h
    path = os.path.join(OUT, 'raw', f'{PLACE}-{SEASON}-{name}.exr')
    scene.render.filepath = path
    begin = time.time()
    if 'reuse' not in OPTIONS or not os.path.exists(path):
        bpy.ops.render.render(write_still=True)
    TIMES[name] = round(time.time() - begin, 1)
    pixels = load(path)
    if box and pixels.shape[:2] != (y1 - y0, x1 - x0):
        raise ValueError(f'{name}: {pixels.shape} instead of {(y1 - y0, x1 - x0)}')
    return pixels


def cut(box, shape):
    """Box in pixels of the full picture at size 1, for a picture of this shape."""
    fx, fy = shape[1] / WIDTH, shape[0] / HEIGHT
    return [int(v) for v in (max(0, box[0]) * fx, max(0, box[1]) * fy, min(WIDTH, box[2]) * fx, min(HEIGHT, box[3]) * fy)]


def seen(items, name, box=None):
    """How much of every pixel belongs to these things, behind everything that stands before them."""
    scene, held, own = bpy.context.scene, [], []
    white = glow('white', (1, 1, 1), 1)
    for item in scene.objects:
        if item.type == 'MESH' and item not in items:
            held.append(item)
            item.is_holdout = True
    for item in items:
        own.append(item.data.materials[0])
        item.data.materials[0] = white
    scene.render.film_transparent = True
    part = shot(name, 48, box, denoise=False)[..., 3]
    scene.render.film_transparent = False
    for item, material in zip(items, own):
        item.data.materials[0] = material
    for item in held:
        item.is_holdout = False
    return np.clip(part, 0, 1)


def developed(light_):
    bright = np.minimum(np.maximum(0, light_ - 1.6), 12)
    for sigma, share in ((.003, .05), (.015, .05), (.06, .05)):
        light_ = light_ + share * blur(bright, sigma * .8 * K * SCALE) * np.array((1.0, .94, .82))
    return tone(light_, 1.0)


def filled(shown, hole):
    """The cloth's own picture, continued under whatever stands before it."""
    sure = (hole > .985).astype(np.float32)[..., None]
    out, known = shown * sure, sure
    for sigma in (1.5, 4, 12, 40, 160):
        weight = blur(sure, sigma * SCALE)
        out = np.where(known > .5, out, np.where(weight > .02, blur(shown * sure, sigma * SCALE) / np.maximum(weight, 1e-4), out))
        known = np.maximum(known, (weight > .02).astype(np.float32))
    return out


def freed(shown, hole, under):
    """Takes the cloth out of the edges: what is left is the thing in front and its alpha."""
    a = (1 - hole)[..., None]
    return np.clip(np.where(a > .02, (shown - under * (1 - a)) / np.maximum(a, .02), shown), 0, 1), a[..., 0]


def outline(points):
    """Corner points in pixels of the full picture."""
    return [[round(project(p)[0] * WIDTH, 2), round(project(p)[1] * HEIGHT, 2)] for p in points]


def around(points, margin):
    q = np.array(outline(points))
    return [*(q.min(0) - margin), *(q.max(0) + margin)]


def save_float(name, pixels):
    np.save(os.path.join(OUT, name + '.npy'), np.clip(pixels, 0, 1).astype(np.float16))


def printed(strength):
    """Splits what the light does to a printed sheet into what a browser can do: a saturation and one curve per colour channel
    for the whole sheet, then one picture multiplied over it. Fitted to the real thing on the colours the maps are printed in,
    because the tone curve keeps the hue and a curve per channel does not."""
    ink = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c, _ in INKS])
    weight = np.sqrt([w for _, w in INKS])
    luma = np.array((.2126, .7152, .0722))
    linear = np.where(ink <= .04045, ink / 12.92, ((ink + .055) / 1.055) ** 2.4) ** 1.46
    most = linear.max(1, keepdims=True)
    linear = most - np.minimum(most, (most - linear) * 1.10)
    flat = strength.reshape(-1, 3)
    some = flat[np.random.default_rng(3).choice(len(flat), 400)]
    knots = 17

    def real(light_):
        return tone(linear[:, None] * light_[None])

    def spread(v):
        """Each colour as shares of the two nearest steps of the curve."""
        at = np.clip(v, 0, 1) * (knots - 1)
        low = np.minimum(at.astype(int), knots - 2)
        out = np.zeros((len(v), knots))
        out[np.arange(len(v)), low], out[np.arange(len(v)), low + 1] = 1 - (at - low), at - low
        return out
    bend = np.diff(np.eye(knots), 2, axis=0) * .6
    best = None
    for saturate in np.arange(1.0, 1.61, .1):
        grey = (ink * luma).sum(1, keepdims=True)
        seen_ = np.clip(grey + (ink - grey) * saturate, 0, 1)
        goal, shares, curves = real(some), [spread(seen_[:, c]) for c in range(3)], []
        part = some / np.percentile(some, 98, axis=0)
        for c in range(3):
            own = np.clip(part[:, c], .05, 1) ** .45
            for _ in range(12):
                lines = np.concatenate([shares[c] * (weight * math.sqrt((own ** 2).sum()))[:, None], bend, np.eye(1, knots)])
                wish = (goal[..., c] * own).sum(1) / (own ** 2).sum()
                curve = np.linalg.lstsq(lines, np.concatenate([wish * weight * math.sqrt((own ** 2).sum()), np.zeros(knots - 1)]), rcond=None)[0]
                curve = np.maximum.accumulate(np.clip(curve, 0, 1))
                value = shares[c] @ curve * weight
                own = (goal[..., c] * (value * weight)[:, None]).sum(0) / (value ** 2).sum()
                own = np.minimum(own / np.percentile(own, 98), 1)
            curves.append(curve)
        made = np.stack([shares[c] @ curves[c] for c in range(3)], 1)
        layer = np.clip((goal * (made * weight[:, None] ** 2)[:, None]).sum(0) / ((made * weight[:, None]) ** 2).sum(0), 0, 1)
        off = float(np.sqrt((((made[:, None] * layer[None] - goal) ** 2).mean((1, 2)) * weight ** 2).sum() / (weight ** 2).sum())) * 255
        if best is None or off < best[0]:
            best = off, saturate, curves, made
    off, saturate, curves, made = best
    top = np.zeros(strength.shape)
    for k in range(len(ink)):
        top += tone(strength * linear[k]) * made[k] * weight[k] ** 2
    share = np.clip(top / ((made * weight[:, None]) ** 2).sum(0), 0, 1)
    return dict(saturate=round(float(saturate), 2), curves=[[round(float(v), 3) for v in c] for c in curves]), share, round(off, 1)


def room_picture():
    # the small things that change are never in the picture itself: a withered plant could not hide a grown one
    for name in ('bell', 'plant'):
        switch(TAGS.get(name, ()), False)
    light_ = shot('room')[..., :3]
    hole = seen(TAGS['cloth'], 'hole')
    shown = developed(light_)
    under = filled(shown, hole)
    color, alpha = freed(shown, hole, under)
    save_float(f'{PLACE}-{SEASON}', np.concatenate([color, alpha[..., None]], 2))
    x0, y0, x1, y1 = cut(around(QUAD['map'], 10), hole.shape)
    strength = filled(light_, hole)[y0:y1, x0:x1] / (np.array(srgb(PAPER)) ** 1.46)
    LIFT[SEASON], share, off = printed(strength)
    save_float(f'{PLACE}-{SEASON}-light', share)
    print('CAPS light', LIFT[SEASON]['saturate'], 'off by', off, [round(float(v), 3) for v in np.percentile(share.max(2), (1, 25, 50, 75, 99))])
    return shown, hole


def switch(items, seen):
    for item in items:
        item.hide_render = not seen


def states(s, shown, hole):
    """Everything that is not always there: rendered in its place, kept where it changes the picture."""
    jobs = []
    (at, w, h, tilt), (spot, size) = PLACES_['book'], PLACES_['bell']
    swung = lambda a: [(at[0] - w / 2 + q * math.cos(a), at[1] - q * math.sin(a), at[2] + v) for q in (0, w) for v in (0, h * .96)]
    whole = around([*QUAD['book'], *swung(.9), *swung(2.45)], 26)
    for name, a in (('book-ajar', .75), ('book-open', 2.50)):
        jobs.append((name, 'book', lambda o, a=a: book(o, at, w, h, tilt, a), whole))
    swing = .30
    ring = around([(spot[0] + dx * size, spot[1], spot[2] + dz * size) for dx in (-.085, .085) for dz in (0, .175)], 20)
    for name, a in (('bell', 0), ('bell-left', -swing), ('bell-right', swing)):
        # it tips over its rim, like every bell that is struck on a table
        edge = .050 * size * (1 if a > 0 else -1)
        jobs.append((name, 'bell', lambda o, a=a, edge=edge: put(o, lambda: bell(o, (-edge, 0, 0), size), ROLL(a, 'Y'), MOVE((spot[0] + edge, spot[1], spot[2]))), ring))
    b = BOARD
    wide = {'wide': .84, 'flat': .96, 'upright': 1.20}[PLACE]
    right = b['b'] - (.055 if PLACE == 'wide' else .12 if PLACE == 'flat' else .11)
    high = {'wide': .215, 'flat': .255, 'upright': .255}[PLACE]
    band = (right - wide, right, b['top'] + .002, high)
    jobs.append(('armband', None, lambda o: armband(o, *band), around([(band[0], -.06, band[2]), (band[1], -.06, band[2] + high)], 34)))
    ledge = b['top'] - .011
    notch = b['a'] + .02
    step = .024

    def notches(o, only_last=False):
        for k in range(0 if only_last else 4):
            o.box('notch', (notch + k * step, -.1362, ledge - .009), (notch + k * step + .006, -.1340, ledge + .009), M['cut'], 0, tilt=.06 * (-1) ** k)
        if only_last:
            o.box('notch', (notch - .012, -.1364, ledge - .0028), (notch + 3 * step + .018, -.1342, ledge + .0028), M['cut'], 0, tilt=-.10)
    place = around([(notch - .02, -.135, ledge - .014), (notch + 4 * step, -.135, ledge + .014)], 3)
    jobs += [('notches', None, notches, place), ('notch-five', None, lambda o: notches(o, True), place)]
    if PLACES_['plant']:
        pot = slanted(*POT, SILL_Z)
        for state in ('seedling', 'well', 'grown', 'dry'):
            jobs.append((f'plant-{state}', 'plant', lambda o, state=state: plant(o, state), around([(pot[0] + dx, pot[1], pot[2] + dz) for dx in (-.19, .19) for dz in (-.05, .52)], 4)))
    if PLACE == 'wide':
        for year, (x0, x1) in enumerate(((.34, .63), (.67, .91), (1.95, 2.12), (2.54, 2.74), (2.73, 2.95)), 1):
            jobs.append((f'mark-{year}', None, lambda o, year=year: flat_picture(o, 'year mark', year_mark(year), -1.95, .95, -1.98, -.90, .7508, .55), around([(-1.95 + x, -.90 - y, .75) for x in (x0, x1) for y in (.60, 1.08)], 26)))
    wanted = OPTIONS.get('only', '').split(',') if 'only' in OPTIONS else None
    done = {}
    for name, instead, make, box in jobs:
        if wanted and name not in wanted:
            continue
        box = [int(max(0, box[0])), int(max(0, box[1])), int(min(WIDTH, box[2])), int(min(HEIGHT, box[3]))]
        own = Shapes(name)
        make(own)
        switch(TAGS.get(instead, ()), False)
        part = shot(name, None, box)[..., :3]
        cloth_ = seen(TAGS['cloth'], name + '-hole', box)
        body = seen(list(own.collection.objects), name + '-body', box)
        x0, y0, x1, y1 = cut(box, hole.shape)
        new, old = developed(part), shown[y0:y1, x0:x1]
        change = np.abs(new - old).max(2)
        if name.startswith('mark'):
            body = np.zeros_like(body)
            change = np.where(change > .035, change, 0)
        change = blur(smooth(.016, .05, blur(change, 1.0 * SCALE)[..., 0]), 1.6 * SCALE)[..., 0]
        # shadow and shine belong to it, but only where they hang together with the thing: the rest is noise of the render
        sure = blur((np.maximum(change > .6, body > .5)).astype(np.float32), 9 * SCALE)[..., 0]
        # a shadow that runs on beyond the cut fades out before it
        high, wide = change.shape
        edge = np.minimum(np.minimum(np.arange(high), np.arange(high)[::-1])[:, None], np.minimum(np.arange(wide), np.arange(wide)[::-1])[None])
        keep = np.maximum(smooth(.18, .55, change) * smooth(.10, .30, sure) * smooth(0, 16 * SCALE, edge.astype(np.float32)), body)
        color, alpha = freed(new, cloth_, filled(new, cloth_)) if cloth_.max() > .5 else (new, np.ones(new.shape[:2]))
        alpha = alpha * keep
        down, across = np.nonzero(alpha > .03)
        if not len(down):
            raise ValueError(f'{name} changes nothing')
        a0, a1, b0, b1 = down.min(), down.max() + 1, across.min(), across.max() + 1
        save_float(f'{PLACE}-{SEASON}-thing-{name}', np.concatenate([color, alpha[..., None]], 2)[a0:a1, b0:b1])
        done[name] = [int(x0 + b0), int(y0 + a0), int(b1 - b0), int(a1 - a0)]
        if instead == 'book' and SEASON == 'spring':
            club(0)
            black = shot(name + '-black', max(16, SAMPLES // 2), box)[..., :3]
            club(.80)
            share = club_share(part, black, part)[a0:a1, b0:b1]
            save_float(f'{PLACE}-thing-club-{name}', share * body[a0:a1, b0:b1, None])
            CLUB_BOX[name] = done[name]
        for item in list(own.collection.objects):
            bpy.data.objects.remove(item)
        switch(TAGS.get(instead, ()) if instead == 'book' else (), True)
    return done


# ---------------------------------------------------------------- the two men
MEN = {
    'left': dict(head=(-1.767, -.774, 1.07), chest=(-1.82, -.64, .84), note='sits behind the desk, forearms on it, looks up to the map'),
    'right': dict(head=(1.505, -.521, 1.281), chest=(1.53, -.48, .98), fist=(1.116, -.490, 1.386), tip=(.516, -.055, 1.338), note='stands behind the pupils\' table, turned to the map, pointer in his right hand'),
}


def stand_in(s, who):
    """Only a shape that takes the light away; the man himself comes from the game."""
    one = MEN[who]
    blob(s, 'head', one['head'], (.125, .135, .165), M['dark'])
    if who == 'left':
        blob(s, 'trunk', (-1.82, -.60, .70), (.25, .17, .30), M['dark'])
        for x0, x1, y1 in ((-2.03, -1.66, -1.06), (-1.60, -1.86, -1.02)):
            s.tube('arm', [(x0, -.66, .86), (x0 + .02, -.86, .80), (x1, y1, .795)], (.060, .055, .045), M['dark'], 12)
    else:
        blob(s, 'trunk', (1.53, -.46, .86), (.25, .17, .36), M['dark'])
        fist, tip = np.array(one['fist']), np.array(one['tip'])
        s.tube('arm', [(1.32, -.48, 1.08), (1.17, -.50, 1.14), fist], (.062, .055, .045), M['dark'], 12)
        s.tube('arm', [(1.74, -.50, 1.06), (1.86, -.66, .95), (1.90, -.86, .84)], (.062, .055, .045), M['dark'], 12)
        s.tube('pointer', [fist + (fist - tip) * .15, tip], .007, M['dark'], 8)
    for item in s.collection.objects:
        item.visible_camera = item.visible_glossy = False


def men_shadows():
    without = developed(shot('men-none', max(32, SAMPLES // 2), scale=.5)[..., :3])
    for who in MEN:
        own = Shapes(who)
        stand_in(own, who)
        with_ = developed(shot(f'men-{who}', max(32, SAMPLES // 2), scale=.5)[..., :3])
        share = blur(np.clip((with_ + .01) / (without + .01), 0, 1).mean(2), 1.6)[..., 0]
        share = 1 - (1 - share) * smooth(.02, .05, blur(1 - share, 12 * SCALE)[..., 0])
        down, across = np.nonzero(share < .97)
        box = [int(across.min()) // 2 * 2, int(down.min()) // 2 * 2, int(across.max()) + 2, int(down.max()) + 2]
        save_float(f'men-shadow-{who}', share[box[1]:box[3], box[0]:box[2], None])
        fx = WIDTH / share.shape[1]
        SHEET_[f'shadow-{who}'] = [round(v * fx) for v in (box[0], box[1], box[2] - box[0], box[3] - box[1])]
        for item in list(own.collection.objects):
            bpy.data.objects.remove(item)


SHEET_, LIFT, CLUB_BOX = {}, {}, {}


def around_him(who):
    """Light at the head without the sun: nine numbers for each colour, as three.js keeps them in a LightProbe. And how much of the sun gets there."""
    scene, before = bpy.context.scene, bpy.context.scene.camera
    data = bpy.data.cameras.new('probe')
    data.type, data.panorama_type, data.clip_start = 'PANO', 'EQUIRECTANGULAR', .22
    item = bpy.data.objects.new('probe', data)
    item.location, item.rotation_euler = MEN[who]['head'], (math.pi / 2, 0, 0)
    scene.collection.objects.link(item)
    scene.camera = item
    lamps = [one for one in scene.objects if one.type == 'LIGHT' and one.data.type == 'AREA']
    switch(TAGS['sun'], False)
    for one in lamps:
        one.visible_camera = True
    scene.render.use_border = False
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 128, 64, 100
    scene.cycles.samples, scene.cycles.use_denoising = 400, False
    path = os.path.join(OUT, 'raw', f'{PLACE}-{SEASON}-probe-{who}.exr')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    pixels = np.minimum(load(path)[..., :3], 60)
    for one in lamps:
        one.visible_camera = False
    switch(TAGS['sun'], True)
    scene.camera = before
    bpy.data.objects.remove(item)
    lat, lon = np.meshgrid((.5 - (np.arange(64) + .5) / 64) * math.pi, ((np.arange(128) + .5) / 128 - .5) * math.tau, indexing='ij')
    x, y, z = np.sin(lon) * np.cos(lat), np.sin(lat), -np.cos(lon) * np.cos(lat)
    basis = (np.full(x.shape, .282095), .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y))
    area_ = np.cos(lat) * (math.pi / 64) * (math.tau / 128)
    spots = [(at, direct['energy'], direct) for at, direct in lamps_of_the_evening()]
    probe_ = [[round(float((pixels[..., k] * b * area_).sum()), 4) for k in range(3)] for b in basis]
    graph = bpy.context.evaluated_depsgraph_get()
    way, own, hits = mathutils.Vector(NOW['sun'][0]).normalized(), np.random.default_rng(1), 0
    for _ in range(200):
        at = mathutils.Vector(MEN[who]['head']) + mathutils.Vector(own.normal(0, .07, 3)) + way * .25
        hit, *_ = scene.ray_cast(graph, at, way)
        hits += not hit
    return dict(probe=probe_, sunlit=round(hits / 200, 2), lamps=[one for _, _, one in spots])


def lamps_of_the_evening():
    game = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(float(-p[1]), 3)]
    # three.js measures a spot in candela: Blender's watts spread over the whole sphere, as if it had no shade
    return [(at, dict(at=game(at), towards=game(goal), color=color, energy=power, candela=round(power / (4 * math.pi * math.pi), 3), angle=round(wide / 2, 3))) for at, goal, color, power, wide in NOW.get('lamps', ())]


# ---------------------------------------------------------------- pieces that no season changes
def single_things():
    """The map that comes down, its worn folds, and a piece of chalk: lit evenly, because the light of the room lies over them anyway."""
    s = Shapes('single')
    scene = bpy.context.scene
    for item in list(scene.objects):
        if item.type in ('MESH', 'LIGHT') and item.name not in s.collection.objects:
            item.hide_render = True
    area(s, 'above', (-.3, -2.5, 3.6), (5, 1.0), (1, .97, .92), 150, (0, .75, -.62))
    area(s, 'front', (-.3, -5.5, 1.8), (6, 3.0), (1, .97, .92), 110, (0, 1, 0))
    scene.render.film_transparent = True
    x0, x1 = MAP['x0'], MAP['x1']
    for name, make, points in (('roll', lambda: rolled(s, .075, 1.75, .052, x0, x1, False), [(x0 - .04, -.13, 1.69), (x1 + .04, -.13, 1.81)]),
                               ('chalk', lambda: s.tube('chalk', [(-.055, -1.0, 1.75), (-.053, -1.0, 1.75), (.040, -1.0, 1.75), (.052, -1.0, 1.7512), (.055, -1.0, 1.752)], (.009, .0115, .0115, .0095, .004), plain('chalk', srgb('#f7f4ec'), .9, wear=.08, scale=90, bump=.0015), 20), [(-.06, -1.0, 1.736), (.06, -1.0, 1.766)])):
        before = set(s.collection.objects)
        make()
        box = [int(v) for v in around(points, 2)]
        part = shot(name, 128, box)
        a = np.clip(part[..., 3:], 0, 1)
        save_float(name, np.concatenate([tone(part[..., :3] / np.maximum(a, 1e-3)), a], 2))
        x, y = part.shape[1], part.shape[0]
        SHEET_[name] = [round(x / SCALE), round(y / SCALE)]
        for item in set(s.collection.objects) - before:
            bpy.data.objects.remove(item)
    worn = resize((1 - FOLDS[..., :1]).astype(np.float32), 1200, 800)
    save_float('wear', np.concatenate([np.ones((800, 1200, 3)) * np.array([int('#d8c49a'[i:i + 2], 16) / 255 for i in (1, 3, 5)]), worn], 2))


# ---------------------------------------------------------------- work
def place_json(done):
    game = lambda p: [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]
    direction, color, power, size = NOW['sun']
    one = dict(format=PLACE, season=SEASON, scale=SCALE, print=LIFT[SEASON], sheet=done, single=SHEET_, clubSheet=CLUB_BOX, seconds=TIMES, size=[WIDTH, HEIGHT], core=list(CORE),
               camera=dict(position=game(EYE), yaw=0, frustum=dict(left=round(LEFT, 5), right=round(RIGHT, 5), top=VIEW['top'], bottom=round(BOTTOM, 5))),
               quads={k: outline(v) for k, v in QUAD.items()}, light=[round(v) for v in around(QUAD['map'], 10)],
               sun=dict(towards=game(np.array(direction) / np.linalg.norm(direction)), color=color, intensity=power, angleDegrees=size))
    if PLACE == 'wide':
        one['quads']['window'] = outline([slanted(u, .085, z) for u, z in ((PANES[0][1], LINTEL), (PANES[0][0], LINTEL), (PANES[0][0], SILL_Z), (PANES[0][1], SILL_Z))])
        one['men'] = {who: dict(head=game(m['head']), headPixel=outline([m['head']])[0], chest=game(m['chest']), **{k: game(m[k]) for k in ('fist', 'tip') if k in m}, **({'tipPixel': outline([m['tip']])[0]} if 'tip' in m else {}), note=m['note'],
                                front=dict(y=outline([(0, -.72 if who == 'left' else -.80, .75)])[0][1], table=[[-2.75, .75, .72, 1.02, 3.6], [1.07, .75, .80, 3.65, 1.55]][who == 'right'])) for who, m in MEN.items()}
        if 'men' in LAYERS:
            one['around'] = {who: around_him(who) for who in MEN}
    with open(os.path.join(OUT, f'{PLACE}-{SEASON}.json'), 'w') as file:
        json.dump(one, file, indent=1)


def render_all():
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item)
    scene = settings()
    scene.cycles.adaptive_threshold = .02
    paints()
    M['cut'] = plain('cut', srgb('#f0d09a'), .8)
    s = furnish()
    QUAD['map'] = [tuple(on_map(*v)) for v in ((0, 0), (3000, 0), (3000, 2000), (0, 2000))]
    camera()
    club(.80)
    done = {}
    shown, hole = room_picture()
    if 'club' in LAYERS and SEASON == 'spring':
        full = shot('club-white', max(24, SAMPLES // 2), scale=.5)[..., :3]
        club(0)
        black = shot('club-black', max(24, SAMPLES // 2), scale=.5)[..., :3]
        club(.80)
        save_float(f'{PLACE}-club', club_share(full, black, full))
    if 'things' in LAYERS:
        done = states(s, shown, hole)
    if 'men' in LAYERS and PLACE == 'wide' and SEASON == 'spring':
        men_shadows()
    place_json(done)
    if 'things' in LAYERS and PLACE == 'wide' and SEASON == 'spring':
        single_things()
        place = json.load(open(os.path.join(OUT, 'wide-spring.json')))
        place['single'].update(SHEET_)
        json.dump(place, open(os.path.join(OUT, 'wide-spring.json'), 'w'), indent=1)
    print('TIMES', json.dumps(TIMES))


def write_webp(path, pixels, quality):
    """Straight alpha, as browsers want it. Returns the size of the file."""
    pixels = np.ascontiguousarray((np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8))
    spec = oiio.ImageSpec(pixels.shape[1], pixels.shape[0], pixels.shape[2], oiio.UINT8)
    spec['compression'] = f'webp:{quality}'
    if pixels.shape[2] == 4:
        spec.alpha_channel = 3
        spec['oiio:UnassociatedAlpha'] = 1
    out = oiio.ImageOutput.create(path)
    if not out.open(path, spec) or not out.write_image(pixels) or not out.close():
        raise OSError(f'{path}: {out.geterror()}')
    return os.path.getsize(path)


def shelves(pieces, channels, widest=1500):
    """Lays pieces side by side on one sheet, the high ones first."""
    at, x, y, row, where = [], 0, 0, 0, {}
    for name, p in sorted(pieces.items(), key=lambda one: (-one[1].shape[0], one[0])):
        h, w = p.shape[:2]
        if x and x + w > widest:
            x, y, row = 0, y + row + 4, 0
        where[name] = [x, y, w, h]
        at.append((x, y, p))
        x, row = x + w + 4, max(row, h)
    sheet = np.zeros((y + row, max(a + p.shape[1] for a, _, p in at), channels), np.float32)
    for x, y, p in at:
        sheet[y:y + p.shape[0], x:x + p.shape[1]] = p
    return sheet, where


def pack(to):
    """Everything that was rendered, as the files the game loads, and one json that says where each of them belongs."""
    os.makedirs(to, exist_ok=True)
    read = lambda name: np.load(os.path.join(OUT, name + '.npy')).astype(np.float32)
    grey = lambda p: np.repeat(p[..., :1], 3, 2)
    half = lambda p: resize(p, (p.shape[1] + 1) // 2, (p.shape[0] + 1) // 2)
    places, sizes = {'formats': {}, 'seasons': {}, 'single': {}}, {}

    def keep(name, pixels, quality):
        sizes[name] = write_webp(os.path.join(to, name + '.webp'), pixels, quality)
    for format_ in VIEWS:
        for season in SEASONS:
            path = os.path.join(OUT, f'{format_}-{season}.json')
            if not os.path.exists(path):
                print('CAPS not rendered:', format_, season)
                continue
            one, name = json.load(open(path)), f'{format_}-{season}'
            if one['scale'] != 1:
                print('CAPS draft:', name, one['scale'])
            grow = 1 / one['scale']
            keep(name, read(name), 93)
            keep(name + '-light', half(read(name + '-light')), 88)
            sheet, where = shelves({piece: read(f'{name}-thing-{piece}') for piece in one['sheet']}, 4)
            keep(name + '-things', sheet, 92)
            full = lambda box: [round(v * grow) for v in box]
            things = {piece: {'in': where[piece], 'at': full(one['sheet'][piece])} for piece in one['sheet']}
            entry = places['seasons'].setdefault(season, {'sun': one['sun'], 'formats': {}})
            entry['formats'][format_] = {'print': one['print'], 'things': things}
            if one.get('around'):
                entry['men'] = one['around']
            if season == 'spring':
                places['formats'][format_] = {k: one[k] for k in ('size', 'core', 'camera', 'light', 'quads', 'men') if k in one}
                keep(f'{format_}-club', grey(read(f'{format_}-club')), 80)
                if one['clubSheet']:
                    sheet, where = shelves({piece: half(read(f'{format_}-thing-club-{piece}')) for piece in one['clubSheet']}, 1)
                    keep(f'{format_}-things-club', grey(sheet), 80)
                    places['formats'][format_]['thingsClub'] = {piece: {'in': where[piece], 'at': full(box)} for piece, box in one['clubSheet'].items()}
                if format_ == 'wide':
                    for piece, box in one['single'].items():
                        places['single'][piece] = {'at' if len(box) == 4 else 'size': box}
                        shadow = piece.startswith('shadow')
                        pixels = read(f'men-{piece}' if shadow else piece)
                        keep(f'men-{piece}' if shadow else piece, grey(pixels) if shadow else pixels, 82)
                    keep('wear', read('wear'), 70)
    # what the men hide, and what stands before them
    places['behindMen'] = ['plant-seedling', 'plant-well', 'plant-grown', 'plant-dry']
    with open(os.path.join(to, 'room.json'), 'w', newline='\n') as file:
        # lists of numbers in one line, everything else readable
        text = json.dumps(places, indent=1)
        file.write(re.sub(r'\[[^\[\]{}]*\]', lambda m: re.sub(r'\s+', ' ', m.group(0)).replace('[ ', '[').replace(' ]', ']'), text) + '\n')
    for name, size in sorted(sizes.items(), key=lambda one: -one[1]):
        print('CAPS size', size, name)
    print('CAPS together', sum(sizes.values()), 'largest', max(sizes.values()))
    if max(sizes.values()) > 450_000 or sum(sizes.values()) > 6_000_000:
        raise SystemExit('too large')


FOLDS = creases() if PLACE != 'pack' else None
if PLACE == 'pack':
    pack(SEASON)
else:
    render_all()
