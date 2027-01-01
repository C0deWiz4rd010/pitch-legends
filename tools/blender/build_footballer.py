"""
Pilot footballer: a stylised athletic body modelled from smooth volumes (no downloaded base mesh, no licence attached).

    blender -b --factory-startup --python tools/blender/build_footballer.py -- <out.glb> [near|game|far] [heads|gear] [only=<part>,<part>]

With `heads` the file holds the exchangeable parts instead of the body: every hairstyle, the beards and what is worn on the
head. With `gear` it holds the kit that differs between players: shirt in or out of the shorts, sock heights, boots, gloves.
Each corner then also carries the number of its part (see HEAD_PARTS, GEAR_PARTS); the game joins them to the body.

All measures are metres in the game's space: x to the wearer's left, y up, z forward, feet on y = 0. Every part is a signed
distance function; it is meshed on a grid, reduced to its triangle budget, and gets its normals and its soft shading straight
from the function, so the reduced mesh keeps the look of the fine one. Colours stay out of the file: each vertex carries a
slot number (see SLOTS) that the game fills with skin, kit and hair colours.
"""
import math
import sys

import bpy
import numpy as np
import openvdb

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else 'footballer.glb'
LEVEL = ARGS[1] if len(ARGS) > 1 else 'near'
HEADS, GEAR = 'heads' in ARGS[2:], 'gear' in ARGS[2:]
# only=quiff,goatee builds a few parts for a quick look; such a file is not complete.
ONLY = next((arg[5:].split(',') for arg in ARGS if arg.startswith('only=')), None)
# style=<file.py> replaces volumes and tables of this script before it builds: a style in the making. Without it nothing changes.
STYLE = next((arg[6:] for arg in ARGS if arg.startswith('style=')), None)

SLOTS = {name: i for i, name in enumerate(
    ['skin', 'shirt', 'shorts', 'sock', 'trim', 'boot', 'sole', 'hair', 'white', 'iris', 'pupil', 'lip', 'lace', 'fade', 'mouth', 'brow', 'beard', 'gear',
     'accent', 'under', 'glove', 'strap', 'knit'])}

# Bind pose; the names are the ones the existing poses use.
JOINTS = {
    'hips': (0, .94, 0), 'spine': (0, 1.09, 0), 'chest': (0, 1.27, 0), 'head': (0, 1.575, 0),
    'leftThigh': (.105, .94, 0), 'leftShin': (.108, .515, 0), 'leftFoot': (.108, .11, 0),
    'leftArm': (.185, 1.448, -.008), 'leftForearm': (.248, 1.178, -.008), 'leftHand': (.284, .940, .006),
    # Helpers: leaves the game derives from the pose (src/app/features/match/footballer/helper-bones.ts).
    'upperSpine': (0, 1.27, 0), 'neck': (0, 1.545, -.008), 'jaw': (0, 1.655, .004), 'leftEye': (.03445, 1.69322, .07437),
    'leftClavicle': (.030, 1.450, -.008), 'leftForearmTwist': (.266, 1.060, -.001), 'leftFingers': (.291, .848, .010), 'leftFingertips': (.288, .806, .010),
    'leftThumb': (.282, .905, .038), 'leftToes': (.110, .022, .100),
}
PARENTS = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'head': 'chest', 'leftThigh': 'hips', 'leftShin': 'leftThigh',
           'leftFoot': 'leftShin', 'leftArm': 'chest', 'leftForearm': 'leftArm', 'leftHand': 'leftForearm',
           'upperSpine': 'spine', 'neck': 'chest', 'jaw': 'head', 'leftEye': 'head', 'leftClavicle': 'chest', 'leftForearmTwist': 'leftForearm',
           'leftFingers': 'leftHand', 'leftFingertips': 'leftFingers', 'leftThumb': 'leftHand', 'leftToes': 'leftFoot'}


# ---------------------------------------------------------------- volumes
def v(*p):
    return np.array(p, dtype=np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def cone(p, a, b, ra, rb, fx=1, fz=1):
    """Capsule with two radii; fx / fz flatten its cross-section."""
    x, y, z = p
    bx, by, bz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    px, py, pz = x - a[0], y - a[1], z - a[2]
    t = np.clip((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1)
    return np.sqrt(((px - t * bx) / fx) ** 2 + (py - t * by) ** 2 + ((pz - t * bz) / fz) ** 2) - (ra + (rb - ra) * t)


def ell(p, c, r, tilt=0, axis='x'):
    """Ellipsoid; `tilt` turns it about the x (or z) axis."""
    x, y, z = p[0] - c[0], p[1] - c[1], p[2] - c[2]
    if tilt:
        s, k = math.sin(tilt), math.cos(tilt)
        if axis == 'x':
            y, z = k * y + s * z, -s * y + k * z
        elif axis == 'z':
            x, y = k * x + s * y, -s * x + k * y
        else:
            x, z = k * x + s * z, -s * x + k * z
    k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
    k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def chain(p, points, radii, k=.004):
    d = None
    for (a, b), (ra, rb) in zip(zip(points, points[1:]), zip(radii, radii[1:])):
        part = cone(p, a, b, ra, rb)
        d = part if d is None else smin(d, part, k)
    return d


def mirrored(p):
    return np.abs(p[0]), p[1], p[2]


# ---------------------------------------------------------------- body
def legs(p):
    q = mirrored(p)
    d = cone(q, (.106, .90, .002), (.110, .53, .004), .090, .060, 1, 1.05)
    d = smin(d, ell(q, (.140, .70, .022), (.048, .155, .058), .05), .035)
    d = smin(d, ell(q, (.082, .592, .030), (.031, .062, .034)), .022)
    d = smin(d, ell(q, (.106, .71, .044), (.044, .15, .040)), .03)
    d = smin(d, ell(q, (.106, .70, -.040), (.052, .14, .043)), .03)
    d = smin(d, ell(q, (.110, .522, .040), (.030, .036, .021)), .016)
    d = smin(d, ell(q, (.110, .470, .036), (.018, .028, .015)), .016)
    d = smin(d, cone(q, (.110, .52, .0), (.108, .11, -.004), .053, .034), .03)
    d = smin(d, ell(q, (.086, .398, -.036), (.040, .100, .045)), .022)
    d = smin(d, ell(q, (.136, .410, -.032), (.035, .094, .041)), .022)
    return d


def arms(p):
    q = mirrored(p)
    a, e, w = JOINTS['leftArm'], JOINTS['leftForearm'], JOINTS['leftHand']
    d = cone(q, a, e, .049, .038)
    d = smin(d, ell(q, (.206, 1.410, -.006), (.052, .086, .058), .2, 'z'), .03)
    d = smin(d, ell(q, (.222, 1.300, .016), (.038, .080, .038), .22, 'z'), .02)
    d = smin(d, ell(q, (.227, 1.315, -.034), (.037, .090, .034), .22, 'z'), .02)
    d = smin(d, cone(q, e, w, .038, .0245, 1, 1.12), .02)
    d = smin(d, ell(q, (.262, 1.108, .006), (.039, .076, .042), .14, 'z'), .022)
    d = smin(d, ell(q, (.248, 1.178, -.034), (.018, .022, .013)), .02)
    d = smin(d, hands(p), .014)
    # Nothing above the sleeve: covered skin can only poke through.
    return smax(d + .005 * smooth(1.222, 1.250, p[1]), p[1] - 1.300, .004)


def hands(p):
    q = mirrored(p)
    d = ell(q, (.288, .884, .010), (.0165, .052, .042))
    d = smin(d, cone(q, (.286, .935, .006), (.288, .885, .008), .020, .019, .85, 1.45), .014)
    # Relaxed fingers, index finger in front; each curls a little more than the one before.
    for i, (z, length, radius) in enumerate([(.040, 1, .0100), (.018, 1.10, .0104), (-.004, 1.02, .0100), (-.025, .82, .0088)]):
        curl = .20 + i * .09
        point = [.291, .846 - (.004 if i == 3 else 0) + (.003 if i == 0 else 0), z]
        points, angle = [tuple(point)], .06
        for bone in (.040, .027, .021):
            point = [point[0] - math.sin(angle) * bone * length, point[1] - math.cos(angle) * bone * length, point[2] + (.0015 if i == 0 else -.0008 * i)]
            points.append(tuple(point))
            angle += curl + .10
        d = smin(d, chain(q, points, [radius * 1.06, radius, radius * .94, radius * .82]), .0065)
    thumb = chain(q, [(.284, .915, .030), (.276, .884, .056), (.270, .855, .066), (.266, .834, .067)], [.0165, .0125, .0115, .0092])
    return smin(d, thumb, .011)


EYE = (.0322, 1.6845, .0695)
HEAD_SIZE, HEAD_BASE = 1.07, 1.560


def sized(volume):
    """Stylised heads are a touch larger than life; everything on the head grows from the same point."""
    def scaled(p):
        return volume((p[0] / HEAD_SIZE, HEAD_BASE + (p[1] - HEAD_BASE) / HEAD_SIZE, p[2] / HEAD_SIZE)) * HEAD_SIZE
    return scaled


def grown(half, y0, y1, z0, z1):
    s = HEAD_SIZE
    return half * s, HEAD_BASE + (y0 - HEAD_BASE) * s, HEAD_BASE + (y1 - HEAD_BASE) * s, z0 * s, z1 * s


def head(p):
    q = mirrored(p)
    d = ell(q, (0, 1.722, -.014), (.0835, .096, .101))
    d = smin(d, ell(q, (0, 1.653, .018), (.0672, .087, .0735)), .035)
    d = smin(d, cone(q, (.0575, 1.631, -.004), (.0235, 1.5845, .061), .0260, .0205), .026)
    d = smin(d, ell(q, (0, 1.5835, .0735), (.0300, .0190, .0195)), .018)
    d = smin(d, ell(q, (.0460, 1.6560, .0450), (.0250, .0230, .0265), .2), .040)
    d = smin(d, cone(q, (.010, 1.7060, .0810), (.054, 1.7040, .0590), .0105, .0095), .020)
    # Eye socket, then the lids as a shell around the ball with an almond opening.
    d = smax(d, -ell(q, (.0330, 1.6835, .1010), (.0215, .0125, .0190)), .014)
    lid = np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2) - .0190
    d = smin(d, lid, .005)
    # Nose.
    nose = cone(q, (0, 1.699, .0830), (0, 1.6545, .1085), .0072, .0108)
    nose = smin(nose, ell(q, (.0098, 1.6490, .0985), (.0078, .0066, .0100)), .006)
    d = smin(d, nose, .010)
    d = smax(d, -ell(q, (.0062, 1.6435, .1035), (.0034, .0032, .0050)), .002)
    # Mouth.
    # The lips swell a little out of the face; their colour and the line between them are parts of their own.
    d = smin(d, cone(q, (0, 1.6215, .0880), (.0200, 1.6195, .0770), .0056, .0024), .010)
    d = smin(d, cone(q, (0, 1.6115, .0880), (.0160, 1.6145, .0785), .0066, .0030), .010)
    d = smax(d, -ell(q, (0, 1.6320, .1010), (.0035, .0075, .0040)), .006)
    almond = np.sqrt(((q[0] - EYE[0]) / .0142) ** 2 + ((q[1] - EYE[1] + (q[0] - EYE[0]) * -.10) / .0074) ** 2) - 1
    d = smax(d, -np.maximum(almond * .0074, .070 - q[2]), .0012)
    # Ears with a bowl and a rim.
    ear = ell(q, (.0875, 1.678, -.012), (.0092, .0310, .0195), -.18)
    ear = smax(ear, -ell(q, (.0955, 1.6800, -.0085), (.0070, .0190, .0105), -.18), .004)
    d = smin(d, ear, .006)
    # Neck with the two cords running to the collar bone.
    neck = cone(q, (0, 1.42, -.020), (0, 1.62, -.012), .066, .059, 1, 1)
    neck = smin(neck, cone(q, (.020, 1.475, .036), (.057, 1.630, -.020), .0115, .0130), .018)
    neck = smin(neck, ell(q, (0, 1.545, .043), (.012, .016, .012)), .014)
    return smin(d, neck, .022)


def flat(q, a, b, ra, rb):
    """Distance to a stroke drawn on the face as seen from the front."""
    x, y = q[0] - a[0], q[1] - a[1]
    bx, by = b[0] - a[0], b[1] - a[1]
    t = np.clip((x * bx + y * by) / (bx * bx + by * by), 0, 1)
    return np.sqrt((x - t * bx) ** 2 + (y - t * by) ** 2) - (ra + (rb - ra) * t)


def drawn(shape, thickness, back=.045):
    """A thin layer on the skin with the outline of `shape`."""
    def part(p):
        return smax(np.abs(head(p)) - thickness, np.maximum(shape(mirrored(p)), back - p[2]), .0004)
    return part


def lip_shape(q):
    upper = np.minimum(flat(q, (.0045, 1.6212), (.0150, 1.6205), .0036, .0026), flat(q, (.0150, 1.6205), (.0245, 1.6183), .0026, .0004))
    lower = np.minimum(flat(q, (0, 1.6130), (.0120, 1.6143), .0048, .0036), flat(q, (.0120, 1.6143), (.0245, 1.6183), .0036, .0004))
    return np.minimum(upper, lower)


def mouth_line(q):
    return np.minimum(flat(q, (0, 1.6172), (.0140, 1.6176), .0009, .0008), flat(q, (.0140, 1.6176), (.0268, 1.6192), .0008, .0006))


def brow_shape(q):
    return np.minimum(flat(q, (.0130, 1.7085), (.0360, 1.7135), .0034, .0034), flat(q, (.0360, 1.7135), (.0540, 1.7070), .0034, .0010))


def eyes(p):
    q = mirrored(p)
    ball = np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2) - .0172
    # Only what the lids can show; the rest of the ball would come through at the temple.
    return smax(ball, np.maximum(np.sqrt(((q[0] - EYE[0]) / .0152) ** 2 + ((q[1] - EYE[1]) / .0105) ** 2) * .0105 - .0105, EYE[2] + .004 - q[2]), .001)


