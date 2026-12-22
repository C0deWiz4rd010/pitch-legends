"""
Pilot footballer: a stylised athletic body modelled from smooth volumes (no downloaded base mesh, no licence attached).

    blender -b --factory-startup --python tools/blender/build_footballer.py -- <out.glb> [near|game|far]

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

SLOTS = {name: i for i, name in enumerate(
    ['skin', 'shirt', 'shorts', 'sock', 'trim', 'boot', 'sole', 'hair', 'white', 'iris', 'pupil', 'lip', 'lace', 'fade', 'mouth'])}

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
    return np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2) - .0172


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


def hair(p):
    q = mirrored(p)
    x, y, z = p
    # Short sides that hug the skull, a fuller textured top brushed up and forward.
    side = ell(q, (0, 1.722, -.016), (.0866, .0990, .1040))
    top = ell(q, (0, 1.7700, .000), (.0740, .0640, .0980), -.06)
    top = smin(top, ell(q, (0, 1.8080, .0560), (.0520, .0260, .0400), -.35), .030)
    strands = .0040 * np.sin(x * 210 + 26 * z + 2.4 * np.sin(z * 55)) * np.cos(z * 62 + x * 40 + 1.3 * np.sin(x * 90))
    strands += .0022 * np.sin(x * 420 + z * 130)
    top = top - strands * smooth(1.752, 1.785, y)
    d = smin(side, top, .010)
    # Hair line: high over the forehead, down in front of the ear, round it and across the nape.
    line = 1.7520 - .010 * smooth(.02, .06, q[0])
    line = np.where(z < .050, line - (.050 - z) * 1.05, line)
    line = np.where(z < .012, 1.7040 + np.clip(-.018 - z, -.03, 0) * .4, line)
    line = np.where(z < -.030, 1.7040 - np.clip((-.030 - z) / .035, 0, 1) * .070, line)
    return smax(d, line - y, .004)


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


def shirt_of(p, q, arm):
    """The shirt around a trunk at q and a sleeve at arm (both on the left side)."""
    x, y, z = p
    axis = (SLEEVE_B - SLEEVE_A) / np.linalg.norm(SLEEVE_B - SLEEVE_A)
    along = (arm[0] - SLEEVE_B[0]) * axis[0] + (arm[1] - SLEEVE_B[1]) * axis[1]
    # Only the sleeve ends at the elbow; the side of the trunk runs on down to the hem.
    tube = cone(arm, SLEEVE_A, SLEEVE_B, .0700, .0680, 1, 1.04)
    d = smin(trunk(p), smax(tube, along, .004), .030)
    # Folds: gathered cloth over the shorts, pulls running from the armpits, rings on the sleeve.
    low = smooth(1.16, 1.02, y) * smooth(.86, .93, y)
    folds = .0042 * low * np.sin(y * 74 + x * 17 + 2.2 * np.sin(x * 15 + z * 11))
    pull = np.exp(-(((q[0] - .135) / .060) ** 2 + ((y - 1.255) / .10) ** 2))
    folds += .0036 * pull * np.sin((y * .75 - q[0] * .95) * 118 + z * 14)
    ring = smooth(.150, .110, -along + .0) * smooth(.02, -.01, tube)
    folds += .0028 * ring * np.sin((arm[1] + arm[0] * .3) * 122 + z * 26)
    d = d - folds
    # Open sleeve and hem: the edge is a lip, not a lid.
    d = smax(d, -np.maximum(cone(arm, SLEEVE_A, SLEEVE_B + axis * .02, .0590, .0600, 1, 1.04), -.030 - along), .003)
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


def shorts(p):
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
    d = smax(d, y - .975, .01)
    # Tucked under the shirt wherever the shirt covers it.
    d = np.where(y > .850, smax(d, trunk(p) + .0130 - .03 * smooth(.885, .850, y), .006), d)
    return smax(d, -np.maximum(shorts_leg(p, -.0085), y - hem - .045), .003)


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


def boot_stripe(p):
    q = mirrored(p)
    band = np.abs((q[2] - .040) * .86 + (q[1] - .045) * .75) - .0065
    band = np.minimum(band, np.abs((q[2] - .066) * .86 + (q[1] - .045) * .75) - .0065)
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


def slot_hair(p, n):
    # Cut short above ear and nape: skin shows through.
    return np.where(p[1] < HEAD_BASE + (.162 - .0) * HEAD_SIZE + smooth(.02, .09, p[2]) * .03, SLOTS['fade'], SLOTS['hair']).astype(np.int32)


# name, volume, bounds (half width, y0, y1, z0, z1), voxel, triangles near / game, weights, slots
PARTS = [
    ('head', sized(head), grown(.110, 1.425, 1.835, -.130, .135), .0018, 5600, 2000, weigh_head, one('skin')),
    ('eyes', sized(eyes), grown(.055, 1.660, 1.710, .050, .097), .0012, 500, 140, weigh_eyes, one('white')),
    ('iris', sized(eye_disc(.0086, .0004)), grown(.046, 1.672, 1.697, .074, .092), .0007, 260, 60, weigh_eyes, one('iris')),
    ('pupil', sized(eye_disc(.0042, .0008)), grown(.040, 1.677, 1.692, .074, .092), .0005, 160, 40, weigh_eyes, one('pupil')),
    ('lashes', sized(lashes), grown(.052, 1.680, 1.698, .068, .094), .0006, 260, 60, weigh_head, one('hair')),
    ('brows', sized(drawn(brow_shape, .0022)), grown(.060, 1.700, 1.720, .045, .105), .0009, 360, 80, weigh_head, one('hair')),
    ('lips', sized(drawn(lip_shape, .0010)), grown(.028, 1.605, 1.627, .060, .108), .0008, 380, 80, weigh_head, one('lip')),
    ('mouth', sized(drawn(mouth_line, .0015)), grown(.030, 1.613, 1.622, .060, .108), .0006, 200, 50, weigh_head, one('mouth')),
    ('hair', sized(hair), grown(.100, 1.600, 1.860, -.135, .115), .0019, 2000, 760, weigh_head, slot_hair),
    ('arms', arms, (.330, .735, 1.345, -.085, .095), .0024, 3000, 1150, weigh_arms, one('skin')),
    ('legs', legs, (.200, .430, .730, -.110, .110), .0032, 700, 400, weigh_legs, one('skin')),
    ('shirt', shirt_raised, (.490, .850, 1.540, -.172, .172), .0030, 3300, 1450, weigh_shirt_raised, one('shirt')),
    ('collar', collar, (.110, 1.415, 1.545, -.110, .110), .0020, 560, 170, weigh_shirt, one('trim')),
    ('cuffs', cuffs, (.330, 1.170, 1.270, -.090, .090), .0020, 520, 170, weigh_arms, one('trim')),
    ('shorts', shorts, (.240, .600, 1.040, -.150, .150), .0032, 1700, 760, weigh_shorts, one('shorts')),
    ('stripe', shorts_stripe, (.240, .600, .910, -.030, .030), .0020, 240, 90, weigh_shorts, one('trim')),
    ('socks', socks, (.180, .075, .460, -.095, .075), .0028, 1100, 420, weigh_legs, one('sock')),
    ('bands', sock_band, (.180, .425, .475, -.095, .085), .0022, 500, 170, weigh_legs, one('trim')),
    ('boots', boots, (.170, .005, .150, -.090, .215), .0022, 1500, 520, weigh_feet, one('boot')),
    ('soles', soles, (.170, -.004, .030, -.085, .205), .0017, 1300, 260, weigh_feet, one('sole')),
    ('laces', laces, (.140, .050, .120, .005, .110), .0014, 420, 90, weigh_feet, one('lace')),
    ('marks', boot_stripe, (.170, .015, .085, -.010, .120), .0014, 420, 110, weigh_feet, one('lace')),
]


def everything(p):
    """The whole figure as one volume, for the soft shading in creases and under cloth."""
    d = np.full(p[0].shape, 1.0, np.float32)
    for name, volume, bounds, *_ in PARTS:
        half, y0, y1, z0, z1 = bounds
        near = (np.abs(p[0]) < half + .02) & (p[1] > y0 - .02) & (p[1] < y1 + .02) & (p[2] > z0 - .02) & (p[2] < z1 + .02)
        if name in ('laces', 'marks', 'eyes', 'iris', 'pupil', 'lashes', 'lips', 'mouth', 'brows') or not near.any():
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
    modifier.use_symmetry = True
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
    q = tuple(p.T)
    weights, slots = weigh(q), slot(q, normal)
    if volume is shirt_raised:
        p, normal = lower_arms(p, normal, weights)
    return name, p, normal, tris, weights, slots


def gradient(volume, p, h):
    g = np.stack([volume(tuple((p + np.eye(3, dtype=np.float32)[i] * h).T)) - volume(tuple((p - np.eye(3, dtype=np.float32)[i] * h).T)) for i in range(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def occlusion(p, n):
    total = np.zeros(len(p), np.float32)
    for h, weight in ((.006, .30), (.018, .35), (.045, .35)):
        d = everything(tuple((p + n * h).T))
        total += weight * np.clip(d / h, 0, 1)
    # The ground takes light from below.
    ground = .55 + .45 * smooth(0, .30, p[:, 1])
    return np.clip((.38 + .62 * total) * np.where(n[:, 1] < 0, 1 - (1 - ground) * -n[:, 1], 1), 0, 1)


# From the far side of the pitch these are smaller than a pixel.
TOO_SMALL = ('iris', 'pupil', 'lashes', 'brows', 'lips', 'mouth', 'laces', 'marks')


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bones = list(JOINTS) + [name.replace('left', 'right') for name in JOINTS if name.startswith('left')]
    all_p, all_n, all_t, all_s, all_o, all_w = [], [], [], [], [], []
    offset = 0
    for part in PARTS:
        if LEVEL == 'far' and part[0] in TOO_SMALL:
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
        all_o.append(occlusion(p, n))
        offset += len(p)
        print(f'PART {name:8s} {len(p):6d} corners {len(tris):6d} triangles')
    p, n, tris = np.concatenate(all_p), np.concatenate(all_n), np.concatenate(all_t)
    # Game space to Blender: y up becomes z up, z forward becomes -y; the exporter turns it back.
    to_blender = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
    mesh = bpy.data.meshes.new('footballer')
    mesh.from_pydata(to_blender(p).tolist(), [], tris.tolist())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(to_blender(n).tolist())
    for key, values in (('_SLOT', np.concatenate(all_s)), ('_SHADE', np.concatenate(all_o))):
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


build()
