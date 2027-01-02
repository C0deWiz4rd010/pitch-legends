# The places one looks for: three schools, lighthouse, yard, church, markets, ways. Runs inside city.py.
SIGNS, SPOTS = {}, {}


def spot(name, x, y, z=0):
    u, v, k = seen(x, y, z)
    SPOTS[name] = [round(u, 1), round(v, 1), round(k, 3)]


def to_eye(p):
    d = EYE - p
    return d.to_track_quat('Z', 'Y').to_matrix().to_4x4()


def sign(name, x, y, z, wide, high, color, edge='#f4eee0', posts=2, roll=0.0):
    """An enamel plate on posts that looks at whoever plays. `wide` and `high` are pixels in the picture."""
    u, v, k = seen(x, y, z)
    w, h = wide / k, high / k
    m = M('sign ' + name)
    m.box(0, 0, -.25, w, h, .32, edge, .14)
    m.box(0, 0, -.14, w - 7 / k, h - 7 / k, .26, color, .12)
    for sx in (-1, 1):
        for sy in ((-1, 1) if high > 40 else (0,)):
            m.ball(sx * (w / 2 - 7 / k), sy * (h / 2 - 7 / k), .12, 1.7 / k, '#e9e2d0', 1)
    o = bpy.data.objects.new(m.name, m.mesh())
    at = bend(x, y, z)
    o.matrix_world = mathutils.Matrix.Translation(at) @ CAM.matrix_world.to_3x3().to_4x4() @ mathutils.Matrix.Rotation(roll, 4, 'Z')
    bpy.context.scene.collection.objects.link(o)
    p = M('posts ' + name)
    for s in ((-1, 1) if posts == 2 else (0,) if posts else ()):
        q = s * w * .36
        p.rod((x + q, y + 1.1 + h * .1, 0), (x + q, y + 1.1 + h * .1, z - h * .2), .2, '#e9e2d0', 8)
        p.cyl(x + q, y + 1.1, 0, .34, .4, '#8d8a80', 8)
    if posts:
        put_bent(p, 'sign')
    SIGNS[name] = [round(u, 1), round(v, 1), wide, high, round(math.degrees(-roll), 2)]


def block(m, x, y, w, d, n, skin, cols, lit=.35, H=2.9, trim='#efe6d2', deep=None, seed=3):
    """A plain storey building with windows all round."""
    r = random.Random(seed)
    m.box(x, y, 0, w + .3, d + .3, .7, '#8f8578', .05)
    m.box(x, y, .2, w, d, n * H + .1, skin, .1)
    for side, (span, off, a) in enumerate(((w, d / 2, 0), (d, w / 2, math.pi / 2), (w, d / 2, math.pi), (d, w / 2, -math.pi / 2))):
        c = max(1, round(cols * span / w))
        m.push(x, y, 0, a)
        for level in range(n):
            if level:
                m.box(0, -off - .02, level * H + .06, span + .1, .2, .18, trim)
            for i in range(c):
                T.window(m, -span / 2 + (i + .5) * span / c, level * H + 1.0, min(1.5, span / c * .62), 1.55, r, -off, 0, 'lit' if r.random() < lit else 'glass', trim)
        m.pop()
    return n * H + .3


def gable(m, x, y, w, d, h, rise, mt, skin, over=.5, along='x'):
    m.push(x, y, 0, 0 if along == 'x' else math.pi / 2)
    if along != 'x':
        w, d = d, w
    m.prism([(-d / 2, h), (d / 2, h), (0, h + rise)], 'x', -w / 2, w / 2, skin)
    r = random.Random(5)
    for s in (-1, 1):
        T.courses(m, -w / 2 - .3, w / 2 + .3, s * (d / 2 + over), h - over * rise / (d / 2), 0, h + rise, 10, r, mt)
    m.box(0, 0, h + rise - .02, w + .6, .5, .26, mt, .08)
    m.pop()


def clock(m, x, y, z, r, a=0):
    m.push(x, y, z, a, 1, math.pi / 2)
    m.cyl(0, 0, 0, r, .18, '#26343a', 24)
    m.cyl(0, 0, .05, r * .88, .18, '*#fff3d2', 24)
    for i in range(12):
        m.push(0, 0, .2, i * TAU / 12)
        m.box(0, r * .72, 0, r * .07, r * .16, .06, '#26343a')
        m.pop()
    for t, l in ((TAU * .25, r * .5), (0, r * .7)):
        m.push(0, 0, .22, -t)
        m.box(0, l / 2, 0, r * .10, l, .06, '#26343a')
        m.pop()
    m.pop()


BLUE, WHITE, LIME = '#2f78c9', '#f4eee0', '#c8fc67'


def werkschule():
    """Your school: an old shipwright's works with a saw-tooth roof in blue."""
    m = M('Werkschule')
    h = block(m, -14, 5, 19, 10, 3, 'brickwall', 8, .5)
    gable(m, -14, 5, 19, 10, h, 4.4, '#3a7fce', 'brickwall')
    for x in (-19, -14, -9):
        m.box(x, 1.6, h + .3, 2.2, 2.6, 2.0, WHITE, .08)
        m.box(x, .2, h + .7, 1.4, .25, 1.2, 'lit')
        m.prism([(x - 1.5, h + 2.2), (x + 1.5, h + 2.2), (x, h + 3.5)], 'y', .1, 4, '#3a7fce')
    # clock tower
    m.box(-3, 2.6, 0, 5.4, 5.4, 15.5, 'brickwall', .14)
    for z in (4.2, 8.4, 12.2):
        m.box(-3, 2.6, z, 5.8, 5.8, .3, WHITE, .06)
    m.box(-3, -.16, .1, 2.6, .5, 3.3, WHITE, .06)
    m.box(-3, -.3, .1, 2.0, .5, 2.8, '#24528f', .05)
    m.box(-3, -.9, 0, 3.6, 1.8, .35, '#cbbda2', .06)
    for a in range(4):
        ca = a * math.pi / 2
        clock(m, -3 + 2.75 * math.sin(ca), 2.6 - 2.75 * math.cos(ca), 13.9, 1.55, ca)
    m.box(-3, 2.6, 15.5, 6.2, 6.2, .4, WHITE, .08)
    m.cyl(-3, 2.6, 15.9, 4.3, 5.4, '#3a7fce', 4, .1, False)
    m.ball(-3, 2.6, 21.5, .5, '#e6b84a', 2)
    # workshop hall, saw teeth of glass and blue sheet
    m.box(13, 4, .2, 24, 13, 5.2, 'brickwall', .1)
    for i in range(5):
        x = 1 + i * 4.8
        m.prism([(x, 5.4), (x + 4.8, 5.4), (x + .5, 8.6)], 'y', -2.5, 10.5, '#3a7fce')
        m.add([(x - .02, -2.3, 5.5), (x + .46, -2.3, 8.4), (x + .46, 10.3, 8.4), (x - .02, 10.3, 5.5)], [(0, 1, 2, 3)], 'lit')
        for k in range(7):
            m.rod((x - .04, -2.3 + k * 2.1, 5.5), (x + .44, -2.3 + k * 2.1, 8.45), .09, WHITE)
    for i in range(4):
        x = 4 + i * 5.7
        m.box(x, -2.55, .2, 3.9, .3, 4.1, WHITE, .05)
        m.box(x, -2.66, .2, 3.4, .3, 3.7, '#24528f' if i != 1 else 'lit', .03)
        for k in range(4):
            m.box(x, -2.84, .7 + k * .9, 3.3, .08, .08, '#173a72')
    # the chimney in club stripes
    for i in range(7):
        m.cyl(22, 12, i * 3.2, 1.55 - i * .11, 3.2, BLUE if i % 2 else WHITE, 16, 1.44 - i * .11)
    m.cyl(22, 12, 22.4, 1.0, .5, '#26343a', 16)
    # an anchor in front and a boat on trestles, they are building it since 1974
    m.push(7, -11, 0, .25)
    for x in (-3, 2.6):
        m.box(x, 0, 0, .5, 2.6, 1, '#8a5d3c')
    T.hull(m, 9, 3, 1.5, '#b98a55', '#d9a86a', '#8a5d3c', .35, 1.1)
    m.pop()
    m.push(-16, -9.5, 0, 0, 1.25)
    m.rod((0, 0, .2), (0, 0, 4), .2, '#26343a', 6)
    m.rod((-1.1, 0, 3.4), (1.1, 0, 3.4), .16, '#26343a', 6)
    for i in range(8):
        a, b = -math.pi + i * math.pi / 8, -math.pi + (i + 1) * math.pi / 8
        m.rod((1.9 * math.cos(a), 0, 1.9 + 1.7 * math.sin(a)), (1.9 * math.cos(b), 0, 1.9 + 1.7 * math.sin(b)), .2, '#26343a', 6)
    m.pop()
    put(m.mesh(), *SCHOOL, 0, 1.16, color='#a5563f', kind='school')
    fl = T.flag(BLUE, WHITE, 9).mesh()
    for x in (-76, -72):
        put(fl, x, -33, .1, kind='flag')
    spot('school', -52, -12, 23)


