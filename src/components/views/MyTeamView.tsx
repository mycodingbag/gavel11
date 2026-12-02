"use client";
import Link from "next/link";
import { exportExcel, exportPdf } from "@/lib/export";
import { useApp } from "@/components/app/AppProvider";
import { Icon } from "@/components/ui/Icon";
import { Crest } from "@/components/ui/bits";
import { SquadList, SquadSummary } from "@/components/teams/SquadModal";

export function MyTeamView() {
  const { state, team } = useApp();
  const t = team(state.me.teamId);
  if (!t) {
    return (
      <div className="empty mt-6 max-w-xl mx-auto">
        <p className="font-semibold">Your account isn’t linked to a team</p>
        <p className="muted text-sm mt-1">Ask the auction admin to link your sign-in to your team from the Users page.</p>
        <Link href="/auction" className="btn btn-primary mt-4">Follow the auction</Link>
      </div>
    );
  }
  if (!t.ownerAccess) {
    return (
      <div className="card p-8 max-w-xl mx-auto mt-6 text-center">
        <div className="mx-auto w-14 h-14 rounded-full grid place-items-center" style={{ background: "var(--surface-2)" }}><Icon name="lock" size={28} /></div>
        <h1 className="page-title text-3xl mt-4">Squad access is closed</h1>
        <p className="muted mt-2">The auction admin hasn’t opened {t.name}’s squad for viewing yet. You can still follow the bidding and bid for your team in the auction room.</p>
        <Link href="/auction" className="btn btn-primary mt-5">Go to the auction room</Link>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <section className="card band p-6 flex flex-wrap items-center gap-5">
        <Crest team={t} size={72} />
        <div className="flex-1 min-w-0">
          <h1 className="cond font-extrabold text-4xl leading-none">{t.name}</h1>
          <p className="text-white/80 mt-1">Owner {t.ownerName || "–"} · Mentor {t.mentorName || "–"}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={() => exportExcel(state, [t])}>Download Excel</button>
          <button className="btn" onClick={() => exportPdf(state, [t])}>Download PDF</button>
        </div>
      </section>
      <section className="card p-5"><SquadSummary team={t} /><SquadList team={t} /></section>
    </div>
  );
}
