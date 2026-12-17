# Launch posts: Etch a Model

Voice: `launch/STYLE-X.md` (a default until the owner names a reference X account). Media briefs: `launch/media-plan.md`.

## Before you post

1. Fill in each open fact below. Search this file for `[` to find what is left. Each fact is in both versions of a post.
2. Obey the "Post when" line of each post. "After mainnet opens" means that the site takes real bitcoin, the engine and the bird are in mainnet blocks, and the owner said yes.
3. Use the **X native** version in the X composer. `**text**` marks bold and `*text*` marks italic: select the text, apply the style, and delete the marks. Long posts with bold and italic need X Premium.
4. Use the **Unicode copy-ready** version to paste as it is. Screen readers and search read Unicode letters badly, so use the native version when you can.
5. Add the alt text to each image and GIF.

## Open facts

| Placeholder | What goes there | Source |
|---|---|---|
| `etchamodel.xyz` | The site address with `https://`, without a slash at the end | Owner buys the domain |
| `94,915` | Size of the final bird file in bytes | The final `.etch` file |
| `2.92` | `BIRD_BYTES` x 8 / 260,032, two decimals | Calculated |
| `[BIRD_COST]` | What the mainnet etch of the bird cost, in sats | The mainnet transactions |
| `[MAINNET_BLOCK]` | Block height of the bird on mainnet | The bird's model page |
| `[MAINNET_PAGE_LINK]` | Link to the bird's on-chain page on an ordinals explorer | The bird's model page |
| `[DEV_HOLDINGS]` | What the owner holds of $ETCH (post 17) | Owner |
| `[HF_EXAMPLE]` | A Hub model that went through the live site, as owner/name (post 11) | A live run |

## Posting order

Post the launch post first and pin the pinned post. Then post 01 to 20 in order, one or two a day. If 16 or 17 is blocked by its "Post when" line, skip it and come back to it.

## Sources of the numbers

| Number | Source |
|---|---|
| 1,056,540 to 127,709 bytes, 3.93 bits | Live site run of stories260K. 127,709 x 8 / 260,032 = 3.93 |
| 1,040,128 and 16,384 bytes | 260,032 weights x 4 bytes, and the rotary table (512 x 8 x 4). With the 28-byte header they make 1,056,540 |
| 33,242, 4,987, 1,638, 3,325 and 43,192 sats | One live testnet4 quote at 1 sat/vB, `packages/btc/work/e2e1.log` |
| About 267,000 and 33,000 sats (post 02) | `quote()` in `packages/btc/src/quote.ts` at 1 sat/vB |
| Block 166,863, 12,053 and 155,946 bytes | testnet4, and the file read back from the chain |
| 5 and 7 transactions, 3 pieces for 1,000,000 bytes | `quote.ts`, `plan.ts`, `split.ts` |
| 5% limit and the repetition test | `packages/press/QUALITY.md`, `cli.py` |

## Bio

```text
Put a small AI model on Bitcoin. We shrink it, write it in pieces, and a page reads it back from the chain and runs it in your browser. etchamodel.xyz
```

## Pinned post

| Field | Value |
|---|---|
| Media | `launch/video/demo.mp4` (demo video) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | Screen recording of the live site: a model file is uploaded, shrunk, paid for and written to Bitcoin, and then it runs on its own page. |

### X native

```text
You can put a small AI model on Bitcoin and run it from there in a browser.

Etch a Model takes a model file, makes it much smaller, cuts it into pieces and writes the pieces into Bitcoin blocks. A page then reads them back and runs the model on your device.

**Etching a model**

1. Open etchamodel.xyz/etch and drop in a .safetensors or llama2.c .bin file, or paste a Hugging Face link.
2. Read the two samples. One comes from your original and one from the small version.
3. Give it a name, and tell us where the inscriptions and any leftover sats should go.
4. Save the recovery file your browser makes, then pay once in bitcoin.
5. Watch a box fill for each piece that lands in a block.

**What it accepts and what it costs**

Models: Llama and GPT-2 types, up to 30 million parameters
Piece size: up to 395,000 bytes
Price: the miner fee plus 15% for us, with a 3,000 sat minimum
Keys: made in your browser, for one job

The bird on our first page lives on the chain too. This is its own page: [MAINNET_PAGE_LINK]

*Everything you write this way is public and permanent, so etch a model you'd be happy for strangers to run.*

etchamodel.xyz
```

### Unicode copy-ready

```text
You can put a small AI model on Bitcoin and run it from there in a browser.

Etch a Model takes a model file, makes it much smaller, cuts it into pieces and writes the pieces into Bitcoin blocks. A page then reads them back and runs the model on your device.

𝗘𝘁𝗰𝗵𝗶𝗻𝗴 𝗮 𝗺𝗼𝗱𝗲𝗹

1. Open etchamodel.xyz/etch and drop in a .safetensors or llama2.c .bin file, or paste a Hugging Face link.
2. Read the two samples. One comes from your original and one from the small version.
3. Give it a name, and tell us where the inscriptions and any leftover sats should go.
4. Save the recovery file your browser makes, then pay once in bitcoin.
5. Watch a box fill for each piece that lands in a block.

𝗪𝗵𝗮𝘁 𝗶𝘁 𝗮𝗰𝗰𝗲𝗽𝘁𝘀 𝗮𝗻𝗱 𝘄𝗵𝗮𝘁 𝗶𝘁 𝗰𝗼𝘀𝘁𝘀

Models: Llama and GPT-2 types, up to 30 million parameters
Piece size: up to 395,000 bytes
Price: the miner fee plus 15% for us, with a 3,000 sat minimum
Keys: made in your browser, for one job

The bird on our first page lives on the chain too. This is its own page: [MAINNET_PAGE_LINK]

𝘌𝘷𝘦𝘳𝘺𝘵𝘩𝘪𝘯𝘨 𝘺𝘰𝘶 𝘸𝘳𝘪𝘵𝘦 𝘵𝘩𝘪𝘴 𝘸𝘢𝘺 𝘪𝘴 𝘱𝘶𝘣𝘭𝘪𝘤 𝘢𝘯𝘥 𝘱𝘦𝘳𝘮𝘢𝘯𝘦𝘯𝘵, 𝘴𝘰 𝘦𝘵𝘤𝘩 𝘢 𝘮𝘰𝘥𝘦𝘭 𝘺𝘰𝘶'𝘥 𝘣𝘦 𝘩𝘢𝘱𝘱𝘺 𝘧𝘰𝘳 𝘴𝘵𝘳𝘢𝘯𝘨𝘦𝘳𝘴 𝘵𝘰 𝘳𝘶𝘯.

etchamodel.xyz
```

## Launch post

| Field | Value |
|---|---|
| Media | `launch/video/launch.mp4` (launch video) |
| Kind | story |
| Post when | after mainnet opens |
| Alt text | Launch film: an engraved robin is cut into numbered tiles, each tile goes into a Bitcoin block, and the tiles join again as the model writes a story. |

### X native

```text
There's a storytelling AI in Bitcoin block [MAINNET_BLOCK], and your browser can run it.

It's a very small one. It started as a 260,032-parameter model that writes children's stories, we trained it further on stories about birds, and the finished file is 94,915 bytes. Today we're opening the tool that put it there.

**What Etch a Model does**

1. You send a small language model, as a file or a Hugging Face link.
2. Our press shrinks it and shows you the same prompt answered before and after.
3. Your browser signs the Bitcoin transactions, and we broadcast them.
4. Every piece gets a SHA-256 hash on a list, and the list goes on the chain as well.
5. The model's page fetches the pieces, checks each hash and runs the model on your own device.

**The bird in numbers**

File: 94,915 bytes, down from 1,056,540
Bits for each weight: 2.92
Cost to write: [BIRD_COST]
Block: [MAINNET_BLOCK]
Page on the chain: [MAINNET_PAGE_LINK]

The engine that unpacks and runs it is 12,053 bytes of plain JavaScript, also stored on the chain. If our site is down, the bird's own page still has everything it needs, as long as you can reach a Bitcoin explorer that serves inscriptions.

*You give it the first few words and it makes up the rest, often with a bird in it.*

Try the bird, then bring your own model: etchamodel.xyz
```

### Unicode copy-ready

```text
There's a storytelling AI in Bitcoin block [MAINNET_BLOCK], and your browser can run it.

It's a very small one. It started as a 260,032-parameter model that writes children's stories, we trained it further on stories about birds, and the finished file is 94,915 bytes. Today we're opening the tool that put it there.

𝗪𝗵𝗮𝘁 𝗘𝘁𝗰𝗵 𝗮 𝗠𝗼𝗱𝗲𝗹 𝗱𝗼𝗲𝘀

1. You send a small language model, as a file or a Hugging Face link.
2. Our press shrinks it and shows you the same prompt answered before and after.
3. Your browser signs the Bitcoin transactions, and we broadcast them.
4. Every piece gets a SHA-256 hash on a list, and the list goes on the chain as well.
5. The model's page fetches the pieces, checks each hash and runs the model on your own device.

𝗧𝗵𝗲 𝗯𝗶𝗿𝗱 𝗶𝗻 𝗻𝘂𝗺𝗯𝗲𝗿𝘀

File: 94,915 bytes, down from 1,056,540
Bits for each weight: 2.92
Cost to write: [BIRD_COST]
Block: [MAINNET_BLOCK]
Page on the chain: [MAINNET_PAGE_LINK]

The engine that unpacks and runs it is 12,053 bytes of plain JavaScript, also stored on the chain. If our site is down, the bird's own page still has everything it needs, as long as you can reach a Bitcoin explorer that serves inscriptions.

𝘠𝘰𝘶 𝘨𝘪𝘷𝘦 𝘪𝘵 𝘵𝘩𝘦 𝘧𝘪𝘳𝘴𝘵 𝘧𝘦𝘸 𝘸𝘰𝘳𝘥𝘴 𝘢𝘯𝘥 𝘪𝘵 𝘮𝘢𝘬𝘦𝘴 𝘶𝘱 𝘵𝘩𝘦 𝘳𝘦𝘴𝘵, 𝘰𝘧𝘵𝘦𝘯 𝘸𝘪𝘵𝘩 𝘢 𝘣𝘪𝘳𝘥 𝘪𝘯 𝘪𝘵.

Try the bird, then bring your own model: etchamodel.xyz
```

