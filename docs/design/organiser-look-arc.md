# Organiser look arc: contract (DRAFT, owner approves with "build this")

Owner words: "i want the new design you gave me in the mockup". Whole organiser dashboard, every journey. One mockup, one approval, then build and release group by group.
The 2025 file docs/organiser-rebuild/ARC.md is the old rebuild; this file governs LOOK only.

## 1. Look rules (binding; source: .claude/rules/dashboard-look.md and the approved Home v2 mockup)
- One job per screen. One big button. One big number where there is a number.
- Plain white, light only. Accent #f0703a (replaces #C2410C on organiser screens).
- Full weekday and month words ("Friday 4 December"). Tickets only, no money on Home.
- Phone first at 390x844. Tap targets in explicit px (html font-size is ~13.5px on phones).
- Every empty state says what the person can do. A control that cannot work is disabled with a reason.
- Typed input is never lost on any error.

## 2. Must not change (this arc is look and layout only)
- Every save keeps the same command, same fields, same order: series_command_p5, ticket_* RPCs, organiser_team_* RPCs, ticket_door_seat_*, ticket-refund-night, Stripe onboarding.
- Ticket counts, payouts, refunds and check-in numbers come from the same reads as today. A count shown on two screens uses one shared mapping.
- Saving an untouched record sends no command. Routes and deep links keep working.
- Sign-in stays as is (separate problem P284).

## 3. Groups, order, release (order chosen by owner 2026-12-01)
Each group has its own switch, built off, one branch, one PR, independent review (deep for saves, money, refunds), owner account first when it has saves or money, then everyone on the owner's OK tap. Live check (prod-smoke) after each release. No number checks.

| # | Group | Screens (current files) | Big number | Big button | Switch |
|---|---|---|---|---|---|
| 1 | Home | R4HomeV2 | DONE and live | Add / share / door | organiserHomeV2 (on) |
| 2 | Events | R4Events, Night list | nights coming up | Add a night | organiserLookEvents |
| 3 | New event | create/CreateFlow, FlyerStart | none (one question per screen) | Next / Save draft / Go live | organiserLookCreate |
| 4 | Night tools | R4Night, R4EditNight, R4CancelSheet, door, guest list, who is in/came, raffle, share, door invite, team | tickets sold / checked in | Open door mode | organiserLookNight |
| 5 | Tickets and payouts | R4Tickets, DraftTicketsCard, StripeStatusCard, GetPaid, prices and promo, refunds, compare | tickets sold | Turn on sales / Set up payouts | organiserLookTickets |
| 6 | You | YouScreen, switch page, add page, account, help, onboarding | none | Switch / Share my page | organiserLookYou |

Rollback: owner says "roll back <group>" and that switch goes off within the hour.
Teacher and DJ dashboards follow this arc after group 6, same rules.

## 4. Open decisions for the mockup (owner taps)
- Where Team lives (Night tools vs You). Inventory shows it under You/team today.
- Editor v2 (organiserEditorV2) screens are outside r4/: restyle in group 4 or leave.
- Group 5 money screens: look only, numbers untouched, deep review.
