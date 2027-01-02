"""The living city: builds the whole harbour district and renders it.
blender --background --factory-startup --python-exit-code 1 --threads 8 --python city.py -- <view> <out.png> [size=960] [samples=32] [save]"""
import math, os, random, sys, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, mathutils
import numpy as np
import OpenImageIO as oiio
from lib import *
from layout import *
import parts as T
ARGS = sys.argv[sys.argv.index('--') + 1:]
os.environ['SICHT'] = ARGS[0]
import ground as Ground

VIEW, OUT = ARGS[0], ARGS[1]
OPT = dict(a.split('=') if '=' in a else (a, True) for a in ARGS[2:])
R = random.Random(11)
TAU = math.pi * 2
T0 = time.time()
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
# ------------------------------------------------------------------ eye
VIEWS = {  # size, place, goal, millimetres, where the horizon lies (part of the height from the top) or none
    'haupt': ((1920, 1080), (0, -212, 196), (0, -4, 0), 37.5, .088),
    'nah': ((1920, 1080), (40, 50, 33), (61, 118, -2.5), 29, None),
    'handy': ((780, 1688), (47, -262, 318), (47, 0, 0), 92, .108),
}
SIZE, EYE, GOAL, LENS, HORIZON = VIEWS[VIEW]
EYE = V(EYE)


def eye():
    data = bpy.data.cameras.new('eye')
    data.sensor_fit, data.sensor_width, data.lens, data.clip_end = 'HORIZONTAL', 36, LENS, 3000
    o = bpy.data.objects.new('eye', data)
    o.location = EYE
    look = V(GOAL) - EYE
    yaw, pitch = math.atan2(look.x, look.y), math.atan2(look.z, math.hypot(look.x, look.y))
    if HORIZON is not None:
        # The edge of the ball in the middle of the picture goes where the layout wants it.
        best = max(math.atan2(drop(EYE.x, y) - EYE.z, y - EYE.y) for y in range(20, 900, 2))
        half = math.atan(18 / LENS * SIZE[1] / SIZE[0])
        pitch = best - math.atan(math.tan(half) * (1 - 2 * HORIZON))
    o.rotation_euler = (math.pi / 2 + pitch, 0, -yaw)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    bpy.context.view_layer.update()
    return o, pitch, yaw


CAM, PITCH, YAW = eye()
INV = CAM.matrix_world.inverted()


def seen(x, y, z=0):
    p = INV @ bend(x, y, z)
    k = LENS / 36 * SIZE[0] / -p.z
    return p.x * k + SIZE[0] / 2, SIZE[1] / 2 - p.y * k, k


def visible(x, y, room=90):
    u, v, k = seen(x, y)
    return k > 0 and -room < u < SIZE[0] + room and -room < v < SIZE[1] + room * 2.2


# ------------------------------------------------------------------ who stands where
RES = 2
GX, GY = 440, 320
OCC = np.zeros((GY * RES, GX * RES), bool)


def cells(x, y, w, d, a, grow=0.0):
    r = math.hypot(w, d) / 2 + grow + 1
    i0, i1, j0, j1 = int((y - r + 150) * RES), int((y + r + 150) * RES) + 1, int((x - r + GX / 2) * RES), int((x + r + GX / 2) * RES) + 1
    i0, j0 = max(0, i0), max(0, j0)
    yy, xx = np.mgrid[i0:max(i0, min(i1, GY * RES)), j0:max(j0, min(j1, GX * RES))]
    px, py = (xx + .5) / RES - GX / 2 - x, (yy + .5) / RES - 150 - y
    u, v = px * math.cos(a) + py * math.sin(a), -px * math.sin(a) + py * math.cos(a)
    return slice(i0, i0 + yy.shape[0]), slice(j0, j0 + yy.shape[1]), (np.abs(u) < w / 2 + grow) & (np.abs(v) < d / 2 + grow)


