# Brief: fix(raffle, team): "Saved" only when saved; every manager gets their own link (B68 B89)
Brief-version: 2
Branch: claude/hunt-w3-role-invite
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 350 lines
Design: existing screens. Only visible changes: the role tap's result line, and the line "This link works for one person" by the manager link.

## Goal
The role tap never claims a save that did not happen, and a manager link is never handed to a second person.

## What main lacks
- The reply's saved flag is not read -- grep: saved in RaffleEntryDialog.tsx
- invite_id is not read -- grep: invite_id in src/modules/organiser

## Database (already live on prod; do not write SQL)
- raffle_set_entry_role_v1 replies saved true, or saved false with role (what is stored). No saved key = this session does not own the entry.
- organiser_team_invite_link_v1 answers invite_id. Several owner invites may be open. Ten waiting gives too_many_open_links.

## Files
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- src/modules/organiser/p3/r4/r4TeamR2Api.ts
- src/modules/organiser/team/AddSomeoneR2.tsx (and any other place that reuses a minted link: grep)
- tests beside them

## What to build
1. B68: saved true shows "Saved" as today. saved false shows the stored role and "try again in a few minutes". No saved key shows a neutral line that claims nothing.
2. B89: each person added gets a freshly minted link; never reuse the previous one. Show "This link works for one person". Map too_many_open_links to a plain message. No close-link button in this job.

## Tests (each red on unfixed code first)
- Each of the three role replies shows its own line.
- Adding a second person mints a second link, different from the first.
- too_many_open_links shows its message and keeps what was typed.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: role tap works for the session that owns the entry; team screens need sign-in as today.
- No signal: the choice and typed text stay; existing failure message.
- Reload or Back: a reload shows what the server holds; a new link is minted only on a tap.
- Second save: a second role tap replaces the first; a second add mints a new link.
- Account type: only the page owner can mint a link, as today (owner_only).
- Off or not loaded: no raffle or no team screen means nothing changes.
