# The second half of the career rooms. build_menu_places.py runs this file in its own names: shapes, materials, lamps and views come from there.
# Every room: `SHAPE` is '', 'flat', 'upright' or 'foot'; X0, X1, Z0, Z1 is what the picture shows of the wall in metres.


def more_materials():
    for name, color, rough, more in (
            ('walnut', '#4a2c1a', .55, dict(wear=.35, scale=16)), ('dull coffee', '#2a160c', .8, {}), ('dark brass', '#a5782c', .38, dict(metallic=.85, wear=.30, scale=30)), ('coin', '#dca63a', .34, dict(metallic=.7, wear=.15, scale=40)),
            ('pig', '#e79a94', .22, dict(wear=.06, coat=.7)), ('pig dark', '#c9706e', .30, dict(wear=.06, coat=.4)), ('plaster strip', '#e3b685', .75, dict(wear=.10, scale=60)), ('plaster pad', '#f0d3ac', .85, dict(wear=.08, scale=70)),
            ('card', '#b39b78', .88, dict(wear=.16, scale=22, bump=.0008)), ('card light', '#cdb48c', .88, dict(wear=.14, scale=22)), ('card dark', '#86694a', .9, dict(wear=.2, scale=30)), ('match', '#dcb87e', .7, dict(wear=.15, scale=40)),
            ('match head', '#b93527', .6, dict(wear=.2, scale=60)), ('bottle cork', '#c79a66', .9, dict(wear=.35, scale=90, bump=.001)), ('felt', '#4d8a4b', .95, dict(wear=.18, scale=30, bump=.001)), ('felt light', '#62a055', .95, dict(wear=.18, scale=30, bump=.001)),
            ('grip', '#b5462e', .42, dict(wear=.15)), ('tool steel', '#8b9698', .36, dict(metallic=.8, wear=.3, scale=26)), ('wire', '#3f7d5c', .45, dict(wear=.15, scale=20, coat=.2)), ('grey wire', '#5d6770', .5, dict(wear=.2, scale=20)),
            ('bark', '#6d4b32', .85, dict(wear=.35, scale=30)), ('leaf', '#4f8240', .6, dict(wear=.25, scale=14)), ('leaf two', '#6a9a48', .6, dict(wear=.25, scale=14)), ('snail', '#d9b98e', .35, dict(wear=.15, scale=30, coat=.4)),
            ('velvet', '#a8324a', .9, dict(wear=.25, scale=20)), ('soil', '#4a3325', .95, dict(wear=.45, scale=60, bump=.004)), ('mole', '#4b4450', .9, dict(wear=.22, scale=60)), ('pink', '#e59b8f', .45, dict(wear=.10)),
            ('ginger', '#d5812f', .85, dict(wear=.18, scale=50)), ('ginger dark', '#a9561d', .85, dict(wear=.18, scale=50)), ('asphalt', '#3c4250', .9, dict(wear=.35, scale=60, bump=.002)), ('mouse', '#a59a94', .85, dict(wear=.15, scale=50)),
            ('deck cloth', '#f0e6cf', .9, dict(wear=.1, scale=40)), ('iron', '#2e3336', .5, dict(wear=.3, scale=18, bump=.002)), ('head wood', '#c79a62', .5, dict(wear=.28, scale=14, coat=.2)), ('moustache', '#2e1d14', .6, dict(wear=.3, scale=60)),
            ('kraft', '#a9794a', .85, dict(wear=.14, scale=26)), ('box grey', '#6f7f80', .8, dict(wear=.12, scale=26)), ('mud', '#5a4230', .95, dict(wear=.4, scale=50, bump=.003)), ('needle', '#b8c0c0', .3, dict(metallic=.9)),
            ('thread red', '#b43c33', .7, dict(wear=.2, scale=200)), ('thread gold', '#d8a63c', .7, dict(wear=.2, scale=200)), ('measuring tape', '#e2b23c', .6, dict(wear=.08, scale=20)), ('old cream', '#cfc3a8', .8, dict(wear=.15, scale=20)),
            ('awning', '#e3d8c0', .9, dict(wear=.12, scale=40)), ('pillow', '#ece4d2', .95, dict(wear=.08, scale=40, bump=.001)), ('lens', '#1b2024', .08, dict(coat=1)), ('dial', '#eee6d2', .5, dict(wear=.06))):
        M[name] = plain(name, srgb(color), rough, **more)
    M['pencil'] = plain('pencil', srgb('#4b4a4c'), .7)
    M['ember'] = glow('ember', (1.0, .36, .09), 5.0)
    M['warm pane'] = glow('warm pane', (1.0, .70, .36), 1.1)




def lit(name, painting, axes, strength=1.0):
    """A painting that shines by itself: a sky does not care for the lamps of the room."""
    color, _ = painting.images(name)
    g = Nodes(name)
    place = g.add('SeparateXYZ', {0: g.add('TexCoord').outputs['Object']})
    uv = [g.add('MapRange', {'Value': place.outputs[axis], 'From Min': painting.lo[i], 'From Max': painting.hi[i]}).outputs[0] for i, axis in enumerate(axes)]
    picture = g.add('TexImage', {'Vector': g.add('CombineXYZ', {0: uv[0], 1: uv[1]}).outputs[0]}, image=color, extension='EXTEND').outputs['Color']
    return g.finish(g.add('Emission', {'Color': picture, 'Strength': strength}).outputs[0])


def plane(s, name, painting, y=0.0, shine=.4, glowing=0.0):
    """The painting as a wall at the depth `y`."""
    (a, b), (c, d) = painting.lo, painting.hi
    stuff = lit(name, painting, (0, 2), glowing) if glowing else painted(name, painting, (0, 2), shine)
    return s.mesh(name, [(a, y, b), (c, y, b), (c, y, d), (a, y, d)], [(0, 1, 2, 3)], stuff, 0)