## Post 01

| Field | Value |
|---|---|
| Media | `launch/media/01-small-bird.gif` (GIF) |
| Kind | story |
| Post when | after mainnet opens |
| Alt text | The first screen of the live site. The prompt "Once there was a small bird who" is continued word by word by the model next to an engraved robin. |

### X native

```text
"Once there was a small bird who" is all you have to type.

The first page of our site has a language model running in it. Press the button and it carries on the sentence, one word piece at a time, using your own processor. Nothing you type goes to our server.

**Where the bird came from**

1. We started with stories260K, a tiny Llama model by Andrej Karpathy, shared under the MIT licence.
2. We trained it further on stories from the TinyStories dataset that mention birds, nests and feathers again and again.
3. We rounded and packed the weights, which brought the file down to 94,915 bytes.
4. We wrote the file to Bitcoin. It's in block [MAINNET_BLOCK].

**What's inside the file**

It's a real transformer, with 5 layers and 8 attention heads. The original holds 260,032 weights in 1,056,540 bytes. The bird works out at 2.92 bits for each of them.

Be fair to it, though. A model this size knows short words, simple feelings and how a bedtime story goes. Ask it about tax law and you'll get a story about a bird.

*A whole language model fits in 94,915 bytes, vocabulary included.*

Give it a first line and post what it wrote: etchamodel.xyz
```

### Unicode copy-ready

```text
"Once there was a small bird who" is all you have to type.

The first page of our site has a language model running in it. Press the button and it carries on the sentence, one word piece at a time, using your own processor. Nothing you type goes to our server.

𝗪𝗵𝗲𝗿𝗲 𝘁𝗵𝗲 𝗯𝗶𝗿𝗱 𝗰𝗮𝗺𝗲 𝗳𝗿𝗼𝗺

1. We started with stories260K, a tiny Llama model by Andrej Karpathy, shared under the MIT licence.
2. We trained it further on stories from the TinyStories dataset that mention birds, nests and feathers again and again.
3. We rounded and packed the weights, which brought the file down to 94,915 bytes.
4. We wrote the file to Bitcoin. It's in block [MAINNET_BLOCK].

𝗪𝗵𝗮𝘁'𝘀 𝗶𝗻𝘀𝗶𝗱𝗲 𝘁𝗵𝗲 𝗳𝗶𝗹𝗲

It's a real transformer, with 5 layers and 8 attention heads. The original holds 260,032 weights in 1,056,540 bytes. The bird works out at 2.92 bits for each of them.

Be fair to it, though. A model this size knows short words, simple feelings and how a bedtime story goes. Ask it about tax law and you'll get a story about a bird.

𝘈 𝘸𝘩𝘰𝘭𝘦 𝘭𝘢𝘯𝘨𝘶𝘢𝘨𝘦 𝘮𝘰𝘥𝘦𝘭 𝘧𝘪𝘵𝘴 𝘪𝘯 94,915 𝘣𝘺𝘵𝘦𝘴, 𝘷𝘰𝘤𝘢𝘣𝘶𝘭𝘢𝘳𝘺 𝘪𝘯𝘤𝘭𝘶𝘥𝘦𝘥.

Give it a first line and post what it wrote: etchamodel.xyz
```

## Post 02

| Field | Value |
|---|---|
| Media | `launch/media/02-eight-times-smaller.png` (image) |
| Kind | explainer |
| Post when | now (testnet numbers) |
| Alt text | Two squares drawn to scale from the live compare page: 1,056,540 bytes before and 127,709 bytes after. |

### X native

```text
1,056,540 bytes went in and 127,709 came out, and it still tells stories.

That's a real run of stories260K through our live site. Miners charge for every byte, so a file that's 8.3 times smaller is a much smaller bill.

**Where the bytes went**

1. The original stores 260,032 weights at 4 bytes each. That's 1,040,128 bytes before anything else.
2. It also carries a table of rotary position values, 16,384 bytes. Any computer can work those out again, so we drop the table.
3. Some models store the same shared weights twice. We keep one copy.
4. Word pieces that never come up in our sample text are removed, together with their weights. Single characters stay, so you can still type any plain English word.
5. Each weight that's left is rounded, and a coder built for weights packs the rounded numbers.

**What that does to the price**

At a fee rate of 1 sat/vB, our price code gives these miner fees:

Original file: 3 pieces, about 267,000 sats
Small file: 1 piece, about 33,000 sats

Think of posting a parcel. You'd take the shoes out of the box and stuff the socks inside them before you pay by weight.

*The small file averages 3.93 bits for each weight of the original, and that count includes the vocabulary.*

See what your model shrinks to before you pay anything: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
1,056,540 bytes went in and 127,709 came out, and it still tells stories.

That's a real run of stories260K through our live site. Miners charge for every byte, so a file that's 8.3 times smaller is a much smaller bill.

𝗪𝗵𝗲𝗿𝗲 𝘁𝗵𝗲 𝗯𝘆𝘁𝗲𝘀 𝘄𝗲𝗻𝘁

1. The original stores 260,032 weights at 4 bytes each. That's 1,040,128 bytes before anything else.
2. It also carries a table of rotary position values, 16,384 bytes. Any computer can work those out again, so we drop the table.
3. Some models store the same shared weights twice. We keep one copy.
4. Word pieces that never come up in our sample text are removed, together with their weights. Single characters stay, so you can still type any plain English word.
5. Each weight that's left is rounded, and a coder built for weights packs the rounded numbers.

𝗪𝗵𝗮𝘁 𝘁𝗵𝗮𝘁 𝗱𝗼𝗲𝘀 𝘁𝗼 𝘁𝗵𝗲 𝗽𝗿𝗶𝗰𝗲

At a fee rate of 1 sat/vB, our price code gives these miner fees:

Original file: 3 pieces, about 267,000 sats
Small file: 1 piece, about 33,000 sats

Think of posting a parcel. You'd take the shoes out of the box and stuff the socks inside them before you pay by weight.

𝘛𝘩𝘦 𝘴𝘮𝘢𝘭𝘭 𝘧𝘪𝘭𝘦 𝘢𝘷𝘦𝘳𝘢𝘨𝘦𝘴 3.93 𝘣𝘪𝘵𝘴 𝘧𝘰𝘳 𝘦𝘢𝘤𝘩 𝘸𝘦𝘪𝘨𝘩𝘵 𝘰𝘧 𝘵𝘩𝘦 𝘰𝘳𝘪𝘨𝘪𝘯𝘢𝘭, 𝘢𝘯𝘥 𝘵𝘩𝘢𝘵 𝘤𝘰𝘶𝘯𝘵 𝘪𝘯𝘤𝘭𝘶𝘥𝘦𝘴 𝘵𝘩𝘦 𝘷𝘰𝘤𝘢𝘣𝘶𝘭𝘢𝘳𝘺.

See what your model shrinks to before you pay anything: etchamodel.xyz/etch
```

## Post 03

| Field | Value |
|---|---|
| Media | `launch/media/03-upload-a-model.mp4` (motion video) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | Screen recording with captions: a .bin file is dropped on the upload box and the press lists each step until the before and after sizes appear. |

### X native

```text
Got a small language model sitting in a folder? This is how to send it to the press.

You don't need an account or a wallet for this part. You only pay if you like the result.

**Before you start**

For a .safetensors model, put the weights, config.json and tokenizer.json together and drop them all at once. A llama2.c model is a single .bin file, and it can go in without a tokenizer if it uses the standard 512-word-piece one.

**On the page**

1. Open etchamodel.xyz/etch and drop the files on the box.
2. Read the first line. It tells you how many parameters and layers we found, so you can catch a wrong file early.
3. Watch the press work. It lists the word pieces it kept, measures which weights matter, and then tries several ways to pack them.
4. Compare the sizes and the two samples when they appear.
5. Type your own prompt into the small version. It runs on your device, from the exact bytes that would go on the chain.

**What the press refuses**

Files ending in .pt, .pth, .pkl or .ckpt can hold code that runs when somebody opens them, so we never open them. Export the model as .safetensors instead. Anything over 30 million parameters is also turned away, with a sentence that says why.

*You can close the tab while it works and come back by the same link, and a model you don't pay for is deleted after 48 hours.*

etchamodel.xyz/etch
```

### Unicode copy-ready

```text
Got a small language model sitting in a folder? This is how to send it to the press.

You don't need an account or a wallet for this part. You only pay if you like the result.

𝗕𝗲𝗳𝗼𝗿𝗲 𝘆𝗼𝘂 𝘀𝘁𝗮𝗿𝘁

For a .safetensors model, put the weights, config.json and tokenizer.json together and drop them all at once. A llama2.c model is a single .bin file, and it can go in without a tokenizer if it uses the standard 512-word-piece one.

𝗢𝗻 𝘁𝗵𝗲 𝗽𝗮𝗴𝗲

1. Open etchamodel.xyz/etch and drop the files on the box.
2. Read the first line. It tells you how many parameters and layers we found, so you can catch a wrong file early.
3. Watch the press work. It lists the word pieces it kept, measures which weights matter, and then tries several ways to pack them.
4. Compare the sizes and the two samples when they appear.
5. Type your own prompt into the small version. It runs on your device, from the exact bytes that would go on the chain.

𝗪𝗵𝗮𝘁 𝘁𝗵𝗲 𝗽𝗿𝗲𝘀𝘀 𝗿𝗲𝗳𝘂𝘀𝗲𝘀

Files ending in .pt, .pth, .pkl or .ckpt can hold code that runs when somebody opens them, so we never open them. Export the model as .safetensors instead. Anything over 30 million parameters is also turned away, with a sentence that says why.

𝘠𝘰𝘶 𝘤𝘢𝘯 𝘤𝘭𝘰𝘴𝘦 𝘵𝘩𝘦 𝘵𝘢𝘣 𝘸𝘩𝘪𝘭𝘦 𝘪𝘵 𝘸𝘰𝘳𝘬𝘴 𝘢𝘯𝘥 𝘤𝘰𝘮𝘦 𝘣𝘢𝘤𝘬 𝘣𝘺 𝘵𝘩𝘦 𝘴𝘢𝘮𝘦 𝘭𝘪𝘯𝘬, 𝘢𝘯𝘥 𝘢 𝘮𝘰𝘥𝘦𝘭 𝘺𝘰𝘶 𝘥𝘰𝘯'𝘵 𝘱𝘢𝘺 𝘧𝘰𝘳 𝘪𝘴 𝘥𝘦𝘭𝘦𝘵𝘦𝘥 𝘢𝘧𝘵𝘦𝘳 48 𝘩𝘰𝘶𝘳𝘴.

etchamodel.xyz/etch
```

