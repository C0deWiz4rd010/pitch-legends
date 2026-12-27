cd "/c/Meine Projekte/pitch-legends/tmp/t4"
P=${1:-before}; B=${2:-bal-old.mjs}; S=${3:-sol-old.mjs}
node $B 500 > $P-default.txt 2>&1
node $B 500 --small 600 > $P-small.txt 2>&1
node $B 500 --gap > $P-gap.txt 2>&1
node $B 500 --difficulty easy > $P-easy.txt 2>&1
node $B 500 --difficulty hard > $P-hard.txt 2>&1
node $B 500 --styles > $P-styles.txt 2>&1
node $S > $P-solo.txt 2>&1
echo done > $P-done.txt
