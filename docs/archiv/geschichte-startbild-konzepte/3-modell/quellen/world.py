"""
The craft room: the district as a model on a table, generated in numbers, rendered with Cycles on the processor.
    blender -b --factory-startup --python-exit-code 1 --threads 8 --python world.py -- <out.png> <cam> [scale=.25] [samples=24] [dof=1] [men=1]
Blender axes: x right, y to the back, z up from the table's top; the floor lies at -0.78. Metres.
"""
import sys, os, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, math, numpy as np, mathutils
from lib import *
A = sys.argv[sys.argv.index('--') + 1:]; OUT, CAM = os.path.abspath(A[0]), A[1]; OPT = dict(a.split('=') for a in A[2:]); SCALE, SAMPLES = float(OPT.get('scale', .25)), int(OPT.get('samples', 24))
CONF = json.load(open(f'{HERE}/cams.json')); C = CONF['cams'][CAM]; FLOOR = CONF['floor']; R = np.random.default_rng(77); T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); SCENE = bpy.context.scene; COL = SCENE.collection
TEX = f'{HERE}/tex'; B = Batch(); Z = .03; PHONE = CAM == 'handy'; X0, X1, Y1 = (-.76, .76, 2.02) if PHONE else (-2.22, 1.60, 2.42)
exec(compile(open(f'{HERE}/plan.py', encoding='utf8').read(), 'plan.py', 'exec'))
def pick(*c): return srgb(c[R.integers(len(c))])
def W(p):
    """Nothing stands in a grid: the whole district is a little bent."""
    p = np.asarray(p, float); q = p.copy(); q[..., 0] = p[..., 0] + .045 * np.sin(2.3 * p[..., 1] + .6) + .012 * np.sin(6 * p[..., 1]); q[..., 1] = p[..., 1] + .045 * np.sin(1.9 * p[..., 0] + 1.1) + .010 * np.sin(5.3 * p[..., 0]); return q
def fine(path, step=.012):
    path = np.asarray(path, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; s = np.linspace(0, d[-1], max(2, int(d[-1] / step) + 1)); return np.column_stack([np.interp(s, d, path[:, k]) for k in range(path.shape[1])])
def curve(path, n=14):
    """Catmull-Rom through the points."""
    p = np.asarray(path, float); q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); out = []
    for i in range(1, len(q) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out + [p[-1:]])

