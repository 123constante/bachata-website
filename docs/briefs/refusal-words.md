# Brief: Plain words for new server refusals (bachata-website)
Brief-version: 2
Branch: claude/refusal-words
Lane: normal, Sonnet.

## What main lacks
- changes: plain words for the owner-only email refusal -- grep: show_email_publicly_owner_only

## Files
- src/modules/organiser/p3/tickets/promo/promoModel.ts
- src/modules/organiser/p3/v2/publicTeamApi.ts (find the real path)
- src/modules/organiser/p3/v2/R4TeamR2.tsx (find the real path)
- draftModel.ts (organiser profile draft; find the real path)
- unit tests (new)

## What to build
Admin PRs 3989 and 3990 add refusal reasons the website has no words for. Add them; no layout change.
1. `not_owner_or_admin` in `REASON_COPY` (`src/modules/organiser/p3/tickets/promo/promoModel.ts`): only the owner can make
   or change a discount code; anyone managing can still switch one off. Also fix the `not_authorised` text there if it says
   a manager can make codes.
2. `person_opted_out` in `HIDE_ERROR_COPY` (`publicTeamApi.ts`) and `switchErrorLine` (`R4TeamR2.tsx`): this person chose
   not to show on the public page; only they can change that.
3. `show_email_publicly_owner_only` (organiser profile save; see `draftModel.ts` `refusedField`): map it to the public
   email switch with: only the owner can show the email publicly.
Confirm the code strings in the admin migration 20270328103138 (branch claude/consent-and-review-holes of
123constante/bachata-admin) if you can read it; else use the names above. Use HTML entities in JSX. Add unit tests.
Open one PR. No switch.

## Done when
- green checks on the PR

Size: 8 files, 120 lines

## Six situations

- Signed out: no change; every path touched here already needs a signed-in user.
- No signal: existing error handling stays; no new call is added.
- Reload or back: n/a because no new screen state is added.
- Second save: repeating the same call gives the same result; nothing is written twice.
- Account type: owner, manager, team member and admin rules are as stated above; no other type changes.
- Off or not loaded: n/a because there is no switch and nothing new to load.
