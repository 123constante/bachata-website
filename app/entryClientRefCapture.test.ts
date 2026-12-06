import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("./entry.client.tsx", import.meta.url), "utf8");
const flagsSrc = readFileSync(new URL("../src/lib/featureFlags.ts", import.meta.url), "utf8");

describe("live entry wires ref capture", () => {
  it("calls captureRefCode behind the flag", () => {
    expect(src).toContain("if (flags.refCapture) captureRefCode(window.location.search);");
  });
  it("imports captureRefCode and flags", () => {
    expect(src).toMatch(/import \{ captureRefCode \} from "@\/lib\/refCode";/);
    expect(src).toMatch(/import \{ flags \} from "@\/lib\/featureFlags";/);
  });
  it("flag is off by default", () => {
    expect(flagsSrc).toContain("refCapture:          import.meta.env.VITE_ENABLE_REF_CAPTURE === 'true',");
  });
});
