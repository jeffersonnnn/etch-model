# X style

**This is a default.** The owner has not named a reference X account yet. When the owner names one, read its profile (read only), replace this file, and rewrite the posts in the new voice. No X account was opened for this file, so it holds no quoted examples.

## Voice

A builder who explains a working thing to a curious person. Plain and exact, with one dry joke at most in a post.

| Item | Rule |
|---|---|
| Person | "We" for the project, "you" for the reader. "I" only in the presenter videos |
| Tone | Calm. Say the number, then say what it means |
| Limits | Say what does not work, in the same post as the claim it limits |
| Contractions | Use them |
| Words we use | etch, piece, box, block, the press, the list, the page, recovery file, miner fee, sats |
| Words to explain once in a post | witness, SHA-256, inscription, commit, loss |
| Words we avoid | trustless, revolutionary, seamless, decentralised AI, "first", "forever", price words, all words in `web-copy/tells.md` |

## Hooks

Each post opens in a different way. These forms are in `posts.md`:

- A number from a real run: "1,056,540 bytes went in and 127,709 came out, and it still tells stories."
- A thing that the reader can do: "Change one byte of an etched model and its page won't run it."
- A fact with an address: "Block 166,863 on testnet4 holds our first complete test, and you can go and look at it."
- A warning: "Please don't etch your company's secret model."
- A question that the post answers in full: "How do you store a number in under 4 bits without wrecking the model it belongs to?"

## Layout

1. Write a hook of one sentence. Do not use a hashtag or an emoji.
2. Write one or two short paragraphs in everyday English.
3. Add a bold heading, then numbered steps or a labelled block (`Miner fee: ...`).
4. Add a second bold heading for the mechanism, with the real numbers.
5. Give one comparison from daily life or one worked example. Use one in a post.
6. Write one italic line that states a fact from the post. Do not write a slogan.
7. End with the link. Use one link, or two when a proof needs one.

Length: 1,100 to 1,600 characters. Paragraphs: 1 to 3 sentences. Section lengths must differ.

## Numbers, links and emphasis

- Write exact byte counts with commas. Write "about" for a rounded number.
- Give the fee rate next to each price in sats. Do not give dollars, because both rates move.
- Say "testnet4" each time a fact comes from the test network.
- Use bold for headings and italic for the last line only.
- Keep numbers, links, `$ETCH` and file types in plain letters in the Unicode version.

## Media

- One media file in each post. The type changes from post to post.
- All product pictures come from the live site at [SITE]. A drawing is fine for a mechanism, and it uses real data.
- Colours: blue #14227f, orange #ff5a1c, paper #f5ccd0, form #fff1f1. Type: Chonburi for headlines and numbers, Libre Franklin 500 and 700 for text.
- Text on a picture: 12 words or less, never over the engraving.

## Rules that a new reference account can not change

- No price talk, no promise of a return, no waiting times, no em dashes.
- Never "first AI on Bitcoin".
- No partner claims. PINO appears only in post 17, as the pair setting on pump.fun.
- Credit Andrej Karpathy's tinyllamas (MIT licence) and the TinyStories dataset when a post tells where the bird came from.
- Pay with SOL is not live, so no post names it.
- Each text passes `web-copy/check.py` before it is posted.