def eye_disc(radius, lift):
    """A round cap on the eyeball: iris or pupil."""
    def disc(p):
        q = mirrored(p)
        ball = np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2) - (.0172 + lift)
        off = np.sqrt((q[0] - EYE[0] + .0012) ** 2 + (q[1] - EYE[1]) ** 2) - radius
        return smax(np.maximum(ball, EYE[2] + .008 - q[2]), off, .0004)
    return disc


def lashes(p):
    """The dark line of the upper lid: it is what makes an eye read from a distance."""
    q = mirrored(p)
    ball = np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2)
    almond = (np.sqrt(((q[0] - EYE[0]) / .0146) ** 2 + ((q[1] - EYE[1] + (q[0] - EYE[0]) * -.10) / .0078) ** 2) - 1) * .0078
    return smax(np.maximum(np.abs(almond) - .0010, np.abs(ball - .0190) - .0011), np.maximum(EYE[1] - .0005 - q[1] + (q[0] - EYE[0]) * .10, EYE[2] - q[2]), .0004)


# ---------------------------------------------------------------- hair
SKULL, SKULL_R = (0, 1.722, -.016), (.0835, .0960, .1010)


def skull(p, grow):
    return ell(p, SKULL, tuple(r + grow for r in SKULL_R))


def hair_line(p, front=1.752, nape=1.634, side=1.704):
    """Height of the edge of the hair: high over the forehead, down in front of the ear, round it and across the nape."""
    x, z = np.abs(p[0]), p[2]
    line = front - .010 * smooth(.02, .06, x)
    line = np.where(z < .050, np.maximum(line - (.050 - z) * 1.05, side), line)
    line = np.where(z < .012, side + np.clip(-.018 - z, -.03, 0) * .4, line)
    return np.where(z < -.030, side - np.clip((-.030 - z) / .035, 0, 1) * (side - nape), line)


def trimmed(p, d, **line):
    return smax(d, hair_line(p, **line) - p[1], .004)


def strands(p, amount, along='z', density=210):
    """Combed grooves running along one axis."""
    x, y, z = p
    a, b = {'z': (x, z), 'x': (z, x), 'y': (np.arctan2(x, z + .016) * .09, y)}[along]
    return amount * (np.sin(a * density + 26 * b + 2.2 * np.sin(b * 50)) + .5 * np.sin(a * density * 2.1 + b * 60))


def curls(p, amount, size=.026):
    """Round lobes of about `size`, pushed around so that they do not line up."""
    k = 2 * math.pi / size
    x, y, z = p
    x, y, z = x + .005 * np.sin(z * 90 + y * 40), y + .005 * np.sin(x * 80), z + .005 * np.sin(y * 85 + x * 30)
    return amount * (np.sin(x * k) * np.sin(y * k + 1) + np.sin(y * k + 2) * np.sin(z * k) + np.sin(z * k + 1) * np.sin(x * k + 2)) * .7


def on_skull(angle, polar, grow):
    """A point over the skull: angle 0 is the wearer's left, a quarter turn the face; polar runs down from the crown."""
    r = math.sin(polar)
    return (SKULL[0] + math.cos(angle) * r * (SKULL_R[0] + grow), SKULL[1] + math.cos(polar) * (SKULL_R[1] + grow), SKULL[2] + math.sin(angle) * r * (SKULL_R[2] + grow))


def spread(count, reach):
    """Evenly scattered (angle, polar) pairs from the crown down to `reach`."""
    return [(i * 2.399963, reach * math.sqrt((i + .5) / count)) for i in range(count)]


def union(parts, k=.004):
    d = None
    for part in parts:
        d = part if d is None else smin(d, part, k)
    return d


def braid(p, points, radius, taper=.55, knot=.024):
    """A plait: a tube whose three strands show as alternating bulges."""
    x, y, z = p
    n = len(points)
    d = chain(p, points, [radius * (1 - (1 - taper) * i / (n - 1)) for i in range(n)])
    return d - radius * .20 * np.sin(y * 2 * math.pi / knot + 2.4 * np.sign(x - points[0][0]) * smooth(0, radius, np.abs(x - points[0][0])))


def sleek(p, grow=.0055, **line):
    """Hair tied back tightly."""
    return trimmed(p, skull(p, grow) - strands(p, .0007, 'z', 260), **line)


def close(p, grow=.0028):
    return trimmed(p, skull(p, grow))


def top_only(p, d, low=1.752, k=.010):
    """Volume above the faded sides."""
    return smax(d, low - p[1], k)


def curtain_back(p, low, wide=.090, deep=.050):
    """Long hair falling behind the ears to `low`, open at the face and hollow for the neck."""
    x, y, z = p
    d = cone(p, (0, 1.715, -.040), (0, low + .040, -.056), wide, wide * .86, 1, deep / wide * 1.45)
    d = smax(d, z - (.004 - .05 * smooth(1.70, 1.60, y)), .012)
    return smax(d, low + .010 * np.sin(x * 95) * .6 - y, .008)


def h_quiff(p):
    x, y, z = p
    top = ell(p, (0, 1.7700, .000), (.0740, .0640, .0980), -.06)
    top = smin(top, ell(p, (0, 1.8080, .0560), (.0520, .0260, .0400), -.35), .030)
    wave = .0040 * np.sin(x * 210 + 26 * z + 2.4 * np.sin(z * 55)) * np.cos(z * 62 + x * 40 + 1.3 * np.sin(x * 90))
    wave += .0022 * np.sin(x * 420 + z * 130)
    return trimmed(p, smin(skull(p, .0030), top - wave * smooth(1.752, 1.785, y), .010))


def tapered(p, grow, low=1.722, high=1.785):
    """Longer on top, running out into the clipped sides without an edge."""
    return skull(p, .0026) - (grow - .0026) * smooth(low, high, p[1])


def h_crop(p):
    d = tapered(p, .0100) - strands(p, .0011) * smooth(1.74, 1.77, p[1])
    fringe = smax(ell(p, (0, 1.757, .060), (.062, .022, .033), .35) - strands(p, .0014), hair_line(p, front=1.738) - p[1], .003)
    return smin(trimmed(p, d), fringe, .006)


