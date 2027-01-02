"""
The rooms behind the title menu and the small things of the menu kit that need a lamp: the coach's room (overview), the row
of lockers (player file), calm walls and the staff's doors for phones, the goal wall, the shirt and the cloakroom token.
Everything that models, paints and renders comes from build_tunnel.py beside this file; this one only furnishes.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_menu_places.py -- <out dir> <place> [scale=1] [samples=128] [layers=back,club,probe] [view=<folder with wide-back.png and wide-club.png of the tunnel>]

Places: office, locker, plain, plainflat, shelf, doors, goalwall, jersey, token. The office shows the pitch through its window
and needs the finished picture of the tunnel for it; without `view` the window stays dark.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
split = sys.argv.index('--') + 1
OUT_DIR, PLACE, *REST = sys.argv[split:]
VIEW_FROM = next((arg[5:] for arg in REST if arg.startswith('view=')), '')
BASE = next((arg[5:] for arg in REST if arg.startswith('base=')), os.path.join(HERE, 'build_tunnel.py'))
sys.argv = sys.argv[:split] + [OUT_DIR, 'wide'] + REST
source = open(BASE, encoding='utf8').read()
exec(compile(source[:source.rindex('\nmain()')], 'build_tunnel.py', 'exec'), globals())

# ---- the two views: straight at a wall, from nine metres, so that lines stay lines
FORMAT = PLACE
VIEW = {
    'office': dict(size=(1920, 1080), at=(0, -9.0, 1.95), yaw=0, half=.178, top=.0667, outside=12),
    # Phones: only the wall and one lamp, upright and sideways; the shelf is a picture of its own with nothing behind it.
    'plain': dict(size=(900, 1950), at=(0, -9.0, 1.62), yaw=0, half=.060, top=.100, outside=12),
    'plainflat': dict(size=(1950, 900), at=(0, -9.0, 1.95), yaw=0, half=.130, top=.078, outside=12),
    'shelf': dict(size=(900, 620), at=(0, -9.0, 1.50), yaw=0, half=.0400, top=.0345, outside=12),
    # Small things for the phone and the player file, nothing behind them: nine little doors, the goal wall with one empty hole, one with a ball and a spare ball, the shirt.
    'doors': dict(size=(1710, 228), at=(0, -9.0, 1.0), yaw=0, half=.72 / 8.7, top=.096 / 8.7, outside=12),
    'goalwall': dict(size=(1360, 1200), at=(0, -9.0, .75), yaw=0, half=.85 / 9, top=.75 / 9, outside=12),
    'jersey': dict(size=(640, 760), at=(0, -9.0, 1.20), yaw=0, half=.32 / 9, top=.38 / 9, outside=12),
    'token': dict(size=(420, 560), at=(0, -9.0, 1.20), yaw=0, half=.105 / 9, top=.140 / 9, outside=12),
    'locker': dict(size=(1920, 1080), at=(0, -9.0, 1.35), yaw=0, half=.2844, top=.128, outside=12),
}[PLACE]
WIDTH, HEIGHT = VIEW['size']
BOTTOM = VIEW['top'] - 2 * VIEW['half'] * HEIGHT / WIDTH
PROBE = (-1.1, -1.6, 1.2)
PETROL = srgb('#448d93')


def blocks(name, color, width=.40, row=.20):
    """Painted concrete blocks; the surface brings its uv in metres."""
    g = Nodes(name)
    uv = g.add('UVMap').outputs[0]
    stones = g.add('TexBrick', {'Vector': uv, 'Color1': rgba(color), 'Color2': rgba([c * .90 for c in color]), 'Mortar': rgba([c * .74 for c in color]),
                                'Scale': 1, 'Mortar Size': .005, 'Mortar Smooth': .8, 'Brick Width': width, 'Row Height': row})
    grain = g.add('TexNoise', {'Vector': uv, 'Scale': 5, 'Detail': 6}).outputs['Fac']
    fine = g.add('TexNoise', {'Vector': uv, 'Scale': 90, 'Detail': 3}).outputs['Fac']
    dirt = g.add('MapRange', {'Value': grain, 'From Min': .3, 'From Max': .7, 'To Min': .86, 'To Max': 1.04}).outputs[0]
    tint = g.add('VectorMath', {0: stones.outputs[0], 1: dirt}, operation='MULTIPLY').outputs[0]
    deep = g.add('Math', {0: stones.outputs['Fac'], 1: -.004}, operation='MULTIPLY').outputs[0]
    height = g.add('Math', {0: deep, 1: g.add('Math', {0: fine, 1: .0012}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': tint, 'Roughness': .5, 'Normal': g.add('Bump', {'Height': height, 'Distance': 1}).outputs[0]}).outputs[0])


def surface(s, name, x0, x1, z0, z1, y, material):
    s.mesh(name, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], material, 0, uv=[(x0, z0), (x1, z0), (x1, z1), (x0, z1)])


def cork():
    g = Nodes('cork')
    place = g.add('TexCoord').outputs['Object']
    grain = g.add('TexVoronoi', {'Vector': place, 'Scale': 130}).outputs['Color']
    value = g.add('SeparateColor', {0: grain}).outputs[0]
    tone_ = g.add('Mix', {0: value, 6: rgba(srgb('#b98452')), 7: rgba(srgb('#d8ab74'))}, data_type='RGBA').outputs[2]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': tone_, 'Roughness': .95, 'Normal': g.add('Bump', {'Height': value, 'Distance': .0015}).outputs[0]}).outputs[0])


def seen_through():
    """What the tunnel picture shows through its mouth, as the view from the window; the club's share follows the club."""
    if not VIEW_FROM:
        return plain('night', (.01, .015, .03))
    picture, share = (bpy.data.images.load(os.path.join(os.path.abspath(VIEW_FROM), f'wide-{n}.png')) for n in ('back', 'club'))
    share.colorspace_settings.name = 'Non-Color'
    g = Nodes('outside')
    uv = g.add('UVMap').outputs[0]
    color = g.add('TexImage', {'Vector': uv}, image=picture).outputs[0]
    part = g.add('SeparateColor', {0: g.add('TexImage', {'Vector': uv}, image=share).outputs[0]}).outputs[0]
    base = g.add('RGB')
    CLUB_NODES.append(base)
    grown = g.add('VectorMath', {0: base.outputs[0], 1: (1.25, 1.25, 1.25)}, operation='MULTIPLY').outputs[0]
    own = g.add('VectorMath', {0: color, 1: grown}, operation='MULTIPLY').outputs[0]
    mixed = g.add('Mix', {0: part, 6: color, 7: own}, data_type='RGBA').outputs[2]
    return g.finish(g.add('Emission', {'Color': mixed, 'Strength': 1.25}).outputs[0])


def area(s, name, at, size, color, power, towards):
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = 'RECTANGLE', size[0], size[1], power, color
    item = bpy.data.objects.new(name, lamp)
    item.location = at
    item.rotation_euler = mathutils.Vector(towards).to_track_quat('-Z', 'Y').to_euler()
    item.visible_camera = False
    s.collection.objects.link(item)


def cup(s, at, size):
    s.lathe('cup', [(0, 0), (.055 * size, 0), (.055 * size, .02 * size), (.02 * size, .035 * size), (.014 * size, .08 * size), (.03 * size, .10 * size), (.062 * size, .14 * size), (.072 * size, .21 * size), (.066 * size, .21 * size), (.05 * size, .14 * size), (0, .11 * size)], at, M['brass'])
    for side in (-1, 1):
        s.tube('ear', [(at[0] + side * (.062 + .035 * math.sin(a)) * size, at[1], at[2] + (.165 + .035 * math.cos(a)) * size) for a in np.linspace(0, math.pi, 12)], .006 * size, M['brass'], 8)


