#!/usr/bin/env bash
# Commit the source to main and publish app/ to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
touch app/.nojekyll
git add -A
git diff --cached --quiet || git commit -q -m "${1:-Update app}" -m "${2:-}"
git push -q -u origin main
tree=$(git rev-parse HEAD:app)
parent=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
[ -z "$parent" ] || git fetch -q origin gh-pages
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publish $(git rev-parse --short HEAD)")
git push -q origin "$commit:refs/heads/gh-pages"