# ---------------------------------------------------------------- materials
MATS = {}
CLEAR = ('kraft', 'strip', 'ticket', 'pen', 'plaque', 'flag1', 'flag2', 'flag3', 'risk', 'tagS', 'tagR', 'tagL', 'q', 'plan', 'clock', 'net', 'mesh', *[f'w{i}' for i in range(1, 9)]); SHINY = ('werk', 'nord', 'can1', 'can2', 'can3', 'can4')
def materials():
    M = MATS
    M['card'] = tinted('card', .82, .17, 45, .0005, (1, 1, 2.2)); M['paper'] = tinted('paper', .75, .08, 90, .0003); M['wood'] = tinted('wood', .6, .22, 40, .0006, (1, 7, 7)); M['match'] = tinted('match', .65, .2, 120, .0002); M['gloss'] = tinted('gloss', .28, .08, 30, .0002, coat=.6, spec=.5)
    M['metal'] = tinted('metal', .30, .2, 60, .0002, metal=1); M['cloth'] = tinted('cloth', .95, .12, 300, .0006, sheen=.4); M['sponge'] = tinted('sponge', .95, .45, 130, .004, spec=.1); M['cotton'] = tinted('cotton', .95, .05, 60, .006, sss=.6, sheen=.5)
    g = Nodes('chalk'); t = g.add('Attribute', attribute_name='tint').outputs[0]; k = g.range(g.noise(420, 3), .40, .52, 0, .95); M['chalk'] = g.finish(g.add('MixShader', {0: k, 1: g.add('BsdfTransparent').outputs[0], 2: g.add('BsdfDiffuse', {'Color': t}).outputs[0]}).outputs[0])
    g = Nodes('lit'); t = g.add('Attribute', attribute_name='tint').outputs[0]; M['lit'] = g.finish(g.add('Emission', {'Color': t, 'Strength': 1.0}).outputs[0])
    M['pane'] = Nodes('pane').bsdf(Base_Color=rgba(srgb('#22333d')), Roughness=.15, Coat_Weight=.5)
    M['fluff'] = Nodes('fluff').bsdf(Base_Color=(.93, .92, .88, 1), Roughness=.9, Transmission_Weight=.0, Emission_Color=(1, .97, .9, 1), Emission_Strength=.04)
    g = Nodes('felt'); t = g.add('Attribute', attribute_name='tint').outputs[0]; f = g.noise(1400, 4); b = g.noise(25, 3); M['felt'] = g.bsdf(Base_Color=g.mul(t, g.math('MULTIPLY', g.range(f, .3, .7, .68, 1.2), g.range(b, .3, .7, .88, 1.08))), Roughness=1, Sheen_Weight=.5, Specular_IOR_Level=.05, Normal=g.add('Bump', {'Height': f, 'Distance': .0012}).outputs[0])
    # Cork: crumbs of three tones, dark pores.
    g = Nodes('cork'); v = g.add('TexVoronoi', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 170}); c = g.add('SeparateColor', {0: v.outputs['Color']}).outputs
    a = g.mix(c[0], srgb('#a8713f'), srgb('#dba76c')); a = g.mix(g.range(c[1], .86, .90, 0, 1), a, srgb('#4f2d17')); a = g.mix(g.range(g.noise(9, 3), .4, .7, 0, .35), a, srgb('#8a5a30')); M['cork'] = g.bsdf(Base_Color=a, Roughness=.95, Normal=g.add('Bump', {'Height': c[0], 'Distance': .0016}).outputs[0])
    # Water: blue-green poster paint laid on with a broad brush, two coats of varnish.
    g = Nodes('water'); at = g.add('TexCoord').outputs['Object']; bend = g.add('TexNoise', {'Vector': at, 'Scale': 2.2, 'Detail': 2}); wob = g.add('VectorMath', {0: at, 1: g.mul(bend.outputs['Color'], (.25, .25, 0))}, operation='ADD').outputs[0]
    s = g.noise(7, 5, wob, (1.0, 7, 1)); d = g.noise(1.7, 3, wob); a = g.mix(g.range(d, .32, .68, 0, 1), srgb('#0f4f66'), srgb('#1f7f8c')); a = g.mix(g.range(s, .45, .75, 0, .75), a, srgb('#56aeb0')); a = g.mix(g.range(s, .25, .42, .55, 0), a, srgb('#0b3a52'))
    h = g.math('ADD', g.math('MULTIPLY', s, .9), g.math('MULTIPLY', g.noise(38, 3, wob, (1, 2.4, 1)), .35)); M['water'] = g.bsdf(Base_Color=a, Roughness=.35, Coat_Weight=1, Coat_Roughness=.035, Coat_IOR=1.55, Normal=g.add('Bump', {'Height': h, 'Distance': .010}).outputs[0], Coat_Normal=g.add('Bump', {'Height': h, 'Distance': .006}).outputs[0])
    for file in sorted(os.listdir(TEX)):
        if file.endswith('.png'): n = file[:-4]; M['t_' + n] = printed(n, f'{TEX}/{file}', rough=.35 if n.removesuffix('_p') in SHINY else .75, coat=.5 if n.removesuffix('_p') in SHINY else 0, bump=.0003, alpha=n.removesuffix('_p') in CLEAR, glow={'kraft': .10, 'strip': .10, 'ticket': .10, 'pen': .08, 'flag1': .10, 'flag2': .22, 'flag3': .30, 'here': .22, 'risk': .15, 'week': .10, 'wk': .10, 'juri': .15, 'nord': .25, 'cupsign': .1, 'leucht': .26, 'plaque': .12, 'werk': .08}.get(n.removesuffix('_p'), 0))
    for name, c in (('bench', '#9a6636'), ('benchDark', '#6b4322')):
        g = Nodes(name); at = g.add('TexCoord').outputs['Object']; w = g.add('TexWave', {'Vector': g.mul(at, (.5, 9, 9)), 'Scale': 1.3, 'Distortion': 7, 'Detail': 4, 'Detail Scale': 1.6}).outputs['Fac']; f = g.noise(6, 5, at, (1, 26, 26)); a = g.mix(g.range(w, 0, 1, 0, .55), srgb(c), srgb(c) * .55); a = g.mul(a, g.range(f, .3, .7, .78, 1.12)); M[name] = g.bsdf(Base_Color=a, Roughness=.42, Coat_Weight=.25, Coat_Roughness=.2, Normal=g.add('Bump', {'Height': f, 'Distance': .0008}).outputs[0])

