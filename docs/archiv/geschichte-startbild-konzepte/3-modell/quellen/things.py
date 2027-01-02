# ---------------------------------------------------------------- landmarks and small things (runs inside world.py)
WOOD, MATCH, WHITE, INK, RED, BLUE, LIME = (srgb(c) for c in ('#c79a62', '#e0bd8a', '#f4f0e4', '#2a2d30', '#c8402c', '#2f5f9a', '#b4ee4e'))
CARDS = []
def own(tex): return tex + '_p' if PHONE and 't_' + tex + '_p' in MATS else tex
def card(tex, corners, bend=None, cells=(1, 1), back=True):
    """A printed piece of paper in the frame of the batch."""
    tex = own(tex)
    c = B.world(corners); CARDS.append(panel(tex, MATS['t_' + tex], c, COL, cells, bend))
def pole(a, b, r=.0022, tint=MATCH): B.stick('match', a, b, r, tint, 8)
def flag(tex, foot, top, size, left=False, lean=.42, wave=.012, rod=True):
    """A pennant on a skewer, turned to the viewer and leaning back a little so that it can be read."""
    tex = own(tex); foot, top = B.world(foot)[0], B.world(top)[0]; B.stack.append((np.zeros(3), 0., 1.)); look = np.array(C['to'], float) - np.array(C['at']); d = -look[:2] / np.linalg.norm(look[:2]); right = np.array([-d[1], d[0], 0]); right *= -1 if right[0] < 0 else 1; up = np.array([-d[0] * math.sin(lean), -d[1] * math.sin(lean), math.cos(lean)]); w, h = size; nose = np.cross(right, up)
    a = top - up * h * 1.04; o = a - right * w if left else a; n = 26; u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, 7), indexing='ij'); far = 1 - u if left else u
    p = o + right * (u * w)[..., None] + up * (v * h - .10 * h * far ** 1.5)[..., None] + nose * (wave * np.sin(far * 8.5 + v * .8) * far ** .6)[..., None]; CARDS.append(sheet(tex, MATS['t_' + tex], p, np.stack([u, v], -1), COL))
    if rod: pole(foot, top + (top - foot) / np.linalg.norm(top - foot) * .010, .0030); B.ball('gloss', top + np.array([0, 0, .012]), .0052, RED)
    B.stack.pop()
def pitch(w, d, a, b, line, bands=8, goals=True, mat='felt'):
    for i in range(bands): B.box(mat, (-w / 2 + w * i / bands, -d / 2, 0), (-w / 2 + w * (i + 1) / bands + .0002, d / 2, .0028 + .0002 * (i % 2)), a if i % 2 else b)
    z, t, m = .0036, .0030, .010; x, y = w / 2 - m, d / 2 - m; s = lambda p, q: B.quad('chalk', [(p[0] - t / 2, p[1] - t / 2, z), (q[0] + t / 2, p[1] - t / 2, z), (q[0] + t / 2, q[1] + t / 2, z), (p[0] - t / 2, q[1] + t / 2, z)], line)
    for p, q in (((-x, -y), (x, -y)), ((-x, y), (x, y)), ((-x, -y), (-x, y)), ((x, -y), (x, y)), ((0, -y), (0, y))): s(p, q)
    for k in (-1, 1):
        for bw, bh in ((.17, .56), (.07, .28)): e, f = sorted((k * x, k * (x - bw * w))); s((e, -bh * y), (f, -bh * y)); s((e, bh * y), (f, bh * y)); g = k * (x - bw * w); s((g, -bh * y), (g, bh * y))
        arc = np.linspace(-.9, .9, 12); ring((k * (x - .12 * w), 0), .10 * w, arc + (math.pi if k > 0 else 0), t, z, line)
        for l in (-1, 1): B.stick('match', (k * x, l * y, 0), (k * x, l * y, .016), .0006, WHITE); B.quad('paper', [(k * x, l * y, .010), (k * x + .008, l * y, .012), (k * x + .008, l * y, .013), (k * x, l * y, .016)], RED)
        if goals: goal(k * x, k, d * .15)
    ring((0, 0), .11 * w, np.linspace(0, TAU, 40), t, z, line); B.lathe('chalk', [(0, z), (.004, z)], (0, 0, 0), line, 10)
def ring(c, r, t, wide, z, tint, mat='chalk'):
    B.grid(mat, np.stack([np.column_stack([c[0] + q * np.cos(t), c[1] + q * np.sin(t), np.full(len(t), z)]) for q in (r - wide / 2, r + wide / 2)], 1), tint, False)
def goal(x, k, half):
    h, deep = half * .62, half * .55; w = .0021
    for s in (-1, 1): B.stick('gloss', (x, s * half, 0), (x, s * half, h), w, WHITE); B.stick('match', (x, s * half, h), (x + k * deep, s * half, .002), .0007, srgb('#9a9a92'))
    B.stick('gloss', (x, -half, h), (x, half, h), w, WHITE); card('net', [(x, -half, h), (x, half, h), (x + k * deep, half, .002), (x + k * deep, -half, .002)])
def folk(x, y, z=0, tint=None, tall=.0125):
    """People are pins: a bead on a little paper skirt."""
    tint = pick('#c8402c', '#2f5f9a', '#e0a63a', '#f0e8d4', '#3f7a52', '#7a4a86', '#d9793a') if tint is None else tint; B.lathe('gloss', [(.0031, 0), (.0024, tall * .45), (.0012, tall * .72), (.0008, tall)], (x, y, z), tint, 8); B.ball('gloss', (x, y, z + tall + .0016), .0026, pick('#f0c9a4', '#c98e63', '#8a5a3c', '#5a3a28', '#f2d6b8'), 8)
def lamp(x, y, z, a=0):
    B.stick('match', (x, y, z), (x, y, z + .042), .0009, INK); e = (x + .010 * math.cos(a), y + .010 * math.sin(a)); B.stick('match', (x, y, z + .042), (*e, z + .0435), .0008, INK); B.ball('lit', (*e, z + .0415), .0026, np.array((11, 6.2, 2.4)) * 1.2, 6)
def floodlight(x, y, a, h=.13):
    with B.push((x, y, 0), a):
        for s in (-1, 1): B.stick('match', (s * .006, 0, 0), (s * .003, 0, h), .0011, MATCH, square=True)
        for k in range(6): q = h * (k + .5) / 7; B.stick('match', (-.006 + .003 * k / 7, 0, q), (.006 - .003 * k / 7, 0, q + .012), .0006, MATCH)
        B.box('gloss', (-.018, -.003, h), (.018, .003, h + .020), srgb('#3a4044'))
        for i in range(4):
            for j in range(2): B.ball('lit', (-.0132 + .0088 * i, -.004, h + .0055 + .009 * j), .0034, np.array((9, 7.6, 5.4)) * 1.3, 8)
def car(x, y, a, z=Z, tint=None):
    tint = pick('#c8402c', '#e0a63a', '#5d8a99', '#f0e8d4', '#3f6f52', '#8a5a78', '#2f5f9a') if tint is None else tint
    with B.push((x, y, z + .0022), a):
        B.box('gloss', (-.0125, -.0055, 0), (.0125, .0055, .0052), tint); B.box('gloss', (-.0070, -.0048, .0052), (.0058, .0048, .0098), tint * .9); B.box('pane', (-.0073, -.0040, .0058), (.0061, .0040, .0092), INK)
        for s in (-1, 1):
            for k in (-1, 1): B.stick('gloss', (s * .0078, k * .0046, .0004), (s * .0078, k * .0062, .0004), .0026, INK, 8)
            B.ball('lit', (.0128, s * .0035, .0032), .0010, (8, 6, 3.6), 6)
def smoke(at, size, n=9, drift=(.6, .15)):
    """Cotton wool on a wire, pulled apart by hand."""
    x, y, z = B.world(at)[0]; size = size * B.stack[-1][2]; puffs = []
    for i in range(n): k = i / (n - 1); r = size * (.28 + .72 * k ** .8) * (.85 + .3 * R.random()); puffs.append((x + size * 2.0 * drift[0] * k ** 1.3 + size * .5 * k * (R.random() - .5), y + size * 2 * drift[1] * k + size * .5 * k * (R.random() - .5), z + size * 2.6 * k, r))
    COTTON.append(puffs)
COTTON = []
def cotton():
    import bmesh
    from mathutils import noise, Vector
    strands, tuft = [], bmesh.new(); bmesh.ops.create_icosphere(tuft, subdivisions=4, radius=1); tuft.verts.index_update(); base = np.array([v.co for v in tuft.verts]); faces = np.array([[v.index for v in f.verts] for f in tuft.faces]); tuft.free()
    for puffs in COTTON:
        for x, y, z, r in puffs:
            o = R.random(3) * 50; f = np.array([noise.fractal(Vector(p * 1.5 + o), 1.0, 2.0, 4) for p in base]); B.add('cotton', base * (r * (.86 + .34 * f))[:, None] + (x, y, z), faces, srgb('#fbf7ee'), True)
            for _ in range(int(1500 * min(1, r / .02))):
                d = R.normal(size=3); d /= np.linalg.norm(d); p = np.array((x, y, z)) + d * r * (.78 + .25 * R.random()); t = R.normal(size=3); q = [p + (d * .5 + t) * r * .16 * s * .8 + np.cross(d, t) * r * .17 * math.sin(s * 2.3) for s in (0, 1, 2, 3)]; strands.append(q)
    c = bpy.data.hair_curves.new('fluff'); c.add_curves([4] * len(strands)); c.position_data.foreach_set('vector', np.array(strands, np.float32).ravel()); rad = c.attributes.new('radius', 'FLOAT', 'POINT'); rad.data.foreach_set('value', np.full(len(strands) * 4, .00009, np.float32)); t = c.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', np.full(len(strands) * 16, .95, np.float32)); c.materials.append(MATS['fluff']); COL.objects.link(bpy.data.objects.new('fluff', c))
def trees(spots):
    """Bits of bath sponge, pipe cleaners and bottle brushes: twelve cuts, every one turned and sized on its own."""
    import bmesh
    from mathutils import noise, Vector
    kinds = []
    for k in range(14):
        q = Batch(); m = bmesh.new(); bmesh.ops.create_icosphere(m, subdivisions=4, radius=1); m.verts.index_update(); v = np.array([p.co for p in m.verts]); f = np.array([[p.index for p in g.verts] for g in m.faces]); m.free(); o = R.random(3) * 60; tone_ = srgb(['#4f7a35', '#6b9440', '#3e6a3a', '#87a344', '#587f3c', '#a8a33f', '#3f6e45', '#c79a3c', '#e6a9b4', '#4f7a35', '#729a48', '#2f5a3c', '#366544', '#41714a'][k])
        if k < 10:
            n = np.array([noise.fractal(Vector(p * 1.1 + o), 1, 2, 3) + .55 * abs(noise.noise(Vector(p * 5 + o))) for p in v]); q.add('sponge', v * (.0155 * (.85 + .42 * n))[:, None] * (1, 1, .92 + .3 * (k % 3) / 2) + (0, 0, .027), f, tone_ * (.72 + .5 * smooth(-.6, .9, v[:, 2]))[:, None], True); q.stick('match', (0, 0, 0), (0, 0, .02), .0017, srgb('#8a5a34'))
        else:
            q.stick('match', (0, 0, 0), (0, 0, .05), .0011, srgb('#8a5a34'))
            for i in range(420): h = R.random(); t = R.random() * TAU; r = (.0125 if k < 12 else .0075) * (1 - h) ** (.8 if k < 12 else .35) + .0012; p = np.array((0, 0, .008 + .052 * h)); q.stick('sponge', p, p + (r * math.cos(t), r * math.sin(t), -.3 * r), .0006, tone_ * (.7 + .6 * R.random()), 3, cap=False)
        c = bpy.data.collections.new(f'tree{k}'); q.build(MATS, c); parts = [x for x in c.objects]; kinds.append(parts)
    for x, y, z, s, *one in spots:
        a = R.random() * TAU; k = one[0] if one else R.choice(14, p=np.array([9, 9, 9, 7, 9, 3, 7, 1.5, 2.5, 7, 7, 6, 6, 5]) / 88.)
        for part in kinds[k]: o = bpy.data.objects.new('tree', part.data); o.location = (x, y, z - .001); o.rotation_euler = (0, 0, a); o.scale = (s, s, s * (.9 + .25 * R.random())); COL.objects.link(o)
    return len(spots)