def sheet_of(s, name, outline, thick, material, bevel=.0015, y=0.0):
    """Something flat that hangs on the wall: an outline in x and z, `thick` metres strong, its back at `y`."""
    n = len(outline)
    verts = [(x, y - thick, z) for x, z in outline] + [(x, y, z) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return s.mesh(name, verts, faces, material, 30, bevel=bevel)


def round_tube(s, name, centre, radius, thick, material, axis='y', start=0.0, end=math.tau, sides=10, steps=48):
    """A ring that looks at the viewer, or lies on the table with `axis` z."""
    t = np.linspace(start, end, steps)
    at = {'y': lambda a: (centre[0] + radius * math.cos(a), centre[1], centre[2] + radius * math.sin(a)), 'z': lambda a: (centre[0] + radius * math.cos(a), centre[1] + radius * math.sin(a), centre[2])}[axis]
    return s.tube(name, [at(a) for a in t], thick, material, sides)


def on_egg(at, radii, u, v, out=.001):
    """A point on the skin of an egg: `u` turns from the viewer to the right, `v` climbs."""
    n = np.array((math.sin(u) * math.cos(v), -math.cos(u) * math.cos(v), math.sin(v)))
    return tuple(np.array(at) + n * np.array(radii) + n * out)


def sticking(s, name, at, radii, u, v, turn, long_, wide, material, out=.0012):
    """A strip stuck on an egg, for plasters."""
    c, d = math.cos(turn), math.sin(turn)
    k = float(np.mean(radii))
    rows = []
    for b in np.linspace(-1, 1, 9):
        rows.append([on_egg(at, radii, u + (a * long_ / 2 * c - b * wide / 2 * d) / k, v + (a * long_ / 2 * d + b * wide / 2 * c) / k, out * (1 - .8 * max(0, abs(a) - .94) / .06)) for a in np.linspace(-1, 1, 24)])
    s.grid(name, rows, material, angle=180)


def boarding(colors, wide, upright=True, seed=8, rough=.55, nails=None, groove=.0035):
    """A wall of boards: upright or lying, each a little different from the next."""
    def wall(s):
        tones = [plain('board', [v * DEEPER for v in srgb(c)], rough, wear=.22, scale=6, bump=.0014) for c in colors]
        rng = np.random.default_rng(seed)
        s.box('behind the boards', (-4, -.002, 0), (4, .01, 2.407), M['dark'], 0)
        at, end = (-4.0, 4.0) if upright else (0.0, 2.407)
        while at < end:
            w = wide * rng.uniform(.96, 1.04)
            lo, hi = at + .0012, min(end, at + w - .0012)
            y = -.020 + rng.uniform(-.001, .001)
            if hi - lo > .01:
                s.box('board', (lo, y, 0) if upright else (-4, y, lo), (hi, 0, 2.407) if upright else (4, 0, hi), tones[rng.integers(len(tones))], groove)
            at += w
    return wall


# ---------------------------------------------------------------- the desk
def desk_top():
    """Ox-blood leather in a frame of walnut, a gilded line that has lost half its gold, and the prints of a thousand line-ups."""
    top = Painting((X0 - .05, Z0 - .05), (X1 + .05, Z1 + .05), 700, srgb('#60443c'), .56)
    rng = np.random.default_rng(12)
    hide, pore, broad = fbm(top.shape, (120, 150), 3), fbm(top.shape, (320, 420), 2), fbm(top.shape, (5, 6))
    top.rgb *= (.80 + .22 * broad + .12 * hide)[..., None]
    top.h = .00016 * hide + .00016 * pore
    edge = {'': .052, 'flat': .036, 'upright': .026}[SHAPE]
    far = np.minimum(np.minimum(top.u - X0, X1 - top.u), Z1 - top.v)
    # The gold: two lines, rubbed away where the sleeves lie.
    worn = smooth(.34, .62, fbm(top.shape, (14, 18), 3))
    for inset, w, strength in ((edge + .016, .0016, .62), (edge + .0225, .0006, .50)):
        top.over(srgb('#b98d43'), strength * (.35 + .65 * worn) * smooth(w * 1.5, w * .6, np.abs(far - inset)), .30)
    # What was written on thin paper with a hard pencil is still there.
    for _ in range(9):
        x, z, a, n = rng.uniform(X0 + .1, X1 - .3), rng.uniform(Z0, Z1 - .15), rng.normal(.05, .08), rng.integers(3, 6)
        for k in range(n):
            top.line((x, z - .016 * k), (x + rng.uniform(.06, .13) * math.cos(a), z - .016 * k + .1 * math.sin(a)), .0016, srgb('#2e1213'), .35, .1)
    wood = far < edge
    grain = .5 + .5 * np.sin((np.where(top.u - X0 < X1 - X0 - edge, top.v, top.u) + .010 * np.sin(5 * top.u)) * 620 + 5 * fbm(top.shape, (20, 5), 3))
    walnut = np.array(srgb('#54331f')) * (.66 + .22 * grain + .30 * fbm(top.shape, (30, 120), 3))[..., None]
    top.rgb = np.where(wood[..., None], walnut, top.rgb)
    top.r = np.where(wood, .36, top.r + .06 * (broad - .5))
    top.over((.010, .005, .004), .9 * smooth(.0022, .0008, np.abs(far - edge)))
    top.h += np.where(wood, .0016, 0) - .0014 * smooth(.003, .001, np.abs(far - edge))
    return top


def pencil_pot(s, x, z, size=1.0):
    """From above a pot is a ring, and every pencil in it an opinion."""
    def make():
        s.lathe('pot', [(.030, .0), (.034, .0), (.036, .085), (.0345, .087), (.0325, .085), (.031, .010)], (0, 0, 0), M['clubGloss'], 60)
        s.lathe('pot inside', [(0, .012), (.032, .012)], (0, 0, 0), M['dark'], 40)
        for k, (turn, far, name) in enumerate(((.5, .046, 'yellow'), (1.5, .038, 'red'), (2.7, .050, 'blue'), (3.9, .041, 'yellow'), (5.3, .036, 'white'))):
            c, d = math.cos(turn), math.sin(turn)
            at = lambda q: ((-.018 + (far + .018) * q) * c, (-.018 + (far + .018) * q) * d, .015 + .155 * q)
            s.tube('pencil', [at(0), at(.5), at(.90)], .0042, M[name], 6)
            s.tube('pencil tip', [at(.90), at(.96), at(1)], np.array([.0042, .0022, .0006]), M['crumb'], 8)
            s.round('lead', at(.995), .0011, M['black'], 8)
    lay(s, x, z, make, 0, size)


def desk_things(s):
    right = X1 - {'': .128, 'flat': .100}[SHAPE]
    if SHAPE == 'flat':
        pencil_pot(s, right, Z1 - .100, .95)
        return
    def mug_():
        enamel_mug(s, (0, 0, 0), 1.0, -.85)
        s.lathe('coffee from above', [(0, .068), (.0385, .068)], (0, 0, 0), M['dull coffee'], 50)
        # The foam has drawn a smile; he did not notice.
        s.tube('foam', [(.021 * math.cos(a), .021 * math.sin(a) + .002, .0684) for a in np.linspace(3.6, 5.8, 20)], np.interp(np.linspace(0, 1, 20), (0, .5, 1), (.0008, .0019, .0008)), M['foam'], 8)
        for dx in (-.0095, .0095):
            s.round('foam', (dx, .010, .0680), .0026, M['foam'], 12)
    lay(s, right, Z1 - .135, mug_)
    pencil_pot(s, right - .004, Z1 - .330)

    def stamp():
        s.box('stamp', (-.030, -.017, 0), (.030, .017, .016), M['dark'], .003)
        s.lathe('stamp grip', [(.020, .016), (.012, .030), (.010, .050), (.019, .066), (.020, .078), (.011, .088), (0, .090)], (0, 0, 0), M['wood'], 40)
    lay(s, right + .010, Z1 - .500, stamp, .25)

    def clip():
        way = [(.006, -.016), (.006, .012), (0, .018), (-.006, .012), (-.006, -.018), (0, -.024), (.0085, -.018), (.0085, .010)]
        s.tube('clip', [(u, v, .0012) for u, v in way], .0008, M['tool steel'], 6)
    for dx, dz, turn in ((-.040, -.585, .4), (-.012, -.612, 1.7), (.026, -.590, 2.6)):
        lay(s, right + dx, Z1 + dz, clip, turn)


def sleeper(s):
    """The gnome from the window sill, off duty. He wears his glasses so that he can see his dreams. Lies along x, his head on the left."""
    blob(s, 'pillow', (-.128, .000, .010), (.056, .062, .022), M['pillow'])
    s.round('gnome head', (-.112, 0, .046), .034, M['skin'], 40)
    for side in (-1, 1):
        s.round('ear', (-.106, side * .034, .046), .0095, M['skin'], 16)
    blob(s, 'beard', (-.083, 0, .050), (.034, .032, .020), M['white'])
    for side in (-1, 1):
        blob(s, 'moustache', (-.093, side * .012, .070), (.0085, .016, .0060), M['white'], 0, 20)
    s.round('nose', (-.104, 0, .081), .0095, M['red'], 20)
    for side in (-1, 1):
        # Glasses lie on the cheeks; behind them the eyes are shut.
        s.tube('glasses', [(-.117 + .0115 * math.cos(t), side * .0155 + .0115 * math.sin(t), .0800) for t in np.linspace(0, math.tau, 40)], .0014, M['black'], 8)
        s.tube('shut eye', [(-.1195 + .0038 * math.sin(t) ** 2, side * .0155 + .0065 * math.cos(t), .0775) for t in np.linspace(0, math.pi, 12)], .0011, M['black'], 6)
        s.tube('brow', [(-.1345 - .0025 * math.sin(t), side * .0155 + .0085 * math.cos(t), .0700) for t in np.linspace(0, math.pi, 12)], .0026, M['white'], 8)
    s.tube('glasses', [(-.117, -.0045, .0805), (-.119, 0, .0820), (-.117, .0045, .0805)], .0012, M['black'], 8)
    # The hat has slipped to the back; its tip hangs over the edge of the pillow.
    way = np.array([(-.130, 0, .050), (-.150, .004, .054), (-.172, .014, .050), (-.188, .032, .040), (-.190, .052, .030)])
    s.tube('hat', way, np.array([.0365, .0300, .0205, .0115, .0045]), M['clubGloss'], 30)
    s.round('bobble', (-.189, .058, .028), .0105, M['white'], 18)
    # Under the towel: a belly, two feet and the ball he takes to bed.
    us, vs = np.linspace(0, 1, 60), np.linspace(-1, 1, 41)
    bulge = lambda u, v: .010 + .050 * (max(0, 1 - ((u - .32) / .46) ** 2)) ** .6 * (max(0, 1 - (v / .86) ** 2)) ** .55 + .034 * math.exp(-((u - .90) / .085) ** 2) * (math.exp(-((v - .30) / .24) ** 2) + math.exp(-((v + .30) / .24) ** 2))
    fold = lambda u, v: .0016 * math.sin(26 * u + 3 * v) + .0014 * math.sin(11 * v + 9 * u)
    edges_ = np.linspace(0, 1, 9)
    for i in range(8):
        part = np.linspace(edges_[i], edges_[i + 1], 9)
        s.grid('blanket', [[(-.066 + .236 * u + .003 * math.sin(9 * v), .060 * v * (1 - .05 * math.sin(7 * u)), bulge(u, v) + fold(u, v)) for v in vs] for u in part], M['clubCloth' if i % 2 == 0 else 'cloth'], angle=180)
    for side in (-1, 1):
        blob(s, 'hand', (-.066, side * .020, .067), (.0095, .0105, .0070), M['skin'], 0, 20)


def desk(s):
    """From above, like the table of the cafe. Right: what a coach plays with while he thinks. The foot is the edge with its three drawers."""
    mid, z, wide = (X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0
    for dx in (-.5, .5):
        area(s, 'room light', (mid + dx * wide, -1.15, z + .35), (.9, .9), (.88, .93, 1.0), 5.2 * max(.7, wide), (-.25 * dx, 1, -.22))
    if SHAPE == 'foot':
        catcher(s)
        sun('window sun', (-.62, -1, .52), (1.0, .88, .70), 1.5, 1.6)
        # Everything lies in front of the catcher; the floor is a board of its own.
        s.box('floor', (X0 - .1, -.004, -.06), (X1 + .1, -.001, .150), plain('carpet', srgb('#2f4a4b'), .95, wear=.3, scale=120, bump=.002), 0)
        s.box('desk edge', (X0 - .1, -.150, .144), (X1 + .1, -.120, .182), M['walnut'], .007)
        s.tube('gold line', [(X0 - .1, -.151, .172), (X1 + .1, -.151, .172)], .0010, M['dark brass'], 6)

        def drawer(x0, x1, out):
            z1, z0, back = .150, .150 - out, -.018
            s.box('drawer bottom', (x0, back, z0), (x1, back + .004, z1), M['wood'], 0)
            for x in (x0, x1 - .008):
                s.box('drawer side', (x, -.100, z0), (x + .008, back, z1), M['wood'], .002)
            s.box('drawer front', (x0 - .010, -.112, z0 - .018), (x1 + .010, -.010, z0), M['walnut'], .004)
            m = (x0 + x1) / 2
            s.tube('handle', [(m - .034, -.060, z0 - .016), (m - .032, -.060, z0 - .028), (m, -.060, z0 - .031), (m + .032, -.060, z0 - .028), (m + .034, -.060, z0 - .016)], .0034, M['dark brass'], 12)
            return z0, back
        drawer(X0 + .14, X0 + .46, .012)
        z0, back = drawer(X0 + .64, X0 + .96, .062)
        # The second one: files, a whistle, the emergency chocolate.
        for k, name in enumerate(('paper', 'yellow', 'paper', 'clubGloss', 'paper')):
            s.box('file', (X0 + .662 + .004 * k, -.060 - .006 * k, z0 + .004 + .004 * k), (X0 + .790 + .006 * k, -.055 - .006 * k, .150), M[name], .001, tilt=.02 * math.sin(k * 2))
        s.box('chocolate', (X0 + .820, -.050, z0 + .010), (X0 + .872, -.038, .150), M['red'], .003, tilt=.08)
        s.box('silver paper', (X0 + .822, -.049, z0 + .006), (X0 + .873, -.039, z0 + .020), M['tool steel'], .002, tilt=.08)
        lay(s, X0 + .915, z0 + .026, lambda: (s.lathe('whistle', [(0, .0), (.012, 0), (.0135, .004), (.0135, .015), (.012, .019), (0, .019)], (0, 0, .030), M['dark brass'], 36), s.box('whistle', (-.030, .002, .032), (0, .0125, .046), M['dark brass'], .002)), .5)
        drawer(X1 - .560, X1 - .120, .138)
        put(s, lambda: sleeper(s), SIZE(1.04), TURN(math.pi / 2, 'X'), MOVE((X1 - .336, -.022, .080)))
        # His slippers are under the desk.
        for k, (x, turn) in enumerate(((X0 + .30, .10), (X0 + .375, -.16))):
            def slipper():
                s.grid('slipper sole', [[((.030 * math.cos(a)) * (1 + .10 * math.sin(a)) * r, .066 * math.sin(a) * r, .003) for a in np.linspace(0, math.tau, 40)] for r in (1, .01)], M['terry'], angle=180)
                blob(s, 'slipper', (0, .030, .006), (.032, .040, .020), M['clubCloth'])
                s.round('slipper bobble', (0, .022, .028), .0095, M['cloth'], 16)
            lay(s, x, .052, slipper, turn)
        return
    plane(s, 'desk top', desk_top(), 0, .35)
    lamp = bpy.data.lights.new('desk lamp', 'SPOT')
    lamp.energy, lamp.color, lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = {'': 62, 'flat': 34, 'upright': 26}[SHAPE], WARM, 1.05, 1, .05
    item = bpy.data.objects.new('desk lamp', lamp)
    item.location = (X0 + .18 * wide, -1.5, Z1 + .25)
    item.rotation_euler = (mathutils.Vector(item.location) - mathutils.Vector((X0 + .34 * wide, 0, Z1 - .30 * (Z1 - Z0)))).to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(item)
    if SHAPE != 'upright':
        desk_things(s)


# ---------------------------------------------------------------- the ticket booth
def valance(s, z, deep, step):
    """The awning of the booth reaches into the picture: stripes and scallops."""
    k = math.floor((X0 - .3) / step)
    while k * step < X1 + .3:
        x0, name = k * step, 'clubCloth' if k % 2 else 'awning'
        us = np.linspace(0, 1, 15)
        drop = lambda u: deep * (.62 + .38 * math.sqrt(max(0, 1 - (2 * u - 1) ** 2)))
        s.grid('valance', [[(x0 + step * u, -.060 - .020 * v - .006 * math.sin(math.pi * u) * v, z + .05 - (.05 + drop(u)) * v) for u in us] for v in np.linspace(0, 1, 12)], M[name], angle=180)
        s.tube('valance hem', [(x0 + step * u, -.0815 - .006 * math.sin(math.pi * u), z - drop(u)) for u in us], .0022, M['cloth' if k % 2 else 'clubCloth'], 6)
        k += 1


def evening_outside(x0, x1, z0, z1):
    """What the cashier sees: floodlight on the evening, and the queue."""
    sky = Painting((x0, z0), (x1, z1), 900, srgb('#26365f'), .5)
    v = (sky.v - z0) / (z1 - z0)
    for at, color in ((.55, '#54497f'), (.30, '#b0625e'), (.12, '#eb9a55')):
        sky.over(srgb(color), smooth(at + .28, at - .02, v))
    rng = np.random.default_rng(3)
    for k in range(9):
        cx, cz, r = x0 + (x1 - x0) * (k + .5) / 9 + rng.uniform(-.008, .008), z0 + (z1 - z0) * (.10 + .05 * rng.random()), .020 * rng.uniform(.9, 1.15)
        sky.over(srgb('#1a2233'), smooth(r + .001, r - .001, np.hypot(sky.u - cx, sky.v - cz)))
        sky.over(srgb('#1a2233'), smooth(.0016, -.0006, np.maximum(np.abs(sky.u - cx) - r * 1.5, sky.v - cz + r * .5)))
        if k % 3 == 1:
            sky.over(srgb('#1a2233'), smooth(.0045, .003, np.abs(sky.u - cx)) * (sky.v > cz) * (sky.v < cz + r * 1.9))
            sky.over(srgb('#1a2233'), smooth(.0095, .008, np.hypot(sky.u - cx, sky.v - cz - r * 1.9)))
    return sky


def hatch(s, k):
    """The window of the booth with its blind half down, a shelf and the bell that nobody may ring twice."""
    wide, high = .40 * k, .46 * k
    x1 = X1 - .085 * k
    x0, z1 = x1 - wide, Z1 - (.185 if SHAPE == '' else .150)
    z0 = z1 - high
    plane(s, 'evening', evening_outside(x0, x1, z0, z1), -.022, glowing=1.0)
    w = .032 * k
    for lo, hi in (((x0 - w, z0), (x0, z1)), ((x1, z0), (x1 + w, z1)), ((x0 - w, z1), (x1 + w, z1 + w)), ((x0 - w, z0 - w), (x1 + w, z0))):
        s.box('hatch frame', (lo[0], -.060, lo[1]), (hi[0], 0, hi[1]), M['dark wood'], .006)
    # The blind: pulled down to the forehead of the next customer.
    low = z0 + high * .50
    s.tube('roller', [(x0 + .004, -.050, z1 - .016 * k), (x1 - .004, -.050, z1 - .016 * k)], .018 * k, M['clubCloth'], 20)
    edge = np.linspace(z1 - .016 * k, low, 6)
    for i in range(5):
        s.grid('blind', [[(x0 + .008 + (wide - .016) * u, -.036 - .002 * math.sin(6 * u + 5 * v), v) for u in np.linspace(0, 1, 20)] for v in (edge[i], edge[i + 1])], M['clubCloth' if i % 2 else 'awning'], angle=180)
    s.tube('blind bar', [(x0 + .006, -.040, low), (x1 - .006, -.040, low)], .0055 * k, M['wood'], 10)
    mid = (x0 + x1) / 2
    s.tube('blind cord', [(mid, -.044, low), (mid + .002, -.046, low - .040 * k)], .0014, M['net cord'], 6)
    round_tube(s, 'blind ring', (mid + .002, -.046, low - .049 * k), .009 * k, .0020, M['wood'])
    s.box('sill', (x0 - w - .020, -.130, z0 - w - .022), (x1 + w + .020, 0, z0 - w), M['wood'], .006)
    top = z0 - w
    bell = (x0 + .060 * k, -.085, top)
    s.lathe('bell', [(.040 * k, 0), (.040 * k, .006 * k), (.036 * k, .008 * k), (.034 * k, .020 * k), (.022 * k, .034 * k), (.006 * k, .039 * k), (.004 * k, .046 * k), (.008 * k, .050 * k), (.006 * k, .055 * k), (0, .056 * k)], bell, M['brass'], 48)
    for i in range(4):
        s.lathe('coin', [(0, 0), (.0135, 0), (.0135, .0034), (0, .0034)], (x1 - .060 * k + .002 * (i % 2), -.085, top + .0036 * i), M['coin'], 30)
    return x0, x1, z0 - w - .022


def ticket_strip(s, x, z, count, wide=.072, high=.044):
    """Tickets off the roll: still joined, a notch at every tear."""
    for i in range(count):
        top, curl = z - high * i, lambda v: -.040 - .006 * math.sin(v * 2.2) - .030 * max(0, (v - (count - 1.3)) / 1.3) ** 2
        outline = lambda v: wide / 2 - .004 * math.exp(-((v % 1 if v % 1 < .5 else 1 - v % 1) / .07) ** 2)
        s.grid('ticket', [[(x + outline(i + q) * u, curl(i + q), top - high * q) for u in (-1, -.33, .33, 1)] for q in np.linspace(0, 1, 13)], M['awning'], angle=180)
        s.grid('ticket print', [[(x + wide * .33 * u, curl(i + q) - .0008, top - high * q) for u in (-1, 1)] for q in np.linspace(.30, .70, 5)], M['clubGloss'], angle=180)


def piggy(s, at, size=1.0):
    """He has survived three boards. The last one left a mark."""
    body = ((0, 0, .088), (.098, .074, .072))

    def make():
        blob(s, 'pig', *body, M['pig'])
        blob(s, 'pig head', (-.078, -.008, .100), (.050, .052, .050), M['pig'])
        put(s, lambda: s.lathe('snout', [(0, .0), (.021, .0), (.0245, .005), (.0235, .024), (.022, .030)], (0, 0, 0), M['pig dark'], 30, 1.0), TURN(-math.pi / 2, 'Y'), TURN(math.pi, 'Z'), MOVE((-.140, -.012, .094)))
        for side in (-1, 1):
            s.round('nostril', (-.1405, -.012 + side * .0088, .096), .0042, M['black'], 12)
            s.round('eye white', (-.114, -.008 + side * .025, .122), .0115, M['white'], 20)
            s.round('eye', (-.1215, -.010 + side * .0262, .1235), .0068, M['black'], 16)
            s.grid('ear', [[(-.070 + .016 * v - .012 * v * v, -.008 + side * (.030 + .018 * u * (1 - v) + .004 * v), .140 + .034 * v - .010 * v * v - .006 * abs(u)) for u in np.linspace(-1, 1, 9)] for v in np.linspace(0, 1, 9)], M['pig dark'], angle=180)
            for dx in (-.048, .050):
                s.lathe('leg', [(.017, 0), (.0185, .004), (.0200, .045)], (dx, side * .036, 0), M['pig dark' if side > 0 else 'pig'], 24)
        s.round('glint', (-.1270, -.0425, .1265), .0020, M['lampGlass'], 8)
        s.tube('smile', [(-.131 + .010 * abs(u), -.014 - .004 + .021 * u, .0665 + .006 * u * u) for u in np.linspace(-1, 1, 12)], .0017, M['pig dark'], 8)
        s.box('slot', (-.010, -.0060, .1565), (.050, .0060, .1612), M['black'], .002)
        s.lathe('coin in the slot', [(0, 0), (.0185, 0), (.0185, .0034), (0, .0034)], (0, 0, 0), M['coin'], 40)
        coin = list(s.collection.objects)[-1]
        coin.data.transform(MOVE((.020, .0017, .166)) @ TURN(math.pi / 2, 'X'))
        t = np.linspace(0, 1, 40)
        s.tube('tail', [(.094 + .034 * q, .012 * math.sin(13 * q), .100 + .014 * q + .012 * math.cos(13 * q)) for q in t], np.interp(t, (0, 1), (.0058, .0030)), M['pig dark'], 10)
        for turn in (.75, -.75):
            sticking(s, 'plaster', *body, .38, .16, turn, .062, .0195, M['plaster strip'], .0016 if turn > 0 else .0026)
        sticking(s, 'plaster pad', *body, .38, .16, .0, .018, .0180, M['plaster pad'], .0034)
    put(s, make, SIZE(size), TURN(.32, 'Z'), MOVE(at))


def coins(s, x, y, z, heights):
    rng = np.random.default_rng(len(heights))
    for i, n in enumerate(heights):
        for k in range(n):
            s.lathe('coin', [(0, 0), (.0190, 0), (.0200, .0008), (.0200, .0046), (.0190, .0054), (.0160, .0054), (.0155, .0047), (0, .0047)], (x + .043 * i + rng.uniform(-.0016, .0016), y + .012 * (i % 2) + rng.uniform(-.0016, .0016), z + .0055 * k), M['coin'], 36)


def booth(s):
    """Where the money comes in. The hatch is on the right, the counter is the foot."""
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.42
        s.box('counter', (-4, front, top - .036), (4, 0, top), M['dark wood'], .006)
        s.box('counter edge', (-4, front - .004, top - .026), (4, front + .004, top - .010), M['dark brass'], .002)
        s.box('counter front', (-4, front + .020, 0), (4, front + .050, top - .036), M['walnut'], 0)
        y = front + .17
        # The cash tin: open, because somebody trusts us.
        x0, x1 = -1.02, -.80
        s.box('tin', (x0, y - .070, top), (x1, y + .075, top + .058), M['clubGloss'], .007)
        s.box('tin inside', (x0 + .008, y - .062, top + .050), (x1 - .008, y + .067, top + .0590), M['dark'], 0)
        rng = np.random.default_rng(5)
        for _ in range(46):
            put(s, lambda: s.lathe('coin', [(0, 0), (.0160, 0), (.0160, .0042), (0, .0042)], (0, 0, 0), M['coin'], 24), TURN(rng.uniform(-.5, .5), 'X'), TURN(rng.uniform(0, 6), 'Z'), MOVE((rng.uniform(x0 + .026, x1 - .026), y + rng.uniform(-.045, .050), top + .056 + rng.uniform(0, .012))))
        s.box('tin lid', (x0, y + .078, top + .056), (x1, y + .092, top + .165), M['clubGloss'], .006)
        coins(s, -.735, y - .03, top, (7, 11, 4))
        # Receipts on a spike, each of them signed in a hurry.
        x = -.34
        s.lathe('spike foot', [(0, 0), (.044, 0), (.044, .008), (.036, .014), (0, .015)], (x, y, top), M['iron'], 40)
        s.tube('spike', [(x, y, top + .01), (x, y, top + .15), (x, y, top + .185)], np.array([.0022, .0022, .0004]), M['needle'], 8)
        for k in range(24):
            a, w, d = rng.uniform(-.5, .5), rng.uniform(.034, .050), rng.uniform(.030, .040)
            c, e, h = math.cos(a), math.sin(a), top + .018 + .0046 * k
            bend = rng.uniform(.004, .012)
            s.grid('receipt', [[(x + w * u * c - d * v * e, y + w * u * e + d * v * c, h + bend * (u * u * .6 + v * v * .5)) for u in np.linspace(-1, 1, 7)] for v in np.linspace(-1, 1, 5)], M[('paper', 'white', 'paper', 'yellow', 'white')[k % 5]], angle=180)
        # A fat roll of tickets that unrolls across the counter.
        x, r = .30, .052
        put(s, lambda: (s.lathe('roll', [(.014, -.026), (r, -.026), (r, .026), (.014, .026)], (0, 0, 0), M['awning'], 60), [round_tube(s, 'roll line', (0, 0, side * .0262), q, .0007, M['card dark'], 'z') for side in (-1, 1) for q in (.020, .027, .034, .041, .047)]), TURN(math.pi / 2, 'X'), TURN(.10, 'Z'), MOVE((x, y, top + r)))
        for i in range(5):
            a, b = x - .005 - .052 * i, x - .005 - .052 * (i + 1) + .0016
            s.box('ticket', (b, y - .026, top + .0008), (a, y + .026, top + .0022), M['awning'], .0004)
            s.box('ticket print', (b + .010, y - .017, top + .0022), (a - .010, y + .017, top + .0027), M['clubGloss'], 0)
        piggy(s, (1.030, y, top), 1.12)
        coins(s, .790, y - .050, top, (3, 1))
        return
    house(s, boarding(('#3a5c86', '#36567e', '#3f628c', '#34547a'), .078, groove=.006))
    valance(s, Z1 - .004, {'': .082, 'flat': .066, 'upright': .070}[SHAPE], {'': .118, 'flat': .100, 'upright': .0909}[SHAPE])
    if SHAPE == 'upright':
        return
    k = 1 if SHAPE == '' else .62
    x0, x1, low = hatch(s, k)
    if SHAPE == 'flat':
        ticket_strip(s, (x0 + x1) / 2 + .04, low - .050, 6, .060, .036)
        return
    # The dispenser under the sill.
    x = x1 - .070
    s.box('dispenser', (x - .056, -.090, low - .135), (x + .056, 0, low - .035), M['clubGloss'], .012)
    s.box('dispenser slit', (x - .044, -.0915, low - .124), (x + .044, -.088, low - .117), M['black'], 0)
    s.round('dispenser knob', (x + .066, -.045, low - .085), .016, M['dark brass'], 24)
    ticket_strip(s, x, low - .121, 9)
    area(s, 'hatch light', ((x0 + x1) / 2, -1.1, Z1 - .25), (.3, .3), WARM, 5, (0, 1, -.35))


# ---------------------------------------------------------------- the groundsman's workshop
GNOME_LINE = [(-.060, 0), (.060, 0), (.062, .018), (.050, .034), (.070, .060), (.074, .095), (.062, .135), (.044, .166), (.045, .196), (.049, .206), (.036, .250), (.018, .305), (.004, .350), (-.004, .350), (-.018, .305), (-.036, .250), (-.049, .206), (-.045, .196), (-.044, .166), (-.062, .135), (-.074, .095), (-.070, .060), (-.050, .034), (-.062, .018)]
TOOLS = {
    'hammer handle': [(-.011, 0), (.011, 0), (.013, .05), (.009, .12), (.009, .215), (-.009, .215), (-.009, .12), (-.013, .05)],
    'hammer head': [(-.052, .205), (-.050, .190), (-.020, .190), (-.016, .198), (.018, .198), (.030, .186), (.056, .170), (.060, .174), (.042, .200), (.030, .224), (.014, .232), (-.016, .232), (-.020, .240), (-.050, .240), (-.052, .225)],
    'saw': [(0, 0), (.105, -.012), (.105, .030), (.020, .305), (-.004, .305)],
    'saw grip': [(.0, -.012), (.022, -.060), (.050, -.090), (.085, -.092), (.105, -.070), (.112, -.030), (.110, .010), (.060, .016), (.004, .020)],
    'spanner': [(-.009, .030), (-.024, .018), (-.026, -.008), (-.012, -.022), (-.010, .0), (.0, .008), (.010, .0), (.012, -.022), (.026, -.008), (.024, .018), (.009, .030), (.010, .150), (.022, .164), (.022, .186), (.008, .198), (.007, .180), (-.007, .180), (-.008, .198), (-.022, .186), (-.022, .164), (-.010, .150)],
}


def grown(outline, by):
    """An outline with a margin: what the groundsman painted round every tool."""
    p = np.array(outline, float)
    ahead, back = np.roll(p, -1, 0) - p, p - np.roll(p, 1, 0)
    area_ = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    n = np.stack([ahead[:, 1], -ahead[:, 0]], 1) / np.linalg.norm(ahead, axis=1)[:, None] + np.stack([back[:, 1], -back[:, 0]], 1) / np.linalg.norm(back, axis=1)[:, None]
    n /= np.maximum(.35, np.linalg.norm(n, axis=1))[:, None]
    return p + n * by * (1 if area_ > 0 else -1)


def inside(painting, outline):
    """Distance to an outline, negative within it."""
    p, far = np.array(outline, float), np.full(painting.shape, 9.0)
    within = np.zeros(painting.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        d = b - a
        t = np.clip(((painting.u - a[0]) * d[0] + (painting.v - a[1]) * d[1]) / max(1e-12, d @ d), 0, 1)
        far = np.minimum(far, np.hypot(painting.u - a[0] - t * d[0], painting.v - a[1] - t * d[1]))
        cross = (a[1] > painting.v) != (b[1] > painting.v)
        with np.errstate(divide='ignore', invalid='ignore'):
            within ^= cross & (painting.u < (b[0] - a[0]) * (painting.v - a[1]) / (b[1] - a[1] if b[1] != a[1] else 1e-9) + a[0])
    return np.where(within, -far, far)


def moved(outline, x, z, turn=0.0, size=1.0):
    c, d = math.cos(turn), math.sin(turn)
    return [(x + (u * c - v * d) * size, z + (u * d + v * c) * size) for u, v in outline]


def pegboard(places):
    """Brown hardboard with its holes. Round every tool runs a line, so that everybody sees what is missing."""
    wall = Painting((X0 - .1, .2), (X1 + .1, 2.42), 620, [v * DEEPER for v in srgb('#737260')], .66)
    wall.rgb *= (.80 + .16 * fbm(wall.shape, (4, 6)) + .14 * fbm(wall.shape, (160, 200), 3))[..., None]
    step = .050
    du, dv = wall.u / step - np.round(wall.u / step), (wall.v - .01) / step - np.round((wall.v - .01) / step)
    r = np.hypot(du, dv) * step
    wall.over((.016, .010, .006), smooth(.0044, .0030, r), .9)
    wall.h -= .003 * smooth(.0046, .0030, r)
    for joint in (-.56, .30):
        wall.over((.03, .018, .01), .8 * smooth(.0022, .0010, np.abs(wall.u - joint)))
    for outline, color in places:
        wall.over(srgb(color), .80 * smooth(.0034, .0018, np.abs(inside(wall, outline) - .010)) * (.72 + .28 * fbm(wall.shape, (90, 110), 2)))
    return wall


def jar(s, x, z, filling, size=1.0):
    """Jam jars screwed under the shelf by their lids."""
    y = -.075
    s.lathe('jar lid', [(0, 0), (.030 * size, 0), (.031 * size, -.004), (.031 * size, -.015 * size), (.029 * size, -.016 * size)], (x, y, z), M['clubGloss' if filling % 3 == 0 else 'dark brass'], 36)
    s.lathe('jar', [(.026 * size, -.015 * size), (.026 * size, -.020 * size), (.0325 * size, -.030 * size), (.0325 * size, -.082 * size), (.029 * size, -.088 * size), (0, -.088 * size)], (x, y, z), M['jar glass'], 40)
    rng = np.random.default_rng(filling)
    name = ('tool steel', 'dark brass', 'grip', 'match')[filling % 4]
    for _ in range(46):
        a, q, h = rng.uniform(0, math.tau), .026 * size * math.sqrt(rng.random()), rng.uniform(-.083, -.050) * size
        way = rng.normal(0, 1, 3)
        way = way / np.linalg.norm(way) * .008 * size
        mid = np.array((x + q * math.cos(a), y + q * math.sin(a), z + h))
        s.tube('screw', [tuple(mid - way), tuple(mid + way)], .0022 * size, M[name], 6)


def jar_glass():
    g = Nodes('jar glass')
    clear, shiny = g.add('BsdfTransparent', {'Color': (.90, .96, .95, 1)}).outputs[0], g.add('BsdfGlossy', {'Color': (.9, .95, 1, 1), 'Roughness': .12}).outputs[0]
    side = g.add('LayerWeight', {'Blend': .30}).outputs['Facing']
    return g.finish(g.add('MixShader', {0: g.add('Math', {0: side, 1: .55}, operation='MULTIPLY').outputs[0], 1: clear, 2: shiny}).outputs[0])


def cork_keeper(s, x, y, z):
    """Caught more than anybody in the league. Comes from a bottle of 1978."""
    def make():
        s.lathe('cork', [(0, .020), (.0185, .020), (.0195, .024), (.0195, .078), (.0185, .082), (0, .082)], (0, 0, 0), M['bottle cork'], 36)
        s.lathe('shorts', [(.0203, .030), (.0206, .034), (.0206, .046), (.0203, .048)], (0, 0, 0), M['clubGloss'], 36)
        for side in (-1, 1):
            s.tube('leg', [(side * .008, 0, .024), (side * .016, -.002, .003)], .0026, M['match'], 6)
            s.round('foot', (side * .0165, -.004, .004), .0048, M['match head'], 12)
            s.tube('arm', [(side * .018, -.002, .054), (side * .046, -.004, .082)], .0026, M['match'], 6)
            s.round('glove', (side * .048, -.004, .084), .0068, M['match head'], 14)
            blob(s, 'eye white', (side * .0068, -.0182, .068), (.0058, .0034, .0066), M['white'], 0, 18)
            s.round('eye', (side * .0068 + .0022, -.0212, .0672), .0028, M['black'], 12)
        blob(s, 'mouth', (0, -.0190, .0555), (.0042, .0022, .0034), M['black'], 0, 16)
        s.lathe('cap', [(.0200, .078), (.0205, .081), (.0165, .090), (.0070, .094), (0, .095)], (0, 0, 0), M['clubCloth'], 30)
        s.box('peak', (-.013, -.034, .0785), (.013, -.016, .0815), M['clubCloth'], .001)
    put(s, make, SIZE(1.45), TURN(-.06, 'Y'), MOVE((x, y, z)))


def workshop(s):
    """Everything has its place here, and one place is empty: he has gone to watch. The bench is the foot."""
    M['jar glass'] = jar_glass()
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.44
        s.box('bench', (-4, front, top - .050), (4, 0, top), M['head wood'], .006)
        s.box('bench dark', (-4, front + .03, 0), (4, front + .06, top - .050), M['dark wood'], 0)
        y, rng = front + .18, np.random.default_rng(9)
        # Glue, scissors, a pile of cardboard, a ruler, and the matches that will be scaffolding.
        for k in range(6):
            s.box('offcut', (-1.03 + .010 * k, y - .07 + .006 * k, top + .0065 * k), (-.74 - .016 * (k % 3), y + .09, top + .0065 * k + .0055), M['card' if k % 2 else 'card light'], .0008, turn=.03 * math.sin(3 * k))
        s.lathe('glue', [(0, 0), (.026, 0), (.028, .004), (.028, .075), (.020, .092), (.010, .098), (.008, .118), (.003, .130), (0, .130)], (-.64, y, top), M['white'], 36)
        s.lathe('glue band', [(.0284, .022), (.0288, .024), (.0288, .058), (.0284, .060)], (-.64, y, top), M['clubGloss'], 36)
        for k in range(13):
            x, d, a = -.40 + rng.uniform(-.09, .09), y + rng.uniform(-.09, .07), rng.uniform(-.9, .9)
            c, e = .030 * math.cos(a), .030 * math.sin(a)
            h = top + .003 + .004 * (k % 3)
            s.tube('match', [(x - c, d - e, h), (x + c, d + e, h)], .0024, M['match'], 4)
            s.round('match head', (x + c, d + e, h), .0036, M['match head'], 10)
        s.box('matchbox', (-.235, y - .040, top), (-.135, y + .022, top + .030), M['clubGloss'], .002, turn=.25)
        s.box('matchbox side', (-.233, y - .0425, top + .005), (-.137, y - .036, top + .025), M['card dark'], .001, turn=.25)
        # A goal of cardboard, its keeper, and the striker who is only a clothes peg but believes in himself.
        gx, gy = 1.06, y + .060
        for x in (gx - .135, gx + .135):
            s.box('goal post', (x - .007, gy - .007, top), (x + .007, gy + .007, top + .156), M['white'], .001)
        s.box('goal bar', (gx - .142, gy - .007, top + .156), (gx + .142, gy + .007, top + .170), M['white'], .001)
        for k in range(13):
            x = gx - .135 + .0225 * k
            s.tube('goal net', [(x, gy, top + .160), (x, gy + .050, top + .110), (x, gy + .070, top)], .0011, M['net cord'], 5)
        for h, d in ((.030, .066), (.060, .060), (.090, .054), (.120, .040)):
            s.tube('goal net', [(gx - .135, gy + d, top + h), (gx + .135, gy + d, top + h)], .0011, M['net cord'], 5)
        cork_keeper(s, gx + .012, gy - .050, top)
        px = .70
        for side in (-1, 1):
            s.box('peg leg', (px - .0125 + side * .0085, y - .040, top), (px - .0005 + side * .0085 + .005, y - .028, top + .088), M['head wood'], .002, tilt=side * -.07)
        s.box('peg shirt', (px - .019, y - .043, top + .040), (px + .017, y - .025, top + .074), M['clubCloth'], .003)
        s.round('peg head', (px - .001, y - .034, top + .100), .0165, M['head wood'], 24)
        for side in (-1, 1):
            s.round('peg eye', (px + .008 + side * .0045, y - .0480, top + .103), .0022, M['black'], 10)
        s.tube('peg hair', [(px - .014, y - .036, top + .108), (px - .004, y - .034, top + .119), (px + .012, y - .038, top + .112)], .0052, M['moustache'], 10)
        s.ball('small ball', (px + .085, y - .045, top + .022), .022, .7, 5)
        return
    k = 1 if SHAPE == '' else .80
    spots, mid = [], X1 - .165 * k
    if SHAPE != 'upright':
        top = Z1 - (.235 if SHAPE == '' else .190)
        spots = [('saw', mid - .055 * k, top - .300 * k, .06), ('hammer', mid - .070 * k, top - .72, .03), ('spanner', mid + .065 * k, top - .70, -.06), ('gnome', mid, top - 1.13, 0)] if SHAPE == '' else [('gnome', mid, top - .36 * k, 0)]
    places = []
    for name, x, z, turn in spots:
        for part in {'saw': ('saw', 'saw grip'), 'hammer': ('hammer handle', 'hammer head'), 'spanner': ('spanner',)}.get(name, ()):
            places.append((moved(TOOLS[part], x, z, turn, k), '#d9cdb0'))
        if name == 'gnome':
            places.append((moved(GNOME_LINE, x, z, 0, .92 * k), '#e6dcc4'))

    def wall(s_):
        plane(s_, 'pegboard', pegboard(places), 0, .3)
    house(s, wall)
    for name, x, z, turn in spots:
        if name == 'saw':
            blade_ = [(0, 0), (.105, -.012)] + [(.105 - .085 * q + .004 * (i % 2), .030 + .275 * q) for i, q in enumerate(np.linspace(0, 1, 41))] + [(-.004, .305)]
            sheet_of(s, 'saw', moved(blade_, x, z, turn, k), .004, M['tool steel'], .0008, -.014)
            sheet_of(s, 'saw grip', moved(TOOLS['saw grip'], x, z, turn, k), .020, M['grip'], .006, -.008)
            hole = moved([(.060, -.040)], x, z, turn, k)[0]
            put(s, lambda: s.lathe('grip hole', [(0, 0), (.017 * k, 0)], (0, 0, 0), M['dark'], 30, 1.4), TURN(math.pi / 2, 'X'), MOVE((hole[0], -.0288, hole[1])))
        if name == 'hammer':
            sheet_of(s, 'hammer handle', moved(TOOLS['hammer handle'], x, z, turn, k), .018, M['head wood'], .006, -.010)
            sheet_of(s, 'hammer head', moved(TOOLS['hammer head'], x, z, turn, k), .026, M['tool steel'], .005, -.006)
        if name == 'spanner':
            sheet_of(s, 'spanner', moved(TOOLS['spanner'], x, z, turn, k), .009, M['tool steel'], .0028, -.012)
        if name == 'gnome':
            for dx in (-.028, .028):
                s.tube('empty hook', [(x + dx, -.0, z + .215 * k), (x + dx, -.034, z + .213 * k), (x + dx, -.040, z + .228 * k)], .0034, M['tool steel'], 8)
    # The shelf along the top, and under it what is left of forty years of jam.
    z = Z1 - {'': .028, 'flat': .022, 'upright': .018}[SHAPE]
    s.box('shelf', (X0 - .5, -.150, z), (X1 + .5, 0, z + .05), M['head wood'], .004)
    size = {'': .92, 'flat': .78, 'upright': .78}[SHAPE]
    wide = X1 - X0
    for i, u in enumerate((.035, .072, .109, .265, .302, .62, .657, .694) if SHAPE == '' else (.04, .085, .44, .485, .53) if SHAPE == 'flat' else (.07, .16, .25, .78, .87)):
        jar(s, X0 + wide * u, z, i, size)


# ---------------------------------------------------------------- the ground of cardboard
def cardboard(s, name, lo, hi, material='card', turn=0.0, tilt=0.0):
    """A strip of corrugated cardboard: paper on both sides, and the wave between them on the edge."""
    return s.box(name, lo, hi, M[material], .0008, turn, tilt)


def wave_edge(s, x0, x1, y, z0, z1):
    """The cut edge of the base, seen from the front."""
    s.box('edge', (x0, y, z0), (x1, y + .002, z1), M['card dark'], 0)
    n = int((x1 - x0) / .0105)
    path = [(x0 + (x1 - x0) * i / (n * 6), y - .0006, (z0 + z1) / 2 + (z1 - z0) * .40 * math.sin(i / 6 * math.tau)) for i in range(n * 6 + 1)]
    s.tube('wave', path, .0011, M['card light'], 6)
    for z in (z0, z1):
        s.tube('liner', [(x0, y - .0006, z), (x1, y - .0006, z)], .0013, M['card light'], 6)


def little_fan(s, at, kind, rng):
    """Corks, buttons and drawing pins: everybody who was in the drawer."""
    x, y, z = at
    k = rng.uniform(.9, 1.15)
    coat = ('clubGloss', 'clubCloth', 'cloth', 'yellow', 'clubGloss', 'blue', 'bottle cork')[kind % 7]
    s.lathe('fan', [(0, 0), (.0078 * k, 0), (.0080 * k, .010 * k), (.0055 * k, .0165 * k), (0, .018 * k)], at, M[coat], 12)
    s.round('fan head', (x, y, z + .0225 * k), .0064 * k, M[('match', 'skin', 'head wood')[kind % 3]], 10)
    if kind % 5 == 0:
        for side in (-1, 1):
            s.tube('fan arm', [(x + side * .006, y, z + .013 * k), (x + side * .012, y - .002, z + .028 * k)], .0019, M[coat], 5)


def paper_stand(s, long_, rows, roof, seed, crowd, gnome_at=None):
    """One stand, its back to +y, its middle at the origin. `gnome_at` is the seat (row, share of the length) that is taken for good."""
    rng = np.random.default_rng(seed)
    deep, high = .036, .024
    for r in range(rows):
        cardboard(s, 'step', (-long_ / 2, deep * r, 0), (long_ / 2, deep * rows, high * (r + 1)), 'card light' if r % 2 else 'card')
        s.box('step edge', (-long_ / 2, deep * r - .0012, high * (r + 1) - .004), (long_ / 2, deep * r + .0004, high * (r + 1)), M['card dark'], 0)
    for side in (-1, 1):
        x = side * (long_ / 2 + .002)
        outline = [(0, 0)] + [p for r in range(rows) for p in ((deep * r - .003, high * (r + 1) + .006), (deep * (r + 1) - .003, high * (r + 1) + .006))] + [(deep * rows, high * rows + .006), (deep * rows, 0)]
        n = len(outline)
        s.mesh('stand side', [(x - .002, y, z) for y, z in outline] + [(x + .002, y, z) for y, z in outline], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], M['card'], 30)
    s.box('club band', (-long_ / 2, -.0030, .004), (long_ / 2, -.0012, high - .006), M['clubGloss'], 0)
    for r in range(rows):
        n = int(long_ / .0235)
        for i in range(n):
            x = -long_ / 2 + long_ * (i + .5) / n
            if rng.random() > crowd or (gnome_at and abs(r - gnome_at[0]) < 1.5 and abs(x - gnome_at[1] * long_) < .045):
                continue
            little_fan(s, (x + rng.uniform(-.003, .003), deep * (r + .55), high * (r + 1)), int(rng.integers(0, 100)), rng)
    if gnome_at:
        gnome(s, (gnome_at[1] * long_, deep * (gnome_at[0] + .60), high * (gnome_at[0] + 1)), .31)
    if roof:
        back, top = deep * rows, high * rows + .088
        for x in np.linspace(-long_ / 2 + .012, long_ / 2 - .012, max(2, round(long_ / .16))):
            s.box('roof post', (x - .0022, back - .006, high * rows), (x + .0022, back - .0016, top), M['match'], .0004)
            s.round('roof post head', (x, back - .004, top + .002), .0036, M['match head'], 8)
        n = 30
        s.grid('roof', [[(-long_ / 2 - .008 + (long_ + .016) * i / (n * 4), back + .010 - (deep * rows * .72 + .010) * v, top + .006 + .018 * v + .0018 * math.sin(i / 4 * math.tau * 1.0) + d) for i in range(n * 4 + 1)] for v, d in ((0, 0), (1, 0), (1, .003), (0, .003))], M['card'], close_u=True, angle=40)
        s.box('roof front', (-long_ / 2 - .008, back - deep * rows * .72 - .0025, top + .014), (long_ / 2 + .008, back - deep * rows * .72 + .0005, top + .036), M['clubGloss'], .0005)


def straw_light(s, at, towards, high=.235):
    """A floodlight of a drinking straw and a bottle cap."""
    x, y, z = at
    for i in range(12):
        a, b = z + high * i / 12, z + high * (i + 1) / 12
        s.tube('straw', [(x, y, a), (x, y, b)], .0046, M['cloth' if i % 2 else 'clubGloss'], 12)
    d = mathutils.Vector(towards).normalized()
    turn = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()

    def cap():
        t = np.linspace(0, math.tau, 84, endpoint=False)
        crimp = lambda r, h: [((r + .0012 * math.cos(21 * k)) * math.cos(k), (r + .0012 * math.cos(21 * k)) * math.sin(k), h) for k in t]
        s.grid('bottle cap', [crimp(.0005, -.004), crimp(.015, -.004), crimp(.0195, .001), crimp(.0215, .008), crimp(.0195, .008), crimp(.0165, .002)], M['brass'], close_v=True, angle=40)
        s.lathe('cap light', [(0, .0030), (.0166, .0030)], (0, 0, 0), M['lampGlass'], 30)
    put(s, cap, turn, MOVE((x, y, z + high)))


def string_fence(s, x0, x1, y0, y1, z):
    corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        a, b = np.array(a), np.array(b)
        n = round(np.linalg.norm(b - a) / .088)
        for i in range(n):
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            s.tube('fence post', [(p[0], p[1], z), (p[0], p[1], z + .034)], .0022, M['match'], 6)
            s.round('fence head', (p[0], p[1], z + .036), .0034, M['match head'], 10)
            s.tube('string', [tuple((*(p + (q - p) * t), z + .030 - .006 * 4 * t * (1 - t))) for t in np.linspace(0, 1, 8)], .0010, M['net cord'], 5)


def workshop_model(s):
    """The ground as the groundsman sees it. Five levels, as in the club's books: a rope, a stand, a roof, light, the whole bowl."""
    level = MODEL

    def make():
        w, d, t = .64, .40, .022
        cardboard(s, 'base', (-w, -d, -t), (w, d, 0), 'card')
        wave_edge(s, -w, w, -d - .001, -t, 0)
        # The pitch: green paper in two tones, lines of a white pencil.
        pw, pd = .36, .225
        for i in range(8):
            s.box('grass', (-pw + pw / 4 * i, -pd, 0), (-pw + pw / 4 * (i + 1), pd, .0022), M['felt' if i % 2 else 'felt light'], 0)
        h, e = .0030, .0016
        line = lambda *points: s.tube('pitch line', [(x, y, h) for x, y in points], e, M['line'], 5)
        a, b = pw - .022, pd - .020
        for p, q in (((-a, -b), (a, -b)), ((a, -b), (a, b)), ((a, b), (-a, b)), ((-a, b), (-a, -b)), ((0, -b), (0, b))):
            line(p, q)
        line(*[(.048 * math.cos(k), .048 * math.sin(k)) for k in np.linspace(0, math.tau, 50)])
        for side in (-1, 1):
            line((side * a, -.105), (side * (a - .085), -.105), (side * (a - .085), -.104), (side * (a - .085), .104), (side * (a - .085), .105), (side * a, .105))
            x = side * a
            for y in (-.040, .040):
                s.tube('match goal', [(x, y, .002), (x, y, .040)], .0024, M['white'], 6)
            s.tube('match goal', [(x, -.0415, .040), (x, .0415, .040)], .0024, M['white'], 6)
            for y in np.linspace(-.04, .04, 9):
                s.tube('match net', [(x, y, .040), (x + side * .022, y, .003)], .0007, M['net cord'], 4)
        s.ball('model ball', (.030, -.052, .012), .0095, .6, 4)
        # What is not built yet is drawn on the cardboard already.
        plan = lambda x0, y0, x1, y1: [s.tube('pencil line', [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, .0008), (p[0] + (q[0] - p[0]) * (k + .6) / n, p[1] + (q[1] - p[1]) * (k + .6) / n, .0008)], .0011, M['pencil'], 5)
                                       for p, q in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))) for n in (max(3, round(math.hypot(q[0] - p[0], q[1] - p[1]) / .026)),) for k in range(n)]
        for wanted, box in ((2, (-.35, pd + .050, .35, pd + .150)), (3, (-pw - .128, -.21, -pw - .050, .21)), (4, (pw + .050, -.21, pw + .128, .21)), (5, (-.35, -pd - .110, .35, -pd - .050))):
            if level < wanted:
                plan(*box)
        # The houses behind it: matchboxes that grow with the club.
        if level <= 2:
            s.box('matchbox hut', (-.560, .27, 0), (-.420, .36, .060), M['clubGloss'], .002, turn=.06)
            s.box('hut paper', (-.538, .2655, .010), (-.506, .2705, .046), M['card light'], .0008, turn=.06)
            s.mesh('hut roof', [(-.575, .255, .060), (-.405, .262, .060), (-.405, .375, .060), (-.575, .368, .060), (-.572, .315, .090), (-.406, .320, .090)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], M['card'], 0)
        if level <= 1:
            string_fence(s, -pw - .035, pw + .035, -pd - .030, pd + .030, 0)
            s.box('bench', (.10, .288, .018), (.24, .312, .024), M['match'], .001)
            for x in (.115, .225):
                s.box('bench leg', (x - .004, .290, 0), (x + .004, .310, .018), M['match head'], .0005)
            gnome(s, (.172, .300, .024), .36)
        if level >= 2:
            put(s, lambda: paper_stand(s, .70, 3 if level < 4 else 4, level >= 3, 2, (.30, .55, .8, .95)[level - 2], (1, .17)), MOVE((0, pd + .022, 0)))
        if level == 2:
            string_fence(s, -pw - .035, pw + .035, -pd - .030, pd + .012, 0)
        if level >= 3:
            put(s, lambda: paper_stand(s, .42, 3, level >= 4, 3, (.5, .8, .95)[level - 3]), TURN(math.pi / 2, 'Z'), MOVE((-pw - .020, 0, 0)))
        if level >= 4:
            put(s, lambda: paper_stand(s, .42, 3, level >= 4, 4, (.75, .95)[level - 4]), TURN(-math.pi / 2, 'Z'), MOVE((pw + .020, 0, 0)))
        if level >= 5:
            # The near side stays low, or nobody would see the pitch.
            put(s, lambda: paper_stand(s, .70, 2, False, 5, .9), TURN(math.pi, 'Z'), MOVE((0, -pd - .020, 0)))
            for x, y in ((-.445, .285), (.445, .285)):
                s.lathe('corner', [(.050, 0), (.050, .120), (.044, .121), (.044, .112), (0, .112)], (x, y, 0), M['card light'], 50)
                s.lathe('corner band', [(.0504, .090), (.0512, .091), (.0512, .112), (.0504, .113)], (x, y, 0), M['clubGloss'], 50)
                s.tube('corner flag', [(x, y, .11), (x, y, .215)], .0022, M['match'], 6)
                s.grid('corner cloth', [[(x + .062 * u, y - .006 * math.sin(5 * u), .212 - .036 * v + .004 * math.sin(6 * u)) for u in np.linspace(0, 1, 14)] for v in (0, .5, 1)], M['clubCloth'], angle=180)
        if level >= 3:
            for x, y in ((-.575, .335), (.575, .335), (-.575, -.335), (.575, -.335))[:2 if level == 3 else 4]:
                straw_light(s, (x, y, 0), (-x, -y, -.30), .250 if y > 0 else .215)
        if level >= 5:
            s.box('score foot', (-.07, .378, .09), (-.062, .386, .275), M['match'], 0)
            s.box('score foot', (.062, .378, .09), (.07, .386, .275), M['match'], 0)
            s.box('score', (-.105, .372, .225), (.105, .384, .305), M['dark'], .002)
            for side in (-1, 1):
                s.box('score plate', (side * .045 - .026, .3695, .238), (side * .045 + .026, .3722, .292), M['cloth'], .001)
                s.box('score print', (side * .045 - .006, .3680, .246), (side * .045 + .006, .3698, .284), M['clubGloss'], 0)
    put(s, make, SIZE(.965), TURN(.74, 'X'), MOVE((0, -.60, .935)))
    lamps(s)
    area(s, 'window', (.9, -1.6, 2.0), (.6, .6), (.80, .90, 1.0), 9, (-.5, .8, -.7))


