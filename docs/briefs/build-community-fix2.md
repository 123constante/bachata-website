Branch: claude/community-fix2
Size: 4 files, ~70 lines
Brief-version: 1
Model: sonnet

# Meet the Community: show "Dancer" on dancer-only cells, strip faces from the end of the list

Design: the locked mockup `docs/design/community-djlook-mockup.html.md` (DJ-look page, already built); this brief only adds two owner-picked tweaks to it (owner clicks 2026-12-04: "Dancer, softer grey", "Faces from the end of the list"). Look-only change, flag communityPage already ON. Base: main (PR #2838 merged). Do NOT touch anything else.

## Step 0: inventory first (before any code)
Write `INVENTORY-community-fix2.md` in the branch root (NOT `INVENTORY.md`, that file belongs to main and must never be changed or deleted). List every place that prints a role line or builds strip faces, with file:line: `roleText` and its uses in `src/modules/community-page/CommunityPage.tsx` (line ~98-105), `.cm-rl` in `community.css` (line ~72), `stripCards` faces in `communityModel.ts` (line ~160), the tests naming them. Mark each CHANGE / KEEP. End with "N of N rows built". Delete this file before the last commit and paste it into the PR body.

## What changes
1. Dancer label. A person whose roles are ONLY `dancer` shows the text `Dancer` under the name, in a softer grey: add class `cm-rl cm-rl-dancer` with colour `#8F8678` (the rest of `.cm-rl` unchanged: 10px, 700, letter-spacing .06em, uppercase). A person with any DJ / Teacher / Organiser role still shows only those roles ("DJ · Teacher"), never the word Dancer, in orange as today. Keep `roleText` returning only non-dancer roles (it is also used for the aria-label). Add a new exported helper in `communityModel.ts`, `roleLine(roles)`: returns `{ text, dancerOnly }` (`text` = roleText, or `Dancer` when the roles are only dancer). The cell renders `roleLine`. aria-label stays: name + non-dancer roles only (no "Dancer", no city).
2. Strip faces. `stripCards` takes the 4 faces from the END of the role's list instead of the start: `mine.filter((p) => p.photo).slice(-4)`, so the strip does not repeat the first people of the grid below. Order inside the four stays as the grid order. Count is not shown (owner decision). Keep everything else about the strip.

## Tests (edit `src/modules/community-page/__tests__/communityPage.test.tsx` only)
- `roleLine`: [dancer] -> Dancer + dancerOnly; [dancer, teacher] -> "Teacher", not dancerOnly; [dj, teacher] -> "DJ · Teacher"; [organiser] -> "Organiser".
- Update the existing cell test (line ~251): a dancer-only cell DOES show `Dancer` with class `cm-rl-dancer`; a multi-role cell never shows the word Dancer; aria-label still has no "Dancer" and no city.
- Update the strip test (line ~158): faces are the last 4 with a photo, 4 max, all with photos; with 6 photo people the faces are the last four, none of the first.
- Keep every other Community and Dancers test green.

## Files (max 4)
`src/modules/community-page/communityModel.ts`, `CommunityPage.tsx` + `community.css` count as ONE edit unit only if you need both; list: communityModel.ts, CommunityPage.tsx, community.css, `__tests__/communityPage.test.tsx`. If that is 4 files, that is allowed for this brief (max 4).

## Rules
px font sizes only (phone root 13.5px); HTML entities in JSX for punctuation; files over 2 KB through safe-edit / safe-write; no migration, no RPC change, no other file.

## Finish
`npm run test:unit` (community + Dancers tests), `npm run lint`, `npm run pre-ship`. Push, open ONE PR "fix(community): Dancer label on dancer-only cells, strip faces from the end". PR body: "Verified on real data" with an honest "Not verified" (the 390x844 walk is done by the orchestrator on the Dell). Never merge.
