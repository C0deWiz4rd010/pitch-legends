export const meta = {
  name: 'pitch-legends-step',
  description: 'Build one step of Pitch Legends 4.0, review it twice independently, repair it',
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Repair' }],
}
// args: { step: 'O1', task: '...', scout: 'O', fixNote?: '...' }
const { step, task, scout, fixNote } = args
const repairNote = step === 'T1' ? T1_NOTE() : ''
function T1_NOTE() { return `A first repairer was interrupted in the middle and has already changed files (work in progress commit on this branch). Its versions and measuring scripts are in tmp/t1-repair: settled-f2/f3/f4/f7.ts are versions of settled.ts, way.ts measures a carrier at the touchline and in the corners, long.mjs prints long spells, bundle.mjs bundles; settled.ts in the tree is a little newer than f7. Compare f7 with the tree, measure both once, keep the simpler one that works, and finish. At most three further tuning rounds. Rare long spells may remain if they are named with numbers. Golden hashes, unit tests, solo:check and the 500 match balance check have to be renewed or run for the final state, and all other findings worked off.` }
const RULES = `Repository: C:\\Meine Projekte\\pitch-legends (Angular 22, three.js, deterministic football simulation in src/app/core/football). You work directly in this checkout on branch develop.
READ FIRST: docs/PITCH_LEGENDS_4_0_RESTPLAN.md, the last sections of docs/IMPLEMENTATION_4_0_LOG.md, tmp/scout-${scout}.md (findings with file and line for this step) and tmp/scout-critique.md (corrections to those findings; they win over the scout file).
SHELL: PowerShell 5.1 on Windows. git is not on PATH: prefix commands with $env:PATH="C:\\Program Files\\Git\\cmd;$env:PATH". Unit tests need $env:NODE_OPTIONS='--no-experimental-webstorage' and run as: npx ng test --watch=false --include src/app/<file>.spec.ts (several --include are allowed). E2E: PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:/Program Files/Google/Chrome/Application/chrome.exe", PLAYWRIGHT_PORT for a port of your own.
SPEED: run independent checks at the same time (Start-Job or several tool calls in one message), never one after another. Scripts you write to measure something finish in about a minute unless a longer run is needed for a reliable answer. Do not skip checks. Never run frame-time measurements beside other heavy work. At most 12 worker processes at once.
FIXED RULES
- Never commit, push, stash, reset, checkout or change branches. Never touch src/app/game/. Never edit the version. No downloads, no new dependencies.
- Simulation: fixed 60 Hz, same seed gives the same match. Randomness only from m.rng, never from previews or drawing. No Math.pow and no ** in the engine; use power and square from src/app/core/util.ts. ACTION_CONTACT_TICKS and ACTION_DURATION_TICKS stay unchanged. New m.football fields are optional, created lazily, and default when missing, so old checkpoints load. Renew golden hashes only when behaviour changes on purpose, and say so.
- Balance: 2.2 to 3.4 goals, 65 to 88 % passes, fouls near 0.7. AI and human obey the same physics.
- Interface: lime is the next step, chalk white is selected, gold is money. At least 13 px in menus. Texts through i18n.pick('de','en').
- Sound always muted in every browser you start (--mute-audio).
- three-pitch.renderer.ts is crowded: put new logic in small modules of its own.
- Own scripts and pictures go to tmp/. Stop only processes you started yourself, by id. The repository is public: no personal data in files.
- Match the style of the surrounding code; comments only where they explain a reason.
- Report honestly: what was measured, what was only looked at, what was not checked.`
const MORE = `
CURRENT WORKING RULES (they win over the ones above)
- The branch checked out now is a feature branch: stay on it. No git worktrees and no second copies of the project; to compare with the old state read files with git show into tmp/ or bundle only what is needed.
- Work that exists is never deleted, not even unfinished work. Only remove what you created yourself and can recreate. Leave tmp/ files of others alone.
- No visible windows: start browsers headless and processes hidden (-WindowStyle Hidden). Install nothing.
- Split slow commands into independent parts and run them side by side in one call, at most 12 workers in all; other projects share this computer. Every check still runs.
- Stop every server you started before you report.`
// Kept apart from MORE: the finished reviews of T1 are found again only when their prompt stays the same.
const NOW = `
- NO GRAPHICS CARD: the graphics driver of this computer is suspected of blue screens. Start browsers only through playwright.config.ts or the tools in tools/, or with browserArgs imported from tools/browser-args.mjs (it also sets VK_LOADER_LAYERS_DISABLE). Never start Chrome in another way, never remove tmp/software-gl. Frame times from such a browser say nothing about the game: compare draw calls, triangles and CPU time instead and say that real frame times were not measured.
- At most 10 worker processes; six other projects work on this computer.
- INTERRUPTIONS: this computer is restarted now and then without warning. After every finished part write in a few lines what is done, what was measured and what comes next to tmp/${step.toLowerCase()}/NOTES.md (reviewers: tmp/review-<lens>/NOTES-${step}.md), and read that file first if it exists.
- The change under work is everything since develop: git diff develop (committed work in progress, uncommitted and untracked files).`
const LATER = step === 'T1' ? '' : NOW
const REVIEW = {
  type: 'object', additionalProperties: false, required: ['verdict', 'findings', 'measured', 'notChecked'],
  properties: {
    verdict: { type: 'string' },
    findings: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['severity', 'where', 'problem', 'evidence', 'fix'], properties: { severity: { enum: ['blocker', 'major', 'minor'] }, where: { type: 'string' }, problem: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' } } } },
    measured: { type: 'string' },
    notChecked: { type: 'string' },
  },
}
const OPT = { model: 'opus', effort: 'high' }

phase('Build')
const built = fixNote
  ? await agent(`${RULES}${MORE}${NOW}\n\nStep ${step} is already built and uncommitted in the working tree (see git diff). Fix the following, then run the tests concerned:\n${fixNote}\n\nTask for context:\n${task}\n\nReturn a report: what you changed, what you measured, what stays open.`, { ...OPT, label: `fix:${step}`, phase: 'Build' })
  : await agent(`${RULES}${step === 'T1' ? '' : MORE + NOW}\n\nBUILD STEP ${step}:\n${task}\n\nWork until it is complete, with unit tests for the new rules, and run the tests concerned, npm run typecheck, styles:check, i18n:check and format:check -- --end-of-line auto. Add a concise German section to docs/IMPLEMENTATION_4_0_LOG.md in the style of the existing sections (what exists now, measurements before and after, open points). Return a report: files changed, decisions, measurements, open points.`, { ...OPT, label: `build:${step}`, phase: 'Build' })
if (!built) return { error: 'builder returned nothing' }

phase('Review')
const lens = [
  ['play', 'PLAY AND BALANCE: does it do what the task asks for the player, are the rules fair, is the simulation deterministic, are balance and saves intact, do the texts say what happens? Run the balance tools concerned when simulation code changed. Try to break it with odd input and order of events.'],
  ['tech', 'TECHNIQUE AND LOOK: correctness, leaks, disposal, per-frame allocations, shader validity, draw calls, bundle size, accessibility, test quality. Look at real pictures of the running game before and after when something visible changed (tools/scene-capture.mjs or pilot-viewer, on a dev server at a port of your own that you stop afterwards).'],
]
const reviews = await parallel(lens.map(([key, text]) => () =>
  agent(`${RULES}${MORE}${LATER}\n\nYou are an independent reviewer. An earlier review of this kind was interrupted; if tmp/review-${key}/ holds its scripts and results, look at them first and reuse what is still valid for the current files. Do NOT edit any file in src, docs, e2e or tools; scripts of your own go to tmp/review-${key}/. Another reviewer works at the same time, so use your own ports (${key === 'play' ? '4231' : '4241'}).\nReview the uncommitted change for step ${step} (git diff plus untracked files). Lens: ${text}\n\nTask:\n${task}\n\nReport only problems you confirmed in code or by running something, with evidence.`, { ...OPT, label: `review:${key}`, phase: 'Review', schema: REVIEW })))
const findings = reviews.filter(Boolean).flatMap((r) => r.findings)
log(`${findings.length} findings from ${reviews.filter(Boolean).length} reviewers`)

phase('Repair')
const repaired = findings.length
  ? await agent(`${RULES}${MORE}${NOW}${repairNote ? '\n\nNOTE: ' + repairNote : ''}\n\nTwo reviewers checked the uncommitted change for step ${step}. Task:\n${task}\n\nFindings:\n${JSON.stringify(findings, null, 1)}\n\nCheck each one against the code. Fix every confirmed blocker and major, and minors that are cheap. Do not widen the scope. Rerun the tests concerned and update the log section so that it describes the final state. Return: per finding fixed / refuted (why) / left open, plus final measurements.`, { ...OPT, label: `repair:${step}`, phase: 'Repair' })
  : 'nothing to repair'
return { built, reviews, repaired }
