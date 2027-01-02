# ---------------------------------------------------------------- what the buttons are made of: blank paper and wood in front of the camera (runs inside world.py)
# Everything is measured in pixels of the finished picture, so that live lettering can be laid on it.
SPEC = json.load(open(f'{HERE}/desk.json', encoding='utf8'))[CAM]
def spot(px, py, depth, turn=0):
    """A sheet parallel to the picture at this pixel: (right, up, towards the viewer) in pixels to the world."""
    at, to = np.array(C['at'], float), np.array(C['to'], float); f = to - at; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); w, h = C['size']; k = math.tan(math.radians(C['fov']) / 2) / (h / 2); a = math.radians(-turn); c, s = math.cos(a), math.sin(a)
    o = at + depth * (f + r * (px - w / 2) * k + u * (h / 2 - py) * k); e, q = (r * c + u * s) * k * depth, (u * c - r * s) * k * depth; return lambda x, y, n=0: o + e * x + q * y - f * n * k * depth
def slab(p, x0, y0, x1, y1, n0, n1, mat, tint): B.add(mat, [p(x, y, n) for n in (n0, n1) for y in (y0, y1) for x in (x0, x1)], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], tint)
def sheet_px(tex, p, w, h, n, curl=2.0, tack=None):
    u, v = np.meshgrid(np.linspace(0, 1, 15), np.linspace(0, 1, 9), indexing='ij'); pts = np.array([[p((a - .5) * w, (b - .5) * h, n + curl * (math.sin(a * 5 + 1) * .5 + (1 - b) ** 2 * 1.4 + (2 * a - 1) ** 4)) for a, b in zip(x, y)] for x, y in zip(u, v)]); CARDS.append(sheet(tex, MATS['t_' + tex], pts, np.stack([u, v], -1), COL))
def peg(px, py, depth, turn, size=1.0):
    """A clothes peg from the front: two legs, the wire of the spring round the waist."""
    p = spot(px, py, depth, turn); s = size
    for a, b, n in ((-5.6, 5.6, 2), (-5.0, 5.0, -9)): slab(p, a * s, -27 * s, b * s, 27 * s, n * s, (n + 7) * s, 'match', MATCH * (1.06 if n > 0 else .8))
    slab(p, -5.7 * s, 8 * s, 5.7 * s, 10 * s, 8.8 * s, 9.3 * s, 'match', MATCH * .35)
    for y in (-1.6, 1.0, 3.6): B.stick('metal', p(-7.2 * s, y * s, 10 * s), p(7.2 * s, y * s, 10 * s), .9 * s * np.linalg.norm(p(1, 0) - p(0, 0)), np.array((.72, .72, .70)), 8)
def middle(q): return q['x'] + q['w'] / 2, q['y'] + q['h'] / 2
def desk():
    if OPT.get('desk', '1') == '0': return
    d, near = SPEC['depth'], SPEC['near']; big = 1.0 if not PHONE else 1.5
    rope = curve(np.array(SPEC['rope'], float), 14); q = spot(0, 0, d); B.tube('cloth', [q(x, -y, 0) for x, y in rope], 1.7 * big * np.linalg.norm(q(1, 0) - q(0, 0)), srgb('#d8c49a'), 8); high = lambda x: np.interp(x, rope[:, 0], rope[:, 1])
    for g in SPEC['tags'] + ([SPEC['note']] if 'note' in SPEC else []):
        cx, cy = middle(g); sheet_px('kraft' if g is not SPEC.get('note') else 'strip', spot(cx, cy, d, g['r']), g['w'], g['h'], 0, 2.2 * big)
        for x in ((cx - g['w'] * .33, cx + g['w'] * .33) if g['w'] > 130 * big else (cx,)): peg(x, high(x) + 7 * big, d, g['r'] * 2 + 3 * (R.random() - .5), big)
    g = SPEC['ticket']; cx, cy = middle(g); w, h = g['w'], g['h']; p = spot(cx, cy, near, g['r']); m = 13 * big
    # Ticket on a piece of corrugated board: the open edge shows its waves.
    board = srgb('#bd9257'); slab(p, -w / 2 - m, -h / 2 - m, w / 2 + m, h / 2 + m, -13 * big, -11 * big, 'card', board); slab(p, -w / 2 - m, -h / 2 - m, w / 2 + m, h / 2 + m, -4 * big, -2.5 * big, 'card', board * 1.05); n = int((w + 2 * m) / (5 * big)); wave = [p(-w / 2 - m + (w + 2 * m) * k / (4 * n), y, (-7.7 + 2.9 * math.sin(k * TAU / 4 * .999)) * big) for k in range(4 * n + 1) for y in (-h / 2 - m, h / 2 + m)]; B.grid('card', np.array(wave).reshape(-1, 2, 3), board * .9, False)
    sheet_px('ticket', p, w, h, 0, 1.6 * big); k = h / 226; pen = lambda x, y, n_=0: p(-w / 2 + 76 * k + x, 24 * k + y, 7 * k + n_); sheet_px('pen', pen, 92 * k, 145 * k, 0, 2.0)
    for x, y in ((-w / 2 + 76 * k, 24 * k + 68 * k), (w / 2 - 20 * k, h / 2 - 16 * k), (w / 2 - 20 * k, -h / 2 + 16 * k)): u = np.linalg.norm(p(1, 0) - p(0, 0)); B.ball('metal', p(x, y, 8 * k), 5.6 * k * u, np.array((.95, .70, .28)), 16)
    for x in (-w * .30, w * .34): slab(p, x - 5 * big, -h / 2 - 90 * big, x + 5 * big, h / 2 + 3 * big, -30 * big, -14 * big, 'match', MATCH * .8)
    if 'keys' in SPEC: g = SPEC['keys']; cx, cy = middle(g); sheet_px('strip', spot(cx, cy, 2.05, g['r']), g['w'], g['h'], 0, .6)
