import type { Leadership, Player, Team } from "@/lib/types";
import { initials } from "@/lib/format";

export function Crest({ team, size = 40 }: { team?: Pick<Team, "icon" | "logoUrl"> | null; size?: number }) {
  if (team?.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={team.logoUrl} alt="" className="crest-img" width={size} height={size} style={{ width: size, height: size }} />;
  }
  return (
    <span className="crest" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }}>
      {team?.icon ?? "?"}
    </span>
  );
}

export const CatChip = ({ cat }: { cat: string }) => <span className="chip" data-cat={cat}>{cat}</span>;

export function LeadChip({ lead }: { lead: Leadership | null }) {
  if (!lead) return null;
  return <span className="chip chip-lead" title={lead}>{lead === "Captain" ? "C" : "VC"}<span className="sr-only"> {lead}</span></span>;
}

export function StatusChip({ p, onBlock }: { p: Player; onBlock: boolean }) {
  if (onBlock) return <span className="chip chip-block">On the block</span>;
  if (p.status === "sold") return <span className="chip chip-sold">Sold out</span>;
  if (p.status === "unsold") return <span className="chip chip-unsold">Unsold</span>;
  return <span className="chip">Available</span>;
}

export const Avatar = ({ name, size = 36 }: { name: string; size?: number }) => (
  <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>{initials(name)}</span>
);

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" className="switch" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} />;
}

export function PageHeader({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex-1 min-w-[200px]">
        <h1 className="page-title">{title}</h1>
        {sub && <p className="muted mt-1">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
