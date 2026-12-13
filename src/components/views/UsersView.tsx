"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fmtDate } from "@/lib/format";
import { ROLE_NAME, type Role, type UserSummary } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Modal } from "@/components/ui/Modal";
import { Icon } from "@/components/ui/Icon";
import { Avatar, Crest, PageHeader, Switch } from "@/components/ui/bits";

const ORDER: Role[] = ["admin", "auctioneer", "owner"];

/** The code (and link) team owners use to sign up for this auction. */
function JoinCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/login?mode=join&code=${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the code is still shown */ }
  };
  return (
    <section className="card p-5 flex flex-wrap items-center gap-4">
      <div className="flex-1 min-w-[220px]">
        <p className="font-semibold">Team owner join code</p>
        <p className="text-sm muted mt-1">Owners enter this under “Join an auction” on the sign-in page. New sign-ups show here as “Awaiting approval”.</p>
      </div>
      <span className="num font-bold text-2xl tracking-[0.2em]">{code}</span>
      <button className="btn" onClick={copy}>{copied ? "Link copied" : "Copy sign-up link"}</button>
    </section>
  );
}

export function UsersView() {
  const { state, team, run, confirm } = useApp();
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [editing, setEditing] = useState<UserSummary | "new" | null>(null);
  const load = useCallback(() => api<UserSummary[]>("/api/users").then(setUsers).catch(() => setUsers([])), []);
  useEffect(() => { load(); }, [load]);

  const remove = async (u: UserSummary) => {
    if (!(await confirm({ message: <>Delete the sign-in for <b>{u.name}</b>? They won’t be able to sign in again.</>, action: "Delete user" }))) return;
    if (await run(() => api(`/api/users/${u.id}`, "DELETE"), "User deleted.")) load();
  };
  const rows = (users ?? []).slice().sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <PageHeader title="Users" sub="Create sign-ins for auctioneers and team owners, reset passwords, or switch accounts off.">
        <button className="btn btn-primary" onClick={() => setEditing("new")}>Add user</button>
      </PageHeader>
      {state.settings.joinCode && <JoinCode code={state.settings.joinCode} />}
      <section className="card">
        {!users ? <p className="p-6 muted">Loading…</p> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Team</th><th>Status</th><th>Last sign-in</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {rows.map((u) => {
                  const t = team(u.teamId);
                  return (
                    <tr key={u.id}>
                      <td><div className="flex items-center gap-3"><Avatar name={u.name} /><span className="font-semibold">{u.name}{u.id === state.me.id && <span className="muted text-xs font-normal"> (you)</span>}</span></div></td>
                      <td>{u.username}</td>
                      <td><span className={`chip ${u.role === "admin" ? "chip-lead" : ""}`}>{ROLE_NAME[u.role]}</span></td>
                      <td>{u.role === "owner" ? (t ? <div className="flex items-center gap-2"><Crest team={t} size={24} /><span>{t.name}</span></div> : <span className="err text-sm">Not linked</span>) : <span className="muted">–</span>}</td>
                      <td>{u.active ? <span className="chip chip-sold">Active</span>
                        : !u.lastLoginAt && u.role === "owner" && !u.teamId ? <span className="chip chip-lead">Awaiting approval</span>
                        : <span className="chip chip-unsold">Switched off</span>}</td>
                      <td className="text-sm muted whitespace-nowrap">{u.lastLoginAt ? fmtDate(u.lastLoginAt) : "Never"}</td>
                      <td className="text-right whitespace-nowrap">
                        <button className="btn btn-icon" aria-label={`Edit ${u.name}`} onClick={() => setEditing(u)}><Icon name="edit" size={18} /></button>{" "}
                        {u.id !== state.me.id && <button className="btn btn-icon btn-danger" aria-label={`Delete ${u.name}`} onClick={() => remove(u)}><Icon name="trash" size={18} /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editing && <UserForm user={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

function UserForm({ user, onClose, onSaved }: { user: UserSummary | null; onClose: () => void; onSaved: () => void }) {
  const { state, run } = useApp();
  const self = user?.id === state.me.id;
  const [f, setF] = useState({ name: user?.name ?? "", username: user?.username ?? "", role: user?.role ?? ("owner" as Role), teamId: user?.teamId ?? "", password: "", active: user?.active ?? true });
  const set = (k: "name" | "username" | "password" | "teamId" | "role") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name: f.name, username: f.username, role: f.role, teamId: f.role === "owner" ? f.teamId || null : null, password: f.password, ...(user ? { active: f.active } : {}) };
    const r = await run(() => user ? api(`/api/users/${user.id}`, "PATCH", payload) : api("/api/users", "POST", payload),
      user ? "Changes saved." : `${f.name} can now sign in as ${ROLE_NAME[f.role].toLowerCase()}.`);
    if (r) { onSaved(); onClose(); }
  };

  return (
    <Modal title={user ? "Edit user" : "Add user"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="uName">Full name</label><input id="uName" className="input" value={f.name} onChange={set("name")} /></div>
          <div><label className="field" htmlFor="uUser">Username</label><input id="uUser" className="input" autoCapitalize="none" spellCheck={false} value={f.username} onChange={set("username")} /></div>
          <div><label className="field" htmlFor="uRole">Role</label>
            <select id="uRole" className="input" value={f.role} onChange={set("role")} disabled={self}>{ORDER.map((r) => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}</select></div>
          <div style={{ visibility: f.role === "owner" ? "visible" : "hidden" }}><label className="field" htmlFor="uTeam">Team</label>
            <select id="uTeam" className="input" value={f.teamId} onChange={set("teamId")}><option value="">Choose a team</option>{state.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div><label className="field" htmlFor="uPass">{user ? "New password" : "Password"}</label>
            <input id="uPass" type="password" className="input" autoComplete="new-password" placeholder={user ? "Leave blank to keep the current one" : "At least 6 characters"} value={f.password} onChange={set("password")} /></div>
          {user && <div className="flex items-center gap-3 pt-6"><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Account can sign in" disabled={self} /><span className="text-sm">Account can sign in</span></div>}
        </div>
        {user && <p className="text-sm muted">Created {fmtDate(user.createdAt)} · last edited {fmtDate(user.updatedAt)}. Changing a password or switching an account off signs that person out on every device.</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary">{user ? "Save changes" : "Add user"}</button></div>
      </form>
    </Modal>
  );
}
