// Runs everything the CI job "quality" checks, as much as possible at the same time.
//
//   node tools/full-test.mjs                    static checks, types, unit tests, build, browser tests, frame pacing
//   node tools/full-test.mjs --gameplay         also balance, solo, movement and ball checks
//   node tools/full-test.mjs --animation        also the motion check
//   node tools/full-test.mjs --only=unit,build  only these groups: static, types, unit, build, e2e, perf, gameplay, animation
//   node tools/full-test.mjs --files=platform   only browser test files whose name contains this text
//   node tools/full-test.mjs --slots=3          browser test files at the same time (default 4)
//
// One log per task in tmp/fulltest/. A browser test file that fails is repeated once on its own and then reported as unstable,
// never silently as passed. Frame pacing and the balance timing always run with nothing else beside them.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { softwareGl } from './browser-args.mjs';

const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const value = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const only = value('only')?.split(',');
const wants = (group) => (only ? only.includes(group) : !['gameplay', 'animation'].includes(group) || has(group));

const logs = join('tmp', 'fulltest');
rmSync(logs, { recursive: true, force: true });
mkdirSync(logs, { recursive: true });

const env = { ...process.env, NG_CLI_ANALYTICS: 'false' };
delete env.CI; // CI turns on retries and softens the frame limits.
const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
const gitFolders = ['C:/Program Files/Git/cmd'].filter((folder) => existsSync(folder));
env[pathKey] = [env[pathKey], ...gitFolders].join(delimiter);
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
if (softwareGl) env.PLAYWRIGHT_SOFTWARE_GL = '1';
if (!env.PLAYWRIGHT_CHROMIUM_EXECUTABLE && existsSync(chrome)) env.PLAYWRIGHT_CHROMIUM_EXECUTABLE = chrome;

const results = [];
const NG = 'node node_modules/@angular/cli/bin/ng.js';
const PLAYWRIGHT = 'node node_modules/@playwright/test/cli.js';

function execute(name, command, extra = {}) {
  const started = performance.now();
  return new Promise((done) => {
    const child = spawn(command, { shell: true, env: { ...env, ...extra } });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      writeFileSync(join(logs, `${name}.log`), output);
      done({ name, code, output, seconds: Math.round((performance.now() - started) / 1000) });
    });
  });
}

function report(result, state = result.code === 0 ? 'ok' : 'FAILED') {
  results.push({ ...result, state });
  console.log(`${state.padEnd(8)} ${String(result.seconds).padStart(4)} s  ${result.name}`);
  if (state === 'FAILED') console.log(result.output.split('\n').slice(-40).join('\n'));
}

const run = async (name, command, extra) => report(await execute(name, command, extra));

// Node 25 and later ship an empty global localStorage that hides the one of jsdom; Node 22 in CI has none.
const webstorage = Number(process.versions.node.split('.')[0]) >= 25 ? { NODE_OPTIONS: '--no-experimental-webstorage' } : {};

const first = [];
if (wants('static')) {
  for (const script of ['version:check', 'styles:check', 'i18n:check']) first.push(run(script.replace(':', '-'), `npm run ${script}`));
  first.push(run('format-check', 'npm run format:check -- --end-of-line auto'));
}
if (wants('types')) first.push(run('typecheck', 'npm run typecheck'));
if (wants('unit')) first.push(run('unit', `${NG} test --watch=false`, { VITEST_MAX_WORKERS: '16', ...webstorage }));
if (wants('build')) {
  first.push(run('build', `node tools/write-build-info.mjs && ${NG} build --configuration production`));
}
await Promise.all(first);

const production = { PLAYWRIGHT_PRODUCTION: '1' };
const browser = (file, port) =>
  execute(`e2e-${file.replace('.spec.ts', '')}`, `${PLAYWRIGHT} test ${file} --output=tmp/fulltest/results-${port}`, {
    ...production,
    PLAYWRIGHT_PORT: String(port),
  });

const buildBroken = results.some((result) => result.name === 'build' && result.state === 'FAILED');
if (buildBroken) console.log('Browser tests skipped: the build failed.');

if (wants('e2e') && !buildBroken) {
  // The longest files first, so that no slot is left alone with one at the end.
  const longest = ['player-builder', 'match-interface', 'platform', 'game-modes', 'player-kit-seams', 'presentation', 'career-v2'];
  const rank = (file) => (longest.findIndex((name) => file.startsWith(name)) + longest.length + 1) % (longest.length + 1);
  const files = readdirSync('e2e')
    .filter((file) => file.endsWith('.spec.ts') && !file.startsWith('gameplay-performance') && file.includes(value('files') ?? ''))
    .sort((a, b) => rank(a) - rank(b));
  const failed = [];
  const slot = async (port) => {
    for (let file = files.shift(); file; file = files.shift()) {
      const result = await browser(file, port);
      if (result.code === 0) report(result);
      else failed.push({ file, result });
    }
  };
  await Promise.all(Array.from({ length: Number(value('slots') ?? 4) }, (_, index) => slot(4210 + index)));
  for (const { file, result } of failed) {
    writeFileSync(join(logs, `${result.name}.first.log`), result.output);
    const again = await browser(file, 4210);
    report(again, again.code === 0 ? 'UNSTABLE' : 'FAILED');
  }
}

if (wants('perf') && !buildBroken) report(await browser('gameplay-performance.spec.ts', 4210));

if (wants('gameplay')) {
  await run('balance-check', 'npm run balance:check');
  await run('solo-check', 'npm run solo:check');
  await Promise.all([run('movement-check', 'npm run movement:check'), run('ball-check', 'npm run ball:check')]);
}
if (wants('animation')) await run('motion-check', 'npm run motion:check');

if (softwareGl) console.log('Drawn on the processor (tools/browser-args.mjs): the frame pacing is printed, not judged.');
const failures = results.filter((result) => result.state === 'FAILED');
const unstable = results.filter((result) => result.state === 'UNSTABLE');
console.log(`\n${results.length} tasks, ${failures.length} failed, ${unstable.length} unstable. Logs: ${logs}`);
if (failures.length) console.log('Failed: ' + failures.map((result) => result.name).join(', '));
if (unstable.length) console.log('Unstable: ' + unstable.map((result) => result.name).join(', '));
process.exit(failures.length ? 1 : 0);
