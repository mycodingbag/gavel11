import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getSettings, logActivity, maxPrice, newId, pts } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { bulkPlayersSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, bulkPlayersSchema);
  db.transaction((tx) => {
    const cap = maxPrice(getSettings(tx));
    if (input.basePrice > cap) throw new AppError(`Base price can’t exceed the bid cap of ${pts(cap)}.`);
    for (const p of input.players) tx.insert(schema.players).values({ id: newId(), ...p, basePrice: input.basePrice }).run();
    logActivity(tx, `${input.players.length} players added`, me.id);
  });
  return ok({ added: input.players.length }, 201);
});