# ---------------------------------------------------------------- the fence behind the stand
def leaf(s, at, size, turn, lean, material):
    """One leaf: pointed, folded along its middle."""
    c, d = math.cos(turn), math.sin(turn)
    rows = []
    for v in np.linspace(0, 1, 7):
        w = .34 * math.sin(math.pi * v ** .8) ** .9
        rows.append([(at[0] + size * (v * c - w * u * d), at[1] - size * (.22 * abs(u) * w + lean * v * v), at[2] + size * (v * d + w * u * c)) for u in (-1, -.5, 0, .5, 1)])
    s.grid('leaf', rows, M[material], angle=180)


def branch(s, start, end, count, seed, size=.055):
    rng = np.random.default_rng(seed)
    a, b = np.array(start, float), np.array(end, float)
    way = lambda q: a + (b - a) * q + np.array((0, -.01, -.030)) * math.sin(math.pi * q)
    s.tube('twig', [tuple(way(q)) for q in np.linspace(0, 1, 16)], np.linspace(.0055, .0016, 16), M['bark'], 8)
    along = math.atan2(b[2] - a[2], b[0] - a[0])
    for i in range(count):
        q = (i + .5) / count
        leaf(s, tuple(way(q) + (0, -.006, 0)), size * rng.uniform(.75, 1.15), along + (1 if i % 2 else -1) * rng.uniform(.5, 1.1), rng.uniform(.0, .35), 'leaf' if rng.random() < .55 else 'leaf two')