def brickish(w, d, h, tint, glow=.6, z0=.012, **kw): B.box('card', (-w / 2, -d / 2, 0), (w / 2, d / 2, h), tint); B.box('card', (-w / 2 - .0015, -d / 2 - .0015, h - .003), (w / 2 + .0015, d / 2 + .0015, h + .002), tint * 1.25); windows(w, d, h, z0, glow, **kw)
def SIGN(wide, phone): return phone if PHONE else wide
def own_school():
    x, y = W((-.06, .745)); a = -.02
    with B.push((x, y, Z), a):
        # Five teeth of a workshop roof with lit glass, all out of one shoe box.
        red = srgb('#b0553c'); B.box('card', (-.24, -.055, 0), (.10, .055, .058), red); windows(.34, .11, .05, .010, .75, (.018, .026), (.026, .04), 'f', door=False) if False else None
        for i in range(11): u = -.24 + .0309 * (i + .5); B.quad('paper', [(u - .0115, -.0554, .010), (u + .0115, -.0554, .010), (u + .0115, -.0554, .044), (u - .0115, -.0554, .044)], WHITE); [B.quad('lit', [(u - .0100 + .0068 * k, -.0558, .0115 + .0155 * r), (u - .0042 + .0068 * k, -.0558, .0115 + .0155 * r), (u - .0042 + .0068 * k, -.0558, .0255 + .0155 * r), (u - .0100 + .0068 * k, -.0558, .0255 + .0155 * r)], GLOWS[R.integers(3)] * (.5 + .5 * R.random())) for k in range(3) for r in range(2)]
        for i in range(5):
            u, v = -.24 + .068 * i, -.24 + .068 * (i + 1)
            for s in (-1, 1): B.add('card', [(u, s * .055, .058), (v, s * .055, .058), (u, s * .055, .094)], [(0, 1, 2)], red)
            ribbed((v + .002, -.059, .0575), (v + .002, .059, .0575), (u - .001, -.059, .0955), (u - .001, .059, .0955), srgb('#5f6f76')); B.quad('lit', [(u - .0006, -.050, .062), (u - .0006, .050, .062), (u - .0006, .050, .090), (u - .0006, -.050, .090)], GLOWS[0] * .6)
        with B.push((.175, .0, 0)): brickish(.145, .115, .098, srgb('#c56a48'), .62); B.box('card', (-.05, -.02, .098), (.0, .03, .116), srgb('#9a4a36'))
        with B.push((-.278, -.015, 0)):
            brickish(.064, .064, .165, srgb('#a84e38'), .5, .05); ribbed((-.037, -.037, .166), (.037, -.037, .166), (-.0005, 0, .212), (.0005, 0, .212), srgb('#3f6f74')); ribbed((-.037, .037, .166), (.037, .037, .166), (-.0005, 0, .212), (.0005, 0, .212), srgb('#3f6f74'))
            for s in (-1, 1): B.add('card', [(s * .037, -.037, .166), (s * .037, .037, .166), (0, 0, .212)], [(0, 1, 2)], srgb('#3f6f74'))
            card('clock', [(-.023, -.0345, .112), (.023, -.0345, .112), (.023, -.0345, .158), (-.023, -.0345, .158)]); B.stick('match', (0, 0, .21), (0, 0, .245), .0009, srgb('#d8b04a')); B.ball('metal', (0, 0, .246), .0035, srgb('#f0c04a'))
        B.lathe('card', [(.013, 0), (.0105, .21), (.0125, .212), (.0125, .22), (.008, .22), (.008, .2)], (.075, .075, 0), srgb('#b0553c'), 20); [B.lathe('card', [(.0127 - .00095 * k, .03 + .05 * k), (.0127 - .00095 * k, .036 + .05 * k)], (.075, .075, 0), WHITE, 20) for k in range(4)]
        for s in (-.20, 0, .20) if CAM != 'nah' else (): B.stick('match', (s, -.018, .09), (s, .002, .150), .0016, MATCH, square=True); B.stick('match', (s, -.004, .13), (s, .03, .09), .0012, MATCH, square=True)
        if CAM != 'nah': card('werk', SIGN([(-.245, -.040, .098), (.335, -.040, .098), (.335, -.002, .182), (-.245, -.002, .182)], [(-.245, -.155, .004), (.335, -.155, .004), (.335, -.015, .204), (-.245, -.015, .204)])); B.box('card', (-.236, -.0075, .100), (.236, -.0062, .158), srgb('#b98b4e')) if False else None
    sx, sy = W((-.06, .745)); smoke((sx + .08, sy + .075, Z + .225), .036 if CAM == 'haupt' else .018, 9, (.9, .25))
    px, py = W((-.07, .425))
    with B.push((px, py, Z), -.015):
        B.box('card', (-.335, -.195, -.001), (.335, .195, .0015), srgb('#a8865c')); pitch(.62, .345, srgb('#3f8a41'), srgb('#5aa64c'), WHITE, 10)
        for s in (-1, 1):
            floodlight(s * .325, .185, s * -.6 + 0)
            if CAM != 'nah': floodlight(s * .325, -.187, math.pi + s * .6, .115)
        for i in range(15): folk(-.24 + .47 * R.random(), -.13 + .26 * R.random(), .003, BLUE if i % 3 else srgb('#e9e0c8'))
        B.ball('gloss', (.05, -.02, .0062), .0034, WHITE); stand(-.17, .189, .30); [folk(-.3 + .6 * R.random(), -.187, .001) for _ in range(16)]
def stand(x, y, w, rows=3):
    for r in range(rows):
        B.box('match', (x, y + .009 * r, .006 + .006 * r), (x + w, y + .009 * r + .007, .0075 + .006 * r), MATCH * .9)
        for k in np.arange(x + .006, x + w, .0095):
            if R.random() < .62: folk(k, y + .009 * r + .0035, .0075 + .006 * r, pick('#2f5f9a', '#2f5f9a', '#f0e8d4', '#c8402c', '#e0a63a'), .0095)
    for k in np.linspace(x, x + w, 7): B.stick('match', (k, y, 0), (k, y + .009 * rows, .006 * rows + .004), .0009, MATCH * .8, square=True)
def leuchtturm():
    for k in range(5): B.poly('cork', cliff_outline(k), -.012 + .034 * k, Z - .03 + .034 * (k + 1), WHITE * (.80 + .22 * (k % 2)))
    o = cliff_outline(4); B.poly('felt', CLIFF + (o - CLIFF) * .965, CZ, CZ + .0016, srgb('#7f9a4a'))
    with B.push((1.04, .94, CZ + .001), .03):
        B.box('card', (-.195, -.125, 0), (.195, .125, .002), srgb('#d8c49a')); pitch(.37, .225, srgb('#a5482e'), srgb('#b4543a'), WHITE, 6, mat='sponge')
        for i in range(11): folk(-.15 + .3 * R.random(), -.08 + .16 * R.random(), .003, srgb('#f4f0e4'))
        for s in (-1, 1): B.stick('match', (s * .19, .118, 0), (s * .19, .118, .075), .0012, MATCH); sock(s * .19, .118, .072)
        for i in range(14): folk(-.18 + .36 * R.random(), -.121, .002)
    with B.push((1.06, 1.135, CZ), .02):
        cream, roof = srgb('#efe6d0'), srgb('#b0452f'); B.box('card', (-.155, -.036, 0), (.155, .036, .052), cream); windows(.31, .072, .052, .008, .5)
        for s in (-1, 1): ribbed((-.160, s * .041, .050), (.160, s * .041, .050), (-.160, 0, .080), (.160, 0, .080), roof); B.add('card', [(s * .155, -.036, .052), (s * .155, .036, .052), (s * .155, 0, .078)], [(0, 1, 2)], cream)
        B.box('card', (-.042, -.048, 0), (.042, .03, .066), cream * 1.03); B.add('card', [(-.045, -.049, .066), (.045, -.049, .066), (0, -.049, .094)], [(0, 1, 2)], roof)
        for s in (-.028, -.0095, .0095, .028): B.stick('paper', (s, -.054, .0), (s, -.054, .060), .0032, WHITE, 10)
        B.box('card', (-.045, -.059, .060), (.045, -.045, .066), cream); ribbed((-.047, -.052, .064), (-.047, .03, .064), (0, -.052, .094), (0, .03, .094), roof); ribbed((.047, -.052, .064), (.047, .03, .064), (0, -.052, .094), (0, .03, .094), roof)
    if True:
        # The goal of this week hangs on the cork like an armband.
        q = SIGN([(.865, .580, .036), (1.475, .580, .036), (1.475, .626, .122), (.865, .626, .122)], [(.74, .575, .02), (1.50, .575, .02), (1.50, .67, .325), (.74, .67, .325)]); card('leucht', q); q = np.array(q); [B.stick('match', (q[0][0] + (q[1][0] - q[0][0]) * k, q[0][1] + .006, -.02), (q[0][0] + (q[1][0] - q[0][0]) * k, q[3][1] + .006, q[3][2] - .006), .0026, MATCH * .8, square=True) for k in (.12, .5, .88)]
    # The lighthouse: five reels of thread on a cork, a jam glass for the light.
    x, y, z = 1.375, .86, Z + .070
    for k in range(5):
        r = .046 - .0045 * k; h = .047; t = RED if k % 2 == 0 else WHITE; coil = [(r * .86 + .0011 * (i % 2), .0045 + i * (h - .009) / 40) for i in range(41)]; B.lathe('wood', [(0, 0), (r, 0), (r, .0032), (r * .86, .0045)], (x, y, z), WOOD * 1.1, 32); B.lathe('cloth', coil, (x, y, z), t, 32); B.lathe('wood', [(r * .86, h - .0045), (r, h - .0032), (r, h), (0, h)], (x, y, z), WOOD * 1.1, 32); z += h
    B.lathe('wood', [(0, 0), (.040, 0), (.040, .004), (0, .004)], (x, y, z), INK, 32); [B.stick('match', (x + .037 * math.cos(t), y + .037 * math.sin(t), z), (x + .037 * math.cos(t), y + .037 * math.sin(t), z + .014), .0006, WHITE) for t in np.linspace(0, TAU, 20)]; B.tube('match', [(x + .037 * math.cos(t), y + .037 * math.sin(t), z + .014) for t in np.linspace(0, TAU, 30)], .0008, WHITE, 6)
    B.lathe('lit', [(0, .004), (.016, .004), (.017, .016), (.016, .032), (0, .032)], (x, y, z), np.array((13, 8.5, 3.4)) * 1.1, 20); [B.stick('match', (x + .022 * math.cos(t), y + .022 * math.sin(t), z + .004), (x + .022 * math.cos(t), y + .022 * math.sin(t), z + .036), .001, INK) for t in np.linspace(0, TAU, 9)[:-1]]; B.lathe('gloss', [(.028, .035), (.027, .040), (.012, .052), (.003, .056), (.003, .064), (0, .066)], (x, y, z), RED, 24)
    for _ in range(26):
        t = R.random() * TAU; q = CLIFF + (cliff_outline(0)[int(t / TAU * 90) % 90] - CLIFF) * (1.02 + .10 * R.random()); B.ball('cork', (*q, .002), .006 + .012 * R.random(), WHITE, 7, .7)
def sock(x, y, z):
    """A wind sock sewn from a red and white striped sock: the sea wind comes from the left."""
    p = np.array([(x, y, z), (x + .016, y + .003, z + .001), (x + .034, y + .007, z - .002), (x + .052, y + .009, z - .007)])
    for i in range(3): B.tube('cloth', fine(p[i:i + 2], .005), np.linspace(.0085 - .0018 * i, .0085 - .0018 * (i + 1), len(fine(p[i:i + 2], .005))), RED if i % 2 == 0 else WHITE, 12)
def tin(tex, at, r, h, turn=0, lid=True):
    k_ = B.stack[-1][2]; t = np.linspace(0, TAU, 49); z = np.array([.06, .94]) * h * k_; c = B.world(at)[0]; CARDS.append(sheet(tex, MATS['t_' + tex], np.stack([np.stack([c[0] + r * k_ * np.cos(t + turn), c[1] + r * k_ * np.sin(t + turn), np.full(49, c[2] + q)], -1) for q in z], 1), np.stack([np.stack([t / TAU, np.full(49, v)], -1) for v in (0, 1)], 1), COL))
    steel = np.array((.72, .73, .72)); B.lathe('metal', [(0, 0), (r * 1.03, 0), (r * 1.03, .05 * h), (r * .995, .07 * h)], at, steel, 40); prof = [(r * .995, .93 * h), (r * 1.03, .95 * h), (r * 1.03, h), (r * .96, h)] + [(r * k, h * .965 - .001 * (i % 2)) for i, k in enumerate((.95, .8, .78, .62, .60, .4, .38, 0))]; B.lathe('metal', prof, at, steel, 40)
def nordkai():
    x, y = W((-.33, 2.245))
    with B.push((x, y, Z), .01):
        green = srgb('#2c6a4e'); B.box('gloss', (-.26, -.055, 0), (.12, .055, .070), green); B.box('gloss', (-.262, -.057, .070), (.122, .057, .073), green * .8)
        # The hall is an old radio: circuit board with copper lanes, resistors on the roof.
        for i in range(30):
            u, v = -.25 + .36 * R.random(), .006 + .05 * R.random(); l = .01 + .03 * R.random(); B.box('metal', (u, -.0560, v), (min(u + l, .118), -.0552, v + .0011), np.array((.9, .6, .3))); B.box('metal', (u, -.0560, v), (u + .0011, -.0552, min(.066, v + .012)), np.array((.9, .6, .3)))
        for i in range(9): u = -.235 + .042 * i; B.quad('lit', [(u, -.0566, .014), (u + .022, -.0566, .014), (u + .022, -.0566, .046), (u, -.0566, .046)], np.array((3.2, 4.6, 3.6)) * (.35 + .4 * R.random())); B.box('match', (u + .0102, -.0574, .014), (u + .0118, -.0564, .046), INK)
        for i in range(14):
            u, v = -.24 + .34 * R.random(), -.04 + .08 * R.random(); t = pick('#d8b98a', '#3f6f9a', '#c8402c', '#22262a'); B.stick('gloss', (u, v, .078), (u + .020, v, .078), .0042, t, 10); [B.stick('gloss', (u + q, v, .078), (u + q + .002, v, .078), .0045, c, 10) for q, c in ((.004, RED), (.009, srgb('#f0c04a')), (.014, INK))]; B.stick('metal', (u - .007, v, .073), (u - .002, v, .078), .0007, WHITE); B.stick('metal', (u + .022, v, .078), (u + .027, v, .073), .0007, WHITE)
        tin('can3', (.185, .030, 0), .052, .135, -2.0); tin('can2', (.290, .012, 0), .046, .105, -1.9); tin('can1', (-.325, .0, 0), .055, .092, -2.05)
        B.tube('metal', curve([(.235, -.01, .10), (.245, -.03, .118), (.262, -.02, .10), (.275, 0, .09)], 8), .0045, np.array((.85, .5, .3))); B.tube('metal', curve([(-.27, -.02, .10), (-.262, -.03, .112), (-.25, -.03, .09), (-.25, -.03, .07)], 8), .0045, np.array((.85, .5, .3)))
        B.stick('metal', (-.20, .02, .07), (-.20, .02, .24), .0012, np.array((.8, .8, .8))); [B.tube('metal', [(-.20 + q * math.cos(t), .02, .24 - .018 * k + q * .25 * math.sin(t)) for t in np.linspace(0, TAU, 20)], .0008, np.array((.8, .8, .8)), 5) for k, q in enumerate((.008, .014, .020, .026))]
        for s in (-.24, -.08, .08): B.stick('match', (s, -.03, .07), (s, -.028, .165), .0018, MATCH, square=True)
        card('nord', SIGN([(-.37, -.060, .102), (.30, -.060, .102), (.30, -.022, .200), (-.37, -.022, .200)], [(-.42, -.060, .10), (.20, -.060, .10), (.20, .04, .34), (-.42, .04, .34)]))
    px, py = W((-.33, 1.985))
    with B.push((px, py, Z), .0):
        B.box('card', (-.235, -.148, -.001), (.235, .148, .0015), srgb('#77787a')); pitch(.43, .265, srgb('#47635f'), srgb('#54736d'), srgb('#f0c060'), 6)
        for i in range(11): folk(-.17 + .34 * R.random(), -.1 + .2 * R.random(), .003, srgb('#a8283c'))
        for s in (-1, 1): floodlight(s * .225, .142, 0, .075)
    jx, jy = W((.13, 1.945)); cutout('juriA', (jx, jy + .01, Z) if not PHONE else (jx - .03, jy - .11, Z), .55 if not PHONE else .74, name='juri')
