# BRIEF S1-W2 (Website): "Page name" row and step, manager reason on Review, "No page yet" instead of endless loading

Brief-version: 1
Size: 5 files, 400 lines (tests may be a 6th file; keep the diff under 400 non-test lines).
Branch: claude/organiser-s1-w2-page-name (new, from main). Brief branch: brief/organiser-s1-w2-page-name. Model: opus. Kind: ui (saves: deep review). This is PR 2 of 3 (W1 = merged #3000; W3 = create flow + Status sheet, NOT in this brief).
READ THE BRIEF WITH `git fetch origin brief/organiser-s1-w2-page-name && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s1-w2-page-name.md`. NEVER run `gh api`.
Check first: `git log origin/main --oneline -5` must show W1 (`S1-W1 ... #3000`), else STOP. `git grep -n "org_name" origin/main -- src/modules/organiser/p3/onboarding` must show no REVIEW_ROWS entry.

## Why
Server switch `organiser_new_rules` (DB row, read by W1 as `new_rules` on the status object) is OFF today and will be flipped ON later. When ON the server list is: `org_name`, `org_city`, `contact_confirm`. `REVIEW_ROWS` (pageModel.ts ~338) has no `org_name`, so `reviewRow()` falls to the dead-end label "org name". Also a manager gets no reason on Review, and a person whose page is not in the status answer sees endless loading.

All changes below are harmless with the switch OFF: `org_name` never comes from the server then (a test proves it: OFF lists unchanged).

## Change
1. Row. Add `org_name: row('Page name', 'name-page')` to `REVIEW_ROWS` in `src/modules/organiser/p3/onboarding/pageModel.ts`, plus a new `PageStep` value `'name-page'` (add it to `PAGE_STEPS` in OnboardingFlow.tsx:76, to `PAGE_COPY` with title 'Name your page', helper 'The name dancers see on the calendar.', reason 'Type a name to save.', and to `pageBlocked` with the same rules as `create-name`). Row sub-text stays "To do" (existing rule for page rows). Do NOT reuse the `create-name` step: it creates a page and goes on to `create-city`.
2. Step. Rendered by OnboardingFlow like the other `needsPage` steps (add `'name-page'` to `DETAIL_STEPS`). One input (same markup, class `p3-ob-inp`, `maxLength={NAME_MAX + 20}`, `autoComplete="off"`, placeholder "Page name", prefilled with the held page name), one footer button "Save". Save sends the SAME write the Settings rename uses: `organiser_profile_update_p5_v1 { p_organiser_id, p_patch: { name } }` (pageApi.ts:129; reuse that function, do not write a second one). Diff-first: unchanged name sends nothing and the button is off with the reason "Change the name to save it.". Success: invalidate `PAGE_STALE_KEYS` + `['p3-ob-status']`, go back to Review (`pageRowExit`: add `name-page` to `pageRowPath` so Back and the % bar behave like the other single-step rows).
3. Errors keep the typed name in the box and show text under it (role="alert", class `p3-ob-err`):
   - `organiser_name_taken`: "Another organiser page already has that name. Try another."
   - over 80 letters (client check first, same count as `NAME_MAX`): "That name is too long. Use 80 letters or fewer."
   - `permission_denied`: "Only the owner or a manager can rename this page."
   - signed out (401 / PGRST301 / authentication_required): reuse the existing sign-in refusal path of the Settings rename.
   - network or anything else: "No signal. Your text is kept. Try again."
   Double tap sends once (button disabled and shows "Saving&hellip;" while the write runs; entity in JSX). Look at SettingsSheet.tsx:36-64 for how the rename already handles these; reuse its error mapping if it has one.
4. Manager reason on Review. A manager (or any seat that is not `owner`) cannot put a page live (server: owner only). On Review, when the person's seat on THIS page is not owner and the page is not live: Go live stays grey (`aria-disabled`) with the reason line "Only the page owner can put this page live." (existing text of the `not-owner` refusal in `goLiveRefusalCopy`; reuse the constant). The seat comes from the home read already loaded in OnboardingFlow (`useP3Home`, `Seat = 'owner' | 'manager' | 'contributor'` in dash/dashModel.ts:8; confirm the home data carries a seat per page, else STOP and say so in the PR). Seat unknown (home not loaded) = today's behaviour. Admin who is not the owner: unchanged.
5. "No page yet". OnboardingFlow.tsx ~:229-239: with `orgId` set, `!rs` while `status.isSuccess` means the status answer has no row for this page (member pair with no page row). Today: loading forever. Change: when `status.isSuccess && !rs`, return the existing `failed('page', 'You don\u2019t have a page yet. Find or create one first.', ..., 'No page yet')` screen with its Home action. Loading stays while status is pending.
6. Test F3 (from W1 review): unit test that `pageApi` `REAL_PAGE_READS.status` calls rpc `organiser_new_rules_on_v1` and REJECTS when that call errors (never guesses OFF). Same for `statusQuery.ts` if W1 did not already pin it.

## Exact look (mockup https://claude.ai/artifact/BiXDiPNQtThqLeRR9CdJsW v2; file C:/Users/ecual/.claude/plans/organiser-s1-switch-mockups/organiser-s1-switch.html)
Use the SAME classes as existing steps (`p3-ob-t`, `p3-ob-inp`, `p3-ob-btn`, `p3-ob-err`). No new CSS unless a class is missing. Values to match (read page.css / onboarding.css; change nothing that already differs, list differences in the PR body): title 24px weight 800 colour #a8461a; helper 14px #5f5248; input min-height 52px, radius 999px, padding 0 20px, 17px, border 1px solid #8a7d71; error 14px weight 600 #b3261e; reason line 14px #5f5248 centred; button min-height 52px, radius 999px, 17px weight 700, background #f0703a, text #1d0a03; disabled button background #f1ebe5, text #5f5248. Phone 390 wide. Tap targets in explicit px (html font is ~13.5px on phones).

## Do NOT
- Touch the create flow, Status sheet, goLiveKeys.ts, profileLeft.ts, lifecycleModel.ts (W3).
- Add a Vite flag. Change anything when `new_rules` is false/absent.
- Edit `src/types/supabase.ts` by hand.

## Tests (table-driven, vitest)
- reviewRow('org_name') = "Page name", step 'name-page' (never "org name").
- Page name step: empty (button off + reason), unchanged (nothing sent), valid (one write, then Review, row gone), taken, 81 letters, no permission, signed out, offline, double tap (one write), slow answer; typed text kept in every error.
- Review: owner live/draft, manager draft (grey + reason), seat unknown (today's behaviour).
- No page row: status without the page -> "No page yet" with Home; status pending -> loading; status error -> existing "That didn't load".
- Existing matrices stay green (pageModel.matrix, reviewRows.matrix, graceCount.matrix, you.matrix).

## PR body
Use ~/.claude/docs/pr-body-template.md. "Verified on real data": say what is NOT verified (switch ON is off in prod; the flag-ON walk happens later on the Dell). List each file:line changed for the manager reason and the `!rs` check.
