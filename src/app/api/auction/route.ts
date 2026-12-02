import { requireUser } from "@/lib/auth";
import { runAction } from "@/lib/auction";
import { body, handle, ok } from "@/lib/http";
import { buildState } from "@/lib/state";
import { auctionActionSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const me = await requireUser();
  runAction(me, await body(req, auctionActionSchema));
  return ok(buildState(me));
});
