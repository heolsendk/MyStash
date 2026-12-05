import { resolve } from "node:path";

const env = process.env;
const isProduction = env.NODE_ENV === "production";

function clean(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v ? v : undefined;
}

export const config = {
  isProduction,
  port: Number(env.PORT) || 3000,
  databasePath: resolve(clean(env.DATABASE_PATH) ?? "./data/mystash.db"),
  staticDir: resolve(clean(env.STATIC_DIR) ?? "../web/dist"),
  /** Full access: tasks, payouts, settings. */
  parentPassword: clean(env.PARENT_PASSWORD),
  /** Optional: may only mark tasks done / undo. */
  childPassword: clean(env.CHILD_PASSWORD),
  /** Signs login cookies. If unset, a random one is generated and stored in the database. */
  sessionSecret: clean(env.SESSION_SECRET),
  /** "auto" (default) = Secure cookie when the request arrived over HTTPS. */
  cookieSecure: (clean(env.COOKIE_SECURE) ?? "auto") as "auto" | "true" | "false",
  defaultCurrency: clean(env.DEFAULT_CURRENCY) ?? "DKK",
};

export function validateConfig() {
  const problems: string[] = [];
  if (isProduction && !config.parentPassword)
    problems.push("PARENT_PASSWORD must be set in production (it protects the app).");
  if (config.parentPassword && config.parentPassword.length < 6)
    problems.push("PARENT_PASSWORD must be at least 6 characters.");
  if (config.childPassword && config.childPassword.length < 4)
    problems.push("CHILD_PASSWORD must be at least 4 characters.");
  if (config.childPassword && config.childPassword === config.parentPassword)
    problems.push("CHILD_PASSWORD must be different from PARENT_PASSWORD.");
  if (problems.length) {
    console.error("❌ Configuration error:\n" + problems.map((p) => `  - ${p}`).join("\n"));
    process.exit(1);
  }
  if (!config.parentPassword)
    console.warn("⚠️  PARENT_PASSWORD is not set: login is disabled (development only).");
}
