"""
Der Tisch von oben: Schulbänke, die Karte der Mannschaft und was darauf liegt. 1 = 10 cm, x rechts, y von uns weg, z hoch.
    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tisch.py -- <out.png> <haupt|nah|handy> [scale=.5] [samples=48]
Schreibt neben das Bild <out>.json: wo jede beschriftbare Fläche im Bild liegt, damit die Seite ihre Worte darauflegt.
"""
import json, math, os, sys
import bpy, mathutils
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../../../..'))
TARGET, VIEWNAME, *REST = sys.argv[sys.argv.index('--') + 1:]
TARGET = os.path.abspath(TARGET)
OPT = dict(a.split('=', 1) for a in REST)
WORK = os.path.join(HERE, '../work')
# Formen und Farben kommen aus dem Spieltunnel, das Übrige steht hier.
sys.argv = sys.argv[:sys.argv.index('--') + 1] + [os.path.dirname(TARGET), 'wide']
source = open(os.path.join(ROOT, 'tools/blender/build_tunnel.py'), encoding='utf8').read()
exec(compile(source[:source.rindex('\nmain()')], 'build_tunnel.py', 'exec'), globals())
places = open(os.path.join(ROOT, 'tools/blender/build_menu_places.py'), encoding='utf8').read()
exec(places[places.index('def enamel_mug'):places.index('def office')], globals())
RNG = np.random.default_rng(5)

TILT, FAR = math.radians(20), 22.6
VIEWS = {
    'haupt': dict(size=(1920, 1080), at=(0, 0), half=6.5 / FAR, far=FAR, tilt=20),
    'nah': dict(size=(1920, 1080), at=(-.45, .82), half=6.5 / FAR, far=13.4, tilt=40, blur=12),
    'handy': dict(size=(780, 1688), at=(-.1, -.55), half=2.72 / FAR, far=FAR, tilt=14),
}
V = VIEWS[VIEWNAME]
PHONE, NEAR = VIEWNAME == 'handy', VIEWNAME == 'nah'
bpy.ops.wm.read_factory_settings(use_empty=True)
for c in list(bpy.data.objects):
    bpy.data.objects.remove(c)
materials()
for node in CLUB_NODES:
    node.outputs[0].default_value = rgba(srgb('#1f5fae'))
s = Shapes('tisch')
MARKS = {}


# ---------------------------------------------------------------- Stoffe
def picture(name):
    return bpy.data.images.load(os.path.join(WORK, name if '.' in name else f'tex/{name}.png'))


def printed(name, image, rough=.62, coat=0, grain=.0006, alpha=False, back=None, shine=.3):
    """Ein Bild auf einer Fläche mit eigenen uv, mit etwas Korn."""
    g = Nodes(name)
    uv = g.add('UVMap').outputs[0]
    tex = g.add('TexImage', {'Vector': uv}, image=picture(image), extension='EXTEND', interpolation='Cubic')
    fine = g.add('TexNoise', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 60, 'Detail': 4}).outputs['Fac']
    color = tex.outputs[0]
    if back:
        color = g.add('Mix', {0: g.add('NewGeometry').outputs['Backfacing'], 6: color, 7: rgba(srgb(back))}, data_type='RGBA').outputs[2]
    inputs = {'Base Color': color, 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': .2, 'Specular IOR Level': shine, 'Normal': g.add('Bump', {'Height': fine, 'Distance': grain * 10, 'Strength': .5}).outputs[0]}
    if alpha:
        inputs['Alpha'] = tex.outputs[1]
    return g.finish(g.add('BsdfPrincipled', inputs).outputs[0])


def wood():
    """Helle Schultischplatten: Maserung, Ränder dunkler, abgewetzt; darüber, was hineingeritzt wurde."""
    g = Nodes('tischplatte')
    place = g.add('TexCoord').outputs['Object']
    info = g.add('ObjectInfo').outputs['Random']
    moved = g.add('VectorMath', {0: place, 1: g.add('CombineXYZ', {0: g.add('Math', {0: info, 1: 40.0}, operation='MULTIPLY').outputs[0], 1: 0, 2: 0}).outputs[0]}, operation='ADD').outputs[0]
    long_ = g.add('VectorMath', {0: moved, 1: (.32, 3.4, 1)}, operation='MULTIPLY').outputs[0]
    warp = g.add('TexNoise', {'Vector': g.add('VectorMath', {0: moved, 1: (.18, .55, 1)}, operation='MULTIPLY').outputs[0], 'Scale': 1, 'Detail': 3}).outputs['Fac']
    rings = g.add('Math', {0: g.add('Math', {0: warp, 1: 46}, operation='MULTIPLY').outputs[0]}, operation='SINE').outputs[0]
    fibre = g.add('TexNoise', {'Vector': g.add('VectorMath', {0: moved, 1: (2.2, 70, 1)}, operation='MULTIPLY').outputs[0], 'Scale': 1, 'Detail': 6}).outputs['Fac']
    broad = g.add('TexNoise', {'Vector': long_, 'Scale': 1.2, 'Detail': 5}).outputs['Fac']
    total = g.add('Math', {0: g.add('Math', {0: rings, 1: .07}, operation='MULTIPLY').outputs[0], 1: g.add('Math', {0: fibre, 1: broad}, operation='ADD').outputs[0]}, operation='ADD').outputs[0]
    ramp = g.add('ValToRGB', {0: g.add('MapRange', {'Value': total, 'From Min': .72, 'From Max': 1.30}).outputs[0]})
    for e, c, p in zip(ramp.color_ramp.elements, ('#7c4a22', '#cf935a'), (0, 1)):
        e.position, e.color = p, rgba(srgb(c))
    mid = ramp.color_ramp.elements.new(.5)
    mid.color = rgba(srgb('#b0723b'))
    u = g.add('VectorMath', {0: g.add('VectorMath', {0: place, 1: (7.5, 5.0, 0)}, operation='ADD').outputs[0], 1: (1 / 15, 1 / 10, 1)}, operation='MULTIPLY').outputs[0]
    cuts = g.add('TexImage', {'Vector': u}, image=picture('tisch'), extension='CLIP')
    color = g.add('Mix', {0: cuts.outputs[1], 6: ramp.outputs[0], 7: cuts.outputs[0]}, data_type='RGBA').outputs[2]
    scuff = g.add('TexNoise', {'Vector': place, 'Scale': 2.2, 'Detail': 8}).outputs['Fac']
    rough = g.add('MapRange', {'Value': scuff, 'From Min': .35, 'From Max': .65, 'To Min': .24, 'To Max': .50}).outputs[0]
    height = g.add('Math', {0: fibre, 1: g.add('Math', {0: cuts.outputs[1], 1: -1.6}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': rough, 'Coat Weight': .25, 'Coat Roughness': .22, 'Normal': g.add('Bump', {'Height': height, 'Distance': .012, 'Strength': .6}).outputs[0]}).outputs[0])


def yarn_(name, color, other=None, turns=9):
    g = Nodes(name)
    uv = g.add('SeparateXYZ', {0: g.add('UVMap').outputs[0]})
    twist = g.add('Math', {0: g.add('Math', {0: g.add('Math', {0: uv.outputs[0], 1: turns}, operation='MULTIPLY').outputs[0], 1: uv.outputs[1]}, operation='ADD').outputs[0], 1: math.tau}, operation='MULTIPLY').outputs[0]
    ply = g.add('Math', {0: g.add('Math', {0: twist}, operation='SINE').outputs[0], 1: .5, 2: .5}, operation='MULTIPLY_ADD').outputs[0]
    color_ = g.add('Mix', {0: ply, 6: rgba(srgb(other or color) if other else [c * .55 for c in srgb(color)]), 7: rgba(srgb(color))}, data_type='RGBA').outputs[2]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color_, 'Roughness': .9, 'Sheen Weight': .5, 'Normal': g.add('Bump', {'Height': ply, 'Distance': .03, 'Strength': .9}).outputs[0]}).outputs[0])


colour = lambda name, c, r=.5, **k: M.setdefault(name, plain(name, srgb(c), r, **k))
colour('papier', '#efe6cf', .75, wear=.06, scale=3)
colour('papier2', '#e5d9bb', .75, wear=.10, scale=3)
colour('krepp', '#e2c98e', .7, wear=.16, scale=14, bump=.004)
colour('lime', '#b6f04a', .55, wear=.08)
colour('limeDark', '#7fb52a', .6, wear=.1)
colour('blech', '#c9ccc8', .28, metallic=1, wear=.12, scale=12)
colour('gummi', '#d9705f', .8, wear=.15, scale=6)
colour('gummiBlau', '#3f6fa0', .8, wear=.15, scale=6)
colour('holzRoh', '#e0b27a', .6, wear=.25, scale=10)
colour('grafit', '#2a2a2c', .4)
colour('rotPlastik', '#cf3b2c', .28, wear=.05, coat=.3)
colour('blauPlastik', '#2b66b8', .28, wear=.05, coat=.3)
colour('gruenPlastik', '#3a8a52', .28, wear=.05, coat=.3)
colour('gelbPlastik', '#f0b52e', .28, wear=.05, coat=.3)
colour('kaffee', '#2a1308', .12)
M['coffee'] = M['kaffee']
colour('brot', '#c98f4e', .9, wear=.35, scale=4, bump=.02)
colour('krume', '#e6c184', .95, wear=.18, scale=12, bump=.02)
colour('kaese', '#f2c04a', .5, wear=.08)
colour('salat', '#7fae45', .55, wear=.25, scale=6)
colour('gummiband', '#c2703c', .55)
colour('boden', '#5c6a68', .6, wear=.25, scale=2)


# ---------------------------------------------------------------- Blätter und kleine Dinge
def where(at, turn):
    c, n = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return lambda x, y, z=0.0: (at[0] + x * c - y * n, at[1] + x * n + y * c, (at[2] if len(at) > 2 else 0) + z)


def sheet_(name, at, size, turn, material, curl=.10, fold=(), n=40, thick=.0, wave=.02, mark=None, seed=0, corner=None, flat=False):
    """Ein Blatt: etwas gewellt, Ecken hoch, auf Wunsch gefaltet. `mark` merkt sich die Fläche für die Schrift der Seite."""
    w, h = size
    put = where(at, turn)
    rng = np.random.default_rng(seed + 11)
    ph = rng.uniform(0, 6, 4)

    base = max(float(MAPZ(*put(a * w / 2, b * h / 2)[:2])) for a in np.linspace(-1, 1, 15) for b in np.linspace(-1, 1, 15)) * .8

    def z(u, v):
        edge = (abs(2 * u - 1) ** 3.0 * abs(2 * v - 1) ** 2.0)
        which = ph[(u > .5) + 2 * (v > .5)] / 6
        if corner and ((u > .5), (v > .5)) in corner:
            which = 2.6
        height = .018 + curl * edge * (.3 + which) + wave * (.5 + .5 * math.sin(3.1 * u + ph[0]) * math.cos(2.7 * v + ph[1]))
        for axis, where_, deep in fold:
            d = abs((u if axis == 'u' else v) - where_) * (w if axis == 'u' else h)
            height += deep * math.exp(-d / .28)
        return height + (base if flat else float(MAPZ(*put((u - .5) * w, (v - .5) * h)[:2])))
    m = max(8, int(n * h / max(w, h)))
    k = max(8, int(n * w / max(w, h)))
    points = [[put((i / k - .5) * w, (j / m - .5) * h, z(i / k, j / m)) for i in range(k + 1)] for j in range(m + 1)]
    uv = [[(i / k, j / m) for i in range(k + 1)] for j in range(m + 1)]
    item = s.grid(name, points, material, uv=uv, angle=70)
    if thick:
        solid = item.modifiers.new('dick', 'SOLIDIFY')
        solid.thickness, solid.offset = thick, -1
    if mark:
        MARKS[mark] = [put(x * w / 2, y * h / 2, .03) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))] + [list(size)]
    return put


