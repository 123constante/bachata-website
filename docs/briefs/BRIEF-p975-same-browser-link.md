# BRIEF: an emailed sign-in link works only in the browser that asked for it (P975)

Repo: 123constante/bachata-website. Branch: claude/p975-same-browser-link
Size: 6 files, 200 lines
Design: none - no new screen. Reuse the existing "link did not work" state on AuthCallback.
Lane: careful (sign-in). Model: opus. Owner click 2027-01-02: "Same browser only".
Switch: sign-in changes ship behind a switch (default off, expiry = release + 14 days, entry in scripts/flag-expiry.json), unless the switch cannot work for a client-construction option: then say so and explain in the PR body.

## Problem
`src/integrations/supabase/client.ts` uses `flowType: 'implicit'` with `detectSessionInUrl: true`, and
`AuthCallback` accepts any resulting session. A person can send their own sign-in link to somebody else,
who is then signed in to the sender's account.

## Wanted
- A sign-in link asked for in browser A signs in only in browser A.
- Opened anywhere else: no session is created. The page says in plain words to type the code from the same
  email on the screen where it was asked for, or to ask for a new one there.
- Typing the emailed code keeps working everywhere, unchanged.
- Nobody already signed in is signed out. Links already in inboxes at release: say what happens to them.
- Typed input is never lost on any error.

## Check first, and write the answers in the PR body
List EVERY producer of a URL that carries a session or code into this app, in this repo and in the admin
repo if you can read it: signInWithOtp, signInWithOAuth, password reset, signup confirm, email change,
`auth.admin.generateLink` (edge functions: claim links, invites, emails). PKCE mode rejects implicit
fragments, so any server-made link would break. Also check:
- `src/integrations/supabase/eagerAuthClient.ts` and `app/routes/catchall.tsx` (early session parse),
- the shared sign-in across subdomains (`src/lib/sharedSessionStorage.ts`): is the code verifier readable on
  the origin the link returns to? `emailRedirectTo` may point at another origin than the one that asked,
- in-app browsers (link opens in Mail/Instagram's browser): expected to refuse, must show the words above.
If a producer you cannot change would break, do NOT switch the whole client to PKCE: choose the smaller
safe fix (for example AuthCallback only accepting a link this browser asked for) and explain it. If no safe
fix exists inside the size cap, STOP and write why.

## Test these (report each in the PR body)
signed out; no signal; reload or back on /auth/callback; second use of the same link; account type
(dancer, organiser, new account); switch off / not loaded.

## Do not
Change the code-entry screens, copy elsewhere, CSS, or other switches. No migrations. Never run `gh api`.

## Done
Tests that fail on the unfixed code: foreign-browser link creates no session; same-browser link signs in;
emailed code still signs in. Auth tests, lint and typecheck green. PR body from the template with
"## Verified on real data" including honest "NOT verified".

Brief-version: 2

## What main lacks
- changes: a sign-in link is not tied to the asking browser -- grep: flowType: 'implicit'

## Files
- src/integrations/supabase/client.ts
- src/pages/AuthCallback.tsx
- tests for AuthCallback

## Six situations
- Signed out: the link page is public; a foreign browser stays signed out.
- No signal: the callback keeps its existing error state; no session is made.
- Reload or Back: a used link shows the existing "link did not work" state, no crash.
- Second save: a second use of the same link makes no second session and keeps an existing one.
- Account type: same rule for dancer, organiser and new account.
- Off or not loaded: switch off = today's behaviour exactly.