## Post 04

| Field | Value |
|---|---|
| Media | `launch/media/04-why-we-built-it.mp4` (presenter video) |
| Kind | story |
| Post when | after mainnet opens |
| Alt text | A presenter talks to the camera about why small models belong on Bitcoin, with short cuts to the live site. Captions are on screen. |

### X native

```text
Somebody always pays for the server.

Most models you can download live on a company's disks. That works well, right up to the day a link changes or an account closes. We wanted a place where a small model could stay put and still be usable by a person who has never heard of us.

**Why Bitcoin**

Every full archive node keeps a copy of every block. Data in a block can't be edited afterwards, by us or by you. So we write the model there, and next to it we write the code that runs it.

**Why only small models**

1. Block space is sold by size, and a standard transaction stops at 400,000 weight units.
2. A model with billions of weights would need thousands of those transactions.
3. A model with 260,032 weights needs one. After the press, stories260K is 127,709 bytes.

**Who it's for**

We had a few people in mind. A student who trained a first model and wants to keep it. An artist who wants the model itself to be the piece. A researcher who'd like a fixed copy with a hash, so others can check they're running the same thing.

It's a poor fit if you need to update the model every week, or if the weights are private.

*We think a model you can keep should be one file, one price and one page that runs it.*

In the video we explain this out loud. Then go and poke at the bird: etchamodel.xyz
```

### Unicode copy-ready

```text
Somebody always pays for the server.

Most models you can download live on a company's disks. That works well, right up to the day a link changes or an account closes. We wanted a place where a small model could stay put and still be usable by a person who has never heard of us.

𝗪𝗵𝘆 𝗕𝗶𝘁𝗰𝗼𝗶𝗻

Every full archive node keeps a copy of every block. Data in a block can't be edited afterwards, by us or by you. So we write the model there, and next to it we write the code that runs it.

𝗪𝗵𝘆 𝗼𝗻𝗹𝘆 𝘀𝗺𝗮𝗹𝗹 𝗺𝗼𝗱𝗲𝗹𝘀

1. Block space is sold by size, and a standard transaction stops at 400,000 weight units.
2. A model with billions of weights would need thousands of those transactions.
3. A model with 260,032 weights needs one. After the press, stories260K is 127,709 bytes.

𝗪𝗵𝗼 𝗶𝘁'𝘀 𝗳𝗼𝗿

We had a few people in mind. A student who trained a first model and wants to keep it. An artist who wants the model itself to be the piece. A researcher who'd like a fixed copy with a hash, so others can check they're running the same thing.

It's a poor fit if you need to update the model every week, or if the weights are private.

𝘞𝘦 𝘵𝘩𝘪𝘯𝘬 𝘢 𝘮𝘰𝘥𝘦𝘭 𝘺𝘰𝘶 𝘤𝘢𝘯 𝘬𝘦𝘦𝘱 𝘴𝘩𝘰𝘶𝘭𝘥 𝘣𝘦 𝘰𝘯𝘦 𝘧𝘪𝘭𝘦, 𝘰𝘯𝘦 𝘱𝘳𝘪𝘤𝘦 𝘢𝘯𝘥 𝘰𝘯𝘦 𝘱𝘢𝘨𝘦 𝘵𝘩𝘢𝘵 𝘳𝘶𝘯𝘴 𝘪𝘵.

In the video we explain this out loud. Then go and poke at the bird: etchamodel.xyz
```

## Post 05

| Field | Value |
|---|---|
| Media | `launch/media/05-one-box-per-piece.gif` (GIF) |
| Kind | explainer |
| Post when | after mainnet opens |
| Alt text | The progress page of a real job. Boxes for the pieces, the list and the page fill in as each one reaches a block. |

### X native

```text
A Bitcoin transaction has a size limit, so we had to cut the models up.

When you etch a model you see a row of boxes. Each one is a real transaction, and it fills when a miner puts it in a block. Here's what's going on behind the row.

**How a file becomes pieces**

1. Nodes relay transactions of up to 400,000 weight units. We cut at 395,000 bytes, which leaves room for the signature and the output.
2. Your payment goes into one funding transaction. It has one output for each piece.
3. Every piece spends its own output. The bytes sit in the witness, inside an ordinals envelope, in chunks of 520 bytes.
4. When a model has more than one piece, the list waits until all of them are in a block. It can't point at something that never arrived.
5. The list and the page share one commit transaction, and the page carries its own copy of the list.

**A worked example**

Take a compressed file of 1,000,000 bytes.

Pieces: 395,000 + 395,000 + 210,000 bytes
Boxes on your screen: 5, which is 3 pieces, the list and the page
Transactions in total: 7, with the funding and commit transactions added

Witness bytes count a quarter of what other bytes do, so 4 bytes of model cost about 1 vB. That discount is the reason this is affordable at all.

*One million bytes makes 5 boxes, and the 127,709-byte story model we tested makes 3.*

Boxes from finished jobs are in the gallery: etchamodel.xyz/gallery
```

### Unicode copy-ready

```text
A Bitcoin transaction has a size limit, so we had to cut the models up.

When you etch a model you see a row of boxes. Each one is a real transaction, and it fills when a miner puts it in a block. Here's what's going on behind the row.

𝗛𝗼𝘄 𝗮 𝗳𝗶𝗹𝗲 𝗯𝗲𝗰𝗼𝗺𝗲𝘀 𝗽𝗶𝗲𝗰𝗲𝘀

1. Nodes relay transactions of up to 400,000 weight units. We cut at 395,000 bytes, which leaves room for the signature and the output.
2. Your payment goes into one funding transaction. It has one output for each piece.
3. Every piece spends its own output. The bytes sit in the witness, inside an ordinals envelope, in chunks of 520 bytes.
4. When a model has more than one piece, the list waits until all of them are in a block. It can't point at something that never arrived.
5. The list and the page share one commit transaction, and the page carries its own copy of the list.

𝗔 𝘄𝗼𝗿𝗸𝗲𝗱 𝗲𝘅𝗮𝗺𝗽𝗹𝗲

Take a compressed file of 1,000,000 bytes.

Pieces: 395,000 + 395,000 + 210,000 bytes
Boxes on your screen: 5, which is 3 pieces, the list and the page
Transactions in total: 7, with the funding and commit transactions added

Witness bytes count a quarter of what other bytes do, so 4 bytes of model cost about 1 vB. That discount is the reason this is affordable at all.

𝘖𝘯𝘦 𝘮𝘪𝘭𝘭𝘪𝘰𝘯 𝘣𝘺𝘵𝘦𝘴 𝘮𝘢𝘬𝘦𝘴 5 𝘣𝘰𝘹𝘦𝘴, 𝘢𝘯𝘥 𝘵𝘩𝘦 127,709-byte 𝘴𝘵𝘰𝘳𝘺 𝘮𝘰𝘥𝘦𝘭 𝘸𝘦 𝘵𝘦𝘴𝘵𝘦𝘥 𝘮𝘢𝘬𝘦𝘴 3.

Boxes from finished jobs are in the gallery: etchamodel.xyz/gallery
```

## Post 06

| Field | Value |
|---|---|
| Media | `launch/media/06-testnet-proof.png` (image) |
| Kind | story |
| Post when | now |
| Alt text | Card with four rows, engine, model, list and page, all in testnet4 block 166,863, next to a screenshot of the model's transaction in a public explorer. |

### X native

```text
Block 166,863 on testnet4 holds our first complete test, and you can go and look at it.

Before we let anyone spend real bitcoin, we did the whole thing on Bitcoin's test network, where the coins have no value. Four inscriptions landed in the same block.

**What we wrote**

Engine: 12,053 bytes of JavaScript
Model: a trial version of the bird, 155,946 bytes
List: the size and SHA-256 of the model
Page: a few lines of HTML that load the engine and the model

**How we checked it**

1. We read the model's transaction back from the chain.
2. We pulled the bytes out of its witness.
3. We compared them with the file on our disk. They're identical, byte for byte.

One thing did go wrong along the way. The list was refused at first with the error "missing inputs". Our sender tried again and it went through. Better to meet that on a test network.

**Look it up yourself**

This is the transaction that carries the model:
https://mempool.space/testnet4/tx/f582ea87949483526a09412c6323bc7a3eb17dcafc134d2abb4c042f0e71f9ff

That was a trial bird. The one on our first page is a newer file.

*All 155,946 bytes came back exactly as we sent them.*

etchamodel.xyz
```

### Unicode copy-ready

```text
Block 166,863 on testnet4 holds our first complete test, and you can go and look at it.

Before we let anyone spend real bitcoin, we did the whole thing on Bitcoin's test network, where the coins have no value. Four inscriptions landed in the same block.

𝗪𝗵𝗮𝘁 𝘄𝗲 𝘄𝗿𝗼𝘁𝗲

Engine: 12,053 bytes of JavaScript
Model: a trial version of the bird, 155,946 bytes
List: the size and SHA-256 of the model
Page: a few lines of HTML that load the engine and the model

𝗛𝗼𝘄 𝘄𝗲 𝗰𝗵𝗲𝗰𝗸𝗲𝗱 𝗶𝘁

1. We read the model's transaction back from the chain.
2. We pulled the bytes out of its witness.
3. We compared them with the file on our disk. They're identical, byte for byte.

One thing did go wrong along the way. The list was refused at first with the error "missing inputs". Our sender tried again and it went through. Better to meet that on a test network.

𝗟𝗼𝗼𝗸 𝗶𝘁 𝘂𝗽 𝘆𝗼𝘂𝗿𝘀𝗲𝗹𝗳

This is the transaction that carries the model:
https://mempool.space/testnet4/tx/f582ea87949483526a09412c6323bc7a3eb17dcafc134d2abb4c042f0e71f9ff

That was a trial bird. The one on our first page is a newer file.

𝘈𝘭𝘭 155,946 𝘣𝘺𝘵𝘦𝘴 𝘤𝘢𝘮𝘦 𝘣𝘢𝘤𝘬 𝘦𝘹𝘢𝘤𝘵𝘭𝘺 𝘢𝘴 𝘸𝘦 𝘴𝘦𝘯𝘵 𝘵𝘩𝘦𝘮.

etchamodel.xyz
```

