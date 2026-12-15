# dancer-restore W6 handover

Changed: `src/modules/person-page/restore/tokens.ts` font stacks now lead with `"Inter Variable"` (the family name `@fontsource-variable/inter` registers); before, `Inter` never matched the self-hosted font so the restore page fell back to a system font and bold looked regular.

Not verified: 390x844 walk (planner does the owner-side walk).
