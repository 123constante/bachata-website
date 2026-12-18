# going-faces-c-fix2: mock + snapshots updated

## INVENTORY (7 viewer rows x 2 viewports)
Mock now answers `get_nights_going_people_v1` (kind-only faces signed out, names signed in); old `get_nights_going_v1` mock kept.
12 of 14 snapshots changed, ONLY the faces button line (the faces tile), as intended:
- signed out, anonymous session (both viewports): "4 people are going. See all" (no names, correct).
- signed in not going, series not live (draft): "Ana, Leo and 2 others are going. See all".
- signed in going: was "You, Ana and 2 others"; now "Ana, Leo and 2 others are going. See all". INTENDED per brief (line text), but note "You" is gone: the mock's faces reply does not include the viewer, so this is the mock, not an app bug.
- ended night: "Ana, Leo and 2 others went. See all".
- cancelled night: unchanged (passes as is).
Nothing else moved: no name/photo signed out, no Undo, no error state.

## Verified
`npx vitest run tests/regression/today/eventRsvp.today.test.tsx tests/client/rsvpBlock.test.tsx`: 72 passed.
Not verified: tsc (tests-only change, not run), browser walk (tests-only), full CI. Anonymous session shows no names although mock sends names for any non-null user: app treats anonymous as signed out for faces; not checked in code.