def slab(name, at, size, turn, material, bevel=.02):
    put = where(at, turn)
    w, d, h = size
    verts = [put(x * w / 2, y * d / 2, z * h) for z in (0, 1) for y in (-1, 1) for x in (-1, 1)]
    return s.mesh(name, verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], material, 35, bevel=bevel)


def cap(at, art, turn=0, size=.30, flip=False, lean=(0, 0), ring=None):
    """Ein Kronkorken mit 21 Zacken; umgedreht zeigt er nur seine Einlage."""
    teeth = 21
    spin = np.array(mathutils.Euler((lean[0], lean[1], math.radians(turn))).to_matrix())
    rows, uv = [], []
    profile = [(0, .100), (.55, .100), (.78, .096), (.88, .085), (.94, .060), (1.00, .030), (1.10, .000)]
    for r, z in profile:
        row, ru = [], []
        for k in range(teeth * 8):
            a = k / (teeth * 8) * math.tau
            crimp = max(0, (r - .80) / .30) * .075 * math.cos(teeth * a)
            rr = (r + crimp) * size
            z_ = (z + (0 if r < .9 else .012 * math.cos(teeth * a))) * size * 2.3
            if flip:
                z_ = .25 * size - z_
            p = spin @ np.array((rr * math.cos(a), rr * math.sin(a), z_))
            row.append(tuple(p + np.array((at[0], at[1], at[2] if len(at) > 2 else .03))))
            side = -1 if flip else 1
            ru.append((.5 + side * .5 * min(r, 1.1) * .88 * math.cos(a), .5 + .5 * min(r, 1.1) * .88 * math.sin(a)))
        rows.append(row)
        uv.append(ru)
    if flip:
        s.grid('kappe', rows, M['blech'], close_v=True, uv=uv, angle=50)
        inner = [[tuple(spin @ np.array((r * size * math.cos(a), r * size * math.sin(a), .035 * size)) + np.array((at[0], at[1], at[2] if len(at) > 2 else .03))) for a in np.linspace(0, math.tau, 60, endpoint=False)] for r in (0, .4, .80)]
        iu = [[(.5 + .48 * r / .8 * math.cos(a), .5 + .48 * r / .8 * math.sin(a)) for a in np.linspace(0, math.tau, 60, endpoint=False)] for r in (0, .4, .80)]
        s.grid('einlage', inner, printed('einlage', 'kappe-innen', .8), close_v=True, uv=iu)
    else:
        s.grid('kappe', rows, printed('kappe ' + art, 'kappe-' + art, .30, coat=.6, grain=.0001), close_v=True, uv=uv, angle=50)
    if ring:
        s.tube('ring', [(at[0] + size * 1.45 * math.cos(a), at[1] + size * 1.45 * math.sin(a), .045) for a in np.linspace(0, math.tau, 50)], .02, M[ring], 8)


def smooth_path(points, step=.05):
    pts = np.array(points, float)
    pts = np.concatenate([[2 * pts[0] - pts[1]], pts, [2 * pts[-1] - pts[-2]]])
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        n = max(2, int(np.linalg.norm(c - b) / step))
        for t in np.arange(n) / n:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(pts[-2])
    return np.array(out)


def string(name, points, material, r=.030, lift=.035, seed=1):
    """Wolle, die man hingeworfen und dann zurechtgezupft hat."""
    path = smooth_path([(x, y, 0) for x, y in points])
    rng = np.random.default_rng(seed)
    t = np.arange(len(path)) * .05
    for axis in (0, 1):
        for f, a in ((1.3, .05), (3.1, .025), (7.3, .008)):
            path[:, axis] += a * np.sin(f * t + rng.uniform(0, 6)) * np.minimum(1, np.minimum(t, t[-1] - t) / .5)
    path[:, 2] = lift + MAPZ(path[:, 0], path[:, 1]) + .03 * np.maximum(0, np.sin(1.7 * t + rng.uniform(0, 6))) ** 4
    ahead = np.gradient(path, axis=0)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    side = np.cross(ahead, (0, 0, 1))
    side /= np.linalg.norm(side, axis=1)[:, None]
    rings, uv = [], []
    for p, d, l in zip(path, side, length):
        rings.append([tuple(p + r * (d * math.cos(a) + np.array((0, 0, 1)) * math.sin(a))) for a in np.linspace(0, math.tau, 11)])
        uv.append([(l * 1.5, k / 10) for k in range(11)])
    s.grid(name, rings, material, uv=uv, angle=180)
    # lose Fasern
    for k in range(0, len(path), 5):
        a, b = rng.uniform(0, math.tau), rng.uniform(.03, .07)
        p = path[k]
        s.tube('faser', [tuple(p), tuple(p + np.array((math.cos(a) * b * .6, math.sin(a) * b * .6, .03))), tuple(p + np.array((math.cos(a) * b, math.sin(a) * b, .02)))], .0028, material, 4)
    return path


def pin(at, color, up=0):
    z = MAPZ(at[0], at[1]) + up
    s.lathe('nadel', [(0, .0), (.075, .01), (.078, .03), (.045, .05), (.032, .09), (.034, .15), (.060, .19), (.068, .22), (.050, .25), (0, .26)], (at[0], at[1], z + .02), M[color], 24)


def pencil(a, b, color, r=.055, z=.06, tip='grafit', cap_=None):
    """Sechseckig, angespitzt, am Ende angekaut."""
    a, b = np.array((*a, z)), np.array((*b, z))
    d = (b - a) / np.linalg.norm(b - a)
    L = np.linalg.norm(b - a)
    s.tube('stift', [tuple(a), tuple(a + d * (L - .34))], r, M[color], 6)
    s.tube('stiftholz', [tuple(a + d * (L - .34)), tuple(a + d * (L - .08))], [r * .98, r * .30], M['holzRoh'], 12)
    s.tube('stiftmine', [tuple(a + d * (L - .08)), tuple(b)], [r * .30, r * .05], M[tip], 10)
    if cap_:
        s.tube('zwinge', [tuple(a - d * .02), tuple(a + d * .12)], r * 1.08, M['blech'], 16)
        s.tube('radierer', [tuple(a - d * .12), tuple(a - d * .02)], r * 1.0, M[cap_], 16)


def felt(a, b, body, tip, z=.085):
    a, b = np.array((*a, z)), np.array((*b, z))
    d = (b - a) / np.linalg.norm(b - a)
    L = np.linalg.norm(b - a)
    s.tube('filzstift', [tuple(a), tuple(a + d * .02), tuple(a + d * (L - .36)), tuple(a + d * (L - .34))], [.07, .085, .085, .06], M[body], 24)
    s.tube('filzhals', [tuple(a + d * (L - .34)), tuple(a + d * (L - .14))], [.058, .040], M['white'], 20)
    s.tube('filzspitze', [tuple(a + d * (L - .14)), tuple(b)], [.032, .012], M[tip], 14)
    s.tube('filzring', [tuple(a + d * .16), tuple(a + d * .24)], .087, M[tip], 24)


