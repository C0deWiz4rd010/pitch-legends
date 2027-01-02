"""
The corridor of the game modes: eight doors, each in the middle of its own piece of the same wall. The page cuts the pieces at the sides as
it needs them and covers the seams with the pillar, so that they make one corridor in every window.
Everything that models, paints and renders comes from build_menu_places.py and build_tunnel.py beside this file.

    blender -b --factory-startup --python-exit-code 1 --threads 8 --python tools/blender/build_menu_corridor.py -- <out dir> <door,door|all> [scale=1] [samples=96] [places=<other build_menu_places.py>]

Doors: legends, story, quick, match, tutorial, free, challenges, controls; and pillar. Each is three pictures: `<door>-back`, `<door>-lit` with light
in the gap under the door and `<door>-club`, the share of the club colour. tools/menu-kit/pack-corridor.mjs packs them.
"""
import os
import sys

HERE_ = os.path.dirname(os.path.abspath(__file__))
split_ = sys.argv.index('--') + 1
out_, wanted_, *rest_ = sys.argv[split_:]
places_ = next((arg[7:] for arg in rest_ if arg.startswith('places=')), os.path.join(HERE_, 'build_menu_places.py'))
sys.argv = sys.argv[:split_] + [out_, 'doors', 'samples=96', f"base={os.path.join(HERE_, 'build_tunnel.py')}"] + [arg for arg in rest_ if not arg.startswith('places=')]
source_ = open(places_, encoding='utf8').read()
exec(compile(source_[:source_.rindex('\nfurnish()')], 'build_menu_places.py', 'exec'), globals())

# Four metres of wall, from the floor in front of it up to the lintel: 300 px are one metre.
BAY = 4.00
SIZE_PX = (1200, 690)
TALL = BAY * SIZE_PX[1] / SIZE_PX[0]
LOW = -.21
look_from(dict(size=SIZE_PX, at=(0, -9.0, 1.45), yaw=0, half=BAY / 2 / 9, top=(LOW + TALL - 1.45) / 9, outside=12))
STRIPE_Z = 1.02


def own_materials():
    steel = lambda name, color, wear, **more: plain(name, srgb(color), .42, wear=wear, scale=7, coat=.2, bump=.001, **more)
    M.update({
        'school green': steel('school green', '#4f7f63', .32), 'mahogany': plain('mahogany', srgb('#6a3320'), .30, wear=.40, scale=12, coat=.5), 'mahogany deep': plain('mahogany deep', srgb('#4b2114'), .34, wear=.35, scale=12, coat=.4),
        'gold': plain('gold', srgb('#d9a33c'), .26, metallic=1, wear=.18, scale=20), 'velvet': plain('velvet', srgb('#8e1f2f'), .9, wear=.25, scale=40), 'lesson': steel('lesson', '#e0a53a', .22),
        'shutter': steel('shutter', '#6f8d97', .25), 'wall yellow': steel('wall yellow', '#e7bd45', .25), 'cabinet': steel('cabinet', '#8c9794', .30), 'galvanised': plain('galvanised', srgb('#97a3a5'), .38, metallic=.8, wear=.25, scale=26),
        'lawn mat': plain('lawn mat', srgb('#3f8f3c'), .95, wear=.5, scale=90, bump=.012), 'dusk': glow('dusk', (.055, .085, .17), 1.0), 'house': plain('house', (.012, .014, .022), .9),
        'far lamp': glow('far lamp', (1, .93, .8), 7), 'window light': glow('window light', (1, .70, .36), 1.7), 'wired glass': plain('wired glass', srgb('#8fb0aa'), .12, wear=.2, coat=.8), 'bronze': plain('bronze', srgb('#b06f3c'), .32, metallic=1, wear=.2),
        'silver': plain('silver', srgb('#cfd6d8'), .28, metallic=1, wear=.15), 'bronze medal': plain('bronze medal', srgb('#b46c3a'), .38, metallic=.6, wear=.15), 'signal green': glow('signal green', (.25, 1, .38), 2.2), 'signal red': glow('signal red', (1, .12, .07), 1.6), 'signal yellow': glow('signal yellow', (1, .62, .08), 2.0),
        'plank': plain('plank', srgb('#9a6c42'), .7, wear=.42, scale=11, bump=.003), 'plank light': plain('plank light', srgb('#ad7e50'), .7, wear=.42, scale=9, bump=.003), 'gap light': glow('gap light', (1, .74, .40), 5), 'pad': plain('pad', srgb('#e9e6dc'), .35, wear=.06, coat=.3),
        'corridor floor': plain('corridor floor', srgb('#2f4a4d'), .38, wear=.34, scale=5, bump=.0012), 'footprint': plain('footprint', srgb('#dfe3d4'), .8, wear=.5, scale=60),
    })


