# Sicherung des Arbeitsordners vom 27.12.2026

Dieser Zweig hat keine gemeinsame Geschichte mit `develop` und wird nie zusammengeführt. Er enthält die kleinen, von Hand geschriebenen Dateien aus dem Ordner
`tmp/`, den Git sonst ignoriert: Aufträge, Voruntersuchungen, Notizen der Agenten, Messskripte und Messergebnisse der Schritte O bis U1.

- Was man zum Weiterarbeiten braucht, liegt auf `develop` in `docs/uebergabe-4.0/`. Hier steht der Rest zum Nachschlagen.
- Zurückholen, im Projektordner: `git archive origin/sicherung/2026-12-27 tmp-sicherung | tar -x`, danach Gewünschtes nach `tmp/` verschieben.
- Nicht dabei: gebündelte Skripte (über 150 kB), Builds, Kopien alter Quelltexte aus der Git-Geschichte und Bilder. Die Bündel baut man aus den `.ts`-Dateien neu.
