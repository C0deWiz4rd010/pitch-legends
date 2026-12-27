# ab.sh name [json]: solo cells that matter for one set of tuning values
for t in solo bal; do npx esbuild tmp/t1/ab-$t.ts --bundle --platform=node --format=esm --outfile=tmp/t1/ab-$t-$1.mjs --log-level=error; done
SETTLED=${2:-"{}"} node tmp/t1/ab-solo-$1.mjs ${N:-24} ${CELLS:-normal,hard,easy,normal:low,normal:high,hard:low,hard:high} ${STY:-circle,stand,shield} > tmp/t1/ab-$1.txt
echo "== $1 $2"; sed 's/shots.*on the ball/ob/' tmp/t1/ab-$1.txt