# ---------------------------------------------------------------- the ground, painted
ROADS = []; WIDE = []; PX = .002; NX, NY = int((X1 - X0) / PX), int(Y1 / PX); D = np.full((NY, NX), 9., np.float32); DASH = np.zeros((NY, NX), bool)
def road(path, half=.017, dash=True, houses=True):
    p = W(fine(path, .03)); ROADS.append((p, half, houses)); run = 0; WIDE.extend([p] if half > .0255 else [])
    for a, b in zip(p[:-1], p[1:]):
        lo, hi = np.minimum(a, b) - .10, np.maximum(a, b) + .10; i0, i1, j0, j1 = [int(np.clip(v, 0, m)) for v, m in ((lo[1] / PX, NY), (hi[1] / PX, NY), ((lo[0] - X0) / PX, NX), ((hi[0] - X0) / PX, NX))]
        if i1 <= i0 or j1 <= j0: continue
        y, x = np.meshgrid((np.arange(i0, i1) + .5) * PX, (np.arange(j0, j1) + .5) * PX + X0, indexing='ij'); u = b - a; l = np.linalg.norm(u); u = u / l; t = np.clip((x - a[0]) * u[0] + (y - a[1]) * u[1], 0, l); d = np.hypot(x - a[0] - t * u[0], y - a[1] - t * u[1]); D[i0:i1, j0:j1] = np.minimum(D[i0:i1, j0:j1], d - half)
        if dash: DASH[i0:i1, j0:j1] |= (d < .0016) & (((run + t) % .034) < .018)
        run += l
def inside(poly, x, y):
    c = np.zeros(x.shape, bool); n = len(poly)
    for i in range(n):
        (ax, ay), (bx, by) = poly[i], poly[i - 1]; c ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay + 1e-12) + ax)
    return c
LAND_A = LAND_PHONE if PHONE else [(X0 - .1, -.2), (.60, -.2), (.60, .10), (.66, .30), (.57, .50), (.57, .70), (.70, .80), (.70, 1.38), (.16, 1.38), (.14, 1.16), (-.30, 1.20), (-.46, 1.36), (-.70, 1.42), (-1.00, 1.42), (-1.34, 1.50), (-1.40, 1.58), (-1.30, 1.66), (-1.02, 1.64), (-.70, 1.66), (.10, 1.68), (.55, 1.70), (.86, 1.74), (.98, 1.92), (1.02, 2.6), (X0 - .1, 2.6)]
CLIFF = (1.115, 1.00); CZ = Z + .14
def cliff_outline(k, seed=3):
    t = np.linspace(0, TAU, 90, endpoint=False); f = np.random.default_rng(seed).random(6) * TAU; w = 1 + .10 * np.sin(2 * t + f[0]) + .07 * np.sin(3 * t + f[1]) + .035 * np.sin(5 * t + f[2]) + .018 * np.sin(9 * t + f[3] + k * .5) + .012 * np.sin(14 * t + f[4] + k * 1.7); a, b = .475 - .029 * k, .385 - .024 * k
    return np.column_stack([CLIFF[0] + a * w * np.cos(t), CLIFF[1] + b * w * np.sin(t)])
