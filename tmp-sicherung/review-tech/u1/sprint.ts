import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { LESSONS, TutorialController, lessonTeams } from '../../../src/app/core/football/tutorial';
import { EMPTY_MATCH_COMMAND } from '../../../src/app/models/match.model';
const l=LESSONS[0];
for(const late of [0,20,30,40,50,60,80]) for(const off of [0,.15]){ const {home,away}=lessonTeams(l); const m=new ArcadeMatch(home,away,{mode:'play',controllerMode:'human',controlledTeamId:home.id,halfMinutes:8,seed:l.seed,difficulty:'easy',assist:'balanced',autoSwitch:'receivers',playerLockId:null,weather:'clear',inputDevice:'keyboard',camera:{zoom:1,lookAhead:.18,shake:false,reducedMotion:true}} as any); const d=new TutorialController(l,m) as any; d.step=1; d.start(); let run=0,res='';
 for(let t=0;t<900&&!res;t++){ const y=run<60?off:0; m.step(MATCH_TICK,{...EMPTY_MATCH_COMMAND,moveX:1,moveY:y,aimX:1,aimY:y,sprint:run>=late}); d.afterStep(); run=d.watch.running||run; const f=d.hud().flash; if(f) res=f.en; }
 console.log('sprint pressed',(late/60).toFixed(2),'s after setting off, off line',off,'->',res,'running',(run/60).toFixed(2),'s'); }