def cutout(file, at, high, name=None, back=.0016):
    """A photograph glued on card and cut out with a white rim, held by a split cork."""
    import zlib
    img = picture(f'{HERE}/men/{file}-cut.png'); w, h = img.size; cam = np.array(C['at']); d = cam[:2] - B.world(at)[0][:2]; a = math.atan2(d[1], d[0]) + math.pi / 2; wide = high * w / h; lean = .20
    if 't_' + file not in MATS: MATS['t_' + file] = printed(file, f'{HERE}/men/{file}-cut.png', .5, .0002, alpha=True, coat=.25)
    for k in range(5):
        # Five sheets on top of each other are a card with an edge.
        with B.push(at, a): c = B.world([(-wide / 2, k * .0006, .004), (wide / 2, k * .0006, .004), (wide / 2, k * .0006 + math.sin(lean) * high, .004 + math.cos(lean) * high), (-wide / 2, k * .0006 + math.sin(lean) * high, .004 + math.cos(lean) * high)])
        CARDS.append(panel(file, MATS['t_' + file], c, COL))
    with B.push(at, a):
        for s in (-1, 1): B.lathe('cork', [(0, 0), (.014, 0), (.013, .020), (0, .020)], (s * wide * .17, .006, 0), WHITE, 16)
        B.stick('match', (0, .07, .002), (0, math.sin(lean) * high * .55, math.cos(lean) * high * .55), .0016, MATCH, square=True)
        if name: k = high / .55; e = .05 if PHONE else .032; card(name, [(-.185 * k, -.095, e), (.185 * k, -.095, e), (.185 * k, -.095 + .065 * k, e + .115 * k), (-.185 * k, -.095 + .065 * k, e + .115 * k)])
def crane(x, y, a, h=.24, jib=.17, z=Z, tint=MATCH):
    with B.push((x, y, z), a):
        b = .017
        for i in (-1, 1):
            for j in (-1, 1): B.stick('match', (i * b, j * b, 0), (i * b * .6, j * b * .6, h), .0017, tint, square=True); B.box('card', (i * b - .004, j * b - .004, 0), (i * b + .004, j * b + .004, .004), INK)
        n = int(h / .030)
        for k in range(n):
            p, q = [b * (1 - .4 * m / n) for m in (k, k + 1)]; u, v = h * k / n, h * (k + 1) / n
            for s in (-1, 1): B.stick('match', (-p, s * p, u), (q, s * q, v), .0010, tint * .92, square=True); B.stick('match', (s * p, p, u), (s * q, -q, v), .0010, tint * .92, square=True)
        B.box('card', (-.020, -.014, h), (.016, .014, h + .024), RED); B.quad('lit', [(.0165, -.010, h + .008), (.0165, .010, h + .008), (.0165, .010, h + .020), (.0165, -.010, h + .020)], GLOWS[1]); tip = np.array((jib, 0, h + .075))
        for s in (-1, 1): B.stick('match', (.01, s * .010, h + .02), tip + (0, s * .002, 0), .0015, tint, square=True); B.stick('match', (-.01, s * .010, h + .02), (-.016, 0, h + .088), .0015, tint, square=True)
        for k in range(1, 9): t = k / 9; B.stick('match', np.array((.01, -.010, h + .02)) * (1 - t) + tip * t, np.array((.01, .010, h + .02)) * (1 - t) + tip * t, .0009, tint, square=True)
        B.stick('cloth', (-.016, 0, h + .088), tip, .0005, INK, 4); B.stick('cloth', (-.016, 0, h + .088), (-.045, 0, h + .01), .0005, INK, 4); B.box('card', (-.055, -.010, h), (-.035, .010, h + .018), srgb('#5f6f76')); drop = h * .55; B.stick('cloth', tip, tip - (0, 0, drop), .0004, INK, 4); B.tube('metal', [tip - (0, 0, drop) + (.004 * math.sin(t), 0, -.004 + .004 * math.cos(t)) for t in np.linspace(0, 4.6, 12)], .0009, np.array((.7, .7, .7)), 6)
        for s in (-1, 1): B.ball('match', tip + (0, s * .002, 0), .0032, RED, 8)
def werft():
    x, y = W((.545, 1.205))
    with B.push((x, y, Z), .03):
        B.box('card', (-.145, -.098, 0), (.145, .098, .002), srgb('#8f4a3c')); pitch(.27, .175, srgb('#356f86'), srgb('#356f86'), srgb('#f0c060'), 1, mat='card'); h = .070
        for s in (-1, 1):
            card('mesh', [(-.14, s * .094, .002), (.14, s * .094, .002), (.14, s * .094, h), (-.14, s * .094, h)]); card('mesh', [(s * .14, -.094, .002), (s * .14, .094, .002), (s * .14, .094, h), (s * .14, -.094, h)])
            for k in np.linspace(-.14, .14, 7): B.stick('match', (k, s * .094, 0), (k, s * .094, h + .003), .0016, INK, square=True)
            B.stick('match', (-.14, s * .094, h), (.14, s * .094, h), .0014, INK, square=True); B.stick('match', (s * .14, -.094, h), (s * .14, .094, h), .0014, INK, square=True); B.stick('match', (s * .14, 0, 0), (s * .14, 0, h), .0016, INK, square=True)
        for i in range(8): folk(-.10 + .2 * R.random(), -.06 + .12 * R.random(), .003, srgb('#e07a2a') if i % 2 else INK * 2)
        for s in (-1, 1): floodlight(s * .15, .104, 0, .10)
    a, b = W((.215, 1.335)), W((.65, 1.35)); None if CAM == 'nah' else crane(*a, 1.2, .25, .19); crane(*b, 2.5, .21, .16); c = W((.245, 1.155))
    # A hull in the making: matchstick ribs on a keel.
    with B.push((*c, Z), 1.45):
        B.stick('match', (-.10, 0, .012), (.10, 0, .012), .002, MATCH, square=True)
        for k in np.linspace(-.09, .09, 13): w = .030 * (1 - (abs(k) / .10) ** 2.5); [B.tube('match', [(k, s * w * math.sin(t), .012 + .034 * (1 - math.cos(t))) for t in np.linspace(0, 1.5, 7)], .0013, MATCH, 4) for s in (-1, 1)]
        for s in (-1, 1): B.tube('match', [(k, s * .030 * (1 - (abs(k) / .101) ** 2.5), .044) for k in np.linspace(-.1, .1, 17)], .0011, MATCH, 4); B.add('match', [(k, s * (.030 * (1 - (abs(k) / .101) ** 2.5) + .001), z) for k in np.linspace(-.1, .02, 9) for z in (.030, .040)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)], RED)
def books():
    x, y = W((-1.115, .735)); z = 0
    with B.push((x, y, Z), .10):
        for w, d, h, c, t in ((.25, .165, .040, '#2f6b5a', .0), (.225, .15, .032, '#b8402e', .09), (.20, .145, .036, '#d9a33a', -.07), (.165, .12, .026, '#2f5f9a', .12)):
            with B.push((0, 0, z), t):
                B.box('cloth', (-w / 2, -d / 2, 0), (w / 2, d / 2, .003), srgb(c)); B.box('cloth', (-w / 2, -d / 2, h - .003), (w / 2, d / 2, h), srgb(c)); B.box('cloth', (-w / 2, -d / 2 - .002, 0), (w / 2, -d / 2 + .003, h), srgb(c)); [B.box('paper', (-w / 2 + .005, -d / 2 + .003, .003 + (h - .006) * k / 9), (w / 2 - .005, d / 2 - .005, .003 + (h - .006) * (k + .8) / 9), srgb('#efe6cf')) for k in range(9)]
                B.box('paper', (-w * .28, -d / 2 - .0026, h * .28), (w * .16, -d / 2 - .0018, h * .72), srgb('#f0e4c4')); [B.box('metal', (q, -d / 2 - .0026, .002), (q + .002, -d / 2 - .0018, h - .002), np.array((.95, .72, .3))) for q in (-w * .42, w * .36)]
                for k in range(3): u = -w * .2 + w * .13 * k; B.quad('lit', [(u, -d / 2 - .003, h * .36), (u + .008, -d / 2 - .003, h * .36), (u + .008, -d / 2 - .003, h * .64), (u, -d / 2 - .003, h * .64)], GLOWS[k])
            z += h
        B.box('paper', (-.045, -.13, 0), (.02, -.098, .018), srgb('#f2b8b4')); B.box('card', (-.046, -.131, .0), (-.005, -.097, .0185), srgb('#3f6f9a'))
    px, py = W((-1.24, .68)); pencil((px, py, Z), (px + .004, py + .012, Z + .315)); flag('flag3', (px, py, Z + .2), (px + .004, py + .012, Z + .300), (.335, .100) if not PHONE else (.33, .2053), rod=False)
def pencil(a, b, r=.0062, tint='#e0a63a'):
    a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); B.stick('gloss', a, b, r, srgb(tint), 6); B.stick('wood', b, b + d * .018, r, MATCH, 6, r * .25); B.stick('gloss', b + d * .018, b + d * .023, r * .25, INK, 6, .0002); B.stick('metal', a - d * .0, a + d * .012, r * 1.06, np.array((.8, .75, .6)), 12)
def bag(x, y, a, w=.18, d=.125, h=.20):
    """Something stands there, but nobody has looked under the bag yet."""
    from mathutils import noise, Vector
    x, y = W((x, y)); paper = srgb('#c39a63'); n, m = 64, 22; rim = []
    for k in range(n): t = k / n * 4; s = int(t); f = t - s; p = [(-1 + 2 * f, -1), (1, -1 + 2 * f), (1 - 2 * f, 1), (-1, 1 - 2 * f)][s]; rim.append((p[0] * w / 2, p[1] * d / 2))
    rim = np.array(rim); pts = []
    for j in range(m + 1):
        z = h * j / m; k = 1 + .03 * math.sin(j * .9) - .04 * (j / m); row = []
        for i, (u, v) in enumerate(rim): q = noise.fractal(Vector((u * 26 + a * 9, v * 26, z * 22)), 1, 2, 4) * .0055; row.append((u * k + q * np.sign(u) + .006 * z / h, v * k + q * np.sign(v), z))
        pts.append(row + row[:1])
    with B.push((x, y, Z), a):
        B.grid('card', np.array(pts), paper, False); top = np.array(pts[-1]); B.add('card', np.concatenate([top, top.mean(0)[None] + (0, 0, .002)]), [(i, i + 1, n + 1) for i in range(n)], paper)
        # Folded corners of the bottom, now on top, and the question in felt pen.
        B.add('card', [(-w * .46, -d * .3, h + .004), (w * .46, -d * .3, h + .003), (w * .46, d * .3, h + .004), (-w * .46, d * .3, h + .003)], [(0, 1, 2, 3)], paper * 1.1); q = .034; e = h - .160; card('q', [(-.052, -d / 2 - .0095, e), (.052, -d / 2 - .0095, e), (.052, -d / 2 - .0085, e + .13), (-.052, -d / 2 - .0085, e + .13)])
