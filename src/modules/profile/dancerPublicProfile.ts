import type { Database } from "@/integrations/supabase/types";
import { resolvePublicName } from "@/lib/publicName";
import { withPublicNames } from "@/lib/publicDancerNames";
import { getPhotoUrl, parsePartnerDetails } from "@/lib/utils";
import { normaliseNationalityCode } from "@/components/people/nationality";

type DancerRow = Database["public"]["Tables"]["dancer_profiles"]["Row"];
type DancingRoleDetails = Database["public"]["Tables"]["dancing_role_details"]["Row"];

export type DancerPublicRecord = Pick<
  DancerRow,
  | "id"
  | "display_name"
  | "first_name"
  | "surname"
  | "nationality"
  | "dance_role"
  | "instagram"
  | "facebook"
  | "avatar_url"
> &
  Pick<
    DancingRoleDetails,
    | "dance_started_year"
    | "favorite_styles"
    | "looking_for_partner"
    | "achievements"
    | "favorite_songs"
    | "partner_search_role"
    | "partner_search_level"
    | "partner_practice_goals"
    | "partner_details"
  > & { website?: string | null; cities?: { name: string } | null; email?: string | null };

export type DancerPublicQueryRecord = Pick<
  DancerRow,
  | "id"
  | "display_name"
  | "first_name"
  | "surname"
  | "nationality"
  | "dance_role"
  | "instagram"
  | "facebook"
  | "avatar_url"
  | "website_url"
> & {
  cities?: { name: string } | null;
  dancing_role_details?: DancingRoleDetails | DancingRoleDetails[] | null;
};

/**
 * The ONE PostgREST column list for a public dancer profile.
 *
 * It used to be written out twice -- once in app/routes/dancers.tsx (with a
 * comment promising it mirrored the page's query "byte-for-byte") and once in
 * src/pages/DancerProfile.tsx. They drifted, both omitting `display_name`, and
 * the dehydrated SSR cache entry therefore matched a page query that was also
 * wrong, so nothing disagreed and nothing failed. Two hand-synchronised copies
 * cannot be kept in sync by a comment; there is now one definition, imported by
 * both, and `DancerPublicRecord` above is what it must satisfy.
 */
//
// ONE LINE, and `as const`, both load-bearing. supabase-js infers the row type
// from the select string's LITERAL type; a concatenation (`"a, b" + "c, d"`)
// widens it to `string`, PostgREST's inference collapses to GenericStringError,
// and every consumer needs a cast that then hides real column mistakes. Wrapping
// it here rather than at each call site is the whole point -- the cast this
// replaced is what let the two copies drift in the first place.
//
// Role details are NAMED, never `*`: the partner answers are private (owner decision 2026-12-30) and their
// column grants are being revoked. Not selected, so the mapper yields none and no partner card shows.
export const DANCER_PUBLIC_COLS =
  "id, first_name, nationality, dance_role, instagram, facebook, avatar_url, website_url, cities!based_city_id(name), dancing_role_details(dance_started_year, favorite_styles, achievements, achievements_dated, favorite_songs)" as const;

/**
 * `surname` / `display_name` are NOT in DANCER_PUBLIC_COLS: a direct column read
 * bypasses "Hide my surname from the public". The masked names come from
 * get_public_dancer_names_v1 and are merged here, so the row handed to
 * mapDancerPublicProfile carries the same fields as before, already masked.
 * Never throws: on an RPC failure the page shows the first name only.
 */
export const attachPublicDancerName = async <T extends { id: string }>(row: T) =>
  (await withPublicNames([row]))[0];

export type DancerPublicViewModel = {
  id: string;
  /** `null` when no real name resolves -- see @/lib/publicName. Callers render
   *  their own fallback; SEO callers must pass it through as `undefined` so
   *  buildSeoForRoute noindexes the page instead of indexing a placeholder. */
  displayName: string | null;
  avatarUrl: string | null;
  city: string | null;
  nationality: string | null;
  /** ISO alpha-2 for the flag on the photo, or null (no flag); see components/people/nationality. */
  nationalityCode: string | null;
  yearsDancing: string | null;
  dancingStartDate: string | null;
  favoriteStyles: string[];
  partnerRole: string | null;
  lookingForPartner: boolean;
  achievements: string[];
  /** achievements_dated, normalised (max 4). Empty when the column is empty (legacy-only rows). */
  achievementsDated: DatedAchievement[];
  /** The display lines, one shared formatter: dated list when in step with the legacy texts, else the legacy texts. */
  achievementLines: string[];
  favoriteSongs: string[];
  partnerSearchRole: string | null;
  partnerSearchLevel: string[];
  /** Preferred-partner years range (partner_years_min/max); both null = no range / "Any". */
  partnerYearsMin: number | null;
  partnerYearsMax: number | null;
  partnerPracticeGoals: string[];
  partnerDetailsText: string;
  isVerified: boolean;
  goals: string[];
  connectLinks: {
    instagram: string | null;
    facebook: string | null;
    website: string | null;
    email: string | null;
  };
};

const normalizeStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
};

export type DatedAchievement = { text: string; year: number | null };

const ACHIEVEMENTS_MAX = 4;

const normalizeDatedAchievements = (value: unknown): DatedAchievement[] => {
  if (!Array.isArray(value)) return [];
  const out: DatedAchievement[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { text, year } = item as { text?: unknown; year?: unknown };
    const t = typeof text === "string" ? text.trim() : "";
    if (!t) continue;
    out.push({ text: t, year: typeof year === "number" && Number.isInteger(year) ? year : null });
    if (out.length === ACHIEVEMENTS_MAX) break;
  }
  return out;
};

