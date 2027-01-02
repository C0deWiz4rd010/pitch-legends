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
  // The paint behind the words is longer than they are; only the words themselves must be whole.
  for (const words of document.querySelectorAll('.hint > span > span')) if (words.scrollWidth > words.clientWidth + 1) found.push(`cut off: ${words.textContent}`);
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

test('a club that is founded while its office cannot be fetched is kept, and the title says what happened', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('app-title-gate.seen canvas[data-ready="true"]')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Alex Stone').fill('Mara Menu');
  await page.getByPlaceholder('Harbour City').fill('Verne City');
  await page.route('**/*.js', (route) => route.abort());
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  const go = page.getByRole('link', { name: 'Karriere fortsetzen' });
  await expect(page.getByRole('alert')).toContainText('Die Seite kam nicht an');
  await expect(go).toBeFocused();
  await page.waitForTimeout(400);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.unroute('**/*.js');
  await go.click();
  await expect(page.locator('.sidebar')).toBeAttached();
  await expect(page.locator('app-start')).toHaveCount(0);
});

test('signs, notes and the ticket say so too when their page does not arrive', async ({ page }) => {
  await page.goto('/');
  await found(page, 'Verne City');
  await page.goto('/menu');
  await expect(page.locator('app-title-gate.seen canvas[data-ready="true"]')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await page.route('**/*.js', (route) => route.abort());
  for (const sign of [page.getByRole('link', { name: 'Steuerung' }), page.getByRole('link', { name: 'Tutorial' }), page.locator('a.ticket')]) {
    await sign.press('Enter');
    await expect(page.getByRole('alert')).toContainText('Die Seite kam nicht an');
    await expect(sign).toBeFocused();
    await expect(page).toHaveURL(/\/menu$/);
    await page.locator('[data-id="quick"]').focus();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.locator('[data-id="continue"]').focus();
  }
  await page.unroute('**/*.js');
  await page.getByRole('link', { name: 'Steuerung' }).click();
  await expect(page).toHaveURL(/\/controls$/);
});

test('the man on the photo of the founding sheet sits in the office afterwards', async ({ page }) => {
  const face = (place: string) => page.locator(`${place} app-manager-portrait svg`).first().evaluate((svg) => [...svg.querySelectorAll('path, rect')].map((part) => `${part.getAttribute('d')}${part.getAttribute('fill')}`).join());
  await page.goto('/');
  await page.getByRole('button', { name: 'Verein gründen' }).click();
  await page.getByPlaceholder('Harbour City').fill('Verne City');
  const first = await face('app-club-founding');
  await page.getByRole('button', { name: 'Manager würfeln' }).click();
  await expect.poll(() => face('app-club-founding')).not.toBe(first);
  const shown = await face('app-club-founding');
  await page.getByRole('button', { name: 'Karriere starten' }).click();
  await expect(page.locator('.sidebar')).toBeAttached();
  await page.goto('/office');
  expect(await face('app-office')).toBe(shown);
});

test('a very long club name gives way, and week and paint stay whole', async ({ page }) => {
  await page.goto('/');
  await found(page, 'Spielvereinigung Unterhaching-Süd');
  for (const scale of [1, 1.3]) {
    await prefer(page, scale, 'de');
    await page.locator('[data-id="continue"]').focus();
    for (const [width, height] of WINDOWS) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.evaluate(() => {
        const line = document.querySelector('.hint > span')!, [club, rest] = [...line.children] as HTMLElement[], box = line.getBoundingClientRect(), end = rest.getBoundingClientRect();
        return [rest.textContent, rest.scrollWidth <= rest.clientWidth + 1, end.right <= box.right + 1, club.clientWidth > 40, box.right <= innerWidth];
      }), { message: `${width}x${height}, ${scale * 100} %` }).toEqual([', Saison 1, Woche 1', true, true, true, true]);
    }
  }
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

test('the ball touches no word, no shelf and no ticket, however often somebody chooses', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await found(page, 'Verne City');
  await page.goto('/menu');
  for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.ball')).toBeVisible();
    const seen = await page.evaluate(() => new Promise<{ frames: number; hits: string[] }>((done) => {
      const entries = [...document.querySelectorAll<HTMLElement>('.entry')], things = [...document.querySelectorAll('.entry > span, .prize, .ticket, .hint > span, .logo')], hits = new Set<string>(), end = performance.now() + 5000;
      let frames = 0, next = 0, turn = 0;
      const look = () => {
        if (performance.now() > next) { entries[turn++ % entries.length].focus(); next = performance.now() + 900; }
        const { left, top, width } = document.querySelector('.ball')!.getBoundingClientRect(), x = left + width / 2, y = top + width / 2, r = width / 2.16;
        for (const thing of things) { const box = thing.getBoundingClientRect(); if (Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)) < r) hits.add(`${thing.className} ${thing.textContent}`.trim()); }
        frames++;
        if (performance.now() < end) requestAnimationFrame(look); else done({ frames, hits: [...hits] });
      };
      look();
    }));
    expect(seen.hits, `${width}x${height}, ${seen.frames} frames`).toEqual([]);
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

