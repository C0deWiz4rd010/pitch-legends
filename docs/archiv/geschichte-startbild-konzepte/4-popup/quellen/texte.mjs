export const css = `
.ui{position:absolute;color:#1b2b33}.card{right:40px;bottom:40px;width:590px;transform:rotate(-1deg)}.card .ticket{--stub:190px;--club:#f0b429}.card .ticket>*{background:linear-gradient(115deg,#ffffff,#fdfcf8 45%,#eceff0);padding:22px 24px 74px 30px}.card .ticket>.stub{padding:26px 12px 74px}.card .s{display:block}.card .t1{font-size:25px;color:#5b5138}.card .t2{font-size:44px;line-height:1;margin-top:4px}.card .b{display:block;font-size:21px;margin-top:10px;line-height:1.25}.card .stub .s{font-size:22px}.card .stub .big{font-size:50px;line-height:1.05}.card .stub .b{margin-top:2px;font-size:20px}.card .band{position:absolute;left:34px;bottom:-22px;font-size:38px;min-height:84px;padding:24px 56px 14px 52px;--s:1.25}.back{right:64px;top:52px}.back .tape{font-size:24px}
.nah .up .s,.nah .up .b{position:relative;top:-4px}.nah .sgn .s{font-size:35px}.nah .sgn .bb{font-size:24px;margin-top:3px}.turn .title .s{font-size:76px}.turn .tab .s{font-size:22px}
.handy .title .s{font-size:74px}.handy .week .s{font-size:36px}.handy .week .b{font-size:26px}.handy .season .s{font-size:25px}.handy .tab .s{font-size:27px}.handy .row{gap:5px}.handy .way.game .s{font-size:47px}.handy .way.game .bb{font-size:29px;margin-top:8px}.handy .way.game .b{font-size:27px;margin-top:6px;line-height:1.16}.handy .play .s{font-size:62px}.handy .way .s{font-size:33px}.handy .way .bb{font-size:26px;line-height:1.14;margin-top:6px}.handy .sgn .s{font-size:25px;line-height:1}.handy .sgn .bb{font-size:22px;line-height:1;margin-top:0}
.title{line-height:.9!important}.title .s{font-size:84px;letter-spacing:.005em}.title .b{font-size:22px;margin-top:2px}.week .s{font-size:42px;line-height:.95}.week .b{font-size:21px;margin-top:3px}.season .s{font-size:25px}
.way{box-sizing:border-box}.way .s{font-size:33px}.way .b,.way .bb{font-size:19px;margin-top:6px}.game .s{font-size:37px}.game .bb{font-size:21px;margin-top:5px}.game .b{font-size:18px;margin-top:5px}.play .s{font-size:44px;color:#12231a}
.tab .s{font-size:25px}.row{display:flex;align-items:center;gap:9px;flex-direction:row}.num2{background:#b62a3c;color:#fff;border-radius:50%;width:25px;height:25px;display:inline-grid;place-items:center;font:700 16px/1 var(--font-body)}
.sgn .s{font-size:27px}.sgn .b,.sgn .bb{font-size:18px;margin-top:2px}.red{color:#b3203a}`;
const tab = (t, more = '') => `<span class="row"><span class="s">${t}</span>${more}</span>`;
export const haupt = [
  ['title', '<span class="s">Unterhafen</span>', 'title c'],
  ['week', '<span class="s">Woche 3 von 8</span><span class="b">bis zum Frühlingsturnier</span>', 'week c'],
  ['season', '<span class="s">Frühling</span>', 'season c'],
  ['way-cage', '<span class="s">Käfig an der Werft</span><span class="bb">Riskant: Wer verliert, fegt.</span>', 'way'],
  ['way-game', '<span class="s">Freundschaftsspiel</span><span class="bb">gegen Gymnasium Leuchtturm</span><span class="b">Samstag 15 Uhr, Aschenplatz, Seewind</span>', 'way game'],
  ['play', '<span class="s">Zum Spiel</span>', 'play c'],
  ['way-exam', '<span class="s">Klausurwoche</span><span class="bb">Kopf voll, Beine frisch.</span>', 'way'],
  ['team', tab('Mannschaft'), 'tab light c'], ['calendar', tab('Kalender'), 'tab c'], ['events', tab('Ereignisse', '<span class="num2">2</span>'), 'tab c'],
  ['m-district', tab('Bezirk'), 'tab'], ['m-city', tab('Stadt'), 'tab'], ['m-region', tab('Region', '<i data-i="lock" data-s="18"></i>'), 'tab'], ['m-country', tab('Land', '<i data-i="lock" data-s="18"></i>'), 'tab'],
  ['s-hafen', '<span class="s">Hier bist du</span>', 'sgn light c'], ['s-rival', '<span class="s">Juri Falk</span><span class="bb"><b class="red">Rivale</b>, Kapitän, Torwart</span>', 'sgn c'], ['s-tower', '<span class="s">Gymnasium Leuchtturm</span><span class="bb">Nächster Gegner</span>', 'sgn c'],
];

