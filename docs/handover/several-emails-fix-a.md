# several-emails-fix-a handover
Done: all 5 look fixes in AddEmail, ChangeMain, JoinViews.
tsc run on this head: 0 errors in branch files. Unit tests for touched files pass; check:mojibake clean.
Not verified: 390x844 browser walk (flag off by default; no prod session in cloud), push/PR via gh unavailable.

Review fix for #3445: Keep screen row height 53px (JoinViews, SignInEmails ROW), H2 leading/tracking, test address order swapped. TicketsEmailEntry is changed in #3448, not here.
