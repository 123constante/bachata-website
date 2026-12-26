Branch: claude/seo-teacher-pages
Size: 2 files, 15 lines
Brief-version: 2

# Review fix for PR #3692: no teacher phone numbers in server HTML

The branch already exists with an open PR. Start from its head (387e1cc85) and push one commit to it. Do not open a new PR.

## What main lacks
- changes: no phone in the server-rendered teacher row -- grep: phone: null, // no consent

`get_public_teacher_detail_v1` returns `phone` without any consent check, and the loader now writes the mapped row into the server HTML. The live teacher layout never shows a phone.

## Files
- `src/lib/teacherProfileData.ts`
- `tests/teacherProfileSsr.test.tsx`

## Change
- In the shared mapping set `phone: null, // no consent check in the RPC` (keep the field in the type). Do not touch the RPC or any other file.
- Add a test: the RPC row has a phone number, and neither the server render nor the serialised dehydrated state holds it. It must fail first against the unfixed code.

## Six situations
- Signed out: no phone number reaches signed-out visitors through the page.
- No signal: unchanged.
- Reload or Back: same query and key as before.
- Second save: n/a because nothing is saved.
- Account type: same for all.
- Off or not loaded: unchanged.

## Checklist
Done when:
- the new test passes and failed first; lint, typecheck and `npm run test:unit` pass.
- Push once. Never merge, approve or deploy.