werkschule()
# its pitch
for s in (-1, 1):
    put(GOAL, HOME[0] + s * 14, HOME[1], math.pi / 2 if s < 0 else -math.pi / 2, .95, kind='goal')
put(T.stand(20, BLUE).mesh(), 23, HOME[1] + 10.6, 0, kind='stand')
for x, y, a in ((7.3, -43.8, .4), (38.5, -43.8, -.4)):
    put(MAST, x, y, -a, .82, kind='floodlight')


def fence(points, h=2.0, color='#4b6a70', gap=2.0, mesh=True):
    m = M('fence')
    for a, b in zip(points[:-1], points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        n = max(1, int(np.linalg.norm(b - a) / gap))
        for i in range(n + 1):
            p = a + (b - a) * i / n
            m.rod((*p, 0), (*p, h), .07, color)
            if i < n:
                q = a + (b - a) * (i + 1) / n
                for z in (h, h * .5, .2):
                    m.rod((*p, z), (*q, z), .035, color)
                if mesh:
                    for k in range(3):
                        t = (k + .5) / 3
                        m.rod((*(p + (q - p) * t), .1), (*(p + (q - p) * t), h), .016, color)
    return m


put_bent(fence([(8, -65), (39, -65), (39, -43.5)], 1.3, '#f4eee0', 2.2, False), 'fence')


def library():
    m = M('library')
    h = block(m, 0, 0, 25, 9, 2, 'wall', 9, .8, 3.6)
    gable(m, 0, 0, 25, 9, h, 3.4, '#4f7a6a', 'wall')
    for i in range(6):
        m.cyl(-4.5 + i * 1.8, -6, .5, .38, 6.0, WHITE, 12, .32)
    m.box(0, -5.6, 0, 12, 3.2, .5, '#cbbda2', .06)
    m.box(0, -6.6, -.2, 13, 3.2, .4, '#cbbda2', .06)
    m.box(0, -5.4, 6.4, 11.4, 2.6, .5, WHITE, .06)
    m.prism([(-6, 6.9), (6, 6.9), (0, 9.4)], 'y', -6.7, -3.6, WHITE)
    clock(m, 0, -6.72, 7.9, .8)
    # books lie on the roof as big as boats: whoever built this meant it
    for i, (c, a) in enumerate((('#c9402f', .1), ('#e6b84a', -.16), ('#2f78c9', .22))):
        m.push(8.4, -.4, h + 2.6 + i * .95, a)
        m.box(0, 0, 0, 5.4, 3.8, .9, c, .07)
        m.box(.12, -.1, .14, 5.3, 3.8, .62, '#f6f1e4', .03)
        m.pop()
    put(m.mesh(), 60.5, -33, color='#e8d3a8', kind='landmark')


library()


def desks():
    """Exam week: the hall was too small, so they write outside. In rows, with half a field between the men."""
    d = M('desk')
    d.box(0, 0, .95, 1.9, 1.1, .12, '#c08a52', .03)
    for x in (-.8, .8):
        for y in (-.4, .4):
            d.rod((x, y, 0), (x, y, .95), .05, '#39464b')
    d.box(-.1, 0, 1.07, .75, .95, .03, '#fbf8ee')
    d.box(0, .95, .55, 1.0, .9, .1, '#c08a52', .03)
    for x in (-.4, .4):
        d.rod((x, .9, 0), (x, .9, .55), .05, '#39464b')
        d.rod((x, 1.35, .6), (x, 1.35, 1.5), .05, '#39464b')
    d.box(0, 1.38, 1.15, 1.0, .08, .45, '#c08a52')
    return d.mesh()


DESK = desks()
DESKS = [(50.5 + i * 4.3, -46.5 - k * 4.4) for k in range(4) for i in range(6)]
for x, y in DESKS:
    put(DESK, x, y, 0, 1.15, kind='desk')


def church():
    m = M('church')
    m.box(3, 0, 0, 14, 8, 6.5, 'wall', .12)
    gable(m, 3, 0, 14, 8, 6.5, 5, '#4d7f78', 'wall')
    for i in range(4):
        for s in (-1, 1):
            m.push(-1.5 + i * 3, 0, 0, 0 if s < 0 else math.pi)
            m.box(0, -4.05, 1.8, 1.3, .3, 3.0, '#efe6d2', .05)
            m.box(0, -4.12, 2.0, .9, .3, 2.6, 'lit')
            m.pop()
    m.box(-6, 0, 0, 5.2, 5.2, 15, 'wall', .14)
    for z in (5, 10.2):
        m.box(-6, 0, z, 5.6, 5.6, .3, '#efe6d2', .05)
    m.box(-6, -2.6, .1, 1.8, .3, 3, '#6a3f2c', .05)
    for a in range(4):
        ca = a * math.pi / 2
        clock(m, -6 + 2.65 * math.sin(ca), -2.65 * math.cos(ca), 12.6, 1.25, ca)
    m.box(-6, 0, 15, 5.9, 5.9, .4, '#efe6d2', .06)
    m.cyl(-6, 0, 15.4, 3.9, 3.0, '#4d7f78', 8, 2.0, False)
    m.cyl(-6, 0, 18.4, 2.0, 7.6, '#4d7f78', 8, .06, False)
    m.ball(-6, 0, 26.1, .42, '#e6b84a', 2)
    # the weathercock is a striker
    m.rod((-6, 0, 26), (-6, 0, 28), .07, '#e6b84a')
    m.rod((-7.2, 0, 27.2), (-4.8, 0, 27.2), .09, '#e6b84a')
    m.ball(-4.4, 0, 27.2, .42, WHITE, 2)
    put(m.mesh(), 110, -47, .06, color='#f2e8d2', kind='landmark')


church()
# ---- the yard of your school is never empty
for i in range(12):
    put(BIKE, -76 + i * .8, -43, math.pi / 2 + .1, 1, kind='street thing')
for x in (-66, -44, -30):
    put(BENCH, x, -43.5, math.pi, 1, kind='street thing')
for x, y in ((-79, -36), (-79, -30), (-21, -43)):
    put(R.choice(BLOOMS + TREES), x, y, R.uniform(0, 6), .72, kind='tree')
def table():
    m = M('table tennis')
    m.box(0, 0, 1.1, 3.2, 1.7, .14, '!#2f6f5a', .03)
    m.box(0, 0, 1.24, .05, 1.8, .28, WHITE)
    m.box(0, 0, 1.25, 3.2, .05, .01, WHITE)
    for x in (-1, 1):
        m.box(x, 0, 0, .3, 1.2, 1.1, '#9b9488', .04)
    return m.mesh()
TABLE = table()
for x in (-65, -60):
    put(TABLE, x, -38.5, .1, 1, kind='street thing')
# ---- market on the square, fish on the quay
n = 0
for i in range(6):
    for k in range(3):
        if (i, k) in ((2, 1), (3, 1)):
            continue
        put(STALLS[n % 6], 39.5 + i * 4.8, -10.5 + k * 5.6, R.uniform(-.12, .12) + (math.pi if k == 2 else 0), .95, kind='stall')
        n += 1


def fountain():
    """Founder of the town: a boot. Nobody knows whose."""
    m = M('fountain')
    m.cyl(0, 0, 0, 2.7, .8, '#cbbda2', 24)
    m.cyl(0, 0, .62, 2.35, .2, '!#5fb0c4', 24)
    m.cyl(0, 0, 0, .9, 1.9, '#b3a68e', 12, .7)
    m.push(-.1, 0, 1.9, -.5)
    m.box(-.7, 0, .2, 1.1, 1.0, 2.0, '!#8a6a3a', .2)
    m.box(.15, 0, .2, 2.7, 1.05, .95, '!#8a6a3a', .25)
    for i in range(4):
        m.cyl(-.8 + i * .6, 0, 0, .14, .24, '!#8a6a3a', 6)
    m.pop()
    m.ball(1.5, .5, 2.6, .45, WHITE, 2)
    put(m.mesh(), 51.5, -4.5, kind='landmark')


fountain()
for i in range(11):
    x = -52 + i * 5.3
    if x > -6:
        put(STALLS[(i * 5 + 1) % 6], x, 21.6, R.uniform(-.08, .08), .9, kind='stall')
for i in range(26):
    x = R.uniform(-54, 54)
    put(R.choice(CRATES), x, 27.6 + R.uniform(-.7, .9), R.uniform(0, 3), kind='crates')
for i in range(9):
    put(LAMP, -54 + i * 13.5, 29.2, kind='lamp')


def pier():
    """Fish hall and harbour master on the finger pier."""
    m = M('pier')
    h = block(m, 0, 0, 7, 20, 1, 'wall', 2, .8, 4.2)
    gable(m, 0, 0, 7, 20, h, 3.2, '#b5482c', 'wall', .5, 'y')
    m.box(0, 13.5, 0, 4.4, 4.4, 8.4, WHITE, .1)
    m.box(0, 13.5, 6.0, 4.7, 4.7, 1.5, 'lit', .05)
    m.box(0, 13.5, 8.4, 5.4, 5.4, .4, '#b5482c', .1)
    m.cyl(0, 13.5, 8.8, .1, 5, WHITE, 6)
    put(m.mesh(), -12.5, 48, color='#8fb0b5', kind='landmark')


pier()


# ---- the cage at the yard
def cage():
    m = M('cage')
    w, d, h = 17.5, 12.5, 4.6
    c = '#2b3d44'
    for sx, sy, L, a in ((0, -d / 2, w, 0), (0, d / 2, w, 0), (-w / 2, 0, d, math.pi / 2), (w / 2, 0, d, math.pi / 2)):
        m.push(sx, sy, 0, a)
        for i in range(int(L / 2.5) + 1):
            m.rod((-L / 2 + i * L / int(L / 2.5), 0, 0), (-L / 2 + i * L / int(L / 2.5), 0, h), .10, c, 6)
        for z in (.1, h * .33, h * .66, h):
            m.rod((-L / 2, 0, z), (L / 2, 0, z), .07, c)
        for i in range(int(L / .5)):
            m.rod((-L / 2 + i * .5, 0, .1), (-L / 2 + i * .5, 0, h), .017, '#9fb0b4')
        for i in range(int(h / .5)):
            m.rod((-L / 2, 0, i * .5), (L / 2, 0, i * .5), .017, '#9fb0b4')
        m.box(0, 0, 0, L, .22, 1.0, ['#d8552f', '#2f8f96', '#e6b84a', '#7c4a86'][int(sx * 10 + sy) % 4], .03)
        m.pop()
    for s in (-1, 1):
        m.box(s * (w / 2 - .1), 0, 0, .3, 3.4, 2.3, '#1f2a2f', .04)
        m.box(s * (w / 2 - .22), 0, .1, .3, 3.0, 2.0, '#f4eee0')
    # lamps on strings across
    for k in (-1, 0, 1):
        for i in range(12):
            u = -w / 2 + (i + .5) * w / 12
            z = h + .9 - math.cos(u / w * 3) * .8
            m.ball(u, k * d * .36, z + .4, .17, 'bulb', 1)
    for s in (-1, 1):
        for k in (-1, 0, 1):
            m.rod((s * w / 2, k * d * .36, h), (s * w / 2, k * d * .36, h + 1.5), .06, c)
    put(m.mesh(), -79, 48, 0, 1.5, kind='cage')
    spot('cage', -79, 48, 5)


cage()
for i, (c, x, y, z, a) in enumerate((('#8f4436', -79, 61.5, 0, 0), ('#3d6474', -72.8, 61.5, 0, .04), ('#a07a3a', -76, 61.5, 2.55, -.05), ('#4a6b50', -85.6, 61.3, 0, .02))):
    put(T.container(c).mesh(), x, y, a, 1, z, kind='container')


# ---- the yard: a ship that is not finished
def yard():
    put(T.gantry().mesh(), -112, 77, 0, kind='crane')
    m = M('ship')
    T.hull(m, 42, 11, 6.5, '#8f4a38', '#a8b0ae', '#8a8f8c', .3, .8)
    for i in range(16):
        m.box(-19 + i * 2.5, 0, 0, .7, 9 if 2 < i < 13 else 5, 1.1, '#7a5a3c')
    m.box(-12, 0, 6.4, 9, 7.6, 4, '#dfd6c2', .2)
    m.box(-12, 0, 10.4, 7, 6.4, 2.2, '#dfd6c2', .2)
    for i in range(5):
        m.box(-15 + i * 1.7, -3.85, 7.6, 1, .2, 1.1, 'lit')
    for s in (-1, 1):
        for i in range(13):
            x = -17 + i * 2.6
            m.rod((x, s * 6.6, 0), (x, s * 6.6, 7.4), .08, '#d2a24a')
            if i < 12:
                for z in (2, 4, 6, 7.3):
                    m.rod((x, s * 6.6, z), (x + 2.6, s * 6.6, z), .05, '#d2a24a')
                m.box(x + 1.3, s * 6.2, 1.9 + (i % 2) * 2, 2.6, .9, .08, '#b98a55')
                m.rod((x, s * 6.6, (i % 3) * 2), (x + 2.6, s * 6.6, (i % 3) * 2 + 2), .04, '#d2a24a')
    put(m.mesh(), -112, 77, .0, kind='ship')
    h = M('hall')
    hh = block(h, 0, 0, 24, 11, 2, 'brickwall', 7, .5, 3.6)
    for i in range(4):
        x = -12 + i * 6
        h.prism([(x, hh - .2), (x + 6, hh - .2), (x + .6, hh + 3)], 'y', -5.5, 5.5, '#6d6f74')
        h.add([(x - .02, -5.3, hh), (x + .56, -5.3, hh + 2.8), (x + .56, 5.3, hh + 2.8), (x - .02, 5.3, hh)], [(0, 1, 2, 3)], 'lit')
    put(h.mesh(), -137, 63, .32, color='#9c6048', kind='hall')
    for i in range(7):
        put(R.choice(CRATES), R.uniform(-96, -88), R.uniform(68, 86), R.uniform(0, 3), 1.2, kind='crates')


yard()


# ---- Technikum Nordkai
def technikum():
    m = M('Technikum')
    o, dark = '#f0872a', '#39444a'
    def slab(x, y, z, w, d, n):
        m.box(x, y, z, w, d, n * 3.2, '#d5d2c6', .12)
        for lv in range(n):
            zz = z + lv * 3.2 + .8
            m.box(x, y, zz, w + .12, d + .12, 1.7, 'glass', .03)
            for side, (span, off, a) in enumerate(((w, d / 2, 0), (d, w / 2, math.pi / 2), (w, d / 2, math.pi), (d, w / 2, -math.pi / 2))):
                m.push(x, y, 0, a)
                c = int(span / 1.7)
                for i in range(c + 1):
                    m.box(-span / 2 + i * span / c, -off - .1, zz - .1, .16, .22, 1.9, dark)
                    if i < c and random.Random(i * 7 + lv + side * 31).random() < .38:
                        m.box(-span / 2 + (i + .5) * span / c, -off - .08, zz + .05, span / c - .22, .1, 1.6, 'lit')
                m.pop()
            m.box(x, y, zz + 1.75, w + .5, d + .5, .22, o, .05)
    slab(-3, 3, 0, 30, 13, 3)
    slab(9, -8, 0, 13, 10, 2)
    m.box(-3, 3, 9.6, 30.6, 13.6, .5, '#cfcabb', .08)
    # orange pipes: they teach heating here, loudly
    for i, y in enumerate((-2.2, -1.2, -.2)):
        m.rod((-19, y, 0), (-19, y, 11.2 + i * .5), .42, o, 10)
        m.rod((-19, y, 11.2 + i * .5), (-6, y, 11.2 + i * .5), .42, o, 10)
    for x in (-15, -11.5, -8):
        m.push(x, 6, 10.1, 0, 1, .5)
        m.box(0, 0, 0, 2.9, 4.6, .14, '!#22406a', .03)
        m.pop()
    # a pitch on the annexe
    m.box(9, -8, 6.4, 13.4, 10.4, .3, dark, .05)
    m.box(9, -8, 6.7, 12.4, 9.4, .1, '#4f9a5a')
    for x0, y0, x1, y1 in ((3, -12.4, 15, -12.4), (3, -3.6, 15, -3.6), (3, -12.4, 3, -3.6), (15, -12.4, 15, -3.6), (9, -12.4, 9, -3.6)):
        m.rod((x0, y0, 6.84), (x1, y1, 6.84), .07, WHITE)
    for a in np.arange(0, 6.2, .5):
        m.rod((9 + 1.6 * math.cos(a), -8 + 1.6 * math.sin(a), 6.84), (9 + 1.6 * math.cos(a + .5), -8 + 1.6 * math.sin(a + .5), 6.84), .07, WHITE)
    for i in range(13):
        for y in (-13, -3):
            m.rod((2.7 + i * 1.05, y, 6.7), (2.7 + i * 1.05, y, 9.3), .05, o)
    m.rod((2.7, -13, 9.3), (15.3, -13, 9.3), .07, o)
    m.rod((2.7, -3, 9.3), (15.3, -3, 9.3), .07, o)
    m.box(-3, -3.9, 0, 5, 1.4, .3, '#cbbda2', .05)
    m.box(-3, -3.6, .2, 3.4, .5, 2.9, dark, .05)
    m.box(-3, -3.75, .3, 2.8, .4, 2.5, 'lit')
    m.box(-3, -4.6, 3.3, 6.4, 2.6, .35, o, .06)
    put(m.mesh(), 99, 33, 0, 1.06, color='#d5d2c6', kind='school')
    fl = T.flag(o, dark, 9).mesh()
    for x in (118, 121):
        put(fl, x, 15, .1, kind='flag')
    spot('technikum', 101, 35, 11)


technikum()
CONT = [T.container(c).mesh() for c in ('#c9402f', '#2d6f86', '#e0a02c', '#f0872a', '#3f7a4f', '#d8d2c2', '#7c4a5a', '#4a6a9a')]
for bx, by, nx, ny in ((97, 63, 3, 5), (122, 62, 3, 6), (146, 80, 1, 1)):
    for i in range(nx):
        for k in range(ny):
            for z in range(R.choice([1, 2, 3, 3])):
                put(R.choice(CONT), bx + i * 6.4, by + k * 2.7, R.uniform(-.015, .015), 1, z * 2.55, kind='container')
CRANE = T.crane().mesh()
for x, a in (((114, -.1), (132, -.25)) if VIEW == 'nah' else ()):
    put(CRANE, x, 84, a, .8, kind='crane')


# ---- Gymnasium Leuchtturm
def gymnasium():
    m = M('Gymnasium')
    h = block(m, 0, 0, 30, 9, 3, 'wall', 12, .45)
    gable(m, 0, 0, 30, 9, h, 4.4, '#cf3f33', 'wall')
    for s in (-1, 1):
        hh = block(m, s * 15, -1, 9, 13, 3, 'wall', 4, .45, seed=9 + s)
        gable(m, s * 15, -1, 9, 13, hh, 5, '#cf3f33', 'wall', .5, 'y')
        m.box(s * 15, -7.4, hh + 1.1, 1.6, .5, 1.6, WHITE, .05)
        m.box(s * 15, -7.5, hh + 1.3, 1.1, .5, 1.2, 'lit')
    for i in range(6):
        m.cyl(-4 + i * 1.6, -6.3, .5, .36, 7.0, '#fbf6ea', 12, .30)
    m.box(0, -5.7, 0, 10.4, 3.2, .5, '#cbbda2', .05)
    m.box(0, -5.6, 7.5, 10.2, 2.9, .6, '#fbf6ea', .06)
    m.prism([(-5.6, 8.1), (5.6, 8.1), (0, 10.6)], 'y', -7.1, -4, '#fbf6ea')
    m.box(0, 0, h + 3, 4, 4, 3.6, '#fbf6ea', .1)
    clock(m, 0, -2.05, h + 5, 1.2)
    m.cyl(0, 0, h + 6.6, 2.6, 2.8, '#cf3f33', 8, .2, False)
    put(m.mesh(), 85, 128.5, 0, color='#f6ecd4', kind='school')
    spot('gymnasium', 85, 128, 10)


gymnasium()
TOWER = (25, 127)


def lighthouse():
    m = M('lighthouse')
    H, r0, r1 = 30, 3.5, 2.15
    at = lambda z: r0 + (r1 - r0) * z / H
    m.cyl(0, 0, 0, 5.2, 1.4, '#9b8f7e', 20, 4.6)
    for i in range(7):
        z, hh = 1 + i * (H - 1) / 7, (H - 1) / 7
        m.cyl(0, 0, z, at(z), hh, '#d23c33' if i % 2 else '#fbf6ea', 32, at(z + hh))
    for z, a in ((4, -.3), (8.4, .25), (24.2, -.25)):
        m.push(0, 0, 0, a)
        m.box(0, -at(z) - .02, z, .9, .3, 1.5, '#fbf6ea', .04)
        m.box(0, -at(z) - .10, z + .15, .6, .3, 1.15, 'lit')
        m.pop()
    m.cyl(0, 0, H, 3.3, .5, '#fbf6ea', 24)
    for i in range(18):
        a = i * TAU / 18
        m.rod((3.1 * math.cos(a), 3.1 * math.sin(a), H + .5), (3.1 * math.cos(a), 3.1 * math.sin(a), H + 1.7), .05, '#26343a')
        b = a + TAU / 18
        m.rod((3.1 * math.cos(a), 3.1 * math.sin(a), H + 1.7), (3.1 * math.cos(b), 3.1 * math.sin(b), H + 1.7), .06, '#26343a')
    m.cyl(0, 0, H + .5, 1.6, 2.9, '*#ffe9b0', 16)
    for i in range(8):
        a = i * TAU / 8
        m.rod((1.65 * math.cos(a), 1.65 * math.sin(a), H + .5), (1.65 * math.cos(a), 1.65 * math.sin(a), H + 3.4), .09, '#26343a')
    m.ball(0, 0, H + 1.9, .9, 'flood', 2)
    m.cyl(0, 0, H + 3.4, 2.1, 1.7, '#d23c33', 24, .25)
    m.ball(0, 0, H + 5.3, .35, '#e6b84a', 2)
    # The captain's armband round the tower: this is the next stop.
    z0, z1, n = 12.2, 19.4, 48
    ring = [(z0, .30), (z0 + .25, .62), (z0 + .9, .62), (z1 - .9, .62), (z1 - .25, .62), (z1, .30)]
    pts, f = [], []
    for z, out in ring:
        wob = lambda a: .10 * math.sin(a * 3 + z)
        pts += [((at(z) + out) * math.cos(i * TAU / n), (at(z) + out) * math.sin(i * TAU / n), z + .12 * math.sin(i * TAU / n * 2)) for i in range(n)]
    for k in range(len(ring) - 1):
        f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    m.add(pts, f, '*' + LIME, True)
    on = lambda a, z, o=.72: ((at(z) + o) * math.sin(a), -(at(z) + o) * math.cos(a), z)
    for z in (z0 + .75, z1 - .75):
        for i in range(0, 72, 2):
            a = i * TAU / 72
            m.rod(on(a, z, .64), on(a + .055, z, .64), .07, '#5f8f26')
    c0 = math.atan2(0 - TOWER[0], 212 + TOWER[1])          # the letter looks at the viewer
    def strip(a0, a1, za, zb):
        k = 6
        for i in range(k):
            b0, b1 = c0 + a0 + (a1 - a0) * i / k, c0 + a0 + (a1 - a0) * (i + 1) / k
            m.add([on(b0, za), on(b1, za), on(b1, zb), on(b0, zb)], [(0, 1, 2, 3)], '#12231a')
    zc = (z0 + z1) / 2
    strip(-.42, -.14, zc - 2.0, zc + 2.0)
    strip(-.42, .36, zc + 1.1, zc + 2.0)
    strip(-.42, .36, zc - 2.0, zc - 1.1)
    strip(.12, .38, zc + .5, zc + 1.9)
    strip(.12, .38, zc - 1.9, zc - .5)
    put(m.mesh(), *TOWER, 0, 1.0, kind='lighthouse')
    spot('tower', *TOWER, 16)
    c = M('keeper cottage')
    hh = block(c, 0, 0, 7, 5.4, 1, 'wall', 3, .9)
    gable(c, 0, 0, 7, 5.4, hh, 2.8, '#cf3f33', 'wall')
    put(c.mesh(), 35, 134, .1, color='#f6ecd4', kind='house')


lighthouse()
for s in (-1, 1):
    put(GOAL, 45 + s * 14.5 * math.cos(.1), 119 + s * 14.5 * math.sin(.1), (math.pi / 2 if s < 0 else -math.pi / 2) + .1, 1, kind='goal')
put(T.stand(17, '#cf3f33', 3).mesh(), 45, 130.6, .1, kind='stand')
for x, y in ((30.5, 131), (60.5, 130.5)):
    if VIEW == 'nah' and x > 40:
        continue
    put(MAST, x, y, (.5 if x < 40 else -.3), .95, kind='floodlight')
for i in range(5):
    put(T.flag('#d23c33', WHITE, 7.5).mesh(), 30.5 + i * 3.4 if i < 2 else 52 + i * 2.4, 129.6 + i * .5, .05, kind='flag')
spot('ash', 45, 119)
for i in range(26):
    x, y = R.uniform(60, 108), R.uniform(100, 143)
    if inside(x, y) and not (58 < x < 110 and 106 < y < 140) and not on_way(x, y, 5):
        green(x, y)


# ---- pennants over the way, chalk under it
def chain(line, colors, gap=10.5, high=5.4, every=1.05, size=1.15, both=3.4):
    m = M('pennants')
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    pos = lambda s: np.array([np.interp(s, L, line[:, 0]), np.interp(s, L, line[:, 1])])
    poles, s, side = [], 1.5, 1
    while s < L[-1] - .5:
        p, q = pos(s), pos(min(L[-1], s + .5))
        d = (q - p) / max(1e-6, np.linalg.norm(q - p))
        poles.append(p + np.array([-d[1], d[0]]) * both * side)
        side, s = -side, s + gap
    for p in poles:
        m.rod((*p, 0), (*p, high + .25), .09, '#f4eee0', 6)
        m.ball(*p, high + .3, .2, colors[0], 1)
    n_ = 0
    for a, b in zip(poles[:-1], poles[1:]):
        k = max(2, int(np.linalg.norm(b - a) / every))
        sag = lambda t: high - 1.5 * 4 * t * (1 - t) * .55
        for i in range(k):
            t, u = i / k, (i + 1) / k
            p, q = a + (b - a) * t, a + (b - a) * u
            m.rod((*p, sag(t)), (*q, sag(u)), .03, '#f4eee0')
            e = .06
            p1, q1 = p + (q - p) * e, q - (q - p) * e
            mid = (p + q) / 2 + np.array([.1 * math.sin(n_ * 1.7), .22 * math.sin(n_ * 2.3)])
            z = (sag(t) + sag(u)) / 2
            m.add([(*p1, sag(t)), (*q1, sag(u)), (*mid, z - size * 1.35)], [(0, 1, 2)], colors[n_ % len(colors)])
            n_ += 1
    put_bent(m, 'pennant chain')
    COUNT['pennant'] = COUNT.get('pennant', 0) + n_


def at_band(a, z, out):
    r = 3.5 + (2.15 - 3.5) * z / 30
    return (TOWER[0] + (r + out) * math.sin(a), TOWER[1] - (r + out) * math.cos(a), z)


def strap():
    """The captain's armband, unrolled: from your feet through the town and up round the lighthouse. One piece, clean edges, a seam on both sides."""
    line, half = WAYS['next'], 2.0
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    n = int(L[-1] / .9)
    at = np.column_stack([np.interp(np.linspace(0, L[-1], n), L, line[:, i]) for i in (0, 1)])
    d = np.gradient(at, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    nor = np.column_stack([-d[:, 1], d[:, 0]])
    m, edge_ = M('strap'), M('strap edge')
    lift = lambda i: .34 + .10 * math.sin(i * .21)
    def quad(mesh, i, a0, a1, up, c):
        p = [(*(at[j] + nor[j] * a_), lift(j) + up) for j, a_ in ((i, a0), (i + 1, a0), (i + 1, a1), (i, a1))]
        mesh.add([bend(*q) for q in p], [(3, 2, 1, 0)], c, True)
    for i in range(n - 1):
        quad(m, i, -half, half, 0, '*' + LIME)
        for s_ in (-1, 1):
            p = [(*(at[j] + nor[j] * half * s_), z) for j, z in ((i, 0), (i + 1, 0), (i + 1, lift(i + 1)), (i, lift(i)))]
            m.add([bend(*q) for q in p], [(0, 1, 2, 3) if s_ < 0 else (3, 2, 1, 0)], '#7fae34')
            if i % 3 != 2:
                quad(edge_, i, s_ * (half - .42) - .13, s_ * (half - .42) + .13, .05, '#5f8f26')
        if i % 14 == 9 and i < n - 4:       # an arrow woven in: this way
            for s_ in (-1, 1):
                p = [at[i] + d[i] * 1.5, at[i] + d[i] * .5, at[i] - d[i] * .9 + nor[i] * s_ * 1.15, at[i] + d[i] * .1 + nor[i] * s_ * 1.15]
                edge_.add([bend(*q, lift(i) + .07) for q in p], [(0, 1, 2, 3) if s_ < 0 else (3, 2, 1, 0)], '#3f6b1c')
    # up the tower, one turn and a half, into the band that sits there
    k, turns = 90, 1.5
    for i in range(k):
        f = lambda j: (-.1 + j / k * TAU * turns, .6 + 12.2 * (j / k))
        (a0, z0), (a1, z1) = f(i), f(i + 1)
        m.add([bend(*at_band(a_, z_, .34)) for a_, z_ in ((a0, z0), (a1, z1), (a1, z1 + 2.5), (a0, z0 + 2.5))], [(0, 1, 2, 3)], '*' + LIME, True)
        if i % 3 != 2:
            for o_ in (.38, 2.12):
                edge_.add([bend(*at_band(a_, z_ + o_ + q, .40)) for a_, z_, q in ((a0, z0, -.1), (a1, z1, -.1), (a1, z1, .1), (a0, z0, .1))], [(0, 1, 2, 3)], '#5f8f26', True)
    for q in (m, edge_):
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(q.name, q.mesh()))


strap()


def dashes(line, length=3.0, gap=1.7, half=.6):
    """The two other ways: chalk, with gaps, because nobody has walked them yet."""
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    pos = lambda t: np.array([np.interp(t, L, line[:, 0]), np.interp(t, L, line[:, 1])])
    m, t = M('dashes'), 0.0
    while t + length < L[-1]:
        p, q = pos(t), pos(t + length)
        d = (q - p) / np.linalg.norm(q - p)
        o = np.array([-d[1], d[0]]) * half
        m.add([bend(*w, .09) for w in (p - o, q - o, q + o, p + o)], [(0, 1, 2, 3)], '#fbf8ee')
        t += length + gap
    p, q = pos(L[-1] - 3.2), pos(L[-1])
    d = (q - p) / np.linalg.norm(q - p)
    o = np.array([-d[1], d[0]])
    m.add([bend(*w, .08) for w in (q + d * 2.9, q - d * 2.0 + o * 3.1, q - d * 2.0 - o * 3.1)], [(0, 1, 2)], '#4a3d33')
    m.add([bend(*w, .1) for w in (q + d * 1.8, q - d * 1.4 + o * 2.0, q - d * 1.4 - o * 2.0)], [(0, 1, 2)], '#fbf8ee')
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('dashes', m.mesh()))


