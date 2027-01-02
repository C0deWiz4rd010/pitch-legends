"""
The rooms behind the title menu and the small things of the menu kit that need a lamp: the coach's room (overview), the row
of lockers (player file), calm walls and the staff's doors for phones, the goal wall, the shirt and the cloakroom token.
Everything that models, paints and renders comes from build_tunnel.py beside this file; this one only furnishes.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_menu_places.py -- <out dir> <place> [scale=1] [samples=128] [layers=back,club,probe] [view=<folder with wide-back.png and wide-club.png of the tunnel>]

Places: office, locker, plain, plainflat, shelf, doors, goalwall, jersey, token. The office shows the pitch through its window
and needs the finished picture of the tunnel for it; without `view` the window stays dark.
Rooms of the career pages, each in four pictures (`pegs`, `pegs-flat`, `pegs-upright`, `pegs-foot`): pegs, tactics, cafe, shed, and from
menu_rooms.py desk, booth, workshop, fence, trophies, trophies-far, cage, pitch, pitch-evening, tailor, boots, boiler. `workshop-model-1` to
`workshop-model-5` is the ground of cardboard, one picture for each level. tools/menu-kit/pack-rooms.mjs packs them for app-room.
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

# ---- the views: straight at a wall, from nine metres, so that lines stay lines
FORMAT = PLACE
# A room of the menu is four pictures. The shell draws the strip under the ceiling and the lockers itself, so a room begins below the stripe of
# the office (z 2.39) and right of the lockers; `-flat` is for a phone held sideways, `-upright` for one held upright. `-foot` is what stands at
# the end of every page, cut out, so that no writing ever runs across it.
# room: metres per pixel of the large picture, lower edge of the foot, height of the eye for the foot
ROOMS = {'pegs': (1 / 600, .345, 1.55), 'tactics': (1 / 600, .345, 1.30), 'cafe': (1 / 950, 0, .10), 'shed': (1 / 600, -.045, 1.10),
         'desk': (1 / 950, 0, .10), 'booth': (1 / 600, .345, 1.55), 'workshop': (1 / 600, .345, 1.55), 'fence': (1 / 600, -.045, 1.10), 'trophies': (1 / 600, .345, 1.55), 'trophies-far': (1 / 600, -.045, 1.10),
         'cage': (1 / 600, -.045, 1.10), 'pitch': (1 / 600, 0, .16), 'pitch-evening': (1 / 600, 0, .16), 'tailor': (1 / 600, .345, 1.55), 'boots': (1 / 600, .345, 1.55), 'boiler': (1 / 600, -.045, 1.10)}
SHAPE = next((shape for shape in ('flat', 'upright', 'foot') if PLACE.endswith('-' + shape)), '')
ROOM = PLACE.removesuffix('-' + SHAPE) if SHAPE else PLACE
MODEL = int(PLACE[-1]) if PLACE.startswith('workshop-model-') else 0
TOP = 2.39


def room_view():
    metre, foot, eye = ROOMS[ROOM]
    size, x0, wide = {'': ((1660, 1080), -1.1633, 1660 / 600), 'flat': ((1688, 780), -.95, 1.90), 'upright': ((900, 1950), -.50, 1.0), 'foot': ((1660, 200), -1.1633, 1660 / 600)}[SHAPE]
    grow = metre * 600
    x0, wide = (x0 + wide / 2) - wide * grow / 2, wide * grow
    high = wide * size[1] / size[0]
    top = foot + high if SHAPE == 'foot' else TOP
    z = eye if SHAPE == 'foot' else 1.95 if grow == 1 else top - high / 2
    return dict(size=size, at=(x0 + wide / 2, -9.0, z), yaw=0, half=wide / 2 / 9, top=(top - z) / 9, outside=12)


VIEW = room_view() if ROOM in ROOMS else dict(size=(1400, 920), at=(0, -9.0, 1.0), yaw=0, half=.70 / 9, top=.46 / 9, outside=12) if MODEL else {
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
look_from(VIEW)
# What the picture shows of the wall, in metres.
X0, X1 = VIEW['at'][0] - 9 * VIEW['half'], VIEW['at'][0] + 9 * VIEW['half']
Z0, Z1 = VIEW['at'][2] + 9 * BOTTOM, VIEW['at'][2] + 9 * VIEW['top']
PROBE = (-1.1, -1.6, 1.2)
PETROL = srgb('#448d93')


def blocks(name, color, width=.40, row=.20, joint=.74, deep=-.004, dirty=.86):
    """Painted concrete blocks; the surface brings its uv in metres."""
    g = Nodes(name)
    uv = g.add('UVMap').outputs[0]
    stones = g.add('TexBrick', {'Vector': uv, 'Color1': rgba(color), 'Color2': rgba([c * .90 for c in color]), 'Mortar': rgba([c * joint for c in color]),
                                'Scale': 1, 'Mortar Size': .005, 'Mortar Smooth': .8, 'Brick Width': width, 'Row Height': row})
    grain = g.add('TexNoise', {'Vector': uv, 'Scale': 5, 'Detail': 6}).outputs['Fac']
    fine = g.add('TexNoise', {'Vector': uv, 'Scale': 90, 'Detail': 3}).outputs['Fac']
    dirt = g.add('MapRange', {'Value': grain, 'From Min': .3, 'From Max': .7, 'To Min': dirty, 'To Max': 1.04}).outputs[0]
    tint = g.add('VectorMath', {0: stones.outputs[0], 1: dirt}, operation='MULTIPLY').outputs[0]
    sunk = g.add('Math', {0: stones.outputs['Fac'], 1: deep}, operation='MULTIPLY').outputs[0]
    height = g.add('Math', {0: sunk, 1: g.add('Math', {0: fine, 1: .0012}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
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


# ---------------------------------------------------------------- the rooms of the career pages
def room_materials():
    steel = dict(metallic=1, wear=.20, scale=30)
    M['quiet tubes'] = glow('quiet tubes', (1, .86, .70), 4.2)
    for name, color, rough, more in (
            ('dark wood', '#5b3a22', .45, dict(wear=.35, scale=14)), ('terry', '#efe7d6', .95, dict(wear=.16, scale=60, bump=.004)), ('duck', '#f6bd2b', .32, dict(wear=.05, coat=.4)),
            ('orange', '#e5612a', .45, dict(wear=.14, scale=12)), ('aluminium', '#a9b0ad', .42, steel), ('frame', '#68767a', .38, dict(wear=.18, scale=14, coat=.2)),
            ('chalk white', '#eee9dc', .95, dict(wear=.15, scale=50, bump=.002)), ('chalk rose', '#d98a8f', .95, dict(wear=.15, scale=50, bump=.002)), ('chalk yellow', '#e6c664', .95, dict(wear=.15, scale=50, bump=.002)),
            ('chalk blue', '#86aec4', .95, dict(wear=.15, scale=50, bump=.002)), ('chalk green', '#8fb585', .95, dict(wear=.15, scale=50, bump=.002)), ('sponge', '#d9a441', .95, dict(wear=.4, scale=70, bump=.006)),
            ('china', '#f3eee0', .18, dict(wear=.03, coat=.6)), ('egg white', '#f7f2e4', .32, dict(wear=.05, scale=20, bump=.003)), ('yolk', '#f0a021', .14, dict(wear=.05, coat=.8)), ('sausage', '#9c4a2c', .30, dict(wear=.25, scale=30, coat=.4)),
            ('tomato', '#c93a26', .18, dict(wear=.08, coat=.7)), ('foam', '#e7d1ad', .8, dict(wear=.10, scale=60)), ('bean', '#b9532b', .25, dict(wear=.15, coat=.5)), ('hedgehog', '#c99b6c', .9, dict(wear=.15, scale=40)),
            ('crust', '#c07a35', .55, dict(wear=.22, scale=26, coat=.15)), ('crumb', '#ecd3a0', .9, dict(wear=.1)),
            ('key brass', '#a87a2a', .42, dict(wear=.30, scale=40, coat=.15)), ('key steel', '#8d9698', .40, dict(wear=.30, scale=40, coat=.15)),
            ('spikes', '#5a4230', .7, dict(wear=.5, scale=60)), ('net cord', '#d8cfb8', .9, dict(wear=.2, scale=40)), ('steel shelf', '#56777a', .45, dict(wear=.25, scale=8)), ('old floor', '#6e5547', .7, dict(wear=.35, scale=4, bump=.003))):
        M[name] = plain(name, srgb(color), rough, **more)


def put(s, make, *steps):
    """Builds something at the origin and brings it to its place: scale, turns and moves one after the other."""
    before = set(s.collection.objects)
    make()
    way = mathutils.Matrix()
    for step in steps:
        way = step @ way
    for item in set(s.collection.objects) - before:
        if item.type == 'MESH':
            item.data.transform(way)
        else:
            item.matrix_world = way @ item.matrix_world


MOVE = mathutils.Matrix.Translation
SIZE = lambda k: mathutils.Matrix.Scale(k, 4)
TURN = lambda angle, axis: mathutils.Matrix.Rotation(angle, 4, axis)


def blob(s, name, at, radii, material, tilt=0, sides=36):
    """An egg of any shape; `tilt` turns it about the line of sight."""
    t, a = np.linspace(.001, math.pi - .001, sides // 2), np.linspace(0, math.tau, sides, endpoint=False)
    c, d = math.cos(tilt), math.sin(tilt)
    rows = []
    for k in t:
        ring = []
        for q in a:
            x, y, z = radii[0] * math.sin(k) * math.cos(q), radii[1] * math.sin(k) * math.sin(q), -radii[2] * math.cos(k)
            ring.append((at[0] + x * c + z * d, at[1] + y, at[2] - x * d + z * c))
        rows.append(ring)
    return s.grid(name, rows, material, close_v=True, angle=180)


def daylight(s):
    """What the tubes behind the viewer and the cream walls around him give to everything; the office has the same box."""
    s.box('ceiling', (-3, -9.5, 3.4), (3, .1, 3.5), M['cream'], 0)
    s.box('floor', (-3, -9.5, -.1), (3, .1, 0), M['wood'], 0).visible_camera = False
    s.box('back', (-3, -9.6, 0), (3, -9.5, 3.4), M['cream'], 0)
    for side in (-3.05, 3.0):
        s.box('side', (side, -9.5, 0), (side + .05, .1, 3.4), M['cream'], 0)
    for px, y in ((-1.2, -2.4), (1.0, -2.6), (-.2, -5.5)):
        s.box('tube light', (px - 1.0, y - .07, 3.30), (px + 1.0, y + .07, 3.36), M['quiet tubes'], 0)
    # The picture is read from the left to the right, so the darker right side gets the window of the corridor.
    area(s, 'corridor', (.9, -4.6, 2.3), (2.6, 1.4), (1.0, .95, .86), FILL, (-.10, 1, -.24))


FILL = 58
# The wall carries white writing, so its paint is a little deeper than in the office, and deeper again where a phone sees only the lit top.
DEEPER = {'': .86, 'flat': .74, 'upright': .82}.get(SHAPE, .86)


def house(s, wall):
    """The light of the office: its lamps hang where the strip of the shell shows them, weaker, because here the wall is written on."""
    wall(s)
    surface(s, 'upper wall', -3, 3, 2.407, 3.4, 0, blocks('cream blocks', CREAM))
    s.box('stripe', (-3, -.006, 2.391), (3, .01, 2.417), M['club'], .002)
    daylight(s)
    for x in {'': (-.817, .067), 'flat': (-.62, .28), 'upright': (-.16,)}[SHAPE]:
        gooseneck(s, x, 2.44, .42, .085)
    # The glowing bulb would burn a spot into the top rows, and nobody sees it.
    for item in [i for i in s.collection.objects if i.name.startswith('bulb')]:
        bpy.data.objects.remove(item)


def on_the_wall(s):
    surface(s, 'wall', -4, 4, 0, 2.407, 0, blocks('blocks', [c * DEEPER for c in PETROL]))


def planks(s):
    """The shed is boarded up, in the paint that was left over from the office."""
    tones = [plain('plank', [v * DEEPER for v in srgb(c)], .58, wear=.24, scale=6, bump=.0016) for c in ('#448d93', '#3f868d', '#4a9196', '#40878a')]
    random_, x = np.random.default_rng(8), -4.0
    s.box('behind the planks', (-4, -.002, 0), (4, .01, 2.407), M['dark'], 0)
    while x < 4:
        wide = random_.uniform(.150, .172)
        s.box('plank', (x + .002, -.022 + random_.uniform(-.0015, .0015), 0), (x + wide - .002, 0, 2.407), tones[random_.integers(4)], .0035)
        if SHAPE != 'foot':
            for z in (2.30, 1.52, .74):
                s.round('nail', (x + wide / 2 + random_.uniform(-.02, .02), -.0225, z + random_.uniform(-.008, .008)), .0042, M['steel'])
        x += wide


def catcher(s):
    """Under a foot the wall only carries the shadows."""
    if ROOM != 'cafe':
        daylight(s)
        area(s, 'from the left', (X0 - .2, -1.9, 1.9), (.5, .5), WARM, 16, (.55, 1, -.62))
    s.mesh('shadow wall', [(-4, 0, -1), (4, 0, -1), (4, 0, 2.4), (-4, 0, 2.4)], [(0, 1, 2, 3)], M['cream'], 0).is_shadow_catcher = True


def towel(s, x, y, z, wide, long_, bands):
    """Hangs from a hook by its middle; `bands` are the names of its stripes from the top to the hem."""
    n, us = len(bands), np.linspace(-1, 1, 61)
    edge = np.linspace(0, 1, n + 1)
    for i, name in enumerate(bands):
        rows = []
        for v in np.linspace(edge[i], edge[i + 1], max(3, 64 // n)):
            open_ = float(smooth(-.10, .42, v))
            row = []
            for u in us:
                fold = math.sin(u * 8.5 + .6 + .8 * math.sin(v * 3)) * (.016 + .020 * (1 - open_)) + .008 * math.sin(u * 17 + v * 4)
                row.append((x + wide / 2 * open_ * u * (.96 + .04 * math.sin(v * 7)) + .012 * math.sin(v * 5), y - .030 * open_ - fold * (.4 + .6 * float(smooth(0, .2, v))), z - long_ * v - .10 * abs(u) ** 1.6 * (1 - .75 * v) - .004 * math.sin(u * 9)))
            rows.append(row)
        s.grid('towel', rows, M[name], angle=180)


def hooks(s, x0, x1, step, z, rail='dark wood'):
    """A rail of dark wood with double hooks of brass."""
    s.box('rail', (x0, -.030, z - .036), (x1, 0, z + .036), M[rail], .007)
    spots = np.arange(math.ceil((x0 + .05) / step) * step, x1 - .04, step)
    for x in spots:
        s.tube('hook plate', [(x, -.030, z), (x, -.036, z)], .016, M['brass'], 18)
        s.tube('hook', [(x, -.034, z - .004), (x, -.075, z - .012), (x, -.095, z - .034), (x, -.088, z - .056), (x, -.066, z - .060)], .0072, M['brass'], 10)
        s.tube('hook', [(x, -.034, z + .006), (x, -.066, z + .014), (x, -.082, z + .034)], .0064, M['brass'], 10)
        s.round('hook end', (x, -.083, z + .037), .0105, M['brass'], 14)
    return spots


def net_of_balls(s, at, size=1.0):
    """Three balls in a net on one string, as every kit man carries them."""
    x, y, z = at
    for dx, dy, dz, turn in ((-.068, .0, -.40, .5), (.070, -.01, -.385, 1.4), (.004, -.03, -.265, 2.3)):
        s.ball('ball in the net', (x + dx * size, y + dy * size, z + dz * size), .070 * size, turn, 6)
    heights = np.linspace(-.02, -.475, 46)
    radius = lambda h: float(np.interp(-h, (.02, .10, .18, .26, .34, .41, .455, .475), (.004, .018, .062, .096, .143, .140, .085, .004)))
    for way in (-1, 1):
        for k in range(13):
            s.tube('net', [(x + radius(h) * size * 1.02 * math.cos(k / 13 * math.tau + way * 3.2 * h / .475), y + radius(h) * size * .80 * math.sin(k / 13 * math.tau + way * 3.2 * h / .475), z + h * size) for h in heights], .0019 * size, M['net cord'], 6)
    s.tube('net string', [(x, y, z - .025 * size), (x, y + .01, z)], .0040 * size, M['net cord'], 8)


def boots_by_the_laces(s, at, name):
    """A pair that hangs to dry: heel up, toes down, tied together."""
    x, y, z = at

    def studded():
        boot(s, (0, 0, 0), 0, M[name])
        for item in [i for i in s.collection.objects if i.name.startswith('boot mouth')]:
            bpy.data.objects.remove(item)
        s.lathe('collar', [(.0, .116), (.026, .116), (.030, .126), (.034, .124), (.035, .108)], (0, .066, 0), M['white'], 30, 1.25)
        s.lathe('boot inside', [(.0, .1215), (.0285, .1225)], (0, .066, 0), M['black'], 30, 1.25)
        for px, py in ((-.026, -.085), (.026, -.085), (-.032, -.045), (.032, -.045), (-.022, .085), (.022, .085), (-.022, .120), (.022, .120)):
            s.lathe('stud', [(0, -.013), (.0045, -.013), (.0075, .002)], (px, py, 0), M['white'], 14)
    for side, long_, lean in ((-1, .070, .05), (1, .165, -.05)):
        foot = (x + side * .046 - .018, y - .040 * (side < 0), z - long_)
        put(s, studded, MOVE((0, -.140, -.110)), TURN(math.pi / 2, 'X'), TURN(1.22, 'Z'), TURN(lean, 'Y'), MOVE(foot))
        s.tube('lace', [(x, y + .004, z), (x + side * .024 - .010, y - .010, z - long_ * .5), (foot[0], foot[1], foot[2] + .004)], .0028, M['white'], 7)


def duck(s, at, size=1.0):
    """He has never missed a match, and nobody has ever seen him nervous."""
    def make():
        blob(s, 'duck', (0, 0, .055), (.088, .066, .055), M['duck'])
        blob(s, 'duck tail', (.078, 0, .086), (.036, .030, .018), M['duck'], -.75)
        blob(s, 'duck breast', (-.040, 0, .068), (.050, .054, .050), M['duck'])
        s.round('duck head', (-.050, 0, .142), .046, M['duck'], 40)
        blob(s, 'beak', (-.097, -.014, .140), (.026, .024, .0075), M['orange'], .18)
        blob(s, 'beak', (-.093, -.013, .130), (.020, .020, .0055), M['orange'], -.08)
        for side in (-1, 1):
            s.round('eye white', (-.071, side * .026 - .004, .156), .0125, M['white'], 20)
            s.round('eye', (-.078, side * .029 - .006, .157), .0076, M['black'], 16)
            blob(s, 'wing', (.022, side * .058, .066), (.046, .016, .028), M['duck'], .25)
        s.round('glint', (-.0815, -.0405, .1605), .0022, M['lampGlass'], 10)
        ring = np.linspace(0, math.tau, 60)
        for k, (name, r, h) in enumerate((('clubCloth', .0400, .1045), ('cloth', .0425, .0955))):
            s.tube('scarf', [(-.046 + r * 1.05 * math.cos(a), r * math.sin(a), h + .003 * math.sin(3 * a)) for a in ring], .0092, M[name], 14)
        for i, name in enumerate(('clubCloth', 'cloth', 'clubCloth', 'cloth')):
            rows = [[(-.036 + .010 * u + .016 * v, -.047 - .020 * math.sin(min(1, v * 1.3) * 1.5) + .003 * math.sin(u * 2), .099 - .068 * v) for u in np.linspace(-1, 1, 6)] for v in np.linspace(i / 4, (i + 1) / 4, 6)]
            s.grid('scarf end', rows, M[name], angle=180)
    put(s, make, SIZE(size), TURN(.35, 'Z'), MOVE(at))


def bottle(s, at, cap='clubGloss', size=1.0):
    s.lathe('bottle', [(k * size, h * size) for k, h in ((0, 0), (.032, 0), (.035, .004), (.035, .060), (.031, .075), (.031, .095), (.035, .110), (.035, .150), (.026, .168), (.018, .174))], at, M['white'])
    s.lathe('bottle stripe', [(k * size, h * size) for k, h in ((.0353, .018), (.0358, .020), (.0358, .046), (.0353, .048))], at, M[cap])
    s.lathe('bottle cap', [(k * size, h * size) for k, h in ((.0215, .168), (.0215, .186), (.012, .190), (.010, .206), (0, .208))], at, M[cap])


def pegs(s):
    """The dressing room: a rail with hooks along the top, what was forgotten hangs on the right, the bench is the foot."""
    if SHAPE == 'foot':
        catcher(s)
        top, front = .440, -.42
        for i in range(3):
            s.box('slat', (-4, front + .125 * i, top - .030), (4, front + .125 * i + .115, top), M['wood'], .008)
        for x in np.arange(-3.0, 3.1, .92):
            s.box('bench foot', (x - .030, front + .02, 0), (x + .030, front + .05, top - .030), M['dark'], .004)
        y = front + .16
        for k, name in enumerate(('terry', 'clubCloth', 'terry')):
            s.box('folded towel', (-.985 + .006 * k, y - .10, top + .034 * k), (-.730 - .008 * k, y + .10, top + .034 * k + .032), M[name], .013)
        for dx, h in ((0, 0), (0, .034), (.088, 0)):
            s.tube('tape roll', [(-.600 + dx + .030 * math.cos(t), y - .02 + .030 * math.sin(t), top + .016 + h) for t in np.linspace(0, math.tau, 40)], .0145, M['tape' if h == 0 else 'clubCloth'], 12)
        for k, x in enumerate((.18, .262, .344)):
            bottle(s, (x, y + .02 * (k % 2), top), size=.80)
        duck(s, (1.02, y - .02, top), 1.0)
        return
    house(s, on_the_wall)
    z = Z1 - .070
    step = {'': .175, 'flat': .150, 'upright': .150}[SHAPE]
    spots = hooks(s, X0 - .3, X1 + .3, step, z)
    if SHAPE == 'upright':
        return
    seen = [x for x in spots if x < X1 - (.10 if SHAPE == 'flat' else .03)]
    hang = z - .050
    if SHAPE == 'flat':
        towel(s, seen[-1], -.070, hang + .01, .175, .48, ['terry', 'clubCloth', 'terry', 'terry', 'terry', 'clubCloth', 'terry'])
        return
    towel(s, seen[-1] - .005, -.072, hang + .01, .235, .74, ['terry', 'clubCloth', 'terry', 'terry', 'terry', 'terry', 'clubCloth', 'terry'])
    net_of_balls(s, (seen[-1] + .008, -.20, hang - .86 + .06), .62)
    hook = (seen[-1] + .008, hang - .80)
    s.tube('hook plate', [(hook[0], 0, hook[1] + .006), (hook[0], -.008, hook[1] + .006)], .016, M['brass'], 18)
    s.round('hook plate', (hook[0], -.008, hook[1] + .006), .0145, M['brass'], 18)
    s.tube('hook', [(hook[0], -.006, hook[1] + .006), (hook[0], -.12, hook[1]), (hook[0], -.20, hook[1] + .002), (hook[0], -.216, hook[1] + .020)], .0066, M['brass'], 12)
    s.round('hook end', (hook[0], -.217, hook[1] + .023), .0100, M['brass'], 14)
    boots_by_the_laces(s, (seen[-2] + .012, -.085, hang - .004), 'red')


def steel_face():
    """Enamelled steel that has been wiped a thousand times: the strokes of the sponge, and under them last week's attack."""
    face = Painting((X0 - .1, .2), (X1 + .1, 2.42), 300, srgb('#2b5f5f'), .46)
    rng = np.random.default_rng(21)
    broad, fine = fbm(face.shape, (4, 7)), fbm(face.shape, (70, 90), 3)
    face.rgb *= (.90 + .14 * broad + .05 * fine)[..., None]
    chalk = srgb('#dfe8df')
    for _ in range(34):
        x, z, a = rng.uniform(X0, X1), rng.uniform(.4, 2.4), rng.normal(.15, .35)
        long_ = rng.uniform(.25, .7)
        face.line((x, z), (x + long_ * math.cos(a), z + long_ * math.sin(a)), rng.uniform(.03, .07), chalk, rng.uniform(.012, .045), .45)
    # What the sponge left of an old move: circles, crosses and the run that never came.
    wide = X1 - X0
    for u, w, r in ((.16, .26, .035), (.33, .58, .035), (.60, .36, .035), (.70, .70, .035)):
        x, z = X0 + wide * u, Z1 - (Z1 - Z0) * w
        face.over(chalk, .075 * smooth(.006, .002, np.abs(np.hypot(face.u - x, face.v - z) - r)) * (.3 + .7 * fbm(face.shape, (60, 80), 2)))
    for (u0, w0), (u1, w1) in (((.18, .28), (.31, .54)), ((.35, .56), (.57, .38)), ((.62, .39), (.69, .66))):
        a, b = (X0 + wide * u0, Z1 - (Z1 - Z0) * w0), (X0 + wide * u1, Z1 - (Z1 - Z0) * w1)
        face.line(a, b, .006, chalk, .085, .05)
        back = math.atan2(a[1] - b[1], a[0] - b[0])
        for side in (-.5, .5):
            face.line(b, (b[0] + .045 * math.cos(back + side), b[1] + .045 * math.sin(back + side)), .006, chalk, .085, .05)
    face.r += .10 * (fine - .5)
    face.h = .0006 * broad
    return face


