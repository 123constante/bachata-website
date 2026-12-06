# BRIEF: organiser share buttons add ?ref=<code> (Website, S2 of 3)

Size: 5 files, 250 lines (tests included)
Lane: careful (shared links, organiser dashboard). Branch: claude/ref-links-website. Owner "Pro: staged" go-ahead 2026-12-06. Spec: owner plan FEATURE-organiser-ref-link, S2 only. S1 (capture + redirect keeps ref) is merged (#2892, flag VITE_ENABLE_REF_CAPTURE, ON in prod). S3 (numbers line) is NOT in this PR. No visible screen change: same buttons, same captions, only the copied/shared URL differs.

## Scope change after critique (owner picked "Pro: event links only", 2026-12-06) — overrides anything below
- NIGHT links only. Do NOT wire `you/YouScreen.tsx` (page link `/organisers/<id>`): the tag is only read by event-view and ticket-tap writers, and sessionStorage is per site, so a page link rarely carries it.
- `r4/R4HomeV2.tsx` is LIVE (R4Home renders it behind `flags.organiserHomeV2`): wire it.
- `v2/EditorV2.tsx` night link already has `?occurrenceId=<id>` for weekly nights: `withRefCode` must append with `&` then (test it).
- Call `useP3ShareCode(pageId)` on screen mount (enabled only when `flags.refLinks`) so the code is cached before the tap (staleTime 5 min). Never block the share on it.
- Check `screens/EventPage.tsx` `ShareRow` (`navigator.share` on the public event URL, `shareOf` in `data/eventPage.ts`): wire it only if a live organiser route reaches it and the viewer can be a manager; otherwise leave and say so.
- Size now: ~80 lines in ~4 files.

## Goal
When an owner or manager of an organiser page shares a night or the page, the link carries `?ref=<their share code>`, so views and ticket taps from that link are tagged. Anyone else, or any failure, gets today's plain link. New switch, OFF by default: `refLinks`, env `VITE_ENABLE_REF_LINKS`, same pattern as `refCapture` in `src/lib/featureFlags.ts` (add to `.env.example` if flags are listed there).

## Read first (on origin/main)
- `src/modules/organiser/p3/dash/shareLinks.ts`: `pageLinkOf`, `nightLinkOf`, `shareText`.
- `src/modules/organiser/p3/data/analyticsV2.ts`: `shareLinkOf` (night link with ?ref), `fetchShareCode`, `parseShareCode`, `shareCodeKey`.
- `src/modules/organiser/p3/data/useP3Data.ts`: `useP3ShareCode(pageId)` returns `{share_code, disabled}`; the RPC refuses non-owners/managers (42501). `src/lib/refCode.ts` holds the code validity check (`^[a-z0-9]{6,12}$` after lower-casing): reuse its helper, no second regex.

## Build
1. Flag as above.
2. Pure helper in `shareLinks.ts`: `withRefCode(url: string, code: string | null | undefined, disabled: boolean | undefined): string`. Returns `url` unchanged unless the code is valid and not disabled; otherwise sets `ref` with URLSearchParams (keeps any existing query, replaces an existing `ref`). Both `pageLinkOf` and `nightLinkOf` outputs go through it. Use this for night links too so one code path exists; leave `shareLinkOf` untouched.
3. Wire the LIVE share call sites only. Prove each has an importer before editing (dead code exists here). Candidates on origin/main: `r4/R4Home.tsx` (~296, 337), `r4/R4Night.tsx` (~100, 104), `v2/EditorV2.tsx` (~125, feeds `NightHub` `shareLink`, which also feeds `GuestRow`; guest invite links must stay plain, see Do not: split the prop or wrap only the share sheet), `you/YouScreen.tsx` (~70). `r4/R4HomeV2.tsx` and `dash/DashView.tsx` `onSharePage`: edit only if reachable from `P3Routes.tsx`; otherwise leave and say so in the handover. In each: call `useP3ShareCode(pageId)` so that flag off makes NO RPC call (use the hook's `enabled` or a wrapper; keep hook order stable), then `withRefCode(link, data?.share_code, data?.disabled)`.
4. Loading, error, 42501, no data, disabled code: plain link, no message, no toast, button not disabled, share never waits on the lookup.
5. Caption text (`captionOf`) unchanged. Code never displayed as text.

## Tests (vitest)
- `withRefCode`: valid kept; upper-case lower-cased; too short/long/symbols/empty/null/undefined dropped; `disabled` true dropped; existing query kept; existing `ref` replaced; night and page URLs.
- Per wired screen: flag off = URL identical to today and `organiser_share_code_v1` never called; flag on + code = URL has `?ref=`; flag on + error / 42501 / loading = plain URL and share still works. Follow the nearest existing test style.
- Source-text test: the flag line exists in `featureFlags.ts`.

## Do not
Turn any switch on. Touch `useRecordEventView.ts`, `eventLinkClicks.ts`, `app/entry.client.tsx`, redirects, or any numbers line (S3). Add ?ref to guest or door invite links (`GuestRow`, `R4DoorInvite`, `ShareJoinLink`, `TeamSheet`, `AddSomeone`). Add a screen, button, or text. Store or log the code anywhere new. Edit `src/main.tsx` (dead).

## Definition of done
Unit tests green; `npm run lint`; `npm run pre-ship` as far as applicable. PR body "Verified on real data" block with honest "Not verified" (no phone walk; the orchestrator walks it on the Dell after merge with a real tagged link). Handover: files, test names, which call sites were live vs dead, Not verified.
