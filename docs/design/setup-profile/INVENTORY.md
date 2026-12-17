# INVENTORY: P491 W2 "Set up my profile" screens (SPEC.md screens in this slice)

Built in `src/modules/setup-profile/SetupProfileScreens.tsx` (S) + `setupProfile.css` (C). Chrome skip: `src/components/AppChrome.tsx` (A). Wiring: `src/pages/FinishProfile.tsx` (F).

| # | Screen | Element / text | Where |
|---|---|---|---|
| 1 | Welcome back | `.who` email + "Not you? Sign out" | S `who`, C `.who` |
| 2 | Welcome back | ring (initial / photo / wave) | S `.ring`, C |
| 3 | Welcome back | kick "Welcome back" | S |
| 4 | Welcome back | h3.big "{Name}, good to see you" / "Good to see you" | S |
| 5 | Welcome back | lead "Your old details are still here. N quick question(s)." | S `restoreLead` |
| 6 | Welcome back | "Set up my profile" go button | S `tap` |
| 7 | Welcome back | why "Your profile will show on the site again." | S |
| 8 | Welcome back | "Not now" / "Account settings" q lines | S `leave`, `settings` |
| 9 | Never had a profile | ring wave, kick "Welcome", h3.big "Let's get you on the floor" | S |
| 10 | Never had a profile | lead "4 quick questions: name, city, dance role and a photo." | S `questionsLead` |
| 11 | Never had a profile | go, Not now, Account settings | S |
| 12 | Locked page | lead "Set up your profile first, then your organiser/account page." | S `gatedLead` |
| 13 | Locked page | "Back to the calendar" instead of Not now | S `leave` |
| 14 | After the tap | go "Setting up&hellip;", disabled | S |
| 15 | Tap failed | err line "We couldn't set up your profile. ..." above go | S |
| 16 | Contact | stamp "One quick thing", h3.big, lead, WhatsApp go (new tab), Not now, Account settings | S |
| 17 | Delete | stamp "On hold", h3.big, lead, "Open Account settings" go, Not now (no Account settings line) | S |
| 18 | Checking | h3 "One moment", 3 skeleton bars | S `checking`, C `.sk` |
| 19 | Check failed | stamp "Hmm", h3, lead, "Try again", Not now, Account settings | S |
| 20 | All | CSS tokens (.ph without radius/shadow/fixed height) | C `.spf` |

Coverage: built 20 / total 20. Not in this slice: question screens, You're in, prompt cards (W3 to W5).

## W3: question screens (Name, City, Role, Photo) — built in `src/modules/setup-profile/PosterQuestions.tsx`, styles `setupProfile.css` `.spf`

| Screen | Element / text | Where built |
|---|---|---|
| all | Round bordered Back arrow `.bk` `{ARROW}`, aria-label "Back" | PosterQuestions `.bk` button |
| all | Counter `.n` "N of M" | `poster-count` span |
| all | Heading `h3` -> `h1`, lead `.lead`, spacer `.sp`, button `.go` / `.go.off` "Continue", `.why` reason | POSTER_COPY + form |
| Name | "What do we call you?" / "Your first name is enough." / `.f.ghost` "First name" / "Enter your first name to continue." | first_name branch (input `.f`) |
| City | "Where do you dance?" / "Every city is open. Type to search." / "Search your city" / rows `.f`, `.f.sel` (London, Manchester, Birmingham = chip cities) / "Not listed? Message us and we add your city" / `.go` Continue | based_city_id branch, `.scroll` list, `.q` link |
| Role | "Lead, follow, or both?" / "Helps partners find you." / rows Leader, Follower, Both (`.f`, `.f.sel`) | dance_role branch |
| Photo | "Add your photo" / "So dancers know it's you." / `.face` "Tap to add" / "Add a photo to continue." | avatar_url branch (`.face` + AvatarUpload) |

Coverage: 4 of 4 screens built; every element above has a row. Deviations: city/role "off" reasons ("Pick your city to continue.", "Pick one to continue.") are not in the SPEC (it shows none); the photo circle is the upload (no button, hint, rule or examples).
| Photo circle | "Tap to add" / "Checking your photo…" / "Uploading..." / chosen photo (cover) + Remove | AvatarUpload `circle` |
| City | "Not listed? Message us and we add your city" `.why` margin `0 0 12px`, 44px button | PosterQuestions `.why.ask-link` |
