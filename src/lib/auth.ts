import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role, UserRow } from "@/db/schema";
import { AppError } from "./http";

const COOKIE = "gx_session";
const SESSION_DAYS = 7;

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

export type SessionUser = Pick<UserRow, "id" | "orgId" | "name" | "username" | "role" | "teamId">;

export async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date())).run();
  db.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt }).run();
  db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, userId)).run();
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token))).run();
  jar.delete(COOKIE);
}

/** The signed-in user, or null. Switched-off accounts count as signed out. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db
    .select({
      id: schema.users.id,
      orgId: schema.users.orgId,
      name: schema.users.name,
      username: schema.users.username,
      role: schema.users.role,
      teamId: schema.users.teamId,
      active: schema.users.active,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .get();
  if (!row || !row.active) return null;
  const { active: _active, ...user } = row;
  return user;
}

/** For route handlers: throws 401/403 as JSON. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw new AppError("Your session has ended. Sign in again.", 401);
  if (roles.length && !roles.includes(u.role)) throw new AppError("Your role can’t do that.", 403);
  return u;
}

/** For server pages: redirects instead of throwing. */
export async function requirePageUser(...roles: Role[]): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}

export const homeFor = (role: Role) => (role === "owner" ? "/my-team" : role === "auctioneer" ? "/auction" : "/dashboard");

/* --- simple in-memory login throttle: 5 misses per username+IP locks for 30s --- */
const misses = new Map<string, { count: number; until: number }>();
export function checkThrottle(key: string) {
  const m = misses.get(key);
  if (m && m.until > Date.now()) {
    throw new AppError(`Too many attempts. Try again in ${Math.ceil((m.until - Date.now()) / 1000)} seconds.`, 429);
  }
}
export function recordMiss(key: string) {
  const m = misses.get(key) ?? { count: 0, until: 0 };
  m.count += 1;
  if (m.count >= 5) {
    m.count = 0;
    m.until = Date.now() + 30_000;
  }
  misses.set(key, m);
}
export const clearMisses = (key: string) => misses.delete(key);
