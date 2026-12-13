import { and, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { clearBlockIf, findTeam, getLiveRow, logActivity, returnPlayersToPool } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { teamPatchSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  const input = await body(req, teamPatchSchema);
  db.transaction((tx) => {
    const team = findTeam(tx, me.orgId, id);
    if (!team) throw new AppError("That team no longer exists.", 404);
    if (input.name) {
      const clash = tx.select({ id: schema.teams.id }).from(schema.teams)
        .where(and(eq(schema.teams.orgId, me.orgId), sql`lower(${schema.teams.name}) = lower(${input.name})`, ne(schema.teams.id, id))).get();
      if (clash) throw new AppError("Another team already has this name.", 409);
    }
    tx.update(schema.teams).set({ ...input, updatedAt: new Date() }).where(eq(schema.teams.id, id)).run();
    if (input.ownerAccess !== undefined && input.ownerAccess !== team.ownerAccess) {
      logActivity(tx, me.orgId, `${team.name} owner access ${input.ownerAccess ? "opened" : "closed"}`, me.id);
    } else logActivity(tx, me.orgId, `${input.name ?? team.name} was edited`, me.id);
  });
  return ok({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  db.transaction((tx) => {
    const team = findTeam(tx, me.orgId, id);
    if (!team) throw new AppError("That team no longer exists.", 404);
    const squad = tx.select({ id: schema.players.id }).from(schema.players).where(eq(schema.players.teamId, id)).all().map((p) => p.id);
    returnPlayersToPool(tx, me.orgId, squad);
    const live = getLiveRow(tx, me.orgId);
    if (live.leadingTeamId === id && !live.result && live.playerId) {
      tx.delete(schema.bids).where(eq(schema.bids.playerId, live.playerId)).run();
      clearBlockIf(tx, me.orgId, [live.playerId]);
    }
    tx.delete(schema.teams).where(eq(schema.teams.id, id)).run();
    logActivity(tx, me.orgId, `${team.name} was deleted`, me.id);
  });
  return ok({ ok: true });
});
