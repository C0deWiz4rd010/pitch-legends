"""Hair, beards and what is worn on the head, in the style of figure_style.py, which runs this file in its own namespace."""
# ---------------------------------------------------------------- hair: one clear mass each
def strand(p, points, wide, high, k=.006, out=None):
    """
    A strand as if cut from wood: a broad ribbon with one crisp ridge along its back, a flat belly and an end that runs out to
    nothing. The ridge looks away from the skull, or along `out`.
    """
    d = None
    middle = np.array(SKULL) + np.array([0, .010, 0])
    points = [np.array(q, np.float64) for q in points]
    ups = []
    for i, q in enumerate(points):
        along = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        up = np.array(out, np.float64) if out is not None else q - middle
        up = up - along * np.dot(up, along)
        ups.append(up / np.linalg.norm(up))
    for i in range(len(points) - 1):
        a, step = points[i], points[i + 1] - points[i]
        o = [p[j] - a[j] for j in range(3)]
        t = np.clip((o[0] * step[0] + o[1] * step[1] + o[2] * step[2]) / np.dot(step, step), 0, 1)
        o = [o[j] - t * step[j] for j in range(3)]
        u = [ups[i][j] + (ups[i + 1][j] - ups[i][j]) * t for j in range(3)]
        rise = o[0] * u[0] + o[1] * u[1] + o[2] * u[2]
        aside = np.sqrt(np.maximum((o[0] - rise * u[0]) ** 2 + (o[1] - rise * u[1]) ** 2 + (o[2] - rise * u[2]) ** 2, 1e-12))
        w, h = wide[i] + (wide[i + 1] - wide[i]) * t, high[i] + (high[i + 1] - high[i]) * t
        slope = h / w * .80
        roof = (rise + aside * slope - h) / np.sqrt(1 + slope ** 2)
        belly = (np.sqrt((aside / w) ** 2 + (rise / (h * .95)) ** 2) - 1) * np.minimum(w, h)
        part = smax(roof, belly, .0015)
        d = part if d is None else smin(d, part, k)
    return d


