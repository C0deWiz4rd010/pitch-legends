U1: Task w1846dciz, Run wf_2e64a9d9-15b, script tmp/step-parts.js, args tmp/tasks/U1.json, branch feature/4.0-training
WUNSCH VON NUTZER (26.12.2026): Pause nach U1. U1 fertig bauen, pruefen, testen, veroeffentlichen, dann anhalten. U2 erst auf sein Wort starten.

## PAUSE 26.12.2026 (Nutzer: "pause"), mitten in der Pruefung von U1
- Alle drei Bauteile von U1 sind fertig (Berichte: tmp/u1/reports/). Lokal als WIP-Commit auf feature/4.0-training, NICHT gepusht, develop unveraendert (924b153, GitHub gruen).
- Pruefer tech fertig: tmp/u1/reports/review-tech.json (2 major: Kamera bei Ecken, Kamera nach Wiederholung; 5 minor).
- Pruefer play und newcomer abgebrochen; Zwischenbefunde in tmp/review-play/NOTES-U1.md und tmp/review-newcomer/NOTES-U1.md (Absturz nach Rot fuer den einzigen eigenen Mann, Abschluss = geradeaus sprinten gibt Gold, Ecke-Lektion haengt nach Schuss, Pass-Lektion per Tastatur 13 von 14 ohne Rueckmeldung, Gamepad sieht anfangs Tastennamen, gehaltene Taste nach Ruecktaste tot).
- Weiter: Workflow scriptPath tmp/step-parts.js mit resumeFromRunId wf_2e64a9d9-15b und args aus tmp/tasks/U1.json (Bau und Pruefer tech kommen aus dem Speicher, play und newcomer laufen neu und lesen ihre Notizen). Geht das nicht: neuer Lauf nur mit den zwei Pruefern und der Reparatur.
- Danach node tools/full-test.mjs --gameplay, git reset --soft develop, publish.sh, ci-watch. Danach wieder anhalten (Wunsch: Pause nach U1).