def free(x, y, w, d, a=0, grow=0.0):
    i, j, m = cells(x, y, w, d, a, grow)
    return m.any() and not (OCC[i, j] & m).any()


def take(x, y, w, d, a=0, grow=0.0):
    i, j, m = cells(x, y, w, d, a, grow)
    OCC[i, j] |= m


yy, xx = np.mgrid[0:GY * RES, 0:GX * RES]
OCC |= ~inside((xx + .5) / RES - GX / 2, (yy + .5) / RES - 150)
for k in range(2):      # a little distance to the water
    OCC |= np.roll(OCC, 1, 0) | np.roll(OCC, -1, 0) | np.roll(OCC, 1, 1) | np.roll(OCC, -1, 1)
for name, line in LINES.items():
    for a, b in zip(line[:-1], line[1:]):
        m = (a + b) / 2
        take(*m, np.linalg.norm(b - a) + .6, STREETS[name][0] + 3.0, math.atan2(*(b - a)[::-1]))
for x, y, w, d, a in PLACES.values():
    take(x, y, w, d, a)
low = lambda x, y: any(a <= x <= a + w and b <= y <= b + d for a, b, w, d in LOW)
if VIEW == 'nah':
    # Nothing may stand between the eye and the men on their way.
    LOW = LOW + [(58, 76, 34, 34)]
HS = .86                                 # houses a little smaller than the men would need: that is how picture books do it

# ------------------------------------------------------------------ ground
art, white, _ = Ground.paint()
pic = bpy.data.images.new('ground', Ground.WIDE, Ground.TALL, float_buffer=False)
pic.colorspace_settings.name = 'sRGB'
pic.pixels.foreach_set(art[::-1].ravel())
pic.pack()
mask = bpy.data.images.new('white lines', Ground.WIDE, Ground.TALL, float_buffer=False)
mask.colorspace_settings.name = 'Non-Color'
mask.pixels.foreach_set(np.repeat(white[::-1, :, None], 4, 2).astype(np.float32).ravel())
mask.pack()
LINE.update(pic=mask, box=(Ground.X0, Ground.X1, Ground.GY0, Ground.GY1))
del art
print('ground', round(time.time() - T0))


def ground_material():
    g = G('ground')
    uv = g('UVMap').outputs[0]
    tex = g('TexImage', {'Vector': uv}, image=pic, extension='EXTEND')
    light = g('RGBToBW', {0: tex.outputs[0]}).outputs[0]
    b = g('Bump', {'Height': light, 'Distance': .12, 'Strength': .5}).outputs[0]
    return g.done(g('BsdfPrincipled', {'Base Color': tex.outputs[0], 'Roughness': .82, 'Specular IOR Level': .22, 'Normal': b}).outputs[0])


def ground_mesh():
    """Land cut out along the shore, fine enough to bend."""
    import bmesh
    poly = [V((x, y, 0)) for x, y in SHORE]
    b = bmesh.new()
    for p in poly:
        b.verts.new(p)
    f = b.faces.new(b.verts)
    for axis, lo, hi in ((0, -300, 300), (1, -250, 150)):
        for t in range(lo + 10, hi, 10):
            no = (1, 0, 0) if axis == 0 else (0, 1, 0)
            co = (t, 0, 0) if axis == 0 else (0, t, 0)
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=co, plane_no=no)
    uv = b.loops.layers.uv.new('uv')
    for f in b.faces:
        for l in f.loops:
            l[uv].uv = ((l.vert.co.x - Ground.X0) / (Ground.X1 - Ground.X0), (l.vert.co.y - Ground.GY0) / (Ground.GY1 - Ground.GY0))
    for v in b.verts:
        v.co = bend(*v.co)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new('ground')
    b.to_mesh(me)
    b.free()
    me.materials.append(ground_material())
    if me.polygons[0].normal.z < 0:
        me.flip_normals()
    o = bpy.data.objects.new('ground', me)
    bpy.context.scene.collection.objects.link(o)


