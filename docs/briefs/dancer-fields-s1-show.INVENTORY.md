# Inventory: dancer page fields (S1, flag dancerPageFields, OFF)

Public fields -> page model (src/modules/dancer-app/public-page/model.ts) -> M1 row. Coverage 13/13 public items.

| Field | Source (view model, dancerPublicProfile.ts) | M1 |
|---|---|---|
| Name | displayName (:195 resolvePublicName) | h1 |
| Photo | avatarUrl | 104px PersonAvatar |
| Nationality flag / name | nationalityCode, nationality | flag + From row |
| City | city (cityOnly) | sub line + City row |
| Role | partnerRole (dance_role) | Role row |
| Languages | extras.languages | Languages row |
| Years dancing / since | yearsDancing (dance_started_year) | Dancing row |
| Styles | favoriteStyles | chips |
| Songs | favoriteSongs | one per line |
| Achievements | achievements | one per line |
| Bio | extras.bio | About, 6-line clamp, text only |
| Partner: looking, role, goals, note | lookingForPartner, partnerSearchRole, partnerPracticeGoals, partnerDetailsText | green block |
| Partner years | partnerYearsMin/Max (:216) | partnerYearsLine, Dancing column |

Never rendered by M1: email, WhatsApp/phone (filtered from the Contact slot). Not in S1: dated achievement year (RPC has none).
Untouched: Going logic, Share, Join, Contact markup (moved into a teal panel under the card).