def enamel_mug(s, at, size, turn=0.0):
    """Enamelled tin in club colour with a white band: dark rolled rim, white inside, yesterday's coffee, and two places where it met the floor."""
    at = np.array(at, float)
    wall = lambda profile: [(k * size, h * size) for k, h in profile]
    s.lathe('mug', wall([(0, 0), (.034, 0), (.0385, .003), (.0405, .010), (.0412, .092), (.0395, .092)]), tuple(at), M['clubGloss'])
    s.lathe('mug band', wall([(.0411, .050), (.0419, .0505), (.0421, .0705), (.0413, .071)]), tuple(at), M['cloth'])
    s.lathe('mug inside', wall([(.0392, .093), (.0385, .030), (.030, .018), (0, .018)]), tuple(at), M['white'])
    s.lathe('coffee', wall([(0, .066), (.0388, .066)]), tuple(at), M['coffee'])
    s.tube('mug rim', [tuple(at + np.array((.0410 * math.cos(t), .0410 * math.sin(t), .0935)) * size) for t in np.linspace(0, math.tau, 49)], .0024 * size, M['dark'], 10)
    out = np.array((math.cos(turn), math.sin(turn), 0))
    path = [at + (out * r + np.array((0, 0, h))) * size for r, h in ((.038, .080), (.050, .084), (.064, .080), (.071, .066), (.070, .048), (.060, .033), (.048, .026), (.038, .024))]
    fine = np.array([[np.interp(t, np.linspace(0, 1, len(path)), [p[k] for p in path]) for k in range(3)] for t in np.linspace(0, 1, 40)])
    for _ in range(6):
        fine[1:-1] = (fine[:-2] + 2 * fine[1:-1] + fine[2:]) / 4
    s.tube('mug ear', [tuple(p) for p in fine], .0055 * size, M['clubGloss'], 14)
    for t, h, r in ((-1.9, .012, .0055), (-1.1, .088, .0045)):
        s.round('chip', tuple(at + np.array((.0395 * math.cos(t), .0395 * math.sin(t), h)) * size), r * size, M['dark'], 12)


def office(s):
    """px = (x + 1.6) * 600, (2.55 - z) * 600 on the wall."""
    x = lambda px: px / 600 - 1.6
    z = lambda py: 2.55 - py / 600
    surface(s, 'wall', -3, 3, 0, z(86), 0, blocks('blocks', PETROL))
    surface(s, 'upper wall', -3, 3, z(86), 3.4, 0, blocks('cream blocks', CREAM))
    s.box('stripe', (-3, -.006, z(96)), (3, .01, z(80)), M['club'], .002)
    bank(s)
    # The window to the pitch.
    x0, x1, z1, z0 = x(1360), x(1856), z(150), z(470)
    glass = [(u / 1920, 1 - v / 1080) for u, v in ((850, 612), (1296, 612), (1296, 324), (850, 324))]
    s.mesh('view', [(x0, -.012, z0), (x1, -.012, z0), (x1, -.012, z1), (x0, -.012, z1)], [(0, 1, 2, 3)], seen_through(), 0, uv=glass)
    w = .034
    for lo, hi in (((x0 - w, z0 - w), (x0, z1 + w)), ((x1, z0 - w), (x1 + w, z1 + w)), ((x0 - w, z1), (x1 + w, z1 + w)), ((x0 - w, z0 - w), (x1 + w, z0)), ((x0 + (x1 - x0) * .62 - .011, z0), (x0 + (x1 - x0) * .62 + .011, z1))):
        s.box('window frame', (lo[0], -.05, lo[1]), (hi[0], .01, hi[1]), M['cream'], .006)
    s.box('sill', (x0 - .07, -.16, z0 - w - .026), (x1 + .07, .0, z0 - w), M['wood'], .008)
    s.tube('blind', [(x0 - .01, -.07, z1 + .012), (x1 + .01, -.07, z1 + .012)], .030, M['clubCloth'], 18)
    s.tube('blind cord', [(x1 - .03, -.085, z1), (x1 - .032, -.085, z1 - .15)], .0022, M['white'], 6)
    s.round('blind knob', (x1 - .032, -.085, z1 - .155), .010, M['wood'])
    sill = z0 - w
    gnome(s, (x0 + .055, -.09, sill), .62)
    # Cork for everything that has to be done before kick-off.
    a, b, c, d = x(1346), x(1870), z(930), z(560)
    s.box('board frame', (a, -.022, c), (b, .0, d), M['wood'], .008)
    s.box('board', (a + .024, -.026, c + .024), (b - .024, -.01, d - .024), cork(), 0)
    for px, size in ((470, .8), (1000, .8)):
        gooseneck(s, x(px), z(66), .42, .13)
    # The desk from behind, with the life of a coach on it.
    top = .935
    s.box('desk', (-3, -.86, top - .05), (3, -.22, top), M['wood'], .010)
    s.box('desk front', (-3, -.84, 0), (3, -.80, top - .05), M['wood'], .006)
    enamel_mug(s, (x(1225), -.56, top), 1.20, -.35)
    area(s, 'desk edge', (x(1500), -1.5, 1.9), (.5, .3), (.75, .86, 1.0), 9, (-.55, .8, -.75))
    # Light: the room's tubes behind the viewer and the evening through the window.
    s.box('ceiling', (-3, -9.5, 3.4), (3, .1, 3.5), M['cream'], 0)
    s.box('floor', (-3, -9.5, -.1), (3, .1, 0), M['wood'], 0)
    s.box('back', (-3, -9.6, 0), (3, -9.5, 3.4), M['cream'], 0)
    for side in (-3.05, 3.0):
        s.box('side', (side, -9.5, 0), (side + .05, .1, 3.4), M['cream'], 0)
    for px, y in ((-1.2, -2.4), (1.0, -2.6), (-.2, -5.5)):
        s.box('tube light', (px - 1.0, y - .07, 3.30), (px + 1.0, y + .07, 3.36), M['ceilingLight'], 0)
    area(s, 'evening', (x(1610), -.10, z(300)), (.8, .5), (.62, .80, 1.0), 5, (-.25, -1, -.55))


BANK = .30
DOORS = dict(left=14, right=220, top=192, step=94, high=88, count=7)


def bank(s):
    """The staff's lockers in the corner: seven doors, seven ways of getting old. Behind each of them is one room of the menu."""
    grow = 9 / (9 - BANK)
    x, z = lambda px: (px - 960) / 600 / grow, lambda py: 1.95 - (py - 360) / 600 / grow
    club_, lid = M['club'], -BANK
    a, b, right = x(DOORS['left']), x(DOORS['right']), x(234)
    top, bottom = z(DOORS['top'] - 6), z(DOORS['top'] + DOORS['step'] * DOORS['count'] + 2)
    s.box('bank head', (-3, lid, top), (right, .02, 3.4), club_, .012)
    s.box('bank ring', (-3, lid - .008, z(86) - .012), (right + .006, .02, z(86) + .012), M['cream'], .004)
    s.box('bank foot', (-3, lid, 0), (right, .02, bottom), club_, .012)
    s.box('bank side', (-3, lid, bottom - .02), (a, .02, top + .02), club_, .006)
    s.box('bank side', (b, lid, bottom - .02), (right, .02, top + .02), club_, .006)
    s.box('bank back', (a - .01, -.02, bottom), (b + .01, .0, top), plain('bank inside', srgb('#7f6a4a'), .6, wear=.25, scale=5), 0)
    area(s, 'bank light', (-1.1, -1.9, 2.5), (.5, .5), WARM, 9, (-.26, 1, -.62))
    for i in range(DOORS['count']):
        z1, z0 = z(DOORS['top'] + DOORS['step'] * i), z(DOORS['top'] + DOORS['step'] * i + DOORS['high'])
        s.box('bank shelf', (a - .01, lid + .004, z0 - .012), (b + .01, .0, z0 - .001), club_, .002)
        door(i, a, b, z0, z1, lid, 0, b - .060)


STEEL = {}


