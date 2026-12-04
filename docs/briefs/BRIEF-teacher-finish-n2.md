# BRIEF: teacher finish page, review nits from website#2828 r2 (N2 re-tick, wording, test)
Lane: build, UI + save. Branch: claude/teacher-finish-n2. Repo bachata-website. Max 3 files / 100 lines. Context cap 40%. Sonnet.
Size: 3 files, 100 lines
Design: no look change except one word. Base: website main (has #2828). Switch teacherAdminClaim stays OFF; no change while off.
Read first: docs/review/web-2828-r2.md on branch claude/review-web-2828-r2 (website repo).
Files: src/modules/areas/teacher/finish/FinishYourPage.tsx, finishModel.ts (only if needed), src/modules/areas/teacher/finish/__tests__/ (finishModel.test.ts or a new component test).
Fix 1 (N1): the sentence at about line 149 says "Untick the box above to hide it, or type a new number." The box is BELOW it. Say "Untick the box below".
Fix 2 (N2, privacy): after the teacher taps "Hide it" or "Use a different one" on an already-public number, typing a new number must NOT make the show-my-number box tick itself. In the onChange of the finish-whatsapp input, if hideTapped is true, call setShowContact(false) so the new number stays hidden until the teacher ticks the box. Typed input is never lost on a save error.
Fix 3 (N3): add a small React Testing Library test: stored public number, tap "Use a different one", assert the box is unticked and the Next payload has show_whatsapp_publicly false; then type a number and assert the box stays unticked and the payload is false. Add one finishModel case: whatsappChoice 'confirmed' with unpublish true leaves show_whatsapp_publicly unchanged. Keep all existing finish tests green.
Do not touch other files. No new switch. PR body: "Label: risky" (it changes saves); add Verified / Not verified block.
Stop after the push and open the PR; report head sha. Never merge, approve or apply.
