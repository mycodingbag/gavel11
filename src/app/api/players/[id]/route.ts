import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { clearBlockIf, logActivity } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { playerPatchSchema } from "@/lib/validators";
import { applySigning, checkPlayer } from "@/lib/player-rules";

type Ctx = { params: Promise<{ id: string }> };

/** Admins edit everything. Leadership alone can also be set from the squad list. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  const input = await body(req, playerPatchSchema);
  db.transaction((tx) => {
    const p = tx.select().from(schema.players).where(eq(schema.players.id, id)).get();
    if (!p) throw new AppError("That player no longer exists.", 404);
    const live = tx.select().from(schema.liveAuction).where(eq(schema.liveAuction.id, 1)).get()!;
    if ("teamId" in input && live.playerId === id && !live.result) throw new AppError("This player is on the block. Finish bidding first.", 409);
    checkPlayer(tx, input, p);
    const { teamId: _t, soldPrice: _s, ...fields } = input;
    tx.update(schema.players).set({ ...fields, updatedAt: new Date() }).where(eq(schema.players.id, id)).run();
    if ("teamId" in input) applySigning(tx, id, input, p);
    else applySigning(tx, id, {}, p);
    logActivity(tx, `${input.name ?? p.name} was edited`, me.id);
  });
  return ok({ ok: true });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  db.transaction((tx) => {
    const p = tx.select().from(schema.players).where(eq(schema.players.id, id)).get();
    if (!p) throw new AppError("That player no longer exists.", 404);
    clearBlockIf(tx, [id]);
    tx.delete(schema.players).where(eq(schema.players.id, id)).run();
    logActivity(tx, `${p.name} was deleted`, me.id);
  });
  return ok({ ok: true });
});
