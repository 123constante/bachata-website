// One rule for the sitemap AND the page, so they never disagree (a sitemap URL
// that renders noindex is reported by Google as "Submitted URL marked noindex").
//
// Prod 2026-12-03: of 190 active dancer profiles, 64 have no photo, and all 64
// also have no bio or description, so "no photo" equals the agreed rule "no
// photo and no bio". Bio is not in DANCER_PUBLIC_COLS and adding it would put a
// column in the cached page; revisit if a profile ever has a bio but no photo.
export function isThinDancerProfile(row: { avatar_url?: string | null }): boolean {
  return !row.avatar_url || row.avatar_url.trim() === "";
}
