import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getSettings, logActivity, pts } from "@/lib/auction";
import { body, handle, ok } from "@/lib/http";
import { settingsSchema } from "@/lib/validators";

export const PUT = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, settingsSchema);
  db.transaction((tx) => {
    const before = getSettings(tx);
    tx.update(schema.settings).set({ ...input, updatedAt: new Date() }).where(eq(schema.settings.id, 1)).run();
    const live = tx.select().from(schema.liveAuction).where(eq(schema.liveAuction.id, 1)).get()!;
    if (!live.playerId || live.result) {
      tx.update(schema.liveAuction).set({ durationSeconds: input.timerSeconds, remainingMs: input.timerSeconds * 1000 }).where(eq(schema.liveAuction.id, 1)).run();
    }
    if (before.purse !== input.purse) logActivity(tx, `Purse set to ${pts(input.purse)} points per team`, me.id);
  });
  return ok({ ok: true });
});
