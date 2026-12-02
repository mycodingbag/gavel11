"use client";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { ROLE_NAME, type Role } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { useApp } from "@/components/app/AppProvider";

interface Login { role: Role; name: string; username: string; password: string; team: string | null }

/** “Load a sample auction”: confirms, loads, then shows the practice sign-ins. */
export function useLoadSample() {
  const { state, run, confirm, setOverlay } = useApp();
  const router = useRouter();
  const close = () => setOverlay(null);
  const start = async () => {
    if ((state.teams.length || state.players.length) &&
        !(await confirm({ message: "Replace your current teams, players and results with the sample auction?", action: "Load sample", danger: false }))) return;
    const r = await run(() => api<{ logins: Login[] }>("/api/admin/sample", "POST"), "Sample auction loaded.");
    if (!r) return;
    router.push("/dashboard");
    setOverlay(
      <Modal title="Sample sign-ins" onClose={close}>
        <p className="text-sm muted mb-4">These accounts were added so you can try each role, for example on a second phone. Change or delete them on the Users page before a real auction.</p>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Role</th><th>Name</th><th>Username</th><th>Password</th></tr></thead>
            <tbody>{r.logins.map((l) => (
              <tr key={l.username}><td>{ROLE_NAME[l.role]}</td><td>{l.name}{l.team && <div className="muted text-xs">{l.team}</div>}</td>
                <td className="font-semibold">{l.username}</td><td className="font-semibold">{l.password}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="flex justify-end mt-5"><button className="btn btn-primary" onClick={close}>Got it</button></div>
      </Modal>,
    );
  };
  return { start };
}
