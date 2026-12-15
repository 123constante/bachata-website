# BRIEF: flag cleanup M1: eventSubdomainLinks client switch removal

Size: 5 files, 60 lines
Design: none (no screen change; the live ON path stays exactly as it is)
Lane: normal, deep review (event links on every card). Branch: claude/flagclean-m1-subdomain-client. Owner "go" 2026-12-15 (flag cleanup). Look-only: undo = revert the PR.

## Goal
Switch `eventSubdomainLinks` (VITE_ENABLE_EVENT_SUBDOMAIN_LINKS) is ON in production (and preview). Remove the client key and keep the ON path. The server env EVENT_SUBDOMAIN_LINKS in app/ is a SEPARATE job (M2): do not touch app/.

Files (re-grep origin/main for `eventSubdomainLinks` to confirm lines):
- src/lib/featureFlags.ts ~129-130: delete the comment and the `eventSubdomainLinks` line.
- scripts/flag-expiry.json ~14: delete "eventSubdomainLinks".
- src/lib/seo/eventHref.ts ~26: drop the `flags.eventSubdomainLinks &&` condition (and the flags import if now unused); keep the slug/label/reserved checks exactly; fix the doc comment ~14.
- src/lib/seo/eventHref.test.ts: remove the mockFlags hoist/mock and the flag-OFF test(s); keep ON assertions.
- src/lib/seo/eventPageUrl.test.ts: LEAVE ALONE (its mock is dead but harmless; eventPageUrl never reads the flag).
- tests/buildEventListJsonLd.test.ts ~3, 208-225: remove the mockFlags and the flag-OFF branch of the "follow the flag" describe; keep ON.
- Run `npx vitest run src tests/client` locally if you can; if any OTHER existing test starts failing because it expected the flag-OFF /event/<slug> link, STOP and list those files in the handover (do not edit them; they become M1b).

## HARD RULES
- Do NOT touch app/ or any EVENT_SUBDOMAIN_* server env. Do not touch Vercel env vars or other switches. Non-ASCII in tests: \u escapes.
- Files over 2 KB: scripts/safe-edit.py. No dancer-app file in this PR (dancer-area-isolation).
- If the change exceeds 5 files / 400 lines: STOP and say so in the PR body.

## Definition of done
`grep -rn eventSubdomainLinks src scripts tests` empty; `node scripts/check-flag-expiry.mjs` passes; `npx vitest run src/lib/seo tests/buildEventListJsonLd.test.ts` green; `npx tsc --noEmit -p .` 0 errors. Handover docs/handover/flagclean-m1-subdomain-client.md.
