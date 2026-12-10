# Checker notes per companion file (appendix to the bloat job 1 briefs)

Each line is a CLAIM from a read-only checker at 1b7b3dcee. Re-read the file before editing; line numbers may have moved.

## .claude/rules/dashboard-look.md
action: trim/no_change_needed | breaks if left: false
- [OrganiserDashboard.tsx] (trim) Optional doc tidy: frontmatter path globs for Teacher/DJ/OrganiserDashboard (lines 6-8); same wording in CLAUDE.md:48. No guard reads them (only scripts/ci/docs-only.mjs path classification).

## eslint.config.js
action: trim/no_change_needed | breaks if left: false
- [DancerDashboard.tsx] (trim) Optional: line 25 "src/components/profile/DancerDashboard.tsx" in ALLOWED_BARE_AVATAR_FILES (line 26 VendorDashboard is also listed). Stale entry harmless.

## scripts/check-e2e-spec-coverage.mjs
action: trim | breaks if left: false
- [EventsView.tsx] (trim) Only if the walk spec above is deleted: remove the MANUAL entry at line 97. The script reds on 'MANUAL entry ... names a file that does not exist (stale)' (line 205). If the spec is kept, no change.

## scripts/dancer-area-isolation-allowlist.json
action: trim/no_change_needed | breaks if left: false
- [DancerDashboard.tsx] (trim) Optional: lines 90 (seams) and 349 (seamNotes). Not in `protected` (lines 534-542), the only array checked for existence, so stale entries do not red. Keep the seam entry until the delete PR has merged if the same PR also touches dancer-app (see notes).

## scripts/onboarding-write-doors.json
action: trim | breaks if left: true
- [useFavouriteVenue.ts] (trim) Remove two not_event_writes entries: add_favourite_venue_v1 (name at line 100) and remove_favourite_venue_v1 (name at line 148), each a 4-line object. scripts/check-onboarding-write-doors.mjs:186-188 reports 'stale-entry: not_event_writes <name> no longer appears in src/' when no scanned file holds the quoted name. A scripted pass over all 38 entries against the full delete list shows these two are the only ones whose sole holder is a listed file (src/hooks/useFavouriteVenue.ts:55). Runs in .github/workflows/architecture-guard.yml:102, db-contract-check.yml:1270, scripts/run-lint-chain.mjs:136, scripts/pre-ship.mjs:139.

## scripts/rpc-typing-allowlist.json
action: trim | breaks if left: true
- [useFavouriteVenue.ts] (trim) Remove the entry at lines 17-19 ("src/hooks/useFavouriteVenue.ts": { "is_venue_favourited_v1": 1 }). scripts/check-rpc-typing.mjs:202-205 fails on a stale entry ('count dropped or file removed'). Runs in .github/workflows/typecheck.yml:75, scripts/run-lint-chain.mjs:144, scripts/pre-ship.mjs:182. It is the only allowlist entry that names a file on the 42-file list (scripted check).

## src/components/__tests__/navV3Offsets.test.tsx
action: trim | breaks if left: true
- [ProfileEntryRouter.tsx] (trim) Remove line 11: ['components/profile/ProfileEntryRouter.tsx', [/top-\[60px\]/]] from CASES (file read from disk). The other 10 cases stay.

## src/components/organiser/GetListedHoloCta.tsx
action: delete_whole_file | breaks if left: true
- [GetListedHoloCta.css] (delete_whole_file) Listed file, the only importer (line 4). If the CSS goes and the tsx stays, the import fails to resolve.

## src/components/profile/__tests__/ProfileDashboardLook.test.tsx
action: delete_whole_file | breaks if left: true
- [TeacherDashboard.tsx] (delete_whole_file) 72 lines; imports only TeacherDashboard and DJDashboard (plus live buildCityPath) and mocks flags. Nothing live tested.
- [DJDashboard.tsx] (delete_whole_file) Same file as under TeacherDashboard: only tests the two dead dashboards.
- [ProfileDashboardLook.tsx] (delete_whole_file) Renders TeacherDashboard/DJDashboard with the flag on to reach this component. Nothing live.

## src/components/profile/__tests__/levelRetired.dashboardPartner.test.tsx
action: delete_whole_file | breaks if left: true
- [DancerDashboard.tsx] (delete_whole_file) 189 lines; imports ../DancerDashboard (line 82) and tests only its partner editor under the level-retired flag. Level-retired rule on live surfaces stays covered by levelRetired.keeplist.test.tsx (imports DancerProfileGrid, ExperiencePicker), src/modules/dancer-app/public-page/__tests__/levelRetired.test.tsx and src/lib/levelRetiredA2.test.ts.

## src/components/ui/__tests__/pickerAccessibleName.test.tsx
action: trim | breaks if left: true
- [DancerDashboard.tsx] (trim) Remove ROWS line 175 ({ file: 'src/components/profile/DancerDashboard.tsx', picker: 'CityPicker', ariaLabel: 'City' }). readFileSync plus completeness test go red if left. Rows 171-174, 176, 178, 179 belong to other listed files.
- [EditProfile.tsx] (trim) Remove ROWS lines 173 (CityPicker `edit-profile-city`) and 174 (NationalityPicker `edit-profile-nationality`). Each row does readFileSync of the file (ENOENT) and the completeness check compares to a disk scan. Rendered tests use live Auth, FinishProfile and dancer-app screens: unchanged.
- [Onboarding.tsx] (trim) Remove ROWS line 172 (`src/pages/Onboarding.tsx`, `onboarding-city`).
- [CreateVideographerProfile.tsx] (trim) Remove ROWS line 176 (CityPicker, ariaLabel 'City').
- [AuthStepper.tsx] (trim) Remove ROWS line 171 (`src/components/auth/AuthStepper.tsx`, `stepper-city`).
- [VendorDashboardPage.tsx] (trim) Remove ROWS line 178 (VendorDashboardPage.tsx, CityPicker, ariaLabel 'City'). The row test reads each row.file from disk and the completeness test requires found == ROWS. The live rule (every live picker caller names its combobox) stays covered by the remaining rows.
- [VendorPortal.tsx] (trim) Remove ROWS line 179 (VendorPortal.tsx, CityPicker, ariaLabel 'City'). Disk read plus completeness test. Blank line 177 before the pair can go too.

## src/index.css
action: unsure/trim | breaks if left: false
- [ProfileEntryRouter.tsx] (unsure) `.dashboard-bright` rules (lines 579-670) are set only by ProfileEntryRouter.tsx:130. Become dead CSS. No test fails if left. Removing is optional tidy; not checked whether a CSS guard pins index.css size.
- [GuestListSection.tsx] (trim) Optional. `.gl-pill--waitlist` and `.gl-pill--waitlist::after` (lines 113-125 with their comment) lose their only user: the class name appears in no other file. Comments at 54-55, 94, 146, 168, 187, 197 name GuestListSection and go stale. Keep every other gl-* rule: gl-pill, gl-pill--entering, gl-input, gl-button, gl-shimmer-text, gl-save-badge are used by GuestListBlock.tsx:83,91,357,358,412,418 and CollisionCard.tsx:16,69,71. Nothing breaks if left.

