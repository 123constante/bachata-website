// /account/flyer-inbox -- framework route for the admin flyer inbox: its own title and a server-sent
// noindex. The page is what the catchall renders for this path (same hydration gate + AnimatedRoutes).
// No loader, deliberately: nothing about the person or the flyers may reach the edge-cached shell.
import CatchAll from "./catchall";
import { staticShellCacheHeaders } from "../detailLoader";
import type { Route } from "./+types/account.flyer-inbox";

// Same load-bearing eager auth client import as the catchall (see raffle-win.tsx).
import "@/integrations/supabase/eagerAuthClient";

export function headers() {
  return staticShellCacheHeaders();
}

export const meta: Route.MetaFunction = () => [
  { title: "Flyer inbox" },
  { name: "robots", content: "noindex, nofollow" },
];

export default CatchAll;
