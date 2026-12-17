#!/bin/sh
# ssh to the VPS that hosts Etch a Model. Usage: ./vps.sh 'command'
exec ssh -i ~/.ssh/id_ed25519 -o IdentitiesOnly=yes -o BatchMode=yes root@2.24.46.80 "$@"
