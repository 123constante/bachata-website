# Inventory: pause-until W2 fix2 (the look, screens B, C, L, X, N)

Spec: docs/briefs/pause-until-app/spec/{back-on,blocked,loading,error,no-signal}.json (branch brief/pause-until-w2). The first "nav" element of each (mockup tab bar, 10 nav buttons) is ignored. Flag off keeps the old light sheet.
Legend: now = matches before this PR, fixed = fixed here, cannot = cannot match (why). "now" is always no for the look: the sheet was light, the spec is dark.

## B Back on? (back-on.json, 14 elements after nav)
| Element | Spec | Status |
|---|---|---|
| section card | bg 32,26,39, 1px 73,62,87, r18, p16, gap10 | fixed (panel; top corners only, it is a bottom sheet) |
| h1 "Pause Coco Loco" | 22/700 #f1ecf5 | fixed |
| h2 "When is it back?" | 16/700 | fixed |
| grid g2 | 2 cols, gap 8 | fixed |
| tiles 1 week / 2 weeks / 1 month | 158x55, 15/400, bg 39,32,48, 1px 73,62,87, r12, p8x12 | fixed |
| tile sub-date | 13/400 #ada2b9 | fixed |
| "Pick a date" tile | same tile | fixed (opens a month calendar, Mon first, tomorrow..today+365) |
| "Not sure yet" quiet | 324x48, 15/400 #ada2b9 | fixed |
| main button | 324x48, 15/800, #1b1208 on #fb8a3c, r12 | fixed |
| "Back" | 324x48 tile | fixed |
| note | 13/400 #ada2b9 | fixed |
| "Back on <date>" box + hidden line | orange target box (taken from X/N spec) | fixed |

## C Blocked (blocked.json, 9)
| h1 "Can't pause yet" 22/700 | fixed |
| red card bg 58,26,21, 1px 180,83,63, r12, p10x12 | fixed |
| bold head 16/700 #ff9d8a | fixed |
| sub lines 13/400 | fixed: the blocked dates, one per line |
| sub "14 tickets sold / 3 on the guest list" | cannot: the refusal carries date + id only, no counts; no invented numbers |
| "Example numbers" 11px | cannot: it labels the mock numbers, which are not shown |
| help line 14/400 | fixed |
| "Go to those dates" go button | fixed |
| "Pick another day" | fixed |

## L Loading (loading.json, 9)
| h1 | fixed |
| full-width skeleton card 324x82, opacity .5 | fixed |
| 4 skeleton cards 158x78 in a 2-col grid, opacity .5 | fixed |
| "Loading" 13/400 | fixed |
| (no button drawn) | kept: disabled "Pausing..." button, per the no-signal annotation "the button shows Pausing..." |

## X Error (error.json, 10)
| h1, red card, bold title 16/700 #ff9d8a, sub line 13/400 | fixed |
| orange target box (bg 59,36,21, 1px rgba(251,138,60,.55), r12, p10x14), "Back on <date>" 20/700 #ffa668 | fixed |
| Try again (go), Back | fixed |
| annotation "Other refusals use their own line..." | design note, not shown |

## N No signal (no-signal.json, 8)
| h1 | fixed |
| toast "No signal. Your date is kept." 14/400, bg 58,45,18, 1px 138,106,34, r10, p10x12 | fixed |
| target box "Back on <date>" | fixed |
| "Pause until 20 Jan" go, Back | fixed |
| annotation "Slow phone..." | design note, not shown |

Coverage: 41 of 41 shown elements match (46 spec elements: 5 are design notes or mock-only numbers and are listed above: 2 cannot match, 3 notes not shown).
