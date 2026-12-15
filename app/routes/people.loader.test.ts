import { beforeEach, describe, expect, it, vi } from "vitest";

const snapshot = vi.hoisted(() => vi.fn());
const tagged = vi.hoisted(() => vi.fn((d: unknown, t: unknown, opts?: unknown) => ({ d, t, opts })));
const notFound = vi.hoisted(() => vi.fn(() => { throw new Error("404"); }));

vi.mock("@/App", () => ({ createServerQueryClient: () => ({}) }));
vi.mock("@tanstack/react-query", () => ({ dehydrate: () => ({}), HydrationBoundary: () => null }));
vi.mock("@/modules/person-page/hub/PersonHub", () => ({ default: () => null }));
vi.mock("@/modules/person-page/reads", () => ({ loadPersonSnapshot: snapshot }));
vi.mock("@/modules/dancer-app/public-page/loadPublicPage", () => ({
  DEGRADED_EDGE_TTL_SECONDS: 60,
}));
vi.mock("../lib/ssrLoaderTimeout", () => ({ withSsrLoaderTimeout: (_n: string, f: unknown) => f }));
vi.mock("../detailLoader", () => ({
  resolveEntityInLoader: async () => ({ id: "p1", slug: "ana-g" }),
  throwDetailNotFound: notFound,
  cacheHeaders: () => ({}),
  taggedData: tagged,
  redirectUuidToSlug: vi.fn(),
  normalizeOgImage: () => "og",
}));

import { loader } from "./people";

const run = () =>
  (loader as unknown as (a: unknown) => Promise<{ d: Record<string, unknown>; t: string; opts: unknown }>)({
    params: { id: "ana-g" },
    request: new Request("https://x.test/people/ana-g"),
  });
const person = { id: "p1", name: "Ana", avatarUrl: null, djPhoto: null, roles: ["dancer"] };

beforeEach(() => {
  snapshot.mockReset(); tagged.mockClear(); notFound.mockClear();
  snapshot.mockResolvedValue(person);
});

describe("/people/:id loader", () => {
  it("no public roles -> 404, not a page", async () => {
    snapshot.mockResolvedValue({ ...person, roles: [] });
    await expect(run()).rejects.toThrow("404");
  });
});

// S7c: this page serves the DJ / Teaching tabs, so it is stamped like /dancers/:id (a DJ or teacher
// write purges it), and a partial snapshot (a role read failed) is cached briefly. Real stampDancer.
describe("/people/:id loader: S7c tags and edge TTL", () => {
  const ROLE_TAG = "dancer-p1,dj-p1,teacher-p1,dancers";
  const BOUND = { edgeTtlBoundSeconds: 60 };
  const ROWS = [
    { partial: false, opts: undefined },
    { partial: true, opts: BOUND },
  ];
  it.each(ROWS)("partial $partial", async (r) => {
    snapshot.mockResolvedValue(r.partial ? { ...person, partial: true } : person);
    const out = await run();
    expect(out.t).toBe(ROLE_TAG);
    expect(out.opts).toEqual(r.opts);
  });
});
