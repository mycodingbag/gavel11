"use client";
import { api } from "@/lib/client";
import { exportExcel, exportPdf } from "@/lib/export";
import { pts } from "@/lib/format";
import { CATEGORIES, LEADERSHIP, type Leadership, type Team } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { CatChip, Crest } from "@/components/ui/bits";
import { useApp } from "@/components/app/AppProvider";

export function SquadSummary({ team }: { team: Team }) {
  const { squad } = useApp();
  const sq = squad(team.id);
  return (
    <>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="card p-3"><div className="muted text-xs font-semibold">Players</div><div className="cond font-bold text-2xl num">{sq.length}</div></div>
        <div className="card p-3"><div className="muted text-xs font-semibold">Spent</div><div className="cond font-bold text-2xl num">{pts(team.spent)}</div></div>
        <div className="card p-3"><div className="muted text-xs font-semibold">Remaining</div><div className="cond font-bold text-2xl num" style={{ color: team.remaining < 0 ? "var(--red)" : "var(--green)" }}>{pts(team.remaining)}</div></div>
      </div>
      <p className="text-sm muted mb-3">{CATEGORIES.map((c) => `${c} ${sq.filter((p) => p.category === c).length}`).join(" · ")}</p>
    </>
  );
}

/** Players listed in the order they were bought. Admins can name the captain and vice-captain here. */
export function SquadList({ team, editable }: { team: Team; editable?: boolean }) {
  const { squad, run } = useApp();
  const sq = squad(team.id);
  if (!sq.length) return <p className="muted text-sm py-4">No players bought yet.</p>;
  const setLead = (id: string, v: string) =>
    run(() => api(`/api/players/${id}`, "PATCH", { leadership: (v || null) as Leadership | null }), v ? `Named ${v.toLowerCase()}.` : "Leadership cleared.");
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr><th>#</th><th>Player</th><th>Category</th><th>Leadership</th><th className="text-right">Points</th></tr></thead>
        <tbody>
          {sq.map((p, i) => (
            <tr key={p.id}>
              <td className="num muted">{i + 1}</td>
              <td className="font-semibold">{p.name}</td>
              <td><CatChip cat={p.category} /></td>
              <td>
                {editable ? (
                  <select className="input py-1 text-sm w-auto" value={p.leadership ?? ""} aria-label={`Leadership for ${p.name}`} onChange={(e) => setLead(p.id, e.target.value)}>
                    <option value="">–</option>{LEADERSHIP.map((l) => <option key={l}>{l}</option>)}
                  </select>
                ) : p.leadership ?? <span className="muted">–</span>}
              </td>
              <td className="text-right num font-semibold">{pts(p.soldPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SquadModal({ teamId, onClose }: { teamId: string; onClose: () => void }) {
  const { state, team, run } = useApp();
  const t = team(teamId);
  if (!t) return null;
  const isAdmin = state.me.role === "admin";
  return (
    <Modal wide onClose={onClose} title={<><Crest team={t} size={32} /> {t.name}</>}>
      <SquadSummary team={t} />
      <SquadList team={t} editable={isAdmin} />
      <div className="flex flex-wrap gap-2 mt-5">
        <button className="btn" onClick={() => exportExcel(state, [t])}>Download Excel</button>
        <button className="btn" onClick={() => exportPdf(state, [t])}>Download PDF</button>
        {isAdmin && (
          <>
            <span className="flex-1" />
            <button className={`btn ${t.ownerAccess ? "" : "btn-primary"}`}
              onClick={() => run(() => api(`/api/teams/${t.id}`, "PATCH", { ownerAccess: !t.ownerAccess }), t.ownerAccess ? `Squad access closed for ${t.name}.` : `${t.name}’s owner can now view the squad.`)}>
              {t.ownerAccess ? "Close owner access" : "Give owner access"}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
