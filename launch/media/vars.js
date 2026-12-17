// Final values for the launch media. Fill in the nulls, then run the command in NOTES.md.
// A null value is never drawn: the line that needs it stays away.
export default {
  live: "https://etch.2-24-46-80.sslip.io", // the site that the capture opens
  network: "testnet4",   // "mainnet" after the write. The pictures then lose the testnet4 label
  site: null,            // the address people see, for example "etchamodel.com"
  birdBytes: null,       // size of the final bird file in bytes, a number
  birdBpp: null,         // bits per parameter. null = birdBytes x 8 / 260,032
  birdCost: null,        // what the mainnet write cost, in sats, a number
  mainnetBlock: null,    // block height of the bird, a number
  pageLink: null,        // link of the bird's on-chain page
  hfExample: null,       // owner/name of the Hugging Face model for post 11
};
