Branch: claude/organiser-team-guards-a
Size: 3 files, 200 lines max

# Brief: organiser guards A FIX (independent review of PR #2944: FIX FIRST)
Brief-version: 1
Repo 123constante/bachata-website. Continue on the existing branch claude/organiser-team-guards-a (PR #2944). Model: sonnet. Same flag `organiserTeamGuardsA`, default OFF; flag off = today exactly. Read docs/briefs/organiser-team-guards-a.md for context.

## Finding 1 (MEDIUM) TicketEditor.tsx ~219, ~361
`askOwner` is the first branch of the pay card, so it overrides `onboard.switchedOff` (platform payments off: owner cannot connect) and `stripe.state === 'waiting'` (owner already connected, Stripe checking). Copy then tells the team member to ask the owner to connect: false. Fix: `askOwner = flag && !!blockLive && !owner && !onboard.switchedOff && stripe.state !== 'waiting'`. Keep Save hidden for a non-owner in those states (separate `hideSave = flag && !!blockLive && !owner`) so the old "Connect payments first" Save trap does not return. Those two states show their existing cards/copy.

## Finding 2 (MEDIUM) raffle/RaffleParts.tsx ~96, ~135
"Who can win" audience buttons: organiser_raffle_audience_set_v1 also allows only admin/owner. `audOff` only checks `!read.canEdit`. Fix: disable audience buttons for non-owner/admin when flag on (same ownerOnly rule as the series switch), same note.

## Finding 3-4 (LOW)
RaffleParts.tsx ~78: replace blacklist with allow-list: `role !== null && role !== 'owner' && role !== 'admin'` (role null unchanged). TicketEditor.tsx ~221-229 Send: swallow only AbortError; otherwise try the clipboard; if that fails show the message text on screen so it can be copied by hand. ~490: `seriesName` fallback "our event" when empty.

## Tests
Add: manager + switchedOff, manager + waiting, manager + started (card text + no Save as designed); audience buttons disabled for manager with flag on, unchanged flag off; role null unchanged; Send with no clipboard shows text.

## Do NOT touch
.github/**, .env*, migrations, other flags, files not named above (TicketEditor.tsx, RaffleParts.tsx, tests).

## Done when
typecheck + lint + touched tests green; one push on the same branch; PR body updated with checks run and what was NOT verified; last commit subject ends with the [worker-done ...] marker from your prompt.
