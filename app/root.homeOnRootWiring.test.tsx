// @vitest-environment jsdom
/**
 * City-home 1a-fix2: pins the Root component wiring (app/root.tsx): loader data
 * -> noteHomeOnRoot -> <CityProvider homeOnRoot>. A hard-coded `false` fails here.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const h = vi.hoisted(() => ({ matches: [] as Array<{ data: unknown }>, checked: [] as unknown[],
  loaderData: undefined as unknown,
  noted: [] as boolean[],
  provided: [] as unknown[],
}));

vi.mock("react-router", async (orig) => ({
  ...(await orig<object>()),
  useLoaderData: () => h.loaderData,
  useMatches: () => h.matches,
  Outlet: () => null,
  useLocation: () => ({ pathname: "/", search: "" }),
}));
vi.mock("@/lib/homeOnRoot", async (orig) => ({
  ...(await orig<object>()),
  noteHomeOnRoot: (v: boolean) => void h.noted.push(v),
}));
vi.mock("@/contexts/CityContext", () => ({
  CityProvider: (p: { homeOnRoot?: boolean; checkedCitySlug?: string | null; children?: React.ReactNode }) => {
    h.provided.push(p.homeOnRoot);
    h.checked.push(p.checkedCitySlug);
    return p.children ?? null;
  },
}));
vi.mock("@/App", () => ({
  AppProviders: (p: { children?: React.ReactNode }) => p.children ?? null,
  createQueryClient: () => ({}),
  getBrowserQueryClient: () => ({}),
  SeveralEmailsGate: () => null,
}));
vi.mock("@/components/ScrollToTop", () => ({ ScrollToTop: () => null }));
vi.mock("@/components/search/SearchProvider", () => ({ SearchProvider: (p: { children?: React.ReactNode }) => p.children ?? null }));
vi.mock("@/components/AppChrome", () => ({ AppChrome: (p: { children?: React.ReactNode }) => p.children ?? null }));
vi.mock("./lib/staleTab", () => ({ useStaleTabRefresh: () => {} }));
vi.mock("./NavigationSplash", () => ({ NavigationSplash: () => null }));

describe("Root homeOnRoot wiring", () => {
  beforeEach(() => {
    h.noted.length = 0;
    h.provided.length = 0;
  });

  it("loader { homeOnRoot: true } reaches noteHomeOnRoot and CityProvider", async () => {
    h.loaderData = { homeOnRoot: true };
    const Root = (await import("./root")).default;
    renderToString(<Root />);
    expect(h.provided).toContain(true);
    expect(h.provided).not.toContain(false);
    // noteHomeOnRoot is browser-only (window guard): jsdom has window.
    expect(h.noted).toContain(true);
  });

  it("the home loader's checked city reaches CityProvider; without one it is null", async () => {
    const Root = (await import("./root")).default;
    h.matches = [{ data: null }, { data: { checkedCitySlug: "london-gb" } }];
    renderToString(<Root />);
    expect(h.checked.at(-1)).toBe("london-gb");
    h.matches = [{ data: null }, { data: { citySlug: "london-gb" } }];
    renderToString(<Root />);
    expect(h.checked.at(-1)).toBeNull();
  });

  it("null loader data (flag off / event host) = false", async () => {
    h.loaderData = null;
    const Root = (await import("./root")).default;
    renderToString(<Root />);
    expect(h.provided).toEqual([false]);
    expect(h.noted).toEqual([false]);
  });
});