ground_mesh()
SEA = -2.0


def quays():
    m, n = M('quay'), len(SHORE)
    for i in range(n):
        a, b = SHORE[i], SHORE[(i + 1) % n]
        L = np.linalg.norm(b - a)
        if min(a[1], b[1]) < -140 or L < .01:
            continue
        rocky = a[1] > 96 and -5 < a[0] < 101
        mid, ang = (a + b) / 2, math.atan2(*(b - a)[::-1])
        m.add([(*a, 0), (*b, 0), (*b, SEA - 1), (*a, SEA - 1)], [(0, 1, 2, 3)], '#7d7264')
        if rocky:
            for k in range(int(L * 2.2)):
                t = R.random()
                p = a + (b - a) * t
                m.ball(p[0] + R.uniform(-1.6, 1.0), p[1] + R.uniform(-1.3, 1.3), R.uniform(-2.2, -.4), R.uniform(.5, 1.2), R.choice(['#857a6c', '#6e665c', '#9b8f7e']), 1, .8, .7, R)
        else:
            m.push(*mid, 0, ang)
            m.box(0, 0, -.35, L + .1, .8, .5, '#cbbda2', .07)
            m.box(0, -.2, SEA + .2, L, .5, .25, '#4f5a50')
            m.pop()
            if i % 2 == 0:
                m.push(mid[0], mid[1], 0, ang)
                for s in (-1, 1):
                    m.cyl(0, s * .9 if inside(mid[0] - math.sin(ang) * s, mid[1] + math.cos(ang) * s) else 9999, .1, .22, .5, '#2c3236', 8, .3) if inside(mid[0] - math.sin(ang) * s, mid[1] + math.cos(ang) * s) else None
                    if not inside(mid[0] - math.sin(ang) * s, mid[1] + math.cos(ang) * s):
                        m.push(0, s * .55, SEA + .6, 0, 1, math.pi / 2)
                        m.cyl(0, 0, -.2, .5, .4, '#22272a', 10)
                        m.pop()
                m.pop()
    put_bent(m, 'quay')


quays()


def sea():
    g = G('sea')
    p = g('TexCoord').outputs['Object']
    w1 = g('TexNoise', {'Vector': g.times(p, (.16, .42, 1)), 'Scale': 1, 'Detail': 4}).outputs['Fac']
    w2 = g('TexNoise', {'Vector': g.times(p, (.9, 2.1, 1)), 'Scale': 1, 'Detail': 3}).outputs['Fac']
    b = g('Bump', {'Height': g.math('ADD', g.math('MULTIPLY', w1, .9), g.math('MULTIPLY', w2, .22)), 'Distance': .55, 'Strength': .55}).outputs[0]
    y = g('SeparateXYZ', {0: p}).outputs[1]
    deep = g('Mix', {0: g.rng(y, 20, 260, 0, 1), 6: (*srgb('#2f7f86'), 1), 7: (*srgb('#3b6f86'), 1)}, data_type='RGBA').outputs[2]
    near = g('Attribute', attribute_name='shore').outputs['Fac']
    foam = g.math('GREATER_THAN', g.math('ADD', near, g.math('MULTIPLY', g('TexNoise', {'Vector': p, 'Scale': .9, 'Detail': 4}).outputs['Fac'], .62)), 1.13)
    crest = g.math('GREATER_THAN', g('TexNoise', {'Vector': g.times(p, (.20, 1.1, 1)), 'Scale': 1, 'Detail': 5, 'Roughness': .62}).outputs['Fac'], .665)
    white = g.math('MAXIMUM', g.math('MULTIPLY', foam, .75), g.math('MULTIPLY', crest, .5))
    col = g('Mix', {0: white, 6: g('Mix', {0: g.math('MULTIPLY', near, .5), 6: deep, 7: (*srgb('#5fb0a4'), 1)}, data_type='RGBA').outputs[2], 7: (*srgb('#f3efe2'), 1)}, data_type='RGBA').outputs[2]
    mt = g.done(g('BsdfPrincipled', {'Base Color': col, 'Roughness': g.rng(white, 0, 1, .16, .7), 'Specular IOR Level': .8, 'Normal': b}).outputs[0])
    xs, ys = np.arange(-460, 461, 5.0), np.arange(20, 480, 5.0)
    pts = [(x, y) for y in ys for x in xs]
    me = bpy.data.meshes.new('sea')
    w = len(xs)
    me.from_pydata([tuple(bend(x, y, SEA)) for x, y in pts], [], [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(len(ys) - 1) for i in range(w - 1)])
    arr = np.array(pts)
    d = np.full(len(arr), 99.0)
    for q in SHORE:
        d = np.minimum(d, np.hypot(arr[:, 0] - q[0], arr[:, 1] - q[1]))
    at = me.attributes.new('shore', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.clip(1 - d / 9, 0, 1).astype(np.float32))
    me.materials.append(mt)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('sea', me))


