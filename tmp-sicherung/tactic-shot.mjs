// Bilder der Matchvorbereitung: node tmp/prep-shot.mjs <port>   (nutzt den gebauten Stand)
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { browserArgs } from '../tools/browser-args.mjs';
const base = `http://127.0.0.1:${process.argv[2]}`; mkdirSync('tmp/tactic-shots', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
await Promise.all([[1280, 800, 'pc'], [844, 390, 'phone'], [390, 844, 'upright']].map(async ([width, height, name]) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => localStorage.setItem('pitch-legends:audio-volumes:v1', '{"musicVolume":0,"sfxVolume":0,"crowdVolume":0}'));
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Test Trainer'); await page.getByPlaceholder('Harbour City').fill('Safe Area FC'); await page.getByLabel(/Kürzel/).fill('SAF');
  await page.getByRole('button', { name: /karriere starten/i }).click();
  await page.locator('.match-stage').waitFor();
  await page.waitForTimeout(1500); await page.goto(base + "/tactics");
  await page.locator(".inspector-tabs").waitFor({state:"attached"});
  const insp = page.getByRole("tab",{name:"Inspektor"}); if (await insp.isVisible()) await insp.click();
  await page.getByRole("button",{name:"Spielidee"}).click();
  await page.getByLabel("Abseitsfalle").check();
  const hint = page.locator(".tactic-warning", { hasText: "Abseitsfalle" }); await hint.waitFor(); await hint.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  const box = await hint.boundingBox(), over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(name, JSON.stringify(box), 'overflow', over, 'font', await hint.evaluate((e) => getComputedStyle(e).fontSize));
  await page.screenshot({ path: `tmp/tactic-shots/${name}.png` });
}));
await browser.close();
