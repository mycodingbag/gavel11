import Link from "next/link";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const dynamic = "force-dynamic";

const FEATURES: [IconName, string, string][] = [
  ["gavel", "A bid clock everyone can see", "Set the bid time for each session. The clock restarts on every bid, and the player is stamped sold the moment it runs out."],
  ["shield", "Purses that police themselves", "Give every team 15,000 to 60,000 points. No team can overspend, and no player can go for more than a quarter of the purse."],
  ["player", "Players sorted the way you think", "Batters, bowlers, all-rounders and keepers each get their own tab, with captains and vice-captains marked."],
  ["tag", "Squads that build themselves", "Every sale drops the player into the buying team’s list in the order they were won, with points left shown alongside."],
  ["file", "Squad sheets in Excel and PDF", "Send owners and captains their full squad with each player’s price and the team’s remaining points."],
  ["lock", "Bid from your own phone", "Owners sign in on their own device, follow the clock live and bid for their team. The auctioneer can still take bids from the floor."],
];
const STEPS = [
  ["Set the stage", "Name the auction, pick the purse and bid time, and add teams with their logos, owners and mentors."],
  ["Fill the pool", "Add players one by one or paste a whole list, sorted into batters, bowlers, all-rounders and keepers."],
  ["Bring down the gavel", "Put each player on the block, take bids from the teams, and let the clock call the sale."],
];
const ROLES: [string, string, string[]][] = [
  ["admin", "Admin", ["Sets up teams, players, purses and bid rules", "Creates sign-ins for auctioneers and team owners", "Opens squad access to owners between rounds"]],
  ["auctioneer", "Auctioneer", ["Brings players up and takes bids from the floor", "Sets the bid time for every session", "Reviews how each sale was won"]],
  ["owner", "Team owner", ["Follows the bidding live and bids for their team", "Sees their squad and points left once access is open", "Downloads the squad as Excel or PDF"]],
];

export default async function Landing() {
  const user = await getCurrentUser();
  const cta = user ? { href: homeFor(user.role), label: "Open your auction" } : { href: "/login", label: "Sign in to your auction" };

  return (
    <>
      <header className="sticky top-0 z-20" style={{ background: "var(--surface)", borderBottom: "1px solid var(--line)" }}>
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-3 flex items-center gap-4">
          <span className="cond font-extrabold text-[28px] leading-none" style={{ color: "var(--brand-ink)" }}>
            Gavel<span style={{ color: "var(--accent)" }}>XI</span>
          </span>
          <nav className="hidden md:flex gap-6 ml-8 text-sm font-semibold muted" aria-label="Page sections">
            <a href="#features" className="hover:text-[color:var(--ink)]">Features</a>
            <a href="#how" className="hover:text-[color:var(--ink)]">How it works</a>
            <a href="#roles" className="hover:text-[color:var(--ink)]">Who it’s for</a>
          </nav>
          <span className="flex-1" />
          <ThemeToggle />
          <Link href={cta.href} className="btn btn-primary">{user ? "Open app" : "Sign in"}</Link>
        </div>
      </header>

      <section className="band">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-20 grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-center">
          <div>
            <h1 className="hero-title">Run your player auction like match day.</h1>
            <p className="mt-6 text-lg text-white/85 max-w-[34em] leading-relaxed">
              Put players under the hammer with a live bid clock, keep every team’s purse in check, and hand owners their squad sheets the moment bidding ends.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={cta.href} className="btn btn-accent px-5 py-3 text-base">{cta.label}</Link>
              <a href="#how" className="btn btn-ghost-light px-5 py-3 text-base">See how it works</a>
            </div>
          </div>
          <div className="lot" aria-hidden="true">
            <div className="band px-6 py-5">
              <div className="flex items-center gap-2"><span className="chip" data-cat="All-rounder">All-rounder</span><span className="text-white/75 text-sm ml-auto">Base price 900</span></div>
              <div className="stage-name mt-2" style={{ fontSize: 46 }}>Harsh Vora</div>
            </div>
            <div className="p-6 relative">
              <div className="stamp sold" style={{ fontSize: 56 }}>Sold out</div>
              <div className="flex items-center gap-5">
                <div className="flex-1 min-w-0">
                  <div className="muted text-sm font-semibold">Final price</div>
                  <div className="bid-big" style={{ fontSize: 78 }}>3,200</div>
                  <div className="flex items-center gap-2 mt-2"><span className="crest" style={{ width: 30, height: 30, fontSize: 15 }}>🦅</span><span className="font-semibold">Highland Hawks</span></div>
                </div>
                <div className="clock-ring" style={{ width: 116, height: 116 }}>
                  <svg viewBox="0 0 140 140"><circle className="track" cx="70" cy="70" r="62" /></svg>
                  <div className="center"><div><div className="secs" style={{ fontSize: 40 }}>0</div><div className="muted text-xs font-semibold">seconds</div></div></div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-6 text-sm">
                {[["⚡", "Chargers", "9,400"], ["🦅", "Hawks", "11,800"], ["🐘", "Rhinos", "12,600"]].map(([i, n, v]) => (
                  <div key={n} className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                    <div className="font-semibold">{i} {n}</div><div className="muted text-xs mt-0.5">{v} left</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-24 scroll-mt-16">
        <h2 className="page-title text-4xl md:text-5xl max-w-[15em]">Everything the auction table needs, and nothing it doesn’t.</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-12 mt-14">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title}>
              <div className="feat-icon"><Icon name={icon} size={22} /></div>
              <h3 className="font-bold text-lg mt-4">{title}</h3>
              <p className="muted mt-2 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="scroll-mt-16" style={{ background: "var(--surface)", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-24">
          <h2 className="page-title text-4xl md:text-5xl">From empty sheet to full squads in three steps</h2>
          <ol className="grid md:grid-cols-3 gap-10 mt-14">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-4 pt-5" style={{ borderColor: "var(--navy)" }}>
                <div className="step-num">{i + 1}</div>
                <h3 className="font-bold text-xl mt-3">{title}</h3>
                <p className="muted mt-2 leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="roles" className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 md:py-24 scroll-mt-16">
        <h2 className="page-title text-4xl md:text-5xl">One auction, three ways in</h2>
        <p className="muted mt-3 max-w-[40em]">Everyone signs in with their own username and password, and only sees what their role needs.</p>
        <div className="grid md:grid-cols-3 gap-5 mt-10">
          {ROLES.map(([key, label, items], i) => (
            <div key={key} className="card p-6" style={i === 0 ? { borderColor: "var(--navy)", borderWidth: 2 } : undefined}>
              <h3 className="cond font-bold text-3xl leading-none">{label}</h3>
              <ul className="mt-5 space-y-3">
                {items.map((x) => (
                  <li key={x} className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--accent)" }} /><span>{x}</span></li>
                ))}
              </ul>
              <Link href={`/login?role=${key}`} className="btn mt-6">Sign in as {label.toLowerCase()}</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="band">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 flex flex-wrap items-center gap-6">
          <h2 className="cond font-extrabold text-4xl md:text-5xl leading-none flex-1 min-w-[260px]">Auction day starts here.</h2>
          <Link href={cta.href} className="btn btn-accent px-6 py-3 text-base">{user ? "Open app" : "Sign in"}</Link>
        </div>
      </section>
      <footer className="max-w-[1200px] mx-auto px-5 md:px-8 py-8 text-sm muted">
        <b style={{ color: "var(--ink)" }}>GavelXI</b>, a cricket auction manager
      </footer>
    </>
  );
}
