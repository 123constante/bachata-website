# Brief: fix(privacy): stop selecting dancer surname and display name directly (P760, step 1 of 2)
Brief-version: 2
Branch: claude/p760-web
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, 150 lines
Design: no screen change

## Goal
The website stops selecting `dancer_profiles.surname` and `display_name`, so a later database change can revoke those columns from signed-in users. Never run `gh api`; read files with git.

## What main lacks
- Two signed-in reads still select the columns directly -- grep: surname, display_name in invitePersonApi.ts and TeamVisibilitySheet.tsx

## Files
- src/modules/organiser/edit-in-place/TeamVisibilitySheet.tsx
- src/modules/admin-organisers/invitePersonApi.ts
- their tests (new or extended)

## What to build
1. Inventory first: grep every `from('dancer_profiles')` read on current main. These two were the only ones selecting `surname` or `display_name`. If there is another, fix it the same way and say so.
2. Both reads select only public columns (`id`, `first_name`) and merge names with `withPublicNames` from `src/lib/publicDancerNames.ts`, as `src/modules/organiser/dates/peoplePicker.ts` does.
3. Add a test that fails if any `dancer_profiles` select in `src` or `app` names `surname` or `display_name`. See it fail on unfixed code.

## Six situations
- Signed out: neither screen is reachable.
- No signal: the existing fallback ("A team member", or the current error state) stays.
- Reload or back: unchanged.
- Second save: neither read saves anything.
- Account type: team owners and admins; a person who hides their surname now shows as the public page shows them.
- Off or not loaded: unchanged.

## Done when
- No direct select of the two columns is left (show the grep).
- Existing tests for both screens pass.
