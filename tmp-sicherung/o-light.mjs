// Players in a row from close up by day, in the evening sun and under floodlights: node tmp/o-light.mjs <url> <out>
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const [url, out] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (error) => console.error('page error:', error.message));
page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) console.log('console:', message.text().slice(0, 300)); });
await page.goto(`${url}/play`);
const canvas = page.locator('canvas[aria-label="Live football pitch"]');
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90_000 });
for (const atmosphere of ['day', 'sunset', 'night']) {
  console.log(atmosphere, await page.evaluate(async (atmosphere) => {
    const host = window.ng.getComponent(document.querySelector('app-match'));
    host.loop = () => {}; cancelAnimationFrame(host.raf);
    const { renderer, arcade } = host;
    renderer.setQuality('high'); renderer.adaptQuality = () => {};
    arcade.home.visuals.stadium.atmosphere = atmosphere;
    renderer.matchId = '';
    const ids = arcade.actors.filter((a) => a.side === 'home').slice(1, 8).map((a) => a.player.id);
    const state = structuredClone(arcade.renderState());
    state.players.forEach((p) => { const i = ids.indexOf(p.id); p.active = i >= 0; if (i >= 0) { p.x = 52.5 + (i - 3) * 0.85; p.y = 34; p.vx = p.vy = 0; p.facingX = i % 2 ? 0.5 : -0.5; p.facingY = 0.85; p.action = 'idle'; } });
    state.ball.x = 60; state.ball.y = 40;
    renderer.updateCamera = () => { renderer.camera.fov = 26; renderer.camera.position.set(0, 1.5, 7.6); renderer.camera.lookAt(0, 0.95, 0); renderer.camera.updateProjectionMatrix(); };
    for (let i = 0; i < 40; i++) { renderer.render(arcade, { previous: state, current: state, alpha: 1, deltaSeconds: 1 / 60 }); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 50)); }
    renderer.hud.style.display = 'none';
    const row = ids.map((id) => renderer.models.get(id)).map((m) => `${m.detail}:${m.recipe.look.face.skin}:${m.recipe.style.tattoo ?? '-'}`);
    return JSON.stringify({ row, cells: renderer.diagnostics().printCells });
  }, atmosphere));
  await canvas.screenshot({ path: `${out}/${atmosphere}.jpg`, type: 'jpeg', quality: 92 });
}
await browser.close();