def tape_(at, size, turn, mark=None, material='krepp', seed=0, LIFT=0):
    """Ein Streifen Kreppband, abgerissen: gezackte Enden."""
    w, h = size
    put = where(at, turn)
    rng = np.random.default_rng(seed + 3)
    n = 9
    left, right = [rng.uniform(-.03, .03) + (.025 if k % 2 else -.02) for k in range(n)], [rng.uniform(-.03, .03) + (.025 if k % 2 else -.02) for k in range(n)]
    rows = []
    for k in range(n):
        v = k / (n - 1) - .5
        xs = np.linspace(-w / 2 + left[k], w / 2 + right[k], 26)
        rows.append([(lambda q: (q[0], q[1], q[2] + float(MAPZ(q[0], q[1]))))(put(x, v * h, LIFT + .046 + (at[2] if len(at) > 2 else 0) * 0 + .008 * math.sin(7 * x + rng.uniform(0, .6)) + .012 * abs(2 * v) ** 4)) for x in xs])
    item = s.grid('krepp', rows, M[material], angle=60)
    if mark:
        MARKS[mark] = [(lambda q: (q[0], q[1], q[2] + float(MAPZ(q[0], q[1]))))(put(x * w / 2, y * h / 2, .04 + LIFT)) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))] + [list(size)]
    return item


# ---------------------------------------------------------------- die Karte
MK = 1.05 if PHONE else 1.0
MAP_TURN = 18 if PHONE else 1.6
MAP_AT = (-4.82, -3.95) if PHONE else (-5.03, -3.2)
FOLDS_U, FOLDS_V = (.20, .40, .60, .80), (.333, .667)


def on_map(px, py, z=0.0):
    """Ort auf der gemalten Karte (2700 x 1800) als Ort auf dem Tisch."""
    c, n = math.cos(math.radians(MAP_TURN)), math.sin(math.radians(MAP_TURN))
    x, y = px * .005 * MK, (1800 - py) * .005 * MK
    return (MAP_AT[0] + x * c - y * n, MAP_AT[1] + x * n + y * c) + ((z,) if z else ())


def map_height(u, v):
    u, v = np.asarray(u, float), np.asarray(v, float)
    h = .020 + .015 * (1 + np.sin(9 * u + 2) * np.cos(7 * v))
    for k, f in enumerate(FOLDS_U):
        h = h + (.075 if k % 2 == 0 else -.0) * np.exp(-np.abs(u - f) * 13.5 / .42) * (.75 + .25 * np.sin(8 * v + k))
        if k % 2:
            h = h + .035 * (np.exp(-((u - f + .025) * 13.5 / .5) ** 2) + np.exp(-((u - f - .025) * 13.5 / .5) ** 2))
    for k, f in enumerate(FOLDS_V):
        h = h + .065 * np.exp(-np.abs(v - f) * 9 / .40) * (.75 + .25 * np.sin(11 * u + k))
    # unten links rollt sich die Ecke hoch
    d = np.maximum(0, 1 - (u * 13.5 / 1.0 + v * 9 / .8))
    return h


def MAPZ(x, y):
    c, n = math.cos(math.radians(MAP_TURN)), math.sin(math.radians(MAP_TURN))
    dx, dy = np.asarray(x) - MAP_AT[0], np.asarray(y) - MAP_AT[1]
    u, v = (dx * c + dy * n) / 13.5 / MK, (-dx * n + dy * c) / 9.0 / MK
    inside = (u > 0) & (u < 1) & (v > 0) & (v < 1)
    return np.where(inside, map_height(np.clip(u, 0, 1), np.clip(v, 0, 1)), 0.0)


def the_map():
    n, m = 420, 280
    u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1))
    z = map_height(u, v)
    c, t = math.cos(math.radians(MAP_TURN)), math.sin(math.radians(MAP_TURN))
    rough = .012 * np.sin(23 * v + 3 * np.sin(5 * v)) * (u < .004) + 0
    x, y = (u + rough * .1) * 13.5 * MK, v * 9.0 * MK
    points = np.stack([MAP_AT[0] + x * c - y * t, MAP_AT[1] + x * t + y * c, z], -1)
    item = s.grid('karte', points, printed('karte', 'karte-handy.jpg' if PHONE else 'karte-nah.jpg' if NEAR else 'karte.jpg', .78, grain=.0008, back='#e6dabd', shine=.15), uv=np.stack([u, v], -1), angle=180)
    solid = item.modifiers.new('dick', 'SOLIDIFY')
    solid.thickness, solid.offset = .012, -1


# ---------------------------------------------------------------- was man wählen kann
def bus(at, turn, k=1.0):
    """Ein Blechbus, den schon drei Brüder hatten: blau und creme, mit Kratzern."""
    put = where((*at, float(MAPZ(*at)) + .01), turn)
    L, Wd, Hh = 1.02 * k, .40 * k, .40 * k

    def loft(name, rings, mat):
        s.grid(name, [[put(*p) for p in ring] for ring in rings], mat, close_v=True, angle=30)

    def section(x, w, z0, z1, r=.05):
        pts = []
        for cx, cz, a0 in ((w / 2 - r, z1 - r, 0), (-w / 2 + r, z1 - r, 90), (-w / 2 + r, z0 + r, 180), (w / 2 - r, z0 + r, 270)):
            for a in (0, 30, 60, 90):
                t = math.radians(a0 + a)
                pts.append((x, cx + r * math.cos(t), cz + r * math.sin(t)))
        return pts
    for name, z0, z1, grow_, mat in (('bus unten', .07 * k, .22 * k, 0, 'cream'), ('bus oben', .20 * k, Hh, -.012 * k, 'clubGloss')):
        rings = []
        for x, g_ in ((-L / 2, -.07), (-L / 2 + .02 * k, -.03), (-L / 2 + .07 * k, 0), (L / 2 - .07 * k, 0), (L / 2 - .02 * k, -.03), (L / 2, -.07)):
            rings.append(section(x, Wd + 2 * (g_ * k + grow_), z0 - 0 * g_, z1 + g_ * .6 * k, .05 * k))
        rings = [[(rings[0][0][0], 0, (z0 + z1) / 2)] * 16] + rings + [[(rings[-1][0][0], 0, (z0 + z1) / 2)] * 16]
        loft(name, rings, M[mat])
    glass = colour('busglas', '#16303c', .12, coat=.8)
    for side in (-1, 1):
        for i in range(5):
            x0 = (-.40 + i * .165) * k
            y = side * (Wd / 2 - .006 * k)
            s.mesh('fenster', [put(x0, y, .245 * k), put(x0 + .135 * k, y, .245 * k), put(x0 + .135 * k, y - side * .003, .345 * k), put(x0, y - side * .003, .345 * k)], [(0, 1, 2, 3)], glass, 0)
        for x in (-.30, .30):
            s.tube('rad', [put(x * k, side * (Wd / 2 - .06 * k), .075 * k), put(x * k, side * (Wd / 2 + .012 * k), .075 * k)], .085 * k, M['black'], 22)
            s.tube('kappe', [put(x * k, side * (Wd / 2), .075 * k), put(x * k, side * (Wd / 2 + .018 * k), .075 * k)], .045 * k, M['blech'], 18)
    for x, d in ((L / 2 - .002, 1), (-L / 2 + .002, -1)):
        s.mesh('scheibe', [put(x + d * .004, -.14 * k, .24 * k), put(x + d * .004, .14 * k, .24 * k), put(x - d * .018 * k, .13 * k, .35 * k), put(x - d * .018 * k, -.13 * k, .35 * k)], [(0, 1, 2, 3)], glass, 0)
    # auf dem Dach: Luken, ein Koffer, ein Netz Bälle
    slab('luke', put(-.28 * k, 0, Hh - .004), (.16 * k, .14 * k, .02 * k), turn, M['cream'], .006)
    slab('streifen', put(0, 0, Hh - .012), (.92 * k, .05 * k, .014 * k), turn, M['cream'], .004)
    for dx, dy, dz in ((.10, .04, .05), (.19, -.045, .05), (.255, .05, .05), (.17, .03, .115)):
        s.ball('ball', put(dx * k, dy * k, Hh + dz * k - .005), .055 * k, .7 + dx * 9, 4)
    s.tube('reling', [put(.03 * k, .10 * k, Hh), put(.03 * k, .10 * k, Hh + .05 * k), put(.33 * k, .10 * k, Hh + .05 * k), put(.33 * k, .10 * k, Hh)], .008 * k, M['blech'], 6)
    s.tube('reling', [put(.03 * k, -.10 * k, Hh), put(.03 * k, -.10 * k, Hh + .05 * k), put(.33 * k, -.10 * k, Hh + .05 * k), put(.33 * k, -.10 * k, Hh)], .008 * k, M['blech'], 6)


def fencing(at, size, turn, k=1.0):
    """Ein Stück Maschendraht, vom alten Käfig abgeknipst, mit dem Vorhängeschloss daran."""
    put = where((*at, 0), turn)
    w, h = size
    step = .30 * k
    wire = colour('draht', '#8f9694', .35, metallic=1, wear=.2)
    lift = lambda x, y: float(MAPZ(*put(x, y)[:2])) + .07 + .05 * math.sin(2.2 * x + 1) ** 2 + .16 * max(0, (x / w + .5)) ** 3
    n = int(round(w / step))
    rows = int(round(h / step * 2))
    for i in range(n + 1):
        for lean in (0, 1):
            path = []
            for j in range(rows + 1):
                x = -w / 2 + (i + ((1 - .5 * (j % 2)) if lean else .5 * (j % 2))) * step
                y = -h / 2 + j * h / rows
                path.append(put(x, y, lift(x, y) + (.016 if (j + lean) % 2 else -.012)))
            if lean and i == n:
                continue
            s.tube('masche', path, .019 * k, wire, 8)
            for end in (path[0], path[-1]):
                s.tube('ende', [end, (end[0] + .03, end[1] + (.07 if end is path[-1] else -.07), end[2] + .03)], .019 * k, wire, 6)
    # Schloss
    c = (w * .52, -h * .22)
    z = lift(*c)
    slab('schloss', put(c[0], c[1] - .06, z - .03), (.34 * k, .28 * k, .12 * k), turn + 8, M['brass'], .03)
    s.tube('bügel', [put(c[0] + .10 * k * math.cos(a), c[1] + .07 * k + .15 * k * math.sin(a), z + .03) for a in np.linspace(-.25, math.pi + .25, 18)], .024 * k, M['steel'], 12)
    s.tube('schlüsselloch', [put(c[0], c[1] - .05, z + .085), put(c[0], c[1] - .05, z + .095)], .024 * k, M['black'], 12)


