import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const out='tmp/review-tech/u1/shots';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:browserArgs});
const page=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage(); page.on('pageerror',e=>console.log('ERR',e.message));
const inApp=(path)=>page.evaluate(to=>{history.pushState(null,'',to);dispatchEvent(new PopStateEvent('popstate'));},path);
const canvas=page.locator('canvas[aria-label="Live football pitch"]');
const st=async()=>JSON.parse(await canvas.getAttribute('data-match-state')); const gr=async()=>JSON.parse(await canvas.getAttribute('data-graphics'));
const go=async(sel,url,training)=>{await inApp(url);await page.waitForSelector(sel);await page.locator(sel).click();if(training)await page.locator('.go .btn').click();await page.waitForSelector(training?'app-training-panel .panel':'app-lesson-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});};
await page.goto('http://127.0.0.1:4241/');
const mode=process.argv[2];
if(mode==='corner'){ await go('[data-situation="corner"]','/free-training',true); await page.waitForTimeout(9000); await page.screenshot({path:`${out}/corner-9s.png`}); await go('li[data-lesson="setpiece"] button','/tutorial',false); await page.waitForTimeout(9000); await page.screenshot({path:`${out}/lesson6-9s.png`}); }
if(mode==='repeat'){ await go('[data-situation="open"]','/free-training',true); await page.waitForTimeout(1500); console.log('start',(await st()).x);
 await page.keyboard.down('KeyD');await page.keyboard.down('ShiftLeft');
 for(let i=0;i<40;i++){await page.waitForTimeout(400);const s=await st();if(s.x>92)break;} const s=await st();console.log('before repeat x',s.x,'fps',(await page.evaluate(()=>new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;performance.now()-t<1000?requestAnimationFrame(f):r(n)};f();}))));
 await page.screenshot({path:`${out}/rep-before.png`}); await page.keyboard.up('KeyD');await page.keyboard.up('ShiftLeft'); const t=Date.now(); await page.keyboard.press('Backspace');
 for(const ms of [0,600,1200,2000,3000]){while(Date.now()-t<ms)await page.waitForTimeout(20);await page.screenshot({path:`${out}/rep-${ms}.png`});console.log(ms,'taken at',Date.now()-t);} console.log('after',(await st()).x); }
if(mode==='leak'){ await go('[data-situation="freeKick"]','/free-training',true); await page.waitForTimeout(2000); const a=await gr(); for(let i=0;i<60;i++){await page.keyboard.press('Backspace');await page.waitForTimeout(60);} await page.waitForTimeout(1500); console.log('60 repeats',a.geometries,a.textures,'->',(await gr()).geometries,(await gr()).textures);
 // button focus: click the repeat button, then use Space / Enter as in play
 await page.locator('app-repeat-button button').click(); console.log('focus',await page.evaluate(()=>document.activeElement?.tagName+' '+document.activeElement?.getAttribute('aria-label')));
 await page.evaluate(()=>{window.__c=0;document.querySelector('app-repeat-button button').addEventListener('click',()=>window.__c++);}); await page.keyboard.press('Space');await page.waitForTimeout(150);console.log('Space clicks',await page.evaluate(()=>window.__c));await page.keyboard.press('Enter');await page.waitForTimeout(150);console.log('Enter clicks',await page.evaluate(()=>window.__c));
 // leaving and coming back: contexts and heap
 for(let i=0;i<4;i++){await go('li[data-lesson="move"] button','/tutorial',false);await page.waitForTimeout(1200);const g=await gr();console.log('lesson start',i,g.geometries,g.textures,g.drawCalls,'canvases',await page.evaluate(()=>document.querySelectorAll('canvas').length));} }
await browser.close();
