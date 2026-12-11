import { describe, it, expect, vi, afterEach } from "vitest";

afterEach(() => vi.unstubAllEnvs());
import { readFileSync } from "node:fs";
import { join } from "node:path";
import routes from "./routes";
import { routeStampCalls } from "./routeStampCalls";
import {
  REVALIDATABLE_ENTITY_TYPES,
  ALL_ROUTE_STAMPS,
  STAMP_PLACEHOLDER_ID,
  purgeTagsFor,
  SEO_LANDING,
  FESTIVALS_LIST,
  type EntityType,
} from "./cacheTags";
import {
  CF_URL_RULES,
  CF_MAX_URLS_PER_CALL,
  SEO_LANDING_PATHS,
  planCloudflarePurge,
  runCloudflarePurge,
  tagKindOf,
  type CfPurgeResolver,
  type CfPurgeDeps,
} from "./cloudflarePurge";

// The Cloudflare half of the invalidation contract. Every tag a route stamps or
// a write purges must name its public URLs here (or say why not), and those
// URLs must be real routes -- otherwise a content write purges Vercel and
// Cloudflare keeps serving the old page for ~5 minutes.

const ID = STAMP_PLACEHOLDER_ID;
const EV = "11111111-2222-4333-8444-555555555555";
const FEST = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const DANCER = "99999999-8888-4777-8666-555555555555";
const VENUE = "12121212-3434-4565-8787-909090909090";
const O = "https://www.bachatacalendar.co.uk";
const H = "www.bachatacalendar.co.uk";
const ROOT = [`${O}/`, `${O}/_root.data`, `${O}/_root.data?_routes=routes/index`, "https://www.bachatacalendar.co.uk/_root.data?_routes=routes%2Findex"];
const ZONE = "7f75e3fa3ea1ca8429ecdcac2468bf6d";

const SLUGS: Record<string, string> = {
  [EV]: "bachateame-saturdays",
  [FEST]: "summer-fest",
  [DANCER]: "jane-doe",
  [VENUE]: "temple-pier",
};

function resolver(over: Partial<CfPurgeResolver> = {}): CfPurgeResolver {
  return {
    slugFor: async (_t, id) => SLUGS[id] ?? null,
    activeCitySlugs: async () => ["london-gb"],
    ...over,
  };
}

const page = (p: string) => [`${O}${p}`, `${O}${p}.data`];
// One person page under a base path: uuid + slug URL, each with its .data twin.
const person = (base: string) => [...page(`${base}/${DANCER}`), ...page(`${base}/jane-doe`)];

// ── Conformance ─────────────────────────────────────────────────────────────
const stampedKinds = new Set(ALL_ROUTE_STAMPS.flatMap((s) => s.split(",")));
const purgedKinds = new Set(
  REVALIDATABLE_ENTITY_TYPES.flatMap((t) => [
    ...purgeTagsFor(t as EntityType, ID),
    ...purgeTagsFor(t as EntityType, ID, "SLUG"),
    ...purgeTagsFor(t as EntityType, ID, "london-gb").map((k) => (k === "city-london-gb" ? "city-SLUG" : k)),
  ]),
);
const routePaths = (routes as { path?: string; file: string }[]).map((r) => ({ path: `/${r.path ?? ""}`, file: r.file }));

