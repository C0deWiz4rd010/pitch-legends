import { rep } from './rep.mjs';
rep('src/app/core/football/tutorial.ts',[["            home: [{ index: PASSER, x: 50, y: MID }, { index: STRIKER, x: 60, y: MID + side * 9 }],\n            away: [{ index: KEEPER, x: L - 2, y: MID }, { index: BACK, x: 65, y: MID - side * 4 }],\n            ball: { x: 50.6,",
"            home: [{ index: PASSER, x: 36, y: MID }, { index: STRIKER, x: 45, y: MID + side * 9 }],\n            // They stand deep, so that nobody is offside however long the player waits.\n            away: [{ index: KEEPER, x: L - 2, y: MID }, { index: BACK, x: L - 10, y: MID - 6 }, { index: OTHER_BACK, x: L - 10, y: MID + 6 }],\n            ball: { x: 36.6,"],
["[zone(74, MID + (watch","[zone(60, MID + (watch"]]);
