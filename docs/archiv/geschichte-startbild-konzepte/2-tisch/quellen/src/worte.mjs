export const CSS = `
body { position: relative; margin: 0; overflow: hidden; background: #6b4526; color: #1b2a33; }
.bild, .mann { position: absolute; inset: 0; width: 100%; height: 100%; }
.mann { filter: drop-shadow(3px 5px 6px rgb(45 22 5 / 50%)); }
.licht { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(120% 110% at 42% 46%, transparent 55%, rgb(40 20 6 / 38%) 100%); mix-blend-mode: multiply; }
.blatt { position: absolute; left: 0; top: 0; transform-origin: 0 0; display: flex; align-items: center; justify-content: center; text-align: center; font-family: var(--font-sign); mix-blend-mode: multiply; line-height: 1.02; letter-spacing: .012em; }
.kaefig, .juri, .ereignisse, .mannschaft, .termine, .jahr, .turnier { font-size: 29px; padding-top: 4px; white-space: nowrap; gap: .5em; }
.rot { color: #b3201a; font-style: normal; } .kaefig { line-height: 1.16; } .blatt small { display: block; font: 600 19px/1.1 var(--font-body); letter-spacing: 0; margin-top: 4px; } .spaeter, .nochspaeter { font: 700 18px/1 var(--font-body); white-space: nowrap; }
.stadt, .region, .land { align-items: flex-start; padding-top: 21px; font-size: 40px; color: #fbf3dc; mix-blend-mode: normal; } .kaefig { flex-direction: column; } .juri small { font-size: 20px; }
.klausur { align-items: flex-start; padding: 29px 6px 0 15px; font-size: 20px; color: #1d2f4a; } .klausur b { font-weight: 400; display: block; height: 44px; display: grid; place-content: center; }
.zettel { align-items: flex-start; justify-content: flex-start; text-align: left; padding: 24px 0 0 66px; flex-direction: column; font-family: var(--font-body); font-size: 23px; line-height: 1.3; font-weight: 600; }
.zettel h2 { font: 400 40px/1 var(--font-sign); margin: 0 0 7px; } .zettel h3 { font: 400 26px/1.1 var(--font-sign); margin: 0 0 9px; }
.haupt-menue { position: absolute; left: 20px; top: 8px; transform: rotate(-4deg); font-size: 20px; } .haupt-menue, .haupt-menue::before { --face: #1f5fae; }
.handy .kaefig, .handy .juri, .handy .ereignisse, .handy .mannschaft, .handy .termine, .handy .karten { font-size: 30px; } .handy .juri small { font-size: 26px; margin-top: 1px; } .karten { padding-top: 4px; }
.handy .klausur { font-size: 26px; padding: 35px 4px 0 20px; } .handy .zettel { padding: 26px 0 0 72px; font-size: 32px; } .handy .zettel h2 { font-size: 54px; } .handy .zettel h3 { font-size: 36px; } body.handy .binde { font-size: 84px; }
.schule { font-size: 29px; padding-top: 4px; white-space: nowrap; } .hier { font-size: 20px; padding-top: 3px; white-space: nowrap; }
.handy .juri { font-size: 27px; } .jahr { padding-right: 12px; box-sizing: border-box; font-size: 27px; }
.handy .hier { font-size: 28px; } .handy .stadt, .handy .region, .handy .land { font-size: 26px; padding-top: 7px; } .nah .klausur { font-size: 21px; }
.nah .zettel { padding: 14px 0 0 32px; font-size: 14px; } .nah .zettel h2 { font-size: 24px; margin-bottom: 4px; } .nah .zettel h3 { font-size: 15.5px; margin-bottom: 5px; } body.nah .binde { font-size: 32px; padding-right: 18px; }
.handy .jahr, .handy .hier, .handy .kaefig, .handy .ereignisse, .handy .mannschaft, .handy .termine, .handy .karten, .handy .turnier { font-size: 32px; } .handy .juri { font-size: 32px; line-height: .9; padding-top: 14px; } .handy .juri small { font: 600 31px/1 var(--font-body); } .handy .klausur { font-size: 31px; padding: 33px 4px 0 18px; } .handy .stadt, .handy .region, .handy .land { font-size: 31px; padding-top: 4px; }
.binde { font-size: 56px; color: #12231a; padding: 6px 30px 0 0; }
`;
export const WORTE = {
  haupt: {
    zettel: '<h2>Freundschaftsspiel</h2><h3>gegen Gymnasium Leuchtturm</h3><span>Samstag, 15 Uhr</span><span>Aschenplatz, Seewind</span>',
    binde: 'Zum Spiel', kaefig: '<span>Käfig an der Werft<br><i class="rot">riskant</i></span>', klausur: '<b>Klausur-<br>woche</b>', juri: '<span>Juri Falk <i class="rot">Rivale</i><small>Kapitän und Torwart</small></span>', spaeter: 'Erst aufsteigen!', nochspaeter: 'Viel später!', stadt: 'Stadt', region: 'Region', land: 'Land', ereignisse: 'Ereignisse <i class="rot">2</i>', mannschaft: 'Mannschaft', termine: 'Kalender', jahr: 'Frühling, Woche 3 von 8', turnier: 'Frühlingsturnier', hier: 'Ihr seid hier', _oben: '<div class="thing plate haupt-menue"><span>Hauptmenü</span></div>',
  },
  handy: {
    zettel: '<h2>Freundschaftsspiel</h2><h3>gegen Gymnasium Leuchtturm</h3><span>Samstag, 15 Uhr</span><span>Aschenplatz, Seewind</span>',
    binde: 'Zum Spiel', kaefig: '<span>Käfig an der Werft<br><i class="rot">riskant</i></span>', klausur: '<b>Klausur-<br>woche</b>', juri: '<span>Juri Falk <i class="rot">Rivale</i><small>Kapitän, Torwart</small></span>', ereignisse: 'Ereignisse', mannschaft: 'Mannschaft', termine: 'Kalender', karten: 'Karten', hier: 'Ihr seid hier', stadt: 'Stadt', region: 'Region', land: 'Land', jahr: 'Frühling, Woche 3 von 8', turnier: 'Frühlingsturnier',
  },
  nah: {
    kaefig: '<span>Käfig an der Werft<br><i class="rot">riskant</i></span>', klausur: '<b>Klausur-<br>woche</b>', juri: '<span>Juri Falk <i class="rot">Rivale</i><small>Kapitän und Torwart</small></span>',
    ereignisse: 'Ereignisse <i class="rot">2</i>', hier: 'Ihr seid hier', zettel: '<h2>Freundschaftsspiel</h2><h3>gegen Gymnasium Leuchtturm</h3><span>Samstag, 15 Uhr</span><span>Aschenplatz, Seewind</span>', binde: 'Zum Spiel',
    _oben: '<div class="thing plate haupt-menue"><span>Ganzer Tisch</span></div>',
  },
};
