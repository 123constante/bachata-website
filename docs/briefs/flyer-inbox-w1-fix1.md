# Fix: flyer inbox match must respect differing numbers (website PR 3943)

Model: opus. Branch: feat/flyer-inbox (existing, continue on it). Review: docs/review/3943-r1.md on branch claude/review-3943-r1.

## Bug (blocks merge)
`src/modules/organiser/flyer-inbox/match.ts` picks the wrong event when only a number differs: "Edition 4" matches "Edition 3", a 2027 festival matches the 2026 one, "3rd Friday Social" matches "1st Friday Social".

## Fix
Port the admin repo's rule (bachata-admin `lib/flyerMatch.ts`, main). Inline here because that repo may be unreadable:

```ts
const NUMBER_WORDS = new Set('one two three four five six seven eight nine ten eleven twelve first second third fourth fifth sixth seventh eighth ninth tenth'.split(' '));
const isNumberWord = (t: string) => /^\d+(st|nd|rd|th)?$/.test(t) || NUMBER_WORDS.has(t);
// in the name score, before anything else:
const na = [...a].filter(isNumberWord);
const nb = [...b].filter(isNumberWord);
if (na.length && nb.length && (na.length !== nb.length || na.some((t) => !b.has(t)))) return 0;
```

Differing numbers must never give "sure" by any route, including the day, venue and organiser shortcuts in `matchFlyer` (`maybe` may still be true, so the answer is "unsure"). A written date or clock time in a name ("Sat 19 Dec", "19th December", "8pm") is not an edition number and must not block a match; "3rd Friday" is a recurrence and stays.

## Tests
In `__tests__/inboxModel.test.ts`: the three cases above give not-sure; same number gives sure; a name with a written date still matches.

## Limits
Only `match.ts` and its test (plus the PR body file). Run the inbox tests and `tsc --noEmit -p .`. Commit with `[worker-done <your ticket>]`, push, stop. Never merge or approve.

Size: 3 files, 80 lines

Six situations: none (pure matching function and its tests; no screen and no save)

Brief-version: 2

## What main lacks
- The flyer inbox matcher does not refuse two names whose numbers differ (branch feat/flyer-inbox, PR 3943).

## Files
- src/modules/organiser/flyer-inbox/match.ts
- src/modules/organiser/flyer-inbox/__tests__/inboxModel.test.ts
- docs/handover/flyer-inbox-pr-body.md