def white_wall(s):
    """The back of the stand, whitewashed every spring. By day it is the brightest thing in the club."""
    surface(s, 'wall', -4, 4, 0, 2.6, 0, blocks('white blocks', srgb('#f8ecd6'), joint=.95, deep=-.0010, dirty=.94))


def mesh_with_ball(s, x0, x1, z0, z1, pitch, ball):
    """Chain link with a ball in it that was a cross once. The wires make room for him."""
    bx, bz, r = ball
    y0 = -.120

    def bend(x, z, side):
        dx, dz = x - bx, z - bz
        q = math.hypot(dx, dz)
        near = max(0, 1 - q / (2.3 * r))
        grow = 1 + (r * .97 / max(q, 1e-4) - 1) * smooth(1.0, .30, q / (1.55 * r)) if q < 1.55 * r else 1
        return bx + dx * grow, y0 - side * .0035 - .030 * near ** 1.5, bz + dz * grow
    step = pitch / 2
    n, count = math.ceil((x1 - x0) / step) + 1, int((z1 - z0) / step)
    for i in range(n):
        path = []
        for k in range(count * 6 + 1):
            q = k / 6
            tri = abs(((q + i) % 2) - 1)
            x, z = x0 + step * i + step * (tri * 1.06 - .03), z0 + step * q
            path.append(bend(x, z, math.cos(math.pi * (q + i))))
        s.tube('mesh wire', path, .0030, M['wire'], 8)
    s.ball('ball in the fence', (bx, y0 + .004, bz), r, 1.3, 7)


def small_boots(s, x, y, z, name, size, turn):
    for side in (-1, 1):
        put(s, lambda: boot(s, (0, 0, 0), 0, M[name]), SIZE(size), TURN(turn + side * .10, 'Z'), MOVE((x + side * .062 * size, y + side * .012, z)))


def grass_edge(s, x0, x1, y0, y1, z, count, high, seed=77, tones=(0, 1)):
    """Blades that stand up, for feet that are seen from the front."""
    rng = np.random.default_rng(seed)
    y, x = y0 + (y1 - y0) * rng.random(count), rng.uniform(x0, x1, count)
    h = rng.uniform(.5, 1.0, count) * high * (1 + .7 * (rng.random(count) > .97)) * (.75 + .5 * np.interp(x, np.linspace(x0, x1, 24), np.random.default_rng(seed + 1).random(24)))
    a, lean = rng.uniform(0, math.tau, count), rng.uniform(.05, .55, count)
    half = .0021
    foot = np.stack([x, y, np.full(count, z)], 1)
    tip = foot + np.stack([np.sin(a) * lean * h, np.cos(a) * lean * h, h], 1)
    mid = foot + (tip - foot) * (.55, .55, .62)
    side = np.stack([np.full(count, half), np.zeros(count), np.zeros(count)], 1)
    verts = np.stack([foot - side, foot + side, mid + side * .8, mid - side * .8, tip], 1).reshape(-1, 3)
    i = np.arange(count)[:, None] * 5
    data = bpy.data.meshes.new('blades')
    data.from_pydata(verts, [], [tuple(f) for f in np.concatenate([i + (0, 1, 2, 3)]).tolist()] + [tuple(f) for f in np.concatenate([i + (3, 2, 4)]).tolist()])
    data.materials.append(M['blade'])
    low, top = tones
    root, end = low + (top - low) * .25 * rng.random(count), low + (top - low) * (.35 + .65 * rng.random(count))
    data.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', np.stack([root, root, (root + end) / 2, (root + end) / 2, end], 1).ravel().astype(np.float32))
    s.collection.objects.link(bpy.data.objects.new('blades', data))


def snail(s, at, size=1.0):
    """The fastest winger of the under nines carries a ball wherever he goes."""
    def make():
        way = np.array([(.120, 0, .007), (.080, 0, .014), (.020, 0, .020), (-.050, 0, .019), (-.092, -.004, .030), (-.112, -.008, .058), (-.120, -.010, .078)])
        t = np.linspace(0, 1, 50)
        line_ = np.stack([np.interp(t, np.linspace(0, 1, len(way)), way[:, k]) for k in range(3)], 1)
        for _ in range(10):
            line_[1:-1] = (line_[:-2] + 2 * line_[1:-1] + line_[2:]) / 4
        s.tube('snail', line_, np.interp(t, (0, .15, .5, .8, .95, 1), (.003, .013, .020, .021, .025, .021)), M['snail'], 26)
        s.round('snail head', (-.121, -.010, .083), .0255, M['snail'], 30)
        for side in (-1, 1):
            tip = (-.150 - .004 * side, -.014 + side * .022, .142 + .006 * side)
            s.tube('stalk', [(-.126, -.010 + side * .010, .100), (-.140, -.012 + side * .017, .122), tip], np.array([.0058, .0046, .0042]), M['snail'], 12)
            s.round('eye white', tip, .0118, M['white'], 24)
            s.round('eye', (tip[0] - .0070, tip[1] - .0060, tip[2] + .0008), .0062, M['black'], 16)
        s.round('glint', (-.1625, -.0480, .1410), .0016, M['lampGlass'], 8)
        s.tube('smile', [(-.1385 + .006 * u * u, -.0285 + .006 * u, .0765 + .0045 * u * u) for u in np.linspace(-1, 1, 10)], .0014, M['black'], 6)
        for k, (name, h) in enumerate((('clubCloth', .100), ('cloth', .094))):
            s.tube('sweat band', [(-.1215 + (.0225 + .002 * k) * math.cos(a), -.010 + (.0225 + .002 * k) * math.sin(a), h) for a in np.linspace(0, math.tau, 40)], .0042, M[name], 10)
        s.ball('shell', (.016, .004, .094), .070, 1.1, 7)
    put(s, make, SIZE(size), TURN(.28, 'Z'), MOVE(at))


def fence(s):
    """By day, outside: a white wall one writes on with dark ink, and the fence where the children wait. The only bright room."""
    if SHAPE == 'foot':
        catcher(s)
        sun('sun', (-.50, -1, .95), (1.0, .93, .80), 1.3, 3)
        s.box('ground', (-4, -.60, -.2), (4, 0, .004), M['soil'], 0)
        grass_edge(s, X0 - .1, X1 + .1, -.56, -.015, 0, 15000, .046, tones=(.15, .95))
        y = -.30
        # Two heaps of jackets: for most of the history of football that was the goal.
        for cx, seed in ((-.93, 1),):
            rng = np.random.default_rng(seed)
            for k, name in enumerate(('blue', 'clubCloth', 'terry', 'red')):
                blob(s, 'jacket', (cx + rng.uniform(-.02, .02), y, .022 + .026 * k), (.105 - .014 * k, .075 - .007 * k, .024), M[name], rng.uniform(-.10, .10))
            for side in (-1, 1):
                s.tube('sleeve', [(cx + side * .060, y - .03, .060), (cx + side * .110, y - .05, .040), (cx + side * .150, y - .06, .012)], np.array([.022, .020, .016]), M['clubCloth' if side < 0 else 'blue'], 14)
        for x, name, size, turn in ((-.52, 'yellow', .82, .25), (-.28, 'red', .74, -.15), (-.07, 'clubGloss', .66, .10), (.11, 'white', .58, -.25)):
            small_boots(s, x, y, .012, name, size, turn + .7)
        s.ball('ball', (.42, y + .04, .082), .078, 2.2, 7)
        snail(s, (1.03, y - .02, .016), 1.02)
        return
    white_wall(s)
    s.box('ground', (-4, -9, -.1), (4, 0, 0), plain('meadow', srgb('#7da05c'), .9), 0)
    # The sun stands high on the left; a tree that is not in the picture throws its shade.
    sun('sun', (-.62, -1, .80), (1.0, .93, .80), 1.35, 3.0)
    mid, wide = (X0 + X1) / 2, X1 - X0
    area(s, 'sky', (mid, -4.5, 3.6), (7, 4), (.95, .97, 1.0), 265, (0, 1, -.42))
    rng = np.random.default_rng(15)
    shade = Shapes('shade')
    for i in range(26 if SHAPE != 'upright' else 18):
        q = rng.random()
        x, z = X1 - .62 + .60 * q, Z1 - .03 - .34 * (.35 + q) * rng.random()
        far = 1.5 * rng.uniform(.8, 1.2)
        for _ in range(3):
            leaf(shade, (x - .62 * far + rng.uniform(-.05, .05), -far, z + .80 * far + rng.uniform(-.05, .05)), rng.uniform(.05, .085), rng.uniform(0, 6.2), .1, 'leaf')
    for item in shade.collection.objects:
        item.visible_camera = item.visible_diffuse = item.visible_glossy = False
    # A twig that the wall could not stop.
    k = {'': 1, 'flat': .8, 'upright': .75}[SHAPE]
    for a, b, n, seed in (((X1 + .03, Z1 + .01), (X1 - .36 * k, Z1 - .060 * k), 11, 4), ((X1 - .10 * k, Z1 + .02), (X1 - .20 * k, Z1 - .105 * k), 6, 8)):
        branch(s, (a[0], -.13, a[1]), (b[0], -.15, b[1]), n, seed, .058 * k)
    if SHAPE == 'upright':
        return
    left, top, r = (X1 - .375, 2.215, .098) if SHAPE == '' else (X1 - .250, 2.255, .078)
    mesh_with_ball(s, left + .02, X1 + .12, .3, top, .074 if SHAPE == '' else .060, (X1 - (.165 if SHAPE == '' else .112), 1.715 if SHAPE == '' else 1.985, r))
    s.tube('fence post', [(left, -.120, 0), (left, -.120, top + .020)], .020, M['clubGloss'], 24)
    s.round('fence cap', (left, -.120, top + .022), .023, M['clubGloss'], 24)
    s.tube('fence rail', [(left, -.120, top), (X1 + .3, -.120, top)], .0125, M['clubGloss'], 18)


# ---------------------------------------------------------------- the trophy corridor, and its other end
def wallpaper(color):
    """Little cups in rows, tone on tone. The chairman's wife chose it in 1961, and nobody has dared since."""
    wall = Painting((X0 - .1, .2), (X1 + .1, 2.42), 620, [v * DEEPER for v in srgb(color)], .74)
    wall.rgb *= (.86 + .18 * fbm(wall.shape, (4, 6)) + .06 * fbm(wall.shape, (150, 190), 2))[..., None]
    step, row = .132, .118
    line = np.round(wall.v / row)
    u = wall.u + .5 * step * (line % 2)
    x, z = np.abs(u - np.round(u / step) * step), wall.v - line * row + .026
    bowl = np.where((z > .024) & (z < .052), x - (.0075 + .0125 * np.sqrt(np.clip((z - .024) / .028, 0, 1))), 1)
    stem = np.where((z > .004) & (z <= .025), x - .0030, 1)
    foot = np.where((z > -.002) & (z <= .005), x - .0125, 1)
    ear = np.abs(np.hypot(x - .0190, z - .0405) - .0072) - .0016
    star = np.hypot(x, z - .068) - .0042
    shape = np.minimum.reduce([bowl, stem, foot, np.where(x > .0165, ear, 1), star])
    wall.over([v * DEEPER * 1.62 for v in srgb(color)], .62 * smooth(.0012, -.0008, shape) * (.6 + .4 * fbm(wall.shape, (40, 50), 2)), .42)
    for seam in np.arange(-3.9, 4, .53):
        wall.over((.01, .008, .014), .55 * smooth(.0018, .0006, np.abs(wall.u - seam)))
    return wall


def picture_rail(s):
    """Dark wood with a brass rod for pictures along the top, in every format."""
    z = Z1 - {'': .042, 'flat': .034, 'upright': .030}[SHAPE]
    s.box('picture rail', (X0 - .5, -.026, z - .020), (X1 + .5, 0, z + .08), M['walnut'], .006)
    s.tube('picture rod', [(X0 - .5, -.040, z - .032), (X1 + .5, -.040, z - .032)], .0055, M['dark brass'], 12)
    for x in np.arange(-3.0, 3.1, .52):
        s.tube('rod holder', [(x, 0, z - .032), (x, -.040, z - .032)], .0085, M['dark brass'], 12)
    return z - .032


def goblet(s, at, size, kind=0, ribbon_=False):
    """Three kinds of cup: with ears, slender, and the one that was meant for bowling."""
    x, y, z = at
    if kind == 0:
        cup(s, at, size)
        s.lathe('cup foot', [(0, 0), (.062 * size, 0), (.062 * size, -.030 * size), (0, -.030 * size)], at, M['dark'], 40)
        if ribbon_:
            ribbon(s, (x - .088 * size, y - .012 * size, z + .158 * size), size)
        return
    if kind == 1:
        s.lathe('goblet', [(r * size, h * size) for r, h in ((0, 0), (.040, 0), (.042, .008), (.016, .022), (.008, .060), (.013, .072), (.008, .084), (.030, .110), (.044, .160), (.046, .200), (.041, .200), (.030, .120), (0, .112))], at, M['tool steel'], 48)
        return
    s.lathe('goblet', [(r * size, h * size) for r, h in ((0, 0), (.046, 0), (.046, .026), (.012, .034), (.012, .060))], at, M['walnut'], 40)
    s.round('ball prize', (x, y, z + .096 * size), .038 * size, M['brass'], 40)


def duster(s, x, y, z, high, lean=.0):
    """Feather duster, resting. It has won nothing, but it stands well."""
    put(s, lambda: feathers(s, high), TURN(lean, 'Y'), MOVE((x, y, z)))


def feathers(s, high):
    rng, (x, y, z) = np.random.default_rng(6), (0, 0, 0)
    s.tube('duster grip', [(x, y, z), (x + .004, y, z + high * .62)], .0062, M['wood'], 12)
    s.tube('duster collar', [(x + .003, y, z + high * .44), (x + .004, y, z + high * .50)], .0105, M['dark brass'], 18)
    for i in range(300):
        # A round head on a bare stick; wider below than above it is a fir tree.
        q, a = rng.random(), rng.uniform(0, math.tau)
        foot = np.array((x + .004, y, z + high * (.52 + .24 * q)))
        out = np.array((math.cos(a), math.sin(a) * .8, -.75 + 2.3 * q))
        out /= np.linalg.norm(out)
        long_ = high * rng.uniform(.19, .25)
        side = np.cross(out, (0, -1, .2))
        side /= np.linalg.norm(side)
        rows = [[tuple(foot + out * long_ * v + np.array((0, 0, -.22 * long_ * v * v)) + side * w * .0125 * math.sin(math.pi * (.12 + .82 * v)) + np.array((0, -.002 * abs(w), 0))) for w in (-1, 0, 1)] for v in np.linspace(0, 1, 6)]
        s.grid('feather', rows, M[('clubCloth', 'clubCloth', 'cloth')[i % 3]], angle=180)


def cabinet(s, x0, x1, z0, z1, boards):
    """A lit case of dark wood; `boards` are the heights of its shelves. The cloth behind has faded, but not behind what stood there."""
    back, front = -.012, -.230
    cloth = Painting((x0, z0), (x1, z1), 900, srgb('#3a5854'), .92)
    cloth.rgb *= (.84 + .18 * fbm(cloth.shape, (5, 5)) + .10 * fbm(cloth.shape, (200, 200), 2))[..., None]
    s.box('case', (x0 - .030, -.010, z0 - .030), (x1 + .030, 0, z1 + .030), M['walnut'], 0)
    for lo, hi in (((x0 - .030, z0), (x0, z1)), ((x1, z0), (x1 + .030, z1)), ((x0 - .034, z1), (x1 + .034, z1 + .034)), ((x0 - .034, z0 - .034), (x1 + .034, z0))):
        s.box('case frame', (lo[0], front, lo[1]), (hi[0], 0, hi[1]), M['walnut'], .005)
    s.box('case crown', (x0 - .046, front - .016, z1 + .034), (x1 + .046, 0, z1 + .052), M['walnut'], .005)
    for z in boards:
        s.box('case shelf', (x0, front + .030, z - .010), (x1, -.012, z), M['glass shelf'], .002)
    for z in [*boards, z0]:
        above = min([b - .010 for b in boards if b > z + .01] + [z1])
        lamp = bpy.data.lights.new('case light', 'AREA')
        lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = 'RECTANGLE', (x1 - x0) * .9, .03, 1.5 * (x1 - x0) / .46, WARM
        item = bpy.data.objects.new('case light', lamp)
        item.location = ((x0 + x1) / 2, front + .030, above - .004)
        item.rotation_euler = (.55, 0, 0)
        item.visible_camera = item.visible_glossy = False
        s.collection.objects.link(item)
    return cloth, (x0, x1, back)


def ghost_of_a_cup(cloth, x, z, size):
    """Where the big cup stood for thirty years the cloth has kept its colour, and the dust goes round it."""
    profile = [(.055, 0), (.055, .02), (.02, .035), (.014, .08), (.03, .10), (.062, .14), (.072, .21)]
    half = np.interp((cloth.v - z) / size, [h for _, h in profile], [r for r, _ in profile], left=-1, right=-1) * size
    far = np.abs(cloth.u - x) - half
    ear = np.abs(np.hypot(np.abs(cloth.u - x) - .064 * size, cloth.v - z - .165 * size) - .034 * size) - .008 * size
    mask = np.maximum(smooth(.0016, -.0016, far), smooth(.0016, -.0016, ear))
    cloth.rgb *= (1 + .95 * (1 - mask) * smooth(z - .01, z + .02, cloth.v) * smooth(z + .42 * size, z + .10 * size, cloth.v))[..., None]


def glass_shelf():
    g = Nodes('glass shelf')
    return g.finish(g.add('BsdfPrincipled', {'Base Color': (.25, .42, .40, 1), 'Roughness': .12, 'Alpha': .62}).outputs[0])


