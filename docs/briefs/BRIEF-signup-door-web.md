# Brief: send a "door" name when a sign-in code is asked for (website)

Brief-version: 2
Size: 12 files, 500 lines
Branch: claude/signup-door-web

## What main lacks
- no account-creating sign-in send says which way in was used -- grep: signup_door
- there is no switch to turn the way-in label off -- grep: VITE_ENABLE_SIGNUP_DOOR

## Files
- src/lib/featureFlags.ts
- src/hooks/useEmailCodeSignIn.ts
- src/modules/tickets/TicketPickerB1.tsx
- src/modules/admin-organisers/join/joinApi.ts
- src/modules/organiser/shared/components/EmailCodeProof.tsx
- src/modules/ticket-link/TicketLinkPage.tsx


Owner said "build this" 2027-01-01. Plan: docs/plans/FEATURE-signup-count-ways-in.md (same brief branch). No screen changes at all.
Read both with `git fetch origin brief/signup-door && git show FETCH_HEAD:<path>`. Never run `gh api`.

Branch: claude/signup-door-web, from origin/main. One PR. Do not merge.
Size: about 8 code files plus tests.

## Build
1. One typed door list (a union type plus its values) and ONE shared helper that returns the extra sign-in data `{ signup_door: <door> }`, or `{}` when the switch is off. Merge it into the existing `data`; never replace it.
2. Switch `VITE_ENABLE_SIGNUP_DOOR` in src/lib/featureFlags.ts, default OFF, following the repo's switch convention (record expiry: release + 14 days, wherever other switches record it). Off = the send request is exactly as today.
3. Use the helper at all four places that can create an account: src/hooks/useEmailCodeSignIn.ts, src/modules/tickets/TicketPickerB1.tsx (both calls), src/modules/admin-organisers/join/joinApi.ts, src/modules/organiser/shared/components/EmailCodeProof.tsx. Sends with shouldCreateUser: false need no door.
4. Door names: auth_page, popup_going, popup_fest, popup_level, popup_meet, popup_partner, popup_who, my_tickets, ticket_buy, ticket_link, door_invite, ambassador_link, class_invite, teacher_claim, claim_anyone, teacher_link_claim, teach, organiser_invite, organiser_claim, organiser_setup, organiser_public_claim. Grep every `signInWithOtp` and every `surface=` on origin/main and map each to one name. TicketLinkPage reuses surface door_invite today: it gets door ticket_link, with nothing else about its behaviour changed. A caller you cannot map: say so in the PR body, do not invent a name.
5. A test that fails if an account-creating `signInWithOtp` call has no door, and tests that fail if: the door replaces other `data` keys, the switch off still sends a door, or a caller sends the wrong door.

## Six situations
- Signed out: the normal case for every send
- No signal: sending fails exactly as today, typed email and code kept
- Reload or back: nothing new is stored in the browser
- Second save: send the current door; data is ignored for an existing account, so the first door stays
- Account type: no difference, the label is never used for access
- Off or not loaded: switch off sends no door and changes nothing

## Must prove (state result or "Not verified" in the PR body)
A never-confirmed new account carries the label before the code is typed; `data` is ignored for an existing account and survives the emailed link (cite supabase-js / GoTrue docs or a local test); nothing else overwrites raw_user_meta_data in a way that drops the key. Never create accounts on production.

## Done
Doors in the checklist "Done" 1-4 hold. Run the local checks CI runs (unit tests, lint chain, typecheck, build) before the last push. PR body from the repo template, with "Verified on real data" and "Not verified" blocks.
