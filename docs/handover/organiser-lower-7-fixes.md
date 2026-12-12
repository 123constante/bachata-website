# Handover: organiser lower 7 fixes (ticket wall vs mockup)

Branch `claude/organiser-lower-ticket-wall` (PR #3041, look-only, no switch).

## Done (8 fixes)
1. `lining-nums` on upcoming + past `<section>`s (OrganiserProfile.tsx). No ticket/stub element resets `font` shorthand.
2. Chip filled gold only when diff < 7 (7 days "next week" is outlined).
3. diff === -1 (still in upcoming list) shows filled "Tonight". Only the two upcoming callers use countdownChip; past stubs/lists gain no chip.
4. Past stubs: torn right edge mask (`mask` + `WebkitMask`).
5. Series stack wrapper marginBottom 17.
6. Flat border between upcoming and past replaced by the gradient `.rule` (1px, margin-top 16). Feed-error borders untouched.
7. "See dates" / "View event" end with `&rsaquo;` text, not the ChevronRight icon.
8. `NO_DATES_ANNOUNCED` = 'No dates announced'; tests updated.

## TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| View event (single ticket) | /event/:id | unchanged (OLD) |
| See dates (series ticket) | opens dates sheet | unchanged (OLD) |

## Verified
- tsc --noEmit: 0 errors. `vitest run src/pages src/modules/profile`: 73 files / 1476 tests green. check:mojibake clean.
- New tests: yesterday -> filled Tonight; 7 days -> outlined; `›` action text.

## Not verified
- No browser walk at 390x844 and no screenshot comparison against the mockup (visuals of mask, rule, lining figures unchecked).
- No real-data shape survey (look-only change). No inventory file/coverage line written; brief was followed directly.
- Did not run the other CI jobs (pre-ship); no PR opened (brief says do not).
