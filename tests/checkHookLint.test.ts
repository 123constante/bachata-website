import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { hookProblems, parseNameStatus } from "../scripts/check-hook-lint.mjs";

describe("check-hook-lint", () => {
  it("keeps only ts/tsx files and follows renames to the old path", () => {
    expect(parseNameStatus("M\tsrc/a.tsx\nA\tsrc/b.ts\nR090\tsrc/old.ts\tsrc/new.ts\nM\tREADME.md\n")).toEqual([
      { file: "src/a.tsx", basePath: "src/a.tsx" },
      { file: "src/b.ts", basePath: null },
      { file: "src/new.ts", basePath: "src/old.ts" },
    ]);
  });

  it("counts react-hooks messages only, errors and warnings", () => {
    const report = JSON.stringify([
      {
        filePath: path.resolve("src/a.tsx"),
        messages: [
          { ruleId: "react-hooks/exhaustive-deps", severity: 1 },
          { ruleId: "react-hooks/rules-of-hooks", severity: 2 },
          { ruleId: "no-console", severity: 2 },
          { ruleId: null, severity: 1 },
        ],
      },
    ]);
    expect(hookProblems(report, process.cwd())["src/a.tsx"]).toHaveLength(2);
  });
});