## src/lib/__tests__/dancerProfilePrivateColumns.test.tsx
action: trim/no_change_needed | breaks if left: true
- [DancerDashboard.tsx] (trim) Remove imports 170 (EditProfile, listed), 171 (DancerDashboard), 172 (buildDashboardSectionPayload from listed dancerEditorPayloads); tests 276-292 (EditProfile x2), 294-316 (DancerDashboard x2), describe 319-330, describe 332-345. Stays: AuthGuard tests 255-267, AuthCallback test 269-274, class scan 347-415 over every .from("dancer_profiles"). Floor `sites.length >= 10` (line 399) still holds: 23 sites now, 19 after the listed files go. DANGEROUS CASE: the 'untouched save sends no private key / WhatsApp shown only when loaded' rule is proven here only through DancerDashboard and EditProfile. Live editor has its own proof of 'untouched sends no command' in src/modules/dancer-app/screens/edit/__tests__/editUntouched.matrix.test.tsx (header lines 2-5); I did not verify that it asserts the private-column keys specifically.
- [EditProfile.tsx] (trim) Remove line 170 (`import EditProfile from '@/pages/EditProfile';`) and the two `it` blocks at lines 276-292 ("EditProfile: renders the persona; no private column is read; an untouched Save sends nothing" and "EditProfile: an edited Save sends no private key"). Stays tested on live code: AuthGuard (2 tests), AuthCallback (1 test), and the static scan of every `.from("dancer_profiles")` read. Its floor `sites.length >= 10`: I counted 23 sites now, 19 after the whole list (EditProfile 2, DancerDashboard 1, useUserIds 1 leave). The `/edit-profile` route in the test's wrap becomes unused, harmless. Other clusters own line 171 (DancerDashboard) and 172 (dancerEditorPayloads). Line 155 does vi.mock of listed module selfServeApi.
- [dancerEditorPayloads.ts] (trim) 415 lines. Remove imports at 170-172 (EditProfile, DancerDashboard, buildDashboardSectionPayload), the four cases at 276-316 (two EditProfile, two DancerDashboard), describe at 319-330, describe at 332-345. Stays covered: AuthGuard cases 255-267, AuthCallback case 269-274, and the repo-wide scan 347-415 that every .from('dancer_profiles') read names no private column. Scan floor at line 399 is >= 10 sites; 22 non-test sites today, 18 after the list is deleted, still passes. Lines 170-171 are shared with the DancerDashboard and EditProfile clusters, so one edit serves both.
- [selfServeApi.ts] (trim) Remove line 155 (inert vi.mock of the shim). The private-column rule it proves does not depend on this mock.

## src/lib/__tests__/loginDeadEnds.table.test.tsx
action: trim | breaks if left: true
- [ProfileEntryRouter.tsx] (trim) Remove line 35 'components/profile/ProfileEntryRouter.tsx' from the it.each list (readFileSync). Lines 34 (pages/Onboarding.tsx) and 36 (components/organiser/GetListedHoloCta.tsx) are other files on the 42 list and need the same trim when those go. AuthCallback, Organisers and getListedTarget rows stay.
- [Onboarding.tsx] (trim) Remove line 34 `'pages/Onboarding.tsx'` from the it.each at lines 32-39; that test does readFileSync of each named file. Live rows stay: pages/AuthCallback.tsx, pages/Organisers.tsx, lib/getListedTarget.ts. Other clusters own line 35 (ProfileEntryRouter) and 36 (GetListedHoloCta).
- [GetListedHoloCta.tsx] (trim) Remove line 36 ('components/organiser/GetListedHoloCta.tsx'). If left, readFileSync at line 31 throws ENOENT and that it.each row goes red. The rule (no retired organiser/videographer path in get-listed CTAs) stays proven on live code by rows 'pages/Organisers.tsx' (line 37) and 'lib/getListedTarget.ts' (line 38) and by the 'Get listed target' table at lines 43-59. No live coverage lost. SAME FILE, other clusters: line 34 'pages/Onboarding.tsx' and line 35 'components/profile/ProfileEntryRouter.tsx' are also on the 42 list and throw ENOENT the same way.

## src/lib/__tests__/myPersonaSurfaces.test.tsx
action: trim | breaks if left: true
- [DancerDashboard.tsx] (trim) Remove imports 143 (useUserIds, listed), 144 (EditProfile, listed), 146 (DancerDashboard); tests 226-234, 236-239, 241-244. Stays: lib/myPersona mapping tests 181-202, AuthGuard test 221-224, DancerProfile attendance tests 254-272.
- [EditProfile.tsx] (trim) Remove line 144 (import) and lines 236-239 (`it('EditProfile: the form loads the persona' ...)`). Stays tested: lib/myPersona mapping tests, AuthGuard persona test, DancerProfile attendance tests. Other clusters own line 143 + test 225-234 (useUserIds) and line 146 + test 241-244 (DancerDashboard).
- [VendorDashboard.tsx] (trim) Line 226 test title names VendorDashboard; the test body uses useUserIds. See the useUserIds.tsx entry for the exact trim (line 143 and lines 226-234).
- [useUserIds.tsx] (trim) Remove line 143 (`import { useUserIds } from '@/hooks/useUserIds';`) and the test at lines 226-234 ('useUserIds: dancerId is the persona (Profile, VendorDashboard inherit it)') plus the blank line 235. Then `renderHook` in the line 18 import is unused (only use is line 227): drop it from the import to avoid a lint finding. vi.mock of ownershipApi at line 128 becomes unneeded for this test but is harmless. DANGEROUS-CASE CHECK: this test proves the LIVE persona rule on a dead hook. The rule stays proven in the same file by the AuthGuard test at line 221 (AuthGuard.tsx:11 imports myPersonaIdForReads, live), the lib/myPersona mapping describe at line 181, and the DancerProfile describe at line 254. Cross-cluster in this file: line 144 imports EditProfile (test 236-240) and line 146 imports DancerDashboard (test 241 on); both are on the list, so those go red too when their clusters are deleted. If all three surface tests go, only AuthGuard stays inside describe.each(SHAPES).

