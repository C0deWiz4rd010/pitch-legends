# The people: pictures of the game's own men, standing upright in the town and throwing shadows.
MEN = json.load(open(os.path.join(HERE, 'men', 'info.json')))
CUT = {}


def cut(name):
    if name in CUT:
        return CUT[name]
    i = MEN[name]
    w, h = i['size']
    k = 1 / i['metre'] / 1.85                # one metre of picture; the man is 1.85 high
    up = 1 / math.cos(.60)
    fx, fy = i['foot']
    me = bpy.data.meshes.new('man ' + name)
    x0, x1, z0, z1 = -fx * w * k, (1 - fx) * w * k, -(1 - fy) * h * k * up, fy * h * k * up
    me.from_pydata([(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='uv')
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = c
    g = G('man ' + name)
    t = g('TexImage', {'Vector': g('UVMap').outputs[0]}, image=bpy.data.images.load(os.path.join(HERE, 'men', name + '.png')), extension='CLIP')
    face = V((-.62, -.66, .42)).normalized()   # lit as a round thing would be, half from the sun, half from the viewer
    lit = g('BsdfDiffuse', {'Color': t.outputs[0], 'Normal': g('CombineXYZ', {0: face.x, 1: face.y, 2: face.z}).outputs[0]}).outputs[0]
    glow = g('Emission', {'Color': t.outputs[0], 'Strength': .12}).outputs[0]
    me.materials.append(g.done(g('MixShader', {0: t.outputs[1], 1: g('BsdfTransparent').outputs[0], 2: g('AddShader', {0: lit, 1: glow}).outputs[0]}).outputs[0]))
    CUT[name] = me
    return me


SHADE = None


def contact(x, y, r, z):
    """Where a boot stands it is dark."""
    global SHADE
    if SHADE is None:
        g = G('contact')
        p = g('TexCoord').outputs['Object']
        d = g('VectorMath', {0: p}, operation='LENGTH').outputs['Value']
        SHADE = bpy.data.meshes.new('contact')
        SHADE.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
        SHADE.materials.append(g.done(g('MixShader', {0: g.rng(d, .15, 1, .62, 0), 1: g('BsdfTransparent').outputs[0], 2: g('BsdfDiffuse', {'Color': (.02, .015, .03, 1)}).outputs[0]}).outputs[0]))
    o = bpy.data.objects.new('contact', SHADE)
    o.matrix_world = mathutils.Matrix.Translation(bend(x, y, z + .10)) @ V((0, 0, 1)).rotation_difference(tilt(x, y)).to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((r, r * .62, 1, 1))
    bpy.context.scene.collection.objects.link(o)


def man(name, x, y, size=3.3, z=0.0, kind='man'):
    if size > 4 and (VIEW == 'nah' or size > 12):
        contact(x, y, size * .27, z if z < 3 else z)
    o = bpy.data.objects.new(name, cut(name))
    at = bend(x, y, z + .02)
    o.matrix_world = mathutils.Matrix.Translation(at) @ mathutils.Matrix.Rotation(math.atan2(EYE.x - at.x, at.y - EYE.y), 4, 'Z') @ mathutils.Matrix.Scale(size, 4)
    bpy.context.scene.collection.objects.link(o)
    COUNT[kind] = COUNT.get(kind, 0) + 1


TOWN = [n for n in MEN if n.startswith('t-')]
# your team on its way, larger than life, because it is your story
for name, x, y in (('h-striker', -7.5, -11.5), ('h-captain', 3.4, -13.5), ('h-joker', 13.4, -17.0), ('h-veteran', -5.0, -23.0), ('h-newcomer', 7.6, -26.0)):
    man(name, x, y, 16.5 if name != 'h-captain' else 18)
spot('team', 4, -16, 0)
if VIEW == 'nah':
    for name, x, y in (('h-striker', 66.0, 109.8), ('h-captain', 60.5, 108.6), ('h-joker', 55.4, 106.6), ('h-veteran', 70.4, 107.6), ('h-newcomer', 64.6, 105.4)):
        man(name, x, y, 5.4)
# the rival fills his goal
man('h-rival', 90, 12.5, 31)
spot('falk', 90, 12.5, 31)
# everybody keeps his distance from the kick-off: nine metres fifteen, that is the rule
for i in range(104):
    t, far = R.uniform(0, TAU), RING + R.uniform(1.6, 4.6)
    x, y = KICK[0] + math.cos(t) * far, KICK[1] + math.sin(t) * far
    if not on_way(x, y, 3.4) and not (x < -14 and y > -14):
        man(R.choice([f'hafen-{k}' for k in (5, 8, 9, 6, 5, 9)] + TOWN), x, y, 3.5)
for (x, y), i in zip(DESKS, range(99)):
    if i % 7 != 5:
        man(f'exam-{i % 6}', x, y + 1.5, 3.5)
man('t-11', 58, -63, 3.6)
# matches
def team(names, cx, cy, w, d, a, n, size=3.3, z=0.0):
    for i in range(n):
        u, v = R.uniform(-.44, .44) * w, R.uniform(-.42, .42) * d
        man(names[i % len(names)], cx + u * math.cos(a) - v * math.sin(a), cy + u * math.sin(a) + v * math.cos(a), size, z)


team([f'hafen-{i}' for i in (0, 1, 3, 4, 7, 2, 6)], *HOME, 28, 17, 0, 12)
team([f'leucht-{i}' for i in range(10)], 45, 119, 28, 17, .1, 13, 4.8)
team([f'nord-{i}' for i in (0, 1, 2, 3, 7)], 111, 24, 12, 9, 0, 7, 3.4, 7.6)
team(['t-0', 't-8', 'nord-2', 'hafen-1', 't-13', 'nord-7', 't-26', 'hafen-0'], -79, 48, 21, 14, 0, 10, 5.4)
for i in range(46):
    x, y = -76 + R.uniform(0, 54), -36 + R.uniform(-7, 6)
    if True:
        man(R.choice([f'hafen-{k}' for k in (5, 8, 9, 6)] + TOWN[:12]), x, y, 3.4)
for i in range(16):
    man(R.choice(['leucht-5', 'leucht-8', 'leucht-9'] + TOWN[:6]), 38 + R.uniform(0, 15), 131 + R.uniform(-.5, 2.4), 3.5, 1.2)
for i in range(18):
    man(R.choice(['hafen-5', 'hafen-9', 'hafen-8'] + TOWN[:6]), 14 + R.uniform(0, 18), HOME[1] + 10.4 + R.uniform(.4, 2.6), 3.3, 1.0)
for i in range(12):
    man(R.choice(['nord-8', 'nord-9', 'nord-5'] + TOWN[:4]), 84 + R.uniform(0, 32), 8 + R.uniform(-2, 1.5), 3.3)
# on the headland: anglers on the rocks, somebody up on the gallery of the lighthouse
for n_, x, y, z in (('t-6', 19.5, 110.2, 0), ('t-12', 15.5, 130, 0), ('t-34', 22, 136, 0), ('leucht-9', 26.5, 123.9, 30.6), ('t-25', 67.5, 118.6, 0), ('t-20', 64, 118.4, 0), ('t-2', 70, 117.6, 0), ('t-8', 73, 116, 0), ('t-29', 57.8, 109.5, 0)):
    man(n_, x, y, 4.3 if z == 0 else 4.0, z)
# market, quay, pavements
for i in range(70):
    man(R.choice(TOWN), 51 + R.uniform(-15, 15), -4 + R.uniform(-8.5, 8.5), 3.3)
for i in range(80):
    man(R.choice(TOWN), R.uniform(-54, 56), R.uniform(19, 29.5), 3.3)
for i in range(16):
    man(R.choice(TOWN), R.uniform(70, 86), R.uniform(112, 120), 3.5 if VIEW != 'nah' else 4.0)
if VIEW == 'nah':       # the quay below the school is not empty on a Saturday
    for i in range(11):
        x, y = R.uniform(60.5, 69), R.uniform(85, 97)
        if not on_way(x, y, 3.2) and inside(x - 1, y):
            man(R.choice(TOWN + ['leucht-5', 'leucht-9', 'hafen-5', 'hafen-9']), x, y, 4.3)
    for x, y, a in ((62.6, 99, .4), (63.4, 93, 1.5), (63.4, 89.5, 1.5)):
        put(BENCH, x, y, a, 1.3, kind='street thing')
for name, line in LINES.items():
    half = STREETS[name][0] / 2
    for i in range(2, len(line) - 2):
        if visible(*line[i], 30) and R.random() < .46:
            d = line[i + 1] - line[i - 1]
            n = np.array([-d[1], d[0]]) / np.linalg.norm(d) * R.choice([-1, 1]) * (half + R.uniform(.5, 1.6) if R.random() < .85 else R.uniform(0, half))
            if not on_way(*(line[i] + n), 3.2):
                man(R.choice(TOWN), *(line[i] + n), R.uniform(3.1, 3.5))
for i in range(12):
    man(R.choice(TOWN), R.uniform(-91, -66), R.uniform(65, 86), 3.5)
for i in range(18):
    man(R.choice(TOWN + ['hafen-0', 'leucht-1', 'nord-2']), 90 + R.uniform(-7, 7), -57 + R.uniform(-4, 4), 3.4)
if VIEW == 'haupt':
    at = before_eye(1816, 156, 170)
    o = bpy.data.objects.new('aeronaut', cut('hafen-9'))
    o.matrix_world = mathutils.Matrix.Translation(at + V((0, 0, .9))) @ mathutils.Matrix.Rotation(math.atan2(EYE.x - at.x, at.y - EYE.y), 4, 'Z') @ mathutils.Matrix.Scale(3.3, 4)
    bpy.context.scene.collection.objects.link(o)
print('folk', round(time.time() - T0))