dashes(WAYS['cage'])
dashes(WAYS['exam'])


# ---- every school stands in its own goal, and the goal is as big as its name
def big_goal(name, post, r_=.62):
    x, y, w, h, d = GOALS[name]
    m, net, c = M('big goal ' + name), M('big net ' + name), post
    X = w / 2
    for s_ in (-1, 1):
        for i in range(8):        # posts in two colours, like barber poles of the league
            m.cyl(x + s_ * X, y, i * h / 8, r_, h / 8, '#fbf8ee' if i % 2 else c, 14)
        m.cyl(x + s_ * X, y, 0, r_ * 2.0, .8, '#8d8a80', 14)
        m.rod((x + s_ * X, y, h), (x + s_ * X, y + d * .45, h), .3, '#fbf8ee', 8)
        m.rod((x + s_ * X, y + d * .45, h), (x + s_ * X, y + d, 0), .3, '#fbf8ee', 8)
    n = 12
    for i in range(n):
        m.rod((x - X + i * w / n, y, h), (x - X + (i + 1) * w / n, y, h), r_, '#fbf8ee' if i % 2 else c, 14)
    m.rod((x - X, y + d * .45, h), (x + X, y + d * .45, h), .2, '#fbf8ee', 6)
    m.rod((x - X, y + d, .1), (x + X, y + d, .1), .2, '#fbf8ee', 6)
    step, t = 3.0, .05
    path = [(0, h), (d * .45, h), (d, 0)]
    def back(q):
        """Along the net: q from 0 at the bar over the roof to 1 on the ground."""
        a_, b_ = d * .45, math.hypot(d * .55, h)
        s_ = q * (a_ + b_)
        return (s_, h - .9 * math.sin(math.pi * min(1, s_ / a_)) * .8) if s_ < a_ else (a_ + (s_ - a_) / b_ * d * .55, h * (1 - (s_ - a_) / b_))
    N = 14
    for i in range(int(w / step) + 1):
        u = -X + i * w / int(w / step)
        for j in range(N):
            (ya, za), (yb, zb) = back(j / N), back((j + 1) / N)
            net.rod((x + u, y + ya, za), (x + u, y + yb, zb), t, '#f4f0e4', 3)
    for j in range(1, N):
        ya, za = back(j / N)
        net.rod((x - X, y + ya, za), (x + X, y + ya, za), t, '#f4f0e4', 3)
    for s_ in (-1, 1):
        for j in range(1, int(d / step)):
            q = j * step
            top = h if q < d * .45 else h * (1 - (q - d * .45) / (d * .55))
            net.rod((x + s_ * X, y + q, 0), (x + s_ * X, y + q, top), t, '#f4f0e4', 3)
        for j in range(1, int(h / step)):
            z = j * step
            net.rod((x + s_ * X, y, z), (x + s_ * X, y + d * .45 + d * .55 * (1 - z / h), z), t, '#f4f0e4', 3)
    put_bent(m, 'big goal')
    put_bent(net, 'big net')


