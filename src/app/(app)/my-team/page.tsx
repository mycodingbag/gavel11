import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { MyTeamView } from "@/components/views/MyTeamView";

export const metadata: Metadata = { title: "My team" };

export default async function Page() {
  await requirePageUser("owner");
  return <MyTeamView />;
}