def frame_bar(s, name, lo, hi):
    """Painted profile with a groove; dark enough for a word that is pushed across it."""
    s.box(name, (lo[0], -.034, lo[1]), (hi[0], .0, hi[1]), M['frame'], .005)
    mid = [(lo[k] + hi[k]) / 2 for k in (0, 1)]
    along = 0 if hi[0] - lo[0] > hi[1] - lo[1] else 1
    a, b = list(lo), list(hi)
    a[1 - along], b[1 - along] = mid[1 - along] - .0035, mid[1 - along] + .0035
    s.box(name + ' groove', (a[0], -.0346, a[1]), (b[0], -.030, b[1]), M['dark'], 0)


def magnet(s, at, r, name):
    x, z = at
    put(s, lambda: s.lathe('magnet', [(0, .0), (r, 0), (r, .007), (r * .90, .0105), (r * .62, .0105), (r * .56, .0085), (0, .0085)], (0, 0, 0), M[name], 48), TURN(math.pi / 2, 'X'), MOVE((x, -.014, z)))


CHALKS = (('chalk white', .128, 'up', 'o'), ('chalk yellow', .112, 'left', 'flat'), ('chalk rose', .136, 'shut', 'o'), ('chalk blue', .104, 'left', 'flat'), ('chalk green', .122, 'away', 'grin'))


