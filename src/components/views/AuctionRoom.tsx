"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { fmtTime, pts } from "@/lib/format";
import { CATEGORIES, type AppState, type Category } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Avatar, CatChip, Crest, LeadChip } from "@/components/ui/bits";
import { EmptySetup } from "./EmptySetup";

const R = 62;
const C = 2 * Math.PI * R;

/** Countdown driven by the server’s end time, corrected for this device’s clock drift. */
function useCountdown(onZero: () => void) {
  const { state, clockOffset } = useApp();
  const { running, endsAt, remainingMs } = state.live;
  const [ms, setMs] = useState(remainingMs);
  const fired = useRef(false);
  useEffect(() => {
    fired.current = false;
    if (!running || !endsAt) { setMs(remainingMs); return; }
    const tick = () => {
      const left = Math.max(0, endsAt - (Date.now() + clockOffset));
      setMs(left);
      if (left === 0 && !fired.current) { fired.current = true; setTimeout(onZero, 250); }
    };
    tick();
    const t = setInterval(tick, 200);
    return () => clearInterval(t);
  }, [running, endsAt, remainingMs, clockOffset, onZero]);
  return ms;
}

export function AuctionRoom() {
  const { state, player, team, refresh, toast, setState, confirm } = useApp();
  const { live, settings, me } = state;
  const runner = me.role === "admin" || me.role === "auctioneer";
  const [cat, setCat] = useState<"All" | Category>("All");
  const [sessionTime, setSessionTime] = useState(String(live.durationSeconds));
  const [custom, setCustom] = useState({ teamId: me.teamId ?? state.teams[0]?.id ?? "", amount: "" });
  const [busy, setBusy] = useState(false);
  const ms = useCountdown(refresh);

  useEffect(() => setSessionTime(String(live.durationSeconds)), [live.durationSeconds]);
  useEffect(() => setCustom((c) => ({ ...c, amount: "" })), [live.playerId, live.currentBid]);

  if (!state.players.length || !state.teams.length) return <EmptySetup />;

  const act = async (body: Record<string, unknown>, success?: string) => {
    setBusy(true);
    try {
      setState(await api<AppState>("/api/auction", "POST", body));
      if (success) toast(success, "ok");
    } catch (e) {
      toast((e as Error).message, "err");
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const p = player(live.playerId);
  const leader = team(live.leadingTeamId);
  const open = !!p && !live.result;
  const pool = state.players.filter((x) => (x.status === "available" || x.status === "unsold") && (cat === "All" || x.category === cat));
  const secs = Math.ceil(ms / 1000);
  const frac = live.durationSeconds ? Math.min(1, ms / (live.durationSeconds * 1000)) : 0;

  /** Same checks the server makes, so buttons explain themselves before anyone clicks. */
  const problem = (teamId: string, amount: number) => {
    const t = team(teamId);
    if (!open || !t) return "Bidding is closed.";
    if (live.leadingTeamId === teamId) return "Holds the highest bid";
    if (amount > settings.maxBid) return `Over the ${pts(settings.maxBid)} cap`;
    if (amount > t.remaining) return `Only ${pts(t.remaining)} left`;
    return null;
  };
  const canBidFor = (teamId: string) => runner || me.teamId === teamId;

  const pick = async (id: string) => {
    if (open && live.bids.length && id !== live.playerId &&
        !(await confirm({ message: <>Bidding on <b>{p?.name}</b> is still open. Switching players discards its bids.</>, action: "Switch player" }))) return;
    act({ action: "block", playerId: id });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)_300px]">
      {/* queue */}
      <section className="card p-4 lg:sticky lg:top-24 self-start order-3 lg:order-1">
        <div className="flex items-center justify-between mb-3">
          <h2 className="panel-title">Up next</h2>
          {runner && <button className="btn btn-sm" disabled={busy} onClick={() => act({ action: "random", category: cat })}>Random pick</button>}
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(["All", ...CATEGORIES] as const).map((c) => (
            <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
          {pool.length ? pool.map((x) => (
            <button key={x.id} className="queue-item" aria-current={live.playerId === x.id} disabled={!runner || busy} onClick={() => pick(x.id)}>
              <Avatar name={x.name} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{x.name} <LeadChip lead={x.leadership} /></span>
                <span className="block text-xs muted">{x.category} · base {pts(x.basePrice)}{x.status === "unsold" ? " · unsold earlier" : ""}</span>
              </span>
            </button>
          )) : <p className="muted text-sm p-2">No players left in this list.</p>}
        </div>
      </section>

      {/* stage */}
      <div className="min-w-0 order-1 lg:order-2">
        {!p ? (
          <section className="card p-8 grid place-items-center text-center min-h-[420px]">
            <div>
              <div className="page-title text-4xl">The block is empty</div>
              <p className="muted mt-2">{runner ? "Pick a player from the list to open bidding." : "Waiting for the auctioneer to bring the next player up."}</p>
              {runner && <button className="btn btn-primary mt-5" disabled={busy} onClick={() => act({ action: "random", category: cat })}>Random pick</button>}
            </div>
          </section>
        ) : (
          <section className="card overflow-hidden relative">
            <div className="band p-6 md:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <CatChip cat={p.category} />
                {p.leadership && <span className="chip" style={{ background: "#fff", color: "#0d2b5e" }}>{p.leadership}</span>}
                <span className="text-white/75 text-sm ml-auto">Base price {pts(p.basePrice)}</span>
              </div>
              <h1 className="stage-name mt-3">{p.name}</h1>
            </div>
            <div className="p-6 md:p-7 relative">
              {live.result === "sold" && <div className="stamp sold" role="status">Sold out</div>}
              {live.result === "unsold" && <div className="stamp unsold" role="status">Unsold</div>}
              <div className="flex flex-col sm:flex-row gap-6 sm:items-center">
                <div className="flex-1 min-w-0">
                  <div className="muted text-sm font-semibold">{live.result === "sold" ? "Final price" : "Current bid"}</div>
                  <div className="bid-big">{live.leadingTeamId ? pts(live.currentBid) : "–"}</div>
                  <div className="mt-3 flex items-center gap-3 min-h-[40px]">
                    {leader ? (
                      <>
                        <Crest team={leader} size={36} />
                        <div>
                          <div className="font-semibold">{leader.name}</div>
                          <div className="muted text-xs">{live.result === "sold" ? "Won the bid" : "Leading"} · {pts(leader.remaining - (live.result === "sold" ? 0 : live.currentBid))} left after this</div>
                        </div>
                      </>
                    ) : <span className="muted">{live.result ? "No bids were placed." : `No bids yet. Opening bid ${pts(live.nextBid)}.`}</span>}
                  </div>
                </div>
                <div className={`clock-ring ${live.running && secs <= 5 ? "urgent" : ""}`} role="timer" aria-label={`${secs} seconds left to bid`}>
                  <svg viewBox="0 0 140 140"><circle className="track" cx="70" cy="70" r={R} /><circle className="prog" cx="70" cy="70" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - frac)} /></svg>
                  <div className="center"><div><div className="secs">{secs}</div><div className="muted text-xs font-semibold">{live.running ? "seconds" : open ? "paused" : "seconds"}</div></div></div>
                </div>
              </div>
              <p className="text-sm muted mt-4">
                Bid cap is {pts(settings.maxBid)} points, 25% of the {pts(settings.purse)} purse. Bid time this session: {live.durationSeconds} seconds{settings.restartOnBid ? ", restarting on every bid" : ""}.
              </p>
              {runner && (
                <div className="mt-5 pt-5 flex flex-wrap items-end gap-3" style={{ borderTop: "1px solid var(--line)" }}>
                  {live.result ? (
                    <>
                      <button className="btn btn-primary" disabled={busy} onClick={() => act({ action: "random", category: cat })}>Bring up a random player</button>
                      <span className="muted text-sm">or pick one from the list</span>
                    </>
                  ) : (
                    <>
                      <form className="flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); act({ action: "timer", seconds: Number(sessionTime) }, `Bid time set to ${sessionTime} seconds.`); }}>
                        <div>
                          <label className="field" htmlFor="sessT">Bid time this session (seconds)</label>
                          <input id="sessT" type="number" min={5} max={600} className="input w-24" value={sessionTime} onChange={(e) => setSessionTime(e.target.value)} />
                        </div>
                        <button className="btn" disabled={busy}>Set</button>
                      </form>
                      <div className="flex flex-wrap gap-2">
                        {live.running
                          ? <button className="btn" disabled={busy} onClick={() => act({ action: "pause" })}>Pause clock</button>
                          : <button className="btn btn-primary" disabled={busy} onClick={() => act({ action: "start" })}>Start clock</button>}
                        <button className="btn" disabled={busy} onClick={() => act({ action: "reset" })}>Reset clock</button>
                        <button className="btn btn-green" disabled={busy || !live.leadingTeamId} onClick={() => act({ action: "sell" })}>Sell now</button>
                        <button className="btn btn-danger" disabled={busy}
                          onClick={async () => (await confirm({ message: <>Mark <b>{p.name}</b> as unsold? Any bids on this player are cleared.</>, action: "Mark unsold" })) && act({ action: "unsold" })}>
                          Mark unsold
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* bids */}
      <section className="card p-4 self-start order-2 lg:order-3">
        <h2 className="panel-title mb-1">Team bids</h2>
        <p className="muted text-sm mb-3">{open ? <>Next bid: <b className="num" style={{ color: "var(--ink)" }}>{pts(live.nextBid)}</b></> : "Bidding opens when a player is on the block."}</p>
        <div className="space-y-2">
          {state.teams.map((t) => {
            const lead = live.leadingTeamId === t.id;
            const why = problem(t.id, live.nextBid);
            const mine = canBidFor(t.id);
            return (
              <button key={t.id} className={`bidbtn ${lead ? "leading" : ""}`} disabled={!mine || !!why || busy}
                title={open ? why ?? "Place bid" : undefined}
                onClick={() => act({ action: "bid", teamId: t.id, amount: live.nextBid })}>
                <Crest team={t} size={34} />
                <span className="min-w-0">
                  <span className="block font-semibold truncate">{t.name}{me.teamId === t.id ? " (you)" : ""}</span>
                  <span className="block text-xs muted num">{pts(t.remaining)} left · {t.squadCount} players</span>
                </span>
                {lead ? <span className="go">Leading</span> : open && mine && !why ? <span className="go">Bid {pts(live.nextBid)}</span> : null}
              </button>
            );
          })}
        </div>
        {open && (runner || me.teamId) && (
          <form className="mt-4 pt-4" style={{ borderTop: "1px solid var(--line)" }}
            onSubmit={(e) => { e.preventDefault(); act({ action: "bid", teamId: custom.teamId, amount: Number(custom.amount || live.nextBid) }); }}>
            <div className="field">Custom bid</div>
            <div className="flex gap-2">
              {runner ? (
                <select className="input text-sm" aria-label="Team" value={custom.teamId} onChange={(e) => setCustom({ ...custom, teamId: e.target.value })}>
                  {state.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              ) : <span className="input text-sm truncate" aria-hidden>{team(me.teamId)?.name}</span>}
              <input type="number" className="input w-28 text-sm" placeholder={String(live.nextBid)} aria-label="Bid points" value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} />
            </div>
            <button className="btn btn-primary w-full mt-2" disabled={busy}>Place bid</button>
          </form>
        )}
        {p && live.bids.length > 0 && (
          <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--line)" }}>
            <div className="field">Bid history</div>
            <ol className="space-y-1.5 text-sm">
              {[...live.bids].reverse().map((b, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="truncate">{team(b.teamId)?.name ?? "Removed team"} <span className="muted text-xs">{fmtTime(b.at)}</span></span>
                  <span className="num font-semibold">{pts(b.amount)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}
