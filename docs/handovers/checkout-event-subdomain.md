# Handover: checkout on event sub-addresses (P254, website half)

Branch: `fix/checkout-event-subdomain`. Fix commit: `37d28e8`. tsc run on 37d28e8: 0 errors in branch files (0 repo-wide).

## Done
- `src/modules/tickets/ticketCheckoutModel.ts`: `EVENT_SUBDOMAIN_ORIGIN_RE` (the brief's exact regex), and `checkoutOriginOk` accepts it.
- `app/lib/eventHostForward.ts`: `/tickets/thanks` (and the trailing-slash form) is served on an event host, not 302'd to www. This is the brief's PREFERRED option.
- `src/modules/tickets/__tests__/checkoutEventSubdomain.matrix.test.ts`: 33 cases. Against the unfixed code: 9 fail. After the fix: 33 pass.
- 390x844 walk on a local SSR build served at origin `https://cocoloco.bachatacalendar.co.uk`: Continue is enabled, the thanks page returns 200 with noindex, and the cancel URL stays on the sub-address.

## Left / next steps (needs owner or orchestrator)
- **Open the PR.** This worker had no PR tool: `gh api` is forbidden by the brief, gh porcelain is refused, and the GitHub MCP was unreachable. The PR body is ready in `docs/handovers/checkout-event-subdomain-pr-body.md`, and both label scripts exit 0 on it.
- **Vercel preview URL** could not be read (api.vercel.com is blocked by the sandbox proxy). Add it to the PR body.
- The admin half (`fix/checkout-event-subdomain-admin`: edge CORS and return URLs) must ship for checkout to complete.
- `npm run lint` has 4 links red. Three are proven identical on main. `check:onboarding-write-doors` names only unrelated organiser files.
