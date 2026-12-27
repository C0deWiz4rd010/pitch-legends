import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const base='http://127.0.0.1:4241', out='tmp/review-tech/u1/shots'; await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:browserArgs});
const VIEWS={d:{width:1280,height:800},l:{width:844,height:390},p:{width:390,height:844}};
const [views,locale,what]=[process.argv[2].split(','),process.argv[3],process.argv[4]];
for(const v of views){
 const ctx=await browser.newContext({viewport:VIEWS[v],hasTouch:v!=='d',isMobile:v!=='d'}); const page=await ctx.newPage(); const n=`${v}-${locale}`;
 page.on('pageerror',e=>console.log(n,'ERR',e.message)); page.on('console',m=>['error','warning'].includes(m.type())&&console.log(n,m.type(),m.text().slice(0,300)));
 const inApp=(path)=>page.evaluate(to=>{history.pushState(null,'',to);dispatchEvent(new PopStateEvent('popstate'));},path);
 const over=()=>page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('.standalone-play')?.scrollTop]);
 await page.goto(base+'/'); if(locale==='en') await page.getByRole('button',{name:'EN',exact:true}).click();
 const small=await page.evaluate(()=>0);
 const smallText=()=>page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())&&e.getClientRects().length&&parseFloat(getComputedStyle(e).fontSize)<13).map(e=>e.className+':'+e.textContent.trim().slice(0,20)+':'+getComputedStyle(e).fontSize).slice(0,6));
 if(what==='pages'){
  for(const p of ['/tutorial','/free-training','/modes','/challenges']){await inApp(p);await page.waitForTimeout(900);await page.screenshot({path:`${out}/page${p.replace('/','-')}-${n}.png`});console.log(n,p,'overflow',await over(),'small',JSON.stringify(await smallText()));}
 } else {
  const [sel,url,label]=what.startsWith('t:')?[`[data-situation="${what.slice(2)}"]`,'/free-training',what.slice(2)]:[`li[data-lesson="${what}"] button`,'/tutorial',what];
  await inApp(url);await page.waitForSelector(sel);await page.locator(sel).click(); if(what.startsWith('t:')) await page.locator('.go .btn').click();
  await page.waitForSelector(what.startsWith('t:')?'app-training-panel .panel':'app-lesson-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});await page.waitForTimeout(2500);
  await page.screenshot({path:`${out}/play-${label}-${n}.png`});
  const g=await page.locator('canvas[aria-label="Live football pitch"]').getAttribute('data-graphics');console.log(n,label,g?.slice(0,700),'small',JSON.stringify(await smallText()));
 }
 await ctx.close();
}
await browser.close();
