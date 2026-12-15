# CLAUDE.md — Website (Bachata Calendar public site)

*Loaded in full every session — budget: stay under 19 KB. New material goes
to `docs/` with a pointer here, per the pattern already used for CI guards
(`docs/ci-guard-notes.md`) and testing doctrine (`docs/testing-doctrine.md`).*

**Public-facing Bachata Calendar** — React + TypeScript + Vite + Supabase +
Vercel. Mobile-first. ~95% of users are on mobile. This repo owns zero
migrations; all schema authority lives in `bachata-admin-11april`.

---

## Architecture

### Event page module

Moved to [`src/modules/event-page/CLAUDE.md`](src/modules/event-page/CLAUDE.md),
which loads when work touches that module. The one-line version: `BentoPage.tsx`
is the real `/event/:id` render, and `sections/` is MOSTLY DEAD -- prove a file
there has an importer before editing it.

### Chunk splitting (Vite)

Manual chunks in `vite.config.ts`: `vendor-react` (carries tslib &mdash; see the
comment there before moving it), `vendor-query`, `vendor-motion`,
`vendor-sentry`, `vendor-supabase`, `vendor-icons`, `vendor-ui`,
`vendor-ui-modal`, plus ONE first-party group, `lib-event-rules` (the
byte-pinned `src/lib/eventCategory.ts` rides with `londonDate.ts`, a chunk
every route that reads it already loads; alone it was one more request on
`/event`). Do not break these without reason &mdash; they are tuned for
cache hit rates AND, since 2026-08-14, for first-load REQUEST count.

The two `vendor-ui*` groups are name lists, and which list a package is in is a
MEASURED fact about the app shell's first-load graph, not a judgement &mdash;
put a package in the wrong one and its weight lands on every route. The rule
and the way to re-measure it are in `vite.config.ts`; `perf-budgets.json`
budgets and the puller ratchet are what enforce the result.

---

## Scoped rules (`.claude/rules/` &mdash; load only when matching files are touched)

Still mandatory; they just stay out of sessions that never touch those files.
Read the file directly if you need one before touching a match.

- `design-density.md` (`src/**/*.tsx`, `*.css`): COMPACT layouts &mdash; 3-column
  mobile grids, `p-3`, `text-sm`; never Apple-style whitespace.
- `dashboard-look.md` (`organiser/**`, `organiser-self-serve/**`, `areas/**`, `profile/{Teacher,DJ,Organiser}Dashboard.tsx`): one job per screen,
  one big button, plain white light-only, big number. WINS over density there.
- `breadcrumbs.md` (`src/**/*.tsx`): every `<GlobalLayout>` page passes
  `buildBreadcrumbs(routeId, ctx)`; never hand-roll.
