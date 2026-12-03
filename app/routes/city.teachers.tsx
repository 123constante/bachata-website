import type { MetaFunction } from "react-router";
import { buildSeoForRoute } from "@/lib/seo";
import { DEFAULT_TEACHERS_CITY, DEFAULT_TEACHERS_SEO } from "@/modules/teachers-directory/teachersCity";
import { seoInputToMeta } from "../seoMeta";

// Framework route for /city/:slug/teachers -- the URL the sitemap lists and /teachers
// canonicals to. Body, loader and headers are the sibling /teachers route's; only meta()
// differs. The server has no city list, so only London gets the real head. Any other slug
// keeps London's copy but is noindex with a SELF canonical, never a canonical into London.
// Only London is active today; when a second city goes active, resolve its name from the
// cities table in a loader here and drop the noindex for it.
export const meta: MetaFunction = ({ params }) => {
  const slug = params?.slug;
  if (!slug || slug === DEFAULT_TEACHERS_CITY.slug) {
    return seoInputToMeta(buildSeoForRoute("teachers", DEFAULT_TEACHERS_SEO));
  }
  return seoInputToMeta(
    buildSeoForRoute("teachers", {
      ...DEFAULT_TEACHERS_SEO,
      entitySlug: slug,
      canonicalPath: `/city/${encodeURIComponent(slug)}/teachers`,
      noindex: true,
    }),
  );
};

export { loader, headers, shouldRevalidate, default } from "./list.teachers";