def chain(name, points, k=1.0):
    """Eine dünne Kette: jedes zweite Glied steht hochkant. So sieht ein Weg aus, der etwas kosten kann."""
    path = smooth_path([(x, y, 0) for x, y in points], .01)
    far_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    steel = colour('kette', '#cdd3d3', .22, metallic=1, wear=.12, scale=20)
    step, n = .088 * k, int(far_[-1] / (.088 * k))
    for i in range(n):
        q = (i + .5) * far_[-1] / n
        at = np.array([np.interp(q, far_, path[:, c]) for c in (0, 1)])
        ahead = np.array([np.interp(min(q + .03, far_[-1]), far_, path[:, c]) - np.interp(max(q - .03, 0), far_, path[:, c]) for c in (0, 1)])
        ahead /= np.linalg.norm(ahead)
        side, z = np.array((-ahead[1], ahead[0])), float(MAPZ(*at))
        lean = .35 if i % 2 else 1.15
        ring = []
        for a in np.linspace(0, math.tau, 21):
            u, v = .068 * k * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), .042 * k * math.sin(a)
            p = at + ahead * u + side * v * math.cos(lean)
            ring.append((p[0], p[1], z + .050 * k + v * math.sin(lean)))
        s.tube(name, ring, .0145 * k, steel, 8)


def cage_(px, py, w, h, lean=.25, up=.34, gate=.5):
    """Der Käfig steht wirklich auf der Karte: aus Fliegendraht gebogen, oben offen, damit man den Platz darin sieht."""
    corner = lambda u, v: on_map(px + u * w + (1 - v) * h * lean, py - (1 - v) * h)
    e = .05
    c = [corner(-e, -e), corner(1 + e, -e), corner(1 + e, 1 + e), corner(-e, 1 + e)]
    wire, post = colour('draht', '#d5d9d4', .4, metallic=.6, wear=.1), colour('pfosten', '#c9402f', .4, wear=.15, coat=.2)
    for a, b in zip(c, c[1:] + c[:1]):
        a, b = np.array(a), np.array(b)
        L = np.linalg.norm(b - a)
        n = max(2, round(L / .11))
        z = lambda q: float(MAPZ(*q))
        for i in range(-3, n):
            for d in (1, -1):
                u0, u1 = i / n, (i + 4) / n
                if d < 0:
                    u0, u1 = u1, u0
                # am Rand abschneiden
                lo, hi = sorted((max(0, min(1, u0)), max(0, min(1, u1))))
                t0, t1 = (lo - u0) / (u1 - u0), (hi - u0) / (u1 - u0)
                if hi - lo < 1e-4:
                    continue
                p, q = a + (b - a) * lo, a + (b - a) * hi
                s.tube('masche', [(*p, z(p) + up * t0), (*q, z(q) + up * t1)], .0036, wire, 5)
        for t_ in (up, up * .5, .012):
            s.tube('rohr', [(*a, z(a) + t_), (*b, z(b) + t_)], .0125 if t_ == up else .007, post, 8)
        m = max(1, round(L / .42))
        for i in range(m):
            p = a + (b - a) * i / m
            s.tube('pfosten', [(*p, z(p)), (*p, z(p) + up + .03)], .016, post, 10)
            s.round('kopf', (*p, z(p) + up + .035), .021, post, 10)
    return [np.array(q) for q in c]


def padlock(at, turn, k=1.0, z=None):
    """Ein kleines Vorhängeschloss am Ende der Kette."""
    z = float(MAPZ(*at)) if z is None else z
    put = where((*at, z), turn)
    slab('schloss', put(0, -.10 * k, .0), (.34 * k, .27 * k, .12 * k), turn, M['brass'], .03)
    s.tube('bügel', [put(.10 * k * math.cos(a), .03 * k + .15 * k * math.sin(a), .06 * k) for a in np.linspace(-.25, math.pi + .25, 18)], .024 * k, M['steel'], 12)
    s.tube('schlüsselloch', [put(0, -.08 * k, .118 * k), put(0, -.08 * k, .128 * k)], .026 * k, M['black'], 14)
    slab('schlitz', put(0, -.125 * k, .119 * k), (.022 * k, .07 * k, .006 * k), turn, M['black'], 0)


def notes(at, size, turn):
    """Die Ereignisse: zugesteckte Zettel, einmal gefaltet, auf jedem ein dickes Ausrufezeichen."""
    flat = .02
    for i, (dx, dy, da, art, k) in enumerate(((-.42, .10, 17, 'notiz2', .95), (.34, -.03, -8, 'notiz', 1.0))):
        w = size * k
        base = where(at, turn)(dx * size, dy * size)
        put = where((*base, 0), turn + da)
        m = 26
        def height(u, v, top):
            """Unten der liegende, oben der aufgeklappte halbe Zettel; der Knick läuft quer."""
            fold = abs(v - .46)
            return flat + .13 * i * size + .02 * math.sin(5 * u + i) + (.20 * size * math.exp(-fold / .16) if top else 0) + .10 * size * max(0, .12 - min(u, 1 - u)) / .12 * max(0, v - .6)
        rows = [[put((u - .5) * w, (v - .5) * w, height(u, v, True)) for u in np.linspace(0, 1, m + 1)] for v in np.linspace(0, 1, m + 1)]
        uv = [[(u, v) for u in np.linspace(0, 1, m + 1)] for v in np.linspace(0, 1, m + 1)]
        item = s.grid('zettel ' + art, rows, printed('zettel ' + art, art, .78, grain=.0008, shine=.15), uv=uv, angle=60)
        solid = item.modifiers.new('dick', 'SOLIDIFY')
        solid.thickness, solid.offset = .010, -1


def clip(at, turn, color='steel', k=1.0, z=.24):
    """Eine Büroklammer, die den Faden am Papier hält."""
    put = where((*at, z), turn)
    line = [(-.05, .20), (-.05, -.12), (-.02, -.17), (.03, -.17), (.06, -.12), (.06, .13), (.04, .17), (.0, .18), (-.025, .13), (-.025, -.06)]
    pts = smooth_path([(x * 1.2 * k, y * 1.2 * k, 0) for x, y in line], .01)
    s.tube('klammer', [put(x, y, .012) for x, y, _ in pts], .013 * k, M[color], 8)


def armband(at, size, turn):
    """Die Binde liegt flach gedrückt da: vorn die breite Seite, hinten sieht man hinein."""
    put = where((*at, .02), turn)
    w, h = size
    front, inside = printed('binde', 'binde', .85, grain=.003, shine=.2), colour('limeInnen', '#86bd33', .8, wear=.1, scale=14)
    def loop(a, v):
        """a läuft um die flachgedrückte Schlaufe (oben vorn, unten hinten), v quer über das Band."""
        co, si = math.cos(a), math.sin(a)
        x = w / 2 * math.copysign(abs(co) ** .30, co)
        u = x / w + .5
        puff = (1 - abs(2 * u - 1) ** 8)
        z = .15 + .13 * math.copysign(abs(si) ** .5, si) * (.55 + .45 * puff)
        crease = (.010 * math.sin(38 * u + 4 * v) * abs(2 * u - 1) ** 3 + .006 * math.sin(11 * u - 7 * v)) * (si > 0)
        slip = .17 * (1 - smooth(-.55, .45, si))
        y = (v - .5) * h * (1 - .02 * puff) + slip + .035 * math.sin(3 * u + .5) - .02 * (si > 0) * abs(2 * v - 1) ** 3
        z -= .05 * abs(2 * v - 1) ** 4 * (si > 0)
        return put(x, y, z + crease), (u, v)
    for lo, hi, mat in ((0, math.pi, front), (math.pi, math.tau, inside)):
        pts = [[loop(a, v) for a in np.linspace(lo, hi, 141)] for v in np.linspace(0, 1, 27)]
        item = s.grid('binde', [[p for p, _ in row] for row in pts], mat, uv=[[q for _, q in row] for row in pts], angle=80)
        solid = item.modifiers.new('dick', 'SOLIDIFY')
        solid.thickness, solid.offset = .018, 0
    MARKS['binde'] = [put(x * w / 2, y * h / 2 + .03, .27) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))] + [list(size)]


