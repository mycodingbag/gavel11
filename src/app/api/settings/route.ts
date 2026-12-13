import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getLiveRow, getSettings, logActivity, pts } from "@/lib/auction";
import { body, handle, ok } from "@/lib/http";
import { settingsSchema } from "@/lib/validators";

export const PUT = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, settingsSchema);
  db.transaction((tx) => {
    const before = getSettings(tx, me.orgId);
    tx.update(schema.settings).set({ ...input, updatedAt: new Date() }).where(eq(schema.settings.orgId, me.orgId)).run();
    const live = getLiveRow(tx, me.orgId);
    if (!live.playerId || live.result) {
      tx.update(schema.liveAuction).set({ durationSeconds: input.timerSeconds, remainingMs: input.timerSeconds * 1000 }).where(eq(schema.liveAuction.orgId, me.orgId)).run();
    }
    if (before.purse !== input.purse) logActivity(tx, me.orgId, `Purse set to ${pts(input.purse)} points per team`, me.id);
  });
  return ok({ ok: true });
});
