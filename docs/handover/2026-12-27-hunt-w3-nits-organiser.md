# Hunt W3 organiser follow-ups (branch `claude/hunt-w3-nits-organiser`)

**Done:** all nine items of the brief are built, or were already on main. **Open:** nothing in the code.
**Next:** the bot opened PR #3776 with a stub, and this session may not call the GitHub API, so replace the whole PR body with the text below the line and add the preview link the checks post.

tsc run on 335c773 (the final code): 0 errors in branch files.

---

## Summary
Review follow-ups on the organiser create, night and team screens (brief `docs/briefs/hunt-w3-nits-organiser.md`, branch `brief/hunt-w3-nits-organiser`).

| Item | Result |
|---|---|
| 1. Refused clipboard loses the link | Already fixed on main (#3760). Nothing changed. |
| 2. Person page saves do not refresh Home | Fixed in `PersonR2.tsx`: a switch or role save reads the organiser home again. |
| 3. Night page | No-door switch lock was already on main (#3774). Venue and Video chips now wait for the date like the others. New test for the Tickets chip lock. A save refused after moving to another night names its night ("Thursday 26 November: ..."). |
| 4. Paused series link | Link code already fixed on main (#3767). Added the missing test that the page passes "no night" to the share button. |
| 5. New night page and FormStep Back | New night page: Back saves a draft that is on the server and goes to My events, otherwise it asks first. In both, the question opens over an open sheet, so typed words stay after "Keep editing". |
| 6. Step form | Back with a sheet open asks first. Back with parts unsent asks every time and forgets nothing. Every request in a save has a time limit (20 s; 45 s for photos and batches of dates), then the normal "Try again". |
| 7. kindKeep `step=1` and `guards()===1` | Already on main. |
| 8. Dates past the repeat end | `pastEnd` was already used on main. "Every 2 weeks" did differ: the server counts 7-day blocks from the first date, the client counted Monday weeks. The client now counts as the server does. |
| 9. Night price and ticket types | `ok:false` now shows the existing failure with Try again, not Publish or Done. A sales summary paused offline is a failure, not "Loading". |

## Notes for review
- **Not built, for a decision:** "This night's price" link still gives no feedback while the date loads (its sheet opens once loaded).
- **Not built:** a night cancel or put-back refused after moving night is not named; only programme, venue, flyer, words, price and no-door saves are.
- **Not built:** the older `FormStep` still has no Back guard in its "parts unsent" state; the brief named only the step form.
- Changed test, `slice17e` "loading or ok:false": it expected Done on an `ok:false` answer, which item 9 asks to change. Now two tests; both still check nothing is written.
- Changed test, `nightBody.flag` "back to usual venue": it tapped Venue before the date was read, now impossible. It waits first; what it checks is the same.
- More files than the brief's 15: the chips live in `NightPlace.tsx` and `NightVideo.tsx`, the late message in `EditorV2.tsx`, and nine test files.
- /code-review, one round: 4 findings, all fixed (question hidden behind the people picker; Escape closing the sheet under it; "Save as a draft" over an open Description sheet; the closing-tab send had no time limit).
- No database change.

## Verified on real data
- Shapes surveyed: production, read-only, counts only. Live, draft and paused events by format x repeat x gap: 21 live weekly, 13 live recurring with no rule, 8 live monthly, 1 custom, 6 live festivals, 2 live courses, drafts and paused. No live, draft or paused event has a gap above 1 today, so item 8 is preventive. The server's date function was read to match its counting.
- Checks run: 14 new tests fail on the unfixed code and pass with the fix (the item 4 share test passes on both, as that fix was already on main). Full unit run, made while the last review fixes were going in: 44,876 pass, 23 fail; 6 came from this branch and are fixed; of the other 17, 10 were re-run on clean main and fail there too, and 7 are live-database contract tests (no network here). On the final code, all organiser and event page tests were run again: 20,571 pass, 0 fail. tsc 0 errors; mojibake, knip, dancer-area isolation, integrity, legacy tables and legacy program RPCs pass; eslint adds no error on the changed files. `lint:architecture` and strict `check:images` are red here, with nothing new from this branch.
- NOT verified: a real save that stalls on a real network, a real refused night save, and which organiser flags are on in production. The e2e-smoke, build, bundle and Lighthouse jobs were not run locally. The Vercel preview was not opened.
## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways.
- Walked: local dev server with fake server replies: new night page and step form, typed in a sheet, Back, Keep editing (text still there), Back, Leave without saving; weekly night page once loaded.
- Not verified: a real phone; the dimmed chips, the late refusal line and the stalled save in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBLTbcUcgZ1F7nyxwZ