def free_kick(s, x, y, z):
    """The wall stands. Ten metres are ten metres, also for chalk."""
    r = .0215
    for k, (name, high, look, mouth) in enumerate(CHALKS):
        cx, lean = x + .052 * k, (.02, -.03, .01, .05, -.02)[k]
        front = y - r

        def make():
            s.lathe('chalk', [(0, 0), (r * .96, 0), (r, .003), (r, high - .006), (r * .90, high - .001), (0, high)], (0, 0, 0), M[name], 36)
            eye = high - .034
            dx, dz = {'up': (0, .002), 'left': (-.0026, 0), 'shut': (0, 0), 'away': (.0028, .001)}[look]
            for side in (-1, 1):
                if look == 'shut':
                    s.tube('shut eye', [(side * .0078 + .0045 * math.cos(t), -r - .0005, eye - .003 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], .0011, M['black'], 6)
                    continue
                blob(s, 'eye white', (side * .0078, -r + .0022, eye), (.0058, .0040, .0066), M['white'], 0, 20)
                s.round('eye', (side * .0078 + dx, -r - .0008, eye + dz), .0029, M['black'], 12)
            if mouth == 'o':
                blob(s, 'mouth', (0, -r + .0012, eye - .0165), (.0030, .0026, .0038), M['black'], 0, 16)
            else:
                bend = .0035 if mouth == 'grin' else .0
                s.tube('mouth', [(.0060 * u, -r - .0002, eye - .016 - bend * (1 - u * u)) for u in np.linspace(-1, 1, 9)], .0011, M['black'], 6)
            # Hands where hands belong in a wall.
            for side in (-1, 1):
                s.tube('arm', [(side * (r + .001), -.004, high * .52), (side * (r + .004), -.014, high * .40), (side * .006, -r - .004, high * .30)], .0030, M[name], 8)
                s.round('hand', (side * .0045, -r - .0050, high * .295), .0052, M[name], 14)
        put(s, make, TURN(lean, 'Y'), MOVE((cx, y, z)))


def tactics(s):
    """The board from the front. Everything may be written on its steel; magnets wait at the edge, the tray with the chalk is the foot."""
    if SHAPE == 'foot':
        catcher(s)
        z = .385
        frame_bar(s, 'frame', (-4, z - .012), (4, z + .030))
        s.box('tray', (-4, -.150, z - .020), (4, 0, z - .008), M['aluminium'], .004)
        s.box('tray lip', (-4, -.156, z - .020), (4, -.146, z - .002), M['aluminium'], .004)
        y, top = -.085, z - .008
        for cx, name, long_, turn in ((-.86, 'chalk white', .075, .12), (-.74, 'chalk rose', .050, -.3), (-.33, 'chalk white', .060, .05), (.50, 'chalk yellow', .070, -.10), (.60, 'chalk white', .030, .5)):
            c, d = math.cos(turn), math.sin(turn)
            s.tube('chalk', [(cx - long_ / 2 * c, y - long_ / 2 * d, top + .0125), (cx + long_ / 2 * c, y + long_ / 2 * d, top + .0125)], .0125, M[name], 20)
            for side in (-1, 1):
                put(s, lambda: s.lathe('chalk end', [(0, 0), (.0125, 0)], (0, 0, 0), M[name], 20), TURN(math.pi / 2, 'Y'), TURN(turn, 'Z'), MOVE((cx + side * long_ / 2 * c, y + side * long_ / 2 * d, top + .0125)))
        s.box('sponge', (-.62, y - .040, top), (-.46, y + .035, top + .050), M['sponge'], .012, turn=.06)
        s.ball('small ball', (.795, y - .012, top + .0225), .0225, 1.1, 6)
        free_kick(s, 1.035, y, top)
        return
    house(s, on_the_wall)
    edge, bar = {'': .040, 'flat': .030, 'upright': .024}[SHAPE], {'': .046, 'flat': .036, 'upright': .030}[SHAPE]
    left, right, top = X0 + edge, X1 - edge, Z1 - edge
    s.mesh('steel', [(left, -.014, .2), (right, -.014, .2), (right, -.014, top), (left, -.014, top)], [(0, 1, 2, 3)], painted('steel face', steel_face(), (0, 2), .35), 0)
    frame_bar(s, 'frame', (left, top - bar), (right, top))
    for x in (left, right - bar):
        frame_bar(s, 'frame', (x, .2), (x + bar, top))
    for x in (left, right - bar):
        s.box('corner', (x - .004, -.040, top - bar - .004), (x + bar + .004, .0, top + .004), M['dark'], .009)
        put(s, lambda: s.round('screw', (0, 0, 0), .009, M['steel'], 18), MOVE((x + bar / 2, -.040, top - bar / 2)))
    inner = right - bar
    if SHAPE == 'upright':
        return
    k = 1 if SHAPE == '' else .72
    x, z = inner - .045 * k, top - bar - .060 * k
    for dx, dz, name in ((0, 0, 'clubGloss'), (.004, -.078, 'clubGloss'), (-.006, -.157, 'glaze'), (.002, -.236, 'clubGloss'), (0, -.314, 'glaze'), (-.004, -.393, 'yellow')):
        magnet(s, (x + dx * k, z + dz * k), .030 * k, name)
    # A ceiling light of its own, long and soft, that the enamel catches at the top.
    area(s, 'board light', ((X0 + X1) / 2, -1.5, 3.1), (1.8, .12), (1, .93, .82), 7, (0, 1, -.62))


def lay(s, x, z, make, turn=0.0, size=1.0):
    """For things seen from above: built on a table (x to the right, y away, z up), then the table is put up like a wall."""
    put(s, make, SIZE(size), TURN(turn, 'Z'), TURN(math.pi / 2, 'X'), MOVE((x, -.002, z)))


def table_top():
    """Boards under many coats of varnish, rings of a thousand glasses, and one heart somebody was not ashamed of."""
    k = 1.0
    top = Painting((X0 - .05, Z0 - .05), (X1 + .05, Z1 + .05), 620 if SHAPE != 'upright' else 760, srgb('#7a4a2b'), .52)
    rng = np.random.default_rng(31)
    board = .118 * k
    row = np.floor((top.v - Z1) / board)
    shade = rng.uniform(.80, 1.08, 200)[(row - row.min()).astype(int)]
    shift = rng.uniform(0, 9, 200)[(row - row.min()).astype(int)]
    wave = fbm(top.shape, (30, 4), 4)
    grain = .5 + .5 * np.sin((top.v + .016 * np.sin(3.1 * top.u + shift) + .05 * (wave - .5)) * 520 + shift * 7)
    fibre = fbm(top.shape, (260, 9), 3)
    top.rgb *= (shade * (.80 + .16 * grain * wave + .22 * fibre))[..., None]
    gap = np.abs((top.v - Z1) / board - row - .5) * 2
    top.over(srgb('#1d120b'), .85 * smooth(.965, .992, gap), .8)
    top.h -= .0022 * smooth(.94, .995, gap)
    wide, high = X1 - X0, Z1 - Z0
    for u, v, r in ((.10, .16, .036), (.135, .205, .036), (.52, .84, .040), (.30, .62, .034)):
        x, z = X0 + wide * u, Z1 - high * v
        far = np.hypot(top.u - x, top.v - z)
        ring = smooth(.0040, .0012, np.abs(far - r)) * (.25 + .75 * fbm(top.shape, (30, 40), 2))
        top.over(srgb('#2b170c'), .55 * ring, .25)
    top.r += .12 * (fibre - .5)
    return top


def window_sun(s, strength, panes):
    """Morning through the window of the back room; the bars lie across the table. Only the light knows that there is a window."""
    towards = np.array((.62, 1, -.52))
    sun('window sun', -towards, (1.0, .86, .66), strength, 1.1)
    if not panes:
        return
    far = 1.35
    shift = -towards * far
    x0, x1, z1, z0 = panes
    a, b, c, d = x0 + shift[0], x1 + shift[0], z1 + shift[2], z0 + shift[2]
    bars = [((-9, -9), (a, 9)), ((b, -9), (9, 9)), ((a, c), (b, 9)), ((a, -9), (b, d))]
    bars += [((a + (b - a) * q - .012, d), (a + (b - a) * q + .012, c)) for q in (1 / 3, 2 / 3)] + [((a, d + (c - d) * .5 - .012), (b, d + (c - d) * .5 + .012))]
    for lo, hi in bars:
        item = s.box('window', (lo[0], -far - .005, lo[1]), (hi[0], -far, hi[1]), M['dark'], 0)
        item.visible_camera = item.visible_diffuse = item.visible_glossy = item.visible_transmission = False


def coffee(s, x, z, size=1.0, turn=0.0):
    """Cup, saucer, spoon; the foam has the pattern of a ball."""
    def make():
        s.lathe('saucer', [(0, .004), (.034, .004), (.040, .007), (.066, .012), (.074, .0165), (.0745, .018), (.066, .0145), (.040, .0095), (.030, .009), (0, .009)], (0, 0, 0), M['china'], 72)
        s.lathe('saucer ring', [(.0665, .0150), (.0705, .0168)], (0, 0, 0), M['clubGloss'], 72)
        s.lathe('cup', [(.022, .009), (.030, .012), (.041, .034), (.0455, .058), (.0465, .060), (.0440, .060), (.0400, .040)], (0, 0, 0), M['china'], 72)
        s.lathe('coffee', [(0, .052), (.0432, .052)], (0, 0, 0), M['coffee'], 60)
        s.lathe('foam', [(0, .0542), (.030, .0540), (.0365, .0526)], (0, 0, 0), M['foam'], 60)
        five = [(0, 0, .0105)] + [(.0255 * math.cos(a), .0255 * math.sin(a), .0068) for a in np.linspace(0, math.tau, 6)[:-1] + .3]
        for cx, cy, r in five:
            own = math.atan2(cy, cx) if r < .01 else .3 + math.pi / 5
            ring = [(cx + r * math.cos(own + a), cy + r * math.sin(own + a), .0549) for a in np.linspace(0, math.tau, 6)[:-1]]
            s.mesh('cocoa', ring, [(0, 1, 2, 3, 4)], M['dark wood'], 0)
        s.tube('ear', [(.043, 0, .046), (.056, .002, .050), (.066, .003, .044), (.066, .002, .032), (.054, 0, .024), (.040, 0, .024)], .0042, M['china'], 12)
        s.tube('spoon', [(-.060, -.046, .020), (-.020, -.060, .019), (.034, -.066, .020)], .0024, M['steel'], 10)
        blob(s, 'spoon bowl', (.046, -.067, .020), (.015, .0095, .0035), M['steel'])
    lay(s, x, z, make, turn, size)


def breakfast(s, x, z, size=1.0):
    """The landlady likes him. It shows."""
    def egg(cx, cy, seed, look):
        rng = np.random.default_rng(seed)
        a = np.linspace(0, math.tau, 72, endpoint=False)
        edge = .0300 + .0030 * np.sin(3 * a + seed) + .0022 * np.sin(5 * a + 2 * seed)
        s.grid('egg', [[(cx + e * k * math.cos(t), cy + e * k * math.sin(t), .0125 + h) for t, e in zip(a, edge)] for k, h in ((1.0, 0), (1.0, .0018), (.93, .0036), (.7, .0042), (.02, .0050))], M['egg white'], close_v=True, angle=180)
        blob(s, 'yolk', (cx, cy, .0165), (.0135, .0135, .0095), M['yolk'])
        s.round('olive', (cx + look[0], cy + look[1], .0255), .0047, M['black'], 20)

    def make():
        s.lathe('plate', [(0, .006), (.066, .006), (.076, .010), (.099, .016), (.104, .0185), (.1045, .0205), (.098, .0185), (.076, .0125), (.068, .0095), (0, .0095)], (0, 0, 0), M['china'], 96)
        s.lathe('plate ring', [(.0905, .0172), (.0955, .0186)], (0, 0, 0), M['clubGloss'], 96)
        egg(-.031, .026, 2, (.004, -.003))
        egg(.033, .028, 5, (.003, -.003))
        smile = [(.050 * math.sin(t), -.004 - .047 * math.cos(t) + .008 * t, .0195) for t in np.linspace(-1.12, 1.18, 30)]
        s.tube('sausage', smile, np.array([.0025, .0068] + [.0086] * 26 + [.0068, .0025]), M['sausage'], 20)
        for end, out in ((smile[0], -1), (smile[-1], 1)):
            s.round('sausage tip', (end[0] + out * .001, end[1] + .001, end[2]), .0034, M['sausage'], 12)
        blob(s, 'tomato', (.001, -.004, .0165), (.0125, .0120, .0100), M['tomato'])
        blob(s, 'tomato light', (-.003, .001, .0262), (.0018, .0014, .0005), M['white'], 0, 12)
        for side, lift in ((-1, .0), (1, .007)):
            brow = [(side * .033 + u * .021, .062 + lift + .006 * (1 - u * u) - .004 * side * u, .016 + .0015 * math.sin(u * 7)) for u in np.linspace(-1, 1, 14)]
            s.tube('bacon', brow, .0042, M['tomato'], 10)
    lay(s, x, z, make, -.06, size)


def cafe(s):
    """The back room from above: an old table in the morning sun. Offers are laid on it, breakfast is the foot."""
    lamp_y = -1.15
    mid, z = (X0 + X1) / 2, (Z0 + Z1) / 2
    wide = X1 - X0
    for dx in (-.5, .5):
        area(s, 'room light', (mid + dx * wide, lamp_y, z + .35), (.9, .9), (.86, .92, 1.0), 5.4 * max(.7, wide), (-.25 * dx, 1, -.22))
    if SHAPE == 'foot':
        catcher(s)
        window_sun(s, 1.5, None)
        # A cloth in checks along the near edge, its hem not quite straight, and breakfast on it.
        check(s, X0 - .1, X1 + .1, -.06, .118)
        breakfast(s, X1 - .215, .104, .90)
        fork(s, X1 - .385, .012)
        rolls(s, X0 + .285, .108)
        sugar(s, X0 + .435, .060)
        for k, (dx, dz, turn) in enumerate(((0, 0, .2), (.012, .006, .55), (-.006, .012, -.1))):
            lay(s, X0 + .80 + dx, .095 + dz, lambda: (s.lathe('beer mat', [(0, 0), (.046, 0), (.047, .0008), (.047, .0026), (.046, .0034), (0, .0034)], (0, 0, .0036 * k), M['paper'], 64), s.lathe('beer mat ring', [(.036, .0036), (.041, .0036)], (0, 0, .0036 * k), M['clubGloss'], 64)), turn)
        return
    s.mesh('table', [(X0 - .05, 0, Z0 - .05), (X1 + .05, 0, Z0 - .05), (X1 + .05, 0, Z1 + .05), (X0 - .05, 0, Z1 + .05)], [(0, 1, 2, 3)], painted('table', table_top(), (0, 2), .3), 0)
    window_sun(s, 3.0, {'': (X0 - .10, X0 + .78, Z1 - .02, Z1 - .74), 'flat': (X0 - .12, X0 + .62, Z1 + .02, Z1 - .52), 'upright': (X0 - .14, X0 + .44, Z1 + .03, Z1 - .62)}[SHAPE])
    if SHAPE == 'upright':
        return
    if SHAPE == 'flat':
        coffee(s, X1 - .075, Z1 - .085, .92, .6)
        return
    coffee(s, X1 - .112, Z1 - .135, 1.05, .6)
    keys(s, X1 - .125, Z1 - .370)


def check(s, x0, x1, z0, z1):
    """Gingham: two stripes that cross are dark, one alone is half, none is white."""
    g = Nodes('gingham')
    at = g.add('SeparateXYZ', {0: g.add('NewGeometry').outputs['Position']}).outputs
    math_ = lambda op, *v: g.add('Math', dict(enumerate(v)), operation=op).outputs[0]
    stripe = lambda v: math_('GREATER_THAN', math_('FLOORED_MODULO', math_('DIVIDE', v, .0165), 2), 1)
    both = math_('MULTIPLY', math_('ADD', stripe(at[0]), stripe(at[2])), .5)
    own = g.add('RGB')
    CLUB_NODES.append(own)
    tint = g.add('Mix', {0: both, 6: rgba(srgb('#f3eee2')), 7: own.outputs[0]}, data_type='RGBA').outputs[2]
    weave = g.add('TexNoise', {'Vector': g.add('TexCoord').outputs['Object'], 'Scale': 700, 'Detail': 2}).outputs['Fac']
    cloth = g.finish(g.add('BsdfPrincipled', {'Base Color': tint, 'Roughness': .9, 'Normal': g.add('Bump', {'Height': weave, 'Distance': .0008, 'Strength': .7}).outputs[0]}).outputs[0])
    us, vs = np.linspace(x0, x1, 400), np.linspace(0, 1, 26)
    hem = lambda u: z1 + .0035 * math.sin(u * 9) + .0015 * math.sin(u * 31)
    rise = lambda u, v: -.0040 - .0050 * max(0, math.sin(u * 7.3 + v * 1.4)) ** 6 * v - .0022 * max(0, math.sin(u * 17 - v * 2)) ** 8
    s.grid('gingham', [[(u, rise(u, v), z0 + (hem(u) - z0) * v) for u in us] for v in vs], cloth, angle=180)
    s.grid('hem', [[(u, rise(u, 1) + d, hem(u) + e) for u in us] for d, e in ((0, -.001), (-.0016, .0008), (0, .0022), (.0035, .0022))], cloth, angle=180)


def fork(s, x, z):
    def make():
        s.tube('fork', [(0, 0, .010), (0, .05, .011), (0, .100, .010), (0, .118, .012)], np.array([.0048, .0032, .0024, .0040]), M['steel'], 12)
        for k in range(4):
            u = (k - 1.5) * .0048
            s.tube('prong', [(u * .5, .116, .012), (u, .128, .0115), (u, .145, .012), (u, .166, .015)], .0015, M['steel'], 8)
    lay(s, x, z, make, .05)


def rolls(s, x, z):
    """Two rolls on a saucer; the third is a crumb."""
    def make():
        s.lathe('small plate', [(0, .004), (.044, .004), (.066, .012), (.0685, .0145), (.064, .0130), (.044, .0065), (0, .0065)], (0, 0, 0), M['china'], 72)
        s.lathe('small plate ring', [(.0585, .0112), (.0625, .0126)], (0, 0, 0), M['clubGloss'], 72)
        for cx, cy, turn in ((-.021, .010, .5), (.026, -.010, -.35)):
            def one():
                blob(s, 'roll', (0, 0, .021), (.030, .023, .018), M['crust'])
                for u in (-.012, .001, .014):
                    s.tube('cut', [(u + .010 * (v + .5), .016 * v, .0368 + .0020 - .0085 * v * v) for v in np.linspace(-1, 1, 12)], np.array([.0004] + [.0026] * 10 + [.0004]), M['crumb'], 8)
            put(s, one, TURN(turn, 'Z'), MOVE((cx, cy, 0)))
        for cx, cy, r in ((.004, -.040, .0026), (-.012, -.034, .0016), (.082, .012, .0022), (.088, -.004, .0014)):
            s.round('crumb', (cx, cy, .007 if math.hypot(cx, cy) < .06 else r), r, M['crust'], 10)
    lay(s, x, z, make)


def sugar(s, x, z):
    """Three packets; one is already in the coffee."""
    for dx, dz, turn in ((0, 0, .4), (.040, .020, -.5)):
        def make():
            s.box('sugar', (-.024, -.0125, 0), (.024, .0125, .0055), M['white'], .0022)
            for u in (-.0225, .0165):
                s.box('sugar end', (u, -.0128, .0005), (u + .006, .0128, .0058), M['clubGloss'], .001)
        lay(s, x + dx, z + dz, make, turn)


def keys(s, x, z):
    """Somebody will look for these in an hour."""
    def make():
        s.tube('ring', [(.014 * math.cos(t), .014 * math.sin(t), .004 + .001 * math.sin(t)) for t in np.linspace(0, math.tau, 50)], .0012, M['steel'], 8)
        for turn, long_, name in ((-2.0, .046, 'key brass'), (-1.45, .050, 'key steel')):
            c, d = math.cos(turn), math.sin(turn)
            at = lambda r, q, h=.005: (c * r - d * q, d * r + c * q, h)
            s.lathe('key head', [(.0045, .003), (.0118, .003), (.0125, .0038), (.0125, .0058), (.0112, .0066), (.0045, .0060)], at(.022, 0, 0), M[name], 40)
            s.tube('key spine', [at(.034, 0, .0055), at(.030 + long_ * .78, 0, .0055)], .0011, M[name], 8)
            s.mesh('key', [at(r, q, h) for h in (.003, .0055) for r, q in ((.030, -.003), (.030, .003), (.030 + long_ * .8, .003), (.030 + long_ * .8, -.003))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], M[name], 0)
            for k in range(4):
                s.mesh('key bit', [at(r, q, .0057) for r, q in ((.040 + k * .007, .003), (.0435 + k * .007, .0062 if k % 2 else .0050), (.047 + k * .007, .003))], [(0, 1, 2)], M[name], 0)
        s.tube('strap', [(.012, .008, .005), (.026, .018, .006), (.040, .030, .005)], .0030, M['clubCloth'], 8)
        s.ball('key ball', (.055, .043, .017), .017, .8, 5)
    lay(s, x, z, make)


def cone(s, at, high=.20, name='orange', size=1.0):
    k = high * size
    s.lathe('cone', [(.50 * k, .0), (.50 * k, .035 * k), (.36 * k, .05 * k), (.25 * k, .36 * k)], at, M[name], 40)
    s.lathe('cone band', [(.2505 * k, .36 * k), (.17 * k, .63 * k)], at, M['white'], 40)
    s.lathe('cone', [(.17 * k, .63 * k), (.07 * k, .97 * k), (.045 * k, 1.0 * k), (.035 * k, .97 * k)], at, M[name], 40)


def hedgehog(s, at, size=1.0):
    """Lives behind the cones. Has been registered as a groundsman for tax reasons."""
    def make():
        body = (.100, .074, .070)
        blob(s, 'hedgehog', (0, 0, .066), body, M['hedgehog'])
        blob(s, 'snout', (-.092, -.014, .052), (.046, .034, .031), M['hedgehog'], -.16)
        s.round('nose', (-.138, -.020, .060), .0115, M['black'], 20)
        for side in (-1, 1):
            s.round('eye', (-.100, -.014 + side * .027, .074), .0078, M['black'], 18)
            blob(s, 'ear', (-.066, side * .046 - .006, .102), (.016, .009, .017), M['hedgehog'])
            for dx in (-.055, .050):
                blob(s, 'paw', (dx, side * .036 - .010, .008), (.020, .014, .010), M['hedgehog'])
        s.round('glint', (-.1055, -.0475, .0775), .0020, M['lampGlass'], 8)
        s.tube('smile', [(-.118 + .016 * u, -.0455 + .003 * u, .041 - .006 * (1 - u * u)) for u in np.linspace(-1, 1, 9)], .0014, M['black'], 6)
        rng, verts, faces = np.random.default_rng(4), [], []
        golden = math.pi * (3 - 5 ** .5)
        for k in range(1500):
            c = 1 - 2 * (k + .5) / 1500
            r, a = math.sqrt(1 - c * c), golden * k
            n = np.array((r * math.cos(a), r * math.sin(a), c))
            foot = n * body + (0, 0, .066)
            if foot[2] < .034 or foot[0] < -.058 + .30 * max(0, .085 - foot[2]):
                continue
            out = n / np.array(body)
            out = out / np.linalg.norm(out) + np.array((.55, 0, .12)) + rng.normal(0, .10, 3)
            out /= np.linalg.norm(out)
            side = np.cross(out, (0, 0, 1) if abs(out[2]) < .9 else (1, 0, 0))
            side /= np.linalg.norm(side)
            other, start, thick = np.cross(out, side), len(verts), .0029
            verts.extend(foot - out * .004 + thick * (side * math.cos(t) + other * math.sin(t)) for t in (0, 2.094, 4.189))
            verts.append(foot + out * rng.uniform(.026, .036))
            faces.extend(((start, start + 1, start + 3), (start + 1, start + 2, start + 3), (start + 2, start, start + 3)))
        s.mesh('spikes', verts, faces, M['spikes'], 0)
        put(s, lambda: cone(s, (0, 0, 0), .105, 'orange'), TURN(-.22, 'Y'), MOVE((-.050, -.008, .116)))
    put(s, make, SIZE(size), TURN(.30, 'Z'), MOVE(at))


def washing_line(s, z, x0, x1, sag):
    """The line across the shed, its wooden pegs, and one sock that has been drying since autumn."""
    line = lambda x: z - sag * 4 * ((x - x0) / (x1 - x0)) * (1 - (x - x0) / (x1 - x0))
    y = -.085
    s.tube('line', [(x, y, line(x)) for x in np.linspace(x0, x1, 80)], .0034, M['net cord'], 8)
    return y, line


def peg(s, x, y, z, lean=0.0):
    for side in (-1, 1):
        s.box('peg', (x - .006, y + side * .006 - .0045, z - .040), (x + .006, y + side * .006 + .0045, z + .018), M['wood'], .002, tilt=lean)
    s.tube('peg spring', [(x - .008, y, z - .004), (x + .008, y, z - .004)], .0062, M['steel'], 10)


def sock(s, x, y, z, size=1.0):
    """One of a pair. The other one is a mystery of the club's history."""
    a = np.linspace(0, math.tau, 36, endpoint=False)
    way = [(0, 0), (.002, -.070), (-.002, -.140), (.002, -.196), (-.004, -.232), (-.040, -.254), (-.082, -.262), (-.116, -.264)]
    t = np.linspace(0, len(way) - 1, 90)
    line = np.stack([np.interp(t, range(len(way)), [p[k] for p in way]) for k in (0, 1)], 1)
    for _ in range(14):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    half = np.interp(t, (0, .25, 1.6, 2.8, 3.7, 4.6, 6.2, 6.75, 7), (.034, .032, .037, .030, .037, .032, .031, .022, .002))
    ahead = np.gradient(line, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1)[:, None]
    rings = [[(x + (p[0] + d[1] * h * math.cos(k)) * size, y - (.014 * math.sin(k) + .0025 * math.sin(3 * k + i * .12)) * size, z + (p[1] - d[0] * h * math.cos(k)) * size) for k in a] for i, (p, d, h) in enumerate(zip(line, ahead, half))]
    for name, lo, hi in (('cloth', 0, 7), ('clubCloth', 6, 12), ('cloth', 11, 17), ('clubCloth', 16, 22), ('cloth', 21, 78), ('clubCloth', 77, 90)):
        s.grid('sock', rings[lo:hi], M[name], close_v=True, angle=180)
    blob(s, 'hole', (x + .006 * size, y - .0145 * size, z - .125 * size), (.0095 * size, .0012, .0075 * size), M['dark'], .3, 20)


def shed(s):
    """Behind the pitch: boards, a washing line for the week, a shelf on the right; cones and the lodger are the foot."""
    if SHAPE == 'foot':
        catcher(s)
        s.box('floor', (-4, -3, -.2), (4, .0, .002), M['old floor'], 0)
        y = -.26
        for k, x in enumerate((-.94, -.755, -.57)):
            cone(s, (x, y, 0), .17)
        put(s, lambda: cone(s, (0, 0, 0), .17), TURN(1.32, 'Y'), TURN(.35, 'Z'), MOVE((-.40, y, .083)))
        s.ball('ball', (.10, y + .03, .078), .078, 1.9, 7)
        hedgehog(s, (1.04, y, 0), .92)
        return
    house(s, planks)
    k = {'': 1, 'flat': .82, 'upright': .80}[SHAPE]
    z = Z1 - .050
    for x in (X0 + .020, X1 - .020):
        s.tube('eye', [(x, -.02, z), (x, -.088, z)], .006, M['steel'], 10)
    y, line = washing_line(s, z, X0 + .020, X1 - .020, {'': .075, 'flat': .050, 'upright': .030}[SHAPE])
    if SHAPE == 'upright':
        for u in (.12, .19, .84):
            peg(s, X0 + u * (X1 - X0), y, line(X0 + u * (X1 - X0)), .04)
        return
    # Empty pegs wait in small groups.
    for u in (.045, .072, .30, .555, .575) if SHAPE == '' else (.05, .08, .45):
        x = X0 + u * (X1 - X0)
        peg(s, x, y, line(x), .05 * math.sin(40 * u))
    x = X1 - (.135 if SHAPE == '' else .085)
    peg(s, x, y - .001, line(x), .03)
    sock(s, x, y, line(x) - .012, k)
    if SHAPE == 'flat':
        return
    # The shelf: what a training week is made of.
    left, right, front = X1 - .322, X1 - .050, -.235
    for zz in (1.865, 1.560, 1.255):
        s.box('shelf', (left, front, zz - .020), (right, -.022, zz), M['steel shelf'], .004)
        s.box('shelf lip', (left, front - .004, zz - .034), (right, front + .004, zz + .004), M['steel shelf'], .003)
    for px in (left + .010, right - .010):
        s.box('post', (px - .011, front - .009, 1.19), (px + .011, front + .018, 1.930), M['steel shelf'], .003)
    y = front + .105
    for i in range(4):
        put(s, lambda: s.lathe('cap', [(.070, 0), (.072, .004), (.030, .034), (.022, .036), (.020, .032), (.060, .004)], (0, 0, 0), M[('orange', 'yellow')[i % 2]], 40), MOVE((left + .100, y, 1.865 + .0125 * i)))
    s.lathe('whistle', [(0, 0), (.018, 0), (.020, .006), (.020, .020), (.016, .026), (0, .026)], (right - .068, y, 1.865), M['clubGloss'], 30)
    s.box('whistle', (right - .108, y - .009, 1.875), (right - .068, y + .009, 1.890), M['clubGloss'], .003)
    for i, name in enumerate(('clubCloth', 'yellow', 'clubCloth', 'cloth')):
        s.box('bibs', (left + .030 + .004 * i, y - .07, 1.560 + .024 * i), (left + .165 - .003 * i, y + .07, 1.560 + .024 * i + .022), M[name], .009)
    s.ball('ball', (right - .070, y, 1.560 + .052), .052, .9, 6)
    cone(s, (left + .078, y, 1.255), .16)
    bottle(s, (right - .100, y + .01, 1.255), size=.86)
    bottle(s, (right - .040, y - .02, 1.255), 'yellow', .86)


def glare(light):
    """Only the lamps bloom; no evening air in here."""
    bright = np.minimum(np.maximum(0, light - 2.2), 30)
    for sigma, share in ((.0022, .10), (.010, .07), (.045, .050), (.12, .030)):
        light = light + share * blur(bright, sigma * light.shape[1]) * np.array((1.0, .92, .78))
    return light


# The share of the width that pages write on, for the PC, for phones sideways and upright.
CALM = {'pegs': (.78, .84, 1.1), 'tactics': (.92, .91, 1.1), 'cafe': (.88, .87, 1.1), 'shed': (.87, .90, 1.1), 'desk': (.86, .86, 1.1), 'booth': (.78, .82, 1.1), 'workshop': (.80, .84, 1.1), 'trophies': (.76, .82, 1.1),
        'trophies-far': (.78, .82, 1.1), 'cage': (.80, .86, 1.1), 'pitch': (.90, .90, 1.1), 'pitch-evening': (.90, .90, 1.1), 'tailor': (.80, .84, 1.1), 'boots': (.78, .84, 1.1), 'boiler': (.82, .86, 1.1)}

# Metres from the top that belong to an awning, a pipe or a rail.
CROWN = {'booth': .085, 'workshop': .115, 'trophies': .070, 'trophies-far': .070, 'cage': .050, 'tailor': .125, 'boots': .140, 'boiler': .125}


def quiet(picture):
    """The lamps may glow, but never so much that quiet writing in their light falls below 4.5 to 1."""
    light = np.where(picture <= .04045, picture / 12.92, ((picture + .055) / 1.055) ** 2.4)
    high, wide = light.shape[:2]
    soft = blur(light @ np.array((.2126, .7152, .0722)), .008 * wide)[..., 0]
    knee, end = .092, .115
    held = np.where(soft > knee, knee + (end - knee) * (1 - np.exp(-np.maximum(0, soft - knee) / (end - knee))), soft)
    edge = CALM[ROOM][('', 'flat', 'upright').index(SHAPE)]
    here = smooth(edge + .01, edge - .03, (np.arange(wide) + .5) / wide)[None, :]
    if ROOM in CROWN:
        # What hangs along the top is not written on and keeps its light.
        end_ = CROWN[ROOM] * {'': 1, 'flat': .8, 'upright': .72}[SHAPE] / (Z1 - Z0)
        here = here * smooth(end_ - .004, end_ + .006, (np.arange(high) + .5) / high)[:, None]
    light = light * (1 + here * (held / np.maximum(soft, 1e-4) - 1))[..., None]
    return np.where(light <= .0031308, light * 12.92, 1.055 * np.maximum(light, 1e-6) ** (1 / 2.4) - .055)


exec(compile(open(os.path.join(HERE, 'menu_rooms.py'), encoding='utf8').read(), 'menu_rooms.py', 'exec'), globals())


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
    room_materials()
    room, DOOR, INSIDE = Shapes('room'), Shapes('doors'), Shapes('behind the doors')
    world = bpy.data.worlds.new('dark')
    scene.world = world
    world.color = (0, 0, 0)
    {'office': office, 'locker': locker, 'plain': plain_wall, 'plainflat': plain_wall, 'shelf': shelf, 'doors': doors, 'goalwall': goalwall, 'jersey': jersey_alone, 'token': token,
     'pegs': pegs, 'tactics': tactics, 'cafe': cafe, 'shed': shed, **MORE_ROOMS}['workshop-model' if MODEL else ROOM](room)
    eye = camera()
    club(.80)
    if SHAPE == 'foot' or MODEL or PLACE in ('shelf', 'goalwall', 'jersey', 'token'):
        scene.render.film_transparent = True
        near = render('back')
        club(0)
        black = render('back-black', 1, max(16, SAMPLES * 2 // 3))
        alpha = near[..., 3]
        solid = near[..., :3] / np.maximum(alpha, 1e-3)[..., None]
        if SHAPE == 'foot':
            # What is not solid is shadow on the wall; it has to be gone before the picture ends. Outside the sky fills most of it.
            full = smooth(.72, .96, alpha)
            alpha = full * alpha + (1 - full) * np.maximum(0, alpha - .05) * (.35 if ROOM == 'fence' else 1) * smooth(.02, .42, np.linspace(0, 1, len(alpha)))[:, None]
        save(f'{PLACE}-back', np.concatenate([tone(solid, EXPOSURE), alpha[..., None]], 2))
        # The share reaches into the soft edge, otherwise cloth in club colour gets a white rim.
        save(f'{PLACE}-club', club_share(near[..., :3], black[..., :3], near[..., :3]) * smooth(.08, .45, alpha)[..., None])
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
        developed = tone(shown, EXPOSURE)
        save(f'{FORMAT}-back{name}', cut(quiet(developed) if ROOM in CALM else developed))
        if 'club' in LAYERS:
            club(0)
            without = render('back-black' + name, 1, max(16, SAMPLES * 2 // 3))[..., :3]
            club(.80)
            save(f'{FORMAT}-club{name}', cut(club_share(plainly, without, shown)))
    if 'probe' in LAYERS and ROOM not in ROOMS:
        probe(scene, eye, [])
    with open(os.path.join(OUT, f'{FORMAT}.json'), 'w') as file:
        json.dump({'size': [WIDTH, HEIGHT], 'camera': {'position': [VIEW['at'][0], VIEW['at'][2], -VIEW['at'][1]], 'yaw': 0,
                   'frustum': {'left': -VIEW['half'], 'right': VIEW['half'], 'top': VIEW['top'], 'bottom': round(BOTTOM, 5)}}, 'exposure': EXPOSURE, 'seconds': TIMES}, file, indent=1)
    print('TIMES', json.dumps(TIMES))


furnish()
