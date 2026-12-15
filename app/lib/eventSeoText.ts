// Pure SEO text builders for the event page (title + description tag).
// No React, Supabase or DOM imports: plain strings in, strings out.
// SERVER ONLY: called from the /event loader. Never call from client code --
// nameHolds uses a regex lookbehind, a SyntaxError on Safari < 16.4.

const BRAND = "Bachata Calendar";
const MAX_TITLE = 60;
const DESC_MAX = 155;
const DESC_CUT = 152;

const clean = (v: string | null | undefined): string =>
  (v ?? "").replace(/\s+/g, " ").trim();

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True when `place` appears in `name` as a whole word (any letter case). */
function nameHolds(name: string, place: string): boolean {
  if (!place) return false;
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(place)}(?![\\p{L}\\p{N}])`,
    "iu",
  );
  return re.test(name);
}

export function buildEventSeoTitle(input: {
  name?: string | null;
  type?: string | null;
  area?: string | null;
  city?: string | null;
  country?: string | null;
  countryCode?: string | null;
}): string {
  const name = clean(input.name);
  if (!name) return "";
  const area = clean(input.area);
  const city = clean(input.city);
  const country = clean(input.country);
  const code = clean(input.countryCode);

  let bits: string[];
  if (input.type === "festival") {
    const showCountry = !!code && code.toUpperCase() !== "GB" && !!country;
    bits = [city, showCountry ? country : ""].filter(
      (b) => b && !nameHolds(name, b),
    );
  } else {
    const keepArea =
      !!area && area.toLowerCase() !== city.toLowerCase() && !nameHolds(name, area);
    const keepCity = !!city && (keepArea || !nameHolds(name, city));
    bits = [keepArea ? area : "", keepCity ? city : ""].filter(Boolean);
  }
  const place = bits.join(", ");
  const full = [name, place, BRAND].filter(Boolean).join(" | ");
  if (full.length <= MAX_TITLE) return full;
  return [name, place].filter(Boolean).join(" | ");
}

export function cleanSeoDescription(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return "";
  let s = raw.normalize("NFKC");
  s = s.replace(/https?:\/\/\S+/gi, " ").replace(/\bwww\.\S+/gi, " ");
  s = s.replace(/^[ \t]*(?:#+[ \t]*|[-*\u2022\u25CF\u25AA][ \t]+|>[ \t]*)/gm, "");
  s = s.replace(/[*`~>]|__/g, " ");
  s = s.replace(/\p{Extended_Pictographic}/gu, " ");
  s = s.replace(/[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]|\u200D|\uFE0F|\u20E3/gu, "");
  s = s.replace(/\s+/g, " ").trim().replace(/\s+([,.!?:;])/g, "$1");
  if (s.length <= DESC_MAX) return s;
  let cut = s.slice(0, DESC_CUT);
  const sp = cut.lastIndexOf(" ");
  if (sp > 0) cut = cut.slice(0, sp);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  cut = cut.replace(/[\s,;:.\-\u2013\u2014]+$/u, "");
  return `${cut}...`;
}

export function buildEventFallbackDescription(input: {
  name?: string | null;
  venue?: string | null;
  area?: string | null;
  city?: string | null;
}): string {
  const name = clean(input.name);
  if (!name) return "";
  const venue = clean(input.venue);
  const rest = [clean(input.area), clean(input.city)].filter(Boolean);
  const head = venue ? `${name} at ${venue}` : name;
  const where = [head, ...rest].join(", ");
  return `${where}. Dates, line-up and tickets on ${BRAND}.`;
}

/** What the loader ships for <title> and <meta name="description">. */
export function buildEventSeoHead(input: {
  name?: string | null;
  type?: string | null;
  description?: string | null;
  venue?: string | null;
  area?: string | null;
  city?: string | null;
  country?: string | null;
  countryCode?: string | null;
}): { seoTitle: string; seoDescription: string } {
  const seoTitle = buildEventSeoTitle(input);
  const seoDescription =
    cleanSeoDescription(input.description) ||
    cleanSeoDescription(buildEventFallbackDescription(input));
  return { seoTitle, seoDescription };
}
