import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
await Promise.all([1, 2].map(async (d) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: d });
  await page.goto('http://127.0.0.1:4241/players'); await page.locator('canvas[data-ready="true"]').first().waitFor({ timeout: 60000 }); await page.waitForTimeout(3000);
  await page.screenshot({ path: `tmp/review-tech/studio-${d}.png` });
}));
await browser.close();