def door(i, a, b, z0, z1, lid, up, mid):
    """One door of the bank with what hangs on it, and what is behind it. `up` leaves room for the name below."""
    if not STEEL:
        steel = lambda name, color, wear: plain(name, srgb(color), .42, wear=wear, scale=7, coat=.2, bump=.001)
        STEEL['paints'] = [steel('door petrol', '#4f97a0', .25), steel('door old petrol', '#6a8f8c', .40), steel('door petrol', '#4f97a0', .25), steel('door primer', '#b5633f', .35), steel('door petrol', '#4a8b98', .30), steel('door green', '#6a9159', .30), steel('door grey', '#7f8a8a', .40), steel('door petrol', '#4f97a0', .30), steel('door cream', '#8f8468', .30)]
        STEEL['random'] = np.random.default_rng(5)
    random_, at = STEEL['random'], z0 + up
    dents = {1: [(.42, .55, .030, .020)], 3: [(.55, .30, .018, .016), (.18, .6, .03, .012)], 5: [(.6, .6, .05, .022)], 6: [(.3, .35, .02, .014)]}
    n, m = 30, 60
    u, v = np.linspace(a + .003, b - .003, m), np.linspace(z0 + .002, z1 - .002, n)
    deep = np.zeros((n, m))
    for cu, cv, size, far in dents.get(i, []):
        deep += far * np.exp(-(np.hypot(u[None] - (a + (b - a) * cu), (v[:, None] - (z0 + (z1 - z0) * cv)) * 1.3) / size) ** 2)
    sag = (0, .0, 0, .006, 0, -.004, 0, 0, 0)[i] * (1 if not up else .4)
    DOOR.grid('door', [[(u[k], lid - .006 + deep[j, k], v[j] + sag * (k / m - .5)) for k in range(m)] for j in range(n)], STEEL['paints'][i], angle=45)
    DOOR.box('door edge', (a + .003, lid + .034, z0 + .002), (b - .003, lid + .040, z1 - .002), M['dark'], .001)
    # Three slanted vents, cut by hand in the workshop; two doors never got any.
    if i not in (2, 5) and not (up and i == 8):
        for k in range(3):
            cx, cz = (b - .100 if not up else b - .066) + .020 * k, z1 - (.030 if not up else .018)
            DOOR.box('slit', (cx - .003, lid - .010, cz - .012), (cx + .003, lid - .002, cz + .012), M['black'], 0, tilt=.55)
    DOOR.box('latch plate', (b - .040, lid - .009, z0 + .030), (b - .016, lid - .004, z0 + .076), M['steel'], .002) if not up else None
    DOOR.box('latch', (b - .034, lid - .022, z0 + .046), (b - .022, lid - .008, z0 + .068), M['steel' if i != 4 else 'brass'], .003) if not up else None
    for side in ((.022, .116) if not up else (.026, .136)):
        DOOR.tube('hinge', [(a + .004, lid - .009, z0 + side), (a + .004, lid - .009, z0 + side + .018)], .0045, M['steel'], 8)
    for _ in range(3 + 3 * (i in (1, 3, 6))):
        px, py, long = random_.uniform(a + .02, b - .06), random_.uniform(z0 + .015, z1 - .015), random_.uniform(.01, .04)
        DOOR.box('scratch', (px, lid - .0068, py), (px + long, lid - .0062, py + .0014), M['cream'], 0, tilt=random_.uniform(-.5, .5))
    face, mid_ = lid - .008, b if not up else mid + .088
    b = mid_
    if i == 0 and up:
        for k, (m_, lean) in enumerate((('paper', -.12), ('white', .07))):
            DOOR.box('note', (mid - .034 + .012 * k, face - .002 * (k + 1), at + .016 + .008 * k), (mid + .022 + .012 * k, face - .002 * k, at + .078 + .008 * k), M[m_], 0, tilt=lean)
        for k in range(3):
            DOOR.box('line', (mid - .010, face - .0052, at + .040 + .012 * k), (mid + .024, face - .0045, at + .043 + .012 * k), M['dark'], 0, tilt=.07)
        DOOR.round('pin', (mid + .008, face - .006, at + .082), .006, M['red'])
    if i == 1 and up:
        DOOR.ball('ball', (mid, lid - .018, at + .046), .036, .9, 5)
        for side in (-1, 1):
            DOOR.tube('string', [(mid + side * .030, lid - .024, at + .062), (mid, lid - .014, at + .102)], .0016, M['white'], 6)
        DOOR.round('nail', (mid, lid - .014, at + .103), .005, M['brass'])
    if i == 1 and not up:
        scarf_ = [(b - .118, lid - .010, at + .004), (b - .117, lid - .020, at - .018), (b - .121, lid - .016, at - .046)]
        for k in range(5):
            DOOR.tube('scarf', [(p[0] + (k - 2) * .0085, p[1] - .004 * (k % 2), p[2]) for p in scarf_], .0062, M['clubCloth' if k != 2 else 'cloth'], 8)
    if i == 2:
        k = 1 if not up else 1.25
        DOOR.box('number', (b - .088 - .016 * k - .02, face - .001, at + .024), (b - .088 + .016 * k - .02 * (not up), face, at + .024 + .044 * k), M['white'], 0, tilt=.10)
        DOOR.box('number print', (b - .113, face - .002, at + .030), (b - .104, face - .001, at + .062), M['clubGloss'], 0, tilt=.10) if not up else None
        if up:
            for bar in ((-.016, .060, .016, .068), (.006, .032, .014, .064)):
                DOOR.box('seven', (mid - .010 + bar[0], face - .002, at + bar[1] - .004), (mid - .010 + bar[2], face - .001, at + bar[3] - .004), M['clubGloss'], 0, tilt=.10)
    if i == 3:
        DOOR.tube('tag string', [(b - .028, lid - .024, at + .070), (b - .040, lid - .020, at + .050), (b - .062, lid - .016, at + .040)], .0016, M['white'], 6)
        DOOR.box('tag', (b - .120, lid - .016, at + .012), (b - .056, lid - .013, at + .048), M['yellow'], .002, tilt=-.16)
    if i == 4:
        DOOR.mesh('pennant', [(b - .130, face - .003, at + .100), (b - .082, face - .003, at + .100), (b - .106, face - .003, at + .022)], [(0, 1, 2)], M['cloth'])
        DOOR.mesh('pennant', [(b - .123, face - .004, at + .096), (b - .089, face - .004, at + .096), (b - .106, face - .004, at + .036)], [(0, 1, 2)], M['clubGloss'])
        DOOR.round('pennant pin', (b - .106, face - .005, at + .096), .004, M['brass'])
    if i == 5:
        for turn in (.5, -.45):
            DOOR.box('tape', (b - .134, face - .002, at + .046), (b - .064, face, at + .064), M['tape'], .001, tilt=turn)
    if i == 6:
        DOOR.tube('spanner', [(b - .088 + .020, lid - .020, at + .090), (b - .088 - .014, lid - .020, at + .018)], .0062, M['steel'], 8)
        DOOR.round('spanner head', (b - .088 + .022, lid - .020, at + .093), .014, M['steel'])
        DOOR.round('spanner jaw', (b - .088 + .026, lid - .026, at + .102), .008, M['black'])
    if i == 7:
        DOOR.tube('key ring', [(mid + .022 * math.cos(t), lid - .016, at + .082 + .022 * math.sin(t)) for t in np.linspace(0, math.tau, 40)], .0026, M['steel'], 8)
        for k, (lean, m_) in enumerate(((-.45, 'brass'), (.05, 'steel'), (.5, 'brass'))):
            end = lambda r, side=0: (mid + r * math.sin(lean) + side * math.cos(lean), lid - .018 - .003 * k, at + .064 - r * math.cos(lean) + side * math.sin(lean))
            DOOR.tube('key', [end(0), end(.052)], .0036, M[m_], 8)
            DOOR.round('key head', end(.002), .0085, M[m_])
            for r in (.038, .050):
                DOOR.tube('key bit', [end(r), end(r, .012)], .0030, M[m_], 6)
    if i == 8:
        gnome(DOOR, (mid + .002, lid - .040, at + .002), .30)
        DOOR.box('gnome board', (mid - .045, lid - .062, at - .004), (mid + .045, lid - .004, at + .002), M['wood'], .002)
    # Behind it: each room has one thing that stands for it.
    floor_ = at + .001 if up else z0 + .001
    lamp = bpy.data.lights.new('bank lamp', 'AREA')
    lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = 'RECTANGLE', min(.26, b - a), .05, 1.1 if not up else .32, WARM
    item = bpy.data.objects.new('bank lamp', lamp)
    item.location = ((a + mid + .06) / 2, lid + .05, z1 - .010)
    item.rotation_euler = (.5, 0, 0)
    item.visible_camera = False
    INSIDE.collection.objects.link(item)
    if up:
        INSIDE.box('board inside', (a, lid + .01, at - .008), (mid + .074, -.02, at), M['wood'], .002)
    INSIDE.tube('hinge', [(a + .004, lid - .009, z0 + .006), (a + .004, lid - .009, z1 - .006)], .006, M['steel'], 8)
    if i == 0:
        enamel_mug(INSIDE, (mid - .016, -.16, floor_), .95, -.35)
        for k, lean in enumerate((-.25, .1, .35)):
            INSIDE.tube('pencil', [(mid - .012, -.16, floor_ + .03), (mid - .012 + .11 * math.sin(lean), -.16, floor_ + .03 + .10 * math.cos(lean))], .004, M[('yellow', 'red', 'wood')[k]], 6)
    if i == 1:
        INSIDE.ball('ball', (mid - .005, -.17, floor_ + .055), .055, 1.2, 5)
    if i == 2:
        for k, m in enumerate(('cloth', 'clubCloth', 'clubCloth', 'cloth')):
            INSIDE.box('folded shirt', (mid - .060, -.25, floor_ + .020 * k), (mid + .046, -.08, floor_ + .020 * k + .018), M[m], .008)
    if i == 3:
        INSIDE.box('suitcase', (mid - .062, -.24, floor_), (mid + .050, -.14, floor_ + .078), M['red'], .010)
        for dx in (-.036, .018):
            INSIDE.box('belt', (mid + dx, -.243, floor_), (mid + dx + .010, -.138, floor_ + .080), M['brass'], .002)
        INSIDE.tube('suitcase handle', [(mid - .028, -.19, floor_ + .078), (mid - .022, -.19, floor_ + .096), (mid + .012, -.19, floor_ + .096), (mid + .018, -.19, floor_ + .078)], .004, M['dark'], 8)
    if i == 4:
        cup(INSIDE, (mid - .006, -.18, floor_), .58)
    if i == 5:
        INSIDE.box('dice', (mid - .050, -.24, floor_), (mid + .002, -.188, floor_ + .052), M['white'], .008, turn=.4)
        INSIDE.box('dice', (mid + .004, -.17, floor_), (mid + .050, -.124, floor_ + .046), M['clubGloss'], .008, turn=-.3)
        for dx, dz in ((-.036, .039), (-.010, .012), (-.024, .026)):
            INSIDE.round('pip', (mid + dx, -.245 + (dx + .05) * .05, floor_ + dz), .0045, M['black'])
    if i >= 6:
        for dx, h in ((-.034, 0), (-.034, .030), (.022, 0)):
            INSIDE.tube('tape roll', [(mid + dx + .024 * math.cos(t), -.18 + .024 * math.sin(t), floor_ + .014 + h) for t in np.linspace(0, math.tau, 30)], .012, M['tape' if h == 0 else 'clubCloth'], 10)


