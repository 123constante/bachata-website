# Handover: several-emails-c4a

## INVENTORY (brief item -> where)
- Change main email dialog (title, X, intro, input, Send links, note): ChangeMain.tsx
- Mask via maskEmail (same helper SignInEmails uses): ChangeMain.tsx
- Pending "Almost there", failure line, same-as-current, plausibility: ChangeMain.tsx (wording copied from EmailSection)
- Already-added refusal, no call: ChangeMain.tsx (`added` prop from SignInEmails)
- Sending state, one call per tap, no setState after unmount: ChangeMain.tsx (inFlight, alive refs)
- Lazy + error boundary: SignInEmails.tsx (AddBoundary); delete note: AccountSettings.tsx (NoteBoundary)
- Delete note titles/lines for 1 and 2 added; nothing on load/error/disabled/0: DeleteEmailsNote.tsx
Coverage: 7 of 7 groups; GAP: none. Browser Back: same as AddEmail (nothing extra).

## Done
New ChangeMain + DeleteEmailsNote, wired behind flags.severalEmails. Tests in changeMainDeleteNote.test.tsx; 3 old SignInEmails tests updated to the dialog.

## Visible differences
- With user.new_email set, the dialog stays closed on arrival; the pending text shows when it is opened.
- Not-plausible/same-address lines are the existing EmailSection wording.

## Verified / Not verified
tsc: 0 errors; account tests 365 pass; mojibake clean; build run (see log).
Not verified: check:knip (no such script here), prepush-check (absent), 390x844 browser walk, real-data shape survey, PR opened (gh pr unavailable by rule).
