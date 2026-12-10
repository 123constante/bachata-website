# BRIEF S2.3 (Website): the "+ New event" start screen: no organiser page, locked page, one-tap page picker, behind switch `organiserDraftV2` (OFF)

Branch: claude/organiser-s2-3-start-screen (new branch from main; S2.2 = website#2963 and S2.2b must be on main: check `git log origin/main --oneline -5` names both, else STOP). Model: opus. Kind: ui (routing: deep review). Switch in code: `flags.organiserDraftV2` (`src/lib/featureFlags.ts:141`), same switch as S2.2.

Size: 5 files, 400 lines

## Why
Owner-approved mockup (new event page v23) changes the first thing an organiser sees after "+ New event". Today (`src/modules/organiser/p3/new/CreateFlow.tsx`, default export `CreateFlow`, about lines 592-651 on main):
- no organiser page: a card "Set up your page first" with one link;
- page not live: a card "You cannot start an event yet", shown only AFTER the kind step, with no way to reach the team (the words say "Ask the Bachata Calendar team." and no control does it);
- 2 or more pages: `PageStep` (about line 105), a radio list plus "Continue", asked AFTER the kind step.
New, switch ON only: these three are decided FIRST, before the kind step, and the picker is one tap. Switch OFF: byte-identical to main.

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) every branch of `CreateFlow()` and which URL params reach it (`at`, `kind`, `o`, `page`), plus `afterKind`, `backOf`, `needsPagePick` (`pageModel.ts`), `P3_PATHS.createFor/createStep` (`p3/shell/paths.ts`);
(b) what `/organiser .../start` (`P3_PATHS.start`) offers: is there one entry or separate "find/claim my page" and "make a new page" entries, with their URLs;
(c) the shared status mapping `src/modules/organiser/shared/organiserStatus.ts` (`newEventBlock`) and every reader of `createBlock`;
(d) how other organiser screens build a WhatsApp link to the team that carries a message (grep `askTeamLinks`, `WHATSAPP_GET_LISTED_URL`, `whatsAppWith`, `wa.me` under `src/modules/organiser` and `src/lib/contactLinks.tsx`); reuse that helper, never a new number or URL;
(e) every entry point that links to New event (grep `P3_PATHS.create`, `createFor(`, `createForFormat(`) and which params each passes;
(f) read-only shape survey with the Supabase connector (SELECT, counts only, no personal data): organiser pages per login (1, 2, 3+, max), pages per lifecycle_status, logins whose every page is not live, logins with a mix of live and not-live pages. Paste under `## Verified on real data`.
End with a coverage count line: `covered N of M, GAP K`, and list each GAP.

## Screens (switch ON). Words are exact. CSS values are pasted from the mockup: use them as px, never rem.
Common: inside the existing `Frame` (title "New event", back to Events). Title block: font-size 23px, font-weight 700, text-align center, margin 24px 0 16px. Stack: display flex, column, gap 10px. Reason line: font-size 17px, text-align center, margin 0 0 8px. Main button: display block, width 100%, min-height 52px, background #1d0a03, colour #fff, border-radius 14px, text-align center, font-weight 700. Second button: display block, width 100%, min-height 48px, border 1.5px solid #e8e2dc, border-radius 14px, text-align center, font-weight 600. Small note: font-size 13px, colour #6b5f57, text-align center, margin 0. Trap: a button rule that sets `font: inherit` after `font-weight` resets the weight (S2.1 nit N3): set font-weight last and assert it in a test.

