# subdomain-signin-d fix round 1 (dt_614f5bea50a0)
Done: Account target is www dancer home (WWW_DANCER_HOME_URL, not exported); currentHost/old URL exports removed (knip: no hits on signedInHint); ticketsHintNote asserts full returnTo https://<sub>/event/e1 and flag-off href == buildSignInHref('/event/e1'); expectations updated in signedInHintHook, navV3Bar, globalHeaderSigninHint tests.
Checks: 175 related vitest tests pass; tsc --noEmit: 0 errors; check:mojibake clean.
Not verified: full CI, browser walk (no visible change this round).
