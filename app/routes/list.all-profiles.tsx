import { redirect } from "react-router";

export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";

// /all-profiles was removed (owner pick 2026-12-03); it now sends people to /dancers.
// 302, not 301, until the owner confirms (browsers cache a 301 for good). The query
// string is deliberately dropped. Registration in app/routes.ts stays so the path
// redirects instead of 404ing; the old page, hook and SEO entries go in PR 2b.
export function loader() {
  throw redirect("/dancers", 302);
}
