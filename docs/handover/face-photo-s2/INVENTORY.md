# INVENTORY: the person photo block (face-photo s2)

Source: `origin/main` 08adefd plus this branch. Fields, states and options of the photo block.

## AvatarUpload (src/components/profile/AvatarUpload.tsx)
| # | State / option | Where | s2 covers |
|---|---|---|---|
| 1 | No photo: muted disc with name initial / glyph | PersonAvatar, AvatarUpload.tsx:171 | yes (unchanged) |
| 2 | Photo shown | AvatarUpload.tsx:171 | yes |
| 3 | Remove X (only with a photo), clears refusal | AvatarUpload.tsx:185, :154 | yes |
| 4 | Idle button `Upload Photo` | AvatarUpload.tsx:212 | yes (no icon when flag on, per spec width) |
| 5 | Checking: `Checking your photo&hellip;`, disabled, plain disc | AvatarUpload.tsx:203, :166 | yes |
| 6 | Uploading: spinner + `Uploading...` | AvatarUpload.tsx:207 | yes (unchanged) |
| 7 | Validation fail (type/size): toast | upload-validation, AvatarUpload.tsx:143 | yes (unchanged) |
| 8 | Refused none/many/small/cut: box, old photo kept, no toast | AvatarUpload.tsx:128 | yes |
| 9 | 2nd+ refusal: WhatsApp help link | FacePhotoParts.tsx FaceRefusal | yes |
| 10 | ok / unchecked: upload as today, examples hidden after | AvatarUpload.tsx:134 | yes |
| 11 | Upload error: toast | AvatarUpload.tsx:143 | yes |
| 12 | Unmount mid-check: nothing uploaded, busy released | AvatarUpload.tsx:65 | yes |
| 13 | Same file re-picked: re-checked | AvatarUpload.tsx:113 | yes |
| 14 | Second pick while one runs: ignored | AvatarUpload.tsx:114 | yes |
| 15 | Tone dark/light from inherited text colour | AvatarUpload.tsx:25 | yes |
| 16 | Hint `Recommended: Square JPG or PNG, max 2MB.` | AvatarUpload.tsx:225 | yes (11px when flag on) |

## Callers (not edited in s2)
| Caller | onBusyChange wired? |
|---|---|
| src/pages/FinishProfile.tsx:244 | GAP: no (s3+: Save off while checking, spec case 14) |
| src/modules/organiser/claim-link/AboutYouScreen.tsx:71 | GAP: no (spec case 16) |
| src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx:252 | GAP: no (spec case 15, Finish at 0.5) |
| src/modules/admin-organisers/join/AboutStep.tsx:112 | GAP: no (spec case 17, Continue at 0.5) |
| src/modules/areas/teacher/finish/FinishYourPage.tsx:177 | yes |

## Elsewhere
- Admin app person-photo screen: GAP, not inspected (other repo, out of this worker's scope).
- Public page: photo rendered through PersonAvatar; no upload there, nothing to cover.
- Raffle PhotoStep (src/modules/raffle-win/profile/PhotoStep.tsx): own upload path, out of scope per brief.

Coverage: 16 / 16 AvatarUpload states covered; 4 caller GAPs (busy wiring) belong to later slices; 1 admin GAP not inspected.
