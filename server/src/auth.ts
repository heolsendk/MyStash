import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Role } from "./types";

export const COOKIE_NAME = "mystash_session";
export const SESSION_DAYS = 180;

export interface AuthOptions {
  parentPassword?: string;
  childPassword?: string;
  secret: string;
}

interface Payload {
  r: Role;
  /** Fingerprint of the password used, so changing a password signs everyone out. */
  v: string;
  exp: number;
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function fingerprint(password: string, secret: string) {
  return createHash("sha256").update(`${secret}:${password}`).digest("base64url").slice(0, 12);
}

function sign(data: string, secret: string) {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function generateSecret() {
  return randomBytes(32).toString("base64url");
}

export function authRequired(opts: AuthOptions) {
  return Boolean(opts.parentPassword);
}

/** Returns the role the password unlocks, or null. */
export function checkPassword(opts: AuthOptions, password: string): Role | null {
  // Compare against both so timing does not reveal which one exists.
  const isParent = opts.parentPassword ? safeEqual(password, opts.parentPassword) : false;
  const isChild = opts.childPassword ? safeEqual(password, opts.childPassword) : false;
  if (isParent) return "parent";
  if (isChild) return "child";
  return null;
}

export function createToken(opts: AuthOptions, role: Role, now = Date.now()): string {
  const password = role === "parent" ? opts.parentPassword! : opts.childPassword!;
  const payload: Payload = { r: role, v: fingerprint(password, opts.secret), exp: now + SESSION_DAYS * 86_400_000 };
  const body = b64(JSON.stringify(payload));
  return `${body}.${sign(body, opts.secret)}`;
}

export function verifyToken(opts: AuthOptions, token: string | undefined, now = Date.now()): Role | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, sign(body, opts.secret))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    if (typeof p.exp !== "number" || p.exp < now) return null;
    const password = p.r === "parent" ? opts.parentPassword : p.r === "child" ? opts.childPassword : undefined;
    if (!password || p.v !== fingerprint(password, opts.secret)) return null;
    return p.r;
  } catch {
    return null;
  }
}

/** Small in-memory limiter for login attempts (per client IP). */
export class LoginLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();
  constructor(
    private max = 10,
    private windowMs = 15 * 60_000,
  ) {}

  /** Returns seconds to wait if blocked, otherwise 0. */
  check(key: string, now = Date.now()): number {
    const h = this.hits.get(key);
    if (!h || h.resetAt < now) return 0;
    return h.count >= this.max ? Math.ceil((h.resetAt - now) / 1000) : 0;
  }

  fail(key: string, now = Date.now()) {
    const h = this.hits.get(key);
    if (!h || h.resetAt < now) this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
    else h.count++;
    if (this.hits.size > 10_000) this.hits.clear();
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}
