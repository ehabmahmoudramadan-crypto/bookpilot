# BookPilot

A bookings and appointments system for service businesses: a bookable calendar, services with real durations and prices, staff and their availability, customer records, bookings with rescheduling and cancellation, deposits and no-show handling, a public booking page a customer can use without an account, and reports on utilisation and revenue.

**Live app:** https://ehabmahmoudramadan-crypto.github.io/bookpilot/
**Public booking page:** https://ehabmahmoudramadan-crypto.github.io/bookpilot/book/?b=glow-studio
**Pricing:** https://ehabmahmoudramadan-crypto.github.io/bookpilot/pricing/
**Pilot:** https://ehabmahmoudramadan-crypto.github.io/bookpilot/pilot/

It runs on a real backend: Supabase Postgres with Auth and row-level security. There is no mock data path in the app — every list, form, chart and booking reads and writes real rows.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, static export) |
| Language | TypeScript |
| Styling | Tailwind CSS 3.4, design tokens in `:root` — the "Calm & Trustworthy" palette: canvas `#F7FAF9`, surface `#FFFFFF`, deep green `#164E45`, primary `#0F9D83`, mint `#BFE9DC`, accent `#E8B66B` |
| Type | Inter for text, DM Sans for headings, IBM Plex Sans Arabic for Arabic |
| Components | shadcn-style Radix primitives in `components/ui` |
| Motion | Framer Motion 11 |
| Charts | Recharts 2.13 |
| Backend | Supabase (Postgres, Auth, RLS), `@supabase/supabase-js` |
| Hosting | GitHub Pages, built by the workflow in `.github/workflows/deploy.yml` |

## Pages

`/calendar` week and day calendar, free hours and booked appointments, drag-to-reschedule, countdown to the next appointment · `/appointments` list with search, filters and CSV export · `/customers` records with history and notes · `/services` · `/staff` roster, weekly hours, time off · `/branches` locations and who works there · `/payments` deposits, balances, no-show fees and refunds · `/notifications` what needs a decision today · `/analytics` utilisation, revenue, outcomes, peak hours · `/settings` business, booking policy, public page, team roles · `/book/?b=<slug>` the public booking page · `/login`, `/onboarding` sign-in and first-run setup · `/pricing`, `/pilot` the public pages.

## Accounts

| Purpose | Email | Password |
| --- | --- | --- |
| Owner — Glow Studio (demo) | `demo@bookpilot.app` | `BookPilot2026!` |
| Manager — Glow Studio | `omar@bookpilot.app` | `BookPilot2026!` |
| Staff — Glow Studio (read + bookings, no settings) | `yara@bookpilot.app` | `BookPilot2026!` |
| Owner — Northside Barbers (second tenant, for isolation tests) | `rival@bookpilot.app` | `BookPilot2026!` |

## Database

SQL lives in `sql/`, run in order in the Supabase SQL editor on a fresh project:

- `01_schema.sql` — ten `bp_` tables, tenant helper functions, row-level security, the `bp_create_business` signup function and the four public booking functions.
- `02_seed.sql` — Glow Studio (4 staff, 6 services, 18 customers, ~400 bookings of history and two weeks ahead), Northside Barbers (second tenant), and the four demo accounts.
- `03_branches.sql` — the branch table, staff and booking branch links, policies, and the two seeded locations.

A `source-<date>.zip` pushed to the repository root is unpacked into the tree by the `import-source` workflow; `deploy-pages` builds the site in CI (`npm ci && npm run build`) and publishes `out/` to GitHub Pages, so there is no checked-in build artifact to go stale.

### Tables

`bp_businesses`, `bp_branches`, `bp_staff`, `bp_services`, `bp_service_staff`, `bp_availability`, `bp_time_off`, `bp_customers`, `bp_bookings`, `bp_payments`, `bp_activity`.

### Tenant isolation

Every business table carries `business_id`. Policies require `business_id = bp_current_business()`, which resolves from the signed-in `bp_staff` row, so a hand-crafted API call from another tenant returns zero rows. Roles:

| Role | Can do |
| --- | --- |
| owner | everything, including staff and business settings |
| manager | services, staff hours, business settings; not adding staff |
| staff | calendar, bookings, customers, own hours; not settings or services |

Two extra guards live in the database, not the UI: an exclusion constraint (`bp_bookings_no_overlap`) makes double-booking a staff member impossible even under a race, and every public booking is validated against the business, service and staff-service link inside a `security definer` function.

### Public booking page

Anonymous visitors never touch a table. They call four functions granted to `anon`:

- `bp_public_business(slug)` — the public profile of one business
- `bp_public_catalog(slug)` — its services and staff, with which staff deliver what
- `bp_public_slots(slug, service, staff, from, days)` — open start times, computed from weekly hours, service duration, existing bookings and time off
- `bp_public_book(...)` — creates or reuses the customer, then the booking, and returns the reference

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in the two public Supabase values
npm run dev                  # http://localhost:3000
```

| Variable | What it is |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (anon) key — public by design, RLS enforces access |
| `NEXT_PUBLIC_BASE_PATH` | `/bookpilot` on GitHub Pages, empty for a root domain |
| `NEXT_PUBLIC_DEMO_EMAIL` | Fills the "Explore the live demo" button |
| `NEXT_PUBLIC_DEMO_PASSWORD` | Pairs with the line above |

Never put the service-role key in this app.

## Build and deploy

```bash
NEXT_PUBLIC_BASE_PATH=/bookpilot \
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key> \
NEXT_PUBLIC_DEMO_EMAIL=demo@bookpilot.app \
NEXT_PUBLIC_DEMO_PASSWORD=<password> \
npx next build

tar -czf site.tar.gz -C out .
```

Commit `site.tar.gz`; the Pages workflow unpacks it into `_site` and publishes it.

## Repository layout

```
app/                routes; (app)/ holds the signed-in shell
components/         ui primitives, shell, booking dialog and detail, charts
lib/data/store.tsx  the data layer: auth, workspace queries, every mutation
lib/booking.ts      timezone-safe time maths, slot search, utilisation
lib/supabase/       browser client built from the public env vars
sql/                schema, seed and the tenant-isolation check
```

## Status

Product, database and permissions are built and tested against the live database: every page exercised on the deployed build, every write read back from Postgres, tenant isolation checked with a second business and a staff-role account, and the public booking flow run end to end without an account.

Known limits: auth mail goes out from the project's default sender (fine for a pilot, not for volume); payments are recorded, not processed — deposits are tracked and marked paid by the studio rather than charged by a card processor; the calendar is week and day only, with no month view yet.
