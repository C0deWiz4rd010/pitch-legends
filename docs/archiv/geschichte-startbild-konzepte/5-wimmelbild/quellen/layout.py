"""Where everything lies: coast, streets, places, ways. Pure numbers, no Blender."""
import math
import numpy as np

COAST = [(-300, -250), (-300, 60), (-190, 68), (-150, 82), (-122, 90), (-92, 91), (-67, 86), (-63, 62), (-59, 31), (-18, 31), (-18, 70), (-7, 70), (-7, 31), (58, 31), (62, 60), (62, 86), (55, 97), (36, 100), (18, 108), (11, 125), (20, 138), (48, 145), (90, 145), (111, 133), (110, 112), (108, 94), (160, 90), (200, 82), (300, 60), (300, -250)]
ROUND = range(18, 26)
STREETS = {   # name: (width, kind, points)
    'hafen': (8.6, 'tram', [(-300, -36), (-230, -27), (-170, -18), (-112, -4), (-62, 9), (-20, 14), (28, 15), (72, 8), (120, -6), (172, -14), (230, -20), (300, -26)]),
    'schul': (6, 'cobble', [(-30, -150), (-28, -110), (-26, -84), (-22, -62), (-14, -44), (-6, -34)]),
    'ring': (6.8, 'road', [(-300, -92), (-240, -84), (-150, -72), (-100, -67), (-54, -76), (0, -80), (50, -77), (80, -72), (110, -68), (160, -76), (240, -84), (300, -90)]),
    'nord': (6.6, 'road', [(82, -150), (82, -110), (80, -72), (76, -34), (72, 2), (69, 24), (68, 44), (69, 64), (72, 86), (74, 102)]),
    'werft': (6, 'road', [(-120, -150), (-112, -108), (-104, -68), (-108, -36), (-112, -4), (-106, 24), (-96, 44), (-94, 62)]),
    'buch': (5, 'cobble', [(22, -21), (44, -23), (76, -27), (110, -32), (150, -40), (200, -44), (260, -50)]),
    'west': (5, 'cobble', [(-14, -44), (-46, -42), (-76, -38), (-108, -36), (-150, -44), (-200, -54), (-260, -60)]),
    'mole': (5, 'cobble', [(74, 102), (68, 107), (62, 109)]),
    'ost': (5, 'cobble', [(120, -6), (134, 18), (140, 48), (138, 76)]),
    'fern': (5, 'road', [(172, -14), (178, 20), (174, 52), (160, 72), (138, 76)]),
    'deich': (5, 'road', [(-170, -18), (-166, 16), (-152, 42), (-124, 52), (-96, 44)]),
    'gasse': (4.4, 'cobble', [(-20, 14), (-15, 8), (-10, -1)]),
    'markt': (4.4, 'cobble', [(17, -4), (22, 5), (28, 15)]),
    'sued': (5, 'cobble', [(-20, -150), (-16, -110), (0, -80)]),
    'vorn': (4.2, 'cobble', [(-22, -62), (-6, -68), (16, -70.5), (34, -70), (43, -64)]),
    'gang': (4.2, 'cobble', [(43, -64), (43, -50), (42.4, -36), (41, -23)]),
    'kai': (4.6, 'cobble', [(-20, 14), (-32, 23), (-52, 25), (-64, 31), (-69, 40), (-73, 44)]),
    'osts': (5, 'cobble', [(140, -150), (126, -108), (110, -68), (110, -32), (120, -6)]),
}


def smooth(points, step=1.5):
    p = [np.array(q, float) for q in points]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        n = max(2, int(np.linalg.norm(c - b) / step))
        for k in range(n):
            t = k / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-2]])


LINES = {k: smooth(v[2]) for k, v in STREETS.items()}


def part(name, a, b):
    line = LINES[name]
    i, j = (int(np.argmin(((line - np.array(q)) ** 2).sum(1))) for q in (a, b))
    return line[i:j + 1] if i <= j else line[j:i + 1][::-1]


def join(*parts):
    out = [parts[0]]
    for p in parts[1:]:
        out.append(p[1:])
    return np.concatenate(out)


