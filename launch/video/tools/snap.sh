#!/bin/sh
# Takes stills at video times, under the shared browser lock. ./tools/snap.sh <out> <t,t,...> [file]
cd "$(dirname "$0")/../film"; until mkdir /tmp/etch-browser.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /tmp/etch-browser.lock' EXIT
npx hyperframes snapshot ${3:-.} --at "$2" --no-end -o "$1" 2>&1 | tail -12