describe("Cloudflare URL mapping conformance", () => {
  it("has a rule for every stamped and every purged tag kind", () => {
    const missing = [...new Set([...stampedKinds, ...purgedKinds])].filter((k) => !(k in CF_URL_RULES));
    expect(missing, `tag kinds with no Cloudflare URL rule: ${missing.join(", ")}`).toEqual([]);
  });

  it("maps every tag a write purges to URLs (no purged tag is a documented no-URL)", () => {
    const noUrl = [...purgedKinds].filter((k) => CF_URL_RULES[k]?.kind === "none");
    expect(noUrl).toEqual([]);
  });

  it("gives every no-URL rule a reason", () => {
    for (const [k, r] of Object.entries(CF_URL_RULES)) {
      if (r.kind === "none") expect(r.reason.length, k).toBeGreaterThan(20);
    }
  });

  it("points every entity/city rule at a real :param route", () => {
    for (const [k, r] of Object.entries(CF_URL_RULES)) {
      const bases = r.kind === "entity" ? r.basePaths : r.kind === "city" || r.kind === "active-cities" ? ["/city"] : [];
      for (const base of bases) {
        expect(routePaths.some((p) => p.path === `${base}/:id` || p.path === `${base}/:slug`), `${k} -> ${base}/:param`).toBe(true);
      }
    }
  });

  // S7c: every (entity tag kind x page) pair a route REALLY stamps, read from the route modules. A
  // stamp call with a second argument (a flag: stampDancer(id, flags.personWorlds)) is run with it
  // ON, so the pairs a flag flip adds are covered before the flip. A page that carries a tag must be
  // purged from Cloudflare when that tag is, or Cloudflare keeps the old page after Vercel's purge.
  const stampedPages = routeStampCalls().flatMap(({ path, file, stamp, flagged }) => {
    const m = /^(\/[^/:]+)\/:(id|slug)$/.exec(path);
    if (!m) return [];
    return stamp(ID, flagged)
      .split(",")
      .filter((kind) => CF_URL_RULES[kind]?.kind === "entity")
      .map((kind) => ({ kind, base: m[1], file }));
  });

  it("finds the role-tag pages (the route scan cannot silently match nothing)", () => {
    const pairs = stampedPages.map((p) => `${p.kind} ${p.base}`);
    for (const kind of [`dancer-${ID}`, `dj-${ID}`, `teacher-${ID}`]) {
      for (const base of ["/dancers", "/people"]) expect(pairs).toContain(`${kind} ${base}`);
    }
    expect(pairs).toContain(`dj-${ID} /djs`);
    expect(pairs).toContain(`teacher-${ID} /teachers`);
  });

  // Reviewed pairs Cloudflare does not purge by this tag, with the reason. Not S7c's to change.
  const NOT_PURGED_HERE: Record<string, string> = {
    [`event-${ID} /festival`]:
      "every festival write sends festival-<id> too (purgeTagsFor), which purges /festival; pre-existing",
  };

  it.each(stampedPages)("$kind stamped on $base/:id ($file): Cloudflare purges $base too", ({ kind, base }) => {
    if (NOT_PURGED_HERE[`${kind} ${base}`]) return;
    const rule = CF_URL_RULES[kind];
    expect(rule.kind === "entity" ? rule.basePaths : []).toContain(base);
  });

  // The static page sets are re-derived from the route modules that call the
  // stamp helper, so adding a 10th SEO landing page without listing it fails.
  it.each([
    [SEO_LANDING, "stampSeoLanding("],
    [FESTIVALS_LIST, "stampFestivalsList("],
  ])("static rule %s lists exactly the routes that stamp it", (tag, helper) => {
    const rule = CF_URL_RULES[tag];
    expect(rule.kind).toBe("static");
    const stampers = routePaths
      .filter((r) => readFileSync(join(__dirname, r.file), "utf8").includes(helper))
      .map((r) => r.path)
      .sort();
    expect([...(rule.kind === "static" ? rule.paths : [])].sort()).toEqual(stampers);
  });

  it("keeps SEO_LANDING_PATHS at the 12 landing pages that stamp seo-landing", () => {
    expect(SEO_LANDING_PATHS).toHaveLength(12);
  });
});

describe("tagKindOf", () => {
  it.each([
    [`event-${EV}`, `event-${ID}`, EV],
    [`festival-${FEST}`, `festival-${ID}`, FEST],
    ["festivals-list", "festivals-list", null],
    ["festivals", "festivals", null],
    ["city-london-gb", "city-SLUG", "london-gb"],
    ["home-feed", "home-feed", null],
  ])("%s -> %s", (tag, kind, param) => {
    expect(tagKindOf(tag)).toEqual({ kind, param });
  });

  it("returns null for an unknown tag", () => {
    expect(tagKindOf("mystery-tag")).toBeNull();
  });
});

