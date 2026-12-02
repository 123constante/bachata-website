# Inventory: SwitcherWhere / switcherItems / sheetCards callers (slice A)

Admin app: none. Public page: none. Slice A widens `SwitcherWhere` with teacher and dj; callers pass dancer or organiser only, so all keep behaviour.

| Symbol | file:line | Verdict |
| --- | --- | --- |
| SwitcherWhere (def) | src/lib/accountRouting.ts:522 | changes (widened) |
| switcherItems (def) | src/lib/accountRouting.ts:528 | keeps logic; doc comment only (teacher/dj tick no side falls out of existing code) |
| sheetCards (def) | src/components/account/profiles/switchR4Model.ts:63 | changes (Teacher/DJ `current`) |
| sheetCards call | SwitchSheetV2.tsx:90, :227 | keeps |
| SwitcherWhere type | SwitchSheetV2.tsx:84, :216 | keeps |
| SwitcherWhere type + switcherItems call | ProfileSwitcher.tsx:55, :61, :85 | keeps |
| SwitcherWhere type + switcherItems call | ProfileSwitcherR4.tsx:39, :61 | keeps |
| `where.area === 'dancer'` / `'organiser'` checks | ProfileSwitcher.tsx:68, :217; ProfileSwitcherR4.tsx:44; SwitchSheetV2.tsx:222, :228 | keeps (no exhaustiveness fall-out; typecheck clean for these files) |

GAPs: none. Slice B adds the Teacher/DJ bar and pill (SwitchSheetV2.tsx:228 pill is organiser-only today).

Coverage: 8/8 call sites classified.