def ground():
    for r in STREETS: road(*r)
    y, x = np.meshgrid((np.arange(NY) + .5) * PX, (np.arange(NX) + .5) * PX + X0, indexing='ij'); land = inside(W(np.array(LAND_A)), x, y); rng = np.random.default_rng(5)
    n1, n2, n3 = fbm((NY, NX), (5, 8), rng), fbm((NY, NX), (40, 64), rng), rng.random((NY, NX)).astype(np.float32); mixc = lambda a, b, t: a[None, None] * (1 - t[..., None]) + b[None, None] * t[..., None]
    grass = mixc(srgb('#54803c'), srgb('#93a94e'), np.clip((n1 - .3) * 2.2, 0, 1)) * (.72 + .5 * n2 + .22 * (n3 - .5))[..., None]; yard = mixc(srgb('#b8a684'), srgb('#9f8d70'), n2) * (.9 + .16 * n3)[..., None]
    town = smooth(.30, .62, n1 + .42 * np.exp(-((x + .5) / .9) ** 2 - ((y - .7) / .7) ** 2) + .25 * (y > 1.66)); base = grass * (1 - town[..., None]) + yard * town[..., None]
    q = unW(np.stack([x, y], -1)); raw = smooth(.42, .58, rawness(q[..., 0], q[..., 1]) + .55 * (n2 - .5)); plank = mixc(srgb('#c79e66'), srgb('#b18650'), fbm((NY, NX), (150, 5), rng)) * (.94 + .10 * n3)[..., None]; pencil = ((np.abs((q[..., 0] * 100 + 400) % 6.2 - 3.1) < .09) | (np.abs((q[..., 1] * 100) % 6.2 - 3.1) < .09)) & (n2 > .36); plank = np.where(pencil[..., None], plank * .62, plank); base = base * (1 - raw[..., None]) + plank * raw[..., None]
    av = np.full((NY, NX), 9., np.float32)
    for p in WIDE:
        for a, b in zip(p[:-1], p[1:]): u = b - a; l = np.linalg.norm(u); u = u / l; t = np.clip((x - a[0]) * u[0] + (y - a[1]) * u[1], 0, l); av = np.minimum(av, np.hypot(x - a[0] - t * u[0], y - a[1] - t * u[1]))
    base = np.where((av < .050)[..., None], srgb('#dccba6') * (.86 + .18 * n2 + .08 * n3)[..., None], base)
    walk = (D < .0085) & (D > 0); base = np.where(walk[..., None], srgb('#c9bda4') * (.82 + .2 * n2 + .1 * n3)[..., None], base); edge = (D < .0016) & (D > -.0012); tar = srgb('#5d605f')[None, None] * (.70 + .35 * n2 + .45 * (n3 - .4))[..., None]
    tar = tar * (1 - .72 * raw[..., None]) + plank * .62 * .72 * raw[..., None]; base = np.where((D <= 0)[..., None], tar, base); base = np.where(edge[..., None], srgb('#8f877a') * .8, base); base = np.where((DASH & (D < 0) & (n3 < .8))[..., None], srgb('#ece6d4'), base); base = np.clip(base, 0, 1)
    img = bpy.data.images.new('ground', NX, NY, float_buffer=True); img.colorspace_settings.name = 'Linear Rec.709'; img.pixels.foreach_set(np.dstack([base, np.ones((NY, NX))]).astype(np.float32).ravel()); img.pack()
    g = Nodes('ground'); t = g.add('TexImage', {'Vector': g.add('UVMap').outputs[0]}, image=img, interpolation='Cubic').outputs[0]; MATS['ground'] = g.bsdf(Base_Color=t, Roughness=.95, Specular_IOR_Level=.15, Normal=g.add('Bump', {'Height': g.noise(900, 3), 'Distance': .0012}).outputs[0])
    o = W(fine(np.array(LAND_A + LAND_A[:1]), .03))[:-1]; o[:, 0] = np.clip(o[:, 0], X0, X1); o[:, 1] = np.clip(o[:, 1], 0, Y1); o = o[np.r_[True, np.linalg.norm(np.diff(o, axis=0), axis=1) > 1e-4]]
    tri = mathutils.geometry.tessellate_polygon([[mathutils.Vector((a, b, 0)) for a, b in o]]); d = bpy.data.meshes.new('land'); d.from_pydata([(a, b, Z) for a, b in o], [], [tuple(f) for f in tri]); l = d.uv_layers.new(); ids = np.array([q.vertex_index for q in d.loops]); l.data.foreach_set('uv', np.column_stack([(o[ids, 0] - X0) / (X1 - X0), o[ids, 1] / Y1]).astype(np.float32).ravel()); d.materials.append(MATS['ground']); COL.objects.link(bpy.data.objects.new('land', d))
    # Quay: a wall of cut card, a coping of pale strips, bollards of pins and tyres of rubber rings.
    i = np.arange(len(o)); j = (i + 1) % len(o); B.add('card', np.concatenate([np.column_stack([o, np.full(len(o), -.01)]), np.column_stack([o, np.full(len(o), Z)])]), np.stack([i, j, j + len(o), i + len(o)], 1), srgb('#8d8476'))
    edge = [(a, b) for a, b in zip(o[:-1], o[1:]) if .001 < a[1] < Y1 - .01 and X0 + .01 < a[0] < X1 - .01 and np.linalg.norm(b - a) < .05]
    for k, (a, b) in enumerate(edge):
        u = (b - a) / np.linalg.norm(b - a); m = np.array([-u[1], u[0]]); B.add('card', np.array([(*(a - m * .0012), Z + .004), (*(b - m * .0012), Z + .004), (*(b + m * .007), Z + .004), (*(a + m * .007), Z + .004), (*(a - m * .0012), Z - .003), (*(b - m * .0012), Z - .003)]), [(0, 1, 2, 3), (4, 5, 1, 0)], srgb('#d8cdb4') * (.9 + .15 * (k % 2)))
        if k % 3 == 0: B.stick('match', (*(a + m * .003), Z), (*(a + m * .003), Z + .012), .0016, srgb('#2c2f33')); B.ball('gloss', (*(a + m * .003), Z + .0125), .0026, srgb('#2c2f33'), 6)
        if k % 9 == 4: B.tube('card', [tuple(np.array([*(a - m * .003), Z - .012]) + .006 * (math.cos(t) * np.array([*u, 0]) + math.sin(t) * np.array([0, 0, 1]))) for t in np.linspace(0, TAU, 14)], .0019, srgb('#26282b'), 6)
    return land
BLOCK = None; BP = .004
def cells(p):
    i, j = (p[:, 1] / BP).astype(int), ((p[:, 0] - X0) / BP).astype(int); return i, j, (i >= 0) & (j >= 0) & (i < BLOCK.shape[0]) & (j < BLOCK.shape[1])
