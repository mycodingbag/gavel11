import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { PlayersView } from "@/components/views/PlayersView";

export const metadata: Metadata = { title: "Players" };

export default async function Page() {
  await requirePageUser("admin", "auctioneer");
  return <PlayersView />;
}
