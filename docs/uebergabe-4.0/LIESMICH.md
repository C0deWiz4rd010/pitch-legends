# Übergabepaket Pitch Legends 4.0

Stand und Prompt stehen in [PITCH_LEGENDS_4_0_RESTPLAN.md](../PITCH_LEGENDS_4_0_RESTPLAN.md). Hier liegt, was die nächste Sitzung sonst neu erarbeiten müsste.

| Ordner oder Datei | Inhalt |
|---|---|
| `U1_BEFUNDE.md` | Bestätigte Fehler an Tutorial und freiem Training, noch keiner behoben |
| `voruntersuchung/` | Fundstellen, Risiken und Vorschläge zu U, V, W, X und Z. `scout-critique.md` berichtigt sie und hat Vorrang. Zeilennummern sind vor T entstanden, nach Namen suchen |
| `auftraege/` | Fertige Aufträge für U1 (Rest), U2, U3, V1, V2, W1, W2. Für X und Z gibt es noch keine |
| `werkzeuge/` | Workflow-Vorlage und kleine Helfer |

## Einrichten

`tmp/` ist von Git ignoriert, die Vorlage erwartet die Dateien dort. Einmal in der Git Bash im Projektordner:

```bash
npm ci
mkdir -p tmp/tasks
cp docs/uebergabe-4.0/voruntersuchung/* docs/uebergabe-4.0/werkzeuge/* tmp/
cp docs/uebergabe-4.0/auftraege/* tmp/tasks/
```

- Eine leere Datei `tmp/software-gl` hält die Testbrowser von der Grafikkarte fern. Nur anlegen, wenn der Grafiktreiber Ärger macht: Bildzeiten sind damit nicht messbar.
- Git braucht einen Namen und eine Adresse. Für dieses öffentliche Repo die noreply-Adresse von GitHub nehmen, wie in den bisherigen Commits, und nur für dieses Repo setzen.

## Ablauf je Schritt

1. Workflow `tmp/step-parts.js` starten, `args` ist der Inhalt der Auftragsdatei: bauen, drei Prüfer, reparieren. Mit `parts` (Name und Punkte) baut je ein Agent nacheinander einen Teil.
   Mit `known` gilt der Schritt als gebaut, dann wird nur geprüft und repariert; so ist `U1-rest.json` eingerichtet.
2. `node tmp/show-result.mjs <Ausgabedatei>` zeigt Befunde und Reparatur. Diff selbst lesen.
3. `node tools/full-test.mjs --gameplay`, Bilder ansehen, Restplan und Umsetzungslog anpassen.
4. Commit-Text nach `tmp/msg.txt`, dann `bash tmp/publish.sh feature/<thema> tmp/msg.txt`: Commit, Zusammenführen nach `develop`, Push.
   Liegen WIP-Commits auf dem Zweig, vorher `git reset -q --soft $(git merge-base develop HEAD) && git reset -q`.
5. `node tmp/ci-watch.mjs <ganzer Commit>` wartet, bis GitHub fertig ist.

## Nachschlagen

Notizen, Messskripte und Rohdaten der Schritte O bis U1 liegen auf dem Zweig `sicherung/2026-12-27`, siehe dessen `LIESMICH.md`.
