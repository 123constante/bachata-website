import { describe, expect, it } from "vitest";
import { achievementLine, mapDancerPublicProfile } from "../dancerPublicProfile";
import { hubAchievements } from "@/modules/person-page/hub/model";

const map = (rd: Record<string, unknown>) =>
  mapDancerPublicProfile({ id: "d1", first_name: "A", dancing_role_details: rd } as never);

const cases: Array<[string, Record<string, unknown>, string[]]> = [
  ["dated with years", { achievements_dated: [{ text: "Gold", year: 2023 }, { text: "Silver", year: 2021 }] }, ["Gold (2023)", "Silver (2021)"]],
  ["dated mixed null years", { achievements_dated: [{ text: "Gold", year: 2023 }, { text: " Judge ", year: null }] }, ["Gold (2023)", "Judge"]],
  ["dated empty, legacy only", { achievements_dated: [], achievements: ["Old one"] }, ["Old one"]],
  ["both empty", { achievements_dated: [], achievements: [] }, []],
  ["more than 4 capped", { achievements_dated: [1, 2, 3, 4, 5].map((n) => ({ text: `T${n}`, year: 2020 + n })) }, ["T1 (2021)", "T2 (2022)", "T3 (2023)", "T4 (2024)"]],
  ["html-looking text stays text", { achievements_dated: [{ text: "<b>Win</b> & co", year: 2022 }] }, ["<b>Win</b> & co (2022)"]],
  ["bad shapes dropped", { achievements_dated: [null, { text: "", year: 2020 }, { text: "Ok", year: 2020.5 }] }, ["Ok"]],
  ["dated stale vs legacy -> legacy", { achievements: ["New text"], achievements_dated: [{ text: "Old text", year: 2020 }] }, ["New text"]],
  ["5 in step (dated capped at 4) -> dated with years", { achievements: ["T1", "T2", "T3", "T4", "T5"], achievements_dated: [1, 2, 3, 4, 5].map((n) => ({ text: `T${n}`, year: 2020 + n })) }, ["T1 (2021)", "T2 (2022)", "T3 (2023)", "T4 (2024)"]],
  ["dated in step with legacy -> dated", { achievements: ["Gold"], achievements_dated: [{ text: "Gold", year: 2023 }] }, ["Gold (2023)"]],
];

describe("achievement lines", () => {
  it.each(cases)("%s", (_n, rd, expected) => {
    expect(map(rd).achievementLines).toEqual(expected);
  });
  it("formatter", () => {
    expect(achievementLine({ text: "A", year: 2020 })).toBe("A (2020)");
    expect(achievementLine({ text: "A", year: null })).toBe("A");
  });
  it("hub shows first 2", () => {
    expect(hubAchievements(map(cases[0][1]).achievementLines.concat("X (2000)"))).toHaveLength(2);
  });
});
