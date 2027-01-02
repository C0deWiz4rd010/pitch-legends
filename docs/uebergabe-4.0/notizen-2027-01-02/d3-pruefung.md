**R6 check: the core rules hold, but some lines can be untrue. I edited nothing in src, docs, e2e or tools.** Everything of mine is in `tmp\f\check\`. The server on 4374 is stopped.

## Held up (6 careers, seeds 901-906, five seasons each, 709 matches)
- The own club had a rival in its own division at every season start, including after promotion, relegation and club changes.
- At most 3 new personal rivals a season, at most 5 rivals, at most 1 rival line per match.
- No old rival was carried over after a club change. No line named a man of ours who had left. No placeholders or double spaces.
- Save and load every tenth week gave identical final rivals, arcs, log, morale and text trace in all 6 pairs.

## Findings
1. **Medium: "last time" is untrue after the rival changes club.**
   - Place: `rivalsNextWeek`, `src/app/core/career/personal-rivals.ts`. It updates `clubId` but keeps `fresh` and `next`.
   - Evidence: seed 902, s2w13 against Oringate Town: "Letztes Mal war er der Beste. Ernst schläft seitdem bei Licht." The deed was in s1w7, when he played for another club, and we had met Oringate since. This was 1 of 39 "last time" previews. `syn.ts` reproduces it in minimal steps.
   - Cure: when `club.id !== old.clubId`, set `rival.fresh = false` and delete `rival.next`.
2. **Medium: the rival is announced although he does not play.**
   - Place: `rivalBefore` filters only on injury. The overview slip and the kick-off caption both use it.
   - Evidence: 7 of 36 previews (seeds 901, 902, 906) named a man who was not in the eleven, not injured and never came on. Example: "Beim letzten Mal hat er uns 2-mal überwunden."
   - Cure: require `opponent.formation.slots` to contain him, at least for the caption.
3. **Medium-low: a goalkeeper can get the outfield "spell" lines.**
   - Place: `deedsOf`, when the keeper is man of the match with a rating of at least 8.5 and the "wall" deed does not apply.
   - Evidence: `syn.ts` (constructed result) printed "Grant sollte Santiago Saldaña Valadez beschatten" for the opposing keeper. It did not occur in the 6 careers.
   - Cure: skip "spell" for `positionGroup === 'GK'`.
4. **Low-medium: not every club has a rival in its own division.**
   - Evidence: up to 7 of 24 clubs had none at a season start. It happens in season 1 of some careers and in some old saves too. The log says "Jeder Verein hat einen Gegner, den er in seiner Liga wirklich trifft".
   - Cause: `missingRivalries` only serves clubs with no rival at all, plus the own club.
   - Cure: correct the log sentence, or also serve clubs without a rival in their division (this adds derbies over the years).
5. **Low-medium: focus is lost after answering a question.** `document.activeElement` is `BODY` after yes or no, by mouse and by keyboard, in all window sizes. Cure: in `answer()` of `people.component.ts`, move focus to the promise line (`tabindex="-1"`) or the next control.
6. **Low: on 844x390 the "no" answer is below the fold.** Only a sliver of its tape shows (`en-844x390-question.png`, `de-844x390-question.png`). The dialog does scroll. Cure: tighter `.answers` margins below about 450 px height.
7. **Cosmetic:** in high contrast the focus ring of "yes" touches or slightly overlaps the morale line on 390 wide (`hc-390.png`).

**Outside R6:** with seed 904, the crest and kits of Orinbury Rovers change on the first load of a new career (tiers 1 and 2). It showed as "load differs in teams at week 10". I did not find the cause or whether it predates R6.

## Texts
I found no women's names and no case where German and English state different facts.

| Where | Problem | Better |
|---|---|---|
| brace, fresh 1 | "he beat us 2 times" reads as two wins; "uns überwunden" is odd | "Beim letzten Mal hat er {n}-mal gegen uns getroffen." / "Last time he scored {n} against us." |
| brace, fresh 2 | "asked whether we will be" is wrong tense | "He wants to know whether we will be standing like that again." |
| late, news 2 | "kam" reads as a substitution; "came {name}" is not English | "In Minute {n} schlug {name} zu. Danach kam nichts mehr." / "{name} struck in minute {n}. Nothing came after that." |
| late, news 3 | "Then came {name}" | "Dann traf {name}." / "Then {name} scored." |
| late, news 6 | the scoreboard joke is flat | "Sogar die Anzeigetafel wollte es nicht glauben." / "Even the scoreboard did not want to believe it." |
| late, fresh 2 | "Heute ist er pünktlich" has no point | "Beim letzten Mal traf er erst in Minute {n}. Heute will er früher Feierabend." / "Last time he did not score until minute {n}. Today he wants to get home early." |
| spell, news 1 | "On the wrong side of it." is awkward | "Sadly, he was not one of ours." |
| spell, news 5 | "ein sehr langer Schatten" does not land | "{ours} sollte {name} beschatten. Er hat ihn aus den Augen verloren, gleich zweimal." / "{ours} was meant to shadow {name}. He lost him, twice." |
| spell, since 1 | "übernehmen" is ambiguous | "{ours} will ihn heute decken. Darum gebeten hat ihn keiner." / "{ours} wants to mark him today. Nobody asked him to." |
| habit folding, later 1 | "the way he showed him now" | "Our kit man now folds the shirts the way he showed him." |
| habit boots, later 2 | "wieder geputzt", although he never did before; "die der ganzen Mannschaft" is unclear | "Diesmal hat er seiner ganzen Mannschaft die Schuhe geputzt." / "This time he has polished his whole team's boots." |
| habit uncle | the "höflich" gag comes three times (also brace news 6) | later 2: "Sein Onkel trägt jetzt unseren Schal. Ihm sei kalt, sagt er." / "He says he was cold." |
| ends joined | both lines open alike | line 2: "{name} sitzt jetzt in unserer Kabine. Das Trikot steht ihm. Das ärgert manche." / "{name} sits in our dressing room now. The shirt suits him. Some find that annoying." |
| ends quits | EN lines 2 and 3 both open "Another win" | line 3: "One more win, and {name} gave us a nod." |
| note title | "Spind / locker", but the text says "Fach / pigeonhole" | "Der Zettel im Fach" / "The note in your pigeonhole" |
| farewell no | "In a last season too." | "Even in a final season." |
| feud ask 1 | missing comma | "Entweder es hilft, oder wir brauchen einen zweiten Stuhl." |
| feud broken 1 | "changing room" here, "dressing room" elsewhere | "dressing room" |

## Checks
| Command | Result |
|---|---|
| `bash tmp/f/check/run.sh` (12 career runs of `long.cjs`) | 9 exit 0. 3 exit 1: seed 902 twice (finding 1), seed 904 reload (the crest change) |
| `node tmp/f/check/old.cjs` (the reviewer's `old.ts`, v4-v8, 15 saves) | exit 0: nobody renamed wrongly, every club has a rival, second load identical |
| `node tmp/f/check/old2.cjs` (12 saves) | exit 0: rivalries 6 to 13-16, once only, old heat kept, no field lost |
| `node tmp/f/check/syn.cjs` | exit 0, shows findings 1 and 3 |
| `ng test` on the people-career, personal-rivals, career-longrun and men-only specs | standard command exit 1 twice: compile errors in another lane's story-map files. With `--ts-config tmp/f/check/tsconfig.spec.json` (only these four): exit 0, 36/36 |
| `npm run i18n:check` | exit 0 |
| `npm run typecheck` | **exit 2** on the last run, errors only in `core/schoolworld/map/wall.spec.ts` (another lane, uncommitted). `tsc -p tsconfig.app.json` exit 0 |
| `playwright test -c tmp/f/check/pw.config.ts` (`people.pw.ts`: de and en on 1366x768, 390x844, 844x390) | exit 0, 6/6, no page errors, no text under 13 px, nothing outside the window |
| same, `hc.pw.ts` (high-contrast question) | exit 0, 3/3 |

I looked at a selection of the pictures, not all 45. Apart from findings 6 and 7, nothing was cut, overlapping or unreadable in those. The dimmed `*-question-contrast.png` shots without a dialog were taken mid-animation; `hc-*.png` replaces them.

## Not checked
- The browser runs used a dev server with `NG_BUILD_TYPE_CHECK=0` (environment variable only), because the other lane's map files did not type-check. The working tree also held other lanes' uncommitted changes.
- The existing `e2e/career-people.spec.ts` was not rerun.
- How rival lines look in the newspaper page.
- The "joined" and "left" lines occurred too rarely to say much about their truth.
- Other browsers, real phones, a controller and screen readers.