def corridor(s):
    """What every piece has in common."""
    surface(s, 'lower wall', -6, 6, 0, STRIPE_Z, 0, blocks('petrol blocks', [c * .80 for c in PETROL]))
    surface(s, 'upper wall', -6, 6, STRIPE_Z, 3.4, 0, blocks('cream blocks', [c * .80 for c in CREAM]))
    s.box('stripe', (-6, -.006, STRIPE_Z - .035), (6, .01, STRIPE_Z + .035), M['club'], .002)
    s.box('floor', (-6, -9.5, -.1), (6, .1, 0), M['corridor floor'], 0)
    s.box('skirting', (-6, -.018, 0), (6, .01, .11), M['dark'], .003)
    s.box('ceiling', (-6, -9.5, 3.4), (6, .1, 3.5), M['cream'], 0)
    s.box('back', (-6, -9.6, 0), (6, -9.5, 3.4), M['cream'], 0)
    for y in (-2.4, -5.5):
        s.box('tube light', (-6, y - .07, 3.30), (6, y + .07, 3.36), M['quiet tubes'], 0)
    gooseneck(s, 0, 2.62, .62, .55)
    area(s, 'fill', (0, -4.2, 2.4), (2.2, 1.2), (1.0, .95, .86), 40, (0, 1, -.28))


def pillar(s):
    """Stands wherever two pieces of wall meet."""
    for lo, hi, m in ((0, STRIPE_Z - .035, M['pillar']), (STRIPE_Z + .035, 3.4, M['cream'])):
        s.box('pillar', (-.085, -.085, lo), (.085, .01, hi), m, .006)
    s.box('pillar stripe', (-.0865, -.0865, STRIPE_Z - .035), (.0865, .01, STRIPE_Z + .035), M['club'], .004)
    s.box('pillar foot', (-.10, -.10, 0), (.10, .01, .11), M['dark'], .005)


def frame(s, half, high, material, wide=.075, deep=.07):
    """The jambs and the lintel, with the dark of the opening behind the leaf."""
    for side in (-1, 1):
        a, b = sorted((side * half, side * (half + wide)))
        s.box('jamb', (a, -deep, 0), (b, .0, high + wide), M[material], .008)
    s.box('lintel', (-half - wide, -deep - .004, high), (half + wide, .0, high + wide), M[material], .008)
    s.box('dark', (-half, -.012, 0), (half, -.004, high), M['black'], 0)
    s.box('sill', (-half, -.10, 0), (half, .0, .007), M['steel'], .002)


def gap(half):
    """The light of the room behind: a line under the door and what it throws on the floor."""
    LIT.box('gap', (-half + .01, -.030, .008), (half - .01, -.026, .026), M['gap light'], 0)
    area(LIT, 'light under the door', (0, -.060, .030), (half * 2 - .04, .02), (1, .68, .33), 3.4, (0, -1, -.10))


def leaf(s, x0, x1, high, material, y=-.046, bottom=.028, bevel=.006):
    s.box('leaf', (x0 + .004, y, bottom), (x1 - .004, -.014, high - .005), M[material], bevel)
    return y


def push_handle(s, x, z, y, name='steel', turn=1):
    s.box('handle plate', (x - .020, y - .006, z - .09), (x + .020, y, z + .09), M[name], .004)
    s.tube('handle', [(x, y, z + .02), (x, y - .045, z + .02), (x + turn * .03, y - .055, z + .02), (x + turn * .12, y - .055, z + .018)], .0105, M[name], 12)


