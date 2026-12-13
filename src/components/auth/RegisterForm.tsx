"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

/**
 * admin: creates a brand-new, separate auction with you as its admin.
 * owner: joins an existing auction with its join code; the account waits for that admin's approval.
 */
export function RegisterForm({ kind, firstRun = false, initialCode = "" }: { kind: "admin" | "owner"; firstRun?: boolean; initialCode?: string }) {
  const router = useRouter();
  const [f, setF] = useState({ auctionTitle: "", joinCode: initialCode, name: "", username: "", password: "", password2: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const owner = kind === "owner";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (f.password !== f.password2) return setErr("The two passwords don’t match.");
    setBusy(true);
    try {
      const common = { name: f.name, username: f.username, password: f.password };
      const payload = owner ? { kind, ...common, joinCode: f.joinCode } : { kind, ...common, auctionTitle: f.auctionTitle };
      const r = await api<{ redirectTo?: string; pending?: boolean }>("/api/auth/register", "POST", payload);
      if (r.redirectTo) {
        router.replace(r.redirectTo);
        router.refresh();
      } else {
        setDone(true);
      }
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <h1 className="page-title">Account created</h1>
        <p className="muted mt-2">
          Your team-owner account <b>{f.username.trim().toLowerCase()}</b> is waiting for approval. Once the auction admin turns it on and
          assigns your team, sign in as <b>Team owner</b>.
        </p>
        <Link href="/login?role=owner" className="btn btn-primary w-full py-3 mt-6">Back to sign in</Link>
      </>
    );
  }

  const linkStyle = { color: "var(--brand-ink)" };
  return (
    <>
      <h1 className="page-title">{owner ? "Join an auction as team owner" : "Create a new auction"}</h1>
      <p className="muted mt-2">
        {owner
          ? "Enter the join code from your auction admin. The admin approves new accounts and assigns each owner their team."
          : firstRun
            ? "No accounts exist yet. Create your auction and its admin account; you then add teams, players, and sign-ins for auctioneers and team owners."
            : "This starts a separate auction with its own teams, players and users. Nothing is shared with other auctions."}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {owner ? (
          <div><label className="field" htmlFor="rCode">Auction join code</label><input id="rCode" className="input uppercase tracking-widest" autoCapitalize="characters" spellCheck={false} autoFocus={!initialCode} placeholder="e.g. K7P2QX" value={f.joinCode} onChange={set("joinCode")} /></div>
        ) : (
          <div><label className="field" htmlFor="rTitle">Auction name</label><input id="rTitle" className="input" autoFocus placeholder="e.g. Weekend Premier League 2026" value={f.auctionTitle} onChange={set("auctionTitle")} /></div>
        )}
        <div><label className="field" htmlFor="rName">Your name</label><input id="rName" className="input" autoComplete="name" autoFocus={owner && !!initialCode} value={f.name} onChange={set("name")} /></div>
        <div><label className="field" htmlFor="rUser">Username</label><input id="rUser" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={owner ? "e.g. rohan.patil" : "e.g. admin.wpl"} value={f.username} onChange={set("username")} /></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="rPass">Password</label><input id="rPass" type="password" className="input" autoComplete="new-password" value={f.password} onChange={set("password")} /></div>
          <div><label className="field" htmlFor="rPass2">Repeat password</label><input id="rPass2" type="password" className="input" autoComplete="new-password" value={f.password2} onChange={set("password2")} /></div>
        </div>
        <p className="text-sm muted">Usernames are unique across all auctions and use 3 to 30 lowercase letters, numbers, dots, dashes or underscores. Passwords need at least 6 characters.</p>
        <p role="alert" className="err">{err}</p>
        <button className="btn btn-primary w-full py-3" disabled={busy}>{busy ? "Creating…" : owner ? "Create account" : "Create auction"}</button>
        {!firstRun && <p className="text-sm muted text-center">Already have an account? <Link href="/login" className="font-semibold" style={linkStyle}>Sign in</Link></p>}
      </form>
    </>
  );
}
