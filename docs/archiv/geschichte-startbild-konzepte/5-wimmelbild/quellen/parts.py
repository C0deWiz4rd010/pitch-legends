"""The box of bricks: houses, trees, cars, boats, cranes, schools. Everything in metres of a toy town."""
import math, random
from lib import M, V, mathutils, ico

WALLS = ['#f0e2c4', '#e8c98f', '#d99a6c', '#c9735a', '#f4ead6', '#8fb0b5', '#b9c79a', '#e6b6a0', '#cfd6cf', '#f2d37e', '#a9c2cf', '#dfae86', '#efe7da', '#c4a58a', '#7fa39a']
BRICKS = ['#a5563f', '#b5694a', '#8d4a3c', '#9c6048', '#7b4438']


# ------------------------------------------------------------------ houses
def window(m, x, z, w, h, r, y=0.0, style=0, glass='glass', frame='#f6f1e4'):
    m.box(x, y - .05, z - .10, w + .28, .30, h + .24, frame)
    m.box(x, y - .10, z, w, .30, h, glass)
    m.box(x, y - .24, z, .07, .06, h, frame)
    m.box(x, y - .24, z + h * .55, w, .06, .07, frame)
    m.box(x, y - .20, z - .20, w + .42, .34, .12, frame)
    if style == 1:
        for s in (-1, 1):
            m.box(x + s * (w * .5 + .36), y - .08, z - .05, .42, .12, h + .1, r.choice(['#4a7566', '#4a7566', '#7c3f34', '#33566e']))
    if style == 2:
        m.box(x, y - .38, z - .32, w + .2, .34, .24, '#8a5a3a')
        for i in range(4):
            m.ball(x - w / 2 + (i + .5) * w / 4, y - .42, z + .02, .19, r.choice(['#e2546a', '#f2c14e', '#f0e9dc', '#e2546a', '#6c9a48']), 1)


def courses(m, x0, x1, y0, z0, y1, z1, n, r, mt='roof', over=.10):
    """Rows of tiles, each lying on the one below."""
    t = .13
    L = math.hypot(y1 - y0, z1 - z0)
    ny, nz = -(z1 - z0) / L, (y1 - y0) / L
    if nz < 0:
        ny, nz = -ny, -nz
    for i in range(n):
        a, b = i / n, min(1, (i + 1) / n + .04)
        ya, za, yb, zb = y0 + (y1 - y0) * a, z0 + (z1 - z0) * a, y0 + (y1 - y0) * b, z0 + (z1 - z0) * b
        j = r.uniform(-.03, .03)
        lo, hi = t + .05, .03
        p = [(x0 + j, ya + ny * lo, za + nz * lo), (x1 + j, ya + ny * lo, za + nz * lo), (x1 + j, yb + ny * hi, zb + nz * hi), (x0 + j, yb + ny * hi, zb + nz * hi),
             (x0 + j, ya - ny * .05, za - nz * .05), (x1 + j, ya - ny * .05, za - nz * .05), (x1 + j, yb - ny * .08, zb - nz * .08), (x0 + j, yb - ny * .08, zb - nz * .08)]
        f = [(0, 1, 2, 3), (4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3), (6, 7, 3, 2)]
        if y1 < y0:
            f = [tuple(reversed(q)) for q in f]
        m.add(p, f, mt)


def chimney(m, x, y, z, h, r):
    m.box(x, y, z, .75, .75, h, '#96513f', .04)
    m.box(x, y, z + h, .95, .95, .18, '#6d4438', .04)
    for k in (-.18, .18):
        m.cyl(x + k, y, z + h + .18, .14, .38, '#c06b48', 8)


def dormer(m, x, y, z, r, mt='roof'):
    m.box(x, y + .9, z, 1.5, 1.8, 1.25, 'wall')
    window(m, x, z + .22, .75, .78, r, y, 0, r.choice(['glass', 'lit']))
    m.prism([(x - 1.0, z + 1.2), (x + 1.0, z + 1.2), (x, z + 2.0)], 'y', y - .2, y + 2.3, mt)


def awning(m, x, y, z, w, one, r):
    n = max(4, int(w / .5))
    for i in range(n):
        a = x - w / 2 + i * w / n
        b = a + w / n
        m.add([(a, y, z + .75), (b, y, z + .75), (b, y - 1.5, z), (a, y - 1.5, z), (a, y - 1.5, z - .28), (b, y - 1.5, z - .28)], [(3, 2, 1, 0), (4, 5, 2, 3)], one if i % 2 else '#f4eee0')


