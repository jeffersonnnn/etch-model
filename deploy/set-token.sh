#!/bin/sh
# Puts the $ETCH contract address on the mainnet site. Run it again without an address to take it off.
#   ./deploy/set-token.sh <mint>            checks the mint on Solana and shows it. Changes nothing
#   ./deploy/set-token.sh <mint> --live     the same checks, then turns it on
#   ./deploy/set-token.sh --off
set -e
cd "$(dirname "$0")/.."
M=$1
apply() { ./vps.sh "sed -i 's/^TOKEN_MINT=.*/TOKEN_MINT=$1/' /opt/etch-model/.env.main; grep -q '^SOLANA_RPC=.' /opt/etch-model/.env.main || { sed -i '/^SOLANA_RPC=/d' /opt/etch-model/.env.main; echo SOLANA_RPC=https://api.mainnet-beta.solana.com >> /opt/etch-model/.env.main; }; cd /opt/etch-model/src && docker compose -f deploy/docker-compose.yml --env-file /opt/etch-model/.env --profile mainnet up -d main 2>&1 | tail -1"; sleep 6; curl -s https://etchamodel.xyz/api/token; echo; }
[ "$M" = --off ] && { apply ""; exit; }
echo "$M" | grep -qE '^[1-9A-HJ-NP-Za-km-z]{32,44}$' || { echo "This is not a Solana address."; exit 1; }
./vps.sh "curl -s -m 20 -X POST -H 'content-type: application/json' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getAccountInfo\",\"params\":[\"$M\",{\"encoding\":\"jsonParsed\",\"commitment\":\"confirmed\"}]}' https://api.mainnet-beta.solana.com" | python3 -I -c '
import json,sys
v=(json.load(sys.stdin).get("result") or {}).get("value")
if not v: sys.exit("There is no account at this address on Solana mainnet.")
i=(v["data"].get("parsed") or {}) if isinstance(v["data"],dict) else {}
if i.get("type")!="mint": sys.exit("This address is not a token mint. It can be a wallet or a pool.")
i=i["info"]; m=next((e["state"] for e in i.get("extensions",[]) if e["extension"]=="tokenMetadata"),{})
print("name",m.get("name"),"| symbol",m.get("symbol"),"| supply",int(i["supply"])//10**i["decimals"],"| decimals",i["decimals"],"| mint authority",i.get("mintAuthority"),"| freeze authority",i.get("freezeAuthority"))
bad=[]
if (m.get("symbol") or "").upper().lstrip("$")!="ETCH": bad.append("the symbol is not ETCH")
if i.get("freezeAuthority"): bad.append("someone can freeze wallets")
if i.get("mintAuthority"): bad.append("someone can make more tokens")
if bad: sys.exit("STOP: "+", ".join(bad))
print("All checks pass.")'
[ "$2" = --live ] || { echo "Nothing changed. Add --live to put it on the site."; exit; }
apply "$M"
