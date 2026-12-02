import { and, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { clearBlockIf, logActivity, returnPlayersToPool } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { teamPatchSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  const input = await body(req, teamPatchSchema);
  db.transaction((tx) => {
    const team = tx.select().from(schema.teams).where(eq(schema.teams.id, id)).get();
    if (!team) throw new AppError("That team no longer exists.", 404);
    if (input.name) {
      const clash = tx.select({ id: schema.teams.id }).from(schema.teams)
        .where(and(sql`lower(${schema.teams.name}) = lower(${input.name})`, ne(schema.teams.id, id))).get();
      if (clash) throw new AppError("Another team already has this name.", 409);
    }
    tx.update(schema.teams).set({ ...input, updatedAt: new Date() }).where(eq(schema.teams.id, id)).run();
    if (input.ownerAccess !== undefined && input.ownerAccess !== team.ownerAccess) {
      logActivity(tx, `${team.name} owner access ${input.ownerAccess ? "opened" : "closed"}`, me.id);
    } else logActivity(tx, `${input.name ?? team.name} was edited`, me.id);
  });
  return ok({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  db.transaction((tx) => {
    const team = tx.select().from(schema.teams).where(eq(schema.teams.id, id)).get();
    if (!team) throw new AppError("That team no longer exists.", 404);
    const squad = tx.select({ id: schema.players.id }).from(schema.players).where(eq(schema.players.teamId, id)).all().map((p) => p.id);
    returnPlayersToPool(tx, squad);
    const live = tx.select().from(schema.liveAuction).where(eq(schema.liveAuction.id, 1)).get()!;
    if (live.leadingTeamId === id && !live.result && live.playerId) {
      tx.delete(schema.bids).where(eq(schema.bids.playerId, live.playerId)).run();
      clearBlockIf(tx, [live.playerId]);
    }
    tx.delete(schema.teams).where(eq(schema.teams.id, id)).run();
    logActivity(tx, `${team.name} was deleted`, me.id);
  });
  return ok({ ok: true });
});
