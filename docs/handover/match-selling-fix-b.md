# match-selling-fix-b handover

Done: items 1 and 2 in RaffleSheet.tsx (step labels centred; INK literal rgb(29, 10, 3); hero colour), test "spec look" (fails on unfixed code, passes now). Item 3 investigated, no code change.

Item 3 finding: the sheet reads `entries_count` (raffleModel.ts:74) from `organiser_raffle_nights_v1`, matching the night by DATE inside one series (raffleModel.ts:116-120, RaffleParts.tsx:157). That path is correct. The count is computed in the database by `_raffle_night_entries_count(occurrence_id)`: distinct `pool_id` in `raffle_attendance` for that occurrence plus `raffle_wins` in locked/attended/no_show. So 0 means the seeded rows are not in those two tables for that occurrence (other table, or another occurrence of the date). Only other client cause: query staleTime 15s (RaffleParts.tsx:63). No database change made. Needs owner/admin-repo check of how the 3 entries were seeded.

Not done: sheet title colour is the shared `screens/Sheet.tsx` (out of scope). No PR opened (gh pr is refused in this environment); a flag-on Dell walk at 390x844 is still needed after merge.

tsc run on branch: 0 errors in raffle files. check:mojibake clean. Raffle tests 61/61.
