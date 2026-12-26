import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { useLoaderData, useParams } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { buildSeoForRoute } from "@/lib/seo";
import { personPublicName } from "@/lib/personPublicName";
import Teachers from "@/pages/Teachers";
import {
  cityTeachersMeta,
  DEFAULT_TEACHERS_CITY,
  DEFAULT_TEACHERS_SEO,
  type CityRow,
  type TeacherListRow,
} from "@/modules/teachers-directory/teachersCity";
import { stampSeoLanding } from "../cacheTags";
import { taggedData } from "../detailLoader";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import type { PeopleRow } from "../lib/peopleListRows";
import ServerPeopleList, { useHydrated } from "../components/ServerPeopleList";
import { seoInputToMeta } from "../seoMeta";
import TeachersListRoute, { loader as listLoader } from "./list.teachers";

// Framework route for /city/:slug/teachers -- the URL the sitemap lists and /teachers
// canonicals to. A switched-on city (cities.is_active) is indexed under its own name.
// Any other slug is noindex with a SELF canonical, never a canonical into London. London
// is indexed whatever the city read says. Everything else is the sibling /teachers route's.

type LoaderData = {
  /** The switched-on city the URL names; null when it names none or the read failed. */
  city: CityRow | null;
  rows: PeopleRow[];
  otherRows?: PeopleRow[];
};

export const meta: MetaFunction = ({ params, data }) => {
  const city = (data as LoaderData | undefined)?.city;
  if (city) return seoInputToMeta(cityTeachersMeta(city));
  const slug = params?.slug;
  if (!slug || slug.toLowerCase() === DEFAULT_TEACHERS_CITY.slug) {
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

// Its own short deadline: a hung cities read must not take the whole page with it.
const readSwitchedOnCity = withSsrLoaderTimeout(
  "city-teachers-city-read",
  async function (slug: string): Promise<CityRow | null> {
    const { data, error } = await supabase
      .from("cities")
      .select("slug, name")
      .eq("slug", slug)
      .eq("is_active", true)
      .limit(1);
    if (error) throw error;
    return ((data ?? [])[0] as CityRow | undefined) ?? null;
  },
  3_000,
);

// The server list for a city other than London. Never throws: null when the read failed.
async function loadCityRows(slug: string): Promise<PeopleRow[] | null> {
  try {
    const { data, error } = await supabase.rpc("get_public_teachers_list_v1", {
      p_city_slug: slug,
      p_limit: 200,
      p_offset: 0,
    });
    if (error) throw error;
    return ((data ?? []) as Array<TeacherListRow & { hide_surname: boolean | null }>).map((t) => ({
      name: personPublicName({ ...t, surname: t.hide_surname ? null : t.surname }) ?? "",
      href: `/teachers/${t.entity_id}`,
    }));
  } catch (error) {
    console.error("[city.teachers] city list read failed", error);
    return null;
  }
}

export const loader = withSsrLoaderTimeout("city-teachers-loader", async function loaderImpl(args: LoaderFunctionArgs) {
  const slug = (args.params.slug ?? "").trim().toLowerCase();
  let readFailed = false;
  const cityRead = readSwitchedOnCity(slug).catch((error) => {
    console.error("[city.teachers] city read failed", error);
    readFailed = true;
    return null;
  });
  if (slug !== DEFAULT_TEACHERS_CITY.slug) {
    const city = await cityRead;
    if (city) {
      const rows = await loadCityRows(city.slug);
      // An empty list from a failed read must not sit at the edge for the usual hour.
      return taggedData<LoaderData>(
        { city, rows: rows ?? [] },
        stampSeoLanding(),
        rows ? undefined : { edgeTtlBoundSeconds: 60 },
      );
    }
  }
  const [city, list] = await Promise.all([cityRead, listLoader(args)]);
  // A failed city read must not hold a noindex at the edge for the usual hour.
  return taggedData<LoaderData>(
    { ...list.data, city },
    stampSeoLanding(),
    readFailed ? { edgeTtlBoundSeconds: 60 } : undefined,
  );
});

export default function CityTeachersRoute() {
  const { city, rows } = useLoaderData() as LoaderData;
  const hydrated = useHydrated();
  const { slug } = useParams();
  if (!city || city.slug === DEFAULT_TEACHERS_CITY.slug) return <TeachersListRoute />;
  return (
    <InitialVisiblePageTransition>
      {hydrated && slug ? <Teachers /> : <ServerPeopleList heading={`Bachata teachers in ${city.name}`} rows={rows} />}
    </InitialVisiblePageTransition>
  );
}

export { headers, shouldRevalidate } from "./list.teachers";
