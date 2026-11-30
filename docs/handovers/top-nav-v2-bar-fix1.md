# Handover: top nav v2 W2-fix1 (PR #2560)
Done: preloadMenuSheet now uses safeDynamicImport(...).catch(() => {}), once per page load (module flag). Tests added: searchV5-off wrapper (`contents`, no phone search), shrink-0 on phone search + menu buttons, pointerenter/focus preload once, rejected preload swallowed.
Verified: vitest GlobalHeader* 22/22 green; tsc: 0 errors in GlobalHeader files.
Not verified: PR body "## Fix1" / "Checks run:" update (gh pr edit unavailable: plain git only); no browser walk (no visible change); INVENTORY not written.
Coverage (items/total): 4/4 (preload trigger, phone search, menu button, searchV5 wrapper on/off).
