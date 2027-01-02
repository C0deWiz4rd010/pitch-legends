# R6 Menschen und Rivalen (Spur D3), Port 4371
- Teil 1 FERTIG + committet: Patch match.page, Vorschau (strangers), match-handover.spec.ts, e2e/left-match.spec.ts (2 gruen), story e2e 3 gruen. Helfer tmp/f/t.sh (unit), tmp/f/e.sh (e2e), tmp/f/edit.py
- Teil 4 FERTIG: female-sounding-names.ts (70 Namen), Golden-Hashes mit/ohne Liste 15 von 15 gleich (tmp/f/gold.ts). Offen: Falba (Golden-Mann), Wunsch an Spur E eingetragen.
- Karriere-Teil FERTIG + committet: 6955db9, be2c625, 1badc90, 86680f0 (Reparatur von 6955db9), 99288dc, Log. Pruefer: tmp/f/r6/long.mjs (lange Karrieren), econ.ts (Geld), mix.mjs (HEAD + eigene Dateien), tc-head.cjs (Typen eines Commits).

## R6 Reparaturen nach Pruefbericht (Spur D3, 02.01. nachmittags, Port 4375)
Fertig und committet (Punkte 1-9 aus tmp/f/check/BERICHT.md):
- f4f6536 Punkte 1-3 (Wechsel loescht "letztes Mal", Rivale nur aus der Gegner-Elf, kein Torwart-"spell")
- 8803e22 Punkt 9 (gleiche Wappen: neue Karriere trennt sie sofort, separateCrests)
- 055d4f9 Punkte 5-7 (Fokus nach Antwort, 844x390 beide Antworten, Fokusring)
- 61f2b4a Punkte 4 und 8 (Texte, Logsatz). ACHTUNG: dieser Commit enthaelt auch den damals noch uncommitteten Abschnitt "M3. Raeume der Karriereseiten: die uebrigen zwoelf" in docs/IMPLEMENTATION_4_0_LOG.md (andere Spur). Nichts verloren.
Offen in R6: nichts aus dem Bericht. Gesehen, nicht geaendert: der eigene Kader bekommt beim ersten Laden `training` dazu (migrateToV7), kein Aussehen.
Nachpruefen:
- Units: NODE_OPTIONS=--no-experimental-webstorage npx ng test --watch=false --ts-config tmp/f/fix2/tsconfig.spec.json mit --include fuer people-career, personal-rivals, career-longrun, men-only, lower-third (53/53)
- 12 Karrierelaeufe: npx esbuild tmp/f/fix2/long.ts --bundle --platform=node --outfile=tmp/f/fix2/long.cjs; bash tmp/f/fix2/run.sh (etwa 5 min, alle EXIT 0); ebenso syn/vis/old/old2/looks .ts
- Browser: npm start -- --host 127.0.0.1 --port 4375; PLAYWRIGHT_PORT=4375 npx playwright test e2e/career-people.spec.ts (5/5); npx playwright test -c tmp/f/fix2/pw.config.ts (9/9)
