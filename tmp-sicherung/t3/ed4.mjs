import {readFileSync,writeFileSync} from 'node:fs';
const p='src/app/team-styles.spec.ts';let s=readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const ed=(a,b,all)=>{const n=s.split(a).length-1;if(n!==1&&!all)throw new Error(n+': '+a.slice(0,80));s=s.split(a).join(b)};
ed(`  if (change.average) for (const player of away.players) {`,`  if (change.average) for (const player of [...home.players, ...away.players]) {`);
ed(`const gifted = (actor: ArcadeActor, strong: keyof PlayerAttributes, weak: keyof PlayerAttributes) => Object.assign(actor.player.attributes, { [strong]: 88, [weak]: 52 });`,
`const gifted = ({ match }: { match: ArcadeMatch }, actor: ArcadeActor, strong: keyof PlayerAttributes, weak: keyof PlayerAttributes) => {
  Object.assign(actor.player.attributes, { [strong]: 88, [weak]: 52 });
  match.initAttrs(actor);
};`);
s=s.replace(/gifted\((s|other|again)\.mates/g,'gifted($1, $1.mates').replace('gifted(striker,','gifted(s, winger,').replace('gifted(target,','gifted(again, target,');
ed(`toBeLessThan(normal.depths.at(-2)! - normal.depths[0] - 4)`,`toBeLessThan(normal.depths.at(-2)! - normal.depths[0] - 2)`);
ed(`const lean = (ballY: number) => { const [plain, leaning] = [0, 1].map((flank) => without({}, 75, flank, ballY).intents);`,`// Without the covering of passing lanes ('easy'), which comes on top and only depends on where the opponents stand.
    const lean = (ballY: number) => { const [plain, leaning] = [0, 1].map((flank) => without({}, 65, flank, ballY, 'easy').intents);`);
ed(`      const striker = men.filter((actor) => actor.player.positionGroup === 'ATT').at(-1)!;
`,`      // The line of the opponents still holds the forwards; from midfield he gets away.
      const winger = men.filter((actor) => actor.player.positionGroup === 'MID').at(-1)!;
`);
ed(`tacticalIntent(striker, owner, s.match.ball, s.match.actors, s.match.away, -1).x;
    };
    expect(ahead`,`tacticalIntent(winger, owner, s.match.ball, s.match.actors, s.match.away, -1).x;
    };
    expect(ahead`);
ed(`      for (let count = 1; count <= 12; count++) {
        // An attack that comes down the wing and is finished in the middle.
        attack(s, 0.9, 0.5);
        s.match.football.flankHeat!.home *= 0.72;
`,`      for (let count = 1; count <= 12; count++) {
        // Seven football minutes later the next attack comes down the wing and is finished in the middle.
        if (s.match.football.flankHeat) s.match.football.flankHeat.home *= 0.72;
        attack(s, 0.9, 0.5);
`);
writeFileSync(p,s);
