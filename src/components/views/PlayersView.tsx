"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { fmtDate, pts } from "@/lib/format";
import { CATEGORIES, LEADERSHIP, type Category, type Player } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Modal } from "@/components/ui/Modal";
import { Icon } from "@/components/ui/Icon";
import { Avatar, CatChip, Crest, LeadChip, PageHeader, StatusChip } from "@/components/ui/bits";

const TABS = ["All", ...CATEGORIES, "Captain", "Vice-Captain"] as const;
type Tab = (typeof TABS)[number];

export function PlayersView() {
  const { state, team, run, confirm } = useApp();
  const admin = state.me.role === "admin";
  const [tab, setTab] = useState<Tab>("All");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Player | "new" | null>(null);
  const [bulk, setBulk] = useState(false);

  const inTab = (p: Player, t: Tab) => t === "All" || p.category === t || p.leadership === t;
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.players.filter((p) => inTab(p, tab) && (status === "all" || p.status === status) &&
      (!s || p.name.toLowerCase().includes(s) || (team(p.teamId)?.name ?? "").toLowerCase().includes(s)));
  }, [state.players, tab, q, status, team]);

  const remove = async (p: Player) => {
    const t = team(p.teamId);
    if (!(await confirm({ message: <>Delete <b>{p.name}</b> from the auction?{p.status === "sold" && t ? ` Their ${pts(p.soldPrice)} points go back to ${t.name}.` : ""}</>, action: "Delete player" }))) return;
    run(() => api(`/api/players/${p.id}`, "DELETE"), "Player deleted.");
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Players" sub="Everyone in the auction pool, by playing role and leadership.">
        {admin && <><button className="btn" onClick={() => setBulk(true)}>Add multiple</button><button className="btn btn-primary" onClick={() => setEditing("new")}>Add player</button></>}
      </PageHeader>
      <nav className="menubar" aria-label="Player roles">
        {TABS.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}<span className="text-xs opacity-70">{state.players.filter((p) => inTab(p, t)).length}</span></button>
        ))}
      </nav>
      <div className="flex flex-wrap gap-2">
        <input className="input flex-1 min-w-[200px] w-auto" placeholder="Search players or teams" aria-label="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Any status</option><option value="available">Available</option><option value="sold">Sold out</option><option value="unsold">Unsold</option>
        </select>
      </div>
      <section className="card">
        {!state.players.length ? (
          <div className="p-8 text-center"><p className="font-semibold">No players yet</p><p className="muted text-sm mt-1">{admin ? "Add players one at a time or paste a whole list with “Add multiple”." : "The admin hasn’t added players yet."}</p></div>
        ) : !rows.length ? <p className="p-6 muted">No players match these filters.</p> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Player</th><th>Category</th><th>Status</th><th>Team</th><th className="text-right">Base</th><th className="text-right">Sold for</th><th>Last edited</th>{admin && <th className="text-right">Actions</th>}</tr></thead>
              <tbody>
                {rows.map((p) => {
                  const t = team(p.teamId);
                  return (
                    <tr key={p.id}>
                      <td><div className="flex items-center gap-3"><Avatar name={p.name} /><span className="font-semibold">{p.name}</span><LeadChip lead={p.leadership} /></div></td>
                      <td><CatChip cat={p.category} /></td>
                      <td><StatusChip p={p} onBlock={state.live.playerId === p.id && !state.live.result} /></td>
                      <td>{t ? <div className="flex items-center gap-2"><Crest team={t} size={24} /><span>{t.name}</span></div> : <span className="muted">–</span>}</td>
                      <td className="text-right num">{pts(p.basePrice)}</td>
                      <td className="text-right num font-semibold">{p.status === "sold" ? pts(p.soldPrice) : "–"}</td>
                      <td className="text-sm muted whitespace-nowrap">{fmtDate(p.updatedAt)}</td>
                      {admin && (
                        <td className="text-right whitespace-nowrap">
                          <button className="btn btn-icon" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><Icon name="edit" size={18} /></button>{" "}
                          <button className="btn btn-icon btn-danger" aria-label={`Delete ${p.name}`} onClick={() => remove(p)}><Icon name="trash" size={18} /></button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editing && <PlayerForm player={editing === "new" ? null : editing} defaultCat={CATEGORIES.includes(tab as Category) ? (tab as Category) : "Batter"} onClose={() => setEditing(null)} />}
      {bulk && <BulkForm defaultCat={CATEGORIES.includes(tab as Category) ? (tab as Category) : "Batter"} onClose={() => setBulk(false)} />}
    </div>
  );
}

function PlayerForm({ player, defaultCat, onClose }: { player: Player | null; defaultCat: Category; onClose: () => void }) {
  const { state, run } = useApp();
  const [f, setF] = useState({
    name: player?.name ?? "", category: player?.category ?? defaultCat, leadership: player?.leadership ?? "",
    basePrice: String(player?.basePrice ?? Math.max(100, state.settings.increment)),
    teamId: player?.status === "sold" ? player.teamId ?? "" : "", soldPrice: player?.status === "sold" ? String(player.soldPrice) : "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: f.name, category: f.category, leadership: f.leadership || null, basePrice: Number(f.basePrice || 0),
      teamId: f.teamId || null, soldPrice: Number(f.soldPrice || 0),
    };
    const r = await run(() => player ? api(`/api/players/${player.id}`, "PATCH", payload) : api("/api/players", "POST", payload), player ? "Changes saved." : "Player added.");
    if (r) onClose();
  };

  return (
    <Modal title={player ? "Edit player" : "Add player"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="field" htmlFor="fName">Player name</label><input id="fName" className="input" value={f.name} onChange={set("name")} /></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="fCat">Category</label><select id="fCat" className="input" value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="field" htmlFor="fLead">Leadership role</label><select id="fLead" className="input" value={f.leadership} onChange={set("leadership")}><option value="">None</option>{LEADERSHIP.map((l) => <option key={l}>{l}</option>)}</select></div>
          <div><label className="field" htmlFor="fBase">Base price (points)</label><input id="fBase" type="number" min={0} className="input" value={f.basePrice} onChange={set("basePrice")} /></div>
          <div><label className="field" htmlFor="fTeam">Team (optional, for direct signing)</label><select id="fTeam" className="input" value={f.teamId} onChange={set("teamId")}><option value="">Not assigned</option>{state.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          {f.teamId && <div><label className="field" htmlFor="fPrice">Signed for (points)</label><input id="fPrice" type="number" min={0} className="input" value={f.soldPrice} onChange={set("soldPrice")} /></div>}
        </div>
        {player && <p className="text-sm muted">Added {fmtDate(player.createdAt)} · last edited {fmtDate(player.updatedAt)}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary">{player ? "Save changes" : "Add player"}</button></div>
      </form>
    </Modal>
  );
}

function BulkForm({ defaultCat, onClose }: { defaultCat: Category; onClose: () => void }) {
  const { state, run } = useApp();
  const [cat, setCat] = useState<Category>(defaultCat);
  const [base, setBase] = useState(String(Math.max(100, state.settings.increment)));
  const [text, setText] = useState("");
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const players = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, c] = l.split(",").map((s) => s.trim());
      return { name, category: CATEGORIES.find((x) => c && norm(x) === norm(c)) ?? cat };
    });
    const r = await run(() => api<{ added: number }>("/api/players/bulk", "POST", { basePrice: Number(base || 0), players }), `${players.length} players added.`);
    if (r) { onClose(); }
  };

  return (
    <Modal title="Add multiple players" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="bCat">Category</label><select id="bCat" className="input" value={cat} onChange={(e) => setCat(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="field" htmlFor="bBase">Base price for all (points)</label><input id="bBase" type="number" min={0} className="input" value={base} onChange={(e) => setBase(e.target.value)} /></div>
        </div>
        <div>
          <label className="field" htmlFor="bNames">Player names, one per line</label>
          <textarea id="bNames" className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Rohan Patil\nAarav Shetty, Bowler\nKabir Joshi, Wicket-Keeper"} />
          <p className="text-sm muted mt-2">Add a comma and a category after a name to override the category for that player.</p>
        </div>
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary">Add players</button></div>
      </form>
    </Modal>
  );
}
