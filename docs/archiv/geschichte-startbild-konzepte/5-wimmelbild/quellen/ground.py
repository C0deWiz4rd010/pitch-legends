"""Paints the ground of the whole district into one picture: streets, kerbs, tracks, pitches, chalk. Numpy only."""
import math
import numpy as np
from layout import *

P = 14                                   # pixels a metre
import os
X0, X1, GY0, GY1 = (-216.0, 216.0, -122.0, 148.0) if os.environ.get('SICHT') != 'handy' else (-90.0, 170.0, -206.0, 148.0)
WIDE, TALL = int((X1 - X0) * P), int((GY1 - GY0) * P)
RNG = np.random.default_rng(7)


def hexc(t):
    return np.array([int(t[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def value(cells):
    """Soft noise over the whole picture, 0 to 1."""
    gy, gx = int((GY1 - GY0) / cells) + 3, int((X1 - X0) / cells) + 3
    g = RNG.random((gy, gx), np.float32)
    y, x = np.linspace(0, gy - 2.01, TALL, dtype=np.float32), np.linspace(0, gx - 2.01, WIDE, dtype=np.float32)
    iy, ix = y.astype(int), x.astype(int)
    fy, fx = (y - iy)[:, None], (x - ix)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    row = lambda i: g[i][:, ix] * (1 - fx) + g[i][:, ix + 1] * fx
    return row(iy) * (1 - fy) + row(iy + 1) * fy


def paint():
    n1, n2, n3, n4 = value(9), value(2.4), value(.5), value(.16)
    grain = .5 * n3 + .5 * n4
    img = np.empty((TALL, WIDE, 3), np.float32)
    lawn = np.clip(.55 * n1 + .45 * n2, 0, 1)[..., None]
    img[:] = hexc('#5f7f49') * (1 - lawn) + hexc('#8b9558') * lawn
    earth = np.clip((n2 - .56) * 6, 0, 1)[..., None]
    img[:] = img * (1 - earth * .55) + hexc('#b79a6c') * earth * .55
    yy, xx = np.mgrid[0:TALL, 0:WIDE].astype(np.float32)
    xx, yy = xx / P + X0, GY1 - yy / P
    clip = lambda v: int(max(0, v))

    def window(x, y, r):
        return slice(clip((GY1 - y - r) * P), clip((GY1 - y + r) * P) + 1), slice(clip((x - r - X0) * P), clip((x + r - X0) * P) + 1)

    def lay(mask, w, color, k=1.0):
        a = (mask * k)[..., None]
        img[w] = img[w] * (1 - a) + (hexc(color) if isinstance(color, str) else color) * a

    edge = lambda d, soft=.07: np.clip(.5 - d / soft, 0, 1)

    def rect(cx, cy, w, d, a, color, k=1.0, soft=.1):
        win = window(cx, cy, math.hypot(w, d) / 2 + 1)
        u, v = (xx[win] - cx) * math.cos(a) + (yy[win] - cy) * math.sin(a), -(xx[win] - cx) * math.sin(a) + (yy[win] - cy) * math.cos(a)
        m = edge(np.maximum(np.abs(u) - w / 2, np.abs(v) - d / 2), soft)
        lay(m, win, color, k)
        return win, u, v, m

    def slabs(cx, cy, w, d, a, color, size=1.3, dark=.84):
        win, u, v, m = rect(cx, cy, w, d, a, color)
        ju, jv = np.abs((u / size + (np.floor(v / size) % 2) * .5) % 1 - .5), np.abs(v / size % 1 - .5)
        joint = np.clip((np.maximum(ju, jv) - .455) * 30, 0, 1) * m
        tone = .90 + .2 * ((np.sin(np.floor(u / size + (np.floor(v / size) % 2) * .5) * 12.9 + np.floor(v / size) * 78.2) * 43758.5) % 1)
        img[win] *= (1 - (1 - dark) * joint)[..., None] * (1 + (tone - 1) * m)[..., None]
        return win, u, v, m

    # paved harbour front and places
    for x, y, w, d, a, c in ((-18, 23.5, 84, 16, 0, '#c9b594'), (42, 23.5, 36, 16, 0, '#c9b594'), (-12.5, 50, 11, 42, 0, '#bfae92'), (51, -4, 32, 19, -.04, '#d2b892'), (110, -47, 24, 16, 0, '#cdb896'),
                             (-49, -37, 62, 17, 0, '#c8ad8c'), (-49, -14, 62, 31, 0, '#b9a78c'), (60.5, -46, 31, 37, 0, '#cfbc9c'), (98, 34, 54, 38, 0, '#a9aaa4'), (118, 74, 62, 36, 0, '#9d9b94'), (-108, 74, 96, 36, 0, '#a39a8c'), (-79, 52, 30, 30, 0, '#9f978a'), (82, 119, 46, 26, 0, '#c9b594'), (4, -16, 41, 40, 0, '#c2a684'), (64, 62, 10, 96, 0, '#c9b594'), (-76, 76, 32, 26, 0, '#bfae92')):
        slabs(x, y, w, d, a, c, 1.5 if d > 12 else 1.2)

    # streets: for every pixel the nearest middle line, how far along and how far across
    D, S, Q, K = np.full((TALL, WIDE), 99, np.float32), np.zeros((TALL, WIDE), np.float32), np.zeros((TALL, WIDE), np.float32), np.full((TALL, WIDE), -1, np.int8)
    names = list(STREETS)
    for k, name in enumerate(names):
        half, line, s = STREETS[name][0] / 2, LINES[name], 0.0
        for a, b in zip(line[:-1], line[1:]):
            L = float(np.linalg.norm(b - a))
            w = window(*((a + b) / 2), L / 2 + half + 3)
            if xx[w].size:
                dx, dy = (b - a) / L
                px, py = xx[w] - a[0], yy[w] - a[1]
                t = np.clip(px * dx + py * dy, 0, L)
                across = -(px * dy - py * dx)
                d = np.hypot(px - t * dx, py - t * dy) - half
                near = d < D[w]
                for arr, val in ((D, d), (S, s + t), (Q, across)):
                    arr[w] = np.where(near, val, arr[w])
                K[w] = np.where(near, k, K[w])
            s += L
    full = (slice(None), slice(None))
    walk = edge(D - 1.9, .1)
    sq, qq = np.abs(S / 1.1 % 1 - .5), np.abs(D / .95 % 1 - .5)
    slab = hexc('#d0bfa2') * (.93 + .12 * n2[..., None] - .16 * (np.maximum(sq, qq) > .45)[..., None])
    lay(walk, full, slab)
    lay(edge(np.abs(D - .05) - .13, .07), full, '#ece0c8')
    road = edge(D + .05, .08)
    kinds = np.array([{'road': 0, 'tram': 1, 'cobble': 2}[STREETS[n][1]] for n in names] + [0])[K]
    asphalt = hexc('#7b7a78') * (.86 + .22 * n1 + .12 * grain)[..., None]
    row = np.floor(Q / .42)
    ju, jv = np.abs((S / .55 + row % 2 * .5) % 1 - .5), np.abs(Q / .42 % 1 - .5)
    stone = .82 + .30 * ((np.sin(np.floor(S / .55 + row % 2 * .5) * 12.9 + row * 78.2) * 43758.5) % 1)
    cobble = hexc('#a08c78') * (stone * (1 - .34 * (np.maximum(ju, jv) > .41)) * (.9 + .2 * n1))[..., None]
    lay(road * (kinds != 2), full, asphalt)
    lay(road * (kinds == 2), full, cobble)
    lay(road * np.exp(-np.maximum(0, -D) * 2.2) * .45, full, '#4c4740')           # dirt in the gutter
    dash = ((S % 5) < 2.4) * edge(np.abs(Q) - .09, .06) * road
    lay(dash * (kinds == 0), full, '#efe7d4', .8)
    for c in (-1.9, 1.9):                                                          # two tracks
        lay(edge(np.abs(Q - c) - 1.35, .1) * road * (kinds == 1), full, cobble * .86)
        for r_ in (-.72, .72):
            lay(edge(np.abs(Q - c - r_) - .13, .06) * road * (kinds == 1), full, '#4a4a4c')
            lay(edge(np.abs(Q - c - r_) - .05, .05) * road * (kinds == 1), full, '#c9cdd0')

    def zebra(name, at):
        line = LINES[name]
        i = int(np.argmin(((line - np.array(at)) ** 2).sum(1)))
        i = min(max(i, 1), len(line) - 2)
        d = line[i + 1] - line[i - 1]
        a = math.atan2(d[1], d[0])
        half = STREETS[name][0] / 2
        win = window(*line[i], half + 2)
        u, v = (xx[win] - line[i][0]) * math.cos(a) + (yy[win] - line[i][1]) * math.sin(a), -(xx[win] - line[i][0]) * math.sin(a) + (yy[win] - line[i][1]) * math.cos(a)
        lay(edge(np.abs(u) - 1.25) * edge(np.abs(v) - half + .3) * ((v / 1.1 % 1) < .55) * np.clip(grain[win] * 3 - .4, 0, 1), win, '#f6f0e0', .9)

    for name, at in (('hafen', (-54, 11)), ('hafen', (20, 15)), ('hafen', (62, 10)), ('nord', (73, 2)), ('nord', (76, 26)), ('ring', (-60, -75)), ('ring', (-10, -80)), ('ring', (70, -74)), ('werft', (-110, -28)), ('hafen', (-104, -2)), ('hafen', (112, -4)), ('nord', (78, -40)), ('ring', (100, -69)), ('schul', (-47, -40))):
        zebra(name, at)

    # pitches
    def pitch(cx, cy, w, d, a, one, two, line='#fbf7ea', bands=8, worn='#b39a63', wear=.5):
        win, u, v, m = rect(cx, cy, w + 3, d + 3, a, two)
        inner = edge(np.maximum(np.abs(u) - w / 2 - 1.2, np.abs(v) - d / 2 - 1.2))
        lay(inner * ((np.floor((u / w + .5) * bands) % 2) == 0), win, one)
        spots = np.exp(-((np.abs(u) - w / 2 + 1.6) / 2.2) ** 2 - (v / 2.6) ** 2) + .7 * np.exp(-(u / 2.4) ** 2 - (v / 1.8) ** 2)
        lay(np.clip(spots * 1.2 * (grain[win] + .35), 0, 1) * inner, win, worn, wear)
        img[win] *= (1 + (grain[win] - .5) * .22 * m)[..., None]
        L = lambda dist: edge(np.abs(dist) - .11, .07)
        box = lambda x, y, ww, dd: np.maximum(np.abs(u - x) - ww / 2, np.abs(v - y) - dd / 2)
        marks = np.maximum.reduce([L(box(0, 0, w, d)), L(u) * (np.abs(v) < d / 2), L(np.hypot(u, v) - d * .16), edge(np.hypot(u, v) - .22)] + [L(box(s * (w / 2 - w * .075), 0, w * .15, d * .56)) * (np.abs(u) < w / 2 + .1) for s in (-1, 1)] + [edge(np.hypot(u - s * (w / 2 - w * .10), v) - .18) for s in (-1, 1)])
        lay(marks * np.clip(grain[win] * 2.2, .55, 1), win, line)

    pitch(*HOME, 28, 18, 0, '#548a4c', '#467a45')
    pitch(45, 119, 29, 18.5, .10, '#b5623f', '#a95a3b', bands=1, worn='#d39a72', wear=.7)          # the ash pitch
    pitch(102, 34.0, 1, 1, 0, '#a9aaa4', '#a9aaa4')
    win, u, v, m = rect(-79, 48, 26, 18, 0, '#3f6f7c')                                            # the cage
    lay(edge(np.maximum(np.abs(u) - 11.8, np.abs(v) - 7.8)), win, '#c9633f')
    for dist in (np.maximum(np.abs(u) - 11.8, np.abs(v) - 7.8), np.hypot(u, v) - 2.7, u):
        lay(edge(np.abs(dist) - .1) * (np.maximum(np.abs(u) - 11.9, np.abs(v) - 7.9) < 0), win, '#f6f0e0')
    img[win] *= (1 + (grain[win] - .5) * .25 * m)[..., None]

    # chalk
    def chalk(cx, cy, a, size, color, shape='arrow', k=1.0):
        win = window(cx, cy, size * 1.3)
        if not xx[win].size:
            return
        u, v = ((xx[win] - cx) * math.cos(a) + (yy[win] - cy) * math.sin(a)) / size, (-(xx[win] - cx) * math.sin(a) + (yy[win] - cy) * math.cos(a)) / size
        v = v + .03 * np.sin(u * 5 + cx)
        seg = lambda x0, y0, x1, y1: np.hypot(u - x0 - (x1 - x0) * np.clip(((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1), v - y0 - (y1 - y0) * np.clip(((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1))
        if shape == 'arrow':
            d = np.minimum.reduce([seg(-1, .03, .72, 0), seg(.80, 0, .18, .46), seg(.80, 0, .16, -.48)])
        elif shape == 'dash':
            d = seg(-.7, 0, .7, .04)
        elif shape == 'cross':
            d = np.minimum(seg(-.6, -.6, .6, .6), seg(-.6, .6, .6, -.6))
        elif shape == 'ring':
            d = np.abs(np.hypot(u, v) - .8)
        elif shape == 'box':
            d = np.abs(np.maximum(np.abs(u) - .5, np.abs(v) - .9))
        m = np.clip(((.17 if shape != 'ring' or size < 5 else .035) - d) / (.05 if size < 5 else .012), 0, 1) * np.clip(grain[win] * 3.4 - .75, 0, 1)
        lay(m, win, color, k)

    for x, y, s, c, a in ((-62, -35, 1.5, 'ring', 0), (-58, -35, 1.0, 'box', 0), (-56.2, -35, 1.0, 'box', 0), (-54.4, -35, 1.0, 'box', 0), (-10, -98, 1.5, 'cross', .2), (-60, 20, 1.6, 'ring', 0), (120, -58, 1.4, 'cross', 0), (64, -60, 1.2, 'cross', 0)):
        chalk(x, y, a, s, '#fdfaf0', c)
    # The lines of the big pitch. Whoever painted them did not stop for anything.
    white = np.zeros((TALL, WIDE), np.float32)
    for x0, y0, x1, y1 in PAINT:
        white = np.maximum(white, edge(np.maximum(np.abs(xx - (x0 + x1) / 2) - abs(x1 - x0) / 2, np.abs(yy - (y0 + y1) / 2) - abs(y1 - y0) / 2) - 1.25, .1))
    r_ = np.hypot(xx - KICK[0], yy - KICK[1])
    white = np.maximum(white, edge(np.abs(r_ - RING) - 1.25, .1))
    white = np.maximum(white, edge(r_ - 1.9, .1))
    white *= np.clip(grain * 2.6 + .1, .62, 1) * .96
    lay(white, full, '#fbf8ee')
    inner = edge(r_ - RING + .8, .1) * ((np.floor((xx - KICK[0] + 99) / 4.2) % 2) == 0)      # mown in stripes, on stone: that is the joke
    lay(inner * (1 - white), full, '#d9c09a', .35)
    img *= (.95 + .10 * n2)[..., None]
    land = np.clip(img, 0, 1)
    return np.concatenate([land, np.ones((TALL, WIDE, 1), np.float32)], 2), white, D