def trophies(s):
    """The corridor where the season is walked along. One case is empty, and that one is dusted every day."""
    M['glass shelf'] = glass_shelf()
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.42
        s.box('sideboard', (-4, front, top - .034), (4, 0, top), M['walnut'], .007)
        s.box('sideboard line', (-4, front - .003, top - .046), (4, front + .010, top - .038), M['dark brass'], .001)
        s.box('sideboard front', (-4, front + .012, 0), (4, front + .050, top - .034), M['dark wood'], 0)
        y = front + .17
        # Polish, its cloth, a toothbrush, and three cups that wait for their turn.
        s.lathe('polish', [(0, 0), (.046, 0), (.048, .003), (.048, .024), (.046, .027), (0, .027)], (-1.00, y, top), M['clubGloss'], 48)
        s.lathe('polish ring', [(.030, .0274), (.036, .0274)], (-1.00, y, top), M['cloth'], 48)
        cloth_ = lambda u, v: (-.825 + .095 * u + .012 * math.sin(6 * v), y + .068 * v + .010 * math.sin(5 * u), top + .010 + .008 * math.sin(7 * u + 2) * math.sin(6 * v + 1) + .007 * math.sin(3 * u - 4 * v))
        s.grid('polishing cloth', [[cloth_(u, v) for u in np.linspace(-1, 1, 40)] for v in np.linspace(-1, 1, 30)], M['yellow'], angle=180)
        s.tube('toothbrush', [(-.905, y - .040, top + .034), (-.83, y - .020, top + .032), (-.755, y - .004, top + .030)], .0042, M['clubGloss'], 8)
        s.box('bristles', (-.772, y - .012, top + .030), (-.745, y + .004, top + .046), M['white'], .002, tilt=.05)
        for x, size, kind in ((-.55, .78, 2), (-.36, .92, 1), (-.17, .80, 0)):
            goblet(s, (x, y + .03, top + (.024 if kind == 0 else 0)), size, kind)
        # The smallest cup of the collection gets the largest cushion.
        cx, cy = .98, y - .005
        t, u = np.linspace(-1, 1, 41), np.linspace(-1, 1, 41)
        plump = lambda a, b: (max(0, 1 - abs(a) ** 3.4) * max(0, 1 - abs(b) ** 3.4)) ** .5
        side_ = lambda a, b: 1 - .10 * (1 - a * a) * abs(b) ** 2
        for way in (1, -1):
            s.grid('cushion', [[(cx + .118 * a * side_(b, a), cy + .092 * b * side_(a, b), top + .036 + way * .034 * plump(a, b) - .013 * math.exp(-((a / .16) ** 2 + (b / .2) ** 2)) * (way > 0)) for a in t] for b in u], M['velvet'], angle=180)
        edge = [(a, -1) for a in t] + [(1, a) for a in t] + [(-a, 1) for a in t] + [(-1, -a) for a in t]
        s.tube('cushion cord', [(cx + .118 * a * side_(b, a), cy + .092 * b * side_(a, b), top + .036) for a, b in edge], .0030, M['thread gold'], 8)
        for a in (-1, 1):
            for k in range(9):
                s.tube('tassel', [(cx + a * .118, cy - .092, top + .036), (cx + a * (.121 + .0022 * (k - 4) * a), cy - .0945, top + .024), (cx + a * (.122 + .0030 * (k - 4) * a), cy - .0945, top + .008)], .0013, M['thread gold'], 5)
            s.round('tassel knot', (cx + a * .118, cy - .0935, top + .035), .0058, M['thread gold'], 12)
        cup(s, (cx, cy, top + .055), .285)
        posts = [(cx - .205, cy - .080), (cx + .205, cy - .080)]
        for px, py in posts:
            s.lathe('rope post', [(0, 0), (.026, 0), (.027, .004), (.020, .010), (.0062, .014), (.0055, .030), (.0055, .112), (.0092, .116), (.0092, .122), (.0050, .125)], (px, py, top), M['brass'], 32)
            s.round('rope post ball', (px, py, top + .134), .0118, M['brass'], 24)
        rope = lambda a, b, sag: [tuple(np.array(a) + (np.array(b) - a) * q - np.array((0, 0, sag * 4 * q * (1 - q)))) for q in np.linspace(0, 1, 30)]
        s.tube('rope', rope((posts[0][0], posts[0][1], top + .117), (posts[1][0], posts[1][1], top + .117), .098), .0056, M['clubCloth'], 12)
        for (px, py), way in zip(posts, (-1, 1)):
            s.tube('rope', rope((px, py, top + .117), (px + way * .05, cy + .15, top + .117), .030), .0056, M['clubCloth'], 12)
        return
    house(s, lambda s_: plane(s_, 'wallpaper', wallpaper('#665d77'), 0, .3))
    picture_rail(s)
    if SHAPE == 'upright':
        return
    if SHAPE == 'flat':
        x0, x1, z0, z1 = X1 - .262, X1 - .062, 1.56, 2.190
        cloth, (_, _, back) = cabinet(s, x0, x1, z0, z1, (1.905,))
        mid = (x0 + x1) / 2
        ghost_of_a_cup(cloth, mid - .01, 1.905, .88)
        plane(s, 'case cloth', cloth, back, .1)
        duster(s, mid + .030, -.085, 1.907, .215, .22)
        goblet(s, (mid, -.10, 1.580), 1.0, 0, True)
        return
    x0, x1, z0, z1 = X1 - .520, X1 - .085, 1.05, 2.175
    cloth, (_, _, back) = cabinet(s, x0, x1, z0, z1, (1.825, 1.440))
    mid = (x0 + x1) / 2
    ghost_of_a_cup(cloth, mid - .045, 1.440, 1.18)
    plane(s, 'case cloth', cloth, back, .1)
    goblet(s, (x0 + .135, -.11, 1.855), 1.12, 0, True)
    goblet(s, (x0 + .285, -.10, 1.825), .95, 1)
    goblet(s, (x1 - .070, -.12, 1.825), .88, 2)
    duster(s, mid + .070, -.090, 1.442, .285, .22)
    # Below: the ball of the promotion, a captain's armband, medals.
    s.ball('match ball', (x0 + .115, -.115, 1.05 + .088), .088, 1.5, 7)
    round_tube(s, 'medal ring', (x0 + .262, -.095, 1.125), .036, .0055, M['brass'])
    s.lathe('medal foot', [(0, 0), (.030, 0), (.030, .010), (0, .034)], (x0 + .262, -.095, 1.05), M['walnut'], 30)
    put(s, lambda: s.lathe('medal', [(0, 0), (.0325, 0), (.0325, .004), (0, .004)], (0, 0, 0), M['coin'], 40), TURN(math.pi / 2, 'X'), MOVE((x0 + .262, -.095, 1.125)))
    goblet(s, (x1 - .066, -.11, 1.074), .80, 0)


def gilded_frame(s, x, z, w, h, tilt, filling, cord_to=None):
    """A frame that hangs from the rod, a little crooked. `filling` builds what is in it, at the origin."""
    def make():
        b = .030 * min(1, w / .30)
        s.box('mount', (-w / 2, -.018, -h / 2), (w / 2, -.004, h / 2), M['old cream'], 0)
        for lo, hi in (((-w / 2 - b, -h / 2 - b), (-w / 2, h / 2 + b)), ((w / 2, -h / 2 - b), (w / 2 + b, h / 2 + b)), ((-w / 2, h / 2), (w / 2, h / 2 + b)), ((-w / 2, -h / 2 - b), (w / 2, -h / 2))):
            s.box('frame', (lo[0], -.036, lo[1]), (hi[0], 0, hi[1]), M['dark brass'], .007)
        for a in (-1, 1):
            for c in (-1, 1):
                s.round('frame knob', (a * (w / 2 + b / 2), -.036, c * (h / 2 + b / 2)), .012 * b / .030, M['dark brass'], 18)
        filling()
    put(s, make, TURN(tilt, 'Y'), MOVE((x, 0, z)))
    if cord_to:
        for side in (-1, 1):
            s.tube('picture cord', [(x + side * w * .32, -.012, z + h / 2 + .02 - side * tilt * w * .32), (x, -.046, cord_to)], .0018, M['net cord'], 6)


def team_photo(s, w, h):
    """Eleven men and a dog, 1931."""
    s.box('photo', (-w / 2 + .016, -.0195, -h / 2 + .016), (w / 2 - .016, -.018, h / 2 - .016), M['photo paper'], 0)
    k = w / .34
    for row, (n, z) in enumerate(((6, -.004), (5, -.062))):
        for i in range(n):
            x = (i - (n - 1) / 2) * .046 * k
            s.round('man', (x, -.0195, (z + .052) * k), .0118 * k, M['skin'], 14)
            blob(s, 'man', (x, -.0195, (z + .018) * k), (.0185 * k, .004, .026 * k), M['clubCloth' if row or i != 5 else 'yellow'], 0, 16)
    blob(s, 'dog', (.150 * k - .018, -.020, -.090 * k), (.017 * k, .004, .010 * k), M['dark wood'], 0, 14)
    s.round('dog', (.150 * k - .036 * k, -.021, -.077 * k), .0080 * k, M['dark wood'], 12)


def far_end(s):
    """The other end of the corridor. Some pictures hang, some are still to come, and the founder keeps his eye on everybody."""
    M['photo paper'] = plain('photo paper', srgb('#a89a7c'), .7, wear=.15)
    if SHAPE == 'foot':
        catcher(s)
        s.box('floor', (-4, -3, -.2), (4, 0, .002), M['dark wood'], 0)
        s.box('runner', (-4, -.62, .0), (4, -.085, .0055), M['velvet'], .002)
        for y in (-.110, -.118):
            s.box('runner line', (-4, y - .002, .0055), (4, y + .002, .0062), M['thread gold'], 0)
        y = -.27
        # Pictures that lean on the skirting and wait for a nail, then a tool box.
        for x, w, h, turn in ((-.97, .20, .145, -.10), (-.84, .15, .190, .06)):
            put(s, lambda: gilded_frame(s, 0, h / 2 + .022, w, h, 0, lambda: s.box('photo', (-w / 2 + .012, -.0195, -h / 2 + .012), (w / 2 - .012, -.018, h / 2 - .012), M['photo paper'], 0)), TURN(-.22, 'X'), TURN(turn, 'Z'), MOVE((x, -.075 - .05 * (x > -.9), .006)))
        s.box('tool box', (-.50, y - .050, .006), (-.27, y + .050, .086), M['clubGloss'], .006)
        s.tube('tool box grip', [(-.475, y, .086), (-.470, y, .135), (-.300, y, .135), (-.295, y, .086)], .0065, M['wood'], 12)
        s.tube('hammer', [(-.245, y - .045, .012), (-.100, y - .070, .012)], .0070, M['head wood'], 12)
        s.box('hammer head', (-.115, y - .100, .004), (-.088, y - .040, .028), M['tool steel'], .004, turn=-.17)
        # Employee of the month, every month.
        cx = 1.035
        s.lathe('bucket', [(0, .006), (.066, .006), (.070, .010), (.088, .118), (.0905, .121), (.0905, .126), (.086, .126), (.082, .118), (.064, .016)], (cx, y, 0), M['clubGloss'], 60)
        s.lathe('bucket water', [(0, .100), (.080, .100)], (cx, y, 0), M['dark'], 40)
        s.tube('bucket bow', [(cx + .0905 * math.cos(t), y - .0905 * abs(math.sin(t)) * .9 - .002, .120 - .050 * math.sin(t)) for t in np.linspace(0, math.pi, 30)], .0024, M['tool steel'], 8)
        s.tube('mop stick', [(cx + .010, y + .01, .05), (cx + .012, y + .01, .150)], .0085, M['head wood'], 14)
        # The mop stands on its head, so that the hair dries: it looks like somebody one knows.
        rng = np.random.default_rng(2)
        head = np.array((cx + .012, y + .006, .196))
        s.round('mop head', tuple(head - (0, 0, .006)), .034, M['pillow'], 24)
        for i in range(150):
            a, q = rng.uniform(0, math.tau), rng.uniform(.15, 1)
            d = np.array((math.cos(a) * q, math.sin(a) * q))
            long_ = .060 + .020 * rng.random()
            if d[1] < 0 and abs(d[0]) < .70:
                continue
            s.tube('mop cord', [tuple(head + (d[0] * .010, d[1] * .010, .030)), tuple(head + (d[0] * .036, d[1] * .036, .020)), tuple(head + (d[0] * .049, d[1] * .049, -.010)), tuple(head + (d[0] * .054, d[1] * .054, -long_))], .0044, M['pillow' if i % 4 else 'old cream'], 6)
        for k in range(11):
            u = (k - 5) / 5
            s.tube('mop fringe', [tuple(head + (u * .012, -.008, .032)), tuple(head + (u * .026, -.028, .024)), tuple(head + (u * .034, -.038, .006 + .006 * u * u))], .0044, M['pillow' if k % 3 else 'old cream'], 6)
        s.round('mop face', tuple(head - (0, .004, .010)), .0345, M['pillow'], 36)
        for side in (-1, 1):
            s.round('eye white', tuple(head + (side * .0125, -.0330, -.006)), .0112, M['white'], 24)
            s.round('eye', tuple(head + (side * .0125 - .0030, -.0425, -.0065)), .0055, M['black'], 16)
        s.round('mop nose', tuple(head + (0, -.0410, -.0170)), .0062, M['red'], 18)
        s.tube('mop smile', [tuple(head + (.0140 * u, -.0360 + .0035 * u * u, -.0270 + .0055 * u * u)) for u in np.linspace(-1, 1, 12)], .0016, M['black'], 6)
        # A medal on a ribbon.
        for side in (-1, 1):
            s.tube('medal ribbon', [tuple(head + (side * .030, -.030, -.040)), (cx + side * .016, y - .094, .112), (cx - .001, y - .101, .088)], .0042, M['satin'], 8)
        put(s, lambda: (s.lathe('medal', [(0, 0), (.0205, 0), (.0215, .0015), (.0215, .004), (.0190, .0052), (.0150, .0042), (0, .0042)], (0, 0, 0), M['coin'], 40), [s.tube('medal one', [(0, -.008, .0046), (0, .008, .0046), (-.004, .0045, .0046)], .0016, M['dark brass'], 6)]), TURN(math.pi / 2, 'X'), MOVE((cx - .001, y - .102, .068)))
        return
    house(s, lambda s_: plane(s_, 'wallpaper', far_wall(), 0, .3))
    rod = picture_rail(s)
    if SHAPE == 'upright':
        return

    def portrait(w, h):
        def make():
            s.box('painting', (-w / 2, -.0195, -h / 2), (w / 2, -.018, h / 2), plain('painting ground', srgb('#34493f'), .5, wear=.5, scale=9), 0)
            put(s, lambda: gnome(s, (0, 0, 0), 1), mathutils.Matrix.Diagonal((1, .32, 1, 1)), SIZE(h / .47), MOVE((.006, -.030, -h / 2 + .012)))
        return make
    if SHAPE == 'flat':
        gilded_frame(s, X1 - .155, 2.030, .165, .215, .035, portrait(.165, .215), rod)
        return
    gilded_frame(s, X1 - .215, 2.010, .205, .265, .035, portrait(.205, .265), rod)
    gilded_frame(s, X1 - .250, 1.235, .300, .205, -.030, lambda: team_photo(s, .300, .205))
    # The nail is there already.
    s.tube('nail', [(X1 - .225, 0, 1.690), (X1 - .225, -.022, 1.694)], .0030, M['tool steel'], 8)
    s.round('nail', (X1 - .225, -.022, 1.694), .0052, M['tool steel'], 12)


def far_wall():
    """The same paper, and the pale places where something will hang one day."""
    wall = wallpaper('#52677a')
    for x, z, w, h in [(X1 - .225, 1.590, .235, .165)] if SHAPE == '' else []:
        far = np.maximum(np.abs(wall.u - x) - w / 2, np.abs(wall.v - z) - h / 2)
        wall.rgb *= (1 + 1.15 * smooth(.003, -.003, far))[..., None]
        wall.over((.01, .01, .012), .50 * smooth(.007, .001, np.abs(far)))
    return wall


# ---------------------------------------------------------------- the street cage
def street_sky():
    """After work, before dark. Behind the roofs somebody is already being called to supper."""
    wide, high = X1 - X0, Z1 - Z0
    sky = Painting((X0 - .05, Z0 - .05), (X1 + .05, Z1 + .05), 600, srgb('#1b2748'), .9)
    v = (sky.v - Z0) / high
    for lo, hi, color in ((.78, .30, '#3b3566'), (.44, .12, '#6c4468'), (.26, .0, '#a3584f')):
        sky.over(srgb(color), smooth(lo, hi, v))
    cloud = fbm(sky.shape, (16, 5), 4)
    sky.over(srgb('#7d5072'), .26 * smooth(.54, .72, cloud) * smooth(.85, .35, v))
    rng = np.random.default_rng(19)
    for _ in range(26):
        x, z = rng.uniform(X0, X1), rng.uniform(Z0 + .55 * high, Z1)
        sky.over((.75, .82, 1), .42 * rng.random() * smooth(.0026, .0008, np.hypot(sky.u - x, sky.v - z)))
    # Two rows of houses, the far one paler.
    for depth, color, base, seed in ((0, '#33305a', .285, 3), (1, '#151d36', .170, 7)):
        rng, x = np.random.default_rng(seed), X0 - .2
        while x < X1 + .1:
            w, h = rng.uniform(.14, .30), Z0 + high * (base + rng.uniform(-.040, .055))
            body = (sky.u > x) & (sky.u < x + w) & (sky.v < h)
            roof = (np.abs(sky.u - x - w / 2) < (h + w * .24 - sky.v) / .48) & (sky.v >= h) if rng.random() < .55 else np.zeros_like(body)
            chimney = (np.abs(sky.u - x - w * .76) < .016) & (sky.v < h + w * .20) & (sky.v > h - .02)
            sky.rgb[body | roof | chimney] = srgb(color)
            if depth:
                for i in range(int(w / .062)):
                    for k in range(4):
                        if rng.random() < .20:
                            cx, cz = x + .035 + .062 * i, h - .050 - .082 * k
                            pane = smooth(.0012, -.0012, np.maximum(np.abs(sky.u - cx) - .011, np.abs(sky.v - cz) - .016))
                            sky.over(srgb(('#c98a45', '#b9773c', '#7d6a6c')[rng.integers(3)]), .44 * pane)
            x += w
    return sky


def chain_link(s, x0, x1, z0, z1, pitch, y, name='grey wire', thick=.0022):
    step = pitch / 2
    count = int((z1 - z0) / step)
    for i in range(math.ceil((x1 - x0) / step)):
        # Between two elbows a wire is straight; a point in the middle keeps the tube round.
        path = [(x0 + step * i + step * (abs(((k / 2 + i) % 2) - 1) * 1.06 - .03), y - .003 * math.cos(math.pi * (k / 2 + i)), z0 + step * k / 2) for k in range(2 * count + 1)]
        s.tube('mesh wire', path, thick, M[name], 6)


def cat(s, at, size=1.0):
    """Belongs to nobody, plays for everybody. Lies along x on a bar, his head on the left."""
    def make():
        way = np.array([(-.052, 0, .030), (-.010, 0, .036), (.040, 0, .034), (.078, 0, .024)])
        s.tube('cat', [tuple(p) for p in way], np.array([.026, .0325, .0330, .020]), M['ginger'], 26)
        for end, r in ((way[0], .026), (way[-1], .021)):
            s.round('cat', tuple(end), r, M['ginger'], 24)
        for k, x in enumerate((-.022, .002, .026, .050)):
            a = np.linspace(.25, math.pi - .25, 16)
            r = float(np.interp(x, (-.052, -.01, .04, .078), (.026, .0325, .0330, .020))) + .0006
            h = float(np.interp(x, (-.052, -.01, .04, .078), (.030, .036, .034, .024)))
            s.tube('cat stripe', [(x + .004 * math.sin(2 * t), -r * math.cos(t), h + r * math.sin(t)) for t in a], np.interp(np.linspace(0, 1, 16), (0, .5, 1), (.0008, .0036, .0008)), M['ginger dark'], 8)
        head = np.array((-.078, -.016, .050))
        blob(s, 'cat head', tuple(head), (.0315, .0280, .0270), M['ginger'])
        for side in (-1, 1):
            s.mesh('cat ear', [tuple(head + p) for p in ((side * .029, .002, .012), (side * .009, .004, .024), (side * .0265, .000, .046), (side * .019, .014, .018))], [(0, 1, 2), (1, 3, 2), (3, 0, 2), (0, 3, 1)], M['ginger'], 0)
            s.mesh('cat ear inside', [tuple(head + p) for p in ((side * .0262, -.0012, .0165), (side * .0125, -.0002, .0250), (side * .0250, -.0014, .0390))], [(0, 1, 2)], M['pink'], 0)
            blob(s, 'muzzle', tuple(head + (side * .0066, -.0250, -.0085)), (.0098, .0075, .0078), M['cloth'], 0, 20)
            # Almost asleep: two slits, one of them open a little.
            s.tube('cat eye', [tuple(head + (side * .0125 + .0062 * math.cos(t), -.0262 + .0012 * abs(math.cos(t)), .0035 - .0030 * math.sin(t))) for t in np.linspace(0, math.pi, 12)], .0013, M['black'], 6)
            for k in (-1, 0, 1):
                s.tube('whisker', [tuple(head + (side * .012, -.030, -.008 + .0022 * k)), tuple(head + (side * .042, -.030, -.007 + .0070 * k))], .00055, M['white'], 4)
            # Legs hang down on both sides of the bar.
        s.round('cat nose', tuple(head + (0, -.0318, -.0030)), .0036, M['pink'], 12)
        for x, long_ in ((-.046, .040), (-.030, .050), (.052, .036), (.068, .046)):
            s.tube('cat leg', [(x, -.022, .026), (x - .002, -.030, .008), (x - .003, -.030, -long_ + .010)], np.array([.0115, .0100, .0088]), M['ginger'], 14)
            blob(s, 'paw', (x - .004, -.032, -long_ + .006), (.0098, .0105, .0088), M['cloth'], 0, 18)
        t = np.linspace(0, 1, 40)
        s.tube('tail', [(.084 + .030 * math.sin(2.1 * q), -.012 * q, .026 + .010 * math.sin(3 * q) - .098 * q ** 1.5) for q in t], np.interp(t, (0, .8, 1), (.0098, .0088, .0050)), M['ginger'], 14)
        s.tube('tail tip', [(.084 + .030 * math.sin(2.1 * q), -.012 * q, .026 + .010 * math.sin(3 * q) - .098 * q ** 1.5) for q in np.linspace(.84, 1.03, 8)], np.linspace(.0094, .0035, 8), M['cloth'], 14)
    put(s, make, SIZE(size), MOVE(at))


