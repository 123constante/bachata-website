// @vitest-environment jsdom
/** The home loader's normal answer is the browser's city check; a degraded answer is not. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider, useMatches } from "react-router";

const h = vi.hoisted(() => ({ rpc: vi.fn(), feedFails: false }));
vi.mock("@/integrations/supabase/rpcLoose", () => ({ rpcLoose: h.rpc }));
vi.mock("@/integrations/supabase/eventRpcs", () => ({
  getCalendarEvents: async () => { if (h.feedFails) throw Object.assign(new Error("starved"), { code: "57014" }); return []; },
  getMapEvents: async () => [],
}));
vi.mock("@/pages/Index", () => ({ default: () => null }));

import { loader } from "./routes/home";
import { CityProvider, useCity } from "@/contexts/CityContext";

const load = async (slug: string) => {
  const res = (await loader({ params: { slug }, request: new Request(`https://www.x.test/city/${slug}`) } as never)) as { data: { checkedCitySlug?: string } };
  return res.data;
};
const City = () => <p data-testid="city">{useCity().citySlug}</p>;
const Shell = () => {
  const checked = useMatches().map((m) => (m.data as { checkedCitySlug?: string } | null)?.checkedCitySlug).find(Boolean) ?? null;
  return <CityProvider checkedCitySlug={checked}><City /><Outlet /></CityProvider>;
};
const visit = async (slug: string, data: unknown) => {
  h.rpc.mockClear();
  const router = createMemoryRouter([{ id: "root", path: "/", element: <Shell />, children: [{ id: "home", path: "city/:slug", loader: () => data, element: null }] }],
    { initialEntries: [`/city/${slug}`], hydrationData: { loaderData: { home: data } } });
  render(<RouterProvider router={router} />);
  await act(async () => { await Promise.resolve(); });
};

beforeEach(() => {
  h.feedFails = false;
  h.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  localStorage.clear();
});
afterEach(cleanup);

describe("city check", () => {
  it("normal server answer: no browser check, the city is still remembered", async () => {
    const data = await load("aaa-gb");
    expect(data.checkedCitySlug).toBe("aaa-gb");
    await visit("aaa-gb", data);
    await waitFor(() => expect(localStorage.getItem("activeCitySlug")).toBe("aaa-gb"));
    expect(screen.getByTestId("city").textContent).toBe("aaa-gb");
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it("degraded server answer: the browser checks as before", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.feedFails = true;
    const data = await load("bbb-gb");
    expect(data.checkedCitySlug).toBeUndefined();
    await visit("bbb-gb", data);
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith("is_valid_city_slug", { p_slug: "bbb-gb" }));
  });
  it("a stored slug is never taken as checked", async () => {
    localStorage.setItem("activeCitySlug", "ccc-gb");
    await visit("ccc-gb", {});
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith("is_valid_city_slug", { p_slug: "ccc-gb" }));
  });
});
