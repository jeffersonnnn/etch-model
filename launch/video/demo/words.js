// The words and the cut of the demo. `live` "testnet4": the boxes and the model page come from a finished job on the test network.
// "mainnet": they come from Small Bird. First run `node ../media/src/cap-demo.mjs boxes model`, then see ../NOTES.md.
window.DEMO = (() => {
  const live = "mainnet", T = live === "testnet4";
  const cap = [ // [start, end, caption, small line]
    [0, 6.2, "This AI model runs in your browser.", "Small Bird, 260,032 parameters"],
    [6.2, 9.9, "1,056,540 bytes in. 94,915 bytes out.", "2.92 bits for each original parameter"],
    [9.9, 15.0, "Read both versions before you pay.", "The original is on the left, the small one on the right"],
    [15.0, 20.4, "Try the small one yourself.", "This is the exact file that goes on the chain"],
    [20.4, 24.3, "Give it a name. The name is permanent.", "Your wallet fills in the two addresses. They are hidden here"],
    [24.3, 29.9, "See the full price. You pay it once.", "Our quote on 17 December. The miner fee moves, so your price will differ"],
    [29.9, 36.7, "Your browser makes the key. Save the file.", "The payment step opens when you choose the same file again"],
    [36.7, 41.0, "Send one payment. We can't spend it.", "The address is hidden. We did not pay this one"],
    [41.0, 45.6, "A box fills when its piece is in a block.", T ? "A finished job on the test network" : "Small Bird, Bitcoin block 980,563"],
    [45.6, 51.0, "The page checks each hash.", "It reads the pieces back from the chain"],
    [51.0, 55.2, "Then the model runs on your device.", T ? "Test network job, 127,709 bytes" : "Small Bird, 94,915 bytes"],
  ];
  return { live, cap, bar: T ? "Test network (testnet4)" : "etchamodel.xyz", big: T ? "tboxes" : "boxes", model: T ? "tmodel" : "model" };
})();
