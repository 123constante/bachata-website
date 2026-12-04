# BRIEF: fix review r1 findings on Website PR 2815 (teacher finish-your-page steps)

Size: 5 files, ~120 lines. Design: none (journey mockup https://claude.ai/artifact/Fmob4magSvmqe4RPZgwwix).

Repo 123constante/bachata-website. Push ONLY to the existing branch `claude/teacher-claim-web-aboutyou` (PR #2815); never merge or approve. Read the review first: `git fetch origin claude/review-web-2815-r1` then `git show FETCH_HEAD:docs/review/web-2815-r1.md` (use MSYS_NO_PATHCONV=1 on Windows). Flag teacherAdminClaim stays default OFF.
Fix exactly:
1. F1: the save error must reach the screen as the RIGHT plain-words line and field. Either let `saveWizardDancer` expose the raw server code on the thrown error (extra property, keep its current message for other callers) or call the RPC so `refusalFor` sees the raw code. Add one test that goes through the real save function with a mocked RPC error for bio_has_link, invalid_url (website AND avatar_url), whatsapp_not_allowed, rate_limited, and checks sentence and field.
2. F2: only send `show_whatsapp_publicly: true` when whatsappChoice is `confirmed` or `typed`. With a found number and no answer, the switch is disabled with a reason line ("Confirm your number first"). Test the probe from the review: stored number, switch ticked, no confirm = nothing public sent.
3. F3: switch with no number anywhere is disabled with a reason; label says "Show my WhatsApp number on my public page" (not "contact details").
4. F4: "Show my page" disabled while the photo upload runs; with nothing chosen show "Please pick your city and add a photo" instead of jumping to the done card.
5. F5: avatar_url refusal renders on the photo step (covered by F1 test). F6: remove the dead autofill fallbacks and the vacuous organiser test (replace with a test on the real input shape). F7: failed load shows a plain retry line; done card shows no "Finish your page" title once everything exists.
Skip F8 and F9 (note under Not verified). Do not change anything else.
Run vitest on the finish folder and `npm run check:mojibake`. Push once; last commit subject ends [worker-done <ticket>]. Stop after the push and report.