def h_textured_crop(p):
    d = tapered(p, .0135) - curls(p, .0036, .021) * smooth(1.735, 1.775, p[1])
    fringe = smax(ell(p, (0, 1.762, .058), (.062, .023, .037), .35) - curls(p, .0034, .019), hair_line(p, front=1.742) - p[1], .003)
    return smin(trimmed(p, d), fringe, .006)


def h_afro(p):
    d = ell(p, (0, 1.768, -.022), (.124, .108, .126)) - curls(p, .0030, .017)
    # The face stays free: the edge follows the temples.
    return smax(d, np.maximum(hair_line(p, front=1.757, side=1.690) - p[1], (p[2] - .060) * .9 - np.maximum(p[1] - 1.757, 0) * 1.2 - .012), .010)


def h_bun(p):
    bun = ell(p, (0, 1.836, -.052), (.036, .032, .036)) - .0016 * np.sin(p[1] * 330 + p[0] * 120)
    return smin(sleek(p, .0065), bun, .006)


def h_mohawk(p):
    x, y, z = p
    around = np.arctan2(y - SKULL[1], z - SKULL[2])
    height = .046 + .009 * np.sin(around * 17 + 1.5 * np.sin(x * 160))
    height = height - .034 * smooth(1.745, 1.665, y)
    ridge = smax(ell(p, SKULL, (.12, SKULL_R[1] + .040, SKULL_R[2] + .034)) - (height - .044), np.abs(x) - (.021 - .30 * np.maximum(skull(p, 0), 0)), .006)
    ridge = smax(ridge, np.maximum(1.752 - y, 0) * .8 - .006 - np.where(z < 0, .055, 0), .006)
    return np.minimum(close(p, .0024), smax(ridge, hair_line(p, front=1.756, nape=1.66) - y, .004))


def h_curls(p):
    d = smin(skull(p, .0110), ell(p, (0, 1.782, -.006), (.086, .058, .100)), .014) - curls(p, .0058, .027)
    return smax(d, hair_line(p, front=1.748, side=1.694) - p[1], .006)


def h_curl_fade(p):
    d = ell(p, (0, 1.800, -.002), (.080, .052, .096)) - curls(p, .0058, .025)
    return np.minimum(close(p), top_only(p, d, 1.758, .012))


def h_side_part(p):
    x, y, z = p
    d = smin(skull(p, .0080), ell(p, (.014, 1.782, .004), (.070, .050, .094), .0), .016)
    d = smin(d, ell(p, (.030, 1.797, .050), (.044, .023, .038), -.25), .018)
    part = np.exp(-((x + .040 + z * .06) / .0040) ** 2) * smooth(1.77, 1.79, y) * smooth(-.075, -.04, z)
    d = d + .0085 * part - strands(p, .0014, 'x', 190) * smooth(1.755, 1.78, y)
    return trimmed(p, d)


def h_slick_back(p):
    d = smin(skull(p, .0060), ell(p, (0, 1.776, -.012), (.070, .054, .108), .10), .016)
    d = smin(d, ell(p, (0, 1.690, -.098), (.050, .046, .024)), .020)
    return trimmed(p, d - strands(p, .0017, 'z', 230) * smooth(1.70, 1.76, p[1]), front=1.757)


def h_curtains(p):
    x, y, z = p
    q = mirrored(p)
    d = smin(skull(p, .0070), ell(q, (.034, 1.778, .000), (.050, .046, .094)), .012)
    d = d + .007 * np.exp(-(x / .0035) ** 2) * smooth(1.765, 1.785, y) * smooth(-.07, -.03, z)
    d = trimmed(p, d - strands((q[0], y, z), .0014, 'x', 190) * smooth(1.70, 1.76, y), front=1.760)
    # Two locks fall from the parting over the temples.
    lock = chain(q, [(.010, 1.808, .064), (.038, 1.796, .074), (.064, 1.766, .066), (.079, 1.733, .046), (.0835, 1.706, .030)], [.012, .017, .015, .011, .004], .010)
    return smin(d, lock - strands((q[0], y, z), .0012, 'x', 230), .010)


def h_undercut(p):
    x, y, z = p
    d = tapered(p, .0120, 1.735, 1.780)
    d = smin(d, ell(p, (.014, 1.790, .004), (.066, .040, .090), -.18, 'z'), .012)
    d = trimmed(p, d - strands(p, .0015, 'x', 180) * smooth(1.75, 1.78, y), front=1.760)
    # The long side is swept over to the wearer's left and hangs to the temple.
    for back, low in ((.066, 1.728), (.036, 1.712), (.004, 1.722)):
        lock = chain(p, [(-.018, 1.822 - .1 * back, back - .010), (.036, 1.814 - .1 * back, back), (.074, 1.780, back * .86), (.092 - .10 * back, low, back * .62)], [.012, .018, .017, .005], .010)
        d = smin(d, lock - strands(p, .0012, 'x', 200), .009)
    return d


def h_swept_fringe(p):
    x, y, z = p
    d = smin(skull(p, .0090), ell(p, (-.006, 1.782, .000), (.074, .046, .094)), .014)
    d = smin(d, chain(p, [(-.052, 1.792, .050), (-.005, 1.780, .078), (.044, 1.752, .076), (.074, 1.722, .052)], [.016, .018, .014, .005], .010), .012)
    d = d - strands((x + y * .6, y, z), .0015, 'x', 170) * smooth(1.70, 1.76, y)
    line = np.where(z > .02, 1.752 - .42 * np.clip(x + .01, 0, .09), hair_line(p))
    return smax(d, line - y, .004)


def h_flat_top(p):
    x, y, z = p
    block = np.maximum(np.maximum(np.abs(x) - (.066 + (y - 1.78) * .10), np.abs(z + .012) - (.084 + (y - 1.78) * .10)), y - (1.848 + z * .05))
    block = smax(ell(p, (0, 1.79, -.012), (.082, .120, .100)), smax(block, y - (1.848 + z * .05), .010), .016) - curls(p, .0010, .011)
    return np.minimum(close(p), top_only(p, block, 1.762, .008))


def h_spikes(p):
    d = skull(p, .0090) - strands(p, .0012)
    for angle, polar in spread(24, 1.02):
        a, b = on_skull(angle, polar, .002), on_skull(angle, polar * .86, .040 - polar * .012)
        d = smin(d, cone(p, a, (b[0], b[1], b[2] + .010), .0170, .0022), .008)
    return trimmed(p, d)


def h_cornrows(p):
    x, y, z = p
    around = np.arctan2(y - SKULL[1], z - SKULL[2])
    # Rows run from the forehead over the crown to the nape and close up towards the back.
    lane = np.arctan2(x, np.sqrt((y - SKULL[1]) ** 2 + (z - SKULL[2]) ** 2)) * 2 * math.pi / .205
    row = np.cos(lane)
    d = skull(p, .0030) - .0042 * np.clip(row + .25, -.3, 1.25) - .0011 * np.sin(around * 58 + 2.2 * np.sin(lane)) * np.clip(row, 0, 1)
    return trimmed(p, d)


def h_long(p):
    d = smin(skull(p, .0100), curtain_back(p, 1.530), .014)
    d = smin(d, smax(ell(mirrored(p), (.083, 1.665, .006), (.016, .085, .030)), 1.585 - p[1], .01), .012)
    d = d - strands(p, .0014, 'y', 240)
    d = d + .005 * np.exp(-(p[0] / .0035) ** 2) * smooth(1.77, 1.79, p[1]) * smooth(-.06, -.02, p[2])
    return smax(d, np.where(p[2] > .034, hair_line(p, front=1.757), 1.40) - p[1], .004)


def h_band(p):
    d = smin(skull(p, .0085), curtain_back(p, 1.545, .088, .048), .014) - strands(p, .0014, 'y', 240)
    return smax(d, np.where(p[2] > -.012, hair_line(p, front=1.757), 1.40) - p[1], .005)


def hair_band(p):
    """Thin band that holds long hair off the forehead."""
    plane = (p[1] - 1.778) + (p[2] + .016) * -.20
    return smax(np.abs(skull(p, .0100)) - .0024, np.abs(plane) - .0060, .002)


def h_waves(p):
    x, y, z = p
    s = .006 * np.sin(y * 105 + 1.5 * np.sin(x * 40))
    w = (x + s * np.sign(x) * smooth(0, .03, np.abs(x)), y, z + s * .8)
    d = smin(skull(p, .0125), curtain_back(w, 1.510, .098, .056), .014)
    side = chain(mirrored(w), [(.045, 1.800, .050), (.082, 1.740, .038), (.096, 1.680, .012), (.092, 1.600, -.008), (.084, 1.555, -.020)], [.018, .020, .021, .019, .010], .012)
    d = smin(d, side, .012) - strands(p, .0016, 'y', 200)
    return smax(d, np.where(z > .034, hair_line(p, front=1.757, side=1.690), 1.40) - y, .005)


def h_dreads(p):
    d = trimmed(p, skull(p, .0080) - curls(p, .0016, .016))
    for i in range(17):
        a = -.10 - i / 16 * (math.pi - .20)
        low = 1.560 + .016 * (i % 3)
        start, mid = on_skull(a, 1.12, .004), on_skull(a, 1.62, .016)
        d = smin(d, chain(p, [start, mid, (mid[0] * .96, 1.64, mid[2] * .98), (mid[0] * .90, low, mid[2] * .94)], [.0095, .0100, .0095, .0060]) - .0008 * np.sin(p[1] * 520), .003)
    for angle, polar in spread(9, .70):
        d = smin(d, cone(p, on_skull(angle, polar, .006), on_skull(angle + .5, polar + .28, .012), .0110, .0100), .003)
    return d


def h_short_locs(p):
    d = trimmed(p, skull(p, .0050))
    for i, (angle, polar) in enumerate(spread(34, 1.28)):
        # They lie on the head and drop over the edge instead of standing out.
        turn, down = angle + .22 * (-1) ** i, polar + .30
        points = [on_skull(angle, polar, .004), on_skull(angle + .10 * (-1) ** i, polar + .14, .015), on_skull(turn, down, .012 + .003 * (i % 2))]
        d = smin(d, chain(p, points, [.0095, .0100, .0072]), .002)
    front = np.where(p[2] > .03, 1.722, np.where(p[2] > -.03, 1.690, 1.655))
    return smax(d, front - p[1], .004)


