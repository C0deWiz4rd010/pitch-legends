# build.sh <tag>: bundles both tools with at most W (10) workers
cd "/c/Meine Projekte/pitch-legends"
for t in solo bal; do npx esbuild tmp/t2/$t.ts --bundle --platform=node --format=esm --outfile=tmp/t2/$t-$1.mjs --log-level=warning
sed -i 's/Math.min(jobs.length, availableParallelism[0-9]*(), 12)/Math.min(jobs.length, +process.env.W || 10)/; s/Math.min(jobs.length, 12, Math.max(1, availableParallelism[0-9]*() - 3))/Math.min(jobs.length, +process.env.W || 10)/' tmp/t2/$t-$1.mjs; done
grep -c "process.env.W" tmp/t2/solo-$1.mjs tmp/t2/bal-$1.mjs
