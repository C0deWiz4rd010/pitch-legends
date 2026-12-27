// Comparison pictures: plays fixed scenes tick by tick and photographs each one with the match camera and from close up.
//   node tools/scene-capture.mjs <label> [scene ...]      (needs the dev server on port 4200)
// FIGURES=classic photographs the players built in code instead of the modelled ones.
// DEVICE_SCALE=2 draws for a screen with that many device pixels per CSS pixel (the match caps it at 1.75).
// Pictures, a contact sheet and the render figures land in tmp/review-tech/scenes/<label>/. Always muted.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const [label = 'current', ...only] = process.argv.slice(2);
const base = process.env['SCENE_URL'] ?? 'http://localhost:4200';
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'] ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const deviceScaleFactor = Number(process.env['DEVICE_SCALE'] ?? 1);
const L = 105, mid = 34;
const between = (from, to, command) => ({ from, to, command });

/** Positions by formation index; `inputs` are held over a range of ticks; `shots` are the ticks to photograph, the first number of a scene is tick 0. */
const SCENES = {
  cut: {
    title: 'Antritt mit Haken', focus: ['home', 9], shots: [30, 46, 54, 62],
    home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 72, y: 31 }], ball: { x: 60.6, y: 30, owner: { side: 'home', index: 9 } },
    inputs: [between(0, 44, { moveX: 1, sprint: true }), between(44, 47, { moveX: 0.3, moveY: 1, skill: true }), between(47, 90, { moveX: 0.6, moveY: 0.8, sprint: true })],
  },
  'one-two': {
    title: 'Doppelpass', focus: ['home', 9], shots: [8, 16, 34, 60],
    home: [{ index: 9, x: 60, y: 30 }, { index: 10, x: 68, y: 38 }], away: [{ index: 3, x: 70, y: 30 }], ball: { x: 60.6, y: 30, owner: { side: 'home', index: 9 } },
    inputs: [between(0, 12, { moveX: 1, aimX: 0.7, aimY: 0.7, sprint: true, pass: true }), between(12, 100, { moveX: 1, aimX: 0.7, aimY: 0.7, sprint: true })],
  },
  duel: {
    title: 'Zweikampf', focus: ['home', 3], shots: [9, 11, 13, 22],
    home: [{ index: 3, x: 40, y: 34 }], away: [{ index: 9, x: 41.9, y: 34.4 }], ball: { x: 41.3, y: 34.3, owner: { side: 'away', index: 9 } },
    inputs: [between(0, 8, { moveX: 0.6 }), between(8, 11, { moveX: 0.6, pass: true })],
  },
  slide: {
    title: 'Grätsche', focus: ['home', 3], shots: [6, 10, 18, 34],
    home: [{ index: 3, x: 40, y: 32 }], away: [{ index: 9, x: 42.2, y: 33.3 }], ball: { x: 41.7, y: 33.1, owner: { side: 'away', index: 9 } },
    inputs: [between(0, 2, { moveX: 0.6, moveY: 0.6, sprint: true }), between(2, 5, { moveX: 0.6, moveY: 0.6, shoot: true })],
  },
  save: {
    title: 'Schuss mit Parade', focus: ['away', 0], shots: [24, 58, 72, 84],
    home: [{ index: 9, x: L - 22, y: mid - 5 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 21.4, y: mid - 5, owner: { side: 'home', index: 9 } },
    inputs: [between(0, 22, { moveX: 0.4, aimX: 1, aimY: 0.35, shoot: true }), between(22, 23, { aimX: 1, aimY: 0.35 })],
  },
  cross: {
    title: 'Flanke mit Kopfball', focus: ['home', 9], shots: [30, 70, 84, 96],
    home: [{ index: 7, x: L - 14, y: 8 }, { index: 9, x: L - 11, y: mid - 3 }], away: [{ index: 0, x: L - 1.2, y: mid }, { index: 3, x: L - 9, y: mid + 3 }], ball: { x: L - 13.4, y: 8, owner: { side: 'home', index: 7 } },
    inputs: [between(0, 26, { aimX: 0.1, aimY: 1, lob: true }), between(26, 27, { aimX: 0.1, aimY: 1 }), between(72, 76, { shoot: true })],
  },
  corner: {
    title: 'Ecke', focus: ['home', 9], shots: [10, 90, 130, 160],
    home: [{ index: 7, x: L - 1, y: 1 }, { index: 9, x: L - 9, y: mid - 2 }, { index: 3, x: L - 11, y: mid + 4 }, { index: 10, x: L - 14, y: mid }],
    away: [{ index: 0, x: L - 1.2, y: mid }, { index: 2, x: L - 7, y: mid - 3 }, { index: 3, x: L - 8, y: mid + 3 }, { index: 5, x: L - 12, y: mid }],
    ball: { x: L, y: 0 }, restart: { phase: 'corner', side: 'home' }, inputs: [between(60, 84, { aimX: 0, aimY: 1, lob: true })],
  },
  shoulder: {
    title: 'Schulterduell', focus: ['home', 3], shots: [5, 10, 16, 26],
    home: [{ index: 3, x: 40, y: 34.75 }], away: [{ index: 9, x: 40.2, y: 33.6 }], ball: { x: 39.7, y: 33.6, owner: { side: 'away', index: 9 } },
    run: 6.5, inputs: [between(0, 2, { moveX: -1, sprint: true }), between(2, 4, { moveX: -1, sprint: true, pass: true }), between(4, 60, { moveX: -0.9, moveY: -0.5, sprint: true })],
  },
  shield: {
    title: 'Abschirmen', focus: ['home', 9], shots: [10, 30, 50, 70],
    home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 62.2, y: 30.6 }], ball: { x: 60.5, y: 30, owner: { side: 'home', index: 9 } },
    inputs: [between(0, 100, { jockey: true })],
  },
  aerial: {
    title: 'Luftduell', focus: ['home', 9], shots: [24, 30, 36, 46],
    home: [{ index: 9, x: L - 12, y: mid - 0.4 }], away: [{ index: 0, x: L - 1.2, y: mid }, { index: 3, x: L - 11.6, y: mid + 0.5 }], ball: { x: L - 12, y: mid - 9 },
    flight: { z: 2.4, vy: 17, vz: 3.2 }, inputs: [between(16, 22, { shoot: true })],
  },
  'step-over': { title: 'Übersteiger', focus: ['home', 9], shots: [4, 8, 13, 20], home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 63.5, y: 30.2 }], ball: { x: 60.5, y: 30, owner: { side: 'home', index: 9 } }, inputs: [between(1, 3, { modifier: true, skill: true })] },
  roulette: { title: 'Roulette', focus: ['home', 9], shots: [6, 12, 18, 26], home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 63, y: 30.2 }], ball: { x: 60.5, y: 30, owner: { side: 'home', index: 9 } }, inputs: [between(1, 3, { modifier: true, skill: true, moveY: 1 }), between(3, 60, { moveX: 1, moveY: 0.4 })] },
  nutmeg: { title: 'Tunnel', focus: ['home', 9], shots: [6, 14, 24, 44], home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 61.8, y: 30 }], ball: { x: 60.5, y: 30, owner: { side: 'home', index: 9 } }, inputs: [between(1, 3, { modifier: true, skill: true, moveX: 1 }), between(3, 18, { moveX: 1, moveY: 0.7, sprint: true }), between(18, 90, { moveX: 1, sprint: true })] },
  flick: { title: 'Lupfer über den Gegner', focus: ['home', 9], shots: [6, 18, 34, 60], home: [{ index: 9, x: 60, y: 30 }], away: [{ index: 3, x: 62.4, y: 30 }], ball: { x: 60.5, y: 30, owner: { side: 'home', index: 9 } }, inputs: [between(1, 3, { modifier: true, skill: true, moveX: -1 }), between(3, 26, { moveX: 1, moveY: 0.6, sprint: true }), between(26, 90, { moveX: 1, sprint: true })] },
  'fall-front': { title: 'Sturz nach vorn', focus: ['home', 9], shots: [6, 14, 40, 52], home: [{ index: 9, x: 60, y: 30 }], away: [], ball: { x: 50, y: 30 }, fall: [3, 0.4], inputs: [] },
  'fall-side': { title: 'Sturz zur Seite', focus: ['home', 9], shots: [6, 14, 40, 52], home: [{ index: 9, x: 60, y: 30 }], away: [], ball: { x: 50, y: 30 }, fall: [0.4, 3], inputs: [] },
  'fall-back': { title: 'Sturz nach hinten', focus: ['home', 9], shots: [6, 14, 40, 52], home: [{ index: 9, x: 60, y: 30 }], away: [], ball: { x: 50, y: 30 }, fall: [-3, 0.3], inputs: [] },
  celebration: { title: 'Torjubel', focus: ['home', 9], shots: [20, 50, 90, 140], celebrate: true, home: [{ index: 9, x: L - 14, y: mid - 8 }, { index: 10, x: L - 18, y: mid - 4 }, { index: 7, x: L - 20, y: mid - 10 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 0.2, y: mid }, inputs: [] },
};

