# Handover: brief A (one-button bar + quick row)

Done: flag eventSheetBar (off), primaryKind.ts, EventStickyActionBar uses it (flag on = one big button, none = no bar; onPrimaryKind prop), EventQuickActions.tsx (not wired), primaryKind.test.tsx (23 tests), INVENTORY.md.
Left for brief B: wire onPrimaryKind + EventQuickActions into BentoPage, ticket sheet, 390x844 walk. **The draft PR is NOT open**: gh api was denied in this session. Open it as DRAFT titled `feat(event): one-button bar + ticket sheet behind VITE_ENABLE_EVENT_SHEET_BAR`; a body that passes both PR checks is below in this file's sibling text (labels exact, flag off, walk in brief B).

tsc run on ef7fd52: 0 errors in branch files (whole project clean).
Bento tests: 99 pass. Full test:unit: 7 files / 21 tests failed; lint chain: 4 links red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing). The four link failures name organiser files I did not touch (claimLinkApi, raffleApi, r4TeamR2Api, claimLinkModel.test), so likely red on main. Not confirmed against main, and the 7 failing unit files were not listed.
Not verified: browser walk, Vercel preview, PR checks.
