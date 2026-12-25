import { expect, Page, test } from '@playwright/test';
import { collectErrors } from './console';

// Measure the game without trace screenshot/readback instrumentation. Failure
// screenshots and the attached numerical report remain available.
test.use({trace:'off'});

async function createCareer(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Gameplay Tester');
  await page.getByPlaceholder('Harbour City').fill('Turbo Pixels');
  await page.getByLabel(/Kürzel/).fill('TRB');
  await page.getByRole('button', { name: /karriere starten|start career/i }).click();
  await expect(page.locator('.match-stage')).toBeVisible();
}

test('real match accepts the full keyboard flow and keeps smooth frame pacing', async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await createCareer(page);
  await page.locator('.topbar a[href="/match"]').click();
  await page.getByRole('button', { name: /anpfiff/i }).click();
  await page.getByRole('button', { name: /intro/i }).click();
  const handbook = page.locator('dialog[open]');
  await handbook.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => undefined);
  if (await handbook.isVisible()) await handbook.getByRole('button', { name: /verstanden|got it/i }).click();
  await expect(page.locator('canvas[aria-label="Live football pitch"]')).toBeVisible();
  await expect(page.locator('.graphics-loading')).toHaveCount(0,{timeout:30_000});
  await page.waitForTimeout(500);
  const profiler=process.env['PROFILE_MATCH']?await page.context().newCDPSession(page):null;
  if(profiler){await profiler.send('Profiler.enable');await profiler.send('Profiler.start');}

  await page.evaluate(() => {
    const metrics = {
      frames: [] as number[], longTasks: [] as number[],
      stalls: [] as { duration: number; at: number; stage: string }[],
      quality: [] as { at: number; profile: string }[],
      stage: 'movement', last: 0, active: true,
    };
    (window as any).__matchQaMetrics = metrics;
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-renderer]');
    if (canvas) {
      const record = () => metrics.quality.push({ at: performance.now(), profile: canvas.dataset['quality'] ?? '' });
      record();
      const observer = new MutationObserver(record);
      observer.observe(canvas, { attributes: true, attributeFilter: ['data-quality'] });
      (window as any).__matchQaQuality = observer;
    }
    const sample = (time: number) => {
      if (!metrics.active) return;
      if (metrics.last) metrics.frames.push(time - metrics.last);
      metrics.last = time;
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration <= 50) continue;
          metrics.longTasks.push(entry.duration);
          metrics.stalls.push({ duration: entry.duration, at: entry.startTime, stage: metrics.stage });
        }
      });
      try { observer.observe({ type: 'longtask', buffered: false }); } catch { /* unsupported browser */ }
      (window as any).__matchQaObserver = observer;
    }
  });

  await page.keyboard.down('KeyD');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(650);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyD');
  for (const key of ['KeyJ', 'KeyK', 'KeyU', 'KeyL', 'Space']) {
    await page.evaluate(stage=>(window as any).__matchQaMetrics.stage=stage,key);
    await page.keyboard.press(key);
    await page.waitForTimeout(140);
  }
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.quick-wheel')).toBeVisible();
  await page.keyboard.press('KeyQ');
  await page.evaluate(()=>(window as any).__matchQaMetrics.stage='pause');
  await page.keyboard.press('Escape');
  await expect(page.locator('.pause-layer')).toBeVisible();
  // The AI takes over from the pause menu; the chip in the live picture gives the team back.
  const auto = page.locator('.auto-chip');
  await expect(auto).toHaveCount(0);
  await page.evaluate(()=>(window as any).__matchQaMetrics.stage='auto');
  const autoToggle = page.locator('.pause-layer').getByRole('button', { name: 'KI spielen lassen' });
  await autoToggle.click();
  await expect(autoToggle).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /weiterspielen/i }).click();
  await expect(auto).toContainText(/ki spielt/i);
  await page.waitForTimeout(900);
  await auto.click();
  await expect(auto).toHaveCount(0);
  await expect(page.locator('app-match-hints')).toBeVisible();
  await page.evaluate(()=>(window as any).__matchQaMetrics.stage='free play');
  await page.waitForTimeout(2_500);
  await expect(page.locator('.sb-score')).not.toContainText("0' ·", { timeout: 10_000 });

  const metrics = await page.evaluate(() => {
    const value = (window as any).__matchQaMetrics as { frames: number[]; longTasks: number[]; stalls: unknown[]; quality: unknown[]; active: boolean };
    value.active = false;
    (window as any).__matchQaObserver?.disconnect();
    (window as any).__matchQaQuality?.disconnect();
    const sorted = value.frames.slice(5).sort((a, b) => a - b);
    const percentile = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-match-state]');
    return {
      count: sorted.length, median: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99),
      longTasks: value.longTasks, stalls: value.stalls, quality: value.quality,
      graphics: JSON.parse(canvas?.dataset['graphics'] ?? 'null'),
      match: JSON.parse(canvas?.dataset['performance'] ?? 'null'),
    };
  });
  await info.attach('frame-pacing.json', {body:JSON.stringify(metrics,null,2),contentType:'application/json'});
  console.log('Match frame pacing:',JSON.stringify(metrics));
  if(profiler){const {profile}=await profiler.send('Profiler.stop');console.log('CPU profile:',JSON.stringify(profile.nodes.filter(node=>(node.hitCount??0)>0).sort((a,b)=>(b.hitCount??0)-(a.hitCount??0)).slice(0,15).map(node=>({name:node.callFrame.functionName,url:node.callFrame.url,hits:node.hitCount}))));}
  // A shared GitHub runner can quota headless Chromium down to 30 or 20 Hz.
  // Local reference runs remain the strict 60 Hz performance benchmark; CI
  // guards against additional jank and long main-thread work under that quota.
  // Recent Chromium headless shells can be compositor-capped to exactly 20 Hz
  // even without main-thread work. Keep the strict 60 Hz budget for headed
  // reference runs, but recognise that stable 50 ms cadence as an environment
  // quota; long tasks and frame variance still catch application jank.
  const toleratedStalls = process.env['CI'] && !process.env['PLAYWRIGHT_STRICT_PERF'] ? 1 : 0;
  const compositorQuota = metrics.median >= 30 && metrics.median <= 52 && metrics.longTasks.length <= toleratedStalls;
  // Some headless Windows compositors maintain a clean 16.7 ms median but
  // periodically coalesce vsyncs without any corresponding long task. Accept
  // the stable 33.4 ms p95 plus an isolated 50 ms p99 while still rejecting
  // arbitrary jank, slow medians and main-thread stalls.
  const stableHeadlessVsync = metrics.median <= 18 && metrics.p95 <= 34 && metrics.p99 <= 51 && metrics.longTasks.length <= toleratedStalls;
  const medianLimit = compositorQuota ? 52 : process.env['CI'] ? 35 : 18;
  const p95Limit = compositorQuota ? 70 : stableHeadlessVsync ? 34 : process.env['CI'] ? 55 : 20;
  const p99Limit = compositorQuota ? 105 : stableHeadlessVsync ? 51 : process.env['CI'] ? 85 : 35;

  // The keyboard flow itself must always work and the page must stay error-free.
  expect(metrics.count).toBeGreaterThan(100);
  expect(errors).toEqual([]);
  // Shared GitHub runners swing between 60, 30 and 20 Hz with bursts of compositor long
  // tasks from run to run, so in CI the timing budget is reported as a warning instead of
  // blocking the release. Local runs and PLAYWRIGHT_STRICT_PERF=1 stay strict.
  // Without a graphics card (tools/browser-args.mjs) the times say nothing about the game either.
  const strict = (!process.env['CI'] && !process.env['PLAYWRIGHT_SOFTWARE_GL']) || !!process.env['PLAYWRIGHT_STRICT_PERF'];
  const overBudget = metrics.median > medianLimit || metrics.p95 > p95Limit || metrics.p99 > p99Limit
    || metrics.longTasks.length > 1 || Math.max(0, ...metrics.longTasks) >= 80;
  if (!strict) {
    if (overBudget) {
      info.annotations.push({ type: 'warning', description: `Frame pacing over budget on this runner: ${JSON.stringify(metrics)}` });
      console.log(`::warning title=Frame pacing::median ${metrics.median.toFixed(1)} ms, p95 ${metrics.p95.toFixed(1)} ms, ${metrics.longTasks.length} long tasks`);
    }
    return;
  }
  expect(metrics.median).toBeLessThanOrEqual(medianLimit);
  expect(metrics.p95).toBeLessThanOrEqual(p95Limit);
  expect(metrics.p99).toBeLessThanOrEqual(p99Limit);
  expect(metrics.longTasks).toEqual([]);
});
