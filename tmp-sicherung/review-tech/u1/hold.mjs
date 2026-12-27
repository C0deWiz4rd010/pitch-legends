import { chromium } from '@playwright/test';
import { browserArgs } from '../../../tools/browser-args.mjs';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:browserArgs});
const page=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();
const inApp=(path)=>page.evaluate(to=>{history.pushState(null,'',to);dispatchEvent(new PopStateEvent('popstate'));},path);
await page.goto('http://127.0.0.1:4241/');await inApp('/tutorial');await page.waitForSelector('ol li');await page.locator('li[data-lesson="move"] button').click();await page.waitForSelector('app-lesson-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});await page.waitForTimeout(1500);
const speed=()=>page.evaluate(()=>{const p=ng.getComponent(document.querySelector('app-match')),a=p.arcade.actors.find(k=>k.player.id===p.arcade.selectedPlayerId);return [a.x.toFixed(1),Math.hypot(a.vx,a.vy).toFixed(1)].join(' m, ')+' m/s';});
await page.keyboard.down('KeyD');await page.waitForTimeout(1200);console.log('holding D',await speed());await page.keyboard.press('Backspace');await page.waitForTimeout(1200);console.log('D still held, 1.2 s after Backspace',await speed());
// lesson 6, second corner
await page.keyboard.up('KeyD');await inApp('/tutorial');await page.waitForSelector('ol li');await page.locator('li[data-lesson="setpiece"] button').click();await page.waitForSelector('app-lesson-panel .panel',{timeout:90000});await page.waitForSelector('.graphics-loading',{state:'detached',timeout:90000});await page.evaluate(()=>{const d=ng.getComponent(document.querySelector('app-match')).drill;d.count=1;d.place();});await page.waitForTimeout(4000);await page.screenshot({path:'tmp/review-tech/u1/shots/lesson6-round2.png'});
await browser.close();
