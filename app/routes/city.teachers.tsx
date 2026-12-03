import type { MetaFunction } from "react-router";
import { buildSeoForRoute } from "@/lib/seo";
import { DEFAULT_TEACHERS_SEO } from "@/modules/teachers-directory/teachersCity";
import { seoInputToMeta } from "../seoMeta";

// Framework route for /city/:slug/teachers -- the URL the sitemap lists and /teachers
// canonicals to. Without it the catchall served the root default head. Body, loader and
// headers are the sibling /teachers route's; only meta() differs. The server has no city
// list, so every slug resolves to London's head (the page's own fallback for
// an unknown city); it never throws.
export const meta: MetaFunction = () => seoInputToMeta(buildSeoForRoute("teachers", DEFAULT_TEACHERS_SEO));

export { loader, headers, shouldRevalidate, default } from "./list.teachers";
