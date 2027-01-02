"""Helpers of the craft-room model: one big mesh per material, painted card, and the grading."""
import bpy, math, numpy as np, mathutils, os
TAU = math.tau

def srgb(t):
    c = np.array([int(t[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def rgba(c): return (*[float(v) for v in c[:3]], 1)
def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Nodes:
    def __init__(self, name):
        self.material = bpy.data.materials.new(name); self.material.use_nodes = True
        self.tree = self.material.node_tree; self.tree.nodes.clear()
    def add(self, kind, inputs=None, **props):
        node = self.tree.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(node, k, v)
        for k, v in (inputs or {}).items():
            s = node.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): self.tree.links.new(v, s)
            else: s.default_value = v
        return node
    def math(self, op, a, b=0): return self.add('Math', {0: a, 1: b}, operation=op).outputs[0]
    def mul(self, a, b): return self.add('VectorMath', {0: a, 1: b}, operation='MULTIPLY').outputs[0]
    def mix(self, f, a, b): return self.add('Mix', {0: f, 6: a if isinstance(a, bpy.types.NodeSocket) else rgba(a), 7: b if isinstance(b, bpy.types.NodeSocket) else rgba(b)}, data_type='RGBA').outputs[2]
    def noise(self, scale, detail=4, at=None, stretch=None):
        at = at or self.add('TexCoord').outputs['Object']
        if stretch: at = self.mul(at, stretch)
        return self.add('TexNoise', {'Vector': at, 'Scale': scale, 'Detail': detail}).outputs[0]
    def range(self, v, a, b, c, d): return self.add('MapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': c, 'To Max': d}).outputs[0]
    def finish(self, shader): self.add('OutputMaterial', {'Surface': shader}); return self.material
    def bsdf(self, **kw): return self.finish(self.add('BsdfPrincipled', {k.replace('_', ' '): v for k, v in kw.items()}).outputs[0])

def tinted(name, rough=.8, wear=.16, scale=60, bump=.0004, streak=None, coat=0, metal=0, spec=.3, sheen=0, sss=0, grain=900):
    """Colour comes from the mesh ('tint'), brush and fibre from here."""
    g = Nodes(name); tint = g.add('Attribute', attribute_name='tint').outputs[0]
    a = g.noise(scale, 4, stretch=streak); f = g.noise(grain, 2)
    shade = g.math('MULTIPLY', g.range(a, .3, .7, 1 - wear, 1 + wear * .35), g.range(f, .3, .7, .94, 1.04))
    h = g.math('ADD', g.math('MULTIPLY', a, .7), g.math('MULTIPLY', f, .3))
    n = g.add('Bump', {'Height': h, 'Distance': bump}).outputs[0]
    kw = {'Base Color': g.mul(tint, shade), 'Roughness': rough, 'Normal': n, 'Coat Weight': coat, 'Coat Roughness': .12, 'Metallic': metal, 'Specular IOR Level': spec}
    if sheen: kw.update({'Sheen Weight': sheen, 'Sheen Roughness': .5})
    if sss: kw.update({'Subsurface Weight': sss, 'Subsurface Scale': .004, 'Subsurface Radius': (1, .9, .8)})
    return g.finish(g.add('BsdfPrincipled', kw).outputs[0])

def picture(path, colorspace='sRGB'):
    i = bpy.data.images.load(os.path.abspath(path), check_existing=True); i.colorspace_settings.name = colorspace; return i

def printed(name, path, rough=.6, bump=0, coat=0, glow=0, alpha=False, metal=0, twosided=None):
    g = Nodes(name); t = g.add('TexImage', {'Vector': g.add('UVMap').outputs[0]}, image=picture(path), extension='EXTEND', interpolation='Cubic')
    f = g.noise(700, 2); col = g.mul(t.outputs[0], g.range(f, .3, .7, .95, 1.03))
    kw = {'Base Color': col, 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': .1, 'Metallic': metal}
    if glow: kw.update({'Emission Color': col, 'Emission Strength': glow})
    if bump: kw['Normal'] = g.add('Bump', {'Height': g.noise(250, 3), 'Distance': bump}).outputs[0]
    s = g.add('BsdfPrincipled', kw).outputs[0]
    if alpha: s = g.add('MixShader', {0: t.outputs[1], 1: g.add('BsdfTransparent').outputs[0], 2: s}).outputs[0]
    return g.finish(s)

def rot2(p, a):
    c, s = math.cos(a), math.sin(a); p = np.asarray(p, float); q = p.copy()
    q[..., 0] = p[..., 0] * c - p[..., 1] * s; q[..., 1] = p[..., 0] * s + p[..., 1] * c; return q

class Batch:
    """Collects triangles and quads by material; `at` places everything made inside a frame."""
    def __init__(self): self.parts = {}; self.stack = [(np.zeros(3), 0.0, 1.0)]
    def push(self, pos, turn=0.0, size=1.0):
        p, a, s = self.stack[-1]; self.stack.append((p + rot2(np.array(pos, float) * s, a), a + turn, s * size)); return self
    def __enter__(self): return self
    def __exit__(self, *a): self.stack.pop()
    def world(self, v):
        p, a, s = self.stack[-1]; return rot2(np.asarray(v, float).reshape(-1, 3) * s, a) + p
    def add(self, mat, v, faces, tint, soft=False):
        v = self.world(v); faces = np.asarray(faces, np.int64); tint = np.asarray(tint, float)
        if isinstance(tint, np.ndarray) and tint.ndim == 1: tint = np.broadcast_to(tint, (len(v), 3))
        self.parts.setdefault((mat, soft, faces.shape[1]), []).append((v, faces, tint))
    BOX = np.array([(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)])
    def box(self, mat, lo, hi, tint, turn=0, tilt=0, pitch=0):
        lo, hi = np.array(lo, float), np.array(hi, float); mid = (lo + hi) / 2
        c = np.array([[(lo, hi)[i >> a & 1][a] for a in range(3)] for i in range(8)]) - mid
        if tilt: c = c @ np.array(mathutils.Matrix.Rotation(tilt, 3, 'Y')).T
        if pitch: c = c @ np.array(mathutils.Matrix.Rotation(pitch, 3, 'X')).T
        self.add(mat, rot2(c, turn) + mid, self.BOX, tint)
    def stick(self, mat, a, b, r, tint, sides=6, r2=None, cap=True, square=False):
        """A rod between two points; `square` is a match."""
        a, b = np.array(a, float), np.array(b, float); d = b - a; n = np.linalg.norm(d); d /= max(n, 1e-9)
        u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); r2 = r if r2 is None else r2
        if square: sides = 4
        t = np.linspace(0, TAU, sides, endpoint=False) + (TAU / 8 if square else 0); ring = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w
        v = np.concatenate([a + ring * r, b + ring * r2]); i = np.arange(sides); j = (i + 1) % sides
        self.add(mat, v, np.stack([i, j, j + sides, i + sides], 1), tint, soft=not square and sides > 6)
        if cap:
            for base, ctr in ((0, a), (sides, b)):
                self.add(mat, np.concatenate([v[base:base + sides], ctr[None]]), np.stack([i, j, np.full(sides, sides)], 1), tint)
    def lathe(self, mat, prof, at, tint, sides=24, soft=True, squash=1.0):
        t = np.linspace(0, TAU, sides, endpoint=False); prof = np.array(prof, float); m = len(prof)
        v = np.stack([np.outer(prof[:, 0], np.cos(t)) + at[0], np.outer(prof[:, 0], np.sin(t)) * squash + at[1], np.repeat(prof[:, 1:2], sides, 1) + at[2]], -1).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % sides
        tint = np.asarray(tint, float)
        if tint.ndim == 2: tint = np.repeat(tint, sides, 0)
        self.add(mat, v, np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], 1), tint, soft)
    def ball(self, mat, at, r, tint, sides=10, squash=1.0):
        t = np.linspace(-math.pi / 2, math.pi / 2, sides // 2 + 2); self.lathe(mat, np.stack([np.cos(t) * r, np.sin(t) * r * squash], 1), at, tint, sides)
    def quad(self, mat, pts, tint): self.add(mat, pts, [(0, 1, 2, 3)], tint)
    def grid(self, mat, pts, tint, soft=True):
        pts = np.asarray(pts, float); n, m = pts.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); i, j = i.ravel(), j.ravel()
        tint = np.asarray(tint, float); tint = tint.reshape(-1, 3) if tint.ndim == 3 else tint
        self.add(mat, pts.reshape(-1, 3), np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], 1), tint, soft)
    def tube(self, mat, path, r, tint, sides=8):
        path = np.asarray(path, float); d = np.gradient(path, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]
        side = np.cross(d[0], (0, 0, 1) if abs(d[0][2]) < .9 else (1, 0, 0)); rings = []; t = np.linspace(0, TAU, sides + 1); r = np.broadcast_to(r, len(path))
        for p, k, q in zip(path, d, r):
            side = side - k * np.dot(side, k); side /= np.linalg.norm(side); o = np.cross(k, side); rings.append(p + q * (np.cos(t)[:, None] * side + np.sin(t)[:, None] * o))
        self.grid(mat, np.array(rings), tint)
    def poly(self, mat, outline, z0, z1, tint, side=None, sidemat=None):
        """A slab cut along an outline."""
        o = np.asarray(outline, float); n = len(o); tri = mathutils.geometry.tessellate_polygon([[mathutils.Vector((x, y, 0)) for x, y in o]])
        if len(tri): self.add(mat, np.column_stack([o, np.full(n, z1)]), np.array(tri), tint)
        i = np.arange(n); j = (i + 1) % n; v = np.concatenate([np.column_stack([o, np.full(n, z0)]), np.column_stack([o, np.full(n, z1)])])
        self.add(sidemat or mat, v, np.stack([i, j, j + n, i + n], 1), tint if side is None else side)
    def build(self, mats, collection):
        for (mat, soft, k), parts in self.parts.items():
            at = np.cumsum([0] + [len(p[0]) for p in parts]); v = np.concatenate([p[0] for p in parts]).astype(np.float32); f = np.concatenate([p[1] + a for p, a in zip(parts, at)]); t = np.concatenate([p[2] for p in parts]).astype(np.float32)
            m = bpy.data.meshes.new(f'{mat}{k}'); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); m.polygons.add(len(f))
            m.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); m.update(calc_edges=True); m.validate()
            a = m.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.column_stack([t, np.ones(len(t))]).astype(np.float32).ravel())
            m.polygons.foreach_set('use_smooth', [soft] * len(m.polygons)); m.materials.append(mats[mat]); collection.objects.link(bpy.data.objects.new(m.name, m))
        n = sum(len(p[1]) for q in self.parts.values() for p in q); self.parts = {}; return n

