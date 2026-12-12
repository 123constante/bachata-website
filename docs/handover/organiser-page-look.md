# Handover: organiser page phone look (part 2 of 2: contacts and team)

Branch `claude/organiser-page-look`, PR #3067 (body not updated from this worker: no gh api allowed; owner or next worker must do it).

## Done
- Contacts: one gold-edged card on phones, rows split by a faint line, value 600 weight on one line with ellipsis, 16px gold arrow after the value. Copy still copies the full `copyValue` (unchanged code). Desktop: arrow hidden, wrapping kept.
- Team: centred wrapping row, 12px gap, 100px per person on phones. Title "The team" on phones, "Team" on desktop (`.org-the` span hidden at 768px+).
- Both titles use `org-title`. Failed contacts line and failed team line are centred; failed team gets a phone-only "The team" title above it.
- All styling is in `src/pages/organiserPhoneLook.css`, hung off `.org-look` inside `@media (max-width: 767px)`; only hide rules for phone-only bits sit outside it.

## TAP TABLE
| control | destination | prototype/OLD |
|---|---|---|
| contact row link (WhatsApp/Instagram/Website/Email) | wa.me / instagram / site / mailto (unchanged) | same as OLD |
| Copy button | copies full value (unchanged) | same as OLD |
| Try again (contacts / team) | refetch (unchanged) | same as OLD |
| team person | their page via teamPersonLink (unchanged) | same as OLD |

## Verified
- vitest on organiserPage.matrix + OrganiserProfileFeedError.matrix: 210 passed.

## Not verified
- Browser walk at 390x844 with prod-shaped data: not done.
- Supabase shape survey: not done.
- PR #3067 body not updated (gh api not permitted).
- Full lint chain not run.
