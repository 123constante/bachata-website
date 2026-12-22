// SPIKE claude/cf-spike2 -- never merge. Table-driven: one row per vercel.json
// redirect (read from vercel.json, not copied), plus a query-string row per rule.
// Expected = Vercel's documented behaviour: status 308 (permanent) / 307, the
// destination with :params substituted, the request query carried over.
// Usage: node workers/spike-check-redirects.mjs [base]   (default http://127.0.0.1:8788)
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:8788";
const { redirects } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const SAMPLE = { slug: "london-gb", id: "3f2c9a1e-0000-4000-8000-000000000001" };

function fill(pattern) {
  const params = {};
  const path = pattern.replace(/:([A-Za-z0-9_]+)(\([^)]*(?:\)[^)]*)*?\))?/g, (_, name) => {
    params[name] = SAMPLE[name] ?? `x${name}`;
    return params[name];
  });
  return { path, params };
}

let fail = 0;
const rows = [];
for (const r of redirects) {
  const { path, params } = fill(r.source);
  const dest = r.destination.replace(/:([A-Za-z0-9_]+)/g, (_, n) => params[n]);
  const status = r.statusCode ?? (r.permanent === false ? 307 : 308);
  for (const q of ["", "?utm_source=spike"]) {
    const hashAt = dest.indexOf("#");
    const want = q ? (hashAt >= 0 ? dest.slice(0, hashAt) + q + dest.slice(hashAt) : dest + q) : dest;
    const res = await fetch(base + path + q, { redirect: "manual" });
    const got = res.headers.get("location");
    const ok = res.status === status && got === want;
    if (!ok) fail++;
    rows.push(`${ok ? "OK  " : "FAIL"} ${res.status} ${path}${q} -> ${got}${ok ? "" : `   (want ${status} ${want})`}`);
  }
}
// Negative rows: paths no vercel.json rule matches. The app may still redirect
// on its own (/london-gb -> /city/london-gb is the app's legacy-city 308), so the
// check is on WHICH layer answered: X-Spike-Path must not be "redirect".
for (const p of ["/city/london-gb", "/dancers", "/london-gb", "/LONDON-GB/x/dancers"]) {
  const res = await fetch(base + p, { redirect: "manual" });
  const layer = res.headers.get("x-spike-path");
  const ok = layer !== "redirect";
  if (!ok) fail++;
  rows.push(`${ok ? "OK  " : "FAIL"} ${res.status} ${p} (no vercel.json rule) layer=${layer} location=${res.headers.get("location")}`);
}
console.log(rows.join("\n"));
console.log(`\n${redirects.length} rules, ${rows.length} rows, ${fail} failing`);
process.exit(fail ? 1 : 0);
