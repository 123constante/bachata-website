import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { data } from "react-router";
import ComingSoonGate from "@/components/ComingSoonGate";
import { flags } from "@/lib/featureFlags";
import { fetchTeacherProfile, TEACHER_NOT_FOUND, type TeacherRow } from "@/lib/teacherProfileData";
import { buildSeoForRoute, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { personCardPhoto } from "@/lib/seo/personCard";
import { personPublicName } from "@/lib/personPublicName";
import TeacherProfile from "@/pages/TeacherProfile";
import { createServerQueryClient } from "@/App";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import {
  resolveEntityInLoader,
  throwDetailNotFound,
  cacheHeaders,
  taggedData,
  redirectUuidToSlug,
  normalizeOgImage,
} from "../detailLoader";
import { withSsrLoaderTimeout } from "../lib/ssrLoaderTimeout";
import { stampTeacher, TEACHERS } from "../cacheTags";
import { seoInputToMeta } from "../seoMeta";
import type { Route } from "./+types/teachers";

// Gated detail route (flags.teacherDetail — off in prod). When locked, skip the
// fetch and emit noindex (the gate's own noindex is a client-only effect). When
// unlocked, resolve + fetch the teacher and dehydrate ['teacher-profile', id] so
// the server HTML holds the name and profile text (same read and mapping as the
// page: src/lib/teacherProfileData.ts).
// See app/lib/ssrLoaderTimeout.ts -- #425.
export const loader = withSsrLoaderTimeout("teacher-loader", async function loaderImpl({
  params,
  request,
}: Route.LoaderArgs) {
  // Locked: flag-derived, identical for every id, busts on the next deploy (the
  // cache key includes the deployment). Cache it with a coarse group tag only.
  if (!flags.teacherDetail) return taggedData({ locked: true as const }, TEACHERS);

  const qc = createServerQueryClient();
  const ref = await resolveEntityInLoader(qc, "dancer_profiles", params.id);
  if (!ref.id) throwDetailNotFound("Teacher");
  redirectUuidToSlug(ref, request, "/teachers");

  // Under the RESOLVED uuid, the id TeacherProfile reads for slug addresses too.
  // A genuine miss is a 404. A failed read is not: the page loads and fetches in
  // the browser (failed queries are not dehydrated), and is never edge-cached.
  let teacher: TeacherRow | null = null;
  try {
    teacher = await qc.fetchQuery({
      queryKey: ["teacher-profile", ref.id],
      queryFn: () => fetchTeacherProfile(ref.id as string),
      staleTime: 5 * 60 * 1000,
    });
  } catch (error) {
    if ((error as Error | null)?.message === TEACHER_NOT_FOUND) throwDetailNotFound("Teacher");
  }

  // S5 card rule: the teacher's own photo, then the avatar (the RPC's photo_url is the avatar today).
  const rawPhoto = personCardPhoto(null, teacher?.photo_url);
  const payload = {
    locked: false as const,
    // The slug→uuid resolve (so the client has the id immediately) and the
    // teacher-profile row.
    dehydratedState: dehydrate(qc),
    // personPublicName mirrors dancers/djs/organiser: it
    // returns null rather than "Teacher" so buildSeoForRoute noindexes a
    // nameless teacher instead of indexing a placeholder <title>/<h1>.
    entityName: (teacher ? personPublicName(teacher) : null) ?? undefined,
    entitySlug: ref.slug ?? params.id,
    // S5: the person's own city on the card (was always London).
    entityCity: teacher?.city?.name ?? null,
    // Phase 5 prep — normalize og:image through /api/og/card?kind=image so
    // WebP/oversized teacher photos render as social cards. Mirrors
    // middleware.ts's fetchTeacherMeta ogNormalizedImage. NOTE: /teachers is
    // STILL on middleware's matcher and VITE_ENABLE_TEACHER_DETAIL is off in
    // prod (this branch reached only when the flag is on), so bots keep getting
    // the middleware card for now; this makes the SSR route ready to drop off
    // the matcher the moment the teacher-detail flag ships.
    ogImage: normalizeOgImage({ rawUrl: rawPhoto, request, fallbackImage: DEFAULT_OG_IMAGE }),
  };
  // No cache tag means cacheHeaders keeps a failed read off the edge.
  return teacher ? taggedData(payload, stampTeacher(ref.id)) : data(payload);
});

// Phase 4a ISR — edge-cache + forward the loader's cache tag (see ../detailLoader).
export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return cacheHeaders(loaderHeaders);
}

export const meta: Route.MetaFunction = ({ data }) => {
  if (!data || data.locked) {
    return [
      { title: "Coming soon - Teacher - Bachata Calendar" },
      { name: "robots", content: "noindex,nofollow" },
    ];
  }
  // The typegen'd union does not narrow on `locked` (a pre-existing TS2339 here); say it once.
  const open = data as Extract<typeof data, { locked: false }>;
  return seoInputToMeta(
    buildSeoForRoute("teacher.detail", {
      entityName: open.entityName,
      entitySlug: open.entitySlug,
      ogImage: open.ogImage,
      cityDisplay: open.entityCity,
    }),
  );
};

export default function TeacherRoute({ loaderData, params }: Route.ComponentProps) {
  const gate = (
    <ComingSoonGate enabled={flags.teacherDetail} title="Teacher" section="teacher_detail">
      <InitialVisiblePageTransition key={params.id}>
        <TeacherProfile />
      </InitialVisiblePageTransition>
    </ComingSoonGate>
  );
  // When locked there's no dehydrated state; render the gate directly.
  return loaderData?.locked === true || !loaderData ? (
    gate
  ) : (
    <HydrationBoundary state={loaderData.dehydratedState}>{gate}</HydrationBoundary>
  );
}
export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";
