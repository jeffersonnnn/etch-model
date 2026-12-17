#!/bin/sh
# prints the results when the named press job ends
~/dev/december/etch-model/vps.sh "docker wait etch-job-$1; docker logs etch-job-$1 2>&1 | grep -vE '^ +[0-9]' | tail -${2:-12}"
