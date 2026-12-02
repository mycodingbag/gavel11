"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fmtDate, fmtTime, pts } from "@/lib/format";
import type { SaleDetails } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Modal } from "@/components/ui/Modal";
import { Avatar, CatChip, Crest, LeadChip, PageHeader } from "@/components/ui/bits";

export function SoldView() {
  const { state, team } = useApp();
  const runner = state.me.role !== "owner";
  const [filter, setFilter] = useState("all");
  const [detail, setDetail] = useState<string | null>(null);
  const sold = state.players.filter((p) => p.status === "sold").sort((a, b) => (b.soldAt ?? "").localeCompare(a.soldAt ?? ""));
  const list = filter === "all" ? sold : sold.filter((p) => p.teamId === filter);

  return (
    <div className="space-y-5">
      <PageHeader title="Sold players" sub={runner ? "Select a player to see how the bidding went." : "Every player sold so far and the team that bought them."} />
      <div className="flex flex-wrap gap-2">
        <button className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All teams · {sold.length}</button>
        {state.teams.map((t) => <button key={t.id} className="chip" aria-pressed={filter === t.id} onClick={() => setFilter(t.id)}>{t.icon} {t.name} · {t.squadCount}</button>)}
      </div>
      <section className="card">
        {list.length ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Player</th><th>Category</th><th>Team</th><th className="text-right">Base</th><th className="text-right">Sold for</th><th>Sold on</th></tr></thead>
              <tbody>
                {list.map((p) => {
                  const t = team(p.teamId);
                  return (
                    <tr key={p.id} className={runner ? "clickable" : ""} tabIndex={runner ? 0 : undefined}
                      onClick={runner ? () => setDetail(p.id) : undefined} onKeyDown={runner ? (e) => e.key === "Enter" && setDetail(p.id) : undefined}>
                      <td><div className="flex items-center gap-3"><Avatar name={p.name} /><span className="font-semibold">{p.name}</span><LeadChip lead={p.leadership} /></div></td>
                      <td><CatChip cat={p.category} /></td>
                      <td><div className="flex items-center gap-2"><Crest team={t} size={26} /><span>{t?.name}</span></div></td>
                      <td className="text-right num muted">{pts(p.basePrice)}</td>
                      <td className="text-right num font-semibold">{pts(p.soldPrice)}</td>
                      <td className="text-sm muted whitespace-nowrap">{fmtDate(p.soldAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="p-6 muted">No players sold yet. Sales show up here as soon as the hammer falls.</p>}
      </section>
      {detail && <SaleModal playerId={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function SaleModal({ playerId, onClose }: { playerId: string; onClose: () => void }) {
  const { state, team, run, confirm } = useApp();
  const [d, setD] = useState<SaleDetails | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<SaleDetails>(`/api/players/${playerId}/sale`).then(setD).catch((e) => setErr(e.message)); }, [playerId]);

  const undo = async () => {
    if (!d) return;
    const t = team(d.player.teamId);
    if (!(await confirm({ message: <>Return <b>{d.player.name}</b> to the auction pool? {t?.name} gets {pts(d.player.soldPrice)} points back.</>, action: "Undo sale" }))) return;
    if (await run(() => api(`/api/players/${playerId}/sale`, "DELETE"), "Sale undone. The player is back in the pool.")) onClose();
  };

  return (
    <Modal title="Sale details" wide onClose={onClose}>
      {err ? <p className="err">{err}</p> : !d ? <p className="muted">Loading…</p> : (() => {
        const p = d.player, t = team(p.teamId), teamsIn = new Set(d.bids.map((b) => b.teamId)).size;
        return (
          <>
            <div className="flex items-center gap-4 mb-5">
              <Avatar name={p.name} size={56} />
              <div><div className="cond font-extrabold text-3xl leading-none">{p.name}</div>
                <div className="mt-1 flex gap-2"><CatChip cat={p.category} />{p.leadership && <span className="chip chip-lead">{p.leadership}</span>}</div></div>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <div className="card p-3"><dt className="muted text-xs font-semibold">Bought by</dt><dd className="font-semibold mt-1 flex items-center gap-2"><Crest team={t} size={22} />{t?.name}</dd></div>
              <div className="card p-3"><dt className="muted text-xs font-semibold">Sold for</dt><dd className="cond font-bold text-2xl num">{pts(p.soldPrice)}</dd></div>
              <div className="card p-3"><dt className="muted text-xs font-semibold">Base price</dt><dd className="cond font-bold text-2xl num">{pts(p.basePrice)}</dd></div>
              <div className="card p-3"><dt className="muted text-xs font-semibold">Bids</dt><dd className="cond font-bold text-2xl num">{d.bids.length}<span className="text-sm muted"> from {teamsIn} teams</span></dd></div>
            </dl>
            <p className="text-sm muted mb-3">Sold on {fmtDate(p.soldAt)}{d.bids.length ? "" : " by direct signing"}.</p>
            {d.bids.length > 0 && (
              <>
                <div className="field">Bidding, first to last</div>
                <ol className="space-y-2">{d.bids.map((b, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="num muted w-6">{i + 1}</span><Crest team={team(b.teamId)} size={24} />
                    <span className="flex-1">{team(b.teamId)?.name ?? "Removed team"}</span>
                    <span className="muted text-xs">{fmtTime(b.at)}</span><span className="num font-semibold w-20 text-right">{pts(b.amount)}</span>
                  </li>
                ))}</ol>
              </>
            )}
            {state.me.role === "admin" && <div className="flex justify-end mt-6"><button className="btn btn-danger" onClick={undo}>Undo this sale</button></div>}
          </>
        );
      })()}
    </Modal>
  );
}
