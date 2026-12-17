// The only file to change after the mainnet write. Then render again (see ../NOTES.md).
// 1. Fill in block, bytes and cost from the real transaction.  2. Set live to "mainnet".
window.WORDS = (() => {
  const live = "testnet4"; // "testnet4", "mainnet" or "none"
  const facts = {
    testnet4: { block: "166,863", bytes: "155,946" },               // packages/btc/work/bird1.log, read back byte for byte
    mainnet: { block: "", bytes: "", cost: "" },                     // for example block "930,000", bytes "75,000", cost "$11.05"
  };
  const f = facts[live] || {};
  if (live === "mainnet" && !(f.block && f.bytes && f.cost)) throw Error("words.js: fill in block, bytes and cost");
  return {
    status: live === "mainnet" ? `Small Bird is in Bitcoin block ${f.block}.\n${f.bytes} bytes for ${f.cost}.`
      : live === "testnet4" ? `On Bitcoin testnet4 today.\nSmall Bird: block ${f.block}, ${f.bytes} bytes.` : "",
  };
})();