sea()
# ------------------------------------------------------------------ the bricks
HOUSES = [T.house(s) for s in range(84)]
HOUSES = [(m.mesh(), w * HS, d * HS, skin) for m, (w, d, skin) in HOUSES]
KEEP = lambda made: [(m.mesh(), *size) for m, size in made]
SHEDS, GARAGES = KEEP([T.shed(s) for s in range(8)]), KEEP([T.garages(s) for s in range(4)])
TREES = [T.tree(s).mesh() for s in range(9)]
BLOOMS = [T.tree(40 + s, 'bloom').mesh() for s in range(5)]
PINES = [T.tree(60 + s, 'pine').mesh() for s in range(3)]
BUSHES = [T.bush(s).mesh() for s in range(6)]
BEDS, CARS, STALLS, CRATES, WASH = ([f(s).mesh() for s in range(n)] for f, n in ((T.bed, 6), (T.car, 9), (T.stall, 6), (T.crates, 8), (T.washing, 7)))
TRAM, LAMP, BENCH, COLUMN, BIKE, GOAL, MAST = T.tram().mesh(), T.lamp().mesh(), T.bench().mesh(), T.column().mesh(), T.bike().mesh(), T.goal().mesh(), T.mast().mesh()
GULLS, CLOUDS = [T.gull(s).mesh() for s in range(3)], [T.cloud(s).mesh() for s in range(6)]
print('bricks', round(time.time() - T0))


def green(x, y, big=True):
    r = R.random()
    if r < .58:
        put(R.choice(TREES), x, y, R.uniform(0, TAU), R.uniform(.75, 1.15), kind='tree')
    elif r < .88:
        put(R.choice(BLOOMS), x, y, R.uniform(0, TAU), R.uniform(.75, 1.05), kind='tree')
    else:
        put(R.choice(PINES), x, y, R.uniform(0, TAU), R.uniform(.7, 1.1), kind='tree')
    take(x, y, 1.6, 1.6)


# ------------------------------------------------------------------ rows of houses along the streets
def paint_for(skin):
    c = np.array(srgb(R.choice(T.BRICKS if skin == 'brickwall' else T.WALLS)))
    grey = np.array(srgb('#7d5a4c' if skin == 'brickwall' else '#d3c3a8'))
    return tuple(float(q) for q in c * .5 + grey * .5)


last = None
for p in np.concatenate([NEXT[::3], WAYS['cage'][::3], WAYS['exam'][::3]]):
    take(*p, 8, 8)
