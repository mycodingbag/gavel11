import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { SoldView } from "@/components/views/SoldView";

export const metadata: Metadata = { title: "Sold players" };

export default async function Page() {
  await requirePageUser();
  return <SoldView />;
}
