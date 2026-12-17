# Etch a Model

Start: 2026-12-17 10:52 WAT. Owner answers: 11:20 WAT. Deadline: 5 hours of work from 11:20 WAT (16:20).

**Pitch:** Upload a small AI model. We write it to Bitcoin in pieces, and a page runs it from the chain.

## Owner decisions (2026-12-17)
- Name: Etch a Model. Ticker: $ETCH. Domain: etchamodel.xyz and X @etchamodel (both free on 2026-12-17; owner buys and registers).
- Service fee: 15% of the miner fee, minimum 3,000 sats. Holders of 1,000,000 $ETCH pay no service fee and vote.
- pump.fun creator fee: 0.5%. Custom pair PINO 6d9fD5SxvN4DAG4SHQD8pebm8TM6XeSbYezPDjdapump. The owner launches.
- VPS: a 4 GB swap file is approved. Nothing else on the server changes.
- Service fee address: the owner sends it later. MAINNET STAYS OFF until the address and the owner's yes in chat.
- The contract address field says "Contract address: not live yet" until the owner gives it.

## Features and screens
| # | Feature | Screen |
|---|---|---|
| 1 | Upload a .safetensors or llama2.c .bin, or paste a Hugging Face link. Llama and GPT-2 types, 30M parameters or less. No pickle, no .pt | Home, /etch |
| 2 | Compress. Size before and after. Sample text from both | /etch |
| 3 | Full price, paid once (miner fee + service fee) | /etch |
| 4 | Live progress, one box per piece, survives a reload | /etch/[id] |
| 5 | Model page: load from the chain, check each hash, run in the browser, prompt box, share card | /m/[id] |
| 6 | Gallery | /gallery |
| 7 | Token page: benefits, contract address field, vote | /token |

## Stack
- packages/press: Python compressor + CLI. packages/engine: JS decoder and run engine (inscribed once).
- packages/btc: commit and reveal, browser signing, recovery file. apps/web: the site and API.
- Host: Hostinger VPS 2.24.46.80 behind the existing Caddy.

## Rules
- Build order: compression, testnet write, run from the chain, site. Three agents at most.
- No em dashes in copy. Never claim "first". Each claim needs a live proof link. No partner claims.
- No custom cursor. Never print keys or .env values.

## Done when
A stranger uploads a model, pays, watches each piece land, and runs the model from the chain on the live URL.
The bird model is on mainnet (after the owner's yes) and runs on the first screen.

## Facts checked 2026-12-17
- stories260K: MIT licence (karpathy/tinyllamas). dim 64, hidden 172, 5 layers, 8 heads, 4 kv, vocab 512.
- BTC $44,972. Next-block rate: blockstream 1.19 sat/vB, mempool.space 2 (fastest) / 1 (half hour).
- mempool.space times out from the laptop and answers from the VPS. The server reads it.
- NEAR Intents (1click) dry quote: $10 to native BTC costs $11.01 in SOL, sends 22,234 sats, 465 s, refund fee 0.000176 SOL. A dry quote only: no real swap or refund is proven yet.
- Chainflip quotes were down for maintenance.

# State (2026-12-17, 16:05 WAT)

| Part | State |
|---|---|
| Site | https://etchamodel.xyz (mainnet, container `etch-main`), https://etch.2-24-46-80.sslip.io (testnet4, `etch-server`) |
| Engine on mainnet | `ce1b55f48a692d6380d30b0c340c1d5662cf4de6d7e3679481ddd36a46727b03i0`, block 980,555, 12,499 bytes |
| Small Bird on mainnet | etch id `7c4656986cacc74a935b1504c6a5d9c9`, sent 15:57, 94,915 bytes, 15,633 sats, block 980,563 (16:54 WAT) |
| Owner addresses | fee and refund `bc1qmppx893dd9lj4eyhjnx85axy86qqg8jkd7zmgc`, ordinals `bc1p6xy6ytxxmwmlygxj5zclr6judz2kd3hlx7zmmytx4w3p4nlc9ssshh5pla` |
| Pay with SOL | Built, OFF. No real swap or refund is proven (scripts/sol-proof.md) |
| Token | LIVE since 2026-12-17: `jYLKSZvgMKXaYhBjdEwmierdcCd76eAg2UExt6jpump`, paired with PINO on pump.fun. On the site in three places |

**Deploy:** `./deploy/push.sh` (builds the site with deploy/pins.env, copies, restarts both servers). The press worker serves mainnet only (`PRESS_SHARED`).
**When the token is live:** `./deploy/set-token.sh <mint>` (checks only), then `./deploy/set-token.sh <mint> --live`. `--off` takes it away. The address then shows at the top of every page, on the home page and on /token.
**Compression facts:** 15.2M Llama type: 30.4 MB to 3.78 MB, 1.99 bits. 10.6M GPT-2 type: 42.6 MB to 3.63 MB, 2.73 bits. Small Bird: 2.92 bits.
**Open:** a refund with a real wallet on mainnet, a stranger's complete mainnet job, Leather, phones, Safari and Firefox.
