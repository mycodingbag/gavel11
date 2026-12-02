# GavelXI – Cricket Auction Manager

A Next.js app for running cricket player auctions: live bid clock, team purses with a 25% price cap,
role-based sign-in for admins, auctioneers and team owners, and squad sheets in Excel and PDF.
Data lives in a SQLite database on the server, so everyone can use their own phone or laptop.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, self-hosted Barlow fonts |
| Database | SQLite via `better-sqlite3` + Drizzle ORM (SQL migrations in `drizzle/`) |
| Auth | Username + password (bcrypt), server-side sessions in an httpOnly cookie |
| Validation | Zod on every API route |
| Exports | ExcelJS and jsPDF, loaded only when someone downloads |

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env        # optional: change where the database file lives
npm run dev                 # http://localhost:3000
```

On the first visit, **Sign in** asks you to create the admin account. From there, **Setup → Load a sample
auction** creates 4 teams, 20 players and practice sign-ins so you can try every role.

Or seed from the command line (also creates `admin` / `admin123` if no admin exists):

```bash
npm run db:seed
```

### Production

```bash
npm run build
npm start                   # serves on port 3000
```

To let owners join from their phones at the venue, run it on a laptop on the same Wi-Fi and open
`http://<laptop-ip>:3000` on each phone, or host it on a server (see Deployment).

## Folder structure

```
gavelxi/
├── drizzle/                  SQL migrations (applied automatically on start)
├── scripts/
│   ├── migrate.ts            npm run db:migrate
│   └── seed.ts               npm run db:seed
├── data/                     SQLite file lives here (git-ignored)
└── src/
    ├── app/
    │   ├── page.tsx          Landing page
    │   ├── login/            Sign-in and first-admin screens
    │   ├── (app)/            Signed-in area; layout.tsx guards every page
    │   │   ├── dashboard/  auction/  players/  teams/  my-team/
    │   │   └── sold/  people/  settings/  users/
    │   └── api/              REST route handlers
    │       ├── auth/         login, logout, register, password
    │       ├── state/        one polled snapshot of everything a role may see
    │       ├── auction/      block, bid, start, pause, reset, timer, sell, unsold
    │       ├── teams/  players/  users/  settings/
    │       └── admin/        sample data, reset
    ├── components/
    │   ├── app/              AppProvider (state, polling, toasts), Shell (nav), account
    │   ├── auth/             Login and register forms
    │   ├── teams/            Squad list and modal
    │   ├── views/            One component per screen
    │   └── ui/               Modal, icons, chips, crest, switch
    ├── db/
    │   ├── schema.ts         Tables (Drizzle)
    │   └── index.ts          Connection + auto-migrate
    └── lib/
        ├── auction.ts        Bidding rules and the live clock (server)
        ├── auth.ts           Sessions, role guards, login throttle (server)
        ├── state.ts          Builds the per-role snapshot (server)
        ├── player-rules.ts   Direct signing and captain rules (server)
        ├── validators.ts     Zod schemas
        ├── types.ts          Shapes shared by server and browser
        ├── export.ts         Excel/PDF squad sheets (browser)
        └── client.ts  format.ts  http.ts  sample.ts
```

## Database

| Table | What it holds |
| --- | --- |
| `users` | Accounts: name, username, role (`admin`, `auctioneer`, `owner`), linked team, bcrypt hash, active flag |
| `sessions` | Sign-in sessions; the id is a SHA-256 of the cookie token, expires after 7 days |
| `settings` | One row: auction name, head, purse, default bid time, increment, restart-on-bid |
| `teams` | Name, short code, owner, mentor, icon, logo (small PNG), owner squad access |
| `players` | Name, category, captain/vice-captain, base price, status, team, sold price and time |
| `bids` | Every bid (player, team, amount, who placed it, when); kept as the sale's history |
| `live_auction` | One row: player on the block, clock (`ends_at`, remaining, duration), current bid, result |
| `activity` | Audit trail shown on the dashboard |

After changing `src/db/schema.ts`, run `npm run db:generate` to create a new migration.
`npm run db:studio` opens Drizzle Studio to browse the data.

## How the live auction works

- The server owns the clock. `live_auction.ends_at` is the moment bidding closes; each device
  corrects for its own clock drift using the server time sent with every response.
- Screens poll `/api/state` every second in the auction room (every 3 seconds elsewhere).
  Whenever anyone reads the state after `ends_at`, the server closes the sale in a transaction,
  so no background worker is needed.
- Bids are validated inside a single transaction: higher than the current bid, not above the
  25% cap, within the team's remaining points, and not the team already leading. If two teams
  bid the same amount at once, the second gets a clear "must be higher" message.
- Team owners can bid only for their own team. The auctioneer and admin can bid for any team
  (for bids called from the floor) and set the bid time per session.

## Roles

| | Admin | Auctioneer | Team owner |
| --- | :-: | :-: | :-: |
| Set up teams, players, purse, rules | ✓ | | |
| Create and manage sign-ins | ✓ | | |
| Open squad access for owners | ✓ | | |
| Run the auction room, set bid time | ✓ | ✓ | |
| Bid | any team | any team | own team |
| See sale details (bid history) | ✓ | ✓ | |
| See own squad and download it | | | once access is open |
| Download any team's squad | ✓ | ✓ | |

## Deployment

SQLite needs a persistent disk, so host it somewhere with one: a VPS, Railway, Render or Fly.io with a
volume mounted at `data/` (or set `DATABASE_PATH`). Run `npm run build && npm start` behind HTTPS.

Serverless hosts like Vercel don't keep files between requests. To deploy there, switch Drizzle to a
hosted database such as Turso (libSQL, nearly no code changes) or Postgres (Neon or Supabase).

## Security notes

- Passwords are hashed with bcrypt; session tokens are random and stored only as hashes.
- Cookies are httpOnly and SameSite=Lax, and `Secure` in production.
- Every API route checks the signed-in user's role on the server.
- Five wrong passwords lock that username for 30 seconds (kept in memory, so it resets on restart).
- Switching an account off or changing its password signs it out on every device.
