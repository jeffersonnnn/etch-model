#!/bin/sh
# gets the next round to the GPU job and waits for its results: ./gpu-next.sh <k> '<json list of jobs>'
V=~/dev/december/etch-model/vps.sh
echo "$2" | $V "cat > /tmp/n.json && chown 10001 /tmp/n.json && mv /tmp/n.json /opt/etch-model/box/next-$1.json"
$V "for i in \$(seq 1 360); do [ -f /opt/etch-model/box/res-$1.json ] && break; sleep 10; done; python3 -c 'import json
for r in json.load(open(\"/opt/etch-model/box/res-$1.json\")): print(r)'"
