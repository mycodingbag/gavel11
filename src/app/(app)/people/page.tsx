import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { PeopleView } from "@/components/views/PeopleView";

export const metadata: Metadata = { title: "People" };

export default async function Page() {
  await requirePageUser("admin", "auctioneer");
  return <PeopleView />;
}
