#!/bin/sh
# Runs one press job on the VPS with limits: ./run-vps.sh <name> <python args...>. One job at a time.
n=$1; shift
exec ~/dev/december/etch-model/vps.sh "mkdir -p /opt/etch-model/out && chown 10001 /opt/etch-model/out; docker ps -q --filter label=etch-press | grep -q . && { echo 'a press job already runs'; exit 1; }; docker rm -f etch-job-$n >/dev/null 2>&1; docker run -d --name etch-job-$n --label etch-press --network none --cpu-shares 128 --memory 1200m --memory-swap 3g --pids-limit 128 --cap-drop ALL --security-opt no-new-privileges -v /opt/etch-model/press:/press:ro -v /opt/etch-model/data:/data:ro -v /opt/etch-model/out:/tmp/out etch-press python $*"
