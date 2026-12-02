"use client";
import { CATEGORIES } from "@/lib/types";
import { useApp } from "@/components/app/AppProvider";
import { Avatar, CatChip, Crest, LeadChip, PageHeader } from "@/components/ui/bits";

export function PeopleView() {
  const { state, team } = useApp();
  const admin = state.me.role === "admin";
  const Col = ({ title, children, empty }: { title: string; children: React.ReactNode[]; empty: string }) => (
    <section className="card p-5"><h2 className="panel-title mb-3">{title}</h2>
      {children.length ? <ul className="space-y-2.5">{children}</ul> : <p className="muted text-sm">{empty}</p>}</section>
  );
  return (
    <div className="space-y-5">
      <PageHeader title="People in this auction" sub={state.settings.title} />
      <div className="grid md:grid-cols-3 gap-5">
        <Col title="Auction head" empty={admin ? "Set the auction head in Setup." : "Not set yet."}>
          {state.settings.auctionHead ? [<li key="h" className="flex items-center gap-3"><Avatar name={state.settings.auctionHead} /><span className="font-semibold">{state.settings.auctionHead}</span></li>] : []}
        </Col>
        <Col title="Team owners" empty="Add owners when editing a team.">
          {state.teams.filter((t) => t.ownerName).map((t) => <li key={t.id} className="flex items-center gap-3"><Crest team={t} size={32} /><span><span className="block font-semibold">{t.ownerName}</span><span className="muted text-xs">{t.name}</span></span></li>)}
        </Col>
        <Col title="Mentors" empty="Add mentors when editing a team.">
          {state.teams.filter((t) => t.mentorName).map((t) => <li key={t.id} className="flex items-center gap-3"><Crest team={t} size={32} /><span><span className="block font-semibold">{t.mentorName}</span><span className="muted text-xs">{t.name}</span></span></li>)}
        </Col>
      </div>
      <h2 className="panel-title pt-2">Players by category</h2>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {CATEGORIES.map((c) => {
          const ps = state.players.filter((p) => p.category === c);
          return (
            <section key={c} className="card p-5">
              <div className="flex items-center justify-between mb-3"><CatChip cat={c} /><span className="muted text-sm num">{ps.length}</span></div>
              {ps.length ? <ul className="space-y-2">{ps.map((p) => {
                const t = team(p.teamId);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate"><span className="font-semibold">{p.name}</span> <LeadChip lead={p.leadership} /></span>
                    <span className="muted text-xs whitespace-nowrap">{p.status === "sold" ? t?.shortCode || t?.name : p.status === "unsold" ? "Unsold" : "Available"}</span>
                  </li>
                );
              })}</ul> : <p className="muted text-sm">None yet.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
