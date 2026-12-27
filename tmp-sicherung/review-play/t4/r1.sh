cd "/c/Meine Projekte/pitch-legends/tmp/review-play/t4"
node pen-lab.mjs 1000 0.33 > pen.txt 2>&1
node shot-lab.mjs 500 > shot.txt 2>&1
node shot-lab.mjs 500 shooting=75 gk=75 > shot75.txt 2>&1
echo done > first-done.txt
node lab.mjs 480 all.json seed=700000 workers=8 > all.txt 2>&1
echo done > all-done.txt