def star(s, x, z, r, y, material):
    ring = [(x + (r if k % 2 == 0 else r * .42) * math.sin(k * math.pi / 5), z + (r if k % 2 == 0 else r * .42) * math.cos(k * math.pi / 5)) for k in range(10)]
    verts = [(px, y, pz) for px, pz in ring] + [(x, y - .022, z)]
    s.mesh('star', verts, [(k, 10, (k + 1) % 10) for k in range(10)], M[material], 0)


def legends_door(s):
    """Two leaves of dark wood, brass and a rope: behind it are the men everybody still talks about."""
    half, high = .72, 1.98
    frame(s, half, high, 'mahogany deep', .10, .09)
    for side in (-1, 1):
        a, b = sorted((0, side * half))
        y = leaf(s, a, b, high, 'mahogany')
        for z0, z1 in ((.34, .90), (1.00, 1.84)):
            s.box('panel edge', (a + .085, y - .012, z0), (b - .085, y + .004, z1), M['mahogany deep'], .010)
            s.box('panel', (a + .115, y - .018, z0 + .03), (b - .115, y, z1 - .03), M['mahogany'], .012)
        s.box('kick plate', (a + .03, y - .005, .06), (b - .03, y, .26), M['gold'], .003)
        ring = [(side * .065 + .050 * math.cos(t), y - .030, 1.00 + .050 * math.sin(t)) for t in np.linspace(0, math.tau, 40)]
        s.tube('ring', ring, .0085, M['gold'], 10)
        s.round('ring knob', (side * .065, y - .020, 1.052), .017, M['gold'])
        star(s, side * .36, 1.42, .135, y - .020, 'gold')
    s.box('brass edge', (-half - .10, -.097, high + .085), (half + .10, -.02, high + .10), M['gold'], .003)
    for x in (-.96, .96):
        s.lathe('post foot', [(0, 0), (.095, 0), (.095, .012), (.060, .028), (.020, .040)], (x, -.42, 0), M['gold'])
        s.tube('post', [(x, -.42, .03), (x, -.42, .84)], .017, M['gold'], 16)
        s.round('post knob', (x, -.42, .875), .038, M['gold'])
    for side in (-1, 1):
        s.tube('rope', [(side * (.96 + .34 * t), -.42 + .38 * t, .80 + .06 * t - .40 * t * (1 - t)) for t in np.linspace(0, 1, 40)], .022, M['velvet'], 14)
        s.tube('wall ring', [(side * 1.30, 0, .87), (side * 1.30, -.05, .87)], .024, M['gold'], 16)
        s.round('wall ring', (side * 1.30, -.05, .87), .030, M['gold'])


