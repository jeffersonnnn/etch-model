// Short texts that only the home page uses. The long ones are in src/content/copy.ts. Check: scripts/copy.ts and check.py.
export const text = {
  hint: "Point at the bird to read the weights that draw it",
  hintTouch: "Touch the bird to read the weights that draw it",
  show: "Show me",
  stop: "Stop",
  film: {
    note: "The bird model fits in one piece. This film shows a larger model, in {N} pieces.",
    phases: ["Separating the portrait into its plates", "Cutting piece {I} of {N} into its block", "Every piece is in a block", "Laying each piece over its proof", "Piece {BAD} doesn't match, so it is refused", "The right copy matches", "Every hash matches, so the model runs"],
  },
  boxes: "An example with {N} pieces: {X} in a block",
  check: { list: "On the list", got: "Downloaded", result: "Result", good: "Every piece matches, so the model runs", bad: "Piece {I} is wrong, so the model will not run", change: "Change one byte", back: "Put the byte back" },
  cost: { label: "A model with {N} parameters, estimated", miners: "Miners", us: "Us", keep: "Stays on your inscriptions", buffer: "Buffer, and you get back what's left", pieces: "Pieces" },
  gallery: { demo: "The demo on this page", params: "{N} parameters" },
};