## Post 07

| Field | Value |
|---|---|
| Media | `launch/media/07-a-step-for-each-weight.mp4` (motion video) |
| Kind | explainer |
| Post when | now |
| Alt text | Animation of a grid of weights. Cells that matter keep a fine ruler, other cells get a coarse one, and many snap to zero. |

### X native

```text
How do you store a number in under 4 bits without wrecking the model it belongs to?

You work out which numbers matter. Some weights can move a lot and the model writes the same story. Others move a little and it starts to babble. Our press measures that first and rounds second.

**What the press does**

1. It runs text through your model and estimates how much the loss moves when each weight moves. The maths name is a Fisher estimate.
2. Every weight gets a step size from three small numbers: one for the matrix, one for its row and one for its column. The step is 2^((matrix + row + column) / 4).
3. A single dial sets how coarse the whole model is. The press turns the dial and tests again until it's near our quality limit.
4. Models with up to 2 million weights are also retrained while they're rounded, with your original as the teacher.
5. For larger models, each rounding error is pushed into the columns that come next, so the errors partly cancel out.

**In kitchen terms**

A recipe needs the yeast to the gram. The flour can be a bit off, and "some parsley" is fine. If you wrote every ingredient to four decimals you'd waste a lot of paper.

stories260K came out at 127,709 bytes this way. That averages 3.93 bits for each original weight, where the original used 32.

*Precision goes to the weights that change the output, and many of the others become zero.*

Watch it happen to your own file: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
How do you store a number in under 4 bits without wrecking the model it belongs to?

You work out which numbers matter. Some weights can move a lot and the model writes the same story. Others move a little and it starts to babble. Our press measures that first and rounds second.

𝗪𝗵𝗮𝘁 𝘁𝗵𝗲 𝗽𝗿𝗲𝘀𝘀 𝗱𝗼𝗲𝘀

1. It runs text through your model and estimates how much the loss moves when each weight moves. The maths name is a Fisher estimate.
2. Every weight gets a step size from three small numbers: one for the matrix, one for its row and one for its column. The step is 2^((matrix + row + column) / 4).
3. A single dial sets how coarse the whole model is. The press turns the dial and tests again until it's near our quality limit.
4. Models with up to 2 million weights are also retrained while they're rounded, with your original as the teacher.
5. For larger models, each rounding error is pushed into the columns that come next, so the errors partly cancel out.

𝗜𝗻 𝗸𝗶𝘁𝗰𝗵𝗲𝗻 𝘁𝗲𝗿𝗺𝘀

A recipe needs the yeast to the gram. The flour can be a bit off, and "some parsley" is fine. If you wrote every ingredient to four decimals you'd waste a lot of paper.

stories260K came out at 127,709 bytes this way. That averages 3.93 bits for each original weight, where the original used 32.

𝘗𝘳𝘦𝘤𝘪𝘴𝘪𝘰𝘯 𝘨𝘰𝘦𝘴 𝘵𝘰 𝘵𝘩𝘦 𝘸𝘦𝘪𝘨𝘩𝘵𝘴 𝘵𝘩𝘢𝘵 𝘤𝘩𝘢𝘯𝘨𝘦 𝘵𝘩𝘦 𝘰𝘶𝘵𝘱𝘶𝘵, 𝘢𝘯𝘥 𝘮𝘢𝘯𝘺 𝘰𝘧 𝘵𝘩𝘦 𝘰𝘵𝘩𝘦𝘳𝘴 𝘣𝘦𝘤𝘰𝘮𝘦 𝘻𝘦𝘳𝘰.

Watch it happen to your own file: etchamodel.xyz/etch
```

## Post 08

| Field | Value |
|---|---|
| Media | `launch/media/08-the-full-price.png` (image) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | The price table of the live site with five rows: miner fee, service fee, sats that stay on the inscriptions, buffer and total. |

### X native

```text
43,192 sats was the total on one of our test quotes, and only 4,987 of it was ours.

You see the full price before you pay, split into four lines. Here's how to read it, using that quote: the 127,709-byte story model at 1 sat/vB on the test network.

**The four lines**

Miner fee: 33,242 sats for 5 transactions
Service fee: 4,987 sats, which is 15% of the line above
Stays on your inscriptions: 1,638 sats, 546 on each of the 3
Buffer: 3,325 sats, in case the fee has to go up

**What happens to each one**

1. The miner fee goes to whoever mines the blocks.
2. The service fee goes to us. It never drops under 3,000 sats, so on a miner fee below 20,000 sats our share is more than 15%.
3. The 546s are yours. They sit at your ordinals address and carry the inscriptions.
4. Whatever is left of the buffer goes back to your refund address, unless the amount is too tiny for Bitcoin to send.

**Why you can check it**

Your browser works out the same price from the file itself, using fixed rules: 15%, 3,000 sats and 546 sats. If our server's answer is different, the page stops before it asks for money.

Fee rates move all day, so your total will differ from this one. The page shows the rate it used.

*You pay once, and there's no monthly bill for keeping a model on the chain.*

Get a price for your file: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
43,192 sats was the total on one of our test quotes, and only 4,987 of it was ours.

You see the full price before you pay, split into four lines. Here's how to read it, using that quote: the 127,709-byte story model at 1 sat/vB on the test network.

𝗧𝗵𝗲 𝗳𝗼𝘂𝗿 𝗹𝗶𝗻𝗲𝘀

Miner fee: 33,242 sats for 5 transactions
Service fee: 4,987 sats, which is 15% of the line above
Stays on your inscriptions: 1,638 sats, 546 on each of the 3
Buffer: 3,325 sats, in case the fee has to go up

𝗪𝗵𝗮𝘁 𝗵𝗮𝗽𝗽𝗲𝗻𝘀 𝘁𝗼 𝗲𝗮𝗰𝗵 𝗼𝗻𝗲

1. The miner fee goes to whoever mines the blocks.
2. The service fee goes to us. It never drops under 3,000 sats, so on a miner fee below 20,000 sats our share is more than 15%.
3. The 546s are yours. They sit at your ordinals address and carry the inscriptions.
4. Whatever is left of the buffer goes back to your refund address, unless the amount is too tiny for Bitcoin to send.

𝗪𝗵𝘆 𝘆𝗼𝘂 𝗰𝗮𝗻 𝗰𝗵𝗲𝗰𝗸 𝗶𝘁

Your browser works out the same price from the file itself, using fixed rules: 15%, 3,000 sats and 546 sats. If our server's answer is different, the page stops before it asks for money.

Fee rates move all day, so your total will differ from this one. The page shows the rate it used.

𝘠𝘰𝘶 𝘱𝘢𝘺 𝘰𝘯𝘤𝘦, 𝘢𝘯𝘥 𝘵𝘩𝘦𝘳𝘦'𝘴 𝘯𝘰 𝘮𝘰𝘯𝘵𝘩𝘭𝘺 𝘣𝘪𝘭𝘭 𝘧𝘰𝘳 𝘬𝘦𝘦𝘱𝘪𝘯𝘨 𝘢 𝘮𝘰𝘥𝘦𝘭 𝘰𝘯 𝘵𝘩𝘦 𝘤𝘩𝘢𝘪𝘯.

Get a price for your file: etchamodel.xyz/etch
```

## Post 09

| Field | Value |
|---|---|
| Media | `launch/media/09-one-wrong-byte.gif` (GIF) |
| Kind | explainer |
| Post when | now |
| Alt text | The check section of the live site. One byte is changed, the hash no longer matches, and the tile with the wrong piece is refused. |

### X native

```text
Change one byte of an etched model and its page won't run it.

We put a button for this on our first page, so you can break the bird yourself and watch what happens.

**What the model page checks**

1. It reads the list from the chain. The list gives the ID, size and SHA-256 of every piece.
2. It downloads each piece from a public Bitcoin API. Our own copy is the last place it looks.
3. It takes the bytes out of the transaction and hashes them in your browser.
4. A piece with the wrong size or hash is thrown away, and the page asks the next API for it.
5. When all pieces are in, it joins them and hashes the complete file too.

Only then does it unpack the weights.

**Why a hash is enough**

SHA-256 turns any file into 64 characters. Flip a single bit of the file and you get a completely different 64. Nobody knows a way to build a second file with the same result, so a match means you have the same bytes that were etched.

There's one thing to know. The hashes protect the pieces, and the list is what they're compared with. If you want to be strict, open the list in two different explorers, or read it from your own node.

It's like a sealed jar. The seal can't tell you if the jam is good, but you'll know if somebody opened it.

*The check runs on your device, every time the page is opened.*

Go and break the bird: etchamodel.xyz
```

### Unicode copy-ready

```text
Change one byte of an etched model and its page won't run it.

We put a button for this on our first page, so you can break the bird yourself and watch what happens.

𝗪𝗵𝗮𝘁 𝘁𝗵𝗲 𝗺𝗼𝗱𝗲𝗹 𝗽𝗮𝗴𝗲 𝗰𝗵𝗲𝗰𝗸𝘀

1. It reads the list from the chain. The list gives the ID, size and SHA-256 of every piece.
2. It downloads each piece from a public Bitcoin API. Our own copy is the last place it looks.
3. It takes the bytes out of the transaction and hashes them in your browser.
4. A piece with the wrong size or hash is thrown away, and the page asks the next API for it.
5. When all pieces are in, it joins them and hashes the complete file too.

Only then does it unpack the weights.

𝗪𝗵𝘆 𝗮 𝗵𝗮𝘀𝗵 𝗶𝘀 𝗲𝗻𝗼𝘂𝗴𝗵

SHA-256 turns any file into 64 characters. Flip a single bit of the file and you get a completely different 64. Nobody knows a way to build a second file with the same result, so a match means you have the same bytes that were etched.

There's one thing to know. The hashes protect the pieces, and the list is what they're compared with. If you want to be strict, open the list in two different explorers, or read it from your own node.

It's like a sealed jar. The seal can't tell you if the jam is good, but you'll know if somebody opened it.

𝘛𝘩𝘦 𝘤𝘩𝘦𝘤𝘬 𝘳𝘶𝘯𝘴 𝘰𝘯 𝘺𝘰𝘶𝘳 𝘥𝘦𝘷𝘪𝘤𝘦, 𝘦𝘷𝘦𝘳𝘺 𝘵𝘪𝘮𝘦 𝘵𝘩𝘦 𝘱𝘢𝘨𝘦 𝘪𝘴 𝘰𝘱𝘦𝘯𝘦𝘥.

Go and break the bird: etchamodel.xyz
```

