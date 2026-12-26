# Handover: face-photo3 sweep c2

- State: code complete and pushed on `claude/face-photo3-sweep-c2`. Code head: cb1ba8d.
- **PR NOT OPENED.** `gh pr create` is refused in this session (GraphQL) and the task forbids `gh api`.
- Next step: open the PR into `main` from this branch with the body below. No preview URL was retrieved.
- Do not add `automerge-ok`: the diff changes .tsx files.
- tsc run on cb1ba8d: 0 errors.

## PR title

refactor(photo): delete the facePhoto and facePhoto2 switches

## PR body

Deletes the `facePhoto` and `facePhoto2` switches and the code that only ran with them off. Both are on in production, so no screen changes.

- Flags removed from `featureFlags.ts` and `flag-expiry.json`.
- `AppChrome` and `OldPhotoSheet` keep the flag-on path.
- `hasFace` and its test deleted (no importer).
- The words-less `FaceRefusal` box is gone (every caller passes `words`). Its two flag-off assertions went with it. `verdict`, `canZoom` and `tone` stay on the props because callers still pass them.
- Flag mocks and flag-off tests removed. The "spec styles" case is ported into `AvatarUpload.facePhoto.test.tsx` with today's values (48px Upload button; Remove is 26px today, not 48px).

Left for later:
- `v2` props and the `facePhoto2` mock in `dancer-app/.../photoCounts.test.tsx`: any `dancer-app/` change next to shared files fails `check:dancer-area-isolation`. A dancer-only PR can drop the mock; dropping the `v2` props also touches shared files.
- `checkFacePhoto` / `judgeFace` in `facePhoto.ts` now look unused outside tests (brief listed that file as comments only).
- The brief's grep still matches the module path `@/lib/facePhoto`, the dancer-app mock above, and test file names listed in the isolation allowlist.

## Verified on real data
- Shapes surveyed: none; no data is read or written differently.
- Checks run: typecheck 0 errors; build; knip; dancer-area isolation; mojibake; unit tests (failures and red lint links are the same on main).
- NOT verified: no browser walk, no preview click-through, e2e specs not run.

## Phone QA
- Sizes checked: 390x844 not walked (and 320 not walked); no screen changes intended.
- Walked: nothing; component tests only.
- Not verified: all photo screens on a phone.

| CI step | Result |
|---|---|
| typecheck | pass, 0 errors |
| build | pass |
| unit tests | 17 failures in 5 files, identical on main (4 contract files: no valid Supabase key here; integrityCouldNotRun) |
| lint chain | 8 links red, each also red on main |
| knip | pass (539 = baseline) |
| dancer-area isolation | pass |
| mojibake | pass |
| e2e, check:images | not run |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDbHP1AR2946J1gZzN
