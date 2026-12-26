# Brief: fix(guest-list): the name goes on the night on screen, and the card names the date (P738 B23)
Brief-version: 2
Branch: claude/hunt-w1-guestnight
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 600 lines
Design: existing card. Only visible change (owner approved): the card and the confirmation name the date, e.g. "Guest list for Fri 9 Jan".

## Goal
A dancer on a later date's page reads and joins that night's guest list, not the next night's.

## What main lacks
- No night is sent to the guest list calls -- grep: p_occurrence_id in useSubmitGuestListEntry

## Database (already live on prod, checked 2026-12-26; do not write SQL)
- get_event_guest_list(p_event_id uuid, p_occurrence_id uuid DEFAULT NULL)
- submit_guest_list_entry(p_event_id uuid, p_first_name text, p_occurrence_id uuid DEFAULT NULL)
- Given a night id (legacy or P5), the server uses that night. It never falls back to another night.
- Read returns enabled:false for a bad id, and adds occurrence_p5_id and night_date to the reply.
- Submit can refuse with night_not_found, cancelled or past. Read the exact reason strings from the admin migration (stamp 20270328100200 area, guest_list_night_param) if you can; otherwise use these three.

## Files
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/bento/blocks/GuestListBlock.tsx
- src/modules/event-page/hooks/useEventGuestList.ts
- src/modules/event-page/hooks/useSubmitGuestListEntry.ts
- src/modules/event-page/hooks/useGuestListRealtime.ts
- src/modules/event-page/utils/guestListReasons.ts
- src/integrations/supabase/types.ts (only the two function signatures)
- src/modules/event-page/hooks/__tests__/useEventGuestList.cache.test.ts
- src/modules/event-page/utils/__tests__/guestListReasons.test.ts
- src/modules/event-page/hooks/__tests__/guestListNight.test.tsx (new)
- src/modules/event-page/bento/__tests__/guestListNightPage.test.tsx (new)

## What to build
1. In BentoPage use one value, snapshot?.occurrenceId ?? occurrenceId (as useRaffleEventBox already does). Wait for the snapshot before reading, so a stale link never asks about another night.
2. Pass it to the read hook, the realtime hook and the block. Put it in the query key and in every cache helper (mergeEntry, removeEntry, removeEntryByName, invalidate). Capture the key in the mutation context so a rollback hits the night it was sent for.
3. If the night is still unknown, do not submit.
4. Realtime: keep the event_id filter, but merge only when row.occurrence_p5_id equals the occurrence_p5_id returned by the read, not the URL id. For a row with a null night (permanent name), refetch instead of merging.
5. Add messages for night_not_found, cancelled and past.
6. On a night change keep the typed name; reset the collision card and reminder. Typed name is never lost on any error.
7. Card heading and confirmation name the date from the read's night_date: "Guest list for Fri 9 Jan". Use HTML entities for punctuation in JSX. No night_date = today's wording.

## Tests (each red on unfixed code first)
- BentoPage opened on a later date: read and submit both send that night's id.
- Stale ?occurrenceId: the snapshot's id is sent.
- Realtime row for another night does not change the list; a row for this night does, including when the page id is a legacy id.
- Switching night: no names carried over, typed name kept.
- Failed save after switching night rolls back the original night's cache.
- Each new reason shows its own message.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.

## Six situations
- Signed out: the list is public; read and join work signed out, as today, for the night on screen.
- No signal: the typed name stays in the box and the failure message shows.
- Reload or Back: the night comes from the page again; nothing extra is stored.
- Second save: the server answers duplicate_name for that night; the existing collision card shows.
- Account type: n/a because the guest list treats every visitor the same.
- Off or not loaded: a disabled or unknown night shows no form and sends nothing.
