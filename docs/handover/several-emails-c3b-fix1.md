# several-emails-c3b fix 1 (review 3425-r1 findings 2-5)

Done: finding 2 (SIGNED_OUT listener armed in setJoinedNotice(true); claim keyed on user id), 3 (closed dialog, lost reply: swap with signOutIfNone=false, notice if swapped), 4 (swapAway catches, signs out, failed screen), 5 (join refusal previews again and routes; can_join again = failed view). One test per case, all fail on the old code.
Left: nothing in the brief. Finding 1 untouched (server).
Not verified: tsc whole-project run shows 0 errors in files touched; no browser walk at 390x844 (no UI/copy change); no PR opened by this worker.
