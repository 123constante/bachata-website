Branch: claude/gig-poster-s1-nav
Size: 4 files, 320 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S1 -- poster top bar + torn bottom strip (flag OFF)

Owner said "build this" on 2026-11-30 for Gig Poster part 1. Design spec (CSS + markup VERBATIM from the approved mockup):
`docs/design/gig-poster-part1.md` on THIS brief branch. Read it with
`git fetch origin brief/gig-poster-s1-nav && git show FETCH_HEAD:docs/design/gig-poster-part1.md`.
NEVER run `gh api` (it sits on a permission prompt forever in this repo). Read this brief the same way.

## What main lacks
- A build flag for the Gig Poster look; nothing reads VITE_ENABLE_GIG_POSTER today -- grep: VITE_ENABLE_GIG_POSTER
- A poster top bar and torn-strip bottom nav in the dancer app shell (data-look="poster") -- grep: data-look="poster"
- A loader for the poster fonts (Bricolage Grotesque, Inter Tight) in the app -- grep: loadGigPosterFonts

## Files
- `src/modules/dancer-app/shell/gigPosterFlag.ts` (new)
- `src/modules/dancer-app/theme/gigPoster.css` (new)
- `src/modules/dancer-app/shell/DancerAppShell.tsx`
- `src/modules/dancer-app/shell/__tests__/gigPosterShell.test.tsx` (new)

## Build
1. `gigPosterFlag.ts`: `export const GIG_POSTER_ENABLED = import.meta.env.VITE_ENABLE_GIG_POSTER === 'true';` plus
   `GIG_POSTER_FONTS_HREF` (Google Fonts css2 URL for Bricolage Grotesque opsz,wght 12..96 500/700/800; Fraunces ital 1,9..144 500/700; JetBrains Mono 600/800; Inter Tight 400/600/800; display=swap) and `loadGigPosterFonts(doc = document)` that appends ONE `<link rel="stylesheet">` if not already present (copy the pattern of `src/lib/decorativeFonts.ts`, never edit that file). Called only when the flag is on, from the shell's first effect. Flag OFF = no link, no extra CSS work.
2. `gigPoster.css`: every rule scoped under `.dancer-app[data-look="poster"]` so nothing changes with the flag off. Port from the spec: the `--b-*` colour tokens, paper texture (`.B` background), the top bar (`.tb` rules) and the bottom strip (`.bbw` / `.bb` rules, torn edge, big words, active one stamped/underlined in red). Poster stays LIGHT in dark mode (no dark override of `--b-*`). Imported from DancerAppShell.tsx (plain `import '../theme/gigPoster.css'`; it is tiny and fully scoped).
3. `DancerAppShell.tsx`, flag ON only:
   - root `EmberWorld` gets `data-look="poster"`;
   - header: left = SiteHomeLink restyled as "Bachata Calendar" with the small external mark (spec `tb` markup); the "Dancer" type label (`dancer-app-type-label`) moves to the RIGHT next to the bell as the profile-switch word (keep SwitcherGate where it is; owner click: switch top right, reads "Dancer");
   - bottom nav: same `<nav>` and `ShellTab` logic (locks, teaser marks, leave guard, keepTicketsTab all unchanged), but tabs show the WORD only (no icon) in the poster strip classes. Active tab keeps `aria-current="page"`.
   Flag OFF: render byte-for-byte as today (test proves it).
   Tap targets: min 44px tall, explicit px sizes (the site sets html font-size ~13.5px on phones, so rem renders small).
4. Test (`gigPosterShell.test.tsx`, vitest + RTL, mock the flag module): flag off = no `data-look`, no font link, type label left as today; flag on = `data-look="poster"`, one font link (twice-mounted still one), tabs Home/Nights/Me words, active has aria-current, locked tab still opens the sheet, top bar has site link left and bell/switch right.

## Prototype checklist
- [ ] Top bar matches spec `tb` (Bachata Calendar link left, bell + "Dancer" switch right)
- [ ] Bottom strip matches spec `bbw/bb` (torn edge, Home / Nights / Me words, active stamped red)
- [ ] Poster light in dark mode
- [ ] Flag off = unchanged shell

Tap table (button | destination | prototype/OLD) -- Any OLD row = not done:
| Bachata Calendar | / (public site, via leave guard) | prototype |
| Bell | DancerBell panel (unchanged) | prototype |
| Dancer switch | SwitcherGate (unchanged) | prototype |
| Home | /app/home | prototype |
| Nights | /app/nights | prototype |
| Me | /app/me | prototype |

## INVENTORY.md / coverage
Coverage: nav only in this slice; Home content (cases A-H) is slices S2/S3. Every tap-table row has a test assertion.

## Do not touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/lib/decorativeFonts.ts, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. Use HTML entities in JSX (&rsquo; etc.), never raw Unicode punctuation.

## Done when
`npm run typecheck` green; PR opened on the Branch above, body from the PR template, flag OFF, "Not verified: vitest run, browser walk (planner runs them)".
