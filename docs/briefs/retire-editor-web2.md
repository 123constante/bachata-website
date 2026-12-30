Brief-version: 2
Branch: claude/retire-editor-web2
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 12 files, 940 lines
Design: the frozen drawing on this branch (41cebee5e), folder prototype/retire-old-editor. Real app parts, made-up data. The build matches it exactly.

# Website 2: admin adds a teacher or DJ by name (B), receive the admin's pasted flyer (I)

An admin adds a missing teacher or DJ by name from the name search and stays on the line-up. A flyer pasted in the admin app arrives in the website editor and is used only after "Use this flyer". No feature switch; undo = revert the PR. No database change: the server part is live. Typed input is never lost on any error.

## What main lacks
- an admin cannot add a teacher or DJ by name -- grep: admin_add_named_person_v1
- a flyer sent by the admin app cannot be received -- grep: bc-flyer-ready

## Files
- src/modules/organiser/p3/v2/PeoplePickerScreen.tsx
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/PeopleGroup.tsx
- src/modules/organiser/p3/screens/HeadlinersScreen.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/addPerson.ts (new)
- src/modules/organiser/p3/v2/FlyerFromAdmin.tsx (new)
- src/modules/organiser/p3/v2/pastedFlyer.ts (new)
- src/modules/organiser/p3/new/NewNightPage.tsx
- src/modules/organiser/p3/new/CreateStepsV2.tsx
- src/modules/organiser/p3/new/CreateFlow.tsx
- src/modules/organiser/p3/v2/__tests__/retireEditorPeopleFlyer.test.tsx (new)

## Two small fixes (same files)
- A draft already saved on the server, with nothing unsent, still asks "Your last changes are not saved yet" on Switch or Add on the new-event screens, although Back leaves without asking (CreateStepsV2.tsx savedDraftHeld, NewNightPage.tsx guardNow). It must leave without asking. A draft with unsent changes must still ask. Test both.
- A form filled from a pasted link is headed "From your flyer" (CreateStepsV2.tsx and CreateFlow.tsx, the flyer notes card). When the notes include code from_link, the heading is "Read from your link". A flyer keeps its heading. Test both.

## Drawing and spec
- Your design source is prototype/retire-old-editor/screens/ on this branch (index.tsx and cases.json give every drawn state). There is no other spec.
- The screens/linkpaste views are already live on main (NewNightPage.tsx says "Read from your link" and "The link says"). Do not copy them over the live files.
- First commit: copy each drawn views/ file over its live file (new ones move into p3 under the same name), unchanged. After that only add lines, or put states and data in a wrapper file. A script refuses more than 3 drawn lines removed or more than 15% added. If you cannot stay inside that, keep going and report the file, the count and why. If main changed a live file since the drawing, keep main's lines and report it.
- Add no new styling. Words exactly as drawn.
- Keep the whole prototype folder in the PR.

## Branch
- Rebase onto origin/main first, keeping the drawing commits. Push with --force-with-lease. PR #3924 is already open on this branch: update its title and body, do not open a second one. Do not merge.

## Rules B (screens/people)
- admin_add_named_person_v1({ p_role: 'teaching' | 'djing', p_name, p_request_id: uuid, p_confirm_same_name }). Answers { status: 'added', profile_id, name } or { status: 'same_name', matches: [{ profile_id, name }] }. Name 2 to 80 characters with a letter (refusal invalid_payload: bad_name). Admin only.
- same_name: show the matches; adding a new one needs the second tap, which sends p_confirm_same_name true. One request id per name typed, reused on retry.
- added: the person is put on the line-up through the same path as a picked search result.
- Organisers see today's screen ("ask the team"): pass onAdd only when useIsAdmin says yes.
- Such a person has no public page. A line-up, public or in the editor, must not link to one: find who links names to profiles and check; if a change outside Files is needed, make it small and name it.

## Rules I (screens/adminflyer)
- The admin app (another origin, http://localhost or http://127.0.0.1, any port) opens a website tab with window.open and ?pasted=1 on the editor address of an event, or on the create address for a new one.
- With ?pasted=1 and a window.opener: post { type: 'bc-flyer-ready' } to the opener (no data in it). Accept one message { type: 'bc-flyer', file: Blob } only when event.source is the opener AND event.origin's hostname is localhost or 127.0.0.1. Accept image/jpeg, image/png, image/webp up to 5 MB. Ignore everything else.
- Nothing arrives in 10 seconds, no opener, or a bad file = the drawn "lost" state with Choose picture.
- Existing event: the drawn sheet; "Use this flyer" saves by the editor's own flyer save. New event: the picture becomes the create form's flyer, as if chosen there; if you cannot do this without a new screen, report it.
- The sheet shows only to someone who may already edit that event. Put the two address formats in the PR body: the admin job needs them.

## Done when
- Every drawn state of your screens renders in the real app.
- Tests cover each save: success, refusal, no signal, second tap. Run the unit tests you touched, typecheck, lint and build.
- PR body lists what you wired, what you did not, and the six situations ticked.

## Six situations
- Signed out: sign in and come back; nothing is sent.
- No signal: say so, keep what was typed, Try again works.
- Reload or Back: saved draft restored, or nothing was saved and the screen says nothing false.
- Second save: buttons off while sending; no duplicate person, date, price or event.
- Account type: "add by name" is admin only; organisers and owners see today's search. The flyer sheet follows today's editing rights.
- Off or not loaded: loading state or the screen as it is today, never blank.

## Prototype checklist
- [ ] Name search: "add as a new teacher/DJ" row (admin)
- [ ] Same-name list and second tap
- [ ] Flyer sheet: "Use this flyer", keep the old one, Close, Choose picture
- [ ] Each state in the people and adminflyer cases.json

End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
