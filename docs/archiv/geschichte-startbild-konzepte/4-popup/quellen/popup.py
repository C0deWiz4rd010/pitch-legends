"""The pop-up atlas: folds, cuts, glues and lights what gen/gen.mjs has printed.
blender -b --factory-startup --python-exit-code 1 --threads 8 --python popup.py -- <out.png> <view> [w=960] [samples=32] [x=..]
"""
import bpy, json, math, os, random, sys, time
from mathutils import Matrix, Vector, noise
from mathutils.geometry import delaunay_2d_cdt, tessellate_polygon
HERE = os.path.dirname(os.path.abspath(__file__)); OUT, VIEW, *REST = sys.argv[sys.argv.index('--') + 1:]; OPT = dict(a.split('=', 1) for a in REST)
phone = VIEW == 'handy'; G = f'{HERE}/gen/out' + ('-phone' if phone else ''); HW = 3.15 if phone else 5
DATA = json.load(open(f'{G}/world.json', encoding='utf8')); SP = DATA['sprites']; rnd = random.Random(4)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene

def zpage(x): a = abs(x); return -.19 * math.exp(-(x / .30) ** 4) + .07 * math.exp(-((a - 1.0) / .9) ** 2) - .05 * (a / 5) ** 4

class Paper:
    """One mesh for everything out of one sheet of print."""
    def __init__(self): self.v, self.f, self.uv = [], [], []
    def face(self, pts, uvs):
        n = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(tuple(range(n, n + len(pts)))); self.uv += uvs
    def build(self, name, mat, smooth=False):
        m = bpy.data.meshes.new(name); m.from_pydata(self.v, [], self.f); layer = m.uv_layers.new(name='UVMap'); layer.data.foreach_set('uv', [c for p in self.uv for c in p]); mat and m.materials.append(mat); m.update(); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o)
        if smooth: m.shade_smooth()
        return o
P = Paper()
def at(rect, u, v): a, b, c, d = SP[rect]['uv']; return (a + (c - a) * min(max(u, 0), 1), b + (d - b) * min(max(v, 0), 1))
WHITE = at('blank', .5, .5)
def quad(pts, rect, crop=(0, 0, 1, 1)):
    a, b, c, d = crop; P.face(pts, [at(rect, a, b), at(rect, c, b), at(rect, c, d), at(rect, a, d)])
def sheet(pts, rect, thick=.006, crop=(0, 0, 1, 1), back=None):
    """A piece of paper with a white cut edge. pts: four corners, print on the side the normal looks to."""
    p = [Vector(q) for q in pts]; n = (p[1] - p[0]).cross(p[3] - p[0]).normalized() * thick; q = [a - n for a in p]
    quad(p, rect, crop); quad([q[1], q[0], q[3], q[2]], back or 'blank') if back else P.face([q[1], q[0], q[3], q[2]], [WHITE] * 4)
    for i in range(4): j = (i + 1) % 4; P.face([p[i], q[i], q[j], p[j]], [WHITE] * 4)
CUT = {}
def cut(name):
    if name in CUT: return CUT[name]
    loops = SP[name]['loops']
    flat = [p for l in loops for p in l['pts']]; edges, n, ring = [], 0, []
    for l in loops: m = len(l['pts']); edges += [(n + i, n + (i + 1) % m) for i in range(m)]; n += m
    vs, es, fs, *_ = delaunay_2d_cdt([Vector(p) for p in flat], edges, [], 0, 1e-6); ring = [(flat[a], flat[b]) for a, b in edges]; tris = []
    for f in fs:
        x, y = sum(vs[i].x for i in f) / 3, sum(vs[i].y for i in f) / 3; c = False
        for (a, b), (e, g) in ring:
            if (b > y) != (g > y) and x < (e - a) * (y - b) / (g - b) + a: c = not c
        if c: tris.append(tuple(f))
    pieces = [([l['pts'] for l in loops], flat, [(v.x, v.y) for v in vs], tris)]
    CUT[name] = pieces; return pieces
def slab(name, mat, thick=.008, sc=1, back=False, bend=None, clip=None):
    w, h = SP[name]['w'], SP[name]['h']; a, b, c, d = SP[name]['uv']
    def put(x, z, y):
        q = Vector((x * sc, y, z * sc)); q = mat @ (bend(q) if bend else q)
        if clip: q.x = min(max(q.x, clip[0]), clip[1])
        return q
    for loops, flat, vs, tris in cut(name):
        uv = [(a + (c - a) * x / w, b + (d - b) * z / h) for x, z in vs]; f, r = [put(x, z, 0) for x, z in vs], [put(x, z, thick) for x, z in vs]
        for t in tris:
            A, B, C = (vs[i] for i in t); t = t if (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 else t[::-1]
            P.face([f[i] for i in t], [uv[i] for i in t]); P.face([r[i] for i in t[::-1]], [uv[i] if back else WHITE for i in t[::-1]])
        for l in loops:
            F, R_ = [put(x, z, 0) for x, z in l], [put(x, z, thick) for x, z in l]; m = len(l)
            for i in range(m): j = (i + 1) % m; P.face([F[i], F[j], R_[j], R_[i]], [WHITE] * 4)
def frame(p, r, lift=True): x, y, z = p; return Matrix.Translation((x, y, z + (zpage(x) if lift else 0))) @ Matrix.Rotation(r, 4, 'Z')
def box(M, size, side, top, side2=None, crop=1):
    x, y, h = size[0] / 2, size[1] / 2, size[2]; c = [M @ Vector(q) for q in [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, h), (x, -y, h), (x, y, h), (-x, y, h)]]; k = (0, 0, 1, crop)
    for (i, j), t in zip([(0, 1), (1, 2), (2, 3), (3, 0)], [side, side2 or side, side, side2 or side]): quad([c[i], c[j], c[j + 4], c[i + 4]], t, k)
    o = .008; t = [M @ Vector(q) for q in [(-x - o, -y - o, h), (x + o, -y - o, h), (x + o, y + o, h), (-x - o, y + o, h)]]; u = Vector((0, 0, .006)); sheet([q + u for q in t], top)