big_goal('hafen', '#2f78c9')
big_goal('technikum', '#f0872a')
big_goal('leuchtturm', '#d23c33')


# ---- two schools nobody knows yet: rain covers over them, lashed down like a pitch before a storm
def covered(x0, y0, seed, a=17.5, b=10.5, hull=9):
    r, m = random.Random(seed), M(f'covered-{seed}')
    for i in range(90):        # a small island below
        t, k_ = r.uniform(0, TAU), math.sqrt(r.random())
        m.ball(x0 + math.cos(t) * (a + 4) * k_, y0 + math.sin(t) * (b + 3) * k_, -2.9 + 2.4 * (1 - k_ ** 3), r.uniform(1.3, 2.8), r.choice(['#7f8f5c', '#8b9a68', '#857a6c', '#9b8f7e']), 1, .6, .5, r)
    G_, D_ = lambda v, lo, hi: max(lo - v, v - hi, 0), 1.0
    def top(x, y):
        """A school with a goal in front, a clock tower and a gable: one guesses it, one does not see it."""
        out = math.hypot(G_(x, -13.5, 13.5), G_(y, -5, 5))
        h = 9.5 + 3.0 * max(0, 1 - abs(y - 1) / 6) - .9 * abs(math.sin(x * .23 + 1)) if out < 9 else 0
        t = math.hypot(G_(x, -5.5, -1.5), G_(y, -.5, 3.5))
        h = max(h - 2.3 * out ** 1.25, 17.5 - 2.6 * t ** 1.1)
        side = min(1, out / 1.5) * min(1, max(0, h) / 4)
        return max(.15, h + side * (.9 * math.sin(x * 2.1 + .8 * math.sin(y * .7 + seed)) + .5 * math.sin(y * 2.4 + x * .3)))
    nx, ny = 180, 120
    pts = [(-a - 4 + i * (2 * a + 8) / nx, -b - 5 + j * (2 * b + 9) / ny) for j in range(ny + 1) for i in range(nx + 1)]
    m.add([bend(x0 + x, y0 + y, top(x, y)) for x, y in pts], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)], '#256a80', True)
    seam = m.slot('#e6dcc4')
    m.s[-nx * ny:] = [seam if i % 30 == 15 or j % 40 == 20 else m.slot('#256a80') for j in range(ny) for i in range(nx)]
    m.v[:-len(pts)] = [tuple(bend(*p)) for p in m.v[:-len(pts)]]
    o = bpy.data.objects.new(m.name, m.mesh())
    bpy.context.scene.collection.objects.link(o)
    COUNT['covered school'] = COUNT.get('covered school', 0) + 1
    rope = M('ropes')
    for c_ in (-10, 1.5, 10.5):        # lashed down with ropes, and sandbags on the hem
        f = lambda y: bend(x0 + c_, y0 + y, top(c_, y) + .25)
        for j in range(50):
            rope.rod(f(-b - 3 + j * .5), f(-b - 3 + (j + 1) * .5), .26, '#f0dfae', 6)
    for c_ in range(11):
        q = bend(x0 - 17 + c_ * 3.4, y0 - b - 2.2, .6)
        rope.ball(q.x, q.y, q.z, 1.0, '#d9b878', 1, .6, .3, r)
    spot('covered' + str(seed), x0 + 5.5, y0 - 7, 6.5)
    o = bpy.data.objects.new('ropes', rope.mesh())
    bpy.context.scene.collection.objects.link(o)


