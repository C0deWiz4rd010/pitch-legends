// node sub.mjs file.patch : blocks "@@ path", "<<<<", old, "====", new, ">>>>"; every old text must occur exactly once
import { readFileSync, writeFileSync } from 'node:fs';
const root = 'C:/Meine Projekte/pitch-legends/', out = new Map(); let path = '', mode = '', a = [], b = [], bad = 0;
for (const line of readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n').split('\n')) {
  if (!mode && line.startsWith('@@ ')) { path = line.slice(3).trim(); if (!out.has(path)) { const s = readFileSync(root + path, 'utf8'); out.set(path, { crlf: s.includes('\r\n'), s: s.replace(/\r\n/g, '\n') }); } }
  else if (line === '<<<<') { mode = 'a'; a = []; b = []; } else if (line === '====' && mode === 'a') mode = 'b';
  else if (line === '>>>>') { mode = ''; const f = out.get(path), old = a.join('\n'), n = f.s.split(old).length - 1; if (n !== 1) { bad++; console.log(`${path}: ${n} times: ${old.slice(0, 90)}`); } else f.s = f.s.replace(old, () => b.join('\n')); }
  else if (mode === 'a') a.push(line); else if (mode === 'b') b.push(line);
}
if (bad) process.exit(1);
for (const [p, f] of out) writeFileSync(root + p, f.crlf ? f.s.replace(/\n/g, '\r\n') : f.s);
console.log('ok', [...out.keys()].join(' '));
