# Brief: Home ticket section becomes one card (Website, flag off)

Branch: claude/home-one-card
Size: 5 files, 330 lines
Lane: normal (look + words only, no money, no save, no DB). Builder: Sonnet.
Owner: "Don't you think this is too much cognitive information? Maybe it should just be one card for the tickets, nothing else, because it's obvious." Owner clicked "Build this: Keep (new switch)" 2026-12-12. Mockup is FROZEN: any change to it needs the owner's click.

## Read first (do not build from a description)
Fetch with `git fetch origin brief/home-one-card && git show FETCH_HEAD:<path>` (never run `gh api`):
- `docs/design/home-one-card-mockup.json` (key `html`) = the frozen mockup source (11 cases: tabs 1..11, each shows "Now" and "New"). The "New" block is the target. Exact CSS, sizes and words are in it.
- `docs/briefs/home-one-card-spec-one-ticket.json`, `-tonight.json`, `-loading.json` = measured boxes and computed styles at 390x844 for the New card.
Use the live poster fonts and colour vars already in `poster/posterStubs.css` (mockup fonts are stand-ins); take sizes, weights, spacing and words from the mockup. html font-size is ~13.5px on phones: use explicit px.

## Step 0: INVENTORY.md first (before building)
Write `docs/briefs/home-one-card-INVENTORY.md`: every field, state and option the Home ticket section shows today (the current Website only; admin and the public page do not render it): file:line, today's words, and the mockup case that replaces it (11 cases). Known: `PosterStubs.tsx` (Stub, GhostStub, pile, fan, fanbtn), `PosterHomePlain.tsx:88-103` (loading, hero kick/title/date), `PosterHome.tsx:30-36,99-119` (Hero, stamp), `ticketCardStatus.ts` status lines. List GAPs (a state the mockup does not cover). End with a coverage count (states covered / states found).

## Flag
`VITE_ENABLE_HOME_ONE_CARD`, ON only when exactly `'true'`. Export `HOME_ONE_CARD_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_HOME_ONE_CARD === 'true'` (a function read at call time, like `PARTY_WEEK_ENABLED()`, so tests can stub env) from `poster/PosterStubs.tsx`. Flag off = byte-for-byte today's markup and classes everywhere below.

## What changes when ON (all under `src/modules/dancer-app/screens/home/poster/`)
1. `PosterStubs.tsx` + `posterStubs.css` (card contents). Layout stays: QR left (column 132px, dashed divider), text right.
   - Remove "Admit one", the big `1/1`, "for you / for a friend".
   - Right side top to bottom: optional red mono line; event title (20px, weight 800, 2-line clamp); short date `Sun 20 Dec` italic (when the event is today, red "TONIGHT" then ` · ` before it); ticket name (`typeName`, unchanged); `DOOR CODE` label + code at 24px mono, never shrinks.
   - Red line: `1 of N` only when several tickets are fanned out (index of this ticket); the folded pile card shows `N tickets · this one's yours` (use `&rsquo;`) instead of the old red count chip + "This one is yours". One ticket: no red line.
   - New optional props on `PosterStubs`: `todayKey?: string`, `youreBooked?: boolean`. Short date from `dateParts` (`screens/nights/nightsDates.ts`) or existing helpers; today test uses `todayKey` (London date). Missing/invalid date: omit the date line, never print "Invalid".
   - Status cards (refunded, cancelled, used, passed): same stamps, same dimmed QR, same words as today (`ticketStatusLine`), plus the title/date/ticket name above. Used/past stamps stay ink.
   - Ghost (loading): grey bars where title, date, ticket name and code go; no words (no "Admit one", no "Door code").
   - `youreBooked`: render `<div className="booked">You&rsquo;re booked.</div>` under the card(s), 13px, muted colour, margin 12px 2px 0.
2. `PosterHomePlain.tsx` (the owner's normal Home): when ON and `ticketNight`, render NO hero (no kicker, no title, no date line); only `<PosterStubs tickets todayKey={todayKey} />`. The no-ticket "next night" hero and everything else stay exactly as today. Loading with the flag ON renders `<PosterStubs tickets={[]} ghost />` instead of plain "Loading…" (keep `role="status"` wrapper and the `data-testid="poster-plain-loading"`).
3. `PosterHome.tsx` (after-pay `?o=` page): when ON and the ticket view is shown: no `Hero` name/date; if any ticket is valid render nothing above the card and pass `youreBooked`; if all finished keep only the small red kick "Last night out" (no name/date, they are in the card). Hint lines, party picker, profile nudge, rate box: unchanged. Pending/failed/other views unchanged.

## Tests (new file only, existing tests stay untouched and must stay green with the flag unset)
`poster/__tests__/PosterStubsOneCard.test.tsx`, table-driven, stubbing env ON: one valid; 3 spread ("1 of 3", "2 of 3", "3 of 3"); pile (text `3 tickets · this one's yours`); mixed ticket names; long title (2-line clamp class present); today (`TONIGHT` shown) vs not; refunded; cancelled; used; passed; loading ghost (no "Admit one"); `youreBooked` line present only when passed; missing date no "Invalid"; flag unset = old markup ("Admit one" present, no `1 of`). Also assert `PosterHomePlain` flag ON has no `.hero` with a ticket and `PosterHome` flag ON shows "You're booked." under the card.

## Rules
- Entities in JSX (`&mdash;`, `&rsquo;`, `&middot;`), never raw Unicode punctuation. Source over 2 KB: use `scripts/safe-edit.py` / `safe-write.py`.
- Max 5 files (the 4 source files above + the one test file) and 400 lines. If it does not fit, stop and say so; do not split on your own.
- Do not merge. PR body from `~/.claude/docs/pr-body-template.md` style: list every case of the grid (11 mockup cases) and what each shows; "Verified on real data: not verified (no prod access); flag off by default".
- Handover: `docs/briefs/home-one-card-handover.md` (what was built, what was not).
