import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { DashboardView } from "@/components/views/DashboardView";

export const metadata: Metadata = { title: "Home" };

export default async function Page() {
  await requirePageUser("admin", "auctioneer");
  return <DashboardView />;
}
