import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { TeamsView } from "@/components/views/TeamsView";

export const metadata: Metadata = { title: "Teams" };

export default async function Page() {
  await requirePageUser("admin", "auctioneer");
  return <TeamsView />;
}