// Reading aids and finishing: whom a pass goes to, how far one that is hit too hard runs on, and how the body sets the scatter of a shot.
const PASSERS = { home: [{ index: 9, x: 60, y: 30 }, { index: 10, x: 72, y: 24 }, { index: 7, x: 76, y: 37 }, { index: 6, x: 66, y: 43 }], away: [{ index: 3, x: 71, y: 32 }, { index: 5, x: 80, y: 30 }], ball: { x: 60.5, y: 30.2, owner: { side: 'home', index: 9 } } };
SCENES['pass-target'] = { title: 'Passempfänger', focus: ['home', 7], shots: [4, 18, 46, 54], assist: 'assisted', ...PASSERS, inputs: [between(0, 6, { aimX: 1, aimY: 0.35 }), between(6, 48, { aimX: 1, aimY: 0.35, pass: true }), between(48, 60, { aimX: 1, aimY: 0.35 })] };
SCENES['lob-target'] = { title: 'Empfänger eines Lupfers', focus: ['home', 10], shots: [12, 34], assist: 'assisted', ...PASSERS, inputs: [between(0, 60, { aimX: 1, aimY: -0.4, lob: true })] };
SCENES['cone-set'] = { title: 'Streukegel, gut gestellt', focus: ['home', 9], shots: [26, 34], assist: 'assisted', home: [{ index: 9, x: L - 20, y: mid - 5 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 19.5, y: mid - 4.8, owner: { side: 'home', index: 9 } }, inputs: [between(0, 60, { aimX: 1, aimY: 0.3, shoot: true })] };
SCENES['cone-hurried'] = { title: 'Streukegel, aus vollem Lauf quer zum Tor', focus: ['home', 9], shots: [30, 38], assist: 'assisted', home: [{ index: 9, x: L - 20, y: mid - 9 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 19.8, y: mid - 8.4, owner: { side: 'home', index: 9 } }, inputs: [between(0, 12, { moveY: 1, sprint: true }), between(12, 60, { moveY: 1, sprint: true, aimX: 1, aimY: 0.3, shoot: true })] };
SCENES['cone-balanced'] = { ...SCENES['cone-set'], title: 'Streukegel, ausgewogene Hilfe', assist: 'balanced' };
SCENES['first-time'] = { title: 'Direktabnahme', focus: ['home', 9], shots: [30, 36, 40, 48], home: [{ index: 9, x: L - 14, y: mid }, { index: 7, x: L - 16, y: mid - 14 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 14.2, y: mid - 9 }, flight: { vy: 15, vx: 0.6 }, inputs: [between(20, 26, { aimX: 1, aimY: -0.5, shoot: true }), between(26, 60, { aimX: 1, aimY: -0.5 })] };
SCENES.blocked = { title: 'Schuss ans Bein', focus: ['away', 3], shots: [16, 20, 24, 34], home: [{ index: 9, x: L - 20, y: mid + 1 }], away: [{ index: 0, x: L - 1.2, y: mid + 1 }, { index: 3, x: L - 13, y: mid + 1.4 }], ball: { x: L - 19.5, y: mid + 1.2, owner: { side: 'home', index: 9 } }, inputs: [between(0, 8, { aimX: 1, shoot: true }), between(8, 60, { aimX: 1 })] };

// Defending: whom the switch button takes next (first and second mark), the jockey stance, the tackle out of it, and the second man.
const BACKS = { home: [{ index: 6, x: 56, y: 40 }, { index: 2, x: 42, y: 26 }, { index: 3, x: 40, y: 38 }, { index: 4, x: 45, y: 50 }], away: [{ index: 9, x: 52, y: 32 }, { index: 10, x: 50, y: 48 }], ball: { x: 51.5, y: 32, owner: { side: 'away', index: 9 } } };
SCENES['switch-marks'] = { title: 'Wechselziele', focus: ['home', 3], shots: [6, 20], ...BACKS, inputs: [] };
SCENES['switch-contrast'] = { title: 'Wechselziele, hoher Kontrast', focus: ['home', 2], shots: [6, 20], contrast: true, ...BACKS, inputs: [] };
SCENES.jockey = { title: 'Stellen', focus: ['home', 3], shots: [30, 60, 90, 120], home: [{ index: 3, x: 44, y: 33 }], away: [{ index: 9, x: 50, y: 30 }], ball: { x: 49.5, y: 30, owner: { side: 'away', index: 9 } }, inputs: [between(0, 200, { jockey: true })] };
SCENES['jockey-tackle'] = { title: 'Tackling aus dem Stellen', focus: ['home', 3], shots: [40, 43, 46, 56], home: [{ index: 3, x: 45, y: 34 }], away: [{ index: 9, x: 47, y: 34.2 }], ball: { x: 46.5, y: 34.4, owner: { side: 'away', index: 9 } }, inputs: [between(0, 40, { jockey: true }), between(40, 44, { jockey: true, pass: true }), between(44, 90, { jockey: true })] };
SCENES['second-press'] = { title: 'Zweiter Mann presst', focus: ['home', 2], shots: [2, 40, 80, 110], ...BACKS, home: [{ index: 3, x: 46, y: 33 }, { index: 2, x: 42, y: 22 }, { index: 4, x: 40, y: 46 }], inputs: [between(0, 200, { jockey: true, skill: true })] };
SCENES['keeper-own'] = { title: 'Torwart selbst gesteuert, Ball in den Händen', focus: ['home', 0], shots: [20, 90, 160, 330], hands: true, home: [{ index: 0, x: 8, y: 34 }, { index: 2, x: 30, y: 20 }, { index: 3, x: 30, y: 48 }], away: [{ index: 9, x: 40, y: 34 }], ball: { x: 8.4, y: 34, owner: { side: 'home', index: 0 } }, inputs: [between(30, 220, { moveX: 1 })] };
const HANDS = { focus: ['home', 0], hands: true, assist: 'assisted', home: [{ index: 0, x: 8, y: 34 }, { index: 2, x: 19, y: 40 }, { index: 3, x: 33, y: 42 }, { index: 9, x: 58, y: 28 }], away: [{ index: 9, x: 26, y: 33 }], ball: { x: 8.4, y: 34, owner: { side: 'home', index: 0 } } };
SCENES['keeper-roll'] = { title: 'Torwart rollt ab', shots: [26, 38, 44, 52], ...HANDS, inputs: [between(20, 28, { aimX: 1, aimY: 0.6, pass: true }), between(28, 90, { aimX: 1, aimY: 0.6 })] };
SCENES['keeper-throw'] = { title: 'Torwart wirft ab', shots: [56, 68, 76, 84], ...HANDS, inputs: [between(20, 58, { aimX: 1, aimY: 0.3, pass: true }), between(58, 120, { aimX: 1, aimY: 0.3 })] };
SCENES['keeper-punt'] = { title: 'Torwart schlägt ab', shots: [56, 74, 85, 92], ...HANDS, inputs: [between(20, 58, { aimX: 1, aimY: -0.15, shoot: true }), between(58, 120, { aimX: 1, aimY: -0.15 })] };
// Kept by hand: one on one, and the run-up of a penalty.
const DIVE = { focus: ['away', 0], home: [{ index: 9, x: L - 14, y: mid + 1 }], away: [{ index: 0, x: L - 1.2, y: mid }], ball: { x: L - 13.4, y: mid + 1, owner: { side: 'home', index: 9 } } };
SCENES['keeper-dive'] = { title: 'Hechtsprung', shots: [30, 38, 46, 54, 62, 74, 90, 106], ...DIVE, inputs: [between(0, 16, { aimX: 1, aimY: 0.45, shoot: true }), between(16, 40, { aimX: 1, aimY: 0.45 })] };
SCENES['keeper-duel'] = { title: 'Torwart im Duell, von Hand', focus: ['home', 0], shots: [20, 34, 44, 70], byHand: true, home: [{ index: 0, x: 3, y: 34 }], away: [{ index: 9, x: 14, y: 33 }], ball: { x: 13.5, y: 33, owner: { side: 'away', index: 9 } }, inputs: [between(8, 24, { jockey: true }), between(24, 27, { moveY: 1, shoot: true })] };
SCENES['keeper-penalty'] = { title: 'Elfmeter, von Hand gehalten', focus: ['home', 0], shots: [40, 90, 118, 140], byHand: true, home: [{ index: 0, x: 1, y: 34 }], away: [{ index: 9, x: 12, y: 34 }], ball: { x: 11, y: 34 }, restart: { phase: 'penalty', side: 'away' }, inputs: [between(112, 115, { moveY: -1, shoot: true })] };
SCENES['second-cover'] = { ...SCENES['second-press'], title: 'Zweiter Mann schließt den Raum', inputs: [between(0, 200, { jockey: true, skill: true, modifier: true })] };

// Beside the pitch: `minute` is the time of the match, `stand` the camera of the close pictures (from x, y, z to x, y, z in the scene, then the angle).
SCENES.touchline = { title: 'Seitenlinie', focus: ['home', 9], shots: [60, 200, 420, 700], minute: 20, stand: [-19, 2.6, -25, -21, 0.9, -37, 62], home: [{ index: 9, x: 45, y: 12 }], away: [{ index: 3, x: 70, y: 30 }], ball: { x: 45.6, y: 12, owner: { side: 'home', index: 9 } }, inputs: [] };
SCENES.substitution = { title: 'Einwechslung', focus: ['home', 9], shots: [30, 85, 130, 185], minute: 20, stand: [-6.6, 1.5, -33.6, -4.6, 1.1, -34.6], change: [5, 6], restart: { phase: 'throwIn', side: 'away' }, home: [{ index: 9, x: 60, y: 30 }, { index: 5, x: 40, y: 20 }, { index: 6, x: 44, y: 44 }], away: [{ index: 3, x: 64, y: 30 }], ball: { x: 70, y: 68 }, inputs: [] };

// A whole match played by the AI: all 22 players for the render figures.
SCENES.full = { title: 'Ganzes Spiel', focus: ['home', 9], shots: [240, 420, 600], full: true, home: [], inputs: [] };


const ELEVEN = { home: [{ index: 9, x: 40, y: 34 }, { index: 0, x: 4, y: 34 }, { index: 2, x: 20, y: 24 }, { index: 3, x: 20, y: 44 }, { index: 6, x: 34, y: 20 }, { index: 7, x: 36, y: 50 }],
  away: [{ index: 0, x: 101, y: 34 }, { index: 2, x: 72, y: 22 }, { index: 3, x: 72, y: 32 }, { index: 4, x: 72, y: 42 }, { index: 5, x: 60, y: 28 }, { index: 6, x: 58, y: 40 }, { index: 7, x: 55, y: 34 }, { index: 9, x: 48, y: 30 }, { index: 10, x: 48, y: 40 }] };
SCENES.standmid = { title: "Steht", focus: ["home", 9], shots: [120, 200, 240, 270, 300], ...ELEVEN, ball: { x: 40.4, y: 34, owner: { side: "home", index: 9 } }, inputs: [] };
SCENES.shieldmid = { ...SCENES.standmid, title: "Schirmt", inputs: [between(0, 900, { jockey: true })] };
SCENES.shieldline = { ...SCENES.standmid, title: "Schirmt an der Linie", shots: [240, 330, 336, 342, 348], home: [{ index: 9, x: 40, y: 67.2 }, ...ELEVEN.home.slice(1)], ball: { x: 40.4, y: 67.2, owner: { side: "home", index: 9 } }, inputs: [between(0, 900, { jockey: true })] };
SCENES.shieldcorner = { ...SCENES.shieldline, title: "Schirmt in der Ecke", shots: [380, 384, 388, 392, 396, 400, 404, 408], home: [{ index: 9, x: 104.2, y: 67.2 }, ...ELEVEN.home.slice(1)], ball: { x: 103.8, y: 67.2, owner: { side: "home", index: 9 } } };

const names = only.length ? only : Object.keys(SCENES);
const out = `tmp/review-tech/scenes/${label}`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath, args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor });
page.on('pageerror', (error) => console.error('page error:', error.message));
if (process.env['FIGURES'] === 'classic') await page.addInitScript(() => location.protocol.startsWith('http') && localStorage.setItem('pitch-legends:graphics:v1', JSON.stringify({ quality: 'auto', frameCap: 0, renderScale: 1, figures: 'classic' })));
await page.goto(`${base}/play`);
const canvas = page.locator('canvas[aria-label="Live football pitch"]');
await canvas.waitFor({ timeout: 60_000 });
await page.waitForFunction(() => document.querySelector('canvas[aria-label="Live football pitch"]')?.dataset['graphics'], undefined, { timeout: 60_000 });

await page.evaluate(() => {
  const host = window.ng.getComponent(document.querySelector('app-match'));
  host.loop = () => {};
  cancelAnimationFrame(host.raf);
  const { renderer, arcade } = host;
  renderer.setQuality('high');
  renderer.adaptQuality = () => {};
  const matchCamera = renderer.updateCamera.bind(renderer);
  let focus = null;
  renderer.updateCamera = (match, state, dt, replay) => {
    matchCamera(match, state, dt, replay);
    if (!focus) return;
    if (scene.stand) {
      const [x, y, z, lookX, lookY, lookZ, fov = 38] = scene.stand;
      renderer.camera.fov = fov;
      renderer.camera.position.set(x, y, z); renderer.camera.lookAt(lookX, lookY, lookZ);
      renderer.camera.updateProjectionMatrix();
      return;
    }
    const player = state.players.find((p) => p.id === focus);
    const x = (player.x - 52.5) * state.attackDirection, z = player.y - 34;
    renderer.camera.fov = 30;
    renderer.camera.position.set(x + 2.2, 1.75, z + 5.2);
    renderer.camera.lookAt(x, 0.9, z);
    renderer.camera.updateProjectionMatrix();
  };
  const empty = { ...arcade.previousInput };
  for (const key of Object.keys(empty)) empty[key] = typeof empty[key] === 'number' ? 0 : false;
  let current, previous, tick = 0, scene, players;
  const draw = () => renderer.render(arcade, { previous, current, alpha: 1, deltaSeconds: 1 / 60 });
  const actorOf = ([side, index]) => arcade.actors.filter((a) => a.side === side)[index];
  window.scene = {
    start(setup) {
      scene = setup; tick = 0; focus = null;
      if (arcade.phase === 'goalReplay') arcade.endReplay();
      arcade.config.assist = setup.assist ?? 'balanced';
      arcade.config.keeperControl = setup.byHand ? 'manual' : 'auto';
      arcade.controllerMode = setup.full ? 'auto' : 'human';
      if (!setup.full) arcade.setupScenario(setup);
      renderer.setHud({ ...renderer.hudView, highContrast: !!setup.contrast });
      // Buttons still held at the end of the last scene are no input of this one.
      arcade.previousInput = { ...empty };
      arcade.actionHeld = { pass: 0, through: 0, lob: 0, shoot: 0 };
      arcade.football.lastTackle = undefined;
      arcade.football.recoveryUntil = {};
      for (const actor of arcade.actors) { actor.tackleCooldown = actor.skillCooldown = 0; actor.contact = undefined; arcade.setAction(actor, 'formation', true); }
      if (!setup.celebrate) arcade.selectedPlayerId = actorOf(setup.home[0] ? ['home', setup.home[0].index] : setup.focus).player.id;
      players = actorOf(setup.focus);
      if (setup.celebrate) players.facingX = 0, players.facingY = 1;
      if (setup.run) for (const actor of arcade.actors) if (actor.active) { actor.vx = -setup.run; actor.facingX = -1; actor.intentX = actor.x - 20; }
      if (setup.hands) arcade.football.keeperHold = { id: players.player.id, sinceTick: arcade.tick };
      if (setup.flight) Object.assign(arcade.ball, setup.flight);
      if (setup.fall) {
        const [ahead, right] = setup.fall;
        arcade.setAction(players, 'fall', true);
        players.vx = players.facingX * ahead; players.vy = players.facingX * right;
        players.actionTarget = { x: players.x + players.vx, y: players.y + players.vy, z: 0 };
      }
      if (setup.minute) { arcade.elapsed = arcade.totalSeconds * setup.minute / 90; if (renderer.touchline) renderer.touchline.settled = false; }
      previous = current = arcade.renderState();
      for (let i = 0; i < 90; i++) draw();
      if (setup.change) {
        const bench = arcade.benchFor('home').filter((player) => player.positionGroup !== 'GK');
        setup.change.forEach((index, i) => arcade.substitute('home', actorOf(['home', index]).player.id, bench[i].id));
        previous = current = arcade.renderState();
        renderer.startSubstitution();
      }
    },
    advance(to) {
      for (; tick < to; tick++) {
        // The match waits while a substitution is shown.
        if (renderer.showsSubstitution) { previous = current; draw(); continue; }
        const held = Object.assign({}, empty, ...scene.inputs.filter((i) => tick >= i.from && tick < i.to).map((i) => i.command));
        previous = arcade.renderState();
        if (scene.celebrate) {
          arcade.tick++;
          for (const actor of arcade.actors) if (actor.active && actor.side === 'home' && actor.action !== 'celebrate') arcade.setAction(actor, 'celebrate');
        } else arcade.step(1 / 60, held);
        current = arcade.renderState();
        draw();
      }
      const near = arcade.actors.filter((a) => a.active && a.side === "away" && Math.hypot(a.x - players.x, a.y - players.y) < 3).map((a) => [a.player.id.slice(-4), a.action, +a.x.toFixed(2), +a.y.toFixed(2), +Math.hypot(a.vx, a.vy).toFixed(1), +a.animationDistance.toFixed(2)].join(" ")); return { man: [players.x, players.y], near, sent: arcade.football.settled?.sent?.map((i) => i.slice(-4)), action: players.action, owner: arcade.ball.ownerId === players.player.id, phase: arcade.rule.phase, tackle: arcade.football.lastTackle?.outcome };
    },
    view(close) { focus = close ? players.player.id : null; previous = current; draw(); draw(); },
    /** The hardest case: the whole pitch in view and every player in the full close-up model. */
    allNear() {
      renderer.updateCamera = () => { renderer.camera.fov = 50; renderer.camera.position.set(0, 48, 72); renderer.camera.lookAt(0, 0, 0); renderer.camera.updateProjectionMatrix(); };
      for (const model of renderer.models.values()) { model.setDetail('near'); model.setDetail = () => {}; }
    },
    measure() {
      const gl = renderer.renderer.getContext(), times = [], pixel = new Uint8Array(4);
      for (let i = 0; i < 40; i++) { const start = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); times.push(performance.now() - start); }
      times.sort((a, b) => a - b);
      const { drawCalls, triangles } = renderer.diagnostics();
      return { players: [...renderer.models.values()].filter((model) => model.mesh.visible).length, frameMs: +times[20].toFixed(1), p95Ms: +times[37].toFixed(1), drawCalls, triangles };
    },
  };
});