// ── URL mapping per entity type ─────────────────────────────────────────────
describe("planCloudflarePurge", () => {
  const SEO = SEO_LANDING_PATHS.flatMap(page);
  it.each([
    {
      name: "cancelled event (no city: today's emit sends none)",
      tags: purgeTagsFor("event", EV),
      urls: [...page(`/event/${EV}`), ...page("/event/bachateame-saturdays"), ...page("/city/london-gb"), ...ROOT, ...SEO],
      warm: [`${O}/event/bachateame-saturdays`, `${O}/event/bachateame-saturdays.data`, `${O}/city/london-gb`, `${O}/`],
    },
    {
      name: "event in a non-SEO city",
      tags: purgeTagsFor("event", EV, "berlin-de"),
      urls: [...page(`/event/${EV}`), ...page("/event/bachateame-saturdays"), ...page("/city/berlin-de")],
      warm: [`${O}/event/bachateame-saturdays`, `${O}/event/bachateame-saturdays.data`, `${O}/city/berlin-de`],
    },
    {
      name: "festival in London",
      tags: purgeTagsFor("festival", FEST, "london-gb"),
      urls: [
        ...page(`/festival/${FEST}`), ...page("/festival/summer-fest"),
        ...page(`/event/${FEST}`), ...page("/event/summer-fest"),
        ...page("/festivals"), ...page("/city/london-gb"), ...ROOT, ...SEO,
      ],
      warm: [`${O}/festival/summer-fest`, `${O}/event/summer-fest`, `${O}/event/summer-fest.data`, `${O}/festivals`, `${O}/city/london-gb`, `${O}/`],
    },
    {
      name: "city tag only",
      tags: ["city-london-gb"],
      urls: [...page("/city/london-gb"), ...ROOT],
      warm: [`${O}/city/london-gb`, `${O}/`],
    },
    {
      name: "home feed (all active cities)",
      tags: ["home-feed"],
      urls: [...page("/city/london-gb"), ...ROOT],
      warm: [`${O}/city/london-gb`, `${O}/`],
    },
    {
      name: "dancer (the person page /people carries the tag too)",
      tags: purgeTagsFor("dancer", DANCER),
      urls: [...person("/dancers"), ...person("/people")],
      warm: [`${O}/dancers/jane-doe`, `${O}/people/jane-doe`],
    },
    {
      name: "dj write: its own page, and /dancers + /people that serve the DJ tab (S7c)",
      tags: purgeTagsFor("dj", DANCER),
      urls: [...person("/djs"), ...person("/dancers"), ...person("/people")],
      warm: [`${O}/djs/jane-doe`, `${O}/dancers/jane-doe`, `${O}/people/jane-doe`],
    },
    {
      name: "teacher write: its own page, and /dancers + /people that serve the Teaching tab (S7c)",
      tags: purgeTagsFor("teacher", DANCER),
      urls: [...person("/teachers"), ...person("/dancers"), ...person("/people")],
      warm: [`${O}/teachers/jane-doe`, `${O}/dancers/jane-doe`, `${O}/people/jane-doe`],
    },
    {
      name: "all three roles in one write (dj / teacher / dancer share dancer_profiles slugs)",
      tags: [...purgeTagsFor("dancer", DANCER), ...purgeTagsFor("dj", DANCER), ...purgeTagsFor("teacher", DANCER)],
      urls: [...person("/dancers"), ...person("/djs"), ...person("/teachers"), ...person("/people")],
      warm: ["/dancers", "/djs", "/teachers", "/people"].map((b) => `${O}${b}/jane-doe`),
    },
    {
      name: "venue",
      tags: purgeTagsFor("venue", VENUE),
      urls: [...page(`/venue-entity/${VENUE}`), ...page("/venue-entity/temple-pier")],
      warm: [`${O}/venue-entity/temple-pier`],
    },
    {
      name: "hidden/archived event (resolver returns no slug): uuid URL only",
      tags: [`event-${"00000000-0000-4000-8000-000000000000"}`],
      urls: page("/event/00000000-0000-4000-8000-000000000000"),
      warm: [`${O}/event/00000000-0000-4000-8000-000000000000`, `${O}/event/00000000-0000-4000-8000-000000000000.data`],
    },
    {
      name: "unknown tag and collection tag: no URLs",
      tags: ["mystery-tag", "events"],
      urls: [],
      warm: [],
    },
  ])("$name", async ({ tags, urls, warm }) => {
    vi.stubEnv("HOME_ON_ROOT", "true");
    const plan = await planCloudflarePurge(tags, resolver(), { log: () => {} });
    expect(plan.urls.sort()).toEqual([...urls].sort());
    expect(plan.warm.sort()).toEqual([...warm].sort());
    expect(plan.prefixes.sort()).toEqual(
      [
        ...urls.filter((u) => !u.endsWith(".data") && !ROOT.includes(u)).map((u) => u.replace("https://", "")),
        ...(urls.includes(`${O}/`) ? [`${H}/_root.data`] : []),
      ].sort(),
    );
  });

  it(`a person with all three roles fits one Cloudflare call per pass (<= ${CF_MAX_URLS_PER_CALL} URLs)`, async () => {
    const tags = [...purgeTagsFor("dancer", DANCER), ...purgeTagsFor("dj", DANCER), ...purgeTagsFor("teacher", DANCER)];
    const plan = await planCloudflarePurge(tags, resolver(), { log: () => {} });
    // 4 base paths x (uuid + slug) x (page + .data) = 16.
    expect(plan.urls).toHaveLength(16);
    expect(plan.urls.length).toBeLessThanOrEqual(CF_MAX_URLS_PER_CALL);
  });

  it("logs and skips an unknown tag", async () => {
    const log = vi.fn();
    const plan = await planCloudflarePurge(["mystery-tag"], resolver(), { log });
    expect(plan.skipped).toEqual([{ tag: "mystery-tag", reason: "unknown tag" }]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('no Cloudflare URL mapping for tag "mystery-tag"'));
  });

  it("uses a sender-supplied slug hint (archived event the resolver hides)", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const plan = await planCloudflarePurge([`event-${id}`], resolver(), { slugHints: { [id]: "old-party" }, log: () => {} });
    expect(plan.urls).toContain(`${O}/event/old-party`);
  });

  it("degrades to the uuid URL when the slug lookup throws", async () => {
    const log = vi.fn();
    const plan = await planCloudflarePurge([`event-${EV}`], resolver({ slugFor: async () => { throw new Error("db down"); } }), { log });
    expect(plan.urls).toEqual(page(`/event/${EV}`));
    expect(log).toHaveBeenCalledWith(expect.stringContaining("slug lookup failed"));
  });

  it("falls back to london-gb when the active-city lookup fails", async () => {
    const plan = await planCloudflarePurge(["home-feed"], resolver({ activeCitySlugs: async () => { throw new Error("x"); } }), { log: () => {} });
    expect(plan.urls).toEqual([...page("/city/london-gb"), ...ROOT]);
  });

  it("London purges the root URLs exactly and NEVER a bare-host prefix (it would match every www URL)", async () => {
    const plan = await planCloudflarePurge(["city-london-gb"], resolver(), { log: () => {} });
    expect(plan.urls).toEqual(expect.arrayContaining(ROOT));
    expect(plan.prefixes).not.toContain(`${H}/`);
    expect(plan.prefixes).not.toContain(H);
    expect(plan.prefixes).toContain(`${H}/_root.data`);
    expect(plan.prefixes.sort()).toEqual([`${H}/_root.data`, `${H}/city/london-gb`]);
  });

  it("warms / only with HOME_ON_ROOT on; the exact / URL is purged either way", async () => {
    vi.stubEnv("HOME_ON_ROOT", "true");
    const on = await planCloudflarePurge(["city-london-gb"], resolver(), { log: () => {} });
    expect(on.warm).toContain(`${O}/`);
    vi.stubEnv("HOME_ON_ROOT", "false");
    const off = await planCloudflarePurge(["city-london-gb"], resolver(), { log: () => {} });
    expect(off.warm).not.toContain(`${O}/`);
    expect(off.urls).toContain(`${O}/`);
  });

  it("other cities never add the root", async () => {
    const plan = await planCloudflarePurge(["city-berlin-de"], resolver(), { log: () => {} });
    expect(plan.urls).not.toContain(`${O}/`);
    expect(plan.urls).not.toContain(`${O}/_root.data`);
    expect(plan.warm).toEqual([`${O}/city/berlin-de`]);
  });

  it("refuses ids and slugs that are not uuid/slug shaped (no URL injection from explicit tags)", async () => {
    const plan = await planCloudflarePurge(["event-../../admin", "city-a/b?c"], resolver(), { log: () => {} });
    expect(plan.urls).toEqual([]);
  });
});