def claim(x, y, w, d, a=0, pad=.003, test=True):
    """Footprint (w along, d deep) round x, y: free? then it is taken."""
    u, v = np.meshgrid(np.linspace(-w / 2 - pad, w / 2 + pad, max(3, int(w / .003))), np.linspace(-d / 2 - pad, d / 2 + pad, max(3, int(d / .003)))); i, j, ok = cells(rot2(np.stack([u.ravel(), v.ravel()], 1), a) + (x, y))
    if test and (not ok.all() or BLOCK[i, j].any()): return False
    BLOCK[i[ok], j[ok]] = True; return True

# ---------------------------------------------------------------- houses out of cartons
WALLS = ['#d9c39a', '#e9dcc0', '#c96f4a', '#b6523a', '#e2b04a', '#7fa3a8', '#5d8a99', '#d98e6a', '#efe6d2', '#a7b07a', '#c9a27a', '#88493a', '#d7a9a0', '#4f7480']; ROOFS = ['#a8452f', '#8e3a2b', '#c0613d', '#4b5a63', '#35474f', '#70402f', '#58756a', '#b98b4e', '#b98b4e']
GLOWS = np.array([(7.0, 3.6, 1.15), (6.2, 3.4, 1.3), (8.0, 4.6, 1.8), (5.0, 2.4, .7)]) * .55
def ribbed(p0, p1, q0, q1, tint, lam=.0052, amp=.0009, thick=.0016, mat='card'):
    """Corrugated board between two edges p (low) and q (high); the waves run up the slope."""
    p0, p1, q0, q1 = [np.array(v, float) for v in (p0, p1, q0, q1)]; n = max(4, int(np.linalg.norm(p1 - p0) / lam)) * 4; s = np.linspace(0, 1, n + 1); up = np.cross(p1 - p0, q0 - p0); up /= np.linalg.norm(up); up *= np.sign(up[2]) or 1
    w = np.outer(amp * np.sin(s * n / 4 * TAU), up); lo = p0 + np.outer(s, p1 - p0); hi = q0 + np.outer(s, q1 - q0); a = np.stack([lo + w, hi + w], 1); b = np.stack([lo - up * thick, hi - up * thick], 1); edge = tint * .35 + srgb('#b98b4e') * .65
    B.grid(mat, a, tint); B.grid(mat, b, tint * .6, False); B.grid(mat, np.stack([a[:, 0], b[:, 0]], 1), edge, False)
    for k in (0, -1): B.quad(mat, [a[k, 0], a[k, 1], b[k, 1], b[k, 0]], edge)
WIN = {'raw': None}
def windows(w, d, h, z0, glow=.36, size=(.0078, .0098), gap=(.0155, .0185), sides='fblr', frame=None, door=True):
    raw = WIN['raw']; frame = (srgb('#f2ead6') if raw is None else raw * .62) if frame is None else frame
    for s in sides:
        long = w if s in 'fb' else d; n = int((long - .008) / gap[0]); off = (d if s in 'fb' else w) / 2
        f = {'f': lambda u, v, k: (u, -off - k, v), 'b': lambda u, v, k: (-u, off + k, v), 'l': lambda u, v, k: (-off - k, -u, v), 'r': lambda u, v, k: (off + k, u, v)}[s]
        for r in range(max(int((h - z0 - .004) / gap[1]), 1)):
            for i in range(n):
                c = (i - (n - 1) / 2) * gap[0]; z = z0 + r * gap[1]; isdoor = door and s == 'f' and r == 0 and i == n // 2; hw, hh = size[0] / 2, size[1]
                if not isdoor and R.random() < .05: continue
                if isdoor: hw, hh, z = .0045, .0155, .0005
                q = lambda m, a, b, k, t: B.quad(m, [f(c - a, z - b, k), f(c + a, z - b, k), f(c + a, z + hh + b, k), f(c - a, z + hh + b, k)], t)
                q('paper', hw + .0011, .0011, .0005, frame)
                if isdoor: q('card', hw, 0, .0008, raw * .45 if raw is not None else pick('#7a2f22', '#2f5f6a', '#33504a', '#d9a33a')); continue
                if raw is not None: q('paper', hw, 0, .0008, raw * .30); continue
                on = R.random() < glow; q('lit' if on else 'pane', hw, 0, .0008, GLOWS[R.integers(4)] * (.55 + .6 * R.random()) if on else srgb('#22333d'))
                B.quad('paper', [f(c - .0005, z, .0011), f(c + .0005, z, .0011), f(c + .0005, z + hh, .0011), f(c - .0005, z + hh, .0011)], frame)
                if R.random() < .14: B.quad('card', [f(c - hw - .002, z - .001, .0009), f(c + hw + .002, z - .001, .0009), f(c + hw + .002, z - .001, .005), f(c - hw - .002, z - .001, .005)], frame * .9); B.quad('sponge', [f(c - hw - .001, z - .0005, .0045), f(c + hw + .001, z - .0005, .0045), f(c + hw, z + .003, .003), f(c - hw, z + .003, .003)], pick('#c8402c', '#e0a63a', '#4c7a3a', '#d98ea0'))
