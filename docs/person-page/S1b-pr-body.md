## Summary
Person page template S1b (ARC `docs/person-page/ARC.md`, brief `docs/briefs/person-template-s1b.md`): views + teacher wiring, **switch OFF** (`flags.personTemplate`), prod unchanged.

- `template/PersonTemplate.tsx`: shell (ground, 480 px column, 44 px Back row via `backRule`), TOP (104 px photo with `usePhotoFallback` or initials on accent, h1 name, flag chip + city, each hidden when empty), tabs (`<nav aria-label="Roles">`, `aria-current="page"`, 44 px explicit px, no row when the model gives none, 44 px held while roles load), role-card slot, ABOUT (6-line clamp + 44 px More/Less, empty rows hidden). Skeleton = same boxes in page order. Colours only from `tokens.ts` (focus ring via a CSS var).
- `template/TeacherCard.tsx`: green header (role + years headline), style chips (wrap, no +N), next classes (max 3 from the model, date tile), empty note / "No classes coming up".
- `TeacherProfile.tsx`: when `flags.personTemplate` is ON (wins over personWorlds), builds the model from the teacher RPC row (+ `bio`, already returned by `get_public_teacher_detail_v1`), `usePersonSnapshot` roles/organisers, `useProfileProgramAppearances('teacher', id)` after mount, `today = londonTodayKey()`. No `levels` passed (RPC has none). Missing/error falls through to the existing not-found state. **Diff is additions only (0 lines removed): the OFF page is untouched.**
- `middleware.ts`: `/teachers/*` returns `next()` when `process.env.VITE_ENABLE_TEACHER_DETAIL === 'true'` (static key, same pattern as `gateEnv`); OFF keeps the bot card. Matcher entry kept (S5).
- `model.ts` untouched (review nits N1-N3 go to S2).

Size: 5 files, 453 lines added (334 production + 119 test) -- over the 400 budget by the view test; handover doc adds a 6th (docs).

Contrast pairs used (WCAG, measured): ink/card 17.74, ink/ground 15.66, muted/card 7.56, sub/ground 9.10, accent/card 6.45, accent/ground 5.70, onAccent/accent 6.45, onAccentSmall/accent 5.34, chip ink/chip bg 8.27. All >= 4.5:1.

Preview: Vercel preview of the final push (API not reachable from the worker sandbox; URL is on this PR's Vercel check). Both flags are OFF there, so it shows today's page.

## Verified on real data
- Shapes surveyed: prod `stsdtacfauprzrdebmzg`, read-only SELECT on `dancer_profiles` (ids/slugs only) for Julian Mr M and Anna Galenda; live public RPC reads through the local dev server (anon key): teacher detail row, person roles, timeline. Shapes met: teacher with empty card fields + 1 upcoming festival class + website that is an Instagram URL + no bio (Julian); 17 years, 6 styles, 1 class, 4 mixed-code languages, IG only, long bio with emoji (Anna).
- Checks run: `npx vitest run src/modules/person-page/template` 24/24 green (15 model + 9 view tests on the ARC Situations: Julian, Anna, Kike & Nahir shapes, one role, no photo/city/flag, 20+ classes, past/cancelled, roles loading, About clamp, skeleton order, no hex / no non-ASCII in views); `tsc -p tsconfig.app.json` 0 errors in branch files, `tsc -p tsconfig.node.json` 0 in middleware.ts; `npm run lint` 32/36 links green, the 4 red (check:no-social-word, lint:architecture, check:rpc-typing, check:onboarding-write-doors) are red on main and name none of these files; `npm run check:mojibake` clean; `/code-review` low: no findings; `npm run pre-ship` RED only on items outside this diff: the same 4 lint links, 17 live-DB/sandbox unit tests in 5 tests/ files, bundle-budget home +0.5 KB / event +6.2 KB and first-load-requests on routes that import none of these files; eslint 0 errors in branch files.
- NOT verified: pre-ship green (see above; bundle numbers not compared to a main build); the owner-day preview walk (390x844, Julian Mr M, Anna Galenda, Kike & Nahir with both flags ON) is done by the orchestrator after the PR; `process.env.VITE_ENABLE_TEACHER_DETAIL` read in the Edge runtime on a preview with the flag ON (preview env has it OFF and I cannot set Vercel env; Vercel API unreachable from the sandbox); Kike & Nahir not found by name in `dancer_profiles`, not walked on real data; Team tab on real data (organisers are only loaded when `flags.hubOrganiserCard` is ON -- S2 owns the Team rule); real photos (image CDN not reachable from the sandbox, so the walk showed initials); 320 px width.

## Phone QA
- Sizes checked: 390x844 (local dev, prod data, both flags ON)
- Walked: /teachers/julian-mr-m (tabs Teacher/DJ/Dancer, Teacher current, 1 class, About without About-me row, no horizontal overflow); /teachers/anna-galenda (17 years teaching, 6 chips wrap, 1 class, long bio clamp, IG row, no Website row, no horizontal overflow)
- Not verified: 320 px and 360x640; real photos; Kike & Nahir; the owner-day preview walk with both flags ON (orchestrator)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAo9BZ5tSj3Vt3wCB6
