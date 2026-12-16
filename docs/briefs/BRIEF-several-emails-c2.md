Size: 4 files, 390 lines
Design: mockup v4 https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE screens 1 to 5 (exact values below; frozen).

# Several emails C2: "Your emails" list and Remove in Account settings

Repo 123constante/bachata-website, base fresh origin/main. Read this brief with `git fetch origin brief/several-emails-c2 && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c2.md`. Never run `gh api`.

## Files (4)
New `src/lib/signinEmails.ts`, new `src/components/account/SignInEmails.tsx`, new `src/components/account/__tests__/SignInEmails.test.tsx`, edit `src/pages/AccountSettings.tsx` (mount only). Do not touch AccountSwapGate, AuthCallback, MagicLinkConfirmation (another worker is editing them).

## Inventory first
Write INVENTORY.md (paste it in the PR body): every string, state and control in "Screens" below, each with file:line or GAP. End with a coverage count (X of Y).

## Switch
`flags.severalEmails` (exists). OFF = the page is exactly today: no new request, existing `EmailSection`, component loaded with `lazy()` only when ON. ON = the new section replaces `EmailSection` at the top of Home.

## Server (already live)
- `my_signin_emails_v1()` returns `{ok:true, max_emails:3, emails:[{user_id, email, joined_at}]}` (the ADDED emails only; the main email is the signed-in user's `user.email`) or `{ok:false, error:'disabled'|'not_signed_in'}`.
- `remove_signin_email_v1(p_doorway_user_id uuid)` returns `{ok:true, removed_user_id}` or `{ok:false, error:'not_signed_in'|'not_joined'}`.
- `disabled` = show today's `EmailSection` instead (server switch off). `not_joined` on remove = already gone: refetch, show the removed line. Anything else (error, throw, not_signed_in) = the error state. Call the RPCs the way `src/lib/accountSettings.ts` does; if the generated types lack them, cast narrowly in signinEmails.ts only.
- Mask every address with `maskEmail` from `@/lib/accountSwap`. Use react-query for the list, keyed by user id.

## Screens (use this page's existing classes: Section/CARD, NOTE, OUTLINE, DANGER, theme variables, never new hex except the two chip/success greens)
Section title "Your emails". 8px gap between items.
- Loading: title, then three skeleton bars, radius 12: 70% x 14px, 45% x 14px, 100% x 44px.
- Error: title, `role="alert"` 13px danger "We couldn't load your emails. Check your connection.", OUTLINE "Try again" (refetch).
- Loaded, in order:
  1. 13px muted: "Sign in with any of these. They all open this account."
  2. (only after a removal) `role="status"` 13px #8fe0b0: "Removed. {masked} no longer opens this account."
  3. Main row: top border 1px line colour, pt 8px, min-h 44px, space-between, gap 8px. Left: 15px masked email, under it 13px muted "Main email · our emails go here". Right: chip "Main", 11px semibold, radius 8, padding 2px 8px, bg #1f3a2a, text #8fe0b0.
  4. One row per added email, same row style: masked email, under it "Added {d MMM}" (Europe/London, e.g. "Added 16 Dec"). Right: button "Remove", min-h 44px, border 1px #776e60 equivalent (the theme's stronger border if one exists), radius 12, transparent, padding 0 12px, 13px semibold.
  5. OUTLINE "Add another email": rendered only when the component gets an `onAdd` prop AND total emails < max_emails. The add flow is the next slice, so the page passes none yet (no dead button). Test both.
  6. Underlined text button "Change main email" (13px muted, min-h 44px): shows today's `EmailSection` below the section (toggle). The full-screen version is a later slice.
  7. 13px muted: one email: "Have tickets under another email? Add it here." (only when item 5 is rendered). Two or more: "Up to 3 emails. At 3 the add button goes away."
- Remove sheet (use the `SheetView` already used on this page): title "Remove this email?", body 15px "{masked} will stop opening this account. Your tickets and profile stay here.", footer DANGER "Remove email" and OUTLINE "Keep it". While removing: both disabled, one call only, sheet cannot be closed. Failure: stays open, `role="alert"` "That didn't work. Check your connection and try again." Success: close, list updates, removed line shows.

Apostrophes in JSX as `&rsquo;`; keep any non-ASCII out of source (use `&middot;` or \u escapes).

## Tests
Table of states: loading; error then retry; disabled shows EmailSection; 1, 2, 3 emails; add button with/without onAdd and at max; remove ok, not_joined, failure, double tap; switch OFF renders today's section and calls no RPC. Existing AccountSettings tests stay green.

## Done
tsc 0 new errors, tests green, `npm run check:bundle-budget` main vs head with switch OFF same, lint chain links touching these files green. Walk the preview at 390x844 if the switch can be on there; the server switch is off in prod, so say what was mocked. PR body from the template with a "Not verified" line, and list any visible difference from the values above.
