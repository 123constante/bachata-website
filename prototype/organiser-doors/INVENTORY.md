# What is real and what is made here

## Real app parts (imported from `src/`)

| Part | Used on | Fed by |
|---|---|---|
| `ObShell` | name, photo, event, venue, flyer, pay | props |
| `EmailCodeProof` | code screens | `fake.ts` auth |
| `ConsentLine` | code screens | none |
| `VenueAddSheet` | venue, "+ Add a venue" | `fake.ts` venue lookup and create |
| `useVenueOptions` | venue list | `fake.ts` |
| `PublicClaimCard`, `ownershipFacts` | public page | `fake.ts` |
| `NeedsYou` | owner yes or no | `fake.ts` |

## Made here (to be built)

Front door, email, name and town, "Is this you?", who are you, waiting, this page is yours,
photo, first event, venue list, flyer, how dancers pay, live, later, get paid, old link.

## Stubbed

- `MapStub.tsx` stands in for the venue map.
- `fake.ts` stands in for Supabase.
- Date and time boxes are plain text boxes; town hits are two fixed names; the photo and flyer pickers only mark "chosen".