def cage(s):
    """Steel, asphalt, evening. The mesh is only where nobody writes; the cat is the referee."""
    if SHAPE == 'foot':
        area(s, 'street lamp', (1.30, -.90, 1.30), (.3, .3), WARM, 24, (-.30, .70, -1.0))
        area(s, 'evening', (-.60, -3.2, 2.2), (2.6, 1.6), (.66, .72, 1.0), 46, (.2, 1, -.55))
        s.mesh('shadow wall', [(-4, 0, -1), (4, 0, -1), (4, 0, 2.4), (-4, 0, 2.4)], [(0, 1, 2, 3)], M['cream'], 0).is_shadow_catcher = True
        s.box('asphalt', (-4, -3, -.2), (4, 0, .004), M['asphalt'], 0)
        s.box('street line', (-4, -.50, .004), (4, -.455, .0052), M['chalk white'], 0)
        s.box('kerb', (-4, -.040, 0), (4, 0, .030), M['concrete'], .006)
        # Bags as a goalpost, a can nobody is allowed to kick away, the ball.
        blob(s, 'satchel', (-.95, -.22, .078), (.100, .055, .082), M['clubCloth'])
        s.box('satchel pocket', (-1.010, -.292, .024), (-.890, -.262, .088), M['clubCloth'], .012)
        s.tube('satchel strap', [(-.985, -.215, .150), (-.97, -.215, .186), (-.93, -.215, .186), (-.915, -.215, .150)], .0055, M['dark'], 10)
        s.lathe('can', [(0, 0), (.021, 0), (.0235, .004), (.0235, .070), (.020, .076), (0, .075)], (-.64, -.26, .005), M['tool steel'], 40)
        s.lathe('can band', [(.0238, .014), (.0240, .015), (.0240, .058), (.0238, .059)], (-.64, -.26, .005), M['clubGloss'], 40)
        s.ball('ball', (-.20, -.25, .083), .078, 1.2, 7)
        # The little steel goal, and who lives on it.
        x0, x1, h, y = .74, 1.34, .178, -.25
        for path in ([(x0, y, 0), (x0, y, h), (x1, y, h), (x1, y, 0)],):
            p = np.array(path)
            for a, b in zip(p, p[1:]):
                s.tube('steel goal', [tuple(a), tuple(b)], .0088, M['white'], 16)
            for c in p[1:3]:
                s.round('steel goal', tuple(c), .0088, M['white'], 16)
        for x in (x0, x1):
            s.tube('steel goal', [(x, y, h), (x, y + .10, .004)], .0055, M['white'], 12)
        for k in range(1, 15):
            x = x0 + (x1 - x0) * k / 15
            s.tube('goal chain', [(x, y, h), (x, y + .050, h * .46), (x, y + .098, .004)], .0015, M['grey wire'], 5)
        for q in (.25, .5, .75):
            s.tube('goal chain', [(x0, y + .10 * q, h * (1 - q)), (x1, y + .10 * q, h * (1 - q))], .0015, M['grey wire'], 5)
        cat(s, (1.035, y, h + .004), 1.0)
        return
    plane(s, 'sky', street_sky(), .30, glowing=1.0)
    k = {'': 1, 'flat': .80, 'upright': .62}[SHAPE]
    area(s, 'evening', ((X0 + X1) / 2, -3.2, 2.6), (2.6, 1.6), (.70, .76, 1.0), 42, (0, 1, -.35))
    post, y = X1 - {'': .345, 'flat': .215, 'upright': .052}[SHAPE], -.10
    bar = Z1 - .030 * k
    M['cage steel'] = plain('cage steel', srgb('#46566b'), .42, wear=.3, scale=12, coat=.15)
    s.tube('cage bar', [(X0 - .3, y, bar), (X1 + .3, y, bar)], .017 * k, M['cage steel'], 20)
    for x in (X0 + .016 * k, post):
        s.tube('cage post', [(x, y, 0), (x, y, bar)], .017 * k, M['cage steel'], 20)
        for z in (bar - .026 * k, bar - .48, bar - .96):
            s.tube('cage clamp', [(x, y, z - .012), (x, y, z + .012)], .0225 * k, M['cage steel'], 20)
    chain_link(s, post, X1 + .10, .2, bar, .066 * k, y)
    if SHAPE == 'upright':
        return
    # The lamp of the street, and the shoes that hang on every cable of the world.
    lx = X1 - .085 * k
    s.tube('street lamp', [(lx + .10 * k, .10, 0), (lx + .10 * k, .10, 1.84), (lx + .075 * k, .09, 1.905), (lx, .06, 1.925)], .0115, M['cage steel'], 16)
    put(s, lambda: (s.lathe('lamp hood', [(.016, .034), (.030, .028), (.062, .004), (.064, 0), (.058, .002)], (0, 0, 0), M['cage steel'], 40), s.lathe('lamp light', [(0, -.010), (.030, -.008), (.050, .003)], (0, 0, 0), M['lampGlass'], 30)), SIZE(k), MOVE((lx, .05, 1.900)))
    area(s, 'street lamp', (lx, -.05, 1.86), (.10, .10), WARM, 5.5, (-.1, -.05, -1))
    if SHAPE == 'flat':
        boots_by_the_laces(s, (post + .100, -.155, bar + .018), 'red')
        return
    boots_by_the_laces(s, (post + .105, -.160, bar - .010), 'red')
    # A little card of the caretaker: somebody has drawn a ball over it.
    sheet_of(s, 'sign', [(post + .060, 1.215), (post + .275, 1.215), (post + .275, 1.345), (post + .060, 1.345)], .005, M['cream'], .004, y - .010)
    round_tube(s, 'forbidden', (post + .1675, y - .0165, 1.280), .046, .0052, M['red'])
    s.ball('drawn ball', (post + .1675, y - .012, 1.280), .026, .4, 5)
    s.tube('forbidden', [(post + .1675 - .032, y - .0420, 1.312), (post + .1675 + .032, y - .0420, 1.248)], .0048, M['red'], 8)


# ---------------------------------------------------------------- the training pitch
def lawn(evening_):
    """Grass from above: broad bands of the mower, no blade louder than a word."""
    top = Painting((X0 - .05, Z0 - .05), (X1 + .05, Z1 + .05), 600, srgb('#3a6840' if not evening_ else '#2a5547'), .9)
    fine, tuft, broad = fbm(top.shape, (330, 260), 3), fbm(top.shape, (70, 60), 3), fbm(top.shape, (5, 6), 3)
    band = smooth(-.10, .10, np.sin((top.u * .94 + top.v * .34) / .46 * math.pi))
    top.rgb *= ((.80 + .30 * band) * (.72 + .34 * fine + .26 * tuft) * (.86 + .28 * broad))[..., None]
    top.over(srgb('#6f8a3c'), .16 * smooth(.55, .75, tuft), None)
    top.h = .0024 * fine + .003 * tuft
    return top


def turf_blades(s, x0, x1, z0, z1, count, size, seed=5, tones=(.0, .5)):
    """Blades seen from above: short strokes that lean with the mower."""
    rng = np.random.default_rng(seed)
    x, z = rng.uniform(x0, x1, count), rng.uniform(z0, z1, count)
    band = np.sign(np.sin((x * .94 + z * .34) / .46 * math.pi))
    a = np.pi / 2 + band * .5 + rng.normal(0, .75, count)
    h = size * rng.uniform(.5, 1.1, count)
    d, side = np.stack([np.cos(a), np.full(count, -.75), np.sin(a)], 1), np.stack([-np.sin(a), np.zeros(count), np.cos(a)], 1) * .0017
    foot = np.stack([x, np.zeros(count), z], 1)
    verts = np.stack([foot - side, foot + side, foot + d * h[:, None]], 1).reshape(-1, 3)
    data = bpy.data.meshes.new('blades')
    data.from_pydata(verts, [], np.arange(count * 3).reshape(-1, 3).tolist())
    data.materials.append(M['blade'])
    low, top = tones
    t = low + (top - low) * np.stack([rng.random(count) * .4, rng.random(count) * .4, .3 + .7 * rng.random(count)], 1) * (.85 + .15 * band)[:, None]
    data.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', t.ravel().astype(np.float32))
    s.collection.objects.link(bpy.data.objects.new('blades', data))


def chalk_line(s, way, wide, seed=3):
    """A line of chalk on grass: it lies on the tips, so its edge is never straight."""
    rng = np.random.default_rng(seed)
    p = np.asarray(way, float)
    length = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    t = np.linspace(0, length[-1], int(length[-1] / .004))
    p = np.stack([np.interp(t, length, p[:, k]) for k in (0, 1)], 1)
    ahead = np.gradient(p, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1)[:, None]
    n = np.stack([-ahead[:, 1], ahead[:, 0]], 1)
    count = int(length[-1] * wide * 190000)
    i, q = rng.integers(0, len(p), count), rng.uniform(-1, 1, count)
    keep = rng.random(count) < np.interp(np.abs(q), (0, .80, 1), (1, 1, .25))
    i, q = i[keep], q[keep]
    c = p[i] + n[i] * (q * wide / 2)[:, None]
    a, h = rng.uniform(0, math.tau, len(c)), rng.uniform(.006, .013, len(c))
    up = -rng.uniform(.003, .010, len(c))
    d, e = np.stack([np.cos(a) * h, np.zeros(len(c)), np.sin(a) * h], 1), np.stack([-np.sin(a), np.zeros(len(c)), np.cos(a)], 1) * .0021
    foot = np.stack([c[:, 0], up, c[:, 1]], 1)
    verts = np.stack([foot - e, foot + e, foot + d + (0, -.003, 0)], 1).reshape(-1, 3)
    s.mesh('chalk', verts, np.arange(len(verts)).reshape(-1, 3).tolist(), M['line'], 0)
    return p


def pitch_light(s, evening_):
    mid, z, wide = (X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0
    if evening_:
        # Two masts, and everything has two shadows.
        for towards, power in (((-.95, -.62, .50), 1.60), ((.80, -.62, .62), 1.10)):
            sun('mast', towards, (.80, .91, 1.0), power, .9)
        area(s, 'dusk', (mid, -3, z + .6), (3, 2), (.50, .58, 1.0), 34 * max(.5, wide / 2.77), (0, 1, -.2))
    else:
        sun('morning sun', (-1.05, -.60, .62), (1.0, .82, .56), 3.0, 1.0)
        area(s, 'morning sky', (mid, -3, z + .6), (3, 2), (.78, .90, 1.0), 74 * max(.5, wide / 2.77), (0, 1, -.2))


def mole(s, x, z, size=1.0):
    """The only linesman who works from below. He saw that, and it was offside."""
    def make():
        rng = np.random.default_rng(21)
        a = np.linspace(0, math.tau, 90, endpoint=False)
        wob = .006 * np.sin(3 * a + 1) + .004 * np.sin(7 * a) + .003 * np.sin(13 * a + 2)
        s.grid('mole hill', [[((r + w * k) * math.cos(t), (r + w * k) * math.sin(t), h + .004 * math.sin(9 * t + 40 * r)) for t, w in zip(a, wob)] for r, h, k in ((.112, 0, 1), (.100, .012, 1), (.082, .030, .8), (.064, .040, .6), (.052, .036, .4), (.044, .020, .2), (.001, .006, 0))], M['soil'], close_v=True, angle=180)
        for _ in range(190):
            t, r = rng.uniform(0, math.tau), rng.uniform(.050, .135)
            q = rng.uniform(.003, .0098) * (1.0 if r < .105 else .6)
            h = float(np.interp(r, (.05, .064, .082, .1, .112, .14), (.036, .040, .030, .012, .002, 0)))
            s.round('crumb of soil', (r * math.cos(t), r * math.sin(t), h + q * .3), q, M['soil'], 7)
        s.round('mole', (0, .002, .040), .039, M['mole'], 36)
        blob(s, 'mole face', (0, -.014, .066), (.029, .031, .024), M['mole'])
        blob(s, 'snout', (0, -.036, .080), (.0125, .0185, .0115), M['pink'])
        s.round('mole nose', (0, -.0530, .0850), .0076, M['grip'], 18)
        for side in (-1, 1):
            # Round glasses, as thick as his evidence.
            round_tube(s, 'glasses', (side * .0125, -.010, .0915), .0108, .0019, M['black'], 'z')
            s.round('eye white', (side * .0125, -.010, .0850), .0078, M['white'], 18)
            s.round('eye', (side * .0125 + .0016, -.0128, .0918), .0031, M['black'], 12)
            for k in (-1, 0, 1):
                s.tube('whisker', [(side * .010, -.040, .086), (side * .034, -.043 + .006 * k, .086)], .0006, M['white'], 4)
        s.tube('glasses', [(-.003, -.011, .0925), (.003, -.011, .0925)], .0016, M['black'], 6)
        for side in (-1, 1):
            hand = np.array((side * .050, -.016, .052))
            blob(s, 'mole hand', tuple(hand), (.0165, .0150, .0080), M['pink'], 0, 22)
            for k in range(4):
                t = math.radians(-90 + side * (-32 + 24 * k))
                s.tube('claw', [tuple(hand + (.011 * math.cos(t), .011 * math.sin(t), .002)), tuple(hand + (.0245 * math.cos(t), .0245 * math.sin(t), .001))], np.array([.0038, .0016]), M['cloth'], 8)
        for k, (name, r) in enumerate((('clubCloth', 0), ('cloth', 0))):
            # Straight over the forehead, as the strict ones wear it.
            s.tube('sweat band', [(.0415 * math.cos(a), .0125 + .0075 * k, .040 + (.0440 - .0030 * k) * math.sin(a)) for a in np.linspace(.15, math.pi - .15, 30)], .0044, M[name], 10)
        # His flag: two fields, and it is up.
        a_, b_ = np.array((.052, -.014, .060)), np.array((.150, .066, .140))
        s.tube('flag pole', [tuple(a_ - (b_ - a_) * .22), tuple(b_)], .0034, M['head wood'], 10)
        u_, v_ = (b_ - a_) / np.linalg.norm(b_ - a_), np.array((.64, -.76, 0))
        for i in range(2):
            for j in range(2):
                s.grid('flag', [[tuple(b_ - u_ * .060 * ((i + p) / 2) + v_ * .066 * ((j + q) / 2) + np.array((0, 0, .007 * math.sin(5 * (j + q) + 2 * (i + p))))) for q in np.linspace(0, 1, 8)] for p in np.linspace(0, 1, 6)], M['clubCloth' if (i + j) % 2 else 'yellow'], angle=180)
    lay(s, x, z, make, 0, size)


def dish_cone(s, x, z, name, size=1.0):
    lay(s, x, z, lambda: s.lathe('dish', [(.052, 0), (.054, .003), (.024, .026), (.019, .027), (.017, .023)], (0, 0, 0), M[name], 50), 0, size)


def daisy(s, x, z, size=1.0):
    def make():
        for k in range(11):
            t = k / 11 * math.tau
            blob(s, 'petal', (.0085 * math.cos(t), .0085 * math.sin(t), .012), (.0060 * abs(math.cos(t)) + .0024, .0060 * abs(math.sin(t)) + .0024, .0010), M['white'], 0, 10)
        s.round('daisy', (0, 0, .012), .0040, M['yolk'], 12)
    lay(s, x, z, make, 0, size)


def pitch(s):
    """The training pitch from above, in the morning and under the masts. The touchline runs on the right, and in the foot it makes way."""
    evening_ = ROOM.endswith('evening')
    M['blade'] = blade_of(evening_)
    pitch_light(s, evening_)
    k = {'': 1, 'flat': .8, 'upright': .66, 'foot': 1}[SHAPE]
    if SHAPE == 'foot':
        # No catcher: the grass of the foot ends in its own blades on the grass of the picture.
        s.box('ground', (X0 - .1, -.001, -.06), (X1 + .1, .004, .182), M['under grass'], 0)
        turf_blades(s, X0 - .05, X1 + .05, -.03, .186, 90000, .028, 11, (.0, .50))
        for i, (lo, hi, n) in enumerate(((.176, .194, 7000),)):
            turf_blades(s, X0 - .05, X1 + .05, lo, hi, n, .028, 20 + i, (.05, .50))
        cx, cz = 1.000, .150
        # The man with the chalk cart came to the hill, thought about it, and went round.
        far = np.linspace(X0 - .1, X1 + .1, 300)
        bulge = np.exp(-((far - cx) / .125) ** 4)
        chalk_line(s, [(x, .212 + .088 * b) for x, b in zip(far, bulge)], .044)
        mole(s, cx, cz, 1.0)
        dish_cone(s, X0 + .17, .100, 'orange')
        dish_cone(s, X0 + .33, .112, 'yellow')
        dish_cone(s, X0 + .49, .098, 'orange')
        put(s, lambda: s.ball('ball', (0, 0, 0), .070, 1.0, 7), MOVE((X0 + .86, -.060, .112)))
        lay(s, X0 + 1.22, .085, lambda: put(s, lambda: bottle(s, (0, 0, 0), size=.80), TURN(math.pi / 2, 'Y'), TURN(.5, 'Z'), MOVE((-.08, -.04, .030))))
        for x, z in ((.33, .060), (.38, .092), (1.30, .050), (-.55, .040)):
            daisy(s, x, z, 1.1)
        return
    plane(s, 'lawn', lawn(evening_), 0, .1)
    area_ = (X1 - X0) * (Z1 - Z0)
    turf_blades(s, X0 - .03, X1 + .03, Z0 - .03, Z1 + .03, int(95000 * area_ / 4.98 / k ** 2), .019 * k, 5, (.0, .34))
    line_x = X1 - {'': .165, 'flat': .110, 'upright': .012}[SHAPE]
    chalk_line(s, [(line_x, Z0 - .05), (line_x + .004, (Z0 + Z1) / 2), (line_x, Z1 + .05)], .058 * k)
    if SHAPE == 'upright':
        return
    right = (line_x + .029 * k + X1) / 2
    daisy(s, right + .010, Z1 - .40, 1.5 * k)
    daisy(s, right - .022, Z1 - .46, 1.2 * k)
    dish_cone(s, right - .002, Z1 - .17, 'orange', .86 * k)
    if SHAPE == '':
        dish_cone(s, right + .004, Z1 - .76, 'yellow', .86)
        dish_cone(s, right - .004, Z1 - 1.36, 'orange', .86)
        daisy(s, right + .020, Z1 - 1.06, 1.4)


def blade_of(evening_):
    g = Nodes('blade')
    tone_ = g.add('Attribute', attribute_name='tone').outputs['Fac']
    low, high = ('#23492f', '#96b455') if not evening_ else ('#1c4034', '#6fa06a')
    color = g.add('Mix', {0: tone_, 6: rgba(srgb(low)), 7: rgba(srgb(high))}, data_type='RGBA').outputs[2]
    M['under grass'] = plain('under grass', srgb('#2b5436' if not evening_ else '#193829'), .95, wear=.3, scale=40)
    return g.finish(g.add('BsdfPrincipled', {'Base Color': color, 'Roughness': .8, 'Specular IOR Level': .05}).outputs[0])


# ---------------------------------------------------------------- the tailor
def suiting():
    """A length of wool on the rail: herringbone, and a chalk stripe one can hardly see. Writing on it is the tailor's own way."""
    wall = Painting((X0 - .1, .2), (X1 + .1, 2.42), 700, [v * DEEPER * 1.05 for v in srgb('#545d68')], .95)
    u, v = wall.u, wall.v
    band = .030
    zig = np.abs(((u / band) % 2) - 1) * band
    weave = np.sin((v + zig) * math.tau / .0092)
    wall.rgb *= (.93 + .055 * weave + .16 * (fbm(wall.shape, (4, 5)) - .5) + .10 * (fbm(wall.shape, (200, 230), 2) - .5))[..., None]
    wall.h = .0005 * weave
    stripe = np.abs(((u / .120) % 1) - .5) * .120
    wall.over(srgb('#c3c4c2'), .24 * smooth(.0016, .0005, stripe) * (.5 + .5 * fbm(wall.shape, (260, 8), 2)))
    return wall


def cloth_wall(s):
    """The painting hangs in quiet folds from the rail."""
    wall = suiting()
    stuff = painted('suiting', wall, (0, 2), .1)
    us, vs = np.linspace(X0 - .1, X1 + .1, 340), np.linspace(.2, 2.41, 40)
    deep = lambda u, v: -.010 - .0075 * (1 + math.sin(u * 9.5 + .7 * math.sin(v * 1.6))) - .0035 * (1 + math.sin(u * 23 + 1.3 * v))
    s.grid('length of cloth', [[(u, deep(u, v), v) for u in us] for v in vs], stuff, angle=180)


def tape_measure(s, path, wide, name='measuring tape'):
    """A yellow band with its marks; `path` runs along it, and it shows its face to the viewer."""
    p = np.asarray(path, float)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, length[-1], max(20, int(length[-1] / .006)))
    p = np.stack([np.interp(t, length, p[:, k]) for k in range(3)], 1)
    for _ in range(6):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    ahead = np.gradient(p, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1)[:, None]
    n = np.cross(ahead, (0, -1, 0))
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
    s.grid('tape measure', [[tuple(a + b * w * wide / 2) for w in (-1, 1)] for a, b in zip(p, n)], M[name], angle=180)
    step = .010
    for k in range(1, int(length[-1] / step)):
        i = int(np.interp(k * step, t, range(len(t))))
        long_ = .78 if k % 10 == 0 else .50 if k % 5 == 0 else .28
        a, b, d = p[i] + (0, -.0007, 0), n[i], ahead[i]
        w = .0011 if k % 10 == 0 else .0006
        s.mesh('mark', [tuple(a + b * wide / 2 - d * w), tuple(a + b * wide / 2 + d * w), tuple(a + b * wide * (.5 - long_) + d * w), tuple(a + b * wide * (.5 - long_) - d * w)], [(0, 1, 2, 3)], M['dark'], 0)


