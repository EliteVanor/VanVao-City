#!/bin/sh
# Cloudflare build. The game has no build step: this only copies the
# files the browser loads into dist/, so tests, tools and docs stay unserved.
# Workers Builds: build command `sh tools/cf-build.sh`, deploy command `npx wrangler deploy` (wrangler.jsonc serves dist/).
set -e
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp index.html manifest.webmanifest _headers dist/
cp -R css js assets vendor dist/
echo "dist ready: $(find dist -type f | wc -l) files"
