import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { UsersView } from "@/components/views/UsersView";

export const metadata: Metadata = { title: "Users" };

export default async function Page() {
  await requirePageUser("admin");
  return <UsersView />;
}