def plain_wall(s):
    """Nothing but painted blocks and the light of one lamp: things may hang in front of it and keep their peace."""
    surface(s, 'wall', -3, 3, 0, 4, 0, blocks('blocks', PETROL))
    s.box('floor', (-3, -9.5, -.1), (3, .1, 0), M['wood'], 0)
    s.box('ceiling', (-3, -9.5, 3.9), (3, .1, 4), M['cream'], 0)
    s.box('back', (-3, -9.6, 0), (3, -9.5, 4), M['cream'], 0)
    for side in (-3.05, 3.0):
        s.box('side', (side, -9.5, 0), (side + .05, .1, 4), M['cream'], 0)
    for px, y in ((-1.2, -2.4), (1.0, -2.6), (-.2, -5.5)):
        s.box('tube light', (px - 1.0, y - .07, 3.80), (px + 1.0, y + .07, 3.86), M['ceilingLight'], 0)
    for px in ((-.02,) if PLACE == 'plain' else (-.75, .62)):
        gooseneck(s, px, VIEW['at'][2] + 9 * VIEW['top'] + (.02 if PLACE == 'plain' else -.04), .42, .16)


def shelf(s):
    """One thing the phone shows whole: the gnome on his board, with the cup nobody may dust."""
    top = 1.33
    s.box('board', (-.325, -.19, top - .028), (.325, -.004, top), M['wood'], .007)
    for px in (-.22, .22):
        s.box('bracket', (px - .010, -.15, top - .046), (px + .010, -.002, top - .028), M['brass'], .003)
        s.box('bracket', (px - .010, -.016, top - .135), (px + .010, -.002, top - .028), M['brass'], .003)
    gnome(s, (-.155, -.10, top), .98)
    cup(s, (.055, -.10, top), .92)
    cup(s, (.165, -.085, top), .60)
    s.ball('ball', (.262, -.095, top + .048), .048, .9, 6)
    s.box('back', (-3, -9.6, 0), (3, -9.5, 4), M['cream'], 0)
    s.box('ceiling', (-3, -9.5, 3.9), (3, .1, 4), M['cream'], 0)
    for px, y in ((-1.0, -2.0), (.6, -2.2), (-.2, -5.5)):
        s.box('tube light', (px - 1.0, y - .07, 3.40), (px + 1.0, y + .07, 3.46), M['ceilingLight'], 0)
    area(s, 'lamp', (-.3, -.75, 2.1), (.3, .3), WARM, 11, (.25, .62, -.75))


