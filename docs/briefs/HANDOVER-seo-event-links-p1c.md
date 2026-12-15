# Handover: SEO P1c (check-seo short-address guard)

Done: `scripts/check-seo.mjs` accepts a bare `https://<label>.bachatacalendar.co.uk` canonical on event pages only (reserved labels excluded, list restated from `app/lib/eventSubdomain.ts` and asserted equal in the self-test); on non-paused event pages the Event node `url` and the BreadcrumbList last item must equal the canonical. 10 new self-test cases (93 total, PASS); the 4 mismatch/short-address cases FAIL on the old logic.

Left: lead runs `npm run check:seo` against production after merge.
Note: `www2` is NOT reserved on the server, so it is a valid label and accepted; the reserved-label case uses `admin`/`docs`.
