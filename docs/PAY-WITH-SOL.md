# Pay with SOL

Status on 2026-12-17: built, tested with a fake provider, **switched off**. No real swap and no real refund is proven.
The owner proves both with `scripts/sol-proof.md`.

## How it works

1. The user has a price and a one-time Bitcoin address. The key of that address is only in the recovery file.
2. Our server asks NEAR Intents 1Click for a quote: exact BTC output to that address, SOL refund to the user's own wallet.
3. Our server simulates the transfer. The user's wallet signs one plain SOL transfer to the deposit address.
4. The provider swaps and sends native BTC. The normal payment watch then sees the BTC.

We never hold coins. But **the provider does hold the SOL during the swap**, for about 8 minutes, and until the refund if the swap fails.
"Nobody else holds the coins" is true only for us. Do not write it on the site.

## What the official docs say

| Question | Answer | Source |
|---|---|---|
| Real quotes | `dry: false` gives a one-time `depositAddress`. `dry: true` gives none. | [Quote](https://docs.near-intents.org/api-reference/oneclick/request-a-swap-quote) |
| Slippage with `EXACT_OUTPUT` | The BTC amount is fixed. Slippage is on the SOL side: `amountIn` holds the buffer, `minAmountIn` is the least that works. Unused SOL is refunded. | [Swap types](https://docs.near-intents.org/integration/distribution-channels/1click-api/swap-types) |
| Who starts a refund | The provider, by itself. `deadline` is the time when the refund begins if the swap is not complete. There is no claim step and no refund route in the API. | [Quote](https://docs.near-intents.org/api-reference/oneclick/request-a-swap-quote) |
| Too little SOL | Under `minAmountIn`: refunded by the deadline. Status `INCOMPLETE_DEPOSIT`. | [Swap types](https://docs.near-intents.org/integration/distribution-channels/1click-api/swap-types) |
| Too much SOL | The swap runs. The rest is refunded after it. | the same page |
| Late SOL | The field `quote.deadline` is the "time when the deposit address becomes inactive and **funds may be lost**". No refund promise. | [Quote](https://docs.near-intents.org/api-reference/oneclick/request-a-swap-quote) |
| Minimum | None in USD for Solana and Bitcoin. The Bitcoin bridge has its own: a dry quote under it said "try at least 6400" sats. | [Swap limits](https://docs.near-intents.org/resources/swap-limits), dry quote |
| Status | `GET /v0/status?depositAddress=`: `PENDING_DEPOSIT`, `KNOWN_DEPOSIT_TX`, `INCOMPLETE_DEPOSIT`, `PROCESSING`, `SUCCESS`, `REFUNDED`, `FAILED`. It also gives `refundedAmount` and `refundReason`. | [Status](https://docs.near-intents.org/api-reference/oneclick/check-swap-execution-status) |
| Fee without an API key | 0.25%, and 0.0001% for the protocol. With a key: 0.20%. | [Fees](https://docs.near-intents.org/resources/fees) |
| Rate limits | They exist. The terms give no number. | [Terms 2.8](https://docs.near-intents.org/security-compliance/terms-of-service) |
| Time | Up to 15 minutes. The quote said 465 s. | [Going live](https://docs.near-intents.org/integration/distribution-channels/1click-api/quickstart/going-live) |

### The terms are weaker than the docs

[Terms of use](https://docs.near-intents.org/security-compliance/terms-of-service), read on 2026-12-17:

- 12.4: the provider "has no obligation to reverse, retry, refund, or recover any Transaction that fails". It does not consider a recovery request
  that comes from a user or developer error under **300 USD**. Most of our payments are under that.
- 10.5: a compliance check can delay, block or hold the funds "for a period or indefinitely".
- 4, 9 and 10: the developer must screen users for sanctions, keep out restricted countries, and tell users about 10.5. **This is an owner decision before the launch.** We did not build it.

So the refund is documented and automatic, but it is not guaranteed.

## Cost

Dry quotes on 2026-12-17, 14:05 WAT, with 1% slippage and no API key. SOL was $56.95 and BTC was $45,530.

| BTC payment | The wallet sends | SOL that the swap needs (`minAmountIn`) | Extra cost |
|---|---|---|---|
| $10 | $10.99 (0.1929 SOL) | $10.88 | $0.88 to $0.99 |
| $25 | $26.13 (0.4588 SOL) | $25.87 | $0.87 to $1.13 |
| $100 | $102.00 (1.7894 SOL) | $100.89 | $0.86 to $1.97 |

The lower cost is right if the unused SOL comes back. Most of the cost is the Bitcoin withdrawal fee: 1,900 sats, about $0.87.
A refund costs about 0.000175 SOL ($0.01). The wallet also pays a Solana network fee.

## Guards in the code

| Risk | Guard |
|---|---|
| The job is underpaid | `EXACT_OUTPUT` for the full missing total. A quote with `minAmountOut` under it is refused. |
| A late deposit | The user signs in 5 minutes or less. The deadline is 16 to 20 minutes after the quote, and never after the BTC price ends. |
| The BTC price ends during the swap | No SOL quote with less than 16 minutes left. A price lives 30 minutes. A very slow swap can still land later: the normal "paid late" flow handles it. |
| Two payments | One payment for each etch. The server asks the provider about each old swap before a new one. The browser saves "wallet opened" before it opens the wallet. |
| A wrong refund address | The wallet that pays is the refund address. The server, the browser and the simulation check it. An address without a key (a program address) is refused. |
| A wrong quote | Server: each field must be what we asked, no extra fee, no memo, cost under 10% + $2. Browser: address, total and refund wallet again, from the recovery file. |
| The provider is down | No quote. A running swap shows the last known state (`stale`). |

Files: `apps/server/src/sol.ts`, `apps/web/src/lib/sol.ts`, tests in `apps/server/test/sol.test.ts`.
There is a third route, `POST /api/sol/check`. The browser can not reach a Solana RPC (our Content Security Policy stops it), so the server runs the simulation. It accepts only the stored transfer.

**Quote signature.** The docs tell partners to [check the signature](https://docs.near-intents.org/integration/distribution-channels/1click-api/verify-quote-signature) of each quote.
The provider's own SDK (0.1.26) said "false" for each live dry quote that we tried, so we do not check it. We store the full signed answer for a dispute.

## Page

The payment step, only in the phase `pay` and on mainnet. Do not edit `lib/etch.ts`: the BTC arrives like any other payment.

```ts
import { SolPay, solSenders, solText } from "../lib/sol";
solSenders();                                             // once, early: wallets register late
const f = await etch.file();                              // the recovery file in this browser
const sats = f.quote.total - (state.payment?.received ?? 0);
const pay = new SolPay({ id, expect: { payAddress: f.payAddress, sats } });
if (!(await pay.available())) return;                     // off: show nothing
const w = await solSenders()[i].connect();                // the user picks a wallet
const v = await pay.quote(w.address);                     // show v.sol, v.deposit, v.usdIn, v.btcOut, v.payBy, v.refundTo
await pay.pay(w);                                         // button: simulates, then opens the wallet
poll(async () => { const s = await pay.status(); if (s) show(solText(s, !!pay.rec()?.asked)); }, 10_000);
```

1. Show `solText(...)` with `textContent`. Show the pay button only when `canPay` is true.
2. Start the poll again after a reload when `pay.rec()` is not null.
3. When `pay.rec()?.asked` is set and the state is not `refunded` or `expired`, hide the Bitcoin payment too. If not, a user can pay two times.
4. Say before the button: "A swap service, NEAR Intents, holds your SOL during the swap. It can delay or hold a payment after a compliance check."
5. Show each error message as it is. The code `unknown` means: the SOL can be on its way.

## The other provider: Chainflip

| | NEAR Intents 1Click | Chainflip |
|---|---|---|
| Quote today | Works | "Quoting is currently unavailable due to maintenance" |
| Output | Exact BTC amount | We saw only a minimum price. The user can get more or less BTC, so we must add a margin. |
| Refund | Automatic after the deadline, about $0.01 | Automatic to the refund address after the retry time, [$0.50 and the network fee](https://docs.chainflip.io/protocol/how-swapping-works) |
| Deposit address | Our deadline | [Open for 24 hours](https://docs.chainflip.io/brokers/broker-deposit-channels-swaps) |
| Fee | 0.25% and 1,900 sats | Network fee 0.10% with a minimum of $0.50, pool fees, and the [chain fees](https://docs.chainflip.io/protocol/how-swapping-works) |
| Refund rule | Run by a company, under its terms | [Part of the protocol](https://docs.chainflip.io/protocol/swapping-basics) |

1Click is the better fit for small payments, because the BTC amount is exact. Chainflip is the second choice if proof 2 fails.

## Proofs

| Proof | Date | Links | Amounts | Times |
|---|---|---|---|---|
| One real $10 swap | not done | | | |
| One real refund | not done | | | |
| One small etch paid with SOL | not done | | | |

Also not proven: a refund after a failed swap (proof 2 uses an under-deposit), a late deposit, the return of unused SOL, and the behaviour of real wallets and a real Solana RPC with our transaction.
