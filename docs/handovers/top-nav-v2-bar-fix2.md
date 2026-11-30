# top-nav-v2-bar-fix2 handover
- Changed: GlobalHeader `preloadMenuSheet` uses bare `import()` (no safeDynamicImport), so hover/focus can never reload the page; tap path still heals via lazyWithRetry. Once-per-page flag kept.
- Tests: preload tests count real MenuSheet imports; new test that attemptChunkReloadOnce is not called on a stale-chunk rejection; flag-off+homePolish keeps max-md:hidden on sign-in, account, search wrapper.
- Checks: vitest GlobalHeader* 23/23 green; eslint clean except 2 pre-existing set-state-in-effect errors (also on main); tsc: 0 errors in GlobalHeader files.
- Not verified: browser walk at 390x844; PR #2560 body not edited (gh unavailable by rule); INVENTORY.md not written (brief-0 skipped, smallest build).
