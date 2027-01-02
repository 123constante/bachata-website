# Inventory: one link per person

One row per drawn case in SPEC.md. Files are in `src/modules/teacher-claim/` unless the path says otherwise.

**Coverage: 26 of 28 drawn cases are in this app.** The other 2 are emails, sent by the admin repo.

| # | SPEC case | Drawn as | Shown by | Test |
| --- | --- | --- | --- | --- |
| 1 | List_and_ticks | list | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 2 | Add_a_page | list, Add a page open | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 3 | listLoading | loading | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 4 | listError | no load | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 5 | listBad | bad signal: looking for pages, and making the link | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 6 | listCopy | not copied | PeopleList.tsx (data: AdminPeopleWaitingPage.tsx) | AdminPeopleWaitingPage.test |
| 7 | This_is_me | me | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | PersonLinkPage.test |
| 8 | Signed_in | meIn | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | PersonLinkPage.test |
| 9 | meOrg | organiser only | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | PersonLinkPage.test |
| 10 | meError | error | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | PersonLinkPage.test |
| 11 | 3_pages | meThree | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | walk |
| 12 | 4_pages__long_names | meFour | ClaimScreens.tsx (data: PersonLinkPage.tsx) ThisIsMe | walk |
| 13 | All_yours__after_the_code_ | after | ClaimScreens.tsx (data: PersonLinkPage.tsx) Yours | PersonLinkPage.test |
| 14 | after | after This is me | ClaimScreens.tsx (data: PersonLinkPage.tsx) Yours | PersonLinkPage.test |
| 15 | Finish_my_profile_goes_on | afterNext: the existing question and page steps | PersonLinkPage.tsx finish / goPages | PersonLinkPage.test |
| 16 | partly | one page taken | ClaimScreens.tsx (data: PersonLinkPage.tsx) Partly | PersonLinkPage.test |
| 17 | partlyHas | already has a teacher page | ClaimScreens.tsx (data: PersonLinkPage.tsx) Partly | PersonLinkPage.test |
| 18 | Dead_link | dead | ../teacher-way-in/views/InviteScreens.tsx LinkDead (help prop) | PersonLinkPage.test |
| 19 | used | used link, signed out | ../teacher-way-in/views/InviteScreens.tsx LinkUsed | PersonLinkPage.test |
| 20 | Undo | undo | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 21 | undoDone | undone | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 22 | undoAlready | already | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 23 | undoKept | tickets on sale | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 24 | undoError | undo error | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 25 | undoDenied | not admin | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 26 | undoMissing | no claim | ClaimScreens.tsx UndoAll (data: ../teacher-way-in/UndoClaimPage.tsx) | UndoClaimPage.test |
| 27 | mail | email to you | NOT in this repo: the owner email is sent by the database side (admin repo #3993) | n/a |
| 28 | mailPartly | email, one taken | NOT in this repo, as above | n/a |

`walk` = checked in the browser at 320, 390 and 1280 wide; the same component as the tested cases with more pages.

## Not drawn, and what shows

| Case | What shows |
| --- | --- |
| Claim: email not proven | the existing "Check your email" code step (ClaimAnyonePage.tsx CheckEmail) |
| Claim: too many tries | the existing TooManyTries |
| Claim: nothing handed over, own teacher page already | the existing HasProfile |
| Link page: no signal | the existing InviteBroke, with Try again |
| A DJ or dancer, after the claim | Yours, with "DJ page" or "Dancer page" and no teacher questions |
| 5 suggested pages | the first ones up to 4 in all are ticked; the rest cannot be ticked until one is unticked |