def h_rope_twists(p):
    d = trimmed(p, skull(p, .0055))
    for i in range(18):
        a = (i + .5) / 18 * 2 * math.pi
        end = 1.62 - .36 * smooth(-.2, .9, math.sin(a))
        points = [on_skull(a - .10, .40, .008), on_skull(a + .05, .80, .015), on_skull(a, 1.15 if end > 1.2 else 1.0, .015), on_skull(a + .04, float(end), .011)]
        d = smin(d, chain(p, points, [.0100, .0108, .0100, .0068]), .002)
    around = np.arctan2(p[0], p[2] + .016)
    return d - .0011 * np.sin(p[1] * 360 + around * 22)


def h_low_bun(p):
    bun = ell(p, (0, 1.660, -.128), (.036, .031, .028)) - .0016 * np.sin(p[1] * 300 + p[0] * 160)
    return smin(sleek(p, .0075), bun, .008)


def h_double_buns(p):
    q = mirrored(p)
    d = sleek(p, .0065)
    d = d + .004 * np.exp(-(p[0] / .0030) ** 2) * smooth(1.70, 1.74, p[1])
    return smin(d, ell(q, (.052, 1.812, -.062), (.030, .029, .030)) - .0014 * np.sin(p[1] * 330 + q[0] * 200), .005)


def h_ponytail(p):
    tail = chain(p, [(0, 1.752, -.112), (0, 1.752, -.146), (0, 1.700, -.166), (0, 1.630, -.160), (0, 1.565, -.146)], [.013, .020, .023, .019, .004], .010)
    return smin(sleek(p, .0065), tail - strands(p, .0014, 'y', 260), .004)


def hair_tie(p):
    return cone(p, (0, 1.752, -.117), (0, 1.752, -.127), .0190, .0190, 1, .7)


def h_braided_ponytail(p):
    tail = braid(p, [(0, 1.752, -.122), (0, 1.735, -.150), (0, 1.680, -.160), (0, 1.590, -.152), (0, 1.505, -.138)], .0200)
    return smin(sleek(p, .0065), tail, .004)


def h_twin_braids(p):
    q = mirrored(p)
    d = sleek(p, .0070)
    d = d + .004 * np.exp(-(p[0] / .0030) ** 2) * smooth(1.70, 1.74, p[1])
    return smin(d, braid(q, [(.046, 1.668, -.092), (.054, 1.620, -.112), (.054, 1.560, -.122), (.052, 1.480, -.124)], .0165), .006)


def braid_ties(p):
    return cone(mirrored(p), (.052, 1.492, -.124), (.052, 1.484, -.124), .0125, .0125)


# ---------------------------------------------------------------- beards and what is worn on the head
def beard_area(p):
    """Negative inside a full beard: jaw, chin and the strip down from the ear, free lips and throat."""
    x, y, z = mirrored(p)
    # Low on the cheek, then a narrow strip in front of the ear that meets the hair.
    cheek = y - (1.6030 + .032 * smooth(.088, .040, z) + .066 * smooth(.034, .010, z))
    lips = .0125 - np.sqrt((x * .42) ** 2 + (y - 1.6170) ** 2)
    burn = .004 - z - .18 * np.maximum(1.64 - y, 0)
    return np.maximum(np.maximum(cheek, lips), np.maximum(burn, 1.566 + .10 * np.maximum(.05 - z, 0) - y))


def moustache_area(p):
    q = mirrored(p)
    d = np.minimum(flat(q, (.0010, 1.6292), (.0170, 1.6268), .0044, .0042), flat(q, (.0170, 1.6268), (.0290, 1.6165), .0042, .0022))
    return np.maximum(d, .05 - q[2])


def goatee_area(p):
    x, y, z = mirrored(p)
    d = np.maximum(np.sqrt((x / .024) ** 2 + ((y - 1.588) / .0195) ** 2) * .02 - .02, y - 1.6062)
    return np.maximum(d, .03 - z)


def grown_on(area, thickness, grain):
    """Hair on the skin inside an area; it thins out towards the edge."""
    def part(p):
        inside = area(p)
        depth = max(thickness, .0065 if LEVEL == 'far' else .0036 if LEVEL == 'game' else 0) * smooth(.001, -.012, inside) * (1 - .72 * smooth(1.606, 1.640, p[1])) + (.0025 if LEVEL == 'far' else .0007)
        depth = depth + grain * np.sin(p[0] * 330 + 2 * np.sin(p[1] * 90)) * np.sin(p[1] * 210 + p[2] * 160) * smooth(0, -.008, inside)
        return smax(np.abs(head(p)) - depth, inside, .001)
    return part


def with_moustache(area):
    return lambda p: smin(area(p), moustache_area(p), .003)


def headband(p):
    plane = (p[1] - 1.750) + (p[2] + .016) * -.08
    return smax(np.abs(skull(p, .0060)) - .0045, np.abs(plane) - .0115, .003)


def scrum_cap(p):
    """Padded cap that covers the hair and the ears, with a strap under the jaw."""
    x, y, z = p
    pads = np.maximum(np.abs(np.sin(x * 105)), np.abs(np.sin(np.arctan2(y - SKULL[1], z - SKULL[2]) * 7)))
    d = skull(p, .0110) + .0040 * smooth(.92, 1, pads)
    d = smin(d, ell(mirrored(p), (.090, 1.680, -.012), (.013, .040, .032)), .012)
    d = smax(d, np.where(z > .030, 1.747, np.where(z > -.03, 1.636, 1.650)) - y, .006)
    q = mirrored(p)
    strap = np.maximum(np.abs(head(p) - .0010) - .0022, np.maximum(np.abs(z - .010 - (1.62 - y) * .25) - .0070, np.maximum(y - 1.665, 1.572 - y)))
    return np.minimum(d, strap)


def goggles(p):
    x, y, z = q = mirrored(p)
    lens = ell(q, (.0335, 1.6850, .0790), (.0290, .0185, .0190))
    lens = smin(lens, cone(q, (0, 1.6900, .0960), (.012, 1.6900, .0930), .0048, .0060), .006)
    strap = np.maximum(np.abs(skull(p, .0070)) - .0022, np.maximum(np.abs(y - 1.690) - .0075, z - .064))
    return smin(lens, strap, .004)


def nose_strip(p):
    q = mirrored(p)
    return smax(np.abs(head(p) - .0004) - .0010, np.maximum(flat(q, (0, 1.6715), (.0135, 1.6680), .0042, .0040), .07 - q[2]), .0006)


def eye_black(p):
    q = mirrored(p)
    return smax(np.abs(head(p) - .0002) - .0010, np.maximum(flat(q, (.0240, 1.6610), (.0450, 1.6630), .0036, .0030), .04 - q[2]), .0006)


# ---------------------------------------------------------------- kit
SHIRT_Y = [.86, .98, 1.08, 1.20, 1.30, 1.38, 1.435, 1.475, 1.505, 1.54]
SHIRT_W = [.202, .189, .172, .172, .184, .188, .170, .124, .080, .066]
SHIRT_D = [.150, .140, .122, .116, .120, .116, .100, .080, .066, .062]
SHIRT_Z = [.000, .001, .003, .005, .004, -.002, -.010, -.014, -.013, -.012]
SLEEVE_A, SLEEVE_B = v(.183, 1.428, -.008), v(.246, 1.215, -.004)


def sleeve(p):
    return cone(mirrored(p), SLEEVE_A, SLEEVE_B, .0700, .0680, 1, 1.04)


ARM_RAISE = .75


def lowered(p):
    """A point of the figure with raised arms, seen from the hanging left arm."""
    x, y, z = mirrored(p)
    sx, sy, _ = JOINTS['leftArm']
    c, s = math.cos(ARM_RAISE), math.sin(ARM_RAISE)
    dx, dy = x - sx, y - sy
    return sx + c * dx + s * dy, sy - s * dx + c * dy, z


def trunk(p):
    x, y, z = mirrored(p)
    w, d, c = (np.interp(y, SHIRT_Y, row).astype(np.float32) for row in (SHIRT_W, SHIRT_D, SHIRT_Z))
    k = np.sqrt((x / w) ** 2 + ((z - c) / d) ** 2)
    body = (k - 1) * np.minimum(w, d)
    q = (x, y, z)
    body = smin(body, ell(q, (.082, 1.352, .066), (.084, .058, .046), .15), .055)
    body = smin(body, ell(q, (.080, 1.340, -.078), (.070, .080, .034)), .035)
    return smin(body, cone(q, (.050, 1.478, -.020), (.172, 1.440, -.010), .034, .056), .04)


WAIST = .986


def waist(p):
    """The trunk with the shirt tucked in: drawn together at the waistband, with cloth hanging over it."""
    y = p[1]
    return trunk(p) + .036 * smooth(1.045, .985, y) - .007 * np.exp(-((y - 1.040) / .026) ** 2)


def shirt_of(p, q, arm, tucked=False):
    """The shirt around a trunk at q and a sleeve at arm (both on the left side)."""
    x, y, z = p
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (arm[0] - SLEEVE_B[0]) * axis[0] + (arm[1] - SLEEVE_B[1]) * axis[1]
    # Only the sleeve ends at the elbow; the side of the trunk runs on down to the hem.
    tube = cone(arm, SLEEVE_A, SLEEVE_B, .0700, .0680, 1, 1.04)
    d = smin(waist(p) if tucked else trunk(p), smax(tube, along, .004), .030)
    # Folds: gathered cloth over the shorts, pulls running from the armpits, rings on the sleeve.
    low = smooth(1.16, 1.02, y) * (smooth(.990, 1.025, y) if tucked else smooth(.86, .93, y))
    folds = .0042 * low * np.sin(y * 74 + x * 17 + 2.2 * np.sin(x * 15 + z * 11))
    pull = np.exp(-(((q[0] - .135) / .060) ** 2 + ((y - 1.255) / .10) ** 2))
    folds += .0036 * pull * np.sin((y * .75 - q[0] * .95) * 118 + z * 14)
    ring = smooth(.150, .110, -along + .0) * smooth(.02, -.01, tube)
    folds += .0028 * ring * np.sin((arm[1] + arm[0] * .3) * 122 + z * 26)
    d = d - folds
    # Open sleeve and hem: the edge is a lip, not a lid.
    d = smax(d, -np.maximum(cone(arm, SLEEVE_A, SLEEVE_B + axis * .02, .0590, .0600, 1, 1.04), -.030 - along), .003)
    if tucked:
        d = smax(d, .955 - y, .004)
    else:
        hem = .868 + .005 * np.cos(x * 16) - z * .06
        d = smax(d, hem - y, .004)
        inner = (np.sqrt((q[0] / .188) ** 2 + (z / .136) ** 2) - 1) * .14
        d = smax(d, -np.maximum(inner, y - .905), .003)
    # Neck opening.
    return smax(d, -np.maximum(neckline(p), 1.40 - y), .003)