def ruler_(at, length, turn, k=1.0):
    """Der Zollstock: das offene Glied ist der Frühling, drei weitere liegen noch zusammengeklappt."""
    put = where((*at, 0), turn)
    wide = .44 * k
    mat = printed('zollstock', 'zollstock', .42, coat=.3, grain=.0004)
    z = .05 + (.16 if PHONE else 0)
    corners = [(-length / 2, -wide / 2), (length / 2, -wide / 2), (length / 2, wide / 2), (-length / 2, wide / 2)]
    s.mesh('glied', [put(x, y, z + .05) for x, y in corners], [(0, 1, 2, 3)], mat, 0, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    slab('glied unten', put(0, 0, z - .02), (length + .02, wide + .01, .068), turn, M['yellow'], .012)
    for e, n in ((1, 0 if PHONE else 3),):
        for i in range(n):
            q = where(put(length / 2 - .12, 0, 0), turn + (3.5 * i - 82) )
            slab('glied zu', q(.95, .40, .02 + .085 * (i)), (2.1, wide, .07), turn + (3.5 * i - 82), M['yellow'], .012)
    for x in (-length / 2 + .16, length / 2 - .14):
        s.lathe('niet', [(0, .07), (.05, .065), (.085, .045), (.095, .0)], put(x, 0, z + .05), M['brass'], 24)
    MARKS['zollstock'] = [put(x, y, z + .05) for x, y in ((-length / 2, wide / 2), (length / 2, wide / 2), (length / 2, -wide / 2), (-length / 2, -wide / 2))] + [[length, wide]]
    # Wäscheklammer: hier sind wir
    x = (-.5 + 2.5 / 8) * length
    for dx in (-.055, .055):
        slab('klammer', put(x + dx, .52 * k, z + .05), (.085, .74 * k, .11), turn + dx * 50, M['holzRoh'], .015)
    s.tube('feder', [put(x + .09 * math.cos(a) , (.50 * k) + a * .006 - .03, z + .13 + .05 * math.sin(a)) for a in np.linspace(0, 18, 90)], .012, M['steel'], 6)
    MARKS['woche'] = [put(x + a * .1, .8 * k + b * .1, .1) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] + [[.2, .2]]


def folded(kind, at, turn, size=(1.45, 1.9), shut=False, layers=7):
    """Eine zusammengefaltete Karte: ein Stapel Papier mit Deckel. Was noch zu ist, hält ein Gummiband."""
    w, h = size
    rng = np.random.default_rng(len(kind))
    for i in range(layers):
        d = .012 * (layers - i)
        slab('lage', where((*at, 0), turn)(rng.uniform(-.012, .012), rng.uniform(-.012, .012), .028 * i), (w - d, h - d, .024), turn + rng.uniform(-.4, .4), M['papier' if i % 2 else 'papier2'], .006)
    top = .028 * layers
    sheet_('deckel ' + kind, (*at, top), (w, h), turn, printed('deckel ' + kind, kind, .6, coat=.12), curl=.05, wave=.015, n=20, mark=kind, seed=len(kind), thick=.01)
    if shut:
        for x in (-.43 * w, .43 * w):
            s.tube('gummi', [where((*at, 0), turn + (3 if x > 0 else -2))(x, y, z) for y, z in ((-h / 2 - .02, 0), (-h / 2 - .02, top + .04), (0, top + .062), (h / 2 + .02, top + .04), (h / 2 + .02, 0))], .022, M['gummiband'], 8)


def sandwich(at, turn, k=1.0):
    """Eine Stulle, diagonal geteilt und zweimal abgebissen: Rinde, Salat und Käse schauen heraus."""
    from mathutils import noise as mn
    put = where((*at, .05), turn)
    tri = [np.array(p) for p in ((-.72, -.52), (.78, -.50), (-.66, .74))]
    def outline(grow_, seed):
        out = []
        for i in range(3):
            p, q = tri[i], tri[(i + 1) % 3]
            for t in np.linspace(.07, .93, 26):
                m = p + (q - p) * t
                away = m / np.linalg.norm(m)
                m = m + away * (grow_ + .012 * mn.noise((m[0] * 9, m[1] * 9, seed)))
                for cx, cy, r in ((.66, -.36, .24), (.42, -.02, .22)):
                    d = m - np.array((cx, cy))
                    if np.linalg.norm(d) < r - grow_:
                        v = np.array((cx - .72 * 0 - .0, cy)) * 0 + np.array((-.80, -.25))
                        v /= np.linalg.norm(v)
                        a = d - v * (d @ v)
                        m = np.array((cx, cy)) + a + v * math.sqrt(max(0, (r - grow_) ** 2 - a @ a))
                out.append(tuple(m))
        return out
    def layer(z0, z1, grow_, mat, seed, wavy=0):
        o = outline(grow_, seed)
        lo, hi = ([put(k * x, k * y, k * (z + wavy * math.sin(1.9 * i + seed))) for i, (x, y) in enumerate(o)] for z in (z0, z1))
        inner = [[put(k * (x * f - .22 * (1 - f)), k * (y * f - .12 * (1 - f)), k * (z1 + .03 * (1 - f) ** .5)) for i, (x, y) in enumerate(o)] for f in (.94, .6, .25, .0)]
        s.grid('stulle', [lo, hi, *inner], M[mat], close_v=True, angle=50)
    layer(0, .12, 0, 'krume', 1)
    layer(.12, .15, .085, 'salat', 2, .022)
    layer(.15, .18, .045, 'kaese', 3)
    layer(.18, .31, 0, 'krume', 4)
    o = outline(.012, 4)
    for z in (.06, .245):
        for a, b in ((0, 24), (52, 78)):
            s.tube('rinde', [put(k * x, k * y, k * z) for x, y in o[a:b]], .070 * k, M['brot'], 12)
    for _ in range(26):
        x, y = RNG.normal(.72, .28), RNG.normal(-.25, .3)
        s.round('krümel', put(k * x, k * y, .005), RNG.uniform(.008, .024), M[('brot', 'krume')[_ % 2]], 8)


def eraser(at, turn, k=1):
    slab('radiergummi', (*at, float(MAPZ(*at)) + .01), (.42 * k, .22 * k, .13 * k), turn, M['gummi'], .03)
    slab('radiergummi blau', where((*at, float(MAPZ(*at))), turn)(-.15 * k, 0, .012), (.20 * k, .224 * k, .134 * k), turn, M['gummiBlau'], .03)
    for _ in range(10):
        a, r = RNG.uniform(0, 6.3), RNG.uniform(.2, .5)
        p = where((*at, float(MAPZ(*at))), 0)(r * math.cos(a), r * math.sin(a), .015)
        s.tube('fussel', [p, (p[0] + .03, p[1] + .015, p[2] + .01), (p[0] + .05, p[1], p[2])], .008, M['gummi'], 6)


def sharpener(at, turn):
    z = float(MAPZ(*at))
    put = where((*at, z), turn)
    slab('spitzer', put(0, 0, 0), (.30, .20, .15), turn, M['blech'], .02)
    slab('klinge', put(.02, .015, .15), (.24, .11, .012), turn + 9, M['steel'], .003)
    s.round('schraube', put(.02, .02, .165), .025, M['brass'], 12)
    for i in range(5):
        a0, c = RNG.uniform(0, 6), put(RNG.uniform(-.55, .1), RNG.uniform(-.45, -.16), .02)
        R0 = RNG.uniform(.07, .12)
        rows = [[(c[0] + (R0 + .055 * v) * math.cos(a0 + t) , c[1] + (R0 + .055 * v) * math.sin(a0 + t), c[2] + .03 * v + .02 * t / 5 + .012 * math.sin(6 * t)) for v in (0, 1)] for t in np.linspace(0, RNG.uniform(3, 7), 50)]
        s.grid('span', rows, M['holzRoh'], angle=80)
        s.tube('spanrand', [r[1] for r in rows], .008, M[('red', 'clubGloss', 'gruenPlastik')[i % 3]], 5)


def whistle(at, turn, k=1.0):
    put = where((*at, 0), turn)
    z = float(MAPZ(*at))
    s.tube('pfeife', [put(0, -.10 * k, z + .17 * k), put(0, .10 * k, z + .17 * k)], .165 * k, M['blech'], 40)
    for y in (-.10, .10):
        s.lathe('pfeifendeckel', [(0, 0)], (0, 0, 0), M['blech']) if False else s.tube('pfeifenwand', [put(0, y * k, z + .17 * k), put(0, y * 1.02 * k, z + .17 * k)], [.165 * k, .001], M['blech'], 40)
    slab('mundstück', put(.24 * k, 0, z + .19 * k), (.36 * k, .20 * k, .12 * k), turn, M['blech'], .02)
    slab('schlitz', put(.11 * k, 0, z + .315 * k), (.06 * k, .15 * k, .012 * k), turn, M['black'], 0)
    s.tube('pfeifenring', [put(-.20 * k + .06 * k * math.cos(a), 0, z + .17 * k + .06 * k * math.sin(a)) for a in np.linspace(0, math.tau, 30)], .012 * k, M['steel'], 8)


def coin(at, value='brass', r=.16):
    z = float(MAPZ(*at))
    s.lathe('münze', [(0, .0), (r, .0), (r, .032), (r * .88, .034), (r * .86, .024), (0, .024)], (at[0], at[1], z + .012), M[value], 48)


def tape_roll(at, r=.52):
    z = float(MAPZ(*at))
    s.lathe('kreppband', [(r * .62, 0), (r, 0), (r, .36), (r * .62, .36)], (*at, z + .01), M['krepp'], 72)
    s.lathe('pappkern', [(r * .56, .01), (r * .62, .01), (r * .62, .355), (r * .56, .355), (r * .56, .01)], (*at, z + .01), M['holzRoh'], 72)
    for q in (.70, .78, .87, .94):
        s.tube('wickel', [(at[0] + r * q * math.cos(a), at[1] + r * q * math.sin(a), z + .372) for a in np.linspace(0, math.tau, 80)], .004, M['holzRoh'], 5)


def desks(edge_right):
    board = wood()
    w, d = 7.0, 5.0
    for i, x in enumerate((-10.5, -3.47, 3.0 + (edge_right - 6.05))):
        for j, y in enumerate((-6.6, -1.55, 3.5)):
            w_ = w if i < 2 else edge_right - (-.06 + .03)
            x0 = -14 + i * 7.03 if i < 2 else .06
            x1 = x0 + 7.0 if i < 2 else edge_right
            item = s.box('bank', (x0, y - 2.5 + RNG.uniform(-.012, .012), -.32), (x1, y + 2.5, -.002 - RNG.uniform(0, .012)), board, .035)
    s.box('boden', (-40, -40, -7.6), (40, 40, -7.5), M['boden'], 0)


NOTCH = (1746, 660)
NAILS = (((1653, 611), (1675, 613)), ((1641, 639), (1664, 640)), ((1642, 665), (1665, 663)), ((1655, 694), (1678, 689)), ((1713, 587), (1728, 598)))


def sweatband(ring, wide=.34):
    """Ein Schweißband aus Frottee um das Handgelenk, weiß mit blauem Streifen."""
    mid = ring.mean(0)
    axes = np.linalg.svd(ring - mid, full_matrices=False)[2]
    ahead, a, b = axes[2], axes[0], axes[1]
    flat = [((q - mid) @ a, (q - mid) @ b) for q in ring]
    hull = np.array([flat[i] for i in mathutils.geometry.convex_hull_2d([mathutils.Vector(q) for q in flat])])
    hull = smooth_path([(*q, 0) for q in np.concatenate([hull, hull[:1]])], .03)[:-1, :2]
    far_ = np.linalg.norm(hull, axis=1)[:, None]
    terry = lambda name, c: colour(name, c, .95, wear=.10, scale=60, bump=.02)
    def band(lo, hi, fat, mat):
        rows = []
        for t_ in np.linspace(0, 1, 15):
            out = fat * (1 - abs(2 * t_ - 1) ** 5) + .004
            rows.append([tuple(mid + ahead * (lo + (hi - lo) * t_) + a * q[0] + b * q[1]) for q in hull * (1 + out / far_)])
        s.grid('schweißband', rows, mat, close_v=True, angle=80)
    band(-wide / 2, wide / 2, .050, terry('frottee', '#f2ecdc'))
    for k in (-.07, .07):
        band(k - .030, k + .030, .060, terry('frottee blau', '#1f5fae'))


def the_man(name):
    """Der Mann aus dem Spiel, hier im Licht des Tisches: seine Farbe kommt aus derselben Kamera, Haut und Stoff bekommen Poren und Maschen."""
    data = json.load(open(os.path.join(WORK, name + '.mesh.json')))
    p, f = np.array(data['place']).reshape(-1, 3), np.array(data['index']).reshape(-1, 3)
    good = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) > 1e-9
    # Im Handrücken der Figur sitzt eine kleine Falte: Form glätten und die Farbe daneben darüberziehen. Die Punkte sind in jeder Haltung dieselben.
    notch, store = None, os.path.join(WORK, 'kerbe.json')
    if name == 'rechts':
        seen = np.array([shown(q) for q in p])
        close = np.linalg.norm(seen - np.array(NOTCH), axis=1) < 9
        close &= p[:, 2] > np.max(p[close][:, 2]) - .25
        top = lambda x, y: int(np.argmin(np.linalg.norm(seen - (x, y), axis=1) - p[:, 2] * 8))
        wrist = np.flatnonzero((np.abs(seen[:, 0] - 1800) < 13) & (np.abs(seen[:, 1] - 660) < 75) & (p[:, 2] > -.1))
        json.dump(dict(kerbe=[int(i) for i in np.flatnonzero(close)], naegel=[[top(*a), top(*b)] for a, b in NAILS], gelenk=[int(i) for i in wrist]), open(store, 'w'))
    known = json.load(open(store))
    notch = p[known['kerbe']].mean(0)
    skin = picture(name + '.png')
    wide, tall = skin.size
    pixels = np.empty(wide * tall * 4, np.float32)
    skin.pixels.foreach_get(pixels)
    pixels = pixels.reshape(tall, wide, 4)
    cx, cy = shown(notch)
    cx, cy = cx * wide / V['size'][0], tall - cy * tall / V['size'][1]
    yy, xx = np.mgrid[0:tall, 0:wide]
    away = np.hypot(xx - cx, yy - cy)
    ring_ = (away > 46) & (away < 60) & (pixels[..., 3] > .9) & (pixels[..., 0] > pixels[..., 2] + .05)
    if ring_.any():
        fill = np.clip((52 - away) / 16, 0, 1)[..., None]
        pixels[..., :3] = pixels[..., :3] * (1 - fill) + pixels[ring_][:, :3].mean(0) * fill
    for tip, back in known['naegel']: # Fingernägel, denn die Figur im Spiel hat keine
        a, b = (np.array(shown(p[i])) * (wide / V['size'][0], -tall / V['size'][1]) + (0, tall) for i in (tip, back))
        d = (a - b) / max(1e-6, np.linalg.norm(a - b))
        u, v = (xx - a[0]) * d[0] + (yy - a[1]) * d[1], -(xx - a[0]) * d[1] + (yy - a[1]) * d[0]
        r = (np.abs(u / 12.5) ** 2.6 + np.abs(v / 9.5) ** 2.6) ** (1 / 2.6)
        rim, inner = np.clip(1 - np.abs(r - 1.06) / .22, 0, 1)[..., None] * .5, np.clip((1.02 - r) / .14, 0, 1)[..., None]
        base = pixels[..., :3]
        nail = base * .45 + np.array((.86, .60, .50)) * .55 + .16 * np.clip((u[..., None] - 7) / 3, 0, 1)
        pixels[..., :3] = base * (1 - rim) + base * .45 * rim
        pixels[..., :3] = pixels[..., :3] * (1 - inner) + nail * inner
    skin.pixels.foreach_set(pixels.ravel())
    skin.update()
    sweatband(p[known['gelenk']])
    g = Nodes('mann')
    at = g.add('TexCoord').outputs
    tone_ = g.add('TexImage', {'Vector': at['Window']}, image=skin, extension='EXTEND', interpolation='Cubic').outputs[0]
    rgb = g.add('SeparateColor', {0: tone_}).outputs
    cloth = g.add('MapRange', {'Value': g.add('Math', {0: rgb[2], 1: rgb[0]}, operation='SUBTRACT').outputs[0], 'From Min': -.03, 'From Max': .02}).outputs[0]
    place = at['Object']
    pore = g.add('TexNoise', {'Vector': place, 'Scale': 20, 'Detail': 7, 'Roughness': .6}).outputs['Fac']
    blotch = g.add('TexNoise', {'Vector': place, 'Scale': 3.2, 'Detail': 4}).outputs['Fac']
    knit = g.add('TexWave', {'Vector': place, 'Scale': 16, 'Distortion': .6}, wave_type='BANDS', bands_direction='DIAGONAL').outputs['Fac']
    skin_h = g.add('Math', {0: g.add('Math', {0: pore, 1: .5}, operation='MULTIPLY').outputs[0], 1: blotch}, operation='ADD').outputs[0]
    height = g.add('Mix', {0: cloth, 2: skin_h, 3: knit}, data_type='FLOAT').outputs[0]
    warm = g.add('Mix', {0: g.add('MapRange', {'Value': blotch, 'From Min': .38, 'From Max': .68, 'To Min': 0, 'To Max': .34}).outputs[0], 6: tone_, 7: g.add('Mix', {0: 1.0, 6: tone_, 7: (.90, .72, .68, 1)}, data_type='RGBA', blend_type='MULTIPLY').outputs[2]}, data_type='RGBA').outputs[2]
    warm = g.add('Mix', {0: 1.0, 6: warm, 7: (.74, .80, .92, 1)}, data_type='RGBA', blend_type='MULTIPLY').outputs[2]  # die Abendsonne macht Haut sonst orange
    color = g.add('Mix', {0: cloth, 6: warm, 7: tone_}, data_type='RGBA').outputs[2]
    rough = g.add('Mix', {0: cloth, 2: g.add('MapRange', {'Value': pore, 'From Min': .3, 'From Max': .7, 'To Min': .48, 'To Max': .72}).outputs[0], 3: .85}, data_type='FLOAT').outputs[0]
    inputs = {'Base Color': color, 'Roughness': rough, 'Subsurface Weight': .12, 'Subsurface Radius': (.10, .035, .02), 'Subsurface Scale': .5, 'Normal': g.add('Bump', {'Height': height, 'Distance': .014, 'Strength': .45}).outputs[0]}
    item = s.mesh(name, p, f[good], g.finish(g.add('BsdfPrincipled', inputs).outputs[0]), 0)
    shape = bmesh.new()
    shape.from_mesh(item.data)
    bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=.004)
    bmesh.ops.holes_fill(shape, edges=[e for e in shape.edges if e.is_boundary], sides=12)
    soft = [v for v in shape.verts if (np.array(v.co) - notch) @ (np.array(v.co) - notch) < .19 ** 2]
    for _ in range(14):
        bmesh.ops.smooth_vert(shape, verts=soft, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    shape.to_mesh(item.data)
    shape.free()
    item.data.polygons.foreach_set('use_smooth', [True] * len(item.data.polygons))
    fine = item.modifiers.new('fein', 'SUBSURF')
    fine.levels = fine.render_levels = 2


# ---------------------------------------------------------------- Anordnung
def egg_cup(at, k=1.0, tip=62, turn=-10):
    """Der Pokal: ein Eierbecher in Goldfolie, mit Henkeln aus Pfeifenputzern. Er lehnt so, dass man ihn von der Seite sieht."""
    spin = np.array((mathutils.Euler((0, 0, math.radians(turn))).to_matrix() @ mathutils.Euler((math.radians(-tip), 0, 0)).to_matrix()))
    go = lambda p: tuple(spin @ (np.array(p, float) * k) + np.array(at))
    gold = colour('goldfolie', '#e0a52e', .24, metallic=1, wear=.10, scale=26, bump=.006)
    profile = ((0, 0), (.235, 0), (.245, .03), (.235, .06), (.12, .10), (.065, .17), (.060, .25), (.095, .29), (.060, .33), (.15, .40), (.245, .52), (.285, .68), (.300, .86), (.318, .875), (.312, .895), (.292, .885), (.27, .70), (.22, .55), (.12, .46), (0, .44))
    a = np.linspace(0, math.tau, 56, endpoint=False)
    s.grid('eierbecher', [[go((r * math.cos(t), r * math.sin(t), z)) for t in a] for r, z in profile], gold, close_v=True, angle=40)
    fluff = yarn_('pfeifenputzer', '#b9f24c', '#7fb52a', 14)
    for e in (-1, 1):
        ring = [(e * (.27 + .235 * math.sin(q)), 0, .655 + .185 * math.cos(q)) for q in np.linspace(.12, math.pi - .05, 26)]
        path = np.array([go(q) for q in ring])
        rows, uv = [], []
        for i, p in enumerate(path):
            d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            side = np.cross(d, (0, 0, 1)); side /= np.linalg.norm(side)
            other = np.cross(d, side)
            rows.append([tuple(p + .036 * k * (side * math.cos(q) + other * math.sin(q))) for q in np.linspace(0, math.tau, 13)])
            uv.append([(i * .06, q / 12) for q in range(13)])
        s.grid('henkel', rows, fluff, uv=uv, angle=180)
    # Sockel aus einem Bauklotz
    lo = [go((x, y, z)) for z in (-.20, 0) for y in (-.25, .25) for x in (-.29, .29)]
    s.mesh('sockel', lo, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], M['clubGloss'], 30, bevel=.03)


