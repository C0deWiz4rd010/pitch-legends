import { expect, Page, test } from '@playwright/test';

const WINDOWS = [[360, 640], [375, 667], [390, 844], [768, 1024], [1024, 768], [844, 390], [1366, 768], [1920, 1080], [2560, 1080]];

async function found(page: Page, club: string) {
  await page.getByRole('button', { name: /verein gründen|neue karriere/i }).click();
  await page.getByPlaceholder('Alex Stone').fill('Mara Menu');
  await page.getByPlaceholder('Harbour City').fill(club);
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.locator('.layout')).toBeAttached();
}

/** Text size and language as the settings page stores them; the game reads both on the next load. */
async function prefer(page: Page, textScale: number, locale: string) {
  await page.evaluate(([textScale, locale]) => {
    localStorage.setItem('pitch-legends:hud:v1', JSON.stringify({ textScale }));
    localStorage.setItem('pitch-legends:locale:v1', locale as string);
  }, [textScale, locale] as const);
  await page.goto('/menu');
  await page.evaluate(() => document.fonts.ready);
  // A career brings a language of its own.
  const other = page.locator(`.tongue[lang="${locale}"]`);
  if (await other.count()) await other.click();
  await expect(page.locator('.tongue').first()).toBeVisible();
}

/** Everything that leaves the window, lies under something else, runs into its neighbour or is too small for a finger. */
const faults = (page: Page) => page.evaluate(() => {
  const found: string[] = [], { innerWidth: width, innerHeight: height } = window;
  const text = (element: Element) => (element.textContent ?? '').trim().slice(0, 24) || element.className;
  const inside = (element: Element) => { const box = element.getBoundingClientRect(); if (box.left < -1 || box.top < -1 || box.right > width + 1 || box.bottom > height + 1) found.push(`outside: ${text(element)} ${JSON.stringify(box)}`); return box; };
  const press = [...document.querySelectorAll('.start :is(a, button)')], boxes = press.map((element) => {
    const box = inside(element), top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!top || (!element.contains(top) && !top.contains(element))) found.push(`covered: ${text(element)} by ${top?.className}`);
    if (box.height < 43.5) found.push(`low: ${text(element)} ${box.height}`);
    const range = document.createRange();
    range.selectNodeContents(element);
    for (const line of range.getClientRects()) if (line.right > width + 1 || line.left < -1) found.push(`word outside: ${text(element)}`);
    return box;
  });
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, k) => {
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) found.push(`one on the other: ${text(press[i])} and ${text(press[i + 1 + k])}`);
  }));
  for (const element of document.querySelectorAll('.logo, .mark, .hint, .ticket')) inside(element);
  const hint = document.querySelector('.hint > span')!;
  if (hint.scrollWidth > hint.clientWidth + 1) found.push(`cut off: ${hint.textContent}`);
  const [logo, list] = [document.querySelector('.logo')!.getBoundingClientRect(), document.querySelector('.entry')!.getBoundingClientRect()];
  if (logo.top > height * .25) found.push('the name does not hang from the top');
  if (list.top < logo.bottom - 1) found.push('the list reaches into the name');
  return found;
});

for (const career of [false, true]) {
  test(`the title fits every window, large text and both languages ${career ? 'with' : 'without'} a career`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('/');
    if (career) await found(page, 'Verne City');
    for (const locale of ['de', 'en']) for (const scale of [1, 1.3]) {
      await prefer(page, scale, locale);
      for (const [width, height] of WINDOWS) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => faults(page), { message: `${width}x${height}, ${locale}, ${scale * 100} %`, timeout: 4000 }).toEqual([]);
      }
    }
  });
}

test('the founding sheet stays beside or below the gate, and its last button can be reached', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  for (const scale of [1, 1.3]) {
    await prefer(page, scale, 'de');
    await page.getByRole('button', { name: 'Verein gründen' }).click();
    for (const [width, height] of WINDOWS) {
      await page.setViewportSize({ width, height });
      const begin = page.getByRole('button', { name: 'Karriere starten' });
      await expect(begin, `${width}x${height}`).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'Hauptmenü' })).toBeInViewport({ ratio: 1 });
      await page.getByRole('button', { name: 'Alles würfeln' }).scrollIntoViewIfNeeded();
      const wide = await page.evaluate(() => [...document.querySelectorAll('.start, .setup, .form')].some((element) => element.scrollWidth > element.clientWidth + 1));
      expect(wide, `${width}x${height}`).toBe(false);
    }
  }
});

test('a career opens with the title, a reload stays where it is, and a setting turns the title off', { tag: '@cross' }, async ({ page }) => {
  await page.goto('/');
  await found(page, 'Verne City');
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.locator('.sidebar')).toBeAttached();
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page).toHaveURL(/\/menu$/);
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'Karriere fortsetzen' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.sidebar')).toBeAttached();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Direkt ins Büro' }).click();
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page.locator('.sidebar')).toBeAttached();
  await expect(page).toHaveURL(/\/$/);
});

test('without WebGL and in calm mode the painted title says and does the same', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (get, canvas, [kind, ...rest]) => (/webgl/.test(kind) ? null : Reflect.apply(get, canvas, [kind, ...rest])) });
    localStorage.setItem('pitch-legends:hud:v1', JSON.stringify({ reducedMotion: new URLSearchParams(location.search).has('calm') }));
  });
  for (const query of ['', '?calm']) {
    await page.goto(`/menu${query}`);
    await expect(page.locator('app-title-gate.seen img').first()).toBeVisible();
    await expect(page.locator('app-title-gate canvas')).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('.man .pose.shown')).toHaveCount(5);
    await page.getByRole('link', { name: 'Sofort spielen' }).click();
    await expect(page).toHaveURL(/\/play$/);
  }
});