def hanging_shirt(s, hook, size, body, trim):
    """One football shirt out of one piece: body and sleeves are blown up, melted together where they are sewn, and then pulled into folds.
    `hook` is the middle of the collar. Cuffs and collar come from `trim`, the line between them is measured on the sleeve, not on the mesh."""
    around = np.linspace(0, math.tau, 64, endpoint=False)
    rows = [(.004, .050, .034), (-.004, .078, .042), (-.020, .118, .050), (-.040, .158, .055), (-.062, .188, .057), (-.095, .206, .058), (-.15, .210, .060), (-.26, .208, .064), (-.42, .212, .066), (-.56, .219, .066), (-.695, .226, .064), (-.700, .222, .058)]
    fine = np.linspace(0, len(rows) - 1, 70)
    rows = np.array([[np.interp(t, range(len(rows)), [r[k] for r in rows]) for k in range(3)] for t in fine])
    body_ = [[(w * np.sign(math.cos(k)) * abs(math.cos(k)) ** .92, d * math.sin(k), h) for k in around] for h, w, d in rows]
    verts, faces = [], []

    def loft(rings):
        start, n, m = len(verts), len(rings), len(rings[0])
        for ring in rings:
            verts.extend(ring)
        faces.extend((start + i * m + j, start + i * m + (j + 1) % m, start + (i + 1) * m + (j + 1) % m, start + (i + 1) * m + j) for i in range(n - 1) for j in range(m))
        faces.extend((tuple(start + j for j in reversed(range(m))), tuple(start + (n - 1) * m + j for j in range(m))))

    loft(body_)
    axes = []
    for side in (-1, 1):
        a, b = np.array((side * .125, 0, -.108)), np.array((side * .322, -.006, -.318))
        along = (b - a) / np.linalg.norm(b - a)
        up = np.array((along[2] * -side, 0, along[0] * side))
        rings = []
        for t in np.linspace(0, 1, 26):
            high, deep = np.interp(t, (0, .35, 1), (.064, .076, .080)), np.interp(t, (0, .4, 1), (.046, .047, .040))
            rings.append([tuple(a + (b - a) * t + up * high * math.cos(k) + np.array((0, 1, 0)) * deep * math.sin(k)) for k in around])
        loft(rings)
        axes.append((side, a, along, up, float(np.linalg.norm(b - a))))
    item = s.mesh('shirt', verts, faces, body, 0)
    melt = item.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size, melt.use_smooth_shade = 'VOXEL', .0042, True
    soft = item.modifiers.new('soft', 'SMOOTH')
    soft.factor, soft.iterations = .5, 26
    ready = item.evaluated_get(bpy.context.evaluated_depsgraph_get())
    data = bpy.data.meshes.new_from_object(ready)
    bpy.data.objects.remove(item)
    p = np.empty(len(data.vertices) * 3, np.float32)
    data.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3).astype(float)
    normal = np.empty(len(p) * 3, np.float32)
    data.vertices.foreach_get('normal', normal)
    normal = normal.reshape(-1, 3)
    x, z = p[:, 0], p[:, 2]
    fold, cuff = np.zeros(len(p)), np.full(len(p), -1.0)
    on_sleeve = np.zeros(len(p))
    for side, a, along, up, far in axes:
        rel = p - a
        t, across = rel @ along, rel @ up
        near = (np.sign(x) == side) & (np.abs(across) < .105) & (np.abs(x) > .185)
        mine = smooth(.10, .16, t) * near
        on_sleeve = np.maximum(on_sleeve, mine)
        cuff = np.where(near & (t > .15), t - (far - .034), cuff)
        # Creases where the sleeve hangs down from the shoulder, deepest under the arm.
        crease = np.sin(46 * t + 20 * across * np.abs(across) * 60 + 1.3 * side) * smooth(.05, -.07, across) * smooth(.09, .15, t) * smooth(far - .02, far - .08, t)
        long_ = np.sin(75 * across + 9 * t + side) * smooth(.12, .24, t) * smooth(far + .01, far - .05, t)
        fold += (.0036 * crease + .0026 * long_) * near
        # Tension from the armpit to the middle of the body.
        px, pz = side * .205, -.215
        r, angle = np.hypot(x - px, z - pz), np.arctan2(z - pz, (px - x) * side)
        fan = np.sin(7.5 * angle + .9 * side + 7 * r) * smooth(.01, .06, r) * np.exp(-((r - .05) / .075) ** 2) * smooth(1.3, .5, np.abs(angle + .25))
        fold += .0048 * fan * (1 - mine) * (np.sign(x) == side)
    drape = (np.sin(31 * x + 1.5 * np.sin(5.2 * z + .8) + .4) + .55 * np.sin(57 * x - 4 * z + 1.7)) * smooth(-.22, -.66, z)
    sling = np.exp(-((z + .045 + 1.7 * x * x + .10 * x) / .017) ** 2) - .8 * np.exp(-((z + .085 + 1.9 * x * x - .06 * x) / .020) ** 2)
    fold += (1 - on_sleeve) * (.0092 * drape + .0046 * sling * smooth(.15, .05, np.abs(x)))
    fold += .0016 * np.sin(17 * x + 23 * z) * np.sin(29 * z - 11 * x + 2)
    fold += .0030 * smooth(-.004, .0, cuff) * (cuff > -.5)
    hem = np.abs(z + .672)
    fold -= .0022 * np.exp(-(hem / .0022) ** 2)
    p = (p + normal * fold[:, None]) * size + np.array(hook)
    data.vertices.foreach_set('co', p.astype(np.float32).ravel())
    mark = data.attributes.new('cuff', 'FLOAT', 'POINT')
    mark.data.foreach_set('value', (cuff * 100).astype(np.float32))
    data.materials.clear()
    data.materials.append(body)
    data.polygons.foreach_set('use_smooth', [True] * len(data.polygons))
    s.collection.objects.link(bpy.data.objects.new('shirt', data))
    ring = lambda w, d, h, dip: [(hook[0] + w * size * math.cos(k), hook[1] + d * size * math.sin(k), hook[2] + (h - dip * max(0, -math.sin(k))) * size) for k in around]
    s.grid('collar', [ring(.064, .040, -.018, .010), ring(.071, .047, -.010, .010), ring(.070, .047, .010, .007), ring(.063, .041, .016, .006), ring(.057, .035, .010, .006), ring(.056, .034, -.022, .006)], trim, close_v=True, angle=180)
    s.grid('neck', [ring(.056, .034, -.004, .006), ring(.002, .002, -.006, .0)], M['dark'], close_v=True, angle=180)


def shirt_cloth(name, color, trim, hook, size, band=0.0):
    """Knitted cloth in club colour (`color` None) or another one: a sash if asked for, cuffs in the second colour, and the seam between them."""
    g = Nodes(name)

    def paint(value):
        node = g.add('RGB')
        if value is None:
            CLUB_NODES.append(node)
        else:
            node.outputs[0].default_value = rgba(value)
        return node.outputs[0]
    math_ = lambda op, *v: g.add('Math', dict(enumerate(v)), operation=op).outputs[0]
    at = g.add('SeparateXYZ', {0: g.add('NewGeometry').outputs['Position']}).outputs
    tint = paint(color)
    if band:
        # Seen from behind: right shoulder to left hip.
        far = math_('ABSOLUTE', math_('ADD', math_('MULTIPLY', math_('SUBTRACT', at[0], hook[0]), .80), math_('MULTIPLY', math_('ADD', at[2], .36 * size - hook[2]), -.60)))
        dark = g.add('MapRange', {'Value': far, 'From Min': band * size, 'From Max': (band + .0015) * size, 'To Min': .42, 'To Max': 1}).outputs[0]
        tint = g.add('VectorMath', {0: tint, 1: dark}, operation='MULTIPLY').outputs[0]
    cuff = g.add('Attribute', attribute_name='cuff', attribute_type='GEOMETRY').outputs['Fac']
    on = g.add('MapRange', {'Value': cuff, 'From Min': 0, 'From Max': .12}).outputs[0]
    seam = g.add('MapRange', {'Value': math_('ABSOLUTE', cuff), 'From Min': .05, 'From Max': .22, 'To Min': .55, 'To Max': 1}).outputs[0]
    tint = g.add('Mix', {0: on, 6: tint, 7: paint(trim)}, data_type='RGBA').outputs[2]
    tint = g.add('VectorMath', {0: tint, 1: seam}, operation='MULTIPLY').outputs[0]
    place = g.add('TexCoord').outputs['Object']
    knit = g.add('TexWave', {'Vector': place, 'Scale': 150, 'Distortion': 1.0, 'Detail': 1}, wave_type='BANDS', bands_direction='X').outputs['Fac']
    worn_ = g.add('MapRange', {'Value': g.add('TexNoise', {'Vector': place, 'Scale': 11, 'Detail': 4}).outputs['Fac'], 'From Min': .3, 'From Max': .7, 'To Min': .90, 'To Max': 1.03}).outputs[0]
    tint = g.add('VectorMath', {0: tint, 1: worn_}, operation='MULTIPLY').outputs[0]
    return g.finish(g.add('BsdfPrincipled', {'Base Color': tint, 'Roughness': .72, 'Sheen Weight': .22, 'Sheen Roughness': .4, 'Normal': g.add('Bump', {'Height': knit, 'Distance': .0006, 'Strength': .6}).outputs[0]}).outputs[0])


