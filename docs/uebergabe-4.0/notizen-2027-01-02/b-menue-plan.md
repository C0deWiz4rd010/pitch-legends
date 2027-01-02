# Port plan: "Aus der Kabine" for the whole interface

Counted on feature/4.0-training at 234421c. Numbers come from `tmp/m2/count.mjs` (Angular's own template parser, 65 components), `css-rules.mjs`, `check-kit.mjs`, a production build and two small browser probes in Chrome. Estimates are marked as estimates. Per page numbers: `tmp/m2/pages.json`. Shared kit prototype: `tmp/b1/kit/kit/`, pages: `tmp/b1/title/`.

## 0. What is there today

| Control | Count | Where it is odd |
|---|---|---|
| button | 371 in 39 files | 170 have no class at all, 124 sit in a loop |
| of these "main" (`btn--primary`) | 49 + 6 links | several lime ones on one screen, e.g. per pack in legends, per card in facilities |
| of these second rank (`btn--ghost`) | 60 + 7 links | |
| of these plain `btn` | 9 | |
| of these danger | 3 | `legends.page.html:147`, `settings.page.html:152`, `match-pause-menu.component.html:22`; `confirm-dialog.component.ts:13` switches by class |
| of these `role="tab"` | 22 | tactics has tabs without the role, `tactics.page.html:123-126` |
| of these `aria-pressed` | 71 | |
| everything else | 158 | rows, cards, slots, steppers, close marks |
| select | 47 | 13 of them in tactics, none in a hand-made list, all native |
| range / checkbox | 13 / 14 | more switches are buttons, `hud-settings.component.ts:60` (one button in a loop of 7) |
| text, search / number / colour / file | 9 / 7 / 1 / 2 | no textarea; the file inputs are hidden and clicked by a button, `start.component.html:153-154`, `settings.page.html:146` |
| link | 60 | 17 of them in shell and dashboard |
| summary / dialog / other `role=dialog` | 9 / 6 / 4 | |
| click on something that is no control | 7 | see 1.5 |

43 buttons show "selected" by class only, a screen reader hears nothing: `league:33`, `legends:107`, `player-lab:118`, `meta:17,19,45,47`, `office:95`, `quick:46-49,53-55,60`, `settings:44,52,60`, `start:33`, `tactics:43,80,123-126,165`, `training:32,89,110,120,175,181`, `transfer:47-51,69,136`, `player-detail:298,320`. The port fixes each on the way, because a kit part draws "chosen" from the aria state, not from a class.

Pages dress controls themselves in 446 rules with 1,635 declarations. That, not the templates, is the larger half of the work.

## 1. The shared parts

### 1.1 Rule

The native element stays. A part is a directive on it. It sets classes, `data-kit` and aria, never the text, never the role of a native element. Reasons, all measured or read:
- `gamepad-menu.service.ts` finds controls by a native selector list, moves by their boxes and changes native `range` and `select` itself.
- 31 e2e files find controls by role, name and label.
- `match.page.ts:463` ignores game keys while the target is an input or select.

New folder `src/app/shared/kit/`. One file per part, `kit.ts` exports `KIT`, the array of the core parts, for `imports: [KIT]`. All classes are prefixed `kit-`: 33 of the 116 class names of the prototype already mean something else in the templates (`list`, `field`, `plate`, `switch`, `slide`, `toast`, `money` ...), and a global stylesheet would hit those.

```ts
@Directive({
  selector: 'button[appBand], a[appBand]',
  host: { class: 'kit-thing kit-band', 'data-kit': 'band', '[class.kit-small]': 'appBand() === "small"', '[attr.aria-busy]': 'busy() || null' },
})
export class KitBand {
  readonly appBand = input<'' | 'small'>('');
  readonly busy = input(false);
}
```

Trap: Angular does not complain about an attribute whose directive was not imported. The button would silently stay naked. The lint in section 5 fails on that.

### 1.2 Directives on buttons and links (core, in the start bundle)

| Part | Selector | Inputs / outputs | Look | Replaces |
|---|---|---|---|---|
| KitBand | `button,a [appBand]` | `appBand: ''/'small'`, `busy` | captain's armband, lime, THE next step; one per screen, one more per open dialog | `btn--primary`, `.primary-action`, `.entry`-like starts, `.execute-button`, `.go` |
| KitTape | `button,a [appTape]` | `appTape: ''/'small'`, `busy` | strip of tape; chalk white when `aria-pressed=true` | `btn--ghost`, `btn`, most of the 158 |
| KitChalk | `button,a [appChalk]` | none | underlined word on the wall | `.quiet`, `.link`, `.back`, `.sheet-link`, close words |
| KitPocket | `button[appPocket]` | `armLabel`, `held`; output `confirmed` | red card out of the breast pocket; the second press counts, falls back after 4 s and on blur | `btn--danger`, home-made "sure?" pairs such as `confirmDiscard` in `start.component.ts:146` |
| KitPlate | `button,a [appPlate]` | `selected` (sets `aria-selected`, only with `role=tab`) | enamel plate on the rail | tabs (22 + tactics 4), `.area-tabs` |
| KitRail | `[appRail]` on the tablist | none; arrow keys, Home, End, roving tabindex | the pipe | `.tabs`; the arrow handling written by hand in `match-pause-menu.component.ts:119` |
| KitPick | `button[appPick]` | `chosen` (sets `aria-pressed`) | word with a chalk swipe | `.segmented`, `.mini-seg`, `.chip-btn`, presets, filters: the 71 pressed and most of the 43 mute ones |
| KitSnip | `button[appSnip]` | `appSnip: 'less'/'more'/'close'/'back'/'next'` draws the sign | snipped tape square | steppers `hud-settings:18,21`, `free-training:31,33`, pagers `league:61`, `dashboard:160,162`, `legends:165`, close marks |
| KitPeg | `button,a [appPeg]` | `chosen` | one row on a peg | rows: `.pcard` (`squad:86`), `.standing-row`, `.card-row`, `.bench-player`, `.target-player` |
| KitThing | `button,a [appThing]` | `chosen`, `armed` | only ring, press and sizes; the page draws the object | shirts, magnets, cards: `tactics:80`, `legends:107,118,153,242`, `.trait`, `.perk`, `.cosmetic`, `.program-card`, `.session-card` |
| KitFold | `summary[appFold]` | none | fold of a cardboard file | 9 summaries |

`KitThing` is the way out and therefore the danger. The lint prints its number per page; more than a third of a page's controls as `appThing` needs a word in the commit.

### 1.3 Form parts

Probe result (`select-probe.mjs`, Chrome 159): a native `select` with `appearance: none` wears the flap card itself, shows its own text, keeps label, keys and `selectOption`, and cuts a long German word with an ellipsis. So **the prototype's trick, a see-through select above a painted copy of its text, is dropped.** It doubled the word for `getByText` (probe: 2 instead of 1 match) and needs syncing after every `[ngModel]` change. Pages lose the half-flap animation on change; a 120 ms tilt of the card replaces it. The same holds for the checkbox: `appearance: none` plus `::before`.

| Part | Markup | Replaces |
|---|---|---|
| KitList, `select[appList]` inside `<span class="kit-list">` | wrapper only draws shelf, back card and arrow with `::before/::after` | 47 selects. Open list: `appearance: base-select` only under `@supports`, otherwise the system's list |
| KitSlide, `input[type=range][appSlide]` inside `<app-slide unit=" %">` | input stays on top with opacity 0; line, ball and value drawn below; directive writes `--p` and the ball frame on `input` and on writes from outside (`ngDoCheck` compares `value`) | 13 ranges; `<output>` is aria-hidden, the value is read from the input. Probe: Playwright's `fill` works on the see-through input |
| KitTick, `input[type=checkbox][appTick]` | directive only | 14 checkboxes |
| KitSwitch, `button[appSwitch]`, `input[type=checkbox][appSwitch]` | the fourth official's board; on/off text from CSS `attr()`, not from the DOM | the `.switch` button in a loop of 7, `match-pause-menu:20`, `controls.page.html:55` |
| KitNumber, `input[type=number][appNumber]` inside `<app-number>` | wrapper adds two snips that call `stepUp/stepDown` and send `input` and `change` | 7 number fields (`transfer:227-257`, `start:143`), snips `tabindex=-1`, because the arrows already do it |
| KitStrip, `input[appStrip], textarea[appStrip]` | directive only; error through `aria-invalid` | 9 text fields |
| KitPatch, `input[type=color][appPatch]` | cloth patch | `player-lab.page.ts:224`; the swatches `start.component.html:84` are `appThing` |

### 1.4 Components (lazy, each with its own sheet, so a page pays only for what it uses)

| Component | Inputs / outputs | Content | Replaces |
|---|---|---|---|
| `app-room` | `place`, `club` (tint layer on/off), `calm` | wall, club layer, slot; sets `data-room` | nothing yet; marks a page as converted |
| `app-page-sign` | `title`, `back` (path) | `<h1>` painted on the wall, back word | 8 `.page-head`, 9 back links; the only `h1` of the page (26 today in 24 files, `match` and `season-review` have two in branches) |
| `app-sheet` | `kind: paper/card/board/slate/taped`, `label` | slot | 72 `.card`, 15 `.panel` |
| `dialog[appSheet]` directive | `kind: note/contract/redcard/shoebox` | works together with today's `[appModal]`, does not replace it | 6 dialogs, 4 other `role=dialog` |
| `app-stroke` | `value`, `max`, `label`, `tone` | chalk line with `role=meter` | 37 bars `[style.width.%]` in 17 files, only 3 of them say their value today |
| `app-tally` | `value`, `of` | chalk strokes | points to spend, lesson counters |
| `app-money` | `value`, `signed` | gold, always with the sign of the currency | 48 `formatCoins` in 8 templates |
| `app-rate` | `value` | rating as shirt number; number first, colour second | 20 `ratingColor` in 9 files |
| `app-care` | `text` | care label as a real button with `aria-describedby` | 31 `title=` tooltips, 10 in `squad.page.html`: a phone and a controller cannot reach them today |
| `app-empty` | `picture`, `text`, slot for one tape | empty peg, empty net | 16 empty states in 9 files |
| `app-key` | `key` | printed key cap, flat, no shadow, so that it does not look like a button | 12 `kbd` in 7 files |
| `app-magnet`, `app-goal-wall`, `app-locker-nav`, `app-ticket` | page parts | | used once each, stay in the folder of their page until a second page needs them |

`app-icon` stays and gets the 55 filled shapes. 158 characters used as pictures in 33 files (`☰`, `✕`, `▶`, medals ...) become `app-icon`; the cut display font has none of them, so they would fall back to the system font in the middle of a painted word.

### 1.5 The seven clicks without a control

`dashboard.page.html:189,190` (hand-built window, `aria-label="Close"` not translated at `:191`), `player-detail.component.html:2,3` (overlay and sheet), `app.html` scrim, `league.page.html:87` and `talent-tree.component.ts:63` (points in a drawing). The first five become a native `dialog` with `appModal`, whose backdrop click closes it. The two drawings stay as `role=button` in the svg and get the focus loop as an svg shape; the lint lists them as exempt with the reason. `player-builder.spec.ts:95` looks for the exact name "Close" of the player sheet: translate and change the test in the same commit.

### 1.6 Code that hangs on class names

- `result-focus.directive.ts:20` focuses `.btn--primary` -> first look for `[data-kit="band"]`, then the old class.
- `start.component.ts:180,191-196` uses `.entry`, `.entry.active`: keep the class as a hook.
- `hud-settings.component.ts:117` arrow keys over `button` in a group; `shootout-panel.component.ts:324` `.panel`; `app.ts:68,87` `.standalone-play, .content`.
- `gamepad-menu.service.ts`: nothing to change for the parts. `[role=tablist]` keeps working with `appRail`. Two things to test: rotated plates have larger boxes (keep the tilt on the picture layer, not on the button), and the disabled ones stay skipped.

## 2. Tokens

New file `src/styles/_kit-tokens.scss` next to `_tokens.scss`. The old names stay until step 14.

| Group | Names | Fed by |
|---|---|---|
| Meaning | `--next` lime #c8fc67, `--chosen` chalk #f3f6ec, `--money` gold | fixed, never the club |
| Material | `--wall`, `--on-wall`, `--on-wall-dim`, `--paper`, `--paper-ink`, `--paper-dim`, `--enamel`, `--chalk`, `--chalk-faint` | the room; bright rooms set `.kit-bright` |
| Club | `--club`, `--club-2`, `--club-deep`, `--on-club`, `--on-club-2` | `ClubColourService` |
| Movement | `--snap`, `--soft`, `--tilt` | calm mode |
| Sizes | `--tap` 44 px, `--gap`, `--sheet-pad`, `--sign` (size of the painted heading) | container size |
| Type | `--font-sign` (cut display font, 324 characters, 14.6 kB), `--font-read` for running text; two families, no third | fixed |

**Club colours.** Today there is no global value: `--club` is set on its own in `start.component.html`, in the dashboard and in quick. New: one effect in `app.ts`, next to the one that sets the body classes, writes five values to `<html>` from `gs.playerTeam()?.visuals.kits.home`, otherwise the house colour #27a48c. `--on-club` is the better of ink and chalk by `contrastRatio` in `core/visual-identity.ts`; if neither reaches 4.5, `--club-deep` is darkened with `mixHex` until it does. White and black clubs are the two cases to test by unit test, over all kit templates. Start and quick keep overriding locally, because there the shirt on screen is not the own club. `main-menu.spec.ts` reads `--club` from `.start`: keep it there.
Club colour may be on cloth, doors, pennants, tape edges. Never on text, never as the only sign of a state, never on the armband.

**High contrast** (`body.high-contrast`). One block at the end of `_kit.scss`: pictures off on writing surfaces, ground #000 or #fff, border 2 px in the silhouette of the part, so that a plate stays a plate. No fold, no shadow, no tint layer behind text. Room picture at 25 % brightness instead of off. The old rules with `!important` for `:focus-visible` and `:disabled` in `_accessibility.scss` get `:not([data-kit])`. `forced-colors` block from the prototype moves along.
**Calm mode** (`body.reduce-motion` or the system setting). The prototype's `.calm` becomes exactly these two. `--tilt: 0`, no loops, no camera walk, state changes at once; the red card still needs two presses.
**Safe colours** (`body.safe-colors`): good/bad never by colour alone: up and down get strokes, `app-rate` prints its number.
**Large text.** `TextScaleService` zooms `app-root` and rewrites px media queries and `vh/vw` of all loaded sheets, property by property. Therefore: no viewport units inside custom properties or inside shorthands that contain `var()`; use container queries and `dvh` only in longhands. To check at 130 % on 360x640 in each step.
**Phones.** A part never has a phone version; the room decides. Tap size 44 px at any size. Two-column lists need the longest German word to fit at 360 px, otherwise one column. 13 px is the smallest type, `styles:check` keeps that.

**Running text.** The last judge found Segoe UI out of place next to the cut letters. Needed: an own readable body face, cut the same way as the display font. There is no such file yet, and the tasks so far allow no downloads. Until it exists `--font-read` is today's stack; the swap is one line. Budget 2 x 20 kB (estimate).

## 3. Order

**How old and new live side by side.** The border runs between pages, never through one. A page counts as converted only as a whole: its root is `app-room`, it has zero plain controls in the lint and zero own dress of controls. The new sheet only speaks about `kit-` classes, so an old page looks exactly as today. The global rule `.segmented button, .mini-seg button, .tabs button { ... !important }` in `styles.scss` is narrowed to `:not([data-kit])` in step 0. Shared components (dialogs, player file) are own surfaces above a page and may be ahead of it.
After step 2 an old page lies inside the new shell like a dark screen on the wall: the shell draws a board with four screws around `.content` as long as no `data-room` is inside. That is what keeps steps 3 to 11 presentable.

| Step | Content | Plain controls | Own rules | Visible |
|---|---|---|---|---|
| 0 | kit: tokens, `_kit.scss` core, directives, form parts, filled icons behind a switch, lint with baseline, CI line, test page only under `isDevMode()` at `/kit` | 0 | 0 | nothing |
| 1 | title and club founding | 36 | 31 | title, setup |
| 2 | shell (locker doors, top plates, notices, toasts) + overview | 36 | 40 | every career page gets the frame |
| 3 | squad + player file + look picker + talent tree | 33 | 51 | also visible from legends and academy |
| 4 | modes | 7 | 3 | |
| 5 | tactics | 33 | 30 | |
| 6 | transfers | 57 | 35 | |
| 7 | training | 30 | 36 | |
| 8 | office, finances, facilities, academy | 22 | 14 | four commits |
| 9 | league, season review, meta | 19 | 22 | three commits |
| 10 | quick, challenges, tutorial, free training, legends | 79 | 37 | five commits |
| 11 | player studio, controls, settings with HUD settings, handbook | 112 | 57 | four commits |
| 12 | pause menu and everything that lies over the match | 40 | 36 | |
| 13 | match preview, HUD, report, touch pads | 36 + 2 pads | 54 | |
| 14 | clear out: `.btn`, `.card`, `.chip`, `.segmented`, `!important`, `--stadium-art`, old tokens, page selectors in `_accessibility.scss` | 0 | 0 | nothing |

Sum 540 plain controls, the same as the lint's baseline. Every step: unit tests, e2e, pictures of the page in 1920x1080, 1366x768, 844x390, 390x844, 360x640, each once in contrast and at 130 %, old pages next to it once.
Steps 4 to 11 do not depend on each other and may change places. 12 before 13, because the pause menu is used from the old HUD as well.
Filled icons: the switch is the room. `app-icon` takes the filled set when its host is inside `[data-room]`; step 14 removes the lines. `icon.component.spec.ts:21-26` demands plain lines and changes in step 0 for the new set only.

**Step 1 in detail**, because it is the first one people see: the title is in the start bundle (`app.routes.ts` and `app.ts` import `StartComponent` directly). Stage code stays behind the existing lazy import of the 3D part. `.entry` keeps class, order and exact text; the painted word is the button's own text in the cut font, not a picture with the word repeated.
**Step 2 in detail**: seven areas become seven locker doors. On a phone the burger and the sliding list stay for this step; a fixed door bar at the bottom would break four tests that measure the lower edge (`career-navigation.spec.ts:28-34`, `tactics-workspace.spec.ts:27`, `training-camp.spec.ts:37`). If the bar is wanted, it comes as a commit of its own, with `padding-bottom` of `.content` equal to its height.

## 4. Pages and places

Ready: `office`, `locker`, `plain`, `plainflat`, `shelf`, `doors`, `goalwall`, `jersey`, tunnel in three formats. "New" means a new place in the room script of lane B (`tmp/b1/title/build_places.py`; while this plan was written `tools/blender/build_menu_places.py` appeared, not committed yet).

| Route | Place | The one idea of its own | Background picture |
|---|---|---|---|
| `/menu`, `/` without a save | players' tunnel | the chosen entry wears the armband | tunnel, ready |
| founding a club | tunnel, kit trolley in front | the man on stage puts on every shirt at once; name and colours are written on his number strip | tunnel, ready; trolley is a CSS part |
| `/` | coach's office | the matchday ticket is the largest thing; the board's trust is a chair that wobbles | office, ready |
| `/squad` | dressing room | every player is a peg with his shirt; the injured one has a cold bag on it, the picked one hangs in front | new `pegs` (wall with pegs, bench), can use `locker` until then |
| player file | open locker, goal wall | points are balls to shoot into the holes; a hole's price stands in chalk strokes | goalwall, jersey, ready |
| `/modes` | corridor of doors | every mode is a door; the light under it is on if something waits | doors, ready |
| `/tactics` | tactics room | magnets on a steel board; the line-up is pushed, arrows are real chalk; list fields hang as flap cards on the frame | new `tactics`: board from the front, chalk tray, ceiling light |
| `/transfer` | back room of a roadside cafe | the offer lies as a beer mat with a figure; agreed means a coffee ring as stamp | new `cafe`: table top from above, window light |
| `/training` | equipment shed | the week is a washing line with seven bibs; a session is pegged on | new `shed`: shelf, cones, line |
| `/office` | desk from above | three drawers for staff, perks, contracts; only one is open | `office` cropped to the desk, new camera |
| `/finances` | ticket booth | receipts on a spike; the sum is the till roll that gets longer | new `booth`: counter and hatch |
| `/facilities` | groundsman's workshop | the ground stands as a cardboard model; what is being built is scaffolding made of matches | new `workshop`, model as own layer with 4 levels |
| `/academy` | small pitch behind the stand | talents wait on the fence by the gate; a trial is a numbered bib | new `fence`, daylight, bright wall |
| `/league` | stand wall | slates are hung up and down; your own one is the one with fresh chalk; the map is a bus route map | `plainflat` ready, slates are parts |
| `/season-review` | trophy corridor | the season is walked along, one glass case per chapter | new `trophies` |
| `/meta` | same corridor, other end | honours board: what is not reached yet is a pale spot where a picture is missing | `trophies`, second camera |
| `/quick` | street cage | both teams are captains at the coin toss; the coin decides home and away | new `cage`, evening |
| `/challenges` | yard with goal wall | best marks are chalk lines on the wall, medals are bottle caps | `goalwall` with other crop, `plain` |
| `/tutorial` | training pitch | lessons are a row of cones, the done one lies on its side | new `pitch`, morning |
| `/free-training` | the same pitch, evening | the situation is laid out with caps on the lawn from above | `pitch`, second light |
| `/legends` | kit man's cabinet | cards are luggage tags with a polaroid; a pack is a kit bag whose zip opens | `shelf` ready |
| `/players` | tailor's room | measuring tape as the ruler of each slider; the seed is the order number on the label | new `tailor` |
| `/controls` | boot room | every device is a shoe box; the keys are printed on the lid | new `boots` |
| `/settings` | boiler room | sound is a valve with a pressure gauge, everything else a fuse board | new `boiler` |
| `/match` before kick-off | tunnel, seen from the door | the two line-ups stand in rows; the referee's whistle is the button | tunnel, other crop |
| report | dressing room afterwards | paper of tape with the best three names on the boots | `pegs`, other light |
| half-time, pause | bench by the line | fourth official's board carries the six sections; the match stays visible at the side | no picture: the frozen pitch, darkened |
| HUD | the ground itself | score as two flap plates; no other material on the pitch | no picture |
| handbook | programme booklet | two pages, one per device | paper part, no picture |

New renders: pegs, tactics, cafe, shed, booth, workshop, fence, trophies, cage, pitch, tailor, boots, boiler = 13 places, plus desk, second trophies camera, second pitch light = 16 pictures. At the 6 to 10 minutes per tunnel format noted by lane B, about 2 to 3 hours of Blender, one at a time (estimate, drafts not included).

## 5. Lint

Written and tried: `tmp/m2/check-kit.mjs`, baseline `tmp/m2/kit-baseline.json`. In step 0 it moves to `tools/check-kit.mjs` and `tools/kit-baseline.json`, `npm run kit:check`, one line in `.github/workflows/deploy.yml` after `i18n:check`. It only uses packages that are already in `node_modules`; `postcss` and `postcss-safe-parser` come in through Angular's build and should then be named in `devDependencies` with the installed version (a decision for the owner, no download needed). Without them the second number can be dropped.

It counts per file: (a) controls without the part that belongs on that element, today **540**; (b) declarations of colour, type, border on controls in the sheets of pages, today **422** (looks only at the last line of a nested selector, so it is a lower bound; compiled it is 446 rules).
It fails on: more than the baseline; less than the baseline until `--update` locks it in; `--update` with a higher number; a part that is written but not imported. Exempt with a reason: thumb pads, hidden file inputs, points in two drawings.
Tried on a small fixture: unchanged passes, one more plain button fails, update refuses it, fewer asks for the lock, missing import fails, a click on a `div` inside `@if` is found.
Not covered: bound attributes of `innerHTML`, and whether two armbands are on screen at once. The second needs an e2e check: count visible `[data-kit=band]` per route, at most one outside dialogs.

## 6. Tests that will break, and why

Names and roles survive, because the element, its text and its label stay. What breaks hangs on classes, on geometry, or on words.

| Step | Test | Why | What to do |
|---|---|---|---|
| 0 | `icon.component.spec.ts:21-26` | asks for one line path per icon | second case for filled shapes |
| 1 | `main-menu.spec.ts` | order of arrows, `.entry` text exact ("Karriere fortsetzen"), last entry inside six window sizes, no sideways scroll, `--club` on `.start`, `canvas[data-ready]` | keep hooks; two columns need up/down in reading order; 360x640 is the hard one |
| 1 | `platform.spec.ts:183` | offline `h1` named exactly "PITCH LEGENDS" | drawn logo inside the `h1` with this name |
| 1 | `sprite-renderer.spec.ts:10`, `training-camp.spec.ts:15`, `tactics-workspace.spec.ts:12` | take the FIRST button whose text has start, karriere or begin | no new button with these words before "Karriere starten" |
| 1 | `free-training.spec.ts:155` | `.guide-link[href="/tutorial"]` on the title | keep the class |
| 1 | 18 files, 22 places | "Verein gründen", "Karriere starten", placeholders, /Kürzel/, /welt-seed/ | words stay |
| 2 | `career-navigation.spec.ts:14,28-34` | seven links in `.sidebar nav`, `.topbar button` first is the burger, `.area-tabs` | keep these classes on the doors |
| 2 | `.match-stage` in 12 files | means "career is loaded" | class on the ticket, or one commit before that changes all to `data-testid="career"` (better) |
| 2 | `gameplay-ball.spec.ts:17`, `gameplay-performance.spec.ts:22`, `mobile-match-layout.spec.ts:23`, `sprite-renderer.spec.ts:12` | `.topbar a[href="/match"]` | class stays |
| 2 | `player-builder.spec.ts:73,96`, `centre-back-development.spec.ts:68`, `training-camp.spec.ts:123,132` | `.sidebar a`, first `nav a[href=...]` | order of the links stays |
| 2 | `presentation.spec.ts:18,29` | `.primary-action` inside the window, width of `.objective > i > em` | the chair replaces the bar: rewrite the second one to `role=meter` |
| 3 | `living-world.spec.ts:73`, `player-builder.spec.ts:95`, `squad-development.spec.ts` | class `active`, name "Close", `.hero-rating`, `.pcard` | ask for `aria-pressed`; translate; keep the rest |
| 3 | `rpg-sheet.spec.ts:131-156` | `g.node`, `.detail`, `button.btn--primary`, `.load svg circle` | `[data-kit=band]` |
| 4 | `free-training.spec.ts:160`, `tutorial.spec.ts` | `a.tile[href]` | keep `tile` on the door |
| 5 | `centre-back-development.spec.ts:60` | tabs found as `button`; with `role=tab` they are none | `getByRole('tab')` |
| 5 | `tactics-workspace.spec.ts:27` and below | content ends exactly at the lower edge in four windows; class `active` on presets and mode; `style.left` of a slot | no fixed bar; aria instead of class; magnets keep `left/top` inline |
| 6 | `transfer-market.spec.ts`, `squad-development.spec.ts` | `.market-shell`, `.player-row`, `.deal-dialog[open] .attribute-stack > div` is 8 | hooks stay; bars become meters inside the same `div` |
| 7 | `training-camp.spec.ts:37` and below | lower edge, `.forecast-grid > div b`, `.mobile-execute button`, no sideways scroll in the dialog | the washing line scrolls inside itself |
| 8, 9 | `career-v2.spec.ts`, `club-development.spec.ts` | counts of `.bracket-round`, `.objectives li`, `.kpis p`, `.champions .winner` | hooks stay. **No test at all opens `/meta`**: write one first |
| 10 | `game-modes.spec.ts`, `legends-progression.spec.ts`, `free-training.spec.ts:137` | `.card` with text, `.card-button[data-card-id]`, "Auf den Platz" fully in the window | hooks; height on 844x390 |
| 11 | `player-studio`, `player-kit-seams`, `player-builder` | labels, `summary` texts, button "▶ Abspielen" by exact name | icon becomes `app-icon`, name becomes "Abspielen": change test |
| 11 | `match-audio.spec.ts`, `platform.spec.ts` | slider by name, `.row kbd`, `getByRole('checkbox').uncheck()` | works with both form parts (probe) |
| 12 | `match-interface.spec.ts:23-27,117-145` | one single control over the match; nothing sticks out of its box, sideways and on every `button,input,label,h3` | pictures and hooks on `::before` only; no negative margins in the pause menu |
| 12 | `match.page.spec.ts:418-420,485-492`, `live-panels.spec.ts:48,68,103` | `.btn--primary` has the focus | change `result-focus` and tests together, or write `class="btn--primary" appBand` until step 14 |
| 12 | `shootout-panel.component.spec.ts`, `balance-qa.spec.ts:143-147` | `.go`, `.runup`, board | hooks |
| 13 | `mobile-match-layout.spec.ts`, `platform.spec.ts`, `touch-controls.component.spec.ts:33-136` | boxes of pads and score, 6, 7 and 11 pads | pads change their skin only, no size |
| 13 | `match-signatures.spec.ts` | `.lower-third`, no animation in calm mode | `animation: none`, not 1 ms |

Recommended first commit of step 0, before any look changes: replace `.btn--primary`, `.match-stage`, `.active` in tests by role, aria or `data-testid`. Then a red test afterwards means a fault and not a renamed class.

## 7. Files, sizes, loading

Measured today: start 340.60 kB raw, 86.96 kB over the wire; warning at 500 kB, error at 1 MB. One component sheet: warning 21 kB, error 24 kB; largest today transfer with 19.0 kB. The service worker fetches 4.28 MB code and 1.17 MB pictures ahead.

| Files | Size | Loading |
|---|---|---|
| kit sheet, all parts | 37.4 kB minified, 11.1 kB packed | core (about half, estimate) in `styles.css`, rest with its component |
| cut font | 14.6 kB | `/media/`, `font-display: swap`, preload in `index.html` |
| band, tape, plate x2, pocket, card, paper, board, name, pin, kick, knit, mesh, wall, svg parts | 41.5 kB in 18 files | `url()` in the sheets, built to `/media/` with a hash, fetched ahead, so they work offline |
| ball strip | 12.9 kB | with KitSlide |
| filled icons | 27.7 kB, 10.3 kB packed, lines today 2.2 kB | too much for the start: start set of 15, rest as a lazy chunk |
| logo light / dark | 12.0 / 6.5 kB | inline in the title |
| tunnel | 156 kB wide, 122 sideways, 139 upright | one format per device by `matchMedia` |
| rooms, ready | 641 kB for all 8 | one per page |
| rooms, new | 16 x at most 120 kB back + 40 kB club layer, about 1.5 to 2.5 MB (estimate) | one per page |
| title stage | 556,000 triangles wide, 342,000 upright | lazy as today |

Rules for rooms:
- They go to `public/assets/menu/rooms/` and are set by `app-room` from `document.baseURI`, as `app.ts:50` does for the stadium. NOT by `url()` in a sheet: that would land in `/media/` and be fetched ahead, all 3 MB.
- `ngsw-config.json`: new group `rooms`, `installMode: lazy`, `updateMode: lazy`, and `!/assets/menu/rooms/**` in `assets`. Offline without the picture the wall is the plain colour of `--wall` plus the kit's `wall.webp`; every page has to be readable like that. The offline test in `platform.spec.ts` opens title and quick: take this as the check.
- Two layers: picture and club mask, the mask as `multiply`. No blur, no filter on large areas, phones pay for that.
- Phones get the same picture with `object-position`; upright crops only for title, office, tactics.
- First paint: `--wall` at once, picture fades in over 120 ms, in calm mode at once. No shift, the picture is never in the flow.

Room to gain: `stadium-night.jpg` (237,684 bytes) is fetched ahead and used nowhere; `icon-512` and `icon-maskable-512` are the same 375,976 bytes twice. Taking the first out of the list and the large icons into a lazy group saves about 1.0 MB of the 1.17 MB fetched ahead. Deleting the file is the owner's decision.
Start after steps 0 to 2: about 390 to 410 kB raw (estimate), under the warning. The prototype's sheets of title (16.3 kB), player file (18.9 kB) and overview (28.6 kB, all not minified) replace today's; overview has to be split into locker nav, ticket and page, otherwise it is over the 24 kB limit before minifying. `font` and plates must be measured in the first build of step 0.

## 8. Risks

1. **The half-done weeks.** From step 2 on a dark old page hangs in a green frame. If that does not convince in the picture of step 2, publish 2 and 3 together and hold the frame back until then.
2. **Own dress wins over the kit.** Angular adds an attribute to page rules, so `.more button` beats `.kit-tape`. Cure is deleting, not `!important`. The second number of the lint shows what is left. Kit rules in `@layer`? No: unlayered page rules would then always win.
3. **Readability.** Painted surface behind text. Every room has a calm zone, contrast measured on the picture (4.5 to 1, darkest percent counts too), not on the token.
4. **Too much of a good thing.** 23 pages with one joke each. The joke sits in the page's own object, never in the control; controls are equal everywhere. Nothing on a page may move by itself for longer than 5 s.
5. **Dense pages.** Transfer (57 controls), player studio (51), legends (39), match (36), tactics (33) are work tables. There the material goes to the edge and the middle stays flat, small variants of the parts, no tilt.
6. **Long German words** in the wide cut font. Every part has to stand 24 characters at 360 px; break with `hyphens: auto`, `<html lang>` is set.
7. **Font cover.** 324 characters. Checked against all names of the eight languages: 1 of 1,216 Dutch names has a missing character, the others none. Own club and player names can contain anything: fall back per character to the reading font.
8. **Large text and the sheet rewriting** of `TextScaleService`: a new kind of rule could be skipped. Unit test with the kit sheet in step 0.
9. **Controller.** Boxes of tilted things, hidden radio inputs and the locker doors in two rows: arrow path to be walked in every step by a test on `GamepadMenuService`, no real controller so far.
10. **Firefox and Safari.** Form parts were only tried in Chrome. `border-image` on `select`, the see-through range and `appearance: none` on checkboxes need the `@cross` run in step 0.
11. **Lane A's men** on the title are a frozen pilot; the stage must take today's figures until they are accepted.
12. **Memory.** A room at 1920x1080 is about 8 MB decoded, with mask 16 MB. Only the current one may be mounted; none during play.
13. **No worktree, several lanes.** Steps 1 to 11 touch `features/`, 12 and 13 the files lane C repairs. 12 and 13 only start once that is through.

Decisions for the owner: the reading font; door bar on the phone or burger; deleting `stadium-night.jpg`; naming `postcss` in `devDependencies`; whether step 2 goes out alone.
