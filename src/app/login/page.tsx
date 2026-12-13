import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, homeFor } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const Brand = () => (
  <span className="cond font-extrabold text-[34px] leading-none">Gavel<span style={{ color: "var(--accent)" }}>XI</span></span>
);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ role?: string; mode?: string; code?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const firstRun = db.select({ n: count() }).from(schema.users).get()!.n === 0;
  const { role, mode, code } = await searchParams;
  const initialRole: Role = role === "auctioneer" || role === "owner" ? role : "admin";

  return (
    <div className="grid lg:grid-cols-2 min-h-dvh">
      <aside className="band hidden lg:flex flex-col justify-between p-12">
        <Link href="/" className="text-white no-underline"><Brand /></Link>
        <div>
          <p className="hero-title" style={{ fontSize: 64 }}>Bids, purses and squads in one place.</p>
          <p className="text-white/80 mt-5 max-w-[28em]">Admins run the setup, auctioneers run the room, and owners follow and bid for their team from their own phone.</p>
        </div>
        <span />
      </aside>
      <div className="flex flex-col p-5 md:p-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold" style={{ color: "var(--brand-ink)" }}>Back to home</Link>
          <span className="lg:hidden" style={{ color: "var(--brand-ink)" }}><Brand /></span>
        </div>
        <div className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-md">{firstRun ? <RegisterForm kind="admin" firstRun />
            : mode === "new" ? <RegisterForm key="new" kind="admin" />
            : mode === "join" || mode === "signup" ? <RegisterForm key="join" kind="owner" initialCode={code ?? ""} />
            : <LoginForm initialRole={initialRole} />}</div>
        </div>
      </div>
    </div>
  );
}
