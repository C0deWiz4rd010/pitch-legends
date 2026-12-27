import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
await Promise.all(['/', '/player-lab', '/play'].map(async (path) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const out = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && out.push(m.type() + ' ' + m.text().slice(0, 260)));
  page.on('pageerror', (e) => out.push('pageerror ' + e.message));
  await page.goto('http://127.0.0.1:4241' + path); await page.waitForTimeout(15000);
  await page.screenshot({ path: `tmp/review-tech/page${path.replace(/\W/g, '_')}.jpg`, type: 'jpeg' });
  console.log('==', path, page.url(), await page.locator('canvas').count(), out.length, out.join('\n'));
}));
await browser.close();
