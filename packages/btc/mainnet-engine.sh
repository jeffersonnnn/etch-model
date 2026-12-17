#!/bin/sh
# The owner's yes: "yes, engine, up to 9,686 sats" (chat, 2026-12-17 14:53). Waits for the payment, signs, checks, broadcasts.
export ETCH_MAINNET_ENABLE=1
J=work/engine-mainnet2.recovery.json; API="--api https://blockstream.info/api,https://mempool.emzy.de/api"
P=bc1pt2frkzdhswk32gx4jy4fwpup4xy4mh80tt9h824eqnfkh6sh6jaq0y0vf2
[ "$(shasum -a 256 work/engine-mainnet.js | cut -c1-16)" = 4594636fae72a8f9 ] || { echo "engine file changed, stop"; exit 1; }
until [ "$(curl -s -m 15 https://blockstream.info/api/address/$P/utxo | python3 -I -c 'import json,sys
try: print(sum(u["value"] for u in json.load(sys.stdin))>=3991)
except Exception: print(False)')" = True ]; do sleep 15; done
echo "payment seen $(date)"
bun src/cli.ts build --job $J --in work/engine-mainnet.js --type "text/javascript;charset=utf-8" $API || exit 1
cp -p $J ~/dev/etch-recovery/
bun src/cli.ts run --job $J --state work/state-engine-mainnet2 --broadcast --every 30 --final-depth 2 $API