def layout_wide():
    desks(9)
    the_map()
    own, light, nord, west, east = on_map(738, 1400), on_map(1560, 860), on_map(1005, 628), on_map(300, 1390), on_map(1450, 1440)
    cap((*own, MAPZ(*own) + .01), 'hafen', -8, .34)
    cap((*light, MAPZ(*light) + .01), 'leucht', 6, .34)
    cap((*nord, MAPZ(*nord) + .01), 'nord', -4, .34)
    cap((*west, MAPZ(*west) + .03), '', 12, .30, flip=True)
    cap((*east, MAPZ(*east) + .03), '', -10, .30, flip=True)
    here = on_map(898, 1300)
    bus(here, 2, 1.12)
    # Die drei Wege, jeder aus seinem eigenen Stoff und jeder vom Bus bis ans Ziel: Wolle, Kette, Bäckergarn.
    lime, red = yarn_('wolle lime', '#b9f24c', '#86c92c'), yarn_('bäckergarn', '#f6f1e4', '#c8281c', 4)
    goal = on_map(1556, 1082)
    string('weg lime', [(here[0] + .50, here[1] + .02), on_map(1100, 1296), on_map(1210, 1262), on_map(1370, 1188), on_map(1480, 1132), goal], lime, .056, seed=2)
    loop = [(light[0] + .50 * math.cos(q), light[1] + .50 * math.sin(q)) for q in np.linspace(-2.3, 4.15, 22)]
    string('schlinge', loop, lime, .050, seed=4)
    pin(goal, 'rotPlastik')
    cage_(196, 1152, 168, 72, up=.25)
    door = on_map(385, 1150)
    chain('weg kette', [(here[0] - .46, here[1] + .10), on_map(800, 1215), on_map(742, 1172), on_map(640, 1158), on_map(520, 1166), on_map(450, 1172), (door[0] + .12, door[1] - .02)], 1.5)
    padlock((door[0] + .06, door[1] - .03), -28, .62)
    tape_(on_map(436 if NEAR else 336, 965), (2.05, .58), 2.5, 'kaefig', seed=1)
    work = on_map(505, 1372) if NEAR else on_map(470, 1478)
    string('weg klausur', [(here[0] - .48, here[1] - .07), on_map(745, 1318), *([on_map(655, 1322), on_map(575, 1338)] if NEAR else [on_map(655, 1330), on_map(585, 1372), on_map(520, 1420)]), work, (work[0] - .04, work[1] - .20)], red, .040, seed=5)
    at = on_map(482, 1500) if NEAR else on_map(441, 1606)
    for i, t in enumerate((-9, -3)):
        slab('heft', (at[0] + .05 * i, at[1], .04 + .05 * i), (1.02, 1.32, .045), 7 + t, M['papier'], .01)
    sheet_('heft', (at[0], at[1], .15), (1.02, 1.32), 7, printed('klausur', 'klausur', .5, coat=.2), curl=.09, n=24, mark='klausur', thick=.012)
    clip((work[0] + (.26 if NEAR else 0), work[1] - (.01 if NEAR else .03)), 12, 'red', .78, .29 if NEAR else .24)
    # der Gegner, aus der Zeitung geschnitten
    at = on_map(1302, 566)
    sheet_('zeitung', (*at, .05), (1.34, 1.67), -5, printed('zeitung', 'zeitung', .85, shine=.1), curl=.14, n=30, mark='zeitung', seed=3, corner=[(True, False)], thick=.004)
    tape_((at[0] - .06, at[1] + .80, 0), (.62, .22), -12, seed=5)
    # nächster Schritt: Zettel und Binde
    if NEAR:
        sheet_('zettel', (2.10, -1.02, .04), (2.16, 1.32), -3, printed('zettel', 'zettel', .75), curl=.09, n=50, fold=(('u', .5, .03),), mark='zettel', flat=True, seed=9, thick=.006)
        armband((2.03, -1.50), (1.80, .44), 1.6)
        hook = (2.84, -.47)
        string('weg lime 2', [goal, (2.82, .34), (2.74, .02), (hook[0] + .07, hook[1] + .12), (hook[0] + .08, hook[1] - .05), (hook[0] - .05, hook[1] - .08), (hook[0] - .08, hook[1] + .05), (hook[0] + .03, hook[1] + .09)], lime, .046, seed=8, lift=.075)
        pin(hook, 'rotPlastik', .12)
    else:
        sheet_('zettel', (4.62, -2.12, .02), (3.35, 2.1), -2.2, printed('zettel', 'zettel', .75), curl=.12, n=50, fold=(('u', .5, .05),), mark='zettel', flat=True, seed=9, thick=.006)
        armband((4.45, -2.95), (2.72, .70), 1.6)
        hook = (3.24, -1.24)
        string('weg lime 2', [goal, on_map(1592, 1170), on_map(1572, 1280), on_map(1598, 1390), (hook[0] + .05, hook[1] + .12), (hook[0] + .10, hook[1] - .06), (hook[0] - .05, hook[1] - .11), (hook[0] - .11, hook[1] + .03), (hook[0] + .02, hook[1] + .10)], lime, .050, seed=8, lift=.075)
        pin(hook, 'rotPlastik', .10)
    # Jahr
    ruler_((-1.28, -3.40), 5.9, .7)
    # Ecke links: Stulle und Aufstellung, Karten für später, Becher
    sheet_('brotpapier', (-5.30, -2.62), (1.95, 2.24), 8, printed('brotpapier', 'brotpapier', .35, coat=.25, grain=.002), curl=.25, wave=.06, n=40, fold=(('u', .5, .05), ('v', .5, .05)), mark='brotpapier', seed=6, thick=.004)
    for kind, at, turn, shut in (('land', (-6.02, 1.95), 11, True), ('region', (-5.78, 1.10), 4, True), ('stadt', (-5.55, .16), -5, False)):
        folded(kind, at, turn, (1.38, 1.80), shut, {'land': 4, 'region': 8, 'stadt': 12}[kind])
    enamel_mug(s, (-5.25, 3.28, 0), 9.6, -.5)
    planner_at = (5.30, 2.98)
    for i in range(4):
        slab('kalenderblatt', (*planner_at, .02 + .03 * i), (1.62, 1.86, .026), -6 + .5 * i, M['papier'], .006)
    sheet_('kalender', (*planner_at, .16), (1.62, 1.86), -4, printed('kalender', 'kalender', .7), curl=.14, n=30, mark='kalender', seed=2, thick=.004, corner=[(False, False)])
    put = where((*planner_at, .16), -4)
    for i in range(9):
        x = -.68 + i * .17
        s.tube('ringbuch', [put(x, .93 + .07 * math.cos(a), .03 + .09 * math.sin(a)) for a in np.linspace(0, math.tau, 24)], .012, M['steel'], 8)
    notes((-3.45, 3.07), .98, 4)
    tape_((-3.42, 2.30), (1.50, .32), -2, 'ereignisse', seed=7)
    tape_(on_map(915, 1160 if NEAR else 1216), (1.05, .27), 2, 'hier', seed=21, LIFT=.05)
    tape_((-5.35, -1.44), (1.45, .32), 6, 'mannschaft', seed=8, LIFT=.12)
    NEAR or tape_((4.10, 2.22), (1.15, .30), -5, 'termine', seed=9, LIFT=.20)
    tape_(on_map(1284, 771), (1.66, .58), -3, 'juri', seed=10)
    tape_((-3.32, -3.02), (2.35, .33), 1.5, 'jahr', seed=12)
    tape_((3.98, -3.49), (1.85, .33), -1, 'turnier', seed=13, LIFT=.06)
    egg_cup((2.37, -3.50, .30), .98)
    felt((2.62, -3.72), (3.55, -3.50), 'black', 'lime') if False else None
    # Kram
    pencil((-1.55, 3.02), (-.10, 3.42), 'gruenPlastik', cap_='gummi', z=.14)
    sheet_('merkzettel', (-5.80, 1.29, .36), (.98, .38), 3, plain('gelb', srgb('#f6dc6a'), .7, wear=.05), curl=.10, n=16, mark='spaeter', seed=4)
    sheet_('merkzettel', (-5.98, 2.07, .42), (1.02, .28), 9, plain('gelb2', srgb('#f6dc6a'), .7, wear=.05), curl=.06, n=16, mark='nochspaeter', seed=6)
    NEAR or the_man('rechts')


