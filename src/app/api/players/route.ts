import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { logActivity, newId } from "@/lib/auction";
import { body, handle, ok } from "@/lib/http";
import { playerSchema } from "@/lib/validators";
import { applySigning, checkPlayer } from "@/lib/player-rules";

export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, playerSchema);
  const id = newId();
  db.transaction((tx) => {
    checkPlayer(tx, me.orgId, input, null);
    tx.insert(schema.players).values({ id, orgId: me.orgId, name: input.name, category: input.category, leadership: input.leadership, basePrice: input.basePrice }).run();
    applySigning(tx, id, input, null);
    logActivity(tx, me.orgId, `${input.name} was added as ${input.category}`, me.id);
  });
  return ok({ id }, 201);
});
