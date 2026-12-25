# Keep the remembered pool entry on already_in, review r1
## Verdict: BLOCK
head 85d716f905ff9d32bdb2faea1b4763a1327d3491
- BLOCK RaffleEntryDialog.tsx:307: already_in may be about a DIFFERENT number than the remembered entry. Number A fails WhatsApp late, the next visit offers "Try another number", the person enters B, which is already in: "You're in!". A's entry now stays, so the next visit reads A = failed, wipes the joined mark and says "not in the draw". Entering B again repeats it, because useRaffleUnreachable never clears a failed entry.
- Proof: a probe test of that journey added to a copy of joinedMark.test.tsx, run on the laptop: fails at this head on both /raffles and the event tile (raffle-unreachable is shown), passes on origin/main 2155e0c96.
- Reply shape confirmed (admin 20270327160222): already_in gives pool_id NULL, wa_status NULL, wa_failed true/false, and no way to tell which row. The bug being fixed is real for the SAME number while its WhatsApp is pending.
- Suggested fix (not tested): keep the entry only when the number just entered is the remembered one, so the entry must also remember its number (or a digest); otherwise clear. Test same number kept, other number cleared.
- Readers checked: useRaffleUnreachable (RaffleRedesignA, RaffleBlock, FestivalRaffleSection), saveRafflePoolEntry, sign-out clearing. wa_failed true still clears the entry: fine.
- The branch's own new test passes, but does not say which number was remembered.
