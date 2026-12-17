#!/bin/sh
# The demo: one worker, low memory, shared browser lock. ./tools/render-demo.sh <name>  makes renders/<name>.mp4 (master) and renders/<name>-10mb.mp4
set -e; V="$(cd "$(dirname "$0")/.." && pwd)"; O="$V/renders/$1.mp4"; [ -e "$O" ] && { echo "$O exists: use a new name"; exit 1; }
until mkdir /tmp/etch-browser.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /tmp/etch-browser.lock 2>/dev/null' EXIT INT TERM
cd "$V/demo"; npx hyperframes render --workers 1 --low-memory-mode --browser-gpu -f 30 -q looks -o "$O"; rmdir /tmp/etch-browser.lock; trap - EXIT
"$V/tools/small.sh" "$O"
