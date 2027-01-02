# Brief: WEBSITE: one link per person, the screens
Brief-version: 2
Branch: claude/one-link-draw
Fix-of: #4045
Lane: careful, Opus. Repo 123constante/bachata-website. Push to the existing PR.
Size: 15 files, 1500 lines
Design: https://claude.ai/artifact/QAzHCbUP6FA7pT5VCgfdeA

## Inventory first
Before code, write docs/design/one-link/INVENTORY.md: one row per drawn case in SPEC.md (28), with the app file that shows it and a coverage count (X of 28). No case may be left without a row.

## Goal
One private WhatsApp link per person hands over their teacher page plus organiser pages, so more people finish their profile. The owner approved the drawing. It is FROZEN: build it exactly. No switch.

## What main lacks
- changes: a link page and owner list for one link per person -- grep: admin_issue_person_link_v1

## Read
- Drawing (on this branch): prototype/one-link/ (main.tsx, screens/). Run `git merge origin/main` first.
- Spec: `git fetch origin brief/one-link-web && git show FETCH_HEAD:docs/design/one-link/SPEC.md` (exact CSS, sizes and text per case; grep it by case, it is large).
- Database: already LIVE on production (admin#3993). Do not write SQL.
- Never run `gh api`: it sits on a permission prompt forever in this repo. Read with git.

## What to build
Screen files only show things; data sits in its own files. Move the exact prototype screen files and CSS into the app (small additions allowed, no rewrite). The prototype imports them from their new place.
1. Owner list: src/modules/teacher-claim/AdminPeopleWaitingPage.tsx. Ticked suggested pages, team-list pages unticked and labelled, "Add a page", pages with no owner, share by WhatsApp (share sheet, else copy), "New link" starting from the live link's pages. A person can have 5 suggested pages: cap ticks at 4 (the teacher page counts).
2. Link page at /claim/person/:token: "This is me", who you are signed in as with switch, existing email code sign-in, then "They're yours now" (or "The rest is yours"). "Finish my profile" goes to the existing question and page steps, asking only what is missing, one page at a time, then the existing account area. "Not now" leaves.
3. Dead link: one message for expired, replaced, undone, used or invalid, with the help link (LinkDead takes a help prop).
4. Undo: src/modules/teacher-way-in/UndoClaimPage.tsx handles /teacher-claim/undo/:id?link=1 from the owner email. A kept page (ticket sales) is named.
Old teacher and organiser links keep working.

## Contract (live functions, names and shapes exact)
- admin_person_links_list_v1(p_search text default null) -> {total, people:[{profile_id, name, city, roles[], has_photo, upcoming_classes, own, link_status none|open|expired, link_page_ids[], is_pair, pages:[{entity_id, name, why phone|email|team, ticked}]}], loose:[{entity_id, name, city, link_status, link_page_ids}], addable:[{entity_id, name}]}
- admin_issue_person_link_v1(p_profile_id uuid|null, p_entity_ids uuid[]) -> {ok, token, display_name}
- peek_person_link_v1(p_token) (anon) -> {status open|mine|used|revoked|expired|invalid, name, city, page_only, gets:[{kind teacher|organiser, name, city, photo_url}]}
- redeem_person_link_v1(p_token) -> {status redeemed|partly|already_mine|used|revoked|expired|invalid|email_unproven|rate_limited, got:[{kind, name, city, photo_url, missing[]}], missed:[{kind, name, reason taken|has_teacher_page}]}; missing codes: teacher styles, levels, years; organiser logo, kind
- admin_person_link_claim_v1(p_claim_id) -> {state ask|done|missing, email, gets:[{kind, name}]}
- admin_undo_person_link_v1(p_claim_id) -> {state done|already|kept|missing, kept_names[]}
Read supabase/functions and the generated types only to confirm; if a shape differs on production (read-only Supabase connector), follow production and say so in the PR.

## Files
- src/modules/teacher-claim/ (AdminPeopleWaitingPage.tsx, new person-link page, api file, moved screens and CSS, __tests__)
- src/modules/teacher-way-in/UndoClaimPage.tsx and its test; views/InviteScreens.tsx for the help prop
- src/components/AnimatedRoutes.tsx, src/lib/breadcrumbs (one route)
- prototype/one-link/ (imports only), docs/design/one-link/

## Do NOT touch
workflows (.github/**), .env*, src/modules/setup-profile/ (import it; if an edit is unavoidable, make the smallest one and name it in the PR body).

## Six situations (build and test each; the reviewer ticks each)
- Signed out: link page shows names only, never phone or email; claim asks for sign-in.
- No signal: every call shows the standard error with retry; ticks, search text and typed answers stay.
- Reload or Back: comes back where they were; claimer gets "mine" and their pages.
- Second save: double tap on share, This is me and Undo is safe; already_mine is not an error.
- Account type: list, issue and undo are admin only; signed-in admin or other person can switch account before claiming; partly shows what was not handed over.
- Off or not loaded: loading state on every read; no switch; old links unchanged.

## Done when
One push; PR body has the "Verified on real data" block with an honest "Not verified"; lists every CI job step run; both widths 390 and 1280 checked; nothing spills sideways at 320; last commit subject ends with the [worker-done ...] marker.
