import { edit } from './ed.mjs';
const h = { 'auto-101': ['19f0103b','88b7572b'], 'auto-303': ['3acc5b41','89790f3e'], 'auto-404': ['b0d38a42','a74b806f'], 'auto-505': ['8c2c2bec','80753747'], 'auto-606': ['782f4951','b8d3c08f'], 'auto-easy': ['980f6642','5ab69340'], 'auto-hard': ['c33959ed','03575434'], 'auto-no-effects': ['e09b25b8','42940803'], 'auto-rain': ['952f0348','9aba13da'], 'auto-small': ['1c339f81','4a0e8aa0'], 'play-assisted': ['14cde6bf','43c806f2'], 'play-manual': ['be9d62e1','69e5e1d2'] };
edit('src/app/engine-golden.spec.ts', Object.entries(h).map(([k, [a, b]]) => [`'${k}': '${a}'`, `'${k}': '${b}'`]));
edit('src/app/balance-qa.spec.ts', [[`    // About 86 with the talents generated players start with (3 matches, so it moves a little); the unfixed engine had over 100.
    expect(shots / 3).toBeLessThan(92);`, `    // Since a small goal counts as a small one and shots wait for a better chance there are about 20 (3 matches, so it moves a little).
    expect(shots / 3).toBeLessThan(45);`]]);
edit('src/app/shared/tactic-labels.ts', [
["Lässt den Ball laufen. Steh eng, damit er nicht durch die Mitte kommt, und spiel nach Ballgewinn mit hohem Tempo.", "Lässt den Ball laufen. Spiel nach Ballgewinn mit hohem Tempo, bevor er sich geordnet hat."],
["Keeps the ball moving. Stay narrow to block the middle and play at a high tempo once you win it.", "Keeps the ball moving. Play at a high tempo once you win it, before they are back in shape."],
["Jagt den Ball schon weit vorn. Spiel schnell ab: Zögern und lange Bälle nützen ihm.", "Jagt den Ball schon weit vorn. Spiel mit hohem Tempo und rück mit hoher Linie nach, dann findet er weniger Platz."],
["Hunts the ball high up the pitch. Pass quickly: dwelling on it and long balls play into their hands.", "Hunts the ball high up the pitch. Play at a high tempo and push up with a high line to leave less space."],
["Wartet tief und sprintet nach Ballgewinn los. Halte dein Team eng zusammen, dann findet er weniger Platz.", "Wartet tief und sprintet nach Ballgewinn los. Spiel nicht zu breit, sonst fehlen dir Leute, wenn er losläuft."],
["Waits deep and sprints off after winning the ball. Keep your team narrow to leave less space.", "Waits deep and sprints off after winning the ball. Do not play too wide, or you are short of men when they break."],
["Steht tief und eng. Außen herum bringt wenig: Bleib eng und spiel mit kurzen Wegen durch die Mitte.", "Steht tief und eng. Schieb mit hoher Linie nach, bleib eng und spiel durch die Mitte."],
["Sits deep and narrow. Going round the outside gains little: stay narrow and combine through the middle.", "Sits deep and narrow. Push up with a high line, stay narrow and play through the middle."],
["Kommt über außen und flankt früh. Bleib in der Mitte eng, dort kommen die Flanken an.", "Kommt über außen und flankt früh. Bleib in der Mitte eng, dort kommen die Flanken an, und spiel mit hohem Tempo."],
["Comes down the wings and crosses early. Stay narrow in the middle, that is where the crosses land.", "Comes down the wings and crosses early. Stay narrow in the middle, that is where the crosses land, and play at a high tempo."]]);
