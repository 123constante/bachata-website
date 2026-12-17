# P491 W1: client wrapper for "Set up my profile"

Size: 3 files, 200 lines (plus the SPEC.md copy, docs only)

Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR; do not merge).
Never run `gh api`.

## Server contract (admin migration 20270327120000)
`setup_my_dancer_profile_v1(p_dry_run boolean default true)` returns
`{ outcome, missing, done, profile_id }`, authenticated only.
- outcome: `ready | restore | create | contact | self_delete`
- missing: subset of `first_name, city, role, photo`
- done: true only when this call wrote (p_dry_run false, restore or create)
- errors: `not_signed_in`, `anonymous_not_allowed`, a rate limit on writes (5 per day)
A second write call returns `ready`.

## Build
1. `src/modules/setup-profile/setupProfileApi.ts`
   - `checkSetupProfile()` calls with `p_dry_run: true`; `runSetupProfile(queryClient)` with `false`.
   - Use `rpcLoose` from `@/integrations/supabase/rpcLoose`.
   - Typed answer. `missing` uses `ProfileField` from `@/lib/profileCompletion`; drop unknown values.
   - An rpc error, a non-object answer or an unknown outcome throws. Never guess an outcome.
   - `runSetupProfile`: after outcome `ready`, `restore` or `create`,
     `await invalidateMyPersonaCaches(queryClient)` (`@/lib/myPersona`). A failed invalidation
     must not turn a successful write into an error.
   - Read `PERSONA_DERIVED_QUERY_ROOTS` first. If the profile completion query is not covered,
     invalidate `profileCompletionQueryKey` too, and say so in the handover.
2. Unit test beside it: each outcome, unknown outcome, rpc error, unknown missing value,
   invalidation on write outcomes only, never on dry run.
3. `docs/design/setup-profile/SPEC.md` is on this brief branch: copy it into your branch unchanged.

No screen changes. No switch. Later slices import these two functions.