const lock = '<i data-i="lock" data-s="20"></i>';
export const nah = [
  ['s-rival', '<span class="s">Juri Falk</span><span class="bb"><b class="red">Rivale</b>, Kapitän, Torwart</span>', 'sgn c'],
  ['s-tower', '<span class="s">Gymnasium Leuchtturm</span><span class="bb">Nächster Gegner</span>', 'sgn c'],
  ['s-cage', '<span class="s">Käfig an der Werft</span>', 'sgn c'], ['s-exam', '<span class="s">Klausurwoche</span>', 'sgn c'],
];
export const turn = [['title', '<span class="s">Unterhafen</span>', 'title c'], ['week', '<span class="s">Stadt</span>', 'title c'], ['season', '<span class="s">Frühling</span>', 'season c'],
  ...haupt.filter(([n]) => ['team', 'calendar', 'events'].includes(n) || n.startsWith('m-'))];
export const nahUi = `<div class="ui back"><button class="thing tape"><span>Zurück zum Atlas</span></button></div><div class="ui card"><div class="ticket"><div><span class="edge"></span><span class="s t1">Freundschaftsspiel gegen</span><span class="s t2">Gymnasium<br>Leuchtturm</span><span class="b">Hoher Ball? Lieber nicht.<br>Der Seewind köpft mit.</span></div><div class="stub"><span class="s">Samstag</span><span class="s big">15 Uhr</span><span class="b">Aschenplatz<br>Seewind</span></div></div><button class="thing band"><span>Zum Spiel</span></button></div>`;
const pd = (t, more = '') => `<span class="row"><span class="s">${t}</span>${more}</span>`;
export const handy = [
  ['title', '<span class="s">Unterhafen</span>', 'title c'], ['week', '<span class="s">Woche 3 von 8</span><span class="b">bis zum Frühlingsturnier</span>', 'week c'], ['season', '<span class="s">Frühling</span>', 'season c'],
  ['m-district', pd('Bezirk'), 'tab c'], ['m-city', pd('Stadt'), 'tab c'], ['m-region', pd('Region', lock), 'tab c'], ['m-country', pd('Land', lock), 'tab c'],
  ['way-game', '<span class="s">Freundschaftsspiel</span><span class="bb">gegen Gymnasium Leuchtturm</span><span class="b">Samstag 15 Uhr<br>Aschenplatz, Seewind</span>', 'way game'], ['play', '<span class="s">Zum Spiel</span>', 'play c'],
  ['way-cage', '<span class="s">Käfig an der Werft</span><span class="bb">Riskant: Wer<br>verliert, fegt.</span>', 'way'], ['way-exam', '<span class="s">Klausurwoche</span><span class="bb">Kopf voll,<br>Beine frisch.</span>', 'way up2'],
  ['team', tab('Mannschaft'), 'tab light c'], ['calendar', tab('Kalender'), 'tab c'], ['events', tab('Ereignisse', '<span class="num2">2</span>'), 'tab c'],
  ['s-hafen', '<span class="s">Hier bist du</span>', 'sgn light c'], ['s-rival', '<span class="s">Juri Falk</span><span class="bb"><b class="red">Rivale</b></span>', 'sgn c'], ['s-tower', '<span class="s">Gymnasium Leuchtturm</span><span class="bb">Nächster Gegner</span>', 'sgn c'],
];