def story_door(s):
    """A school door that has been kicked open for forty years. Somebody is late, his bag is early."""
    half, high = .74, 1.96
    frame(s, half, high, 'cream', .075, .06)
    for side in (-1, 1):
        a, b = sorted((0, side * half))
        y = leaf(s, a, b, high, 'school green')
        x0, x1, z0, z1 = a + .17, b - .17, 1.06, 1.76
        s.box('window frame', (x0 - .03, y - .012, z0 - .03), (x1 + .03, y + .01, z1 + .03), M['cream'], .006)
        s.box('glass', (x0, y - .016, z0), (x1, y - .008, z1), M['wired glass'], 0)
        for k in range(1, 9):
            s.box('wire', (x0 + (x1 - x0) * k / 9 - .0011, y - .018, z0), (x0 + (x1 - x0) * k / 9 + .0011, y - .016, z1), M['dark'], 0)
        for k in range(1, 16):
            s.box('wire', (x0, y - .018, z0 + (z1 - z0) * k / 16 - .0011), (x1, y - .016, z0 + (z1 - z0) * k / 16 + .0011), M['dark'], 0)
        s.box('kick plate', (a + .03, y - .005, .05), (b - .03, y, .30), M['galvanised'], .003)
        s.tube('push bar', [(a + .09, y - .055, .93), (b - .09, y - .055, .93)], .014, M['steel'], 12)
        for px in (a + .10, b - .10):
            s.tube('bar foot', [(px, y, .93), (px, y - .055, .93)], .010, M['steel'], 8)
    y = -.046
    # A timetable that hangs by its last strip, a team sheet, and the mark of a ball on the glass.
    s.box('timetable', (.22, y - .020, 1.10), (.50, y - .018, 1.47), M['paper'], 0, tilt=-.10)
    for k in range(5):
        s.box('line', (.255, y - .0215, 1.16 + .055 * k), (.465, y - .0205, 1.168 + .055 * k), M['dark'], 0, tilt=-.10)
    s.box('tape', (.30, y - .022, 1.445), (.40, y - .020, 1.475), M['tape'], 0, tilt=.2)
    s.box('slip', (-.50, y - .008, .60), (-.28, y - .006, .80), M['yellow'], 0, tilt=.13)
    for k in range(3):
        s.box('line', (-.47, y - .0095, .65 + .04 * k), (-.32, y - .0085, .657 + .04 * k), M['dark'], 0, tilt=.13)
    # The bag.
    bx, by = .93, -.30
    s.box('bag', (bx - .17, by - .10, .0), (bx + .17, by + .10, .40), M['blue'], .07, tilt=-.07)
    s.box('bag pocket', (bx - .13, by - .145, .03), (bx + .11, by - .07, .21), M['orange'], .03, tilt=-.07)
    s.box('bag flap', (bx - .165, by - .115, .27), (bx + .165, by + .09, .415), M['blue'], .05, tilt=-.07)
    s.tube('bag loop', [(bx - .04 + .05 * math.cos(t), by, .41 + .05 * math.sin(t)) for t in np.linspace(0, math.pi, 16)], .010, M['dark'], 8)
    s.ball('ball', (-.95, -.34, .11), .11, 1.9, 6)


def quick_door(s):
    """The gate of the cage in the next street: nobody asks who you are, somebody always has a ball."""
    half, high = .70, 1.98
    s.box('sky', (-half - .03, -.008, 0), (half + .03, -.002, high + .03), M['dusk'], 0)
    for k, t in enumerate(np.linspace(1, 0, 14)):
        band = glow('low sky', tuple(c * t ** 1.6 + d * (1 - t ** 1.6) for c, d in zip((.50, .155, .055), (.055, .085, .17))), .9)
        s.box('low sky', (-half, -.010, .70 + .05 * k), (half, -.008, .75 + .05 * k), band, 0)
    for x0, x1, top in ((-.70, -.42, 1.12), (-.44, -.16, .88), (-.18, .12, 1.28), (.10, .42, .98), (.40, .70, 1.18)):
        s.box('house', (x0, -.016, .0), (x1, -.011, top), M['house'], 0)
    random_ = np.random.default_rng(3)
    for x, z in ((-.60, .98), (-.52, .86), (-.60, .74), (-.08, 1.14), (.02, 1.02), (-.08, .90), (.02, .78), (.24, .84), (.50, 1.04), (.60, .92), (.50, .80)):
        if random_.random() < .8:
            s.box('lit window', (x - .020, -.018, z - .026), (x + .020, -.016, z + .026), M['window light'], 0)
    for x in (-.36, .30):
        s.tube('mast', [(x, -.018, .3), (x, -.018, 1.66)], .006, M['house'], 6)
        for dx in (-.045, 0, .045):
            s.round('far lamp', (x + dx, -.020, 1.67), .016, M['far lamp'], 10)
    for side in (-1, 1):
        s.tube('post', [(side * (half + .045), -.055, 0), (side * (half + .045), -.055, 2.3)], .042, M['galvanised'], 20)
    bar = .024
    for a, b in (((-half, .06), (-half, high)), ((half, .06), (half, high)), ((-half, .06), (half, .06)), ((-half, high), (half, high)), ((-half, 1.02), (half, 1.02))):
        s.tube('gate', [(a[0], -.060, a[1]), (b[0], -.060, b[1])], bar, M['galvanised'], 16)
    step = .088
    for way in (-1, 1):
        for k in np.arange(-3.2, 3.2, step):
            line = []
            for t in np.linspace(.06, high, 60):
                x = k + way * (t - 1)
                if -half < x < half:
                    line.append((x, -.060 - .004 * way * math.sin((t) / step * math.tau / 2), t))
            if len(line) > 1:
                s.tube('wire', line, .0036, M['galvanised'], 6)
    s.ball('ball in the fence', (.33, -.085, 1.55), .115, .7, 6)
    s.box('lock plate', (half - .15, -.096, .94), (half - .02, -.070, 1.10), M['dark'], .005)
    s.box('padlock', (half - .125, -.135, .86), (half - .055, -.100, .94), M['brass'], .010, tilt=.25)
    s.tube('shackle', [(half - .075 + .026 * math.cos(t), -.118, .955 + .034 * math.sin(t)) for t in np.linspace(-.2, 2.6, 16)], .0060, M['steel'], 8)
    # Two jackets make a goal, one of them is left.
    blob(s, 'jacket', (-.98, -.34, .045), (.16, .11, .050), M['red'])
    blob(s, 'jacket', (-.92, -.38, .080), (.10, .07, .040), M['red'], .3)
    s.tube('jacket sleeve', [(-.90, -.44, .07), (-.80, -.47, .035), (-.70, -.43, .030)], .030, M['red'], 12)


