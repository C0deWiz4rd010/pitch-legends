import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { TrainingController, TRAINING_SITUATIONS, DEFAULT_TRAINING, trainingRequest, trainingSetup, SITUATIONS } from '../../../src/app/core/football/training';
import { restlessPlayer, begin } from '../../../tools/scenario-checks';
const mk=(s:any,seed:number)=>{const r=trainingRequest(s,seed);return new ArcadeMatch(r.home,r.away,{mode:'play',controllerMode:'human',controlledTeamId:r.home.id,halfMinutes:8,seed,difficulty:r.difficulty!,assist:'balanced',autoSwitch:'receivers',playerLockId:null,weather:'clear',inputDevice:'keyboard',camera:{zoom:1,lookAhead:.18,shake:false,reducedMotion:true}} as any)};
// used match vs fresh match: same setup, same dice, same tick => must play the same
for(const situation of TRAINING_SITUATIONS){ let diff=0, first='';
 for(let k=0;k<12;k++){
  const s:any={...DEFAULT_TRAINING,situation,players:{...DEFAULT_TRAINING.players,[situation]:{own:5,opponents:5}}};
  const a=mk(s,k+1), hands=restlessPlayer(k+50);
  a.setupScenario(trainingSetup(s,0)); for(let i=0;i<60*20+k*37;i++){ if((a.phase as string)==='goalReplay') a.setupScenario(trainingSetup(s,0)); a.step(MATCH_TICK,hands()); }
  const b=mk(s,k+1);
  // align clock and dice
  (b as any).tick=a.tick; b.elapsed=a.elapsed;
  a.setupScenario(trainingSetup(s,1)); b.setupScenario(trainingSetup(s,1));
  b.rng.restore? b.rng.restore(a.rng.snapshot() as any):0;
  const h1=restlessPlayer(99+k),h2=restlessPlayer(99+k);
  for(let i=0;i<600;i++){ if((a.phase as string)==='goalReplay'||(b.phase as string)==='goalReplay')break; a.step(MATCH_TICK,h1()); b.step(MATCH_TICK,h2());
   const pos=(m:any)=>JSON.stringify([m.ball.x,m.ball.y,m.ball.z,m.actors.map((p:any)=>[p.x,p.y,p.action])]);
   if(pos(a)!==pos(b)){diff++; const idx=a.actors.findIndex((p,j)=>p.x!==b.actors[j].x||p.y!==b.actors[j].y||p.action!==b.actors[j].action); first||=`run ${k} tick ${i} actor ${idx} ${a.actors[idx]?.action}/${b.actors[idx]?.action} rng ${JSON.stringify(a.rng.snapshot())===JSON.stringify(b.rng.snapshot())}`;break;} }
 }
 console.log(situation,'differs',diff,'/12',first);
}
// endless training
for(const situation of ['open','finishing'] as const){const s:any={...DEFAULT_TRAINING,situation,players:{...DEFAULT_TRAINING.players,[situation]:{own:10,opponents:10}}};
 const m=mk(s,3),d=new TrainingController(s,m),h=restlessPlayer(5);d.start();const cpu:number[]=[];
 for(let b=0;b<6;b++){const t=performance.now();for(let i=0;i<60*60*5;i++){m.step(MATCH_TICK,h());d.afterStep();}cpu.push(Math.round(performance.now()-t));}
 console.log(situation,'30 min, ms per 5 min',cpu,'events',m.events.length,'shotLog',m.shotLog.length,'keyframes',m.keyframes.length,'heat',Object.values(m.heatmaps).reduce((x,y)=>x+y.length,0),'minute',m.footballMinute,'attempt',d.hud().attempt,'score',m.homeScore,m.awayScore,'json kB',Math.round(JSON.stringify(m.football).length/1000), 'stoppage',JSON.stringify(m.football.stoppage));}