def lump(p, c, r):
    return np.sqrt((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2) - r


def rooted(p, line, over, most, sunk=-.0015):
    """Reach of the hair over the skull: nothing at the hairline, `most` a little above it. So no edge stands off."""
    return skull(p, sunk + most * smooth(line, line + over, p[1]))


def h_flat_top(p):
    """Flat top with square corners: one front, two sides, one back, four cut corners and a roof of two planes. It climbs out of the skull at one level line, aslant, so the painted fade runs on into it."""
    x, y, z = p
    line = 1.742 + .010 * smooth(.030, .060, z) - .012 * smooth(-.030, -.090, z)
    d = block(p, (0, 1.770, -.012), (.0850, .072, .1010), 9)
    for nx, ny, nz, px, py, pz in ((.045, 1, .06, 0, 1.830, .03), (-.10, 1, -.05, .03, 1.829, 0), (0, .30, 1, 0, 1.800, .083), (0, .26, -1, 0, 1.800, -.106), (1, .26, 0, .080, 1.800, 0), (-1, .26, 0, -.080, 1.800, 0),
                                   (.74, .18, .67, .066, 1.800, .070), (-.74, .18, .67, -.066, 1.800, .070), (.74, .18, -.67, .066, 1.800, -.092), (-.74, .18, -.67, -.066, 1.800, -.092)):
        size = math.sqrt(nx * nx + ny * ny + nz * nz)
        d = smax(d, ((x - px) * nx + (y - py) * ny + (z - pz) * nz) / size, .0034)
    # Where the skull is wider than the block the hair lies on it as a thin layer, or the block's corners would draw two lobes at the back.
    d = smin(d, smax(skull(p, .0042), y - 1.800, .006), .010)
    # The underside is one slanting plane all round.
    d = smax(d, skull(p, 0) - .0006 - .62 * np.maximum(y - line, 0), .0040)
    return smax(d, line - y, .002)


def h_spikes(p):
    """One tousled mass out of which big tufts spring like flames, all in the same wind; three hang over the forehead."""
    x, y, z = p
    line = hair_line(p, front=1.756, side=1.702, nape=1.640)
    d = smin(skull(p, .0170), ell(p, (.006, 1.792, -.018), (.088, .072, .096), -.12, 'z'), .02)
    d = smax(smax(d, rooted(p, line, .035, .055), .006), line - y, .006)
    k = {'near': .0050, 'game': .0080, 'far': .0120}[LEVEL]

    def tuft(angle, polar, long, size, wind, curl=.35):
        """From the skull outwards, then bent over by the wind; the tip turns up again."""
        a = np.array(on_skull(math.pi / 2 - angle, polar, .002))
        out = a - np.array(SKULL)
        out /= np.linalg.norm(out)
        wind = np.array(wind, np.float64)
        b = a + (out * .80 + wind * .25) * long * .45
        c = b + (out * .45 + wind * .60) * long * .38
        e = c + (out * (.20 + curl) + wind * .55) * long * .34
        wide = .034 * size
        return strand(p, [tuple(a), tuple(b), tuple(c), tuple(e)], [wide * .85, wide, wide * .70, .0030], [wide * .62, wide * .74, wide * .55, .0028], .010)
    def lock(angle, polar, turn, long, size, flick):
        """At the back every lock lies on the next one like a tile: it follows the skull from the crown downwards and to his left; only its tip stands off."""
        spots = [on_skull(math.pi / 2 - angle - turn * t, polar + long * t, off) for t, off in ((0, .004), (.30, .024 * size), (.66, .026 * size), (1, .016 + flick))]
        wide = .034 * size
        return strand(p, spots, [wide * .60, wide, wide * .82, .0030], [wide * .40, wide * .60, wide * .50, .0028], .010)
    for angle, polar, long, size, wind in (
            (.10, .34, .122, 1.42, (.85, .10, -.20)), (-1.15, .66, .092, 1.16, (.10, .75, -.35)), (1.30, .70, .116, 1.26, (.85, -.10, -.35)), (2.75, .50, .112, 1.24, (.55, .05, -.70)),
            (-1.50, 1.18, .070, .98, (-.20, -.45, -.60)), (1.66, 1.18, .092, 1.02, (.55, -.35, -.60))):
        d = smin(d, tuft(angle, polar, long, size, wind), k)
    # Few and uneven: two long ones from the crown, one broad one across the middle, short ones at the nape.
    for one in ((4.30, .46, -.62, 1.02, 1.34, .016), (3.42, .36, -.74, 1.26, 1.78, .036),
                (4.50, 1.08, -.46, .78, .96, .012), (3.86, 1.02, -.66, .98, 1.50, .026), (2.86, .92, -.56, 1.02, 1.62, .044), (2.20, 1.04, -.34, .62, 1.06, .038),
                (4.16, 1.62, -.40, .52, .78, .010), (3.30, 1.58, -.46, .72, 1.20, .030), (2.52, 1.56, -.34, .60, .92, .034)):
        d = smin(d, lock(*one), k)
    # The fringe falls in three uneven locks and leaves his left eye free.
    for points, wide, high in (
            ([(.022, 1.806, .050), (.000, 1.812, .088), (-.026, 1.780, .100), (-.036, 1.738, .078)], .031, .020),
            ([(-.036, 1.796, .040), (-.062, 1.796, .066), (-.078, 1.766, .074), (-.080, 1.726, .060)], .026, .017),
            ([(.036, 1.800, .046), (.056, 1.806, .078), (.060, 1.776, .088), (.050, 1.746, .074)], .028, .018),
            ([(.066, 1.778, .020), (.088, 1.774, .040), (.094, 1.744, .046), (.088, 1.712, .042)], .022, .015)):
        d = smin(d, strand(p, points, [wide * .8, wide, wide * .78, .0030], [high * .9, high, high * .8, .0028], .010), k)
    d = smax(d, np.where(z > .030, 1.716, np.where(z > -.03, 1.690, 1.612)) - y, .008)
    return d


def spikes_hook(p):
    """The strand that obeys nobody: it stands up from the crown and bends over its own weight. Finley alone wears it."""
    return chain(p, [(-.034, 1.828, -.030), (-.046, 1.856, -.037), (-.062, 1.886, -.044), (-.066, 1.912, -.050), (-.048, 1.928, -.050), (-.026, 1.918, -.048)], [.0160, .0136, .0104, .0088, .0066, .0016], .006)


def h_curls(p):
    """Round curls, big enough to be counted and of very different sizes; those at the forehead hang free. Far away fourteen large ones are left."""
    line = hair_line(p, front=1.750, side=1.690, nape=1.630)
    d = smax(rooted(p, line, .030, .0150), line - p[1], .004)
    if LEVEL == 'far':
        for angle, polar, r in ((0, 0, .040), (.5, .72, .036), (1.75, .66, .040), (2.95, .74, .035), (4.15, .68, .039), (5.35, .74, .036), (.1, 1.28, .034), (.85, 1.30, .030), (1.57, 1.26, .034), (2.3, 1.30, .030), (3.05, 1.28, .034), (3.85, 1.36, .036), (4.71, 1.40, .038), (5.55, 1.36, .036)):
            d = smin(d, lump(p, on_skull(angle, polar, .0300 - r * .62), r), .004)
        return d
    count, size, k = (44, .0250, .0035) if LEVEL == 'near' else (26, .0330, .0060)
    for i, (angle, polar) in enumerate(spread(count, 1.60)):
        ahead = math.sin(angle) * math.sin(polar)
        # The forehead gets its own row below; over the ears it stays free.
        if ahead > .45 and polar > 1.02:
            continue
        r = size * (.80, 1.16, .94, 1.28, .88)[i % 5]
        d = smin(d, lump(p, on_skull(angle, polar, .0330 - r * .62), r), k)
    row = ((-1.18, 1.36, .0190), (-.86, 1.25, .0250), (-.55, 1.33, .0165), (-.27, 1.20, .0265), (.02, 1.315, .0185), (.30, 1.19, .0240), (.56, 1.34, .0195), (.86, 1.24, .0260), (1.18, 1.37, .0175))
    for turn, polar, r in row:
        d = smin(d, lump(p, on_skull(math.pi / 2 + turn, polar, .0175 - r * .30), r if LEVEL == 'near' else r * 1.12), k)
    return smax(d, np.where(p[2] > .045, -1, line - .012 - p[1]), .006)


def h_bun(p):
    """Long hair combed up loosely into a big crooked knot; carved locks run towards it, two thin ones have escaped."""
    x, y, z = p
    around = np.arctan2(x, z + .016)
    comb = np.abs(np.sin(around * 4.5 + .35 * np.sin(y * 45 + x * 20)))
    edge = hair_line(p, front=1.746, side=1.700)
    d = smax(skull(p, .0135), rooted(p, edge, .040, .0180, .0012), .003) + .0072 * (1 - comb) * smooth(1.848, 1.800, y)
    # The edge follows the locks: it is no cap.
    d = smax(d, edge + .0070 * (1 - comb) - y, .004)
    c = (.010, 1.850, -.038)
    wind = np.arctan2(y - c[1], x - c[0])
    knot = ell(p, c, (.050, .039, .048), .24, 'z') + .0085 * (1 - np.abs(np.sin(wind * 1.5 + (z - c[2]) * 58)))
    d = smin(smin(d, ell(p, (.002, 1.818, -.030), (.031, .014, .031)), .006), knot, .003)
    d = smin(d, strand(p, [(.040, 1.862, -.046), (.066, 1.872, -.056), (.088, 1.852, -.064), (.092, 1.822, -.066)], [.0130, .0140, .0100, .0016], [.0100, .0100, .0080, .0016], .006), .005)
    return d


def h_mane(p):
    """A silver mane: it leaves the high forehead, parts on his right and sweeps back and out like grass in the wind, far over his left ear."""
    x, y, z = p
    a = np.abs(x)
    bay = .016 * np.exp(-((a - .055) / .014) ** 2)
    line = np.where(z < .050, np.maximum(1.750 + bay - (.050 - z) * 1.3, 1.692), 1.750 + bay)
    line = np.where(z < -.030, 1.692 - np.clip((-.030 - z) / .035, 0, 1) * .058, line)
    d = smax(smax(skull(p, .0120), rooted(p, line, .030, .0130), .003), line - y, .004)
    k = {'near': .0045, 'game': .0070, 'far': .0120}[LEVEL]
    strands = [
        # Over the top, from the parting to his left.
        ([(-.030, 1.750, .064), (-.026, 1.792, .072), (.004, 1.826, .034), (.040, 1.836, -.030), (.078, 1.822, -.090), (.118, 1.832, -.136)], .034, .024),
        ([(.012, 1.750, .068), (.030, 1.786, .070), (.066, 1.806, .034), (.100, 1.798, -.014), (.126, 1.784, -.056), (.164, 1.798, -.090)], .032, .022),
        ([(.052, 1.752, .048), (.078, 1.770, .040), (.102, 1.762, .002), (.120, 1.742, -.040), (.148, 1.744, -.082)], .026, .018),
        # To his right, shorter.
        ([(-.044, 1.752, .056), (-.068, 1.782, .046), (-.092, 1.786, .000), (-.106, 1.768, -.044), (-.136, 1.776, -.078)], .030, .020),
        ([(-.066, 1.752, .028), (-.088, 1.752, .004), (-.100, 1.732, -.040), (-.106, 1.708, -.074), (-.130, 1.696, -.100)], .024, .016),
        # The crown and long strands down the back: one above the other, each running out long and thin to his left.
        ([(-.034, 1.806, .006), (-.050, 1.830, -.044), (-.046, 1.808, -.102), (-.022, 1.766, -.142), (.014, 1.728, -.162), (.044, 1.722, -.184)], .036, .020),
        ([(.016, 1.808, -.040), (.022, 1.806, -.096), (.040, 1.764, -.134), (.066, 1.724, -.148), (.096, 1.712, -.166)], .034, .020),
        ([(.030, 1.806, -.060), (.062, 1.788, -.100), (.082, 1.750, -.124), (.100, 1.714, -.132), (.130, 1.702, -.146)], .032, .020),
        ([(-.074, 1.776, -.050), (-.088, 1.742, -.088), (-.072, 1.700, -.118), (-.044, 1.668, -.134), (-.014, 1.654, -.154)], .030, .017),
        ([(-.014, 1.756, -.110), (-.004, 1.716, -.130), (.018, 1.676, -.136), (.046, 1.648, -.136), (.074, 1.642, -.148)], .032, .017),
        ([(.066, 1.738, -.066), (.080, 1.704, -.090), (.086, 1.670, -.100), (.104, 1.646, -.112)], .026, .015),
        ([(-.084, 1.724, -.060), (-.086, 1.690, -.086), (-.070, 1.656, -.104), (-.050, 1.636, -.116)], .024, .014),
    ]
    for points, wide, high in strands:
        n = len(points)
        shape = {4: [.55, 1.0, .62, 0], 5: [.55, 1.0, .92, .52, 0], 6: [.55, .95, 1.0, .82, .44, 0]}[n]
        shape[-1] = .0026 / wide
        d = smin(d, strand(p, points, [wide * v for v in shape], [max(high * v, .0026) for v in shape], .010), k)
    return smax(d, np.where(z > -.01, line - .004 - y, 1.632 - y), .004)


def h_undercut(p):
    """One wave: it rises out of the clipped right temple, breaks over the forehead and rolls across to his left and back. Every strand runs the same way; they begin at nothing in the clipped hair, so there is no shelf."""
    x, y, z = p
    line = 1.742 + .006 * smooth(.030, .070, z) - .020 * smooth(-.030, -.095, z)
    d = smin(ell(p, (.002, 1.776, -.016), (.080, .050, .092)), ell(p, (.006, 1.812, -.004), (.066, .046, .080), -.22, 'z'), .022)
    k = {'near': .0042, 'game': .0065, 'far': .0110}[LEVEL]
    # Short hair under the strands: no gap between them shows the skin.
    d = smin(d, smax(skull(p, .0035 + .0115 * smooth(.030, -.050, z)), y - 1.800, .010), .010)
    for points, wide, high in (
        # The crest, broad as a hand: from the right temple over the forehead far to his left.
        ([(-.066, 1.744, .040), (-.070, 1.792, .060), (-.046, 1.842, .074), (.006, 1.872, .058), (.062, 1.868, .014), (.108, 1.852, -.040), (.138, 1.866, -.078)], (.010, .030, .042, .044, .034, .019, .003), (.006, .018, .028, .031, .024, .014, .003)),
        # Under it: the dominant one on his left, it lies over the temple like the lip of the wave.
        ([(-.030, 1.748, .064), (-.016, 1.786, .088), (.026, 1.812, .088), (.072, 1.808, .056), (.098, 1.792, .004), (.118, 1.786, -.050), (.124, 1.802, -.098)], (.010, .027, .034, .036, .031, .018, .003), (.006, .016, .021, .023, .020, .013, .003)),
        # The edge over the left ear.
        ([(.050, 1.736, .060), (.066, 1.762, .050), (.082, 1.766, .020), (.089, 1.754, -.030), (.078, 1.750, -.082), (.046, 1.752, -.124)], (.003, .017, .025, .025, .017, .003), (.002, .009, .015, .015, .011, .003)),
        # Behind the crest, from the right side to the back.
        ([(-.078, 1.742, .006), (-.084, 1.788, .006), (-.066, 1.838, -.006), (-.016, 1.858, -.046), (.036, 1.838, -.094), (.066, 1.800, -.140)], (.010, .029, .038, .036, .023, .003), (.006, .018, .025, .024, .016, .003)),
        ([(-.078, 1.738, -.038), (-.084, 1.776, -.046), (-.066, 1.816, -.066), (-.022, 1.818, -.106), (.014, 1.786, -.132), (.040, 1.752, -.142)], (.009, .026, .034, .032, .021, .003), (.005, .015, .021, .020, .014, .003)),
        # The last one closes the back of the head.
        ([(-.050, 1.732, -.086), (-.044, 1.764, -.108), (-.018, 1.766, -.124), (.010, 1.750, -.124), (.034, 1.738, -.120), (.056, 1.730, -.112)], (.008, .022, .027, .025, .017, .003), (.005, .012, .016, .015, .011, .003))):
        d = smin(d, strand(p, points, wide, high, .012), k)
    # The lower edge dives aslant into the clipped sides.
    d = smax(d, skull(p, 0) - .0004 - .95 * np.maximum(y - line, 0), .006)
    return smax(d, line - y, .004)


def over(turn, polar, off):
    """A point over the skull: `turn` runs from the forehead to his left, `polar` down from the crown."""
    return on_skull(math.pi / 2 - turn, polar, off)


def cap(p, grow, line, rise=.030, soft=.004):
    """Hair that lies on the head; at the hairline it starts from nothing."""
    return smax(smax(skull(p, grow), rooted(p, line, rise, grow + .001), .003), line - p[1], soft)


SWELL = {3: (.70, 1.0, 0), 4: (.55, 1.0, .70, 0), 5: (.55, 1.0, .94, .58, 0), 6: (.55, .95, 1.0, .84, .48, 0), 7: (.50, .90, 1.0, .96, .78, .44, 0)}


def lock(p, points, wide, high, k=.010, end=.0028, out=None):
    """A strand that swells after its root and runs out to a point."""
    shape = SWELL[len(points)]
    return strand(p, points, [max(wide * w, end) for w in shape], [max(high * w, end) for w in shape], k, out)


def rope(p, points, radius, end=.55, k=.005):
    """A round lock of even thickness with a blunt end."""
    n = len(points)
    return chain(p, points, [radius * (.86 if i == 0 else 1 if i < n - 1 else end) for i in range(n)], k)


def plait(p, points, radius, taper=.45, k=.0032):
    """A braid as a row of beads, each laid a little aside from the last: it can be counted, not just seen."""
    points = [np.array(q, np.float64) for q in points]
    steps = [float(np.linalg.norm(b - a)) for a, b in zip(points, points[1:])]
    total, d, at, side = sum(steps), None, 0.0, 1
    while at < total:
        t, i = at, 0
        while i < len(steps) - 1 and t > steps[i]:
            t -= steps[i]
            i += 1
        way = (points[i + 1] - points[i]) / steps[i]
        r = radius * (1 - (1 - taper) * at / total)
        across = np.cross(way, (0, 0, 1) if abs(way[2]) < .8 else (1, 0, 0))
        across /= np.linalg.norm(across)
        c = points[i] + way * t + across * side * r * .34
        bead = lump([p[j] for j in range(3)], c, r) if LEVEL == 'far' else ell(p, tuple(c), (r * .96, r * 1.05, r * .92))
        d = bead if d is None else smin(d, bead, k)
        at += r * (1.25 if LEVEL != 'far' else 1.7)
        side = -side
    return d


def combed(p, pole, count, deep, line, grow=.0110):
    """Hair drawn back tightly to one spot: flat lanes with a crisp valley between them, all running to the knot."""
    axis = np.array(pole, np.float64) - np.array(SKULL)
    axis /= np.linalg.norm(axis)
    one = np.cross(axis, (1, 0, 0))
    one /= np.linalg.norm(one)
    two = np.cross(axis, one)
    o = [p[i] - SKULL[i] for i in range(3)]
    a, b, c = (o[0] * e[0] + o[1] * e[1] + o[2] * e[2] for e in (one, two, axis))
    lane = np.abs(np.sin(np.arctan2(b, a) * count / 2 + .30 * np.sin(c * 42)))
    groove = (1 - lane) ** 2
    d = smax(skull(p, grow), rooted(p, line, .034, grow + .004, .0008), .003) + deep * groove * smooth(.100, .070, c)
    return smax(d, line + .0060 * groove - p[1], .0035)


FINE = {'near': .0045, 'game': .0070, 'far': .0120}[LEVEL]
# Clipped sides are painted on the skin by the game; above this line the hair on top climbs out of the skull.
CLIPPED = lambda p, side=1.744, front=1.750, back=1.726: np.where(p[2] > 0, side + (front - side) * smooth(.030, .066, p[2]), side - (side - back) * smooth(-.030, -.095, p[2]))


def on_top(p, d, line, slope=.80, k=.005):
    """Only the hair above the clipped sides; its underside is a slanting plane, no shelf."""
    return smax(smax(d, skull(p, 0) - .0006 - slope * np.maximum(p[1] - line, 0), k), line - p[1], .0025)


def h_crop(p):
    """Short all round and combed forward from the whorl at the crown: flat locks on top and at the sides, grooves of the comb behind, and a fringe he has cut himself."""
    x, y, z = p
    line = hair_line(p, front=1.750, side=1.702, nape=1.646)
    full = smooth(.002, .060, y - line)
    # The back is one calm mass: uneven grooves run from the whorl down to the nape and swing a little, as the comb left them.
    turn = np.arctan2(x, -(z + .020))
    behind = smooth(1.25, .80, np.abs(turn)) * smooth(.008, .062, np.hypot(x, z + .020)) if LEVEL != 'far' else 0
    lane = turn * 4.3 + .55 * np.sin(y * 42 + 1.1) + .45 * np.sin(turn * 2.1 + .6)
    groove = (1 - np.abs(np.sin(lane))) ** 1.6 * smooth(1.826, 1.790, y)
    d = skull(p, .0030 + (.0085 + .0062 * behind) * full) + .0056 * groove * behind * (.25 + .75 * full)
    # Crown to edge: turn, where it begins, how long, how wide. Those on the sides are swept forward.
    for i, (turn, polar, long, wide) in enumerate((
            (1.84, .36, .74, .030), (-1.86, .38, .74, .030), (1.90, .86, .50, .027), (-1.94, .84, .52, .027), (1.36, .82, .50, .026), (-1.38, .84, .50, .026), (1.24, .30, .66, .028), (-1.30, .32, .66, .028),
            (.20, .12, .70, .032), (.94, .34, .66, .030), (-.90, .36, .66, .030), (-.30, .46, .60, .028), (.44, .52, .58, .028))):
        lean = -.26 * math.copysign(1, turn) if abs(turn) > 1.2 else (.10 if i % 2 else -.10)
        off = .0112 + .0042 * (i % 2)
        d = smin(d, lock(p, [over(turn, polar, off - .0100), over(turn + lean * .35, polar + long * .38, off), over(turn + lean * .75, polar + long * .74, off - .0004), over(turn + lean, polar + long + .10, off - .0120)], wide, .0088, end=.0042), FINE)
    d = smax(d, line - y, .003)
    # Six short locks over the forehead, broad beside narrow, all pushed a little to one side; they lie close and end blunt, well above the brows.
    for at, low, wide in ((-1.04, 1.18, .019), (-.66, 1.33, .030), (-.20, 1.22, .021), (.16, 1.37, .031), (.64, 1.21, .021), (.98, 1.28, .024)):
        d = smin(d, lock(p, [over(at * .78 - .06, .70, .008), over(at * .94, 1.00, .0145), over(at + .12, low, .0080)], wide, .0098, end=.0085), FINE * .8)
    return smax(d, np.where(z > .040, 1.722, line) - y, .0035)


def h_textured_crop(p):
    """Short sides that grow out of the skin; on top tufts pushed forward against each other, from the crown to a fringe like broken teeth."""
    x, y, z = p
    line = hair_line(p, front=1.748, side=1.704, nape=1.648)
    full = smooth(.004, .066, y - line)
    d = skull(p, .0028 + .0150 * full) + .0022 * (1 - np.abs(np.sin(np.arctan2(x, z + .03) * 9 + y * 60))) * (1 - full)
    # From the whorl at the back every tuft is pushed forward over the next one; towards the sides and the nape they get shorter.
    for i, (turn, polar, long, size) in enumerate((
            (3.14, .62, .50, .92), (2.45, .66, .48, .92), (-2.45, .68, .48, .92), (2.05, .96, .36, .78), (-2.05, .98, .36, .78), (3.00, 1.02, .40, .84), (-2.60, 1.14, .34, .80), (2.44, 1.16, .34, .80), (3.14, 1.36, .30, .72), (2.62, 1.44, .26, .68), (-2.76, 1.46, .26, .68), (2.14, 1.34, .26, .66), (-2.20, 1.36, .26, .66),
            (2.9, .22, .50, 1.02), (1.60, .44, .46, 1.0), (-1.60, .46, .46, 1.0), (1.56, .84, .30, .80), (-1.56, .86, .30, .80),
            (.10, .12, .56, 1.08), (.86, .42, .50, 1.04), (-.90, .44, .50, 1.0), (.95, .82, .36, .90), (-1.02, .84, .36, .90), (.28, .54, .50, 1.10), (-.42, .58, .48, 1.06))):
        lean = (.16 if i % 2 else -.16) - (.22 * np.sign(math.sin(turn)) if abs(turn) < 2.9 and abs(turn) > .6 else 0)
        high = (.0245 if polar < .7 else .0215 if polar < 1.1 else .0250) * size
        d = smin(d, lock(p, [over(turn, polar, .004), over(turn + lean * .4, polar + long * .45, high), over(turn + lean, polar + long + .06, high * .40)], .0255 * size, .0165 * size, end=.0030), FINE)
    d = smax(d, line - y, .003)
    for turn, low, wide in ((-.94, 1.22, .019), (-.52, 1.38, .024), (-.12, 1.28, .020), (.27, 1.44, .026), (.68, 1.27, .021), (1.04, 1.30, .018)):
        d = smin(d, lock(p, [over(turn * .8, .72, .008), over(turn, 1.05, .018), over(turn + .08, low, .010)], wide, .0125, end=.0045), FINE)
    return smax(d, np.where(z > .040, 1.716, line) - y, .0035)


def h_afro(p):
    """One great ball out of round cushions; the face looks out of it as out of a window."""
    x, y, z = p
    d = ell(p, (0, 1.770, -.024), (.116, .102, .116))
    count, r = {'near': (52, .0330), 'game': (30, .0400), 'far': (16, .0520)}[LEVEL]
    for i, (angle, polar) in enumerate(spread(count, 2.05)):
        size = r * (1, .86, 1.12, .94, 1.05)[i % 5]
        c = (math.cos(angle) * math.sin(polar) * .118, 1.770 + math.cos(polar) * .104, -.024 + math.sin(angle) * math.sin(polar) * .118)
        out = .0070 - size * .86
        long = math.sqrt(sum((c[j] - (0, 1.770, -.024)[j]) ** 2 for j in range(3)))
        c = tuple((0, 1.770, -.024)[j] + (c[j] - (0, 1.770, -.024)[j]) * (1 + out / long) for j in range(3))
        d = smin(d, lump(p, c, size), .0040 if LEVEL == 'near' else .0060)
    edge = np.maximum(hair_line(p, front=1.752, side=1.690, nape=1.628) - y, (z - .052) * .9 - np.maximum(y - 1.756, 0) * 1.3 - .010)
    # Short hair below the ball, down to the nape.
    return smin(smax(d, edge, .010), cap(p, .0110, hair_line(p, front=1.752, side=1.690, nape=1.632)), .010)


def h_quiff(p):
    """Everything goes up: three broad strands rise from the forehead, roll over and run back to the crown."""
    x, y, z = p
    line = CLIPPED(p, 1.744, 1.750)
    d = smin(ell(p, (0, 1.772, -.014), (.078, .050, .094)), ell(p, (0, 1.806, .010), (.056, .040, .070), -.20), .020)
    d = smin(d, smax(skull(p, .0120), 1.740 - y, .01), .010)
    for points, wide, high in (
            ([(-.004, 1.748, .070), (-.004, 1.800, .092), (.002, 1.850, .088), (.010, 1.874, .052), (.010, 1.856, .000), (.006, 1.828, -.050), (.002, 1.800, -.096)], .036, .026),
            ([(-.040, 1.748, .060), (-.050, 1.794, .074), (-.046, 1.838, .066), (-.034, 1.852, .028), (-.030, 1.834, -.024), (-.026, 1.802, -.076), (-.020, 1.772, -.112)], .031, .022),
            ([(.036, 1.748, .062), (.050, 1.790, .078), (.052, 1.832, .070), (.046, 1.844, .030), (.040, 1.828, -.022), (.034, 1.798, -.074), (.024, 1.768, -.112)], .031, .022),
            ([(-.066, 1.746, .030), (-.076, 1.778, .030), (-.074, 1.806, .006), (-.062, 1.802, -.040), (-.044, 1.772, -.088), (-.024, 1.744, -.118)], .025, .016),
            ([(.064, 1.746, .032), (.076, 1.776, .032), (.076, 1.800, .006), (.064, 1.796, -.040), (.046, 1.768, -.088), (.028, 1.742, -.118)], .025, .016)):
        d = smin(d, lock(p, points, wide, high), FINE)
    return on_top(p, d, line, 1.1, .006)


def h_mohawk(p):
    """Seven blades in a row, like a fish that is angry. In front the crest grows out of the forehead from nothing."""
    x, y, z = p
    c = (1.742, -.014)
    around = np.arctan2(y - c[0], z - c[1]) / math.pi
    far = np.sqrt((y - c[0]) ** 2 + (z - c[1]) ** 2)
    teeth = 5 if LEVEL == 'far' else 7
    t = np.clip((around + .02) / .94, 0, 1)
    saw = t * teeth
    saw = saw - np.floor(saw)
    # Each blade rises steeply in front and falls away behind: they all lean back.
    tooth = np.where(saw < .72, saw / .72, (1 - saw) / .28)
    start = smooth(0, .17, t)
    bare = np.interp(t, [0, .5, 1], [.092, .096, .088]).astype(np.float32)
    reach = bare + (.014 + .034 * np.sin(np.clip(t * 1.15 + .10, 0, .999) * math.pi)) * smooth(1, .86, t) * start + (.020 if LEVEL == 'far' else .026) * tooth * start * smooth(1, .90, t)
    rise = np.clip((far - bare) / np.maximum(reach - bare, .01), 0, 1)
    d = smax((far - reach) * .80, (np.abs(x) - (.0060 + .0185 * start) * (1 - .74 * rise)) * .95, .005)
    d = smax(d, -(skull(p, 0) + .006), .002)
    line = np.where(z > 0, 1.750, 1.748)
    return smax(d, line - y, .004)


def h_side_part(p):
    """Parted on his right with a ruler; from there one broad wave goes over to the left, and his mother is proud of him."""
    x, y, z = p
    line = hair_line(p, front=1.752, side=1.700, nape=1.644)
    d = cap(p, .0090, line)
    for points, wide, high in (
            ([(-.036, 1.768, .062), (-.022, 1.806, .074), (.018, 1.826, .066), (.058, 1.806, .046), (.084, 1.772, .020), (.090, 1.736, -.004)], .032, .021),
            ([(-.040, 1.796, .034), (-.016, 1.836, .034), (.028, 1.838, .012), (.066, 1.808, -.014), (.086, 1.768, -.036), (.084, 1.726, -.052)], .034, .019),
            ([(-.042, 1.806, -.006), (-.014, 1.838, -.020), (.028, 1.830, -.050), (.058, 1.796, -.074), (.066, 1.752, -.090), (.056, 1.704, -.098)], .034, .017),
            ([(-.040, 1.800, -.044), (-.014, 1.818, -.070), (.016, 1.796, -.100), (.030, 1.754, -.116), (.026, 1.706, -.114), (.016, 1.664, -.102)], .032, .015),
            # The short side.
            ([(-.044, 1.780, .052), (-.068, 1.782, .044), (-.084, 1.756, .024), (-.088, 1.724, .004)], .024, .0135),
            ([(-.050, 1.798, .014), (-.076, 1.784, -.008), (-.090, 1.746, -.030), (-.086, 1.706, -.046)], .028, .0125),
            ([(-.050, 1.794, -.034), (-.068, 1.776, -.062), (-.074, 1.734, -.084), (-.060, 1.686, -.096)], .028, .0120)):
        d = smin(d, lock(p, points, wide, high), FINE)
    # The parting itself.
    d = smax(d, .0068 - np.sqrt((x + .043 + .05 * np.maximum(-z, 0)) ** 2 + (skull(p, .0110) * .62) ** 2) - .05 * smooth(-.030, -.060, z) - .05 * smooth(1.770, 1.755, y), .004)
    return smax(d, np.where(z > .030, 1.744, line - .002) - y, .004)


def tail_back(p, spots):
    d = None
    for points, wide, high in spots:
        one = lock(p, points, wide, high, .010, .0030, (0, .3, -1))
        d = one if d is None else smin(d, one, FINE)
    return d


def h_ponytail(p):
    """Drawn back tightly and bound high; the tail swings out like a comma."""
    knot = (0, 1.784, -.110)
    d = combed(p, knot, 13, .0052, hair_line(p, front=1.750, side=1.700, nape=1.640))
    d = smin(d, cone(p, (0, 1.780, -.100), (0, 1.794, -.134), .0230, .0165), .007)
    tail = tail_back(p, (([(0, 1.792, -.126), (.004, 1.808, -.164), (.008, 1.774, -.196), (.010, 1.716, -.196), (.002, 1.662, -.182), (-.016, 1.618, -.184)], .034, .027),
                         ([(.008, 1.792, -.126), (.024, 1.796, -.158), (.036, 1.752, -.182), (.034, 1.700, -.180), (.026, 1.660, -.174)], .024, .019),
                         ([(-.008, 1.792, -.126), (-.024, 1.794, -.160), (-.030, 1.744, -.184), (-.028, 1.690, -.180), (-.036, 1.644, -.176)], .024, .019)))
    return smin(d, tail, .004)


def h_low_bun(p):
    """The man bun: clipped sides, the top drawn back tight in broad lanes, a knot like a fist high on the back of the head."""
    x, y, z = p
    c = (.004, 1.812, -.112)
    line = CLIPPED(p, 1.744, 1.752, 1.738)
    lane = np.abs(np.sin(np.arctan2(x, z + .112) * 5 + .5))
    away = np.sqrt(x ** 2 + (z + .112) ** 2)
    # Flat at the hairline and fuller towards the knot: no edge like that of a cap.
    full = smooth(.0, .046, y - line)
    d = skull(p, .0035 + .0150 * full) + .0075 * (1 - lane) ** 2 * smooth(.020, .060, away) * (.35 + .65 * full)
    d = smax(d, line - y, .003)
    wind = np.arctan2(y - c[1], x - c[0])
    knot = ell(p, c, (.038, .034, .033)) + .0085 * (1 - np.abs(np.sin(wind * 1.5 + (z - c[2]) * 55)))
    d = smin(smin(d, cone(p, (0, 1.794, -.080), c, .030, .022), .010), knot, .0025)
    return smin(d, strand(p, [(.016, 1.832, -.126), (.036, 1.842, -.138), (.054, 1.830, -.146)], [.0110, .0100, .0018], [.0080, .0075, .0018], .005), .004)


def h_double_buns(p):
    """Two knots like ears of a bear. He lost a bet and then kept them."""
    q = mirrored(p)
    c = (.054, 1.816, -.040)
    line = hair_line(p, front=1.750, side=1.700, nape=1.640)
    d = combed(q, c, 11, .0050, line)
    wind = np.arctan2(q[2] - c[2], q[0] - c[0])
    knot = ell(q, c, (.034, .032, .034), 0) + .0068 * (1 - np.abs(np.sin(wind * 1.5 + (q[1] - c[1]) * 62)))
    d = smin(d, knot, .0035)
    return smax(d, .0050 - np.sqrt(p[0] ** 2 + (skull(p, .0120) * .7) ** 2), .004)


def h_braided_ponytail(p):
    """Drawn back, then one thick plait down to the shoulder blades."""
    knot = (0, 1.772, -.112)
    d = combed(p, knot, 13, .0052, hair_line(p, front=1.750, side=1.700, nape=1.640))
    d = smin(d, cone(p, (0, 1.772, -.100), (0, 1.780, -.132), .0220, .0170), .007)
    return smin(d, plait(p, [(0, 1.784, -.140), (.002, 1.764, -.168), (.006, 1.706, -.180), (.006, 1.640, -.172), (.000, 1.580, -.162)], .0235), .003)


def h_twin_braids(p):
    """Parted in the middle, two plaits behind the ears."""
    q = mirrored(p)
    line = hair_line(p, front=1.750, side=1.698, nape=1.640)
    root = (.066, 1.672, -.086)
    d = combed(q, root, 9, .0050, line)
    d = smax(d, .0060 - np.sqrt(p[0] ** 2 + (skull(p, .0120) * .7) ** 2), .004)
    return smin(d, plait(q, [root, (.076, 1.638, -.098), (.078, 1.584, -.104), (.074, 1.532, -.110)], .0180, .55), .004)


def h_slick_back(p):
    """Seven broad lanes from the forehead over the crown to the nape, where the ends turn up."""
    x, y, z = p
    line = hair_line(p, front=1.754, side=1.700, nape=1.636)
    d = cap(p, .0100, line)
    q = mirrored(p)
    for points, wide, high in (
            ([(0, 1.752, .070), (0, 1.800, .070), (0, 1.836, .030), (0, 1.836, -.040), (0, 1.794, -.102), (0, 1.726, -.128), (0, 1.668, -.136)], .027, .019),
            ([(.030, 1.752, .062), (.034, 1.796, .060), (.040, 1.824, .022), (.040, 1.818, -.040), (.034, 1.774, -.096), (.026, 1.710, -.118), (.024, 1.660, -.126)], .026, .018),
            ([(.058, 1.750, .040), (.066, 1.782, .034), (.074, 1.794, -.004), (.070, 1.776, -.056), (.056, 1.730, -.096), (.044, 1.676, -.106), (.046, 1.640, -.116)], .025, .016),
            ([(.076, 1.736, .016), (.084, 1.748, .002), (.088, 1.742, -.034), (.080, 1.710, -.072), (.066, 1.666, -.090), (.068, 1.636, -.104)], .022, .013)):
        d = smin(d, lock(q, points, wide, high), FINE)
    return smax(d, np.where(z > -.02, line - .003, 1.626) - y, .004)


def h_cornrows(p):
    """Seven plaits laid on the head; between them the skin shows."""
    x, y, z = p
    line = hair_line(p, front=1.752, side=1.704, nape=1.640)
    # They run from the forehead back and meet low at the back of the head.
    low = y - SKULL[1] + .052
    lane = np.arctan2(x, low) / math.pi * 9
    near = lane - np.round(lane)
    around = np.arctan2(np.sqrt(x ** 2 + low ** 2), z - SKULL[2])
    beads = np.abs(np.sin(around * (13 if LEVEL == 'near' else 9) + np.round(lane) * .9))
    d = skull(p, .0016) - .0120 * np.maximum(0, np.cos(near * math.pi)) * (.66 + .34 * beads) * smooth(.016, .040, np.sqrt(x ** 2 + low ** 2))
    d = smax(d * .80, line - y, .003)
    for side in (-2, -1, 0, 1, 2):
        a = side * .30
        # The ends are short and lie on the neck; the outer ones stop at the back of the head, or they would hang free under the ear.
        ends = [over(math.pi - a, 1.70, .003), over(math.pi - a, 1.92, .006)] + ([(math.sin(a) * .088, 1.640, -.090), (math.sin(a) * .080, 1.612, -.082)] if abs(side) < 2 else [(math.sin(a) * .090, 1.652, -.084)])
        d = smin(d, plait(p, ends, .0100, .66), .003)
    return d


def cornrow_slot(p, n):
    return np.where(skull(unsized(p), .0042) < 0, SLOTS['fade'], SLOTS['hair']).astype(np.int32)


def h_curtains(p):
    """Two wings that fall from the middle and swing out over the cheekbones."""
    x, y, z = p
    line = hair_line(p, front=1.754, side=1.696, nape=1.640)
    d = cap(p, .0120, line)
    for s, more in ((1, 0), (-1, .004)):
        q = (x * s, y, z)
        for points, wide, high in (
                ([(.006, 1.816, .046), (.030, 1.820, .070), (.058, 1.794, .084), (.078, 1.756, .070), (.086, 1.716 - more, .050), (.100, 1.694 - more, .040)], .026, .018),
                ([(.006, 1.830, .010), (.040, 1.832, .030), (.078, 1.796, .038), (.094, 1.752, .026), (.098, 1.712, .014), (.108, 1.690, .004)], .029, .018),
                ([(.006, 1.832, -.030), (.042, 1.826, -.030), (.078, 1.792, -.032), (.096, 1.744, -.036), (.094, 1.698, -.044), (.100, 1.668, -.054)], .030, .017),
                ([(.006, 1.816, -.070), (.036, 1.806, -.086), (.062, 1.766, -.098), (.070, 1.716, -.100), (.060, 1.668, -.098), (.062, 1.640, -.108)], .030, .016)):
            d = smin(d, lock(q, points, wide, high), FINE)
    d = smin(d, lock(p, [(0, 1.800, -.104), (0, 1.756, -.124), (0, 1.700, -.126), (0, 1.650, -.124)], .026, .015), FINE)
    return smax(d, np.where(z > .030, 1.690, np.where(z > -.030, 1.682, 1.628)) - y, .004)


def h_swept_fringe(p):
    """One heavy fringe from the right temple across the forehead; the left eye has to share."""
    x, y, z = p
    line = hair_line(p, front=1.752, side=1.696, nape=1.642)
    d = cap(p, .0130, line)
    for points, wide, high in (
            ([(-.060, 1.800, .020), (-.050, 1.818, .058), (-.014, 1.800, .092), (.030, 1.764, .098), (.064, 1.732, .078), (.090, 1.712, .054)], .032, .021),
            ([(-.050, 1.820, -.010), (-.020, 1.838, .034), (.026, 1.818, .066), (.064, 1.782, .066), (.088, 1.744, .046), (.102, 1.716, .020)], .034, .021),
            ([(-.040, 1.828, -.044), (.004, 1.842, -.020), (.050, 1.822, .004), (.082, 1.782, .004), (.096, 1.738, -.012), (.100, 1.700, -.030)], .034, .019),
            ([(-.070, 1.780, .036), (-.082, 1.764, .046), (-.086, 1.734, .036), (-.088, 1.708, .024)], .020, .013),
            ([(-.060, 1.802, -.030), (-.084, 1.776, -.030), (-.094, 1.738, -.036), (-.092, 1.694, -.044)], .029, .015),
            ([(-.036, 1.812, -.074), (-.056, 1.780, -.096), (-.060, 1.734, -.108), (-.050, 1.686, -.108), (-.050, 1.646, -.110)], .031, .016),
            ([(.020, 1.822, -.070), (.030, 1.788, -.108), (.032, 1.738, -.122), (.022, 1.688, -.120), (.016, 1.646, -.118)], .033, .016),
            ([(.050, 1.808, -.050), (.076, 1.772, -.070), (.084, 1.726, -.080), (.078, 1.680, -.082), (.074, 1.646, -.088)], .029, .015)):
        d = smin(d, lock(p, points, wide, high), FINE)
    return smax(d, np.where(z > .030, 1.700, np.where(z > -.030, 1.682, 1.632)) - y, .004)


def falling(p, rows, line):
    """Long hair brushed back: a thin cap that the strands cover, and the strands themselves, which fall behind the ears."""
    d = cap(p, .0090, line)
    for mirror, points, wide, high in rows:
        for s in ((1, -1) if mirror else (1,)):
            d = smin(d, lock((p[0] * s, p[1], p[2]), points, wide, high), FINE)
    return d


def h_long(p):
    """Straight and heavy, brushed back off the forehead with both hands; it falls behind the ears onto the collar."""
    x, y, z = p
    line = hair_line(p, front=1.754, side=1.706, nape=1.640)
    d = falling(p, (
        (False, [(0, 1.752, .070), (0, 1.806, .072), (.002, 1.842, .022), (.002, 1.838, -.056), (0, 1.776, -.122), (0, 1.668, -.140), (.002, 1.556, -.128)], .034, .024),
        (True, [(.036, 1.752, .060), (.042, 1.800, .058), (.048, 1.830, .010), (.050, 1.812, -.060), (.046, 1.744, -.118), (.044, 1.640, -.132), (.042, 1.546, -.122)], .032, .022),
        (True, [(.062, 1.748, .038), (.074, 1.784, .026), (.084, 1.792, -.020), (.084, 1.756, -.074), (.078, 1.690, -.108), (.074, 1.610, -.110), (.070, 1.540, -.106)], .030, .020),
        (True, [(.078, 1.738, .014), (.090, 1.752, -.012), (.098, 1.728, -.048), (.096, 1.676, -.074), (.090, 1.612, -.082), (.088, 1.556, -.082)], .026, .017)), line)
    return smax(d, np.where(z > -.020, line - .002, np.where(z > -.045, 1.655, 1.50)) - y, .006)


def h_waves(p):
    """Brushed back once, and then it did as it liked: three swells on each side, one lock over the temple, ends that curl outwards."""
    x, y, z = p
    line = hair_line(p, front=1.752, side=1.704, nape=1.640)
    d = falling(p, (
        (False, [(-.010, 1.750, .070), (-.004, 1.814, .082), (.016, 1.856, .030), (-.008, 1.846, -.050), (.014, 1.782, -.130), (-.010, 1.690, -.134), (.014, 1.604, -.152)], .037, .029),
        (False, [(.030, 1.750, .062), (.052, 1.806, .070), (.050, 1.846, .016), (.066, 1.818, -.050), (.052, 1.756, -.112), (.066, 1.676, -.122), (.056, 1.598, -.142)], .035, .027),
        (False, [(-.042, 1.750, .058), (-.060, 1.800, .060), (-.066, 1.832, .010), (-.056, 1.812, -.060), (-.066, 1.740, -.108), (-.050, 1.666, -.126), (-.062, 1.596, -.138)], .034, .026),
        (True, [(.066, 1.746, .034), (.088, 1.780, .026), (.094, 1.790, -.024), (.100, 1.744, -.066), (.086, 1.690, -.094), (.096, 1.630, -.098), (.110, 1.598, -.116)], .030, .022),
        (False, [(.064, 1.772, .040), (.094, 1.772, .044), (.104, 1.736, .026), (.092, 1.704, .014)], .019, .014)), line)
    return smax(d, np.where(z > .0, 1.700, np.where(z > -.035, 1.690, 1.56)) - y, .006)


def h_band(p):
    """A band keeps it off the forehead: in front of it and above it lies one closed, combed dome, behind it everything does as it likes."""
    x, y, z = p
    line = hair_line(p, front=1.754, side=1.700, nape=1.620)
    plane = (y - 1.768) - (z + .016) * .11
    lane = np.arctan2(x, 1.800 - y + .11) * 4.6
    groove = (1 - np.abs(np.sin(lane + .35 * np.sin(z * 30)))) ** 2
    above = smooth(-.004, .034, plane)
    d = skull(p, .0075 + .0150 * above) + .0048 * groove * (.35 + .65 * above)
    d = smax(d, rooted(p, line, .030, .0240, .0010), .003)
    # Under the band it breaks up: uneven locks that fall behind the ears, those in front laid back over them.
    for s, points, wide, high in (
            (1, [(.078, 1.752, .012), (.094, 1.744, -.022), (.101, 1.712, -.052), (.096, 1.664, -.068), (.086, 1.612, -.070), (.094, 1.574, -.078)], .025, .016),
            (-1, [(.078, 1.752, .012), (.094, 1.746, -.022), (.101, 1.716, -.052), (.098, 1.676, -.070), (.090, 1.634, -.074), (.102, 1.604, -.086)], .025, .016),
            (1, [(.070, 1.778, -.056), (.092, 1.740, -.082), (.094, 1.690, -.094), (.084, 1.634, -.096), (.094, 1.590, -.106)], .029, .017),
            (-1, [(.070, 1.778, -.056), (.092, 1.742, -.082), (.094, 1.694, -.094), (.080, 1.628, -.094), (.084, 1.566, -.102)], .029, .017),
            (1, [(.040, 1.782, -.090), (.060, 1.738, -.120), (.062, 1.678, -.124), (.050, 1.612, -.114), (.058, 1.548, -.118)], .031, .018),
            (-1, [(.040, 1.782, -.090), (.060, 1.738, -.120), (.064, 1.686, -.126), (.056, 1.630, -.120), (.070, 1.586, -.130)], .031, .018),
            (1, [(.004, 1.784, -.106), (.008, 1.736, -.134), (.000, 1.672, -.134), (.012, 1.602, -.122), (.004, 1.540, -.124)], .032, .018),
            (1, [(.030, 1.690, -.112), (.030, 1.640, -.112), (.026, 1.586, -.100), (.032, 1.550, -.104)], .028, .014),
            (-1, [(.030, 1.690, -.112), (.030, 1.640, -.112), (.030, 1.580, -.100), (.026, 1.538, -.102)], .028, .014)):
        d = smin(d, lock((x * s, y, z), points, wide, high), FINE)
    return smax(d, np.where(z > -.020, line - .002, 1.50) - y, .005)


def h_curl_fade(p):
    """Curls as big as walnuts on top, nothing below."""
    line = CLIPPED(p, 1.746, 1.748)
    d = smin(smax(skull(p, .0120), 1.742 - p[1], .008), ell(p, (0, 1.796, -.006), (.066, .040, .080)), .014)
    for i, (angle, polar) in enumerate(spread({'near': 24, 'game': 17, 'far': 11}[LEVEL], 1.06)):
        r = {'near': .0250, 'game': .0290, 'far': .0340}[LEVEL] * (1.12, .84, 1.26, .92, 1.02)[i % 5]
        d = smin(d, lump(p, on_skull(angle, polar, .0400 - .0060 * polar - r * .62), r), .0035 if LEVEL == 'near' else .006)
    for turn, r in ((-.86, .0190), (-.50, .0230), (-.16, .0170), (.16, .0235), (.52, .0180), (.88, .0210)):
        d = smin(d, lump(p, over(turn, 1.22, .0060), r if LEVEL == 'near' else r * 1.15), .0035)
    return on_top(p, d, line, 1.5, .006)


def h_dreads(p):
    """Fat ropes that fall from the crown behind the ears onto the collar, no two of the same length; a second row under them hides the neck."""
    x, y, z = p
    line = hair_line(p, front=1.752, side=1.700, nape=1.630)
    d = cap(p, .0120, line)
    thick = {'near': .0125, 'game': .0150, 'far': .0200}[LEVEL]
    # turn, lowest place, distance from the head, where it begins
    rows = [(1.34, 1.612, .020, .24), (1.70, 1.566, .020, .2), (2.02, 1.540, .022, .2), (2.34, 1.566, .020, .2), (2.66, 1.530, .022, .2), (2.98, 1.552, .020, .2), (3.32, 1.528, .022, .2),
            (-1.30, 1.600, .020, .24), (-1.66, 1.574, .020, .2), (-1.98, 1.534, .022, .2), (-2.30, 1.560, .020, .2), (-2.64, 1.542, .022, .2)]
    if LEVEL == 'far':
        rows = rows[::2]
    for i, (turn, low, off, start) in enumerate(rows):
        a, b, c = over(turn * .86, start + .12 * (i % 2), .010), over(turn * .96, .95, .018), over(turn, 1.52, off)
        # The foremost ones are laid back over the ear; below the skull all of them lean in to the neck and turn a little at the end.
        ahead = max(0, c[2] + .040)
        long, sway = c[1] - low, .006 * (-1) ** i
        e = (c[0] * .99 + sway, c[1] - long * .50, c[2] * .95 - ahead * .9)
        f = (c[0] * .90 - sway, low + .018, c[2] * .84 - ahead * 1.0)
        g = (c[0] * .92, low, c[2] * .88 - ahead * 1.0)
        d = smin(d, rope(p, [a, b, c, e, f, g], thick * (1.06, .94, 1.0)[i % 3], .70), .0026)
    # Laid back from the temples: they end over the ear, lying on the others.
    for side, turn in ((1, .98), (-1, 1.02)):
        d = smin(d, rope(p, [over(side * turn * .7, .34, .012), over(side * turn, .80, .019), over(side * (turn + .42), 1.16, .022), over(side * (turn + .92), 1.52, .022)], thick, .72), .0026)
    if LEVEL != 'far':
        for turn, low in ((2.16, 1.572), (-2.14, 1.566), (2.84, 1.560), (-2.86, 1.572)):
            c = over(turn, 1.72, .004)
            d = smin(d, rope(p, [c, (c[0] * .92, (c[1] + low) / 2, c[2] * .86), (c[0] * .86, low, c[2] * .76)], thick * .96, .72), .0026)
    for turn, polar in ((.25, .10), (-.7, .45), (2.6, .55)):
        d = smin(d, rope(p, [over(turn, polar, .012), over(turn + .25, polar + .36, .019), over(turn + .30, polar + .74, .019)], thick), .003)
    return smax(d, np.where(z > .040, 1.728, np.where(z > -.020, line - .004, 1.48)) - y, .004)


def h_short_locs(p):
    """Short fat locs that stand up from the crown and topple over in all directions, like a palm in a pot."""
    line = hair_line(p, front=1.750, side=1.704, nape=1.646)
    d = cap(p, .0100, line)
    count, thick = {'near': (24, .0118), 'game': (18, .0138), 'far': (11, .0190)}[LEVEL]
    for i, (angle, polar) in enumerate(spread(count, 1.18)):
        turn, size = math.pi / 2 - angle, (1.0, 1.10, .92)[i % 3]
        long, up = .42 - .10 * polar, .030 * (1.15 - .45 * polar)
        points = [over(turn, polar, .004), over(turn + .06 * (-1) ** i, polar + long * .35, up + .006), over(turn + .14 * (-1) ** i, polar + long, up * .9 + .004), over(turn + .20 * (-1) ** i, polar + long * 1.5, .014)]
        d = smin(d, rope(p, points, thick * size, .72), .0024)
    return smax(d, np.where(p[2] > .03, 1.726, np.where(p[2] > -.03, 1.694, 1.640)) - p[1], .004)


def h_rope_twists(p):
    """Twisted ropes laid from the crown outwards, each turned like a screw."""
    line = hair_line(p, front=1.750, side=1.700, nape=1.642)
    d = cap(p, .0100, line)
    count, thick = {'near': (15, .0140), 'game': (13, .0150), 'far': (9, .0210)}[LEVEL]
    for i in range(count):
        turn = (i + .5) / count * 2 * math.pi - math.pi
        end = 1.30 + .42 * smooth(.9, 2.2, abs(turn))
        points = [over(turn + .30, .16 + .16 * (i % 2), .012), over(turn + .16, .55, .021), over(turn, .95, .022), over(turn - .06, float(end), .014)]
        d = smin(d, plait(p, points, thick, .74, .0026) if LEVEL == 'near' else rope(p, points, thick), .0026)
    return smax(d, np.where(p[2] > .03, 1.726, np.where(p[2] > -.03, 1.690, 1.636)) - p[1], .004)


def hair_tie(p):
    """Where a tail begins: on the ponytail and on the plait."""
    return cone(p, (0, 1.787, -.117), (0, 1.791, -.129), .0235, .0225)


def braid_ties(p):
    return cone(mirrored(p), (.0745, 1.534, -.1095), (.0742, 1.525, -.1105), .0135, .0135)


keeper_face, veteran_face, model_face = face_of('keeper'), face_of('veteran'), face_of('model')


def on_skin(skin, area, thick, k):
    """A mass that lies on the face: `thick` high, with a fat round edge that runs into the skin where `area` ends."""
    return smax(smax(skin - thick, area, k), -(skin + .006), .001)


def round_mouth(x, y, lip):
    """Distance from the edge of the beard round the mouth, positive outside: one clean ellipse (BEARD_HOLE in face-features.ts)."""
    far = np.sqrt((x / .0375) ** 2 + ((y - lip + .0026) / .0112) ** 2)
    return np.sqrt(x ** 2 + (y - lip + .0026) ** 2) * (1 - 1 / np.maximum(far, .05))


def b_drop(p):
    """The full beard, carved on the goalkeeper: one mass from the sideburn over the jaw into a point like the bow of a ship. It grows out of the skin everywhere, also under the jaw."""
    q = mirrored(p)
    x, y, z = q
    lip = FACES['keeper']['mouth']['y']
    area = chain(q, [(.0760, 1.712, -.006), (.0720, 1.664, .006), (.0630, 1.616, .026), (.0420, 1.578, .054), (0, 1.560, .070)], [.0070, .0130, .0230, .0310, .0370], .014)
    away = np.where(z > .03, round_mouth(x, y, lip), .03)
    thick = .0032 + smooth(.0, .022, away) * (.0052 * smooth(1.700, 1.630, y) + .0100 * smooth(1.624, 1.566, y) * smooth(.0, .060, z))
    d = on_skin(keeper_face(p), area, thick, .007)
    # The bow: a soft ridge that runs out of the chin and hangs a little in front of the throat.
    d = smin(d, strand(q, [(0, 1.592, .060), (0, 1.560, .066), (0, 1.522, .066)], [.0440, .0340, .0060], [.0250, .0220, .0050], .012, (0, .3, 1)), .026)
    d = smin(d, strand(q, [(.032, 1.594, .050), (.034, 1.566, .056), (.024, 1.540, .060)], [.0270, .0230, .0050], [.0190, .0170, .0045], .010, (.6, .2, .8)), .022)
    d = np.maximum(d, np.where(z > .03, keeper_face(p) - .0032 - .0290 * smooth(.0, .022, away), -1))
    d = smax(d, np.where(z > .03, -round_mouth(x, y, lip), -1), .0022)
    # Under the jaw it ends where the throat begins.
    return smax(d, np.where(y < 1.580, .026 + (1.580 - y) * .70 - z, -1), .010)


def b_tache_keeper(p):
    """Two carved wings that hang over the mouth like a curtain: what he says gets lost in them."""
    q = mirrored(p)
    x, y, z = q
    lip, f = FACES['keeper']['mouth']['y'], (x, y, np.zeros_like(z))
    line = [(.002, lip + .0125, 0), (.0200, lip + .0095, 0), (.0390, lip - .0020, 0), (.0560, lip - .0160, 0), (.0660, lip - .0125, 0)]
    area = chain(f, line, [.0090, .0135, .0120, .0070, .0015], .008)
    # The ridge runs along its middle line, the upper plane catches the light.
    ridge = .0150 - .0045 * smooth(.02, .06, x) - .55 * np.abs(y - np.interp(x, [q[0] for q in line], [q[1] + .002 for q in line]).astype(np.float32))
    d = smax(on_skin(keeper_face(p), area, np.maximum(ridge, .0035), .004), .030 - z, .004)
    # It lies on the lip, not on the nose above it.
    d = smax(d, z - .1060 + 9 * x * x, .005)
    # Under the nose it is filled: no light between lip and moustache.
    return smin(d, smax(ell(q, (0, lip + .0190, .084), (.0170, .0130, .0250)), keeper_face(p) - .0185, .002), .004)


def b_short(p):
    """The beard of the veteran: one closed mass from the sideburn over the jaw to the chin, cut square with a clear lower plane."""
    q = mirrored(p)
    x, y, z = q
    lip = FACES['veteran']['mouth']['y']
    area = chain(q, [(.0830, 1.716, -.008), (.0770, 1.672, .004), (.0620, 1.622, .026), (.0380, 1.592, .058), (0, 1.582, .076)], [.0070, .0125, .0215, .0280, .0340], .012)
    away = np.where(z > .03, round_mouth(x, y, lip), 1)
    thick = .0030 + (.0034 * smooth(1.716, 1.660, y) + .0080 * smooth(1.650, 1.590, y) * smooth(-.010, .050, z)) * smooth(.0, .020, away)
    d = smax(on_skin(veteran_face(p), area, thick, .006), -away, .0022)
    # Beside the mouth it stays below the moustache, or it would look out behind it when he laughs.
    aside = np.maximum(x - .040, 0)
    d = smax(d, y - (lip - .0010 + 1.2 * aside + 30 * aside ** 2) - .08 * smooth(.050, .030, z), .005)
    # Under the jaw it ends where the throat begins: on a long neck it would lie there as a patch of its own.
    low = FACES['veteran']['rows'][0][0]
    d = smax(d, np.where(y < low + .018, .022 + (low + .018 - y) * 1.1 - z, -1), .008)
    # Chin and jaw are cut by planes.
    d = smax(d, (x * .62 + (z - .104) * .78 - (y - 1.585) * .05) - .0090, .0035)
    return d


def b_tache_veteran(p):
    """Full, brushed down and out, and it ends a little beyond the corners of the mouth."""
    q = mirrored(p)
    x, y, z = q
    lip, f = FACES['veteran']['mouth']['y'], (x, y, np.zeros_like(z))
    line = [(.001, lip + .0140, 0), (.0160, lip + .0120, 0), (.0330, lip + .0010, 0), (.0430, lip - .0080, 0)]
    area = chain(f, line, [.0070, .0095, .0074, .0016], .006)
    ridge = .0120 - .0030 * smooth(.01, .04, x) - .50 * np.abs(y - np.interp(x, [q[0] for q in line], [q[1] + .001 for q in line]).astype(np.float32))
    d = smax(smax(on_skin(veteran_face(p), area, np.maximum(ridge, .0030), .003), .030 - z, .004), z - .1040 + 9 * x * x, .004)
    return smin(d, smax(ell(q, (0, lip + .0195, .084), (.0160, .0125, .0250)), veteran_face(p) - .0165, .002), .004)


def b_goatee(p):
    """Chin and nothing else: a flat patch that hangs on the lower lip, widens over the chin and runs out into the skin all round; the game paints its soft edge."""
    q = mirrored(p)
    x, y, z = q
    lip, low = FACES['model']['mouth']['y'], FACES['model']['rows'][0][0]
    flat_q, away = (x, y, np.zeros_like(z)), round_mouth(x, y, lip)
    area = chain(flat_q, [(0, lip - .009, 0), (0, lip - .019, 0), (0, low + .020, 0), (0, low - .002, 0)], [.0115, .0150, .0190, .0165], .012)
    thick = .0004 + (.0026 * smooth(.0, .010, away) + .0012 * np.exp(-((y - low - .010) / .014) ** 2)) * smooth(.000, -.0130, area)
    d = on_skin(model_face(p), area, thick, .0015)
    # The crease between lip and chin is filled up; left open it would read as a second mouth.
    d = smin(d, smax(strand(q, [(0, lip - .010, .082), (0, low + .024, .081), (0, low + .010, .074)], [.0095, .0130, .0110], [.0050, .0066, .0050], .004), model_face(p) - .0042, .003), .008)
    d = smax(d, -away, .0018)
    # Under the chin it runs back a finger's breadth and ends in the skin.
    return smax(d, .058 + 1.6 * np.maximum(low - y, 0) - z, .006)


def b_tache_curl(p):
    """Waxed: it sweeps out from under the nose, and the ends look up."""
    q = mirrored(p)
    x, y, z = q
    lip, f = FACES['model']['mouth']['y'], (x, y, np.zeros_like(z))
    line = [(.001, lip + .0138, 0), (.0170, lip + .0128, 0), (.0320, lip + .0052, 0), (.0450, lip + .0050, 0), (.0530, lip + .0120, 0), (.0530, lip + .0200, 0)]
    area = chain(f, line, [.0062, .0084, .0076, .0054, .0034, .0012], .005)
    d = smax(smax(on_skin(model_face(p), area, .0105 - .0035 * smooth(.02, .05, x), .003), .030 - z, .004), z - .1060 + 9 * x * x, .004)
    return smin(d, smax(ell(q, (0, lip + .0190, .084), (.0150, .0115, .0250)), model_face(p) - .0135, .002), .004)


def b_tache_trim(p):
    """The moustache of every day: short and trimmed, it reaches a little round the corners of the mouth and lies flat on the lip."""
    q = mirrored(p)
    x, y, z = q
    lip, f = FACES['model']['mouth']['y'], (x, y, np.zeros_like(z))
    line = [(0, lip + .0128, 0), (.0150, lip + .0120, 0), (.0290, lip + .0068, 0), (.0375, lip - .0006, 0)]
    area = chain(f, line, [.0054, .0060, .0050, .0028], .006)
    d = smax(on_skin(model_face(p), area, .0070 - .0022 * smooth(.008, .030, x), .0045), .030 - z, .004)
    return smin(d, smax(ell(q, (0, lip + .0165, .084), (.0130, .0070, .0240)), model_face(p) - .0078, .003), .005)


# ---------------------------------------------------------------- what is worn on the head
def headband(p):
    """A fat band of towel with a knot at the back."""
    x, y, z = p
    plane = (y - 1.752) + (z + .016) * -.08
    # The game lays it on skin and hair (bandWarp in head-fit.ts); here it only has its section: 12 mm thick, 24 mm high.
    return smax(np.abs(skull(p, .0045)) - .0060, np.abs(plane) - .0118, .0045)


def hair_band(p):
    plane = (p[1] - 1.768) + (p[2] + .016) * -.11
    return smax(np.abs(skull(p, .0045)) - .0056, np.abs(plane) - .0090, .0035)


def scrum_cap(p):
    """A padded cap: fat cushions in clear rows that run on over the sides down to the jaw, with an opening for each ear."""
    x, y, z = q = mirrored(p)
    around = np.arctan2(y - SKULL[1], z - SKULL[2])
    lanes, rows = np.abs(np.sin(np.arctan2(x, .100) * 5.2 + math.pi / 2)), np.abs(np.sin(around * 3.5 + .5))
    seam = np.where(y > 1.716, np.minimum(lanes, rows), np.abs(np.sin((z + .006) * 62 + math.pi / 2)))
    # Below its widest place the cap hangs straight down instead of following the skull inwards.
    shell = np.where(y > SKULL[1], skull(p, .0170), (np.sqrt((x / (SKULL_R[0] + .0170)) ** 2 + ((z - SKULL[2]) / (SKULL_R[2] + .0170)) ** 2) - 1) * (SKULL_R[0] + .0170))
    d = shell + .0068 * (1 - smooth(0, .34, seam))
    edge = np.where(z > .030, 1.750, np.where(z > -.050, np.maximum(1.642, 1.642 + (z - .006) * 4.4), 1.648))
    d = smax(d, edge - y, .007)
    # The ear looks out of a clean oval.
    hole = (np.sqrt(((y - 1.680) / .0215) ** 2 + ((z + .012) / .0165) ** 2) - 1) * .0165
    d = smax(d, -np.maximum(hole, .060 - x), .0045)
    # Hollow, so that it lies on the head like a shell.
    return smax(d, -np.where(y > SKULL[1], skull(p, .0015), shell + .0135), .002)


def cap_strap(p):
    """Under the jaw, on the face of `model`; the game carries it to every other one."""
    x, y, z = mirrored(p)
    low = FACES['model']['rows'][0][0]
    way = np.abs(z - .016 - (1.64 - y) * .32) * .95
    return smax(smax(np.abs(model_face(p) - .0006) - .0026, way - .0078, .0015), y - 1.668, .002)


def goggles(p):
    """A frame without glass: the eyes stay in the game."""
    q = mirrored(p)
    x, y, z = q
    u, w = np.abs(x - .0362) / .0235, np.abs(y - 1.6800) / .0178
    rim = ((u ** 3.2 + w ** 3.2) ** (1 / 3.2) - 1) * .0178
    sheet = z - (.0925 - 5.2 * np.maximum(x - .018, 0) ** 2)
    d = smax(np.abs(rim) - .0032, np.abs(sheet) - .0050, .0030)
    # The bridge: as strong as the rims, so that both lenses are one pair of glasses.
    d = smin(d, cone(q, (0, 1.6900, .1030), (.0165, 1.6880, .0940), .0048, .0046, 1, 1), .005)
    d = smin(d, cone(q, (.0600, 1.6830, .0830), (.0840, 1.6900, .0300), .0052, .0044, .55, 1), .004)
    strap = smax(np.abs(skull(p, .0085)) - .0026, np.abs(y - 1.694) - .0078, .0025)
    return smin(d, smax(strap, z - .034, .004), .003)


SHORT, MIDDLE, LONG = (.118, 1.600, 1.900, -.150, .135), (.150, 1.590, 1.930, -.180, .150), (.165, 1.470, 1.930, -.230, .135)
WIDE = (.200, 1.590, 1.960, -.225, .165)
# The order is that of the catalogue in the game (PLAYER_HAIR_STYLES without the bald head and `buzz`, which the game paints on the skin); `mane` is an extra one.
HAIR = {
    'crop': (h_crop, SHORT, 2000, 660, one('hair')),
    'afro': (h_afro, (.155, 1.590, 1.920, -.190, .135), 2500, 800, one('hair')),
    'quiff': (h_quiff, MIDDLE, 1900, 640, one('hair')),
    'bun': (h_bun, (.125, 1.600, 1.915, -.150, .135), 1660, 690, one('hair')),
    'mohawk': (h_mohawk, (.060, 1.630, 1.930, -.180, .150), 1200, 460, one('hair')),
    'curls': (h_curls, WIDE, 2240, 1000 if LEVEL == 'far' else 940, one('hair')),
    'side-part': (h_side_part, MIDDLE, 1800, 640, one('hair')),
    'ponytail': (h_ponytail, LONG, 2100, 760, one('hair')),
    'flat-top': (h_flat_top, SHORT, 1700, 560, one('hair')),
    'dreads': (h_dreads, LONG, 2700, 950, one('hair')),
    'spikes': (h_spikes, WIDE, 2700, 880, one('hair')),
    'long': (h_long, LONG, 2300, 800, one('hair')),
    'slick-back': (h_slick_back, MIDDLE, 1900, 660, one('hair')),
    'cornrows': (h_cornrows, MIDDLE, 2500, 860, cornrow_slot),
    'curtains': (h_curtains, MIDDLE, 2200, 760, one('hair')),
    'band': (h_band, LONG, 2300, 800, one('hair')),
    'curl-fade': (h_curl_fade, MIDDLE, 1900, 700, one('hair')),
    'undercut': (h_undercut, (.175, 1.600, 1.935, -.205, .135), 2300, 780, one('hair')),
    'short-locs': (h_short_locs, MIDDLE, 2500, 880, one('hair')),
    'twin-braids': (h_twin_braids, LONG, 2300, 800, one('hair')),
    'low-bun': (h_low_bun, LONG, 1800, 640, one('hair')),
    'waves': (h_waves, LONG, 2500, 860, one('hair')),
    'textured-crop': (h_textured_crop, MIDDLE, 2200, 760, one('hair')),
    'rope-twists': (h_rope_twists, MIDDLE, 2600, 860, one('hair')),
    'swept-fringe': (h_swept_fringe, MIDDLE, 2100, 740, one('hair')),
    'double-buns': (h_double_buns, MIDDLE, 1900, 680, one('hair')),
    'braided-ponytail': (h_braided_ponytail, LONG, 2200, 800, one('hair')),
    'mane': (h_mane, (.185, 1.600, 1.910, -.215, .135), 2000, 640, one('hair')),
}
# Styles that are not the same left and right.
LOPSIDED = {'armband', 'spikes-hook', 'face-captain', 'mane', 'spikes', 'curls', 'undercut', 'bun', 'crop', 'textured-crop', 'afro', 'quiff', 'side-part', 'ponytail', 'dreads', 'cornrows', 'curtains', 'waves', 'band', 'curl-fade', 'short-locs', 'rope-twists', 'swept-fringe', 'braided-ponytail', 'low-bun'}
# The beards, in their own faces: name, volume, face, bounds, voxel, triangles near and further away.
BEARDS = [
    ('beard-full', b_drop, 'keeper', (.100, 1.480, 1.710, -.020, .130), .0021, 1500, 500),
    ('beard-short', b_short, 'veteran', (.095, 1.540, 1.725, -.030, .130), .0019, 1400, 460),
    ('goatee', b_goatee, 'model', (.050, 1.520, 1.620, .020, .130), .0013, 900, 300),
    ('tache-full', b_tache_keeper, 'keeper', (.075, 1.565, 1.645, .020, .135), .0018, 680, 260),
    ('tache-short', b_tache_veteran, 'veteran', (.055, 1.580, 1.640, .020, .130), .0016, 660, 190),
    ('tache-curl', b_tache_curl, 'model', (.065, 1.595, 1.645, .020, .130), .0015, 680, 250),
    ('tache-trim', b_tache_trim, 'model', (.045, 1.595, 1.645, .020, .130), .0012, 520, 190),
]
WORN = [
    ('headband', headband, (.110, 1.725, 1.785, -.140, .110), .0018, 440, 170, one('trim')),
    ('protective-cap', scrum_cap, (.125, 1.620, 1.850, -.145, .115), .0020, 1500, 540, one('gear')),
    ('cap-strap', cap_strap, (.100, 1.540, 1.680, -.030, .120), .0016, 320, 110, one('gear')),
    ('goggles', goggles, (.105, 1.655, 1.712, -.130, .115), .0016, 960, 300 if LEVEL != 'far' else 340, one('gear')),
    ('hair-band', hair_band, (.112, 1.740, 1.825, -.140, .115), .0016, 400, 150, one('trim')),
    ('hair-tie', hair_tie, (.030, 1.755, 1.825, -.145, -.100), .0016, 200, 70, one('trim')),
    ('braid-ties', braid_ties, (.095, 1.505, 1.555, -.135, -.085), .0016, 240, 80, one('trim')),
    ('spikes-hook', spikes_hook, (.095, 1.800, 1.945, -.075, -.010), .0016, 200, 70, one('hair')),
]
