# Signup poster walk G2 handover

Done: offline line + greyed "Use this photo" on the PhotoScreen preview (step 8 offline code removed); validation errors (OnboardingV3 VALIDATION_CODES, bio client errors, bad link) are plain: no WhatsApp, no "Try again"; 6px side margin on .photo-signup; lead-paragraph rule targets .photo-signup-lead only; tests restore navigator.onLine.
Checks: vitest dancer-app/screens 1699 pass; tsc 0 errors; check:mojibake and check:dancer-area-isolation OK.
Not verified: 390x844 browser walk, knip, full CI, PR body (gh unavailable here; PR 3459 branch updated). INVENTORY.md not written.
