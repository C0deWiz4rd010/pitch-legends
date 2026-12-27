export const meta = {
  name: 'pitch-legends-parts',
  description: 'Build one step of Pitch Legends 4.0 in parts, review it three times independently, repair it',
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Repair' }],
}
// args: { step, task, scout, parts?: [{ name, points }], known?, note? }. Without parts the step counts as built and is only reviewed and repaired.
// known: a file with findings that are confirmed already; the reviewers leave them out, the repair works them off.
const { step, task, scout, known, note } = args
const parts = args.parts ?? (known ? [] : [{ name: 'all', points: 'every point of the step.' }])
const RULES = `Repository: C:\\Meine Projekte\\pitch-legends (Angular 22, three.js, deterministic football simulation in src/app/core/football). You work directly in this checkout on the feature branch that is checked out.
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
const NOW = `
- BROWSERS: start them only through playwright.config.ts or the tools in tools/, or with browserArgs imported from tools/browser-args.mjs. If the file tmp/software-gl exists, everything is drawn on the processor; frame times then say nothing about the game: compare draw calls, triangles and CPU time instead and say that real frame times were not measured.
- At most 10 worker processes; other projects may work on this computer.
- INTERRUPTIONS: the work can be interrupted without warning. After every finished part write in a few lines what is done, what was measured and what comes next to tmp/${step.toLowerCase()}/NOTES.md (reviewers: tmp/review-<lens>/NOTES-${step}.md), and read that file first if it exists.
- The change under work is everything since develop: git diff develop (committed work in progress, uncommitted and untracked files).`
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
const built = []
for (const [index, part] of parts.entries()) {
  const before = built.length ? `\n\nREPORTS OF THE PARTS BEFORE YOURS (their work is in the tree, uncommitted):\n${built.join('\n\n---\n\n')}` : ''
  const report = await agent(`${RULES}${MORE}${NOW}\n\nSTEP ${step} is built in ${parts.length} parts, one after another, in the same working tree. The whole step:\n${task}\n\nYOU BUILD PART ${index + 1} of ${parts.length}, "${part.name}": ${part.points}\nThe other parts belong to others: leave them out, but build yours so that they fit on it.${before}${note ? '\n\nNOTE: ' + note : ''}\n\nWork until your part is complete, with unit tests for the new rules, and run the tests concerned, npm run typecheck, styles:check, i18n:check and format:check -- --end-of-line auto. Add your part to one common concise German section "${step}" in docs/IMPLEMENTATION_4_0_LOG.md in the style of the existing sections (what exists now, measurements before and after, open points). Return a report: files changed, decisions, interfaces the next part needs, measurements, open points.`, { ...OPT, label: `build:${step}:${part.name}`, phase: 'Build' })
  if (!report) return { error: `builder of part ${index + 1} returned nothing`, built }
  built.push(report)
}

phase('Review')
const lens = [
  ['play', 'PLAY AND BALANCE: does it do what the task asks for the player, are the rules fair, is the simulation deterministic, are balance and saves intact, do the texts say what happens? Run the balance tools concerned when simulation code changed. Try to break it with odd input and order of events.'],
  ['tech', 'TECHNIQUE AND LOOK: correctness, leaks, disposal, per-frame allocations, shader validity, draw calls, bundle size, accessibility, test quality. Look at real pictures of the running game before and after when something visible changed (tools/scene-capture.mjs or pilot-viewer, on a dev server at a port of your own that you stop afterwards).'],
  ['newcomer', 'NEWCOMER AND CONTROL: use the finished thing in the running game like somebody who has never played it, start to end, with scripted real input in a browser: keyboard, touch (844x390 and 390x844) and a faked gamepad, German and English. Is every step understandable from what is on the screen alone, does every input do what the text says, is the next step always visible, can you leave, repeat and come back everywhere, does the focus go to the right place, is anything cut off, covered, too small or untranslated? What happens with a reload, the back button, a rebound key, a paused game? Look at your pictures yourself.'],
]
const reviews = await parallel(lens.map(([key, text]) => () =>
  agent(`${RULES}${MORE}${NOW}\n\nYou are an independent reviewer. If tmp/review-${key}/ holds scripts of earlier reviews, reuse what still fits. ${known ? 'Confirmed findings are listed in ' + known + ': do not report them again, look for what is missing there. ' : ''}Do NOT edit any file in src, docs, e2e or tools; scripts of your own go to tmp/review-${key}/. Two other reviewers work at the same time, so use at most 4 worker processes and your own port (${{ play: 4231, tech: 4241, newcomer: 4251 }[key]}).\nReview the uncommitted change for step ${step} (git diff plus untracked files). Lens: ${text}\n\nTask:\n${task}\n\nReport only problems you confirmed in code or by running something, with evidence.`, { ...OPT, label: `review:${key}`, phase: 'Review', schema: REVIEW })))
const findings = reviews.filter(Boolean).flatMap((r) => r.findings)
log(`${findings.length} findings from ${reviews.filter(Boolean).length} reviewers`)

phase('Repair')
const repaired = findings.length || known
  ? await agent(`${RULES}${MORE}${NOW}\n\nThree reviewers checked the uncommitted change for step ${step}. Task:\n${task}${known ? '\n\nFindings confirmed earlier are listed in ' + known + ': work them off too.' : ''}\n\nFindings:\n${JSON.stringify(findings, null, 1)}\n\nCheck each one against the code. Fix every confirmed blocker and major, and minors that are cheap. Do not widen the scope. Rerun the tests concerned and update the log section so that it describes the final state. Return: per finding fixed / refuted (why) / left open, plus final measurements.`, { ...OPT, label: `repair:${step}`, phase: 'Repair' })
  : 'nothing to repair'
return { built, reviews, repaired }