def shirt(p):
    return shirt_of(p, mirrored(p), mirrored(p))


def shirt_raised(p):
    """Sleeve and trunk only separate cleanly at the armpit while the arm is away from the body."""
    return shirt_of(p, mirrored(p), lowered(p))


def shirt_tucked(p):
    return shirt_of(p, mirrored(p), lowered(p), True)


def neckline(p):
    """Distance to an upright tube around the neck; set forward, so the opening dips at the front."""
    x, y, z = p
    return (np.sqrt((x / .0790) ** 2 + ((z - .001) / .0770) ** 2) - 1) * .0770


def collar(p):
    return smax(np.abs(trunk(p) - .0004) - .0046, np.maximum(np.abs(neckline(p) - .0050) - .0085, 1.40 - p[1]), .003)


def cuffs(p):
    q = mirrored(p)
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (q[0] - SLEEVE_B[0]) * axis[0] + (q[1] - SLEEVE_B[1]) * axis[1] + (q[2] - SLEEVE_B[2]) * axis[2]
    return np.maximum(np.abs(sleeve(p) + .0005) - .0032, np.abs(along + .006) - .0085)


def shorts_leg(p, extra=0.0):
    return cone(mirrored(p), (.088, .93, -.004), (.122, .640, .004), .088 + extra, .0945 + extra, 1, 1.12)


def shorts_of(p, tucked):
    x, y, z = p
    q = mirrored(p)
    d = smin(shorts_leg(p), ell(q, (0, .940, -.004), (.150, .085, .108)), .030)
    d = smin(d, ell(q, (.070, .870, -.058), (.070, .075, .054)), .03)
    fan = smooth(.90, .80, y) * smooth(.60, .70, y)
    angle = np.arctan2(z, q[0] - .108)
    d = d - .0034 * fan * np.sin(angle * 6 + y * 30 + 1.4 * np.sin(y * 24))
    d = d - .0030 * np.exp(-((y - .885) / .035) ** 2) * np.sin(q[0] * 70 + y * 95)
    hem = .640 - (q[0] - .10) * .10
    d = smax(d, hem - y, .004)
    if tucked:
        # The waistband closes over the shirt.
        d = smax(smin(d, np.maximum(waist(p) - .0045, .915 - y), .02), waist(p) - .0045 - .05 * smooth(.950, .880, y), .006)
        d = smax(d, y - WAIST, .003)
    else:
        d = smax(d, y - .975, .01)
        # Tucked under the shirt wherever the shirt covers it.
        d = np.where(y > .850, smax(d, trunk(p) + .0130 - .03 * smooth(.885, .850, y), .006), d)
    return smax(d, -np.maximum(shorts_leg(p, -.0085), y - hem - .045), .003)


def shorts(p):
    return shorts_of(p, False)


def shorts_waisted(p):
    return shorts_of(p, True)


def waistband(p):
    return smax(np.abs(waist(p) - .0045) - .0030, np.abs(p[1] - WAIST + .013) - .0150, .003)


def under_shorts(p):
    """Compression shorts: skin tight, a hand's breadth longer than the shorts."""
    return smax(legs(p) - .0045, np.abs(p[1] - .632) - .055, .003)


def shorts_stripe(p):
    q = mirrored(p)
    d = np.abs(shorts_leg(p) + .0005) - .0062
    return smax(np.maximum(d, np.abs(q[2]) - .0130), np.maximum(.150 - q[0], np.maximum(.640 - (q[0] - .10) * .10 - q[1], q[1] - .895)), .002)


def shin_sleeve(p):
    q = mirrored(p)
    d = smin(legs(p) - .0045, ell(q, (.108, .315, .030), (.034, .115, .022)), .014)
    return d - .0016 * smooth(.20, .13, q[1]) * np.sin(q[1] * 330)


def socks(p):
    y = p[1]
    return smax(shin_sleeve(p), np.maximum(y - .452, .085 - y), .003)


def sock_band(p):
    y = p[1]
    return smax(shin_sleeve(p) - .0030, np.abs(y - .450) - .0170, .005)


def rolled_sock(p):
    y = p[1]
    # Pushed down to the calf: the cloth bunches in rings.
    d = legs(p) - .0055 - .0032 * smooth(.16, .24, y) * np.sin(y * 210) - .0016 * smooth(.20, .13, y) * np.sin(y * 330)
    return smax(d, np.maximum(y - .292, .085 - y), .003)


def rolled_band(p):
    return smax(legs(p) - .0120, np.abs(p[1] - .290) - .0140, .009)


def long_sock(p):
    y = p[1]
    return smax(shin_sleeve(p), np.maximum(y - .562, .085 - y), .003)


def long_band(p):
    return smax(shin_sleeve(p) - .0025, np.abs(p[1] - .558) - .0130, .005)


def ankle_tape(p):
    return smax(legs(p) - .0085 - .0008 * np.sin(p[1] * 380 + p[0] * 60), np.abs(p[1] - .163) - .026, .003)


def snood(p):
    x, y, z = p
    d = (np.sqrt((x / .0700) ** 2 + ((z + .006) / .0715) ** 2) - 1) * .070 - .0030 * np.sin(y * 260 + x * 30)
    return smax(d, np.abs(y - 1.530) - .030, .010)


def earring(p):
    q = mirrored(p)
    return ell(q, (.0935, 1.655, -.008), (.0042, .0042, .0042))


def glove(grow, top, wide=0.0):
    """Foam over the whole hand; `wide` spreads the palm."""
    def volume(p):
        q = mirrored(p)
        d = hands(p) - grow
        if wide:
            d = smin(d, ell(q, (.290, .880, .010), (.0205 + wide * .4, .056, .046 + wide)), .012)
        return smax(d, q[1] - top, .004)
    return volume


def glove_strap(low, top):
    def volume(p):
        q = mirrored(p)
        return smax(arms(p) - .0090 - .0020 * smooth(low, top, q[1]), np.abs(q[1] - (low + top) / 2) - (top - low) / 2, .004)
    return volume


def boots(p):
    q = mirrored(p)
    d = ell(q, (.108, .046, -.034), (.0355, .046, .041))
    d = smin(d, cone(q, (.108, .060, -.010), (.111, .036, .112), .0400, .0310, 1.02, 1), .030)
    d = smin(d, ell(q, (.112, .034, .142), (.0415, .0270, .0560)), .024)
    d = smin(d, cone(q, (.108, .075, -.008), (.108, .124, -.006), .0410, .0430), .022)
    d = smax(d, .0150 - q[1], .006)
    return smax(d, q[1] - (.128 + q[2] * -.10), .004)


def outline(q):
    """Seen from above: the footprint of the boot."""
    f = (q[0], np.zeros_like(q[1]), q[2])
    d = cone(f, (.108, 0, -.036), (.107, 0, .030), .0350, .0300)
    return smin(d, cone(f, (.108, 0, .030), (.112, 0, .148), .0320, .0400), .02)


def soles(p):
    q = mirrored(p)
    d = smax(outline(q) - .0015, np.abs(q[1] - .0165) - .0048, .004)
    for x, z in [(.090, -.052), (.126, -.052), (.090, -.020), (.126, -.020), (.082, .078), (.140, .078), (.080, .118), (.144, .118), (.094, .158), (.130, .158)]:
        d = smin(d, cone(q, (x, .0052, z), (x, .0150, z), .0046, .0072), .002)
    return d


def laces(p):
    q = mirrored(p)
    bars = np.min([np.abs((q[2] - .012 - i * .0165) * .86 - (q[1] - .085 + i * .0085) * .5) for i in range(5)], axis=0) - .0030
    on_top = np.maximum(np.abs(q[0] - .1095) - .0190, .052 - q[1])
    return smax(np.abs(boots(p)) - .0034, np.maximum(np.maximum(bars, on_top), q[1] - .112), .0018)


def toe_cap(p):
    q = mirrored(p)
    # The front of the boot and a heel counter in the second colour.
    area = np.minimum(.098 + (q[1] - .040) * .55 - q[2], np.maximum(q[2] + .046, q[1] - .092))
    return smax(np.abs(boots(p)) - .0024, np.maximum(area, .020 - q[1]), .002)


def boot_collar(p):
    q = mirrored(p)
    d = cone(q, (.108, .085, -.008), (.108, .205, -.004), .0505, .0440)
    d = smin(d, legs(p) - .0095, .010) - .0008 * np.sin(q[1] * 420)
    # A clean hem just above the bulge of the heel and the instep.
    return smax(d, np.maximum(q[1] - .186, .108 + q[2] * .22 - q[1]), .003)


def tongue(p):
    """The old-fashioned flap folded over the laces."""
    q = mirrored(p)
    flap = np.maximum(np.abs(q[0] - .1095) - .0205, np.abs((q[2] - .040) * .86 - (q[1] - .085) * .5) - .0230)
    return smax(np.abs(boots(p) - .0030) - .0024, np.maximum(flap, .058 - q[1]), .003)


def boot_stripe(p):
    q = mirrored(p)
    band = np.min([np.abs((q[2] - at) * .86 + (q[1] - .045) * .75) - .0055 for at in (.018, .042, .066)], axis=0)
    return smax(np.abs(boots(p)) - .0022, np.maximum(band, np.maximum(.026 - q[1], q[1] - .072)), .002)


