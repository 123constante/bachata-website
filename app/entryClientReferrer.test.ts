import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("./entry.client.tsx", import.meta.url), "utf8");

describe("live entry wires referrer capture", () => {
  it("calls captureEntryReferrer behind the flag", () => {
    expect(src).toContain("if (flags.referrerCapture) captureEntryReferrer();");
  });
  it("imports captureEntryReferrer and flags", () => {
    expect(src).toMatch(/import \{ captureEntryReferrer \} from "@\/lib\/entryReferrer";/);
    expect(src).toMatch(/import \{ flags \} from "@\/lib\/featureFlags";/);
  });
});