def match_door(s):
    """The way out to the pitch: club paint, two portholes, and the lawn begins on this side already."""
    half, high = .76, 1.98
    frame(s, half, high, 'white', .085, .07)
    for side in (-1, 1):
        a, b = sorted((0, side * half))
        y = leaf(s, a, b, high, 'clubGloss')
        cx = side * .36
        at = lambda r, n=48: [(cx + r * math.cos(t), 1.42 + r * math.sin(t)) for t in np.linspace(0, math.tau, n, endpoint=False)]
        s.mesh('porthole', [(px, y - .008, pz) for px, pz in at(.135)], [tuple(range(48))], M['pane'], 0)
        s.tube('porthole ring', [(px, y - .008, pz) for px, pz in [*at(.145), at(.145)[0]]], .018, M['white'], 12)
        s.box('band', (a + .004, y - .003, .74), (b - .004, y, .86), M['cloth'], .001)
        s.box('push plate', (side * .04 if side > 0 else -.13, y - .006, .98), (.13 if side > 0 else -.04, y, 1.24), M['steel'], .004)
        s.box('kick plate', (a + .03, y - .005, .05), (b - .03, y, .28), M['steel'], .003)
    s.box('lawn', (-half - .03, -1.6, .0), (half + .03, -.10, .012), M['lawn mat'], .004)
    s.box('line on the lawn', (-half - .03, -.34, .004), (half + .03, -.27, .0135), M['white'], 0)
    for x, name, turn in ((-1.01, 'clubCloth', .12), (1.00, 'yellow', -.10)):
        s.box('kit bag', (x - .15, -.46, .0), (x + .15, -.24, .22), M[name], .075, turn=turn)
        s.box('bag strap', (x - .035, -.475, .02), (x + .035, -.225, .226), M['white'], .02, turn=turn)


def tutorial_door(s):
    """A learner's plate on the door, and cones all the way to it."""
    half, high = .50, 1.96
    frame(s, half, high, 'cream')
    y = leaf(s, -half, half, high, 'lesson')
    for z0, z1 in ((.22, .86),):
        s.box('panel', (-half + .09, y - .007, z0), (half - .09, y, z1), M['lesson'], .010)
    s.box('plate', (-.23, y - .012, 1.20), (.23, y - .002, 1.68), M['white'], .010, tilt=.035)
    for lo, hi in (((-.10, 1.28), (-.025, 1.60)), ((-.025, 1.28), (.12, 1.35))):
        s.box('letter', (lo[0], y - .0165, lo[1]), (hi[0], y - .0125, hi[1]), M['red'], .002, tilt=0)
    push_handle(s, half - .07, 1.02, y, 'brass', -1)
    for k, (x, depth) in enumerate(((-.98, -.30), (-.70, -.55), (.70, -.50), (.98, -.26))):
        cone(s, (x, depth, 0), .26)
    for k in range(3):
        for side in (-1, 1):
            yy = -.22 - .30 * k - (.14 if side > 0 else 0)
            for dy, r in ((-.055, .036), (.055, .027)):
                s.lathe('footprint', [(0, .0015), (r, .0015)], (side * .085, yy + dy, 0), M['footprint'], 20, 1.5)


