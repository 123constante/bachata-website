// SPIKE claude/cf-spike-local: Workers entry, per the create-cloudflare
// react-router template. Adds a server-timing header so the spike can record
// server time per page from the local runtime.
import { createRequestHandler } from "react-router";

const requestHandler = createRequestHandler(
  // @ts-expect-error virtual module provided by @react-router/dev
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  async fetch(request: Request): Promise<Response> {
    const t0 = Date.now();
    const res = await requestHandler(request);
    const out = new Response(res.body, res);
    out.headers.append("Server-Timing", `worker;dur=${Date.now() - t0}`);
    return out;
  },
};
