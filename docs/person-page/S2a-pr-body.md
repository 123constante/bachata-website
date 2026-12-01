Person page template S2a: model fixes, switch OFF, prod unchanged. Closes S1a nits N1-N5; decisions for S1b N1/N8 and the W1 rule written into ARC.md.

Rule-3 tests were run against the unfixed model first: 8 failed (Julian, IG-link with query, same handle, different handle, post link, reel link, post link in IG box, href check); all 35 pass now.

## Verified on real data
- Shapes surveyed: prod dancer_profiles (archived_at null) 2026-12-01: 60 have website_url; 47 instagram.com links; 40 with instagram empty; 7 with both (6 same handle, 1 different); 0 post/reel links. Julian, Anna Galenda, Kike & Nahir are table-test rows.
- Checks run: vitest src/modules/person-page/template 35/35; tsc -p tsconfig.app.json 0 errors in person-page/template files (other errors exist in app/routes and tickets tests, not touched); check:mojibake clean.
- NOT verified: npm run pre-ship (timed out at 500s in the sandbox); full lint chain; CI job steps run locally; browser walk (orchestrator does it after S2a + S2b merge).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBRVxnWET8udyzsMYS
