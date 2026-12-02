# Switch pill v2 — INVENTORY (organiser top bar)

Current header: `R4Header` in `src/modules/organiser/p3/r4/R4Shell.tsx` (lines 50-83 before this PR).

| Element | Where | Flag on |
|---|---|---|
| `r4-header` 48px bar, grey 1px border | R4Shell.tsx:58 | changes (64px, white, 2px #17161a border) |
| `r4-page` link (page name + chevron to You/Switch) | R4Shell.tsx:59-62 | dropped |
| `r4-todo` To do count link | R4Shell.tsx:66,77 | keeps (between role word and pill) |
| `ProfileSwitcher` trigger (`profile-switcher-button`) | R4Shell.tsx:72; SwitchSheetV2.tsx:228 | changes (SwitchPill, organiser colour) |
| Switch sheet, open/close, focus return, leave-guard | SwitchSheetV2.tsx | keeps |
| Calendar link | none today | new (GuardedLink to `/`, same as SiteHomeLink) |
| Role word "Organiser" | none today | new |

GAPs: `OrganiserShell.tsx` top bar (`topBarEnd ?? <OrganiserSwitcher />`) NOT changed (not R4 path; out of budget). The pill shows only when `switchSheetV2` is also on; with it off the R4/classic trigger renders inside the new bar. Coverage 7/7 listed elements decided.
