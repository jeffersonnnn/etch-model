post(22, "short", "22-the-red-hat.gif", "The engraved robin tells a story that the Small Bird model wrote. It starts with \"One day, a bird found a red hat\" and the words appear one after another.", """
We gave Small Bird eight words: "One day, a bird found a red hat."

It wrote a story where the bird says "Hello, bird! I have a new hat!" and then a bird gets scared and flies away.

We didn't fix a word. Give it your own first line: etchamodel.xyz""")

post(23, "short", "23-the-contract-address.png", "The $ETCH contract address in groups of four characters, so it is easy to compare: " + MINT, f"""
$ETCH has one contract address:

{MINT}

Compare it with the one on etchamodel.xyz/token, all the way to the last letter. If one character is different, you're looking at another token.""")

post(24, "short", "24-the-cat-plan.gif", "Three speech cards drop in one by one: the cat says \"Look, look!\", the dog says \"I want to catch the cat\", and the last one says \"Maybe we can fix the cat. We will share the cat.\"", """
Our model on Bitcoin wrote this about a dog and a cat:

"I want to catch the cat," said the dog.
"Maybe we can fix the cat. We will share the cat."

The cat was standing right there. What happens next?""")

post(25, "long", "25-links-that-work.png", "A list of three Hugging Face links that the press accepts, and the three files that a link must have: model.safetensors, config.json and tokenizer.json.", """
Some of you pasted a Hugging Face link and got a no. Here are three that get a yes.

**Copy one of these**

nickypro/tinyllama-15M
Maykeye/TinyLLama-v0
vijaymohan/gpt2-tinystories-from-scratch-10m

Paste it at etchamodel.xyz/etch and press "Fetch it". You don't need a wallet or an account to see how small it gets.

**Why other links fail**

A model page on Hugging Face is a folder, and we need three files from it:

1. model.safetensors, which holds the weights
2. config.json, which says how the layers fit together
3. tokenizer.json, which is the model's word list

Open the "Files" tab and look for those names. If one is missing, we can't build the model, and the page tells you which one.

**Two more rules**

The model has to be a Llama or GPT-2 type, with 30 million parameters or less. Its word list must also be the plain kind that those two types normally use. We tried some popular small models ourselves, and two were turned away for that last reason.

Found a small one that should work and doesn't? Reply with the link. We read them all, and the refusals tell us what to build next.""")

post(26, "long", "26-check-it-yourself.mp4", "Animation: the 64 characters of the hash of the downloaded file slide under the hash on the list, and they match one by one. Both belong to Small Bird, 94,915 bytes.", f"""
Is the bird really on Bitcoin? You can look, and you don't have to ask us.

**With a phone**

1. Open the transaction: https://mempool.space/tx/{PIECE}
2. Find the block number, which should be 980,563.
3. Press "Details". The long wall of letters and numbers in the witness is the model.

**With a computer**

1. Download the model from an explorer: https://ordinals.com/content/{PIECE}i0
2. Get its fingerprint. On a Mac, type shasum -a 256 in the terminal, add a space, drag the file in and press Enter. On Linux the command is sha256sum.
3. Open the list that we wrote next to the model, and find "sha256": https://ordinals.com/content/{LIST}i0

Both should start with 0a797700 and end with 07d90c95.

**What that tells you**

The fingerprint changes completely if one letter of the file changes. So a match means the file you hold is the file on the list.

We did it again with the raw transaction from Blockstream, a different explorer. It gave us 94,915 bytes and the same fingerprint.

If yours doesn't match, post a screenshot. We'd want to know.""")

post(27, "short", "27-it-was-a-goose.gif", "The bird model's sentence appears word by word: \"The little bird was afraid of the rain. It was a goose. It was a very careful dog.\"", """
Small Bird got confused:

"The little bird was afraid of the rain. It was a goose. It was a very careful dog."

Bird, goose or dog? Vote in the replies.""")

post(28, "long", "28-how-much-for-how-big.png", "Price table at 1 sat/vB with all costs included: 94,915 bytes for 32,869 sats, 250,000 bytes for 81,616 sats, 1,000,000 bytes for 319,096 sats, and 3,812,400 bytes for 1,209,181 sats.", """
How much does it cost to put a model on Bitcoin? It depends on two things: the size of the file after we shrink it, and how busy Bitcoin is.

**The full price at 1 sat/vB**

94,915 bytes: 32,869 sats
250,000 bytes: 81,616 sats
1,000,000 bytes: 319,096 sats
3,812,400 bytes: 1,209,181 sats

These come from the same code that makes the price on our site. Each one includes the miner fee, our 15%, the small amount that stays on your inscriptions, and a buffer. What we don't use of the buffer goes back to you.

**What those sizes are**

The smallest is Small Bird, which started with 260,032 weights. The largest is what nickypro/tinyllama-15M came down to in our press, and that one started with 15.2 million.

**What moves the price**

1 sat/vB is only an example. At 2 sat/vB the bird would be 64,099 sats, and at 0.4 we paid 15,633. The page always uses the rate of the moment and shows it to you.

You pay one time. After that the model sits in the block and nobody sends you a bill.

Want the number for a real model? Drop it at etchamodel.xyz/etch and look at the size first. Looking is free.""")

