# Handover: SEO P1b event page addresses
Done: `eventPageUrl` in src/lib/seo/eventHref.ts; BentoPage (offers url, Event url, breadcrumb canonicalUrl via GlobalLayout -> PageBreadcrumb currentUrl) and FestivalDetail (festivalPageUrl, Event url) use it; label flows EventPage prop (loader routeParam) -> children.
Tests: src/lib/seo/eventPageUrl.test.ts, src/components/PageBreadcrumb.canonical.test.tsx (fail on unfixed code, pass now).
Left: live address check after deploy (owner). FestivalDetail has no breadcrumb trail, so none to change there.
