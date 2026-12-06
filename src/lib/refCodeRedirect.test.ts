import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { refQueryForRedirect, subdomainRedirectQuery } from "./refCode";

const OCC = "123e4567-e89b-42d3-a456-426614174000";

describe("refQueryForRedirect", () => {
  it("keeps a valid code, lower-cased", () => {
    expect(refQueryForRedirect("?ref=AbCdEf12")).toBe("?ref=abcdef12");
  });
  it.each(["?ref=abc", "?ref=abcdefghijklm", "?ref=abc-def!", "?ref=", "?x=1", ""])("drops %s", (q) => {
    expect(refQueryForRedirect(q)).toBe("");
  });
});

describe("subdomainRedirectQuery", () => {
  it("keeps occurrenceId and ref together, nothing else", () => {
    expect(subdomainRedirectQuery(OCC, "?ref=abcdef12&utm=x&night=1")).toBe(`?occurrenceId=${OCC}&ref=abcdef12`);
  });
  it("occurrenceId only matches today's URL", () => {
    expect(subdomainRedirectQuery(OCC, "")).toBe(`?occurrenceId=${OCC}`);
  });
  it("ref only", () => {
    expect(subdomainRedirectQuery(null, new URLSearchParams("ref=abcdef12"))).toBe("?ref=abcdef12");
  });
  it("neither gives no query", () => {
    expect(subdomainRedirectQuery(null, "?ref=bad&utm=x")).toBe("");
  });
});

describe("wiring", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("event and organiser redirects use the helper, ungated", () => {
    expect(read("../../app/routes/event.tsx")).toContain("subdomainRedirectQuery(");
    expect(read("../../app/routes/organiser.tsx")).toContain("refQueryForRedirect(new URL(request.url)");
  });
});
