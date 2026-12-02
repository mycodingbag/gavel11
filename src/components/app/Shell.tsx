"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { ROLE_NAME, type Role } from "@/lib/types";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Avatar } from "@/components/ui/bits";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useApp } from "./AppProvider";
import { AccountModal } from "./AccountModal";

const ALL: Role[] = ["admin", "auctioneer", "owner"];
export const NAV: { href: string; label: string; icon: IconName; roles: Role[] }[] = [
  { href: "/dashboard", label: "Home", icon: "home", roles: ["admin", "auctioneer"] },
  { href: "/auction", label: "Auction", icon: "gavel", roles: ALL },
  { href: "/players", label: "Players", icon: "player", roles: ["admin", "auctioneer"] },
  { href: "/teams", label: "Teams", icon: "shield", roles: ["admin", "auctioneer"] },
  { href: "/my-team", label: "My team", icon: "shield", roles: ["owner"] },
  { href: "/sold", label: "Sold", icon: "tag", roles: ALL },
  { href: "/people", label: "People", icon: "people", roles: ["admin", "auctioneer"] },
  { href: "/settings", label: "Setup", icon: "sliders", roles: ["admin"] },
  { href: "/users", label: "Users", icon: "key", roles: ["admin"] },
];

function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={`cond font-extrabold leading-none ${className}`}>
      Gavel<span style={{ color: "var(--accent)" }}>XI</span>
    </span>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { state, team } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState(false);
  const me = state.me;
  const items = NAV.filter((n) => n.roles.includes(me.role));
  const myTeam = me.role === "owner" ? team(me.teamId) : undefined;

  const signOut = async () => {
    await api("/api/auth/logout", "POST").catch(() => {});
    router.replace("/");
    router.refresh();
  };

  const links = (variant: "rail" | "bottom") =>
    items.map((n) => {
      const active = pathname === n.href || pathname.startsWith(n.href + "/");
      return (
        <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
          className={variant === "rail"
            ? `relative flex flex-col items-center gap-1.5 w-full py-3 text-xs font-semibold ${active ? "text-white bg-white/10" : "text-white/70 hover:text-white hover:bg-white/5"}`
            : `flex-[1_0_66px] flex flex-col items-center gap-1 py-2 text-[11px] font-semibold border-t-[3px] ${active ? "text-white" : "text-white/70 border-transparent"}`}
          style={variant === "bottom" && active ? { borderTopColor: "var(--accent)" } : undefined}>
          {variant === "rail" && active && <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r" style={{ background: "var(--accent)" }} />}
          <Icon name={n.icon} size={22} />
          <span>{n.label}</span>
        </Link>
      );
    });

  return (
    <div className="min-h-dvh">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[92px] z-30 flex-col items-center pt-4 pb-4 text-white" style={{ background: "var(--rail)" }} aria-label="Main">
        <Link href="/" className="w-[46px] h-[46px] rounded-full bg-white grid place-items-center mb-3.5" title="GavelXI home" style={{ color: "#0d2b5e" }}>
          <Icon name="gavel" size={26} />
        </Link>
        <nav className="w-full">{links("rail")}</nav>
      </aside>

      <div className="lg:ml-[92px]">
        <header className="sticky top-0 z-20" style={{ background: "var(--surface)", borderBottom: "1px solid var(--line)" }}>
          <div className="flex items-center gap-3 px-4 md:px-8 py-3 max-w-[1400px] mx-auto">
            <div className="min-w-0 flex-1 flex items-center gap-2">
              <Brand className="text-[22px] text-[color:var(--brand-ink)]" />
              <span className="hidden sm:inline muted text-sm truncate">{state.settings.title}</span>
            </div>
            <button className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-[var(--surface-2)] text-left" onClick={() => setAccount(true)} aria-label="Your account">
              <Avatar name={me.name} size={34} />
              <span className="hidden sm:block leading-tight">
                <span className="block text-sm font-semibold">{me.name}</span>
                <span className="block text-xs muted">{ROLE_NAME[me.role]}{myTeam ? `, ${myTeam.name}` : ""}</span>
              </span>
            </button>
            <button className="btn btn-sm hidden sm:inline-flex" onClick={signOut}>Sign out</button>
            <ThemeToggle />
          </div>
        </header>
        <main className="px-4 md:px-8 py-6 pb-28 lg:pb-10 max-w-[1400px] mx-auto">{children}</main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex overflow-x-auto" style={{ background: "var(--rail)", paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Main">
        {links("bottom")}
      </nav>

      {account && <AccountModal onClose={() => setAccount(false)} onSignOut={signOut} />}
    </div>
  );
}
