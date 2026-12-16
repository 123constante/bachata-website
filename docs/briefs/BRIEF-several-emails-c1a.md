Size: 5 files, 350 lines
Design: mockup v4 screens 15 and 16 (frozen, owner "build this"); exact values pasted below because the worker cannot open it.

# Several emails C1a: sign-in swap (lib + screens)

Repo 123constante/bachata-website, base fresh origin/main. Contract: an edge function `account-signin-swap` (deployed) moves a sign-in made with a second email onto the person's main account.
Read this brief with `git fetch origin brief/several-emails-c1a && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c1a.md`.

## Inventory first
Before building, write INVENTORY.md (paste it in the PR body): every field, state and option of screens 15 and 16 and of today's sign-in paths in the current Website and the admin app (the public page shows nothing for this), file:line cited, GAPs listed. End with a coverage count (X of Y).

## Files (5)
`src/lib/featureFlags.ts`, `src/lib/accountSwap.ts` (new), `src/components/AccountSwapGate.tsx` (new), `src/App.tsx`, one test file.
Do NOT touch AuthCallback, Auth, JoinPage, checkout or claimMyDancerProfile: the next slice wires them to `settleAccountSwap`.

## Switch
`severalEmails: import.meta.env.VITE_ENABLE_SEVERAL_EMAILS === 'true'` in featureFlags.ts, comment `Remove by 2026-12-30.` OFF = today exactly: no call, no listener, no screen.

## Edge function contract
`supabase.functions.invoke('account-signin-swap', { method: 'POST' })`
- `{ok:true, joined:false}`: carry on.
- `{ok:true, joined:true, token_hash, type:'email'}`: call `supabase.auth.verifyOtp({ token_hash, type })`; the session is now the main account.
- 401 / 403 (`proof_required`, `main_unavailable`) / 500 (`swap_failed`).

## accountSwap.ts
`settleAccountSwap(session): Promise<'none'|'swapped'|'failed'>` and a small subscribable state `{phase:'idle'|'opening'|'failed', maskedEmail}`.
- One flight per user id; a second caller gets the same promise. A user id that answered `joined:false` (or was swapped into) is never asked again in this page load.
- `joined:true`: phase `opening` (maskedEmail = first 2 characters + `••••` + `@domain` of the signed-in email), then verifyOtp, then `idle`, return `swapped`.
- FAILED = an HTTP error answer from the function, `joined:true` with verifyOtp failing, or no answer (network, not deployed; retry once) when the sign-in is fresh. Fresh = the access token's `amr` has an `otp` or `magiclink` entry under 600 s old. Failed: `supabase.auth.signOut({scope:'local'})`, phase `failed`.
- No answer and NOT fresh (page reload of an existing session): return `none`, ask again next time.
- Never log an email, token or token_hash.

## AccountSwapGate.tsx (mount once in App.tsx inside the router and AuthProvider)
Listens to `onAuthStateChange` for SIGNED_IN and INITIAL_SESSION with a session. NEVER call a supabase method inside that callback: defer with `setTimeout(..., 0)` (supabase-js deadlocks otherwise). Also never await `settleAccountSwap` inside such a callback in your code.
Renders nothing when `idle`. Otherwise a full-screen overlay above everything (fixed, inset 0).
Shared styles (px only): background #0f0d0b; color #f6f1e7; font system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif; line-height 1.4; flex column; justify center; gap 12px; padding 24px; border-box; text centred.
Screen 15 (`opening`):
- title, 28px weight 800: `Opening your account…` (unicode ellipsis)
- paragraph, margin 0, 13px, #a39a8b: `You signed in with ad••••@gmail.com. It belongs to your account.` (masked email)
- centred bar: 120px x 8px, radius 12px, #231f19

Screen 16 (`failed`):
- h1, margin 0, 28px 800: `We couldn't open your account`
- p, margin 0, 15px: `You are not signed in, and nothing changed.`
- both buttons: full width, min-height 44px, radius 12px, padding 0 16px, font 600 14px, content centred
- `Try again`: no border, background #f6f1e7, color #15120e. Goes to `/auth?mode=signin`, phase idle.
- `Back to the site`: border 1px solid #2e2922, transparent, color #f6f1e7. Goes to `/`, phase idle.

## What can go wrong (one test each)
switch off makes no call; joined:false signs nothing out and is not asked twice; joined:true verifies with token_hash and ends idle; two concurrent callers make one call; 403, 500 and verifyOtp failure sign out and show screen 16; no answer on a fresh sign-in fails; no answer on an old session keeps the session.

## Rules
Never merge, approve or apply. Never run `gh api`. Never --no-verify. Edit with scripts/safe-edit.py. Stop after the push and report.
