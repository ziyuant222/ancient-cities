#!/usr/bin/env sh
# Optional. Requires fonttools with brotli (pip install 'fonttools[woff]').
# Existing builds ship a compact subset. Other glyphs use the reader's system fonts.
set -eu
GLYPHS="$(node --input-type=module -e "import{load}from './scripts/store.mjs';console.log('城阙志'+load().map(c=>c.name).join(''))")"
pyftsubset node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2 --text="$GLYPHS" --flavor=woff2 --output-file=public/title.woff2