/** True when the dated list is in step with the legacy list (dated is capped at 4, legacy is not: compare the first 4). */
function datedMatchesLegacy(dated: { text: string }[], legacy: string[]): boolean {
  if (!legacy.length) return true;
  const a = dated.map((d) => d.text.trim());
  const b = legacy.slice(0, ACHIEVEMENTS_MAX).map((t) => t.trim());
  return a.length === b.length && a.every((t, k) => t === b[k]);
}

/** The ONE achievement line formatter: "Text (2023)" or "Text". Rendered as text, never HTML. */
export const achievementLine = ({ text, year }: DatedAchievement): string =>
  year === null ? text : `${text} (${year})`;

const toNumberOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

export const partnerYearsLabel = (min: number | null, max: number | null): string | null => {
  if (min === null && max === null) return null;
  if (max === null) return `${min}+ years`;
  return `${min ?? 0}-${max} years`;
};

const normalizeUrl = (value: string | null, kind: "instagram" | "facebook" | "website") => {
  if (!value) return null;

  // The scheme is lower-cased: the readers of these links test it case-sensitively.
  const trimmed = value.trim().replace(/^https?:\/\//i, (m) => m.toLowerCase());
  if (!trimmed) return null;

  const hasWebScheme = /^https?:\/\//.test(trimmed);

  if (kind === "instagram") {
    if (hasWebScheme) return trimmed;
    const username = trimmed.replace(/^@/, "");
    if (!username) return null;
    return `https://instagram.com/${username}`;
  }

  if (kind === "facebook") {
    if (hasWebScheme) return trimmed;

    if (trimmed.toLowerCase().includes("facebook.com")) {
      return `https://${trimmed}`;
    }

    const username = trimmed.replace(/^@/, "");
    if (!username) return null;
    return `https://facebook.com/${username}`;
  }

  if (hasWebScheme) return trimmed;
  return `https://${trimmed}`;
};

export const mapDancerPublicProfile = (record: DancerPublicRecord | DancerPublicQueryRecord): DancerPublicViewModel => {
  const queryRecord = record as DancerPublicRecord & DancerPublicQueryRecord;
  const roleDetails = Array.isArray(queryRecord.dancing_role_details)
    ? queryRecord.dancing_role_details[0] ?? null
    : queryRecord.dancing_role_details ?? null;
  const canonicalRecord = {
    ...queryRecord,
    ...roleDetails,
    website: queryRecord.website_url,
  } as DancerPublicRecord;
  const dated = normalizeDatedAchievements(
    (canonicalRecord as { achievements_dated?: unknown }).achievements_dated,
  );
  const rawPartnerDetails = canonicalRecord.partner_details;
  const partnerDetailsText =
    typeof rawPartnerDetails === "string"
      ? parsePartnerDetails(rawPartnerDetails)
      : rawPartnerDetails !== null &&
          typeof rawPartnerDetails === "object" &&
          !Array.isArray(rawPartnerDetails)
        ? parsePartnerDetails(rawPartnerDetails as Record<string, unknown>)
        : "";

  // Was `buildFullName(first_name, surname) || "Dancer"`, which shipped the
  // literal string "Dancer" as the <h1> and <title> of 44 live profiles whose
  // names are in `display_name`. The placeholder ALSO defeated the noindex in
  // buildSeoForRoute (it only fires on a falsy entityName), so each one was
  // indexed as a duplicate-titled soft 404.
  const displayName = resolvePublicName(canonicalRecord);

  const currentYear = new Date().getFullYear();
  const yearsDancing =
    typeof canonicalRecord.dance_started_year === "number"
      ? String(currentYear - canonicalRecord.dance_started_year)
      : null;

  return {
    // The dancer_profiles id, not canonicalRecord.id: the dancing_role_details spread above
    // overwrites `id` with the role-details row id (profile views were logged under it).
    id: queryRecord.id,
    displayName,
    avatarUrl: getPhotoUrl(canonicalRecord.avatar_url),
    city: canonicalRecord.cities?.name || null,
    nationality: canonicalRecord.nationality,
    nationalityCode: normaliseNationalityCode(canonicalRecord.nationality),
    yearsDancing,
    dancingStartDate: null,
    favoriteStyles: normalizeStringArray(canonicalRecord.favorite_styles),
    partnerRole: canonicalRecord.dance_role,
    lookingForPartner: Boolean(canonicalRecord.looking_for_partner),
    achievements: normalizeStringArray(canonicalRecord.achievements),
    achievementsDated: dated,
    // Use the dated list only when it is in step with the legacy list (admin save
    // writes legacy only and leaves dated stale). Legacy empty = dated is the source.
    achievementLines:
      dated.length && datedMatchesLegacy(dated, normalizeStringArray(canonicalRecord.achievements))
        ? dated.map(achievementLine)
        : normalizeStringArray(canonicalRecord.achievements),
    favoriteSongs: normalizeStringArray(canonicalRecord.favorite_songs),
    partnerSearchRole: canonicalRecord.partner_search_role ?? null,
    partnerSearchLevel: normalizeStringArray(canonicalRecord.partner_search_level),
    partnerYearsMin: toNumberOrNull((canonicalRecord as Record<string, unknown>).partner_years_min),
    partnerYearsMax: toNumberOrNull((canonicalRecord as Record<string, unknown>).partner_years_max),
    partnerPracticeGoals: normalizeStringArray(canonicalRecord.partner_practice_goals),
    partnerDetailsText,
    isVerified: false,
    goals: [],
    connectLinks: {
      instagram: normalizeUrl(canonicalRecord.instagram, "instagram"),
      facebook: normalizeUrl(canonicalRecord.facebook, "facebook"),
      website: normalizeUrl(canonicalRecord.website, "website"),
      email: (canonicalRecord as any).email || null,
    },
  };
};
