import { requireUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import { buildState } from "@/lib/state";

export const dynamic = "force-dynamic";

/** Polled by every signed-in screen. Also closes a sale whose clock has run out. */
export const GET = handle(async () => ok(buildState(await requireUser())));
