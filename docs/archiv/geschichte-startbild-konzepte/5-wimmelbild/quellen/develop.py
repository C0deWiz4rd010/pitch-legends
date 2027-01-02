# From light to picture: sky, haze over the far sea, bloom, tone, a touch of miniature blur. Needs `raw`, SIZE, HORIZON, VIEW.
def read(path):
    """Blender writes every pass as a picture of its own into the file."""
    inp, found, k = oiio.ImageInput.open(path), {}, 0
    while inp.seek_subimage(k, 0):
        sp = inp.spec()
        px = np.asarray(inp.read_image(k, 0, 0, sp.nchannels, oiio.FLOAT)).reshape(sp.height, sp.width, sp.nchannels).astype(np.float32)
        for i, n in enumerate(sp.channelnames):
            found['.'.join(n.split('.')[-2:])] = px[..., i]
        k += 1
    inp.close()
    return np.stack([found['Combined.' + c] for c in 'RGBA'], -1), next(v for n, v in found.items() if 'Depth' in n)


def soft(img, sigma):
    """Blur by way of a small copy; fine for glow."""
    k = max(1, int(sigma / 2))
    h, w = img.shape[:2]
    small = img[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k, -1).mean((1, 3))
    r = np.arange(-6, 7)
    g = np.exp(-(r / (sigma / k)) ** 2 / 2)
    g /= g.sum()
    for axis in (0, 1):
        pad = [(6, 6) if a == axis else (0, 0) for a in range(3)]
        q = np.pad(small, pad, mode='edge')
        small = sum(g[i] * np.take(q, np.arange(small.shape[axis]) + i, axis) for i in range(13))
    y, x = np.clip((np.arange(h) + .5) / k - .5, 0, small.shape[0] - 1.001), np.clip((np.arange(w) + .5) / k - .5, 0, small.shape[1] - 1.001)
    iy, ix = y.astype(int), x.astype(int)
    fy, fx = (y - iy)[:, None, None].astype(np.float32), (x - ix)[None, :, None].astype(np.float32)
    iy1, ix1 = np.minimum(iy + 1, small.shape[0] - 1), np.minimum(ix + 1, small.shape[1] - 1)
    return (small[iy][:, ix] * (1 - fx) + small[iy][:, ix1] * fx) * (1 - fy) + (small[iy1][:, ix] * (1 - fx) + small[iy1][:, ix1] * fx) * fy


def develop(raw, out):
    px, z = read(raw)
    h, w = px.shape[:2]
    rgb, a = px[..., :3], np.clip(px[..., 3:4], 0, 1)
    v, u = (np.arange(h) / h)[:, None], (np.arange(w) / w)[None]
    col = lambda t: np.array(srgb(t), np.float32)
    HZ = HORIZON or .40
    if HZ:
        t = np.clip(v / HZ, 0, 1)[..., None] * np.ones((1, w, 1))
        sky = col('#a9bfca') * (1 - t) ** 1.5 + col('#f2bd8c') * (1 - (1 - t) ** 1.5)
        glow = np.exp(-((u - .20) / .30) ** 2 - ((v - HZ) / (.07 if HORIZON else .16)) ** 2)[..., None]
        sky = sky + glow * col('#ffb35e') * .95
        rgb = rgb + (1 - a) * sky
        far = np.clip((z - (330 if VIEW == 'haupt' else 120 if VIEW == 'nah' else 440)) / 260, 0, 1)[..., None] * a
        haze = col('#f0c49a') * (.62 + .6 * np.exp(-((u - .20) / .34) ** 2))[..., None]
        k = far ** 1.15 * .5
        rgb = rgb * (1 - k) + haze * k
    lum = rgb.max(2, keepdims=True)
    hot = rgb * np.clip((lum - 1.1) / 1.2, 0, 1)
    hot = np.minimum(hot, 7)
    s_ = w / 1920
    rgb = rgb + soft(hot, 5 * s_ + 1) * .16 + soft(hot, 22 * s_ + 1) * .12
    rgb = np.maximum(rgb * .98, 0)
    # a film curve that keeps the colours of toys
    x = rgb
    f = lambda q: (q * (2.35 * q + .06)) / (q * (2.25 * q + .62) + .12)
    each = f(x)
    L = np.maximum((x * [.2126, .7152, .0722]).sum(2, keepdims=True), 1e-5)
    hue = x / L * f(L)
    y_ = np.clip(.62 * each + .38 * np.clip(hue, 0, 1), 0, 1)
    g_ = (y_ * [.2126, .7152, .0722]).sum(2, keepdims=True)
    y_ = np.clip(g_ + (y_ - g_) * 1.10, 0, 1)
    dark = np.clip(1 - g_ / .22, 0, 1)
    y_ = np.clip(y_ * (1 - dark * np.array([.16, .07, -.10], np.float32)), 0, 1)          # shadows turn to the blue of the evening
    y_ = np.clip(y_, 1e-6, 1) ** 1.07
    vig = 1 - .20 * np.clip(np.hypot((u - .5) / .72, (v - .5) / .72) - .55, 0, 1)[..., None] ** 1.4
    y_ = np.where(y_ <= .0031308, y_ * 12.92, 1.055 * np.maximum(y_, 1e-6) ** (1 / 2.4) - .055) * vig
    o = oiio.ImageOutput.create(out)
    o.open(out, oiio.ImageSpec(w, h, 3, oiio.UINT8))
    o.write_image((np.clip(y_, 0, 1) * 255 + .5).astype(np.uint8))
    o.close()


develop(raw, os.path.abspath(OUT))
print('DEVELOPED')
