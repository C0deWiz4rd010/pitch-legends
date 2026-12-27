cd "/c/Meine Projekte/pitch-legends"
for x in ${@:-lab shot-lab pen-lab challenge-lab cage-shots}; do npx esbuild tmp/t4/$x.ts --bundle --platform=node --format=esm --outfile=tmp/t4/$x.mjs --log-level=error; done