// ── The run: env, chunking, failures ────────────────────────────────────────
type Call = { url: string; body?: Record<string, unknown> };
function harness(respond: (c: Call, n: number) => Response | Promise<Response>, env = { token: "tok", zoneId: ZONE }) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const c: Call = { url: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    return respond(c, calls.length);
  });
  const log = vi.fn();
  const deps: CfPurgeDeps = {
    env,
    fetch: fetchMock as unknown as typeof fetch,
    getResolver: async () => resolver(),
    sleep: async () => {},
    log,
  };
  return { calls, deps, log, fetchMock };
}
const ok = () => new Response(JSON.stringify({ success: true }), { status: 200 });
const apiCalls = (calls: Call[]) => calls.filter((c) => c.url.includes("/purge_cache"));

describe("runCloudflarePurge", () => {
  it.each([
    [{ token: undefined, zoneId: ZONE }, "not set"],
    [{ token: "tok", zoneId: undefined }, "not set"],
    [{ token: "tok", zoneId: "not-a-zone" }, "32-hex"],
    [{ token: "tok", zoneId: ZONE, vercelEnv: "preview" }, "not production"],
  ])("is a logged no-op without usable env (%o)", async (env, why) => {
    const h = harness(ok, env as never);
    const r = await runCloudflarePurge(purgeTagsFor("event", EV), h.deps);
    expect(r.status).toBe("skipped");
    expect(h.fetchMock).not.toHaveBeenCalled();
    expect(h.log).toHaveBeenCalledWith(expect.stringContaining(why));
  });

  it("purges twice (around the warm) and prefixes once, with the token only in the header", async () => {
    const h = harness(ok);
    const r = await runCloudflarePurge(purgeTagsFor("event", EV, "berlin-de"), h.deps);
    expect(r).toMatchObject({ status: "done", apiFailures: 0 });
    const purge = apiCalls(h.calls);
    expect(purge.map((c) => Object.keys(c.body ?? {})[0])).toEqual(["files", "files", "prefixes"]);
    expect(purge[0].url).toBe(`https://api.cloudflare.com/client/v4/zones/${ZONE}/purge_cache`);
    const warmIdx = h.calls.findIndex((c) => !c.url.includes("/purge_cache"));
    expect(warmIdx).toBe(1); // after pass 1, before pass 2
    expect(h.calls[warmIdx].url).toMatch(/^https:\/\/www\.bachatacalendar\.co\.uk\//);
    expect(JSON.stringify(h.log.mock.calls)).not.toContain("tok");
  });

  it(`chunks more than ${CF_MAX_URLS_PER_CALL} URLs`, async () => {
    const h = harness(ok);
    // festival in London (4 entity pages + /festivals + city + root + 12 SEO) plus two
    // explicit extra cities = 21 pages = 42 URLs + 2 extra root data URLs
    const r = await runCloudflarePurge([...purgeTagsFor("festival", FEST, "london-gb"), "city-berlin-de", "city-paris-fr"], h.deps);
    expect(r.plan?.urls.length).toBe(44);
    const files = apiCalls(h.calls).filter((c) => c.body?.files).map((c) => (c.body!.files as string[]).length);
    expect(files).toEqual([30, 14, 30, 14]);
    expect(files.every((n) => n <= CF_MAX_URLS_PER_CALL)).toBe(true);
  });

  it("retries a 5xx once, then succeeds", async () => {
    let n = 0;
    const h = harness((c) => (c.url.includes("/purge_cache") && ++n === 1 ? new Response("boom", { status: 502 }) : ok()));
    const r = await runCloudflarePurge(["city-london-gb"], h.deps);
    expect(r.apiFailures).toBe(0);
    expect(apiCalls(h.calls)).toHaveLength(4); // 1 retried + pass 2 + prefixes
  });

  it.each([
    ["HTTP 403 (bad token scope)", () => new Response('{"success":false}', { status: 403 }), 3],
    ["HTTP 500 twice", () => new Response("down", { status: 500 }), 6],
    ["200 with success:false", () => new Response('{"success":false,"errors":[1]}', { status: 200 }), 3],
    ["network error", () => Promise.reject(new Error("ECONNRESET")), 6],
  ])("swallows a Cloudflare API failure: %s", async (_n, fail, expectedCalls) => {
    const h = harness((c) => (c.url.includes("/purge_cache") ? fail() : ok()));
    const r = await runCloudflarePurge(["city-london-gb"], h.deps);
    expect(r.status).toBe("done");
    expect(r.apiFailures).toBe(3);
    expect(apiCalls(h.calls)).toHaveLength(expectedCalls);
    expect(h.log).toHaveBeenCalledWith(expect.stringContaining("failed"));
  });

  it("is a no-op (no API call) when no tag maps to a URL", async () => {
    const h = harness(ok);
    const r = await runCloudflarePurge(["events", "mystery-tag"], h.deps);
    expect(r.status).toBe("noop");
    expect(h.fetchMock).not.toHaveBeenCalled();
  });
});