## src/lib/__tests__/navigateTargetsRoutable.test.ts
action: trim | breaks if left: true
- [ProfileEntryRouter.tsx] (trim) Remove line 60 ('src/components/profile/ProfileEntryRouter.tsx' in SIGN_IN_FILES; readFileSync at line 151 throws ENOENT if left) and fix the comment at lines 29-30 that names it. Live rule (sign-in files navigate only to real routes) stays tested for AuthCallback.tsx and AuthGuard.tsx (lines 58-59).
- [DancerDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE line 34 ('src/components/profile/DancerDashboard.tsx -> /create-dancers-profile'). Stale-entry test at lines 167-171 reds if left.
- [OrganiserDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE lines 35-36 (OrganiserDashboard -> /create-event, -> /event/x/edit).
- [TeacherDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE lines 37-38 (TeacherDashboard -> /create-event, -> /profile).
- [DJDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE lines 32-33 (DJDashboard -> /create-event, -> /profile).
- [VideographerDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE lines 42-43 (VideographerDashboard -> /create-videographer-profile, -> /profile).
- [EditProfile.tsx] (trim) Remove KNOWN_UNROUTABLE lines 48 (`src/pages/EditProfile.tsx -> /create-dancers-profile`) and 49 (`src/pages/EditProfile.tsx -> /profile`). Stale-ratchet test at 167-171 goes red otherwise. Every live navigate target stays tested.
- [Profile.tsx] (trim) Remove KNOWN_UNROUTABLE line 50 (`src/pages/Profile.tsx -> /profile?role=x`). Separate trap in the same file for another cluster: SIGN_IN_FILES line 60 names src/components/profile/ProfileEntryRouter.tsx (listed) and line 151 does readFileSync on it, so that line must go when ProfileEntryRouter goes.
- [CreateVideographerProfile.tsx] (trim) Remove KNOWN_UNROUTABLE lines 44 (`src/pages/CreateVideographerProfile.tsx -> /profile`) and 45 (`... -> /profile?role=videographer`).
- [VendorDashboard.tsx] (trim) Remove KNOWN_UNROUTABLE lines 39, 40, 41 (VendorDashboard.tsx -> /dashboard/vendor, /edit-profile, /profile?role=x). The test 'the known-unroutable list holds no entry that is already fixed' requires stale == [] so entries for a deleted file go red. The live rule (every navigate target in src is a real route) stays covered for all remaining files. Cross-cluster in the same file: SIGN_IN_FILES line 60 names src/components/profile/ProfileEntryRouter.tsx and readFileSync's it; that entry and the comment at lines 29-30 must go when ProfileEntryRouter is deleted. The sign-in rule stays covered by AuthCallback and AuthGuard.
- [VendorDashboardPage.tsx] (trim) Remove KNOWN_UNROUTABLE line 51 (VendorDashboardPage.tsx -> /profile?role=vendor). Stale-entry test goes red otherwise.
- [PartnersMarquee.tsx] (trim) Remove lines 52-54 (two comment lines plus entry 'src/components/PartnersMarquee.tsx -> /partners'). If left, test 'the known-unroutable list holds no entry that is already fixed' (lines 167-171) goes red: the entry is stale once the file is gone. Live coverage stays: the scan at lines 161-165 still reads every src file. SAME FILE, other clusters: entries at lines 32-45 and 48-51 name other listed files and go stale the same way (lines 46-47, src/pages/Dancers.tsx, stay). SIGN_IN_FILES line 60 names ProfileEntryRouter.tsx (on the list): readFileSync at line 151 throws ENOENT if that file is deleted and line 60 stays; the comment at lines 29-30 names it too.

## src/lib/__tests__/organiserDirectoryHiddenIds.test.ts
action: trim | breaks if left: true
- [useDirectoryCounts.ts] (trim) 194 lines. This test both imports the file (line 74) and reads it from disk (line 180 it.each list, readFileSync at 183: ENOENT if left). Remove: line 74 import; the case at 134-142 (homepage organiser count); the row ['homepage count', () => fetchOrganiserCount()] at line 160; the string 'src/hooks/useDirectoryCounts.ts' at line 180; fix header comment at 5-7 (three public reads becomes two). Stays covered: the helper fetchOrganiserDirectoryHiddenIds (99-122), the /organisers list, the sitemap, RPC error propagation for both, and the one-helper source rule for the two live readers.

## src/lib/__tests__/pageReachability.test.ts
action: trim | breaks if left: true
- [EditProfile.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 85 (EditProfile). Also repoint lines 172-173 (`expect(subjects).toContain('src/pages/EditProfile.tsx'); expect(found).toContain('src/pages/EditProfile.tsx');`) to a page that stays unreachable: after the whole 42-list delete the only entry left is line 89 `'src/pages/PromoCodes.tsx': 'no route'`. Test reads real src from disk; the stale-entry test at 185-187 fails if the entry stays. In-memory fixture tests 116-153 name EditProfile as strings only: no change. Still tested: the walker on live code, HideSurnameSwitch reachable (line 166).
- [Onboarding.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 86.
- [Profile.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 88.
- [PublicProfile.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 87.
- [CreateVideographerProfile.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 83.
- [DashboardPatternsDemo.tsx] (trim) Remove KNOWN_UNREACHABLE entry line 84.
- [VendorDashboardPage.tsx] (trim) Remove KNOWN_UNREACHABLE line 90 ('src/pages/VendorDashboardPage.tsx': 'no route'). Test 'the known-unreachable list holds no page that is reachable or gone' goes red for a missing file. The live rule (every page is routed or listed) stays covered. Cross-cluster in the same file: lines 172-173 expect 'src/pages/EditProfile.tsx' to exist as a subject and as found; line 85 lists it. If EditProfile.tsx (on the list) is deleted, that non-vacuity test needs a new anchor page. PromoCodes.tsx is also in KNOWN_UNREACHABLE and is not on the 42 list.
- [VendorPortal.tsx] (trim) Remove KNOWN_UNREACHABLE line 91 ('src/pages/VendorPortal.tsx': 'no route'). Stale-entry test goes red for a missing page.

## src/lib/__tests__/photoUrlColumn.test.ts
action: delete_whole_file | breaks if left: true
- [photoUrlColumn.ts] (delete_whole_file) 16 lines, imports only toPhotoUrlColumn (line 2). Nothing live tested.

## src/lib/__tests__/profileCompletion.matrix.test.ts
action: trim | breaks if left: true
- [dancerEditorPayloads.ts] (trim) 190 lines. Remove the import at line 15 and the one assertion at line 176 (dancerRoleFromStored round trip). Lines 175 and 177 still lock DANCE_ROLE_OPTIONS labels and stored values, which are live (src/components/profile/DanceRolePicker.tsx:2, src/modules/raffle-win/profile/RoleStep.tsx:2). Comment at line 11 goes stale. Keep the vi.mock at line 12: could not run the test to prove it unneeded.

## src/lib/__tests__/raffleWinState.test.ts
action: delete_whole_file | breaks if left: true
- [raffleWinState.ts] (delete_whole_file) 15 lines, imports only the listed file.

## src/lib/__tests__/venueOpenStatus.test.ts
action: delete_whole_file | breaks if left: true
- [venueOpenStatus.ts] (delete_whole_file) 142 lines, imports only the listed file.

## src/lib/featureFlags.ts
action: trim/no_change_needed | breaks if left: false
- [TeacherDashboard.tsx] (trim) Line 187 `dashboardLookTeacherDj` (VITE_ENABLE_DASHBOARD_LOOK_TEACHER_DJ): only readers are TeacherDashboard.tsx:16, DJDashboard.tsx:16 and the test above. Dead flag after delete. No guard enumerates the flag (grep of scripts/tests/.github/docs/vercel.json: none). Leaving it breaks nothing.

## src/lib/levelRetiredA2.test.ts
action: trim | breaks if left: true
- [dancerEditorPayloads.ts] (trim) DANGER: do not delete whole. 41 lines. Test 4 at lines 28-32 ('save builder drops the level when retired and keeps years') tests the LIVE rule buildDancerProfilePayload(input, levelRetired) in src/lib/saveMyDancerProfile.ts:187-216 (line 206 drops partner_search_level). No other test passes the explicit levelRetired argument (grep of 'buildDancerProfilePayload(' across tests and src). Remove: line 2 import from dancerEditorPayloads, the form/keys/KEEP helpers at 5-12, tests at 15-27 and 33-40. Keep: line 3 import and test 4 (28-32). Check on trim whether test 4 uses any of the removed helpers before cutting them.

## src/lib/notDeactivatedFilter.ts
action: trim | breaks if left: false
- [useDirectoryCounts.ts] (trim) Line 24: a census comment listing this file as a reader. No red if left, but the file's own header asks that the census stay complete. One comment line.

## src/lib/organiserDirectoryHiddenIds.ts
action: trim | breaks if left: false
- [useDirectoryCounts.ts] (trim) Line 12 comment names the file; line 41 export hiddenIdsNotFilter loses its only user (dead export, file stays live through src/lib/organiserDirectoryList.ts:3 and app/routes/sitemap.tsx:9). No red if left: no unused-export gate exists.

## src/lib/uploadToR2.test.ts
action: trim | breaks if left: true
- [VendorDashboardPage.tsx] (trim) Remove CALLERS line 24 (VendorDashboardPage, bucket 'images'). describe.each(CALLERS) does readFileSync on the path, so ENOENT if left. The AvatarUpload row at line 22 stays. Later tests in the file still call uploadToR2 with 'images' directly, so helper behaviour stays covered.
- [VendorPortal.tsx] (trim) Remove CALLERS line 23 (VendorPortal, bucket 'images'). readFileSync ENOENT if left. After lines 23 and 24 go, only the AvatarUpload row (line 22, 'avatars') remains; all live uploadToR2 callers use 'avatars' (AvatarUpload.tsx:46, dancer-app photoFlow.ts:105, OnboardingFlow.tsx:866, PersonFlow.tsx:383, raffle-win PhotoStep.tsx:25).

## src/modules/dancer-app/__tests__/homeFixPass.test.tsx
action: trim | breaks if left: true
- [lineupPeople.ts] (trim) Remove line 34 (import parseLineupPeople) and lines 75-81 (describe 'N3: de-duplication'). Keep S4a (59-63), S9 (66-73) and N5 (83-88, minus 'homeCopy.ts', see next file). Lines 16, 22, 37-41, 47 (lineup mock branch and PEOPLE fixture) become dead scaffolding but stay valid code; optional tidy.
- [homeCopy.ts] (trim) Line 84: remove 'homeCopy.ts' from the it.each list of the 'N5: no raw hex in the Home screen files' block. If left, that case throws ENOENT in readFileSync (line 85). The other four files in the list (HomeScreen.tsx, RateNudge.tsx, claimCard.tsx, homeOptionA.tsx) keep the no-raw-hex rule covered.

## src/modules/event-page/CLAUDE.md
action: trim | breaks if left: false
- [JoinGuestListDialog.tsx] (trim) Line 30-31 lists `JoinGuestListDialog.tsx` as a place live sections are reached from. Stale after delete: drop that name from the sentence. Prose only, no test reads the content. Caution: tests/automationGuardPaths.test.ts:53 classes this file as a guard path, so editing it puts the PR on guard-path review.
- [EventInfoSection.tsx] (trim) Line 38 uses EventInfoSection as the sample symbol in the 'prove it has an importer' grep. After delete the sample names a file that no longer exists: swap in a surviving one (for example MoreEventsSection). Prose only; nothing breaks if left. Same guard-path caution as above (tests/automationGuardPaths.test.ts:53).

## src/modules/event-page/bento/modals/JoinGuestListDialog.tsx
action: delete_whole_file | breaks if left: true
- [GuestListSection.tsx] (delete_whole_file) Sole importer (line 7). On the list, zero importers of its own. Must go in the same commit or the import breaks typecheck.

## src/modules/event-page/hooks/useEventGuestList.ts
action: unsure | breaks if left: false
- [GuestListSection.tsx] (unsure) Export `hasSpotAvailable` (line 119) loses its last non-test caller; after delete only hooks/__tests__/useEventGuestList.cache.test.ts:6,225-237 uses it. Dead export, not a dead file. No knip or ts-prune in package.json, .github or scripts, so nothing goes red. Removing it means also trimming that test's `describe('hasSpotAvailable')` block (232-237) and the two asserts at 225, 228. Planner's call; safe to leave.

## src/modules/event-page/sections/GuestListSection.tsx
action: delete_whole_file | breaks if left: false
- [JoinGuestListDialog.tsx] (delete_whole_file) Line 138 comment names JoinGuestListDialog. File is on the list and dead; goes with it.

## src/modules/organiser/p3/data/__tests__/shareEmptyCopy.test.ts
action: delete_whole_file | breaks if left: true
- [shareState.ts] (delete_whole_file) 24 lines; imports only shareStateOf + SHARE_REASONS (line 2) and a P3Row type. It proves only the dead copy table. No live screen shows this copy, so no live rule loses cover.

## src/modules/organiser/p3/events/__tests__/eventsMatrix.test.tsx
action: delete_whole_file | breaks if left: true
- [EventsView.tsx] (delete_whole_file) 102 lines. Every assertion is on the DOM of EventsView/NightSheet (lines 50-100), plus model.viewOnly (77) and model.total (80). The live model buildEvents stays covered by events/__tests__/eventsModel.test.ts (draft cancel reason :38-44, moreDates :47-52, hidden :55-58, cancelled :61-65, paging :85-92, contributor view-only :105-112). Lost with the file: the manager-seat row and the cancel.why wording for hidden/contributor; no live screen reads Night.cancel.why (only EventsView did; R4Night uses its own m.cancel.on).

## src/modules/organiser/p3/events/__tests__/eventsView.test.tsx
action: delete_whole_file | breaks if left: true
- [EventsView.tsx] (delete_whole_file) 77 lines. All 6 tests render EventsView or NightSheet and assert its test ids. Nothing live is asserted beyond what eventsModel.test.ts covers.

## src/modules/organiser/p3/events/raffle/__tests__/raffle.matrix.test.tsx
action: trim | breaks if left: true
- [EventsView.tsx] (trim) DANGEROUS CASE. Do not delete. It uses NightSheet as a harness for the LIVE RaffleRow (RaffleParts.tsx:55, drawn by r4/R4Night.tsx:173 and R4NightV2.tsx:111, reached from shell/P3Routes.tsx:16). Line 12 imports NightSheet; line 49 renders it to assert `raffle-chip` text for 10 shapes; line 96 renders it to assert flag-off `raffle-soon` and no RPC. No other test asserts raffle-chip or raffle-soon against the real RaffleRow (r4NightFlag.test.tsx:26, r4NightV2.matrix.test.tsx:10 and headlinersScreen.test.tsx:34 all mock RaffleParts). Fix is a rewrite of 3 lines, not a removal: drop line 12; line 14 becomes `import { RaffleRow, SeriesSwitchCard } from '../RaffleParts';`; lines 49 and 96 render `<RaffleRow night={night} onOpen={...} />` (NightSheet passed night straight through at EventsView.tsx:139). Everything else in the file (RaffleSheet, SeriesSwitchCard, raffleModel) is live and stays.

## src/modules/organiser/p3/v2/__tests__/editorModel.s1c.test.ts
action: trim | breaks if left: true
- [editorDraft.ts] (trim) Remove line 3 (import from '../editorDraft') and lines 67-73 (the test 'the draft is one per event and survives between screens until cleared'). Keep the it.each at lines 57-66 (sameV2Editor, live editorModel) and all other blocks: writePlan, changeList, runPlan, draftEmpty, NIGHT_ROLES stay tested. draftEmpty stays imported and used at lines 31-32.

## src/pages/__tests__/AuthCallbackDanceRole.test.tsx
action: trim | breaks if left: false
- [selfServeApi.ts] (trim) Remove line 67 (vi.mock of the shim). The mock is already inert: nothing imports the shim. Test keeps proving AuthCallback. Not red if left: 6 test files on main already vi.mock a module with no file on disk (e.g. '@/hooks/useMyPersonaId' in dancer-app/public-page/__tests__/page.test.tsx:29; '@/modules/organiser/p3/screens/HomeScreen' in organiser/switch/__tests__/switcher.matrix.test.tsx:23). Not run here.

## src/pages/__tests__/AuthCallbackFallback.test.tsx
action: trim | breaks if left: false
- [selfServeApi.ts] (trim) Remove line 39 (inert vi.mock of the shim). Rest unchanged.

## src/pages/__tests__/AuthSignInOrganiserClaim.test.tsx
action: trim | breaks if left: true
- [AuthStepper.tsx] (trim) DANGEROUS CASE, checked. Remove: line 55 import; the `typeCode` helper lines 102-120; the 'typed code' row at line 141 and the two `path === 'typed code'` branches at lines 149 and 154; the whole describe 'typed code x return path' lines 159-186; fix header comment line 3. Keep line 56 AuthFormProvider import only if still used (its only uses are lines 106/111 inside typeCode, so drop it). Stays tested on live code: the full 'emailed link' x 11 CLAIMS matrix through AuthCallback, and parseClaimedOrganisers (lines 188-207). Live typed-code sign-in does not have its own claim: Auth.tsx:419-427 hands over to /auth/callback, proven by tests/client/authPage.test.tsx:76-86 ("verifies a 8-digit code and lands where the emailed link would", asserts `/auth/callback?mode=signin&returnTo=%2Fevent%2F42`). So the live rule (claim once, claim never blocks sign-in, claim landing) stays proven. What is lost is only AuthStepper's own behaviour: returnTo beating the claim landing inside the stepper, the stashed return path, and the in-page host `onAuthenticated`; no live code has those paths.

## src/pages/__tests__/AuthSignupDanceRole.test.tsx
action: trim | breaks if left: true
- [AuthStepper.tsx] (trim) Remove line 34 import, line 35 AuthFormProvider import (only used at 116/119), and the describe 'AuthStepper create account' lines 112-151; fix header comment lines 3-4 ("Both sign-up screens"). The same rule stays proven on the live page by describe '/auth create account' lines 57-110: dance role is required, each of the 3 roles is sent in sign-up metadata, invite-only refusal shows the WhatsApp link. It is a seam in the allowlist.

## src/pages/__tests__/EditProfileLevelRetired.test.tsx
action: delete_whole_file | breaks if left: true
- [EditProfile.tsx] (delete_whole_file) 192 lines, imports `../EditProfile` at line 79 and tests only that screen's partner section. No snapshot file for it (src/pages/__tests__/__snapshots__ holds only w2aWallPages.test.tsx.snap). Nothing live is rendered. The level-retired rule on live code is named in src/lib/levelRetiredA2.test.ts and dancer-app tests (modelV3.test.ts, partnerPhotoV3.test.tsx, dancerPageM1.test.tsx); I did not read their bodies.

## src/pages/__tests__/SignInSelfClaim.test.tsx
action: trim | breaks if left: true
- [AuthStepper.tsx] (trim) Remove line 67 import and the `it` at lines 138-149 ("AuthStepper in-page code sign-in: claims once; linked does not arm the hop"); fix header comment lines 3-4. AuthFormProvider (line 68) is still used by the shared mount at 98-104: keep. Stays tested on live code, per claim shape: line 128 "/auth/callback: claims once, BEFORE the persona read; the sign-in lands", and the hang test at 152-163. Live typed code reaches the same AuthCallback (see row above). Line 60 does vi.mock of listed module selfServeApi. Not a seam (0 hits in the allowlist).
- [selfServeApi.ts] (trim) Remove line 60 (inert vi.mock of the shim). Rest unchanged.

## tests/client/authFunnelLaterSteps.test.tsx
action: trim | breaks if left: false
- [selfServeApi.ts] (trim) Remove line 31 (inert vi.mock of the shim).

## tests/client/dancerDashboardCompletion.test.tsx
action: delete_whole_file/unsure/trim | breaks if left: true
- [DancerDashboard.tsx] (delete_whole_file) 248 lines, one test (236-247) that renders DancerDashboard (import line 155). Nothing live tested.
- [myDancerContact.ts] (unsure) Line 117 mocks the RPC name; the test renders DancerDashboard, so it is a companion of that file (other cluster). Not read in full by me.
- [selfServeApi.ts] (trim) Remove line 142 (inert vi.mock of the shim).

## tests/client/vendorDashboardEventsTeamTiles.test.tsx
action: delete_whole_file | breaks if left: true
- [VendorDashboard.tsx] (delete_whole_file) 100 lines, read in full. Line 52 imports VendorDashboard and renders it; line 25 mocks @/hooks/useUserIds; line 32 mocks @/pages/VendorDashboardPage. It tests only the dead component under flag vendorEventsTeamTilesRemoved. No live rule is proven by it. No manifest names this test file (git grep for its basename is empty).
- [useUserIds.tsx] (delete_whole_file) Line 25 mocks @/hooks/useUserIds. Whole file is deleted with VendorDashboard (see that entry).

## tests/dancerEditorPayloads.test.ts
action: delete_whole_file | breaks if left: true
- [dancerEditorPayloads.ts] (delete_whole_file) 457 lines; imports at 11-21 are all from the listed file plus buildDancerProfilePayload. Only two cases touch the live save builder (line 243-246 and 300-303) and both only compose a listed builder with it; the same live behaviours are tested directly in tests/saveMyDancerProfile.test.ts:25-29 (looking_for_partner false kept) and :36-39 (empty arrays kept). Nothing live is covered only here. Side effect: its header comment (lines 3-9) is cited as evidence by comments in scripts/pre-ship.mjs:318-323 and tests/reviewScope.test.ts:1260-1261; those become dangling pointers, no red.

## tests/e2e-attic/dancer-dashboard-concept-b-smoke.spec.ts
action: unsure | breaks if left: false
- [dancerEditorPayloads.ts] (unsure) Line 139 is a comment naming the file. The spec itself drives the dancer dashboard screen, so it belongs to the DancerDashboard cluster; I did not classify it. It is in the attic folder, not in the test:e2e explicit list as far as the basename grep shows.

## tests/e2e/walk-p3-organiser-events.spec.ts
action: delete_whole_file | breaks if left: false
- [EventsView.tsx] (delete_whole_file) Manual walk spec, not in the test:e2e gate (0 hits in package.json; exempted at scripts/check-e2e-spec-coverage.mjs:97). It opens /account/p3/events and waits for p3-events-dash, ev-night, ev-empty, ev-more (lines 17-35), which only EventsView draws; it also uses ev-scope-all / ev-every-confirm (lines 54-68), which no source file draws at all. It is already stale today because the route draws R4Events. Leaving it changes no CI result. If deleted, line 97 of the coverage script must go in the same change.

## tests/regression/today/__snapshots__/auth.today.test.tsx.snap
action: trim | breaks if left: false
- [AuthStepper.tsx] (trim) Remove the 10 entries keyed `AuthStepper sign-up wizard at ...`: lines 405-562 (next entry `organiser email-code screens` starts at 563). Left in place they are obsolete snapshots; whether the run fails on obsolete entries was not checked (no vitest here), so removal is the safe path.

## tests/regression/today/auth.today.test.tsx
action: trim | breaks if left: true
- [AuthStepper.tsx] (trim) Remove line 32 import, line 33 AuthFormProvider import (only used at 54/56), `mountStepper` lines 50-60, and describe.each 'AuthStepper sign-up wizard at $name' lines 179-226; fix header comment line 3. Stays: '/auth at $name' (94-177) on live Auth and 'organiser email-code screens' (228-254) on live EmailCodeProof.

## tests/regression/today/authCallback.today.test.tsx
action: trim | breaks if left: false
- [selfServeApi.ts] (trim) Remove lines 53-58 (inert vi.mock of the shim). Side finding, outside this job: the `organisers` field (lines 21, 82, 109-112, 146) only feeds this dead mock, so those rows no longer vary anything. Leave them; do not widen.

## tests/siteStructureS2e.test.ts
action: trim | breaks if left: true
- [DancerDashboard.tsx] (trim) Line 22: drop 'src/components/profile/DancerDashboard.tsx' from it.each (MyAttendance.tsx row stays). Delete test at lines 27-29 ('the dashboard button does not promise a calendar'). vercel.json redirect test stays.

# Guard lists

## src/lib/__tests__/pageReachability.test.ts
kind: ratchet (KNOWN_UNREACHABLE) + non-vacuity pins | red if left: true
- remove: ["line 83 'src/pages/CreateVideographerProfile.tsx'","line 84 'src/pages/DashboardPatternsDemo.tsx'","line 85 'src/pages/EditProfile.tsx'","line 86 'src/pages/Onboarding.tsx'","line 87 'src/pages/PublicProfile.tsx'","line 88 'src/pages/Profile.tsx'","line 90 'src/pages/VendorDashboardPage.tsx'","line 91 'src/pages/VendorPortal.tsx'","KEEP line 89 (PromoCodes)","REPOINT lines 172-173: expect(subjects).toContain('src/pages/EditProfile.tsx') and expect(found).toContain('src/pages/EditProfile.tsx') (e.g. to src/pages/PromoCodes.tsx)","comment line 6 names EditProfile (tidy)"]
- why: Stale-entry assertion at lines 185-187 reds for every listed page that no longer exists. Lines 172-173 pin EditProfile as a real unreachable subject, red once file gone. Fixture lines 145-152 are synthetic maps (not red). Line 171 subjects.length > 30 still holds; line 174 found.length < subjects.length holds while PromoCodes stays.

## src/lib/__tests__/navigateTargetsRoutable.test.ts
kind: ratchet (KNOWN_UNROUTABLE) + SIGN_IN_FILES read list | red if left: true
- remove: ["lines 32-33 DJDashboard x2","line 34 DancerDashboard","lines 35-36 OrganiserDashboard x2","lines 37-38 TeacherDashboard x2","lines 39-41 VendorDashboard x3","lines 42-43 VideographerDashboard x2","lines 44-45 CreateVideographerProfile x2","lines 48-49 EditProfile x2","line 50 Profile","line 51 VendorDashboardPage","lines 52-54 comment + 'src/components/PartnersMarquee.tsx -> /partners'","KEEP lines 46-47 (src/pages/Dancers.tsx)","line 60 SIGN_IN_FILES 'src/components/profile/ProfileEntryRouter.tsx'","comment lines 29-30 ('three sign-in files') tidy"]
- why: Stale test at lines 167-171 reds on entries whose file/navigate is gone. SIGN_IN_FILES line 60 is read with readFileSync (about line 151): ENOENT. File itself must stay: pinned by tests/regression/today/existingSuites.today.test.ts line 32 and a seam in the isolation allowlist (lines 72, 331).

## src/components/ui/__tests__/pickerAccessibleName.test.tsx
kind: test table (ROWS) | red if left: true
- remove: ["line 171 src/components/auth/AuthStepper.tsx (id stepper-city)","line 172 src/pages/Onboarding.tsx (onboarding-city)","line 173 src/pages/EditProfile.tsx CityPicker","line 174 src/pages/EditProfile.tsx NationalityPicker","line 175 src/components/profile/DancerDashboard.tsx","line 176 src/pages/CreateVideographerProfile.tsx","line 178 src/pages/VendorDashboardPage.tsx","line 179 src/pages/VendorPortal.tsx"]
- why: Each row's file is read from disk (ENOENT) and a completeness test compares rows to real picker users. Row count drops by 8. Seam at allowlist lines 122/381.

## scripts/rpc-typing-allowlist.json
kind: allowlist with stale-entry failure | red if left: true
- remove: ["lines 17-19: \"src/hooks/useFavouriteVenue.ts\": { \"is_venue_favourited_v1\": 1 }"]
- why: scripts/check-rpc-typing.mjs fails on a stale entry (count dropped or file removed). Wired in scripts/run-lint-chain.mjs:144, scripts/pre-ship.mjs:182, .github/workflows/typecheck.yml:73-75 (step 'RPC typing guard'). Regenerate with node scripts/check-rpc-typing.mjs --write. Path under scripts/ = HARD tier.

## scripts/check-dancer-area-isolation.mjs
kind: CI guard rule (mixed-PR), no entry to edit | red if left: true
- remove: ["none in the script; SPLIT THE PR. PR A: src/modules/dancer-app/api/lineupPeople.ts + src/modules/dancer-app/screens/home/homeCopy.ts + edits to src/modules/dancer-app/__tests__/homeFixPass.test.tsx. PR B: the other 40 files + their tests/lists.","leave FORBIDDEN_IMPORTS lines 81-84 (DancerDashboard, EditProfile, Onboarding, Profile) and self-test fixtures 304, 352-353: name strings only"]
- why: Lines 193-213: any changed file under src/modules/dancer-app/ makes it a dancer-area PR; every other changed file not under tests/, not a doc prefix, not a seam is a violation. One PR deleting all 42 reds job dancer-area-isolation (.github/workflows/unit-tests.yml:415-436) and pre-ship (scripts/pre-ship.mjs:316). src/**/__tests__ outside dancer-app is NOT exempt (TEST_PREFIXES is only tests/).

## scripts/dancer-area-isolation-allowlist.json
kind: allowlist (seams + seamNotes), stale tidy | red if left: false
- remove: ["seams: line 58 AuthStepper.tsx, 90 DancerDashboard.tsx, 91 EditProfile.tsx, 149 CreateVideographerProfile.tsx, 150 Onboarding.tsx, 153 VendorDashboardPage.tsx, 154 VendorPortal.tsx","seamNotes: lines 317, 349, 350, 408, 409, 412, 413 (same 7 files)","if src/lib/__tests__/myPersonaSurfaces.test.tsx is deleted rather than edited: its seam lines 204 / 463 too"]
- why: No existence check on seams found in check-dancer-area-isolation.mjs. Stale only. Editing it is a HARD tier change (scripts/lib/review-scope.mjs:66-72).

## tests/siteStructureS2e.test.ts
kind: test table (readFileSync) | red if left: true
- remove: ["line 22: drop element 'src/components/profile/DancerDashboard.tsx' from it.each","lines 27-29: delete test (line 28 read('src/components/profile/DancerDashboard.tsx'))"]
- why: Reads the deleted file from disk.

## src/lib/uploadToR2.test.ts
kind: test table (CALLERS) | red if left: true
- remove: ["lines 23-24: VendorPortal and VendorDashboardPage rows"]
- why: readFileSync on each caller. 2 of 3 caller rows go; generated case count drops.

## src/lib/__tests__/loginDeadEnds.table.test.tsx
kind: test table (it.each file list, lines 32-39) | red if left: true
- remove: ["line 34 'pages/Onboarding.tsx'","line 35 'components/profile/ProfileEntryRouter.tsx'","line 36 'components/organiser/GetListedHoloCta.tsx'","KEEP lines 33, 37, 38"]
- why: src(f) is readFileSync: ENOENT.

## src/components/__tests__/navV3Offsets.test.tsx
kind: test table (CASES) | red if left: true
- remove: ["line 11: ['components/profile/ProfileEntryRouter.tsx', [/top-\\[60px\\]/]],"]
- why: Both tests read every CASES file (lines 24-34).

## src/lib/__tests__/organiserDirectoryHiddenIds.test.ts
kind: test file importing a listed hook + file list (EDIT, do not delete) | red if left: true
- remove: ["line 74 import { fetchOrganiserCount } from '@/hooks/useDirectoryCounts'","lines 134-136 test 'the homepage organiser count excludes exactly the hidden ids, head-only'","line 160 row ['homepage count', () => fetchOrganiserCount()]","line 180 element 'src/hooks/useDirectoryCounts.ts'","comment mentions to tidy: src/lib/notDeactivatedFilter.ts:24, src/lib/organiserDirectoryHiddenIds.ts:12"]
- why: Failed import reds the whole file. File covers live organiserDirectoryList and sitemap, so keep the rest.

## src/modules/dancer-app/__tests__/homeFixPass.test.tsx
kind: test file importing listed dancer-app files (EDIT; belongs in dancer-app-only PR | red if left: true
- remove: ["line 34 import { parseLineupPeople } from '../api/lineupPeople'","lines 75-81 describe 'N3' (parser test 76-77)","line 84: drop element 'homeCopy.ts' from it.each"]
- why: Import fails; it.each reads homeCopy.ts.

## tests/regression/today/auth.today.test.tsx
kind: regression test + snapshot file | red if left: true
- remove: ["line 32 import AuthStepper","lines 46-56 mountStepper","lines 179-227 describe.each(VIEWPORTS)('AuthStepper sign-up wizard at $name') (tests at 182, 188, 197, 212)","header comment line 3","tests/regression/today/__snapshots__/auth.today.test.tsx.snap: 10 obsolete entries at lines 405, 418, 434, 445, 464 (390x844) and 484, 497, 513, 524, 543 (desktop), keys 'AuthStepper sign-up wizard at ...'","KEEP '/auth at $name' (94-178) and organiser email-code screens (228+)"]
- why: Import of deleted AuthStepper reds the file. Snapshot leftovers become obsolete (red or not: not checked).

## tests/regression/today/existingSuites.today.test.ts
kind: pin list (SUITES lines 15-34: named test files must exist, be included, have a t | red if left: true
- remove: ["nothing to remove; consequence: line 19 src/pages/__tests__/SignInSelfClaim.test.tsx, lines 21-22 AuthCallbackDanceRole / AuthCallbackFallback, line 27 src/pages/__tests__/AuthSignupDanceRole.test.tsx, line 32 navigateTargetsRoutable must be EDITED, never deleted","SignInSelfClaim.test.tsx: line 67 import AuthStepper; test at 138-139; stale mock line 60","AuthSignupDanceRole.test.tsx: line 34 import; describe 'AuthStepper create account' lines 112-151 (tests 133, 141)"]
- why: Assertion at about lines 54-62. Deleting a pinned suite reds this test; leaving the AuthStepper imports reds the suites themselves.

## src/pages/__tests__/AuthSignInOrganiserClaim.test.tsx
kind: test importing AuthStepper (not in SUITES) + lint allowFiles reference | red if left: true
- remove: ["line 55 import AuthStepper","line 108 route <AuthStepper initialIntent=\"returning\" .../>; describes 139-187 use it","if the file is deleted: scripts/lint-runtime-architecture.mjs:117 allowFiles entry goes stale (no existence check seen)"]
- why: Import of deleted module.

## C:/dev/Website-bloat1 (tests that import a listed file: delete or edit each)
kind: test files | red if left: true
- remove: ["src/components/profile/__tests__/ProfileDashboardLook.test.tsx:12-13 (TeacherDashboard, DJDashboard)","src/components/profile/__tests__/levelRetired.dashboardPartner.test.tsx:82","src/lib/__tests__/dancerProfilePrivateColumns.test.tsx:170 EditProfile, :171 DancerDashboard, :172 dancerEditorPayloads, :155 mock","src/lib/__tests__/myPersonaSurfaces.test.tsx:143 useUserIds, :144 EditProfile, :146 DancerDashboard","src/lib/__tests__/profileCompletion.matrix.test.ts:15","src/lib/levelRetiredA2.test.ts:2","tests/dancerEditorPayloads.test.ts:21 (its header comment is cited by scripts/pre-ship.mjs:321 and tests/reviewScope.test.ts:1261, comments only)","tests/client/dancerDashboardCompletion.test.tsx:155 (mock :142)","tests/client/vendorDashboardEventsTeamTiles.test.tsx:52 VendorDashboard, :25 mock useUserIds, :32 mock VendorDashboardPage","src/pages/__tests__/EditProfileLevelRetired.test.tsx:79","src/lib/__tests__/photoUrlColumn.test.ts:2","src/lib/__tests__/raffleWinState.test.ts:2","src/lib/__tests__/venueOpenStatus.test.ts:5","src/modules/organiser/p3/data/__tests__/shareEmptyCopy.test.ts:2","src/modules/organiser/p3/events/__tests__/eventsMatrix.test.tsx:8","src/modules/organiser/p3/events/__tests__/eventsView.test.tsx:8","src/modules/organiser/p3/events/raffle/__tests__/raffle.matrix.test.tsx:12 (NightSheet from '../../EventsView')","src/modules/organiser/p3/v2/__tests__/editorModel.s1c.test.ts:3"]
- why: Each imports a deleted module; vitest fails the file. Under src/ they also add tsc errors (tsconfig.app.json:31 includes src), which pushes the pre-ship count above TYPECHECK_BASELINE.

## C:/dev/Website-bloat1 (stale vi.mock('@/modules/organiser-self-serve/selfServeApi'))
kind: test mocks of a deleted module | red if left: false
- remove: ["src/lib/__tests__/dancerProfilePrivateColumns.test.tsx:155","src/pages/__tests__/AuthCallbackDanceRole.test.tsx:67","src/pages/__tests__/AuthCallbackFallback.test.tsx:39","src/pages/__tests__/SignInSelfClaim.test.tsx:60","tests/client/authFunnelLaterSteps.test.tsx:31","tests/client/dancerDashboardCompletion.test.tsx:142","tests/regression/today/authCallback.today.test.tsx:53","NOT these (different live file src/modules/organiser/shared/selfServeApi.ts): scripts/lint-runtime-architecture.mjs:64, scripts/onboarding-write-doors.json:32, scripts/check-onboarding-write-doors.mjs:369/392"]
- why: Mock path no longer resolves. Red or not NOT verified (no vitest here); remove to be safe.

## eslint.config.js
kind: allowlist (ALLOWED_BARE_AVATAR_FILES) | red if left: false
- remove: ["line 25 \"src/components/profile/DancerDashboard.tsx\"","line 26 \"src/components/profile/VendorDashboard.tsx\""]
- why: File-name allowlist for a lint rule; no existence check. Stale tidy.

## package.json
kind: dependencies | red if left: false
- remove: ["line 146 @radix-ui/react-checkbox","line 156 @radix-ui/react-progress","line 161 @radix-ui/react-slider"]
- why: Only src/components/ui/{checkbox,progress,slider}.tsx import them. No knip/depcheck config in repo. Removing needs a lockfile change (separate decision).

## src/assets/partners/placeholder-1.png .. placeholder-28.png
kind: orphan assets (28 tracked files) | red if left: false
- remove: ["all 28: imported only by src/components/PartnersMarquee.tsx lines 6-33"]
- why: No orphan-asset guard found in scripts, tests or .github. Dead weight if left.

## C:/dev/Website-bloat1 (comment-only mentions)
kind: comments / rule glob | red if left: false
- remove: ["src/lib/personScopedStorage.ts:27, 31, 32, 34, 42 (key-origin comments name AuthStepper, Profile, VendorDashboard, Onboarding, CreateVideographerProfile, VendorDashboardPage; the KEYS stay)","src/lib/myPersona.ts:7","src/index.css comments re GuestListSection","tests/client/dancerCompletion.test.ts:4 comment",".claude/rules/dashboard-look.md glob organiser-self-serve/** (folder disappears; .claude = HARD tier, leave)"]
- why: src/lib/__tests__/personScopedStorage.test.tsx lines 110-122 pin keys to constants from live modules (authRouting, auth-otp-routing, pendingLevelRating, draftModel), none from a listed file.

## C:/dev/bachata-admin-11april/m2-site-verdicts.json
kind: admin repo human verdict list | red if left: false
- remove: ["line 71 entry \"site\": \"src/components/profile/DancerDashboard.tsx\" (block about lines 70-78, verdict 'retired'): optional delete"]
- why: scripts/check-m2-site-verdicts.mjs errors only on a NON-retired entry that is no longer live (header line 36; ROTTED ENTRY line 372). This entry is 'retired'. caller-census.json names no listed path.

# Counts and snapshots

- "scripts/pre-ship.mjs:528 TYPECHECK_BASELINE = 106 (tsc error COUNT ratchet, pre-ship only; decideTypecheck 561-592: above = fail, below = ok with a 'lower TYPECHECK_BASELINE to N' hint). Deleting files that carry existing tsc errors lowers the count; any leftover import of a deleted module under src/ raises it. Real number not measured (no node_modules)."
- "tests/regression/today/__snapshots__/auth.today.test.tsx.snap: 10 obsolete AuthStepper entries (lines 405, 418, 434, 445, 464, 484, 497, 513, 524, 543)."
- "src/lib/__tests__/pageReachability.test.ts:171 subjects.length > 30: 8 subjects go, pin still true; lines 172-173 must be repointed (red)."
- "src/components/ui/__tests__/pickerAccessibleName.test.tsx ROWS: minus 8 rows."
- "src/lib/uploadToR2.test.ts CALLERS: minus 2 of 3 rows."
- "src/lib/__tests__/navigateTargetsRoutable.test.ts KNOWN_UNROUTABLE: minus 19 entries (lines 32-45, 48-51, 54); 2 stay (46-47)."
- "scripts/rpc-typing-allowlist.json: minus 1 file entry (1 untyped rpc call)."
- "perf-budgets.json ratchets (pullerRatchet home 0, event 2, auth 2, dancer-app 4, parties 0, classes 0; chunkRatchet home 35, event 39, auth 25, dancer-app 47, parties 40, classes 40; firstLoadRequestRatchet /faq 24; maxFirstLoadGzipKB home 215, event 383, auth 310, dancer-app 381, parties 325, classes 325): red in BOTH directions (scripts/check-bundle-budget.mjs:75-76, 341-342, 472-473). No listed path named; change expected zero only if the files are truly out of the route graph. Not measured."
- "No pinned total found in: scripts/audit-images.mjs (prints totals, counts only fall), bin/check-integrity.sh / scripts/integrity-guard.py (no per-file manifest), scripts/journey-grid-baseline.json + docs/account-system/journey-grid.json (no affected test referenced), vitest.config.ts:29 and tsconfig.app.json:31 (globs only), CODEOWNERS, .vercelignore, scripts/queue-reserved-paths.json."
- "Tree-scanning tests checked for pinned counts, none tied to listed files: src/modules/dancer-app/__tests__/journeyGuards.test.tsx (JOURNEY walks .tsx only, lines 23-36; the 2 dancer-app files are .ts; JOURNEY.length > 20), tests/testEnvPragma.test.ts (ALLOWLIST empty, line 14), src/lib/__tests__/noCaseOnlyDuplicates.test.ts, src/__tests__/noDirectOrganiserProfileWrites.test.ts, src/lib/__tests__/accountReviewRound1.test.ts, tests/client/dancerAppTheme.test.ts, tests/client/dancerAppReviewFixes.test.ts."

# Orphans left by the deletes

- src/components/PartnersMarquee.tsx => ["src/assets/partners/placeholder-1.png ... placeholder-28.png (28 files, about 340K; `git grep \"assets/partners\\|placeholder-[0-9]\"` finds no other reference)"]

# Critic: extra work in the same PR

- Split into two PRs: PR A = src/modules/dancer-app/api/lineupPeople.ts + src/modules/dancer-app/screens/home/homeCopy.ts + trim of src/modules/dancer-app/__tests__/homeFixPass.test.tsx line 34 (nothing outside src/modules/dancer-app/). PR B = everything else, with no file under src/modules/dancer-app/.
- src/lib/__tests__/pageReachability.test.ts: remove the 8 deleted pages from KNOWN_UNREACHABLE (lines 82-92, keep PromoCodes.tsx) AND re-point the two pins at lines 172-173 from 'src/pages/EditProfile.tsx' to 'src/pages/PromoCodes.tsx'.
- src/lib/levelRetiredA2.test.ts: keep the file; keep the line 3 import and the case at lines 28-32; remove line 2 and the cases that use dancerEditorPayloads.
- src/modules/organiser/p3/events/raffle/__tests__/raffle.matrix.test.tsx: replace the NightSheet import (line 12) and re-harness the cases at lines 49 and 96 to render RaffleRow from src/modules/organiser/p3/events/raffle/RaffleParts.tsx directly.
- src/lib/__tests__/profileCompletion.matrix.test.ts: remove import line 15 and assertion line 176 only (and the comment at line 11).
- Pinned suites (tests/regression/today/existingSuites.today.test.ts) are edited, never deleted or skipped: src/pages/__tests__/SignInSelfClaim.test.tsx (drop lines 67 and 138 case), AuthSignupDanceRole.test.tsx (drop import 34 and describe 112-151), AuthCallbackDanceRole.test.tsx line 67, AuthCallbackFallback.test.tsx line 39.
- tests/regression/today/auth.today.test.tsx: drop import line 32, mountStepper (lines 50-60) and the 'AuthStepper sign-up wizard' describe from line 179; remove the 10 matching entries (lines 405-562) from tests/regression/today/__snapshots__/auth.today.test.tsx.snap.
- src/pages/__tests__/AuthSignInOrganiserClaim.test.tsx: drop import line 25, typeCode helper 71-87, the 'typed code' row and the describe at 127-153; keep the 'emailed link' matrix.
- src/lib/__tests__/dancerProfilePrivateColumns.test.tsx: drop imports 170-172, mock 155 and cases 276-349; keep AuthGuard/AuthCallback cases and the source scan.
- tests/siteStructureS2e.test.ts lines 22-29: remove the read of src/components/profile/DancerDashboard.tsx.
- Remove the 7 stale vi.mock('@/modules/organiser-self-serve/selfServeApi') lines (dancerProfilePrivateColumns, AuthCallbackDanceRole, AuthCallbackFallback, SignInSelfClaim, tests/client/authFunnelLaterSteps.test.tsx, tests/client/dancerDashboardCompletion.test.tsx if kept, tests/regression/today/authCallback.today.test.tsx). Do NOT touch the eight tests in src/modules/organiser/shared/__tests__/ that import the different, live '../selfServeApi'.
- Delete the 28 orphaned images in src/assets/partners/ (only PartnersMarquee.tsx referenced them).
- Remove the two flags that lose their last reader from src/lib/featureFlags.ts: dashboardLookTeacherDj (VITE_ENABLE_DASHBOARD_LOOK_TEACHER_DJ) and vendorEventsTeamTilesRemoved, after the owner confirms the #2734 Teacher/DJ look is abandoned.
- scripts/rpc-typing-allowlist.json line 17 (src/hooks/useFavouriteVenue.ts): remove ONLY the useFavouriteVenue entry BY HAND (never --write: the guard is already red on main for other files); remove the two favourite_venue entries in the onboarding-write-doors JSON; both guards fail on stale entries.
- tests/e2e/walk-p3-organiser-events.spec.ts with its MANUAL entry at scripts/check-e2e-spec-coverage.mjs:97, and tests/e2e/vendor-city-real-supabase.spec.ts with scripts/run-real-vendor-e2e.mjs, package.json line 108 and scripts/check-e2e-spec-coverage.mjs:109: delete together, they only exercise listed screens.
- eslint.config.js lines 25-26: remove the DancerDashboard.tsx and VendorDashboard.tsx entries.
- package.json dependencies (@radix-ui/react-checkbox, -progress, -slider): NOT in PR B; a later PR removes them.
- PR B body needs a filled '## Phone QA' section (Sizes checked 390x844, Walked, Not verified) because deleted .tsx/.css files make it a UI PR.
- Optional in PR B: remove the stale seam entries and seamNotes for the 7 deleted files in scripts/dancer-area-isolation-allowlist.json (lines 58, 90, 91, 149, 150, 153, 154); no check fails if they stay.
- If pre-ship prints the advice, lower TYPECHECK_BASELINE in scripts/pre-ship.mjs:528 to the new count.
- Separate from this job (do NOT add to these PRs): docs edits in CLAUDE.md:48, src/modules/event-page/CLAUDE.md:31 and :38, .claude/rules/dashboard-look.md:4-8 (guard paths); and the money-tier candidates src/pages/PromoCodes.tsx, src/hooks/usePublicPromoCodes.ts, src/modules/event-page/sections/EventTicketsSection.tsx (needs money-set.json:13 and tests/automationMoney.test.ts pins changed).
