import { chromium } from '@playwright/test'; import { execSync } from 'node:child_process';
import { browserArgs } from '../tools/browser-args.mjs';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const p = await b.newPage(); await p.setContent('<canvas></canvas>');
console.log(await p.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no webgl2'; }));
console.log(execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='chrome.exe'\\" | ? { $_.CommandLine -match 'playwright_' } | % { $q=Get-Process -Id $_.ProcessId; $t=([regex]'--type=([a-z-]+)').Match($_.CommandLine).Groups[1].Value; $t + ': ' + (($q.Modules.ModuleName | ? { $_ -match 'amd|ati|atidx|d3d1|swift' }) -join ',') }"`).toString());
await b.close();
