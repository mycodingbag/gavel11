"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { ROLE_NAME } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/ui/bits";
import { useApp } from "./AppProvider";

export function AccountModal({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const { state, team, toast } = useApp();
  const me = state.me;
  const t = team(me.teamId);
  const [f, setF] = useState({ current: "", next: "", next2: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.next !== f.next2) return setErr("The two new passwords don’t match.");
    setBusy(true);
    try {
      await api("/api/auth/password", "POST", { current: f.current, next: f.next });
      toast("Password changed.", "ok");
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Your account" onClose={onClose}>
      <div className="flex items-center gap-4 mb-5">
        <Avatar name={me.name} size={52} />
        <div>
          <div className="font-bold text-lg">{me.name}</div>
          <div className="muted text-sm">{me.username} · {ROLE_NAME[me.role]}{t ? `, ${t.name}` : ""}</div>
        </div>
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <h3 className="font-bold">Change password</h3>
        <div>
          <label className="field" htmlFor="cpOld">Current password</label>
          <input id="cpOld" type="password" className="input" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="field" htmlFor="cpNew">New password</label>
            <input id="cpNew" type="password" className="input" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
          </div>
          <div>
            <label className="field" htmlFor="cpNew2">Repeat new password</label>
            <input id="cpNew2" type="password" className="input" autoComplete="new-password" value={f.next2} onChange={(e) => setF({ ...f, next2: e.target.value })} />
          </div>
        </div>
        <p role="alert" className="err">{err}</p>
        <div className="flex flex-wrap gap-2 justify-between">
          <button type="button" className="btn btn-danger" onClick={onSignOut}>Sign out</button>
          <button className="btn btn-primary" disabled={busy}>Change password</button>
        </div>
      </form>
    </Modal>
  );
}