const report = {}, cells = [];
for (const name of names) {
  const scene = SCENES[name];
  if (!scene) throw new Error(`unknown scene ${name}`);
  await page.evaluate((setup) => window.scene.start(setup), scene);
  report[name] = { frames: [] };
  for (const tick of scene.shots) {
    const state = await page.evaluate((to) => window.scene.advance(to), tick);
    for (const close of [false, true]) {
      await page.evaluate((value) => window.scene.view(value), close);
      const file = `${name}-${tick}-${close ? 'close' : 'game'}.jpg`;
      await canvas.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 88 });
      cells.push({ file, close, caption: `${scene.title} · Tick ${tick} · ${state.action}` });
    }
    report[name].frames.push({ tick, ...state });
  }
  await page.evaluate(() => window.scene.view(false));
  report[name].render = await page.evaluate(() => window.scene.measure());
  if (scene.full) {
    await page.evaluate(() => window.scene.allNear());
    report[name].allNear = await page.evaluate(() => window.scene.measure());
  }
}
await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));

for (const close of [false, true]) {
  const sheet = await Promise.all(cells.filter((cell) => cell.close === close).map(async (cell) =>
    `<figure><img src="data:image/jpeg;base64,${(await readFile(`${out}/${cell.file}`)).toString('base64')}"><figcaption>${cell.caption}</figcaption></figure>`));
  await page.goto('about:blank');
  await page.setContent(`<style>body{margin:0;background:#111;color:#eee;font:15px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}figure{margin:0}img{width:100%;display:block}figcaption{padding:3px 6px}</style>${sheet.join('')}`);
  await page.screenshot({ path: `${out}/sheet-${close ? 'close' : 'game'}.jpg`, type: 'jpeg', quality: 85, fullPage: true });
}
await browser.close();
for (const [name, entry] of Object.entries(report)) console.log(name.padEnd(12), JSON.stringify(entry.render), entry.allNear ? `all near: ${JSON.stringify(entry.allNear)}` : '', entry.frames.map((f) => `${f.tick}:${f.action}${f.owner ? '*' : ''}${f.tackle ? `(${f.tackle})` : ''}`).join(' '));
