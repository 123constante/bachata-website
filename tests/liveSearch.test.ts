/** Both-directions proof for the helpers the live-search CI checks decide with. */
import { describe, it, expect } from "vitest";
import {
  LIVE_SEARCH_FN,
  SEARCH_SECTION_CAP,
  peopleFaults,
  buildRecallProbes,
  classifyRecall,
  venuesOutsideDirectory,
} from "../scripts/lib/live-search.mjs";
import { readFileSync } from "node:fs";

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));

describe("LIVE_SEARCH_FN", () => {
  it("is a function the app itself calls", () => {
    const app = readFileSync("src/lib/searchRpc.ts", "utf8") + readFileSync("src/hooks/useSearchResults.ts", "utf8");
    expect(app).toContain(`'${LIVE_SEARCH_FN}'`);
  });
});

describe("peopleFaults", () => {
  it("passes one row per person with known roles", () => {
    expect(peopleFaults([{ id: "a", roles: ["teacher", "dj"] }, { id: "b", roles: ["dancer"] }])).toEqual([]);
  });
  it("names missing, empty and unknown roles", () => {
    expect(peopleFaults([{ id: "a" }, { id: "b", roles: [] }, { id: "c", roles: ["teaching"] }])).toHaveLength(3);
  });
  it("names a person listed twice", () => {
    expect(peopleFaults([{ id: "a", roles: ["dj"] }, { id: "a", roles: ["dancer"] }])).toEqual(["person a is listed twice"]);
  });
});

describe("buildRecallProbes", () => {
  const teachers = [
    { entity_id: "t1", first_name: "Ana", surname: null, display_name: null },
    { entity_id: "t2", first_name: "Zouk", surname: "Master", display_name: null },
  ];
  it("puts the rarest style first and merges case and spacing", () => {
    expect(
      buildRecallProbes(teachers, [
        { person_id: "t1", favorite_styles: ["Bachata", " Tarraxo "] },
        { person_id: "t2", favorite_styles: ["bachata "] },
      ]),
    ).toEqual([{ style: "tarraxo", ids: ["t1"] }, { style: "bachata", ids: ["t1", "t2"] }]);
  });
  it("drops a style in the person's own name, a non-teacher, and blanks", () => {
    expect(
      buildRecallProbes(teachers, [
        { person_id: "t2", favorite_styles: ["Zouk", "", null] },
        { person_id: "dancer", favorite_styles: ["Salsa"] },
        { person_id: "t1", favorite_styles: null },
      ]),
    ).toEqual([]);
  });
});

describe("classifyRecall", () => {
  it("finds, misses, and refuses to judge a full section", () => {
    expect(classifyRecall(people(3), ["p1", "p2"])).toBe("found");
    expect(classifyRecall(people(3), ["p1", "gone"])).toBe("missing");
    expect(classifyRecall([], ["gone"])).toBe("missing");
    expect(classifyRecall(people(SEARCH_SECTION_CAP - 1), ["gone"])).toBe("missing");
    expect(classifyRecall(people(SEARCH_SECTION_CAP), ["gone"])).toBe("clipped");
  });
});

describe("venuesOutsideDirectory", () => {
  it("returns only the venue the directory does not list", () => {
    expect(venuesOutsideDirectory([{ id: "a" }, { id: "draft" }], [{ id: "a" }, { id: "b" }])).toEqual([{ id: "draft" }]);
    expect(venuesOutsideDirectory([{ id: "a" }], [{ id: "a" }])).toEqual([]);
  });
});