def free_door(s):
    """The door of the shed: planks, a brace, and more balls than it can hold."""
    half, high = .56, 1.94
    frame(s, half, high, 'plank')
    random_, x, y = np.random.default_rng(12), -half + .004, -.044
    while x < half - .02:
        wide = min(random_.uniform(.13, .17), half - .004 - x)
        s.box('plank', (x + .002, y + random_.uniform(-.003, .003), .03), (x + wide - .002, -.014, high - .006 - random_.uniform(0, .012)), M[('plank', 'plank light')[random_.integers(2)]], .004)
        x += wide
    for z in (.34, 1.62):
        s.box('batten', (-half + .03, y - .028, z - .065), (half - .03, y, z + .065), M['plank light'], .006)
    long_ = math.hypot(1.15, .98)
    s.box('brace', (-long_ / 2, y - .026, .98 - .06), (long_ / 2, y - .002, .98 + .06), M['plank light'], .006, tilt=-math.atan2(1.12, .86))
    for z in (.34, 1.62):
        for px in (-.44, -.15, .15, .44):
            s.round('nail', (px, y - .029, z), .0085, M['steel'], 12)
    s.box('bolt', (half - .22, y - .050, .93), (half + .04, y - .028, .965), M['dark'], .004)
    s.round('bolt knob', (half - .16, y - .056, .948), .020, M['dark'])
    hook = (-.90, 1.62)
    s.tube('hook', [(hook[0], 0, hook[1]), (hook[0], -.16, hook[1]), (hook[0], -.175, hook[1] + .03)], .010, M['brass'], 10)
    net_of_balls(s, (hook[0], -.17, hook[1] - .005), 1.35)
    for x, depth, turn in ((.86, -.26, .4), (1.03, -.46, 1.7), (.70, -.52, 2.6)):
        s.ball('ball', (x, depth, .11), .11, turn, 6)


def challenges_door(s):
    """A garage door that became a goal wall; what has been won hangs beside it."""
    half, high = .82, 1.94
    frame(s, half, high, 'galvanised', .07, .06)
    y = -.040
    for k in range(16):
        z = .03 + k * (high - .04) / 16
        s.box('slat', (-half + .004, y - .006 * (k % 2), z + .002), (half - .004, -.014, z + (high - .04) / 16 - .002), M['shutter'], .010)
    s.box('goal wall', (-.66, y - .030, .22), (.66, y - .008, 1.66), M['wall yellow'], .006)
    for lo, hi in (((-.66, .22), (.66, .265)), ((-.66, 1.615), (.66, 1.66)), ((-.66, .265), (-.615, 1.615)), ((.615, .265), (.66, 1.615))):
        s.box('wall edge', (lo[0], y - .033, lo[1]), (hi[0], y - .029, hi[1]), M['white'], .001)
    for x, z in ((-.33, 1.30), (.33, .58)):
        ring = lambda r: [(x + r * math.cos(t), y - .032, z + r * math.sin(t)) for t in np.linspace(0, math.tau, 48, endpoint=False)]
        s.mesh('hole', ring(.185), [tuple(range(48))], M['black'], 0)
        s.tube('hole rim', [*ring(.192), ring(.192)[0]], .016, M['red'], 12)
    s.ball('ball in the hole', (.33, y - .06, .58 - .060), .115, 1.1, 6)
    for k, (x, z) in enumerate(((-1.02, 1.62), (1.01, 1.72), (1.01, 1.30))):
        metal = ('bronze medal', 'gold', 'silver')[k]
        s.round('nail', (x, -.014, z), .010, M['steel'], 12)
        for side in (-1, 1):
            s.mesh('ribbon', [(x - .004, -.010, z), (x + .004, -.010, z), (x + side * .030 + .016, -.014, z - .20), (x + side * .030 - .016, -.014, z - .20)], [(0, 1, 2, 3)], M['clubCloth' if side < 0 else 'cloth'], 0)
        put(s, lambda: s.lathe('medal', [(0, 0), (.066, 0), (.070, .004), (.070, .010), (.060, .013), (.056, .010), (0, .010)], (0, 0, 0), M[metal], 44), TURN(math.pi / 2, 'X'), MOVE((x, -.014, z - .255)))
        star(s, x, z - .255, .030, -.026, metal)


