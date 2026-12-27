# Teacher way in, part 2: where each drawn screen lives

Drawing: branch `claude/teacher-way-in-draw`, `prototype/teacher-way-in/main.tsx` (order, states) and `views/Journey.tsx`.
Everything after the email step. Views are in `src/modules/teacher-way-in/views/Journey.tsx` unless named.

| Drawn screen | Drawn state | Where in the build | When it shows |
|---|---|---|---|
| Not listed: name | normal | `TeachQuestionsPage` step `name`, `TeachName` | not listed only |
| No city yet: city | normal | step `city`, live `PosterCity` | no saved city |
| Years teaching | normal | step `years`, `TeachYears` | always, pre-filled |
| Styles | normal | step `styles`, `TeachList` (the editor's own style list) | always, pre-filled |
| Private lessons | normal | step `private`, `TeachList` | always, pre-filled |
| Dancer: lead or follow | normal | step `lead`, live `PosterLead` | not saved yet |
| Dancer: years | normal | step `dyears`, live `PosterYears` | not saved yet |
| Dancer: partner | normal | step `partner`, live `PosterPartner` + `PosterPartnerSheet` after Yes | not answered yet |
| Dancer: photo | normal | step `face`, live `PosterPhoto` + `useFaceSend` | no saved photo |
| Finished page | Claimed | `Finished` with `fresh` | after a claim made in this journey |
| Finished page | Not listed | `Finished` without "Not me?" | a page made here |
| Finished page | Switched off | `Finished` with `off` | the public page answers "not found" |
| Finished page | Organiser link (waiting) | not built | the brief has no organiser link; nothing sets it |
| Your undo page | Ask | `UndoClaimPage`, `UndoClaim` `ask` | claim is live |
| Your undo page | Undone | `done` | after the tap |
| Your undo page | Already undone | `already` | undone before |
| Your undo page | Not admin | `denied` | server says `admin_only` |
| Page taken | words box | `TeachPage` step `told`, `ToldUs` | words go with the report (v2) |

States the drawing does not have, added in the same frame: loading (`PosterLoading`), "One moment" with Try again (no
answer), "No claim here" (`not_found`), an error line with Try again or Message us.

Small differences: a switched-off page has no "See my page" (there is no public page to open); `Teacher` alone when no
city is saved; the city step carries two small lines (P773, P774).
