# Brief: winners wall on /raffles (Website repo, behind a flag, OFF)

Owner approved "build this" 2026-12-05. One branch, one PR.

Size: 5 files, 380 lines

Flag OFF = page byte-for-byte as today. Mockup of record (look + states): https://claude.ai/artifact/LjVr9tsfKG9VirJpUhw6jS

## Step 0: INVENTORY.md first (before any code)
Write `docs/briefs/winners-wall-INVENTORY.md` (this file counts as the 6th file only if committed; keep it in the PR body instead if the 5-file limit binds). List, with file:line: every field, state and option the current /raffles page shows (RaffleRedesignA.tsx sections, WinnerMedal, openNights carousel, the admin app's raffle winner fields via `raffle_public_board_v1`, the public profile route the medals link to), every state of the new wall (empty, one, many, loading, error, no photo, no slug), and GAPS (anything the contract cannot supply). End with a coverage count: "N of N inventory rows have a test or a stated reason". Then build.

## Goal
A public "Winners" wall UNDER the open raffles on the live /raffles variant (`src/components/raffles/RaffleRedesignA.tsx`, rendered by `src/pages/Raffles.tsx`). Do NOT change how events, nights, profiles or the existing "This week's winners" medals section (RaffleRedesignA.tsx ~279-292) show. Add the new section after it, before the footer.

## Flag
Add `raffleWinnersWallPage` in `src/lib/featureFlags.ts`: `import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_WALL_PAGE === 'true'` (read only when the redesign variant is on, like its neighbours). Default OFF.

## Data (RPC is being built in parallel in the admin repo; contract is FIXED)
`supabase.rpc('raffle_winners_wall_v1', { p_limit: 20, p_before_at, p_before_id })` returns jsonb:
`{ winners: [{ winId, firstName, avatarUrl|null, profileSlug|null, nightTitle, nightDate("YYYY-MM-DD"), wonAt }], next: { beforeAt, beforeId } | null }`.
Call it untyped (cast); the generated types will not have it yet. Write a defensive parser (`parseWinnersWallPage`, like `parseRaffleBoard` in src/lib/raffleBoard.ts): bad/missing fields are dropped, never throw.
Use `useInfiniteQuery` (@tanstack/react-query already in use), `getNextPageParam` from `next`, 20 per page, an IntersectionObserver sentinel (rootMargin ~400px) to fetch the next page. Falls back to a "Show more" button if IntersectionObserver is undefined.

## Files (suggested split)
1. `src/lib/featureFlags.ts` (flag)
2. `src/lib/raffleWinnersWall.ts` (parser, query hook, card text helpers)
3. `src/components/raffles/RaffleWinnersWall.tsx` (+ its styles inline or via existing rd- classes / a small block in the file `RaffleRedesignA` already imports its CSS from: find it, add the `.rdw-*` rules there only if it is not a 6th file; else inline style objects)
4. `src/components/raffles/RaffleRedesignA.tsx` (mount, flag-guarded)
5. `src/components/raffles/__tests__/RaffleWinnersWall.test.tsx`
If 5 files is not enough, STOP and write a handover; do not widen.

## Card (exact values from the mockup; dark gold theme, tokens already exist as rd- vars: acc #FFA600, hot #FFD58A, ink #FBF4EA, muted #A99C88, line #32271A, card #130E09, display font Georgia italic)
- Section heading "Winners": `font: italic 900 22px/1.1 Georgia,'Times New Roman',serif; color:#FFD58A; margin:14px 0 8px`. Use the page's existing `rd-h2` if it renders identically; else these values.
- Card `.w`: `display:flex; align-items:center; gap:12px; background:#130E09; border:1px solid #32271A; border-radius:10px; padding:10px; margin-bottom:8px; min-height:64px`.
- Avatar `.av`: `flex:none; width:48px; height:48px; border-radius:50%`. With photo: `<img>` object-fit cover, same circle, alt "" (name is in the text), `loading="lazy"`, `decoding="async"`. Photo fails to load (onError) = switch to letter circle.
- Letter circle (no photo): `display:grid; place-items:center; font: italic 900 18px Georgia,serif; color:#2B1600; background: radial-gradient(circle at 35% 30%, #FFE9BD, #FFA600 58%, #B86A00)`. Letter = first letter of firstName, uppercased. Three tints rotate by a stable hash of the firstName: gold (above), violet `radial-gradient(circle at 35% 30%,#E7D7FF,#8E6BD6 58%,#4B2D8F)` with color #fff, green `radial-gradient(circle at 35% 30%,#CDEFE0,#3FA97C 58%,#1D5C42)` with color #fff.
- Name line: `font: italic 900 17px/1.15 Georgia,serif; color:#FFD58A; display:block` = firstName.
- Line 2: `color:#FBF4EA; font-size:13px; line-height:1.3; display:block` = "Won a free night" (the site's own wording, RaffleRedesignA.tsx:245).
- Line 3: `color:#A99C88; font-size:13px; line-height:1.3; display:block` = `${nightTitle} · ${weekday d Mon}` e.g. "Friday Social · Fri 28 Nov" (London date from nightDate; use `&middot;` entity in JSX; full weekday names are preferred where space allows, but the mockup uses the 3-letter form: use the mockup).
- Tap target: whole card is a `<Link to={profile path}>` ONLY when `profileSlug` is set (find the existing profile route/helper the medals use, `WinnerMedal`, ~line 119; reuse it, and the existing `emitProfileView` rule if the medal does). No slug = plain `<div>`, not tappable, no hover style. Min height 64px.
- Loading first page: 4 skeleton cards `.sk`: `height:64px; border-radius:10px; border:1px solid #32271A; background:linear-gradient(90deg,#130E09,#1d1610,#130E09)`, pulse animation only inside `@media (prefers-reduced-motion:no-preference)`.
- Loading more: one line `Loading older winners…` (`text-align:center; color:#A99C88; font-size:12.5px; padding:8px`). Use `&hellip;`.
- Empty (zero winners): section heading + line "No winners yet. Enter and you could be first." (same muted style, centered, padding 10px, border 1px solid #32271A, radius 10px) and NO second join button needed if open nights show above; if no open nights are shown, no button either (keep simple).
- Error on first page: the bordered box `border:1px solid #32271A; border-radius:10px; padding:10px; text-align:center; color:#A99C88` with "Couldn't load winners." and a `Try again` button (`min-height:44px; padding:0 18px; border-radius:999px; background:#FFA600; color:#150B00; font:800 14px system-ui; border:0`). Error on a later page: keep all loaded cards, show the same box under them. NO end-of-list line. The whole section is hidden when the first page errors AND there is nothing to show? NO: show the error box (never a blank hole).
- Use `&rsquo;`, `&hellip;`, `&middot;` entities in JSX, never raw Unicode punctuation (repo rule). Tap targets via explicit px (html font-size is ~13.5px on phones).
- No text before a photo loads is held back: text renders first, photos lazy.
- Scroll restore: the query cache (React Query) keeps loaded pages when the user taps a profile and presses Back; set `staleTime` ~60s and do not reset on remount. The page must not jump to top on Back (check how /raffles handles scroll restoration today and do not break it).

## Rules the code must satisfy
- Never show surname, last initial, phone, or any id. Only the RPC fields above.
- Flag OFF: component not mounted, hook not called, zero network calls.
- Cards keyed by `winId`. Dedupe by `winId` across pages.
- Strip on the event page is NOT in this brief (separate job). Do not touch `src/modules/event-page`.
- "Winners ever" orb is NOT changed.

## Tests (vitest, table-driven)
Shapes: empty / one / 20 (has next) / second page appended / first-page error / second-page error keeps list / photo / no photo (letter + tint stable per name) / photo onError falls back to letter / slug present = link, absent = not a link / flag off = nothing rendered, rpc not called / parser drops bad rows. Run new tests against a deliberately broken version first (bug-fix rule not needed for new code, but show one red-then-green).

## Check (repo rules, CLAUDE.md)
Run every CI step that applies locally: `npm run lint`, `npm run test:unit` (new + raffle tests), typecheck, `scripts/check-*` that apply, `npm run pre-ship`. Files over 2 KB go through `scripts/safe-edit.py` / `safe-write.py` (the hook prints the exact call). `src/pages/Raffles.tsx` and `RaffleRedesignA.tsx` are > 2 KB.
"Verified on real data" block in the PR body with an honest "Not verified" (the RPC may not be applied to prod yet: then say tests ran against mocked RPC rows shaped like the contract; do NOT claim a prod walk). Browser walk at 390x844 with RPC mocked is welcome but optional; the orchestrator walks the flag-on preview before merge.

## Not in scope
Event-page strip, signup/sign-in photo step, board RPC, "Winners ever", T&Cs text, migrations.

## Finish
Commit subject ends `[worker-done <ticket>]`. PR title: "feat(raffles): winners wall on /raffles (flag off)". Push early.