def house(i):
    M = frame(i['p'], i['r']); w, wall, gable, d = i['w'], i['wall'], i['gable'], i['d']; L = lambda x, y, z: M @ Vector((x, y, z)); o = .012; u = i['u'] * .6; crop = (u, 0, u + .25, .4); roof, side = i['roof'], i['side']
    if i['type'] == 'gable':
        quad([L(w, 0, 0), L(w, d, 0), L(w, d, wall), L(w, 0, wall)], side, (0, 0, .7, 1)); quad([L(0, d, 0), L(0, 0, 0), L(0, 0, wall), L(0, d, wall)], side, (0, 0, .7, 1)); g = gable * (.93 if i['kind'] in ('spitz', 'krueppel') else .72)
        P.face([L(w, d, 0), L(0, d, 0), L(0, d, wall), L(w / 2, d, wall + g), L(w, d, wall)], [at(side, .5, .05)] * 5)
        slope = g / (w / 2); e = o; sheet([L(w + e, .004, wall - e * slope), L(w + e, d + o, wall - e * slope), L(w / 2, d + o, wall + g), L(w / 2, .004, wall + g)], roof, crop=crop); sheet([L(-e, d + o, wall - e * slope), L(-e, .004, wall - e * slope), L(w / 2, .004, wall + g), L(w / 2, d + o, wall + g)], roof, crop=crop)
        slab(i['s'], M @ Matrix.Translation((0, -.004, 0)), .008)
    else:
        quad([L(0, 0, 0), L(w, 0, 0), L(w, 0, wall), L(0, 0, wall)], i['s']); g = gable
        for X, s in [(w, 1), (0, -1)]: q = [(X, 0, 0), (X, d, 0), (X, d, wall), (X, d / 2, wall + g), (X, 0, wall)]; q = q if s > 0 else q[::-1]; P.face([L(*c) for c in q], [at(side, .1 + .6 * c[1] / d, c[2] / (wall + g)) for c in q])
        slope = g / (d / 2); sheet([L(-o, -o, wall - o * slope), L(w + o, -o, wall - o * slope), L(w + o, d / 2, wall + g), L(-o, d / 2, wall + g)], roof, crop=crop); sheet([L(w + o, d + o, wall - o * slope), L(-o, d + o, wall - o * slope), L(-o, d / 2, wall + g), L(w + o, d / 2, wall + g)], roof, crop=crop)
    if i['chim']: cx, cy = i['chim']; box(M @ Matrix.Translation((cx * w, cy * d, wall)), (.026, .026, gable + .03), 'brickred', 'blank')
def prism(i):
    M = frame(i['p'], i['r']); prof, d, o = i['prof'], i['d'], i.get('over', 0); W, H = prof[-1][0], max(z for _, z in prof); f = [M @ Vector((x, 0, z)) for x, z in prof]; b = [M @ Vector((x, d, z)) for x, z in prof]; tris = tessellate_polygon([[Vector((x, z, 0)) for x, z in prof]])
    for t in tris:
        A, B, C = (prof[k] for k in t); t = t if (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 else t[::-1]; P.face([f[k] for k in t], [at(i['front'], prof[k][0] / W, prof[k][1] / H) for k in t]); P.face([b[k] for k in t[::-1]], [at(i['side'], .5, .5)] * 3)
    for k in range(len(prof) - 1):
        (x0, z0), (x1, z1) = prof[k], prof[k + 1]; A, B = M @ Vector((x0, -o, z0)), M @ Vector((x1, -o, z1)); C, D = M @ Vector((x1, d + o, z1)), M @ Vector((x0, d + o, z0)); up = (M.to_3x3() @ Vector((-(z1 - z0), 0, x1 - x0))).normalized() * .007
        if abs(x1 - x0) < 1e-6: quad([D, A, B, C] if z1 > z0 else [B, C, D, A] if False else [A, D, C, B], i['side'], (0, 0, d / .7, abs(z1 - z0) / .9))
        else: sheet([A + up, B + up, C + up, D + up], i['roof'])
def cone(i):
    M = frame(i['p'], 0); n, t = i['n'], i.get('turn', 0); ring = lambda r, z: [M @ Vector((math.cos(t + 2 * math.pi * k / n) * r, math.sin(t + 2 * math.pi * k / n) * r, z)) for k in range(n + 1)]; a, b = ring(i['r0'], 0), ring(i['r1'], i['h'])
    for k in range(n): quad([a[k], a[k + 1], b[k + 1], b[k]], i['rect'], (k / n, 0, (k + 1) / n, 1))
    if i.get('cap'): P.face(b[:-1], [at(i['rect'], .5, .5)] * n)
def smooth(pts, n=14):
    p = [Vector(q) for q in pts]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; out = []
    for k in range(1, len(p) - 2):
        for s in range(n):
            t = s / n; a, b, c, d = p[k - 1:k + 3]; q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); q.z = max(q.z, .012); out.append(q)
    return out + [p[-2]]
def ribbon(i):
    c = smooth(i['pts']); c = [Vector((q.x, q.y, q.z + zpage(q.x) * (1 if q.z < .1 else .3))) for q in c]; w = i['w'] / 2; side = []; run = [0]
    for k, q in enumerate(c):
        d = c[min(k + 1, len(c) - 1)] - c[max(k - 1, 0)]; side.append(Vector((d.y, -d.x, 0)).normalized() * w); k and run.append(run[-1] + (c[k] - c[k - 1]).length)
    u = Vector((0, 0, .008))
    for k in range(len(c) - 1):
        a, b = run[k] / 1.2, run[k + 1] / 1.2; f = int(a + 1e-6); a, b = a - f, b - f; b = min(b, 1); q = [c[k] - side[k], c[k] + side[k], c[k + 1] + side[k + 1], c[k + 1] - side[k + 1]]
        P.face([v + u for v in q], [at(i['rect'], 0, a), at(i['rect'], 1, a), at(i['rect'], 1, b), at(i['rect'], 0, b)]); P.face(q[::-1], [WHITE] * 4); P.face([q[1] + u, q[1], q[2], q[2] + u], [WHITE] * 4); P.face([q[0], q[0] + u, q[3] + u, q[3]], [WHITE] * 4)
    # folded struts that push the band up when the page opens
    for s in i['props']:
        k = min(range(len(c)), key=lambda k: (c[k].xy - Vector(s[:2])).length); q, n = c[k], side[k] * .55; z = zpage(q.x); t = Vector((side[k].y, -side[k].x, 0)).normalized() * .05; top = [q - n - u * .2, q + n - u * .2]
        mid = [Vector((v.x, v.y, (v.z + z) / 2)) + t for v in top]; low = [Vector((v.x, v.y, z)) for v in top]; sheet([mid[0], mid[1], top[1], top[0]], 'tabcream', .005); sheet([low[0], low[1], mid[1], mid[0]], 'tabcream', .005)

