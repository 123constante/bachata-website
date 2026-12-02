# Handover: profileBannerOff switch

Done: flag `profileBannerOff` (VITE_ENABLE_PROFILE_BANNER_OFF, OFF by default) in featureFlags.ts; ProfileCompletionChrome returns null for the banner when ON, after all hooks/effects (onGate and the post-sign-in hop still run). 3 new tests (banner hidden, onGate incomplete value, redirect hop).
Left: nothing. A later PR removes bannerModel / BANNER_HIDDEN_ON once the switch has proven.
Verified: 4 test files, 137 tests pass; new banner test fails on unfixed code; check:mojibake clean; tsc -p tsconfig.app.json: 0 errors in branch files.
Not verified: lint / pre-ship, browser walk (layout unchanged, drawing hidden only behind an off switch), real-data survey (no data read).
