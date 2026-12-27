// Plays an AI match with the real loop pieces, counts level switches, programs, cells; then restarts matches in the same page.
import { chromium } from '@playwright/test';
const base = process.env.SCENE_URL ?? 'http://127.0.0.1:4200';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const run = async (scale, viewport, mobile = false) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage(), log = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => log.push('page error ' + e.message));
  const ready = async () => page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90_000 });
  await page.goto(`${base}/play`); await ready();
  const result = await page.evaluate(() => {
    const host = window.ng.getComponent(document.querySelector('app-match'));
    host.loop = () => {}; cancelAnimationFrame(host.raf);
    const { renderer, arcade } = host;
    renderer.adaptQuality = () => {};
    const empty = { ...arcade.previousInput };
    for (const key of Object.keys(empty)) empty[key] = typeof empty[key] === 'number' ? 0 : false;
    arcade.controllerMode = 'auto';
    const last = new Map(), when = new Map(), out = { modelled: [...renderer.models.values()].some((m) => m.finishPose), quality: renderer.quality, ratio: renderer.pixelRatio, programs0: renderer.renderer.info.programs.length, switches: 0, fast: 0, seen: {}, min: 1e9, max: 0 };
    let frame = 0;
    const draw = (previous, current) => {
      renderer.render(arcade, { previous, current, alpha: 1, deltaSeconds: 1 / 60 }); frame++;
      for (const [id, m] of renderer.models) {
        if (!m.mesh.visible) continue;
        out.seen[m.detail] = (out.seen[m.detail] ?? 0) + 1;
        const px = m.recipe.height / renderer.camera.position.distanceTo(m.mesh.position.clone().setY(1)) / (2 * Math.tan(renderer.camera.fov * Math.PI / 360)) * renderer.height * renderer.pixelRatio;
        out.min = Math.min(out.min, px); out.max = Math.max(out.max, px);
        if (last.has(id) && last.get(id) !== m.detail) { out.switches++; if (frame - (when.get(id) ?? -99) < 18) out.fast++; when.set(id, frame); }
        last.set(id, m.detail);
      }
    };
    let p = arcade.renderState();
    for (let i = 0; i < 1800; i++) { arcade.step(1 / 60, empty); const c = arcade.renderState(); draw(p, c); p = c; }
    for (const q of ['balanced', 'low', 'high', 'balanced', 'high']) { renderer.setQuality(q); for (let i = 0; i < 5; i++) draw(p, p); out['programs_' + q] = renderer.renderer.info.programs.length; }
    const d = renderer.diagnostics();
    return { ...out, frames: frame, models: renderer.models.size, cells: d.printCells, gl: renderer.renderer.getContext().getError() };
  });
  const cells = [];
  for (let i = 0; i < 3; i++) {
    await page.goto(`${base}/`).catch(() => {});
    await page.goto(`${base}/play`); await ready();
    cells.push(await page.evaluate(() => JSON.parse(document.querySelector('canvas[aria-label="Live football pitch"]').dataset['graphics']).printCells));
  }
  // Same page, no reload: leave the match and come back, so the module keeps its atlas.
  const inside = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { history.pushState({}, '', '/players'); dispatchEvent(new PopStateEvent('popstate')); });
    await page.waitForFunction(() => !document.querySelector('app-match'), undefined, { timeout: 30_000 });
    await page.evaluate(() => { history.pushState({}, '', '/play'); dispatchEvent(new PopStateEvent('popstate')); });
    await ready();
    inside.push(await page.evaluate(() => { const g = JSON.parse(document.querySelector('canvas[aria-label="Live football pitch"]').dataset['graphics']); return g.printCells; }));
  }
  console.log(JSON.stringify({ scale, viewport, mobile, result, cells, inside, log: [...new Set(log)] }, null, 1));
  await context.close();
};
const which = process.argv[2];
if (which === '1') await run(1, { width: 1600, height: 900 });
if (which === '2') await run(2, { width: 1600, height: 900 });
if (which === 'm') await run(3, { width: 844, height: 390 }, true);
await browser.close();
