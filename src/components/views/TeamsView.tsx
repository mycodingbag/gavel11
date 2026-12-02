"use client";
import { useState } from "react";
import { api, resizeImage } from "@/lib/client";
import { exportExcel, exportPdf } from "@/lib/export";
import { fmtDate, pts } from "@/lib/format";
import { TEAM_ICONS, type Team } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Modal } from "@/components/ui/Modal";
import { Icon } from "@/components/ui/Icon";
import { Crest, PageHeader, Switch } from "@/components/ui/bits";
import { SquadModal } from "@/components/teams/SquadModal";

export function TeamsView() {
  const { state, run, confirm, squad } = useApp();
  const admin = state.me.role === "admin";
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Team | "new" | null>(null);

  const toggleAccess = (t: Team) =>
    run(() => api(`/api/teams/${t.id}`, "PATCH", { ownerAccess: !t.ownerAccess }), t.ownerAccess ? `Squad access closed for ${t.name}.` : `${t.name}’s owner can now view the squad.`);
  const remove = async (t: Team) => {
    if (!(await confirm({ message: <>Delete <b>{t.name}</b>?{t.squadCount ? ` Its ${t.squadCount} players go back into the auction pool.` : ""}</>, action: "Delete team" }))) return;
    run(() => api(`/api/teams/${t.id}`, "DELETE"), "Team deleted.");
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Teams" sub={`Each team starts with ${pts(state.settings.purse)} points. Share squads with owners and captains as Excel or PDF.`}>
        {state.teams.length > 0 && <>
          <button className="btn" onClick={() => exportExcel(state, state.teams)}>All teams to Excel</button>
          <button className="btn" onClick={() => exportPdf(state, state.teams)}>All teams to PDF</button>
        </>}
        {admin && <button className="btn btn-primary" onClick={() => setEditing("new")}>Add team</button>}
      </PageHeader>

      {!state.teams.length ? (
        <div className="empty"><p className="font-semibold">No teams yet</p><p className="muted text-sm mt-1">{admin ? "Add each franchise with its name, logo and icon." : "The admin hasn’t added teams yet."}</p></div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {state.teams.map((t) => {
            const pct = Math.max(0, Math.min(100, (t.remaining / state.settings.purse) * 100));
            const captain = squad(t.id).find((p) => p.leadership === "Captain");
            return (
              <article key={t.id} className="card overflow-hidden flex flex-col">
                <div className="band p-5 flex items-center gap-4">
                  <Crest team={t} size={56} />
                  <div className="min-w-0">
                    <h2 className="cond font-bold text-2xl leading-tight truncate">{t.name}</h2>
                    <p className="text-white/75 text-sm truncate">{t.shortCode ? `${t.shortCode} · ` : ""}{t.ownerName || "No owner set"}</p>
                  </div>
                </div>
                <div className="p-5 space-y-4 flex-1">
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    <div><dt className="muted text-xs font-semibold">Players</dt><dd className="cond font-bold text-2xl num">{t.squadCount}</dd></div>
                    <div><dt className="muted text-xs font-semibold">Spent</dt><dd className="cond font-bold text-2xl num">{pts(t.spent)}</dd></div>
                    <div><dt className="muted text-xs font-semibold">Remaining</dt><dd className="cond font-bold text-2xl num" style={{ color: t.remaining < 0 ? "var(--red)" : "var(--green)" }}>{pts(t.remaining)}</dd></div>
                  </dl>
                  <div className={`bar ${pct < 20 ? "low" : ""}`}><span style={{ width: `${pct}%` }} /></div>
                  <p className="text-sm muted">Mentor: <span style={{ color: "var(--ink)" }}>{t.mentorName || "–"}</span> · Captain: <span style={{ color: "var(--ink)" }}>{captain?.name ?? "–"}</span></p>
                  {admin && (
                    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--surface-2)" }}>
                      <Switch checked={t.ownerAccess} onChange={() => toggleAccess(t)} label="Owner can view squad" />
                      <span className="text-sm"><b>Owner squad access</b><br /><span className="muted">{t.ownerAccess ? "Owner can view this squad between rounds." : "Owner can’t see the squad yet."}</span></span>
                    </div>
                  )}
                </div>
                <div className="px-5 pb-5 flex flex-wrap gap-2">
                  <button className="btn btn-primary btn-sm" onClick={() => setOpen(t.id)}>View squad</button>
                  <button className="btn btn-sm" onClick={() => exportExcel(state, [t])}>Excel</button>
                  <button className="btn btn-sm" onClick={() => exportPdf(state, [t])}>PDF</button>
                  {admin && <>
                    <span className="flex-1" />
                    <button className="btn btn-icon" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Icon name="edit" size={18} /></button>
                    <button className="btn btn-icon btn-danger" aria-label={`Delete ${t.name}`} onClick={() => remove(t)}><Icon name="trash" size={18} /></button>
                  </>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {open && <SquadModal teamId={open} onClose={() => setOpen(null)} />}
      {editing && <TeamForm team={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TeamForm({ team, onClose }: { team: Team | null; onClose: () => void }) {
  const { state, run, toast } = useApp();
  const [f, setF] = useState({ name: team?.name ?? "", shortCode: team?.shortCode ?? "", ownerName: team?.ownerName ?? "", mentorName: team?.mentorName ?? "" });
  const [icon, setIcon] = useState(team?.icon ?? TEAM_ICONS[state.teams.length % TEAM_ICONS.length]);
  // undefined = keep the current logo; null = remove it; string = new upload
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const preview = logo === undefined ? team?.logoUrl ?? null : logo;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...f, icon, ...(logo !== undefined ? { logo } : {}) };
    const r = await run(() => team ? api(`/api/teams/${team.id}`, "PATCH", payload) : api("/api/teams", "POST", payload), team ? "Changes saved." : "Team added.");
    if (r) onClose();
  };

  return (
    <Modal title={team ? "Edit team" : "Add team"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid sm:grid-cols-[1fr_120px] gap-4">
          <div><label className="field" htmlFor="tName">Team name</label><input id="tName" className="input" value={f.name} onChange={set("name")} /></div>
          <div><label className="field" htmlFor="tShort">Short code</label><input id="tShort" className="input" maxLength={4} placeholder="e.g. CCH" value={f.shortCode} onChange={set("shortCode")} /></div>
          <div><label className="field" htmlFor="tOwner">Team owner</label><input id="tOwner" className="input" value={f.ownerName} onChange={set("ownerName")} /></div>
          <div><label className="field" htmlFor="tMentor">Mentor</label><input id="tMentor" className="input" value={f.mentorName} onChange={set("mentorName")} /></div>
        </div>
        <div>
          <div className="field">Team icon</div>
          <div className="iconpick">{TEAM_ICONS.map((i) => <button type="button" key={i} aria-pressed={i === icon} aria-label={`Icon ${i}`} onClick={() => setIcon(i)}>{i}</button>)}</div>
        </div>
        <div>
          <div className="field">Team logo</div>
          <div className="flex items-center gap-4">
            <Crest team={{ icon, logoUrl: preview }} size={64} />
            <label className="btn btn-sm cursor-pointer">Upload logo
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try { setLogo(await resizeImage(file)); } catch { toast("That file couldn’t be read as an image.", "err"); }
              }} />
            </label>
            {preview && <button type="button" className="btn btn-sm" onClick={() => setLogo(null)}>Remove logo</button>}
          </div>
          <p className="text-sm muted mt-2">The logo appears in the app and on the squad PDF. Without one, the icon is shown.</p>
        </div>
        {team && <p className="text-sm muted">Added {fmtDate(team.createdAt)} · last edited {fmtDate(team.updatedAt)}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary">{team ? "Save changes" : "Add team"}</button></div>
      </form>
    </Modal>
  );
}
