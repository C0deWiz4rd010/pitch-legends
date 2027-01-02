"""Small tools for the miniature city: bent world, mesh builder, materials. Runs inside Blender."""
import math, random, os, json
import bpy, mathutils
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
V = mathutils.Vector
Y0, KY, KX = 0.0, 1 / (2 * 560), 1 / (2 * 1500)


def srgb(t):
    t = t.lstrip('#')
    if len(t) == 3:
        t = ''.join(c * 2 for c in t)
    c = [int(t[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def drop(x, y):
    """The world is a big ball: behind Y0 the ground falls away, so that there is a horizon although one looks from above."""
    q = max(0.0, y - Y0)
    return -(KY * q * q + KX * x * x)


def tilt(x, y):
    q = max(0.0, y - Y0)
    return V((2 * KX * x, 2 * KY * q, 1)).normalized()


def bend(x, y, z):
    n = tilt(x, y)
    return V((x, y, drop(x, y))) + n * z


# ------------------------------------------------------------------ materials
MATS = {}


class G:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()

    def __call__(self, kind, inputs=None, **props):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            s = n.inputs[k]
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, s)
            else:
                if isinstance(v, tuple) and hasattr(s.default_value, '__len__') and len(v) != len(s.default_value):
                    v = (*v, 1)[:len(s.default_value)]
                s.default_value = v
        return n

    def math(self, op, a, b=0.0):
        return self('Math', {0: a, 1: b}, operation=op).outputs[0]

    def times(self, c, f):
        return self('VectorMath', {0: c, 1: f}, operation='MULTIPLY').outputs[0]

    def rng(self, v, a, b, c, d):
        return self('MapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': c, 'To Max': d}).outputs[0]

    def noise(self, scale, detail=3, at='Object', stretch=None):
        p = self('TexCoord').outputs[at]
        if stretch:
            p = self.times(p, stretch)
        return self('TexNoise', {'Vector': p, 'Scale': scale, 'Detail': detail}).outputs['Fac']

    def ramp(self, f, stops, mode='LINEAR'):
        r = self('ValToRGB', {0: f})
        e = r.color_ramp
        e.interpolation = mode
        while len(e.elements) < len(stops):
            e.elements.new(.5)
        for el, (at, c) in zip(e.elements, stops):
            el.position, el.color = at, (*(srgb(c) if isinstance(c, str) else c), 1)
        return r.outputs[0]

    def done(self, shader, disp=None):
        self('OutputMaterial', {'Surface': shader})
        return self.m


def hue_shift(g, color, amount=.10):
    """No two things have quite the same colour."""
    r = g('ObjectInfo').outputs['Random']
    return g('HueSaturation', {'Color': color, 'Hue': .5, 'Saturation': g.rng(r, 0, 1, 1 - amount, 1 + amount), 'Value': g.rng(g.math('FRACT', g.math('MULTIPLY', r, 7.3)), 0, 1, 1 - amount, 1 + amount * .6)}).outputs[0]


LINE = {}


def lined(g, color):
    """The lines of the big pitch run over everything, as if somebody had drawn them from above."""
    if 'pic' not in LINE:
        return color
    x0, x1, y0, y1 = LINE['box']
    s = g('SeparateXYZ', {0: g('NewGeometry').outputs['Position']})
    uv = g('CombineXYZ', {0: g.rng(s.outputs[0], x0, x1, 0, 1), 1: g.rng(s.outputs[1], y0, y1, 0, 1)}).outputs[0]
    t = g('TexImage', {'Vector': uv}, image=LINE['pic'], extension='CLIP')
    return g('Mix', {0: t.outputs[0], 6: color, 7: (*srgb('#fbf8ee'), 1)}, data_type='RGBA').outputs[2]


def worn(g, color, wear=.16, scale=1.3, rough=.72, bump=.0, spec=.25, **more):
    n = g.noise(scale, 5)
    tint = g.times(lined(g, color) if more.pop('line', False) else color, g.rng(n, .3, .7, 1 - wear, 1 + wear * .35))
    inp = {'Base Color': tint, 'Roughness': rough, 'Specular IOR Level': spec, **more}
    if bump:
        inp['Normal'] = g('Bump', {'Height': g.noise(scale * 5, 3), 'Distance': bump, 'Strength': .8}).outputs[0]
    return g.done(g('BsdfPrincipled', inp).outputs[0])


def mat(name):
    if name in MATS:
        return MATS[name]
    g = G(name)
    if name == 'wall':           # every house brings its own plaster colour
        c = g('ObjectInfo').outputs['Color']
        z = g('SeparateXYZ', {0: g('TexCoord').outputs['Object']}).outputs[2]
        damp = g.rng(z, 0, 1.2, .74, 1)
        streak = g.rng(g.noise(1, 4, stretch=(2.2, 2.2, .25)), .3, .7, .84, 1.06)
        m = worn(g, g.times(g.times(c, damp), streak), .12, .8, .85, .03, line=True)
    elif name == 'brickwall':
        c = g('ObjectInfo').outputs['Color']
        p = g('TexCoord').outputs['Object']
        s = g('SeparateXYZ', {0: p})
        uv = g('CombineXYZ', {0: g.math('ADD', s.outputs[0], s.outputs[1]), 1: s.outputs[2]}).outputs[0]
        b = g('TexBrick', {'Vector': uv, 'Color1': (1, 1, 1, 1), 'Color2': (.72, .68, .68, 1), 'Mortar': (1.25, 1.2, 1.1, 1), 'Scale': 1, 'Mortar Size': .025, 'Brick Width': .55, 'Row Height': .2})
        m = worn(g, g.times(c, b.outputs[0]), .2, .7, .85, line=True)
    elif name == 'roof':
        r = g('ObjectInfo').outputs['Random']
        c = g.ramp(r, [(0, '#8f4b39'), (.13, '#9d5b44'), (.25, '#56616b'), (.35, '#834536'), (.46, '#a5684c'), (.56, '#4f646a'), (.64, '#7b5042'), (.74, '#626b75'), (.82, '#935140'), (.91, '#7f6a50'), (.96, '#566a66')], 'CONSTANT')
        s = g('SeparateXYZ', {0: g('TexCoord').outputs['Object']})
        cell = g('TexVoronoi', {'Vector': g('TexCoord').outputs['Object'], 'Scale': 2.1}).outputs['Color']
        tile = g.rng(g('SeparateColor', {0: cell}).outputs[0], 0, 1, .76, 1.16)
        rib = g('Bump', {'Height': g.math('SINE', g.math('MULTIPLY', g.math('ADD', s.outputs[0], s.outputs[1]), 15)), 'Distance': .05, 'Strength': .7}).outputs[0]
        m = worn(g, g.times(c, tile), .24, .6, .72, 0, .3, Normal=rib, line=True)
    elif name == 'glass':
        m = g.done(g('BsdfPrincipled', {'Base Color': (*srgb('#33505f'), 1), 'Roughness': .12, 'Specular IOR Level': .9}).outputs[0])
    elif name == 'lit':          # somebody is at home
        r = g('ObjectInfo').outputs['Random']
        c = g.ramp(r, [(0, '#ffb44e'), (.5, '#ffd27a'), (1, '#ff9d45')])
        m = g.done(g('Emission', {'Color': c, 'Strength': 1.7}).outputs[0])
    elif name == 'bulb':
        m = g.done(g('Emission', {'Color': (*srgb('#ffd08a'), 1), 'Strength': 14}).outputs[0])
    elif name == 'flood':
        m = g.done(g('Emission', {'Color': (*srgb('#fff3da'), 1), 'Strength': 16}).outputs[0])
    elif name == 'leaf':
        r = g('ObjectInfo').outputs['Random']
        c = g.ramp(r, [(0, '#4b7540'), (.25, '#648a45'), (.5, '#3d6a3f'), (.72, '#7d9650'), (1, '#356247')])
        m = worn(g, c, .34, 2.4, .85, .06, .15, line=True)
    elif name == 'bloom':
        r = g('ObjectInfo').outputs['Random']
        c = g.ramp(r, [(0, '#f2a9bd'), (.4, '#f8d3da'), (.7, '#ef92ae'), (1, '#fbeee6')])
        m = worn(g, c, .22, 2.6, .85, .06, .15, line=True)
    elif name == 'car':
        r = g('ObjectInfo').outputs['Random']
        c = g.ramp(r, [(0, '#d8452f'), (.14, '#efe6d2'), (.28, '#2f7f8c'), (.42, '#e9b13c'), (.56, '#39424c'), (.68, '#6fa3b8'), (.80, '#7f9a4f'), (.90, '#b9c3c4'), (1, '#8a2f3d')], 'CONSTANT')
        m = worn(g, c, .06, 2, .32, 0, .6, line=True, **{'Coat Weight': .5})
    elif name == 'cloth':
        m = worn(g, g('ObjectInfo').outputs['Color'], .12, 3, .9)
    elif name == 'cloud':
        d = g('BsdfDiffuse', {'Color': (.93, .90, .88, 1)}).outputs[0]
        t = g('BsdfTranslucent', {'Color': (1, .86, .76, 1)}).outputs[0]
        m = g.done(g('MixShader', {0: .42, 1: d, 2: t}).outputs[0])
    elif name == 'metal':
        m = worn(g, (*srgb('#8a949a'), 1), .2, 3, .45, 0, .5, Metallic=.6)
    elif name == 'net':
        w = g.noise(1)
        m = g.done(g('MixShader', {0: .30, 1: g('BsdfTransparent').outputs[0], 2: g('BsdfDiffuse', {'Color': (.95, .95, .9, 1)}).outputs[0]}).outputs[0])
    elif name.startswith('!'):   # glossy enamel
        m = worn(g, (*srgb(name[1:]), 1), .06, .6, .22, 0, .6, **{'Coat Weight': .6})
    elif name.startswith('*'):   # glowing a little by itself, for the one colour that leads
        c = (*srgb(name[1:]), 1)
        m = g.done(g('BsdfPrincipled', {'Base Color': c, 'Roughness': .6, 'Emission Color': c, 'Emission Strength': .22}).outputs[0])
    else:
        m = worn(g, hue_shift(g, (*srgb(name), 1), .07), .2, 1.6, .75, .0)
    MATS[name] = m
    return m


# ------------------------------------------------------------------ meshes
class M:
    """Collects faces; `at` moves and turns what follows."""

    def __init__(self, name):
        self.name, self.v, self.f, self.s, self.names, self.smooth = name, [], [], [], [], []
        self.T = mathutils.Matrix.Identity(4)
        self.stack = []

    def push(self, x=0, y=0, z=0, a=0, s=1, rx=0, ry=0):
        self.stack.append(self.T.copy())
        self.T = self.T @ mathutils.Matrix.Translation((x, y, z)) @ mathutils.Matrix.Rotation(a, 4, 'Z') @ mathutils.Matrix.Rotation(ry, 4, 'Y') @ mathutils.Matrix.Rotation(rx, 4, 'X') @ mathutils.Matrix.Scale(s, 4)
        return self

    def pop(self):
        self.T = self.stack.pop()
        return self

    def slot(self, m):
        if m not in self.names:
            self.names.append(m)
        return self.names.index(m)

    def add(self, pts, faces, m, smooth=False):
        o, k = len(self.v), self.slot(m)
        self.v += [tuple(self.T @ V(p)) for p in pts]
        self.f += [tuple(i + o for i in f) for f in faces]
        self.s += [k] * len(faces)
        self.smooth += [smooth] * len(faces)
        return self

    def face(self, pts, m):
        return self.add(pts, [tuple(range(len(pts)))], m)

    def box(self, x, y, z, w, d, h, m, c=0.0):
        """Centre in x and y, bottom in z. `c` takes the edges off, as a thumb would."""
        X, Y = w / 2, d / 2
        if not c:
            p = [(x + sx * X, y + sy * Y, z + (h if k else 0)) for k in (0, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            return self.add(p, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)
        c = min(c, X * .45, Y * .45, h * .45)
        ring = lambda ix, iy, zz: [(x + sx * (X - ix if a == 0 else X - iy), y + sy * (Y - iy if a == 0 else Y - ix), zz) for sx, sy, a in ((-1, -1, 1), (-1, -1, 0), (1, -1, 0), (1, -1, 1), (1, 1, 1), (1, 1, 0), (-1, 1, 0), (-1, 1, 1))]
        r0, r1, r2, r3 = ring(c, 0, z + c), ring(c, 0, z + h - c), None, None
        bottom = [(x + sx * (X - c), y + sy * (Y - c), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        top = [(a, b, z + h) for a, b, _ in bottom]
        p = r0 + r1 + bottom + top
        f = [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8)] + [(19, 18, 17, 16), (20, 21, 22, 23)]
        for lo, base, flip in ((0, 16, True), (8, 20, False)):
            for k in range(4):
                a, b, nx = lo + 2 * k, lo + 2 * k + 1, lo + (2 * k + 2) % 8
                tri, side = (a, b, base + k), (b, nx, base + (k + 1) % 4, base + k)
                f += [tuple(reversed(tri)), tuple(reversed(side))] if flip else [tri, side]
        return self.add(p, f, m)

    def prism(self, pts, axis, a, b, m, c=None):
        """A flat outline pulled along an axis: 'y' takes (x, z), 'z' takes (x, y), 'x' takes (y, z)."""
        put = {'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (p[0], p[1], t), 'x': lambda p, t: (t, p[0], p[1])}[axis]
        n = len(pts)
        p = [put(q, a) for q in pts] + [put(q, b) for q in pts]
        return self.add(p, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], m)

    def cyl(self, x, y, z, r, h, m, n=12, r2=None, smooth=True):
        r2 = r if r2 is None else r2
        ang = [2 * math.pi * i / n for i in range(n)]
        p = [(x + r * math.cos(a), y + r * math.sin(a), z) for a in ang] + [(x + r2 * math.cos(a), y + r2 * math.sin(a), z + h) for a in ang]
        self.add(p, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], m, smooth)
        return self.add(p, [tuple(reversed(range(n))), tuple(range(n, 2 * n))], m)

    def rod(self, p, q, r, m, n=4):
        p, q = V(p), V(q)
        d = q - p
        if d.length < 1e-5:
            return self
        a = d.orthogonal().normalized()
        b = d.cross(a).normalized()
        ring = [a * math.cos(2 * math.pi * i / n + .785) * r + b * math.sin(2 * math.pi * i / n + .785) * r for i in range(n)]
        return self.add([p + o for o in ring] + [q + o for o in ring], [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [tuple(reversed(range(n))), tuple(range(n, 2 * n))], m, n > 5)

    def ball(self, x, y, z, r, m, sub=2, squash=1.0, rough=0.0, rng=random):
        v, f = ico(sub)
        seed = rng.random() * 50
        pts = []
        for p in v:
            k = 1 + (rough * mathutils.noise.noise(V(p) * 2.1 + V((seed, 0, 0))) if rough else 0)
            pts.append((x + p[0] * r * k, y + p[1] * r * k, z + p[2] * r * k * squash))
        return self.add(pts, f, m, True)

    def mesh(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.v, [], self.f)
        for n in self.names:
            me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', self.s)
        me.polygons.foreach_set('use_smooth', self.smooth)
        me.update()
        return me


ICO = {}


def ico(sub):
    if sub not in ICO:
        import bmesh
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1)
        b.verts.ensure_lookup_table()
        ICO[sub] = ([tuple(v.co) for v in b.verts], [tuple(v.index for v in f.verts) for f in b.faces])
        b.free()
    return ICO[sub]


COUNT = {}


def put(me, x, y, a=0, s=1, z=0, color=None, kind='thing', lean=True, sz=None):
    o = bpy.data.objects.new(me.name, me)
    n = tilt(x, y)
    turn = V((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4() if lean else mathutils.Matrix.Identity(4)
    o.matrix_world = mathutils.Matrix.Translation(bend(x, y, z)) @ turn @ mathutils.Matrix.Rotation(a, 4, 'Z') @ mathutils.Matrix.Diagonal((s, s, sz or s, 1))
    if color:
        o.color = (*(srgb(color) if isinstance(color, str) else color), 1)
    bpy.context.scene.collection.objects.link(o)
    COUNT[kind] = COUNT.get(kind, 0) + 1
    return o


def put_bent(m, kind='long'):
    """For long things: every corner is carried onto the ball by itself."""
    m.v = [tuple(bend(*p)) for p in m.v]
    o = bpy.data.objects.new(m.name, m.mesh())
    bpy.context.scene.collection.objects.link(o)
    COUNT[kind] = COUNT.get(kind, 0) + 1
    return o
