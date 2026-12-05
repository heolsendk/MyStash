import type { Database } from "bun:sqlite";
import { Hono, type Context, type Next } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { secureHeaders } from "hono/secure-headers";
import { getConnInfo, serveStatic } from "hono/bun";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  COOKIE_NAME,
  SESSION_DAYS,
  LoginLimiter,
  authRequired,
  checkPassword,
  createToken,
  verifyToken,
  type AuthOptions,
} from "./auth";
import { getSetting, newId, setSetting, toIso } from "./db";
import {
  CURRENCIES,
  CreateTaskSchema,
  LoginSchema,
  SettingsSchema,
  UpdateTaskSchema,
  type Currency,
  type Dashboard,
  type Role,
  type SessionInfo,
} from "./types";

export interface AppOptions {
  db: Database;
  auth: AuthOptions;
  staticDir?: string;
  cookieSecure?: "auto" | "true" | "false";
  defaultCurrency?: string;
}

type Env = { Variables: { role: Role } };

const err = (c: Context, status: 400 | 401 | 403 | 404 | 429, code: string, message: string) =>
  c.json({ error: { code, message } }, status);

export function createApp(opts: AppOptions) {
  const { db, auth } = opts;
  const limiter = new LoginLimiter();
  const app = new Hono<Env>();
  const fallbackCurrency: Currency = (CURRENCIES as readonly string[]).includes(opts.defaultCurrency ?? "")
    ? (opts.defaultCurrency as Currency)
    : "DKK";

  // ---------- data helpers ----------
  const q = {
    tasks: db.query<{ id: string; name: string; emoji: string; reward: number }, []>(
      `SELECT id, name, emoji, reward FROM "Task" WHERE archived = 0 ORDER BY createdAt ASC, rowid ASC`,
    ),
    unpaidByTask: db.query<{ taskId: string; count: number; earned: number; last: number | string }, []>(
      `SELECT taskId, COUNT(*) AS count, SUM(amount) AS earned, MAX(createdAt) AS last
       FROM "Completion" WHERE payoutId IS NULL GROUP BY taskId`,
    ),
    unpaidTotal: db.query<{ count: number; sum: number | null }, []>(
      `SELECT COUNT(*) AS count, SUM(amount) AS sum FROM "Completion" WHERE payoutId IS NULL`,
    ),
    paidTotal: db.query<{ sum: number | null }, []>(`SELECT SUM(amount) AS sum FROM "Payout"`),
    payouts: db.query<{ id: string; amount: number; taskCount: number; createdAt: number | string }, []>(
      `SELECT id, amount, taskCount, createdAt FROM "Payout" ORDER BY createdAt DESC LIMIT 50`,
    ),
    task: db.query<{ id: string; reward: number; archived: number }, [string]>(
      `SELECT id, reward, archived FROM "Task" WHERE id = ?`,
    ),
  };

  function currency(): Currency {
    const c = getSetting(db, "currency");
    return (CURRENCIES as readonly string[]).includes(c ?? "") ? (c as Currency) : fallbackCurrency;
  }

  function dashboard(): Dashboard {
    const unpaid = new Map(q.unpaidByTask.all().map((r) => [r.taskId, r]));
    const total = q.unpaidTotal.get()!;
    return {
      tasks: q.tasks.all().map((t) => {
        const u = unpaid.get(t.id);
        return {
          ...t,
          count: u?.count ?? 0,
          earned: u?.earned ?? 0,
          lastDoneAt: u ? toIso(u.last) : null,
        };
      }),
      balance: total.sum ?? 0,
      doneCount: total.count,
      lifetimePaid: q.paidTotal.get()?.sum ?? 0,
      payouts: q.payouts.all().map((p) => ({ ...p, createdAt: toIso(p.createdAt) })),
      currency: currency(),
    };
  }

  const ok = (c: Context, status: 200 | 201 = 200) => c.json({ data: dashboard() }, status);

  async function body(c: Context): Promise<unknown> {
    return c.req.json().catch(() => null);
  }

  // ---------- middleware ----------
  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Health check for the hosting platform
  app.get("/health", (c) => {
    db.query("SELECT 1").get();
    return c.json({ status: "ok" });
  });

  const api = new Hono<Env>();

  // Block cross-site writes (the browser always sends Origin on POST/PATCH/DELETE).
  api.use("*", async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") {
      const origin = c.req.header("origin");
      const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
      if (origin && host && new URL(origin).host !== host) return err(c, 403, "BAD_ORIGIN", "Cross-site request blocked");
    }
    c.header("Cache-Control", "no-store");
    await next();
  });

  function clientKey(c: Context) {
    const fwd = c.req.header("fly-client-ip") ?? c.req.header("x-forwarded-for")?.split(",").pop()?.trim();
    if (fwd) return fwd;
    try {
      return getConnInfo(c).remote.address ?? "local";
    } catch {
      return "local";
    }
  }

  function isSecure(c: Context) {
    if (opts.cookieSecure === "true") return true;
    if (opts.cookieSecure === "false") return false;
    return c.req.header("x-forwarded-proto") === "https" || new URL(c.req.url).protocol === "https:";
  }

  function currentRole(c: Context): Role | null {
    if (!authRequired(auth)) return "parent";
    return verifyToken(auth, getCookie(c, COOKIE_NAME));
  }

  // ---------- auth routes ----------
  api.get("/session", (c) => {
    const role = currentRole(c);
    return c.json({ data: { authenticated: role !== null, role, authRequired: authRequired(auth) } satisfies SessionInfo });
  });

  api.post("/login", async (c) => {
    const key = clientKey(c);
    const wait = limiter.check(key);
    if (wait) {
      c.header("Retry-After", String(wait));
      return err(c, 429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again later.");
    }
    const parsed = LoginSchema.safeParse(await body(c));
    const role = parsed.success && authRequired(auth) ? checkPassword(auth, parsed.data.password) : null;
    if (!role) {
      limiter.fail(key);
      return err(c, 401, "WRONG_PASSWORD", "Wrong password");
    }
    limiter.reset(key);
    setCookie(c, COOKIE_NAME, createToken(auth, role), {
      httpOnly: true,
      sameSite: "Lax",
      secure: isSecure(c),
      path: "/",
      maxAge: SESSION_DAYS * 86_400,
    });
    return c.json({ data: { authenticated: true, role, authRequired: true } satisfies SessionInfo });
  });

  api.post("/logout", (c) => {
    deleteCookie(c, COOKIE_NAME, { path: "/" });
    return c.json({ data: { authenticated: false, role: null, authRequired: authRequired(auth) } satisfies SessionInfo });
  });

  // ---------- everything below needs a session ----------
  const requireRole = (needed: Role) => async (c: Context<Env>, next: Next) => {
    const role = currentRole(c);
    if (!role) return err(c, 401, "UNAUTHENTICATED", "Please log in");
    if (needed === "parent" && role !== "parent") return err(c, 403, "PARENT_ONLY", "Only a parent can do that");
    c.set("role", role);
    await next();
  };
  const anyone = requireRole("child");
  const parent = requireRole("parent");

  api.get("/dashboard", anyone, (c) => ok(c));

  api.put("/settings", parent, async (c) => {
    const parsed = SettingsSchema.safeParse(await body(c));
    if (!parsed.success) return err(c, 400, "VALIDATION", "Invalid settings");
    setSetting(db, "currency", parsed.data.currency);
    return ok(c);
  });

  api.post("/tasks", parent, async (c) => {
    const parsed = CreateTaskSchema.safeParse(await body(c));
    if (!parsed.success) return err(c, 400, "VALIDATION", "Invalid task");
    const t = parsed.data;
    db.query(`INSERT INTO "Task" (id, name, emoji, reward, archived, createdAt) VALUES (?, ?, ?, ?, 0, ?)`).run(
      newId(),
      t.name,
      t.emoji,
      t.reward,
      Date.now(),
    );
    return ok(c, 201);
  });

  api.patch("/tasks/:id", parent, async (c) => {
    const id = c.req.param("id")!;
    const parsed = UpdateTaskSchema.safeParse(await body(c));
    if (!parsed.success) return err(c, 400, "VALIDATION", "Invalid task");
    const task = q.task.get(id);
    if (!task || task.archived) return err(c, 404, "NOT_FOUND", "Task not found");
    const { name, emoji, reward } = parsed.data;
    db.query(
      `UPDATE "Task" SET name = COALESCE(?, name), emoji = COALESCE(?, emoji), reward = COALESCE(?, reward) WHERE id = ?`,
    ).run(name ?? null, emoji ?? null, reward ?? null, id);
    return ok(c);
  });

  api.delete("/tasks/:id", parent, (c) => {
    const id = c.req.param("id")!;
    const task = q.task.get(id);
    if (!task || task.archived) return err(c, 404, "NOT_FOUND", "Task not found");
    // Archive so past payouts keep their history; drop unpaid completions.
    db.transaction(() => {
      db.query(`DELETE FROM "Completion" WHERE taskId = ? AND payoutId IS NULL`).run(id);
      db.query(`UPDATE "Task" SET archived = 1 WHERE id = ?`).run(id);
    })();
    return ok(c);
  });

  api.post("/tasks/:id/complete", anyone, (c) => {
    const task = q.task.get(c.req.param("id")!);
    if (!task || task.archived) return err(c, 404, "NOT_FOUND", "Task not found");
    db.query(`INSERT INTO "Completion" (id, taskId, amount, payoutId, createdAt) VALUES (?, ?, ?, NULL, ?)`).run(
      newId(),
      task.id,
      task.reward,
      Date.now(),
    );
    return ok(c);
  });

  api.post("/tasks/:id/undo", anyone, (c) => {
    db.query(
      `DELETE FROM "Completion" WHERE id = (
         SELECT id FROM "Completion" WHERE taskId = ? AND payoutId IS NULL ORDER BY createdAt DESC, rowid DESC LIMIT 1
       )`,
    ).run(c.req.param("id")!);
    return ok(c);
  });

  api.post("/payout", parent, (c) => {
    const paid = db.transaction(() => {
      const t = q.unpaidTotal.get()!;
      if (t.count === 0) return false;
      const id = newId();
      db.query(`INSERT INTO "Payout" (id, amount, taskCount, createdAt) VALUES (?, ?, ?, ?)`).run(
        id,
        t.sum ?? 0,
        t.count,
        Date.now(),
      );
      db.query(`UPDATE "Completion" SET payoutId = ? WHERE payoutId IS NULL`).run(id);
      return true;
    })();
    if (!paid) return err(c, 400, "EMPTY", "Nothing to pay out yet");
    return ok(c);
  });

  api.delete("/payouts/:id", parent, (c) => {
    const id = c.req.param("id")!;
    const deleted = db.transaction(() => {
      // Remove the paid completions too, otherwise they would become unpaid again.
      db.query(`DELETE FROM "Completion" WHERE payoutId = ?`).run(id);
      return db.query(`DELETE FROM "Payout" WHERE id = ?`).run(id).changes > 0;
    })();
    if (!deleted) return err(c, 404, "NOT_FOUND", "Payout not found");
    return ok(c);
  });

  /** Download everything as JSON (a simple backup a parent can keep). */
  api.get("/export", parent, (c) => {
    const data = {
      exportedAt: new Date().toISOString(),
      settings: { currency: currency() },
      tasks: db.query(`SELECT * FROM "Task"`).all(),
      completions: db.query(`SELECT * FROM "Completion"`).all(),
      payouts: db.query(`SELECT * FROM "Payout"`).all(),
    };
    const date = new Date().toISOString().slice(0, 10);
    c.header("Content-Disposition", `attachment; filename="mystash-backup-${date}.json"`);
    return c.json(data);
  });

  api.all("*", (c) => err(c, 404, "NOT_FOUND", "Unknown API route"));
  app.route("/api", api);

  // ---------- the web app ----------
  const dir = opts.staticDir;
  if (dir && existsSync(join(dir, "index.html"))) {
    const indexHtml = Bun.file(join(dir, "index.html"));
    app.use("/assets/*", async (c, next) => {
      await next();
      if (c.res.status === 200) c.res.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    });
    app.use("*", serveStatic({ root: dir }));
    app.get("*", (c) => {
      c.header("Cache-Control", "no-cache");
      return c.body(indexHtml.stream(), 200, { "Content-Type": "text/html; charset=utf-8" });
    });
  } else {
    app.get("/", (c) => c.text("MyStash API is running. Build the web app (web/dist) to serve the UI."));
  }

  return app;
}
