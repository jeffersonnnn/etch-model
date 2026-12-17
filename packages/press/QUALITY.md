# Quality limit

Set on 2026-12-17, before any tuning. Do not move it to make a result pass.

1. **Loss gate.** On held-out text that no step trains or calibrates on, the loss of the compressed model
   (nats per byte of text) is at most **5% higher** than the loss of the model it replaces.
2. **Readable gate.** At temperature 0.8 and top-p 0.9, the share of repeated 4-grams in 8 samples of 200 tokens is at
   most 1.5 times the share for the original, plus 0.05.
3. The number comes from the decoded file (file -> decode -> run), never from the weights in memory.

Held-out text: the TinyStories V2 validation file, split by story. Stories with an even hash are for tuning choices, and
stories with an odd hash are the held-out set. For other models we also score a general English text and use the one
that the original model predicts best.

The press ships the smallest file that passes both gates.