- `data-contracts.md` (`src/**`, `app/**`, `scripts/**`): venue reads use
  `COALESCE(co.venue_id, e.venue_id)`; `emitProfileView` on clickable profiles;
  `record_event_view_v1`; day-rollover must mirror admin exactly (CI #8).

---

## Density exclusions — DO NOT modify these files for density changes

The calendar view and its day-detail modal have a bespoke layout that is
EXEMPT from the density rules above. Do NOT apply density changes to:

- src/components/EventCalendar.tsx
- src/components/calendar/CalendarGrid.tsx
- src/components/calendar/CalendarListView.tsx
- src/components/calendar/DayDetailModal.tsx
- src/components/calendar/calendarUtils.ts
- src/hooks/useCalendarEvents.tsx

Note: src/components/ui/dialog.tsx is a shared shadcn primitive. Do not
alter it as part of calendar density work. It may be adjusted for OTHER
dialogs if and only if the change does not affect DayDetailModal.

If a task involves any of these excluded files, ask Ricky before changing
anything in them.

---

## Migration authority (mandatory)

This repo does **NOT** own `supabase/migrations/*.sql`; that folder must not exist (`scripts/check-migration-stamps.mjs` reds the workflow if it does). All schema authority is the admin repo `bachata-admin-11april/supabase/migrations/`. Never hand-apply DDL here. Contract-check scripts (`scripts/check-*.mjs`) live here; never pin their count in prose. Full text: [`docs/claude-md-reference.md`](docs/claude-md-reference.md#migration-authority-mandatory).

---

## File-write safety (mandatory for agents)

Source files over 2 KB go through `scripts/safe-edit.py` (SURGICAL &mdash; the
default for an existing file) or `scripts/safe-write.py` (FULL-BODY &mdash; new
files, whole rewrites, any safe-edit refusal). `.claude/hooks/pre-write-block.sh`
refuses a raw `Edit`/`Write` on them and prints the exact invocation with your
path substituted &mdash; read what it prints; it cannot drift from the script.
Why: the Cowork &rarr; FUSE &rarr; NTFS mount corrupted large writes (null bytes,
silent truncation, stale reads).

- **`.md` is NOT guarded** &mdash; a large doc rewrite is unwatched.
- A hunk whose payload contains the `@@SAFE-EDIT-*@@` marker lines (editing the
  safe-edit docs) collides with the parser &mdash; use full-body.
- A payload with a bare `HUNK` line at column 0 closes the outer heredoc early.
- Recovery: `npm run check:integrity`, `npm run repair:corrupt`. A live foreign
  session lock (`scripts/hooks/session-lock.mjs`) means work in a `git worktree`.
- CRLF is auto-applied to source extensions; `--lf` overrides.

---

## CI workflows

Every workflow with its trigger and checks:
[`docs/ci-guard-notes.md`](docs/ci-guard-notes.md#workflow-inventory). What
matters without opening it:

- `architecture-guard.yml` does **NOT** run eslint.
- **The conflicting-PR trap.** A conflicting PR's `pull_request` workflows never
  queue &mdash; the gates cease to exist rather than fail, while Vercel stays
  green. `pr-mergeable-guard.yml` (push/hourly, deliberately NOT `pull_request`)
  catches it; `npm run check:pr-mergeable`.
- The numbered DB contract checks run nightly 06:00 UTC + manual only (not on
  PRs; red = one GitHub issue), the guards whose green is narrower than it
  looks, and **the six rules `check-script-conventions.mjs` enforces &mdash; read
  those before writing a new guard** &mdash; are all in that doc. Never pin a
  check count in prose: `grep -c '^      - name: Run ' .github/workflows/db-contract-check.yml`.
- `check-og-images.mjs` needs a live deploy, so it is not in
  `db-contract-check.yml`; run `npm run check:og`.

---

## Testing

Full doctrine — lint-chain mechanics, canary/self-test rules, exit-code
convention: [`docs/testing-doctrine.md`](docs/testing-doctrine.md).

```bash
npm run test:unit        # all unit tests (Vitest)
npm run test:e2e         # curated smoke specs — the CI gate (e2e-smoke.yml)
npm run test:e2e:p3      # P3 walk specs — second gate step, P3 flags on
npm run lint             # node scripts/run-lint-chain.mjs
```

The facts that survive the doc not being loaded: `test:e2e` is an **explicit
spec list**, not a glob — a new spec joins the gate only when added by name.
`npm run lint`'s chain runs **every link**, none hiding another; **the
trailing `eslint .` is informational and does not gate** — `pre-ship`'s
ship-scoped ratchet is what actually gates eslint. If `check:legacy-tables` or
`check:legacy-program-rpcs` fails, fix the call site, not the check.

---

## Definition of done: real-data verification (mandatory)

Nobody calls a change "ready", asks for approval or merge, or asks Ricky to
test it until it is verified against the real SHAPES of production data
&mdash; not only fixtures or freshly created records. (2026-10-08: an
organiser rebuild was declared ready on mocked data; Ricky found four bugs on a
phone within minutes &mdash; an ended recurring event shown as Draft, "One
date" on a series with 13 weekly dates, copy pointing at a button that did not
exist, a sticky bar eating half the screen. All were real data shapes.)

1. **Shape survey.** Read-only SELECT (Supabase MCP, prod project
   `stsdtacfauprzrdebmzg`) of the distinct shapes the screens will meet:
   lifecycle/status x format x counts x null/empty x past/cancelled x lists
   over the 100-row API cap. Counts only, no personal data, never any write.
2. **Consistency matrix.** Table-driven vitest for every screen x every shape.
   One shared mapping for any fact shown on more than one screen (never two
   copies, e.g. status tags). No copy that points at a control that is not on
   screen. Every empty state says what the person can do. A control that
   cannot work is disabled with a reason. Saving an untouched record sends no
   command. For bug fixes, run the new tests against the unfixed code first.
3. **Every step of every CI job that applies to the PR** is run locally (read
   `.github/workflows`; e.g. the `integrity` job includes `check:images` with
   `AUDIT_STRICT=1`), and PR checks are green before "ready".
4. **Browser walk** at 390x844 with prod-shaped data.
5. **"Verified on real data" block** in the PR body (template has it) and in the
   hand-off message, including an honest "Not verified".

Ricky's phone test is final confirmation, never the first real-data test. A bug
Ricky finds that this list would have caught is a process failure: fix the
class, add the check, add the lesson here.

Trap: the public site sets `html` font-size to about 13.5px on phones, so
rem-based Tailwind sizes render about 16% small. Use explicit px sizes for tap
targets (see `docs/organiser-rebuild/ARC.md` if present).

---

## Building rules (the brief wins over both)

- **Reuse first.** Before writing new code, use what the codebase already has
  (helper, component, pattern), then the standard library or platform, then an
  installed dependency. Reuse never overrides a pasted mockup&rsquo;s CSS values.
- **Fix the cause once.** On a bug fix, find every caller of the function you
  touch, then fix the cause in the shared code. If that needs a file outside
  the brief, breaks its file or line cap, or mixes dancer-app and shared code:
  still fix the reported bug inside the brief, and name the shared cause in the
  PR.

## Key patterns

Use HTML entities (`&mdash;`, `&hellip;`, `&rsquo;`) in JSX, never raw Unicode punctuation (cp1252 mojibake on prod). Full text: [`docs/claude-md-reference.md`](docs/claude-md-reference.md).

## Operating model

Classify every request (TRIVIAL / BUILD-visual / BUILD-non-visual / MIGRATE / GUARD-CI / PERF / AUDIT / ARC). Every code-bearing diff gets `/code-review` BEFORE commit; state the stopping rule before a review round (ONE round, risky classes only: migrations, RPC/ACL, money, approval automation, screens with saves, uploads, routing or cache; owner click 2026-11-12, was two for user-facing). Ship gate: `npm run pre-ship`. One PR per unit of work ([`docs/pr-batching-policy.md`](docs/pr-batching-policy.md)). Full doctrine: [`docs/claude-md-reference.md`](docs/claude-md-reference.md#operating-model-pointer----doctrine-lives-in-the-project-memory-dir).

## Recent changes

Use `git log --oneline -20`; archive in [`docs/changelog-archive-2026.md`](docs/changelog-archive-2026.md).