# ---------------------------------------------------------------- skin weights
def two_sided(x, name, w, out):
    left = smooth(-.012, .012, x)
    out['left' + name] = out.get('left' + name, 0) + w * left
    out['right' + name] = out.get('right' + name, 0) + w * (1 - left)


def ramp(*steps):
    """Shares of a row of bones along one axis: steps are (from, to) of each hand-over."""
    shares, rest = [], 1
    for step in steps:
        shares.append(rest * (1 - step))
        rest = rest * step
    return shares + [rest]


def torso_weights(p, share, out):
    x, y, z = p
    hips, spine, upper, chest, neck, head_w = ramp(smooth(1.00, 1.14, y), smooth(1.165, 1.255, y), smooth(1.265, 1.355, y), smooth(1.485, 1.540, y), smooth(1.545, 1.600, y))
    shoulder = chest * smooth(.045, .150, np.abs(x)) * smooth(1.33, 1.44, y)
    out['hips'], out['spine'], out['upperSpine'] = share * hips, share * spine, share * upper
    out['chest'], out['neck'], out['head'] = share * (chest - shoulder), share * neck, share * head_w
    two_sided(x, 'Clavicle', share * shoulder, out)


def arm_weights(p, share, out):
    x, y, z = p
    e, w = JOINTS['leftForearm'], JOINTS['leftHand']
    elbow = smooth(e[1] + .045, e[1] - .040, y)
    wrist = smooth(w[1] + .022, w[1] - .018, y)
    two_sided(x, 'Arm', share * (1 - elbow), out)
    lower = share * elbow * (1 - wrist)
    twist = smooth(1.130, 1.020, y)
    two_sided(x, 'Forearm', lower * (1 - twist), out)
    two_sided(x, 'ForearmTwist', lower * twist, out)
    # The thumb sits in front of the palm, the fingers below the knuckles.
    thumb = smooth(.0, .012, z - .036 - .35 * np.maximum(y - .885, 0)) * smooth(.925, .895, y) * smooth(.826, .832, y + .30 * np.maximum(z - .054, 0))
    fingers = smooth(.862, .838, y) * (1 - thumb)
    two_sided(x, 'Thumb', share * wrist * thumb, out)
    tips = smooth(.814, .798, y)
    two_sided(x, 'Fingers', share * wrist * fingers * (1 - tips), out)
    two_sided(x, 'Fingertips', share * wrist * fingers * tips, out)
    two_sided(x, 'Hand', share * wrist * (1 - thumb) * (1 - fingers), out)


def leg_weights(p, share, out, knee_width=.055):
    x, y, z = p
    knee = smooth(.515 + knee_width, .515 - knee_width, y)
    ankle = smooth(.150, .100, y)
    two_sided(x, 'Thigh', share * (1 - knee), out)
    two_sided(x, 'Shin', share * knee * (1 - ankle), out)
    two_sided(x, 'Foot', share * ankle, out)


def weigh_head(p):
    out = {}
    torso_weights(p, 1, out)
    # The jaw takes everything below the line between the lips; towards the cheeks the hand-over gets wide.
    x, y, z = np.abs(p[0]), p[1], p[2]
    line = HEAD_BASE + (1.6172 + .0018 * smooth(.014, .027, x / HEAD_SIZE) - HEAD_BASE) * HEAD_SIZE
    wide = .0012 + .026 * smooth(.024, .052, x)
    jaw = smooth(line + wide, line - wide, y) * smooth(-.020, .050, z) * smooth(1.560, 1.590, y + z * .25)
    for name in list(out):
        out[name] = out[name] * (1 - jaw)
    out['jaw'] = jaw
    return out


def weigh_eyes(p):
    left = (p[0] > 0).astype(np.float32)
    return {'leftEye': left, 'rightEye': 1 - left}


def weigh_shirt(p, arm=None):
    out = {}
    q = mirrored(p)
    if arm is None:
        arm = q
    share = smooth(-.045, .045, trunk(p) - cone(arm, SLEEVE_A, SLEEVE_B, .0700, .0680, 1, 1.04)) * smooth(.110, .200, q[0])
    torso_weights(p, 1 - share, out)
    arm_weights((arm[0] * np.sign(p[0]), arm[1], arm[2]), share, out)
    # The front of the hem gives way to a raised thigh.
    lift = .45 * smooth(.97, .87, p[1]) * np.maximum(smooth(-.04, .06, p[2]), smooth(.10, .16, q[0])) * smooth(.01, .07, q[0]) * (1 - share)
    for name in list(out):
        out[name] = out[name] * (1 - lift)
    two_sided(p[0], 'Thigh', lift, out)
    return out


def weigh_shirt_raised(p):
    return weigh_shirt(p, lowered(p))


def weigh_shirt_tucked(p):
    """The waistband holds the hem: no share for the thighs."""
    out, arm = {}, lowered(p)
    share = smooth(-.045, .045, trunk(p) - cone(arm, SLEEVE_A, SLEEVE_B, .0700, .0680, 1, 1.04)) * smooth(.110, .200, np.abs(p[0]))
    torso_weights(p, 1 - share, out)
    arm_weights((arm[0] * np.sign(p[0]), arm[1], arm[2]), share, out)
    return out


def weigh_arms(p):
    out = {}
    arm_weights(p, 1, out)
    return out


def lower_arms(p, n, weights):
    """Takes corners modelled with raised arms back to hanging arms: the inverse of what the skeleton will do with them."""
    raise_by = np.zeros(len(p))
    for name, value in weights.items():
        if any(part in name for part in ('Arm', 'Forearm', 'Hand')):
            raise_by += value
    side = np.where(p[:, 0] < 0, -1., 1.)
    c, s = math.cos(ARM_RAISE), math.sin(ARM_RAISE) * side
    turn = np.zeros((len(p), 3, 3))
    turn[:, 0, 0] = turn[:, 1, 1] = c
    turn[:, 0, 1], turn[:, 1, 0], turn[:, 2, 2] = -s, s, 1
    blend = np.eye(3)[None] * (1 - raise_by)[:, None, None] + turn * raise_by[:, None, None]
    pivot = np.stack([JOINTS['leftArm'][0] * side, np.full(len(p), JOINTS['leftArm'][1]), np.zeros(len(p))], 1)
    # posed = blend * (rest - pivot) + pivot, as the pivot itself does not move.
    rest = np.linalg.solve(blend, (p - pivot)[:, :, None])[:, :, 0] + pivot
    normal = np.einsum('nji,nj->ni', blend, n)
    return rest.astype(np.float32), (normal / np.linalg.norm(normal, axis=1, keepdims=True)).astype(np.float32)


def weigh_shorts(p):
    out = {}
    q = mirrored(p)
    leg = smooth(.955, .835, p[1]) * (.35 + .65 * smooth(.0, .055, q[0]))
    out['hips'] = 1 - leg
    left = smooth(-.030, .030, p[0])
    out['leftThigh'], out['rightThigh'] = leg * left, leg * (1 - left)
    return out


def weigh_legs(p):
    out = {}
    leg_weights(p, 1, out)
    return out


def weigh_feet(p):
    out = {}
    ankle = smooth(.160, .112, p[1])
    two_sided(p[0], 'Shin', 1 - ankle, out)
    toes = smooth(.082, .118, p[2])
    two_sided(p[0], 'Foot', ankle * (1 - toes), out)
    two_sided(p[0], 'Toes', ankle * toes, out)
    return out


# ---------------------------------------------------------------- colour slots
def one(slot):
    return lambda p, n: np.full(p[0].shape, SLOTS[slot], np.int32)


# name, volume, bounds (half width, y0, y1, z0, z1), voxel, triangles near / game, weights, slots
PARTS = [
    ('head', sized(head), grown(.110, 1.425, 1.835, -.130, .135), .0018, 5600, 2000, weigh_head, one('skin')),
    ('eyes', sized(eyes), grown(.055, 1.660, 1.710, .050, .097), .0012, 500, 140, weigh_eyes, one('white')),
    ('iris', sized(eye_disc(.0086, .0004 if LEVEL == 'near' else .0011)), grown(.046, 1.672, 1.697, .074, .092), .0007, 260, 60, weigh_eyes, one('iris')),
    ('pupil', sized(eye_disc(.0042, .0008 if LEVEL == 'near' else .0019)), grown(.040, 1.677, 1.692, .074, .092), .0005, 160, 40, weigh_eyes, one('pupil')),
    ('lashes', sized(lashes), grown(.052, 1.680, 1.698, .068, .094), .0006, 260, 60, weigh_head, one('brow')),
    ('brows', sized(drawn(brow_shape, .0022)), grown(.060, 1.700, 1.720, .045, .105), .0009, 360, 80, weigh_head, one('brow')),
    ('lips', sized(drawn(lip_shape, .0010)), grown(.028, 1.605, 1.627, .060, .108), .0008, 380, 80, weigh_head, one('lip')),
    ('mouth', sized(drawn(mouth_line, .0015)), grown(.030, 1.613, 1.622, .060, .108), .0006, 200, 50, weigh_head, one('mouth')),
    ('arms', arms, (.330, .735, 1.345, -.085, .095), .0024, 3000, 1150, weigh_arms, one('skin')),
    ('collar', collar, (.110, 1.415, 1.545, -.110, .110), .0020, 560, 170, weigh_shirt, one('trim')),
    ('cuffs', cuffs, (.330, 1.170, 1.270, -.090, .090), .0020, 520, 170, weigh_arms, one('trim')),
    ('stripe', shorts_stripe, (.240, .600, .910, -.030, .030), .0020, 240, 90, weigh_shorts, one('trim')),
    ('boots', boots, (.170, .005, .150, -.090, .215), .0022, 1500, 520, weigh_feet, one('boot')),
    ('soles', soles, (.170, -.004, .030, -.085, .205), .0017, 1300, 260, weigh_feet, one('sole')),
]


