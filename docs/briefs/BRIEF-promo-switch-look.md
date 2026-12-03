# BRIEF: promo switch stray knob circle

Repo: Website. Branch: claude/promo-switch-look. One PR. No new switch (look-only, ships with the code).
Size: 2 files, 40 lines max (p3.css, one test under tests/client/).

## Problem
Found in the Acer walk of the ticket editor (state/walk-q5/09-created.png, 390x844, test organiser). On a promo code row the on/off switch shows TWO white circles: the real knob (the `<i>` element) and a stray one drawn by the older checkbox-switch rule `.p3-theme .p3-switch::after` (src/modules/organiser/p3/theme/p3.css line ~210, a 20px circle). The older rule was written for `.p3-check-switch input + .p3-switch` (a span) but also matches the newer `button.p3-switch` used by PromoSection.tsx PromoRow (role="switch").

## Change
1. In src/modules/organiser/p3/theme/p3.css add one rule after the `button` switch rules (~line 293-300): `.p3-theme button.p3-switch::after { content: none; }`. Nothing else in the file changes. The checkbox switch (`.p3-check-switch`) keeps its knob.
2. Do NOT touch PromoSection.tsx, the label text, the state pill, or any other screen's markup. (The doubled "On" word is a separate owner choice, leave it.)
3. Step 0: read INVENTORY.md and name every other `.p3-switch` user (git grep `p3-switch`); confirm none of them is a `<button class="p3-switch">` that relies on the ::after knob. If one does, STOP and say so in the PR instead of changing it.

## Tests (must fail on unfixed code first)
- tests/client/promoSwitchLook.test.ts: read p3.css as text; assert a rule `button.p3-switch::after` sets `content: none`, and the `.p3-check-switch` ::after knob rule is still present. Say "pixels not measured" in the PR body.
- Run existing promo tests (src/modules/organiser/p3/tickets/__tests__/promo.matrix.test.tsx) and `npm run lint`.

## Rules
Source files over 2 KB via scripts/safe-edit.py. HTML entities in JSX (none expected). Run the CI steps that apply; PR body from the template with a "Verified on real data" block and an honest "Not verified: pixels".

## Design
Mockup (owner-approved ticket editor, promo screen): https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG . Expected: one white knob only; no other pixel changes. Also DESIGN-REGISTRY: no new look.
