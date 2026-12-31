#!/bin/sh
# Build the site with its city data and publish it to the gh-pages branch.
# That branch holds only the latest build, as a single commit, so old map data does not pile up.
set -e
cd "$(dirname "$0")"
[ -f public/city/manifest.json ] || { echo 'City data is missing: run npm run data:build first.'; exit 1; }
# older data still has clipping buildings, no pavements to walk on and tunnels that run through each other
grep -q '"unclipped"' public/city/manifest.json && grep -q '"life"' public/city/manifest.json && node pipeline/bores.ts --laid || npm run data:finish
url=$(git remote get-url origin); base=/$(basename "$url" .git)/
npx tsc --noEmit
npx vite build --base="$base"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp -R dist/. "$tmp"; touch "$tmp/.nojekyll"
rev=$(git rev-parse --short HEAD); name=$(git config user.name); mail=$(git config user.email); format=$(git rev-parse --show-object-format)
cd "$tmp"
git init -q -b gh-pages --object-format="$format"
git add -A
git -c user.name="$name" -c user.email="$mail" commit -q -m "Deploy $rev"
git -c http.postBuffer=524288000 push --force "$url" gh-pages
