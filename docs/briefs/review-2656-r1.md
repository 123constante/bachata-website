# REVIEW: website PR #2656 r1 (person template S1b views + teacher wiring, Opus build)

Repo 123constante/bachata-website. Review branch `claude/review-2656-r1` from origin/main. Docs only: write `docs/review/2656-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 200 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main (approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN). No design work.

## What to review
`git fetch origin feat/person-template-s1b && git diff origin/main...FETCH_HEAD`. Brief: `git fetch origin brief/feat/person-template-s1b && git show FETCH_HEAD:docs/briefs/person-template-s1b.md`. Worker notes: `docs/person-page/S1b-handover.md` on the PR branch.

Depth: DEEP for `middleware.ts` (routing / bot meta), QUICK for the views. Check:
1. middleware.ts: `/teachers/*` returns `next()` only when `process.env.VITE_ENABLE_TEACHER_DETAIL === 'true'`. Is that env var readable at runtime in Vercel Edge middleware (compare how `gateEnv` / other keys are read in the same file and in vercel config)? With the flag OFF, is behaviour byte-identical to main for bots AND humans? With it ON, do bots still get a usable card or a blank SPA shell (state which; SEO meta per role is S5 scope, so blank = nit unless it breaks today's OFF path). Any other path (/djs, /dancers, /people) affected? Matcher unchanged?
2. TeacherProfile.tsx: diff additions-only claim true; OFF path untouched; ON path gated on `flags.personTemplate`; no new network call fires when the flag is OFF (hooks order: no conditional hook calls breaking React rules).
3. Views: colours only from `tokens.ts`, no hex/non-ASCII punctuation in TSX strings (HTML entities rule), tap targets explicit px (>=44), About clamp + More works, empty rows hidden, tabs `aria-current`, missing/error falls to existing not-found.
4. Tests in `views.test.tsx` would fail if the rules broke (max 3 classes, no tab row for one role, skeleton order).
5. Worker claims pre-ship reds (4 lint links, 17 live-DB tests, bundle-budget home +0.5 KB / event +6.2 KB) are also red on main and not caused by this diff: verify the bundle claim by reasoning about imports (does anything on /event or /city import the new files or a changed module?). Real regression = BLOCK.
Verdict line at top: PASS / PASS WITH NITS / BLOCK.
