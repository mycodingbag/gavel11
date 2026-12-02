import { and, eq, ne } from "drizzle-orm";
import { schema, type DB } from "@/db";
import type { Leadership, PlayerRow } from "@/db/schema";
import { getSettings, maxPrice, pts, remainingFor } from "@/lib/auction";
import { AppError } from "@/lib/http";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
interface Input { basePrice?: number; teamId?: string | null; soldPrice?: number; leadership?: Leadership | null }

/** Validates base price and an optional direct signing against the cap and the team’s purse. */
export function checkPlayer(tx: Tx, input: Input, existing: PlayerRow | null) {
  const s = getSettings(tx);
  const cap = maxPrice(s);
  if (input.basePrice !== undefined && input.basePrice > cap) throw new AppError(`Base price can’t exceed the bid cap of ${pts(cap)}.`);
  if (!input.teamId) return;
  const team = tx.select().from(schema.teams).where(eq(schema.teams.id, input.teamId)).get();
  if (!team) throw new AppError("That team no longer exists.", 404);
  const price = input.soldPrice ?? 0;
  if (!price) throw new AppError("Enter the points this player was signed for.");
  if (price > cap) throw new AppError(`No player can cost more than ${pts(cap)} points (25% of the purse).`);
  const already = existing?.status === "sold" && existing.teamId === input.teamId ? existing.soldPrice : 0;
  const available = remainingFor(tx, input.teamId, s) + already;
  if (price > available) throw new AppError(`${team.name} has only ${pts(available)} points available.`);
}

/** Applies team assignment and keeps one captain and one vice-captain per team. */
export function applySigning(tx: Tx, id: string, input: Input, existing: PlayerRow | null) {
  const now = new Date();
  if (input.teamId) {
    tx.update(schema.players).set({
      status: "sold", teamId: input.teamId, soldPrice: input.soldPrice ?? 0,
      soldAt: existing?.teamId === input.teamId && existing.soldAt ? existing.soldAt : now, updatedAt: now,
    }).where(eq(schema.players.id, id)).run();
  } else if (input.teamId === null && existing?.status === "sold") {
    tx.update(schema.players).set({ status: "available", teamId: null, soldPrice: 0, soldAt: null, updatedAt: now }).where(eq(schema.players.id, id)).run();
    tx.delete(schema.bids).where(eq(schema.bids.playerId, id)).run();
  }
  const row = tx.select().from(schema.players).where(eq(schema.players.id, id)).get()!;
  if (row.leadership && row.teamId) {
    tx.update(schema.players).set({ leadership: null })
      .where(and(eq(schema.players.teamId, row.teamId), eq(schema.players.leadership, row.leadership), ne(schema.players.id, id))).run();
  }
}
