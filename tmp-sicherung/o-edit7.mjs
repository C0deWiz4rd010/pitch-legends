import { readFileSync, writeFileSync } from 'node:fs';
const swap = (file, pairs) => { let text = readFileSync(file, 'utf8'); for (const [a, b] of pairs) { if (text.split(a).length !== 2) throw new Error(file + ' ' + a); text = text.replace(a, () => b); } writeFileSync(file, text); };
swap('src/app/features/match/player-material.ts', [
  ['  float surfaceHeight = 0.0;\n  if (weaveFade > 0.0) {', '  float surfaceHeight = 0.0, grainScale = dot(grain, vec3(13.0, 9.0, 14.0));\n  // Given gradients let the graphics card really skip the three samples; with its own ones it takes them at every distance.\n  vec3 gx = dFdx(vBind) * grainScale, gy = dFdy(vBind) * grainScale;\n  if (weaveFade > 0.0) {'],
  ['    vec3 at = vBind * dot(grain, vec3(13.0, 9.0, 14.0));\n    vec3 height = texture2D(surfaceMap, at.zy).rgb * side.x + texture2D(surfaceMap, at.xz).rgb * side.y + texture2D(surfaceMap, at.xy).rgb * side.z;',
    '    vec3 at = vBind * grainScale;\n    vec3 height = textureGrad(surfaceMap, at.zy, gx.zy, gy.zy).rgb * side.x + textureGrad(surfaceMap, at.xz, gx.xz, gy.xz).rgb * side.y + textureGrad(surfaceMap, at.xy, gx.xy, gy.xy).rgb * side.z;'],
]);
swap('tmp/o-paired.mjs', [
  ["window.burst = (count) => {", `const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    window.gpu = async (count) => { const times = []; for (let i = 0; i < count; i++) { const query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 0)); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(query); } return times; };
    window.burst = (count) => {`],
  ["window.burst(14))", "window[KIND](14))".replace('KIND', "'__KIND__'")],
]);
let text = readFileSync('tmp/o-paired.mjs', 'utf8');
text = text.replace("window['__KIND__'](14))", "window[kind](14), kind)").replace('() => window[kind]', '(kind) => window[kind]').replace("rounds = '40'] =", "rounds = '40', kind = 'burst'] =");
writeFileSync('tmp/o-paired.mjs', text);
