import { readFileSync, writeFileSync } from 'node:fs';
export function edit(path, pairs) {
  let s = readFileSync(path, 'utf8'); const nl = s.includes('\r\n') ? '\r\n' : '\n';
  for (let [a, b] of pairs) { a = a.replaceAll('\n', nl); b = b.replaceAll('\n', nl); const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${path}: ${n} x ${a.slice(0, 90)}`); s = s.replace(a, () => b); }
  writeFileSync(path, s); console.log('ok', path);
}
