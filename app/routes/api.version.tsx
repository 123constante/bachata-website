// /api/version -- RESOURCE ROUTE (loader only). Reports the live deployment id so
// an old tab can notice a newer deploy (app/lib/staleTab.ts). No DB call, never cached.
// On Cloudflare Workers VERCEL_DEPLOYMENT_ID is not a runtime env var: the id
// baked at build time (vite.config.ts defines it) is the live one there.
export function deploymentId(
  runtime: string | undefined = process.env.VERCEL_DEPLOYMENT_ID,
  baked: string | undefined = import.meta.env.VITE_VERCEL_DEPLOYMENT_ID,
): string {
  return runtime || baked || "";
}

export function loader(): Response {
  return new Response(JSON.stringify({ id: deploymentId() }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store, max-age=0",
      "cdn-cache-control": "no-store",
      "vercel-cdn-cache-control": "no-store",
    },
  });
}
