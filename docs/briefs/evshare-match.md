# evshare-match: the event share sheet matches its picture (ev-share)

Size: 4 files, 90 lines
Design: frozen night-timeline mockup, share sheet (markup below). Owner click 2026-12-14: change only what differs, no new screens.

Repo: 123constante/bachata-website. New branch `claude/evshare-match` off main. Never run `gh api`; read this brief with `git fetch origin brief/evshare-match && git show FETCH_HEAD:docs/briefs/evshare-match.md`.

## Picture (the whole sheet body)
`<button class="main">Send to WhatsApp</button><button class="ghost">Copy link</button><button class="ghost">See it as dancers see it</button>`
Tapping Copy link changes that button's own words to `Link copied`. No intro line. No link box.

## Inventory first
Before building, write `INVENTORY.md` in the PR description: every field, state and option of sharing an event on the Website (`ShareBox` and both its callers), the admin app and the public page, with file:line, GAPs listed. End with a coverage count (kept / changed / removed by this brief). Nothing outside this brief may disappear.

## Change (`src/modules/organiser/p3/v2/EventShell.tsx`, `ShareBox`)
1. `Send to WhatsApp`: an `<a className="btn pri">`, `href={whatsappHref(link)}` from `p3/dash/shareLinks.ts`, new tab, `rel="noopener noreferrer"`, `data-testid="evs-share-whatsapp"`.
2. `Copy link`: `btn sec`, keeps `data-testid="evs-share-copy"`. After a good copy its words are `Link copied` (`V2.linkCopied`). Closing the sheet resets it.
3. `See it as dancers see it`: `<a className="btn sec">`, new tab, `data-testid="evs-share-see"`. New prop `seeHref: string | null`; render it only when set. `EventShell` passes its `pageHref`; `p3/r4/R4FestivalTop.tsx` passes `pub.href`.
4. Remove the `shareLine` paragraph from this sheet only (`V2.shareLine` stays: `NightHub` uses it).
5. The link box (`evs-share-link`, tap to select all) and the `V2.linkBlocked` message show ONLY after the clipboard refuses, so the person can still copy by hand.
The anchors must look like the sheet's buttons (full width, centred text, same height and gap). Check the `.btn` rules; add the smallest CSS needed, scoped to this sheet, with px sizes.

Sheet title and the footer buttons stay as they are.

## Tests
Update `p3/v2/__tests__/matchEventShell.flag.test.tsx`: it reads `evs-share-link` straight after opening. Now check the WhatsApp href instead (same assertions: contains `/event/`, `occurrenceId` present or absent as before). Add: copy success changes the words and shows no link box; copy refusal shows the box and message; `See it` href equals the footer's.

## Rules
No flag turned on. No DB change. No new dependency. Never merge or approve, never `--no-verify`. Run the targeted tests and eslint on changed files, push once with `[worker-done <ticket>]` on the final commit subject, open a PR with the repo template ("Verified on real data" + "Not verified"), stop and report.
