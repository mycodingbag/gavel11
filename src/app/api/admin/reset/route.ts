import { ne } from "drizzle-orm";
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
    clearBlockIf(tx, "all");
    tx.delete(schema.bids).run();
    if (scope === "results") {
      tx.update(schema.players).set({ status: "available", teamId: null, soldPrice: 0, soldAt: null, updatedAt: new Date() }).run();
      logActivity(tx, "Auction results were reset", me.id);
    } else {
      tx.delete(schema.players).run();
      tx.update(schema.users).set({ teamId: null }).run();
      tx.delete(schema.teams).run();
      tx.delete(schema.activity).run();
      tx.delete(schema.sessions).where(ne(schema.sessions.userId, me.id)).run();
      logActivity(tx, "Auction data was cleared", me.id);
    }
  });
  return ok({ ok: true });
});
