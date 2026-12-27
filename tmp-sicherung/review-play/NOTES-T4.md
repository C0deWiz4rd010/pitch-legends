T4 review (play and balance), own folder tmp/review-play/t4. Read all diffs. Running: fresh bundles, settings lab with new seeds, penalties, shots.
pen.txt/shot.txt reproduce builder numbers (real squad 18/20 m power 7.2/6.4 %, disclosed). Shoot-out middle 78.8 v corner 75.7. Next: stopper.ts (solo bot that stops at 19 m and shoots, new v old), odd.ts (determinism, checkpoints, odd input), appeal.ts (when does the trap stand still: throw-ins?), all.txt = every single setting 480 matches.
odd.txt/odd-old.txt: restore differs 2/20 new v 5/20 develop (old problem). appeal.txt: trap stands still 6x a match; 70 of 372 times on a goal kick or throw-in (no offside there). so.txt: shoot-out middle 1-3 points better at all ratings, not clear.
RUNNING: all.txt (lab 480, seed 700000), stopper new/old (solo bot that stops at 14-20 m)
stopper.txt: stopping and shooting gives 0.8-1.3 goals, no exploit. Specs of T4 72/72 pass. Rule code confirms: restarts clear offsideCandidates for goal kick/throw-in/corner but `appeals` (carrier.ts) does not look. NEXT: all.txt, hints.json (fresh seeds 900000), cage.ts stamina
all.txt (seed 700000): trap 1.56 v base 1.34; narrow 1.36; no other single setting above 1.48. cage: stamina at end 63 v 73 before, never under 25. RUNNING: trap2.txt (1920, seed 1200000), then hints.txt (seed 900000)
trap2.txt: trap 1.51 v base 1.33 (1920 each) = +0.18, claimed +0.10. Running hints.txt
hints.txt holds (wing only +0.07). Checking appeal.ts control with trap off, then report.
appeal2: only 4 of 374 stands on goal kick/throw-in (first estimate was wrong). Last run: styles2.txt fresh seeds for possession/low-block, then report
DONE, reporting. No server was started.
