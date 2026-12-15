/**
 * City-home 2: LONDON_301. With LONDON_301 AND HOME_ON_ROOT on, the bare
 * /city/london-gb on www / apex / *.vercel.app is a 301 to "/" (query kept).
 * "/" serves the home page while EITHER switch is on (homeServedOnRoot), so a
 * cached 301 can never meet a 307 back: no loop in any switch combination.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/eventRpcs", () => ({
  getCalendarEvents: async () => [],
  getMapEvents: async () => [],
}));
vi.mock("@/lib/cityValidity", () => ({ isRealCitySlug: async () => true }));

type Res = { status: number; location?: string };
const WWW = "www.bachatacalendar.co.uk";

async function serve(pathAndQuery: string, host = WWW): Promise<Res> {
  const url = `https://${host}${pathAndQuery}`;
  const request = new Request(url, { headers: { host } });
  const path = new URL(url).pathname;
  try {
    if (path === "/") {
      const { loader } = await import("./index");
      await (loader as (a: { request: Request }) => Promise<unknown>)({ request });
    } else {
      const m = /^\/city\/([^/]+)/i.exec(path);
      const { loader } = await import("./home");
      await (loader as (a: unknown) => Promise<unknown>)({ request, params: { slug: m?.[1] ?? "" } });
    }
    return { status: 200 };
  } catch (e) {
    if (e instanceof Response) return { status: e.status, location: e.headers.get("location") ?? undefined };
    throw e;
  }
}

const set = (home: boolean, l301: boolean) => {
  if (home) process.env.HOME_ON_ROOT = "true";
  else delete process.env.HOME_ON_ROOT;
  if (l301) process.env.LONDON_301 = "true";
  else delete process.env.LONDON_301;
};

describe("LONDON_301 switch matrix", () => {
  beforeEach(() => set(false, false));
  afterEach(() => set(false, false));

  it("both off: /city/london-gb 200, '/' 307 -> /city/london-gb (old behaviour)", async () => {
    expect(await serve("/city/london-gb")).toEqual({ status: 200 });
    expect(await serve("/")).toEqual({ status: 307, location: "/city/london-gb" });
  });

  it("HOME_ON_ROOT on, LONDON_301 off (live today): both 200", async () => {
    set(true, false);
    expect(await serve("/city/london-gb")).toEqual({ status: 200 });
    expect(await serve("/")).toEqual({ status: 200 });
  });

  it.each([
    ["/city/london-gb", "/"],
    ["/city/london-gb?utm_source=x&occurrenceId=1", "/?utm_source=x&occurrenceId=1"],
    ["/City/London-GB/", "/"],
    ["/city/london-gb/", "/"],
  ])("both on: %s -> 301 %s", async (from, to) => {
    set(true, true);
    expect(await serve(from)).toEqual({ status: 301, location: to });
  });

  it("both on: the 301 reloads the document (redirectDocument) and carries no cache tag", async () => {
    set(true, true);
    const { loader } = await import("./home");
    const request = new Request("https://www.bachatacalendar.co.uk/city/london-gb?utm_source=x");
    let thrown: unknown;
    try {
      await (loader as (a: unknown) => Promise<unknown>)({ request, params: { slug: "london-gb" } });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(Response);
    const res = thrown as Response;
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/?utm_source=x");
    expect(res.headers.get("X-Remix-Reload-Document")).toBe("true");
    expect(res.headers.get("Vercel-Cache-Tag")).toBeNull();
  });

  it.each(["/city/london-gb/parties", "/city/london-gb/map", "/city/bristol-gb", "/city/london-gbx"])(
    "both on: %s untouched (no redirect)",
    async (p) => {
      set(true, true);
      // Sub-pages are other routes in the app; here they only prove the home
      // loader's 301 does not fire for them.
      expect((await serve(p)).status).toBe(200);
    },
  );

  it("both on: an event host is untouched", async () => {
    set(true, true);
    expect(await serve("/city/london-gb", "lounge.bachatacalendar.co.uk")).toEqual({ status: 200 });
  });

  it("both on: apex and *.vercel.app also 301", async () => {
    set(true, true);
    for (const h of ["bachatacalendar.co.uk", "x.vercel.app"]) {
      expect(await serve("/city/london-gb", h)).toEqual({ status: 301, location: "/" });
    }
  });

  it("both on: '/' (home loader via index, slug london-gb) does not redirect", async () => {
    set(true, true);
    expect(await serve("/")).toEqual({ status: 200 });
    expect(await serve("/?utm_source=x")).toEqual({ status: 200 });
  });

  it("LONDON_301 on, HOME_ON_ROOT off (rollback): no 301, and '/' renders home, never 307", async () => {
    set(false, true);
    expect(await serve("/city/london-gb")).toEqual({ status: 200 });
    expect(await serve("/")).toEqual({ status: 200 });
  });

  it.each([
    [false, false, "/city/london-gb"],
    [true, false, "/city/london-gb"],
    [true, true, "/"],
    [false, true, "/city/london-gb"],
  ] as const)("loop check HOME_ON_ROOT=%s LONDON_301=%s: every start ends 200 within 2 hops", async (h, l, bothOffEnd) => {
    set(h, l);
    for (const start of ["/", "/city/london-gb"]) {
      let at = start;
      const seen = new Set<string>();
      let hops = 0;
      for (;;) {
        expect(seen.has(at)).toBe(false);
        seen.add(at);
        const r = await serve(at);
        if (r.status === 200) break;
        at = r.location!;
        hops += 1;
        expect(hops).toBeLessThanOrEqual(2);
      }
      if (!h && !l) expect(at).toBe(bothOffEnd);
      if (h && l) expect(at).toBe("/");
    }
  });
});
