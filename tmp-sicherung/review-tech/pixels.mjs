// How tall the figures are on the screen, by camera: the projected height (rule before step O) and the true height.
import { chromium } from '@playwright/test';
const dsf = Number(process.argv[2] ?? 1);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: dsf });
page.on('pageerror', (error) => console.error('page error:', error.message));
await page.goto('http://127.0.0.1:4241/play');
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90_000 });
const rows = await page.evaluate(() => {
  const host = window.ng.getComponent(document.querySelector('app-match'));
  host.loop = () => {}; cancelAnimationFrame(host.raf);
  const { renderer, arcade } = host;
  renderer.setQuality('high'); renderer.adaptQuality = () => {};
  arcade.controllerMode = 'auto';
  const V = renderer.camera.position.constructor, out = [];
  let previous = arcade.renderState(), current = previous;
  const idle = { ...arcade.previousInput };
  const step = (n) => { for (let i = 0; i < n; i++) { previous = arcade.renderState(); arcade.step(1 / 60, idle); current = arcade.renderState(); if (i % 6 === 0) renderer.render(arcade, { previous, current, alpha: 1, deltaSeconds: 1 / 20 }); } };
  step(700);
  for (const preset of ['arcade', 'broadcast', 'tactic', 'tactical', 'player', 'side', 'end']) for (const zoom of [1, 0.6, 1.4]) {
    arcade.config.camera = { ...arcade.config.camera, preset, zoom };
    if (renderer.presetFor(arcade) !== preset) continue;
    const flat = [], real = [], levels = {}; let switches = 0; const before = new Map();
    for (let round = 0; round < 24; round++) {
      step(30);
      for (const player of current.players) {
        const model = renderer.models.get(player.id);
        if (!model?.mesh.visible) continue;
        const feet = new V().copy(model.mesh.position), head = feet.clone().setY(model.recipe.height), mid = feet.clone().setY(model.recipe.height / 2);
        const distance = renderer.camera.position.distanceTo(mid);
        real.push(model.recipe.height / distance / (2 * Math.tan(renderer.camera.fov * Math.PI / 360)) * renderer.height * renderer.pixelRatio);
        flat.push(Math.abs(head.project(renderer.camera).y - feet.project(renderer.camera).y) * renderer.height / 2);
        levels[model.detail] = (levels[model.detail] ?? 0) + 1;
        if (before.has(player.id) && before.get(player.id) !== model.detail) switches++;
        before.set(player.id, model.detail);
      }
    }
    const q = (list) => { list.sort((a, b) => a - b); return [0, .05, .5, .95, 1].map((p) => Math.round(list[Math.min(list.length - 1, Math.floor(p * list.length))])).join('/'); };
    out.push(`${preset.padEnd(9)} zoom ${zoom} projected ${q(flat).padEnd(20)} true device px ${q(real).padEnd(22)} ${JSON.stringify(levels)} switches ${switches}`);
  }
  return [`ratio ${renderer.pixelRatio}`, ...out];
});
console.log(rows.join('\n'));
await browser.close();

