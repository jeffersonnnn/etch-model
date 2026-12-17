# Etch a Model

Start: 2026-12-17 10:52 WAT. Owner answers: 11:20 WAT. Deadline: 5 hours of work from 11:20 WAT (16:20).

**Pitch:** Upload a small AI model. We write it to Bitcoin in pieces, and a page runs it from the chain.

## Owner decisions (2026-12-17)
- Name: Etch a Model. Ticker: $ETCH. Domain: etchamodel.com and X @etchamodel (both free on 2026-12-17; owner buys and registers).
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
