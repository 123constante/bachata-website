# Handover: signup-poster-walk-f

Done: Crop-photo CSS (paragraph line-height normal, 10px slider gap, outline button left-aligned, Next pinned via filled grid + sticky bar); ZoomConfirm `poster` prop (red pill, cream button, ink) passed only when `signup`; tests in PhotoScreen.test.tsx.
Left: browser walk at 390x844 not done (no auth/prod data in cloud). Pinning min-height uses an estimated header offset (52px + 70px): check on a phone. PR not opened (gh pr is refused here).
tsc run on HEAD: 0 errors in branch files. Unit tests (photo dir + ZoomConfirm): 157 pass. check:mojibake clean.
Not verified: browser walk, lint chain, knip, perf budgets, real-data shape survey.
