"""
The comic style of 4.0 as an overlay for build_footballer.py (style=tools/blender/figure_style.py): bigger head on a slim neck, sloping
shoulders, larger hands, high wide boots, thick collar and socks. Every man has a face of his own, described in figure_faces.json.
Runs in the namespace of the script; the 16 posed joints stay where they are.
"""
import json
import os

FACES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(STYLE)), 'figure_faces.json'), encoding='utf-8'))
BASE_FACE = FACES.pop('default')
FACES = {name: {key: ({**BASE_FACE[key], **face[key]} if isinstance(BASE_FACE[key], dict) else face[key]) if key in face else BASE_FACE[key] for key in BASE_FACE}
         for name, face in {'plain': {}, **FACES}.items()}

# ---------------------------------------------------------------- where the head sits
# The head grows upwards from HEAD_BASE; HEAD_DROP lowers it onto the neck and HEAD_BACK keeps the longer face over the chest.
HEAD_SIZE, HEAD_BASE, HEAD_DROP, HEAD_BACK = 1.30, 1.560, .026, .006


def unsized(p):
    return p[0] / HEAD_SIZE, HEAD_BASE + (p[1] + HEAD_DROP - HEAD_BASE) / HEAD_SIZE, (p[2] + HEAD_BACK) / HEAD_SIZE


def sized(volume):
    return lambda p: volume(unsized(p)) * HEAD_SIZE


def grown(half, y0, y1, z0, z1):
    s = HEAD_SIZE
    return half * s, HEAD_BASE + (y0 - HEAD_BASE) * s - HEAD_DROP, HEAD_BASE + (y1 - HEAD_BASE) * s - HEAD_DROP, z0 * s - HEAD_BACK, z1 * s - HEAD_BACK


# ---------------------------------------------------------------- faces
def block(p, c, r, n):
    """Between an ellipsoid (n = 2) and a box with round edges."""
    x, y, z = (np.abs(p[i] - c[i]) / r[i] for i in range(3))
    return ((x ** n + y ** n + z ** n) ** (1 / n) - 1) * min(r)


def carve(q, a, b, width):
    """1 along a stroke drawn on the face, fading over `width`."""
    return np.exp(-(np.maximum(flat(q, a, b, 0, 0), 0) / width) ** 2)


def ear_of(q, face):
    """A shell on a stalk: `out` turns it away from the head like a door."""
    e = face['ear']
    at = (face['skull'][0] * .955, e['y'], .006)
    s, c = math.sin(e['out']), math.cos(e['out'])
    x, y, z = q[0] - at[0], q[1] - at[1], q[2] - at[2]
    along, off = x * s - z * c, x * c + z * s
    # Wide at the top, narrow at the lobe, leaning back a little.
    along = along - y * .22
    w, h = e['w'], e['h']
    local = (off, y, along - w * .78)
    taper = 1 - .30 * smooth(0, -h, y)
    shell = ell((local[0], local[1], local[2] / taper), (0, 0, 0), (.0088, h, w))
    bowl = ell((local[0], local[1], local[2] / taper), (.0085, h * .10, w * .10), (.0085, h * .66, w * .62))
    return smax(shell, -bowl, .003)


def curve(points):
    """A smooth line through (at, value) pairs that never swings past them (monotone cubic)."""
    x, y = (np.array([row[i] for row in points], np.float64) for i in (0, 1))
    h, slope = np.diff(x), np.diff(y) / np.diff(x)
    m = np.zeros(len(x))
    m[0], m[-1] = slope[0], slope[-1]
    for i in range(1, len(x) - 1):
        if slope[i - 1] * slope[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / slope[i - 1] + b / slope[i])

    def at(t):
        t = np.clip(t, x[0], x[-1])
        i = np.clip(np.searchsorted(x, t, side='right') - 1, 0, len(x) - 2)
        u = (t - x[i]) / h[i]
        return ((1 + 2 * u) * (1 - u) ** 2 * y[i] + u * (1 - u) ** 2 * h[i] * m[i] + u * u * (3 - 2 * u) * y[i + 1] + u * u * (u - 1) * h[i] * m[i + 1]).astype(np.float32)
    return at


def nose_of(p, f):
    """
    A wedge, not a handle: a narrow bridge plane whose two sides run down into the face over the whole length, with the tip and
    the wings let into it. The line from the side is that of the numbers in figure_faces.json.
    """
    n = f['nose']
    (y0, z0), (y1, z1) = n['from'], n['tip']
    x, y, z = p
    rb, rt, wing, wr = n['rb'], n['rt'], n['wing'], n['wr']
    ball = z1 - rt * .35
    t = np.clip((y0 - y) / (y0 - y1), -.7, 1)
    bend = n['bend'] * np.exp(-((y - (y0 * .45 + y1 * .55)) / .014) ** 2)
    hump = n['hump'] * np.exp(-((y - (y0 * .55 + y1 * .45)) / .016) ** 2)
    crest = z0 + rb + (ball + rt - z0 - rb) * t + hump
    low = np.maximum(t, 0)
    flat_half, slope = rb * .55 + (rt * .62 - rb * .55) * low, n['side'][0] + (n['side'][1] - n['side'][0]) * low ** 1.5
    a = np.abs(x - bend)
    sides = (a - flat_half - slope * np.maximum(crest - z, 0)) / np.sqrt(1 + slope ** 2)
    d = smax(sides, (z - crest) * .92, .0045)
    # Its floor runs from under the tip back to the lip.
    d = smax(d, (y1 - rt * .80 + (ball - z) * n['floor']) - y, .005)
    d = smax(smax(d, y - y0 - .022, .010), .045 - z, .004)
    d = smin(d, ell((x - bend * .4, y, z), (0, y1, ball), (rt, rt, rt)), .007)
    d = smin(d, ell((np.abs(x - bend * .4), y, z), (wing[0], wing[1], wing[2] - wr[2] * .35), (wr[0], wr[1] * 1.08, wr[2] * 1.45)), .007)
    return d


# Close by, the game cuts eyes and mouth into a whole skin and sews them in; only from afar Blender opens the eyes.
WHOLE = LEVEL != 'far'