def emit(i):
    k = i['k']
    if VIEW == 'nah' and i.get('s') == 'man-hero': i['s'] = 'man-rider'; i['p'] = [-.98, -1.19, .545]; i['foot'] = 0 # slides along his band
    if VIEW == 'turn' and i.get('s') == 'man-hero': i['p'] = [i['p'][0] + .42, *i['p'][1:]] # leaves the school's name readable
    if VIEW == 'nah' and str(i.get('s', '')).startswith('man-'): i['r'] -= .12
    if k == 'slab': slab(i['s'], frame(i['p'], i['r']), i.get('thick', .010), i.get('sc', 1), back=not i['s'].startswith('man'), clip=i.get('clipx'))
    elif k == 'tree':
        w = SP[i['s']]['w'] * i['sc']
        for a in (0, math.pi / 2): slab(i['s'], frame(i['p'], i['r'] + a) @ Matrix.Translation((-w / 2, 0, 0)), .006, i['sc'], back=True)
    elif k == 'house': house(i)
    elif k == 'prism': prism(i)
    elif k == 'box': box(frame(i['p'], i['r']), i['size'], i.get('side', i.get('top')), i.get('top', 'blank'), i.get('side2'), i.get('crop', 1))
    elif k == 'cone': cone(i)
    elif k == 'ribbon': ribbon(i)
    if k == 'slab' and i.get('foot'): # the glued foot of a standing figure
        s = SP[i['s']]; M = frame(i['p'], i['r']); w = s['w']; sheet([M @ Vector(q) for q in [(w * .1, -.16, .012), (w * .9, -.16, .012), (w * .9, .0, .012), (w * .1, .0, .012)]], 'blank')

if VIEW != 'turn':
    for i in DATA['items']: emit(i)
else:
    DEG = math.radians; N_ = 220
    phi = lambda s: DEG(float(OPT.get('p0', 46)) + (float(OPT.get('p1', 112)) - float(OPT.get('p0', 46))) * (s / 5) ** float(OPT.get('pp', 1.1))) # how steep the turning page stands, from the fold to its free edge
    TRACK = [Vector((.04, 0, zpage(0) + .02))]
    for n in range(N_): a = phi(5 * (n + .5) / N_); TRACK.append(TRACK[-1] + Vector((math.cos(a), 0, math.sin(a))) * 5 / N_)
    def on_page(s, y, z): # a point z above the sheet, s along it
        q = min(max(s, 0), 5) / 5 * N_; n = min(int(q), N_ - 1); c = TRACK[n].lerp(TRACK[n + 1], q - n); a = phi(min(max(s, 0), 5)); return Vector((c.x - math.sin(a) * z + math.cos(a) * (s - min(max(s, 0), 5)), y, c.z + math.cos(a) * z))
    def squash(v, a): z = v[2] - zpage(v[0]); return (v[0], v[1] + z * math.sin(a) if z > 0 else v[1], z * math.cos(a)) # paper houses fold like a parallelogram
    def group(items, turn, place):
        global P
        keep, P = P, Paper()
        for i in items:
            n = len(P.v); emit(i); x = i['p'][0] if 'p' in i else 0; a = turn(x, (i['p'][1] if 'p' in i else 0)) + DEG(rnd.uniform(-5, 5)); a = min(max(a, 0), DEG(87)); P.v[n:] = [tuple(place(*squash(v, a))) for v in P.v[n:]]
        o = P.build('pop', None); P = keep; return o
    POP = []; A = DATA['items']; centre = lambda i: i['p'][0] + (SP[i['s']]['w'] * i.get('sc', 1) / 2 if i['k'] == 'slab' else 0) if 'p' in i else 0
    flatpage = lambda x, y, z: (x, y, z + zpage(x)); waves_ = [i for i in A if str(i.get('s', '')).startswith('wave')]; rest = [i for i in A if i not in waves_ and i['k'] != 'ribbon' and i.get('s') not in ('bridge', 'stonebridge', 'freighter', 'ferry') and not (i['k'] == 'box' and abs(i['p'][0]) < .3)]
    for w in waves_: w['clipx'] = [-4.97, -.02]
    POP.append(group([i for i in rest if centre(i) < -.05] + waves_ + [i for i in A if i['k'] == 'ribbon' and i['rect'] == 'hazard'], lambda x, y: DEG(float(OPT.get('left', 16)) + 46 * max(0, 1 + x / 3.2)), flatpage))
    for w in waves_: w['clipx'] = [.06, 4.97]
    POP.append(group([i for i in rest if centre(i) > .05] + waves_, lambda x, y: DEG(float(OPT.get('page', 58))), lambda x, y, z: on_page(x, y, z + .004)))
    POP.append(group(DATA['city'], lambda x, y: DEG(float(OPT.get('city', 74)) * max(0, 1 - ((x - .4) / 3.9) ** 1.3 if x > .4 else 1)), flatpage))

# ---- scenery behind the book, sheets of sky with lamps between them
def scenery(name, x, y, z, sc=1, thick=.02, tilt=0): w = SP[name]['w'] * sc; slab(name, Matrix.Translation((x - w / 2, y, z)) @ Matrix.Rotation(tilt, 4, 'Y'), thick, sc, back=True)
WIDE = .74 if phone else 1
SKY = [('sky0', 3.08), ('sky1', 3.34), ('sky2', 3.60), ('sky3', 4.05), ('sky4', 4.5)]
for n, y in SKY: scenery(n, 0, y, -.62, 1.02 if phone else 1.24 if VIEW == 'turn' else 1) if not phone or n != 'sky1' else None
scenery('hills0', .1, 3.72, -.25); scenery('hills1', -.2, 3.90, -.05)
FAR = .12 if phone else .4; sheet([Vector(q) for q in [(-HW - FAR, 2.96, -.03), (HW + FAR, 2.96, -.03), (HW + FAR, 3.80, .02), (-HW - FAR, 3.80, .02)]], 'farsea', .01)
SUN = (-.95, 3.98, 1.62) if VIEW == 'turn' else (1.16, 3.98, 1.04) if VIEW != 'handy' else (-1.95, 3.98, .70); SS = .74; scenery('sunface', SUN[0], SUN[1], SUN[2] - .75 * SS, SS)
for k in range(8):
    a = math.pi / 2 - (k + .5) * math.pi / 4; n = f'ray{1 if k < 3 else 0}'; r = .76; slab(n, Matrix.Translation((SUN[0], SUN[1] + .03, SUN[2])) @ Matrix.Rotation(math.pi / 2 - a, 4, 'Y') @ Matrix.Translation((-.23 * SS, 0, r * SS)), .012, SS, back=True)