def panel(name, mat, corners, collection, cells=None, bend=None):
    """A printed card: corners bottom left, bottom right, top right, top left."""
    c = np.array(corners, float); n, m = cells or (1, 1); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1), indexing='ij')
    p = (c[0] * ((1 - u) * (1 - v))[..., None] + c[1] * (u * (1 - v))[..., None] + c[2] * (u * v)[..., None] + c[3] * ((1 - u) * v)[..., None])
    if bend is not None: p = bend(p, u, v)
    return sheet(name, mat, p, np.stack([u, v], -1), collection)
def sheet(name, mat, p, uv, collection):
    n, m = p.shape[0] - 1, p.shape[1] - 1; i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); i, j = i.ravel(), j.ravel()
    f = np.stack([i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1], 1)
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(map(float, q)) for q in p.reshape(-1, 3)], [], f.tolist()); l = d.uv_layers.new(); l.data.foreach_set('uv', uv.reshape(-1, 2)[f.ravel()].astype(np.float32).ravel())
    d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); d.materials.append(mat); o = bpy.data.objects.new(name, d); collection.objects.link(o); return o

def value_noise(shape, cells, rng):
    g = rng.random((cells[0] + 2, cells[1] + 2)); y, x = np.linspace(0, cells[0], shape[0]), np.linspace(0, cells[1], shape[1]); iy, ix = y.astype(int), x.astype(int)
    ty, tx = smooth(0, 1, y - iy)[:, None], smooth(0, 1, x - ix)[None]; a, b, c, d = g[iy][:, ix], g[iy][:, ix + 1], g[iy + 1][:, ix], g[iy + 1][:, ix + 1]
    return ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty).astype(np.float32)
