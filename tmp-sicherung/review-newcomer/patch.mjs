import { readFileSync, writeFileSync } from 'node:fs';
const p = 'tmp/review-newcomer/play.mjs'; let s = readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const r = (a, b) => { if (!s.includes(a)) throw new Error('missing ' + a); s = s.replace(a, b); };
r("cap = caps.filter((c) => !c.includes(' ')).at(-1);", "cap = caps.filter((c) => !c.includes(' ') || device === 'touch').at(-1) ?? lastCap; lastCap = cap;");
r('let sprintCap, shootCap;', 'let sprintCap, lastCap;');
r('await charge(24, shootCap)', 'await charge(24)');
r('await waitPlay(page);\n', "await waitPlay(page); lastCap = undefined;\n  if (device === 'gamepad') { say(id, 'before the first push:', await page.locator('app-lesson-panel p').textContent()); await page.evaluate(() => window.pad.axes(0.3, 0)); await page.waitForTimeout(250); await page.evaluate(() => window.pad.axes(0, 0)); await page.waitForTimeout(250); }\n");
r('else if (stage === 2 && !s.owner) await move(0, 0); }', 'else if (stage === 2 && !s.owner && s.tick - hold > 40) await to(s.ball); else if (stage === 2 && s.owner) await move(0, 0); }');
writeFileSync(p, s);
