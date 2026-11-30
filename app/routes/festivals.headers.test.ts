// P248: the /festivals edge copy must not outlive London midnight.
import { afterEach, describe, expect, it, vi } from "vitest";
import { pinDayAndBound } from "@/lib/londonDate";
import { taggedData } from "../detailLoader";
import { headers as festivalsHeaders } from "./festivals";

afterEach(() => {
  vi.useRealTimers();
});

describe("/festivals edge bound", () => {
  it("at 23:30 London the bound is <= 1800 s and the edge window stays before midnight", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-28T23:30:00Z") });
    const { dayKey, boundSeconds } = pinDayAndBound("Europe/London");
    expect(dayKey).toBe("2026-11-28");
    expect(boundSeconds).toBeLessThanOrEqual(1800);
    const res = taggedData({ x: 1 }, "festivals-list", { edgeTtlBoundSeconds: boundSeconds });
    const lh = new Headers((res as unknown as { init: { headers: Record<string, string> } }).init.headers);
    const args = { loaderHeaders: lh } as unknown as Parameters<typeof festivalsHeaders>[0];
    const edge = new Headers(festivalsHeaders(args) as Record<string, string>).get("Vercel-CDN-Cache-Control") ?? "";
    const nums = [...edge.matchAll(/(s-maxage|stale-while-revalidate)=(\d+)/g)].map((m) => Number(m[2]));
    expect(nums.length).toBeGreaterThan(0);
    expect(Math.max(...nums)).toBeLessThanOrEqual(1800);
  });
});
