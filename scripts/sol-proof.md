# Prove "Pay with SOL"

The owner does these steps with his own money. No agent does them. `SOL_PAY_ENABLE` stays empty until both proofs are done.

- Proof 1: one real swap of about $10. You pay about $1 for it.
- Proof 2: one real refund of about $5. You pay about $0.02 for it, if the refund works. If it does not work, you can lose the $5.
- Time: about 15 minutes for proof 1 and about 40 minutes for proof 2.

You need: Phantom (or another wallet of your own, not an exchange account) with about 0.35 SOL, a Bitcoin address of your own that starts with `bc1p`, and `jq`.
Use a terminal. Keep the same terminal open for all steps. Never paste a seed phrase or a private key.

## Prepare

1. Set your two public addresses.

   ```sh
   export SOLW='your Solana address'
   export BTCA='your bc1p address'
   mkdir -p ~/etch-sol-proof && cd ~/etch-sol-proof
   ```

2. Paste this function. It asks for a quote: `ask DRY SATS`.

   ```sh
   ask() { jq -n --argjson dry "$1" --arg sats "$2" --arg sol "$SOLW" --arg btc "$BTCA" --arg end "$(jq -nr 'now + 1200 | todate')" \
     '{dry:$dry, swapType:"EXACT_OUTPUT", slippageTolerance:100, originAsset:"nep141:sol.omft.near", depositType:"ORIGIN_CHAIN",
       destinationAsset:"nep141:btc.omft.near", amount:$sats, refundTo:$sol, refundType:"ORIGIN_CHAIN",
       recipient:$btc, recipientType:"DESTINATION_CHAIN", deadline:$end, quoteWaitingTimeMs:3000}' |
     curl -sS -X POST https://1click.chaindefuser.com/v0/quote -H 'content-type: application/json' -d @-; }
   show() { jq '{refundTo:.quoteRequest.refundTo, recipient:.quoteRequest.recipient, send_SOL:.quote.amountInFormatted, usd:.quote.amountInUsd, min_lamports:.quote.minAmountIn,
     sats:.quote.minAmountOut, refundFee:.quote.refundFee, deposit:.quote.depositAddress, deadline:.quoteRequest.deadline}' "$1"; }
   state() { curl -sS "https://1click.chaindefuser.com/v0/status?depositAddress=$(jq -r .quote.depositAddress "$1")" | tee "${1%.json}-status.json" |
     jq '{status, updatedAt, details:(.swapDetails | {depositedAmountFormatted, refundedAmountFormatted, refundReason, amountOut, originChainTxHashes, destinationChainTxHashes})}'; }
   ```

3. Ask for a dry quote. It is free and has no deposit address.

   ```sh
   ask true 22000 > dry.json; show dry.json
   ```

4. Check that `refundTo` and `recipient` are your own addresses. Stop if they are not.

## Proof 1: one real swap

1. Ask for a real quote. It is valid for 20 minutes.

   ```sh
   ask false 22000 > swap.json; show swap.json
   ```

2. Check these points. Stop if one is wrong.
   - `refundTo` and `recipient` are your addresses.
   - `sats` is `22000`.
   - `usd` is less than 12.
   - `deposit` is not empty.
3. Send exactly `send_SOL` to `deposit` from the wallet `SOLW`. Do this in less than 5 minutes after step 1.
   Do not send later than that. The provider says that late funds "may be lost".
4. Write down the Solana transaction link and the time.
5. Read the state each minute until it is `SUCCESS`.

   ```sh
   state swap.json
   ```

6. Open your Bitcoin address on mempool.space. Write down the transaction link, the sats and the time.

Proof 1 is good only if all of these are true:

| Check | Expected |
|---|---|
| Status | `SUCCESS` |
| Sats at your address, from your own look at mempool.space | 22,000 or more |
| Time from the SOL payment to the first sight on mempool.space | less than 15 minutes |
| SOL that came back to `SOLW` | Write the amount. The docs say that unused SOL comes back, less the refund fee. |

## Proof 2: one real refund

This step sends too little SOL on purpose. The docs say: the provider refunds a deposit under `minAmountIn` by the deadline.

1. Ask for a new real quote. Do not use the old deposit address.

   ```sh
   ask false 22000 > refund.json; show refund.json
   ```

2. Check that `refundTo` is your own address.
3. Send half of `send_SOL` to the new `deposit` address from the wallet `SOLW`, in less than 5 minutes.
4. Write down the Solana transaction link, the amount and the `deadline`.
5. Read the state. It must become `INCOMPLETE_DEPOSIT`.

   ```sh
   state refund.json
   ```

6. Do not send the rest. Do nothing else. The point of the proof is that the refund needs no action.
7. Wait until the `deadline`. Then read the state each 5 minutes until it is `REFUNDED`.
8. Open `SOLW` on a Solana explorer. Write down the refund transaction link, the amount and the time.

Proof 2 is good only if all of these are true:

| Check | Expected |
|---|---|
| Status | `REFUNDED` |
| Who did something for the refund | Nobody |
| SOL back at `SOLW`, from your own look at the explorer | What you sent, less about `refundFee` lamports |
| Time from the deadline to the refund | Write it. If it is more than 60 minutes, do not open the feature. |

If no SOL comes back after 2 hours: keep `refund.json` and ask in https://t.me/near_intents with the deposit address. Nobody from support needs your seed phrase.

## After both proofs

1. Put the links, the amounts and the times in the table "Proofs" in `docs/PAY-WITH-SOL.md`.
2. Optional: check the signature of `swap.json` with `verifyQuoteSignature` from `@defuse-protocol/one-click-sdk-typescript`.
   It said "false" for live dry quotes on 2026-12-17. If it says "true" for the real quote, add the check to `apps/server/src/sol.ts`.
3. Add the payment step to the page (see "Page" in `docs/PAY-WITH-SOL.md`).
4. Set `SOL_PAY_ENABLE=1` and `SOLANA_RPC` on the server, with mainnet open.
5. Pay for one small etch of your own with SOL, before you tell anybody. This proves our code: the proofs above use only the provider.
6. To close the feature, make `SOL_PAY_ENABLE` empty and start the server again. This also closes the state route, so first wait until no swap runs.
