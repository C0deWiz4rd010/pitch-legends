import { readFileSync } from 'node:fs';
const [, , file, count = '40', max = '1500'] = process.argv;
const out = [];
for (const line of readFileSync(file, 'utf8').split('\n')) { if (!line) continue; let o; try { o = JSON.parse(line); } catch { continue; }
  const c = o.message?.content; if (!c) continue;
  for (const p of Array.isArray(c) ? c : [{ type: 'text', text: c }]) {
    if (p.type === 'text') out.push(`[${o.type}] ${p.text}`);
    if (p.type === 'tool_use') out.push(`[tool ${p.name}] ${JSON.stringify(p.input)}`);
    if (p.type === 'tool_result') out.push(`[result] ${typeof p.content === 'string' ? p.content : (p.content || []).map((x) => x.text || '').join('')}`);
  } }
console.log(out.length, 'entries'); console.log(out.slice(-Number(count)).map((s) => s.slice(0, Number(max))).join('\n---\n'));