ORDER = ['vorn', 'gang', 'kai', 'hafen', 'nord', 'schul', 'werft', 'buch', 'ring', 'west', 'ost', 'deich', 'fern', 'gasse', 'markt', 'sued', 'osts', 'mole']
for name in ORDER:
    line, half = LINES[name], STREETS[name][0] / 2
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    for side in (-1, 1):
        s = R.uniform(2, 6)
        while s < L[-1] - 2:
            i = min(int(np.searchsorted(L, s)), len(line) - 2)
            d = line[i + 1] - line[i]
            a = math.atan2(d[1], d[0])
            p = line[i]
            if not visible(*p):
                s += 8
                continue
            me, w, dep, skin = R.choice([h for h in HOUSES if h[0] is not last])
            placed = False
            for me, w, dep, skin in (R.choice(HOUSES), R.choice(HOUSES), min(R.sample(HOUSES, 8), key=lambda h: h[1])):
                j = min(int(np.searchsorted(L, s + w / 2)), len(line) - 2)
                d = line[j + 1] - line[j]
                a = math.atan2(d[1], d[0])
                # Front to the street: local -y looks at the middle line.
                off = half + 1.9 + dep / 2 + R.uniform(0, .5)
                x, y = line[j][0] - math.sin(a) * off * side, line[j][1] + math.cos(a) * off * side
                turn = a if side > 0 else a + math.pi
                if not low(x, y) and free(x, y, w, dep, turn, -.35):
                    put(me, x, y, turn, HS, color=paint_for(skin), kind='house', sz=HS * R.uniform(.92, 1.14))
                    take(x, y, w, dep, turn)
                    last, placed = me, True
                    s += w + R.choice([.05, .05, .1, .1, 1.6, 3.2])
                    break
            if not placed:
                s += 2.5
print('rows', COUNT, round(time.time() - T0))
# The yards behind: smaller houses, sheds, beds, washing, trees, until nothing fits any more.
ALL = np.concatenate([np.column_stack([l[:-1], np.diff(l, axis=0)]) for l in LINES.values()])


def along(x, y):
    i = int(np.argmin((ALL[:, 0] - x) ** 2 + (ALL[:, 1] - y) ** 2))
    return math.atan2(ALL[i, 3], ALL[i, 2]), math.hypot(ALL[i, 0] - x, ALL[i, 1] - y)


def tries(n, f):
    for _ in range(n):
        x, y = R.uniform(-215, 215), R.uniform(-112 if VIEW != 'handy' else -146, 142)
        if visible(x, y, 60) and not OCC[int((y + 150) * RES), int((x + GX / 2) * RES)]:
            f(x, y)


def yard_house(x, y):
    a, far = along(x, y)
    me, w, dep, skin = R.choice(HOUSES)
    a += R.choice([0, math.pi / 2, math.pi])
    if not low(x, y) and free(x, y, w, dep, a, 1.3):
        put(me, x, y, a, HS, color=paint_for(skin), kind='house', sz=HS * R.uniform(.72, .95))
        take(x, y, w, dep, a)


def small(pool, kind, grow=.25, size=None):
    def f(x, y):
        a = along(x, y)[0] + R.choice([0, math.pi / 2])
        item = R.choice(pool)
        me, w, d = item if isinstance(item, tuple) else (item, *size)
        if free(x, y, w, d, a, grow):
            put(me, x, y, a, 1, color=R.choice(T.WALLS), kind=kind)
            take(x, y, w, d, a, .2)
    return f


tries(3500, lambda x, y: green(x, y) if R.random() < .16 and free(x, y, 3, 3, 0, .5) else yard_house(x, y))
tries(500, small(GARAGES, 'garages', .6))
tries(900, small(SHEDS, 'shed', .5))
tries(500, small(WASH, 'washing', .3, (5.6, 1.4)))
tries(900, small(BEDS, 'bed', .3, (3.5, 1.6)))
tries(3500, lambda x, y: green(x, y) if free(x, y, 2.6, 2.6, 0, .3) else None)
tries(700, small(BUSHES, 'bush', .1, (1.4, 1)))
print('yards', COUNT, round(time.time() - T0))