def cloth_roll(s, x0, x1, z, r, name, y=-.13, core=True):
    """A bolt of cloth on its side; the end shows how often it has been round."""
    s.tube('bolt', [(x0, y, z), (x1, y, z)], r, M[name], 40)
    s.grid('bolt end', [[(x0 - .0006, y + q * r * math.cos(a), z + q * r * math.sin(a)) for a in np.linspace(0, math.tau, 40)] for q in (1, .01)], M[name], angle=180)
    # The loose edge hangs down a little.
    s.grid('bolt tongue', [[(x0 + (x1 - x0) * u, y - r - .001 - .004 * math.sin(5 * u) * v, z - (.030 + .006 * math.sin(7 * u + z * 30)) * v) for u in np.linspace(0, 1, 30)] for v in np.linspace(0, 1, 8)], M[name], angle=180)


def spool(s, x, y, z, name, size=1.0):
    s.lathe('spool', [(0, 0), (.019 * size, 0), (.019 * size, .005 * size), (.011 * size, .009 * size), (.011 * size, .042 * size), (.019 * size, .046 * size), (.019 * size, .051 * size), (0, .051 * size)], (x, y, z), M['head wood'], 30)
    s.lathe('thread', [(.0155 * size + .0006 * size * (i % 2), (.0095 + .032 * i / 24) * size) for i in range(25)], (x, y, z), M[name], 30)


def head_block(s, at, size=1.0):
    """He has worn every cap since 1950 and never complained about one. The moustache was a customer's."""
    def make():
        s.lathe('block foot', [(0, 0), (.050, 0), (.052, .005), (.048, .012), (.018, .016), (.014, .030), (.016, .038)], (0, 0, 0), M['walnut'], 50)
        blob(s, 'block head', (0, 0, .118), (.056, .062, .078), M['head wood'], 0, 50)
        blob(s, 'block chin', (0, -.010, .074), (.038, .042, .034), M['head wood'], 0, 40)
        blob(s, 'block nose', (0, -.064, .112), (.0115, .0160, .0175), M['head wood'], 0, 24)
        for side in (-1, 1):
            blob(s, 'block ear', (side * .056, .002, .112), (.0085, .012, .017), M['head wood'], 0, 20)
            s.round('block eye', (side * .0215, -.0535, .131), .0062, M['black'], 18)
            s.tube('block brow', [(side * (.012 + .022 * q), -.0560 + .010 * q * q, .1475 + .006 * math.sin(math.pi * q)) for q in np.linspace(0, 1, 10)], np.interp(np.linspace(0, 1, 10), (0, .4, 1), (.0022, .0044, .0012)), M['moustache'], 8)
            q = np.linspace(0, 1, 26)
            s.tube('moustache', [(side * (.002 + .047 * t), -.0685 + .020 * t * t, .0935 - .0075 * math.sin(math.pi * t * .9) + .0200 * t ** 3) for t in q], np.interp(q, (0, .22, .6, 1), (.0060, .0086, .0052, .0010)), M['moustache'], 12)
        s.tube('pencil', [(.0600, .034, .123), (.0640, -.040, .135)], .0036, M['yellow'], 6)
        s.tube('pencil tip', [(.0640, -.040, .135), (.0646, -.052, .1370)], np.array([.0036, .0005]), M['crumb'], 6)
        # His tape round the neck, as with every tailor.
        for side in (-1, 1):
            tape_measure(s, [(side * .020, .020, .052), (side * .036, -.016, .048), (side * .044, -.050, .030), (side * .048, -.066, .004 if side > 0 else .010)], .014)
        s.lathe('block cap', [(.0575, .156), (.0580, .160), (.0520, .186), (.030, .203), (0, .207)], (0, 0, 0), M['clubCloth'], 44, 1.08)
        s.grid('block peak', [[(.050 * u * (1 - .18 * v), -.040 * math.sqrt(max(0, 1 - .62 * u * u)) - .034 * v * math.sqrt(max(0, 1 - u * u)) - .012, .160 - .012 * v - .006 * u * u) for u in np.linspace(-1, 1, 21)] for v in np.linspace(0, 1, 8)], M['clubCloth'], angle=180)
        s.round('block button', (0, 0, .208), .0058, M['cloth'], 14)
    put(s, make, SIZE(size), TURN(-.30, 'Z'), MOVE(at))


def scissors(s, x, y, z, turn, size=1.0):
    def make():
        for side in (-1, 1):
            s.mesh('blade', [(side * .004, .004, .004), (side * .0115, .0, .004), (side * .0045, -.104, .004), (side * .0015, -.108, .004)], [(0, 1, 2, 3)], M['tool steel'], 0)
            round_tube(s, 'scissors grip', (side * .020, .050, .005), .0165, .0042, M['dark'], 'z')
            s.tube('scissors arm', [(side * .006, .0, .005), (side * .010, .020, .005), (side * .014, .036, .005)], .0044, M['dark'], 10)
        s.round('screw', (0, 0, .007), .0042, M['dark brass'], 14)
    put(s, make, SIZE(size), TURN(turn, 'Z'), MOVE((x, y, z)))


def tailor(s):
    """Where new men are made to measure. The wall is a length of cloth, the tape hangs along its rail; the cutting table is the foot."""
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.44
        s.box('cutting table', (-4, front, top - .040), (4, 0, top), M['wood'], .006)
        s.box('table front', (-4, front + .03, 0), (4, front + .06, top - .040), M['dark wood'], 0)
        # The edge of the table is a ruler, naturally.
        s.box('ruler', (-4, front - .004, top - .024), (4, front + .002, top - .004), M['measuring tape'], .001)
        for k in range(int(3.0 / .02)):
            x = -1.3 + .02 * k
            s.box('ruler mark', (x - .0008, front - .0052, top - (.016 if k % 5 == 0 else .011)), (x + .0008, front - .003, top - .004), M['dark'], 0)
        y = front + .20
        for k, (name, w, turn) in enumerate((('clubCloth', .130, .02), ('cloth', .125, -.03), ('tweed', .128, .03), ('clubCloth', .118, 0))):
            s.box('folded cloth', (-.93 - w, y - .085, top + .030 * k), (-.93 + w, y + .085, top + .030 * k + .028), M[name], .011, turn=turn)
        for x, name, size in ((-.66, 'clubCloth', 1.05), (-.605, 'thread red', .9), (-.55, 'thread gold', 1.0)):
            spool(s, x, y + .02 * (size > 1), top, name, size * 1.15)
        scissors(s, -.36, y - .01, top, 1.15, 1.25)
        # Pins in a cushion that is a tomato, as it has to be.
        blob(s, 'pin cushion', (-.10, y, top + .028), (.045, .042, .030), M['tomato'])
        rng = np.random.default_rng(3)
        for _ in range(17):
            a, r = rng.uniform(0, math.tau), rng.uniform(.004, .034)
            at = np.array((-.10 + r * math.cos(a), y + r * math.sin(a), top + .028 + .030 * math.sqrt(max(0, 1 - (r / .044) ** 2))))
            out = np.array((math.cos(a) * r * 9, math.sin(a) * r * 9, 1))
            out /= np.linalg.norm(out)
            s.tube('pin', [tuple(at - out * .004), tuple(at + out * .020)], .0008, M['needle'], 5)
            s.round('pin head', tuple(at + out * .021), .0035, M[('white', 'yellow', 'clubGloss', 'blue')[rng.integers(4)]], 12)
        s.grid('tailor chalk', [[(.13 + .024 * u, y - .03 + .018 * v * (1 - .3 * u * u), top + .0045) for u in np.linspace(-1, 1, 9)] for v in np.linspace(-1, 1, 5)], M['chalk white'], angle=180)
        cloth_roll(s, .33, .62, top + .046, .044, 'clubCloth', y + .03)
        head_block(s, (1.035, y + .01, top), 1.02)
        return
    house(s, cloth_wall)
    k = {'': 1, 'flat': .8, 'upright': .72}[SHAPE]
    z = Z1 - .036 * k
    s.tube('cloth rail', [(X0 - .5, -.058, z), (X1 + .5, -.058, z)], .0115 * k, M['dark brass'], 16)
    step = .24 * k
    for x in np.arange(math.ceil((X0 - .1) / step) * step, X1 + .1, step):
        round_tube(s, 'rail ring', (x, -.058, z - .004 * k), .0185 * k, .0030 * k, M['dark brass'])
        s.box('rail clip', (x - .007 * k, -.064, z - .046 * k), (x + .007 * k, -.046, z - .020 * k), M['dark brass'], .002)
    # The tape lies over the rail in long bows.
    bows = {'': 5, 'flat': 4, 'upright': 2}[SHAPE]
    ends = np.linspace(X0 + .05, X1 - (.44 if SHAPE == '' else .27 if SHAPE == 'flat' else .06), bows + 1)
    path = [(ends[0] - .012, -.080, z - .085 * k), (ends[0], -.078, z + .010 * k)]
    for a, b in zip(ends, ends[1:]):
        path += [(a + (b - a) * q, -.080, z + .012 * k - .062 * k * 4 * q * (1 - q)) for q in np.linspace(.06, .94, 20)]
    path += [(ends[-1], -.078, z + .010 * k), (ends[-1] + .012, -.080, z - .11 * k)]
    tape_measure(s, path, .019 * k)
    if SHAPE == 'upright':
        return
    if SHAPE == 'flat':
        place = (X1 - .135, -.085, 2.235)
        hanging_shirt(s, place, .52, shirt_cloth('pinned shirt', None, srgb('#ece7da'), place, .52), M['cloth'])
        hanger(s, place, .52)
        s.tube('shirt hook', [(place[0] + .010, -.085, place[2] + .036), (place[0] + .006, -.060, z)], .0022, M['tool steel'], 8)
        return
    place, q_ = (X1 - .222, -.090, 2.205), .58 / .70
    hanging_shirt(s, place, .58, shirt_cloth('pinned shirt', None, srgb('#ece7da'), place, .58), M['cloth'])
    hanger(s, place, .58)
    # Still pinned at the hem, and the tailor's tacking thread runs down the side.
    for i in range(8):
        s.tube('tacking', [(place[0] + q_ * (-.100 + .002 * math.sin(i)), -.139, place[2] - q_ * (.175 + .036 * i)), (place[0] - q_ * .101, -.140, place[2] - q_ * (.193 + .036 * i))], .0016, M['thread red'], 6)
    for i, q in enumerate((-.11, -.04, .03, .10)):
        s.tube('pin', [(place[0] + q_ * q - .012, -.145, place[2] - q_ * .452), (place[0] + q_ * q + .012, -.145, place[2] - q_ * .446)], .0010, M['needle'], 6)
        s.round('pin head', (place[0] + q_ * q - .013, -.146, place[2] - q_ * .4525), .0042, M[('yellow', 'red', 'yellow', 'blue')[i]], 12)
    # Bolts on two brackets.
    for zz, r, name in ((1.475, .048, 'clubCloth'), (1.335, .042, 'tweed'), (1.205, .046, 'cloth'), (1.075, .040, 'clubCloth')):
        cloth_roll(s, X1 - .385, X1 + .05, zz, r, name, -.105)
    for x in (X1 - .345,):
        s.box('bolt board', (x - .016, -.060, .99), (x + .016, -.012, 1.56), M['walnut'], .005)
        for zz, r in ((1.475, .048), (1.335, .042), (1.205, .046), (1.075, .040)):
            s.tube('bolt arm', [(x, -.050, zz - r - .012), (x, -.150, zz - r - .012), (x, -.168, zz - r + .006)], .0070, M['dark brass'], 10)


# ---------------------------------------------------------------- the boot room
def shoe_box(s, x, y, z, w, d, h, body, lid, tilt=0.0, label=True):
    """Box and lid; on the front a label, and nobody can read it from here."""
    def make():
        s.box('shoe box', (-w / 2, -d / 2, 0), (w / 2, d / 2, h - .006), M[body], .002)
        s.box('shoe lid', (-w / 2 - .004, -d / 2 - .004, h - .034), (w / 2 + .004, d / 2 + .004, h), M[lid], .003)
        if label:
            s.box('label', (w / 2 - .075, -d / 2 - .0012, .014), (w / 2 - .016, -d / 2, h - .046), M['white'], .0004)
            s.box('label line', (w / 2 - .069, -d / 2 - .0018, .020), (w / 2 - .040, -d / 2 - .001, .027), M['dark'], 0)
    put(s, make, TURN(tilt, 'Z'), MOVE((x, y, z)))


def lodger(s, at, w=.235, d=.15, h=.105):
    """Size nine, air holes, and two eyes that were not on the delivery note."""
    def make():
        s.box('shoe box', (-w / 2, -d / 2, 0), (w / 2, d / 2, h), M['kraft'], .002)
        s.box('inside', (-w / 2 + .006, -d / 2 + .003, h - .002), (w / 2 - .006, d / 2 - .006, h + .0006), M['black'], 0)
        for i, (u, v) in enumerate(((-.082, .070), (-.060, .078), (-.040, .066), (-.070, .050), (-.048, .046))):
            put(s, lambda: s.lathe('air hole', [(0, 0), (.0068 + .0012 * (i % 2), 0)], (0, 0, 0), M['black'], 20), TURN(math.pi / 2, 'X'), MOVE((u, -d / 2 - .0009, v)))
        s.box('label', (.030, -d / 2 - .0012, .018), (.095, -d / 2, .060), M['white'], .0004)
        for k, long_ in enumerate((.034, .050, .042)):
            s.box('label line', (.036, -d / 2 - .0018, .047 - .011 * k), (.036 + long_, -d / 2 - .001, .051 - .011 * k), M['dark'], 0)
        # Who looks out under the lid: a head without a name, eyes as big as buttons, four toes on the edge.
        blob(s, 'lodger', (-.012, .006, h + .008), (.070, .050, .036), M['mole'])
        for side in (-1, 1):
            s.round('eye white', (-.012 + side * .0250, -.036, h + .020), .0185, M['white'], 30)
            s.round('eye', (-.012 + side * .0250 - .0050, -.0505, h + .0190), .0092, M['black'], 20)
            s.round('glint', (-.012 + side * .0250 - .0085, -.0592, h + .0230), .0022, M['lampGlass'], 8)
            for k in range(3):
                blob(s, 'toe', (-.012 + side * .066 + (k - 1) * .0100, -d / 2 + .002, h + .002), (.0054, .0090, .0074), M['mole'], 0, 14)
    put(s, make, TURN(.16, 'Z'), MOVE(at))
    lid = lambda: (s.box('shoe lid', (-w / 2 - .004, -d / 2 - .004, 0), (w / 2 + .004, d / 2 + .004, .004), M['clubGloss'], .001), s.box('lid rim', (-w / 2 - .004, -d / 2 - .004, -.026), (w / 2 + .004, -d / 2, .002), M['clubGloss'], .001),
                   s.box('lid rim', (-w / 2 - .004, -d / 2, -.026), (-w / 2, d / 2, .002), M['clubGloss'], .001), s.box('lid rim', (w / 2, -d / 2, -.026), (w / 2 + .004, d / 2, .002), M['clubGloss'], .001))
    put(s, lid, TURN(-.24, 'X'), TURN(.05, 'Y'), TURN(.16, 'Z'), MOVE((at[0], at[1] - .004, at[2] + h + .060)))


def muddy_boot(s, x, y, z, turn, name, size=1.0, mud=True):
    def make():
        boot(s, (0, 0, 0), 0, M[name])
        if mud:
            rng = np.random.default_rng(int(abs(x) * 1000))
            for _ in range(26):
                v = rng.uniform(-.13, .13)
                side = rng.choice((-1, 1))
                half = .050 * max(.1, 1 - abs(v / .14) ** 3.2) ** .5
                blob(s, 'mud', (side * half * rng.uniform(.85, 1.02), v, rng.uniform(.004, .030)), (rng.uniform(.004, .010), rng.uniform(.004, .014), rng.uniform(.003, .009)), M['mud'], 0, 10)
    put(s, make, SIZE(size), TURN(turn, 'Z'), MOVE((x, y, z)))


def boots(s):
    """Lying boards in olive, the shelf of the kit man on the right: every controller is a box. One box is inhabited."""
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.44
        for i in range(4):
            s.box('rack', (-4, front + .102 * i, top - .024), (4, front + .102 * i + .082, top), M['wood'], .007)
        for x in np.arange(-3.0, 3.1, .80):
            s.box('rack foot', (x - .022, front + .03, 0), (x + .022, front + .30, top - .024), M['dark wood'], .004)
        y = front + .19
        for x, name, turn, size in ((-1.01, 'red', 1.05, .92), (-.86, 'red', 1.25, .92), (-.60, 'clubGloss', 1.10, .92), (-.47, 'clubGloss', .95, .92)):
            muddy_boot(s, x, y + .03 * math.sin(x * 9), top, turn, name, size)
        # Brush and polish, and a tin that nobody has closed since the cup final.
        s.box('brush', (-.24, y - .070, top + .024), (-.08, y - .022, top + .046), M['head wood'], .010, turn=.12)
        rng = np.random.default_rng(4)
        for _ in range(260):
            px, py = rng.uniform(-.228, -.092), rng.uniform(-.064, -.028)
            s.tube('bristle', [(px, y + py, top + .026), (px + rng.uniform(-.004, .004), y + py + rng.uniform(-.004, .004), top + .001)], .0016, M['moustache'], 4)
        s.lathe('polish', [(0, .016), (.034, .016), (.036, .020), (.038, .020), (.038, .002), (.036, 0), (0, 0)], (.10, y, top), M['dark brass'], 44)
        s.lathe('polish wax', [(0, .0165), (.0345, .0165)], (.10, y, top), M['grip'], 40)
        put(s, lambda: s.lathe('polish lid', [(0, .014), (.037, .014), (.0395, .011), (.0395, 0)], (0, 0, 0), M['clubGloss'], 44), TURN(.95, 'Y'), MOVE((.172, y + .010, top + .036)))
        shoe_box(s, .55, y + .02, top, .270, .165, .098, 'box grey', 'awning', -.08)
        shoe_box(s, .56, y + .025, top + .098, .240, .150, .084, 'clubGloss', 'clubGloss', .06)
        lodger(s, (1.030, y, top))
        return
    house(s, boarding(('#697044', '#626940', '#6d7348', '#5f663d'), .118, upright=False, seed=5, groove=.005))
    # A rail for laces along the top: lost pairs look for each other here.
    k = {'': 1, 'flat': .8, 'upright': .72}[SHAPE]
    z = Z1 - .034 * k
    s.box('lace rail', (X0 - .5, -.024, z - .020 * k), (X1 + .5, -.016, z + .020 * k), M['dark wood'], .004)
    wide = X1 - X0
    rng = np.random.default_rng(14)
    for i, u in enumerate((.030, .065, .100, .31, .345, .60, .635, .67) if SHAPE != 'upright' else (.07, .15, .23, .72, .80, .88)):
        x, name = X0 + wide * u, ('cloth', 'clubCloth', 'yellow', 'red', 'cloth', 'clubCloth', 'cloth', 'blue')[i % 8]
        s.round('lace nail', (x, -.032, z), .0062 * k, M['dark brass'], 14)
        long_, spread = rng.uniform(.060, .084) * k, .011 * k
        loop = [(x, -.036, z + .002), (x - spread, -.038, z - long_ * .45), (x - spread * .7, -.038, z - long_), (x + spread * .2, -.038, z - long_ - .010 * k), (x + spread, -.038, z - long_ * .92), (x + spread * .9, -.040, z - long_ * .4), (x, -.040, z + .002)]
        t = np.linspace(0, 1, 50)
        p = np.stack([np.interp(t, np.linspace(0, 1, 7), [q[c] for q in loop]) for c in range(3)], 1)
        for _ in range(8):
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        s.tube('lace', p, .0032 * k, M[name], 8)
    if SHAPE == 'upright':
        return
    if SHAPE == 'flat':
        left, right, heights = X1 - .262, X1 - .030, (1.880, 1.600)
    else:
        left, right, heights = X1 - .430, X1 - .050, (1.840, 1.490, 1.140)
    front = -.215
    for zz in heights:
        s.box('board', (left, front, zz - .022), (right, -.016, zz), M['dark wood'], .005)
        for x in (left + .035, right - .035):
            s.mesh('bracket', [(x - .006, -.020, zz - .022), (x - .006, front + .04, zz - .022), (x - .006, -.020, zz - .110), (x + .006, -.020, zz - .022), (x + .006, front + .04, zz - .022), (x + .006, -.020, zz - .110)], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], M['iron'], 0)
    y, mid = front + .095, (left + right) / 2
    if SHAPE == 'flat':
        shoe_box(s, mid, y, heights[0], .200, .150, .086, 'clubGloss', 'awning', .04)
        shoe_box(s, mid + .006, y, heights[0] + .086, .185, .140, .078, 'box grey', 'clubGloss', -.05)
        return
    shoe_box(s, mid - .058, y, heights[0], .232, .160, .092, 'kraft', 'clubGloss', .05)
    shoe_box(s, mid - .050, y, heights[0] + .092, .215, .150, .084, 'clubGloss', 'awning', -.05)
    muddy_boot(s, mid + .128, y + .01, heights[0], .25, 'yellow', .86, False)
    shoe_box(s, mid + .030, y, heights[1], .262, .165, .104, 'awning', 'awning', -.03)
    shoe_box(s, mid + .040, y, heights[1] + .104, .235, .150, .090, 'box grey', 'clubGloss', .06)
    muddy_boot(s, mid - .140, y + .01, heights[1], -.15, 'red', .86, False)
    shoe_box(s, mid - .066, y, heights[2], .230, .160, .100, 'clubGloss', 'kraft', .03)
    s.lathe('tin', [(0, 0), (.036, 0), (.036, .034), (.038, .035), (.038, .050), (0, .052)], (mid + .105, y - .01, heights[2]), M['dark brass'], 40)
    s.lathe('tin', [(0, 0), (.033, 0), (.033, .030), (.035, .031), (.035, .044), (0, .046)], (mid + .103, y - .008, heights[2] + .052), M['clubGloss'], 40)
    # A tail hangs out of the lowest box. The rest of him is at the end of the page.
    t = np.linspace(0, 1, 40)
    s.tube('tail', [(mid - .030 + .020 * math.sin(4.5 * q), y - .084 - .010 * math.sin(3 * q), heights[2] + .070 - .175 * q + .040 * q ** 3) for q in t], np.interp(t, (0, 1), (.0085, .0026)), M['mole'], 12)