def house(x, y, a, w, d, h, kind, z=Z, glow=.36, style=None):
    """The front with the door looks to -y of its own frame."""
    look = STYLES[style] if style else dict(walls=WALLS, roofs=ROOFS); wall, roof, o = pick(*look['walls']) * (.90 + .14 * R.random()), pick(*look['roofs']) * (.88 + .18 * R.random()), .0045; WIN['raw'] = wall if style == 'raw' else None
    lamp = lambda p: B.quad('paper', p, wall * .3) if style == 'raw' else B.quad('lit' if R.random() < glow else 'pane', p, GLOWS[0])
    with B.push((x, y, z), a):
        B.box('card', (-w / 2, -d / 2, 0), (w / 2, d / 2, h), wall); B.box('card', (-w / 2 - .0009, -d / 2 - .0009, 0), (w / 2 + .0009, d / 2 + .0009, .0045), wall * .55)
        if kind == 'gable':
            rise = d * (.42 + .2 * R.random())
            for s in (-1, 1): B.add('card', [(s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (s * w / 2, 0, h + rise)], [(0, 1, 2)], wall); ribbed((-w / 2 - o, s * (d / 2 + o), h - .0036), (w / 2 + o, s * (d / 2 + o), h - .0036), (-w / 2 - o, 0, h + rise + .0012), (w / 2 + o, 0, h + rise + .0012), roof)
            B.stick('card', (-w / 2 - o, 0, h + rise + .001), (w / 2 + o, 0, h + rise + .001), .0019, roof * .8)
            if R.random() < .4:
                for c in ([0] if w < .07 else [-w / 4, w / 4]): B.box('card', (c - .008, -d / 2 + .004, h), (c + .008, 0, h + rise * .62), wall); lamp([(c - .0045, -d / 2 + .0034, h + .004), (c + .0045, -d / 2 + .0034, h + .004), (c + .0045, -d / 2 + .0034, h + .013), (c - .0045, -d / 2 + .0034, h + .013)]); ribbed((c - .010, -d / 2 + .001, h + rise * .62), (c + .010, -d / 2 + .001, h + rise * .62), (c - .010, .002, h + rise * .72), (c + .010, .002, h + rise * .72), roof)
            top = h + rise * .75
        elif kind == 'front':
            rise = w * (.42 + .2 * R.random())
            for s in (-1, 1): B.add('card', [(-w / 2, s * d / 2, h), (w / 2, s * d / 2, h), (0, s * d / 2, h + rise)], [(0, 1, 2)], wall); ribbed((s * (w / 2 + o), -d / 2 - o, h - .0036), (s * (w / 2 + o), d / 2 + o, h - .0036), (0, -d / 2 - o, h + rise + .0012), (0, d / 2 + o, h + rise + .0012), roof)
            B.stick('card', (0, -d / 2 - o, h + rise + .001), (0, d / 2 + o, h + rise + .001), .0019, roof * .8); lamp([(-.0035, -d / 2 - .0008, h + .003), (.0035, -d / 2 - .0008, h + .003), (.0035, -d / 2 - .0008, h + .012), (-.0035, -d / 2 - .0008, h + .012)]); top = h + rise * .75
        elif kind == 'step':
            rise = w * .55
            for s in (-1, 1):
                for k in range(4): B.box('card', (-w / 2 * (1 - k / 4) - .001, s * d / 2 - .0018, h + rise * k / 4 - .002), (w / 2 * (1 - k / 4) + .001, s * d / 2 + .0018, h + rise * (k + 1) / 4 + .004), wall * 1.02)
                ribbed((s * (w / 2 + .002), -d / 2, h - .001), (s * (w / 2 + .002), d / 2, h - .001), (0, -d / 2, h + rise), (0, d / 2, h + rise), roof)
            B.stick('match', (0, -d / 2, h + rise * .8), (0, -d / 2 - .012, h + rise * .8), .001, srgb('#d9b07a'), square=True); top = h + rise * .7
        elif kind == 'shed':
            ribbed((-w / 2 - o, -d / 2 - o, h), (w / 2 + o, -d / 2 - o, h), (-w / 2 - o, d / 2 + o, h + d * .3), (w / 2 + o, d / 2 + o, h + d * .3), roof); B.add('card', [(-w / 2, d / 2, h), (w / 2, d / 2, h), (w / 2, d / 2, h + d * .27), (-w / 2, d / 2, h + d * .27)], [(0, 1, 2, 3)], wall); top = h + d * .2
            for s in (-1, 1): B.add('card', [(s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (s * w / 2, d / 2, h + d * .27)], [(0, 1, 2)], wall)
        else:
            B.box('card', (-w / 2, -d / 2, h), (w / 2, d / 2, h + .001), srgb('#7c7568')); top = h
            for p, q in (((-w / 2, -d / 2), (w / 2, -d / 2 + .003)), ((-w / 2, d / 2 - .003), (w / 2, d / 2)), ((-w / 2, -d / 2), (-w / 2 + .003, d / 2)), ((w / 2 - .003, -d / 2), (w / 2, d / 2))): B.box('card', (*p, h), (*q, h + .006), wall * 1.05)
            B.box('card', (-w * .2, 0, h), (w * .1, d * .3, h + .018), wall * .9)
            if R.random() < .5:
                B.lathe('card', [(0, .012), (.009, .012), (.010, .030), (0, .036)], (w * .28, 0, h), srgb('#8a5a30'), 12)
                for k in range(3): B.stick('match', (w * .28 + .007 * math.cos(k * 2.1), .007 * math.sin(k * 2.1), h), (w * .28 + .007 * math.cos(k * 2.1), .007 * math.sin(k * 2.1), h + .013), .0008, srgb('#d9b07a'))
            if R.random() < .5:
                B.stick('match', (-w * .35, d * .2, h), (-w * .35, d * .2, h + .035), .0006, srgb('#444444'))
                for q in (.022, .028, .034): B.stick('match', (-w * .35 - .008, d * .2, h + q), (-w * .35 + .008, d * .2, h + q), .0005, srgb('#444444'))
        if R.random() < .75: cx, cy = (R.random() - .5) * w * .6, d * (.1 + .15 * R.random()); B.box('card', (cx - .004, cy - .004, h - .002), (cx + .004, cy + .004, top + .022), srgb('#9a4a36') if style != 'raw' else wall * .85); B.box('card', (cx - .005, cy - .005, top + .021), (cx + .005, cy + .005, top + .024), srgb('#d8cdb4'))
        windows(w, d, h, .0065 if h < .035 else .008, glow)
    WIN['raw'] = None
SHOPAT = []
def town():
    """Walks along both sides of every street and builds wherever a plot is free; every quarter has its own paint, or none yet."""
    n = 0
    def put(c, a, w, d, h, kind, style): house(*c, a, w, d, h, kind, glow=glow_at(c, style), style=style)
    for p, half, houses in ROADS:
        if not houses: continue
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; on = lambda t: np.array([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]); verge = .030 if half > .0255 else .018
        for side in (-1, 1):
            t = .03
            while t < s[-1] - .02:
                style = quarter(*unW(on(t))); row = style == 'brick'; w, d = (.050, .046) if row else (.042 + .05 * R.random() ** 1.5, .040 + .028 * R.random()); k = on(t + w / 2); e = on(t + w / 2 + .01) - k; a = math.atan2(e[1], e[0]); c = k + np.array([-math.sin(a), math.cos(a)]) * side * (half + verge + d / 2 + (0 if row else .004 * R.random())); style = quarter(*unW(c)); row = row and style == 'brick'; tall = math.exp(-(way_far(c) / .16) ** 2)
                if R.random() < (.0 if row else .10) or not claim(*c, w, d, a): t += .016; continue
                kind = 'gable' if row else ['gable', 'front', 'step', 'flat', 'shed'][np.searchsorted([.44, .74, .86, .95] if style != 'old' else [.50, .84, 1, 1], R.random())]; h = .030 if row else (.025 + .012 * R.random()) * (1 + .75 * tall * (R.random() < .6)) * (1.4 if kind in ('flat', 'step') else 1); face = a if side > 0 else a + math.pi
                put(c, face, w, d, h, kind, style); n += 1
                if R.random() < .11 and style != 'raw': SHOPAT.append((c, face, w, d))
                t += w + .004 + (.03 * R.random() if R.random() < .35 and not row else 0)
    for _ in range(9000):
        x, y = X0 + .05 + (X1 - X0 - .1) * R.random(), .15 + (Y1 - .2) * R.random(); w, d = .036 + .026 * R.random(), .034 + .018 * R.random()
        if R.random() < .30 and claim(x, y, w + .010, d + .010, 0): put((x, y), .12 * (R.random() - .5) + (math.pi / 2 if R.random() < .2 and abs(w - d) < .006 else 0), w, d, .022 + .012 * R.random(), ['gable', 'front', 'shed'][R.integers(3)], quarter(*unW((x, y)))); n += 1
    return n

exec(compile(open(f'{HERE}/things.py', encoding='utf8').read(), 'things.py', 'exec'))
exec(compile(open(f'{HERE}/desk.py', encoding='utf8').read(), 'desk.py', 'exec'))
MEN = json.load(open(f'{HERE}/men/joints-{CAM}.json')).keys()
def main():
    global LANDMAP, BLOCK
    materials(); sheets(); man_material(); LANDMAP = ground(); k = int(BP / PX); solid = ~LANDMAP | (D < .0095); BLOCK = solid[:NY // k * k, :NX // k * k].reshape(NY // k, k, NX // k, k).any((1, 3)); claims()
    houses = town(); TAPED.extend([W(np.array(p)) for p in WAY_SPOTS]); table()
    for name, thing in (('school', own_school), ('cliff', leuchtturm), ('nordkai', nordkai), ('werft', werft), ('books', books), ('church', church), ('cup', cup_green), ('corner', corner), ('ship', freighter), ('gas', gasholder), ('park', park)):
        if name in PLACE:
            with placed(name): thing()
    for q in BAGS: bag(*q)
    hills(); tapes(); railway(); train(); bus(); market()
    if not PHONE: ferry(1.10, .52 - .18, .5); bridge([*W((-.92, 1.385)), Z + .004], [*W((-.92, 1.70)), Z + .004], .040, .016)
    counts = scatter(); cloths(); room(); desk()
    with placed('werft'): x, y = W((.380, 1.21)); pole_ = B.world((x, y, Z))[0]
    hang = {'haupt': .285, 'nah': .250, 'handy': .36}[CAM]; flag('flag2', pole_, pole_ + (0, .01, hang), FLAGS[0], left=True); flag('risk', pole_, pole_ + (0, .008, hang - (FLAGS[0][1] + .012 if CAM != 'nah' else 0)), FLAGS[1], rod=False)
    hand = np.array(JO['keeper']['rightHand']); flag('flag1', STICK, hand + HELD, FLAGS[2], left=True); HOLD[1] = list(hand); x, y = pole_[:2]
    for n, (p, a, w, d) in enumerate(SHOPAT):
        with B.push((*p, Z), a): n = n % 5 + 1; m = min(w, .062); B.box('card', (-m / 2, -d / 2 - .006, .0195), (m / 2, -d / 2, .0205), srgb('#8a5a30')); card(f'shop{n}', [(-m / 2, -d / 2 - .0065, .020), (m / 2, -d / 2 - .0065, .020), (m / 2, -d / 2 - .002, .020 + m * .2), (-m / 2, -d / 2 - .002, .020 + m * .2)])
    cotton(); balls(); faces = B.build(MATS, COL)
    if OPT.get('men', '1') == '1': men()
    light(); camera(); bpy.context.view_layer.update(); counts.update(houses=houses, faces=int(faces)); spots = {k: pixel(p) for k, p in dict(flag1=HOLD[1], flag2=(x, y, Z + .3), flag3=(*W((-1.24, .68)), Z + .3), bus=(*W((.362, .36)), Z + .05), head=JO['keeper']['head'], left=JO['keeper']['leftHand'], cup=(*W((-.99, 1.965)), Z + .1)).items()}; print('COUNTS', json.dumps(counts), 'SPOTS', json.dumps(spots), 'built', round(time.time() - T0), flush=True)
    if OPT.get('export'): exec(compile(open(f'{HERE}/export.py', encoding='utf8').read(), 'export.py', 'exec'), globals()); export(f'{HERE}/browser'); return
    SCENE.render.engine = 'CYCLES'; c = SCENE.cycles; c.device = 'CPU'; c.samples, c.use_adaptive_sampling, c.adaptive_threshold = SAMPLES, True, .015; c.use_denoising, c.denoiser, c.denoising_use_gpu = True, 'OPENIMAGEDENOISE', False; c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 6, 3, 3, 12; c.sample_clamp_indirect, c.caustics_reflective, c.caustics_refractive, c.seed = 5, False, False, 4
    r = SCENE.render; r.resolution_x, r.resolution_y, r.resolution_percentage = *C['size'], int(SCALE * 100); r.threads_mode, r.threads = 'FIXED', 8; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; SCENE.view_settings.view_transform = 'Raw'; r.filepath = OUT[:-4] + '.exr'; c.time_limit = float(OPT.get('limit', 900)); bpy.ops.render.render(write_still=True); print('TIME', round(time.time() - T0), flush=True); develop(OUT[:-4] + '.exr', OUT)
JO = json.load(open(f'{HERE}/men/joints-{CAM}.json')); HOLD = CONF['hold']
def develop(src, out):
    i = bpy.data.images.load(src); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.zeros(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1]; p = grade(a, **CONF.get('grade', {})); o = bpy.data.images.new('o', w, h); o.pixels.foreach_set(np.dstack([p[::-1], np.ones((h, w))]).astype(np.float32).ravel()); o.filepath_raw = out; o.file_format = 'PNG'; o.save()
if OPT.get('develop'): develop(OUT[:-4] + '.exr', OUT)
else: main()