threads = []
if phone: slab('branch0', Matrix.Translation((-4.72, 2.72, .25)), .018, .8, back=True); slab('branch1', Matrix.Translation((4.75, 2.72, .25)) @ Matrix.Rotation(math.pi, 4, 'Z'), .018, .8, back=True)
if not phone: # cherry branches of the school yard frame the stage
    for n, x, y, z, sc, flip in (('branch0', -6.15 - (.55 if VIEW == 'haupt' else .15 if VIEW == 'turn' else 0), 2.72, -1.25, 1.05, 1), ('branch1', -6.75, 2.30, -1.5, .95, 1), ('branch1', 6.25, 2.66, -1.25, 1.05, -1), ('branch0', 6.9, 2.24, -1.55, .95, -1)):
        slab(n, Matrix.Translation((x - 1.1 * flip, y, z)) @ Matrix.Rotation(math.pi if flip < 0 else 0, 4, 'Z'), .018, sc, back=True)
def hang(name, x, y, z, sc=1, tilt=0): w, h = SP[name]['w'] * sc, SP[name]['h'] * sc; scenery(name, x, y, z, sc, .014, tilt); threads.extend([((x - w * .3, y + .007, z + h * .6), (x - w * .3, y + .007, 6)), ((x + w * .3, y + .007, z + h * .6), (x + w * .3, y + .007, 6))])
CT, CW = ((-2.75, 2.94, 2.35, 1.12), (2.72, 2.80, 2.10, 1.25)) if VIEW == 'turn' else ((-3.1, 2.94, 1.46, 1.12), (3.16, 3.02, 1.46, 1.10)) if VIEW != 'handy' else ((-.95, 2.94, 2.10, 1.16), (1.0, 2.90, 1.13, 1.26)); hang('cloudT', *CT); hang('cloudW', *CW)
phone or hang('cloud0', -.9, 3.5, 1.95); hang('cloud1', .15, 3.3, 1.15, .8); hang('cloud2', -1.4, 3.95, .95, .8)
for k, (x, y, z) in enumerate([(-1.1, 1.9, 1.75), (-.5, 2.3, 2.05), (.55, 1.5, 1.35), (2.3, 2.2, 1.75), (-4.2, 1.0, 1.55)]): hang(f'gull{k % 3}', x, y, z, .85, rnd.uniform(-.2, .2))

