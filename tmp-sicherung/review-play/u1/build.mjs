import { build } from 'esbuild';
await build({ entryPoints: (process.argv[2] ?? 'lessons,training,exploits').split(',').map(n => `tmp/review-play/u1/${n}.ts`), bundle: true, platform: 'node', format: 'esm', outdir: 'tmp/review-play/u1', outExtension: { '.js': '.mjs' } });
