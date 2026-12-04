Branch: claude/build-community-page
Size: 5 files, ~390 lines
Brief-version: 2
Model: opus

# Build "Meet the Community" page behind flag communityPage (default OFF)

Owner said "build this" (2026-12-04, whole page). The locked mockup is `docs/design/community-locked-mockup.html.md` (an HTML file with a .md name; the page between the `<style>` and the end of the script is the whole spec). The mockup is the WHOLE spec: copy its CSS values exactly (sizes, colours, radii, motion), never reinterpret them. With the flag OFF the site must not change at all.

## Step 0: INVENTORY.md first (before any code)
Write `INVENTORY.md` in the PR branch root (delete it before the last commit, paste it into the PR body). List every field, state and option from: (a) the mockup, (b) the current `src/pages/Dancers.tsx` (what it shows, loads, tracks: file:line), (c) the AllProfiles page and `get_all_profiles_v1` (file:line), (d) the admin app only if a field is missing. Mark each row KEEP / NEW / GAP. End with a coverage count "N of N rows built". Do not draw or build before this exists.

## What main lacks
- `/dancers` shows only dancers (Dancers.tsx); no page mixes dancers, DJs, teachers and organisers. -- grep: communityPage
- No top strip sends visitors from this page to the Teachers, DJs and Organisers pages. -- grep: CommunityStrip
- No flag for it. -- grep: VITE_ENABLE_COMMUNITY_PAGE

## The spec
1. Flag `communityPage` in `src/lib/featureFlags.ts`, `import.meta.env.VITE_ENABLE_COMMUNITY_PAGE === 'true'`, default OFF, one comment line.
2. `src/pages/Dancers.tsx`: when `flags.communityPage` is true render `<CommunityPage />` (new, early return placed so hooks order stays valid: put the switch in a thin wrapper component, not an early return after hooks). Flag OFF: byte-identical behaviour.
3. `src/modules/community-page/CommunityPage.tsx`: hero (title "Meet the Community" and the two buttons exactly as in the mockup; the destinations are the same ones today's Dancers page hero buttons use: reuse `HOME_ANNOUNCE_HREF` / `MEDIA_BOOKING_HREF`), then the strip, then ONE mixed grid. Layout via `GlobalLayout` with `buildBreadcrumbs` like Dancers.tsx. Keep `useSeo(buildSeoForRoute('dancers', ...))` unchanged.
4. Strip (same file): three swipe cards Teachers (gold, first), DJs, Organisers. Copy, 150px width, 12 / 9.5 / 11px text, 34px faces overlapping -9px, third card peeking, dots, glow / shine / slide-in motion and the one-time swipe nudge: all from the mockup, all motion inside `prefers-reduced-motion: no-preference`. Reuse the `.rd-car` snap pattern in the raffles redesign CSS if it matches. Card counts and faces come from real data (below), not constants. A card whose directory is closed (`teachersGate` in AnimatedRoutes, `flags.teacherDetail`, the organisers gate) is NOT shown. Card hrefs: `/teachers`, `/djs`, `/organisers` (the same hrefs as `peopleChipRows` in the PeopleChips module; reuse that function and its `open` rules, do not copy them).
5. Data (CRITIC FIX, owner picked 2026-12-04): the RPC get_all_profiles_v1 does NOT filter photo or active, and its dancer rows include every teacher and DJ. So: DANCERS come from the same query and badge filter today's Dancers page uses (active, has avatar, onlyDancers); DJ, teacher and organiser rows come from useAllProfiles() filtered to is_active true AND photo_url non-empty, de-duplicated by profile_id within a role. Never show a photoless or inactive person. Cell = round photo, name, role as plain text (mockup). Tap a person -> their profile via hrefForRole / dancerHref, and call emitProfileView as Dancers.tsx does. Keep the existing Dancers tests green (a nationality-flag matrix test imports the Dancers page). The test file must prove each filter (photoless, inactive, duplicate).
6. Rules: the design-density rule applies; px font sizes only (phone root is 13.5px); HTML entities in JSX for punctuation; files over 2 KB go through the safe-edit / safe-write scripts. No new migration, no RPC change, no new table.

## Situations (each needs a test)
- Loading: skeleton row of grey circles, never "No people yet".
- Read failed: one line with a Retry button; strip hidden.
- Empty (zero rows after the role filter): one line saying what to do ("Create a Profile" button).
- Over the API cap (100 rows): say so in the PR body; if `get_all_profiles_v1` caps, the grid shows what it gets and counts on cards come from the loaded rows (do not claim totals you cannot know). Mockup counts 32 / 27 / 53 are prod snapshot numbers, not constants.
- A person with no photo: initial letter circle. A very long name: two lines then clip.
- Slow phone: no layout jump when the strip appears; the strip has a fixed height.
- Reduced motion: no motion at all, cards still swipe.
- Duplicate person in two roles (e.g. Daniel Carbonero is DJ and teacher): one cell per role row as the RPC returns it, no crash on duplicate React keys (key = role + profile_id).

## Files
- `src/lib/featureFlags.ts` (edit, 2 lines)
- `src/pages/Dancers.tsx` (edit, thin wrapper switch)
- `src/modules/community-page/CommunityPage.tsx` (new, ~250 lines, strip inside)
- `src/modules/community-page/communityModel.ts` (new, ~60 lines: role filter, per-role faces and counts, hrefs)
- `src/modules/community-page/__tests__/communityPage.test.tsx` (new, ~80 lines: keep-list + every situation above, table-driven)

## Prototype checklist
- [ ] Hero: title and two buttons exactly as the mockup
- [ ] Strip: 3 cards, Teachers gold and first, 150px, third card peeks at 390px
- [ ] Each card: faces (4), title, description + count, "Open directory" button
- [ ] Dots follow scroll; one-time nudge; cancels on touch; none under reduced motion
- [ ] Glow, shine, slide-in, face pop: only under no-preference
- [ ] Grid: 4 columns, round photos, name, role text
- [ ] Nothing below the grid (no footer pills block)
- [ ] Flag OFF: /dancers unchanged (existing Dancers tests still pass)

Any tap that leaves the prototype (old page, today's screen) = not done. End the handover with a TAP TABLE: button | destination | prototype/OLD. One OLD row = keep building. A prototype element you cannot build: STOP and write it at the top of the handover, never ship a "remaining differences" list as done.

## Finish
Run `npm run test:unit` for the new test and the existing Dancers tests, `npm run lint`, `npm run pre-ship`. Push the branch, open ONE PR "feat(community): Meet the Community page, flag communityPage OFF". PR body: INVENTORY coverage count, tap table, "Verified on real data" block with an honest "Not verified" (the 390x844 walk is done by the orchestrator on the Dell, flag on, not by you). Never merge. If `gh pr create` is refused, leave the handover doc and say so.
