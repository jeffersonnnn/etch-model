#!/bin/sh
exec bun src/cli.ts run --job work/$1.recovery.json --state work/state-$1 --broadcast --every 25 --final-depth 1 --api https://mempool.space/testnet4/api,https://blockstream.info/testnet4/api,https://mempool.emzy.de/testnet4/api