covered(-62, 150, 1)
covered(137, 148, 2)
for n_ in (1, 2):
    big_goal(f'covered{n_}', '#8f8a7c')


def floats():
    """Where the pitch goes on over water, its line is a string of floats."""
    m = M('floats')
    for (x0, y0), (x1, y1) in (((-100, 112), (10, 112)), ((-100, 92), (-100, 112))):
        L = math.hypot(x1 - x0, y1 - y0)
        for i in range(int(L / 1.9)):
            t = i * 1.9 / L
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            if not (-66 < x < -28 and 90 < y < 128 and abs(y - (90 + 46 * (x + 64) / 34 - 12 * ((x + 64) / 34) ** 2)) < 3):
                m.ball(x, y, SEA + .35, .78, '#fbf8ee' if i % 6 else '#e2472f', 1)
    put_bent(m, 'floats')


floats()


def big_flag(x, y, h, w, hh, color, pole='#fbf8ee'):
    """The corner flag of the kick-off: here you are."""
    m = M('big flag')
    for i in range(10):
        m.cyl(x, y, i * h / 10, .5, h / 10, pole if i % 2 else color, 12)
    m.ball(x, y, h + .5, .95, '#e6b84a', 2)
    n, k_ = 40, 10
    f = lambda i, j: (x + .5 + w * i / n, y + 1.5 * math.sin(i / n * 7.5) * (i / n) ** .6, h - .6 - hh * (1 - .0 * i / n) * j / k_ - .7 * math.sin(i / n * 6.2) * (i / n))
    for i in range(n):
        for j in range(k_):
            c = '#fbf8ee' if j in (0, k_ - 1) else color
            m.add([f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)], [(3, 2, 1, 0)], c, True)
    put_bent(m, 'big flag')


