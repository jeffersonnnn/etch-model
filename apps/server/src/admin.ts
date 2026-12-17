// Owner tools. They use the same database as the server.
//   bun src/admin.ts open-round "Round 1" 7 owner/name owner/name ...
//   bun src/admin.ts end-round          (the server then reads all balances again and closes it)
//   bun src/admin.ts votes
//   bun src/admin.ts hide <etch id>     bun src/admin.ts show <etch id>
import { loadConfig } from "./config";
import { openDb } from "./db";
import { Holders } from "./holders";
import { parseRepo } from "./intake";

const cfg = loadConfig();
const db = openDb(cfg.data);
const h = new Holders({ cfg, db, now: Date.now, fetch, log: console.log });
const [cmd, ...a] = process.argv.slice(2);
try {
  if (cmd === "open-round") console.log(`Round ${h.open((a[0] ?? "").slice(0, 80), Number(a[1]), a.slice(2).map(parseRepo))} is open.`);
  else if (cmd === "end-round") console.log(h.endNow() ? "The round ends now. The server closes it in a minute." : "No round is open.");
  else if (cmd === "votes") console.log(JSON.stringify(h.votes(), null, 1));
  else if (cmd === "hide" || cmd === "show") console.log(db.query("UPDATE etches SET hidden = ? WHERE id = ?").run(cmd === "hide" ? 1 : 0, a[0] ?? "").changes ? "Done." : "This etch is not here.");
  else console.log("Commands: open-round, end-round, votes, hide, show");
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
db.close();