## Post 10

| Field | Value |
|---|---|
| Media | `launch/media/10-recovery-file.mp4` (motion video) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | Captioned recording: the recovery file is downloaded, chosen again for the check, and then the payment address opens. |

### X native

```text
Save the recovery file before you send a single sat. The page insists on it, and this is why.

Your browser makes a fresh Bitcoin key for each job. We never receive that key, which also means we can't make you another one. The recovery file is your copy.

**Saving it properly**

1. Accept the price, then press "Make my key and recovery file".
2. Download the file and put it somewhere you'll find again.
3. Choose that same file when the page asks for it. Your browser compares it with the key, and the payment step opens only if they match.
4. Pay.
5. Download the newer file when the page offers it. The job is signed by then, and the new file can finish the work without our site.

**What's in it**

It's a small JSON file. It holds the one-time key, your refund address, your ordinals address, the price you accepted and the hash of every piece. After signing it holds the signed transactions as well.

Anyone who has the file can take coins that aren't spent yet. Treat it like cash until the job is done. Once every piece is in a block and the leftover is back with you, there's nothing in it worth stealing.

Say your laptop dies halfway through a job. Open etchamodel.xyz/recover on another computer, choose the newest file, and carry on from there. That page talks to public Bitcoin APIs and never to our server.

*The first file can get your money back, and the newer one can also finish the job.*

etchamodel.xyz/recover
```

### Unicode copy-ready

```text
Save the recovery file before you send a single sat. The page insists on it, and this is why.

Your browser makes a fresh Bitcoin key for each job. We never receive that key, which also means we can't make you another one. The recovery file is your copy.

𝗦𝗮𝘃𝗶𝗻𝗴 𝗶𝘁 𝗽𝗿𝗼𝗽𝗲𝗿𝗹𝘆

1. Accept the price, then press "Make my key and recovery file".
2. Download the file and put it somewhere you'll find again.
3. Choose that same file when the page asks for it. Your browser compares it with the key, and the payment step opens only if they match.
4. Pay.
5. Download the newer file when the page offers it. The job is signed by then, and the new file can finish the work without our site.

𝗪𝗵𝗮𝘁'𝘀 𝗶𝗻 𝗶𝘁

It's a small JSON file. It holds the one-time key, your refund address, your ordinals address, the price you accepted and the hash of every piece. After signing it holds the signed transactions as well.

Anyone who has the file can take coins that aren't spent yet. Treat it like cash until the job is done. Once every piece is in a block and the leftover is back with you, there's nothing in it worth stealing.

Say your laptop dies halfway through a job. Open etchamodel.xyz/recover on another computer, choose the newest file, and carry on from there. That page talks to public Bitcoin APIs and never to our server.

𝘛𝘩𝘦 𝘧𝘪𝘳𝘴𝘵 𝘧𝘪𝘭𝘦 𝘤𝘢𝘯 𝘨𝘦𝘵 𝘺𝘰𝘶𝘳 𝘮𝘰𝘯𝘦𝘺 𝘣𝘢𝘤𝘬, 𝘢𝘯𝘥 𝘵𝘩𝘦 𝘯𝘦𝘸𝘦𝘳 𝘰𝘯𝘦 𝘤𝘢𝘯 𝘢𝘭𝘴𝘰 𝘧𝘪𝘯𝘪𝘴𝘩 𝘵𝘩𝘦 𝘫𝘰𝘣.

etchamodel.xyz/recover
```

## Post 11

| Field | Value |
|---|---|
| Media | `launch/media/11-hugging-face-link.gif` (GIF) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | A Hugging Face model name is pasted into the live site and the press starts with the line "Downloading the model from Hugging Face". |

### X native

```text
Paste a Hugging Face link and skip the download.

If your model already lives on the Hub, our server can fetch it from there. You don't have to move files around on your laptop first.

**From a link to a small file**

1. Copy the model's address, or just the owner/name part. For example: [HF_EXAMPLE]
2. Paste it at etchamodel.xyz/etch and press "Fetch it".
3. We download the weights, config.json and tokenizer.json, and the press starts.
4. Keep the link to the page if you want to leave. It finds your model again.

**Will my model work?**

Type: Llama or GPT-2 in config.json
Size: up to 30 million parameters
Weights: .safetensors only
Language: English, since we measure quality on English text

A few Llama variants are refused, such as ones with bias terms, a custom head size or scaled rotary positions. Our engine is 12,053 bytes and doesn't have code for them. The page tells you which rule your model hit.

**Please check the licence**

A link works for any public model, including ones that aren't yours. An etch is permanent, so make sure the licence lets you republish the weights. If it asks for credit, put the credit in the "About" text. It's written on the chain with the model and holds up to 280 characters.

*One pasted line is enough to see how small a Hub model gets.*

etchamodel.xyz/etch
```

### Unicode copy-ready

```text
Paste a Hugging Face link and skip the download.

If your model already lives on the Hub, our server can fetch it from there. You don't have to move files around on your laptop first.

𝗙𝗿𝗼𝗺 𝗮 𝗹𝗶𝗻𝗸 𝘁𝗼 𝗮 𝘀𝗺𝗮𝗹𝗹 𝗳𝗶𝗹𝗲

1. Copy the model's address, or just the owner/name part. For example: [HF_EXAMPLE]
2. Paste it at etchamodel.xyz/etch and press "Fetch it".
3. We download the weights, config.json and tokenizer.json, and the press starts.
4. Keep the link to the page if you want to leave. It finds your model again.

𝗪𝗶𝗹𝗹 𝗺𝘆 𝗺𝗼𝗱𝗲𝗹 𝘄𝗼𝗿𝗸?

Type: Llama or GPT-2 in config.json
Size: up to 30 million parameters
Weights: .safetensors only
Language: English, since we measure quality on English text

A few Llama variants are refused, such as ones with bias terms, a custom head size or scaled rotary positions. Our engine is 12,053 bytes and doesn't have code for them. The page tells you which rule your model hit.

𝗣𝗹𝗲𝗮𝘀𝗲 𝗰𝗵𝗲𝗰𝗸 𝘁𝗵𝗲 𝗹𝗶𝗰𝗲𝗻𝗰𝗲

A link works for any public model, including ones that aren't yours. An etch is permanent, so make sure the licence lets you republish the weights. If it asks for credit, put the credit in the "About" text. It's written on the chain with the model and holds up to 280 characters.

𝘖𝘯𝘦 𝘱𝘢𝘴𝘵𝘦𝘥 𝘭𝘪𝘯𝘦 𝘪𝘴 𝘦𝘯𝘰𝘶𝘨𝘩 𝘵𝘰 𝘴𝘦𝘦 𝘩𝘰𝘸 𝘴𝘮𝘢𝘭𝘭 𝘢 𝘏𝘶𝘣 𝘮𝘰𝘥𝘦𝘭 𝘨𝘦𝘵𝘴.

etchamodel.xyz/etch
```

## Post 12

| Field | Value |
|---|---|
| Media | `launch/media/12-full-walkthrough.mp4` (presenter video) |
| Kind | how-to |
| Post when | after mainnet opens |
| Alt text | A presenter walks through the live site from upload to finished model page. The screen recording fills the frame and the presenter is in a corner. |

### X native

```text
We recorded the whole job, from a file on a laptop to a model running off the chain.

The video goes through it at talking speed. If you'd rather read, this is the same tour.

**Screen by screen**

1. A llama2.c file goes into the upload box.
2. The press works on it. The page counts each attempt and shows the smallest one that passed.
3. Both versions continue "Once upon a time", and there's a box to try the small one yourself.
4. We fill in a name, a line about the model and a starting prompt. These are permanent, so check the spelling.
5. Xverse, UniSat or Leather can fill in the two addresses, or you can type them.
6. The full price appears, split into four lines with a total.
7. We save the recovery file, then choose it again to prove we did.
8. We pay with a wallet button. Sending the exact amount from any other Bitcoin wallet works too.
9. The boxes fill as pieces land, and the tab can be closed.
10. The model's own page reads the pieces back, checks the hashes and gives us a prompt box.

**What's happening on the Bitcoin side**

With one piece there are five transactions: funding, the piece, a commit, the list and the page. Your browser signs all five right after your payment shows up. Our server checks the signatures and sends them out.

The link at the end is the part to share. Whoever opens it gets a running model, with a card for posts and a second link to the copy that lives entirely on the chain.

*The whole job is ten stops, with one payment and one file to keep safe.*

Start at the first one: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
We recorded the whole job, from a file on a laptop to a model running off the chain.

The video goes through it at talking speed. If you'd rather read, this is the same tour.

𝗦𝗰𝗿𝗲𝗲𝗻 𝗯𝘆 𝘀𝗰𝗿𝗲𝗲𝗻

1. A llama2.c file goes into the upload box.
2. The press works on it. The page counts each attempt and shows the smallest one that passed.
3. Both versions continue "Once upon a time", and there's a box to try the small one yourself.
4. We fill in a name, a line about the model and a starting prompt. These are permanent, so check the spelling.
5. Xverse, UniSat or Leather can fill in the two addresses, or you can type them.
6. The full price appears, split into four lines with a total.
7. We save the recovery file, then choose it again to prove we did.
8. We pay with a wallet button. Sending the exact amount from any other Bitcoin wallet works too.
9. The boxes fill as pieces land, and the tab can be closed.
10. The model's own page reads the pieces back, checks the hashes and gives us a prompt box.

𝗪𝗵𝗮𝘁'𝘀 𝗵𝗮𝗽𝗽𝗲𝗻𝗶𝗻𝗴 𝗼𝗻 𝘁𝗵𝗲 𝗕𝗶𝘁𝗰𝗼𝗶𝗻 𝘀𝗶𝗱𝗲

With one piece there are five transactions: funding, the piece, a commit, the list and the page. Your browser signs all five right after your payment shows up. Our server checks the signatures and sends them out.

The link at the end is the part to share. Whoever opens it gets a running model, with a card for posts and a second link to the copy that lives entirely on the chain.

𝘛𝘩𝘦 𝘸𝘩𝘰𝘭𝘦 𝘫𝘰𝘣 𝘪𝘴 𝘵𝘦𝘯 𝘴𝘵𝘰𝘱𝘴, 𝘸𝘪𝘵𝘩 𝘰𝘯𝘦 𝘱𝘢𝘺𝘮𝘦𝘯𝘵 𝘢𝘯𝘥 𝘰𝘯𝘦 𝘧𝘪𝘭𝘦 𝘵𝘰 𝘬𝘦𝘦𝘱 𝘴𝘢𝘧𝘦.

Start at the first one: etchamodel.xyz/etch
```

