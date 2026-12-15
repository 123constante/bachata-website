import { describe, expect, it, vi, beforeEach } from "vitest";

const maybeSingle = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }), rpc: vi.fn() },
}));

import { eventSeoTitlesEnabled, fetchSeoGeo, headers, meta } from "./event";

const metaFn = meta as unknown as (a: { data: unknown }) => Array<Record<string, string>>;
const base = { title: "Latin Night", description: "stored", slug: "latin-night", ogImage: "https://x/y.jpg" };
const find = (m: Array<Record<string, string>>, k: string, v: string) =>
  m.find((e) => e[k] === v);

describe("event SEO title wiring", () => {
  beforeEach(() => maybeSingle.mockReset());

  it("switch is off unless the env is exactly true", () => {
    expect(eventSeoTitlesEnabled({})).toBe(false);
    expect(eventSeoTitlesEnabled({ EVENT_SEO_TITLES: "1" })).toBe(false);
    expect(eventSeoTitlesEnabled({ EVENT_SEO_TITLES: "true" })).toBe(true);
  });

  it("off (no seo keys): title and description exactly as today", () => {
    const m = metaFn({ data: base });
    expect(m[0]).toEqual({ title: "Latin Night — Bachata Calendar" });
    expect(find(m, "name", "description")?.content).toBe("stored");
  });

  it("on: title and description use seo values; og/twitter/canonical unchanged", () => {
    const m = metaFn({
      data: { ...base, seoTitle: "Latin Night | Soho, London | Bachata Calendar", seoDescription: "clean" },
    });
    expect(m[0]).toEqual({ title: "Latin Night | Soho, London | Bachata Calendar" });
    expect(find(m, "name", "description")?.content).toBe("clean");
    expect(find(m, "property", "og:title")?.content).toBe("Latin Night");
    expect(find(m, "property", "og:description")?.content).toBe("stored");
    expect(find(m, "rel", "canonical")?.href).toBe("https://www.bachatacalendar.co.uk/event/latin-night");
  });

  it("geo read ok returns area and country", async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { neighbourhood: "Soho", country: "United Kingdom" }, error: null })
      .mockResolvedValueOnce({ data: { country_code: "GB" }, error: null });
    expect(await fetchSeoGeo("v", "c")).toEqual({
      area: "Soho", country: "United Kingdom", countryCode: "GB", ok: true,
    });
  });

  it("geo read error: no area, not ok", async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: null, error: { message: "boom" } })
      .mockResolvedValueOnce({ data: { country_code: "GB" }, error: null });
    expect(await fetchSeoGeo("v", "c")).toEqual({ area: null, country: null, countryCode: null, ok: false });
  });

  it("geo read times out: no area, not ok", async () => {
    maybeSingle.mockImplementation(() => new Promise((r) => setTimeout(() => r({ data: null, error: null }), 300)));
    expect((await fetchSeoGeo("v", "c", 20)).ok).toBe(false);
  });

  it("degraded title response is no-store; normal is not", () => {
    const h = (o: Record<string, string>) => headers({ loaderHeaders: new Headers(o) } as never) as Record<string, string>;
    expect(h({ "X-Seo-Title": "degraded" })["Cache-Control"]).toBe("no-store");
    expect(h({})["Cache-Control"]).not.toBe("no-store");
  });
});
