// Cloudflare Workers only (workers/app.ts). Runs vercel.json's `redirects` and
// `headers` rules inside the Worker, READ FROM vercel.json ITSELF (no copied
// list). Matching uses path-to-regexp 6.1.0, the same library + version Vercel
// uses for `source`, with its default options (non-strict trailing slash,
// case-insensitive), so a rule that matches on Vercel matches here.
import { pathToRegexp, type Key } from "path-to-regexp";
import vercel from "../vercel.json";

type VercelRedirect = { source: string; destination: string; permanent?: boolean; statusCode?: number };
type VercelHeaderRule = { source: string; headers: { key: string; value: string }[] };

type Compiled<T> = T & { re: RegExp; keys: Key[] };

function compile<T extends { source: string }>(rules: T[]): Compiled<T>[] {
  return rules.map((r) => {
    const keys: Key[] = [];
    const re = pathToRegexp(r.source, keys);
    return { ...r, re, keys };
  });
}

const REDIRECTS = compile((vercel.redirects ?? []) as VercelRedirect[]);
const HEADER_RULES = compile((vercel.headers ?? []) as VercelHeaderRule[]);

export const redirectRuleCount = REDIRECTS.length;
export const headerRuleCount = HEADER_RULES.length;

/** Every vercel.json redirect, as read at build time (for the table-driven check). */
export const redirectRules: readonly VercelRedirect[] = REDIRECTS.map(({ source, destination, permanent, statusCode }) => ({
  source,
  destination,
  permanent,
  statusCode,
}));

function params(rule: Compiled<unknown>, m: RegExpExecArray): Record<string, string> {
  const out: Record<string, string> = {};
  rule.keys.forEach((k, i) => {
    if (m[i + 1] !== undefined) out[String(k.name)] = m[i + 1];
  });
  return out;
}

/** First matching redirect -> { status, location } (Vercel: first match wins,
 *  the incoming query string is carried onto the destination). */
export function matchRedirect(pathname: string, search: string): { status: number; location: string } | null {
  for (const r of REDIRECTS) {
    const m = r.re.exec(pathname);
    if (!m) continue;
    const p = params(r, m);
    let dest = r.destination.replace(/:([A-Za-z0-9_]+)\*?/g, (whole, name: string) => (name in p ? p[name] : whole));
    if (search && search !== "?") {
      const hashAt = dest.indexOf("#");
      const [base, hash] = hashAt >= 0 ? [dest.slice(0, hashAt), dest.slice(hashAt)] : [dest, ""];
      dest = base + (base.includes("?") ? "&" + search.slice(1) : search) + hash;
    }
    const status = r.statusCode ?? (r.permanent === false ? 307 : 308);
    return { status, location: dest };
  }
  return null;
}

/** Applies every matching vercel.json header rule, in file order (later wins).
 *  An empty value deletes the header (vercel.json clears X-Frame-Options for
 *  the embed route that way). `Cache-Tag` is MERGED with tags the app already
 *  set, because the app's Vercel-Cache-Tag becomes Cache-Tag on Workers. */
export function applyHeaderRules(pathname: string, headers: Headers): void {
  for (const r of HEADER_RULES) {
    if (!r.re.test(pathname)) continue;
    for (const { key, value } of r.headers) {
      if (key.toLowerCase() === "cache-tag") {
        const have = (headers.get("cache-tag") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
        for (const t of value.split(",").map((s) => s.trim()).filter(Boolean)) if (!have.includes(t)) have.push(t);
        headers.set("cache-tag", have.join(","));
      } else if (value === "") headers.delete(key);
      else headers.set(key, value);
    }
  }
}

/** The vercel.json header rule for /assets/*, as a Cloudflare `_headers` file
 *  (static assets are served before the Worker runs, so the Worker cannot add it). */
export function assetsHeadersFile(): string {
  const lines: string[] = [];
  for (const r of HEADER_RULES) {
    if (r.source !== "/assets/(.*)") continue;
    lines.push("/assets/*");
    for (const h of r.headers) lines.push(`  ${h.key}: ${h.value}`);
  }
  return lines.join("\n") + "\n";
}
