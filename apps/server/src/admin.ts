// Owner tools. They use the same database as the server.
//   bun src/admin.ts open-round "Round 1" 7 owner/name owner/name ...
//   bun src/admin.ts end-round          (the server then reads all balances again and closes it)
//   bun src/admin.ts votes
//   bun src/admin.ts add-model <file.etch> <report.json>     a file that the press made on another machine
//   bun src/admin.ts hide <etch id>     bun src/admin.ts show <etch id>
import { loadConfig } from "./config";
import { openDb } from "./db";
import { Holders } from "./holders";
import { parseRepo } from "./intake";
import { newId, sha256 } from "./util";
import fs from "node:fs";
import path from "node:path";

const cfg = loadConfig();
const db = openDb(cfg.data);
const h = new Holders({ cfg, db, now: Date.now, fetch, log: console.log });
const [cmd, ...a] = process.argv.slice(2);
try {
  if (cmd === "open-round") console.log(`Round ${h.open((a[0] ?? "").slice(0, 80), Number(a[1]), a.slice(2).map(parseRepo))} is open.`);
  else if (cmd === "end-round") console.log(h.endNow() ? "The round ends now. The server closes it in a minute." : "No round is open.");
  else if (cmd === "votes") console.log(JSON.stringify(h.votes(), null, 1));
  else if (cmd === "add-model") {
    const raw = fs.readFileSync(a[0]!), report = JSON.parse(fs.readFileSync(a[1]!, "utf8")), id = newId(), t = Date.now();
    if (raw.subarray(0, 5).toString("latin1") !== "ETCH\x01" || report.bytes !== raw.length) throw new Error("The file and the report do not belong together.");
    fs.mkdirSync(path.join(cfg.data, "models"), { recursive: true });
    fs.writeFileSync(path.join(cfg.data, "models", `${id}.etch`), raw);
    db.query("INSERT INTO models (id, state, source, repo, created, updated, report, etch_size, etch_sha) VALUES (?,?,?,?,?,?,?,?,?)").run(id, "ready", "upload", null, t, t, JSON.stringify(report), raw.length, sha256(raw));
    console.log(id);
  } else if (cmd === "hide" || cmd === "show") console.log(db.query("UPDATE etches SET hidden = ? WHERE id = ?").run(cmd === "hide" ? 1 : 0, a[0] ?? "").changes ? "Done." : "This etch is not here.");
  else console.log("Commands: add-model, open-round, end-round, votes, hide, show");
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
db.close();
