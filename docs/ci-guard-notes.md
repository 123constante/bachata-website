# CI guard notes — the per-check record, and what each guard cannot see

Moved out of `CLAUDE.md` (2026-08-23) so it stops loading in every session.
`CLAUDE.md` §CI workflows keeps the workflow table and points here.

This is the detail you need when you are **working on one of these guards, or
reading a green you do not trust** — not on every task. Where a line here
disagrees with the code, the code wins.

---

## Key DB contract checks

All in `scripts/check-*.mjs`, enforced by CI.

- Venue / venue coords contract (#1, #16)
- Per-occurrence RPC suite (#2)
- Event-program duration contract (#3)
- Session-people display_name override (#4)
- Guest-entries contract (#5)
- Program editor schema (#6)
- Program save idempotency (#7)
- Day-rollover consistency (#8)
- ~~Admin_list_occurrences null-venue tolerance (#9)~~ &mdash; RETIRED 2026-09-29: the RPC had no caller; admin drops it and `check_admin_list_occurrences_null_venue_tolerance_v1` (M5 caller-zero)
- Canvas consistency (#10)
- Security-hardening policy (#11)
- FK-index contract (#12)
- ~~event_attendees FK target (#13)~~ &mdash; RETIRED 2026-09-28: admin `20261105820000` dropped
  `event_attendees`, so the step and its script are gone (number kept).
- epp.display_name drift (#14)
- epp.avatar_url drift (#15)
- Teacher/DJ assignment integrity (#17) &mdash; **GATES on an ASSIGNMENT DEFICIT,
  not the unassigned total** (since 2026-11-04). Deficit = active teacher (or DJ)
  roles created on or before the 2026-07-24 re-baseline, minus the assigned count;
  baselines 10 teachers / -4 DJs. It rises by exactly 1 when anyone loses their last
  line-up credit &rarr; exit 1. A new person joining after the cutoff with no line-up
  leaves it unchanged &rarr; exit 0 with the payload and a `WARN:` line, so ordinary
  roster growth no longer reds main (it did, and needed a hand bump: #339 on
  2026-09-04, #1337 on 2026-11-04). Why a deficit and not "pre-baseline people with
  no assignment" directly: CI calls as anon, which can read `person_roles.created_at`
  but not the P5 credit tables, so it cannot split the unassigned count per person;
  deficit = (pre-baseline unassigned) &minus; (post-baseline assigned), which moves
  with the former. Gaps, stated: a loss and a first booking in the same window
  cancel, and SLACK ACCUMULATES: every fall in the deficit is headroom a later
  loss hides in until the baseline is lowered &mdash; the check prints a `RATCHET:`
  line naming the new value, so act on it; deactivating an ASSIGNED
  post-cutoff role also reds it (re-baseline with a dated note). Exit codes: 0
  pass/warn (and the legacy "RPC not deployed" soft-pass), 1 a deficit rose, 2
  could not check (missing creds, transient, RPC or count error, malformed or
  disagreeing reads). Canary: `--self-test` (mutants: a lost assignment reds, a
  new unassigned person stays green) and
  `node --test scripts/__tests__/check-teacher-dj-assignment-integrity.test.mjs`.
  History: a 2026-09-02 change briefly suspended gating (`process.exit(0)`
  unconditionally) on stale evidence from a branch that never merged (PR #330);
  it was revived as PR #402 (2026-09-09) and corrected the same day.
- Migration authority arc-closeout (#18)
- Per-date program canonical / ADR-007 (#19)
- Occurrence instance_time canonical / ADR-007 (#20)
- Occurrence program format (#21)
- Per-date program sync mutation / ADR-007 (#22)
- Latest-events ordering contract (#23)
- Tracking RPC param-contract (#24)
- Tracking freshness heartbeat (#25)
- search_public_v5 contract (#26)
- Cancelled-occurrence passthrough (#27)
- Occurrence instance_END canonical (#28)
- Program-day / day_id integrity (#29)
- Occurrence integrity aggregator (#30)
- Live series occurrence-horizon guardrail (#31)
- P5 orphan-series guard (#32)
- Festival Map RPC contract (#33)
- Organiser-link contract / P5 organiser_ids vs event_entities (#34)
- Search telemetry param-contract (#35)
- Festival multi-day span / program-day-canonical (#40)
- Organiser past-events inclusion (#41)
- Occurrence time-stamping convention guardrail (#42)
- P5 occurrence materialised canonical (#43)
- Per-occurrence override identity sync (#44)
- Reverse-orphan occurrence guard (#45)
- Venue publish-state visibility gate / venue_is_public consistency (#46)
- Live image references (#65) &mdash; HEAD-checks every image URL reachable from a
  public surface via `list_public_image_refs_v1` (admin `20260729120956`). Added
  after a cover override pointed at an R2 object that was never uploaded and an
  event page served a 404 image for ~14 hours. Scoped to live/slugged/published
  records on purpose: a dead image on an archived row breaks no page and must not
  red-light CI. It shipped labelled #47, which is the Public-RPC latency budget;
  renumbered 2026-08-10. Unlike every other check it makes outbound CDN requests,
  so it runs LAST and is double-bounded &mdash; 10s per request, 120s per sweep &mdash;
  because the job is `timeout-minutes: 5` and undici would otherwise wait 300s on
  a stalled edge, killing every check behind it with no named failure.
- Occurrence delete / booking safety (#66)
- Program-day offset canonical (#67)
- Override-mirror ghost rows (#68) &mdash; `calendar_occurrences` rows still
  carrying `is_override = true` after the P5 override row emptied, with no
  override content anywhere. Hit in prod 2026-08-19. Calls
  `check_override_mirror_ghost_v1()` (admin `20260704140000`). RETIRED 2026-10-02 with the per-date mirror (admin M5 Stage E step C6); the step and script are gone, and the shared `.env` parser canary moved to `check-program-day-offsets.mjs`. **The symptom is
  in the ADMIN editor, not on a public page here** &mdash; an OVR/deviation
  badge that never clears; `is_override` appears in this repo only in the
  generated types. It is guarded from here because the admin migration wires it
  here. ZERO rows measured is exit **2**, not a pass &mdash; on 2026-08-21 prod
  carried 357 rows with `is_override = true` and **zero** ghosts among them, so
  a total of 0 means the read broke; that figure is a dated reading and nothing
  gates on it. A readable `ghost_count` is judged BEFORE the payload fields it
  does not depend on, so a shape drift elsewhere cannot downgrade a real
  violation to an infrastructure 2. Retires WITH the legacy mirror at Lever 1E
  &mdash; delete the step then, never relax the floor.

- OG bake-pipeline health (#69) &mdash; reads the BAKE half of
  `check_og_render_health_v1()`, which was installed and called by **no CI** until
  2026-08-22. It deliberately does **not** gate on `stuck`: measured that day,
  healthy prod reads `stuck = 1` and the 2026-08-21 incident read `stuck = 1`,
  the same permanent `card-data-unavailable` row. `_og_sweep` restamps
  `updated_at` on every POST it issues, so a row under retry is never 15 minutes
  stale and `stuck` **could not have counted the outage**. What it gates on is
  P1's error vocabulary (`bake POST failed: HTTP <code>`), `stuck - error` as a
  self-cancelling lower bound on stale PENDING rows, and a zero-`ready` ledger.
  Both directions proven against prod in rolled-back transactions; those
  payloads are the canary's fixtures. The SCRAPE half is a separate check
  (`check-og-scrape-evidence.mjs`) on purpose.
  **The transport rule does NOT clear itself, deliberately.** `_og_sweep` selects
  `attempts < 5`, and `_og_enqueue` resets `attempts` only on its
  `INSERT..ON CONFLICT` branch &mdash; reached when the row is new or the COVER
  HASH changed, never on an unrelated write. So a parked row means that entity
  will never have a baked OG image until a cover change or a deliberate repair,
  and the violation text carries the repair SQL. That is not `stuck`'s defect
  wearing a new hat: `stuck` reads 1 on a HEALTHY system, this reads 0.
  Named blind spot: `sample_errors` is `LIMIT 5 ORDER BY updated_at DESC` with no
  per-row timestamp, so five newer content errors can push parked transport
  errors out of the sample. Closing it needs a counter the RPC does not expose.

- Going RPCs contract (`scripts/check-going-rpcs.mjs`, `npm run check:going-rpcs`,
  Going P2, 2026-10-23) &mdash; **NOT YET A WORKFLOW STEP and so not numbered**:
  this repo's agents cannot edit `.github/workflows/*`, so the step to add to
  `db-contract-check.yml` is in `docs/handovers/going-p2-website.md`; until it
  lands the check runs only by hand. As anon it asserts the exact key sets at
  every level of `get_nights_going_v1` and `get_public_dancer_extras_v1`,
  `people.length <= p_limit`, the anon refusals of `set_my_going_v1` /
  `get_my_going_v1` / `get_my_organiser_going_total_v1`, and that no account
  key appears anywhere. **Its green is anon-only**: the workflow has no
  signed-in test account, so the signed-in shapes (including the
  `get_my_organiser_going_total_v1` success shape) are a printed SKIP on every
  run, never a pass. Non-vacuous (no P5 ids
  or no public profile to read is exit 2).

- Organiser directory hidden ids (#71) (`scripts/check-organiser-hidden-ids-contract.mjs`,
  `npm run check:organiser-hidden-ids`, 2026-10-27) &mdash; step in
  `db-contract-check.yml`. As anon it calls
  `organiser_directory_hidden_ids_v1()`, the one source of directory rule D3,
  which `/organisers`, the sitemap and the head count call and THROW on. Gates on
  the RPC missing, anon EXECUTE revoked, a NULL or non-array payload, a non-uuid
  element, a duplicate. **Empty is green** (0 hidden is the normal state), so on
  most runs its green proves the call and the type, not the element arms; it says
  so in its output. Counts only, never ids.

- P3 refusal reasons (`scripts/check-p3-refusal-reasons.mjs`,
  `npm run check:p3-refusal-reasons`, 2026-11-05, brief
  `docs/briefs/p3-real-rules-check.md`) &mdash; static in `architecture-guard.yml`.
  Reads `scripts/p3-refusal-codes.json` (one entry per mapper x code x snake_case
  reason, read from `pg_get_functiondef` of the P3 command doors on prod), bundles
  `selfServeErrors.ts` with esbuild and feeds each one to `commandErrorMessage` /
  `teamErrorMessage`: red on the generic fallback, the `/^permission_denied/`
  catch-all or "That did not work" unless the key is in `known_gaps` (shrink-only;
  a stale gap is red). `--live` needs `P3_RULES_DB_URL` (read-only Postgres URL)
  and diffs the live code set (with SQLSTATE) against the snapshot. Step 73 of
  `db-contract-check.yml` runs it **only when the secret is set** (absent = one SKIP
  line, exit 0); once set, drift reds it (1) and so does a runner with no psql or a
  failing psql (2). A psql failure logs one fixed line from the exit status, never
  `e.message`/stderr (they carry the URL); canary cases 21-24 prove no URL part prints.
  **Green is narrower than it looks:** a sample is `code: reason: X`, not each
  literal RAISE text, so a prose-keyed row can map a sample the real text misses;
  prose-only reasons (`permission_denied: series.upsert ...`) collapse into the
  bare `permission_denied` key. Regenerate the snapshot from `LIVE_SQL` in the script.

- Onboarding write doors (#72) (`scripts/check-onboarding-write-doors.mjs`,
  `npm run check:onboarding-write-doors`, 2026-10-30, design
  `docs/scoping/g1-write-door-check.md`) &mdash; Part A (static) in
  `architecture-guard.yml`, the lint chain and pre-ship; Part A + B (`--live`) in
  `db-contract-check.yml`. Part A scrapes `src/`, `app/`, `api/`, `components/`
  (comments recognised by `scripts/lib/stripSource.mjs`) for RPC-name literals:
  red on a door outside its wrapper, an RPC-shaped name with a write verb that is
  not gated / guard-allow-listed / expected-pending / `not_event_writes`, a stale
  config entry, or a missing `ONBOARDING_REFUSAL_MATCH` row first in
  `COMMAND_COPY` and `PROGRAMME_COPY`. Part B calls
  `check_organiser_onboarding_gate_v1()` as anon. **Green is narrower than it
  looks:** the guard reports COUNTS only, so Part B is red only when the live
  gated count falls BELOW `gated` in `scripts/onboarding-write-doors.json`; a
  drop while the guard gates more doors than the config lists is invisible
  (a WARN says so) until the guard returns names (scope Q3). The write net is a
  name heuristic (`isWriteShaped`), not a call graph; `flag_on` is printed, not
  gated. `expected_pending` entries WARN, never red.
  Not scanned: tests and anything inside a `__fixtures__` directory (whole
  segment; 2026-12-14). The r4 fixture pages ship lazy behind
  `organiserMatchFixtures` and today only compare door names in a stubbed
  `supabase.rpc`; a fixture that forwarded a door to the real client would be
  invisible here. `owner_add_date_v1` is in `not_event_writes` because it calls
  `series_command_p5` first; re-check that entry when admin redefines it.

`scripts/check-going-legacy-rpcs.mjs` (`npm run check:going-legacy-rpcs`, Going
P2) fails on any name of the retired interested/going attendance RPC family
(`set_attendance`, `set_my_occurrence_attendance_p5_v1`,
`get_my_event_attendance_v*`, `get_festival_attendance*`,
`get_event_attendance_counts*`) anywhere under `src/`, generated type files
excepted. It runs in the `npm run lint` chain and in `pre-ship` (canary first,
fixture-only), and in **no workflow** &mdash; like the other lint-chain-only
links, CI does not gate on it until a workflow step is added. Its scope is
`src/` only by brief: `tests/` (including Playwright mocks) is not scanned.

`check-og-images.mjs` validates OG image shape/size/format against the deployed site; run manually via `npm run check:og`. Not in `db-contract-check.yml` (wrong trigger context &mdash; needs a live deploy, not a DB connection).

**Read its arms before trusting a green.** The `pull_request` arm probes the
Vercel PREVIEW through `VERCEL_AUTOMATION_BYPASS_SECRET`, which exempts the
request from the WAF as well as from Deployment Protection &mdash; so it is
structurally incapable of failing on an edge-control regression, and on
2026-08-21 every run in the 14-hour outage was a green preview run. Since P5 the
guard REPORTS this per run (measured host, bypass sent or not, bot protection
exercised or not) to stdout and the run summary, on green runs as loudly as red.
The target class is decided by INCLUSION against the known production host, so a
staging alias or an unparseable base reads as UNRECOGNISED and never claims to
have exercised production edge controls.
Production is covered by the daily schedule **and**, since P5, by a
`deployment_status` arm gated to `state == success && environment == Production`
&mdash; ~24h detection latency down to minutes. Its honest limit: that event and
the production alias move are not transactionally ordered, so the arm can still
measure the previous deployment. It buys latency, not commit attribution.

`check-sitemap-fetchable.mjs` (`npm run check:sitemap-fetchable`) gates
`sitemap-submit.yml` ahead of its GSC submit. That workflow was green throughout
the incident because `sitemaps.submit` only REGISTERS a feedpath &mdash; Google
answers "noted" and fetches later, so no outcome of that call could ever go red
on an unfetchable sitemap. The guard GETs the URL with a **non-browser** UA (a
browser UA was 200 all through the outage) and asserts 200 + XML + a sitemap
root element + a floor of 50 `<loc>` entries (prod: 314, of which 26 are static
routes that render with no database at all). The floor applies to a flat
`<urlset>` ONLY &mdash; a `<sitemapindex>` lists child sitemaps and needs just
one, or the gate would false-red the day the generator is split. Gate and submit
now derive their URL from one workflow-level `SITEMAP_TARGET`, and the script
REFUSES (exit 2) if `GSC_CHECK_BASE` disagrees with what it probed: proving one
URL and announcing another is the same wrong-surface class this arc removes.
The workflow carries its own failure-notification step &mdash; without it this
would have been a brand-new unattended prod probe with no audience, and
`lint-workflow-notification.mjs` could not have caught that, because its
predicate is scoped to schedule-reachable jobs and this one is push-triggered.
**That blind spot in the P2 lint is real and queued, not fixed here.**
It cannot prove Googlebot specifically is allowed &mdash; Vercel verifies that by
reverse DNS and spoofing the UA would be less accurate, not more.
`/robots.txt` 429'd in the same incident and still has no guard.

`check-seo.mjs` (`npm run check:seo`, in `architecture-guard.yml`) samples
live event/dancer/organiser pages and reads their `ld+json`. Since honest-claims
P5b (2026-09-08/09) its green is narrower than it looks: `offers` and
`location` were both demoted from hard failures to WARNs, because
`buildEventJsonLd` can now legitimately omit either when no organiser data
resolves. A green run no longer means "every sampled event page carries
offers" and never meant "carries a usable address" &mdash; `location.address`
gets a truthy/trim content check (queued-seo-location-address-assertion.md,
PR #393), but a WARN does not fail the gate either way. What still fails the
gate: a missing/empty name, startDate, or eventStatus on an event page, and
structural fetch/parse failures. See buildEventJsonLd.ts's inline comment
trail and queued-p5b-review-round3-deferred.md (F2) for the full history of
why the demotion happened.

`real-data-verified` (`real-data-verified.yml`, parser
`scripts/check-pr-real-data-verified.mjs`) has a green that means TWO things since
PR #1149: the section is filled in (exit 0), OR it still carries the bot&rsquo;s
`TO FILL` marker on some line (exit 3, PENDING). A `run:` step cannot publish a
`neutral` conclusion, so pending is a green run whose `::notice` annotation and
step-summary line are what tell the two apart. Pending is never a pass where it
matters: `parse().ok` stays false, so `scripts/automerge-classify.mjs` refuses the PR.
The check is not in the `main checks` ruleset; if it is ever added there, exit 3
must become red first, or a forgotten body would satisfy the required check.

### The git hooks themselves have NO guard, and here is the defect they carry

**Git for Windows reports a hook that DIED FROM A SIGNAL as a hook that PASSED.**
Measured 2026-08-24 against git 2.53.0.windows.1 on a throwaway bare remote:

| hook body | `git push` exit | ref landed |
|---|---|---|
| `exit 1` | 1 | no |
| `exit 141` | 1 | no |
| `kill -13 $$` (SIGPIPE) | **0** | **YES** |
| `kill -9 $$` (SIGKILL) | **0** | **YES** |
| `kill -15 $$` (SIGTERM) | **0** | **YES** |

It is the SIGNAL, not the number &mdash; a hook spelling `exit 141` blocks
correctly, so no exit code downstream can tell the two apart. POSIX git 2.43
blocks all three (exit 1, no ref), so this is a Git-for-Windows fail-open, on the
only platform this repo is developed on.

**The accidental trigger is a pipe.** A hook's stdout IS git's stdout, so
`git push | head -40` gives the reader its 40 lines and closes it; the next write
from the hook &mdash; or from vitest running underneath it &mdash; takes SIGPIPE
and the whole ship gate disappears. Measured against the real `.githooks/pre-push`
at `origin/main`: exit **141 after 34s**, mid-unit-suite, no verdict reached, in
both the `| head` and `2>&1 | head` forms. That is every guard on that hook
&mdash; unit suite AND review receipt &mdash; off, with nothing printed to say so.
`.githooks/pre-commit` shares it: `git commit | head -5` committed past a hook
that had exited 1.

The remedy is `trap '' PIPE` (plus `trap 'exit 1' INT TERM HUP`), which turns the
fatal write into an ignorable EPIPE so the hook survives to report a verdict:
re-measured on the same file, exit **1 in 4s**, fail-closed, no hang. The hooks
also carry `exec >&2`, which is why `git push | head -40` now runs the gate to
completion (measured: exit 0 after 80s) instead of merely failing it closed.
**`exec >&2` is not a substitute for the trap** &mdash; under `2>&1 | head` it
protects nothing, measured.

**NOTHING ENFORCES THE REMEDY, and that is a deliberate REVERT, not an omission.**
A behavioural guard (`check-hook-signal-safety.mjs`: extract each hook's actual
`trap` statements, run them in front of a writer whose reader quits early, assert
the writer reaches its own exit code) was built, mutation-scored 18/17 and
reviewed at xhigh on 2026-08-24. Review returned **15 findings, six of them
mutants the guard existed to catch and was green against**:

1. `#!/usr/bin/env bash` fails its shebang regex, so an unguarded hook beside a
   guarded one is dropped from the sample and `main()` returns 0.
2. A trap installed AFTER the gate work passes &mdash; the extractor hoists every
   `trap` line to the front of the probe, so line order, which is the entire
   property, is discarded.
3. A trap nested in a function body, an untaken `if`, or a heredoc is extracted
   and replayed at probe top level, certifying a trap never installed at runtime.
4. `trap 'exit 1' PIPE` scores identically to `trap '' PIPE`, because the probe's
   survival sentinel was itself 1. That hook aborts at the first severed write
   and reaches no verdict &mdash; the exact property the guard claimed to measure.
5. Deleting `.githooks/pre-push` leaves `pre-commit` alone in the directory,
   `hooks.length === 1`, and the guard green &mdash; on the one file whose own
   step 2 says its deletion must never go out unreviewed.
6. `core.hooksPath` is never read. In a clone where `bin/install-hooks.sh` was
   never run, git executes `.git/hooks/*` (empty) and no gate runs at all, while
   the guard reports two healthy hooks.

Plus: the probe shelled out to a bare `bash`, which on the dev box resolves to
**WSL2 Linux bash** outside `npm run` (permanent exit 2, and a Windows-specific
remedy certified by measuring a different kernel); and it executed shell text
lifted verbatim from `.githooks/` inside a `pull_request` job on a public repo.

**The lesson is the mutation score, not the guard.** 18/17 was true and
misleading: [`battery_coverage_bounded_by_operator_set`] &mdash; none of the six
shapes above carries a literal or an operator, so no mutation battery over that
file could ever have contained them. A score is a claim about its operator set.

What a correct guard almost certainly looks like: assert STATICALLY that each
hook's first non-comment line is exactly `trap '' PIPE`, over every file in
`.githooks/` regardless of shebang, with the expected hook names pinned, and
compare `git config --get core.hooksPath`. That closes 1-6 and 15 by
construction and needs no shell eval and no `bash`. Not built; queued.

**Read the absence correctly: CI could never have caught this anyway.** Linux git
blocks a signal-killed hook, so `architecture-guard.yml` never had the defect;
any CI step here would have been a regression gate on the remedy, not a detector.
Three residuals: **SIGKILL cannot be trapped**; the remedy is unguarded; and
`.githooks/pre-commit` carries a *separate* silent bypass &mdash; a missing
`check-source-integrity.cjs` prints "skipping" and exits 0, the very fail-open
`pre-push` documents having fixed in its own step 2.

---

## Writing a new guard &mdash; the six rules `check-script-conventions.mjs` enforces

`npm run check:script-conventions` runs **two** scans. R1&ndash;R5 cover the
`scripts/check-*.mjs` and `lint-*.mjs` files &mdash; all of them but one, since
`NOT_A_GUARD` exempts the scanner itself (it would flag its own rule patterns as
violations). That exemption is from the SCAN, not from the rules: the scanner is
held to R1&ndash;R5 by hand-written canary cases instead.

No count is pinned here on purpose. This sentence read "89 of the 90" until #240
added a 91st guard, and nothing went red &mdash; a number copied into prose has no
writer maintaining it. Count them when you need the figure:
`ls scripts/ | grep -E '^(check|lint)-.*\.mjs$' | wc -l`.

**R6 has its own, wider corpus**: every `.mjs` under `scripts/` and `bin/`,
recursively, and `NOT_A_GUARD` does not apply to it. That is deliberate &mdash; the
two worst instances of the defect it catches were `ship-gate.mjs` and
`scripts/hooks/review-stamp.mjs`, one a subdirectory away and the other not
matching the name pattern, and a rule blind to those two would have been
decoration. So a new file under `scripts/hooks/` is held to R6 even though
R1&ndash;R5 never look at it. It exists because the worst failure a CI suite has is a check that
reports green without having checked anything: a red check gets fixed, a falsely
green one is trusted for months.

| Rule | A guard fails it when |
|------|-----------------------|
| R1 silent-skip | a green exit is reachable from a missing secret, a walled URL, an undeployed RPC or an empty sample, with no escalation env and no `assertMeasured()` floor |
| R2 swallowed-error | it has an empty `catch`, or a `.catch(() => default)` &mdash; an unreadable file then scans clean |
| R3 exit-drift | it breaks 0 pass / 1 contract violated / 2 infrastructure. Missing creds are **2** |
| R4 no-canary | it carries no `--self-test` proving it can fail |
| R5 unproven-exit | its canary proves the RULES but never drives the function whose return value becomes `process.exitCode` &mdash; so the rules are measured and the CODES are merely asserted. It proves VALUE-ownership only; an exit statement inside a function body is invisible to it (the named gap, below) |
| R6 raw-entry-point | it compares `import.meta` against `process.argv[1]` by hand. Node realpaths one side and not the other, so through a junction or symlink the script exits 0 having run NOTHING &mdash; canary included. Use `isEntryPoint(import.meta.url)` from `scripts/lib/entry-point.mjs`. `npm run prove:entry-point` is the sweep that proves it, and it runs in `architecture-guard.yml` &mdash; canary first, last step in the job, separately bounded by `timeout-minutes`, no `if:`, no `continue-on-error`. Not literally every PR: that workflow's `pull_request` is filtered to `branches: [main, master]`, so a PR between two topic branches does not queue it. It was in NO caller at all from #235 until 2026-08-20, which is how an unlisted dispatcher kept it at exit 2 (&ldquo;cannot run&rdquo;) for days with nothing going red; `tests/entryPoint.test.ts` now asserts that step is present and gating, out of parsed YAML |

**It is a ratchet, not a gate you can satisfy by editing the allowlist.** Today's
violations are frozen in `scripts/script-conventions-allowlist.json`; the guard
fails on a new violation, on a count increase, and deliberately on a **stale**
entry, so the list can only shrink. Re-baseline with
`node scripts/check-script-conventions.mjs --write` **after** fixing something,
never to make a new script pass. An allowlisted script is still lying to you.

**The reference implementation is `check-ci-budget.mjs`.** It was the only
script satisfying R5 when the rule landed (`check-script-conventions.mjs` was
changed in the same commit to satisfy it too); its `main(argv, deps)` seam plus
the "THE EXIT-CODE CONTRACT ITSELF" block in its canary are the shape to copy: the
collaborators are injected so the canary can drive `main()` with no token, no
network and no filesystem (the entry-point dispatch itself stays undriven &mdash;
R5 proves the exit OWNER is driven, not the line that invokes it, which is
exactly the gap R6 and `scripts/prove-entry-point-dispatch.mjs` now close), and each case pins WHICH branch produced its code.
That last part is not decoration &mdash; four branches there return 2, so a case
asserting only "it returned 2" passes for the wrong reason.

**What R5 cannot see.** It is static: it proves the canary CALLS the exit owner,
not that it asserts anything useful about the answer. Branch-pinning is still
yours to do. And note the deliberate interaction with R4 &mdash; a script with no
canary is R4 debt only, so **fixing R4 by adding a rules-only canary turns that
script into an R5 violation**. That is the rule asking for the other half of the
job, not a bug.

**THE NAMED GAP &mdash; R5 proves value-ownership, not reachability.** It asks
who PRODUCED the value that lands in `process.exitCode` and whether the canary
calls them. It never asks whether the assigning statement RUNS, and the two come
apart the moment that statement sits inside a function body: the owner list then
holds only the inner value-producer, so a canary driving that alone passes.
Measured 2026-08-19, canary present in every row &mdash;
`process.exitCode = await main(argv)` at module scope names `main` and FIRES if
the canary skips it, while `main(){ process.exitCode = verdict() }`, the same
inside a class method, the same inside a module-scope IIFE, and
`main(){ process.exit(verdict()) }` all resolve to `[verdict]` and pass. **So
the rule asks MORE of the more testable shape** &mdash; that is an inversion, not
just a blind spot, and it is how `check-override-mirror-ghost.mjs` passed R5 with
its exit code disconnected from its own verdict.

It is documented rather than fixed, with evidence: three attempts to widen
ownership to the enclosing function were built and reverted on 2026-08-19
(`plans/queued-r5-exit-owner-widening-attempt3-reverted.md`). Each walked the
syntax tree outward from the exit site; each went blind to a wrapper it could not
name while over-firing on a callee it could. **A syntactic ancestor is not a
drivability proof.** A fix that would work is dynamic rather than static &mdash;
a canary case that SPAWNS the script and asserts the real process-level exit code
&mdash; and that is a different rule, queued for its own decision. Until it
lands, read an R5 pass as "the value-producer is driven", never as "the exit
contract is proven". The gap is pinned by a canary case named
`R5 GAP (documented, NOT desired)`; if that case ever starts firing, rewrite this
section in the same commit.

---

## The conflicting-PR trap (`pr-mergeable-guard.yml`)

GitHub cannot compute a merge ref for a conflicting PR, so it never queues that
PR's `pull_request` workflows. The gates do not fail — they cease to exist,
while Vercel (which deploys off the head commit through its own App) keeps
reporting green. The board then reads as a few "skipping" entries plus Vercel
passes, which looks fine. It bit #217 on 2026-08-08 and auto-closed #138 in
July; the usual cause is squash-merging a PR whose commits a sibling branch
still carries individually.

`check-pr-mergeable.mjs` asserts both halves independently, because a bad
`paths:` filter or a disabled workflow empties the board with mergeability
perfectly clean. "A gate that ran" is defined by INCLUSION (an Actions check
run, not SKIPPED), never by excluding what we recognise — the exclusion form
counted the guard's own published status as a gate and would have switched the
check off after one sweep.

Fixtures, both live: `--sha b567c8a2` (#217 pre-rebase, 4 skipped + 2 Vercel)
reds the gates half; `--pr 138` reds the mergeable half. `npm run
check:pr-mergeable`.

`pr-mergeable-guard.yml` runs on push to main + hourly + dispatch, deliberately
**not** a `pull_request` workflow — that trigger is what fails to queue on a
conflicting PR in the first place.

**Paging and retries (2026-10-24).** The sweep used to be ONE query for every
open PR with its rollup (100 PRs x 100 contexts, ~10,100 nodes); GitHub
answered HTTP 504 about 11 s in on every run, and 136 PRs were open, beyond
that one page anyway. Now it is two light steps: PR numbers are listed by
cursor (100 per call, numbers only), then full fields are read 20 PRs per call
as aliases (~2,020 nodes), and only open PRs still `UNKNOWN` are re-polled. A
list shorter than GitHub's open count is refused (exit 2). Status POSTs are
skipped when the PR already carries the same state and description, which keeps
~136 writes per sweep under `GITHUB_TOKEN`'s REST limit. Both GraphQL and the
status POST retry 502/503/504 and network errors: 3 attempts (2 s, then 5 s),
30 s per request, at most 180 s of failed attempts plus waits per run. A 4xx
or a GraphQL `errors` body never retries and exits 2. If GitHub is still down
after the retries, the guard prints `GITHUB-OUTAGE`, names every PR it could
not judge (`NOT JUDGED (n): #...`) or publish to, publishes nothing for them,
raises an Actions `::warning::`, never prints the pass line, and exits **0**.
It exits 0 because the workflow reds on any non-zero exit, and an outage is not
a verdict. `PR_GUARD_OUTAGE_STRICT=1` makes it exit 2 instead. A conflict that
WAS judged still exits 1 first. **The `--sha` canary still exits 2 in an
outage, and the workflow's canary-health step then reds the job.** Fixing that
needs a workflow edit, which is in the record:
`docs/guard-notes/mergeable-sweep-504/HANDOVER.md`.

---

## Automation workflow allow-list

`scripts/data/automation-workflow-allowlist.json` is the written rule for which
`.github/workflows/*` files an AUTOMATED change may edit (PRIORITY-QUEUE item 8).
Before it, the rule was implied by hand review.

- **What it is.** A JSON array of bare workflow file names, e.g.
  `["autopilot.yml"]`. It ships **empty**: nothing is allowed until the owner
  adds a name. A nested path or anything that is not a bare `*.yml`/`*.yaml`
  name makes the guard exit 2 (could not measure), never a silent pass.
- **Who is "automated".** A PR whose head branch starts `claude/` or `ccr-` --
  the autopilot loop's branch kinds, `isWorkerBranch` in
  `scripts/lib/autopilot.mjs`, imported by the guard so the two cannot drift.
  That prefix is ALSO the prefix of every dispatched worker branch, so the list
  binds dispatched workers too. Any other branch is never affected (the list is
  not even read).
- **Who may change it.** The owner only: a PR that edits the list is hard tier
  (`scripts/**`) and needs the owner's Approve at head. A worker never adds its
  own workflow to the list in the same PR that edits that workflow.
- **The guard.** `scripts/check-automation-workflow-allowlist.mjs` -- exit 0
  pass / not a loop branch, 1 a loop branch changes an unlisted workflow file,
  2 cannot measure (no `HEAD_REF`, no/empty file list, git failed, missing or
  malformed list). Inputs: `HEAD_REF` + `PR_FILES`, or `--merge <sha>` (the PR
  merge commit), or `--local` (branch and `origin/main...HEAD` from git:
  `npm run check:automation-workflow-allowlist`). Canary:
  `npm run check:automation-workflow-allowlist:self-test`; tests:
  `tests/automationWorkflowAllowlist.test.ts`.
- **Wired into CI.** The `workflow-lint.yml` job runs the self-test and
  `--merge` on every non-docs-only PR. With the list empty, every `claude/` or
  `ccr-` PR that edits a workflow goes red by design; the owner pushes such
  edits from a non-loop branch. History: `docs/handovers/workflow-allowlist-1.md`.

---

## Workflow inventory

Moved here from the root CLAUDE.md (2026-10-02) so it loads on demand, not every session.

| Workflow | Trigger | Checks |
|----------|---------|--------|
| `db-contract-check.yml` | nightly 06:00 UTC + manual dispatch ONLY (no push or PR trigger since 2026-12-11; `scripts/ci-live-db-gate.mjs` still owns the rule + path list, shared with `unit-tests.yml`'s live contract suites). Two checks are left out until fixed: `check-guest-entries-contract` and `check-occurrence-delete-booking-safety`. A red night opens one GitHub issue | DB contract checks (venue, coords, program, program-day offsets, security, FK, occurrence integrity, series horizon, map, image refs, event covers, etc.) — count them, don't trust a number here: `grep -c '^      - name: Run ' .github/workflows/db-contract-check.yml` |
| `architecture-guard.yml` | push/PR | Source integrity + architecture lint + guardrails (legacy-tables, legacy-program-RPCs, images, image widths, plan-hygiene canary, workflow artifact policy, P3 specs not skipped (`check:p3-specs-not-skipped`), **entry-point dispatch proof**, mojibake). **Does NOT run eslint** |
| `e2e-smoke.yml` | push/PR | Playwright smoke suite: `test:e2e` (P3 flags off), then `test:e2e:p3` (P3 walk specs, P3 + TICKETING flags on) |
| `types-drift.yml` | daily 06:17 UTC + PR | Detects `types.ts` drift vs the live schema (honest detector; goes red) |
| `types-drift-autoheal.yml` | daily 06:47 UTC + dispatch | Heals that drift into ONE rolling `bot/types-regen` PR for review |
| `workflow-lint.yml` | push/PR | Workflow file validation |
| `deploy-production-trial.yml` | push to `main` + `workflow_dispatch` | Workflow name `Deploy Production`. `decide` runs `scripts/deploy-trial-decide.mjs` (the ONE `BUILD_PATHS` rule from `scripts/vercel-ignore-build.sh`); on every push `deploy-production` runs `vercel pull` / `vercel build --prod` / `vercel deploy --prebuilt --prod`, then dispatches the Cloudflare purge and Prod Smoke (OG Image Guard is switched off), then probes the new deployment's own URL. A red trips `post-merge-prod-alarm.yml` (workflow_run). Vercel's Git build of main is OFF (`vercel.json` `git.deploymentEnabled.main` false, PR2), so this workflow is the only production deploy; undo = set it back to `true`. Green no-op with a `::notice::` until `VERCEL_TOKEN`/`VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` are set. Runbook: [`docs/ops/vercel-actions-deploy-trial.md`](ops/vercel-actions-deploy-trial.md) |
| `cloudflare-purge-on-deploy.yml` | `deployment_status` (success, Production) + dispatch | Purges Cloudflare cache tag `html` (every HTML/`.data` response; `vercel.json` stamps `Cache-Tag: html` on all but `/assets/*`, `/_vercel/*` and static image/font files) twice (60s apart) once the new production deployment is live, so cached HTML never points at the previous build's deleted hashed JS (blank pages). Falls back to purge_everything (logged) if the tag purge fails, `vercel.json` changed since the previous successful Production deployment, or a `/faq`+`/festivals` probe shows the tag did not clear. `permissions: contents: read, deployments: read`, no checkout; green no-op without `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ZONE_ID`. Runbook: [`docs/ops/cloudflare-purge.md`](ops/cloudflare-purge.md) |
| `post-merge-prod-alarm.yml` | `workflow_run` of Prod Smoke + `deployment_status` (Production) + dispatch | Probes a NEW production deployment's own URL (`/tonight`, `/city/london-gb`, bypass header) so a broken deploy behind a healthy pinned alias goes red; on Prod Smoke red / failed prod deploy / red probe it disables auto-merge on every open PR and opens one `post-merge-prod-red` issue. Cannot flip `AUTOMERGE_ENABLED` (no variables:write) or roll back |
| `main-red-alarm.yml` | `workflow_run` (push to main) of Unit & Contract Tests (the others are disabled; add names here if re-enabled) | Alarm only (owner click 2026-12-02): a red check on main opens ONE issue labelled `main-red` (commit + run link); the same check going green closes it. Reverts, merges and disables nothing; `revert-on-red.yml` stays off. Undo: delete the file. |
| `pr-mergeable-guard.yml` | push to main + hourly + dispatch | Every open PR is `MERGEABLE` and has at least one **Actions** check run that RAN. Deliberately **not** a `pull_request` workflow &mdash; that trigger is what fails to queue on a conflicting PR |
| `pr-auto-rebase.yml` | every 15 min + dispatch (`dry_run` input) | Rebases DIRTY non-draft, non-fork PRs onto main (cap 5/run, skips PRs touched in the last 10 min); clean &rarr; `--force-with-lease` push with `BOT_PR_TOKEN`; conflict &rarr; `needs-rebase` label + one comment per head SHA; label removed when no longer DIRTY. Logic + `--self-test` in `scripts/pr-auto-rebase.mjs` |
| `knip-guard.yml` | PR + push to `main` | **Stay-clean guard**: a PR that adds an unused file, export, type, dependency, unlisted/unresolved import or duplicate export goes red. `scripts/check-knip.mjs` runs pinned `knip@6.48.0` with `knip.json` and compares stable keys (kind\|file\|name, no line numbers) with `scripts/knip-baseline.json`; today's findings are the baseline and do not fail, keys gone from it pass. Knip that crashes, exits non-zero (e.g. a config fails to load), prints no JSON, or returns nothing against a non-empty baseline is **exit 2, never a pass**. A false positive: fix `knip.json`, not the baseline. **To accept a real exception run `node scripts/check-knip.mjs --update` and say why in the PR.** `--self-test` (the canary, first step) needs no knip run. **Not covered:** exports of *entry* files (knip never reports them: top-level `scripts/*`, `scripts/{ci,e2e}/**`, `scripts/hooks` files a hook config runs, `__tests__`, `api`, `bin`, spec/test files); a module loaded by `await import()` counts as wholly used (`scripts/hooks/session-lock.mjs`, `scripts/lib/entry-point.mjs`); `src` used only by tests counts as used; `tests/e2e-attic/**` is ignored (no runner collects it). Entries are an explicit list in `knip.json`, never `scripts/**`. A moved file with baselined findings needs `--update`. |
| `ci-budget-guard.yml` | daily + dispatch (+ push on its own files) | What this account's CI **costs**: held Actions artifact pool and minutes, account-wide. Lives here because this repo is public and therefore never metered, so it keeps running when a $0 budget pauses the private repos. Needs the `CI_BUDGET_GITHUB_TOKEN` secret; a missing or expired one is **exit 2, never a green 0-byte report** |
| `phone-qa.yml` | PR on UI paths (`src/**` and `app/**` `.tsx`/`.css`, `tailwind.config.*`, `index.html`, `public/**`), `package.json`/lockfile, `vite.config.ts`/`vite.chunks.ts`, `react-router.config.ts`, `scripts/_serve-build.mjs`, its own files and the build smoke's; dispatch | **Job `build-smoke`** (since #747, 2026-10-13): a PRODUCTION build with the fake Supabase baked in, served as Vercel serves it (`playwright.build.config.ts`, `tests/e2e-build/`); fails on an uncaught page error, a visible skeleton / "Loading..." after 8 s, or missing route content on `/parties`, `/event/<uuid>`, `/organisers/<slug>`. The chunk-cycle class itself is caught earlier and everywhere, by `vendorChunkCycleGuard` (`vite.chunks.ts`), which fails any client build (CI's perf-budget build on every PR, and Vercel's deploy) on a static import cycle through a vendor chunk. **Job `phone-qa`**: the phone suite (`playwright.phone.config.ts`, `tests/e2e-phone/`) at 390x844 and 360x640: organiser Save bar (inside the screen, above the BottomNav, Save hit-testable, pinned on scroll; direct load AND in-app navigation), axe colour contrast as a shrink-only ratchet (`tests/e2e-phone/axe-contrast-baseline.json`), no horizontal scroll, no fixed bottom layer covering another's controls. **No secrets**: SSR routes render from a fake Supabase (Node `fetch` preload for the dev server + `page.route()` in the browser, one fixture module) |
| `phone-qa-section.yml` | PR (opened/edited/synchronize) | A UI-path PR body must carry `## Phone QA` with `Sizes checked` (a WxH), `Walked`, `Not verified`; non-UI PRs pass. Parsing and scope: `scripts/check-pr-phone-qa.mjs`, tests in `tests/phoneQaSection.test.ts` |

## Migration authority history

Moved from the root CLAUDE.md (2026-10-02).

The rule was introduced in May 2026 after collapsing 139 Website-origin migrations
into admin (97 ported, 42 dispositioned). Admin commit b0c8c4f5; rollback tags
`pre-migration-collapse-website` / `pre-migration-collapse-admin`.

Why the contract-check count is never pinned in prose: it drifted twice over
&mdash; CLAUDE.md read "66" while the workflow held 72 check steps and its own
comments had reached #67. A number copied into prose has no writer maintaining it.
