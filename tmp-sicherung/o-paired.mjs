// Old against new in short alternating bursts, same picture: node tmp/o-paired.mjs <old url> <new url> [rounds]
import { chromium } from '@playwright/test';
const [oldUrl, newUrl, rounds = '40', kind = 'burst'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const open = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(`${url}/play`);
  await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 90_000 });
  await page.evaluate(() => {
    const host = window.ng.getComponent(document.querySelector('app-match'));
    host.loop = () => {}; cancelAnimationFrame(host.raf);
    const { renderer, arcade } = host, gl = renderer.renderer.getContext(), pixel = new Uint8Array(4);
    renderer.setQuality('high'); renderer.adaptQuality = () => {};
    const matchCamera = renderer.updateCamera.bind(renderer);
    const base = structuredClone(arcade.renderState());
    base.players.filter((p) => p.active).forEach((p, i) => { p.x = 30 + (i % 8) * 6.4; p.y = 20 + Math.floor(i / 8) * 9; p.vx = p.vy = 0; p.action = 'idle'; });
    const row = structuredClone(base); let n = 0;
    row.players.forEach((p) => { if (p.active) { p.active = n < 7; if (n < 7) { p.x = 52.5 + (n - 3) * 0.85; p.y = 34; p.facingX = n % 2 ? 0.5 : -0.5; p.facingY = 0.85; } n++; } });
    let state = base;
    const draw = () => renderer.render(arcade, { previous: state, current: state, alpha: 1, deltaSeconds: 1 / 60 });
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    window.gpu = async (count) => { const times = []; for (let i = 0; i < count; i++) { const query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 0)); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(query); } return times; };
    window.burst = (count) => { const times = []; for (let i = 0; i < count; i++) { const start = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); times.push(performance.now() - start); } return times; };
    window.mode = (name) => {
      state = name === 'close' ? row : base;
      const place = (fov, eye, at) => { renderer.camera.fov = fov; renderer.camera.position.set(...eye); renderer.camera.lookAt(...at); renderer.camera.updateProjectionMatrix(); };
      renderer.updateCamera = name === 'match' || name === 'levels' ? matchCamera : name === 'close' ? () => place(26, [0, 1.5, 7.6], [0, 0.95, 0]) : () => place(50, [0, 48, 72], [0, 0, 0]);
      for (const model of renderer.models.values()) if (model.free) model.setDetail = model.free;
      for (let i = 0; i < 60; i++) draw();
      if (name !== 'levels') for (const model of renderer.models.values()) { { const own = model.constructor === Object ? model : model; own.free ??= own.setDetail; own.free.call(own, name === 'match' ? 'medium' : name === 'close' && model.detail !== 'near' ? 'medium' : 'near'); own.setDetail = () => {}; } }
      for (let i = 0; i < 20; i++) draw();
      const { drawCalls, triangles } = renderer.diagnostics(), detail = {};
      for (const model of renderer.models.values()) if (model.mesh.visible) detail[model.detail] = (detail[model.detail] ?? 0) + 1;
      return JSON.stringify({ drawCalls, triangles, detail });
    };
  });
  return page;
};
const pages = [await open(oldUrl), await open(newUrl)];
const at = (list, share) => list[Math.floor((list.length - 1) * share)];
for (const mode of ['levels', 'match', 'close', 'near']) {
  const info = [], times = [[], []], ratios = [];
  for (const page of pages) info.push(await page.evaluate((name) => window.mode(name), mode));
  for (let round = 0; round < +rounds; round++) {
    const best = [0, 0];
    for (const which of round % 2 ? [1, 0] : [0, 1]) {
      await pages[which].bringToFront();
      const burst = (await pages[which].evaluate((kind) => window[kind](14), kind)).slice(4).sort((a, b) => a - b);
      times[which].push(...burst); best[which] = at(burst, 0.5);
    }
    ratios.push(best[1] / best[0]);
  }
  ratios.sort((a, b) => a - b); times.forEach((list) => list.sort((a, b) => a - b));
  const line = (list) => `p10 ${at(list, 0.1).toFixed(2)} median ${at(list, 0.5).toFixed(2)} p95 ${at(list, 0.95).toFixed(2)}`;
  console.log(`${mode}\n  old ${line(times[0])}  ${info[0]}\n  new ${line(times[1])}  ${info[1]}\n  paired ratio median ${at(ratios, 0.5).toFixed(3)} (quartiles ${at(ratios, 0.25).toFixed(3)} to ${at(ratios, 0.75).toFixed(3)})`);
}
await browser.close();
