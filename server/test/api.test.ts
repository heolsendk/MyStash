import { describe, expect, test, beforeEach } from "bun:test";
import { openDatabase } from "../src/db";
import { createApp } from "../src/app";
import type { Dashboard } from "../src/types";

const PARENT = "parent-secret";
const CHILD = "kid1234";

function setup(auth: { parentPassword?: string; childPassword?: string } = { parentPassword: PARENT, childPassword: CHILD }) {
  const db = openDatabase(":memory:");
  const app = createApp({ db, auth: { ...auth, secret: "test-secret" }, cookieSecure: "false" });
  let cookie = "";
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(path, {
      method,
      headers: { "content-type": "application/json", cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    const json = (await res.json().catch(() => null)) as any;
    return { status: res.status, json, data: json?.data };
  };
  const login = (password: string) => call("POST", "/api/login", { password });
  return { db, app, call, login };
}

describe("auth", () => {
  test("requires login", async () => {
    const { call } = setup();
    expect((await call("GET", "/api/dashboard")).status).toBe(401);
    expect((await call("GET", "/api/session")).data).toEqual({ authenticated: false, role: null, authRequired: true });
  });

  test("wrong password is rejected and rate limited", async () => {
    const { login } = setup();
    for (let i = 0; i < 10; i++) expect((await login("nope")).status).toBe(401);
    expect((await login(PARENT)).status).toBe(429);
  });

  test("parent login works and logout clears it", async () => {
    const { login, call } = setup();
    expect((await login(PARENT)).data.role).toBe("parent");
    expect((await call("GET", "/api/dashboard")).status).toBe(200);
    await call("POST", "/api/logout");
    expect((await call("GET", "/api/dashboard")).status).toBe(401);
  });

  test("tampered cookie is rejected", async () => {
    const { app } = setup();
    const res = await app.request("/api/dashboard", { headers: { cookie: "mystash_session=abc.def" } });
    expect(res.status).toBe(401);
  });

  test("changing the password invalidates old sessions", async () => {
    const db = openDatabase(":memory:");
    const a = createApp({ db, auth: { parentPassword: PARENT, secret: "s" } });
    const res = await a.request("/api/login", { method: "POST", body: JSON.stringify({ password: PARENT }) });
    const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
    const b = createApp({ db, auth: { parentPassword: "a-new-password", secret: "s" } });
    expect((await a.request("/api/dashboard", { headers: { cookie } })).status).toBe(200);
    expect((await b.request("/api/dashboard", { headers: { cookie } })).status).toBe(401);
  });

  test("cross-site writes are blocked", async () => {
    const { login, call } = setup();
    await login(PARENT);
    const r = await call("POST", "/api/tasks", { name: "x", reward: 1 }, { origin: "https://evil.example", host: "stash.example" });
    expect(r.status).toBe(403);
  });

  test("no password configured = open (development)", async () => {
    const { call } = setup({});
    expect((await call("GET", "/api/dashboard")).status).toBe(200);
  });
});

describe("pocket money flow", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(async () => {
    t = setup();
    await t.login(PARENT);
  });

  test("create, tap, undo, pay out, delete payout", async () => {
    let d: Dashboard = (await t.call("POST", "/api/tasks", { name: "Dishes", emoji: "🍽️", reward: 250 })).data;
    expect(d.tasks).toHaveLength(1);
    expect(d.currency).toBe("DKK");
    const id = d.tasks[0]!.id;

    await t.call("POST", `/api/tasks/${id}/complete`);
    await t.call("POST", `/api/tasks/${id}/complete`);
    d = (await t.call("POST", `/api/tasks/${id}/complete`)).data;
    expect(d.balance).toBe(750);
    expect(d.tasks[0]!.count).toBe(3);

    d = (await t.call("POST", `/api/tasks/${id}/undo`)).data;
    expect(d.balance).toBe(500);

    // Reward change applies to future taps only
    await t.call("PATCH", `/api/tasks/${id}`, { reward: 1000 });
    d = (await t.call("POST", `/api/tasks/${id}/complete`)).data;
    expect(d.balance).toBe(1500);

    d = (await t.call("POST", "/api/payout")).data;
    expect(d.balance).toBe(0);
    expect(d.lifetimePaid).toBe(1500);
    expect(d.payouts[0]).toMatchObject({ amount: 1500, taskCount: 3 });
    expect((await t.call("POST", "/api/payout")).status).toBe(400);

    d = (await t.call("DELETE", `/api/payouts/${d.payouts[0]!.id}`)).data;
    expect(d.payouts).toHaveLength(0);
    expect(d.lifetimePaid).toBe(0);
    expect(d.balance).toBe(0);
  });

  test("deleting a task drops unpaid taps but keeps payout history", async () => {
    const id = (await t.call("POST", "/api/tasks", { name: "Lawn", reward: 500 })).data.tasks[0].id;
    await t.call("POST", `/api/tasks/${id}/complete`);
    await t.call("POST", "/api/payout");
    await t.call("POST", `/api/tasks/${id}/complete`);
    const d: Dashboard = (await t.call("DELETE", `/api/tasks/${id}`)).data;
    expect(d.tasks).toHaveLength(0);
    expect(d.balance).toBe(0);
    expect(d.lifetimePaid).toBe(500);
  });

  test("validation", async () => {
    expect((await t.call("POST", "/api/tasks", { name: "", reward: 1 })).status).toBe(400);
    expect((await t.call("POST", "/api/tasks", { name: "x", reward: -1 })).status).toBe(400);
    expect((await t.call("PUT", "/api/settings", { currency: "BTC" })).status).toBe(400);
    expect((await t.call("PUT", "/api/settings", { currency: "EUR" })).data.currency).toBe("EUR");
  });

  test("export", async () => {
    await t.call("POST", "/api/tasks", { name: "Dishes", reward: 250 });
    const r = await t.call("GET", "/api/export");
    expect(r.json.tasks).toHaveLength(1);
  });
});

describe("child role", () => {
  test("can tap and undo, but not pay out or edit", async () => {
    const t = setup();
    await t.login(PARENT);
    const id = (await t.call("POST", "/api/tasks", { name: "Dishes", reward: 250 })).data.tasks[0].id;
    await t.call("POST", "/api/logout");

    expect((await t.login(CHILD)).data.role).toBe("child");
    expect((await t.call("POST", `/api/tasks/${id}/complete`)).data.balance).toBe(250);
    expect((await t.call("POST", `/api/tasks/${id}/undo`)).data.balance).toBe(0);
    expect((await t.call("POST", "/api/payout")).status).toBe(403);
    expect((await t.call("POST", "/api/tasks", { name: "x", reward: 1 })).status).toBe(403);
    expect((await t.call("DELETE", `/api/tasks/${id}`)).status).toBe(403);
    expect((await t.call("PUT", "/api/settings", { currency: "EUR" })).status).toBe(403);
  });
});

describe("old database", () => {
  test("a database from the original Prisma version still works", async () => {
    const path = process.env.OLD_DB;
    if (!path) return;
    const tmp = `/tmp/olddb-${Date.now()}.db`;
    await Bun.write(tmp, Bun.file(path));
    const db = openDatabase(tmp);
    const app = createApp({ db, auth: { secret: "s" } });
    const d = ((await (await app.request("/api/dashboard")).json()) as any).data as Dashboard;
    expect(d.payouts.length).toBeGreaterThan(0);
    expect(d.payouts[0]!.createdAt).toMatch(/^20\d\d-/);
    console.log("old db:", JSON.stringify({ tasks: d.tasks.map((x) => x.name), balance: d.balance, paid: d.lifetimePaid }));
  });
});
