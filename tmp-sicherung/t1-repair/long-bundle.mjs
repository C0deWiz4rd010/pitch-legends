import { build } from 'esbuild'; await build({ entryPoints: ['tmp/t1-repair/long.ts'], outfile: 'tmp/t1-repair/long.out.mjs', bundle: true, platform: 'node', format: 'esm', logLevel: 'error' });
