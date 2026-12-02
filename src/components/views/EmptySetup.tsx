"use client";
import Link from "next/link";
import { useApp } from "@/components/app/AppProvider";
import { useLoadSample } from "./useLoadSample";

export function EmptySetup() {
  const { state } = useApp();
  const loadSample = useLoadSample();
  const admin = state.me.role === "admin";
  return (
    <div className="empty max-w-2xl mx-auto mt-6">
      <div className="page-title text-4xl">Set up your auction</div>
      <p className="muted mt-2 max-w-md mx-auto">Add your teams and the players going under the hammer, set each team’s purse, then start bidding.</p>
      {admin ? (
        <div className="flex flex-wrap gap-2 justify-center mt-6">
          <Link className="btn btn-primary" href="/teams">Add teams</Link>
          <Link className="btn" href="/players">Add players</Link>
          <button className="btn" onClick={loadSample.start}>Load a sample auction</button>
        </div>
      ) : <p className="mt-5 text-sm muted">The auction admin hasn’t added teams and players yet.</p>}
    </div>
  );
}
