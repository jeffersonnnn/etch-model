#!/bin/sh
# One worker, shared browser lock: ./render.sh <page> <output name>
S="$(cd "$(dirname "$0")" && pwd)"; T="$S/motion/renders"; mkdir -p "$T"; O="$T/$1-$(date +%H%M%S).mp4"
until mkdir /tmp/etch-browser.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /tmp/etch-browser.lock 2>/dev/null' EXIT INT TERM
cd "$S/motion" && npx hyperframes render . -c "$1.html" --workers 1 --low-memory-mode --browser-gpu -f 30 -q looks -o "$O" 2>&1 | tail -4
rmdir /tmp/etch-browser.lock 2>/dev/null; trap - EXIT
[ -s "$O" ] && ffmpeg -nostdin -v error -y -i "$O" -c:v libx264 -preset slow -crf 19 -maxrate 5M -bufsize 10M -pix_fmt yuv420p -an -movflags +faststart "$S/../media/$2.mp4" && ls -la "$S/../media/$2.mp4"