def cup_green():
    x, y = W((-.99, 1.965))
    with B.push((x, y, Z), 0):
        B.box('felt', (-.24, -.13, 0), (.24, .13, .003), srgb('#5f9a48')); ring((0, 0), .085, np.linspace(0, TAU, 50), .005, .0042, WHITE); B.lathe('wood', [(0, 0), (.060, 0), (.060, .010), (.050, .012), (.050, .020), (0, .020)], (0, 0, .003), srgb('#8a5a30'), 40)
        k = 2.1; gold = np.array((.95, .66, .22)); B.lathe('metal', [(p * k, q * k + .022) for p, q in ((0, 0), (.020, 0), (.020, .006), (.007, .012), (.005, .026), (.010, .032), (.023, .045), (.027, .070), (.0255, .070), (.018, .046), (0, .040))], (0, 0, 0), gold, 40)
        for s in (-1, 1): B.tube('metal', [(s * (.024 + .013 * math.sin(t)) * k, 0, (.056 + .012 * math.cos(t)) * k + .022) for t in np.linspace(0, math.pi, 12)], .0022 * k, gold, 8)
        for i, t in enumerate(np.linspace(0, TAU, 9)[:-1]): p = np.array((.225 * math.cos(t) if abs(math.cos(t)) > .3 else .18 * np.sign(math.cos(t) + .01), .118 * np.sign(math.sin(t) + .01) * (.4 + .6 * abs(math.sin(t))), .0)); B.stick('match', p, p + (0, 0, .075), .0012, MATCH); B.ball('gloss', p + (0, 0, .076), .0035, RED)
        poles_ = [(-.225, -.12), (-.08, -.12), (.08, -.12), (.225, -.12)]
        for a, b in zip(poles_[:-1], poles_[1:]):
            line = np.array([(a[0] + (b[0] - a[0]) * t, -.12, .074 - .016 * math.sin(t * math.pi)) for t in np.linspace(0, 1, 9)]); B.tube('cloth', line, .0005, WHITE, 4)
            for i in range(8): p, q = line[i], line[i + 1]; B.add('paper', [p, q, (p + q) / 2 + (0, 0, -.016)], [(0, 1, 2)], [BLUE, WHITE, srgb('#e0a63a'), RED][i % 4])
        [B.stick('match', (a[0], -.12, 0), (a[0], -.12, .076), .0012, MATCH) for a in poles_]; card('cupsign', SIGN([(-.285, .122, .125), (.285, .122, .125), (.285, .152, .213), (-.285, .152, .213)], [(-.25, -.27, .02), (.25, -.27, .02), (.25, -.16, .21), (-.25, -.16, .21)])); [B.stick('match', (s * .17, .142, 0), (s * .17, .144, .19), .0022, MATCH, square=True) for s in (-1, 1)]; stand(-.2, .09, .40)
def gasholder():
    """The old gasholder: a cheese box in a frame of matches. Big, plain and dark, so that the eye can rest."""
    x, y = W((.51, 1.985))
    with B.push((x, y, Z), 0):
        B.lathe('card', [(0, 0), (.108, 0), (.108, .004), (0, .004)], (0, 0, 0), srgb('#8d8476'), 40); body = srgb('#5b7f7c'); B.lathe('card', [(.084, .004), (.084, .060), (.086, .060), (.086, .066), (.080, .067), (.080, .118), (.082, .118), (.082, .124), (.060, .132), (0, .138)], (0, 0, 0), body, 48); ts = np.linspace(0, TAU, 11)[:-1]
        for t in ts: B.stick('match', (.096 * math.cos(t), .096 * math.sin(t), 0), (.096 * math.cos(t), .096 * math.sin(t), .165), .0024, MATCH, square=True)
        for z in (.055, .110, .163): [B.stick('match', (.096 * math.cos(a), .096 * math.sin(a), z), (.096 * math.cos(b), .096 * math.sin(b), z), .0018, MATCH * .9, square=True) for a, b in zip(ts, np.r_[ts[1:], ts[:1]])]
        for a, b in zip(ts, np.r_[ts[1:], ts[:1]]): B.stick('match', (.096 * math.cos(a), .096 * math.sin(a), .055), (.096 * math.cos(b), .096 * math.sin(b), .110), .0011, MATCH * .85, square=True)
def park():
    """A quiet green between the painted and the bare quarters, with a pocket mirror for a pond."""
    x, y = W((-1.54, 1.045)); spots_ = []
    with B.push((x, y, Z), -.03):
        t = np.linspace(0, TAU, 60, endpoint=False); B.poly('felt', np.column_stack([.168 * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .6, .088 * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .6]), 0, .0022, srgb('#6f9a48')); pond = np.column_stack([-.045 + .068 * np.cos(t) * (1 + .12 * np.sin(2 * t)), .004 + .042 * np.sin(t)]); B.poly('card', -np.array((.045, -.004)) + (pond - (-.045, .004)) * 1.10, .002, .0034, srgb('#dccba6')); B.poly('water', pond, .003, .0042, WHITE); ring((-.045, .004), .078, np.linspace(0, TAU, 60), .008, .0028, srgb('#dccba6'), 'paper')
        with B.push((.095, .005, .002)):
            B.lathe('card', [(0, 0), (.026, 0), (.026, .005), (0, .005)], (0, 0, 0), WHITE, 8, False); [B.stick('match', (.022 * math.cos(a), .022 * math.sin(a), .005), (.022 * math.cos(a), .022 * math.sin(a), .030), .0011, WHITE) for a in np.linspace(0, TAU, 9)[:-1]]; B.lathe('card', [(.030, .029), (.012, .044), (0, .050)], (0, 0, 0), RED, 8, False); [folk(.010 * math.cos(a), .010 * math.sin(a), .005, INK * 2) for a in (0, 2, 4)]
        for _ in range(9): folk(-.15 + .3 * R.random(), (-1 if R.random() < .5 else 1) * (.055 + .02 * R.random()), .002)
def church():
    x, y = W((-.71, .73))
    with B.push((x, y, Z), .12, 1.65): w = srgb('#efe2c4'); B.box('card', (-.07, -.03, 0), (.04, .03, .05), w); [ribbed((-.073, s * .034, .048), (.04, s * .034, .048), (-.073, 0, .088), (.04, 0, .088), srgb('#4b5a63')) for s in (-1, 1)]; B.box('card', (.032, -.024, 0), (.080, .024, .115), w); windows(.10, .06, .045, .012, .9, (.007, .020), (.018, .03), 'f', door=False); card('clock', [(.045, -.0246, .088), (.067, -.0246, .088), (.067, -.0246, .110), (.045, -.0246, .110)]); pencil((.056, 0, .1), (.056, 0, .165), .019, '#3f6f74')
def boat(x, y, a, s=1.0, sail=True):
    """Half a walnut with a toothpick and a page of a maths book."""
    with B.push((x, y, -.002), a, s):
        t = np.linspace(0, TAU, 37); rows = [(.030, .021, .016), (.031, .0215, .013), (.028, .019, .005), (.018, .011, -.001)]; rim = lambda p, q, z, k=0: np.column_stack([p * np.cos(t) * (1 + .10 * np.cos(t)), q * np.sin(t), np.full(37, z) + .0010 * np.sin(11 * t + k)]); B.grid('wood', np.stack([rim(*r, i) for i, r in enumerate(rows)], 0) * (1, 1, 1), srgb('#a8743f')); B.grid('wood', np.stack([rim(.030, .021, .016), rim(.027, .018, .016), rim(.015, .010, .007)], 0), srgb('#8a5a30'))
        if sail: B.stick('match', (.002, 0, .005), (.002, 0, .075), .0009, MATCH); q = [(.004, .001, .017), (-.030, .007, .019), (-.026, .005, .045), (.004, 0, .072)]; card('squared', [q[1], q[0], q[3], q[2]])
        else: folk(-.005, 0, .009); folk(.010, .004, .009)
def freighter():
    x, y = W((-.12, 1.47))
    with B.push((x, y, -.002), .06):
        hull = [(-.20, -.036), (.15, -.036), (.215, 0), (.15, .036), (-.20, .036), (-.213, .018), (-.213, -.018)]; B.poly('card', hull, -.006, .010, srgb('#a83a2c')); B.poly('card', np.array(hull) * 1.02, .010, .030, srgb('#26404a')); B.poly('card', np.array(hull) * 1.035, .030, .033, WHITE)
        for i in range(7):
            for j in range(3):
                for k in range(R.integers(1, 4)): B.box('gloss', (-.115 + .034 * i, -.030 + .0205 * j, .033 + .0125 * k), (-.084 + .034 * i, -.0115 + .0205 * j, .0450 + .0125 * k), pick('#c8402c', '#e0a63a', '#2f6f86', '#4f7a4a', '#d8d0bc', '#8a4a78', '#d9793a') * (.85 + .2 * R.random()))
        with B.push((-.165, 0, .033)): B.box('paper', (-.022, -.030, 0), (.022, .030, .052), WHITE); windows(.044, .06, .05, .008, .8, door=False); B.box('paper', (-.024, -.036, .052), (.020, .036, .060), WHITE); B.lathe('gloss', [(.008, 0), (.007, .030), (.004, .030)], (-.008, 0, .06), srgb('#e0a63a'), 16)
    smoke((x - .175, y - .008, .125), .018, 7, (-.8, .2))
def ferry(x, y, a):
    """The ferry was a tin of sardines; its lid is still rolled up."""
    with B.push((x, y, -.002), a):
        t = np.linspace(0, TAU, 49); o = np.column_stack([np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .55 * .085, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .55 * .046]); z = lambda k, h: np.column_stack([o * k, np.full(49, h)]); steel = np.array((.80, .74, .58)); B.grid('metal', np.stack([z(.96, 0), z(1, .004), z(1, .024), z(1.05, .025), z(1.05, .027), z(.97, .027), z(.96, .008)], 0), steel); B.grid('metal', np.stack([z(.96, .008), z(.0, .008)], 0), steel * .9)
        B.tube('metal', [(-.060 + .0030 * s * math.cos(s * 1.0), 0, 0) for s in (0, 1)], .001, steel, 4) if False else None; roll = np.linspace(0, 15, 90); B.grid('metal', np.stack([np.column_stack([-.072 + (.0035 + .0006 * roll) * np.cos(roll), np.full(90, s), .037 + (.0035 + .0006 * roll) * np.sin(roll)]) for s in (-.036, .036)], 1), np.array((.85, .78, .55)))
        for i in range(3):
            for j in (-1, 1):
                if R.random() < .85: car(-.025 + .034 * i, .020 * j, 0, .008)
        for s in (-1, 1): B.tube('match', [(k, s * .043, .040) for k in np.linspace(-.06, .06, 5)], .0007, WHITE, 5); [B.stick('match', (k, s * .043, .025), (k, s * .043, .040), .0007, WHITE) for k in np.linspace(-.06, .06, 7)]
