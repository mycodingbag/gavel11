"use client";
import Link from "next/link";
import { useState } from "react";
import { fmtDate, pts } from "@/lib/format";
import { useApp } from "@/components/app/AppProvider";
import { Crest } from "@/components/ui/bits";
import { SquadModal } from "@/components/teams/SquadModal";
import { EmptySetup } from "./EmptySetup";

export function PurseTable({ onOpen }: { onOpen: (id: string) => void }) {
  const { state } = useApp();
  if (!state.teams.length) return <p className="muted text-sm p-5 pt-2">No teams yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr><th>Team</th><th className="text-right">Squad</th><th className="text-right">Spent</th><th>Remaining points</th></tr></thead>
        <tbody>
          {state.teams.map((t) => {
            const pct = Math.max(0, Math.min(100, (t.remaining / state.settings.purse) * 100));
            return (
              <tr key={t.id} className="clickable" tabIndex={0} onClick={() => onOpen(t.id)} onKeyDown={(e) => e.key === "Enter" && onOpen(t.id)}>
                <td><div className="flex items-center gap-3"><Crest team={t} size={36} /><div><div className="font-semibold">{t.name}</div><div className="muted text-xs">{t.ownerName || "No owner set"}</div></div></div></td>
                <td className="text-right num">{t.squadCount}</td>
                <td className="text-right num">{pts(t.spent)}</td>
                <td style={{ minWidth: 180 }}>
                  <div className="flex items-center gap-3">
                    <div className={`bar flex-1 ${pct < 20 ? "low" : ""}`}><span style={{ width: `${pct}%` }} /></div>
                    <span className="num font-semibold min-w-[60px] text-right" style={t.remaining < 0 ? { color: "var(--red)" } : undefined}>{pts(t.remaining)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DashboardView() {
  const { state } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const { settings: s, players, live } = state;
  if (!state.teams.length && !players.length) return <EmptySetup />;
  const count = (st: string) => players.filter((p) => p.status === st).length;

  return (
    <div className="space-y-6">
      <section className="card band">
        <div className="p-6 md:p-8">
          <h1 className="cond font-extrabold text-4xl md:text-5xl leading-none">{s.title}</h1>
          <p className="mt-2 text-white/80">{s.auctionHead ? `Auction head: ${s.auctionHead}` : "No auction head set yet"}</p>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 max-w-3xl">
            <div><dt className="text-white/70 text-sm">Purse per team</dt><dd className="cond font-bold text-3xl num">{pts(s.purse)}</dd></div>
            <div><dt className="text-white/70 text-sm">Highest allowed bid</dt><dd className="cond font-bold text-3xl num">{pts(s.maxBid)}</dd></div>
            <div><dt className="text-white/70 text-sm">Players sold</dt><dd className="cond font-bold text-3xl num">{count("sold")}<span className="text-xl text-white/60"> of {players.length}</span></dd></div>
            <div><dt className="text-white/70 text-sm">Still available</dt><dd className="cond font-bold text-3xl num">{count("available")}{count("unsold") > 0 && <span className="text-xl text-white/60"> + {count("unsold")} unsold</span>}</dd></div>
          </dl>
          <div className="mt-6"><Link href="/auction" className="btn btn-accent">{live.playerId && !live.result ? "Return to live bidding" : "Open the auction room"}</Link></div>
        </div>
      </section>
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="card lg:col-span-2">
          <div className="p-5 pb-2 flex items-center justify-between"><h2 className="panel-title">Purse board</h2><Link href="/teams" className="text-sm font-semibold" style={{ color: "var(--brand-ink)" }}>All teams</Link></div>
          <PurseTable onOpen={setOpen} />
        </section>
        <section className="card p-5">
          <h2 className="panel-title mb-3">Recent activity</h2>
          {state.activity.length ? (
            <ol className="space-y-3">{state.activity.slice(0, 10).map((a) => (
              <li key={a.id} className="text-sm"><div>{a.message}</div><div className="muted text-xs mt-0.5">{fmtDate(a.createdAt)}</div></li>
            ))}</ol>
          ) : <p className="muted text-sm">Bids, sales and edits will show up here.</p>}
        </section>
      </div>
      {open && <SquadModal teamId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