# The whole town is the pitch: kick-off spot, halfway line, touch lines, a penalty area in front of every school.
KICK, RING = (4, -16), 18
HOME = (23, -54)                          # your own little pitch
SCHOOL = (-50, -15.5)
GOALS = {  # name: middle of the goal line x, y, width, height, depth
    'hafen': (-49, -30.5, 64, 25, 25), 'technikum': (95.5, 16, 47, 30, 32), 'leuchtturm': (85, 117, 47, 23, 21), 'covered1': (-62, 141, 42, 18, 19), 'covered2': (137, 139, 42, 18, 19),
}
LEFT, RIGHT = -119, 127
PAINT = [(LEFT, KICK[1], RIGHT, KICK[1]), (LEFT, -130, LEFT, 84), (RIGHT, -130, RIGHT, 88), (73, 16, 124, 16), (122.5, -9, 122.5, 16), (74, -9, 122.5, -9), (74, -9, 74, 16),
         (-49 - 37, -30.5, -49 + 37, -30.5), (-49 - 37, -47, -49 - 37, -30.5), (-49 + 37, -47, -49 + 37, -30.5), (-49 - 37, -47, -49 + 37, -47)]
WAYS = {
    'next': smooth([(4, -16), (13, -8), (20, 3), (30, 11), (46, 12.4), (60, 12.5), (67, 19), (68, 34), (67.6, 50), (69, 68), (72, 86), (73, 98), (66, 105), (56, 105.5), (45, 104.6), (34, 106), (28, 111), (25.6, 117), (25, 121.4)], 1.0),
    'cage': smooth([(-11, -6), (-15, 6), (-21, 15), (-32, 23), (-52, 25.5), (-63, 31), (-68, 37)], 1.0),
    'exam': smooth([(23.5, -22), (31, -23), (39, -24.5), (42.4, -31), (43, -40), (44.5, -46), (48.5, -48)], 1.0),
}
# Places that houses keep away from: x, y, width, depth, turn
PLACES = {
    'school': (-49, -14, 62, 30, 0), 'yard': (-49, -36, 62, 15, 0), 'circle': (4, -16, 42, 40, 0), 'home pitch': (23, -54, 32, 23, 0), 'library': (60.5, -46, 31, 37, 0), 'market': (51, -4, 32, 19, -.04),
    'church': (110, -47, 22, 14, 0), 'quay': (-20, 24.5, 76, 11, 0), 'quay2': (42, 24.5, 34, 10, 0), 'pier': (-12.5, 52, 11, 40, 0), 'cage': (-79, 48, 32, 26, 0), 'yard crane': (-112, 74, 74, 32, 0),
    'technikum': (98, 32, 54, 38, 0), 'north quay': (116, 76, 62, 30, 0), 'headland': (60, 122, 104, 48, 0), 'harbour left': (-79, 74, 30, 24, 0), 'promenade': (64, 60, 12, 100, 0), 'water tower': (-134, 22, 14, 14, 0),
}

# Here nothing tall may stand, or it would hide what one has to see.
LOW = [(-26, -80, 108, 40), (-90, -56, 78, 30), (-26, -46, 62, 62), (30, -34, 46, 46), (54, 8, 22, 104), (68, -16, 62, 32), (-98, 12, 42, 30), (60, 98, 90, 30)]   # x0, y0, width, depth
NEXT = WAYS['next']


def on_way(x, y, r):
    return float(((NEXT[:, 0] - x) ** 2 + (NEXT[:, 1] - y) ** 2).min()) < r * r


def coast():
    """The quays are straight, the headland is not."""
    out = []
    n = len(COAST)
    for i in range(n):
        a, b = np.array(COAST[i], float), np.array(COAST[(i + 1) % n], float)
        if i in ROUND and (i + 1) in ROUND:
            p0, p3 = np.array(COAST[i - 1], float), np.array(COAST[(i + 2) % n], float)
            for k in range(8):
                t = k / 8
                out.append(tuple(.5 * (2 * a + (b - p0) * t + (2 * p0 - 5 * a + 4 * b - p3) * t * t + (3 * a - p0 - 3 * b + p3) * t ** 3)))
        else:
            k = max(1, int(np.linalg.norm(b - a) / 4))
            out += [tuple(a + (b - a) * j / k) for j in range(k)]
    return np.array(out)


SHORE = coast()


def inside(x, y, poly=None):
    poly = SHORE if poly is None else poly
    x, y = np.asarray(x, float), np.asarray(y, float)
    r = np.zeros(x.shape, bool)
    j = len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]
        if yi != yj:
            r ^= ((yi > y) != (yj > y)) & (x < (xj - xi) * (y - yi) / (yj - yi) + xi)
        j = i
    return r