def bridge(a, b, w=.030, arch=.0, trestle=True):
    """Planks on beams, both out of matches; every third one still has its head."""
    a, b = np.array(a, float), np.array(b, float); n = int(np.linalg.norm(b - a) / .0064); d = (b - a) / np.linalg.norm(b - a); m = np.array([-d[1], d[0], 0]); m /= np.linalg.norm(m); at = lambda t: a + (b - a) * t + np.array((0, 0, arch * math.sin(math.pi * t)))
    for k in range(n + 1):
        p = at(k / n); u, v = p - m * (w / 2 + .004 * R.random()), p + m * (w / 2 + .004 * R.random()); B.stick('match', u, v, .0019, MATCH * (.85 + .25 * R.random()), square=True)
        if k % 3 == 0: B.ball('match', v, .0032, RED if R.random() < .8 else INK, 7)
    for s in (-1, 1):
        B.tube('match', [at(t) + m * s * w * .38 - (0, 0, .004) for t in np.linspace(0, 1, 12)], .002, MATCH * .8, 4); B.tube('match', [at(t) + m * s * w * .5 + (0, 0, .020) for t in np.linspace(0, 1, 12)], .0010, MATCH, 5)
        for t in np.linspace(0, 1, max(3, n // 5)): p = at(t) + m * s * w * .5; B.stick('match', p - (0, 0, .002), p + (0, 0, .021), .0010, MATCH, square=True)
    if trestle:
        for t in np.linspace(.08, .92, max(2, int(np.linalg.norm(b - a) / .05))):
            p = at(t)
            for s in (-1, 1): B.stick('match', p + m * s * w * .35, (p + m * s * w * .62) * (1, 1, 0) - (0, 0, .01), .0017, MATCH * .85, square=True)
            if p[2] > .05: B.stick('match', p + m * w * .4 - (0, 0, .01), (p - m * w * .6) * (1, 1, 0) + (0, 0, .01), .0011, MATCH * .85, square=True)
def ribbon(tex, path, w, lift=.0012, tile=4.0):
    """Tape pressed on by thumb, so it is never quite flat."""
    p = np.asarray(path, float); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; m = np.column_stack([-d[:, 1], d[:, 0], np.zeros(len(p))]); m /= np.linalg.norm(m, axis=1)[:, None]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; v = np.linspace(-.5, .5, 5); torn = np.zeros(len(p))
    q = p[:, None] + m[:, None] * (v * w)[None, :, None]; q[..., 2] += lift + .0009 * np.sin(s * 95)[:, None] * np.cos(v * 3)[None] + .0007 * np.sin(s * 41 + 1)[:, None]; q[0] += d[0] * (.003 * np.array([0, 1, -.4, .8, .1]))[:, None]; q[-1] += d[-1] * (.004 * np.array([.5, -.6, .7, -.2, .6]))[:, None]
    CARDS.append(sheet(tex, TAPES[tex], q, np.stack([np.repeat((s / (w * tile))[:, None], 5, 1), np.repeat(v[None] + .5, len(p), 0)], -1), COL))
TAPES = {}
def tapes():
    for n in ('lime', 'tape'):
        g = Nodes('tape ' + n); t = g.add('TexImage', {'Vector': g.add('UVMap').outputs[0]}, image=picture(f'{TEX}/{n}.png'), extension='REPEAT').outputs[0]; TAPES[n] = g.bsdf(Base_Color=t, Roughness=.6, Sheen_Weight=.3, Normal=g.add('Bump', {'Height': g.noise(500, 2), 'Distance': .0004}).outputs[0], **({'Emission_Color': t, 'Emission_Strength': .22} if n == 'lime' else {}))
    flat = lambda pts, z=Z: np.column_stack([W(np.array(pts)), np.full(len(pts), z)]); q = lambda *parts: curve(np.concatenate(parts), 10)
    a, b = np.array([*W((.575, .548)), Z + .006]), np.array([.805, .775, CZ + .003])
    if PHONE: return tapes_phone(flat, q)
    bridge(a, b, .046); BR.extend([a, b])
    ribbon('lime', q(flat([(.362, .43), (.385, .50), (.46, .533), (.54, .545)]), [a + (0, 0, .003)], [a + (b - a) * t + (0, 0, .004) for t in (.33, .66)], [b + (0, 0, .002), (.85, .82, CZ + .0035), (.91, .865, CZ + .0055), (.985, .925, CZ + .0055), (1.03, .945, CZ + .0055)]), .034)
    ribbon('tape', q(flat([(.368, .555), (.36, .70), (.362, .88), (.365, 1.02), (.385, 1.12), (.425, 1.175)])), .028); ribbon('tape', q(flat([(.35, .72), (.335, .845), (.27, .895), (.0, .90), (-.35, .90), (-.72, .90), (-.95, .895), (-1.05, .86), (-1.09, .82)])), .028)
    dots()
def tapes_phone(flat, q):
    c = there('cliff', [(.805, .775, CZ + .004), (.85, .82, CZ + .0055), (.91, .865, CZ + .008), (.985, .925, CZ + .008), (1.03, .945, CZ + .008)]); a = np.array([*W((.075, .475)), Z + .006]); bridge(a, c[0], .046); ribbon('lime', q(flat([(.045, .375), (.045, .43), (.055, .46)]), [a + (0, 0, .003)], [a + (c[0] - a) * t + (0, 0, .004) for t in (.33, .66)], c), .036)
    ribbon('tape', q(flat([(.03, .50), (.01, .70), (-.01, .84), (-.015, .92)])), .026); ribbon('tape', q(flat([(.0, .78), (-.05, .85), (-.20, .856), (-.36, .856), (-.44, .88), (-.47, .90)])), .026); dots()
def dots():
    """Where it may go afterwards: paper dots from the hole punch along the streets, cork floats across the water, a pin for every week."""
    for line in DOTS:
        c = fine(curve(W(np.array(line, float)), 12), .004); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; gap = .042
        for k, at in enumerate(np.arange(.012, s[-1], gap)):
            x, y = np.interp(at, s, c[:, 0]), np.interp(at, s, c[:, 1]); u = unW((x, y))
            if water_at(x, y) and not (abs(u[0] + .92) < .03 and not PHONE): B.ball('gloss', (x, y, .004), .0115, (RED, WHITE)[k % 2], 12); continue
            z = Z + .0016 + (.046 if water_at(x, y) else 0); B.lathe('lit', [(0, 0), (.0125, 0), (.0125, .0016), (0, .0018)], (x, y, z), np.array((.50, .48, .42)), 18)
        for at in np.linspace(0, s[-1], 6)[1:-1]:
            x, y = np.interp(at, s, c[:, 0]), np.interp(at, s, c[:, 1])
            if water_at(x, y): continue
            B.stick('metal', (x, y, Z), (x, y, Z + .060), .0016, np.array((.8, .8, .8))); B.ball('gloss', (x, y, Z + .066), .0140, srgb('#f0b428'), 16)
BR = []
def water_at(x, y): i, j = int(y / PX), int((x - X0) / PX); return not (0 <= i < NY and 0 <= j < NX and LANDMAP[i, j])
def railway():
    p = np.array(RAIL + RAIL[:3]); c = curve(p, 30)[30:-30]; c = fine(c, .0115); d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; m = np.column_stack([-d[:, 1], d[:, 0]]); z = Z + .0042
    for k, (q, n) in enumerate(zip(c, m)):
        wet = water_at(*q); B.stick('match', (*(q - n * .0165), Z + .0022), (*(q + n * (.0165 + .003 * (R.random() - .5))), Z + .0022), .0020, srgb('#8a5f38') * (.8 + .4 * R.random()), square=True)
        if wet and k % 4 == 0: [B.stick('match', (*(q + n * s * .010), Z), (*(q + n * s * .019), -.01), .0018, MATCH * .85, square=True) for s in (-1, 1)]; B.stick('match', (*(q - n * .018), .004), (*(q + n * .012), Z - .002), .0012, MATCH * .85, square=True)
    for s in (-1, 1): B.tube('metal', np.column_stack([c + m * s * .0095, np.full(len(c), z)]), .0011, np.array((.75, .72, .68)), 5)
    for k in range(0, len(c) - 1): 
        if not water_at(*c[k]) and k % 2 == 0: [B.ball('cork', (*(c[k] + m[k] * (.022 * (R.random() - .5) * 2)), Z + .0005), .0018 + .0014 * R.random(), WHITE * .55, 5) for _ in range(3)]
def train():
    """Eight wagons are the eight weeks; the cup rides at the end. Done weeks carry a ball, this one wears the armband."""
    x, y, size = TRAIN; B.push((x, y, Z + .0055), 0, size); x = y = z = 0; gap = .150
    def wheels(l):
        for u in (-l, l):
            for s in (-1, 1): B.stick('gloss', (u, s * .0080, .0055), (u, s * .0115, .0055), .0058, INK, 14); B.ball('metal', (u, s * .0118, .0055), .0020, np.array((.9, .7, .3)), 6)
    with B.push((x, y, z), math.pi):
        # Engine: a wine cork, a matchbox, a toothpaste cap.
        wheels(.040); wheels(.014); B.box('match', (-.062, -.014, .009), (.064, .014, .014), INK); B.stick('cork', (-.018, 0, .030), (.060, 0, .030), .0150, WHITE, 24); B.stick('metal', (.058, 0, .030), (.063, 0, .030), .0160, np.array((.9, .7, .3)), 24); [B.stick('gloss', (u, 0, .030), (u + .003, 0, .030), .0158, RED, 24) for u in (.0, .03)]; B.lathe('gloss', [(.0055, 0), (.0055, .012), (.0085, .020), (.0085, .024), (.006, .024)], (.044, 0, .043), WHITE, 18); B.lathe('metal', [(.006, 0), (.006, .005), (0, .009)], (.018, 0, .044), np.array((.9, .7, .3)), 14)
        B.box('card', (-.060, -.0170, .014), (-.016, .0170, .058), srgb('#d8a92e')); [B.quad('lit', [(u, s * .0174, .034), (u + .014, s * .0174, .034), (u + .014, s * .0174, .050), (u, s * .0174, .050)], GLOWS[0]) for u in (-.056, -.036) for s in (-1, 1)]; B.box('card', (-.066, -.021, .058), (-.010, .021, .061), srgb('#a22f24')); B.ball('lit', (.066, 0, .034), .0040, (16, 12, 7), 10)
    smoke((x - .044, y, z + .070), .020, 8, (1.0, .25))
    for i in range(9):
        u = x + .135 + gap * i; B.stick('metal', (u - .075, y, z + .010), (u - .058, y, z + .010), .0012, np.array((.7, .7, .7)))
        with B.push((u, y, z)):
            wheels(.040); tone_ = [srgb('#a8452f'), srgb('#3f6f74'), srgb('#2f5f9a'), srgb('#7a5a34'), srgb('#8a4a36'), srgb('#4b6a46'), srgb('#7a5a34'), srgb('#a8452f'), INK * 2][i]; B.box('match', (-.061, -.0165, .009), (.061, .0165, .0125), INK)
            if i < 8:
                for s in (-1, 1): [B.box('match', (-.060, s * .0160 - .0012, .013 + .0062 * k), (.060, s * .0160 + .0012, .0184 + .0062 * k), tone_ * (.85 + .25 * R.random())) for k in range(3)]; [B.box('match', (s * .0588 - .0012, -.016, .013 + .0062 * k), (s * .0588 + .0012, .016, .0184 + .0062 * k), tone_) for k in range(3)]
                # The number lies on a slanted lid so that it can be read from above.
                face = srgb(['#c8402c', '#2f6f74', '#bdf255', '#5d4a34', '#5d4a34', '#5d4a34', '#5d4a34', '#5d4a34'][i]) ; n = np.array((0, -math.sin(.72), math.cos(.72))); e = np.array((0, math.cos(.72), math.sin(.72))); o = np.array((0, -.014, .030)); h = .043; w = .050 if i < 3 else .034
                f = lambda a, b, k: tuple(o + np.array((a, 0, 0)) + e * b + n * k); B.add('card', [f(-w / 2, 0, 0), f(w / 2, 0, 0), f(w / 2, h, 0), f(-w / 2, h, 0), f(-w / 2, 0, -.003), f(w / 2, 0, -.003), f(w / 2, h, -.003), f(-w / 2, h, -.003)], [(0, 1, 2, 3), (4, 5, 1, 0), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7)], face); card(f'w{i + 1}', [f(-h / 2, 0, .0006), f(h / 2, 0, .0006), f(h / 2, h, .0006), f(-h / 2, h, .0006)])
                if i < 2: FOOTBALLS.append((*B.world((.044, 0, .029))[0], .0135 * size))
                if i == 2: [B.box('cloth', (s * .0455 - .008, -.0195, .010), (s * .0455 + .008, .0195, .0345), LIME) for s in (-1, 1)]
            else: k = 1.5; gold = np.array((.95, .66, .22)); B.lathe('wood', [(0, 0), (.016, 0), (.016, .008), (0, .008)], (0, 0, .0125), srgb('#6a4022'), 24); B.lathe('metal', [(a * k, b * k) for a, b in ((0, 0), (.013, 0), (.013, .004), (.004, .008), (.0035, .018), (.008, .022), (.017, .032), (.0195, .050), (.018, .050), (.012, .032), (0, .028))], (0, 0, .0205), gold, 30); [B.tube('metal', [(s * (.017 + .009 * math.sin(t)) * k, 0, .0205 + (.040 + .009 * math.cos(t)) * k) for t in np.linspace(0, math.pi, 10)], .0016, gold, 6) for s in (-1, 1)]; [B.stick('cloth', (s * .016, 0, .044), (s * .056, 0, .0125), .0006, WHITE, 4) for s in (-1, 1)]
    B.stack.pop()
FOOTBALLS = []
def bus():
    """The team's bus is a matchbox on bottle caps: here you are."""
    x, y = W(BUS); a = math.pi / 2 - .06
    with B.push((x, y, Z), a, 1.32):
        ring((0, 0), .088, np.linspace(0, TAU, 60), .006, .0016, WHITE); l, w, h = .062, .026, .050; B.box('card', (-l, -w, .010), (l, w, h), BLUE * 1.15); B.box('card', (-l - .0006, -w - .0006, .010), (l + .0006, w + .0006, .024), WHITE); B.box('match', (-l - .006, -w + .003, .014), (-l, w - .003, h - .004), MATCH)
        for s in (-1, 1):
            for k in range(5): u = -.052 + .0215 * k; B.quad('lit', [(u, s * (w + .0008), .030), (u + .0165, s * (w + .0008), .030), (u + .0165, s * (w + .0008), .044), (u, s * (w + .0008), .044)], GLOWS[0] * .9)
            for u in (-.038, .038): t = np.linspace(0, TAU, 43); B.grid('metal', np.stack([np.column_stack([u + r * np.cos(t), np.full(43, s * q), .0125 + r * np.sin(t)]) for r, q in (((.0145 + .0010 * np.sign(np.sin(21 * t))), w - .001), (.0125, w + .005), (.0110, w + .0058), (0, w + .0058))], 0), np.array((.85, .82, .78)))
        B.quad('lit', [(l + .0008, -.021, .027), (l + .0008, .021, .027), (l + .0008, .021, .045), (l + .0008, -.021, .045)], GLOWS[1] * .7); [B.ball('lit', (l + .001, s * .018, .018), .0036, (14, 11, 6), 8) for s in (-1, 1)]; B.box('cloth', (-.016, -w - .0016, .0085), (.006, w + .0016, h + .0016), LIME); [FOOTBALLS.append((*B.world((u, .004, 0))[0][:2], Z + 1.32 * h + .015, .016)) for u in (-.040,)]
    top = np.array([x + .004, y + .036, Z + .185]); flag('here', (x + .004, y + .030, Z + .06), top, {'haupt': (.290, .0742), 'nah': (.200, .0512), 'handy': (.235, .129)}[CAM], left=True, lean=.45, wave=.005)
def balls():
    """Real footballs: the seams of build_tunnel.py's ball in small."""
    phi = (1 + 5 ** .5) / 2; poles = np.array([(0, a, b * phi) for a in (1, -1) for b in (1, -1)]); poles = np.concatenate([poles, poles[:, [1, 2, 0]], poles[:, [2, 0, 1]]]) / math.hypot(1, phi); import bmesh
    m = bmesh.new(); bmesh.ops.create_icosphere(m, subdivisions=5, radius=1); m.verts.index_update(); v = np.array([p.co for p in m.verts]); f = np.array([[p.index for p in q.verts] for q in m.faces]); m.free(); k = np.sort(v @ poles.T, 1)[:, -1]; dark = smooth(.930, .942, k); seam = np.exp(-((np.sort(v @ poles.T, 1)[:, -1] - np.sort(v @ poles.T, 1)[:, -2]) / .02) ** 2) * (1 - dark)
    for x, y, z, r in FOOTBALLS: B.add('gloss', v * r + (x, y, z), f, WHITE[None] * (1 - .55 * seam[:, None]) * (1 - dark[:, None]) + srgb('#16323a')[None] * dark[:, None], True)
def hills():
    for (cx, cy), r, n, seed in HILLS:
        for k in range(n): t = np.linspace(0, TAU, 60, endpoint=False); f = np.random.default_rng(seed).random(4) * TAU; w = (1 + .12 * np.sin(2 * t + f[0]) + .07 * np.sin(3 * t + f[1]) + .03 * np.sin(7 * t + f[2] + k)) * r * (1 - k / (n + .6)); o = np.column_stack([cx + w * np.cos(t) * 1.1, cy + w * np.sin(t)]); B.poly('cork', o, Z, Z + .020 * (k + 1), WHITE); B.poly('felt', np.array((cx, cy)) + (o - (cx, cy)) * .97, Z + .020 * (k + 1), Z + .020 * (k + 1) + .0015, srgb('#a9a25c') * (.9 + .1 * (k % 2)))
def corner():
    """One block is not built yet: pencil lines, glue, scissors, roofs waiting."""
    x, y = W((-1.535, .385))
    with B.push((x, y, Z), .0):
        B.box('card', (-.19, -.145, 0), (.19, .145, .002), srgb('#c9a877')); card('plan', [(-.185, -.14, .0026), (.185, -.14, .0026), (.185, .14, .0026), (-.185, .14, .0026)])
        with B.push((.100, -.030, .0025), .35): c = [(-.046, -.028, .020), (.046, -.028, .020), (.046, .028, .020), (-.046, .028, .020)]; B.box('card', (-.046, -.028, 0), (.046, .028, .0199), srgb('#a22f24')); card('box', [(p[0], p[1], .0203) for p in c]); [B.stick('match', (-.07 + .03 * R.random(), .04 + .012 * k, .002), (-.02 + .03 * R.random(), .045 + .010 * k, .002), .0011, MATCH, square=True) for k in range(4)]
        # Scissors: two blades, two rings.
        with B.push((-.10, .02, .005), .9):
            for s in (-1, 1): B.add('metal', [(0, -.004 * s, 0), (.085, .012 * s, 0), (.0, .006 * s, 0), (0, -.004 * s, .0022), (.083, .012 * s, .001), (0, .006 * s, .0022)], [(0, 1, 2), (3, 4, 5)], np.array((.85, .86, .88))); B.add('metal', [(0, -.004 * s, 0), (.085, .012 * s, 0), (.083, .012 * s, .001), (0, -.004 * s, .0022), (0, .006 * s, 0), (0, .006 * s, .0022)], [(0, 1, 2, 3), (1, 4, 5, 2)], np.array((.85, .86, .88))); B.tube('gloss', curve([(.0, .002 * s, .002), (-.020, -.012 * s, .003), (-.040, -.006 * s, .003), (-.058, -.014 * s, .003), (-.052, -.030 * s, .003), (-.034, -.028 * s, .003), (-.020, -.012 * s, .003)], 8), .0032, RED, 10)
            B.lathe('metal', [(0, .005), (.003, .005), (.003, 0)], (0, 0, 0), np.array((.9, .8, .5)), 12)
        # Glue with a twisted cap and a drip.
        B.lathe('gloss', [(0, 0), (.021, 0), (.022, .003), (.022, .068), (.015, .078), (.008, .082), (.008, .088), (.0045, .104), (.002, .110), (0, .110)], (-.165, -.085, .002), WHITE, 28); B.lathe('gloss', [(.0223, .018), (.0226, .019), (.0226, .055), (.0223, .056)], (-.165, -.085, .002), srgb('#e0a63a'), 28)
        for i in range(3): w = .05; u, v = -.02 + .065 * i, .085 + .02 * (i % 2); ribbed((u - .025, v - .022, .002), (u + .025, v - .022, .002), (u - .025, v, .018), (u + .025, v, .018), pick(*ROOFS)); ribbed((u - .025, v + .022, .002), (u + .025, v + .022, .002), (u - .025, v, .018), (u + .025, v, .018), pick(*ROOFS))
def scatter():
    """What is left over: trees, folk, cars, street lamps, washing lines. Returns how many."""
    spots, n = [], dict(trees=0, folk=0, cars=0, lamps=0, boats=0)
    for p, half, houses in ROADS:
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; on = lambda t: np.array([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])])
        t = .05
        while t < s[-1] - .03:
            k = on(t); bare = quarter(*unW(k)) == 'raw'; e = on(t + .01) - k; a = math.atan2(e[1], e[0]); m = np.array([-math.sin(a), math.cos(a)]); side = 1 if R.random() < .5 else -1
            if X0 < k[0] < X1 and not water_at(*k):
                if R.random() < (.12 if bare else .5) and not any(np.hypot(*(k - q)) < .14 for q in TAPED): car(*(k - m * side * half * .48), a + (0 if side > 0 else math.pi)); n['cars'] += 1
                for side in (-1, 1):
                    q = k + m * side * (half + .0045)
                    if not bare and R.random() < .2 + .5 * math.exp(-(way_far(k) / .08) ** 2) and not water_at(*q): lamp(*q, Z, a - side * math.pi / 2 + 0); n['lamps'] += 1
                    for _ in range(R.integers(0, 2 if bare else 5)): q = on(t + .05 * R.random()) + m * side * (half + .0035 + .004 * R.random()); folk(*q, Z); n['folk'] += 1
            t += .075 + .06 * R.random()
    for p in WIDE:
        # The avenue: one kind of tree, one size, in two rows.
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        for t in np.arange(.03, s[-1] - .02, .056):
            k = np.array([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]); e = np.array([np.interp(t + .01, s, p[:, 0]), np.interp(t + .01, s, p[:, 1])]) - k; m = np.array([-e[1], e[0]]) / np.linalg.norm(e); [spots.append((*(k + m * side * .0385), Z, .62, 1)) for side in (-1, 1)]
    for _ in range(60000):
        x, y = X0 + .01 + (X1 - X0 - .02) * R.random(), .125 + (Y1 - .14) * R.random()
        if len(spots) >= (560 if not PHONE else 190): break
        if quarter(*unW((x, y))) == 'raw' and R.random() < .72: continue
        if claim(x, y, .018, .018, pad=.001): spots.append((x, y, Z, .55 + .75 * R.random() ** 1.3))
    for _ in range(60):
        t = R.random() * TAU; r = .55 + .4 * R.random(); o = cliff_outline(4)[int(t / TAU * 90) % 90]; q = np.array(CLIFF) + (o - CLIFF) * (.90 + .06 * R.random())
        if not (.80 < q[0] < 1.30 and .80 < q[1] < 1.22 and R.random() < .8) and np.hypot(q[0] - .83, q[1] - .80) > .07 and (CAM == 'nah' or not (.90 < q[0] < 1.42 and q[1] < .82)): spots.append((*there('cliff', (*q, CZ)), .45 + .3 * R.random()))
    for (cx, cy), r, h in [(c, r * .85, n) for c, r, n, _ in HILLS]:
        for _ in range(26): t, k = R.random() * TAU, R.random(); ring_ = int((1 - k) * h); spots.append((cx + r * k * math.cos(t), cy + r * k * math.sin(t), Z + .020 * max(1, ring_), .6 + .5 * R.random()))
    for x, y in [(.17, .66), (.23, .70), (.29, .66), (.17, .84), (.24, .845), (.30, .83), (-.44, .665), (-.44, .74), (-.44, .82), (-.46, .30), (-.46, .40), (-.46, .50), (.10, .66), (-.40, .645), (.305, .27), (.30, .62), (-.60, 1.86), (-.60, 1.93), (-.60, 2.0), (-.60, 2.07), (-.05, 1.86), (-.05, 2.07), (.05, 2.10), (.25, 2.07), (-.62, 2.36), (-.1, 2.37), (.10, 2.36), (.22, 2.30), (.30, 2.22), (.50, 1.0), (.62, .76), (.60, .88), (.52, .83), (.64, .98)][:11 if PHONE else None]: spots.append((*there('school', W((x, y))), Z, .65 + .4 * R.random()))
    for _ in range(50): folk(*there('school', W((.12 + .2 * R.random(), .64 + .2 * R.random()))), Z)
    for k in range(0 if PHONE else 12): B.tube('match', [(*W((-.42 + .016 * k, .655)), Z + .005) + np.array((0, .006 * math.cos(a), .005 * math.sin(a))) for a in np.linspace(0, TAU, 10)], .0006, pick('#c8402c', '#2f5f9a', '#2a2d30', '#e0a63a'), 4)
    n['trees'] = trees(spots)
    for q in BOATS: boat(*q); n['boats'] += 1
    for x, y in BUOYS: B.stick('match', (x, y, -.01), (x + .002, y, .026), .0008, MATCH); B.lathe('gloss', [(0, -.006), (.010, -.002), (.010, .006), (.004, .015), (0, .016)], (x, y, 0), RED if x > .5 else srgb('#3f7a52'), 14)
    return n
