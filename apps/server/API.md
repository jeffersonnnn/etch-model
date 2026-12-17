# Etch a Model API

JSON in, JSON out. Errors: `{ "error": "A sentence for the user.", "code": "short_code" }`.
Show `error` as text, never as HTML. The same is true for names, samples and reasons. Times are milliseconds. Amounts are sats.
All requests with a body must have a `Content-Length` (browsers send it).

**Polling:** `/api/models/:id` and `/api/etch/:id` send an `ETag`. `fetch` then gets a cheap 304. Poll each 2 s (model) or 10 s (etch).

## The flow

1. `POST /api/models`: multipart, or `{hf}`. Poll `GET /api/models/:id` until `state` is `ready`, `refused` or `failed`.
2. `POST /api/quote`. Download `GET /api/models/:id/file` and check it against `modelSha256`.
3. In the browser (`@etch/btc`):
   `f = createRecovery({ ...quote.input, pieces: contentSplit(file, quote.pieceBytes, quote.pieceType) })`.
   `f.quote` is then equal to `quote.quote`. Give the user the recovery file (`exportRecovery(f)`) before the payment.
4. `POST /api/quote/:id/address` with `{payAddress: f.payAddress}`. Show the address and the total.
5. Poll `GET /api/address/:addr/utxos` (each 10 s) until `payment.state` is `ok` or `over`.
6. `f = build(f, pieces, utxos)`, save the new recovery file, then `POST /api/etch` with `{quoteId, job: publicJob(f)}`.
7. Poll `GET /api/etch/:id`. **The etch id is the quote id**, so `/etch/:id` works before the payment too.
   `needs_browser`: run `continueJob(f, chain, {feeRate})` with the recovery file and post the new job to the same `quoteId`.

## Models

| Route | Notes |
|---|---|
| `POST /api/models` | Multipart fields: `model` (one `.bin`, or 1 to 8 `.safetensors`), `config`, `tokenizer`. Or `{hf: "owner/name"}` or a huggingface.co link. 201 with the model. One upload for each client at a time. A llama2.c model with 512 tokens may omit the tokenizer. |
| `GET /api/models/:id` | `{id, state, position?, stages[], report, reason, file}`. States: `fetching`, `queued`, `pressing`, `ready`, `refused`, `failed`. `stages` has the press lines: `loaded`, `text`, `pruned`, `curvature`, `tried` (repeats). `report`: `bytes_before, bytes, params, bpp, loss_rise, sample_before, sample_after, ...` |
| `GET /api/models/:id/file` | The `.etch` bytes. `X-Content-SHA256` holds the hash. |

Unpaid models go away after 48 hours. A model stays while sats are at its payment address, and for 30 days after the server last saw them there.

## Price, payment, etch

| Route | Notes |
|---|---|
| `GET /api/fees` | `{rate, speeds: {fast, normal, patient}, tier, fast, medium, slow, economy, patient, raw: {mempool, blockstream}, disagree, btcUsd, at, stale}`. `speeds` has the rate of each choice. `rate` is `speeds.normal`. The other names are the plain fee data. `raw.x` is null when that source is down. |
| `POST /api/quote` | `{modelId, name (60), about (280), prompt (200), ordinalsAddress, refundAddress, speed?, holderSession?}`. Returns `{id, speed, speeds, quote, input, pieceBytes, pieceType, pieces[], modelSha256, feeAddress, waived, totalUsd, expiresAt, payAddress}`. |
| `GET /api/quote/:id` | The same data again, without `speeds`. |
| `POST /api/quote/:id/address` | `{payAddress}`. One address for each quote. Not after the quote expired. |
| `GET /api/address/:addr/utxos` | `{utxos[], payment: {state: none/under/ok/over, received, missing, expired}}`. Only addresses from the route above. |
| `POST /api/etch` | `{quoteId, job}`. A body with a private key gets 400 `private_key`. `no_payment`: try again in a minute. The same job twice is safe. |
| `GET /api/etch/:id` | `{status, speed, pieces[], manifest, page, transactions[], stuck[], reason, pageUrl, runUrl}`. Each entry: `{kind, index, size, state: not_sent/sent/in_block, txid, inscriptionId, height}`. `manifest.json` is the manifest. Status: `waiting_for_payment`, `active`, `done`, `final` (6 blocks), `needs_browser`, `rejected`. |
| `GET /api/chain/tx/:txid` | Raw tx hex, for pieces, manifest and page of etched models. Check it with `checkPiece(hex, ref)`. |