post(29, "short", "29-helpwinins.mp4", "The bird model's sentence appears: \"He would watch the birds and be happy and helpwinins.\" The invented word falls on the paper, grows large and gets a dictionary card with no meaning.", """
Small Bird invented a word.

"He would watch the birds and be happy and helpwinins."

It writes in pieces of words, and some of them don't fit together. We like this one anyway.

So what does helpwinins mean?""")

post(30, "long", "30-when-fees-jump.gif", "A dial moves from 1 to 2 sat/vB, and the slip that waits for a block stays outside. After the fee is raised, the slip drops into the block.", """
Bitcoin fees can double while your model is still on its way. Here's what happens to your job when they do.

**Nothing gets lost**

Your pieces are signed and sent. If miners start asking for more, the pieces that pay less wait in line. The ones that are already in a block stay there, whatever the fee does next.

**You get three choices**

1. Wait. Fees go down as well as up, and the job page stays open to you.
2. Raise the fee. You type a new rate, see what it costs, and your browser signs the waiting pieces again.
3. Stop, and send the coins that aren't in a block yet to your refund address.

**Who pays for a raise**

Every price has a buffer of 10% of the miner fee, and at least 1,000 sats. A raise uses that up before anything else.

A 10% buffer covers a small move. Take the bird at 1 sat/vB: the miner fee is 24,984 sats and the buffer is 2,499. If the rate went to 2 before anything was in a block, the miner fee would be 49,968. You would have to send more, or wait.

Small Bird didn't need any of this. It went in at the rate we paid, and we'd suggest the same plan: etch when Bitcoin is calm.

etchamodel.xyz/etch""")

post(31, "short", "31-who-owns-it.png", "Three engraved certificates for the piece, the list and the page, each with 546 sats, all pointing to your ordinals address.", """
Who owns a model after the etch? You do.

The piece, the list and the page are three inscriptions, and they arrive at your own address with 546 sats on each. You can keep them, send them or sell them. Nobody can edit them, and that includes us.""")

post(32, "long", "32-without-our-site.mp4", "Animation: the sign of etchamodel.xyz goes dark. The bird page still loads three files from Bitcoin, the page, the engine and the model, and the robin starts to write.", f"""
We unplugged our own website to see if the bird would survive.

**The test**

We took four transactions out of the Bitcoin chain with a public explorer. Then we opened the bird's page in a browser that was blocked from everything else, our site included.

It asked for three files:

1. The page, 812 bytes
2. The engine, 12,499 bytes
3. The model, 94,915 bytes

All three came from Bitcoin. Then the page checked the fingerprint of the model, and the bird started to write: "Every day, the bird would fly and look for shoes."

It sent no request to etchamodel.xyz.

**Why we built it this way**

Small projects close. Links die, and somebody forgets to pay for a domain. If that happens to us, the models shouldn't go with it.

**What you still need**

A browser, and any explorer that shows inscriptions. The page can't fetch things from Bitcoin alone, so an explorer or your own node has to hand over the files. Making a new etch does need us, or at least our code.

Try the page that doesn't know us:
{PAGE}""")

post(33, "short", "33-check-the-licence.gif", "Three licence cards get a stamp. MIT and Apache 2.0 get \"Yes, with credit\". The card without a licence gets \"Ask the author\".", """
Before you etch someone else's model, look for the licence on its page.

MIT or Apache 2.0: yes, and keep the author's name and licence with it.
No licence at all: ask the author.

An etch can't be taken down later, so ask before you pay.""")

post(34, "long", "34-how-the-vote-works.png", "A ballot paper with the rules of the vote: one wallet has one vote, a new vote replaces the old one, and balances are read again when the vote closes.", """
$ETCH holders will pick which community model gets etched next. There's no open vote yet, so read the rules before it counts.

**The ballot**

We put two or more small models from Hugging Face in a round. Each one has a link, so you can look at it before you choose.

**How you vote**

1. Open etchamodel.xyz/token and pick a model.
2. Sign a message with your Solana wallet. It names the round and your choice.
3. You can change your mind. A new vote replaces your old one.

The message isn't a transaction. It costs nothing, and it can't move your tokens.

**How we count**

A wallet needs 1,000,000 $ETCH to vote, and its weight is its balance. When the round closes, we read every balance again and use that number. A wallet that dropped under 1,000,000 by then counts as zero.

So a wallet can't vote, send its tokens to a second wallet and have both count in full.

**The weak spot**

Big wallets have a big say. That's how votes by balance work, and you should know it going in. We also choose the models on the ballot, so tell us what belongs there.

Which small model would you put on the first ballot? A link is perfect.""")

