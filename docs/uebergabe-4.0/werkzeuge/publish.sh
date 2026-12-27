# bash tmp/publish.sh <branch> <message-file> : commit, merge into develop, push; prints the sha
set -e
git add -A -- docs src tools e2e public package.json README.md playwright.config.ts ':!src/app/game' 2>/dev/null
git diff --cached --name-only | grep '^src/app/game/' && { echo "game files staged"; exit 1; } || true
git commit -q -F "$2" 2>/dev/null
git status --short | head
git switch -q develop 2>/dev/null
git fetch -q origin; [ "$(git rev-parse develop)" = "$(git rev-parse origin/develop)" ] || { echo "origin/develop moved"; exit 1; }
git merge --no-ff -q "$1" -m "Merge branch '$1' into develop"
git push -q origin develop 2>&1 | grep -v "^remote" || true
git log --oneline -3; git rev-parse HEAD
