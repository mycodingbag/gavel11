import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { clearBlockIf, logActivity } from "@/lib/auction";
import { body, handle, ok } from "@/lib/http";

/** results: every player back in the pool. everything: teams, players and history removed; accounts kept. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const { scope } = await body(req, z.object({ scope: z.enum(["results", "everything"]) }));
  db.transaction((tx) => {
    const org = me.orgId;
    clearBlockIf(tx, org, "all");
    tx.delete(schema.bids).where(eq(schema.bids.orgId, org)).run();
    if (scope === "results") {
      tx.update(schema.players).set({ status: "available", teamId: null, soldPrice: 0, soldAt: null, updatedAt: new Date() }).where(eq(schema.players.orgId, org)).run();
      logActivity(tx, org, "Auction results were reset", me.id);
    } else {
      tx.delete(schema.players).where(eq(schema.players.orgId, org)).run();
      tx.update(schema.users).set({ teamId: null }).where(eq(schema.users.orgId, org)).run();
      tx.delete(schema.teams).where(eq(schema.teams.orgId, org)).run();
      tx.delete(schema.activity).where(eq(schema.activity.orgId, org)).run();
      // Sign out everyone else in this auction (only this auction).
      const others = tx.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.orgId, org), ne(schema.users.id, me.id))).all().map((u) => u.id);
      if (others.length) tx.delete(schema.sessions).where(inArray(schema.sessions.userId, others)).run();
      logActivity(tx, org, "Auction data was cleared", me.id);
    }
  });
  return ok({ ok: true });
});