def fbm(shape, cells, rng, octaves=4): return sum(value_noise(shape, (cells[0] << i, cells[1] << i), rng) / 2 ** i for i in range(octaves)) / sum(1 / 2 ** i for i in range(octaves))

def resize(image, w, h):
    H, W = image.shape[:2]; y, x = (np.arange(h) + .5) * H / h - .5, (np.arange(w) + .5) * W / w - .5; y, x = np.clip(y, 0, H - 1), np.clip(x, 0, W - 1); a, b = y.astype(int), x.astype(int); c, d = np.minimum(a + 1, H - 1), np.minimum(b + 1, W - 1); t, s = (y - a)[:, None, None], (x - b)[None, :, None]
    return (image[a][:, b] * (1 - s) + image[a][:, d] * s) * (1 - t) + (image[c][:, b] * (1 - s) + image[c][:, d] * s) * t
def blur(image, sigma):
    h, w = image.shape[:2]; step = max(1, int(sigma / 3)); small = image
    if step > 1: small = image[:h // step * step, :w // step * step].reshape(h // step, step, w // step, step, -1).mean((1, 3))
    r = sigma / step; k = np.exp(-.5 * (np.arange(-int(3 * r) - 1, int(3 * r) + 2) / r) ** 2); k /= k.sum(); pad = len(k) // 2
    for ax in (0, 1):
        wide = np.pad(small, [(pad, pad) if a == ax else (0, 0) for a in range(3)], 'edge'); small = sum(q * np.take(wide, range(i, i + small.shape[ax]), ax) for i, q in enumerate(k))
    return resize(small, w, h) if step > 1 else small
def grade(light, exposure=1.0, warm=(1.0, 1.0, 1.0), glare=.10, sat=1.10):
    s = light.shape[1] / 1920; c = np.maximum(light[..., :3], 0) * exposure * np.array(warm)
    hot = np.maximum(c - 1.1, 0); hot = np.minimum(hot, 12); c = c + glare * (blur(hot, 5 * s) + .8 * blur(hot, 22 * s) + .5 * blur(hot, 80 * s))
    grey = (c @ np.array([.25, .65, .10]))[..., None]; c = np.maximum(grey + (c - grey) * sat, 0)
    start, d = .76, .24; low = c.min(2); c = c - np.where(low < .08, low - 6.25 * low * low, .04)[..., None]; peak = c.max(2); sq = 1 - d * d / (peak + d - start); g = 1 - 1 / (.15 * (peak - sq) + 1)
    hi = c * (sq / np.maximum(peak, 1e-6))[..., None]; hi = hi + (sq[..., None] - hi) * g[..., None]; c = np.clip(np.where((peak < start)[..., None], c, hi), 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