def pad(s, at, tilt=0.0, size=1.0):
    """The pad that hangs on its own cable, because it got lost too often."""
    def make():
        for side in (-1, 1):
            blob(s, 'pad grip', (side * .066, 0, -.030), (.036, .026, .064), M['pad'], side * -.42)
            blob(s, 'pad shoulder', (side * .050, 0, .020), (.056, .028, .036), M['pad'])
        s.box('pad body', (-.062, -.024, -.018), (.062, .024, .046), M['pad'], .020)
        for x, z in ((-.030, -.012), (.030, -.012)):
            put(s, lambda: s.lathe('stick', [(0, 0), (.0155, 0), (.0155, .010), (.011, .016), (0, .014)], (0, 0, 0), M['black'], 24), TURN(math.pi / 2, 'X'), MOVE((x, -.022, z)))
        for dx, dz, m in ((0, .014, 'yellow'), (0, -.014, 'signal green'), (.014, 0, 'red'), (-.014, 0, 'blue')):
            s.round('key', (.066 + dx, -.029, .026 + dz), .0062, M[m], 14)
        for lo, hi in (((-.086, .021), (-.046, .031)), ((-.071, .006), (-.061, .046))):
            s.box('cross', (lo[0], -.032, lo[1]), (hi[0], -.022, hi[1]), M['black'], .002)
    put(s, make, SIZE(size), TURN(tilt, 'Y'), MOVE(at))