1. No organiser page (`organisers.length === 0`). Title "First, your organiser page". Reason "Every event shows under your organiser page." Main button "Find my organiser page", second button "Make a new organiser page". Each goes to the entry found in inventory (b). If the start screen has only ONE entry and no URL tells find from make: show ONE main button "Set up my organiser page" to `P3_PATHS.start`, no second button, and say so in the first line of the PR body. Never two buttons to the same place.
2. No page can take an event (every page has a non-null `createBlock`). Title "Ask the team". Reason: the short reason for the selected page WITHOUT the "Ask the Bachata Calendar team." sentence, from the shared mapping (add ONE field `newEventWhy` to `organiserStatus.ts`; `newEventBlock` stays `newEventWhy + ' ' + ASK` so old readers are unchanged; for paused/ended/archived/unknown it reads "<name> cannot take new events right now."; for draft "<name> is not live yet, so it cannot take events."). Main button "Message the team": an `<a>` to the team WhatsApp link from inventory (d), message text `Hi! My organiser page <name> cannot take new events. Can you help?`, `target="_blank" rel="noopener noreferrer"`. Second button "See my organiser page" to `P3_PATHS.youPage`.
3. Two or more pages and no valid `o` in the URL. Title "Which organiser page is this for?". One tile per page, one column, gap 8px: border 2px solid #e8e2dc, border-radius 18px, min-height 76px, text-align center, font-weight 800, font-size 17px, padding 6px; inside, a column with gap 8px and padding 8px 0: an initials circle (30px by 30px, border-radius 50%, background #0f766e, colour #fff, font-size 12px, font-weight 700, first letters of the first two words, upper case, `aria-hidden`) above the page name (`overflow-wrap: anywhere`). Under the tiles the small note "You run more than one organiser page. The event shows under the one you pick." ONE tap on a tile goes straight on (no Continue): to the kind step with `o` set to that page, keeping any `kind` already in the URL (then straight to the form). A page that cannot take events is a disabled tile (`disabled`, `aria-disabled`, colour #6b5f57) with the line "Cannot take new events right now" (13px) inside it; if every page is like that, show screen 2 instead. Tiles are `<button type="button">`, list has `role="list"`; test ids `p3-new-pick`, `p3-new-pick-row` with `data-org`.
4. With a valid `o` and 2 or more pages, the kind step shows the small note "For <page name>" under its title (13px, #6b5f57, centred). One page: no note.
Old `PageStep` and the late "You cannot start an event yet" card stay for switch OFF only. With the switch ON a URL `?at=page` redirects to the new picker (no dead route), and a direct form URL for a blocked page shows screen 2.

## Files (max 5)
1. `src/modules/organiser/p3/new/StartGate.tsx` (new): pure function `startGate(organisers, o)` returning `none | blocked | pick | go` plus the three screens. No data fetching of its own.
2. `src/modules/organiser/p3/new/CreateFlow.tsx`: smallest wiring only (switch ON calls the gate before the kind step; "For <name>" note). Do not move or reformat existing code: S2.2b just changed this file.
3. `src/modules/organiser/shared/organiserStatus.ts`: the one new field `newEventWhy`.
4. `src/modules/organiser/p3/new/create.css`: the classes above, scoped under the new test-id wrappers, explicit px.
5. `src/modules/organiser/p3/new/__tests__/startGate.matrix.test.tsx` (new): table-driven, every row of: pages 0 / 1 live / 1 draft / 1 paused / 1 unknown status / 2 live / 2 with one blocked / 2 all blocked / 3 / 12 (long list) x `o` absent / valid / unknown id / id of a blocked page x `at` kind / page / form x switch OFF / ON. Assert screen shown, exact words, each link target, one tap navigates with `o`, disabled tile does nothing and says why, WhatsApp href matches `^https://(wa\.me|api\.whatsapp\.com)/` and carries the page name, a 60-character page name with no spaces wraps (class present), switch OFF renders exactly what main renders (old test ids `p3-new-no-page`, `p3-new-page`, `p3-new-blocked`), `organiserStatus` old fields unchanged for all five states.
If more than 5 files or 400 lines: STOP, deliver screens 2 and 3 only, and say so in the first line of the PR body.

## Rules
Switch OFF at merge. ASCII only in JSX; entities for punctuation (`&rsquo;`, `&hellip;`). No new dependency, no admin/DB change. Say "organiser page", never bare "page", in every new word shown. No copy that points at a control that is not on screen. A stored draft (`DRAFT_STORE_KEY`) is never cleared by the picker: picking a page then Back keeps what was typed. Do not touch the density-excluded calendar files. Roles: the list in `useOrganiserChoice` is what the login may act on; do not add a role rule here (owner, manager see the same; note in the PR body what a contributor and an interim manager see, from the code, not a guess).

## Failure list (test each, name each test in the PR body)
Home still loading (old loading card); home failed (old error card + retry); offline with cached home; `o` names a page the login lost access to; `o` names a blocked page; page becomes blocked between picker and form; 2 pages then one removed (falls to one-page path, no picker); Back from the kind step after a pick returns to the picker, not a loop; deep link `?at=form&kind=...` with 2 pages and no `o` lands on the picker and keeps `kind`; reload on the picker; "off again": switch OFF after a pick with `o` in the URL still opens the old flow.

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser/p3/new src/modules/organiser/shared` green; `npm run lint` chain links green (eslint tail is informational). PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, `## Phone QA`, no "TO FILL". Say plainly what you could not walk at 390x844.
