# REVIEW: website PR #2670 r1 (after-party box D2 under the Home ticket, flag VITE_ENABLE_PARTY_BOX off, Opus build)

Repo 123constante/bachata-website. Review branch `claude/review-2670-r1` from origin/main. Docs only: write `docs/review/2670-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 150 lines (the review doc).
Design: spec = the build brief below (approved mockup words P1a/P2/P3). No design work.

## What to review
`git fetch origin claude/party-box-home && git diff origin/main...FETCH_HEAD` (AfterPartyBox.tsx, afterPartyBox.css, PosterHome.tsx, PosterHomePlain.tsx, __tests__/afterPartyBox.test.tsx under src/modules/dancer-app/screens/home/poster/, plus docs/handover/party-box-home.md). Build brief: `git fetch origin brief/party-box-home && git show FETCH_HEAD:docs/briefs/party-box-home.md`. Put the PR head sha in the doc as `head <sha>`.

DB contract (read only): admin repo migration `supabase/migrations/20261201121024_afterparty_box_v1.sql` in 123constante/bachata-admin-11april (get_party_box_v1, join_party_from_ticket_v1). Supabase connector is read-only: SELECT only, never a write.

Depth: DEEP (screen with a save: join RPC). Check:
1. Flag OFF (either VITE_ENABLE_PARTY_BOX or PARTY_CHAT_ENABLED false) = no RPC call, nothing rendered; occurrenceId null/undefined/"" = no RPC. Plain Home and after-pay Home with the flag off render exactly as main.
2. Parse matches the RPC: every state none/in/in_other_city/open/closed/hidden and every ok:false reason; unknown state or missing city/date = render nothing, never a crash. Argument name p_occurrence_id exact.
3. Join: one RPC per tap (double tap, re-render), button disabled while sending, failure (network, ok:false each reason) keeps the box with "Could not join. Try again." and re-enables; success uses returned state via setQueryData with key ['party-box', occurrenceId, userId]; no stale cross-user cache (signed-out/other user).
4. Open state: navigates /app/party-chat/<chat_id>; unread badge reuses fetchPartyUnread/UNREAD_KEY like PartyChatCard; 0 = none, muted = none, >99 = "99+"; aria-label right.
5. Mounts: PosterHome only when anyValid; PosterHomePlain only when a ticket in the shown night has a QR; uses that night's occurrenceId (not another night's).
6. Words match the brief exactly; HTML entities in JSX, no raw non-ASCII punctuation; CSS scoped under .dancer-app[data-look="poster"] (.ph/.pp), only existing --b-* tokens, button min-height 46px px-based.
7. Tests would fail if each rule broke; files stay inside src/modules/dancer-app (isolation guard). No change outside the brief's files.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
