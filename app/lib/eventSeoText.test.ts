import { describe, expect, it } from "vitest";
import {
  buildEventFallbackDescription,
  buildEventSeoHead,
  buildEventSeoTitle,
  cleanSeoDescription,
} from "./eventSeoText";

type TitleIn = Parameters<typeof buildEventSeoTitle>[0];

const titleCases: Array<[string, TitleIn, string]> = [
  [
    "area + city",
    { name: "Latin Night", type: "party", area: "Soho", city: "London" },
    "Latin Night | Soho, London | Bachata Calendar",
  ],
  [
    "no area: city only",
    { name: "Latin Night", type: "party", city: "London" },
    "Latin Night | London | Bachata Calendar",
  ],
  [
    "no city and no area: name + brand",
    { name: "Latin Night", type: "party" },
    "Latin Night | Bachata Calendar",
  ],
  [
    "festival UK",
    { name: "Sunshine Fest", type: "festival", city: "London", country: "United Kingdom", countryCode: "GB" },
    "Sunshine Fest | London | Bachata Calendar",
  ],
  [
    "festival abroad, name holds the city",
    { name: "Budapest Bachata Festival", type: "festival", city: "Budapest", country: "Hungary", countryCode: "HU" },
    "Budapest Bachata Festival | Hungary | Bachata Calendar",
  ],
  [
    "festival abroad, name holds neither",
    { name: "Sun Fest", type: "festival", city: "Lisbon", country: "Portugal", countryCode: "PT" },
    "Sun Fest | Lisbon, Portugal | Bachata Calendar",
  ],
  [
    "festival with a city and no country",
    { name: "Sun Fest", type: "festival", city: "Lisbon" },
    "Sun Fest | Lisbon | Bachata Calendar",
  ],
  [
    "festival never uses area",
    { name: "Sun Fest", type: "festival", area: "Soho", city: "London", countryCode: "GB" },
    "Sun Fest | London | Bachata Calendar",
  ],
  [
    "name holds the area: area dropped, city kept",
    { name: "Soho Bachata Night", type: "party", area: "Soho", city: "London" },
    "Soho Bachata Night | London | Bachata Calendar",
  ],
  [
    "name holds the city only",
    { name: "London Bachata Night", type: "party", area: "Soho", city: "London" },
    "London Bachata Night | Soho, London | Bachata Calendar",
  ],
  [
    "name holds the city, no area: city dropped",
    { name: "London Bachata Night", type: "party", city: "London" },
    "London Bachata Night | Bachata Calendar",
  ],
  [
    "Oval is not matched inside Removal",
    { name: "Removal Party", type: "party", area: "Oval", city: "London" },
    "Removal Party | Oval, London | Bachata Calendar",
  ],
  [
    "London inside London Bridge Social keeps the city when area stays",
    { name: "London Bridge Social", type: "party", area: "Monument", city: "London" },
    "London Bridge Social | Monument, London | Bachata Calendar",
  ],
  [
    "case-insensitive whole-word match",
    { name: "SOHO NIGHTS", type: "party", area: "Soho", city: "London" },
    "SOHO NIGHTS | London | Bachata Calendar",
  ],
  [
    "double spaces collapsed",
    { name: "  Latin   Night ", type: "party", city: "London" },
    "Latin Night | London | Bachata Calendar",
  ],
  [
    "accents and curly quotes untouched",
    { name: "Noche \u201CCaf\u00E9\u201D", type: "party", city: "Madrid" },
    "Noche \u201CCaf\u00E9\u201D | Madrid | Bachata Calendar",
  ],
  [
    "61 characters drops the brand",
    { name: "A".repeat(30), type: "party", area: "Brixton", city: "London" },
    `${"A".repeat(30)} | Brixton, London`,
  ],
  [
    "name over 60 characters is never cut",
    { name: "B".repeat(70), type: "party", city: "London" },
    `${"B".repeat(70)} | London`,
  ],
  ["empty name", { name: "   ", type: "party", city: "London" }, ""],
  ["null name", { name: null, city: "London" }, ""],
];

describe("buildEventSeoTitle", () => {
  it.each(titleCases)("%s", (_label, input, expected) => {
    const out = buildEventSeoTitle(input);
    expect(out).toBe(expected);
    expect(out).not.toMatch(/undefined|null|\| \|/);
  });

  it("exactly 60 characters keeps the brand", () => {
    // "N | Soho, London | Bachata Calendar" is 35 + name; pad name to hit 60.
    const tail = " | Soho, London | Bachata Calendar";
    const name = "N".repeat(60 - tail.length);
    const out = buildEventSeoTitle({ name, area: "Soho", city: "London" });
    expect(out.length).toBe(60);
    expect(out.endsWith("Bachata Calendar")).toBe(true);
  });
});

// Built with escapes so the source file carries no emoji or mojibake.
const THUMB = "\u{1F44D}";
const TONE = "\u{1F3FD}";
const ZWJ = "\u200D";
const FLAG = "\u{1F1EC}\u{1F1E7}";
const BOLD_BACHATA = "\u{1D5D5}\u{1D5EE}\u{1D5F0}\u{1D5F5}\u{1D5EE}\u{1D601}\u{1D5EE}";

