// Close-up of the studio at several device scales: node tmp/o-fix-studio.mjs <label>
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
await Promise.all([1, 1.75, 2].map(async (d) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: d });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(d, m.type(), m.text().slice(0, 300)); });
  await page.goto('http://127.0.0.1:4200/players'); await page.locator('canvas[data-ready="true"]').first().waitFor({ timeout: 60000 }); await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Pause' }).first().click(); await page.getByRole('button', { name: 'Nahaufnahme' }).click(); await page.waitForTimeout(1500);
  await page.screenshot({ path: `tmp/o-fix-${process.argv[2]}-${d}.png`, clip: { x: 200, y: 180, width: 650, height: 540 } });
}));
await browser.close();
