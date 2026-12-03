# Brief: SEO titles round (weekday + venue pages)

Owner picked "Pro" after /critique 2026-12-03 (this is the go-ahead). Worker branch: claude/seo-titles-weekday-venue. One PR. Text only, no flag, no data change.
Read with `git fetch origin brief/seo-titles-weekday-venue && git show FETCH_HEAD:docs/briefs/BRIEF-seo-titles-weekday-venue.md`. NEVER run `gh api`.

Size: 3 files, 60 lines (src/pages/seo/BachataWeekday.tsx, src/lib/seo/buildSeoForRoute.ts, one test file)

Site suffix " | Bachata Calendar" (19 chars) is appended by src/lib/seo/useSeo.ts withSuffix; do not change it.

## Weekday pages (src/pages/seo/BachataWeekday.tsx)
- weekdaySeoInput (line ~129) title: `${meta.label} Bachata in London - Parties & Classes` (was `Bachata in London on ${label}s - Classes & Socials`).
- description: one shared sentence, no "tonight's": `Every ${meta.label} bachata party, social and class in London. See this week's dates, venues and start times.` Do not use the per-day `intro` for the meta description (intro stays on the page body).
- h1 (line ~222, JSX): make it match the title wording. Use HTML entities, never raw unicode punctuation: `{meta.label} Bachata in London &mdash; Parties &amp; Classes`.
- Fix the doc comment at line ~12 if it quotes the old title.

## Venue pages (src/lib/seo/buildSeoForRoute.ts, 'venue.detail' ~line 146)
- title: `${c.entityName ?? 'Venue'} - Bachata Nights, ${city(c)}`.
- description: `${c.entityName ?? 'Bachata venue'}, ${city(c)} - bachata venue: upcoming dates, address and details.` No "what's on" or "classes" claim: some venues have no events.

## Tests
- Add a small vitest: weekday title/description for monday..sunday contain the label, have no "tonight", and title length <= 60 for the longest day (Wednesday: check the real count; if over 60 that is accepted, only assert no "tonight" and starts with the label). Venue title for name "X" equals `X - Bachata Nights, London`.
- Grep tests/snapshots for the old strings ("Classes & Socials", "Bachata in London on", "what's on, who plays"); update any pin. Report which.
- Run `node scripts/check-seo.mjs` only if it works offline; else say Not verified. Run npm run check:mojibake.

## PR body
Verified on real data: live before-strings on prod (Saturday page, dance-attic-studios) quoted. Not verified: Search Console CTR (checked about 2 weeks after release). Docs/tests/text-only: delete the ## Phone QA section. Label: none beyond defaults.