test('the menu stays readable when its pictures never arrive', async ({ page }) => {
  await page.route('**/assets/menu/title/*.webp', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'PITCH LEGENDS' })).toBeVisible();
  await expect(page.locator('.start')).not.toHaveCSS('background-image', 'none');
  await page.getByRole('link', { name: 'Schnellspiel' }).click();
  await expect(page).toHaveURL(/\/quick$/);
});

test('controller and fingers find their way, and every entry has a name to be read aloud', async ({ page }) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes = [0, 0, 0, 0];
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, { id: 'Title QA', index: 1, mapping: 'standard', connected: true, axes, buttons }] });
  });
  const press = async (index: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([button, on]) => { Object.assign(navigator.getGamepads()[1]!.buttons[button], { pressed: !!on, value: on }); }, [index, down ? 1 : 0] as const);
      await page.waitForTimeout(140);
    }
  };
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('group')).toHaveCount(3);
  for (const name of ['Spiel', 'Verein', 'Extras']) await expect(page.getByRole('group', { name, exact: true })).toBeAttached();
  for (const name of ['Sofort spielen', 'Schnellspiel', 'Legends Team', 'Herausforderungen', 'Spielerwerkstatt', 'Erfolge']) await expect(page.getByRole('link', { name, exact: true })).toHaveAccessibleDescription(/\S/);
  const held = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  await expect.poll(async () => { await press(13); return held(); }, { timeout: 10_000 }).toBe('Verein gründen');
  await press(0);
  await expect(page.getByRole('heading', { name: 'Deine Karriere' })).toBeVisible();
  await press(1);
  await expect(page.getByRole('link', { name: 'Sofort spielen' })).toBeVisible();
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('one tap on a word opens its page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Schnellspiel' }).tap();
    await expect(page).toHaveURL(/\/quick$/);
  });
});

test('whoever founds his first club walks through the gate and arrives inside the office', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('app-title-gate.seen canvas[data-ready="true"]')).toBeAttached();
  await page.evaluate(() => new MutationObserver((_, watch) => { if (!document.querySelector('app-title-gate.walking')) return; watch.disconnect(); document.body.dataset['walked'] = document.querySelector('.layout') ? 'behind the office' : 'yes'; }).observe(document.body, { attributes: true, childList: true, subtree: true }));
  await found(page, 'Verne City');
  await expect(page.locator('body')).toHaveAttribute('data-walked', 'yes');
  await expect(page.locator('app-start')).toHaveCount(0);
  await expect(page.getByTestId('next-step')).toBeVisible();
  await expect(page.locator('main.content')).toBeFocused();
});

test('a page that does not arrive brings everybody back into the tunnel', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('app-title-gate.seen canvas[data-ready="true"]')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await page.route('**/*.js', (route) => route.abort());
  const play = page.getByRole('link', { name: 'Sofort spielen' });
  await play.click();
  await expect(page.getByRole('alert')).toContainText('Die Seite kam nicht an');
  await expect(play).toBeFocused();
  await expect(page.locator('app-title-gate')).not.toHaveClass(/walking/);
  await expect(page.locator('.start')).not.toHaveClass(/leaving/);
  await expect(page.locator('.man').first()).toHaveCSS('opacity', '1');
  await page.getByRole('link', { name: 'Schnellspiel' }).focus();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('whatever has the focus on the founding sheet can be seen', async ({ page }) => {
  await page.goto('/');
  for (const [width, height] of [[390, 844], [844, 390], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole('button', { name: 'Verein gründen' }).click();
    await expect(page.getByRole('heading', { name: 'Deine Karriere' })).toBeFocused();
    const hidden: string[] = [];
    let last = '';
    for (let step = 0; step < 50 && last !== 'Karriere starten'; step++) {
      await page.keyboard.press('Tab');
      const [name, seen] = await page.evaluate(() => { const one = document.activeElement!, box = one.getBoundingClientRect(), top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return [(one.getAttribute('aria-label') ?? one.textContent ?? '').trim().slice(0, 30) || one.tagName, !!top && (one.contains(top) || top.contains(one))] as const; });
      last = name;
      if (!seen) hidden.push(name);
    }
    expect(last).toBe('Karriere starten');
    expect(hidden, `${width}x${height}`).toEqual([]);
    await page.keyboard.press('Escape');
  }
});

test('the ball stays in the air, and rests on the boot in calm mode', async ({ page }) => {
  const highest = () => page.evaluate(() => new Promise<number>((done) => {
    const ball = document.querySelector('.ball')!, floor = ball.getBoundingClientRect().height, tops: number[] = [], end = performance.now() + 2500;
    const look = () => { tops.push(ball.getBoundingClientRect().top); if (performance.now() < end) requestAnimationFrame(look); else done((Math.max(...tops) - Math.min(...tops)) / floor); };
    look();
  }));
  await page.goto('/');
  await expect(page.locator('.ball')).toBeVisible();
  expect(await highest()).toBeGreaterThan(1);
  await page.evaluate(() => localStorage.setItem('pitch-legends:hud:v1', JSON.stringify({ reducedMotion: true })));
  await page.goto('/menu');
  await expect(page.locator('.ball')).toBeVisible();
  expect(await highest()).toBe(0);
});
