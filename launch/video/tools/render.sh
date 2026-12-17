#!/bin/sh
# One worker, low memory, shared browser lock. ./tools/render.sh <wide|tall> <out.mp4> [more flags]
set -e; V="$(cd "$(dirname "$0")/.." && pwd)"; K=$1; O=$2; shift 2
[ -e "$O" ] && { echo "$O exists: use a new name"; exit 1; }
until mkdir /tmp/etch-browser.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /tmp/etch-browser.lock' EXIT INT TERM
F=film; [ "$K" = tall ] && F=film-tall
node "$V/tools/build-pages.mjs"; cd "$V/$F"; npx hyperframes render --workers 1 --low-memory-mode --browser-gpu -o "$O" "$@"