def hanger(s, hook, size):
    """Wood that carries the shoulders; the wire bends over the rail."""
    x, y, z = hook
    s.tube('hanger wire', [(x, y, z - .01 * size), (x, y, z + .050 * size), (x + .006 * size, y, z + .066 * size), (x + .022 * size, y, z + .074 * size), (x + .036 * size, y, z + .062 * size), (x + .034 * size, y, z + .048 * size)], .0032 * size, M['steel'], 10)


def jersey(s, hook, body, trim):
    """The shirts in his locker: one of the home kit, one of the away kit."""
    home = body is M['clubCloth']
    white = srgb('#ece7da')
    place = (hook[0], hook[1], hook[2] - .005)
    hanging_shirt(s, place, .98, shirt_cloth('home' if home else 'away', None if home else white, white if home else None, place, .98), M['cloth'] if home else M['clubCloth'])
    hanger(s, place, .98)


def lamps(s):
    """The same light as in the rooms for things that stand alone: a warm lamp from the upper left and the tubes behind the viewer."""
    s.box('back', (-3, -9.6, 0), (3, -9.5, 4), M['cream'], 0)
    s.box('ceiling', (-3, -9.5, 3.9), (3, .1, 4), M['cream'], 0)
    for px, y in ((-1.0, -2.0), (.6, -2.2), (-.2, -5.5)):
        s.box('tube light', (px - 1.0, y - .07, 3.40), (px + 1.0, y + .07, 3.46), M['ceilingLight'], 0)
    area(s, 'lamp', (-.55, -1.0, VIEW['at'][2] + 1.15), (.35, .35), WARM, 26, (.35, .62, -.75))


def jersey_alone(s):
    """Plain cloth: pattern, colours, name and number are laid over it by the game, so one picture is every shirt."""
    place = (0, -.085, 1.500)
    hanging_shirt(s, place, .845, shirt_cloth('home', None, srgb('#ece7da'), place, .845), M['cloth'])
    hanger(s, place, .845)
    lamps(s)
    area(s, 'rim', (.9, .25, 1.7), (.3, .8), (.78, .88, 1.0), 9, (-.9, -.35, -.35))


def net(s, k, cx, cz, r0):
    """Four lives of a net. 0: nobody has ever hit it, a spider has moved in. 1: new and tight. 2: stretched by many balls. 3: shot to pieces."""
    random_ = np.random.default_rng(40 + k)
    step, cord = (.040, .040, .046, .050)[k], (.0026, .0030, .0036, .0040)[k]
    cloth = M['white'] if k < 2 else M['old cord']
    tear = (.012, -.014)
    torn = lambda u, v: k == 3 and math.hypot((u - tear[0]) / 1.12, v - tear[1]) < .074 + .012 * math.sin(5 * math.atan2(v - tear[1], u - tear[0]) + 1)

    def place(u, v):
        r2 = (u * u + v * v) / r0 ** 2
        belly = (.05, .05, .125, .10)[k] * (1 - min(1, r2)) ** (1 if k < 2 else .8)
        pull = (0, 0, .24, .10)[k] * (1 - min(1, r2))
        sag = (0, 0, .020, .012)[k] * (1 - min(1, r2))
        return (cx + u * (1 + pull), .030 + belly, cz + v * (1 + pull) - sag)
    cut = []
    for side in (-1, 1):
        for off in np.arange(-6 * step, 6.5 * step, step):
            run, ends = [], []
            for w in np.linspace(-r0, r0, 90):
                u, v = w, side * w + off
                if k >= 2:
                    v += .0035 * math.sin(34 * w + 9 * off)
                if math.hypot(u, v) < r0 + .004 and not torn(u, v):
                    run.append((u, v))
                elif run:
                    if torn(u, v):
                        cut.append(run[-1])
                    ends.append(run)
                    run = []
            for one in ends + ([run] if run else []):
                if len(one) > 2:
                    s.tube('net', [place(u, v) for u, v in one], cord, cloth, 7)
    if k == 3:
        # What is left of it hangs down, and every cord has come undone at its end.
        for i, (u, v) in enumerate([c for c in cut if c[1] > tear[1] - .01]):
            start, lean, long_ = np.array(place(u, v)), random_.uniform(-.25, .25), random_.uniform(.030, .062)
            path = [tuple(start + np.array((lean * long_ * q + .006 * math.sin(6 * q + i), -.02 * q, -long_ * q))) for q in np.linspace(0, 1, 9)]
            s.tube('loose cord', path, cord, cloth, 7)
            for spread in (-.007, 0, .007):
                end = np.array(path[-1])
                s.tube('fray', [tuple(end), tuple(end + np.array((spread, -.002, -.011)))], .0012, cloth, 5)
    if k == 0:
        hub = np.array((cx - .034, .012, cz + .030))
        spokes = [hub + np.array((math.cos(t) * r, 0, math.sin(t) * r)) for t, r in ((.2, .165), (.95, .118), (1.6, .112), (2.3, .102), (3.0, .108), (3.75, .112), (4.5, .150), (5.4, .175))]
        for end in spokes:
            s.tube('web', [tuple(hub), tuple(end)], .0011, M['web'], 5)
        for q in (.16, .30, .46, .64, .84):
            for one, other in zip(spokes, spokes[1:] + spokes[:1]):
                a, b = hub + (one - hub) * q, hub + (other - hub) * q
                s.tube('web', [tuple(a), tuple((a + b) / 2 + (hub - (a + b) / 2) * .14), tuple(b)], .0009, M['web'], 5)
        body = hub + np.array((.066, -.014, -.066))
        s.tube('web', [tuple(hub + np.array((.066, -.006, .030))), tuple(body)], .0009, M['web'], 5)
        s.round('spider', tuple(body + np.array((0, 0, -.010))), .0115, M['black'], 14)
        s.round('spider', tuple(body), .0070, M['black'], 12)
        for side in (-1, 1):
            for up in (.014, .006, -.004, -.013):
                s.tube('leg', [tuple(body), tuple(body + np.array((side * .016, -.004, up + .006))), tuple(body + np.array((side * .025, 0, up - .009)))], .0012, M['black'], 5)


