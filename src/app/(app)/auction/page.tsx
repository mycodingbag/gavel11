import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { AuctionRoom } from "@/components/views/AuctionRoom";

export const metadata: Metadata = { title: "Auction room" };

export default async function Page() {
  await requirePageUser();
  return <AuctionRoom />;
}
