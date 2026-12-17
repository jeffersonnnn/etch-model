// A Solana wallet signs a text message. It never signs a transaction here.
// Wallet Standard first, then the old window.solana.
export type SolWallet = { name: string; connect(): Promise<{ address: string; sign(message: string): Promise<string> }> };

type Account = { address: string; features?: readonly string[] };
type Standard = { name: string; chains?: readonly string[]; accounts: readonly Account[]; features: Record<string, any> };
const found = new Map<string, Standard>();
let listening = false;
function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const register = (...w: Standard[]) => {
    for (const x of w) if (x?.features?.["solana:signMessage"] && x.features["standard:connect"]) found.set(x.name, x);
    return () => undefined;
  };
  window.addEventListener("wallet-standard:register-wallet", (e) => (e as CustomEvent<(api: { register: typeof register }) => void>).detail?.({ register }));
  window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: { register } }));
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const utf8 = (s: string) => new TextEncoder().encode(s);

export function solWallets(): SolWallet[] {
  listen();
  const list: SolWallet[] = [...found.values()].map((w) => ({
    name: w.name.slice(0, 40),
    async connect() {
      const r = (await w.features["standard:connect"].connect()) as { accounts?: Account[] };
      const account = r?.accounts?.[0] ?? w.accounts[0];
      if (!account) throw new Error("The wallet gave no account.");
      return {
        address: account.address,
        async sign(message) {
          const [s] = (await w.features["solana:signMessage"].signMessage({ account, message: utf8(message) })) as { signature: Uint8Array }[];
          return b64(s!.signature);
        },
      };
    },
  }));
  const old = (globalThis as unknown as { solana?: any }).solana;
  if (!list.length && old?.signMessage)
    list.push({
      name: old.isPhantom ? "Phantom" : "Solana wallet",
      async connect() {
        const r = await old.connect();
        const address = String(r?.publicKey ?? old.publicKey);
        return { address, sign: async (m) => b64(((await old.signMessage(utf8(m), "utf8")) as { signature: Uint8Array }).signature) };
      },
    });
  return list;
}