FLAG = (-3, -7, 25, 25, 9.5) if VIEW != 'handy' else (-12, -5, 27, 45, 14)
if VIEW != 'nah':
    big_flag(*FLAG, '#2f78c9')
    spot('flag', FLAG[0] + .5 + FLAG[3] / 2, FLAG[1], FLAG[2] - .8 - FLAG[4] / 2)
# ------------------------------------------------------------------ on the water
FERRY = T.ferry().mesh()
put(FERRY, 24, 66, .42, .95, SEA, kind='boat')
put(FERRY, -52, 168, -.35, .9, SEA, kind='boat')
CUTTERS, SAILS, ROWS = [T.cutter(s).mesh() for s in range(6)], [T.sailer(s).mesh() for s in range(7)], [T.rowboat(s).mesh() for s in range(6)]
for i in range(7):
    put(CUTTERS[i % 6], -52 + i * 6.0 if i < 5 else -23.5, 34.5 if i < 5 else 47 + (i - 5) * 13, math.pi / 2 + R.uniform(-.06, .06) + (0 if i < 5 else 0), .9, SEA, kind='boat')
for i in range(6):
    put(CUTTERS[(i * 5 + 2) % 6] if i % 2 else ROWS[i], 2 + i * 9, 34.4, R.choice([0, math.pi]) + R.uniform(-.05, .05), .85 if i % 2 else 1.2, SEA, kind='boat')


