// Final values for the launch media. Fill in the nulls, then run the command in NOTES.md.
// A null value is never drawn: the line that needs it stays away.
export default {
  live: "https://etchamodel.xyz", // the site that the capture opens
  network: "mainnet",   // "mainnet" after the write. The pictures then lose the testnet4 label
  site: "etchamodel.xyz",            // the address people see, for example "etchamodel.xyz"
  birdBytes: 94915,       // size of the final bird file in bytes, a number
  birdBpp: 2.92,         // bits per parameter. null = birdBytes x 8 / 260,032
  birdCost: 15633,        // what the mainnet write cost, in sats, a number
  mainnetBlock: 980563,    // block height of the bird, a number
  pageLink: "https://ordinals.com/content/f179b9eae0ff7bec6dc1bf55aa664d502f1ed382492de766ea85a20c76f273cai0",        // link of the bird's on-chain page
  etchId: null,          // post 05: the job with 3 pieces, the 32 characters after /etch/
  refundFile: null,      // post 16: full path of the recovery file of a paid throwaway testnet4 job
  hfExample: "nickypro/tinyllama-15M",       // owner/name of the Hugging Face model for post 11
};
