import { describe, expect, it } from "vitest";
import { cardText } from "./ogCardText";

describe("cardText", () => {
  it.each([
    ["I Love \u2764\uFE0F to Dance", "I Love to Dance"],
    ["\u{1F525} Friday Social \u{1F483}\u{1F3FD}", "Friday Social"],
    ["Latin Night \u{1F1EC}\u{1F1E7}", "Latin Night"],
    ["Bachata \u00a9 Caf\u00e9 & Friends 2", "Bachata \u00a9 Caf\u00e9 & Friends 2"],
    ["\u{1F389}", ""],
  ])("%s", (input, out) => {
    expect(cardText(input)).toBe(out);
  });
});
