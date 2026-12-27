// Levels of the 22 on the pitch only, by phase; every quick change with its sizes; footballer programs over profile changes.
import { chromium } from '@playwright/test';
const [scale = '1', preset = '', zoom = ''] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: +scale });
await page.goto(`http://127.0.0.1:4200/play`);
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90_000 });
const result = await page.evaluate(([preset, zoom]) => {
  const host = window.ng.getComponent(document.querySelector('app-match'));
  host.loop = () => {}; cancelAnimationFrame(host.raf);
  const { renderer, arcade } = host;
  renderer.integratedAuto = true; renderer.setQuality('balanced'); renderer.adaptQuality = () => {};
  const camera0 = { ...arcade.config.camera };
  if (preset) arcade.config.camera.preset = preset;
  if (zoom) arcade.config.camera.zoom = +zoom;
  const empty = { ...arcade.previousInput };
  for (const key of Object.keys(empty)) empty[key] = typeof empty[key] === 'number' ? 0 : false;
  arcade.controllerMode = 'auto';
  const programs = () => renderer.renderer.info.programs.filter((p) => String(p.cacheKey).includes('footballer')).length;
  const out = { camera0, camera: { ...arcade.config.camera }, footballerPrograms: [programs()], phases: {}, oldMetric: {}, switches: 0, ratio: renderer.pixelRatio, quick: [], sizes: [] };
  const last = new Map(), when = new Map(), oldLevel = new Map(); let frame = 0;
  const sizeOf = (m) => m.recipe.height / renderer.camera.position.distanceTo(m.mesh.position.clone().setY(1)) / (2 * Math.tan(renderer.camera.fov * Math.PI / 360)) * renderer.height * renderer.pixelRatio;
  const px = new Map();
  const draw = (previous, current) => {
    renderer.render(arcade, { previous, current, alpha: 1, deltaSeconds: 1 / 60 }); frame++;
    const phase = arcade.rule.phase, row = out.phases[phase] ??= {}, old = out.oldMetric[phase] ??= {};
    for (const player of current.players) {
      const m = renderer.models.get(player.id);
      if (!player.active || !m?.mesh.visible) continue;
      row[m.detail] = (row[m.detail] ?? 0) + 1;
      const size = sizeOf(m); out.sizes.push(size);
      const feet = m.mesh.position.clone().project(renderer.camera), head = m.mesh.position.clone().setY(m.recipe.height).project(renderer.camera), h = Math.abs(head.y - feet.y) * renderer.height / 2, was = oldLevel.get(player.id) ?? 'medium';
      const lvl = h >= (was === 'near' ? 150 : 175) ? 'near' : h >= (was === 'far' ? 44 : 38) ? 'medium' : 'far';
      if (oldLevel.has(player.id) && oldLevel.get(player.id) !== lvl) out.oldSwitches = (out.oldSwitches ?? 0) + 1; oldLevel.set(player.id, lvl); old[lvl] = (old[lvl] ?? 0) + 1;
      if (last.has(player.id) && last.get(player.id) !== m.detail) {
        out.switches++;
        if (frame - (when.get(player.id) ?? -99) < 18) out.quick.push(`${phase} f${frame} +${frame - when.get(player.id)} ${last.get(player.id)}>${m.detail} ${px.get(player.id).toFixed(0)}>${size.toFixed(0)}`);
        when.set(player.id, frame);
      }
      last.set(player.id, m.detail); px.set(player.id, size);
    }
  };
  let p = arcade.renderState();
  for (let i = 0; i < 3600; i++) { arcade.step(1 / 60, empty); const c = arcade.renderState(); draw(p, c); p = c; }
  for (const q of ['balanced', 'low', 'high']) { renderer.setQuality(q); for (let i = 0; i < 5; i++) draw(p, p); out.footballerPrograms.push(programs()); }
  out.sizes.sort((a, b) => a - b); const at = (s) => Math.round(out.sizes[Math.floor((out.sizes.length - 1) * s)]);
  out.sizes = { min: at(0), p5: at(.05), p25: at(.25), median: at(.5), p75: at(.75), p95: at(.95), max: at(1) };
  return out;
}, [preset, zoom]);
console.log(JSON.stringify(result, null, 1));
await browser.close();

