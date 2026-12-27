import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:browserArgs});
const page=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();page.on('pageerror',e=>console.log('ERR',e.message));
const inApp=(path)=>page.evaluate(to=>{history.pushState(null,'',to);dispatchEvent(new PopStateEvent('popstate'));},path);
await page.goto('http://127.0.0.1:4241/');
for(const s of ['open','oneOnOne','finishing','cross','corner','freeKick','penalty']){
 await inApp('/free-training');await page.waitForSelector(`[data-situation="${s}"]`);await page.locator(`[data-situation="${s}"]`).click();await page.locator('.go .btn').click();await page.waitForSelector('app-training-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});await page.waitForTimeout(1500);
 const r=await page.evaluate(async()=>{
  const p=ng.getComponent(document.querySelector('app-match')),m=p.arcade,out=[];const V=p.renderer.camera.position.constructor;
  const me=()=>{const a=m.actors.find(k=>k.player.id===m.selectedPlayerId);const q=new V(a.x-52.5,1,a.y-34).project(p.renderer.camera);return Math.abs(q.x)<=1&&Math.abs(q.y)<=1;};
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const programs=p.renderer.renderer.info.programs.length;
  for(let i=0;i<4;i++){
   // a goal, scored from right in front: the ball rolls over the line, and the camera has followed it
   const a=m.actors.find(k=>k.player.id===m.selectedPlayerId);m.rule=m.newRule('playing',null,m.ball.x,m.ball.y);a.x=100;a.y=34;m.ball.x=100.6;m.ball.y=34;m.ball.ownerId=null;for(let f=0;f<150;f++){m.ball.vx=m.ball.vy=0;m.ball.x=100.6;m.ball.y=30;a.x=100;a.y=31;await frame();}
   const e=m.teleportEpoch,score=m.homeScore;m.ball.lastTouch='home';m.ball.lastTouchPlayerId=a.player.id;m.ball.x=104.5;m.ball.y=34;m.ball.z=.3;m.ball.vx=20;
   let phase=new Set();for(let f=0;f<120&&m.teleportEpoch===e;f++){await frame();phase.add(m.phase);}
   const t=performance.now();let ms=-1;for(let f=0;f<400;f++){if(me()){ms=Math.round(performance.now()-t);break;}await frame();}
   out.push({goal:m.homeScore-score,phases:[...phase].join(),msUntilSeen:ms});await new Promise(r=>setTimeout(r,2500));
  }
  return JSON.stringify([out,'programs',programs,p.renderer.renderer.info.programs.length]);});
 console.log(s,r);
}
await browser.close();
