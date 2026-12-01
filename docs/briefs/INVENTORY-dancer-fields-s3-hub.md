# INVENTORY: dancer fields on the person hub (flags.hubDancerFields)

| # | Item | Source (file:line on main) | Covered |
|---|------|----------------------------|---------|
| 1 | favourite styles (`favoriteStyles`) | src/modules/profile/dancerPublicProfile.ts:97,209 | yes: hubStylesLine, "Styles" chips |
| 2 | achievements (`achievements`) | src/modules/profile/dancerPublicProfile.ts:100,212 | yes: hubAchievements, top 2 |
| 3 | dancer's own languages | get_public_dancer_extras_v1 (src/modules/going/goingRpc.ts:28) | yes: readDancerOwnLanguages |
| 4 | DJ-record languages (today's facts) | src/modules/person-page/hub/model.ts factsOf | yes: kept when flag off / not a dancer |
| 5 | email / phone / whatsapp | extras payload | never read or shown (tested) |
| 6 | flag default off | src/lib/featureFlags.ts hubDancerFields | yes |
| 7 | states: no styles, no achievements, 12 styles, 10 achievements, extras read fails, dancer+DJ, DJ-only, HTML text | hubDancerFields.test.tsx | yes |

Coverage: 7/7. The admin app was not available in this checkout; the public read shapes above are the contract.
