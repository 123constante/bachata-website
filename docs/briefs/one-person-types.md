# Brief: drop the stale admin_create_vendor type (website repo)

Branch: `claude/one-person-types` from `main`. One PR. Types only, no behaviour change.

Size: 2 files, 40 lines

The database function `public.admin_create_vendor` was dropped. `src/integrations/supabase/types.ts` and
`src/types/supabase.ts` still declare it. Remove only that `admin_create_vendor` block from both files
(keep `admin_create_vendor_v1` and everything else). Do not run a full type regeneration.

Large files: use `python scripts/safe-edit.py` as the repo CLAUDE.md says.
Never run `gh api`. Done: typecheck passes, grep for `admin_create_vendor:` in `src` finds nothing, PR opened.