def jetty(x, y, n):
    """Small boats' harbour: planks on posts."""
    m = M('jetty')
    for i in range(n * 3):
        m.box(x, y + i * 1.3, -1.15, 2.2, 1.15, .16, '#b08a5a')
        if i % 3 == 0:
            for s in (-1, 1):
                m.rod((x + s * 1.1, y + i * 1.3, SEA - 1), (x + s * 1.1, y + i * 1.3, -.2), .14, '#7a5a3c', 6)
    put_bent(m, 'jetty')
    for i in range(n):
        for s in (-1, 1):
            put(R.choice(SAILS + ROWS + ROWS), x + s * 4.4, y + 1.6 + i * 3.9, (0 if s > 0 else math.pi) + R.uniform(-.06, .06), .8, SEA, kind='boat')


jetty(46, 32, 8)
jetty(-40, 46, 1)
for x, y in ((-34, 62), (-45, 78), (2, 88), (40, 82), (-20, 100), (-66, 112), (-4, 132), (-44, 138), (-90, 122), (-120, 140), (-16, 178), (70, 168), (110, 158), (128, 126), (150, 140), (38, 190), (90, 200), (-100, 190), (160, 185), (-150, 120), (140, 108), (10, 152), (-70, 92)):
    if visible(x, y, 20):
        put(R.choice(SAILS + SAILS + CUTTERS), x, y, R.uniform(0, TAU), R.uniform(.85, 1.1), SEA, kind='boat')


def freighter():
    m = M('freighter')
    T.hull(m, 60, 11, 6, '#26506e', '#a33a2c', '#8a8f8c', .2)
    m.box(-23, 0, 5, 8, 9, 9, '#f6f1e4', .2)
    for i in range(7):
        for k in range(3):
            for z in range(3):
                m.box(-14 + i * 6.3, -3 + k * 3, 5.6 + z * 2.6, 6, 2.6, 2.45, ['#c9402f', '#2d6f86', '#e0a02c', '#d8d2c2', '#3f7a4f'][(i * 3 + k + z * 2) % 5], .05)
    put(m.mesh(), 158, 210, .22, 1.1, SEA, kind='boat')




def mole_wall():
    """The breakwater with its little green light."""
    m = M('breakwater')
    for i in range(170):
        t = R.random()
        x, y = -64 + 34 * t, 90 + 46 * t - 12 * t * t
        m.ball(x + R.uniform(-2, 2), y + R.uniform(-2, 2), R.uniform(-2.4, -.3), R.uniform(.9, 1.8), R.choice(['#857a6c', '#6e665c', '#9b8f7e']), 1, .8, .7, R)
    m.cyl(-30, 124, -1, 1.6, 2, '#9b8f7e', 12)
    m.cyl(-30, 124, 1, 1.0, 6, '#3f8f6a', 16, .8)
    m.ball(-30, 124, 7.6, .8, 'bulb', 2)
    put_bent(m)


mole_wall()


# ---- the fair, the tower, the park, smoke
if VIEW == 'nah':
    put(T.wheel().mesh(), -76, 79, .12, kind='landmark')
for i, (x, y, c) in enumerate(((-88, 72, '#d8452f'), (-86, 82, '#2f78c9'), (-67, 71, '#e0a02c'), (-79, 68.5, '#3f8f6a'))):
    put(T.tent(c).mesh(), x, y, i, .95, kind='tent')
put(T.tower_ball().mesh(), -134, 22, .3, 1.05, kind='landmark')
PUFF = [T.puff(s).mesh() for s in range(4)]
for x, y, z, k in ((18.6, 63.5, 7.6, .7), (-137, 66, 12, .9), (95, 42, 12, .6)):
    put(PUFF[int(x) % 4], x, y, .35, k, z, kind='smoke')
pond = M('pond')
pond.cyl(0, 0, .02, 4.4, .16, '#cbbda2', 24)
pond.cyl(0, 0, .1, 4.0, .12, '!#4f9fb0', 24)
for i in range(5):
    pond.ball(R.uniform(-2.4, 2.4), R.uniform(-2.4, 2.4), .32, .24, WHITE, 1)
put(pond.mesh(), 90, -58, kind='landmark')
for i in range(60):
    x, y = R.uniform(86, 104), R.uniform(-60, -40)
    if free(x, y, 1, 1) or True:
        if math.hypot(x - 90, y + 58) > 6 and y < -55 and R.random() < .55:
            green(x, y)
# ---- small stories
SHEEP = [T.sheep(s).mesh() for s in range(4)]
for x, y in ((18, 115), (21.5, 117.5), (16.5, 121), (30, 139), (40, 141), (47, 140.5), (54, 139.6), (34, 104.6), (44, 104), (27, 107.5), (23, 110.5), (50, 104.6), (59.6, 127), (97, 118), (96, 127), (88, 139), (38, 139), (58.6, 116.5)):
    if inside(x, y) and not on_way(x, y, 3):
        put(SHEEP[int(x) % 4], x, y, R.uniform(0, TAU), 1.25, kind='sheep')
put(T.kiosk().mesh(), 66, 121.5, -.35, 1.25, kind='story')
for x, y, a in ((60.5, 112, 1.2), (19, 117, -1.2)):
    put(BENCH, x, y, a + math.pi, 1.25, kind='street thing')
for i in range(7):
    put(BIKE, 69 + i * .9, 122.6, 1.4, 1.2, kind='street thing')
def seal():
    m = M('seal')
    for i, (x, z, r_) in enumerate(((-1.5, 0, .45), (-.8, .1, .8), (0, .35, .95), (.7, 1.0, .75), (1.05, 1.8, .55))):
        m.ball(x, 0, z, r_, '#5f6a72', 2)
    m.ball(1.4, 0, 1.95, .26, '#3c454b', 1)
    m.ball(1.35, 0, 2.75, .62, WHITE, 2)
    for k in range(5):
        a = k * 1.256
        m.ball(1.35 + .5 * math.cos(a), -.3, 2.75 + .5 * math.sin(a), .17, '#22303a', 1)
    for s_ in (-1, 1):
        m.rod((.3, s_ * .6, .3), (.9, s_ * 1.5, -.1), .16, '#5f6a72', 6)
    return m.mesh()
put(seal(), -37, 42, .3, 1.5, SEA, kind='story')
ball_ = M('ball')
ball_.ball(0, 0, 0, .55, WHITE, 2)
for k in range(6):
    u = V(ico(1)[0][k * 2]).normalized() * .44
    ball_.ball(u.x, u.y, u.z, .18, '#22303a', 1)
BALL = ball_.mesh()
# somebody hit it too well: over the stand and into a window
for i in range(13):
    t = i / 12
    put(BALL, 27 + 8 * t, -55 + 36 * t, 0, .35 + .06 * (i % 2) if i < 12 else 1.2, 1 + 13 * t * (1.55 - t) * 1.25, kind='story')


