# Deep review r1: website PR #3369 (several emails C1a, sign-in swap)

Size: 7 files, 500 lines
Design: none (db/docs/ci)

Repo: 123constante/bachata-website. Review only; change no code. PR #3369, branch `claude/several-emails-c1a`, head `c445b2f94b4f013b265a6b1ce4e3b39ca9becdde` (review the diff against origin/main). Claims: docs/handover/several-emails-c1a.md (verify them). Server side it calls: the `account-signin-swap` edge function in 123constante/bachata-admin (`supabase/functions/account-signin-swap`, on main, deployed); read it if you can, else say so.

This is sign-in code behind `flags.severalEmails` (`VITE_ENABLE_SEVERAL_EMAILS`), OFF.

## Check, hardest first
1. Switch OFF: nothing changes at all (no listener, no call, no screen).
2. Can a person be signed out, stuck behind the full-screen layer, or looped: repeated auth events, token refresh, two tabs, reload, offline, slow answer, the SIGNED_IN that verifyOtp itself raises.
3. Failed swap signs out through `useAuth` signOut (it also clears person-scoped browser storage). Is typed input lost that should not be? Is the ref to signOut current when it runs?
4. An HTTP 5xx on a page reload of an OLD session signs the person out (the builder flagged this). Say whether it is a real harm and what the smallest fix is.
5. No email, token or token_hash in logs, storage or URLs.
6. CI at head.

## Output
Write docs/review/3369-r1.md. First line names PR #3369 and `head c445b2f94b4f013b265a6b1ce4e3b39ca9becdde`. Second line: `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. Every finding has a ONE-LINE heading with severity and file:line, then the failing input/state and the wrong result. BLOCK only for a finding that signs out or locks out a person wrongly, loses or exposes data, or changes behaviour with the switch off.
