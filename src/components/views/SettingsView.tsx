"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { pts } from "@/lib/format";
import { PURSE_PRESETS } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { PageHeader, Switch } from "@/components/ui/bits";
import { useLoadSample } from "./useLoadSample";

export function SettingsView() {
  const { state, run, confirm } = useApp();
  const s = state.settings;
  const [f, setF] = useState({ title: s.title, auctionHead: s.auctionHead, purse: String(s.purse), timerSeconds: String(s.timerSeconds), increment: String(s.increment), restartOnBid: s.restartOnBid });
  const loadSample = useLoadSample();
  const purse = Number(f.purse) || 0;
  const custom = !PURSE_PRESETS.includes(purse);
  const over = state.teams.filter((t) => t.spent > purse);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => api("/api/settings", "PUT", { ...f, purse, timerSeconds: Number(f.timerSeconds), increment: Number(f.increment) }), "Settings saved.");
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="Auction setup" sub="Only the admin can change these." />
      <form onSubmit={submit} className="space-y-5">
        <section className="card p-5 grid sm:grid-cols-2 gap-4">
          <div><label className="field" htmlFor="sTitle">Auction name</label><input id="sTitle" className="input" value={f.title} onChange={set("title")} /></div>
          <div><label className="field" htmlFor="sHead">Auction head</label><input id="sHead" className="input" placeholder="Who runs this auction" value={f.auctionHead} onChange={set("auctionHead")} /></div>
        </section>
        <section className="card p-5">
          <h2 className="panel-title">Points per team</h2>
          <p className="muted text-sm mt-1 mb-4">Every team gets the same purse. The most any one player can sell for is a quarter of it.</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PURSE_PRESETS.map((v) => (
              <button type="button" key={v} className="preset" aria-pressed={purse === v} onClick={() => setF({ ...f, purse: String(v) })}>
                <span className="cond font-bold text-2xl num block">{pts(v)}</span><span className="text-xs opacity-80">cap {pts(v / 4)}</span>
              </button>
            ))}
            <button type="button" className="preset" aria-pressed={custom} onClick={() => document.getElementById("sPurse")?.focus()}>
              <span className="cond font-bold text-2xl block">Custom</span><span className="text-xs opacity-80">your amount</span>
            </button>
          </div>
          <div className="mt-4 grid sm:grid-cols-2 gap-4 items-end">
            <div><label className="field" htmlFor="sPurse">Purse per team (points)</label><input id="sPurse" type="number" min={1000} step={500} className="input" value={f.purse} onChange={set("purse")} /></div>
            <p className="text-sm">Highest allowed bid: <b className="num">{pts(Math.floor(purse * 0.25))}</b> points</p>
          </div>
          {over.length > 0 && <p className="mt-3 err">{over.map((t) => t.name).join(", ")} already spent more than this purse.</p>}
        </section>
        <section className="card p-5 grid sm:grid-cols-2 gap-4">
          <div>
            <label className="field" htmlFor="sTimer">Default bid time (seconds)</label>
            <input id="sTimer" type="number" min={5} max={600} className="input" value={f.timerSeconds} onChange={set("timerSeconds")} />
            <p className="text-sm muted mt-1">The auctioneer can change it for each bidding session.</p>
          </div>
          <div><label className="field" htmlFor="sInc">Bid increment (points)</label><input id="sInc" type="number" min={1} className="input" value={f.increment} onChange={set("increment")} /></div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <Switch checked={f.restartOnBid} onChange={(v) => setF({ ...f, restartOnBid: v })} label="Restart the clock on every bid" />
            <span className="text-sm">Restart the clock on every new bid</span>
          </div>
        </section>
        <button className="btn btn-primary">Save settings</button>
      </form>
      <section className="card p-5">
        <h2 className="panel-title mb-1">Data</h2>
        <p className="muted text-sm mb-4">Auction data is stored in the server database, so every signed-in device sees the same auction.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={loadSample.start}>Load a sample auction</button>
          <button className="btn btn-danger" onClick={async () =>
            (await confirm({ message: "Return every player to the pool and clear all sales? Teams, players and settings stay.", action: "Reset results" })) &&
            run(() => api("/api/admin/reset", "POST", { scope: "results" }), "Results reset.")}>Reset auction results</button>
          <button className="btn btn-danger" onClick={async () =>
            (await confirm({ message: "Delete all teams, players, bids and activity? Sign-in accounts are kept, and owners are unlinked from their teams. This can’t be undone.", action: "Delete everything" })) &&
            run(() => api("/api/admin/reset", "POST", { scope: "everything" }), "Auction data deleted.")}>Delete everything</button>
        </div>
      </section>
    </div>
  );
}
