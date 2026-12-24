import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { useLoaderData, useParams } from "react-router";
import Teachers from "@/pages/Teachers";
import { teachersListSeo } from "@/modules/teachers-directory/teachersSeo";
import TeachersCityRedirect from "@/modules/teachers-directory/TeachersCityRedirect";
import { DEFAULT_TEACHERS_SEO } from "@/modules/teachers-directory/teachersCity";
import { stampSeoLanding } from "../cacheTags";
import { cacheHeaders, taggedData } from "../detailLoader";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import type { PeopleRow } from "../lib/peopleListRows";
import { loadOtherCityTeacherRows, loadTeacherRows } from "../lib/peopleListRows.trade";
import ServerPeopleList, { useHydrated } from "../components/ServerPeopleList";
import { seoInputToMeta } from "../seoMeta";

// Framework route for /teachers (site structure S4b-1/S4b-4c), registered only behind
// VITE_ENABLE_PEOPLE_SSR. Server head matches the page's client useSeo for London.
// Before hydration the server list carries real profile links; after hydration
// the real client page replaces it.
// Bare /teachers has no :slug: it redirects like the catchall route does, keeping the
// server list on screen until the city page arrives. Never render <Teachers /> without one.
export const meta: MetaFunction = () => seoInputToMeta(teachersListSeo(DEFAULT_TEACHERS_SEO));

export const loader = withSsrLoaderTimeout("teachers-list-loader", async function loaderImpl(_args: LoaderFunctionArgs) {
  const [rows, otherRows] = await Promise.all([loadTeacherRows(), loadOtherCityTeacherRows()]);
  return taggedData({ rows, otherRows }, stampSeoLanding());
});

export function headers({ loaderHeaders }: { loaderHeaders: Headers }) {
  return cacheHeaders(loaderHeaders);
}

export default function TeachersListRoute() {
  const { rows, otherRows } = useLoaderData() as { rows: PeopleRow[]; otherRows?: PeopleRow[] };
  const hydrated = useHydrated();
  const { slug } = useParams();
  return (
    <InitialVisiblePageTransition>
      {hydrated && slug ? <Teachers /> : (
        <>
          <ServerPeopleList heading="Find Teachers in London" rows={rows} otherHeading="Other cities" otherRows={otherRows} />
          {hydrated && <TeachersCityRedirect />}
        </>
      )}
    </InitialVisiblePageTransition>
  );
}
export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