TAPED = []
def table():
    o = .035; B.box('benchDark', (X0 - o, .0, -.05), (X1 + o, Y1 + o, -.012), WHITE)
    for lo, hi in (((X0 - o, 0, -.06), (X0, Y1 + o, Z + .016)), ((X1, 0, -.06), (X1 + o, Y1 + o, Z + .016)), ((X0 - o, Y1, -.06), (X1 + o, Y1 + o, Z + .016))): B.box('bench', lo, hi, WHITE)
    # The front is a slanted rail with two plates screwed on.
    a, b = (-.004, Z + .010), (-.128, -.082); B.add('bench', [(X0 - o, a[0], a[1]), (X1 + o, a[0], a[1]), (X1 + o, b[0], b[1]), (X0 - o, b[0], b[1]), (X0 - o, .004, a[1]), (X1 + o, .004, a[1]), (X0 - o, .004, -.1), (X1 + o, .004, -.1), (X0 - o, b[0], -.13), (X1 + o, b[0], -.13)], [(3, 2, 1, 0), (0, 1, 5, 4), (4, 5, 7, 6), (8, 9, 2, 3)], WHITE)
    d = np.array((b[0] - a[0], b[1] - a[1])); l = np.linalg.norm(d); d /= l; n = np.array((d[1], -d[0])); n *= np.sign(n[1]); at = lambda x, t, k: (x, a[0] + d[0] * t + n[0] * k, a[1] + d[1] * t + n[1] * k)
    for tex, x0, x1 in (('plaque', -1.30, -.56), ('week', -.50, .62)) if not PHONE else (('plaque', -.72, -.06), ('wk', .02, .72)):
        t0, t1 = .016, .124
        if tex != 'plaque':
            # A slate in a wooden frame; the name of the district is cut out of coloured card and glued on.
            f = .008; corner_ = lambda x, t, k: at(x, t, k)
            for u0, u1, v0, v1 in ((x0 - f, x1 + f, t0 - f, t0), (x0 - f, x1 + f, t1, t1 + f), (x0 - f, x0, t0, t1), (x1, x1 + f, t0, t1)): B.add('match', [at(u0, v1, 0), at(u1, v1, 0), at(u1, v0, 0), at(u0, v0, 0), at(u0, v1, .007), at(u1, v1, .007), at(u1, v0, .007), at(u0, v0, .007)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], MATCH * .9)
        card(tex, [at(x0, t1, .0034), at(x1, t1, .0034), at(x1, t0, .0034), at(x0, t0, .0034)])
    # Under the rail: boards, a row of drawers, brass handles.
    y = -.10; B.box('bench', (X0 - o, y, -.60), (X1 + o, y + .02, -.10), WHITE * .9)
    for i in range(int((X1 - X0) / .62)): u = X0 + .04 + .62 * i; B.box('bench', (u, y - .016, -.34), (u + .56, y, -.13), WHITE * 1.1); B.tube('metal', curve([(u + .22, y - .016, -.24), (u + .22, y - .045, -.245), (u + .34, y - .045, -.245), (u + .34, y - .016, -.24)], 6), .006, np.array((.9, .68, .3)), 8)
    for x in (X0 + .1, X1 - .1):
        for y in (.15, Y1 - .1): B.box('bench', (x - .045, y - .045, FLOOR), (x + .045, y + .045, -.05), WHITE)
    B.add('water', [(X0, .0, 0), (X1, .0, 0), (X1, Y1, 0), (X0, Y1, 0)], [(0, 1, 2, 3)], WHITE)
def cloths():
    """Three more tables under sheets. The folds are really dropped over the things and kept in a file."""
    spec = {'S': ((-3.0, 3.05), (1.42, .86)), 'R': ((-1.38, 3.05), (1.34, .86)), 'L': ((.16, 3.05), (1.34, .86))}; rng = np.random.default_rng(9)
    if PHONE: B.push((.27, 1.30, .13), 0, .36)
    for key, ((x, y), (w, d)) in spec.items():
        B.box('bench', (x, y, -.05), (x + w, y + d, -.01), WHITE); [B.box('bench', (x + u * w - .035, y + v * d - .035, FLOOR), (x + u * w + .035, y + v * d + .035, -.05), WHITE) for u in (.06, .94) for v in (.08, .92)]
        under = []
        if key == 'S':
            # The city: milk cartons, dominoes, a colander for the stadium. Only this one is uncovered by half.
            B.box('card', (x + .02, y + .02, -.01), (x + w - .02, y + d - .02, .004), srgb('#8f8a7c'))
            for i in range(13):
                for j in range(8):
                    u, v = x + .07 + .102 * i, y + .07 + .102 * j
                    if 8 <= i <= 11 and 1 <= j <= 3: continue
                    h = .05 + .17 * rng.random() ** 2 * (1.5 if 4 < i < 9 else 1)
                    with B.push((u, v, .004), .0): t = pick(*WALLS); B.box('card', (-.038, -.036, 0), (.038, .036, h), t); windows(.076, .072, h, .010, .55, (.010, .013), (.018, .022), 'f', door=False); B.box('card', (-.02, -.01, h), (.01, .02, h + .016), t * .8)
                    if i < 6: under.append((u, v, .04, h))
            cx, cy = x + .07 + .102 * 9.5, y + .07 + .204; B.lathe('metal', [(.085, .0), (.105, .045), (.118, .070), (.122, .070), (.120, .066), (.105, .040), (.08, .004)], (cx, cy, .004), np.array((.85, .85, .83)), 40); B.lathe('felt', [(0, .006), (.082, .006)], (cx, cy, .004), srgb('#4f9a48'), 30); [B.stick('match', (cx + .118 * math.cos(t), cy + .118 * math.sin(t), .06), (cx + .125 * math.cos(t), cy + .125 * math.sin(t), .15), .0022, MATCH) or B.ball('lit', (cx + .122 * math.cos(t), cy + .122 * math.sin(t), .152), .009, (9, 7.5, 5), 8) for t in (.6, 2.5, 3.8, 5.6)]
        else:
            for _ in range(13 if key == 'R' else 9): under.append((x + .12 + (w - .24) * rng.random(), y + .12 + (d - .24) * rng.random(), .05 + .06 * rng.random(), (.08 + .16 * rng.random()) * (1 if key == 'R' else 1.35)))
        name = f'{HERE}/men/cloth-{key}.npy'
        if not os.path.exists(name): drop(name, key, (x, y, w, d), under)
        v = np.load(name); n, m = v.shape[:2]; v = B.world(v).reshape(v.shape); u = np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'), -1); CARDS.append(sheet('cloth ' + key, MATS['sheet' + key], v, u, COL)); so = CARDS[-1].modifiers.new('s', 'SOLIDIFY'); so.thickness = .004 * B.stack[-1][2]
        front = x + w * (.5 if key != 'S' else .72); tw, th = (.56, .256) if not PHONE else (1.20, .55); tilt = .05 if key == 'R' else -.04; c = np.array([(-tw / 2, 0), (tw / 2, 0), (tw / 2, th), (-tw / 2, th)]); c = rot2(c, tilt); oy, oz = y - .09, .005 + ({'L': .125, 'R': .07}.get(key, 0) if CAM == 'nah' else 0); card('tag' + key, [(front + p, oy + q * .35, oz + q * .93) for p, q in c]); B.tube('cloth', curve([(front - tw * .43, oy + .035, oz + .11), (front - tw * .55, oy - .01, oz + .06), (front - tw * .62, oy + .08, -.02)], 8), .004, MATCH, 6)
    if PHONE: B.stack.pop()
