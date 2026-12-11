# HANDOVER city-home 1b-seo

Done: homeOnRoot in SeoContext + home canonical `/` (London, switch ON); home.tsx meta and Index.tsx useSeo pass it; sitemap lists `/` instead of /city/london-gb when ON. Tests: buildSeoHomeOnRoot, home.meta.homeOnRoot, sitemapHomeOnRoot (all fail on unchanged code).
Left: nothing in brief. Switch stays OFF; Cloudflare rule f9752d436e13498792b7a4def71c8f8f still redirects "/" on www.
tsc (npm run typecheck): 0 errors in branch files.