# Kit that differs between players. Several rows can share a part: the name before the slash counts.
# The legs end just inside the shorts: further up they would show through the crease of a raised thigh.
BARE = (.200, .430, .676, -.110, .110)
GEAR_ROWS = [
    ('shirt-loose/shirt', shirt_raised, (.490, .850, 1.540, -.172, .172), .0030, 3300, 1450, weigh_shirt_raised, one('shirt')),
    ('shirt-loose/shorts', shorts, (.240, .600, 1.040, -.150, .150), .0032, 1700, 760, weigh_shorts, one('shorts')),
    ('shirt-tucked/shirt', shirt_tucked, (.490, .940, 1.540, -.172, .172), .0030, 3200, 1420, weigh_shirt_tucked, one('shirt')),
    ('shirt-tucked/shorts', shorts_waisted, (.240, .600, 1.000, -.150, .150), .0032, 1900, 840, weigh_shorts, one('shorts')),
    ('shirt-tucked/band', waistband, (.200, .950, 1.000, -.140, .140), .0022, 420, 160, weigh_shorts, one('trim')),
    ('socks-high/legs', legs, BARE, .0032, 700, 400, weigh_legs, one('skin')),
    ('socks-high/socks', socks, (.180, .075, .460, -.095, .075), .0028, 1100, 420, weigh_legs, one('sock')),
    ('socks-high/bands', sock_band, (.180, .425, .475, -.095, .085), .0022, 500, 170, weigh_legs, one('trim')),
    ('socks-low/legs', legs, (.200, .262, .676, -.110, .110), .0032, 1300, 620, weigh_legs, one('skin')),
    ('socks-low/socks', rolled_sock, (.180, .075, .300, -.100, .080), .0026, 1000, 360, weigh_legs, one('sock')),
    ('socks-low/bands', rolled_band, (.180, .265, .315, -.110, .090), .0022, 460, 150, weigh_legs, one('trim')),
    ('socks-over-knee/legs', legs, (.200, .540, .676, -.110, .110), .0032, 520, 300, weigh_legs, one('skin')),
    ('socks-over-knee/socks', long_sock, (.200, .075, .570, -.105, .095), .0028, 1500, 580, weigh_legs, one('sock')),
    ('socks-over-knee/bands', long_band, (.200, .535, .580, -.100, .100), .0022, 440, 150, weigh_legs, one('trim')),
    ('under-shorts', under_shorts, (.210, .570, .710, -.115, .115), .0030, 700, 320, weigh_legs, one('under')),
    ('boot-laces', laces, (.140, .050, .120, .005, .110), .0014, 420, 90, weigh_feet, one('lace')),
    ('boot-classic', tongue, (.140, .050, .130, .000, .090), .0014, 260, 80, weigh_feet, one('lace')),
    ('boot-stripes', boot_stripe, (.170, .015, .085, -.030, .120), .0014, 560, 140, weigh_feet, one('accent')),
    ('boot-two-tone', toe_cap, (.170, .010, .100, -.095, .215), .0016, 900, 220, weigh_feet, one('accent')),
    ('boot-collar', boot_collar, (.170, .058, .195, -.070, .060), .0018, 800, 240, weigh_feet, one('knit')),
    ('glove-slim/hand', glove(.0035, .950), (.345, .725, .955, -.065, .105), .0022, 1700, 520, weigh_arms, one('glove')),
    ('glove-slim/strap', glove_strap(.936, .968), (.345, .930, .975, -.065, .075), .0020, 360, 120, weigh_arms, one('strap')),
    ('glove-wide/hand', glove(.0065, .950, .004), (.355, .720, .955, -.075, .110), .0022, 1700, 520, weigh_arms, one('glove')),
    ('glove-wide/strap', glove_strap(.934, .976), (.345, .928, .982, -.065, .075), .0020, 400, 130, weigh_arms, one('strap')),
    ('glove-long/hand', glove(.0052, .950, .002), (.355, .720, .955, -.075, .110), .0022, 1700, 520, weigh_arms, one('glove')),
    ('glove-long/strap', glove_strap(.934, 1.010), (.345, .928, 1.016, -.065, .080), .0022, 520, 170, weigh_arms, one('strap')),
    ('snood', snood, (.090, 1.490, 1.570, -.095, .085), .0022, 700, 240, weigh_shirt, one('gear')),
    ('earring', sized(earring), grown(.105, 1.645, 1.665, -.018, .002), .0008, 120, 40, weigh_head, one('accent')),
    ('ankle-tape', ankle_tape, (.170, .130, .195, -.070, .055), .0020, 420, 130, weigh_legs, one('lace')),
]
GEAR_PARTS = list(dict.fromkeys(row[0].split('/')[0] for row in GEAR_ROWS))
# What the body wears for the shading of creases unless a part takes its place.
USUAL = ('shirt-loose', 'socks-high')


def part_of(name):
    return name.split('/')[0]


def worn_with(name):
    """The rows that are on the body together with this one."""
    part = part_of(name)
    kept = [usual for usual in USUAL if usual.split('-')[0] != part.split('-')[0]]
    # Bare legs of low socks run on under the shorts; gloves, boots and the rest are worn on top.
    return PARTS + [row for row in GEAR_ROWS if part_of(row[0]) in kept or (part in GEAR_PARTS and part_of(row[0]) == part)]


def faded(low, wide=.0):
    """Cut short below `low`: skin shows through."""
    return lambda p, n: np.where(p[1] < HEAD_BASE + (low - HEAD_BASE) * HEAD_SIZE + smooth(.02, .09, p[2]) * wide, SLOTS['fade'], SLOTS['hair']).astype(np.int32)


def under_top(volume):
    """Hair where the longer top lies over the clipped sides, stubble elsewhere."""
    def slot(p, n):
        q = (p[0] / HEAD_SIZE, HEAD_BASE + (p[1] - HEAD_BASE) / HEAD_SIZE, p[2] / HEAD_SIZE)
        return np.where(skull(q, .0036) < .0008, SLOTS['fade'], SLOTS['hair']).astype(np.int32)
    return slot


def slot_rows(p, n):
    q = (p[0] / HEAD_SIZE, HEAD_BASE + (p[1] - HEAD_BASE) / HEAD_SIZE, p[2] / HEAD_SIZE)
    return np.where(skull(q, .0036) < 0, SLOTS['fade'], SLOTS['hair']).astype(np.int32)


def weigh_hair(p):
    return {'head': np.ones(p[0].shape, np.float32)}


SHORT, TALL, LONG = (.108, 1.600, 1.880, -.135, .115), (.140, 1.600, 1.905, -.160, .130), (.120, 1.470, 1.890, -.200, .115)
# hairstyle: volumes, bounds, triangles near / game, slots. The names are those of PLAYER_HAIR_STYLES in the game.
HAIR = {
    'buzz': (lambda p: close(p, .0030), SHORT, 700, 260, one('fade')),
    'crop': (h_crop, SHORT, 1700, 640, under_top(None)), 'afro': (h_afro, TALL, 2200, 700, one('hair')), 'quiff': (h_quiff, SHORT, 2000, 760, faded(1.722, .03)),
    'bun': (h_bun, SHORT, 1500, 560, one('hair')), 'mohawk': (h_mohawk, SHORT, 1700, 640, under_top(None)), 'curls': (h_curls, TALL, 2400, 800, one('hair')),
    'side-part': (h_side_part, SHORT, 1900, 700, faded(1.715, .03)), 'ponytail': (h_ponytail, LONG, 1900, 680, one('hair')),
    'flat-top': (h_flat_top, SHORT, 1700, 600, under_top(None)), 'dreads': (h_dreads, LONG, 3000, 1100, one('hair')), 'spikes': (h_spikes, TALL, 2300, 820, one('hair')),
    'long': (h_long, LONG, 1900, 680, one('hair')), 'slick-back': (h_slick_back, SHORT, 1800, 660, faded(1.705, .03)), 'cornrows': (h_cornrows, SHORT, 2600, 900, slot_rows),
    'curtains': (h_curtains, SHORT, 1900, 700, one('hair')), 'band': (h_band, LONG, 1800, 640, one('hair')), 'curl-fade': (h_curl_fade, SHORT, 2200, 780, under_top(None)),
    'undercut': (h_undercut, SHORT, 1900, 700, under_top(None)), 'short-locs': (h_short_locs, TALL, 2800, 1000, one('hair')),
    'twin-braids': (h_twin_braids, LONG, 2300, 820, one('hair')), 'low-bun': (h_low_bun, LONG, 1600, 580, one('hair')), 'waves': (h_waves, LONG, 2300, 800, one('hair')),
    'textured-crop': (h_textured_crop, SHORT, 2100, 760, under_top(None)), 'rope-twists': (h_rope_twists, SHORT, 2800, 980, one('hair')),
    'swept-fringe': (h_swept_fringe, SHORT, 1900, 700, one('hair')), 'double-buns': (h_double_buns, SHORT, 1800, 640, one('hair')),
    'braided-ponytail': (h_braided_ponytail, LONG, 2200, 780, one('hair')),
}
CHIN = (.095, 1.555, 1.700, -.020, .125)
WORN = [
    ('moustache', grown_on(moustache_area, .0050, .0008), (.040, 1.605, 1.642, .045, .120), .0010, 420, 130, weigh_head, one('beard')),
    ('goatee', grown_on(with_moustache(goatee_area), .0055, .0009), (.045, 1.560, 1.642, .025, .125), .0011, 700, 200, weigh_head, one('beard')),
    ('short-beard', grown_on(with_moustache(beard_area), .0040, .0007), CHIN, .0013, 1300, 380, weigh_head, one('beard')),
    ('full-beard', grown_on(with_moustache(beard_area), .0105, .0014), CHIN, .0014, 1500, 440, weigh_head, one('beard')),
    ('headband', headband, (.105, 1.725, 1.785, -.130, .105), .0018, 600, 240, weigh_hair, one('trim')),
    ('protective-cap', scrum_cap, (.120, 1.535, 1.850, -.140, .110), .0020, 1800, 640, weigh_head, one('gear')),
    ('goggles', goggles, (.100, 1.655, 1.715, -.130, .110), .0014, 900, 300, weigh_hair, one('gear')),
    ('nose-strip', nose_strip, (.022, 1.660, 1.680, .060, .115), .0007, 120, 40, weigh_head, one('white')),
    ('eye-black', eye_black, (.055, 1.650, 1.672, .035, .100), .0007, 200, 60, weigh_head, one('gear')),
    ('hair-band', hair_band, (.105, 1.745, 1.815, -.130, .105), .0016, 500, 160, weigh_hair, one('trim')),
    ('hair-tie', hair_tie, (.030, 1.725, 1.780, -.150, -.090), .0014, 160, 60, weigh_hair, one('trim')),
    ('braid-ties', braid_ties, (.075, 1.465, 1.512, -.145, -.100), .0014, 200, 70, weigh_hair, one('trim')),
]
# Styles that are not the same left and right.
LOPSIDED = {'side-part', 'undercut', 'swept-fringe', 'dreads', 'short-locs', 'rope-twists', 'spikes', 'curls', 'afro', 'curl-fade', 'textured-crop', 'quiff'}
HEAD_PARTS = [*HAIR, *(part[0] for part in WORN)]


