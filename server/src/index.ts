import { config, validateConfig } from "./config";
import { openDatabase, getSetting, setSetting } from "./db";
import { generateSecret } from "./auth";
import { createApp } from "./app";

validateConfig();

const db = openDatabase(config.databasePath);

// Use SESSION_SECRET if given; otherwise create one once and keep it in the database.
let secret = config.sessionSecret ?? getSetting(db, "sessionSecret");
if (!secret) {
  secret = generateSecret();
  setSetting(db, "sessionSecret", secret);
}

const app = createApp({
  db,
  auth: { parentPassword: config.parentPassword, childPassword: config.childPassword, secret },
  staticDir: config.staticDir,
  cookieSecure: config.cookieSecure,
  defaultCurrency: config.defaultCurrency,
});

const server = Bun.serve({ port: config.port, hostname: "0.0.0.0", fetch: app.fetch });
console.log(`💰 MyStash running on http://localhost:${server.port}  (database: ${config.databasePath})`);

function shutdown() {
  server.stop();
  db.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
