import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// SPIKE claude/cf-spike2 (never merge): the Workers purge path of /api/revalidate.
// workers/app.ts hands context.workersCachePurge in; a failed or missing purge
// must answer 502, never 200, and the Vercel purge must not run at all.

const invalidateByTag = vi.fn();
const dangerouslyDeleteByTag = vi.fn();
vi.mock("@vercel/functions", () => ({ invalidateByTag, dangerouslyDeleteByTag, waitUntil: vi.fn() }));
vi.mock("@/lib/seo/resolvePublicEventRef", () => ({ resolvePublicEventRef: vi.fn() }));

const SECRET = "test-secret";
async function load() {
  vi.resetModules();
  process.env.REVALIDATE_SECRET = SECRET;
  return (await import("./api.revalidate")).action;
}
const post = () =>
  new Request("https://x.test/api/revalidate", {
    method: "POST",
    headers: { authorization: `Bearer ${SECRET}`, "content-type": "application/json" },
    body: JSON.stringify({ tags: ["event-1", "html"] }),
  });

describe("/api/revalidate on Workers", () => {
  beforeEach(() => {
    invalidateByTag.mockReset();
    dangerouslyDeleteByTag.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("purges through context.workersCachePurge and answers 200", async () => {
    const purge = vi.fn().mockResolvedValue(undefined);
    const res = await (await load())({ request: post(), context: { workersCachePurge: purge } } as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, tags: ["event-1", "html"], purge: "workers-cache" });
    expect(purge).toHaveBeenCalledWith(["event-1", "html"]);
    expect(invalidateByTag).not.toHaveBeenCalled();
    expect(dangerouslyDeleteByTag).not.toHaveBeenCalled();
  });

  it("a failed purge is a 502 with the reason", async () => {
    const purge = vi.fn().mockRejectedValue(new Error("ctx.cache is undefined"));
    const res = await (await load())({ request: post(), context: { workersCachePurge: purge } } as never);
    expect(res.status).toBe(502);
    expect((await res.json()).reason).toBe("ctx.cache is undefined");
  });

  it("on the Workers runtime with no purge function: 502, never the Vercel no-op", async () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    const res = await (await load())({ request: post(), context: {} } as never);
    expect(res.status).toBe(502);
    expect((await res.json()).reason).toBe("workers cache purge unavailable");
    expect(invalidateByTag).not.toHaveBeenCalled();
  });
});
