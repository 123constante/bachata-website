# Get paid, new look (part B) - inventory

Source: `src/modules/organiser/p3/tickets/GetPaid.tsx` (flag organiserLookTickets, `GetPaidV2.tsx` draws it). Commands, reads and routes unchanged. Line numbers are in GetPaid.tsx on main at c61b107 (before the flag branches).

| State / part | Where | Kept as today |
|---|---|---|
| Loading home / error + Try again / no page + Set up your page | GetPaidContent ~L113-135 | words, ids `tix-getpaid-loading`, `-home-error`, `-nopage`, `-setup` |
| Loading / error the Stripe read | GetPaidBody ~L156-167 | `tix-getpaid-stripe-loading`, `tix-getpaid-error`, retry refetches |
| Back-to link (returnTo) | BackToLink ~L88 | `tix-getpaid-back-to`, big only when connected |
| Back from Stripe note, still checking + Check again | ~L174-181 | `tix-getpaid-back`, `-still`, `-check-again`, BACK_NOTE words |
| Not set up / in progress / waiting / connected card | ~L205-235 | tag, title, body, `tix-getpaid-card/-tag/-title/-go/-open/-note/-off/-why` |
| Hub (flag stripeNudgeV2) | ~L183-203 | `tix-hub`, `-step-*`, `-go`, `-connected`, `-note` |
| Role without access | ~L212 | PAYOUTS_ASK_OWNER, no button |
| Add a ticket (connected) | AddTicketNext ~L330 | `tix-getpaid-add`, `-why` |
| Setup steps / sales error / refused / Money so far | ~L236-255, MoneySoFar ~L48 | `tix-setup`, `tix-money-*` |
| Single Get paid screen (GetPaidStart): heading, asks, status, owner-only note, connect / check / add, open link, error note, loading, no page, wrong page | ~L388-470 | all `getpaid-start-*` ids, startView mapping untouched |
| You-tab row (GetPaidRow) | ~L312 | `tix-you-getpaid`, `-tag` |

connectReturn.ts, gateCopy.ts, youTickets: logic untouched (read only). Coverage: 11 of 11 rows drawn by V2; flag OFF keeps the old markup.