## Post 13

| Field | Value |
|---|---|
| Media | `launch/media/13-the-engine.png` (image) |
| Kind | explainer |
| Post when | now |
| Alt text | The first lines of the engine source beside its size, 12,053 bytes, and its testnet4 block, 166,863. |

### X native

```text
One script runs every model we etch, and we wrote it to the chain as well.

It's 12,053 bytes of plain JavaScript, written by us from top to bottom. An etched model is a pile of numbers until something like this opens it.

**What fits in 12,053 bytes**

1. A decoder that turns the packed bytes back into weights.
2. A tokenizer that splits your prompt into the model's word pieces.
3. The maths for two families of model, Llama and GPT-2.
4. A sampler that picks each next word piece, with temperature 0.8 and top-p 0.9.
5. A small web page with a prompt box, a stop button and a box for each piece.

**How a model finds it**

Every model page on the chain is a few lines of HTML. It holds the list of pieces and the inscription ID of the engine, and it loads the engine by that ID. So the engine is written once on a network and every model there can use it. You don't pay for it again.

It runs on your processor and keeps up to 1,024 word pieces of text in mind. A tiny model is quick. One near the 30 million limit will be noticeably slower, since this is ordinary JavaScript with no graphics card involved.

The same 12,053 bytes are on testnet4 today, in block 166,863.

Think of an old game cartridge that came with the console inside it.

*The page needs a browser and an explorer that serves inscriptions, and it loads no code from our site.*

See the engine at work on the bird's own page: [MAINNET_PAGE_LINK]
```

### Unicode copy-ready

```text
One script runs every model we etch, and we wrote it to the chain as well.

It's 12,053 bytes of plain JavaScript, written by us from top to bottom. An etched model is a pile of numbers until something like this opens it.

𝗪𝗵𝗮𝘁 𝗳𝗶𝘁𝘀 𝗶𝗻 12,053 𝗯𝘆𝘁𝗲𝘀

1. A decoder that turns the packed bytes back into weights.
2. A tokenizer that splits your prompt into the model's word pieces.
3. The maths for two families of model, Llama and GPT-2.
4. A sampler that picks each next word piece, with temperature 0.8 and top-p 0.9.
5. A small web page with a prompt box, a stop button and a box for each piece.

𝗛𝗼𝘄 𝗮 𝗺𝗼𝗱𝗲𝗹 𝗳𝗶𝗻𝗱𝘀 𝗶𝘁

Every model page on the chain is a few lines of HTML. It holds the list of pieces and the inscription ID of the engine, and it loads the engine by that ID. So the engine is written once on a network and every model there can use it. You don't pay for it again.

It runs on your processor and keeps up to 1,024 word pieces of text in mind. A tiny model is quick. One near the 30 million limit will be noticeably slower, since this is ordinary JavaScript with no graphics card involved.

The same 12,053 bytes are on testnet4 today, in block 166,863.

Think of an old game cartridge that came with the console inside it.

𝘛𝘩𝘦 𝘱𝘢𝘨𝘦 𝘯𝘦𝘦𝘥𝘴 𝘢 𝘣𝘳𝘰𝘸𝘴𝘦𝘳 𝘢𝘯𝘥 𝘢𝘯 𝘦𝘹𝘱𝘭𝘰𝘳𝘦𝘳 𝘵𝘩𝘢𝘵 𝘴𝘦𝘳𝘷𝘦𝘴 𝘪𝘯𝘴𝘤𝘳𝘪𝘱𝘵𝘪𝘰𝘯𝘴, 𝘢𝘯𝘥 𝘪𝘵 𝘭𝘰𝘢𝘥𝘴 𝘯𝘰 𝘤𝘰𝘥𝘦 𝘧𝘳𝘰𝘮 𝘰𝘶𝘳 𝘴𝘪𝘵𝘦.

See the engine at work on the bird's own page: [MAINNET_PAGE_LINK]
```

## Post 14

| Field | Value |
|---|---|
| Media | `launch/media/14-yes-or-no.mp4` (motion video) |
| Kind | explainer |
| Post when | now |
| Alt text | Animation: the number 3 is asked five yes or no questions, and each answer costs a different fraction of a bit. |

### X native

```text
Rounding makes the weights small, and a game of twenty questions makes them smaller.

After rounding, a model is a long run of little whole numbers. Lots of zeros, some ones, a few larger values. A zip program would treat them like any other file. We wrote a coder that knows they're weights.

**How one number gets stored**

Say the next weight is 3. The coder writes it as five answers:

1. Yes, it's something other than zero.
2. No, it isn't negative.
3. Yes, it's more than 1.
4. Yes, it's more than 2.
5. No, it isn't more than 3.

An answer that was easy to guess costs far less than one bit. That's how arithmetic coding works: the better your guess, the less you write down.

**Where the guesses come from**

Six small predictors look at the neighbours. Was the last weight in this row big? How about the one above it? Has this column been mostly zeros so far? A mixer blends the six opinions and keeps adjusting which of them it trusts.

The decoder in your browser makes the same guesses in the same order, so it can undo every step. Both sides use whole-number maths only. Two computers can disagree about the last digit of a fraction, and here one different digit would scramble everything after it.

If you've played Guess Who, you know the feeling. A good question early saves you three later.

*The predictors start from nothing for every file and learn its habits as they go.*

Drop in a model and see the final size: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
Rounding makes the weights small, and a game of twenty questions makes them smaller.

After rounding, a model is a long run of little whole numbers. Lots of zeros, some ones, a few larger values. A zip program would treat them like any other file. We wrote a coder that knows they're weights.

𝗛𝗼𝘄 𝗼𝗻𝗲 𝗻𝘂𝗺𝗯𝗲𝗿 𝗴𝗲𝘁𝘀 𝘀𝘁𝗼𝗿𝗲𝗱

Say the next weight is 3. The coder writes it as five answers:

1. Yes, it's something other than zero.
2. No, it isn't negative.
3. Yes, it's more than 1.
4. Yes, it's more than 2.
5. No, it isn't more than 3.

An answer that was easy to guess costs far less than one bit. That's how arithmetic coding works: the better your guess, the less you write down.

𝗪𝗵𝗲𝗿𝗲 𝘁𝗵𝗲 𝗴𝘂𝗲𝘀𝘀𝗲𝘀 𝗰𝗼𝗺𝗲 𝗳𝗿𝗼𝗺

Six small predictors look at the neighbours. Was the last weight in this row big? How about the one above it? Has this column been mostly zeros so far? A mixer blends the six opinions and keeps adjusting which of them it trusts.

The decoder in your browser makes the same guesses in the same order, so it can undo every step. Both sides use whole-number maths only. Two computers can disagree about the last digit of a fraction, and here one different digit would scramble everything after it.

If you've played Guess Who, you know the feeling. A good question early saves you three later.

𝘛𝘩𝘦 𝘱𝘳𝘦𝘥𝘪𝘤𝘵𝘰𝘳𝘴 𝘴𝘵𝘢𝘳𝘵 𝘧𝘳𝘰𝘮 𝘯𝘰𝘵𝘩𝘪𝘯𝘨 𝘧𝘰𝘳 𝘦𝘷𝘦𝘳𝘺 𝘧𝘪𝘭𝘦 𝘢𝘯𝘥 𝘭𝘦𝘢𝘳𝘯 𝘪𝘵𝘴 𝘩𝘢𝘣𝘪𝘵𝘴 𝘢𝘴 𝘵𝘩𝘦𝘺 𝘨𝘰.

Drop in a model and see the final size: etchamodel.xyz/etch
```

## Post 15

| Field | Value |
|---|---|
| Media | `launch/media/15-the-quality-limit.png` (image) |
| Kind | explainer |
| Post when | now (testnet numbers) |
| Alt text | Two samples from the live compare page, the original on the left and the small version on the right, both continuing "Once upon a time". |

### X native

```text
Five percent is the most damage we let the press do.

You can make any model tiny if you don't care what it says afterwards. So we wrote the limit down before we tuned anything, and the press isn't allowed to move it.

**The two tests**

1. Prediction. We give both versions text that the press never trained or tuned on. The small one's error, measured for each byte of text, may be up to 5% higher than the original's.
2. Repetition. We let both write, and count how often the same four word pieces come round again. The small one can't get stuck in loops much more than the original does.

The press keeps the smallest file it finds that passes, and the finished file has to clear both tests.

**How we keep it honest**

The score comes from the finished file. We unpack it and run it, the same way your browser will, instead of scoring the weights we had in memory. For story models the test text is the TinyStories validation set, split by a hash: one half for tuning and the other for the final score. Other models are tested on general English.

If nothing passes, you get a refusal and a reason. We'd rather lose the job.

**What 5% looks like**

stories260K passed at 127,709 bytes, down from 1,056,540. On the page you'll see both versions continue "Once upon a time", and you can judge that with your own eyes. If the small one reads worse to you, keep your money.

*The test sets the limit for the press, and your own reading decides whether you pay.*

etchamodel.xyz/etch
```

### Unicode copy-ready