def drop(file, key, rect, under):
    x, y, w, d = rect; temp = bpy.data.collections.new('temp'); SCENE.collection.children.link(temp); q = Batch(); q.box('card', (x, y, -.05), (x + w, y + d, 0), WHITE)
    for u, v, r, h in under: q.box('card', (u - r, v - r, 0), (u + r, v + r, h), WHITE) if key == 'S' else q.lathe('card', [(r * 1.2, 0), (r * .9, h * .7), (r * .45, h * .97), (0, h)], (u, v, 0), WHITE, 14)
    q.build(MATS, temp)
    for o in temp.objects: c = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .006; o.collision.cloth_friction = 25
    n, m = 130, 96; lo, hi = (x - .22, y - .30), (x + w + .22, y + d + .22)
    if key == 'S': hi = (x + w * .47, y + d + .22)
    g = np.stack(list(np.meshgrid(np.linspace(lo[0], hi[0], n), np.linspace(lo[1], hi[1], m), indexing='ij')) + [np.full((n, m), max(u[3] for u in under) + .02)], -1); o = sheet('drop', MATS['card'], g, g[..., :2], temp); s = o.modifiers.new('cloth', 'CLOTH').settings; s.quality, s.mass, s.tension_stiffness, s.bending_stiffness, s.air_damping = 8, .35, 18, .18, 1.5; o.modifiers['cloth'].collision_settings.distance_min = .005; o.modifiers['cloth'].point_cache.frame_end = 70
    for f in range(1, 62): SCENE.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; v = np.zeros(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); np.save(file, v.reshape(n, m, 3)); SCENE.frame_set(1)
    for o in list(temp.objects): bpy.data.objects.remove(o)
    bpy.data.collections.remove(temp)
def sheets():
    for key, kind, a, b in (('S', 'check', '#eee6d4', '#4a78a6'), ('R', 'stripe', '#e7dcc2', '#b8503c'), ('L', 'plain', '#5f8478', '#c8d4bc')):
        g = Nodes('sheet' + key); uv = g.add('SeparateXYZ', {0: g.add('UVMap').outputs[0]}).outputs; band = lambda s, n, k: g.math('LESS_THAN', g.math('FRACT', g.math('MULTIPLY', s, n)), k); f = g.math('MULTIPLY', g.math('ADD', band(uv[0], 15, .5), band(uv[1], 11, .5)), .42) if kind == 'check' else g.math('ADD', band(uv[0], 9, .18), g.math('MULTIPLY', band(uv[0], 9, .30), .4)) if kind == 'stripe' else g.math('MULTIPLY', band(uv[1], 13, .12), .6); c = g.mix(f, srgb(a), srgb(b)); MATS['sheet' + key] = g.bsdf(Base_Color=g.mul(c, g.range(g.noise(8, 4), .3, .7, .88, 1.04)), Roughness=.95, Sheen_Weight=.3, Normal=g.add('Bump', {'Height': g.noise(420, 2), 'Distance': .001}).outputs[0])
def room():
    """Behind it: shelves with everything a team needs to build a town."""
    X = 4.35; B.box('wood', (-7, -5, FLOOR - .02), (X, 6, FLOOR), srgb('#3a2116')); y = 4.85; [B.box('bench', (X - .17 * (i + 1) + .004, -4 + 2.2 * j + (.9 if i % 2 else 0), FLOOR), (X - .17 * i - .004, -4 + 2.2 * (j + 1) + (.9 if i % 2 else 0) - .008, FLOOR + .004), WHITE * (.85 + .25 * R.random())) for i in range(60) for j in range(-1, 4)]; offcuts(); wall, petrol = srgb('#d9c8a4'), srgb('#34606a'); B.box('card', (-7, y + .45, FLOOR), (X, y + .5, 3.2), wall); B.box('card', (-7, y + .445, .46), (X, y + .449, .56), BLUE)
    for lo, hi in (((X, -5, FLOOR), (X + .05, 1.35, 3.2)), ((X, 3.25, FLOOR), (X + .05, 6, 3.2)), ((X, 1.35, FLOOR), (X + .05, 3.25, .35)), ((X, 1.35, 1.75), (X + .05, 3.25, 3.2))): B.box('card', lo, hi, wall)
    B.box('card', (X - .004, -5, .16), (X, 6, .26), BLUE); sky = [(.10, .16, .36), (.22, .26, .46), (.62, .38, .36), (1.1, .62, .30), (1.3, .80, .42)]
    for k in range(40): c = np.array([np.interp(1 - (k + .5) / 40, np.linspace(0, 1, 5), [s[q] for s in sky[::-1]]) for q in range(3)]); B.quad('lit', [(X + .6, .6, .2 + .045 * k), (X + .6, 4.2, .2 + .045 * k), (X + .6, 4.2, .2 + .045 * (k + 1)), (X + .6, .6, .2 + .045 * (k + 1))], np.array([np.interp((k + .5) / 40, np.linspace(0, 1, 5), [s[q] for s in sky[::-1]]) for q in range(3)]) * .9)
    for q in (1.35, 1.97, 2.60, 3.20): B.box('gloss', (X - .02, q, .33), (X + .03, q + .05, 1.77), WHITE)
    for q in (.33, 1.0, 1.72): B.box('gloss', (X - .02, 1.35, q), (X + .03, 3.25, q + .05), WHITE)
    B.box('wood', (X - .16, 1.25, .28), (X + .02, 3.35, .33), WOOD); [B.lathe('gloss', [(0, 0), (.05, 0), (.065, .13), (.055, .13), (0, .11)], (X - .08, q, .33), c, 20) for q, c in ((1.5, srgb('#b8503c')), (2.9, srgb('#2f6f86')))]; FOOTBALLS.append((X - .08, 2.25, .44, .11))
    for k in range(40): a, h = R.random() * TAU, R.random(); B.stick('sponge', (X - .08, 1.5, .44), (X - .08 + .10 * h * math.cos(a), 1.5 + .12 * math.sin(a), .50 + .22 * h), .008, srgb('#5f8a44') * (.7 + .5 * h), 5, .001)
    for k, (q, h, c) in enumerate(((3.55, .5, '#c8402c'), (3.85, .62, '#3c4a50'), (4.15, .45, '#e0a63a'))): B.stick('wood', (X - .03, q, .62), (X - .03, q, .62 + h), .018, srgb(c), 12); B.box('metal', (X - .05, q - .06, .62 + h), (X - .01, q + .06, .68 + h + .04 * k), np.array((.6, .6, .6)))
    for z in (-.74, -.36, .02, .40): B.box('gloss', (-6.6, y, z), (X, y + .42, z + .03), petrol)
    for x in np.arange(-6.9, X, 1.15): B.box('gloss', (x - .02, y, FLOOR), (x + .02, y + .43, .43), petrol)
    shelf_things(y, X)
def offcuts():
    """Under and beside the table: a crate of offcuts, a stool, scraps on the floor. Nobody has swept."""
    with B.push((2.28, .30, FLOOR), .3):
        for s in (-1, 1): [B.box('match', (-.20, s * .15 - .008, .03 + .10 * k), (.20, s * .15 + .008, .11 + .10 * k), MATCH * (.7 + .2 * R.random())) for k in range(3)]; [B.box('match', (s * .20 - .008, -.15, .03 + .10 * k), (s * .20 + .008, .15, .11 + .10 * k), MATCH * (.7 + .2 * R.random())) for k in range(3)]
        for i in range(9): x, y = -.15 + .30 * R.random(), -.10 + .2 * R.random(); B.stick('paper', (x, y, .05), (x + .10 * (R.random() - .5), y + .08 * (R.random() - .5), .42 + .25 * R.random()), .022, pick('#e9dcc0', '#8fb0b4', '#c9a06a', '#c8402c', '#2f5f9a'), 14)
    with B.push((2.85, 1.72, FLOOR), -.25): B.box('card', (-.24, -.20, 0), (.24, .20, .30), srgb('#b98b4e') * .9); [B.box('card', p, q, srgb('#c9a06a')) for p, q in (((-.24, -.34, .285), (.24, -.20, .29)), ((-.24, .20, .285), (.24, .34, .29)))]; card('label1', [(-.15, -.202, .06), (.15, -.202, .06), (.15, -.202, .24), (-.15, -.202, .24)]); [house(-.12 + .12 * i, .0, .2 * i, .05, .05, .04, 'gable', z=.26, glow=0, style='raw') for i in range(3)]
    FOOTBALLS.append((2.42, 1.45, FLOOR + .11, .11)); FOOTBALLS.extend([(.34, 2.36, FLOOR + .11, .11)] if PHONE else [])
    for _ in range(40 if PHONE else 0): x, y = -.9 + 1.8 * R.random(), 2.15 + .9 * R.random(); s = .015 + .04 * R.random(); a = R.random() * TAU; B.poly('card', rot2([(-s, -s * .5), (s, -s * .6), (s * .7, s * .5), (-s * .8, s * .6)], a) + (x, y), FLOOR + .005, FLOOR + .007, pick('#d3b47f', '#c8402c', '#2f6f86', '#e9dcc0', '#bdf255', '#e0a63a'))
    for _ in range(70): x, y = 1.72 + 1.3 * R.random(), -.2 + 1.9 * R.random(); s = .015 + .05 * R.random(); a = R.random() * TAU; c = rot2([(-s, -s * .5), (s, -s * .6), (s * .7, s * .5), (-s * .8, s * .6)], a); B.poly('card', c + (x, y), FLOOR + .005, FLOOR + .007, pick('#d3b47f', '#c8402c', '#2f6f86', '#e9dcc0', '#bdf255', '#e0a63a'))
