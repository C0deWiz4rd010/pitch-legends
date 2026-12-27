import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:browserArgs});
const VIEWS={d:{width:1280,height:800},l:{width:844,height:390}};
const LESSONS=['move','pass','shoot','dribble','defend','setpiece'];
for(const v of process.argv[2].split(',')){
 const ctx=await browser.newContext({viewport:VIEWS[v],hasTouch:v!=='d',isMobile:v!=='d'});const page=await ctx.newPage();page.on('pageerror',e=>console.log('ERR',e.message));
 const inApp=(path)=>page.evaluate(to=>{history.pushState(null,'',to);dispatchEvent(new PopStateEvent('popstate'));},path);
 await page.goto('http://127.0.0.1:4241/');
 for(const id of LESSONS){
  await inApp('/tutorial');await page.waitForSelector('ol li');await page.locator(`li[data-lesson="${id}"] button`).click();await page.waitForSelector('app-lesson-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});await page.waitForTimeout(1500);
  const r=await page.evaluate(async()=>{
   const p=ng.getComponent(document.querySelector('app-match')),out=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),d=p.drill,cam=()=>p.renderer.camera;
   const V=cam().position.constructor;
   const proj=(x,y,z=0)=>{const q=new V(x-52.5,z,y-34).project(cam());return [+(q.x).toFixed(2),+(q.y).toFixed(2)];};
   const seen=([x,y])=>Math.abs(x)<=1&&Math.abs(y)<=1;
   for(let s=0;s<d.lesson.steps.length;s++)for(let round=0;round<(d.lesson.steps[s].onePlacement?1:Math.min(2,d.lesson.steps[s].goals));round++){
    d.step=s;d.count=round;d.lingerUntil=0;d.place();
    const times=[];for(const t of [1000,1500]){await wait(t);const m=d.markers().filter(k=>!k.done),me=p.arcade.actors.find(a=>a.player.id===p.arcade.selectedPlayerId);
     times.push({t,marks:m.map(k=>{const q=proj(k.x,k.y,k.kind==='goal'?1.2:0);return (k.kind??'cone')+' '+q+' '+(seen(q)?'IN':'OUT');}),me:proj(me.x,me.y,1),ball:proj(p.arcade.ball.x,p.arcade.ball.y)});}
    out.push([d.lesson.id,'step',s+1,'round',round,JSON.stringify(times)].join(' '));
   }return out;});
  for(const line of r)console.log(v,line);
 }
 await ctx.close();
}
await browser.close();
