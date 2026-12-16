import { describe, expect, it } from "vitest";
import { ogCardDateLine } from "./ogCardDate";

const now = new Date("2026-12-16T12:00:00Z");
const last = "Wednesday, 9 December 2026";

describe("ogCardDateLine", () => {
  it("keeps the date when not paused or the flag is off", () => {
    expect(ogCardDateLine(true, "live", null, last, now)).toBe(last);
    expect(ogCardDateLine(false, "paused", "2027-01-20", last, now)).toBe(last);
  });
  it("paused with a back-on date says so", () => {
    expect(ogCardDateLine(true, "paused", "2027-01-20", last, now)).toMatch(/^Back on .*20 Jan/);
  });
  it("paused with no date, or a passed one, shows no date", () => {
    expect(ogCardDateLine(true, "paused", undefined, last, now)).toBeNull();
    expect(ogCardDateLine(true, "paused", "2026-12-01", last, now)).toBeNull();
  });
});
