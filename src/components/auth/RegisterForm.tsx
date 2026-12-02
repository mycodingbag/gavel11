"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function RegisterForm() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", username: "", password: "", password2: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password !== f.password2) return setErr("The two passwords don’t match.");
    setBusy(true);
    try {
      const r = await api<{ redirectTo: string }>("/api/auth/register", "POST", { name: f.name, username: f.username, password: f.password });
      router.replace(r.redirectTo);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="page-title">Create the admin account</h1>
      <p className="muted mt-2">No accounts exist yet. The admin sets up the auction and creates sign-ins for auctioneers and team owners.</p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div><label className="field" htmlFor="rName">Your name</label><input id="rName" className="input" autoComplete="name" autoFocus value={f.name} onChange={set("name")} /></div>
        <div><label className="field" htmlFor="rUser">Username</label><input id="rUser" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="e.g. admin" value={f.username} onChange={set("username")} /></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="rPass">Password</label><input id="rPass" type="password" className="input" autoComplete="new-password" value={f.password} onChange={set("password")} /></div>
          <div><label className="field" htmlFor="rPass2">Repeat password</label><input id="rPass2" type="password" className="input" autoComplete="new-password" value={f.password2} onChange={set("password2")} /></div>
        </div>
        <p className="text-sm muted">Usernames use 3 to 30 lowercase letters, numbers, dots, dashes or underscores. Passwords need at least 6 characters.</p>
        <p role="alert" className="err">{err}</p>
        <button className="btn btn-primary w-full py-3" disabled={busy}>Create admin account</button>
      </form>
    </>
  );
}
