import { and, count, eq, ne } from "drizzle-orm";
import { db, schema, type DB } from "@/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { findTeam, logActivity } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { userPatchSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };
type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

const otherActiveAdmins = (tx: Tx, org: string, id: string) =>
  tx.select({ n: count() }).from(schema.users)
    .where(and(eq(schema.users.orgId, org), eq(schema.users.role, "admin"), eq(schema.users.active, true), ne(schema.users.id, id))).get()!.n;
const findUser = (tx: Tx, org: string, id: string) =>
  tx.select().from(schema.users).where(and(eq(schema.users.id, id), eq(schema.users.orgId, org))).get();

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  const input = await body(req, userPatchSchema);
  const passwordHash = input.password ? await hashPassword(input.password) : undefined;
  db.transaction((tx) => {
    const u = findUser(tx, me.orgId, id);
    if (!u) throw new AppError("That account no longer exists.", 404);
    const role = input.role ?? u.role;
    const active = input.active ?? u.active;
    if (id === me.id && role !== u.role) throw new AppError("You can’t change your own role. Ask another admin to do it.");
    if (id === me.id && !active) throw new AppError("You can’t switch off your own account.");
    if (u.role === "admin" && u.active && (role !== "admin" || !active) && otherActiveAdmins(tx, me.orgId, id) === 0) {
      throw new AppError("Keep at least one active admin account.");
    }
    if (input.username && input.username !== u.username &&
        tx.select().from(schema.users).where(eq(schema.users.username, input.username)).get()) {
      throw new AppError("That username is already taken.", 409);
    }
    const teamId = role === "owner" ? (input.teamId !== undefined ? input.teamId : u.teamId) : null;
    if (role === "owner" && !teamId) throw new AppError("Choose the team this owner manages.");
    if (teamId && !findTeam(tx, me.orgId, teamId)) throw new AppError("That team no longer exists.", 404);
    tx.update(schema.users).set({
      name: input.name ?? u.name, username: input.username ?? u.username, role, teamId, active,
      ...(passwordHash ? { passwordHash } : {}), updatedAt: new Date(),
    }).where(eq(schema.users.id, id)).run();
    // Switching an account off or changing its password signs it out everywhere.
    if (!active || passwordHash) tx.delete(schema.sessions).where(eq(schema.sessions.userId, id)).run();
    logActivity(tx, me.orgId, `${input.name ?? u.name}’s account was edited`, me.id);
  });
  return ok({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  if (id === me.id) throw new AppError("You can’t delete your own account.");
  db.transaction((tx) => {
    const u = findUser(tx, me.orgId, id);
    if (!u) throw new AppError("That account no longer exists.", 404);
    if (u.role === "admin" && u.active && otherActiveAdmins(tx, me.orgId, id) === 0) throw new AppError("Keep at least one active admin account.");
    tx.delete(schema.users).where(eq(schema.users.id, id)).run();
    logActivity(tx, me.orgId, `${u.name}’s sign-in was deleted`, me.id);
  });
  return ok({ ok: true });
});