post(35, "short", "35-read-it-twice.mp4", "A name card with the typing error \"Samll Bird\" moves to the stamp. It stops, the two letters change places, and the card gets its stamp as \"Small Bird\".", """
The name and the "About" text of your model go on Bitcoin too.

There's no edit button afterwards, so read them twice before you pay. Type "Samll Bird" and it stays Samll Bird.""")

post(36, "short", "36-teach-it-sentences.png", "Two training sheets. The left one is a bare list of names. The right one has the same names in short sentences.", """
Want to etch a name generator for your game?

Train it on short sentences, like "The ghost is called Orla." We test every model on plain English, so one that has only seen a list of names will probably get turned away.""")

post(37, "short", "37-one-character.gif", "Four engraved game characters take turns on a card: a shopkeeper, a ghost, a parrot and a dragon.", """
You can give one character in your game a tiny brain that lives on Bitcoin.

Who gets it?

The shopkeeper
The ghost
The parrot
The dragon

We'd give it to the parrot. Nobody expects a parrot to make sense.""")

post(39, "short", "39-gpt-2-fits-too.mp4", "A paper strip for 42,586,776 bytes rolls up into a strip for 3,625,149 bytes. Both have their true lengths.", """
GPT-2 models work too.

We pressed one with 10.6 million weights that writes children's stories. It went from 42,586,776 bytes to 3,625,149. That was a test, so it isn't on the chain.

The model: https://huggingface.co/vijaymohan/gpt2-tinystories-from-scratch-10m""")

post(40, "short", "40-what-would-you-etch.png", "Four cards with ideas for small models: a poem model, a class project, a game character and a bedtime story model.", """
Four small models we'd like to see on Bitcoin:

A poem model, fed with your own poems
A class project, with everyone's names in it
A character from your game
A bedtime story model for one child

Which one would you make?""")

post(38, "long", "38-train-a-tiny-one.png", "Three steps to train a tiny model: make a word list, train a Llama with 541,536 weights, and save model.safetensors, config.json and tokenizer.json.", """
You can train your own tiny AI on a normal laptop. We did it ourselves to see if our advice holds up.

**What we did**

1. We took short children's stories from the public TinyStories set, about 7 million word pieces of text.
2. We made a word list from it with 1,024 entries. Coders call this a BPE tokenizer.
3. We trained a small Llama with 4 layers and 541,536 weights, using the free "transformers" library. No graphics card.
4. We saved it. The save_pretrained command writes the three files our site asks for: model.safetensors, config.json and tokenizer.json.

**How good is it?**

Not very. It wrote: "Hi Tim!" said Tim. So Tim talks to himself, but the sentences hold together.

**How small does it get?**

Our press took it from 2,170,120 bytes to 102,871. It also trains models this small a little more while it rounds the numbers, so the small version even scored slightly better than ours.

**For your own version**

Swap the stories for text you like, in English. Your poems, your game's dialogue, your class's jokes. Use text you're allowed to share, because a small model can repeat what it read.

New to code? Ask any AI assistant for "a tiny Llama training script with a BPE tokenizer" and start from there. Then drop the three files at etchamodel.xyz/etch""")

post(21, "long", "21-a-real-upload.mp4", "Video of a real run on etchamodel.xyz: a Hugging Face link is pasted, the press lists its steps, and 9,251,608 bytes become 1,012,807 bytes with 3.3% more prediction error.", """
Does the upload really work? We pasted a link into our own site and filmed what came back.

**What went in**

Maykeye/TinyLLama-v0, a free story model from Hugging Face with 4.6 million weights. Its file is 9,251,608 bytes.

**What the site did with it**

1. It opened the model and counted 4,621,376 parameters in 8 layers.
2. It saw that the model writes children's stories, so it tested it on stories.
3. It kept 9,969 of the 32,000 word pieces. The rest never came up.
4. It tried 9 ways to pack the numbers and kept the smallest one that passed.

**What came out**

1,012,807 bytes, which is 9.1 times smaller. Its prediction error went up 3.3%, and our limit is 5%.

The small version still tells a story: "One day, he found a big cake in his room. He thought it was very yummy. Tim wanted to share the oven with his friends."

Sharing the oven is a strange plan. The big version had Lily playing with a brown robot, so they're about even.

We stopped there and didn't pay to etch it. You can do the same run with the same link, without a wallet: etchamodel.xyz/etch""")