# ---------------------------------------------------------------- the boiler room
def flange(s, at, axis, r):
    """Two rings and their bolts where pipes meet."""
    def make():
        s.lathe('flange', [(r * .98, -.011), (r * 1.42, -.011), (r * 1.46, -.008), (r * 1.46, -.0015), (r * 1.38, 0), (r * 1.46, .0015), (r * 1.46, .008), (r * 1.42, .011), (r * .98, .011)], (0, 0, 0), M['iron'], 40)
        for k in range(8):
            a = k / 8 * math.tau + .2
            s.lathe('bolt', [(0, -.0155), (.0046, -.0155), (.0046, .0155), (0, .0155)], (r * 1.22 * math.cos(a), r * 1.22 * math.sin(a), 0), M['tool steel'], 6)
    put(s, make, *((TURN(math.pi / 2, 'Y'),) if axis == 'x' else ()), MOVE(at))


def pipe_run(s, points, r, material, bend=.07):
    """A pipe through its corners, each of them rounded."""
    p = [np.array(q, float) for q in points]
    way = [tuple(p[0])]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        start, end = b + u * bend, b + v * bend
        way += [tuple((1 - t) ** 2 * start + 2 * t * (1 - t) * b + t * t * end) for t in np.linspace(0, 1, 14)]
    way.append(tuple(p[-1]))
    s.tube('pipe', way, r, M[material], 32)


def gauge(s, x, z, r, needle, y=-.13):
    """Pressure is normal. It has been normal since the needle broke."""
    def make():
        s.lathe('gauge', [(0, 0), (r, 0), (r, .030), (r * .97, .036), (r * .88, .036), (r * .86, .026)], (0, 0, 0), M['dark brass'], 60)
        s.lathe('dial', [(0, .026), (r * .87, .026)], (0, 0, 0), M['dial'], 50)
        for i in range(11):
            a = math.radians(225 - 27 * i)
            s.tube('dial mark', [(q * r * math.cos(a), q * r * math.sin(a), .0268) for q in ((.62 if i % 5 == 0 else .70), .80)], .0011 if i % 5 else .0019, M['dark'], 5)
        for lo, hi, name in ((-45, 9, 'red'), (9, 90, 'yellow')):
            s.tube('dial zone', [(.55 * r * math.cos(math.radians(a)), .55 * r * math.sin(math.radians(a)), .0266) for a in np.linspace(lo, hi, 20)], .0022, M[name], 6)
        s.tube('needle', [(-.18 * r * math.cos(needle), -.18 * r * math.sin(needle), .030), (.66 * r * math.cos(needle), .66 * r * math.sin(needle), .030)], np.array([.0032, .0008]), M['red'], 8)
        s.lathe('needle hub', [(0, .034), (.0062, .033), (.0062, .027)], (0, 0, 0), M['dark'], 16)
    put(s, make, TURN(math.pi / 2, 'X'), MOVE((x, y, z)))
    s.tube('gauge neck', [(x, y + .02, z - r), (x, y + .02, z - r - .040)], .0085, M['dark brass'], 14)


def wheel(s, x, z, r, y=-.16):
    round_tube(s, 'valve wheel', (x, y, z), r, .0078, M['red'], sides=14)
    for k in range(5):
        a = k / 5 * math.tau + .3
        s.tube('spoke', [(x, y + .004, z), (x + r * math.cos(a), y, z + r * math.sin(a))], .0052, M['red'], 10)
    s.tube('valve stem', [(x, y - .010, z), (x, y + .070, z)], .0092, M['dark brass'], 16)


def knitted(s, points, r, rows=34):
    """The caretaker's mother knitted it for the pipe that always freezes."""
    a, b = (np.array(q, float) for q in points)
    d = (b - a) / np.linalg.norm(b - a)
    side = np.cross(d, (0, 1, 0))
    for i in range(rows):
        c = a + (b - a) * (i + .5) / rows
        t = np.linspace(0, math.tau, 73)
        rr = r + .0035 + .0016 * np.cos(36 * t)
        s.tube('stitches', [tuple(c + side * q * math.cos(k) + np.array((0, 1, 0)) * q * math.sin(k) + d * .0016 * math.sin(36 * k)) for k, q in zip(t, rr)], float(np.linalg.norm(b - a)) / rows * .56, M['clubCloth' if (i // 5) % 2 == 0 else 'cloth'], 7)


def mouse(s, at, size=1.0):
    """Holiday by the boiler. All inclusive."""
    def make():
        # The chair: two frames of matches and a striped cloth.
        for y in (-.045, .045):
            s.tube('chair', [(-.088, y, .0), (.085, y, .118)], .0042, M['match'], 8)
            s.tube('chair', [(.078, y, .0), (-.072, y, .060)], .0042, M['match'], 8)
        for x, z in ((.085, .118), (-.072, .060)):
            s.tube('chair', [(x, -.050, z), (x, .050, z)], .0046, M['match'], 8)
        sag = lambda q: (-.072 + .157 * q, .060 + .058 * q - .036 * math.sin(math.pi * q) ** .8)
        for i in range(7):
            v = np.linspace(-.042 + .012 * i, -.030 + .012 * i, 3)
            s.grid('deck cloth', [[(sag(q)[0], w, sag(q)[1]) for w in v] for q in np.linspace(0, 1, 24)], M['clubCloth' if i % 2 else 'deck cloth'], angle=180)
        # The guest.
        blob(s, 'mouse', (.012, 0, .060), (.038, .030, .027), M['mouse'], -.50)
        blob(s, 'mouse belly', (.002, -.006, .066), (.027, .024, .020), M['deck cloth'], -.50)
        head = np.array((.058, -.004, .112))
        blob(s, 'mouse head', tuple(head), (.0265, .0235, .0225), M['mouse'])
        blob(s, 'mouse snout', tuple(head + (-.021, -.006, -.005)), (.0170, .0120, .0110), M['mouse'], -.12)
        s.round('mouse nose', tuple(head + (-.0375, -.0085, -.0030)), .0046, M['pink'], 14)
        for side in (-1, 1):
            ear = head + (.010, side * .0200, .0200)
            put(s, lambda: (s.lathe('mouse ear', [(0, 0), (.0165, 0), (.0178, .0022), (.0165, .0044), (0, .0044)], (0, 0, 0), M['mouse'], 30), s.lathe('mouse ear inside', [(0, .0047), (.0125, .0047)], (0, 0, 0), M['pink'], 30)), TURN(math.pi / 2, 'X'), TURN(-.45, 'Z'), MOVE(tuple(ear)))
            # Sunglasses against the fire.
            blob(s, 'sun glass', tuple(head + (-.0165, -.0060 + side * .0110, .0070)), (.0062, .0090, .0072), M['lens'], -.2, 20)
            for k in (-1, 1):
                s.tube('whisker', [tuple(head + (-.032, -.008 + side * .004, -.007)), tuple(head + (-.036, -.008 + side * .026, -.007 + .005 * k))], .0005, M['white'], 4)
            # Legs over each other, one foot beats time.
            s.tube('mouse leg', [(-.014, side * .014, .050), (-.040, side * .012 - .004, .064), (-.072, side * .008 - .004, .068 + .008 * side)], np.array([.0095, .0070, .0052]), M['mouse'], 12)
            blob(s, 'mouse foot', (-.080, side * .008 - .004, .074 + .009 * side), (.0068, .0062, .0125), M['pink'], 0, 16)
        s.tube('sun glass bridge', [tuple(head + (-.0215, -.0120, .0085)), tuple(head + (-.0225, .0, .0085))], .0014, M['lens'], 6)
        s.tube('mouse arm', [(.030, -.026, .082), (.006, -.050, .070), (-.014, -.056, .086)], np.array([.0072, .0058, .0050]), M['mouse'], 10)
        # A thimble with a straw and a paper umbrella.
        cup_ = np.array((-.022, -.058, .084))
        s.lathe('thimble', [(.0070, 0), (.0100, .018), (.0108, .0185), (.0092, .0165), (0, .0160)], tuple(cup_), M['tool steel'], 24)
        s.tube('straw', [tuple(cup_ + (.002, 0, .010)), tuple(cup_ + (.008, -.002, .034))], .0014, M['red'], 6)
        s.lathe('umbrella', [(0, .0100), (.0120, .0020), (.0150, -.0020)], tuple(cup_ + (-.008, .0, .034)), M['yellow'], 12)
        s.tube('umbrella stick', [tuple(cup_ + (-.004, 0, .010)), tuple(cup_ + (-.008, 0, .044))], .0008, M['match'], 5)
        s.tube('mouse arm', [(.046, .026, .088), (.072, .046, .104), (.076, .024, .126)], np.array([.0072, .0058, .0050]), M['mouse'], 10)
        t = np.linspace(0, 1, 40)
        s.tube('mouse tail', [(.040 + .075 * q + .012 * math.sin(8 * q), -.010 - .035 * q, .030 - .026 * min(1, 2.2 * q) + .010 * max(0, q - .6) * math.sin(9 * q)) for q in t], np.interp(t, (0, 1), (.0040, .0012)), M['pink'], 8)
    put(s, make, SIZE(size), TURN(.18, 'Z'), MOVE(at))


def boiler(s):
    """Under the stand. Pipes along the top and down the right, a gauge, a valve, a fuse board; the fire is in the foot, and somebody enjoys it."""
    if SHAPE == 'foot':
        catcher(s)
        s.box('floor', (-4, -3, -.2), (4, 0, .002), M['stone floor'] if 'stone floor' in M else plain('stone floor', srgb('#5c5650'), .8, wear=.35, scale=6, bump=.003), 0)
        y = -.24
        # Coal, its shovel, and a bucket of sand with a ball-shaped dent.
        rng = np.random.default_rng(8)
        M['coal'] = plain('coal', srgb('#23262b'), .30, wear=.4, scale=30, coat=.3)
        for i in range(85):
            q = rng.random()
            r = .019 * rng.uniform(.6, 1.3)
            x, yy = -.98 + rng.normal(0, .075), y + rng.normal(0, .040)
            far = math.hypot((x + .98) / .17, (yy - y) / .10)
            item = s.round('coal', (0, 0, 0), r, M['coal'], 6)
            item.data.polygons.foreach_set('use_smooth', [False] * len(item.data.polygons))
            item.data.transform(MOVE((x, yy, r * .5 + max(0, .085 * (1 - far)) * q)) @ TURN(rng.uniform(0, 6), 'X') @ TURN(rng.uniform(0, 6), 'Z'))
        s.tube('shovel stick', [(-.800, y - .02, .016), (-.560, y - .05, .030)], .0078, M['head wood'], 12)
        s.grid('shovel', [[(-.885 + .090 * u, y - .012 + .042 * v * (1 - .25 * (1 - u) ** 3), .010 + .012 * v * v) for v in np.linspace(-1, 1, 12)] for u in np.linspace(0, 1, 10)], M['tool steel'], angle=180)
        s.lathe('sand bucket', [(0, .004), (.052, .004), (.055, .008), (.071, .112), (.074, .115), (.074, .121), (.068, .121), (.066, .112)], (-.36, y, 0), M['red'], 50)
        s.lathe('sand', [(0, .112), (.040, .108), (.066, .104)], (-.36, y, 0), M['crumb'], 40)
        # The boiler: cast iron, two little windows, and behind them the fire.
        bx, by = .34, -.17
        s.lathe('boiler', [(0, .020), (.150, .020), (.158, .028), (.158, .205), (.150, .214), (0, .214)], (bx, by, 0), M['iron'], 70)
        for z in (.046, .190):
            s.lathe('boiler ring', [(.158, z - .006), (.1635, z - .004), (.1635, z + .004), (.158, z + .006)], (bx, by, 0), M['dark brass'], 70)
        for k in range(3):
            a = -math.pi / 2 + (k - 1) * .85
            s.lathe('boiler leg', [(0, 0), (.014, 0), (.018, .024), (0, .024)], (bx + .125 * math.cos(a), by + .125 * math.sin(a), 0), M['iron'], 16)
        face = by - .158

        def door_():
            s.lathe('fire door', [(0, 0), (.066, 0), (.068, .004), (.068, .012), (.062, .016), (0, .018)], (0, 0, 0), M['iron'], 50)
            for i in range(4):
                h = -.027 + .018 * i
                half = math.sqrt(.050 ** 2 - h * h)
                s.box('fire slit', (-half, h - .0052, .0165), (half, h + .0052, .0196), M['ember'], .001)
        put(s, door_, TURN(math.pi / 2, 'X'), TURN(.35, 'Z'), MOVE((bx + .052, face + .008, .118)))
        s.tube('fire door latch', [(bx + .112, face - .005, .112), (bx + .136, face + .020, .112)], .0050, M['dark brass'], 10)
        fire = bpy.data.lights.new('fire', 'AREA')
        fire.shape, fire.size, fire.energy, fire.color = 'DISK', .10, 1.7, (1.0, .42, .14)
        item = bpy.data.objects.new('fire', fire)
        item.location = (bx + .070, face - .030, .118)
        item.rotation_euler = mathutils.Vector((.80, -.35, -.12)).to_track_quat('-Z', 'Y').to_euler()
        item.visible_camera = item.visible_glossy = False
        s.collection.objects.link(item)
        mouse(s, (1.040, y - .040, .002), 1.28)
        return

    def wall(s_):
        surface(s_, 'wall', -4, 4, 0, 2.407, 0, brick('boiler brick', [c * DEEPER for c in srgb('#7c4638')]))
    house(s, wall)
    k = {'': 1, 'flat': .78, 'upright': .66}[SHAPE]
    M['hot pipe'] = plain('hot pipe', srgb('#a7553a'), .36, wear=.2, scale=8, coat=.25)
    M['cold pipe'] = plain('cold pipe', srgb('#7f8a80'), .42, wear=.25, scale=8, coat=.15)
    z1, z2, r1, r2 = Z1 - .040 * k, Z1 - .104 * k, .024 * k, .017 * k
    if SHAPE == 'upright':
        pipe_run(s, [(X0 - .3, -.085, z1), (X1 + .3, -.085, z1)], r1, 'clubGloss')
        pipe_run(s, [(X0 - .3, -.070, z2), (X1 + .3, -.070, z2)], r2, 'cold pipe')
        flange(s, (X0 + .20, -.085, z1), 'x', r1)
        knitted(s, [(X0 + .62, -.070, z2), (X0 + .78, -.070, z2)], r2, 22)
        return
    d1, d2 = X1 - {'': .345, 'flat': .060}[SHAPE], X1 - {'': .075, 'flat': .165}[SHAPE]
    low = Z1 - 1.62
    pipe_run(s, [(X0 - .3, -.085, z1), (d2, -.085, z1), (d2, -.085, 0)] if SHAPE == '' else [(X0 - .3, -.085, z1), (d1, -.085, z1), (d1, -.085, 0)], r1, 'clubGloss', .085 * k)
    pipe_run(s, [(X0 - .3, -.070, z2), (d1, -.070, z2), (d1, -.070, 0)] if SHAPE == '' else [(X0 - .3, -.070, z2), (d2, -.070, z2), (d2, -.070, 0)], r2, 'cold pipe', .060 * k)
    for x in (X0 + .35 * k, X0 + 1.45 * k):
        flange(s, (x, -.085, z1), 'x', r1)
    for x in (X0 + .90 * k, X0 + 1.95 * k):
        if x < d1 - .1:
            s.box('pipe clip', (x - .010, -.100, z2 - r2 - .004), (x + .010, 0, z2 + r2 + .004), M['iron'], .003)
    if SHAPE == 'flat':
        flange(s, (d1, -.085, 2.10), 'z', r1)
        knitted(s, [(d2, -.070, 2.175), (d2, -.070, 1.985)], r2, 26)
        gauge(s, d2 + .004, 1.865, .062, math.radians(118), -.105)
        return
    flange(s, (d2, -.085, 2.14), 'z', r1)
    flange(s, (d2, -.085, 1.28), 'z', r1)
    knitted(s, [(d1, -.070, 2.160), (d1, -.070, 1.900)], r2, 34)
    gauge(s, X1 - .205, 2.060, .082, math.radians(118))
    pipe_run(s, [(d1, -.070, 1.965), (d2, -.085, 1.965)], .011, 'dark brass', .02)
    wheel(s, d1, 1.700, .058)
    # The fuse board: seven switches, one of them has a mind of its own.
    a, b, c, e = X1 - .300, X1 - .125, 1.330, 1.620
    s.box('fuse board', (a, -.052, c), (b, 0, e), M['box grey'], .006)
    s.box('fuse plate', (a + .014, -.055, c + .016), (b - .014, -.050, e - .016), M['old cream'], .002)
    for row in range(2):
        for i in range(4):
            x, zz = a + .036 + .0345 * i, e - .070 - .112 * row
            if row and i == 3:
                s.round('pilot', (x, -.058, zz), .0092, M['ember'], 18)
                continue
            s.box('switch plate', (x - .0115, -.060, zz - .024), (x + .0115, -.054, zz + .024), M['dark'], .002)
            up = not (row == 1 and i == 1)
            s.box('switch', (x - .0060, -.078, zz + (.002 if up else -.018)), (x + .0060, -.058, zz + (.018 if up else -.002)), M['clubGloss' if row == 0 else 'grip'], .002)
    s.tube('fuse cable', [(X1 - .212, -.030, c), (X1 - .212, -.030, 0)], .0075, M['dark'], 12)


def fill_in():
    """Materials that need another one to exist first."""
    M['tweed'] = plain('tweed', srgb('#7b6b58'), .95, wear=.30, scale=140, bump=.001)


def with_more(room):
    def make(s):
        more_materials()
        fill_in()
        room(s)
    return make


MORE_ROOMS = {name: with_more(room) for name, room in {'desk': desk, 'booth': booth, 'workshop': workshop, 'workshop-model': workshop_model, 'fence': fence, 'trophies': trophies, 'trophies-far': far_end, 'cage': cage,
                                                       'pitch': pitch, 'pitch-evening': pitch, 'tailor': tailor, 'boots': boots, 'boiler': boiler}.items()}
