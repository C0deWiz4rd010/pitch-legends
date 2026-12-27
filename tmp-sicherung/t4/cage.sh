# bash cage.sh "path=v path=v" : AI matches and the two solo rows in the cage
cd "/c/Meine Projekte/pitch-legends"
node tmp/t4/lab.mjs ${N:-480} '{"bal":{}}' small=1 $1 | cut -c1-140 | sed "1s/.*/== $1/" | grep -v variant
TUNE="$1" node tmp/t4/solo-lab.mjs ${M:-120} small ${W:-run,far} | cut -c1-90
