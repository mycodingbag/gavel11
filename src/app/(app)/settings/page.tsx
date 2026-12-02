import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { SettingsView } from "@/components/views/SettingsView";

export const metadata: Metadata = { title: "Auction setup" };

export default async function Page() {
  await requirePageUser("admin");
  return <SettingsView />;
}
