#!/bin/sh
# The owner's yes: "yes, engine, up to 9,686 sats" (chat, 2026-12-17 14:53). Waits for the payment, signs, checks, broadcasts.
export ETCH_MAINNET_ENABLE=1
J=work/engine-mainnet.recovery.json; API="--api https://blockstream.info/api,https://mempool.emzy.de/api"
P=bc1paa4s0el3xgedewvvgxec9hqxqhc8jlte0e9mxsf83zt7h3heskcs8j5t98
[ "$(shasum -a 256 work/engine-mainnet.js | cut -c1-16)" = 4594636fae72a8f9 ] || { echo "engine file changed, stop"; exit 1; }
until [ "$(curl -s -m 15 https://blockstream.info/api/address/$P/utxo | python3 -I -c 'import json,sys
try: print(sum(u["value"] for u in json.load(sys.stdin))>=9686)
except Exception: print(False)')" = True ]; do sleep 15; done
echo "payment seen $(date)"
bun src/cli.ts build --job $J --in work/engine-mainnet.js --type "text/javascript;charset=utf-8" $API || exit 1
cp -p $J ~/dev/etch-recovery/
bun src/cli.ts run --job $J --state work/state-engine-mainnet --broadcast --every 30 --final-depth 2 $API