```text
Five percent is the most damage we let the press do.

You can make any model tiny if you don't care what it says afterwards. So we wrote the limit down before we tuned anything, and the press isn't allowed to move it.

𝗧𝗵𝗲 𝘁𝘄𝗼 𝘁𝗲𝘀𝘁𝘀

1. Prediction. We give both versions text that the press never trained or tuned on. The small one's error, measured for each byte of text, may be up to 5% higher than the original's.
2. Repetition. We let both write, and count how often the same four word pieces come round again. The small one can't get stuck in loops much more than the original does.

The press keeps the smallest file it finds that passes, and the finished file has to clear both tests.

𝗛𝗼𝘄 𝘄𝗲 𝗸𝗲𝗲𝗽 𝗶𝘁 𝗵𝗼𝗻𝗲𝘀𝘁

The score comes from the finished file. We unpack it and run it, the same way your browser will, instead of scoring the weights we had in memory. For story models the test text is the TinyStories validation set, split by a hash: one half for tuning and the other for the final score. Other models are tested on general English.

If nothing passes, you get a refusal and a reason. We'd rather lose the job.

𝗪𝗵𝗮𝘁 5% 𝗹𝗼𝗼𝗸𝘀 𝗹𝗶𝗸𝗲

stories260K passed at 127,709 bytes, down from 1,056,540. On the page you'll see both versions continue "Once upon a time", and you can judge that with your own eyes. If the small one reads worse to you, keep your money.

𝘛𝘩𝘦 𝘵𝘦𝘴𝘵 𝘴𝘦𝘵𝘴 𝘵𝘩𝘦 𝘭𝘪𝘮𝘪𝘵 𝘧𝘰𝘳 𝘵𝘩𝘦 𝘱𝘳𝘦𝘴𝘴, 𝘢𝘯𝘥 𝘺𝘰𝘶𝘳 𝘰𝘸𝘯 𝘳𝘦𝘢𝘥𝘪𝘯𝘨 𝘥𝘦𝘤𝘪𝘥𝘦𝘴 𝘸𝘩𝘦𝘵𝘩𝘦𝘳 𝘺𝘰𝘶 𝘱𝘢𝘺.

etchamodel.xyz/etch
```

## Post 16

| Field | Value |
|---|---|
| Media | `launch/media/16-take-your-coins-back.gif` (GIF) |
| Kind | how-to |
| Post when | after a refund is seen on testnet4 |
| Alt text | The recovery page of the live site: a file is chosen, the page shows the amount that comes back, and the refund is sent. |

### X native

```text
Changed your mind halfway? Your unspent coins can come back without asking us.

The coins sit at an address that belongs to the key in your recovery file. We can't move them, so we also can't hold them up.

**Getting a refund**

1. Open etchamodel.xyz/recover and choose your newest recovery file.
2. Find "Take my coins back" and press "Show me what comes back".
3. Read the two numbers: what arrives at your refund address, and the miner fee for sending it.
4. Press "Stop the job and send them".

It also works from the first file, the one you saved before you paid.

**What comes back**

The page looks for every output your one-time key can spend. That covers the payment itself and the money set aside for pieces that haven't been written. It puts them into one transaction to your refund address. Each one adds about 58 vB, so a few hundred sats can be worth less than the fee to move them, and the page leaves those behind.

**When it's worth doing**

Early is best. If the funding transaction isn't in a block yet, everything comes back, our service fee included, less the miner fee for the refund.

A piece that has been sent but isn't in a block is harder. Bitcoin only lets you replace it by paying more than it would have paid, so most of that money goes to miners anyway. And a piece that's in a block stays there for good.

*Use a refund address from your own wallet, because an exchange deposit address may not credit it.*

etchamodel.xyz/recover
```

### Unicode copy-ready

```text
Changed your mind halfway? Your unspent coins can come back without asking us.

The coins sit at an address that belongs to the key in your recovery file. We can't move them, so we also can't hold them up.

𝗚𝗲𝘁𝘁𝗶𝗻𝗴 𝗮 𝗿𝗲𝗳𝘂𝗻𝗱

1. Open etchamodel.xyz/recover and choose your newest recovery file.
2. Find "Take my coins back" and press "Show me what comes back".
3. Read the two numbers: what arrives at your refund address, and the miner fee for sending it.
4. Press "Stop the job and send them".

It also works from the first file, the one you saved before you paid.

𝗪𝗵𝗮𝘁 𝗰𝗼𝗺𝗲𝘀 𝗯𝗮𝗰𝗸

The page looks for every output your one-time key can spend. That covers the payment itself and the money set aside for pieces that haven't been written. It puts them into one transaction to your refund address. Each one adds about 58 vB, so a few hundred sats can be worth less than the fee to move them, and the page leaves those behind.

𝗪𝗵𝗲𝗻 𝗶𝘁'𝘀 𝘄𝗼𝗿𝘁𝗵 𝗱𝗼𝗶𝗻𝗴

Early is best. If the funding transaction isn't in a block yet, everything comes back, our service fee included, less the miner fee for the refund.

A piece that has been sent but isn't in a block is harder. Bitcoin only lets you replace it by paying more than it would have paid, so most of that money goes to miners anyway. And a piece that's in a block stays there for good.

𝘜𝘴𝘦 𝘢 𝘳𝘦𝘧𝘶𝘯𝘥 𝘢𝘥𝘥𝘳𝘦𝘴𝘴 𝘧𝘳𝘰𝘮 𝘺𝘰𝘶𝘳 𝘰𝘸𝘯 𝘸𝘢𝘭𝘭𝘦𝘵, 𝘣𝘦𝘤𝘢𝘶𝘴𝘦 𝘢𝘯 𝘦𝘹𝘤𝘩𝘢𝘯𝘨𝘦 𝘥𝘦𝘱𝘰𝘴𝘪𝘵 𝘢𝘥𝘥𝘳𝘦𝘴𝘴 𝘮𝘢𝘺 𝘯𝘰𝘵 𝘤𝘳𝘦𝘥𝘪𝘵 𝘪𝘵.

etchamodel.xyz/recover
```

## Post 17

| Field | Value |
|---|---|
| Media | `launch/media/17-etch-token.png` (image) |
| Kind | story |
| Post when | after the owner fills in the open facts |
| Alt text | The token page of the live site with the two uses of $ETCH and the line "Contract address: not live yet". |

### X native

```text
$ETCH will do two things on our site, and this post lists both, along with who gets paid.

The token isn't live. Any address you see before we publish one on etchamodel.xyz/token is a fake.

**What holders get when it's live**

1. With 1,000,000 $ETCH in your wallet you pay no service fee. You still pay the miners.
2. The same holders vote on which community model gets etched next. A vote weighs as much as the $ETCH in the wallet when the round closes, and a wallet that has dropped under 1,000,000 by then counts as zero.

Take the 127,709-byte model from our test quote. The service fee on it was 4,987 sats, and a holder would pay 0 for that line.

**How the check works**

You sign a message with your Solana wallet, and our server reads its balance. The message is plain text that says what it's for. It isn't a transaction, it costs nothing and it can't move your tokens.

**Who earns what**

Creator fee: it will be 0.5% on pump.fun, paid to the owner of Etch a Model
Owner's holdings: [DEV_HOLDINGS]
Trading pair: it will be PINO, the custom pair setting on pump.fun
Contract address: not live yet

You can etch, run and share models without the token. It changes one line of the price and gives you a say in the vote.

*If you never etch a model and don't care about the vote, $ETCH has no use for you here.*

The address will appear on this page when there is one: etchamodel.xyz/token
```

### Unicode copy-ready

```text
$ETCH will do two things on our site, and this post lists both, along with who gets paid.

The token isn't live. Any address you see before we publish one on etchamodel.xyz/token is a fake.

𝗪𝗵𝗮𝘁 𝗵𝗼𝗹𝗱𝗲𝗿𝘀 𝗴𝗲𝘁 𝘄𝗵𝗲𝗻 𝗶𝘁'𝘀 𝗹𝗶𝘃𝗲

1. With 1,000,000 $ETCH in your wallet you pay no service fee. You still pay the miners.
2. The same holders vote on which community model gets etched next. A vote weighs as much as the $ETCH in the wallet when the round closes, and a wallet that has dropped under 1,000,000 by then counts as zero.

Take the 127,709-byte model from our test quote. The service fee on it was 4,987 sats, and a holder would pay 0 for that line.

𝗛𝗼𝘄 𝘁𝗵𝗲 𝗰𝗵𝗲𝗰𝗸 𝘄𝗼𝗿𝗸𝘀

You sign a message with your Solana wallet, and our server reads its balance. The message is plain text that says what it's for. It isn't a transaction, it costs nothing and it can't move your tokens.

𝗪𝗵𝗼 𝗲𝗮𝗿𝗻𝘀 𝘄𝗵𝗮𝘁

Creator fee: it will be 0.5% on pump.fun, paid to the owner of Etch a Model
Owner's holdings: [DEV_HOLDINGS]
Trading pair: it will be PINO, the custom pair setting on pump.fun
Contract address: not live yet

You can etch, run and share models without the token. It changes one line of the price and gives you a say in the vote.

𝘐𝘧 𝘺𝘰𝘶 𝘯𝘦𝘷𝘦𝘳 𝘦𝘵𝘤𝘩 𝘢 𝘮𝘰𝘥𝘦𝘭 𝘢𝘯𝘥 𝘥𝘰𝘯'𝘵 𝘤𝘢𝘳𝘦 𝘢𝘣𝘰𝘶𝘵 𝘵𝘩𝘦 𝘷𝘰𝘵𝘦, $ETCH 𝘩𝘢𝘴 𝘯𝘰 𝘶𝘴𝘦 𝘧𝘰𝘳 𝘺𝘰𝘶 𝘩𝘦𝘳𝘦.

The address will appear on this page when there is one: etchamodel.xyz/token
```

## Post 18

| Field | Value |
|---|---|
| Media | `launch/media/18-where-the-bird-came-from.gif` (GIF) |
| Kind | story |
| Post when | after mainnet opens |
| Alt text | The bird on the live site writes a line, then the credits appear: stories260K by Andrej Karpathy, MIT licence, and the TinyStories dataset. |

### X native

