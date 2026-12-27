cd "/c/Meine Projekte/pitch-legends"
PLAYWRIGHT_PORT=4241 node tmp/review-tech/t4/serve.mjs > tmp/review-tech/t4/serve.txt 2>&1 & P=$!
sleep 1; timeout 240 node tmp/review-tech/t4/shot.mjs > tmp/review-tech/t4/shot.txt 2>&1; kill $P; echo stopped >> tmp/review-tech/t4/shot.txt
