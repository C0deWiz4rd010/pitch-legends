import { Page } from '@playwright/test';

/**
 * Engine messages that are not errors of the game:
 * - Safari does not know the `interactive-widget` viewport key (used by Chrome on Android) and says so.
 * - WebKit reports requests to the game's own server that the next page load cuts short as "due to access control checks".
 * - Firefox reports font downloads cut short by the next navigation (NS_BINDING_ABORTED).
 */
const BROWSER_NOISE = [
  /Viewport argument key "interactive-widget" not recognized/,
  /\/127\.0\.0\.1:4200\/\S+ due to access control checks/,
  /downloadable font: download failed.*status=2152398850/,
];

/** Collects page errors and console errors of the game; the returned array fills while the test runs. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  const add = (text: string) => { if (!BROWSER_NOISE.some((pattern) => pattern.test(text))) errors.push(text); };
  page.on('pageerror', (error) => add(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') add(message.text());
  });
  return errors;
}