```text
Credit where it's due: we didn't teach this bird to talk from scratch.

Our demo model stands on two pieces of other people's work, and both deserve a look even if you never touch Bitcoin.

**The model**

stories260K is one of Andrej Karpathy's tinyllamas, released under the MIT licence. He trained them to go with llama2.c, a small C program that runs Llama models. Here's its shape:

Weights: 260,032
Layers: 5
Attention heads: 8
Vocabulary: 512 word pieces

**The stories**

TinyStories, by Ronen Eldan and Yuanzhi Li, is a dataset of short tales written with words a small child would know. It was made to find out how small a model can be and still write sentences that hang together. This one manages it with fewer weights than a phone photo has pixels.

**What we added**

1. More training, on the TinyStories tales that are full of birds.
2. The press, which took the file down to 94,915 bytes.
3. The engine and the page that run it from block [MAINNET_BLOCK].

Our upload box reads the original llama2.c format directly, so a model you trained with that project can go in as a .bin file.

Neither the author of the model nor the makers of the dataset have anything to do with Etch a Model. We just like their work.

*The MIT licence is the reason we're allowed to build on this model, and its author's name belongs next to it.*

https://huggingface.co/karpathy/tinyllamas
```

### Unicode copy-ready

```text
Credit where it's due: we didn't teach this bird to talk from scratch.

Our demo model stands on two pieces of other people's work, and both deserve a look even if you never touch Bitcoin.

𝗧𝗵𝗲 𝗺𝗼𝗱𝗲𝗹

stories260K is one of Andrej Karpathy's tinyllamas, released under the MIT licence. He trained them to go with llama2.c, a small C program that runs Llama models. Here's its shape:

Weights: 260,032
Layers: 5
Attention heads: 8
Vocabulary: 512 word pieces

𝗧𝗵𝗲 𝘀𝘁𝗼𝗿𝗶𝗲𝘀

TinyStories, by Ronen Eldan and Yuanzhi Li, is a dataset of short tales written with words a small child would know. It was made to find out how small a model can be and still write sentences that hang together. This one manages it with fewer weights than a phone photo has pixels.

𝗪𝗵𝗮𝘁 𝘄𝗲 𝗮𝗱𝗱𝗲𝗱

1. More training, on the TinyStories tales that are full of birds.
2. The press, which took the file down to 94,915 bytes.
3. The engine and the page that run it from block [MAINNET_BLOCK].

Our upload box reads the original llama2.c format directly, so a model you trained with that project can go in as a .bin file.

Neither the author of the model nor the makers of the dataset have anything to do with Etch a Model. We just like their work.

𝘛𝘩𝘦 𝘔𝘐𝘛 𝘭𝘪𝘤𝘦𝘯𝘤𝘦 𝘪𝘴 𝘵𝘩𝘦 𝘳𝘦𝘢𝘴𝘰𝘯 𝘸𝘦'𝘳𝘦 𝘢𝘭𝘭𝘰𝘸𝘦𝘥 𝘵𝘰 𝘣𝘶𝘪𝘭𝘥 𝘰𝘯 𝘵𝘩𝘪𝘴 𝘮𝘰𝘥𝘦𝘭, 𝘢𝘯𝘥 𝘪𝘵𝘴 𝘢𝘶𝘵𝘩𝘰𝘳'𝘴 𝘯𝘢𝘮𝘦 𝘣𝘦𝘭𝘰𝘯𝘨𝘴 𝘯𝘦𝘹𝘵 𝘵𝘰 𝘪𝘵.

https://huggingface.co/karpathy/tinyllamas
```

## Post 19

| Field | Value |
|---|---|
| Media | `launch/media/19-you-hold-the-key.mp4` (presenter video) |
| Kind | explainer |
| Post when | after mainnet opens |
| Alt text | A presenter explains why the browser signs the transactions, with cuts to the recovery file step on the live site. Captions are on screen. |

### X native

```text
We can't spend your bitcoin, and you can check how we arranged that.

A service like this would be easier to build if you sent us money and trusted us to do the rest. We didn't want to be holding it.

**One job, one key**

1. Your browser makes a random key when you accept a price. It's used for this job only.
2. The payment address comes from that key. The amount you send can only be moved by a signature from it.
3. When your payment shows up, the browser signs every transaction in one go. For a one-piece model that's 5.
4. Our server gets the signed transactions. Their outputs are fixed, so changing an address or an amount would break the signature.
5. The server checks every signature and hash, then broadcasts.

If a private key ever turned up in a request, the server is written to refuse the whole thing before it stores anything.

**What you're still relying on**

You load the page from us, so you're trusting that the code in your browser is the code we meant to send. The payment address on screen comes from your recovery file, and the page warns you if our server names a different one. And if you lose both the browser data and the file, the key is gone for you and for us.

It's like giving a courier sealed envelopes with the addresses already written. They can be slow, or drop one, but they can't send your letter to someone else.

*The key is made, used and finished with in one job, and it never needs to leave your browser or your file.*

The video shows the step where you save it. Or just try it: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
We can't spend your bitcoin, and you can check how we arranged that.

A service like this would be easier to build if you sent us money and trusted us to do the rest. We didn't want to be holding it.

𝗢𝗻𝗲 𝗷𝗼𝗯, 𝗼𝗻𝗲 𝗸𝗲𝘆

1. Your browser makes a random key when you accept a price. It's used for this job only.
2. The payment address comes from that key. The amount you send can only be moved by a signature from it.
3. When your payment shows up, the browser signs every transaction in one go. For a one-piece model that's 5.
4. Our server gets the signed transactions. Their outputs are fixed, so changing an address or an amount would break the signature.
5. The server checks every signature and hash, then broadcasts.

If a private key ever turned up in a request, the server is written to refuse the whole thing before it stores anything.

𝗪𝗵𝗮𝘁 𝘆𝗼𝘂'𝗿𝗲 𝘀𝘁𝗶𝗹𝗹 𝗿𝗲𝗹𝘆𝗶𝗻𝗴 𝗼𝗻

You load the page from us, so you're trusting that the code in your browser is the code we meant to send. The payment address on screen comes from your recovery file, and the page warns you if our server names a different one. And if you lose both the browser data and the file, the key is gone for you and for us.

It's like giving a courier sealed envelopes with the addresses already written. They can be slow, or drop one, but they can't send your letter to someone else.

𝘛𝘩𝘦 𝘬𝘦𝘺 𝘪𝘴 𝘮𝘢𝘥𝘦, 𝘶𝘴𝘦𝘥 𝘢𝘯𝘥 𝘧𝘪𝘯𝘪𝘴𝘩𝘦𝘥 𝘸𝘪𝘵𝘩 𝘪𝘯 𝘰𝘯𝘦 𝘫𝘰𝘣, 𝘢𝘯𝘥 𝘪𝘵 𝘯𝘦𝘷𝘦𝘳 𝘯𝘦𝘦𝘥𝘴 𝘵𝘰 𝘭𝘦𝘢𝘷𝘦 𝘺𝘰𝘶𝘳 𝘣𝘳𝘰𝘸𝘴𝘦𝘳 𝘰𝘳 𝘺𝘰𝘶𝘳 𝘧𝘪𝘭𝘦.

The video shows the step where you save it. Or just try it: etchamodel.xyz/etch
```

## Post 20

| Field | Value |
|---|---|
| Media | `launch/media/20-what-fits.mp4` (motion video) |
| Kind | story |
| Post when | after mainnet opens |
| Alt text | Captioned animation that sorts model cards into two trays, accepted and turned away, and ends on the upload box of the live site. |

### X native

```text
Please don't etch your company's secret model.

That's the first thing we tell people, because this is public, and nobody can delete it later. With that said, here's what works today and what doesn't.

**A good fit**

Types: Llama and GPT-2
Size: up to 30 million parameters
Files: .safetensors with its config.json and tokenizer.json, or a llama2.c .bin
Language: English
Payment: bitcoin, from any wallet

**What we turn away**

1. Pickle files such as .pt and .ckpt, since opening one can run hidden code.
2. Other families of model. The engine only has the maths for two.
3. Models we can't shrink inside the 5% limit. You'll get a reason instead of a bad file.
4. Anything too far from English, because we couldn't measure what we'd broken.

**What to expect from a small model**

A chatbot you use every day may have billions of weights. These have thousands or millions. They can tell short stories, finish a sentence in a certain style, or babble in a charming way. The one on our first page started from 260,032 weights, and it thinks about birds.

So pick a model that does one small thing you like. A name generator for your game. A poem machine fed on your own poems. Something you'd be pleased to open again years from now.

*If it's small, speaks English and is yours to share, it will probably fit.*

What would you want to keep? Reply with it, or try it now: etchamodel.xyz/etch
```

### Unicode copy-ready

```text
Please don't etch your company's secret model.

That's the first thing we tell people, because this is public, and nobody can delete it later. With that said, here's what works today and what doesn't.

𝗔 𝗴𝗼𝗼𝗱 𝗳𝗶𝘁

Types: Llama and GPT-2
Size: up to 30 million parameters
Files: .safetensors with its config.json and tokenizer.json, or a llama2.c .bin
Language: English
Payment: bitcoin, from any wallet

𝗪𝗵𝗮𝘁 𝘄𝗲 𝘁𝘂𝗿𝗻 𝗮𝘄𝗮𝘆

1. Pickle files such as .pt and .ckpt, since opening one can run hidden code.
2. Other families of model. The engine only has the maths for two.
3. Models we can't shrink inside the 5% limit. You'll get a reason instead of a bad file.
4. Anything too far from English, because we couldn't measure what we'd broken.

𝗪𝗵𝗮𝘁 𝘁𝗼 𝗲𝘅𝗽𝗲𝗰𝘁 𝗳𝗿𝗼𝗺 𝗮 𝘀𝗺𝗮𝗹𝗹 𝗺𝗼𝗱𝗲𝗹

A chatbot you use every day may have billions of weights. These have thousands or millions. They can tell short stories, finish a sentence in a certain style, or babble in a charming way. The one on our first page started from 260,032 weights, and it thinks about birds.

So pick a model that does one small thing you like. A name generator for your game. A poem machine fed on your own poems. Something you'd be pleased to open again years from now.

𝘐𝘧 𝘪𝘵'𝘴 𝘴𝘮𝘢𝘭𝘭, 𝘴𝘱𝘦𝘢𝘬𝘴 𝘌𝘯𝘨𝘭𝘪𝘴𝘩 𝘢𝘯𝘥 𝘪𝘴 𝘺𝘰𝘶𝘳𝘴 𝘵𝘰 𝘴𝘩𝘢𝘳𝘦, 𝘪𝘵 𝘸𝘪𝘭𝘭 𝘱𝘳𝘰𝘣𝘢𝘣𝘭𝘺 𝘧𝘪𝘵.

What would you want to keep? Reply with it, or try it now: etchamodel.xyz/etch
```
