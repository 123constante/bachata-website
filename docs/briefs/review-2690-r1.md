# Brief: Review website PR 2690 (quick review, read-only)
Brief-version: 2
Branch: claude/review-2690-r1
Lane: normal, Opus. Repo 123constante/bachata-website. One PR (docs only).
Size: 1 files, 60 lines

## Goal
Independent quick review of PR #2690 (branch claude/dancer-fields-s1-show, M1 look public dancer page behind flag dancerPageFields, OFF). Write the review doc 2690-r1.md in the review folder on branch claude/review-2690-r1. Do not edit code.

## What main lacks
- no review doc for PR 2690 exists -- grep: 2690-r1

## Files
- docs/review/2690-r1.md (new)

## What to build
1. git fetch origin claude/dancer-fields-s1-show; read the WHOLE diff vs origin/main. The brief it was built from: docs/briefs/dancer-fields-s1-show.md on branch brief/dancer-fields-s1-show.
2. Check: flag OFF = page byte for byte as before (existing tests and snapshots pass unchanged); email and phone never rendered; bio/songs/achievements rendered as text only; partnerYearsLine cases (min only, max only, equal, min>max, 0/0, none); Back label exactly "Back"; empty rows not rendered, no empty headings; explicit px sizes, 44px taps; honest PR body "Verified on real data" / "Not verified".
3. Run the PR's tests and tsc on the branch, plus one input the builder did not use (null elements in songs array, whitespace-only bio, 2000-char bio).
4. Write the doc: `## Verdict: PASS` or `## Verdict: FAIL`, `head <7 chars>` of the PR head, Files read, Checks run, Findings (nits separated from blockers). Prefer to FAIL anything unverified.

## Do NOT touch
Any file except docs/review/2690-r1.md. Never merge or approve.

## Done when
One push of the review doc; last commit subject ends with the [worker-done ...] marker. Docs-only PR: no Phone QA section.
