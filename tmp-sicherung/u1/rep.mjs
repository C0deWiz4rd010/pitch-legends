import fs from 'node:fs';
/** Replaces texts exactly once and keeps the line ends of the file. */
export function rep(f, pairs) {
  let s = fs.readFileSync(f, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${f}: ${n}x ${a}`); s = s.replace(a, () => b); }
  fs.writeFileSync(f, crlf ? s.replaceAll('\n', '\r\n') : s);
}