# ------------------------------------------------------------------ what stands on the street
ON_WAY = np.concatenate(list(WAYS.values()))
for name, line in LINES.items():
    half, s = STREETS[name][0] / 2, 0.0
    for i in range(1, len(line) - 1):
        d = line[i + 1] - line[i - 1]
        a, (x, y) = math.atan2(d[1], d[0]), line[i]
        if not visible(x, y, 40):
            continue
        nx, ny = -math.sin(a), math.cos(a)
        if on_way(x, y, 7) or min(np.hypot(WAYS[w_][:, 0] - x, WAYS[w_][:, 1] - y).min() for w_ in ('cage', 'exam')) < 4:
            continue
        if i % 9 == 0:
            e = half + .5
            s_ = 1 if (i // 9) % 2 else -1
            put(LAMP, x + nx * e * s_, y + ny * e * s_, kind='lamp')
        if i % 7 == 5 and R.random() < (.8 if np.min((ON_WAY[:, 0] - x) ** 2 + (ON_WAY[:, 1] - y) ** 2) > 9 else .25) and inside(x + nx * (half + 1.1), y + ny * (half + 1.1)):
            q = R.choice([-1, 1]) * (half + 1.2)
            put(R.choice(TREES + BLOOMS + BLOOMS), x + nx * q, y + ny * q, R.uniform(0, TAU), R.uniform(.5, .72), kind='tree')
        if name not in ('mole', 'vorn', 'gang', 'kai', 'gasse') and R.random() < (.13 if STREETS[name][1] == 'road' else .07) and np.min((ON_WAY[:, 0] - x) ** 2 + (ON_WAY[:, 1] - y) ** 2) > 16:
            side = R.choice([-1, 1])
            q = half * .48 * side
            put(R.choice(CARS), x - nx * q, y - ny * q, a + (0 if side > 0 else math.pi) + R.uniform(-.04, .04), 1, kind='car')
        elif R.random() < .09:
            q = R.choice([-1, 1]) * (half + .9)
            put(R.choice([BENCH, BIKE, BIKE, COLUMN] if R.random() < .4 else [BIKE, BENCH]), x + nx * q, y + ny * q, a + (0 if q > 0 else math.pi), 1, kind='street thing')


def tram(name, at, side, back=False):
    line = LINES[name]
    i = int(np.argmin(((line - np.array(at)) ** 2).sum(1)))
    d = line[i + 1] - line[i - 1]
    a = math.atan2(d[1], d[0])
    put(TRAM, line[i][0] - math.sin(a) * 1.9 * side, line[i][1] + math.cos(a) * 1.9 * side, a, 1, .05, kind='tram')


for at, side in (((-88, 2), 1), ((134, -7), 1), ((118, -5), 1), ((-190, -20), -1)):
    tram('hafen', at, side)


def wires():
    m = M('wires')
    line = LINES['hafen']
    for k in (-1.9, 1.9):
        for i in range(1, len(line) - 2):
            f = lambda j: (*(line[j] + np.array([-(line[j + 1] - line[j - 1])[1], (line[j + 1] - line[j - 1])[0]]) / np.linalg.norm(line[j + 1] - line[j - 1]) * k), 5.5)
            m.rod(f(i), f(i + 1), .022, '#2b3134')
    for i in range(6, len(line) - 6, 14):
        d = line[i + 1] - line[i - 1]
        n = np.array([-d[1], d[0]]) / np.linalg.norm(d)
        p, q = line[i] + n * 5, line[i] - n * 5
        m.rod((*p, 0), (*p, 6.4), .1, '#3c4a50', 6)
        m.rod((*p, 6.1), (*q, 6.1), .05, '#3c4a50')
    put_bent(m)


wires()
exec(open(os.path.join(HERE, 'marks.py'), encoding='utf8').read())
exec(open(os.path.join(HERE, 'folk.py'), encoding='utf8').read())
exec(open(os.path.join(HERE, 'light.py'), encoding='utf8').read())
