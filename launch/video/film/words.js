// The only file to change after the mainnet write. Then render again (see ../NOTES.md).
// 1. Fill in block, bytes and cost from the real transaction.  2. Set live to "mainnet".
window.WORDS = (() => {
  const live = "mainnet"; // "testnet4", "mainnet" or "none"
  const facts = {
    testnet4: { block: "166,863", bytes: "155,946" },               // packages/btc/work/bird1.log, read back byte for byte
    mainnet: { block: "980,563", bytes: "94,915", cost: "$7.08" }, // read from the live site, see ../NOTES.md
  };
  const f = facts[live] || {};
  if (live === "mainnet" && !(f.block && f.bytes && f.cost)) throw Error("words.js: fill in block, bytes and cost");
  return {
    status: live === "mainnet" ? `Small Bird is in Bitcoin block ${f.block}.\n${f.bytes} bytes for ${f.cost}.`
      : live === "testnet4" ? `On Bitcoin testnet4 today.\nSmall Bird: block ${f.block}, ${f.bytes} bytes.` : "",
  };
})();