**Speed.** `speed` is `fast`, `normal` or `patient`. No value is `normal`. Another value gives 400 `bad_speed`. Send only the name: the server calculates the rate, and it ignores a rate in the request.

| Speed | Rate |
|---|---|
| `fast` | The next-block rate of both sources, never below `normal`. |
| `normal` | `FEE_TIER`, with `LIVE_FEES` when it is on. |
| `patient` | The highest of 0.2 sat/vB, 2 times the purge rate, and 1.3 times the rate for about 144 blocks. Never above `normal`. The reasons are at `patientRate` in `packages/btc/src/fees.ts`. |

`MIN_FEE_RATE` is a floor for all three. `quote.speed` and `input.speed` are there only for `fast` and `patient`, so quotes and recovery files without a speed stay valid. Pass `input` on without a change.

**Slow jobs.** A signed job never expires and is never deleted. `stuck` lists a sent transaction after 3 hours, or after 24 hours at the patient rate. It also lists a transaction that a node refuses because of its fee. The server sends that one again, with pauses of 10 minutes at most. A job without news for 30 minutes is read each 3 minutes.

Code `etching_off` (503): the network is off or not set up. `GET /api/health` has `etching` and `etchingOff` (the reason).

## Pay with SOL (off by default)

Only with `NETWORK=mainnet`, `SOL_PAY_ENABLE=1` and `SOLANA_RPC`. If not, each route gives 404 `sol_off`. Read `docs/PAY-WITH-SOL.md`.
The web uses these routes through `apps/web/src/lib/sol.ts`.

| Route | Notes |
|---|---|
| `POST /api/sol/quote` | `{id, wallet}`. `id` is the quote id, after `POST /api/quote/:id/address`. Gives `{state, deposit, lamports, sol, btcOut, payAddress, refundTo, payBy, deadline, ...}`. The refund goes to `wallet`. |
| `POST /api/sol/check` | `{id, deposit, tx (base64)}`. Simulates the unsigned transfer and gives `{ok, blockhash}`. It accepts only the stored transfer. |
| `GET /api/sol/status/:id?deposit=` | `state`: `waiting`, `seen`, `short`, `swapping`, `sent`, `refunded`, `failed`, `expired`. `stale`: the provider did not answer, so this is the last known state. `no_swap` (404): the feature is on and there is no swap. |

## Gallery

| Route | Notes |
|---|---|
| `GET /api/gallery?limit=24&before=` | `{items[], next}`. Pass `next` as `before`. |
| `GET /api/gallery/:id` | One item with its `manifest`. |
| `GET /api/card/:id.png` | 1200x630. The look is in `src/card.ts`, function `cardSvg`. |
| `GET /m/:id` | `index.html` with the Open Graph tags (`fillTags` in `src/og.ts`). |
| `POST /api/admin/etch/:id/hide` | `Authorization: Bearer ADMIN_TOKEN`, `{hidden: true}`. Hidden: not in the gallery, no card, no tags. |

## Token and votes

Before the launch the POST routes give 409 `token_not_live`.

| Route | Notes |
|---|---|
| `GET /api/token` | `{live, address, message, ticker, holderMin}` |
| `POST /api/holder/challenge` | `{wallet}` gives `{message, nonce, expiresAt}`. Sign the exact `message` with `signMessage`. |
| `POST /api/holder/verify` | `{wallet, signature (base58 or base64), nonce?}` gives `{holderSession, balance, expiresAt}`. Valid for 24 hours. |
| `GET /api/votes` | `{round: {id, title, closesAt, open, candidates: [{model, url, votes, weight}]} or null, last}` |
| `POST /api/votes/challenge` | `{wallet, round, choice}` gives a message that names both. |
| `POST /api/votes` | `{wallet, round, choice, signature, nonce?}`. A new vote replaces the old one. The final weight is the balance at the close. |

Owner commands: `bun src/admin.ts open-round "Title" 7 owner/name owner/name`, `end-round`, `votes`, `hide ID`, `show ID`.

## Content Security Policy

Scripts and workers come from the same site only (`worker-src` also allows `blob:`). No inline scripts and no WebAssembly.
`connect-src` allows the site and the Esplora APIs in use, for `continueJob` and `sweep` in the browser. Change it in `src/app.ts`.
