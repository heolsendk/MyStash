/**
 * Makes a consistent copy of the database while the app is running.
 *   bun run backup                 -> ./data/backups/mystash-YYYY-MM-DD-HHMM.db
 *   bun run backup /path/out.db    -> custom destination
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const source = resolve(process.env.DATABASE_PATH ?? "./data/mystash.db");
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
const target = resolve(process.argv[2] ?? `${dirname(source)}/backups/mystash-${stamp}.db`);

mkdirSync(dirname(target), { recursive: true });
const db = new Database(source, { readonly: true });
db.query("VACUUM INTO ?").run(target);
db.close();
console.log(`✅ Backup written to ${target}`);