# ---- the book itself
def image(name): im = bpy.data.images.load(f'{G}/{name}.png'); return im
def paper(name, tex, glow=None, through=.16, bump=.25, scale=60, uvnoise=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda k, **o: [t.nodes.new('ShaderNode' + k)] [0]
    out = N('OutputMaterial'); im = N('TexImage'); im.image = image(tex); im.interpolation = 'Cubic'; geo = N('NewGeometry'); noi = N('TexNoise'); noi.inputs['Scale'].default_value = scale; noi.inputs['Detail'].default_value = 5; t.links.new(geo.outputs['Position'], noi.inputs['Vector'])
    big = N('TexNoise'); big.inputs['Scale'].default_value = 3.1; t.links.new(geo.outputs['Position'], big.inputs['Vector'])
    val = N('MapRange'); val.inputs['From Min'].default_value = .3; val.inputs['From Max'].default_value = .7; val.inputs['To Min'].default_value = .93; val.inputs['To Max'].default_value = 1.03; t.links.new(big.outputs['Fac'], val.inputs['Value'])
    mul = N('Mix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; t.links.new(im.outputs['Color'], mul.inputs[6]); t.links.new(val.outputs[0], mul.inputs[7])
    bp = N('Bump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .004; t.links.new(noi.outputs['Fac'], bp.inputs['Height'])
    if tex == 'page': bk = N('Mix'); bk.data_type = 'RGBA'; t.links.new(geo.outputs['Backfacing'], bk.inputs[0]); t.links.new(mul.outputs[2], bk.inputs[6]); bk.inputs[7].default_value = (.86, .84, .78, 1); mul = bk
    d = N('BsdfPrincipled'); d.inputs['Roughness'].default_value = .82; d.inputs['Specular IOR Level'].default_value = .18; t.links.new(mul.outputs[2], d.inputs['Base Color']); t.links.new(bp.outputs[0], d.inputs['Normal'])
    tr = N('BsdfTranslucent'); t.links.new(mul.outputs[2], tr.inputs['Color']); mx = N('MixShader'); mx.inputs[0].default_value = through; t.links.new(d.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); last = mx.outputs[0]
    if glow: g = N('TexImage'); g.image = image(glow); e = N('Emission'); e.inputs['Strength'].default_value = float(OPT.get('glow', .55)); t.links.new(g.outputs['Color'], e.inputs['Color']); ad = N('AddShader'); t.links.new(last, ad.inputs[0]); t.links.new(e.outputs[0], ad.inputs[1]); last = ad.outputs[0]
    t.links.new(last, out.inputs['Surface']); return m
PRINT, PAGE = paper('print', 'sheet', 'glow'), paper('page', 'page', None, 0, .18, 40)
B = Paper(); nx, ny = 300, 60
def wave(x, y): return zpage(x) + .010 * noise.noise(Vector((x * .8, y * .8, 3)))
CURL, ROLL = 4.84, .25 # where the corner starts to lift (along x - y, in parts of the root of two), and how tightly it rolls
def lifted(x, y):
    z = wave(x, y); d = (x - y) / math.sqrt(2) - CURL
    if d <= 0 or phone: return (x, y, z + .004)
    a = d / ROLL; k = ROLL * math.sin(a) - d; return (x + k / math.sqrt(2), y - k / math.sqrt(2), z + ROLL * (1 - math.cos(a)))
for i in range(nx):
    for j in range(ny):
        c = [(-HW + 2 * HW * (i + a) / nx, -3 + 6 * (j + b) / ny) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]; B.face([lifted(x, y) for x, y in c], [((x + 5) / 10, (y + 3) / 6) for x, y in c])
if VIEW == 'turn': # left the old page, right the new one, between them the sheet that is being turned
    B = Paper(); K = Paper(); T1, T2 = Paper(), Paper()
    for i in range(nx):
        for j in range(ny):
            c = [(-5 + 10 * (i + a) / nx, -3 + 6 * (j + b) / ny) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]; uv = [((x + 5) / 10, (y + 3) / 6) for x, y in c]
            if i < nx // 2: B.face([(x, y, wave(x, y) + .004) for x, y in c], uv)
            else: K.face([(x, y, wave(x, y) + .004) for x, y in c], uv); T1.face([on_page(x, y, .004) for x, y in c], uv); T2.face([on_page(x, y, -.004) for x, y in c][::-1], [(1 - u, v) for u, v in uv][::-1])
    CP = paper('citypage', 'citypage', None, .0, .18, 40); K.build('new', CP, True); T1.build('turn1', paper('pageT', 'page', None, .10, .18, 40), True); T2.build('turn2', paper('cityT', 'citypage', None, .10, .18, 40), True)
    for o in POP: o.data.materials.clear(); o.data.materials.append(PRINT)
page = B.build('pages', PAGE); m = page.modifiers.new('w', 'WELD'); m.merge_threshold = .0005; page.data.shade_smooth()
C = Paper(); phone or VIEW == 'turn' or C.face([(3.7, -3.0, wave(5, -3) - .001), (4.99, -3.0, wave(5, -3) - .001), (4.99, -1.7, wave(5, -3) - .001), (3.7, -1.7, wave(5, -3) - .001)], [(0, 0), (1, 0), (1, 1), (0, 1)]); C.build('next', paper('city', 'city', None, 0, .18, 40))
for k, (x, y, r, n) in enumerate([(4.62, -2.80, .5, 'block0'), (4.80, -2.62, .25, 'block3')] if not phone and VIEW != 'turn' else []): M = Matrix.Translation((x, y, wave(5, -3) + .006 + k * .008)) @ Matrix.Rotation(r, 4, 'Z'); sheet([M @ Vector(q) for q in [(-.07, -.16, 0), (.07, -.16, 0), (.07, .16, 0), (-.07, .16, 0)]], n, .005)
THICK = .50
for s in (-1, 1): # the pile of pages under each side, every sheet a hair out of line
    for k in range(9):
        z1 = -k * THICK / 9 - .004; z0 = z1 - THICK / 9 + .004; dx, dy = rnd.uniform(-.018, .012), rnd.uniform(-.014, .012); xs = [s * (HW * j / 16) for j in range(17)]
        top = [Vector((x + (dx * s if j == 16 else 0), -3 + dy, wave(x, -3) * (1 - k / 9) + z1)) for j, x in enumerate(xs)]; low = [Vector((v.x, v.y, wave(x, -3) * (1 - (k + 1) / 9) + z0)) for v, x in zip(top, xs)]
        for j in range(16): q = [low[j], low[j + 1], top[j + 1], top[j]]; q = q if s > 0 else [q[1], q[0], q[3], q[2]]; quad(q, 'edges', (j / 16, k / 9, (j + 1) / 16, (k + 1) / 9))
        e = [(top[-1].x, -3 + dy, low[-1].z), (top[-1].x, 3, low[-1].z), (top[-1].x, 3, top[-1].z), (top[-1].x, -3 + dy, top[-1].z)]; quad(e if s > 0 else [e[1], e[0], e[3], e[2]], 'edges', (0, k / 9, 1, (k + 1) / 9))
        sheet([Vector(q) for q in ([(s * (HW - .6), -3 + dy, top[-1].z), (top[-1].x, -3 + dy, top[-1].z), (top[-1].x, 3, top[-1].z), (s * (HW - .6), 3, top[-1].z)][::s])], 'blank', .002)
box(Matrix.Translation((0, 0, -THICK - .10)), (2 * HW + .44, 6.34, .09), 'linen', 'linen'); FLOOR = -THICK - .10
QUADS = {}
def tape(x, y, r, w=.34, h=.11): M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(r, 4, 'Z'); n = 6; q = [[M @ Vector((-w / 2 + w * i / n, v, 0)) for v in (-h / 2, h / 2)] for i in range(n + 1)]; q = [[Vector((c.x, c.y, wave(c.x, c.y) + .012)) for c in p] for p in q]; [sheet([q[i][0], q[i + 1][0], q[i + 1][1], q[i][1]], 'tape', .003) for i in range(n)]
VIEW == 'turn' or [tape(.0, -2.74, .03, .42)];  phone or tape(-.70, -2.86, 1.35); tape(-.86, -2.60, .12, .30); tape(.2 - HW, -.95, .2, .30)
def plate(name, rect, M, w, h, r=.10, thick=.016, label=None, square=False):
    """A tab with round corners in the plane of M (x right, y up)."""
    pts = [];
    for cx, cy, a0 in ((w / 2 - r, h - r, 0), (-w / 2 + r, h - r, 90), (-w / 2 + r, r, 180), (w / 2 - r, r, 270)):
        for k in range(7): a = math.radians(a0 + k * 15); pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r) if not (square and cy > h / 2) else (math.copysign(w / 2, cx) - math.copysign(.001 * (k if cx > 0 else 6 - k), cx), h))
    uv = [at(rect, (x + w / 2) / max(w, .01) if w > 1.2 else .05 + (x + w / 2) / 2.4, y / h) for x, y in pts]; f = [M @ Vector((x, y, thick)) for x, y in pts]; b = [M @ Vector((x, y, 0)) for x, y in pts]; P.face(f, uv); P.face(b[::-1], [WHITE] * len(pts))
    for i in range(len(pts)): j = (i + 1) % len(pts); P.face([f[j], f[i], b[i], b[j]], [WHITE] * 4)
    a, c, d, e = label or (.06, .06, w - .06, h - .06); z = thick + .002; QUADS[name] = [M @ Vector(q) for q in [(a - w / 2, e, z), (d - w / 2, e, z), (d - w / 2, c, z), (a - w / 2, c, z)]]
def armband(MM, bw, bh, cx, cy):
    rows = [(-1, .0), (-.92, .045), (-.6, .062), (0, .068), (.6, .062), (.92, .045), (1, .0)]; n = 28
    def loop(t, k): # around the card
        h = bh / 2 * k; a = t * 2 * math.pi; x = math.copysign(abs(math.cos(a)) ** .22, math.cos(a)) * (bw / 2); z = math.copysign(abs(math.sin(a)) ** .6, math.sin(a)); return x, h, z
    G = Paper()
    for (k0, o0), (k1, o1) in zip(rows, rows[1:]):
        for s in range(n):
            q = []
            for (k, o), t in (((k0, o0), s / n), ((k0, o0), (s + 1) / n), ((k1, o1), (s + 1) / n), ((k1, o1), s / n)): x, h, z = loop(t, k); q.append((MM @ Vector((cx + x * (1 + o * .25), cy + h + .012 * math.sin(x * 5), .01 + z * (.05 + o))), at('band', .5 - x / bw * .48, (k + 1) / 2)))
            G.face([p for p, _ in q][::-1], [u for _, u in q][::-1])
    G.build('band', PRINT, True); z = .128; QUADS['play'] = [MM @ Vector(q) for q in [(cx - bw / 2 + .08, cy + bh * .34, z), (cx + bw / 2 - .08, cy + bh * .34, z), (cx + bw / 2 - .08, cy - bh * .34, z), (cx - bw / 2 + .08, cy - bh * .34, z)]]
FLAT = Matrix.Rotation(-math.pi / 2, 4, 'X')
def card(name, sprite, M, label, thick=.014, sc=1): # a cut piece lying in the plane of M, its foot in the middle of the lower edge
    w = SP[sprite]['w'] * sc; F = M @ Matrix.Translation((-w / 2, 0, thick)); slab(sprite, F @ FLAT, thick, sc); a, c, d, e = label; z = .002; QUADS[name] = [F @ Vector(q) for q in [(a, e, z), (d, e, z), (d, c, z), (a, c, z)]]
SLOPE = math.radians(42)
def pull(name, rect, x, w, long, label=None): # lies on the page, bends over its edge and slopes to the table
    z = zpage(x) - .075; long += .06; SLOPE = math.asin((THICK + .075 + z) / long); M = Matrix.Translation((x, -2.95 - math.cos(SLOPE) * long, z - math.sin(SLOPE) * long)) @ Matrix.Rotation(SLOPE, 4, 'X'); card(name, rect, M, label); return M # comes out from under the first sheet
if VIEW == 'haupt':
    pull('way-cage', 'tk-cage', -3.52, 2.3, .90, (.12, .07, 1.52, .62)); pull('way-exam', 'tk-exam', 3.52, 2.3, .90, (.18, .24, 1.60, .84)); MM = pull('way-game', 'tk-game', 0, 4.5, 1.08, (1.22, .10, 3.0, .98))
    armband(MM, 1.34, .54, 1.46, .52) # the captain's armband sits round the pulled ticket: it is the button
if not phone:
    def side(name, rect, s, y, label, depth=0, out=0, turn=0): w, h = SP[rect]['w'], SP[rect]['h']; z = -.03 - depth; M = Matrix.Translation((s * (4.82 + out + w / 2), y - h / 2, z - .02)) @ Matrix.Rotation(math.radians(s * 3), 4, 'Y') @ Matrix.Rotation(turn, 4, 'Z'); card(name, rect, M, label)
    side('team', 'sd-team', -1, 1.12, (.14, .06, 1.34, .56), 0, .02, .02); side('calendar', 'sd-calendar', -1, .24, (.06, .15, 1.20, .50), 0, 0, -.03); side('events', 'sd-events', -1, -.66, (.06, .05, 1.36, .46), 0, .04, .03)
    for n, y, d, o in (('country', 1.90, .15, .02), ('region', 1.14, .11, 0), ('city', .32, .06, .0), ('district', -.56, 0, .10)): side(f'm-{n}', f'sd-{n}', 1, y, (.72, .06, 1.38, .56), d, o + (.22 if VIEW == 'turn' and n == 'city' else 0))
if not phone:
    for y, z in ((1.87, -.18), (1.11, -.14)):
        for a in (.5,): M = Matrix.Translation((5.10, y, z + .034)) @ Matrix.Rotation(a, 4, 'Z'); sheet([M @ Vector(q) for q in [(-.16, -.07, 0), (.20, -.07, 0), (.20, .07, 0), (-.16, .07, 0)]], 'tape', .004)
if phone:
    TILT = 44; F = Matrix.Translation((0, -3.03, -.10)) @ Matrix.Rotation(math.radians(TILT), 4, 'X'); flap = lambda x, y, up=0, r=0: F @ Matrix.Translation((x, y, up)) @ Matrix.Rotation(r, 4, 'Z'); L = 6.78
    for k in range(10): dx, dy = rnd.uniform(-.03, .03), rnd.uniform(-.03, .03); z = -.030 - k * .036; sheet([flap(0, 0) @ Vector(q) for q in [(-3.15 + dx, -L + dy, z), (3.15 + dx, -L + dy, z), (3.15 + dx, 0, z), (-3.15 + dx, 0, z)]], 'blank', .026)
    n = 14; bow = lambda y: .09 * math.sin(min(1, -y / 1.1) * math.pi) + .0 # the page rises out of the fold before it lies down
    for k in range(n * 2): y0, y1 = -L * (k / (2 * n)) ** 1.6, -L * ((k + 1) / (2 * n)) ** 1.6; quad([flap(0, 0) @ Vector(q) for q in [(-3.15, y1, bow(y1)), (3.15, y1, bow(y1)), (3.15, y0, bow(y0)), (-3.15, y0, bow(y0))]], 'page2', (0, 1 + y1 / L, 1, 1 + y0 / L))
    box(flap(0, -L / 2 + .02, -.50), (6.3 + .44, L + .30, .09), 'linen', 'linen')
    for k, n in enumerate(('district', 'city', 'region', 'country')): card(f'm-{n}', f'pd-{n}', flap(-2.34 + k * 1.56, -L - (.62 if k else .74), -.02 if k else .03, (.01, -.015, .012, -.01)[k]), (.10, .10, 1.40, .48), .02)
    for k in (2, 3): M = flap(-2.34 + k * 1.56 + .1, -L - .12, .02, .45 - k * .3); sheet([M @ Vector(q) for q in [(-.24, -.08, 0), (.24, -.08, 0), (.24, .08, 0), (-.24, .08, 0)]], 'tape', .004)
    card('way-game', 'pk-game', flap(0, -3.56, .10, .004), (.26, .86, 3.86, 2.24), .02); armband(flap(0, -3.28, .09), 6.52, .92, 0, 0)
    slab('man-tower', flap(1.05, -2.80, .22, -.05) @ FLAT, .03, 1.62)
    card('way-cage', 'pk-cage', flap(-1.50, -5.36, .04, .02), (.16, .12, 2.85, 1.12), .02); card('way-exam', 'pk-exam', flap(1.50, -5.42, .04, -.018), (.16, .14, 2.85, 1.26), .02)
    for n, x, r, lab in (('team', -2.02, .02, (.16, .06, 1.38, .56)), ('calendar', .0, -.02, (.06, .15, 1.24, .50)), ('events', 2.0, .015, (.06, .05, 1.36, .46))): card(n, f'sd-{n}', flap(x, -6.50, .04, r), tuple(v * 1.36 for v in lab), .02, 1.36)
    for x, y, r in ((-2.7, -.52, .6), (2.72, -.50, -.5), (-.35, -5.32, .1)): M = flap(x, y, .15, r); sheet([M @ Vector(q) for q in [(-.26, -.085, 0), (.26, -.085, 0), (.26, .085, 0), (-.26, .085, 0)]], 'tape', .004)
hung = lambda c, hw, lo, hi: [Vector((c[0] + x, c[1] - .02, c[2] + z)) for x, z in ((-hw, hi), (hw, hi), (hw, lo), (-hw, lo))]; k_ = CW[3] / 1.10; QUADS['title'] = hung(CT, 1.27, .10, .72); QUADS['week'] = hung(CW, 1.05 * k_, .09 * k_, .66 * k_); QUADS['season'] = [Vector(q) for q in [(SUN[0] - .45, SUN[1] - .01, SUN[2] + .3), (SUN[0] + .45, SUN[1] - .01, SUN[2] + .3), (SUN[0] + .45, SUN[1] - .01, SUN[2] - .3), (SUN[0] - .45, SUN[1] - .01, SUN[2] - .3)]]
if not phone:
    for k, y in enumerate((2.14, 2.34, 2.56)): plate(f'pull{k}', 'tabcream', Matrix.Translation((5.10 + .07 * ((k * 2) % 3), y - .06, .012 - zpage(0) * 0)), .52, .15, .05, .012); plate(f'pull-l{k}', 'tabcream', Matrix.Translation((-5.10 - .07 * ((k * 2) % 3), y - .06, .012)), .52, .15, .05, .012)
def sign(name, rect, x, y, z, r=0, poles=True, lean=-.12): # a board on two sticks
    M = frame((x, y, z), r) @ Matrix.Rotation(math.pi / 2 + lean, 4, 'X'); w, h = SP[rect]['w'], SP[rect]['h']; card(name, rect, M, (.06, .02, w - .06, h - .03), .012)
    if poles:
        for s in (-1, 1): box(frame((x + s * w * .36, y + .014, 0), r), (.024, .014, z + .03), 'tar', 'tar')
BOARDS = {'haupt': [('s-hafen', -2.30, -2.60, .0, 0), ('s-rival', -2.09, .62, .33, 0), ('s-tower', 3.38, -.20, .34, 0)],
    'nah': [('s-hafen', -2.30, -2.60, .0, 0), ('s-rival', -2.16, .62, .28, 0), ('s-tower', 3.30, -.20, .46, 0), ('s-cage', -1.56, -.36, .24, 0), ('s-exam', .62, -2.56, .07, 0)],
    'handy': [('s-hafen', -1.72, -2.74, .0, 0), ('s-rival', -1.40, .58, .14, 0), ('s-tower', 1.90, -.24, .18, 0)]}
for n, x, y, z, r in BOARDS.get(VIEW, []): sign(n, 'sg-' + n[2:], x, y, z, r, z > .05)
P.build('paper', PRINT)
def plain(name, col, rough=.9, sheen=0): m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
for k, (a, b) in enumerate(threads):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .0035; s = c.splines.new('POLY'); s.points.add(1); s.points[0].co = (*a, 1); s.points[1].co = (*b, 1); o = bpy.data.objects.new('t', c); c.materials.append(bpy.data.materials.get('thread') or plain('thread', (.75, .70, .55))); scene.collection.objects.link(o)
def desk(z, lo=(-9, -7), hi=(9, 5)):
    D = Paper(); D.face([(lo[0], lo[1], z), (hi[0], lo[1], z), (hi[0], hi[1], z), (lo[0], hi[1], z)], [(lo[0] / 6, lo[1] / 6), (hi[0] / 6, lo[1] / 6), (hi[0] / 6, hi[1] / 6), (lo[0] / 6, hi[1] / 6)]); m = paper('table', 'table', None, 0, .10, 30); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5; D.build('table', m)
desk(FLOOR) if not phone else (desk(FLOOR, (-9, -2.6)), desk(-9, (-9, -16), (9, 2)))
P2, P = P, Paper()
def pencil(x, y, r, c, long=1.9):
    M = Matrix.Translation((x, y, FLOOR + .045)) @ Matrix.Rotation(r, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'); q = .045
    for r0, r1, z0, z1, rect in ((q, q, .24, long, c), (q * .25, q, .07, .24, 'tape'), (.003, q * .25, 0, .07, 'tar'), (q * 1.05, q * 1.05, long, long + .12, 'edges'), (q * .95, q * .95, long + .12, long + .24, 'red')):
        ring = lambda R_, z: [M @ Vector((math.cos(math.pi * k / 3) * R_, math.sin(math.pi * k / 3) * R_, z)) for k in range(7)]; a, b = ring(r0, z0), ring(r1, z1)
        for k in range(6): quad([a[k], a[k + 1], b[k + 1], b[k]], rect)
    P.face(ring(q * .95, long + .24)[:-1], [at('red', .5, .5)] * 6)
if not phone:
    M = Matrix.Translation((6.3, -3.72, FLOOR + .02)) @ Matrix.Rotation(.10, 4, 'Z'); sheet([M @ Vector(q) for q in [(-1.3, -.15, 0), (1.3, -.15, 0), (1.3, .15, 0), (-1.3, .15, 0)]], 'ruler', .02)
    for k in range(9): slab('petals', Matrix.Translation((rnd.choice((-1, 1)) * rnd.uniform(5.3, 7.4), rnd.uniform(-3.4, 1.5), FLOOR + .01)) @ Matrix.Rotation(rnd.uniform(0, 6), 4, 'Z') @ FLAT, .004, .8)
P.build('things', PRINT); P = P2

S = Paper(); P2, P = P, S
for k in range(14 if not phone else 0):
    a = rnd.uniform(0, 2 * math.pi); x, y = rnd.choice([(rnd.uniform(-6.6, -5.5), rnd.uniform(-3.6, 1)), (rnd.uniform(5.5, 6.6), rnd.uniform(-3.6, 1)), (rnd.uniform(-6, 6), rnd.uniform(-4.2, -3.5))]); M = Matrix.Translation((x, y, FLOOR + .01)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(rnd.uniform(-.3, .3), 4, 'X'); w, h = rnd.uniform(.03, .16), rnd.uniform(.02, .09)
    sheet([M @ Vector(q) for q in [(-w, -h, 0), (w, -h * rnd.uniform(.2, 1), .01), (w * rnd.uniform(.3, 1), h, 0), (-w * rnd.uniform(.3, 1), h, .015)]], rnd.choice(['tabcream', 'tabblue', 'tabrust', 'tabgold', 'tabwhite', 'tabteal', 'roof1']), .004)
S.build('scraps', PRINT); P = P2
# ---- light
def lamp(kind, at_, to, power, color, size=1, **o):
    l = bpy.data.lights.new(kind, kind); l.energy = power; l.color = color
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size if isinstance(size, tuple) else (size, size)
    if kind == 'SPOT': l.shadow_soft_size = size; l.spot_size = o['angle']; l.spot_blend = o.get('blend', .5)
    ob = bpy.data.objects.new(kind, l); ob.location = at_; ob.rotation_euler = (Vector(to) - Vector(at_)).to_track_quat('-Z', 'Y').to_euler(); ob.visible_camera = False; scene.collection.objects.link(ob); return ob
WARM, COOL = (1, .965, .90), (.72, .87, 1)
lamp('SPOT', (-11.5, -4.2, 7.0), (.4, .2, .1), float(OPT.get('key', 11500)), WARM, .30, angle=math.radians(70), blend=.8)
lamp('AREA', (9, -5, 7), (0, 0, 0), 330, COOL, 7); lamp('AREA', (0, -9, 9), (0, 0, .5), 230, (.96, .98, 1), 8)
for y0, e in [(3.21, 15), (3.47, 18), (3.84, 21), (4.28, 34)]: lamp('AREA', (0, y0, 4.1), (0, y0 + .02, 0), e, (1, .98, .92), (10, .14)); lamp('AREA', (0, y0, -.5), (0, y0 + .02, 4), e * .7, (.90, .97, 1), (10, .14))
if VIEW == 'turn': lamp('AREA', (9.5, -3.5, 7.5), (2.8, .2, 0), 560, (1, .97, .90), 3); lamp('AREA', (4.5, -6, 5), (2.8, 3, 2), 160, (1, 1, 1), 3)
if phone: lamp('AREA', (-5, -13, 3), (0, -6.0, -2.8), 420, (1, .97, .92), 5)
L0, L1 = Vector((2.74, 2.22, 1.64)) if phone else Vector((4.28, 2.02, 1.64 + zpage(4.28))), Vector((1.55, .50, .02)); VIEW == 'turn' or lamp('SPOT', L0, L1, 420, (1, .88, .55), .06, angle=math.radians(27), blend=.35)
def beam():
    d = L1 - L0; n = 40; M = Matrix.Translation(L0) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); B = Paper(); steps = 10
    for j in range(steps):
        for k in range(n):
            q = []
            for a, b in ((j, k), (j, k + 1), (j + 1, k + 1), (j + 1, k)): s = a / steps; r = .09 + s * .62; t_ = 2 * math.pi * b / n; q.append(((M @ Vector((math.cos(t_) * r, math.sin(t_) * r, .1 + s * d.length * .96))), (b / n, s)))
            B.face([p for p, _ in q], [u for _, u in q])
    m = bpy.data.materials.new('beam'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda k: t.nodes.new('ShaderNode' + k); uv = N('UVMap'); sep = N('SeparateXYZ'); t.links.new(uv.outputs[0], sep.inputs[0]); mr = N('MapRange'); mr.inputs['To Min'].default_value = float(OPT.get('beam', .6)); mr.inputs['To Max'].default_value = .20; t.links.new(sep.outputs['Y'], mr.inputs['Value'])
    lw = N('LayerWeight'); lw.inputs['Blend'].default_value = .5; inv = N('Math'); inv.operation = 'POWER'; one = N('Math'); one.operation = 'SUBTRACT'; one.inputs[0].default_value = 1; t.links.new(lw.outputs['Facing'], one.inputs[1]); t.links.new(one.outputs[0], inv.inputs[0]); inv.inputs[1].default_value = 1.6; mu = N('Math'); mu.operation = 'MULTIPLY'; t.links.new(inv.outputs[0], mu.inputs[0]); t.links.new(mr.outputs[0], mu.inputs[1])
    e = N('Emission'); e.inputs['Color'].default_value = (1, .82, .36, 1); t.links.new(mu.outputs[0], e.inputs['Strength']); tr = N('BsdfTransparent'); ad = N('AddShader'); t.links.new(e.outputs[0], ad.inputs[0]); t.links.new(tr.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], N('OutputMaterial').inputs['Surface']); o = B.build('beam', m, True); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
if OPT.get('beam') != '0' and VIEW != 'turn': beam()
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .80, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = float(OPT.get('world', .22))

# ---- cameras
VIEWS = {'turn': dict(size=(1920, 1080), look=(.1, .0, 1.12), dist=18.8, up=31, turn=0, lens=50, stop=9), 'haupt': dict(size=(1920, 1080), look=(0, -.14, .16), dist=17.9, up=37, turn=0, lens=52, stop=9), 'nah': dict(size=(1920, 1080), look=(.66, -.42, .66), dist=8.5, up=25, turn=-13, lens=40, stop=9), 'handy': dict(size=(780, 1688), look=(0, -3.52, -.72), dist=23.6, up=46, turn=0, lens=60, stop=14)}
V = {**VIEWS[VIEW]};
for k in ('dist', 'up', 'turn', 'lens', 'stop'): V[k] = float(OPT.get(k, V[k]))
if 'look' in OPT: V['look'] = tuple(float(c) for c in OPT['look'].split(','))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; a, b = math.radians(V['turn']), math.radians(V['up']); d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))); cam.location = Vector(V['look']) + d * V['dist']; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = V['lens']; cam.data.sensor_width = cam.data.sensor_height = 36; cam.data.sensor_fit = 'HORIZONTAL' if VIEW != 'handy' else 'VERTICAL'; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = float(OPT.get('focus', V['dist'])); cam.data.dof.aperture_fstop = V['stop'] / 10
r = scene.render; W, H = V['size']; wide = int(OPT.get('w', 960)); r.resolution_x, r.resolution_y = wide, round(wide * H / W); r.resolution_percentage = 100; r.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = int(OPT.get('samples', 32)); c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 3; c.transparent_max_bounces = 16; c.caustics_reflective = c.caustics_refractive = False; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
scene.view_settings.view_transform = OPT.get('tone', 'Khronos PBR Neutral'); scene.view_settings.exposure = float(OPT.get('ev', .12)); r.image_settings.file_format = 'PNG'; r.filepath = os.path.abspath(OUT)
bpy.context.view_layer.update(); from bpy_extras.object_utils import world_to_camera_view
spot = lambda p: [round(v, 2) for v in (lambda q: (q.x * W, (1 - q.y) * H))(world_to_camera_view(scene, cam, Vector(p)))]
json.dump({'size': [W, H], 'quads': {k: [spot(p) for p in q] for k, q in QUADS.items()}}, open(os.path.splitext(r.filepath)[0] + '.json', 'w'), indent=1)
print('FACES', len(P.f)); t0 = time.time(); bpy.ops.render.render(write_still=True); print('RENDERED', round(time.time() - t0), 's')
