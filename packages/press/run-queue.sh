#!/bin/sh
# waits for the running press job, then starts the next one
while ~/dev/december/etch-model/vps.sh 'docker ps -q --filter label=etch-press' | grep -q .; do sleep 15; done
exec "$(dirname "$0")/run-vps.sh" "$@"
