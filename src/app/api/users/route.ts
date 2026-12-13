import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { findTeam, logActivity, newId } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { ROLE_NAME, type UserSummary } from "@/lib/types";
import { userSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const me = await requireUser("admin");
  const rows = db.select().from(schema.users).where(eq(schema.users.orgId, me.orgId)).orderBy(asc(schema.users.name)).all();
  const list: UserSummary[] = rows.map((u) => ({
    id: u.id, name: u.name, username: u.username, role: u.role, teamId: u.teamId, active: u.active,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString(),
  }));
  return ok(list);
});

export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, userSchema);
  if (input.role === "owner" && !input.teamId) throw new AppError("Choose the team this owner manages.");
  const passwordHash = await hashPassword(input.password);
  const id = newId();
  db.transaction((tx) => {
    if (tx.select().from(schema.users).where(eq(schema.users.username, input.username)).get()) throw new AppError("That username is already taken.", 409);
    const teamId = input.role === "owner" ? input.teamId : null;
    if (teamId) {
      const team = findTeam(tx, me.orgId, teamId);
      if (!team) throw new AppError("That team no longer exists.", 404);
      if (!team.ownerName) tx.update(schema.teams).set({ ownerName: input.name }).where(eq(schema.teams.id, teamId)).run();
    }
    tx.insert(schema.users).values({ id, orgId: me.orgId, name: input.name, username: input.username, role: input.role, teamId, passwordHash }).run();
    logActivity(tx, me.orgId, `${input.name} was added as ${ROLE_NAME[input.role]}`, me.id);
  });
  return ok({ id }, 201);
});
