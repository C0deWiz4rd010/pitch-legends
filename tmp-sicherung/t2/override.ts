import { MATCH_TUNING } from '../../src/app/core/football/tuning';
/** TUNE='{"settled.room":10}' changes a value for a trial run; the workers inherit it. */
for (const [path, value] of Object.entries(JSON.parse(process.env['TUNE'] || '{}'))) {
  const keys = path.split('.'), last = keys.pop()!;
  const at = keys.reduce((node: any, key) => node[key], MATCH_TUNING as any);
  if (!(last in at)) throw new Error('unknown ' + path);
  at[last] = value;
}