def layout_phone():
    desks(9)
    the_map()
    own, nord_, sea = on_map(880, 1478), on_map(1010, 628), on_map(1545, 850)
    for p, a, t in ((own, 'hafen', -6), (sea, 'leucht', 6), (nord_, 'nord', 8)):
        cap((*p, MAPZ(*p) + .01), a, t, .40)
    west = on_map(1390, 1452)
    cap((*west, MAPZ(*west) + .03), '', 12, .32, flip=True)
    here = on_map(880, 1296)
    bus(here, 14, 1.25)
    lime, red = yarn_('wolle lime', '#b9f24c', '#86c92c'), yarn_('bäckergarn', '#f6f1e4', '#c8281c', 4)
    goal = on_map(1556, 1082)
    string('weg lime', [(here[0] + .58, here[1] + .14), on_map(1100, 1296), on_map(1210, 1262), on_map(1370, 1188), on_map(1480, 1132), goal], lime, .062, seed=2)
    string('weg lime 2', [goal, (2.22, 1.55), (2.38, .9), (2.12, .1), (2.28, -.8), (2.10, -1.86)], lime, .056, seed=8)
    string('schlinge', [(sea[0] + .58 * math.cos(q), sea[1] + .58 * math.sin(q)) for q in np.linspace(-2.3, 4.15, 22)], lime, .056, seed=4)
    pin(goal, 'rotPlastik')
    cage_(690, 1148, 168, 72, up=.25)
    door = on_map(684, 1150)
    chain('weg kette', [(here[0] - .52, here[1] - .05), (here[0] - .86, here[1] - .04), (here[0] - 1.14, here[1] + .16), (door[0] - .05, door[1] - .10)], 1.7)
    padlock((door[0] + .02, door[1] - .02), 12, .66)
    tape_((-1.54, 1.52), (2.05, .58), 3, 'kaefig', seed=1)
    tape_((-.60, .60), (1.50, .34), 4, 'hier', seed=21, LIFT=.05)
    work = (-2.16, -.72)
    string('weg klausur', [(here[0] - .38, here[1] - .24), (-1.72, -.52), (-2.02, -.46), work, (work[0] - .03, work[1] - .22)], red, .046, seed=5)
    sheet_('heft', (-2.06, -1.34, .12), (1.06, 1.36), 6, printed('klausur', 'klausur', .5, coat=.2), curl=.09, n=24, mark='klausur', thick=.03)
    clip((work[0], work[1] + .03), 10, 'red', .74, .20)
    sheet_('zeitung', (.08, 3.62, .05), (1.14, 1.42), 4, printed('zeitung', 'zeitung', .85, shine=.1), curl=.14, n=30, mark='zeitung', seed=3, corner=[(True, False)], thick=.004)
    tape_((-.16, 2.76), (1.84, .60), 3, 'juri', seed=10)
    sheet_('zettel', (.10, -3.03, .03), (4.85, 2.42), -1.6, printed('zettel', 'zettel', .75), curl=.12, n=50, fold=(('u', .5, .05),), mark='zettel', flat=True, seed=9, thick=.006)
    armband((-.10, -4.32), (4.3, .92), 1.2)
    ruler_((-.36, 4.98), 4.5, 0)
    egg_cup((2.28, 4.86, .25), .66)
    tape_((-1.50, 4.48), (2.32, .36), -1.5, 'jahr', seed=12)
    tape_((1.62, 4.50), (1.80, .36), 2, 'turnier', seed=13, LIFT=.05)
    sheet_('brotpapier', (-2.03, -5.52, .02), (1.16, 1.24), 5, printed('brotpapier', 'brotpapier', .35, coat=.25, grain=.002), curl=.2, wave=.05, n=30, mark='brotpapier', seed=6, thick=.004)
    for i in range(3):
        slab('kalenderblatt', (-.68, -5.50, .02 + .03 * i), (1.08, 1.22, .026), -4 + .5 * i, M['papier'], .006)
    sheet_('kalender', (-.68, -5.50, .12), (1.08, 1.22), -3, printed('kalender', 'kalender', .7), curl=.10, n=24, mark='kalender', seed=2, thick=.004)
    notes((.66, -5.36), .66, 4)
    for kind, at, turn, shut in (('land', (2.04, -5.20), 4, True), ('region', (2.02, -5.46), 1, True), ('stadt', (1.96, -5.74), -3, False)):
        folded(kind, at, turn, (1.02, 1.00), shut, {'land': 2, 'region': 4, 'stadt': 6}[kind])
    for x, w_, name in ((-2.0, 1.30, 'mannschaft'), (-.68, 1.14, 'termine'), (.62, 1.28, 'ereignisse'), (1.92, 1.05, 'karten')):
        tape_((x, -6.05), (w_, .32), RNG.uniform(-2, 2), name, seed=len(name), LIFT=.26)
    if os.path.exists(os.path.join(WORK, 'handy.mesh.json')):
        the_man('handy')


