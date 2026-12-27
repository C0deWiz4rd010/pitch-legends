# U1 Pruefung (Spiel und Balance), Skripte in tmp/review-play/u1 (build.mjs, lessons/training/exploits.ts)
- Absturz gefunden: Rot fuer den einzigen eigenen Mann (freies Training) -> TypeError in fouls.ts bestControlledActor().
- Herausforderung Abschluss: geradeaus ins Tor sprinten = 8/8 Gold bei 60 von 60. Noch mit altem Stand vergleichen.
- Weiter: Ecke-Lektion mit restless haengt in goalReplay, 1v1 offen: Gegner haelt Ball 48 s; danach Golden, Browser.
- Gemessen: 60 ganze Spiele alt gegen neu gleicher Hash (Balance unveraendert); Golden und 6 weitere Specs gruen (117). Abschluss: nur geradeaus rennen, nie schiessen = 30/30 Gold, alt UND neu. Freies Training Abschluss schwer: 90 von 90.
- Absturz Rot 1v1: offen ohne Torwart 39/40 Laeufe in 5 min (nur Graetschen), mit Torwart 10/40.
- Ecke-Lektion: Schuss statt Flanke = nie Rueckmeldung (165/165), Lektion steht.
- Dribbling Schritt 2: nach Pass steht der Gegner 25 s auf dem freien Ball. Ursache suchen. Danach Browser (Port 4231).
- Browser (Server 4231, serve.pid): Abschluss nur mit D/W/S/Shift = 8 Tore Gold bestaetigt; Ruecktaste bei gehaltener A-Taste: Spieler steht danach. Freier Ball: interceptTried + lastPasser laufen nie ab (alt wie neu).
- Offen: Einfrieren nach Rot im Browser zeigen, Schusstaste bei der Ecke (K war falsch), dann Bericht und Server stoppen.
