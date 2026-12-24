import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'];
const production = process.env['PLAYWRIGHT_PRODUCTION'] === '1';
const crossBrowser = process.env['PLAYWRIGHT_CROSS_BROWSER'] === '1';
// Every process of tools/full-test.mjs has its own port, so several test files can run side by side.
const port = Number(process.env['PLAYWRIGHT_PORT'] ?? 4200);

export default defineConfig({
  testDir: './e2e',
  // Match frame pacing must not compete with several Chromium instances.
  // A single worker also makes saved-career and viewport QA reproducible locally.
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath, args: ['--mute-audio', ...(process.env['PLAYWRIGHT_SOFTWARE_GL'] ? ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : [])] } } },
    // Functional check in the other engines: only tests tagged @cross, which avoid Chromium-only measurements.
    ...(crossBrowser ? [
      // Headless Firefox on Linux CI has no GPU; software WebGL keeps the 3D pitch testable.
      { name: 'firefox', grep: /@cross/, timeout: 90_000, expect: { timeout: 15_000 }, use: { ...devices['Desktop Firefox'], launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } } } },
      { name: 'webkit', grep: /@cross/, timeout: 90_000, expect: { timeout: 15_000 }, use: { ...devices['Desktop Safari'] } },
    ] : []),
  ],
  webServer: {
    command: production ? 'node tools/serve-production.mjs' : `npm start -- --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env['CI'] && !production,
    timeout: 120_000,
  },
});