def controls_door(s):
    """The switch cabinet: one lever for everything, and somebody has labelled nothing."""
    half, high = .56, 1.94
    frame(s, half, high, 'cabinet', .06, .10)
    y = leaf(s, -half, half, high, 'cabinet', -.088)
    s.box('fold', (-half + .05, y - .006, .08), (half - .05, y, high - .07), M['cabinet'], .008)
    y -= .006
    for k in range(6):
        s.box('vent', (-.34, y - .004, .18 + .045 * k), (.34, y + .002, .195 + .045 * k), M['black'], .002)
    # The warning, the three lamps, the lever, two dials.
    s.mesh('warning', [(-.40, y - .003, 1.44), (-.10, y - .003, 1.44), (-.25, y - .003, 1.70)], [(0, 1, 2)], M['black'], 0)
    s.mesh('warning', [(-.378, y - .005, 1.453), (-.122, y - .005, 1.453), (-.25, y - .005, 1.675)], [(0, 1, 2)], M['yellow'], 0)
    s.mesh('bolt', [(-.235, y - .007, 1.615), (-.285, y - .007, 1.535), (-.250, y - .007, 1.535), (-.268, y - .007, 1.468), (-.215, y - .007, 1.555), (-.248, y - .007, 1.555)], [(0, 1, 2, 5), (2, 3, 4, 5)], M['black'], 0)
    for k, name in enumerate(('signal red', 'signal yellow', 'signal green')):
        put(s, lambda: s.lathe('lamp ring', [(.040, 0), (.040, .016), (.030, .018), (.030, 0)], (0, 0, 0), M['steel'], 30), TURN(math.pi / 2, 'X'), MOVE((.10 + .115 * k, y, 1.60)))
        s.round('lamp', (.10 + .115 * k, y - .008, 1.60), .030, M[name])
    for x, lean in ((-.30, -.7), (-.30 + .20, .5)):
        put(s, lambda: s.lathe('dial', [(0, 0), (.072, 0), (.072, .010), (.060, .014), (.030, .016), (.028, .040), (0, .042)], (0, 0, 0), M['dark'], 40), TURN(math.pi / 2, 'X'), MOVE((x, y, 1.16)))
        s.box('dial mark', (x - .006, y - .046, 1.13), (x + .006, y - .041, 1.20), M['white'], .001, tilt=lean)
    s.box('lever box', (.16, y - .030, .92), (.38, y, 1.40), M['dark'], .010)
    s.box('lever slot', (.255, y - .034, .97), (.285, y - .029, 1.35), M['black'], .002)
    s.tube('lever', [(.27, y - .03, 1.12), (.27, y - .16, 1.28)], .016, M['steel'], 14)
    s.round('lever knob', (.27, y - .175, 1.30), .042, M['red'], 28)
    # Pipes leave the cabinet in both directions.
    for side, z in ((-1, 1.74), (-1, 1.66), (1, 1.70)):
        s.tube('conduit', [(side * .60, -.045, z), (side * .86, -.045, z), (side * .90, -.045, z + .04), (side * .90, -.045, 2.4)] if z != 1.66 else [(side * .60, -.045, z), (side * .96, -.045, z), (side * 1.0, -.045, z + .04), (side * 1.0, -.045, 2.4)], .019, M['galvanised'], 14)
    s.box('socket', (.80, -.045, .92), (.96, 0, 1.08), M['cream'], .010)
    s.round('plug', (.88, -.060, 1.0), .026, M['black'])
    line = [(.88, -.075, .99), (.90, -.13, .94), (.96, -.14, .80), (.93, -.14, .66), (.89, -.14, .585)]
    fine = np.array([[np.interp(t, np.linspace(0, 1, len(line)), [p[k] for p in line]) for k in range(3)] for t in np.linspace(0, 1, 50)])
    for _ in range(12):
        fine[1:-1] = (fine[:-2] + 2 * fine[1:-1] + fine[2:]) / 4
    s.tube('cable', [tuple(p) for p in fine], .0065, M['black'], 8)
    pad(s, (.885, -.14, .52), .16, 1.35)


# The door, and half the width of the gap under it.
DOORS_ = {'legends': (legends_door, .72), 'story': (story_door, .74), 'quick': (quick_door, .70), 'match': (match_door, .76),
          'tutorial': (tutorial_door, .50), 'free': (free_door, .56), 'challenges': (challenges_door, .82), 'controls': (controls_door, .56), 'pillar': (pillar, 0)}


def walk():
    global FORMAT, LIT
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    for name in DOORS_ if wanted_ == 'all' else wanted_.split(','):
        for item in list(bpy.data.objects):
            bpy.data.objects.remove(item)
        for old in list(bpy.data.collections):
            bpy.data.collections.remove(old)
        CLUB_NODES.clear()
        LAMPS.clear()
        scene = settings()
        materials()
        room_materials()
        own_materials()
        M['pillar'] = plain('pillar paint', [c * .72 for c in PETROL], .5, wear=.18, scale=5)
        scene.world = bpy.data.worlds.get('dark') or bpy.data.worlds.new('dark')
        scene.world.color = (0, 0, 0)
        room, LIT = Shapes('corridor'), Shapes('light')
        corridor(room)
        make, half = DOORS_[name]
        make(room)
        if half:
            gap(half)
        camera()
        FORMAT = name
        LIT.collection.hide_render = True
        club(.80)
        shut = render('back')[..., :3]
        save(f'{name}-back', tone(glare(shut), 1.12))
        club(0)
        black = render('back-black', 1, max(16, SAMPLES * 2 // 3))[..., :3]
        save(f'{name}-club', club_share(shut, black, glare(shut)))
        if not half:
            continue
        club(.80)
        LIT.collection.hide_render = False
        save(f'{name}-lit', tone(glare(render('lit')[..., :3]), 1.12))
        print('TIMES', name, json.dumps(TIMES))


walk()
