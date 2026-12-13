import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { bidsFor, findPlayer, logActivity, pts, returnPlayersToPool } from "@/lib/auction";
import { AppError, handle, ok } from "@/lib/http";
import type { SaleDetails } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/** How a sale was won: the player plus every bid in order. */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin", "auctioneer");
  const { id } = await params;
  const p = findPlayer(db, me.orgId, id);
  if (!p || p.status !== "sold") throw new AppError("That player hasn’t been sold.", 404);
  const details: SaleDetails = {
    player: {
      ...p, leadership: p.leadership ?? null, soldAt: p.soldAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
    },
    bids: bidsFor(id).map((b) => ({ ...b, at: b.at.toISOString() })),
  };
  return ok(details);
});

/** Undo a sale: the player returns to the pool and the team gets its points back. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const me = await requireUser("admin");
  const { id } = await params;
  db.transaction((tx) => {
    const p = findPlayer(tx, me.orgId, id);
    if (!p || p.status !== "sold") throw new AppError("That player hasn’t been sold.", 404);
    returnPlayersToPool(tx, me.orgId, [id]);
    logActivity(tx, me.orgId, `Sale of ${p.name} (${pts(p.soldPrice)}) was undone`, me.id);
  });
  return ok({ ok: true });
});
