# Review 3949-r3: city picker (PR #3949, head 0a2ceb604938a726f7272afc005d9bdbc185779c)

## Verdict: PASS

Short re-check of only the lines changed since the last round.

## History

- Round 2: PASS at 06a05ff47.
- Short re-check of 06a05ff47..d31e222b4: PASS. One follow-up, not blocking: no test that the home popup returns after the city picker closes.

## This check: d31e222b4..0a2ceb604

One class change (plus a comment) on the venue line in `src/modules/home-map/HomeMapCard.tsx`: `mb-[6px] ml-[2px] self-end` added.

- Position, from the CSS: `homeMap.css` line 617 (`.home-map-fill.hm-look .hm-mapcard .hm-hook`) sets padding `22px 10px 8px`, overriding the Tailwind padding. So left is 10 + 2 = 12px and bottom is 8 + 6 = 14px, as intended. All values are px, so the phone root font size does not shift them.
- The 44px Open map button still sets the strip height; its size, position (`ml-auto`) and tap area are unchanged.
- `truncate` is kept, so a long line still shortens beside the button.
- Only the `homePolish` branch is touched. The other branch has its own markup and is unchanged.
- No logic, text, data or link change.

## Not checked

Read from code only: no browser render or test run in this round.