def face_of(name, closed=WHOLE):
    """
    Skull and face are two clean bodies: an egg and a mass drawn by its outlines from the front (half width) and from the side
    (how far the face reaches forward). `closed` leaves the holes of the eyes away. `planes` are cut off with a soft edge, `scoops` are hollowed out: few, clear and on purpose.
    """
    f = FACES[name]
    nose, ridge, mouth = f['nose'], f['ridge'], f['mouth']
    ex, ey, ez = f['eye']['at']
    er = f['eye']['r']
    rows = f['rows']
    half, ahead, corner = (curve([(row[0], row[i]) for row in rows]) for i in (1, 2, 3))
    low = rows[0][0]
    # The widest place lies in front of the ear at the height of the eyes and under the mouth at the chin.
    middle = curve([(low, .040), (low + .045, .012), (1.67, .002), (1.74, -.010)])
    behind = curve([(low, .030), (low + .050, .026), (1.67, .018), (1.74, .040)])

    # `facets`: direction, how deep it cuts, softness. Each takes one clear plane off the round mass: cheekbone, jaw, temple.
    sides = []
    heights, turns = np.meshgrid(np.linspace(low + .006, 1.735, 60).astype(np.float32), np.linspace(0, math.pi / 2, 60).astype(np.float32))
    edge, reach, power, core = half(heights), ahead(heights), corner(heights), middle(heights)
    shell = edge * np.maximum(np.cos(turns), 1e-6) ** (2 / power), heights, core + (reach - core) * np.maximum(np.sin(turns), 1e-6) ** (2 / power)
    for nx, ny, nz, y0, y1, deep, k in f['facets']:
        size = math.sqrt(nx * nx + ny * ny + nz * nz)
        way = (nx / size, ny / size, nz / size)
        there = (heights > y0) & (heights < y1)
        sides.append((way, k, float(sum(shell[i] * way[i] for i in range(3))[there].max()) - deep))

    def volume(p):
        q = mirrored(p)
        x, y, z = q
        d = ell(q, (0, f['skullY'], -.016), tuple(f['skull']))
        w, front, n, c = half(y), ahead(y), corner(y), middle(y)
        reach = np.where(z > c, front - c, behind(y))
        mass = ((np.abs(x / w) ** n + np.abs((z - c) / reach) ** n) ** (1 / n) - 1)
        # Distances must not jump where front and back meet, or the seam to the skull tears open there.
        rear = np.minimum(w, behind(y))
        mass = mass * (rear + (np.minimum(w, front - c) - rear) * smooth(0, .035, z - c))
        # The lower edge climbs from the chin to the corner of the jaw.
        edge = low - .004 + f['jawRise'] * np.clip((.066 - z) / .070, 0, 1.25)
        mass = smax(smax(mass, edge - y, f['jawEdge']), y - 1.742, .030)
        d = smin(d, mass, .030)
        # Under the nose the face comes forward and bends back at the corners of the mouth: lips lie round it, not on a board.
        wide, tall, out = f['muzzle']
        d = smin(d, ell(q, (0, mouth['y'] + .002, ahead(np.float32(mouth['y'])) + out - .034), (wide, tall, .034)), .020)
        cheek = f['cheek']
        if cheek['full']:
            d = smin(d, ell(q, cheek['at'], tuple(r * (.7 + .3 * cheek['full']) for r in cheek['r']), .2), cheek['k'])
        for nx, ny, nz, px, py, pz, k in f['planes']:
            size = math.sqrt(nx * nx + ny * ny + nz * nz)
            d = smax(d, ((x - px) * nx + (y - py) * ny + (z - pz) * nz) / size, k)
        for (nx, ny, nz), k, level in sides:
            d = smax(d, x * nx + y * ny + z * nz - level, k)
        for cx, cy, cz, rx, ry, rz, k in f['scoops']:
            d = smax(d, -ell(q, (cx, cy, cz), (rx, ry, rz), .25), k)
        if f['bone']:
            # Cheekbone: one bar from beside the nose to the ear.
            d = smin(d, cone(q, (.045, 1.656, .062), (.074, 1.671, .016), .0115 * f['bone'], .0095 * f['bone']), .014)
        if f['chin'][0]:
            wide, tall, out = f['chin']
            d = smin(d, block(q, (0, low + tall + .001, ahead(np.float32(low + tall)) - .010 + out), (wide, tall, .012), 3), .016)
        d = smin(d, cone(q, (.006, ridge['y'], ridge['z']), (.052, ridge['y'] + .002 - ridge['drop'], ridge['z'] - .020), ridge['r'], ridge['r'] * .86), ridge['k'])
        # The skin swells softly round the ball and opens in front of it; the lids are parts of their own and cover the edge.
        ball = np.sqrt((x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2)
        if closed:
            # Under the eye the swelling runs down into the cheek: no ledge, so no bag.
            d = smin(d, cone(q, (ex, ey, ez), (ex + .002, ey - er * 1.25, ez - .002), er * 1.030, er * .80), .010)
        else:
            d = smin(d, ball - er * .975, .009)
        # Below, the skin itself is the lid: the hole ends where the eye ends, so there is no bag.
        drop = np.where(y < ey, (y - ey) * er * .93 / f['eye']['low'], y - ey)
        if not closed:
            d = smax(d, -cone((x, ey + drop, z), (ex, ey, ez), (ex + .004, ey, ez + .060), er * .93, er * .97), .003)
            # Nothing of the skin rises over the ball itself.
            d = smax(d, -np.maximum(ball - er * 1.006, ez - .004 - z), .0015)
        # Only the bridge of the nose may be bent, so it is not mirrored.
        wing = nose['wing']
        d = smin(d, nose_of(p, f), .010)
        # A soft shelf for the lower lip.
        d = d + .0020 * carve(q, (0, mouth['y'] - .0150), (.014, mouth['y'] - .0145), .0060) * smooth(.05, .07, z)
        return smin(d, ear_of(q, f), .005)
    return volume


def neck_of(face):
    n = face['neck']
    r = n['r']

    def volume(p):
        q = mirrored(p)
        x, y, z = p
        d = cone(q, (0, 1.42, -.012), (0, 1.600, -.011), .0580 * r, .0490 * r)
        # Muscle running down to the shoulders.
        d = smin(d, cone(q, (.020, 1.545, -.040), (.085, 1.450, -.028), .024 * r, .016), .030)
        if n['apple']:
            d = smin(d, ell(q, (0, 1.529, .028 * r), (.0100, .0165, .012 * n['apple'] + .004)), .018)
        # It widens into the collar and fills it: no look into the shirt beside the neck.
        foot = smax(neckline(p) + .0030, y - np.minimum(1.496 + .80 * np.maximum(.03 - z, 0), 1.536), .016)
        d = smin(d, foot, .030)
        return smax(d, neckline(p) + .0038 - .09 * smooth(1.510, 1.565, y + .46 * np.minimum(z, 0)), .005)
    return volume


def whole_face(name, closed=WHOLE):
    upper, neck = sized(face_of(name, closed)), neck_of(FACES[name])
    return lambda p: smin(upper(p), neck(p), .012)


def weigh_face(name):
    upper, neck = sized(face_of(name)), neck_of(FACES[name])
    line = FACES[name]['mouth']['y']

    def weigh(p):
        out = {}
        torso_weights(p, 1, out)
        skull_share = smooth(-.012, .012, neck(p) - upper(p)) * smooth(1.515, 1.545, p[1] + np.maximum(p[2], 0) * .25)
        for key in list(out):
            out[key] = out[key] * (1 - skull_share)
        out['head'] = out['head'] + skull_share
        x, y, z = unsized((np.abs(p[0]), p[1], p[2]))
        jaw = smooth(line + .012, line - .010, y) * smooth(-.012, .040, z) * skull_share
        for key in list(out):
            out[key] = out[key] * (1 - jaw)
        out['jaw'] = jaw
        return out
    return weigh


def weigh_beard(name):
    """A beard hangs on skull and jaw alone, even where it lies on the chest."""
    line = FACES[name]['mouth']['y']

    def weigh(p):
        x, y, z = unsized((np.abs(p[0]), p[1], p[2]))
        jaw = smooth(line + .012, line - .010, y) * smooth(-.012, .040, z)
        return {'head': 1 - jaw, 'jaw': jaw}
    return weigh


# Helpers of the head move with it; they are not posed by any clip.
def placed(x, y, z):
    return x * HEAD_SIZE, HEAD_BASE + (y - HEAD_BASE) * HEAD_SIZE - HEAD_DROP, z * HEAD_SIZE - HEAD_BACK


JOINTS['jaw'] = placed(0, 1.648, .004)
JOINTS['leftEye'] = placed(*BASE_FACE['eye']['at'])

# ---------------------------------------------------------------- hands, legs, boots
# A mitten: thick palm, four short fingers held together and half closed, a strong thumb. It is modelled at the wrist and then enlarged.
HAND_SIZE, WRIST = 1.44, (.284, .940, .006)
KNUCKLE, MIDDLE, THUMB = (.2900, .8560, .0080), (.2740, .8230, .0080), (.2800, .9080, .0400)


def unhanded(p):
    q = mirrored(p)
    return tuple(WRIST[i] + (q[i] - WRIST[i]) / HAND_SIZE for i in range(3))


def hand_pieces(q, fat=1.0, spread=1.0):
    """A square palm with the ball of the thumb; middle and ring finger go together, the index and the little one stand off."""
    palm = block(q, (.2865, .8890, .0060), (.0170 * fat, .0395, .0420 * spread), 3.4)
    palm = smin(palm, cone(q, (.2840, .9500, .0060), (.2850, .9000, .0060), .0210, .0215, .92, 1.25), .014)
    # The heel under the thumb; the edge of the hand on the other side.
    palm = smin(palm, ell(q, (.2760, .9020, .0270 * spread), (.0165 * fat, .0300, .0185)), .008)
    roots, ends = [], []
    for z, long, thick, fan, low in ((.0365, .97, .0120, .12, .8630), (.0135, 1.12, .0124, .02, .8610), (-.0095, 1.06, .0120, -.02, .8620), (-.0310, .86, .0108, -.13, .8660)):
        z, thick = .006 + (z - .006) * spread, thick * fat
        point, angle, points = [.2885, low, z], .28, [(.2885, low, z)]
        for bone, curl in ((.033, .74), (.021, .66), (.012, 0)):
            point = [point[0] - math.sin(angle) * bone * long, point[1] - math.cos(angle) * bone * long, point[2] + fan * bone]
            points.append(tuple(point))
            angle += curl
        # A knuckle, then a finger that gets a little thinner.
        roots.append(cone(q, points[0], points[1], thick * 1.05, thick * .96))
        ends.append(chain(q, points[1:], [thick * .96, thick * .93, thick * .84], .003))
    thumb = chain(q, [(.2800, .9160, .0300), (.2730, .8910, .0560), (.2650, .8680, .0640), (.2590, .8530, .0620)], [.0165 * fat, .0140 * fat, .0142 * fat, .0118 * fat], .005)
    return palm, roots, ends, thumb


# Further away the gaps between the fingers would only flicker.
BETWEEN = {'near': .0012, 'game': .0030, 'far': .0100}[LEVEL]


def small_hands(q, fat=1.0, spread=1.0):
    palm, roots, ends, thumb = hand_pieces(q, fat, spread)
    d = None
    for root, end in zip(roots, ends):
        finger = smin(root, end, .003)
        d = finger if d is None else smin(d, finger, BETWEEN)
    return smin(smin(palm, d, .0045), thumb, .007)


def hands(p):
    return small_hands(unhanded(p)) * HAND_SIZE


def glove(fat, top, wide=1.0):
    """A glove is a block of foam: fat fingers in two groups, a broad palm with flat planes, a seam round the edge."""
    def volume(p):
        q = unhanded(p)
        d = small_hands(q, fat, wide)
        d = smin(d, block(q, (.2870, .8890, .0060), (.0255, .0450, .0465 * wide), 3.6), .007)
        return smax(d, q[1] - top, .004) * HAND_SIZE
    return volume


def glove_strap(low, top):
    """A wide cuff that opens towards the elbow, and the panel on the back of the hand that is sewn into the foam."""
    low, top = .926, 1.026
    foam = glove(1.12, .956, 1.19)

    def volume(p):
        q = mirrored(p)
        t = (q[1] - low) / (top - low)
        cuff = cone(q, (.2840, .930, .0060), (.2710, 1.030, .0010), .0400, .0520, .92, 1.06) + .0016 * np.exp(-((t - .30) / .07) ** 2)
        cuff = smax(cuff, np.maximum(low - q[1], q[1] - top), .007)
        u = unhanded(p)
        # Wide at the knuckles, narrow at the wrist.
        width = .024 + .016 * smooth(.925, .870, u[1])
        panel = smax(np.maximum(np.abs(u[2] - .0060) - width, np.abs(u[1] - .8890) - .0270) * HAND_SIZE, (.2980 - u[0]) * HAND_SIZE, .003)
        return np.minimum(cuff, smax(np.abs(foam(p)) - .0016, panel, .002))
    return volume


for finger, place in (('leftFingers', KNUCKLE), ('leftFingertips', MIDDLE), ('leftThumb', THUMB)):
    JOINTS[finger] = tuple(WRIST[i] + (place[i] - WRIST[i]) * HAND_SIZE for i in range(3))


def arm_weights(p, share, out):
    x, y, z = unhanded(p)
    e = JOINTS['leftForearm']
    elbow = smooth(e[1] + .050, e[1] - .045, p[1])
    wrist = smooth(.958, .922, np.where(p[1] < WRIST[1], y, p[1]))
    two_sided(p[0], 'Arm', share * (1 - elbow), out)
    lower = share * elbow * (1 - wrist)
    twist = smooth(1.130, 1.020, p[1])
    two_sided(p[0], 'Forearm', lower * (1 - twist), out)
    two_sided(p[0], 'ForearmTwist', lower * twist, out)
    # Every corner belongs to the piece it lies on, so that neighbours never tear each other along.
    palm, roots, ends, thumb_d = hand_pieces((x, y, z))
    root, end = np.min(roots, axis=0), np.min(ends, axis=0)
    thumb = smooth(-.003, .009, np.minimum(palm, np.minimum(root, end)) - thumb_d) * smooth(.930, .900, y)
    fingers = smooth(-.006, .008, palm - np.minimum(root, end)) * smooth(.880, .858, y) * (1 - thumb)
    tips = smooth(-.0045, .0045, root - end)
    two_sided(p[0], 'Thumb', share * wrist * thumb, out)
    two_sided(p[0], 'Fingers', share * wrist * fingers * (1 - tips), out)
    two_sided(p[0], 'Fingertips', share * wrist * fingers * tips, out)
    two_sided(p[0], 'Hand', share * wrist * (1 - thumb) * (1 - fingers), out)


def arms(p):
    q = mirrored(p)
    a, e, w = JOINTS['leftArm'], JOINTS['leftForearm'], JOINTS['leftHand']
    d = cone(q, a, e, .050, .041)
    d = smin(d, ell(q, (.226, 1.290, .008), (.043, .095, .046), .22, 'z'), .03)
    d = smin(d, cone(q, e, w, .041, .0315, 1, 1.12), .02)
    # One long swelling below the elbow instead of several muscles.
    d = smin(d, ell(q, (.262, 1.110, .004), (.0430, .088, .0460), .14, 'z'), .03)
    d = smin(d, hands(p), .018)
    return smax(d + .005 * smooth(1.222, 1.250, p[1]), p[1] - 1.300, .004)


def legs(p):
    """Thigh, knee and one long calf whose highest place lies close under the knee."""
    q = mirrored(p)
    d = cone(q, (.106, .90, .002), (.110, .53, .004), .092, .061, 1, 1.05)
    d = smin(d, ell(q, (.126, .70, .022), (.060, .155, .062), .05), .035)
    d = smin(d, ell(q, (.110, .520, .034), (.038, .046, .030)), .022)
    d = smin(d, cone(q, (.110, .52, .0), (.108, .11, -.004), .055, .0375), .03)
    # Under the shorts it is a little slimmer, so that it stays there when he stretches.
    return smin(d, ell(q, (.112, .418, -.022), (.060, .150, .057), -.04), .040) + .007 * smooth(.655, .715, q[1])


def shin_sleeve(p):
    q = mirrored(p)
    d = smin(legs(p) - .0075, ell(q, (.108, .315, .030), (.040, .125, .024)), .020)
    return d - .0022 * smooth(.22, .15, q[1]) * np.sin(q[1] * 200)


def sock_band(p):
    return smax(shin_sleeve(p) - .0055, np.abs(p[1] - .448) - .0210, .008)


def ankle_tape(p):
    """Wound round the sock above the shaft of the boot, which is higher here than life."""
    return smax(np.minimum(shin_sleeve(p), legs(p) - .0055) - .0048 - .0007 * np.sin(p[1] * 420 + p[0] * 70), np.abs(p[1] - .196) - .024, .005)


def boot_stripe(p):
    """The mark on the side of the boot: one fat bolt."""
    q = mirrored(p)
    f = (q[2], q[1], np.zeros_like(q[0]))
    bolt = np.minimum(np.minimum(cone(f, (.080, .0640, 0), (.030, .0470, 0), .0016, .0072), cone(f, (.030, .0470, 0), (.056, .0430, 0), .0072, .0072)), cone(f, (.056, .0430, 0), (-.004, .0265, 0), .0072, .0012))
    return smax(np.abs(boots(p)) - .0026, bolt, .002)


BOOT_HIGH = 1.30


def boot_collar(p):
    """The boot knitted on into the sock: it lies close on the ankle and ends in one clean hem, higher behind than in front."""
    x, y, z = p
    hem = .222 - .16 * z
    # Down at the shoe it is as wide as the shoe, so both are one thing.
    d = shin_sleeve(p) - .0030 - .0012 * smooth(.016, .010, np.abs(y - hem + .010)) - .0100 * smooth(.206, .177, y) * smooth(.157, .170, y)
    return smax(d, np.maximum(y - hem, .140 - y), .0045)


def trainers(p):
    """A flat sole as thick as a thumb over the studs: with it the boot is a shoe for the touchline."""
    return smax(outline(mirrored(p)) - .0045, np.abs(p[1] - .0135) - .0140, .006)


def trousers(p):
    """Tracksuit trousers: one fall from the hip to the heel, two folds behind the knee, cloth that gathers a little on the shoe."""
    x, y, z = p
    q = mirrored(p)
    d = smin(cone(q, (.092, .92, -.004), (.116, .560, .000), .0900, .0800, 1, 1.06), cone(q, (.116, .560, .000), (.114, .130, -.006), .0800, .0640, 1, 1.12), .040)
    d = smin(d, ell(q, (0, .940, -.004), (.152, .086, .110)), .030)
    d = smin(d, ell(q, (.070, .870, -.058), (.070, .075, .054)), .03)
    angle = np.arctan2(z, q[0] - .114)
    d = d - .0026 * np.exp(-((y - .520) / .060) ** 2) * np.sin(y * 70 + angle * 2.5) * smooth(.06, -.03, z) - .0040 * smooth(.270, .170, y) * np.sin(y * 92 + angle * 1.2)
    d = d - .0030 * smooth(.90, .80, y) * smooth(.58, .70, y) * np.sin(angle * 4 + y * 16)
    # A crease down the front.
    d = d - .0028 * np.exp(-((q[0] - .116) / .010) ** 2) * smooth(.02, .06, z) * smooth(.12, .2, y)
    d = smax(d, .112 - .35 * np.clip(z, -.05, .05) - y, .006)
    d = smax(d, y - .975, .01)
    return np.where(y > .850, smax(d, trunk(p) + .0130 - .03 * smooth(.885, .850, y), .006), d)


def weigh_trousers(p):
    out, upper, share = {}, weigh_shorts(p), smooth(.66, .78, p[1])
    for weights, part in ((weigh_legs(p), 1 - share), (upper, share)):
        for bone, value in weights.items():
            out[bone] = out.get(bone, 0) + value * part
    return out


def under_shorts(p):
    """Tights under the shorts: thick enough to be cloth, with a flat hem above the knee. Further away thicker, or the thigh would come through."""
    y, thick = p[1], {'near': .0062, 'game': .0085, 'far': .0105}[LEVEL]
    # Inside the shorts it ends at once; there it could only look out.
    thick = thick * smooth(.668, .646, y) - .004 * smooth(.654, .672, y)
    # The hem stays clear of the knee, which begins to bend at 0.570: what bends could only look out from under it.
    return smax(legs(p) - thick - .0016 * smooth(.014, .009, np.abs(y - .608)), np.maximum(.594 - y, y - .676), .005)


def snood(p):
    """A soft tube of fleece: it comes out of the collar, stands up under the chin in two folds and is higher at the nape."""
    x, y, z = p
    wide = np.interp(y, (1.43, 1.49, 1.525, 1.555, 1.60), (.0640, .0650, .0745, .0790, .0720)).astype(np.float32)
    d = (np.sqrt((x / wide) ** 2 + ((z + .008) / (wide * 1.05)) ** 2) - 1) * wide
    d = np.abs(d + .0030 * np.sin(y * 150 + 1.1 * np.sin(np.arctan2(x, z) * 2 + .7)) + .0040) - .0062
    d = smax(d, np.maximum(y - (1.556 - .28 * z), 1.440 - y), .009)
    # Below it lies over shirt and collar like a turned-down hem with one even, round edge: nothing of the shirt can come through it.
    edge = neckline(p) - .0235 - .0030 * np.sin(np.arctan2(x, z) * 3 + .8)
    high = .0165 * smooth(.0005, -.0120, edge) ** .5
    lap = smax(np.maximum(trunk(p) - high, -trunk(p) - .0080), np.maximum(edge, y - 1.512), .003)
    return smin(smax(d, 1.474 - y - .25 * np.maximum(-z, 0), .006), lap, .016)


def polo_collar(p):
    """Two folded points, as on a polo shirt."""
    x, y, z = p
    a, n = np.abs(x), neckline(p)
    wide = .0200 + .0200 * smooth(.0, .065, z)
    flap = smax(np.abs(trunk(p) - .0085) - .0042, np.abs(n - wide * .5 + .001) - wide * .5, .003)
    flap = smax(flap, np.where(z > 0, .0075 + .30 * np.maximum(1.49 - y, 0) - a, -1), .002)
    stand = smax(np.abs(n + .0010) - .0040, np.maximum(np.abs(y - 1.500 - .35 * np.minimum(z, 0) * -1 * .6) - .022, np.where(z > 0, .006 - a, -1)), .003)
    return smax(smin(flap, stand, .006), 1.40 - y, .002)


def shod(volume):
    """Boots are higher and wider than life, widest at the toes; their length stays, because the ground contact of the poses depends on it."""
    def bigger(p):
        q = mirrored(p)
        wide = 1.34 + .32 * smooth(.00, .10, q[2])
        # The shaft has room for the sock.
        shaft = 1 + .24 * smooth(.075, .125, q[1])
        return volume(((q[0] - .110) / wide + .110, q[1] / BOOT_HIGH, (q[2] + .007) / shaft - .007))
    return bigger


def roomy(bounds):
    half, y0, y1, z0, z1 = bounds
    return half * 1.06 + .024, y0 * BOOT_HIGH, y1 * BOOT_HIGH + .004, z0 - .006, z1


# ---------------------------------------------------------------- shirt: sloping shoulders, a boxy trunk, few big folds
SHIRT_W = [.206, .196, .184, .182, .187, .184, .152, .106, .078, .064]
SHIRT_D = [.152, .144, .130, .124, .124, .116, .098, .078, .064, .060]
SLEEVE_A, SLEEVE_B = v(.176, 1.408, -.008), v(.246, 1.212, -.004)
SLEEVE_R = .0640, .0600


def sleeve(p):
    return cone(mirrored(p), SLEEVE_A, SLEEVE_B, *SLEEVE_R, 1, 1.04)


def trunk(p):
    x, y, z = mirrored(p)
    w, d, c = (np.interp(y, SHIRT_Y, row).astype(np.float32) for row in (SHIRT_W, SHIRT_D, SHIRT_Z))
    k = np.sqrt((x / w) ** 2 + ((z - c) / d) ** 2)
    body = (k - 1) * np.minimum(w, d)
    q = (x, y, z)
    body = smin(body, ell(q, (.040, 1.345, .054), (.120, .072, .052), .15), .060)
    body = smin(body, ell(q, (.080, 1.335, -.078), (.070, .080, .034)), .035)
    return smin(body, cone(q, (.040, 1.480, -.020), (.160, 1.415, -.010), .034, .050), .045)


def waist(p):
    """The trunk with the shirt tucked in: the cloth falls and goes into the waistband in a few upright pleats, without a roll over it."""
    x, y, z = p
    near = smooth(1.055, .985, y)
    return trunk(p) + .0230 * near + .0034 * near * np.sin(np.arctan2(x, z) * 9 + 1.5 * np.sin(x * 20))


def shirt_of(p, q, arm, tucked=False):
    x, y, z = p
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (arm[0] - SLEEVE_B[0]) * axis[0] + (arm[1] - SLEEVE_B[1]) * axis[1]
    tube = cone(arm, SLEEVE_A, SLEEVE_B, *SLEEVE_R, 1, 1.04)
    d = smin(waist(p) if tucked else trunk(p), smax(tube, along, .004), .030)
    low = smooth(1.16, 1.00, y) * (smooth(.990, 1.060, y) * .45 if tucked else smooth(.86, .95, y))
    folds = .0062 * low * np.sin(y * 46 + x * 13 + 1.8 * np.sin(x * 12 + z * 9))
    pull = np.exp(-(((q[0] - .135) / .060) ** 2 + ((y - 1.250) / .09) ** 2))
    folds += .0052 * pull * np.sin((y * .75 - q[0] * .95) * 78 + z * 10)
    ring = smooth(.150, .110, -along + .0) * smooth(.02, -.01, tube)
    folds += .0030 * ring * np.sin((arm[1] + arm[0] * .3) * 84 + z * 20)
    d = d - folds
    # The opening is a shallow lip with a lining behind it: nobody looks into an empty tube.
    d = smax(d, -np.maximum(cone(arm, SLEEVE_A, SLEEVE_B + axis * .02, .0525, .0530, 1, 1.04), -.011 - along), .003)
    if tucked:
        d = smax(d, .955 - y, .004)
    else:
        hem = .868 + .005 * np.cos(x * 16) - z * .06
        d = smax(d, hem - y, .005)
        inner = (np.sqrt((q[0] / .188) ** 2 + (z / .136) ** 2) - 1) * .14
        d = smax(d, -np.maximum(inner, y - .905), .003)
    return smax(d, -np.maximum(neckline(p), 1.40 - y), .003)


def neckline(p):
    x, y, z = p
    return (np.sqrt((x / .0715) ** 2 + ((z - .001) / .0735) ** 2) - 1) * .0720


def collar(p):
    return smax(np.abs(trunk(p) - .0010) - .0075, np.maximum(np.abs(neckline(p) - .0060) - .0105, 1.40 - p[1]), .007)


def cuffs(p):
    q = mirrored(p)
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (q[0] - SLEEVE_B[0]) * axis[0] + (q[1] - SLEEVE_B[1]) * axis[1] + (q[2] - SLEEVE_B[2]) * axis[2]
    return smax(np.abs(sleeve(p) + .0008) - .0042, np.abs(along + .008) - .0105, .003)


def sleeve_weights(p, share, out):
    """A sleeve ends above the elbow and belongs to the upper arm alone; a bent elbow must not tear its hem along."""
    two_sided(p[0], 'Arm', share, out)


def weigh_cuffs(p):
    out = {}
    sleeve_weights(p, 1, out)
    return out


def armband(p):
    """Lies on the sleeve like a band of its own, a hand's breadth above the cuff; the left arm only."""
    q = mirrored(p)
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (q[0] - SLEEVE_B[0]) * axis[0] + (q[1] - SLEEVE_B[1]) * axis[1] + (q[2] - SLEEVE_B[2]) * axis[2]
    return smax(smax(np.abs(sleeve(p) - .0040) - .0050, np.abs(along + .058) - .0230, .004), .05 - p[0], .002)


def weigh_shirt(p, arm=None, lift_by=.45):
    out = {}
    q = mirrored(p)
    if arm is None:
        arm = q
    share = smooth(-.075, .073, trunk(p) - cone(arm, SLEEVE_A, SLEEVE_B, *SLEEVE_R, 1, 1.04)) * smooth(.100, .215, q[0])
    torso_weights(p, 1 - share, out)
    sleeve_weights(p, share, out)
    if lift_by:
        lift = lift_by * smooth(.97, .87, p[1]) * np.maximum(smooth(-.04, .06, p[2]), smooth(.10, .16, q[0])) * smooth(.01, .07, q[0]) * (1 - share)
        for name in list(out):
            out[name] = out[name] * (1 - lift)
        two_sided(p[0], 'Thigh', lift, out)
    return out


def shorts_leg(p, extra=0.0):
    return cone(mirrored(p), (.088, .93, -.004), (.118, .640, .004), .088 + extra, .0860 + extra, 1, 1.07)


def waistline(p):
    """The waistband sits a little lower in front and is no ring drawn with a compass."""
    return WAIST - .002 - .013 * smooth(-.02, .11, p[2]) + .0022 * np.sin(np.arctan2(p[0], p[2]) * 3 + .6)


def waistband(p):
    """Narrow and flat on the cloth; the shirt hangs a little over it."""
    return smax(np.abs(waist(p) - .0030) - .0026, np.abs(p[1] - waistline(p) + .010) - .0105, .0025)


def shorts_of(p, tucked):
    x, y, z = p
    q = mirrored(p)
    d = smin(shorts_leg(p), ell(q, (0, .940, -.004), (.150, .085, .108)), .030)
    d = smin(d, ell(q, (.070, .870, -.058), (.070, .075, .054)), .03)
    # At the hem the cloth hangs smooth.
    fan = smooth(.90, .80, y) * smooth(.645, .735, y)
    angle = np.arctan2(z, q[0] - .108)
    d = d - .0032 * fan * np.sin(angle * 5 + y * 24 + 1.4 * np.sin(y * 20))
    d = d - .0030 * np.exp(-((y - .885) / .035) ** 2) * np.sin(q[0] * 50 + y * 70)
    hem = .640 - (q[0] - .10) * .10
    d = smax(d, hem - y, .005)
    if tucked:
        # The waistband closes over the shirt.
        d = smax(smin(d, np.maximum(waist(p) - .0045, .915 - y), .02), waist(p) - .0045 - .05 * smooth(.950, .880, y), .006)
        d = smax(d, y - waistline(p), .003)
    else:
        d = smax(d, y - .975, .01)
        # Tucked under the shirt wherever the shirt covers it.
        d = np.where(y > .850, smax(d, trunk(p) + .0130 - .03 * smooth(.885, .850, y), .006), d)
    # Lined like the sleeves: the opening is only as deep as its hem.
    return smax(d, -np.maximum(shorts_leg(p, -.0090), y - hem - .014), .003)


def weigh_shirt_tucked(p):
    return weigh_shirt(p, lowered(p), 0)


with open(os.path.join(os.path.dirname(os.path.abspath(STYLE)), 'figure_hair.py'), encoding='utf-8') as hair_file:
    exec(compile(hair_file.read(), 'figure_hair.py', 'exec'), globals())

# ---------------------------------------------------------------- tables
PARTS = [
    ('arms', arms, (.400, .660, 1.345, -.135, .165), .00238, 3880, 1420, weigh_arms, one('skin')),
    ('collar', collar, (.120, 1.415, 1.550, -.115, .115), .0022, 560, 190, weigh_shirt, one('trim')),
    ('cuffs', cuffs, (.345, 1.150, 1.270, -.095, .095), .0022, 440, 170, weigh_cuffs, one('trim')),
    ('boots', shod(boots), roomy((.170, .005, .150, -.090, .215)), .0024, 1600, 540, weigh_feet, one('boot')),
    ('soles', shod(soles), roomy((.170, -.004, .030, -.085, .205)), .0019, 900, 220, weigh_feet, one('sole')),
]
REPLACED = {
    'shirt-loose/shirt': (shirt_raised, weigh_shirt_raised), 'shirt-tucked/shirt': (shirt_tucked, weigh_shirt_tucked), 'socks-high/bands': (sock_band, weigh_legs),
}
rows = []
for name, volume, bounds, voxel, near, game, weigh, slot in GEAR_ROWS:
    fresh = globals().get(getattr(volume, '__name__', ''), volume)
    if name == 'boot-two-tone':
        # The game paints the toe cap on the boot itself: two skins in one place would flicker.
        continue
    if name == 'boot-collar':
        bounds = (.190, .130, .250, -.085, .075)
    elif name.startswith('boot-'):
        fresh, bounds = shod(fresh), roomy(bounds)
    elif name == 'snood':
        bounds = (.135, 1.380, 1.600, -.125, .125)
    elif name == 'under-shorts':
        bounds = (.225, .580, .705, -.130, .130)
    elif name.startswith('glove-') and name.endswith('hand'):
        slim = name.startswith('glove-slim')
        fresh, near, game = glove(1.06 if slim else 1.12, .956, 1.08 if slim else 1.19), 2200, 600
        bounds = (.390, .670, .972, -.125, .165)
    elif name.startswith('glove-'):
        low, top = {'glove-slim': (.936, .968), 'glove-wide': (.934, .976), 'glove-long': (.934, 1.010)}[name.split('/')[0]]
        fresh, bounds, near, game = glove_strap(low, top), (.390, .780, 1.040, -.085, .100), 560, 180
    elif name == 'earring':
        fresh, bounds = sized(earring), grown(.115, 1.630, 1.665, -.030, .002)
    elif name.startswith('socks') or name == 'ankle-tape':
        bounds = (bounds[0] + .012, bounds[1], bounds[2], bounds[3] - .014, bounds[4] + .010)
        if name == 'ankle-tape':
            bounds = (bounds[0] + .010, .160, .232, bounds[3] - .008, bounds[4] + .008)
        if name == 'socks-high/bands':
            bounds = (bounds[0], .418, .480, bounds[3], bounds[4])
    elif name == 'shirt-tucked/band':
        bounds = (.200, .940, 1.000, -.140, .140)
    elif name.endswith('/shorts'):
        bounds = (.262, *bounds[1:3], -.160, .160)
    if name.endswith('/shirt'):
        near = near * 11 // 10
        # Far away the seam at the shoulder needs its corners, or the sleeve tears when he cheers.
        game = game * 13 // 10 if LEVEL == 'far' else game
    # Small things need fewer corners than the plain figure gave them.
    near, game = {'snood': (820, 300), 'ankle-tape': (360, 130), 'boot-collar': (560, 200), 'under-shorts': (760, 340), 'socks-low/legs': (1000, 520)}.get(name, (near, game))
    fresh_weigh = globals().get(getattr(weigh, '__name__', ''), weigh)
    rows.append((name, fresh, bounds, voxel, near, game, fresh_weigh, slot))
rows.append(('armband', armband, (.330, 1.180, 1.330, -.090, .090), .0022, 420, 150, weigh_cuffs, one('strap')))
# Coach and referee: trousers instead of shorts and socks, a flat sole over the studs, a folded collar.
rows.append(('trousers', trousers, (.262, .080, 1.000, -.165, .165), .0034, 2600, 1100, weigh_trousers, one('shorts')))
rows.append(('trainers', shod(trainers), roomy((.172, -.006, .034, -.088, .212)), .0022, 700, 200, weigh_feet, one('white')))
rows.append(('collar-polo', polo_collar, (.140, 1.400, 1.560, -.125, .130), .0017, 760, 260, weigh_shirt, one('trim')))
GEAR_ROWS = rows
GEAR_PARTS = list(dict.fromkeys(row[0].split('/')[0] for row in GEAR_ROWS))
FACE_ROWS = [(f'face-{name}', whole_face(name), grown(.125, 1.560 - .125, 1.835, -.130, .135), .0021, 6000, 1900, weigh_face(name), one('skin')) for name in FACES]
# A beard moves with skull and jaw, a moustache with the skull alone.
BEARD_ROWS = [(name, sized(volume), grown(*bounds), voxel, near, game, weigh_hair if name.startswith('tache') else weigh_beard(face), one('beard')) for name, volume, face, bounds, voxel, near, game in BEARDS]
UNDER = {name: sized(face_of(face)) for name, _, face, *_ in BEARDS}
WORN_ROWS = [(name, sized(volume), grown(*bounds), voxel, near, game, weigh_beard('model') if name == 'cap-strap' else weigh_hair, slot) for name, volume, bounds, voxel, near, game, slot in WORN]
PLAIN_FACE, FACE_ROWS = FACE_ROWS[0], FACE_ROWS[1:]
# What came later stands behind everything else, so the numbers of the older parts stay as they are.
LATER = ['spikes-hook', 'tache-trim']
HEAD_PARTS = [name for name in (*(row[0] for row in FACE_ROWS), *HAIR, *(row[0] for row in BEARD_ROWS), *(row[0] for row in WORN)) if name not in LATER] + LATER
plain_worn_with = worn_with


def head_parts():
    yield from FACE_ROWS
    yield from BEARD_ROWS
    yield from WORN_ROWS
    for name, (volume, bounds, near, game, slot) in HAIR.items():
        yield name, sized(volume), grown(*bounds), .0020 if LEVEL == 'near' else .0024, near, game, weigh_hair, slot


def worn_with(name):
    # Hair and kit are shaded against the plain face; a face only against the body.
    return plain_worn_with(name) + ([] if name.startswith('face-') else [PLAIN_FACE])


plain_mesh_part = mesh_part


def untangle(p, n, tris, rounds=4):
    """What a laid edge cannot help: a corner that has slipped past its neighbours goes back between them, along the surface."""
    p = p.copy()
    around = {}
    for t, tri in enumerate(tris):
        for i in tri:
            around.setdefault(int(i), []).append(t)
    for _ in range(rounds):
        done = 0
        for t, tri in enumerate(tris):
            if facing(p, n, tri) > -.2:
                continue
            best = None
            for i in (int(i) for i in tri):
                near = np.array(sorted({int(j) for s in around[i] for j in tris[s]} - {i}))
                step = p[near].mean(0) - p[i]
                step = step - n[i] * (step @ n[i])
                # A long way would be a dent of its own.
                if np.linalg.norm(step) > .025:
                    continue
                old, before = p[i].copy(), sum(min(0, facing(p, n, tris[s]) - .1) for s in around[i])
                for share in (.25, .5, 1):
                    p[i] = old + step * share
                    gain = sum(min(0, facing(p, n, tris[s]) - .1) for s in around[i]) - before
                    if gain > .05 and (best is None or gain > best[0]):
                        best = gain, i, p[i].copy()
                p[i] = old
            if best:
                p[best[1]] = best[2]
                done += 1
        if not done:
            break
    return p


def facing(p, n, tri):
    """How far a triangle looks the way its corners do: 1 fully, below 0 it is folded over."""
    flat = np.cross(p[tri[1]] - p[tri[0]], p[tri[2]] - p[tri[0]])
    length = np.linalg.norm(flat)
    return -1.0 if length < 1e-10 else float(min(flat @ n[i] for i in tri) / length)


def unfold(p, n, tris, rounds=6):
    """Saving corners folds a triangle over now and then, which shows as a bright scratch. Its edge with a neighbour is laid across the other way where that helps both."""
    tris = [tuple(int(i) for i in tri) for tri in tris]
    for _ in range(rounds):
        edges = {}
        for t, tri in enumerate(tris):
            for k in range(3):
                edges.setdefault((tri[k], tri[(k + 1) % 3]), t)
        changed, done = set(), 0
        for t, tri in enumerate(tris):
            if t in changed or facing(p, n, tri) > .1:
                continue
            best = None
            for k in range(3):
                a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]
                other = edges.get((b, a))
                if other is None or other in changed or other == t:
                    continue
                d = next(i for i in tris[other] if i not in (a, b))
                if d == c or (c, d) in edges or (d, c) in edges:
                    continue
                pair = (a, d, c), (d, b, c)
                gain = min(facing(p, n, one) for one in pair) - min(facing(p, n, tri), facing(p, n, tris[other]))
                if gain > .05 and (best is None or gain > best[0]):
                    best = gain, other, pair
            if best:
                tris[t], tris[best[1]] = best[2]
                changed |= {t, best[1]}
                done += 1
        if not done:
            break
    return np.array(tris, np.int32)


