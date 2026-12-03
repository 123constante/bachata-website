# BRIEF: person template PR B (fix 5: slug role-tab links), flag personTemplate stays OFF

Repo: Website. Branch: claude/person-template-fix5b. One PR. No new switch.
Size: max 5 files, 400 lines (model.ts, PersonTemplate.tsx if needed, TeacherProfile.tsx, DJProfile.tsx, DancerProfile.tsx, tests may need a 6th: stop and say so if over cap).

Design: owner-picked Midnight template (board M1-list, artifact HuZq8dc1RKUwbstWvj42wd; canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN). Spec: docs/person-page/ARC.md rule 3.

## Fix 5: role tab links use uuid, ARC rule 3 says slug URLs
model.ts:262 builds tab hrefs with hrefFor(role, id) = /teachers/<uuid>. Use the slug the page was opened
with (`slugOrId` in PersonPage.tsx; see roleSwitch.ts rolePagePath(role, slugOrId)). Pass it into the model
input; fall back to id when absent. Team tab (organiser) keeps hrefFor.

Check first: hrefForRole in badges.ts for teacherPagesOpen logic before changing the id. Each of the 3 profile pages passes its resolved slug into PersonTemplate; fall back to the id.
## Tests
Table-driven vitest: tab href uses slug; falls back to uuid when no slug (never /teachers/undefined); Team tab unchanged; flag-off render unchanged. Red first on unfixed code.
