# Independent deep review r1: Website PR #3573 at head 065bf1ea29beb356c9ec2d0472102b49c637b96b

Repo 123constante/bachata-website. Read-only. Branch draw/teacher-styles. A deep review, because this
changes what gets SAVED (a teacher's teaching_styles list).

Do NOT run `gh api` (it hangs on a permission prompt). Read this brief and the code with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

Size: 24 files, 640 lines added, 36 removed
Design: the approved mockup is frozen; the four screen files are StyleTicks.tsx, inputs.tsx,
RoleProfilePage.tsx and roleWizard.tsx (all under src/modules/areas/shared/).
Head: `git fetch origin draw/teacher-styles`; sha must be 065bf1ea29beb356c9ec2d0472102b49c637b96b.
Worker handover: docs/handover/teacher-styles.md on that branch.

## What it should do
A tick list of bachata styles in the teacher form (teacher page, teacher wizard step, organiser P3 sign-up
step). A teacher with no saved styles starts ticked from the dancer profile's favorite_styles
(my_dancer_edit_v1). Nothing is stored until Save. One style list (teachingStyles.ts) feeds all screens and
the public grouping. Old saved spellings are tidied on the next save. No switch, no SQL.

## Check (prove each finding with current code or a command you ran)
1. No save without a Save tap: the pre-tick must never reach the server on load, on another field's
   autosave, on a failed or slow dancer read, or when the teacher leaves the screen.
2. A late dancer read must not overwrite ticks or typed text the teacher already changed.
3. Failed, signed-out and offline reads: no fake empty list saved over a real one; typed input not lost.
4. diffPatch in roleModel.ts: saving an untouched record sends no command; tidying never drops or
   duplicates a style; off-list names such as "Bachata" and "Cha cha cha" survive.
5. P3 sign-up step (personModel.ts, PersonFlow.tsx): reload, back and second save behave.
6. Public Styles boxes (DancerCards.tsx styleFamilies) group the new names correctly.
7. Changed tests still test something (mutate one line to prove for areas.teacherStyles.test.tsx).
8. Six situations: signed out, no signal, reload or back, second save, account type, off or not loaded.
Known and accepted by the owner: a teacher who clears every style and saves sees them suggested again.

Run: npx vitest run src/modules/areas src/modules/organiser/p3 src/modules/person-page and npx tsc --noEmit.

## Output
Review doc docs/review/3573-r1.md on a branch named claude/review-3573-r1, first line
"# Review PR #3573 r1, head 065bf1ea29beb356c9ec2d0472102b49c637b96b", then heading lines
`## Verdict: PASS` (or PASS WITH NITS or BLOCK) and `## Hard-tier: PASS|FAIL`.
Never merge or approve; no code changes.
