#!/bin/sh
# Cloudflare Pages build. The game has no build step: this only copies the
# files the browser loads into dist/, so tests, tools and docs stay unserved.
# Pages settings: build command `sh tools/cf-build.sh`, output directory `dist`.
set -e
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp index.html _headers dist/
cp -R css js assets vendor dist/
echo "dist ready: $(find dist -type f | wc -l) files"