def token(s):
    """The tag from the cloakroom: a stamped disc of worn steel with a ring of club enamel, on a split ring and a strap of club cloth. The number is stamped in by the page."""
    cz, r = 1.170, .086
    ring = np.linspace(0, math.tau, 140, endpoint=False)
    grain = lambda t: .0006 * np.sin(61 * t) + .0005 * np.sin(97 * t + 2)
    disc = lambda rows, m, name: s.grid(name, [[(q * math.cos(t) + grain(t) * (q > .08), y, cz + q * math.sin(t)) for t in ring] for q, y in rows], m, close_v=True, angle=32)
    disc([(r, .004), (r, -.004), (r - .003, -.007), (r - .009, -.007), (r - .011, -.0045)], M['token'], 'rim')
    disc([(r - .011, -.0045), (r - .0235, -.0045)], M['clubGloss'], 'enamel')
    disc([(r - .0235, -.0045), (r - .0245, -.0065), (r - .0275, -.0065), (r - .0285, -.004), (.0001, -.004)], M['token'], 'face')
    s.tube('eye', [(.0125 * math.cos(t), -.001, cz + r + .006 + .0125 * math.sin(t)) for t in np.linspace(0, math.tau, 41)], .0042, M['token'], 12)
    s.tube('split ring', [(.021 * math.cos(t), .004 * math.sin(t * 2), cz + r + .032 + .021 * math.sin(t)) for t in np.linspace(0, math.tau, 61)], .0026, M['steel'], 10)
    top = cz + r + .053
    bend = [(.0055 * math.sin(t), top - .0005 - .0055 * math.cos(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 11)]
    way = [(-.0055 - .002 * math.sin(6 * h), top + .060 * h) for h in np.linspace(1, .04, 14)] + bend + [(.0055, top + .060 * h) for h in np.linspace(.04, 1, 14)]
    s.grid('strap', [[(u + .003 * math.sin(40 * (z - top)), y, z) for u in np.linspace(-.0135, .0135, 8)] for y, z in way], M['clubCloth'], angle=180)
    for z in (top + .016, top + .019):
        s.box('seam', (-.0115, -.0085, z), (.0115, -.0065, z + .0012), M['cloth'], .0003)
    lamps(s)
    area(s, 'window on the steel', (-.5, -1.4, 1.9), (1.1, .5), (.90, .95, 1.0), 17, (.35, 1, -.52))


def goalwall(s):
    """Boards between two posts, and what gets sawn out of them. Value decides how large a hole is shown, so holes are pictures of their own."""
    greens = [plain('board', srgb(c), .62, wear=.30, scale=7, bump=.002) for c in ('#2d6a57', '#316f5c', '#2a6452')]
    raw = plain('sawn wood', srgb('#dcae72'), .8, wear=.4, scale=26, bump=.003)
    random_ = np.random.default_rng(3)
    wide = 1.56 / 9
    for i in range(9):
        a = -.78 + wide * i
        s.box('plank', (a + .0015, -.05 + random_.uniform(0, .004), .50), (a + wide - .0015, -.01, 1.46), greens[i % 3], .004)
        for zz in (.545, 1.40):
            for dx in (.04, wide - .04):
                s.round('nail', (a + dx, -.049, zz + random_.uniform(-.006, .006)), .0045, M['steel'])
    s.box('dark', (-.78, -.008, .50), (.78, 0, 1.46), M['black'], 0)
    for px in (-.80, .80):
        s.tube('post', [(px, -.055, .462), (px, -.055, 1.475)], .030, M['line'], 28)
    for zz in (1.465, .480):
        s.tube('bar', [(-.83, -.058, zz), (.83, -.058, zz)], .030, M['line'], 28)
    for k, cx in enumerate((-.68, -.34, 0, .34)):
        cz, r0, ring = .245, .140, np.linspace(0, math.tau, 120, endpoint=False)
        rough = .0016 * np.sin(23 * ring) + .0012 * np.sin(41 * ring + 1)
        chewed = (0, 0, .0016, .0045)[k] * (np.sin(9 * ring + k) * np.sin(17 * ring))
        s.grid('sawn edge', [[(cx + (r + (e + c) * w) * math.cos(t), y, cz + (r + (e + c) * w) * math.sin(t)) for t, e, c in zip(ring, rough, chewed)] for r, y, w in ((r0 + .020, -.046, 0), (r0 + .016, -.051, .3), (r0 + .004, -.050, 1), (r0 + .001, -.046, 1), (r0, .045, 1))], raw, close_v=True, angle=50)
        s.lathe('behind', [(0, 0), (r0 + .01, 0), (r0 + .01, .20)], (0, 0, 0), M['dark'])
        item = list(s.collection.objects)[-1]
        item.data.transform(mathutils.Matrix.Translation((cx, .24, cz)) @ mathutils.Matrix.Rotation(math.pi / 2, 4, 'X'))
        net(s, k, cx, cz, r0)
    s.ball('spare ball', (.68, -.15, .245), .118, 2.0, 8)
    lamps(s)
    area(s, 'into the holes', (-.25, -1.3, 1.1), (.5, .5), (1, .9, .76), 11, (.1, .9, -.6))


def doors(s):
    """The staff's doors once more, small and upright: the bar at the bottom of the phone."""
    lid, pitch = -BANK, .16
    s.box('wall of doors', (-3, lid + .03, .5), (3, lid + .05, .913), M['club'], 0)
    s.box('wall of doors', (-3, lid + .03, 1.088), (3, lid + .05, 1.5), M['club'], 0)
    s.box('bank back', (-3, -.02, .5), (3, .0, 1.5), plain('bank inside', srgb('#7f6a4a'), .6, wear=.25, scale=5), 0)
    for i in range(9):
        a = -.72 + pitch * i + .006
        s.box('between', (a - .012, lid, .8), (a, -.01, 1.2), M['club'], .003)
        door(i, a, a + pitch - .012, .914, 1.086, lid, .052, a + pitch / 2 - .006)
    s.box('between', (.708, lid, .8), (.74, -.01, 1.2), M['club'], .003)
    s.box('ledge', (-3, lid - .012, .84), (3, -.01, .9135), M['club'], .004)
    s.box('lintel', (-3, lid - .004, 1.0865), (3, -.01, 1.16), M['club'], .004)
    lamps(s)


def locker(s):
    """px = (x + 2.56) * 375 on the wall; the open one on the left is his, the rest carries the papers."""
    x = lambda px: px / 375 - 2.56
    wall = blocks('cream blocks', CREAM)
    surface(s, 'wall', -4, 4, 0, 3.6, 0, wall)
    floor = Painting((-4, -9), (4, .1), 130, FLOOR, .42)
    broad, fine = fbm(floor.shape, (8, 9)), fbm(floor.shape, (90, 100), 3)
    floor.rgb *= (.82 + .26 * broad + .12 * fine)[..., None]
    damp = smooth(.50, .66, broad)
    floor.r = .38 - .20 * damp + .1 * (fine - .5)
    floor.h = .0016 * fine
    s.mesh('floor', [(-4, -9, 0), (4, -9, 0), (4, .05, 0), (-4, .05, 0)], [(0, 1, 2, 3)], painted('floor', floor, (0, 1)), 0)
    high, deep = 2.08, .50
    M['locker'] = plain('steel blue', srgb('#86abc9'), .40, wear=.16, scale=5, coat=.25)
    area(s, 'window light', (-3.2, -5.5, 2.9), (2.4, 1.6), (.78, .88, 1.0), 210, (.45, 1, -.32))
    front = -deep
    s.box('plinth', (-4, front + .03, 0), (4, 0, .09), M['dark'], .004)
    s.box('roof', (-4, front - .012, high - .012), (4, 0, high + .03), M['locker'], .008)
    s.box('club rail', (-4, front - .016, high + .03), (4, 0, high + .075), M['club'], .006)
    wide = .56
    opened = (x(112), x(112) + .98)
    edges = [opened[1] + wide * i for i in range(7)]
    spans = [(a, a + wide) for a in edges] + [(opened[0] - wide, opened[0])]
    for i, (a, b) in enumerate(spans):
        s.box('locker', (a + .004, front + .02, .09), (b - .004, 0, high), M['locker'], .006)
        n, m = 70, 24
        u, v = np.linspace(a + .012, b - .012, m), np.linspace(.115, high - .03, n)
        dent = np.zeros((n, m))
        if i == 3:
            d = np.hypot(u[None] - (a + b) / 2 + .03, v[:, None] - .52)
            dent = .035 * np.exp(-(d / .085) ** 2)
        s.grid('door', [[(u[k], front + dent[j, k], v[j]) for k in range(m)] for j in range(n)], M['locker'], angle=40)
        for zz in (1.93, 1.96, 1.99):
            s.box('slit', (a + .17, front - .004, zz), (b - .17, front + .004, zz + .010), M['black'], 0)
        s.box('handle', (a + .05, front - .024, 1.02), (a + .07, front, 1.18), M['steel'], .004)
    # His own: open, the door swung to the left, and everything in it says who he is.
    a, b = opened
    inside = plain('locker inside', srgb('#48697a'), .5, wear=.2, scale=5)
    s.box('inside back', (a, -.03, .09), (b, 0, high), inside, 0)
    for px in (a, b - .015):
        s.box('inside wall', (px, front + .004, .09), (px + .015, 0, high), M['locker'], .003)
    s.box('inside floor', (a, front + .01, .09), (b, 0, .125), M['locker'], .003)
    shelf = 1.74
    s.box('shelf', (a + .015, front + .03, shelf), (b - .015, 0, shelf + .018), M['locker'], .003)
    s.tube('rod', [(a + .015, -.24, shelf - .06), (b - .015, -.24, shelf - .06)], .010, M['steel'], 10)
    hook = (a + .33, -.24, shelf - .075)
    jersey(s, hook, M['clubCloth'], M['cloth'])
    s.tube('hanger', [(hook[0] - .17, -.24, hook[2] - .09), (hook[0], -.24, hook[2] - .02), (hook[0] + .17, -.24, hook[2] - .09)], .006, M['wood'], 8)
    jersey(s, (a + .70, -.20, shelf - .075), M['cloth'], M['clubCloth'])
    # On the shelf: the ball of his first hat-trick, tape, a cup nobody is allowed to dust.
    s.ball('hat-trick ball', (a + .17, -.24, shelf + .018 + .11), .11, 1.3, 7)
    cup(s, (a + .46, -.20, shelf + .018), .9)
    for dx, h in ((.64, 0), (.64, .032), (.73, 0)):
        s.tube('tape roll', [(a + dx + .036 * math.cos(t), -.30 + .036 * math.sin(t), shelf + .034 + h) for t in np.linspace(0, math.tau, 40)], .014, M['tape'], 12)
    s.box('box', (a + .80, -.34, shelf + .018), (a + .955, -.10, shelf + .16), M['clubCloth'], .01)
    # Below: two pairs of boots, and the towel.
    for dx, turn, m in ((.16, .25, 'red'), (.31, .05, 'red'), (.62, -.15, 'yellow'), (.76, -.3, 'yellow')):
        boot(s, (a + dx, -.30, .125), turn, M[m])
    # Pictures on the back: his mother, his first team, the goal. Small and crooked.
    for dx, z0, w, h, tilt, m in ((.86, 1.36, .12, .15, .06, 'photo'), (.85, 1.17, .13, .10, -.07, 'blue')):
        s.box('print', (a + dx - w / 2, -.036, z0), (a + dx + w / 2, -.03, z0 + h), M['white'], 0, tilt=tilt)
        s.box('print picture', (a + dx - w / 2 + .010, -.038, z0 + .016), (a + dx + w / 2 - .010, -.032, z0 + h - .010), M[m], 0, tilt=tilt)
    # The door.
    c, d = math.cos(1.95), math.sin(1.95)
    size = b - a - .02
    door = lambda u, v, out=0.0: (a + .004 + (u * c - out * d) * .62, front - .002 - u * d * .62 - out * c * .62, v)
    s.grid('open door', [[door(size * k, v) for k in np.linspace(0, 1, 6)] for v in np.linspace(.115, high - .03, 10)], M['locker'], angle=40)
    s.grid('open door back', [[door(size * k, v, .02) for k in np.linspace(0, 1, 6)] for v in np.linspace(.115, high - .03, 10)], M['locker'], angle=40)
    # A bench in front, cut by the edge of the picture.
    for i in range(3):
        s.box('slat', (x(-60), -1.66 + i * .11, .425), (x(318), -1.56 + i * .11, .46), M['wood'], .008)
    for px in (x(40), x(285)):
        s.tube('leg', [(px, -1.60, 0), (px, -1.60, .43)], .018, M['dark'], 10)
        s.tube('leg', [(px, -1.40, 0), (px, -1.40, .43)], .018, M['dark'], 10)
    s.box('kit bag', (x(20), -1.62, .46), (x(190), -1.40, .70), M['clubCloth'], .08)
    enamel_mug(s, (x(262), -1.50, .46), 1.15, -.3)
    s.ball('floor ball', (x(655), -.86, .11), .11, 2.1, 7)
    for px in (330, 900, 1450):
        gooseneck(s, x(px), 2.40, .44, .30)
    s.box('ceiling', (-4, -9.5, 3.5), (4, .1, 3.6), M['cream'], 0)
    s.box('back', (-4, -9.6, 0), (4, -9.5, 3.6), M['cream'], 0)
    for side in (-4.05, 4.0):
        s.box('side', (side, -9.5, 0), (side + .05, .1, 3.6), M['cream'], 0)
    for px, y in ((-1.6, -2.8), (1.3, -3.0), (0, -6)):
        s.box('tube light', (px - 1.1, y - .07, 3.38), (px + 1.1, y + .07, 3.44), M['ceilingLight'], 0)


def glare(light):
    """Only the lamps bloom; no evening air in here."""
    bright = np.minimum(np.maximum(0, light - 2.2), 30)
    for sigma, share in ((.0022, .10), (.010, .07), (.045, .050), (.12, .030)):
        light = light + share * blur(bright, sigma * light.shape[1]) * np.array((1.0, .92, .78))
    return light


def furnish():
    global DOOR, INSIDE
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item)
    scene = settings()
    materials()
    M['coffee'] = plain('coffee', (.030, .013, .006), .15, wear=.2)
    M['old cord'] = plain('old cord', srgb('#eadfc0'), .9, wear=.30, scale=40)
    M['web'] = plain('web', (.9, .92, .95), .5, emission=.25)
    M['token'] = plain('token steel', srgb('#dfe4e2'), .36, metallic=1, wear=.30, scale=34, bump=.0009)
    room, DOOR, INSIDE = Shapes('room'), Shapes('doors'), Shapes('behind the doors')
    world = bpy.data.worlds.new('dark')
    scene.world = world
    world.color = (0, 0, 0)
    {'office': office, 'locker': locker, 'plain': plain_wall, 'plainflat': plain_wall, 'shelf': shelf, 'doors': doors, 'goalwall': goalwall, 'jersey': jersey_alone, 'token': token}[PLACE](room)
    eye = camera()
    club(.80)
    if PLACE in ('shelf', 'goalwall', 'jersey', 'token'):
        scene.render.film_transparent = True
        near = render('back')
        club(0)
        black = render('back-black', 1, max(16, SAMPLES * 2 // 3))
        alpha = near[..., 3]
        solid = near[..., :3] / np.maximum(alpha, 1e-3)[..., None]
        save(f'{PLACE}-back', np.concatenate([tone(solid, EXPOSURE), alpha[..., None]], 2))
        save(f'{PLACE}-club', club_share(near[..., :3], black[..., :3], near[..., :3]) * smooth(.3, .9, alpha)[..., None])
        return
    for name, shut, samples in (('', True, SAMPLES), ('-open', False, SAMPLES)):
        if not shut and PLACE not in ('office', 'doors'):
            break
        DOOR.collection.hide_render, INSIDE.collection.hide_render = not shut, shut
        club(.80)
        plainly = render('back' + name, 1, samples)[..., :3]
        shown = glare(plainly)
        cut = lambda image: image
        if not shut and PLACE == 'office':
            # Only the corner with the lockers: one picture of all seven, open.
            k = WIDTH * SCALE / 1920
            rows, columns = slice(round(180 * k), round(860 * k)), slice(0, round(236 * k))
            cut = lambda image: image[rows, columns]
        save(f'{FORMAT}-back{name}', cut(tone(shown, EXPOSURE)))
        if 'club' in LAYERS:
            club(0)
            without = render('back-black' + name, 1, max(16, SAMPLES * 2 // 3))[..., :3]
            club(.80)
            save(f'{FORMAT}-club{name}', cut(club_share(plainly, without, shown)))
    if 'probe' in LAYERS:
        probe(scene, eye, [])
    with open(os.path.join(OUT, f'{FORMAT}.json'), 'w') as file:
        json.dump({'size': [WIDTH, HEIGHT], 'camera': {'position': [VIEW['at'][0], VIEW['at'][2], -VIEW['at'][1]], 'yaw': 0,
                   'frustum': {'left': -VIEW['half'], 'right': VIEW['half'], 'top': VIEW['top'], 'bottom': round(BOTTOM, 5)}}, 'exposure': EXPOSURE, 'seconds': TIMES}, file, indent=1)
    print('TIMES', json.dumps(TIMES))


furnish()