def shelf_things(y, X):
    """What a team needs to build a town, each thing recognisable: paint tins with runs, brushes in jars, marked boxes, rolls, spare houses, cups."""
    dim = .62; marks = list(range(1, 11)); n = 0
    for z in (-.71, -.33, .05, .43):
        x = -6.4
        while x < X - .35:
            k = (n * 7 + int(z * 50)) % 11; n += 1; v = y + .05
            if k in (0, 4, 8):
                # A marked box: corrugated, with its lid a little askew.
                w, h = .30 + .10 * R.random(), .17 + .10 * R.random(); c = pick('#c39a63', '#b98b4e', '#caa673') * dim; B.box('card', (x, v, z), (x + w, v + .26, z + h), c)
                with B.push((x + w / 2, v + .13, z + h), .05 * (R.random() - .5)): B.box('card', (-w / 2 - .008, -.140, -.045), (w / 2 + .008, .140, .006), c * 1.12)
                m = .13 if w > .33 else .115; card(f'label{marks[n % 10]}', [(x + w / 2 - m, v - .002, z + .025), (x + w / 2 + m, v - .002, z + .025), (x + w / 2 + m, v - .002, z + .025 + m * .8), (x + w / 2 - m, v - .002, z + .025 + m * .8)]); w += .02
            elif k in (1, 6):
                # Paint tins: one stands on another, paint has run down.
                w = .02
                for i in range(R.integers(2, 4)):
                    r = .062 + .012 * R.random(); c = pick('#c8402c', '#e0a63a', '#2f6f86', '#4f7a4a', '#d98ea0', '#e9dcc0') * dim
                    for j in range(R.integers(1, 3)):
                        q = z + .125 * j; B.lathe('metal', [(0, 0), (r, 0), (r, .004), (r * .98, .008), (r * .98, .108), (r, .112), (r, .118), (r * .9, .116), (0, .114)], (x + w + r, v + .10, q), np.array((.5, .5, .49)), 24); B.lathe('gloss', [(r * .99, .030), (r * 1.0, .032), (r * 1.0, .090), (r * .99, .092)], (x + w + r, v + .10, q), c, 24)
                        for t in (-1.9, -1.5, -1.2): B.stick('gloss', (x + w + r + r * math.cos(t), v + .10 + r * math.sin(t), q + .114), (x + w + r + r * math.cos(t), v + .10 + r * math.sin(t), q + .114 - .05 * R.random() - .01), .006, c * 1.15, 7)
                    w += 2 * r + .012
            elif k in (2, 9):
                # Brushes and rulers in a jar.
                r = .06; c = pick('#8fb0b4', '#d8c49a', '#3f6f74') * dim; B.lathe('gloss', [(0, 0), (r, 0), (r * 1.04, .06), (r, .14), (r * .9, .14), (0, .10)], (x + r, v + .10, z), c, 22); w = .15
                for i in range(7): t = R.random() * TAU; p = np.array((x + r + .03 * math.cos(t), v + .10 + .03 * math.sin(t), z + .05)); e = p + (.05 * math.cos(t), .03 * math.sin(t), .16 + .06 * R.random()); B.stick('wood', p, e, .006, pick('#c8402c', '#e0bd8a', '#2f5f9a', '#e0a63a') * dim, 7); B.stick('metal', e, e + (e - p) * .10, .0075, np.array((.6, .6, .6)), 7); B.stick('sponge', e + (e - p) * .10, e + (e - p) * .30, .0085, srgb('#6a4a2c') * dim, 7, .003)
            elif k in (3,):
                # Spare houses, waiting for their street.
                w = .0
                for i in range(3):
                    with B.push((x + .07 + .12 * i, v + .10, z), .1 * (R.random() - .5), 2.0): house(0, 0, 0, .046, .050, .034 + .012 * R.random(), ['gable', 'front', 'step'][i], z=0, glow=0, style=['old', 'raw', 'north'][i])
                w = .38
            elif k in (5,):
                # Rolls of paper lie in a heap.
                for i, (a, b) in enumerate(((0, 0), (.062, 0), (.124, 0), (.031, .054), (.093, .054), (.062, .108))): c = pick('#e9dcc0', '#8fb0b4', '#c9a06a', '#d9b0a0') * dim; B.stick('paper', (x + .04 + a, v, z + .031 + b), (x + .04 + a, v + .30, z + .031 + b), .030, c, 18); B.stick('paper', (x + .04 + a, v - .001, z + .031 + b), (x + .04 + a, v + .01, z + .031 + b), .012, c * .25, 12)
                w = .21
            elif k in (7,):
                g = np.array((.95, .66, .22)) * .7; B.lathe('wood', [(0, 0), (.05, 0), (.05, .03), (0, .03)], (x + .08, v + .1, z), srgb('#4a2c18'), 20); B.lathe('metal', [(0, .03), (.03, .03), (.012, .05), (.012, .09), (.055, .13), (.065, .21), (.060, .21), (.045, .14), (0, .11)], (x + .08, v + .1, z), g, 26); [B.tube('metal', [(x + .08 + s * (.060 + .030 * math.sin(t)), v + .1, z + .165 + .032 * math.cos(t)) for t in np.linspace(0, math.pi, 10)], .005, g, 6) for s in (-1, 1)]; w = .18
            else: FOOTBALLS.append((x + .11, v + .12, z + .11, .11)); w = .24
            x += w + .015 + .05 * R.random()
def stall(x, y, a):
    c = pick('#c8402c', '#2f5f9a', '#3f7a52', '#e0a63a')
    with B.push((x, y, Z), a):
        B.box('match', (-.020, -.010, .008), (.020, .010, .010), MATCH)
        for i in (-1, 1):
            for j in (-1, 1): B.stick('match', (i * .019, j * .010, 0), (i * .019, j * .010, .026), .0009, MATCH, square=True)
        for k in range(6): B.add('paper', [(-.023 + .0077 * k, -.015, .024), (-.0153 + .0077 * k, -.015, .024), (-.0153 + .0077 * k, .012, .034), (-.023 + .0077 * k, .012, .034)], [(0, 1, 2, 3)], c if k % 2 else WHITE)
        for _ in range(14): B.ball('gloss', (-.018 + .036 * R.random(), -.008 + .016 * R.random(), .0115), .0020, pick('#c8402c', '#e0a63a', '#4f9a48', '#8fb0c4', '#d9793a'), 6)
        folk(.006, .016, 0); folk(-.008, -.018, 0)
def crates(x, y, a, n=8):
    with B.push((x, y, Z), a):
        for i in range(n): u, v, k = .0165 * (i % 4), .0165 * (i // 4 % 2), i // 8 if n > 8 else 0; B.box('match', (u, v, .0125 * k), (u + .015, v + .015, .0125 * k + .012), MATCH * (.7 + .4 * R.random())); B.box('gloss', (u + .002, v + .002, .0125 * k + .010), (u + .013, v + .013, .0125 * k + .0128), pick('#8fb0c4', '#c8402c', '#e0a63a', '#4f9a48'))
def container(x, y, a, rows, high):
    with B.push((x, y, Z), a):
        for i in range(rows):
            for k in range(R.integers(1, high + 1)): ribbed((-.022, -.0095 + .021 * i, .0165 * (k + 1)), (.022, -.0095 + .021 * i, .0165 * (k + 1)), (-.022, .0095 + .021 * i, .0165 * (k + 1) + .00001), (.022, .0095 + .021 * i, .0165 * (k + 1) + .00001), c := pick('#c8402c', '#e0a63a', '#2f6f86', '#4f7a4a', '#d9793a', '#8a4a78'), .004, .0005, .0005); B.box('gloss', (-.022, -.0095 + .021 * i, .0165 * k), (.022, .0095 + .021 * i, .0165 * k + .0158), c * .9)
def market():
    '''Life on the empty squares: fish market beside the bus, a yard full of containers, a fair behind the technical school.'''
    if PHONE: [stall(*W((x, y)), a) for x, y, a in ((.115, .235, .1), (-.055, .235, .05), (-.07, .30, .1), (.125, .385, 1.5))]; [folk(*W((-.10 + .22 * R.random(), .20 + .24 * R.random())), Z) for _ in range(26)]; return
    for x, y, a in ((.455, .300, .1), (.515, .300, .05), (.455, .385, 3.2), (.515, .395, 3.1), (.575, .345, 1.5), (.445, .455, .2)): stall(*W((x, y)), a)
    for x, y, a, n in ((.56, .43, .4, 12), (.60, .25, .9, 8), (.53, .235, .1, 16), (.60, .655, .2, 12), (.16, 1.20, .3, 16), (.63, 1.06, .2, 12)): crates(*W((x, y)), a, n)
    for x, y, a, r, h in ((.47, 1.06, .0, 2, 3), (.57, 1.06, .05, 2, 2), (.20, 1.715, .02, 1, 2), (.28, 1.718, .02, 1, 3), (.47, 1.725, .0, 1, 3), (.55, 1.73, 0, 1, 2), (.66, 1.735, .05, 1, 3)): container(*W((x, y)), a, r, h)
    for _ in range(46): folk(*W((.43 + .18 * R.random(), .24 + .26 * R.random())), Z)
    for _ in range(40): folk(*W((-.26 + .30 * R.random(), .625 + .045 * R.random())), Z)
    for i in range(9): car(*W((.16 + .030 * i - .15, 2.115)), math.pi / 2 + .05)
    for i in range(7): car(*W((-.48 + .030 * i, 2.118)), -math.pi / 2)
def claims():
    """Every landmark takes its plot before the town may build."""
    for name, x, y, w, d in (('school', -.07, .545, .74, .68), ('nordkai', -.33, 2.11, .90, .58), ('nordkai', .13, 1.90, .40, .20), ('nordkai', .13, 1.735, .46, .10), ('werft', .43, 1.20, .60, .42), ('books', -1.115, .73, .33, .27), ('cup', -.99, 1.965, .50, .29), ('church', -.71, .715, .34, .24), ('corner', -1.535, .385, .40, .31), ('gas', .51, 1.985, .25, .23), ('park', -1.54, 1.045, .37, .20)):
        if name in PLACE: q = PLACE[name]; claim(*there(name, W((x, y))), *(np.array((w, d)) * (q[2] if q else 1)), 0, test=False)
    for x, y, *_ in BAGS: claim(*W((x, y)), .24, .18, 0, test=False)
    if PHONE: claim(*there('cup', W((-.99, 1.76))), .40, .14, 0, test=False); claim(*W((.08, .36)), .10, .26, 0, test=False)
    else: claim(*W((.5, .36)), .2, .26, 0, test=False)
    c = curve(np.array(RAIL + RAIL[:3]), 10)
    for p in c: claim(*p, .062, .062, 0, test=False)
    for (x, y), r in [(c, r * 1.1) for c, r, *_ in HILLS] + [(there('cliff', CLIFF), .46 if not PHONE else .33)]: claim(x, y, r * 1.8, r * 1.8, 0, test=False)
def men():
    for man in MEN:
        v = np.fromfile(f'{HERE}/men/{CAM}-{man}.pos', np.float32).reshape(-1, 3); f = np.fromfile(f'{HERE}/men/{CAM}-{man}.idx', np.uint32).reshape(-1, 3); v = np.column_stack([v[:, 0], -v[:, 2], v[:, 1] + FLOOR]); key, at = np.unique(np.round(v, 5), axis=0, return_inverse=True); f = at.ravel()[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        d = bpy.data.meshes.new(man); d.from_pydata(key.tolist(), [], f.tolist()); d.validate(); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); d.set_sharp_from_angle(angle=math.radians(62)); d.materials.append(MATS['man']); COL.objects.link(bpy.data.objects.new(man, d))
def man_material():
    """His own colours, photographed from this very camera without any light, lie on him like a slide; light and shadow are the room's."""
    i = picture(f'{HERE}/men/plain-{CAM}-wide.png'); g = Nodes('man'); t = g.add('TexImage', {'Vector': g.add('TexCoord').outputs['Window']}, image=i, extension='EXTEND', interpolation='Cubic').outputs[0]; c = g.add('SeparateColor', {0: t}).outputs
    # Cloth of the jersey (red at least twice the blue, or blue over red) gets folds and a knit; skin and hair stay smooth.
    yellow = g.math('MULTIPLY', g.range(c[2], .05, .09, 1, 0), g.range(c[1], .24, .32, 0, 1)); yellow = g.math('MULTIPLY', yellow, g.range(c[0], .55, .68, 0, 1)); blue = g.range(g.math('SUBTRACT', c[2], c[0]), .05, .15, 0, 1); cloth = g.math('MAXIMUM', yellow, blue)
    at = g.add('TexCoord').outputs['Object']; n = g.add('TexNoise', {'Vector': g.mul(at, (1, 1, .62)), 'Scale': 4.4, 'Detail': 1.2, 'Distortion': .7}).outputs[0]; fold = g.math('SUBTRACT', 1, g.math('MULTIPLY', g.math('ABSOLUTE', g.math('SUBTRACT', n, .5)), 7)); fold = g.math('POWER', g.math('MAXIMUM', fold, 0), 1.2); knit = g.add('TexWave', {'Vector': at, 'Scale': 95, 'Distortion': .6}, bands_direction='Z').outputs['Fac']
    hair = g.noise(260, 3, at, (1, 1, .12)); skin = g.noise(330, 3, at)
    b1 = g.add('Bump', {'Height': fold, 'Distance': .012, 'Strength': g.math('MULTIPLY', cloth, .80)}).outputs[0]; b2 = g.add('Bump', {'Height': knit, 'Distance': .0010, 'Strength': g.math('MULTIPLY', cloth, .35), 'Normal': b1}).outputs[0]; b3 = g.add('Bump', {'Height': skin, 'Distance': .0009, 'Strength': g.math('SUBTRACT', 1, cloth), 'Normal': b2}).outputs[0]
    shade = g.mul(t, g.math('SUBTRACT', 1, g.math('MULTIPLY', g.math('MULTIPLY', fold, cloth), -.10))); MATS['man'] = g.bsdf(Base_Color=shade, Roughness=g.range(cloth, 0, 1, .50, .92), Subsurface_Weight=.08, Subsurface_Scale=.012, Subsurface_Radius=(1, .45, .3), Sheen_Weight=g.range(cloth, 0, 1, .08, .5), Specular_IOR_Level=g.range(cloth, 0, 1, .35, .12), Normal=b3)
def area(name, at, towards, size, color, power, spread=math.pi):
    l = bpy.data.lights.new(name, 'AREA'); l.shape, l.size, l.energy, l.color, l.spread = 'DISK', size, power, color, spread; o = bpy.data.objects.new(name, l); o.location = at; o.rotation_euler = (mathutils.Vector(towards) - mathutils.Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; COL.objects.link(o)
def light():
    w = bpy.data.worlds.new('w'); SCENE.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.50, .58, .74, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .16
    area('lamp', (-1.15, 1.95, 1.72), (-.15, .85, 0), .24, (1.0, .79, .55), 62); area('second', (1.0, 2.9, 1.9), (1.0, 1.0, 0), .5, (1.0, .80, .58), 26); area('window', (-3.9, .2, 1.9), (0, 1, 0), 1.5, (.50, .70, 1.0), 62); area('front', (.6, -2.8, 2.5), (.2, 1, 0), 1.8, (1.0, .86, .70), 24); area('back', (-.6, 2.7, 1.9), (-.6, 3.4, -.2), .9, (1.0, .78, .52), 9); area('floor', (3.9, -.3, 1.3), (1.9, .9, -.2), .7, (1.0, .74, .48), 30)
def camera():
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); SCENE.camera = o; at, to = mathutils.Vector(C['at']), mathutils.Vector(C['to']); o.location = at; o.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler(); w, h = C['size']; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(C['fov']); c.clip_start = .02
    if OPT.get('dof', '1') == '1': c.dof.use_dof = True; c.dof.focus_distance = (mathutils.Vector(C['focus']) - at).dot((to - at).normalized()); c.dof.aperture_fstop = c.lens / 1000 / (2 * C['f']); c.dof.aperture_blades = 7
    return o
def pixel(p):
    from bpy_extras.object_utils import world_to_camera_view
    q = world_to_camera_view(SCENE, SCENE.camera, mathutils.Vector(p)); return [round(q.x * C['size'][0]), round((1 - q.y) * C['size'][1])]
