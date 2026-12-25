// Photographs the game's own stadium as the backdrop of the main menu: `node tools/menu-backdrop.mjs` with the dev server running.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { browserArgs } from './browser-args.mjs';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
// The practice ground plays by day in a small stadium; the menu wants floodlights and full stands.
await page.route('**/*.js*', async (route) => {
  const response = await route.fetch();
  const body = (await response.text()).replace(/stadium\.atmosphere = "day"/, 'stadium.atmosphere = "night"').replace(/facilities\.stadium = 3/, 'facilities.stadium = 5');
  await route.fulfill({ response, body });
});
await page.goto(`${process.env.BASE_URL ?? 'http://localhost:4200'}/play`);
const canvas = page.locator('canvas[aria-label="Live football pitch"]');
await canvas.waitFor({ timeout: 60_000 });
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 60_000 });
await page.waitForTimeout(4000);
const image = await page.evaluate(() => {
  const host = window.ng.getComponent(document.querySelector('app-match'));
  host.loop = () => {};
  cancelAnimationFrame(host.raf);
  const { renderer, arcade } = host;
  renderer.setQuality('high');
  renderer.adaptQuality = () => {};
  renderer.updateCamera = () => {
    renderer.camera.fov = 27;
    renderer.camera.position.set(-8, 1.05, 16);
    renderer.camera.lookAt(-8 + 6, 2.6, -20);
    renderer.camera.updateProjectionMatrix();
  };
  arcade.setupScenario({ home: [{ index: 9, x: 5, y: 60 }], away: [], ball: { x: 5, y: 60 } });
  for (const actor of arcade.actors) actor.active = false;
  const state = arcade.renderState();
  for (let i = 0; i < 30; i++) renderer.render(arcade, { previous: state, current: state, alpha: 1, deltaSeconds: 1 / 60 });
  const source = renderer.renderer.domElement;
  const out = document.createElement('canvas');
  out.width = 1920; out.height = 1080;
  const context = out.getContext('2d');
  // Out of focus like the background of a portrait; that also keeps the file small.
  context.filter = 'blur(9px)';
  context.drawImage(source, -20, -20, 1960, 1120);
  return { photo: out.toDataURL('image/webp', 0.8), sharp: source.toDataURL('image/jpeg', 0.8) };
});
await mkdir('public/assets/menu', { recursive: true });
await mkdir('tmp/menu', { recursive: true });
await writeFile('public/assets/menu/stadium.webp', Buffer.from(image.photo.split(',')[1], 'base64'));
await writeFile('tmp/menu/sharp.jpg', Buffer.from(image.sharp.split(',')[1], 'base64'));
await browser.close();