def light():
    world = bpy.data.worlds.new('luft')
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND') if any(n.type == 'BACKGROUND' for n in world.node_tree.nodes) else world.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .70, .95, 1), .40
    if not any(n.type == 'OUTPUT_WORLD' for n in world.node_tree.nodes):
        out = world.node_tree.nodes.new('ShaderNodeOutputWorld')
        world.node_tree.links.new(bg.outputs[0], out.inputs[0])
    towards = np.array((-.80, .42, .62))
    towards /= np.linalg.norm(towards)
    lamp = bpy.data.lights.new('sonne', 'SUN')
    lamp.energy, lamp.angle, lamp.color = 8.2, math.radians(1.0), (1.0, .70, .38)
    item = bpy.data.objects.new('sonne', lamp)
    item.rotation_euler = mathutils.Vector(towards).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(item)
    # Das Klassenfenster steht weit links: seine Sprossen teilen das Licht auf dem Tisch.
    far_ = 13
    mid = towards * far_ + np.array((.2, .0, 0))
    side = np.cross((0, 0, 1), towards)
    side /= np.linalg.norm(side)
    up = np.cross(towards, side)
    bar = lambda a0, b0, a1, b1: s.mesh('fensterrahmen', [tuple(mid + side * a + up * b) for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))], [(0, 1, 2, 3)], M['black'], 0)
    frames = []
    for a in WINDOW['a']:
        frames.append(bar(a - .24, -30, a + .24, 30))
    for b in WINDOW['b']:
        frames.append(bar(-30, b - .15, 30, b + .15))
    for f in frames:
        f.visible_camera = f.visible_glossy = f.visible_diffuse = False
    for at, size, color, power, to in (((0, 1, 15), (16, 12), (1, .93, .84), 210, (0, 0, -1)), ((-11, 6, 9), (8, 6), (1, .84, .62), 150, (.8, -.45, -.7))):
        lamp = bpy.data.lights.new('fläche', 'AREA')
        lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = 'RECTANGLE', *size, power, color
        item = bpy.data.objects.new('fläche', lamp)
        item.location, item.rotation_euler, item.visible_camera = at, mathutils.Vector(to).to_track_quat('-Z', 'Y').to_euler(), False
        s.collection.objects.link(item)


WINDOW = dict(a=(-3.6, 2.6, 8.8), b=(-3.9, .55, 5))


def eye():
    t = math.radians(V['tilt'])
    at = np.array((V['at'][0], V['at'][1] - V['far'] * math.sin(t), V['far'] * math.cos(t)))
    data = bpy.data.cameras.new('auge')
    data.sensor_fit, data.sensor_width, data.lens = 'HORIZONTAL', 36, 18 / V['half']
    item = bpy.data.objects.new('auge', data)
    item.location, item.rotation_euler = at, (t, 0, 0)
    bpy.context.scene.collection.objects.link(item)
    bpy.context.scene.camera = item
    if V.get('blur'):
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, V['far'], V['blur']
    f, r, u = np.array((0, math.sin(t), -math.cos(t))), np.array((1, 0, 0)), np.array((0, math.cos(t), math.sin(t)))
    W_, H_ = V['size']

    def shown(p):
        d = np.array(p, float) - at
        z = d @ f
        return [round(W_ / 2 * (1 + d @ r / z / V['half']), 2), round(H_ / 2 - W_ / 2 * (d @ u) / z / V['half'], 2)]
    return shown


shown = eye()
(layout_phone if PHONE else layout_wide)()
light()
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
c = scene.cycles
c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', int(OPT.get('samples', 48)), True, float(OPT.get('fein', .02))
c.use_denoising, c.denoiser, c.denoising_use_gpu = True, 'OPENIMAGEDENOISE', False
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.sample_clamp_indirect = 6, 3, 3, 6
c.caustics_reflective = c.caustics_refractive = False
scene.render.threads_mode, scene.render.threads = 'FIXED', 8
scene.render.resolution_x, scene.render.resolution_y = V['size']
scene.render.resolution_percentage = round(100 * float(OPT.get('scale', .5)))
scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
scene.view_settings.exposure = float(OPT.get('hell', 0))
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = TARGET
json.dump({'size': V['size'], 'marks': {k: dict(at=[shown(p) for p in v[:4]], size=v[4]) for k, v in MARKS.items()}, 'map': {k: shown((*on_map(*p), .05)) for k, p in dict(own=(742, 1385), light=(1560, 860), nord=(1005, 628), west=(300, 1390), east=(1450, 1440), bus=(898, 1300)).items()}}, open(TARGET.replace('.png', '.json'), 'w'))
begin = time.time()
bpy.ops.render.render(write_still=True)
print('FERTIG', TARGET, round(time.time() - begin), 's', len(bpy.data.objects), 'Dinge')
