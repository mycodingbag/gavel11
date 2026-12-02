import { requirePageUser } from "@/lib/auth";
import { buildState } from "@/lib/state";
import { AppProvider } from "@/components/app/AppProvider";
import { Shell } from "@/components/app/Shell";

export const dynamic = "force-dynamic";

/** Everything inside (app) needs a signed-in user. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return (
    <AppProvider initial={buildState(user)}>
      <Shell>{children}</Shell>
    </AppProvider>
  );
}
