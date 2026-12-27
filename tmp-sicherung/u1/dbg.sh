npx esbuild tmp/u1/dbg.ts --bundle --platform=node --format=esm --outfile=tmp/u1/dbg.mjs --log-level=error && node tmp/u1/dbg.mjs "$@"
