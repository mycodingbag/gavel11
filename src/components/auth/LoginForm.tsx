"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { ROLE_NAME, type Role } from "@/lib/types";

export function LoginForm({ initialRole }: { initialRole: Role }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await api<{ redirectTo: string }>("/api/auth/login", "POST", { username, password, role });
      router.replace(r.redirectTo);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="page-title">Sign in</h1>
      <p className="muted mt-2">Choose your role, then enter the username and password from your auction admin.</p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div className="seg" role="group" aria-label="Sign in as">
          {(Object.keys(ROLE_NAME) as Role[]).map((r) => (
            <button key={r} type="button" aria-pressed={role === r} onClick={() => { setRole(r); setErr(""); }}>{ROLE_NAME[r]}</button>
          ))}
        </div>
        <div>
          <label className="field" htmlFor="lUser">Username</label>
          <input id="lUser" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div>
          <label className="field" htmlFor="lPass">Password</label>
          <div className="relative">
            <input id="lPass" type={show ? "text" : "password"} className="input pr-16" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold bg-transparent border-0" style={{ color: "var(--brand-ink)" }}
              onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
          </div>
        </div>
        <p role="alert" className="err">{err}</p>
        <button className="btn btn-primary w-full py-3" disabled={busy}>{busy ? "Signing in…" : `Sign in as ${ROLE_NAME[role].toLowerCase()}`}</button>
        <p className="text-sm muted">Forgot your password? Your auction admin can set a new one from the Users page.</p>
        <div className="text-sm muted text-center pt-3 space-y-1" style={{ borderTop: "1px solid var(--line)" }}>
          <p>New team owner? <Link href="/login?mode=join" className="font-semibold" style={{ color: "var(--brand-ink)" }}>Join an auction</Link></p>
          <p>Running your own auction? <Link href="/login?mode=new" className="font-semibold" style={{ color: "var(--brand-ink)" }}>Create a new auction</Link></p>
        </div>
      </form>
    </>
  );
}