def house(seed, kind=None):
    r = random.Random(seed)
    kind = kind or r.choices(['side', 'gable', 'step', 'mansard', 'hip', 'flat', 'timber', 'store'], [7, 7, 3, 3, 3, 2, 3, 2])[0]
    w, d, n = r.choice([6, 6.8, 7.6, 8.6, 9.6]), r.choice([7.5, 8.2, 9]), r.choice([2, 2, 3, 3, 3, 4])
    if kind in ('gable', 'step'):
        w, n = r.choice([6, 6.6, 7.2]), r.choice([2, 3, 3, 4])
    if kind == 'store':
        w, d, n = r.choice([10, 12]), 9.5, r.choice([3, 4])
    H, m = 2.75, M(f'house-{kind}-{seed}')
    shop = r.random() < .5 or kind == 'store'
    skin = 'brickwall' if kind == 'step' or kind == 'store' or (kind == 'gable' and r.random() < .25) else 'wall'
    h = n * H + .3
    m.box(0, 0, 0, w + .16, d + .16, .7, '#8f8578', .05)
    m.box(0, 0, .2, w, d, h - .2, skin, .09)
    style = r.choice([0, 0, 1, 2])
    cols = max(2, round(w / 2.3))
    at = lambda i: -w / 2 + (i + .5) * w / cols
    for level in range(n):
        z = level * H + 1.0
        if level == 0:
            door = r.randrange(cols)
            for i in range(cols):
                if i == door:
                    m.box(at(i), -d / 2 - .05, .1, 1.35, .34, 2.25, '#f6f1e4')
                    m.box(at(i), -d / 2 - .12, .1, 1.0, .34, 2.0, r.choice(['#2f5d6b', '#7c3a2e', '#3f6b4f', '#c08a3a', '#30425c']), .04)
                    m.box(at(i), -d / 2 - .55, 0, 1.7, 1.0, .24, '#b9ae9c', .05)
                elif shop:
                    m.box(at(i), -d / 2 - .05, .45, w / cols - .25, .30, 1.95, '#3d2f28')
                    m.box(at(i), -d / 2 - .10, .55, w / cols - .55, .30, 1.7, 'lit')
                else:
                    window(m, at(i), .95, 1.05, 1.35, r, -d / 2, style, r.choice(['glass', 'glass', 'lit']))
            if shop:
                awning(m, 0, -d / 2 - .08, 2.55, w - .5, r.choice(['#c9402f', '#2d6f86', '#d99a2b', '#3f7a4f', '#2b57a0']), r)
                m.box(0, -d / 2 - .18, 2.75 + .55, w - .8, .16, .6, r.choice(['#26404a', '#7c3a2e', '#efe2c4', '#3f5d3c']), .04)
        else:
            m.box(0, 0, level * H + .08, w + .18, d + .18, .16, '#efe6d2')
            for i in range(cols):
                if kind in ('side', 'mansard', 'flat') and level in (1, 2) and i == cols // 2 and r.random() < .55:
                    m.box(at(i), -d / 2 - .65, z - .85, 2.0, 1.3, .16, '#cfc4b0', .03)
                    for k in range(8):
                        m.box(at(i) - .95 + k * 1.9 / 7, -d / 2 - 1.25, z - .7, .05, .05, .8, '#2c3a40')
                    m.box(at(i), -d / 2 - 1.25, z + .1, 2.0, .09, .09, '#2c3a40')
                    window(m, at(i), z - .5, 1.1, 1.85, r, -d / 2, 0, r.choice(['glass', 'lit']))
                else:
                    window(m, at(i), z, 1.0, 1.35, r, -d / 2, style, r.choices(['glass', 'lit'], [3, 1.4])[0])
        for side in (-1, 1):                  # the two gables and the yard
            m.push(0, 0, 0, side * math.pi / 2)
            for i in range(2):
                if r.random() < .8:
                    window(m, (i - .5) * d * .45, z, .95, 1.3, r, -w / 2, 0, r.choices(['glass', 'lit'], [3, 1.2])[0])
            m.pop()
        m.push(0, 0, 0, math.pi)
        for i in range(cols):
            window(m, at(i), z, .95, 1.3, r, -d / 2, 0, r.choices(['glass', 'lit'], [3, 1])[0])
        m.pop()
    if kind == 'timber':
        for level in range(1, n):
            z = level * H + .1
            for k in range(cols + 1):
                x = -w / 2 + k * w / cols
                m.box(x, -d / 2 - .03, z, .24, .2, H, '#4a3226')
            for k in (0, cols - 1):
                m.rod((-w / 2 + k * w / cols + .1, -d / 2 - .06, z + .1), (-w / 2 + (k + 1) * w / cols - .1, -d / 2 - .06, z + H - .1), .1, '#4a3226')
            for zz in (z, z + H - .25):
                m.box(0, -d / 2 - .04, zz, w + .1, .2, .24, '#4a3226')
    o = .55
    if kind in ('side', 'timber'):
        rise = d * r.uniform(.42, .55)
        m.prism([(-d / 2, h), (d / 2, h), (0, h + rise)], 'x', -w / 2, w / 2, skin)
        for s in (-1, 1):
            courses(m, -w / 2 - .3, w / 2 + .3, s * (d / 2 + o), h - o * rise / (d / 2), 0, h + rise, 9, r)
            m.box(0, s * (d / 2 + o + .05), h - o * rise / (d / 2) - .12, w + .6, .2, .18, '#d8d2c2')
        m.box(0, 0, h + rise - .02, w + .66, .42, .22, '#8a4232', .08)
        for x in ([-w * .25, w * .25] if w > 7 and r.random() < .7 else [0] if r.random() < .6 else []):
            dormer(m, x, -d / 2 + .7, h + .25, r)
        chimney(m, r.choice([-1, 1]) * w * .3, d * .14, h + rise * .5, 1.5 + rise * .35, r)
    elif kind in ('gable', 'step'):
        rise = w * r.uniform(.62, .80)
        m.prism([(-w / 2, h), (w / 2, h), (0, h + rise)], 'y', -d / 2, d / 2, skin)
        m.push(0, 0, 0, math.pi / 2)
        for s in (-1, 1):
            courses(m, -d / 2 + (.25 if kind == 'step' else -.3), d / 2 + .2, s * (w / 2 + .4), h - .4 * rise / (w / 2), 0, h + rise, 9, r)
        m.box(0, 0, h + rise - .02, d + .3, .42, .2, '#8a4232', .08)
        m.pop()
        if kind == 'step':
            k = 5
            for i in range(k):
                ww = w * (1 - i / k) + .5
                m.box(0, -d / 2 + .1, h + i * rise / k, ww, .55, rise / k + .55, 'brickwall', .05)
                for s in (-1, 1):
                    m.box(s * (ww / 2 - .3), -d / 2 + .1, h + (i + 1) * rise / k + .5, .7, .7, .14, '#efe6d2')
        window(m, 0, h + rise * .18, 1.0, 1.25, r, -d / 2 - (.18 if kind == 'step' else 0), style, r.choice(['lit', 'glass']))
        chimney(m, w * .2, d * .22, h + rise * .45, 2.2, r)
    elif kind in ('mansard', 'hip', 'store'):
        if kind == 'hip':
            e, rise, t = o, w * .30, .18
        else:
            e, rise, t = .35, 2.6, .74
        base, top = [(-w / 2 - e, -d / 2 - e), (w / 2 + e, -d / 2 - e), (w / 2 + e, d / 2 + e), (-w / 2 - e, d / 2 + e)], None
        tx, ty = (w / 2 + e) * (t if kind != 'hip' else .45), (d / 2 + e) * (t if kind != 'hip' else .02)
        for i in range(8):
            a, b = i / 8, (i + 1) / 8
            ring = lambda q, out: [(sx * ((w / 2 + e) * (1 - q) + tx * q + out), sy * ((d / 2 + e) * (1 - q) + ty * q + out), h + rise * q) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            p = ring(a, .12) + ring(b, 0)
            m.add(p, [(j, (j + 1) % 4, (j + 1) % 4 + 4, j + 4) for j in range(4)], 'roof')
        m.add([(-tx, -ty, h + rise), (tx, -ty, h + rise), (tx, ty, h + rise), (-tx, ty, h + rise)], [(0, 1, 2, 3)], '#6b6f70')
        m.box(0, 0, h - .1, w + .8, d + .8, .2, '#efe6d2', .05)
        if kind != 'hip':
            for i in range(cols):
                m.box(at(i) * .86, -d / 2 + .3, h + .35, 1.5, 1.2, 1.7, '#efe6d2', .06)
                m.box(at(i) * .86, -d / 2 - .22, h + .6, .95, .3, 1.15, r.choice(['lit', 'glass']))
            m.box(w * .2, d * .1, h + rise, 1.4, 1.4, .8, '#9aa0a0', .06)
        chimney(m, w * .22, 0, h + rise * (.6 if kind == 'hip' else 1), 1.6, r)
    else:
        m.box(0, 0, h - .05, w + .3, d + .3, .5, '#d9cfba', .06)
        m.box(0, 0, h + .2, w - .4, d - .4, .28, '#77706a')
        pick = r.random()
        if pick < .5:                         # a garden on the roof
            m.box(-w * .2, 0, h + .45, w * .4, d * .6, .35, '#7a5a3c', .05)
            for _ in range(14):
                m.ball(-w * .2 + r.uniform(-.17, .17) * w, r.uniform(-.27, .27) * d, h + .95, r.uniform(.25, .5), r.choice(['leaf', '#7c9a48', '#d2564a']), 1, 1, .3, r)
            m.box(w * .25, 0, h + .45, 1.5, .6, .4, '#b98652', .05)
        else:
            for i in range(3):
                m.push(-w * .25 + i * w * .25, 0, h + .5, 0, 1, .5)
                m.box(0, 0, 0, w * .2, 2.2, .1, '!#243a5c')
                m.pop()
        m.box(w * .25, d * .25, h + .4, 2, 2.2, 1.9, '#c9bda6', .06)
    if r.random() < .5:                       # aerial or dish
        x, z = r.uniform(-.3, .3) * w, h + 2.4
        m.rod((x, 0, h), (x, 0, z + 2.6), .035, '#5b6468')
        for k in range(3):
            m.rod((x - .5 + k * .1, 0, z + 1.6 + k * .3), (x + .5 - k * .1, 0, z + 1.6 + k * .3), .03, '#5b6468')
    return m, (w, d, skin)


def shed(seed):
    r, m = random.Random(seed), M(f'shed-{seed}')
    w, d = r.uniform(3, 4.6), r.uniform(2.6, 3.4)
    c = r.choice(['#8a5d3c', '#6f8f86', '#b7583f', '#c8a25a', '#54707a'])
    m.box(0, 0, 0, w, d, 2.2, c, .04)
    for i in range(int(w / .45)):
        m.box(-w / 2 + .22 + i * .45, -d / 2 - .02, 0, .05, .08, 2.2, '#4b382c')
    m.box(-w * .15, -d / 2 - .05, 0, 1, .16, 1.8, '#efe6d2')
    window(m, w * .28, .9, .6, .6, r, -d / 2, 0, r.choice(['lit', 'glass']))
    m.prism([(-d / 2 - .3, 2.1), (d / 2 + .3, 2.1), (0, 3.3)], 'x', -w / 2 - .25, w / 2 + .25, 'roof')
    return m, (w, d)


def garages(seed):
    r, m = random.Random(seed), M(f'garages-{seed}')
    n = r.choice([3, 4])
    w = n * 3.1
    m.box(0, 0, 0, w, 5, 2.7, '#cfc4ae', .06)
    m.box(0, -.1, 2.7, w + .4, 5.5, .2, '#6c6a66', .04)
    for i in range(n):
        m.box(-w / 2 + 1.55 + i * 3.1, -2.52, .05, 2.6, .12, 2.2, r.choice(['#3f7f86', '#c9573a', '#e0b04a', '#8f9a9a', '#3e5f8a']), .03)
        for k in range(4):
            m.box(-w / 2 + 1.55 + i * 3.1, -2.6, .5 + k * .45, 2.5, .05, .05, '#2b3336')
    return m, (w, 5)


# ------------------------------------------------------------------ green
def tree(seed, kind='leaf'):
    r, m = random.Random(seed), M(f'tree-{kind}-{seed}')
    shape = 'round' if kind != 'pine' else 'pine'
    if shape == 'pine':
        m.cyl(0, 0, 0, .22, 1.4, '#6b4a34', 7)
        for i in range(6):
            q = i / 6
            m.cyl(0, 0, 1 + q * 5.2, 1.9 * (1 - q) + .25, 1.5, '#3f6a4a' if i % 2 else '#4a7a50', 9, .05 + .9 * (1 - q) * .5)
        return m
    h = r.uniform(1.8, 2.8)
    m.cyl(0, 0, 0, .30, h + 1, '#6b4a34', 7, .18)
    for _ in range(4):
        a = r.uniform(0, 6.3)
        m.rod((0, 0, h * .8), (math.cos(a) * 1.3, math.sin(a) * 1.3, h + 1.3), .09, '#6b4a34')
    R = r.uniform(1.6, 2.2)
    hubs = [(0, 0, h + R * .9, R)] + [(math.cos(a) * R * .62, math.sin(a) * R * .62, h + R * r.uniform(.45, 1.1), R * r.uniform(.5, .72)) for a in [i * 1.26 + r.random() for i in range(5)]]
    for x, y, z, s in hubs:
        m.ball(x, y, z, s * .92, kind, 2, .92, .35, r)
        for _ in range(26):
            u = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
            if u.z < -.5:
                continue
            k = r.uniform(.16, .34)
            m.ball(x + u.x * s, y + u.y * s, z + u.z * s * .92, k, kind, 1, .8, .5, r)
    return m


def bush(seed, kind='leaf'):
    r, m = random.Random(seed), M(f'bush-{seed}')
    for _ in range(9):
        m.ball(r.uniform(-.6, .6), r.uniform(-.4, .4), .35, r.uniform(.28, .55), kind, 1, .9, .5, r)
    return m


def bed(seed):
    """A vegetable bed: this land eats its own cabbage."""
    r, m = random.Random(seed), M(f'bed-{seed}')
    m.box(0, 0, 0, 3.4, 1.5, .22, '#6a4a34', .05)
    c = r.choice(['#7fa045', '#a9c05a', '#d2564a', '#e8b04a', '#8a5a86'])
    for i in range(6):
        for k in range(2):
            m.ball(-1.4 + i * .56, -.35 + k * .7, .32, .24, c if r.random() < .6 else '#6f9440', 1, .8)
    return m


# ------------------------------------------------------------------ wheels
def wheels(m, xs, y, r=.38):
    for x in xs:
        for s in (-1, 1):
            m.push(x, s * y, r, 0, 1, math.pi / 2)
            m.cyl(0, 0, -.13, r, .26, '#22262a', 12)
            m.cyl(0, 0, -.15, r * .5, .30, '#c9cdca', 8)
            m.pop()


def car(seed):
    r, m = random.Random(seed), M(f'car-{seed}')
    van = seed % 3 == 2
    L = 4.4 if van else 3.7
    m.box(0, 0, .35, L, 1.75, .85, 'car', .16)
    if van:
        m.box(-.25, 0, 1.0, L - .6, 1.66, 1.3, 'car', .16)
        m.box(L / 2 - .78, 0, 1.25, .5, 1.5, .75, 'glass', .05)
        m.box(-.2, 0, 1.45, L - 2.2, 1.7, .55, '#f4eee0')
    else:
        m.prism([(-1.35, 1.1), (1.05, 1.1), (.55, 1.85), (-1.0, 1.85)], 'y', -.74, .74, 'glass')
        m.box(-.22, 0, 1.80, 1.6, 1.5, .12, 'car', .05)
        m.box(-.2, 0, 1.1, .12, 1.53, .72, 'car')
    for s in (-1, 1):
        m.box(L / 2, s * .6, .7, .08, .32, .22, 'bulb')
        m.box(-L / 2, s * .6, .7, .08, .32, .2, '*#d23a2a')
    m.box(L / 2, 0, .38, .14, 1.7, .22, '#dfe2dd', .04)
    wheels(m, (-L * .30, L * .30), .82)
    return m


def tram(one='#c33b2e', two='#f2e6c8'):
    m = M('tram')
    for k, x in enumerate((-7.4, 0, 7.4)):
        m.box(x, 0, .5, 6.9, 2.5, 1.35, one, .18)
        m.box(x, 0, 1.8, 6.9, 2.5, 1.45, two, .12)
        for i in range(5):
            m.box(x - 2.6 + i * 1.3, 0, 2.0, 1.02, 2.56, .95, 'lit', .05)
        m.box(x, 0, 3.2, 6.6, 2.2, .35, '#8b9497', .14)
        m.box(x, 0, .32, 5.5, 2.0, .3, '#2b3032')
        wheels(m, (x - 1.9, x + 1.9), 1.0, .42)
        if k < 2:
            m.box(x + 3.7, 0, .7, .7, 2.1, 2.4, '#39424a', .05)
    for s in (-1, 1):
        m.box(s * 10.85, 0, 1.95, .16, 2.1, 1.1, 'glass', .05)
        m.box(s * 10.88, 0, 3.05, .12, 1.3, .34, 'lit')
        for y in (-.8, .8):
            m.ball(s * 10.85, y, .95, .16, 'bulb', 1)
    for s in (-1, 1):
        m.rod((0, s * .5, 3.5), (1.1, s * .5, 4.4), .05, '#33393c')
        m.rod((1.1, s * .5, 4.4), (.2, s * .5, 5.3), .05, '#33393c')
    m.rod((.2, -1, 5.3), (.2, 1, 5.3), .06, '#33393c')
    return m


def bike():
    m = M('bike')
    for x in (-.55, .55):
        for i in range(10):
            a, b = i * .628, (i + 1) * .628
            m.rod((x + math.cos(a) * .36, 0, .38 + math.sin(a) * .36), (x + math.cos(b) * .36, 0, .38 + math.sin(b) * .36), .035, '#25292c')
    for p, q in (((-.55, 0, .38), (-.1, 0, .9)), ((-.1, 0, .9), (.45, 0, .9)), ((.45, 0, .9), (.55, 0, .38)), ((-.55, 0, .38), (.0, 0, .4)), ((0, 0, .4), (.45, 0, .9)), ((.45, -.25, 1.1), (.45, .25, 1.1))):
        m.rod(p, q, .04, 'car')
    return m


# ------------------------------------------------------------------ street things
def lamp():
    m = M('lamp')
    m.cyl(0, 0, 0, .16, .5, '#26343a', 8)
    m.rod((0, 0, 0), (0, 0, 4.2), .07, '#26343a', 6)
    m.cyl(0, 0, 4.2, .18, .5, 'bulb', 8, .26)
    m.cyl(0, 0, 4.7, .36, .25, '#26343a', 8, .05)
    return m


def bench():
    m = M('bench')
    for i in range(3):
        m.box(0, -.25 + i * .22, .5, 2, .18, .07, '#b07a48')
    for i in range(2):
        m.box(0, .32, .75 + i * .24, 2, .07, .18, '#b07a48')
    for x in (-.8, .8):
        m.box(x, 0, 0, .1, .6, .5, '#2c3a40')
    return m


def column():
    m = M('poster column')
    m.cyl(0, 0, 0, .8, .4, '#55615f', 16)
    m.cyl(0, 0, .4, .72, 2.6, '#e9dfc6', 16)
    for i, c in enumerate(('#c9402f', '#2d6f86', '#e2b24a', '#2f78c9', '#f6f1e4')):
        m.push(0, 0, 0, i * 1.25)
        m.box(0, -.72, .9 + (i % 2) * .3, .7, .08, 1.3, c)
        m.pop()
    m.cyl(0, 0, 3.0, .95, .3, '#3f6b5f', 16)
    m.ball(0, 0, 3.3, .7, '#3f6b5f', 2, .7)
    return m


def stall(seed):
    r, m = random.Random(seed), M(f'stall-{seed}')
    c = ['#c9402f', '#2d6f86', '#e0a02c', '#3f7a4f', '#2b57a0', '#a34a7a'][seed % 6]
    m.box(0, 0, 0, 3.4, 1.5, .95, '#a9764a', .05)
    for i in range(7):
        for k in range(3):
            m.ball(-1.4 + i * .46, -.5 + k * .42, 1.05, .2, ['#e2662f', '#d23a3a', '#8fb04a', '#f0c23e', '#b9c6cc', '#c07a9a'][(seed + i // 2) % 6], 1)
    for x in (-1.7, 1.7):
        for y in (-.9, .9):
            m.rod((x, y, 0), (x, y, 2.5), .05, '#6b4a34')
    n = 8
    for i in range(n):
        a, b = -2 + i * 4 / n, -2 + (i + 1) * 4 / n
        q = c if i % 2 else '#f6efe0'
        m.add([(a, -1.5, 2.3), (b, -1.5, 2.3), (b, 0, 3.2), (a, 0, 3.2), (a, 1.4, 2.4), (b, 1.4, 2.4), (a, -1.5, 2.0), (b, -1.5, 2.0)], [(0, 1, 2, 3), (3, 2, 5, 4), (6, 7, 1, 0)], q)
    return m


def crates(seed):
    r, m = random.Random(seed), M(f'crates-{seed}')
    for i in range(r.randint(4, 8)):
        x, y, z = r.choice([-1, 0, 1]), r.choice([-.5, .5]), r.choice([0, 0, .62])
        m.push(x, y, z, r.uniform(-.15, .15))
        m.box(0, 0, 0, .9, .8, .58, r.choice(['#b98a55', '#8f6a42', '#4f8a8f', '#c8623a']), .04)
        m.pop()
    m.cyl(1.9, 0, 0, .36, .95, '#3e6a86', 12)
    return m


def washing(seed):
    """Monday is washing day, and here one washes shirts."""
    r, m = random.Random(seed), M(f'washing-{seed}')
    for x in (-2.6, 2.6):
        m.rod((x, 0, 0), (x, 0, 2.5), .06, '#8b9497')
        m.rod((x, -.5, 2.4), (x, .5, 2.4), .05, '#8b9497')
    for y in (-.4, .4):
        m.rod((-2.6, y, 2.4), (2.6, y, 2.4), .02, '#efe9da')
        c = r.choice(['#2f78c9', '#d23c33', '#f0872a', '#f4eee0', '#e0b23e', '#4f9a7a'])
        for i in range(5):
            x = -2.0 + i * 1.0
            k = c if r.random() < .8 else '#f4eee0'
            m.box(x, y, 1.45, .55, .05, .93, k)
            m.box(x, y, 2.05, .92, .05, .32, k)
    return m


def flag(c1, c2, h=7.0):
    m = M('flag')
    m.rod((0, 0, 0), (0, 0, h), .07, '#e9e2d0', 6)
    m.ball(0, 0, h + .1, .16, '#e6b84a', 1)
    n = 9
    top = lambda i: (.08 + i * .34, math.sin(i * .8) * .22 * i / n)
    for i in range(n):
        (xa, ya), (xb, yb) = top(i), top(i + 1)
        for k, c in enumerate((c1, c2)):
            z1, z0 = h - .15 - k * .95 - i * .03, h - .15 - (k + 1) * .95 - i * .03
            m.add([(xa, ya, z0), (xb, yb, z0 - .03), (xb, yb, z1 - .03), (xa, ya, z1)], [(0, 1, 2, 3)], c, True)
    return m


def goal(w=6.0, h=2.4, d=1.8):
    m = M('goal')
    for x in (-w / 2, w / 2):
        m.rod((x, 0, 0), (x, 0, h), .11, '#fbf8ee', 6)
        m.rod((x, 0, h), (x, d * .5, h), .05, '#fbf8ee')
        m.rod((x, d * .5, h), (x, d, 0), .05, '#fbf8ee')
    m.rod((-w / 2, 0, h), (w / 2, 0, h), .11, '#fbf8ee', 6)
    step = .5
    for i in range(int(w / step) + 1):
        x = -w / 2 + i * step
        m.rod((x, d * .5, h), (x, d, 0), .018, '#f4f0e4')
    for k in range(6):
        q = k / 5
        m.rod((-w / 2, d * (.5 + .5 * q), h * (1 - q)), (w / 2, d * (.5 + .5 * q), h * (1 - q)), .018, '#f4f0e4')
    for s in (-1, 1):
        for k in range(1, 5):
            m.rod((s * w / 2, 0, h * k / 5), (s * w / 2, d * (1 - .5 * k / 5), h * k / 5), .018, '#f4f0e4')
    return m


def mast(h=14):
    m = M('floodlight')
    m.cyl(0, 0, 0, .6, .6, '#8d8a80', 8)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        m.rod((sx * .5, sy * .5, 0), (sx * .2, sy * .2, h), .07, '#59666b')
    for i in range(9):
        a, b = h * i / 9, h * (i + 1) / 9
        ka, kb = .5 - .3 * i / 9, .5 - .3 * (i + 1) / 9
        s = 1 if i % 2 else -1
        m.rod((-ka * s, -ka, a), (kb * s, -kb, b), .045, '#59666b')
        m.rod((ka, -ka * s, a), (kb, kb * s, b), .045, '#59666b')
    m.push(0, 0, h, 0, 1, .35)
    m.box(0, 0, 0, 2.9, .3, 1.9, '#3a464b', .05)
    for i in range(4):
        for k in range(3):
            m.cyl(-1.05 + i * .7, 0, .3 + k * .58, .01, .01, 'flood', 6)
            m.ball(-1.05 + i * .7, -.18, .34 + k * .58, .24, 'flood', 1)
    m.pop()
    return m


def stand(w, c, rows=4):
    m = M('stand')
    for i in range(rows):
        m.box(0, i * .9, 0, w, .9, .5 + i * .5, '#b7ad9b', .04)
        m.box(0, i * .9 + .1, .5 + i * .5, w - .3, .35, .28, c, .05)
    for x in (-w / 2, 0, w / 2):
        m.rod((x, rows * .9, 0), (x, rows * .9, rows * .5 + 3.0), .08, '#59666b')
    m.add([(-w / 2 - .4, -.2, rows * .5 + 2.6), (w / 2 + .4, -.2, rows * .5 + 2.6), (w / 2 + .4, rows * .9 + .5, rows * .5 + 3.3), (-w / 2 - .4, rows * .9 + .5, rows * .5 + 3.3)], [(0, 1, 2, 3)], c)
    return m


# ------------------------------------------------------------------ water
def hull(m, L, B, H, c1, c2, deck='#b98a55', bow=.35, z=-.25):
    """Loft of a boat along x, bow to the right."""
    n, prof = 14, [(0.0, .35), (.25, .80), (.62, .97), (1.0, 1.0)]
    rings = []
    for i in range(n + 1):
        t = i / n
        k = 1 - max(0, (t - (1 - bow)) / bow) ** 2.1 if t > 1 - bow else .82 + .18 * min(1, t / .25)
        lift = .55 * max(0, t - .45) ** 2 * 4 * H * .35
        ring = []
        for zz, ww in prof:
            ring.append((-L / 2 + t * L + (zz * .06 * L if t > .8 else 0) * (t - .8) * 5, max(.02, k * (ww if t < .999 else .02)) * B / 2, z + zz * (H + lift)))
        rings.append(ring)
    pts, faces, upper = [], [], []
    for ring in rings:
        pts += [(x, -y, zz) for x, y, zz in ring] + [(x, y, zz) for x, y, zz in reversed(ring)]
    q = len(prof) * 2
    for i in range(n):
        for j in range(q - 1):
            f = (i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j)
            (upper if j in (2, 4) else faces).append(f[::-1] if True else f)
    m.add(pts, faces + [tuple(range(q))], c1, True)
    m.add(pts, upper, c2, True)
    dk = [((i + 1) * q - 1 - 3, i * q + len(prof) - 1, (i + 1) * q + len(prof) - 1, (i + 1) * q + len(prof)) for i in range(n)]
    m.add([(x, y * .94, zz - .12) for x, y, zz in pts], [(i * q + 3, (i + 1) * q + 3, (i + 1) * q + 4, i * q + 4) for i in range(n)], deck)


def cutter(seed):
    r, m = random.Random(seed), M(f'cutter-{seed}')
    c1, c2 = r.choice([('#26506e', '#f4eee0'), ('#a33a2c', '#f4eee0'), ('#2f6b5a', '#f2d37e'), ('#efe6d2', '#c8552f')])
    hull(m, 11, 3.8, 1.5, c1, c2)
    m.box(-2.2, 0, 1.1, 2.6, 2.2, 1.9, '#f6f1e4', .1)
    m.box(-2.2, 0, 1.95, 2.66, 2.26, .7, 'glass', .05)
    m.box(-2.2, 0, 3.0, 3.0, 2.6, .2, c1, .06)
    m.rod((.6, 0, 1), (.6, 0, 7), .1, '#8a5d3c', 6)
    m.rod((.6, 0, 2.2), (4.6, 0, 5.4), .07, '#8a5d3c')
    m.rod((.6, 0, 7), (5.4, 0, 1.6), .025, '#3b3b38')
    m.rod((.6, 0, 7), (-5.2, 0, 1.6), .025, '#3b3b38')
    for i in range(9):
        t = (i + .5) / 9
        m.face([(.6 + 4.8 * t, 0, 7 - 5.4 * t), (.6 + 4.8 * t + .34, 0, 7 - 5.4 * t - .38), (.6 + 4.8 * t + .05, .05, 7 - 5.4 * t - .85)], r.choice(['#d23c33', '#f0c23e', '#f4eee0', '#2f78c9']))
    for i in range(7):
        m.ball(2 + r.uniform(-.9, 1.1), r.uniform(-.9, .9), 1.35, r.uniform(.3, .5), r.choice(['#4f8f8a', '#3e6f6a', '#c8753a']), 1, .6)
    for s in (-1, 1):
        for x in (-3.6, -1, 1.6):
            m.ball(x, s * 1.95, .8, .3, '#e8622e', 1)
    return m


def sailer(seed):
    r, m = random.Random(seed), M(f'sailer-{seed}')
    hull(m, 7.5, 2.4, 1.1, r.choice(['#f6f1e4', '#2f6f86', '#a33a2c']), '#f6f1e4', '#c89a62')
    m.box(-.8, 0, .8, 2.4, 1.3, .6, '#f4eee0', .12)
    m.rod((.3, 0, .7), (.3, 0, 9.4), .07, '#d8cfba', 6)
    m.rod((.3, 0, 1.6), (-3.2, 0, 1.7), .06, '#d8cfba')
    c = r.choice(['#fbf6ea', '#fbf6ea', '#e9a24a', '#c94a3a'])
    for (a, b) in (((.15, 1.8, 9.2), -1), ((.5, 1.1, 8.6), 1)):
        x, z0, z1 = a
        n = 6
        pts = []
        for i in range(n + 1):
            t = i / n
            far = (3.2 if b < 0 else 3.0) * (1 - t)
            for k in range(4):
                u = k / 3
                pts.append((x + b * far * u, math.sin(u * 2.6) * .5 * (1 - t) + .02, z0 + (z1 - z0) * t))
        m.add(pts, [(i * 4 + k, i * 4 + k + 1, (i + 1) * 4 + k + 1, (i + 1) * 4 + k) for i in range(n) for k in range(3)], c, True)
    return m


def rowboat(seed):
    r, m = random.Random(seed), M(f'row-{seed}')
    hull(m, 3.6, 1.5, .6, r.choice(['#2f78c9', '#c9402f', '#f0c23e', '#3f7a4f', '#f4eee0']), '#f4eee0', '#a9764a')
    for x in (-.7, .5):
        m.box(x, 0, .3, .3, 1.2, .08, '#d9a86a')
    return m


def ferry():
    m = M('ferry')
    hull(m, 25, 7.5, 2.4, '#1f5a86', '#f6f1e4', '#9aa7a4', .28)
    m.box(-1.5, 0, 2.0, 17, 6.2, 2.2, '#f6f1e4', .15)
    for s in (-1, 1):
        for i in range(10):
            m.box(-9 + i * 1.65, s * 3.1, 2.7, 1.1, .1, .9, 'lit', .04)
    m.box(-1.5, 0, 4.2, 18, 7.0, .22, '#dcd5c4', .05)
    m.box(-.5, 0, 4.4, 11, 5, 1.9, '#f6f1e4', .15)
    for s in (-1, 1):
        for i in range(6):
            m.box(-4.6 + i * 1.65, s * 2.5, 4.9, 1.1, .1, .8, 'lit', .04)
    m.box(4.4, 0, 6.2, 3, 5.6, 1.7, '#f6f1e4', .15)
    m.box(4.55, 0, 6.8, 3, 5.7, .75, 'glass', .05)
    m.box(-3.2, 0, 6.2, 2.6, 2.0, 2.8, '#2f78c9', .3)
    m.box(-3.2, 0, 7.6, 2.64, 2.04, .6, '#f6f1e4', .05)
    for i in range(6):
        for s in (-1, 1):
            m.ball(-8 + i * 2.3, s * 3.55, 4.1, .36, '#e8622e', 1)
    for s in (-1, 1):
        for i in range(22):
            m.rod((-10.3 + i * .85, s * 3.35, 4.4), (-10.3 + i * .85, s * 3.35, 5.3), .035, '#f6f1e4')
        m.rod((-10.3, s * 3.35, 5.3), (-1 + 8, s * 3.35, 5.3), .05, '#f6f1e4')
    m.rod((5, 0, 7.8), (5, 0, 11.5), .08, '#f6f1e4')
    return m


def container(c):
    m = M('container')
    m.box(0, 0, 0, 6, 2.4, 2.5, c, .05)
    for i in range(14):
        for s in (-1, 1):
            m.box(-2.75 + i * .42, s * 1.22, .2, .16, .08, 2.1, c)
    return m


def truss(m, p, q, w, mt, r=.11, n=8, h=None):
    """Lattice girder from p to q."""
    p, q = V(p), V(q)
    d = (q - p).normalized()
    a = d.cross(V((0, 0, 1)))
    a = (a if a.length > .1 else V((1, 0, 0))).normalized() * w / 2
    b = d.cross(a).normalized() * (h or w) / 2
    c = [a + b, a - b, -a - b, -a + b]
    for o in c:
        m.rod(p + o, q + o, r, mt)
    for i in range(n):
        u, v = p + (q - p) * i / n, p + (q - p) * (i + 1) / n
        for k in range(4):
            x, y = c[k], c[(k + 1) % 4]
            m.rod(u + (x if i % 2 else y), v + (y if i % 2 else x), r * .6, mt)
            m.rod(v + x, v + y, r * .6, mt)


def crane(c='#e9a52c'):
    """Quay crane on a portal, arm over the water (+y)."""
    m = M('crane')
    for x in (-3, 3):
        for y in (-2.6, 2.6):
            truss(m, (x, y, 0), (x * .5, y * .5, 10), .8, c, .10, 7)
            m.box(x, y, 0, 1.3, 1.6, .7, '#39444a', .08)
    m.box(0, 0, 10, 5, 4.4, .6, c, .08)
    m.cyl(0, 0, 10.6, 1.5, .8, '#39444a', 14)
    m.box(0, -1.2, 11.4, 3.6, 5.4, 3.1, c, .2)
    m.box(1.2, 1.9, 12, 1.5, 1.6, 1.9, 'glass', .1)
    m.box(0, -3.9, 11.2, 3, 1.4, 2.2, '#4b5458', .15)
    truss(m, (0, 1, 13), (0, 19, 22.5), 1.3, c, .10, 12)
    truss(m, (0, -2, 14), (0, -1, 20), 1.0, c, .09, 4)
    m.rod((0, -1, 20), (0, 19, 22.6), .06, '#30383b')
    m.rod((0, 19, 22.4), (0, 19, 8.6), .05, '#30383b')
    m.box(0, 19, 7.8, .7, .5, .9, '#c9402f', .08)
    return m


def gantry(c='#d9553a', w=26, h=23):
    """The big yard crane: one can see it from the whole bay."""
    m = M('gantry')
    for s in (-1, 1):
        for y in (-4, 4):
            truss(m, (s * w / 2, y, 0), (s * w / 2, y * .45, h), 1.4, c, .16, 12)
            m.box(s * w / 2, y, 0, 1.9, 3, 1, '#39444a', .1)
        truss(m, (s * w / 2, -4, 1.6), (s * w / 2, 4, 1.6), .8, c, .1, 4)
    for y in (-1.5, 1.5):
        truss(m, (-w / 2 - 4, y, h + .8), (w / 2 + 4, y, h + .8), 1.7, c, .16, 18)
    m.box(w * .12, 0, h + 1.8, 4, 4.6, 2.2, '#f2e6c8', .15)
    m.box(w * .12, -2.3, h + 2.4, 3, .2, 1, 'glass')
    for y in (-.6, .6):
        m.rod((w * .12, y, h + .5), (w * .12, y, h * .62), .06, '#30383b')
    m.box(w * .12, 0, h * .56, 2, 2, 1.2, '#39444a', .1)
    return m


def gull(seed):
    m = M(f'gull-{seed}')
    u = [.35, .1, .5][seed % 3]
    m.ball(0, 0, 0, .22, '#fbf8ee', 1, .8)
    m.ball(.25, 0, .06, .13, '#fbf8ee', 1)
    for s in (-1, 1):
        m.add([(.12, 0, .05), (-.2, 0, .05), (-.05, s * .7, .05 + u), (.15, s * .7, .05 + u), (-.25, s * 1.5, .05 + u * .55)], [(0, 1, 2, 3), (3, 2, 4)], '#fbf8ee')
    return m


def cloud(seed, flat=.55):
    r, m = random.Random(seed), M(f'cloud-{seed}')
    for i in range(26):
        a, k = r.uniform(0, 6.28), math.sqrt(r.random())
        m.ball(math.cos(a) * k * 2.1, math.sin(a) * k * 1.0, r.uniform(-.1, .5) * (1 - k * .6), r.uniform(.45, .85) * (1.15 - .6 * k), 'cloud', 3, .8, .5, r)
    return m


def wheel(R=12.5):
    """The fair has come: an event one can see from everywhere."""
    m = M('big wheel')
    for s in (-1, 1):
        for x in (-6, 6):
            m.rod((x, s * 2.2, 0), (0, s * 1.5, R + 3), .28, '#f4eee0', 6)
        m.box(0, s * 2.2, 0, 15, 1.4, .6, '#8a5d3c', .06)
    n = 16
    for s in (-1, 1):
        for i in range(n):
            a, b = i * 2 * math.pi / n, (i + 1) * 2 * math.pi / n
            p, q = (R * math.cos(a), s * .9, R + 3 + R * math.sin(a)), (R * math.cos(b), s * .9, R + 3 + R * math.sin(b))
            m.rod(p, q, .14, '#d8452f' if i % 2 else '#f4eee0', 6)
            m.rod((0, s * .9, R + 3), p, .06, '#f4eee0')
            m.ball(p[0], s * 1.1, p[2], .26, 'bulb', 1)
            m.ball((p[0] + q[0]) / 2, s * 1.1, (p[2] + q[2]) / 2, .2, 'bulb', 1)
            k = .55
            m.rod((p[0] * k, s * .9, R + 3 + (p[2] - R - 3) * k), (q[0] * k, s * .9, R + 3 + (q[2] - R - 3) * k), .06, '#f4eee0')
    for i in range(n):
        a = i * 2 * math.pi / n
        x, z = R * math.cos(a), R + 3 + R * math.sin(a)
        c = ['#d8452f', '#2f78c9', '#e6b84a', '#3f8f6a'][i % 4]
        m.rod((x, -.9, z), (x, .9, z), .08, '#39444a')
        m.cyl(x, 0, z - 2.0, .85, .9, c, 12, 1.05)
        m.cyl(x, 0, z - .5, 1.15, .6, c, 12, .15)
        for s in (-1, 1):
            m.rod((x + s * .9, 0, z - 1.2), (x + s * .9, 0, z - .4), .05, '#f4eee0')
    m.push(0, 0, R + 3, 0, 1, math.pi / 2)
    m.cyl(0, 0, -1.6, 1.3, 3.2, '#e6b84a', 20)
    m.pop()
    return m


def tower_ball():
    """The water tower of Unterhafen. They ran out of money for a round tank with a roof, so it became a football."""
    m = M('water tower')
    for i in range(6):
        a = i * math.pi / 3
        m.rod((4.4 * math.cos(a), 4.4 * math.sin(a), 0), (3.0 * math.cos(a), 3.0 * math.sin(a), 16), .32, '#8f9a9a', 8)
        b = a + math.pi / 3
        for z, k in ((5, 3.96), (10, 3.52)):
            m.rod((k * math.cos(a), k * math.sin(a), z), (k * math.cos(b), k * math.sin(b), z), .14, '#8f9a9a')
            m.rod((k * math.cos(a), k * math.sin(a), z), ((k + .44) * math.cos(b), (k + .44) * math.sin(b), z - 5), .08, '#8f9a9a')
    m.cyl(0, 0, 0, 1.1, 16, '#b9b2a2', 14)
    m.cyl(0, 0, 15.4, 4.2, .5, '#8f9a9a', 24)
    m.ball(0, 0, 20.4, 5.6, '#f6f1e4', 4)
    v, _ = ico(1)
    for p in v[:12]:
        u = V(p).normalized()
        a = u.orthogonal().normalized()
        b = u.cross(a)
        pts = [u * 5.66 * 0 + (u + (a * math.cos(t) + b * math.sin(t)) * .36).normalized() * 5.67 for t in [i * math.pi / 2.5 for i in range(5)]]
        c = (u * 5.72)
        m.add([(q.x, q.y, q.z + 20.4) for q in pts] + [(c.x, c.y, c.z + 20.4)], [(i, (i + 1) % 5, 5) for i in range(5)], '#22303a', True)
    return m


def puff(seed):
    r, m = random.Random(seed), M(f'smoke-{seed}')
    for i in range(9):
        t = i / 8
        m.ball(t * 7 + r.uniform(-.2, .2), r.uniform(-.3, .3), t * t * 2.6 + t * 1.5, .5 + t * 1.5, 'cloud', 2, .85, .5, r)
    return m


def tent(one, two='#f4eee0', r0=3.0):
    m = M('tent')
    n = 16
    for i in range(n):
        a, b = i * 2 * math.pi / n, (i + 1) * 2 * math.pi / n
        c = one if i % 2 else two
        P = lambda t, r, z: (r * math.cos(t), r * math.sin(t), z)
        m.add([P(a, r0, 0), P(b, r0, 0), P(b, r0, 2.4), P(a, r0, 2.4), P(b, r0 * 1.12, 2.3), P(a, r0 * 1.12, 2.3), P(b, .1, 5.2), P(a, .1, 5.2)], [(0, 1, 2, 3), (5, 4, 6, 7)], c)
    m.rod((0, 0, 5), (0, 0, 6.6), .06, '#f4eee0')
    m.box(.5, 0, 6.0, 1, .06, .55, one)
    return m


def sheep(seed):
    """The dyke is mown by the reserve team."""
    r, m = random.Random(seed), M(f'sheep-{seed}')
    for _ in range(12):
        m.ball(r.uniform(-.45, .45), r.uniform(-.2, .2), .75 + r.uniform(-.12, .2), r.uniform(.28, .38), '#efe8d8', 1, .9, .4, r)
    m.ball(.78, 0, .95, .24, '#2f2a28', 2, .9)
    for s in (-1, 1):
        m.ball(.72, s * .24, 1.08, .1, '#2f2a28', 1)
        for x in (-.35, .35):
            m.rod((x, s * .2, 0), (x, s * .2, .5), .06, '#2f2a28')
    return m


def kiosk():
    m = M('kiosk')
    m.box(0, 0, 0, 3.4, 2.6, 2.6, '#f4eee0', .08)
    m.box(0, -1.34, 1.1, 2.4, .2, 1.1, 'lit')
    m.box(0, -1.6, .95, 2.9, .7, .12, '#b98652', .03)
    awning(m, 0, -1.3, 2.35, 3.4, '#2f78c9', random.Random(2))
    m.box(0, 0, 2.6, 3.8, 3.0, .25, '#2f78c9', .05)
    m.push(0, -.2, 3.0, .3, 1, .5)
    m.cyl(0, 0, 0, .34, 1.9, '#d8683a', 10, .34)
    m.pop()
    return m
