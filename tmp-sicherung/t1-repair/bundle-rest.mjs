import { build } from 'esbuild';
for (const [entry, out] of [['tmp/t1/golden.ts', 'golden-final'], ['tmp/t1/checkpoints.ts', 'checkpoints-final']]) await build({ entryPoints: [entry], outfile: `tmp/t1-repair/${out}.mjs`, bundle: true, platform: 'node', format: 'esm', logLevel: 'error' });
