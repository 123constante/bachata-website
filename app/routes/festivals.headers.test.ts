// P248: the /festivals edge copy must not outlive London midnight. Drives the REAL loader.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/festivalsList", async (orig) => ({
  ...(await orig<typeof import("@/lib/festivalsList")>()),
  fetchPublicFestivalsList: async () => [
    { id: "f-d", name: "December Fest", city: "B", date: "2026-12-12", start_time: null, poster_url: null },
  ],
}));

import { headers as festivalsHeaders, loader } from "./festivals";

afterEach(() => {
  vi.useRealTimers();
});

describe("/festivals edge bound", () => {
  it("at 23:30 London the real loader bounds the edge window to <= 1800 s and pins the day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-28T23:30:00Z") });
    const res = (await (loader as unknown as (a: unknown) => Promise<unknown>)({})) as {
      data: { todayKey: string };
      init: { headers: Record<string, string> };
    };
    expect(res.data.todayKey).toBe("2026-11-28");
    const lh = new Headers(res.init.headers);
    const args = { loaderHeaders: lh } as unknown as Parameters<typeof festivalsHeaders>[0];
    const edge = new Headers(festivalsHeaders(args) as Record<string, string>).get("Vercel-CDN-Cache-Control") ?? "";
    const nums = [...edge.matchAll(/(s-maxage|stale-while-revalidate)=(\d+)/g)].map((m) => Number(m[2]));
    expect(nums.length).toBeGreaterThan(0);
    expect(Math.max(...nums)).toBeLessThanOrEqual(1800);
  });
});
