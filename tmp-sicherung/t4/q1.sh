cd "/c/Meine Projekte/pitch-legends"
for c in 1.1 1.3 1.6; do bash tmp/t4/cage.sh "cage.corridor=$c"; done > tmp/t4/cage-c.txt 2>&1
node tmp/t4/lab.mjs 360 tmp/t4/trapmix.json seed=700000 > tmp/t4/trapmix.txt 2>&1
node tmp/t4/lab.mjs 480 tmp/t4/answers2.json seed=500000 > tmp/t4/answers2.txt 2>&1
