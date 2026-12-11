// @vitest-environment jsdom
/**
 * City-home slice 1a: HOME_ON_ROOT. With the switch on, "/" on www / apex /
 * *.vercel.app answers with the London home page (the /city/:slug loader, slug
 * london-gb) instead of a 307; event and organiser sub-addresses are unchanged;
 * CityProvider's FIRST render on "/" already names london-gb (server HTML has
 * events, hydration matches). Switch off = the 307, covered here and in
 * app/lib/eventSubdomain.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { CityProvider, useCity } from "@/contexts/CityContext";
import { noteHomeOnRoot } from "@/lib/homeOnRoot";

const homeLoader = vi.fn(async (a: { params: { slug: string } }) => ({
  citySlug: a.params.slug,
  seoEventLinks: [],
  dehydratedState: { queries: [] },
}));
const homeHeaders = vi.fn(() => ({ from: "home" }));
const homeMeta = vi.fn((a: { params: { slug?: string } }) => [{ title: `home ${a.params.slug}` }]);
vi.mock("./home", () => ({
  default: () => null,
  loader: (a: { params: { slug: string } }) => homeLoader(a),
  headers: () => homeHeaders(),
  meta: (a: { params: { slug?: string } }) => homeMeta(a),
}));
vi.mock("./event", () => ({
  default: () => null,
  headers: () => ({ from: "event" }),
  loader: async (a: { params: { id: string } }) => ({ event: a.params.id }),
  meta: () => [{ title: "event" }],
}));
vi.mock("./organiser", () => ({
  default: () => null,
  loader: async (a: { params: { id: string } }) => ({ organiser: a.params.id }),
  meta: () => [{ title: "organiser" }],
}));
const eventRef = vi.fn();
const orgRef = vi.fn();
vi.mock("@/lib/seo/resolvePublicEventRef", () => ({ resolvePublicEventRef: (...a: unknown[]) => eventRef(...a) }));
vi.mock("@/lib/seo/resolvePublicOrganiserRef", () => ({ resolvePublicOrganiserRef: (...a: unknown[]) => orgRef(...a) }));
vi.mock("@/lib/cityValidity", () => ({ isRealCitySlug: async () => true }));

type Loader = (a: { request: Request }) => Promise<unknown>;
const call = async (host: string) => {
  const { loader } = await import("./index");
  try {
    return { data: (await (loader as Loader)({ request: new Request(`https://${host}/`, { headers: { host } }) })) as Record<string, unknown> };
  } catch (e) {
    return { thrown: e as Response };
  }
};
const WWW_HOSTS = ["www.bachatacalendar.co.uk", "bachatacalendar.co.uk", "x.vercel.app"];

describe("routes/index loader with HOME_ON_ROOT", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.HOME_ON_ROOT;
    delete process.env.EVENT_SUBDOMAIN_LINKS;
    delete process.env.ORGANISER_SUBDOMAIN_LINKS;
  });
  afterEach(() => {
    delete process.env.HOME_ON_ROOT;
    delete process.env.ORGANISER_SUBDOMAIN_LINKS;
  });

  it("off: '/' on www, apex and previews is still the 307 to /city/london-gb", async () => {
    for (const h of WWW_HOSTS) {
      const r = await call(h);
      expect(r.thrown?.status).toBe(307);
      expect(r.thrown?.headers.get("location")).toBe("/city/london-gb");
    }
    expect(homeLoader).not.toHaveBeenCalled();
  });

  it("off: the 307 keeps the query string", async () => {
    const { loader } = await import("./index");
    const host = "www.bachatacalendar.co.uk";
    try {
      await (loader as Loader)({ request: new Request(`https://${host}/?utm_source=x&a=1`, { headers: { host } }) });
      throw new Error("expected redirect");
    } catch (e) {
      const r = e as Response;
      expect(r.status).toBe(307);
      expect(r.headers.get("location")).toBe("/city/london-gb?utm_source=x&a=1");
    }
  });

  it("on: '/' on www, apex and previews is the home loader with slug london-gb, no redirect", async () => {
    process.env.HOME_ON_ROOT = "true";
    for (const h of WWW_HOSTS) {
      const r = await call(h);
      expect(r.thrown).toBeUndefined();
      expect(r.data?.citySlug).toBe("london-gb");
    }
    expect(homeLoader).toHaveBeenCalledTimes(3);
    expect(homeLoader.mock.calls[0][0].params).toEqual({ slug: "london-gb" });
  });

  it("on: an event sub-address '/' is still the event page", async () => {
    process.env.HOME_ON_ROOT = "true";
    const r = await call("lounge.bachatacalendar.co.uk");
    expect(r.data).toEqual({ event: "lounge" });
    expect(homeLoader).not.toHaveBeenCalled();
  });

  it("on: an organiser sub-address '/' is still the organiser page", async () => {
    process.env.HOME_ON_ROOT = "true";
    process.env.ORGANISER_SUBDOMAIN_LINKS = "true";
    eventRef.mockResolvedValue(null);
    orgRef.mockResolvedValue({ id: "o1", slug: "bpmdancestudios" });
    const r = await call("bpmdancestudios.bachatacalendar.co.uk");
    expect(r.data).toEqual({ organiser: "bpmdancestudios", organiserLabel: "bpmdancestudios" });
    expect(homeLoader).not.toHaveBeenCalled();
  });

  it("headers and meta pick home's versions for home data, event's otherwise", async () => {
    const { headers, meta } = await import("./index");
    expect(headers({ loaderHeaders: new Headers({ "Vercel-Cache-Tag": "home-feed,city-london-gb" }) })).toEqual({ from: "home" });
    expect(headers({ loaderHeaders: new Headers({ "X-Home-Degraded": "1" }) })).toEqual({ from: "home" });
    expect(headers({ loaderHeaders: new Headers({ "Vercel-Cache-Tag": "event-1,events" }) })).toEqual({ from: "event" });
    expect(meta({ data: { citySlug: "london-gb", seoEventLinks: [] } })).toEqual([{ title: "home london-gb" }]);
    expect(meta({ data: { event: "x" } })).toEqual([{ title: "event" }]);
    expect(meta({ data: { organiserLabel: "x" } })).toEqual([{ title: "organiser" }]);
  });
});

describe("routes/index clientLoader with HOME_ON_ROOT", () => {
  const SERVER = { from: "server" };
  afterEach(() => noteHomeOnRoot(false));
  it("on (root loader said so): '/' on www fetches the home page, no redirect", async () => {
    const { clientLoader } = await import("./index");
    noteHomeOnRoot(true);
    expect(await clientLoader({ request: new Request("https://www.bachatacalendar.co.uk/"), serverLoader: async () => SERVER })).toBe(SERVER);
  });
  it("off: '/' on www still redirects to the city page", async () => {
    const { clientLoader } = await import("./index");
    noteHomeOnRoot(false);
    let thrown: Response | undefined;
    try {
      await clientLoader({ request: new Request("https://www.bachatacalendar.co.uk/"), serverLoader: async () => SERVER });
    } catch (e) {
      thrown = e as Response;
    }
    expect(thrown?.headers.get("location")).toBe("/city/london-gb");
  });
});

describe("CityProvider first render on '/'", () => {
  const Probe = () => <p>{`city ${useCity().citySlug ?? "none"}`}</p>;
  const render = (path: string, homeOnRoot?: boolean) =>
    renderToString(
      <MemoryRouter initialEntries={[path]}>
        <CityProvider homeOnRoot={homeOnRoot}>
          <Probe />
        </CityProvider>
      </MemoryRouter>,
    );
  beforeEach(() => localStorage.clear());

  it("switch on: '/' renders london-gb on the first render, ignoring a stored city", () => {
    localStorage.setItem("activeCitySlug", "leeds-gb");
    expect(render("/", true)).toContain("city london-gb");
  });
  it("switch off: '/' is unchanged (stored city, else none)", () => {
    expect(render("/", false)).toContain("city none");
    localStorage.setItem("activeCitySlug", "leeds-gb");
    expect(render("/")).toContain("city leeds-gb");
  });
  it("/city/:slug still wins over the switch on other paths", () => {
    expect(render("/city/leeds-gb", true)).toContain("city leeds-gb");
  });
});