/** How far the armband lies from the chosen word: nothing when it goes all the way round and its middle is the middle of the word. */
const astray = (page: Page) => page.evaluate(() => {
  const mark = document.querySelector('.mark')!.getBoundingClientRect(), word = document.querySelector('.entry.active > span')!.getBoundingClientRect(), { innerWidth, innerHeight } = window;
  const faults: string[] = [], off = Math.abs(mark.top + mark.height / 2 - word.top - word.height / 2);
  if (off > word.height * .3) faults.push(`${Math.round(off)} px too high or too low`);
  if (mark.left > word.left || mark.right < word.right) faults.push(`word from ${Math.round(word.left)} to ${Math.round(word.right)}, band from ${Math.round(mark.left)} to ${Math.round(mark.right)}`);
  if (mark.left < -1 || mark.top < -1 || mark.right > innerWidth + 1 || mark.bottom > innerHeight + 1) faults.push('outside the window');
  return faults;
});

/** It must get there, and it must still be there when everything has settled. */
async function worn(page: Page, when: string) {
  await expect.poll(() => astray(page), { message: when, timeout: 1500 }).toEqual([]);
  await page.waitForTimeout(250);
  expect(await astray(page), `${when}, a moment later`).toEqual([]);
}

for (const calm of ['not', 'by the setting', 'by the device'] as const) {
  test.describe(`movement turned off: ${calm}`, () => {
    test('the armband lies around the chosen word from the start, after turning, resizing, larger text and another language', async ({ page }) => {
      test.setTimeout(120_000);
      if (calm === 'by the device') await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await found(page, 'Verne City');
      for (const textScale of [1, 1.3]) {
        await page.evaluate((prefs) => localStorage.setItem('pitch-legends:hud:v1', JSON.stringify(prefs)), { textScale, reducedMotion: calm === 'by the setting' });
        for (const [width, height] of [[844, 390], [667, 375], [390, 844], [1366, 768]]) {
          await page.setViewportSize({ width, height });
          await page.goto('/menu');
          await expect(page.locator('.entry.lead')).toBeVisible();
          await worn(page, `start ${width}x${height}, ${textScale * 100} %`);
        }
        for (const [width, height] of [[1024, 768], [1920, 1080], [390, 844], [844, 390], [390, 844], [1366, 768]]) {
          await page.setViewportSize({ width, height });
          await worn(page, `turned or resized to ${width}x${height}, ${textScale * 100} %`);
        }
        for (const id of ['legends', 'meta', 'play']) {
          await page.locator(`[data-id="${id}"]`).focus();
          await worn(page, `on ${id}`);
          await page.locator('.tongue:not([aria-current])').first().click();
          await worn(page, `on ${id} in the other language`);
        }
      }
    });
  });
}

test('letters that arrive late take the armband with them', async ({ page }) => {
  let bring = () => {};
  const late = new Promise<void>((done) => (bring = done));
  await page.route('**/*.woff2', async (route) => { await late; await route.continue(); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await expect(page.locator('.entry.lead')).toBeVisible();
  const width = () => page.evaluate(() => document.querySelector('.entry.lead > span')!.getBoundingClientRect().width), before = await width();
  await worn(page, 'in the letters of the system');
  bring();
  await expect.poll(width).not.toBe(before);
  await worn(page, 'in our own letters');
});
