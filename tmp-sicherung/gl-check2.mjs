import { chromium } from '@playwright/test'; import { execSync } from 'node:child_process';
const S=['--mute-audio','--disable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const V={
 base:[S,{}],
 loaderDisable:[S,{VK_LOADER_DRIVERS_DISABLE:'*amd*'}],
 noWebgpu:[[...S,'--disable-features=WebGPU,WebGPUService,SkiaGraphite,Vulkan','--disable-vulkan-surface'],{}],
 onlyDisableGpu:[['--mute-audio','--disable-gpu','--enable-unsafe-swiftshader'],{}],
 noSoftVk:[['--mute-audio','--disable-gpu','--use-gl=angle','--use-angle=swiftshader-webgl','--enable-unsafe-swiftshader'],{}],
};
for (const [n,[args,env]] of Object.entries(V)) {
 const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args, env:{...process.env,...env} });
 const p = await b.newPage(); await p.setContent('<canvas></canvas>');
 const r = await p.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no webgl2'; });
 await p.waitForTimeout(1500);
 const m = execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='chrome.exe'\\" | ? { $_.CommandLine -match 'playwright_' -and $_.CommandLine -match 'gpu-process' } | % { $_.ProcessId; ((Get-Process -Id $_.ProcessId).Modules.FileName | ? { $_ -match 'amd|ati|d3d|vulkan|swift|dxgi' }) }"`).toString().trim().replace(/\r?\n/g,' ; ');
 console.log(n,'|',r.slice(0,60),'|',m); await b.close();
}
