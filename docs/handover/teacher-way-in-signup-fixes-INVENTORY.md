# Sign-up fixes P773, P774, P776, P777: where each problem is fixed

Flow: the poster sign-up (`/app/welcome`, `dancerSignupPoster`). Flag off: unchanged.

| # | Problem (audit card) | Screen / state | Fixed in |
|---|---|---|---|
| P773 | A town not in the list is a dead end (5) | City | `OnboardingV3` passes the #3811 line to `PosterCity` |
| P774 | Nobody is told what is coming, or who sees name, city, photo (6) | City, while no photo yet | same, #3811 wording |
| P776 | Phone Back leaves sign-up (8) | Every question | `usePhoneBack.ts`, `OnboardingV3` |
| P776 | Coming back at the partner question skips it (8) | Resume, no photo yet | `OnboardingV3` reads `my_profile_missing_v2` |
| P776 | Partner asked again after No (8) | Resume and forward moves | same |
| P777 | Years list of 77 rows (9) | Years | `PosterYears`: 11 rows, earlier years in one list |
| P777 | Yes to partner opens a second compulsory form (9) | Partner | `OnboardingV3`: saves yes/no only |
| P777 | Error advice that does not work, Skip hidden (9) | Bio, refused link | `PosterBio` |
| P777 | Styles list fails with no retry (9) | Styles | `PosterStyles`, `useLazy` |
| Brief | Empty city list with no retry | City | `PosterCity` |
| P777 | "Old code wording" (a link, wrong expiry) | Sign-in code screens | NOT here: outside `src/modules/dancer-app/` |

Also not here: the teacher way in still opens its own partner sheet (`src/modules/teacher-way-in/`); city rows and
match-inside-name are the admin repo.
