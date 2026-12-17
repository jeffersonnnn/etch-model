#!/bin/sh
# Render with the shared browser lock.
until mkdir /tmp/etch-browser.lock 2>/dev/null; do sleep 5; done
trap 'rmdir /tmp/etch-browser.lock' EXIT INT TERM
cd "$(dirname "$0")" && perl -e 'alarm 110; exec @ARGV' node render.mjs "$@"
