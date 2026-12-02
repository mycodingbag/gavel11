"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import type { AppState, Player, Team } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";

type ToastKind = "" | "ok" | "err";
interface ConfirmOpts { message: React.ReactNode; action: string; danger?: boolean }

interface Ctx {
  state: AppState;
  /** Server clock minus local clock, so every device shows the same countdown. */
  clockOffset: number;
  refresh: () => Promise<void>;
  /** Runs a request, toasts its error or success message, then refreshes state. */
  run: <T>(p: () => Promise<T>, success?: string) => Promise<T | undefined>;
  toast: (msg: string, kind?: ToastKind) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  team: (id: string | null | undefined) => Team | undefined;
  player: (id: string | null | undefined) => Player | undefined;
  squad: (teamId: string) => Player[];
  setState: (s: AppState) => void;
  /** Shows a dialog that outlives the page that opened it. */
  setOverlay: (node: React.ReactNode) => void;
}

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside AppProvider");
  return c;
};

export function AppProvider({ initial, children }: { initial: AppState; children: React.ReactNode }) {
  const [state, setRaw] = useState(initial);
  const [clockOffset, setOffset] = useState(initial.serverNow - Date.now());
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);
  const [confirmBox, setConfirm] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const busy = useRef(false);
  const [overlay, setOverlay] = useState<React.ReactNode>(null);

  const setState = useCallback((s: AppState) => {
    setRaw(s);
    setOffset(s.serverNow - Date.now());
  }, []);

  const toast = useCallback((msg: string, kind: ToastKind = "") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setState(await api<AppState>("/api/state"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace("/login");
    }
  }, [router, setState]);

  const run = useCallback(async <T,>(p: () => Promise<T>, success?: string) => {
    try {
      const r = await p();
      if (success) toast(success, "ok");
      await refresh();
      return r;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong.", "err");
      if (e instanceof ApiError && e.status === 401) router.replace("/login");
      return undefined;
    }
  }, [refresh, router, toast]);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirm({ ...o, resolve })), []);

  // Poll faster in the auction room so every device sees bids within a second.
  useEffect(() => {
    const ms = pathname?.startsWith("/auction") ? 1000 : 3000;
    const tick = async () => {
      if (document.hidden || busy.current) return;
      busy.current = true;
      await refresh();
      busy.current = false;
    };
    const t = setInterval(tick, ms);
    const onVis = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [pathname, refresh]);

  const value = useMemo<Ctx>(() => ({
    state, clockOffset, refresh, run, toast, confirm, setState, setOverlay,
    team: (id) => state.teams.find((t) => t.id === id),
    player: (id) => state.players.find((p) => p.id === id),
    squad: (teamId) =>
      state.players.filter((p) => p.status === "sold" && p.teamId === teamId).sort((a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? "")),
  }), [state, clockOffset, refresh, run, toast, confirm, setState]);

  const closeConfirm = (v: boolean) => { confirmBox?.resolve(v); setConfirm(null); };

  return (
    <AppCtx.Provider value={value}>
      {children}
      {overlay}
      {confirmBox && (
        <Modal title="Please confirm" onClose={() => closeConfirm(false)}>
          <p className="text-[15px] leading-relaxed">{confirmBox.message}</p>
          <div className="flex justify-end gap-2 mt-6">
            <button className="btn" onClick={() => closeConfirm(false)}>Cancel</button>
            <button className={`btn ${confirmBox.danger === false ? "btn-primary" : "btn-danger"}`} data-autofocus onClick={() => closeConfirm(true)}>
              {confirmBox.action}
            </button>
          </div>
        </Modal>
      )}
      <div aria-live="polite" className="fixed right-4 z-[60] flex flex-col gap-2 max-w-[min(380px,calc(100%-32px))] bottom-[calc(env(safe-area-inset-bottom)+84px)] lg:bottom-[calc(env(safe-area-inset-bottom)+16px)]">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}
      </div>
    </AppCtx.Provider>
  );
}