def head_parts():
    for name, (volume, bounds, near, game, slot) in HAIR.items():
        yield name, sized(volume), grown(*bounds), .0020, near, game, weigh_hair, slot
    for name, volume, bounds, voxel, near, game, weigh, slot in WORN:
        yield name, sized(volume), grown(*bounds), voxel, near, game, weigh, slot


def everything(p, rows):
    """The whole figure as one volume, for the soft shading in creases and under cloth."""
    d = np.full(p[0].shape, 1.0, np.float32)
    for name, volume, bounds, *_ in rows:
        half, y0, y1, z0, z1 = bounds
        near = (np.abs(p[0]) < half + .02) & (p[1] > y0 - .02) & (p[1] < y1 + .02) & (p[2] > z0 - .02) & (p[2] < z1 + .02)
        if part_of(name).startswith(('boot-', 'earring')) or name in ('eyes', 'iris', 'pupil', 'lashes', 'lips', 'mouth', 'brows') or not near.any():
            continue
        d[near] = np.minimum(d[near], volume(tuple(c[near] for c in p)))
    return d


def mesh_part(part):
    name, volume, (half, y0, y1, z0, z1), voxel, near, game, weigh, slot = part
    if LEVEL != 'near':
        voxel *= 1.35 if LEVEL == 'game' else 2.0
    lo = np.array([-half - 2 * voxel, y0 - 2 * voxel, z0 - 2 * voxel])
    size = (np.array([2 * half, y1 - y0, z1 - z0]) / voxel).astype(int) + 5
    axes = [lo[i] + np.arange(size[i], dtype=np.float32) * voxel for i in range(3)]
    grid = np.empty(size, np.float32)
    # Slabs keep the memory small.
    for start in range(0, size[1], 48):
        x, y, z = np.meshgrid(axes[0], axes[1][start:start + 48], axes[2], indexing='ij')
        grid[:, start:start + 48, :] = volume((x.astype(np.float32), y.astype(np.float32), z.astype(np.float32)))
    # Close the volume at the walls of its box.
    for axis in range(3):
        for index in (0, -1):
            face = [slice(None)] * 3
            face[axis] = index
            grid[tuple(face)] = np.maximum(grid[tuple(face)], voxel)
    vdb = openvdb.FloatGrid()
    vdb.copyFromArray(grid)
    points, quads = vdb.convertToQuads(0.0)
    points = points * voxel + lo
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], quads.tolist())
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    target = near if LEVEL == 'near' else game if LEVEL == 'game' else max(60, game * .34)
    modifier = obj.modifiers.new('reduce', 'DECIMATE')
    modifier.ratio = min(1, target / max(1, len(quads) * 2))
    modifier.use_symmetry = name not in LOPSIDED
    modifier.symmetry_axis = 'X'
    reduced = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(obj)
    reduced.calc_loop_triangles()
    count = len(reduced.vertices)
    p = np.empty(count * 3, np.float32)
    reduced.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    tris = np.empty(len(reduced.loop_triangles) * 3, np.int32)
    reduced.loop_triangles.foreach_get('vertices', tris)
    tris = tris.reshape(-1, 3)
    # Reducing can leave the same triangle twice or folded onto a line.
    corners = np.sort(tris, axis=1)
    keep = np.zeros(len(tris), bool)
    keep[np.unique(corners, axis=0, return_index=True)[1]] = True
    tris = tris[keep & (corners[:, 0] != corners[:, 1]) & (corners[:, 1] != corners[:, 2])]
    # Pull the corners back onto the true surface and take the normals from it.
    normal = gradient(volume, p, voxel * .8)
    for _ in range(2):
        p = p - normal * np.clip(volume(tuple(p.T)), -voxel, voxel)[:, None]
    normal = gradient(volume, p, voxel * .8)
    flat = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    if (flat * normal[tris].mean(1)).sum() < 0:
        tris = tris[:, ::-1]
    # Where the function has a crease its gradient can point anywhere: such corners take the direction of their triangles.
    flat = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    around = np.zeros_like(p)
    for k in range(3):
        np.add.at(around, tris[:, k], flat)
    around /= np.maximum(np.linalg.norm(around, axis=1, keepdims=True), 1e-12)
    stray = (around * normal).sum(1) < .35
    normal[stray] = around[stray]
    q = tuple(p.T)
    weights, slots = weigh(q), slot(q, normal)
    if volume in (shirt_raised, shirt_tucked):
        p, normal = lower_arms(p, normal, weights)
    return name, p, normal, tris, weights, slots


def gradient(volume, p, h):
    g = np.stack([volume(tuple((p + np.eye(3, dtype=np.float32)[i] * h).T)) - volume(tuple((p - np.eye(3, dtype=np.float32)[i] * h).T)) for i in range(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def occlusion(p, n, rows, own=None):
    total = np.zeros(len(p), np.float32)
    for h, weight in ((.006, .30), (.018, .35), (.045, .35)):
        d = everything(tuple((p + n * h).T), rows)
        if own:
            d = np.minimum(d, own(tuple((p + n * h).T)))
        total += weight * np.clip(d / h, 0, 1)
    # The ground takes light from below.
    ground = .55 + .45 * smooth(0, .30, p[:, 1])
    return np.clip((.38 + .62 * total) * np.where(n[:, 1] < 0, 1 - (1 - ground) * -n[:, 1], 1), 0, 1)


# From the far side of the pitch these are smaller than a pixel.
TOO_SMALL = ('iris', 'pupil', 'lashes', 'brows', 'lips', 'mouth', 'boot-laces', 'boot-classic', 'earring', 'nose-strip', 'eye-black')


def keep_bone_order():
    """The exporter of Blender 5.2 sorts bones by name, the one of 4.5 kept the order of `build`. The game refuses files that disagree."""
    from io_scene_gltf2.blender.exp import tree
    if hasattr(tree, '_sort_by_name'):
        tree._sort_by_name = list


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    keep_bone_order()
    bones = list(JOINTS) + [name.replace('left', 'right') for name in JOINTS if name.startswith('left')]
    all_p, all_n, all_t, all_s, all_o, all_w, all_i = [], [], [], [], [], [], []
    offset = 0
    numbers = HEAD_PARTS if HEADS else GEAR_PARTS
    for part in head_parts() if HEADS else GEAR_ROWS if GEAR else PARTS:
        if (LEVEL == 'far' and part[0] in TOO_SMALL) or (ONLY and part_of(part[0]) not in ONLY):
            continue
        name, p, n, tris, weights, slot = mesh_part(part)
        w = np.zeros((len(p), len(bones)), np.float32)
        for bone, value in weights.items():
            w[:, bones.index(bone)] = value
        # Four bones per corner at most.
        order = np.argsort(-w, axis=1)[:, 4:]
        np.put_along_axis(w, order, 0, axis=1)
        w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
        all_p.append(p); all_n.append(n); all_t.append(tris + offset); all_s.append(slot); all_w.append(w)
        all_o.append(occlusion(p, n, worn_with(name), part[1] if HEADS or GEAR else None))
        all_i.append(np.full(len(p), numbers.index(part_of(name)) if HEADS or GEAR else 0))
        offset += len(p)
        print(f'PART {name:22s} {len(p):6d} corners {len(tris):6d} triangles')
    p, n, tris = np.concatenate(all_p), np.concatenate(all_n), np.concatenate(all_t)
    # Game space to Blender: y up becomes z up, z forward becomes -y; the exporter turns it back.
    to_blender = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
    mesh = bpy.data.meshes.new('footballer')
    mesh.from_pydata(to_blender(p).tolist(), [], tris.tolist())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(to_blender(n).tolist())
    marks = [('_SLOT', np.concatenate(all_s)), ('_SHADE', np.concatenate(all_o))]
    if HEADS or GEAR:
        marks.append(('_PART', np.concatenate(all_i)))
    for key, values in marks:
        mesh.attributes.new(key, 'FLOAT', 'POINT').data.foreach_set('value', values.astype(np.float32))
    obj = bpy.data.objects.new('footballer', mesh)
    bpy.context.scene.collection.objects.link(obj)

    rig = bpy.data.objects.new('rig', bpy.data.armatures.new('rig'))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in bones:
        source = bone.replace('right', 'left')
        x, y, z = JOINTS[source]
        edit = rig.data.edit_bones.new(bone)
        edit.head = (-x if bone.startswith('right') else x, -z, y)
        edit.tail = (edit.head[0], edit.head[1], edit.head[2] + .05)
        parent = PARENTS[source]
        if parent:
            edit.parent = rig.data.edit_bones[parent.replace('left', 'right') if bone.startswith('right') else parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    weights = np.concatenate(all_w)
    for index, bone in enumerate(bones):
        group = obj.vertex_groups.new(name=bone)
        for vertex in np.nonzero(weights[:, index] > .002)[0]:
            group.add([int(vertex)], float(weights[vertex, index]), 'REPLACE')
    obj.parent = rig
    obj.modifiers.new('rig', 'ARMATURE').object = rig
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_attributes=True, export_normals=True, export_texcoords=False,
                              export_materials='NONE', export_animations=False, export_skins=True, export_yup=True)
    print(f'TOTAL {len(p)} corners {len(tris)} triangles -> {OUT}')


if STYLE:
    with open(STYLE, encoding='utf-8') as style:
        exec(compile(style.read(), STYLE, 'exec'), globals())
build()