def balloon():
    """The way up: whoever rises sees the town, the region and the land."""
    m = M('balloon')
    n, rows = 32, 18
    prof = []
    for i in range(rows + 1):
        t = i / rows
        prof.append((math.sin(math.pi * min(1, .06 + .94 * t) ** .80) * 5.2 + .75 * (1 - t) ** 5, 4.2 + 12.2 * (1 - math.cos(math.pi * t ** .92)) / 2))
    for g_ in range(n):
        a, b = g_ * TAU / n, (g_ + 1) * TAU / n
        pts = []
        for r_, z in prof:
            pts += [(r_ * math.cos(a), r_ * math.sin(a), z), (r_ * 1.02 * math.cos((a + b) / 2), r_ * 1.02 * math.sin((a + b) / 2), z), (r_ * math.cos(b), r_ * math.sin(b), z)]
        for i in range(rows):
            c = BLUE if (g_ // 2) % 2 == 0 else WHITE
            if 8 <= i < 11:
                c = '#24528f' if (g_ // 2) % 2 == 0 else '#e6b84a'
            m.add([pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], pts[i * 3 + 5], pts[i * 3 + 4], pts[i * 3 + 3]], [(0, 1, 4, 5), (1, 2, 3, 4)], c, True)
    m.box(0, 0, 0, 2.3, 2.3, 1.7, '#a9764a', .15)
    for z in (.3, .7, 1.1, 1.5):
        m.box(0, 0, z, 2.42, 2.42, .12, '#8a5d3c', .03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.rod((sx * 1.0, sy * 1.0, 1.7), (sx * .62, sy * .62, 4.7), .05, '#3b3b38')
    m.ball(0, 0, 3.6, .35, 'bulb', 2)
    for i in range(8):
        a = i * TAU / 8 + .2
        m.ball(1.3 * math.cos(a), 1.3 * math.sin(a), .55, .28, '#d9c08a', 1)
    return m.mesh()


def before_eye(u, v, far):
    """A point that lies at pixel u, v of the picture."""
    k = LENS / 36 * SIZE[0]
    return CAM.matrix_world @ V(((u - SIZE[0] / 2) / k * far, -(v - SIZE[1] / 2) / k * far, -far))


def hang(me, u, v, far, s_=1, a=0):
    o = bpy.data.objects.new(me.name, me)
    o.matrix_world = mathutils.Matrix.Translation(before_eye(u, v, far)) @ mathutils.Matrix.Rotation(a, 4, 'Z') @ mathutils.Matrix.Scale(s_, 4)
    bpy.context.scene.collection.objects.link(o)
    return o


if VIEW == 'haupt':
    hang(balloon(), 1816, 156, 170, 1.0, .2)
if VIEW == 'nah':
    hang(balloon(), 780, 250, 170, 1.0, .2)
    for u, v, far, s_ in ():
        hang(CLOUDS[int(u) % 6], u, v, far, s_, .2)
    blades = []
    for k_ in range(4):
        m_, r_ = M(f'tuft-{k_}'), random.Random(k_)
        for _ in range(11):
            a_, h_ = r_.uniform(0, TAU), r_.uniform(.3, .75)
            x_, y_ = r_.uniform(-.22, .22), r_.uniform(-.22, .22)
            m_.add([(x_ - .035, y_, 0), (x_ + .035, y_, 0), (x_ + math.cos(a_) * .2, y_ + math.sin(a_) * .2, h_)], [(0, 1, 2), (2, 1, 0)], r_.choice(['#7d9650', '#5d8446', '#9aa95a']))
        if k_ > 1:
            for _ in range(3):
                m_.ball(r_.uniform(-.25, .25), r_.uniform(-.25, .25), r_.uniform(.3, .5), .075, ['#f6f1e4', '#f0c23e'][k_ - 2], 1)
        blades.append(m_.mesh())
    for _ in range(20000):
        x_, y_ = R.uniform(8, 102), R.uniform(97, 145)
        if inside(x_, y_) and not (abs(x_ - 45) < 17 and abs(y_ - 119 - (x_ - 45) * .1) < 11.2) and not (59 < x_ < 98 and 108 < y_ < 137) and math.hypot(x_ - 25, y_ - 127) > 5.3 and np.min((ALL[:, 0] - x_) ** 2 + (ALL[:, 1] - y_) ** 2) > 21:
            put(R.choice(blades[:2] * 3 + blades), x_, y_, R.uniform(0, TAU), R.uniform(.45, .85), kind='tuft')
# ---- two islands nobody has seen from near: sea fog lies on them
def island(x0, y0, name, n=26, r0=20):
    m = M('island')
    for i in range(70):
        a, k = R.uniform(0, TAU), math.sqrt(R.random())
        m.ball(x0 + math.cos(a) * r0 * 1.25 * k, y0 + math.sin(a) * r0 * .6 * k, -3 + 3.2 * (1 - k), R.uniform(2.4, 5), R.choice(['#7f8f5c', '#8b9a68', '#8a7f70']), 2, .6, .4, R)
    put_bent(m, 'island')
    for i in range(n):
        a, k = R.uniform(0, TAU), math.sqrt(R.random()) * .8
        x, y = x0 + math.cos(a) * r0 * k, y0 + math.sin(a) * r0 * .5 * k
        me, w, d, skin = R.choice(HOUSES)
        put(me, x, y, R.uniform(-.5, .5), .9, 1.0, color=paint_for(skin), kind='house')
    for i in range(26):
        a, k = R.uniform(0, TAU), R.uniform(.55, 1.25)
        put(R.choice(CLOUDS), x0 + math.cos(a) * r0 * 1.15 * k, y0 + math.sin(a) * r0 * .62 * k - 3, R.uniform(-.4, .4), R.uniform(2.6, 5.2), R.uniform(1, 9), kind='fog')


GULL_AT = []
for i in range(90):
    x, y = R.uniform(-130, 130), R.uniform(-60, 170)
    z = R.uniform(14, 34)
    GULL_AT.append((x, y, z))
for x, y, z in ():
    put(R.choice(GULLS), x, y, R.uniform(0, TAU), R.uniform(1.0, 1.5), z, kind='gull')
print('marks', round(time.time() - T0))
# ------------------------------------------------------------------ plates
bar = lambda n: (GOALS[n][0], GOALS[n][1] - .9, GOALS[n][4 - 1] + 3.2)
if VIEW == 'haupt':
    sign('hafen', GOALS['hafen'][0] + 17, *bar('hafen')[1:], 214, 38, '#24528f', posts=0)
    sign('leuchtturm', *bar('leuchtturm'), 250, 42, '#b32f2a', '#c8fc67', posts=0)
    sign('technikum', GOALS['technikum'][0] - 5, *bar('technikum')[1:], 216, 38, '#b85a12', posts=0)
    sign('cage', -79, 60, 14, 232, 62, '#17333d')
    sign('exam', 60, -32, 15, 158, 38, '#17333d')
if VIEW == 'handy':
    sign('leuchtturm', GOALS['leuchtturm'][0] - 2, *bar('leuchtturm')[1:], 340, 56, '#b32f2a', '#c8fc67', posts=0)
if VIEW == 'nah':
    sign('leuchtturm', *bar('leuchtturm')[:2], GOALS['leuchtturm'][3] + 2.6, 610, 80, '#b32f2a', '#c8fc67', posts=0)
for x, y, z in GULL_AT:          # no gull in front of a plate or of the men one has to see
    u, v, k = seen(x, y, z)
    near = [(a[0], a[1], a[2] / 2 + 20, a[3] / 2 + 20) for a in SIGNS.values()]
    for q in ((4, -16, 12), (100, 15, 14), (-79, 48, 5)):
        a = seen(*q)
        near.append((a[0], a[1], 150, 120))
    if VIEW == 'nah' and (bend(x, y, z) - EYE).length < 62:
        continue
    if not any(abs(u - p) < w_ and abs(v - q) < h_ for p, q, w_, h_ in near):
        put(R.choice(GULLS), x, y, R.uniform(0, TAU), R.uniform(1.0, 1.5), z, kind='gull')
