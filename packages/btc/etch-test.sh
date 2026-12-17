#!/bin/sh
# Testnet4 only: one full job with the test wallet. ./etch-test.sh <name> <file> <type> <page file or "">
set -e
W=$(bun -e 'console.log(JSON.parse(require("fs").readFileSync("keys/testnet4.json")).address)')
J=work/$1.recovery.json; API="--api https://mempool.space/testnet4/api,https://blockstream.info/testnet4/api,https://mempool.emzy.de/testnet4/api"
[ -n "$4" ] && P="--page $4" || P=""
bun src/cli.ts new --network testnet4 --in "$2" --type "$3" --job $J --ord $W --refund $W --fee-address $W --fee-rate 1 --name "$1" $P
bun src/cli.ts pay --job $J --wallet keys/testnet4.json --broadcast $API
sleep 6
bun src/cli.ts build --job $J --in "$2" --type "$3" $API
bun src/cli.ts run --job $J --state work/state-$1 --broadcast --once $API