const descCases: Array<[string, string | null | undefined, string]> = [
  ["markdown stars", "**Big** night with *salsa*", "Big night with salsa"],
  ["markdown heading, dash list, backticks, tilde", "# Title\n- one\n- two `code` ~x~", "Title one two code x"],
  ["emoji", `Party ${THUMB} tonight`, "Party tonight"],
  ["skin-tone and joiner sequences", `Hi ${THUMB}${TONE} and \u{1F468}${ZWJ}\u{1F469}${ZWJ}\u{1F467} end`, "Hi and end"],
  ["flags", `Live in ${FLAG} London`, "Live in London"],
  ["bold maths letters", `${BOLD_BACHATA} night`, "Bachata night"],
  ["link", "Tickets at https://example.com/x?y=1 now and www.example.org too", "Tickets at now and too"],
  ["line breaks", "Line one\n\nLine two\r\nLine three", "Line one Line two Line three"],
  ["space before punctuation", "Hello , world !", "Hello, world!"],
  [
    "curly quotes and pound signs kept",
    "\u201CSalsa\u201D for \u00A35 caf\u00E9",
    "\u201CSalsa\u201D for \u00A35 caf\u00E9",
  ],
  ["blank", "   \n ", ""],
  ["null", null, ""],
  ["undefined", undefined, ""],
  ["only emoji", `${THUMB}${THUMB} ${FLAG}`, ""],
];

describe("cleanSeoDescription", () => {
  it.each(descCases)("%s", (_label, input, expected) => {
    expect(cleanSeoDescription(input)).toBe(expected);
  });

  it("long input is cut on a whole word, ends with ... and is at most 160", () => {
    const raw = Array.from({ length: 900 }, (_, i) => `word${i}`).join(" ");
    expect(raw.length).toBeGreaterThan(5000);
    const out = cleanSeoDescription(raw);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("...")).toBe(true);
    const lastWord = out.slice(0, -3).split(" ").pop() as string;
    expect(raw.split(" ")).toContain(lastWord);
  });

  it("trailing punctuation is stripped before the ellipsis", () => {
    const raw = `${"a".repeat(150)}, ${"b".repeat(40)}`;
    const out = cleanSeoDescription(raw);
    expect(out).toBe(`${"a".repeat(150)}...`);
  });

  it("exactly 155 characters is returned whole", () => {
    const raw = "x".repeat(155);
    expect(cleanSeoDescription(raw)).toBe(raw);
  });

  it("156 characters is cut", () => {
    const raw = `${"y".repeat(100)} ${"z".repeat(55)}`;
    expect(raw.length).toBe(156);
    const out = cleanSeoDescription(raw);
    expect(out.endsWith("...")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(160);
  });
});

const fbCases: Array<[string, Parameters<typeof buildEventFallbackDescription>[0], string]> = [
  [
    "all parts",
    { name: "Latin Night", venue: "The Club", area: "Soho", city: "London" },
    "Latin Night at The Club, Soho, London. Dates, line-up and tickets on Bachata Calendar.",
  ],
  [
    "no area",
    { name: "Latin Night", venue: "The Club", city: "London" },
    "Latin Night at The Club, London. Dates, line-up and tickets on Bachata Calendar.",
  ],
  [
    "no venue",
    { name: "Latin Night", area: "Soho", city: "London" },
    "Latin Night, Soho, London. Dates, line-up and tickets on Bachata Calendar.",
  ],
  [
    "no city",
    { name: "Latin Night", venue: "The Club", area: "Soho" },
    "Latin Night at The Club, Soho. Dates, line-up and tickets on Bachata Calendar.",
  ],
  ["name only", { name: "Latin Night" }, "Latin Night. Dates, line-up and tickets on Bachata Calendar."],
  ["empty name", { name: " ", venue: "The Club" }, ""],
];

describe("buildEventFallbackDescription", () => {
  it.each(fbCases)("%s", (_label, input, expected) => {
    const out = buildEventFallbackDescription(input);
    expect(out).toBe(expected);
    expect(out).not.toMatch(/undefined|null|,,/);
  });
});

describe("W1b nits", () => {
  it("a single unbroken word is at most 155 chars", () => {
    expect(cleanSeoDescription("x".repeat(300)).length).toBeLessThanOrEqual(155);
  });
  it("never ends in more than three dots after a cut", () => {
    const out = cleanSeoDescription("a".repeat(148) + "\u2026 " + "b".repeat(30));
    expect(out.endsWith("...")).toBe(true);
    expect(out.endsWith("....")).toBe(false);
  });
  it.each([151, 152])("does not split a surrogate pair at the cut (%i)", (n) => {
    const out = cleanSeoDescription("a".repeat(n) + "\u{20000}" + "b".repeat(30));
    expect(/[\uD800-\uDBFF]\.\.\.$/.test(out)).toBe(false);
  });
  it("area equal to city is not repeated", () => {
    expect(buildEventSeoTitle({ name: "Night", type: "party", area: "london", city: "London" })).toBe(
      "Night | London | Bachata Calendar",
    );
  });
  it("buildEventSeoHead: stored description cleaned, else capped fallback", () => {
    expect(buildEventSeoHead({ name: "N", description: "Hi **there**", city: "London" }).seoDescription).toBe("Hi there");
    const f = buildEventSeoHead({ name: "N", venue: "V", area: "Soho", city: "London", description: null });
    expect(f.seoDescription).toBe("N at V, Soho, London. Dates, line-up and tickets on Bachata Calendar.");
    expect(buildEventSeoHead({ name: "N".repeat(300), description: "" }).seoDescription.length).toBeLessThanOrEqual(155);
  });
});