def near_skin(volume, step=4):
    """The same volume, worked out only where its surface can be: first on every fourth place of the grid, then in the blocks the surface may touch. Many strands of hair would take minutes otherwise."""
    def quick(p):
        x, y, z = p
        if x.ndim != 3 or min(x.shape) < 2:
            return volume(p)
        rows = [np.unique(np.append(np.arange(0, n, step), n - 1)) for n in x.shape]
        places = np.ix_(*rows)
        coarse = volume(tuple(c[places] for c in p))
        size = float(x[1, 0, 0] - x[0, 0, 0])
        reach = np.abs(coarse) < size * step * 1.9
        corners = coarse > 0
        shape = tuple(len(row) - 1 for row in rows)
        touched, mixed = np.zeros(shape, bool), np.zeros(shape, np.int8)
        for i in range(8):
            part = tuple(slice(i >> k & 1, None if i >> k & 1 else -1) for k in range(3))
            touched |= reach[part]
            mixed += corners[part]
        touched |= (mixed > 0) & (mixed < 8)
        blocks = [np.minimum(np.searchsorted(rows[k], np.arange(x.shape[k]), side='right') - 1, shape[k] - 1) for k in range(3)]
        inside = touched[np.ix_(*blocks)]
        out = coarse[np.ix_(*blocks)].copy()
        out[inside] = volume(tuple(c[inside] for c in p))
        return out
    return quick


