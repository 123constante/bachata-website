// SPIKE claude/cf-spike-local: Workers entry, per the create-cloudflare
// react-router template. Adds a server-timing header so the spike can record
// server time per page from the local runtime, plus a spike-only share-card
// route (/__spike/og) that draws without sharp (test 2).
import { createRequestHandler } from "react-router";
import { eventCardSvg, imageCardSvg, renderPng } from "./og-spike";

const requestHandler = createRequestHandler(
  // @ts-expect-error virtual module provided by @react-router/dev
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

async function spikeOg(request: Request, url: URL): Promise<Response> {
  const t0 = performance.now();
  const q = url.searchParams;
  const svg =
    q.get("kind") === "dancer"
      ? imageCardSvg(new Uint8Array(await request.arrayBuffer()), request.headers.get("content-type") || "image/png")
      : eventCardSvg(q.get("title") || "Bachata Calendar", q.get("date"), q.get("venue"));
  const png = await renderPng(svg);
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Server-Timing": `og;dur=${Math.round(performance.now() - t0)}` },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const t0 = Date.now();
    const url = new URL(request.url);
    if (url.pathname === "/__spike/og") return spikeOg(request, url);
    const res = await requestHandler(request);
    const out = new Response(res.body, res);
    out.headers.append("Server-Timing", `worker;dur=${Date.now() - t0}`);
    return out;
  },
};
