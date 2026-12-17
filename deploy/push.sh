#!/bin/sh
# Copies the code to the VPS and restarts only our two containers.
set -e
cd "$(dirname "$0")/.."
set -a; . ./deploy/pins.env; set +a
(cd apps/web && bun run build >/dev/null)   # the pins go into the site here
export RSYNC_RSH="ssh -i $HOME/.ssh/id_ed25519 -o IdentitiesOnly=yes"
rsync -a --delete --exclude node_modules --exclude .venv --exclude work --exclude keys --exclude .git --exclude design --exclude launch --exclude data --exclude '.env' --exclude '*.recovery.json' --exclude __pycache__ ./ root@2.24.46.80:/opt/etch-model/src/
rsync -a --exclude node_modules --exclude .venv --exclude work --exclude __pycache__ packages/press/ root@2.24.46.80:/opt/etch-model/press/
./vps.sh 'cd /opt/etch-model/src && docker compose -f deploy/docker-compose.yml --env-file /opt/etch-model/.env --profile mainnet up -d --build 2>&1 | tail -5'