def mesh_part(part):
    """Further away a corner stands for a whole lock of hair: it takes its light from the triangles around it, not from the one spot it lies on."""
    if HEADS and not part[0].startswith('face-'):
        part = (part[0], near_skin(part[1]), *part[2:])
    name, p, n, tris, weights, slots = plain_mesh_part(part)
    if LEVEL != 'far' and not name.startswith('shirt-'):
        # From afar a triangle is so large that laying it the other way shows more than the fold did; on a shirt the new edges lie across the armpit and stretch too far.
        tris = unfold(p, n, tris)
        p = untangle(p, n, tris).astype(np.float32)
        tris = unfold(p, n, tris)
    flat = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    turned = (flat * n[tris].sum(1)).sum(1) < 0
    if turned.any():
        print('FOLDED', name, int(turned.sum()), np.round(p[tris[turned][:, 0]][:3], 3).tolist())
    if HEADS and not name.startswith('face-'):
        flat = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
        around = np.zeros_like(p)
        for k in range(3):
            np.add.at(around, tris[:, k], flat)
        around /= np.maximum(np.linalg.norm(around, axis=1, keepdims=True), 1e-12)
        share = {'near': .45, 'game': .8, 'far': 1}[LEVEL]
        n = n * (1 - share) + around * share
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if name.startswith('face-'):
        # Normals taken over a wider step: big planes stay calm between their edges.
        # The holes of the eyes are left out of it, or their edges would throw wrinkles.
        plain = whole_face(name[5:], True)
        wide = gradient(plain, p, .0036)
        calm = np.maximum(smooth(.80, .95, (wide * n).sum(1)), smooth(.0030, .0012, np.abs(plain(tuple(p.T)))) * smooth(.0, .5, (wide * n).sum(1)))[:, None]
        n = n * (1 - calm) + wide * calm
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if name in UNDER:
        # What lies deep in the skin is never seen.
        keep = (UNDER[name](tuple(p.T)) > -.0025)[tris].any(1)
        tris = tris[keep]
        used = np.unique(tris)
        back = np.zeros(len(p), np.int32)
        back[used] = np.arange(len(used))
        p, n, tris, slots, weights = p[used], n[used], back[tris], slots[used], {key: value[used] for key, value in weights.items()}
    return name, p, n.astype(np.float32), tris, weights, slots


def weigh_shorts(p):
    """Like the one of the script, but the inner side near the hem goes with the whole thigh, so that no skin comes through."""
    out = {}
    q = mirrored(p)
    leg = smooth(.955, .835, p[1]) * (.35 + .65 * np.maximum(smooth(.0, .055, q[0]), smooth(.780, .700, p[1])))
    out['hips'] = 1 - leg
    left = smooth(-.018, .018, p[0])
    out['leftThigh'], out['rightThigh'] = leg * left, leg * (1 - left)
    return out


GEAR_ROWS = [(*row[:6], weigh_shorts if row[0].endswith('/shorts') else row[6], row[7]) for row in GEAR_ROWS]
