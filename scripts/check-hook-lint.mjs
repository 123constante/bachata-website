#!/usr/bin/env node
/**
 * Fails a PR whose changed .ts/.tsx files have MORE React hook lint problems
 * (react-hooks/*, errors and warnings) than the same files had on the base.
 * Old problems pass. Owner click 2026-12-22.
 *
 * Count ratchet: swapping one hook problem for another in a file still passes.
 *
 *   node scripts/check-hook-lint.mjs <base-rev>
 *   node scripts/check-hook-lint.mjs --self-test
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { isEntryPoint } from "./lib/entry-point.mjs";

const MAX = 256 * 1024 * 1024;

/** `git diff --name-status -M` text into [{ file, basePath }]; basePath null = new file. */
export function parseNameStatus(text) {
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"))
    .filter(([, ...paths]) => /\.tsx?$/.test(paths[paths.length - 1]))
    // prototype/ holds frozen mockups that never reach the live site.
    .filter(([, ...paths]) => !paths[paths.length - 1].startsWith("prototype/"))
    .map(([status, from, to]) => ({ file: to ?? from, basePath: status === "A" ? null : from }));
}

/** eslint JSON report into { posixRelativePath: [hook messages] }. Throws if unparseable. */
export function hookProblems(json, root) {
  const out = {};
  for (const r of JSON.parse(json)) {
    const file = path.relative(root, r.filePath).split(path.sep).join("/");
    out[file] = r.messages.filter((m) => m.ruleId?.startsWith("react-hooks/"));
  }
  return out;
}

function eslint(args, input) {
  const bin = path.join("node_modules", "eslint", "bin", "eslint.js");
  try {
    return execFileSync(process.execPath, [bin, ...args, "-f", "json"], { encoding: "utf8", input, maxBuffer: MAX });
  } catch (err) {
    // Exit 1 = lint errors found, report is on stdout. Anything else is a crash.
    if (err.status === 1) return err.stdout;
    throw err;
  }
}

const runGit = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: MAX });

/** Returns the exit code. git and lint are injected by the self-test. */
function main(base, { git = runGit, lint = eslint } = {}) {
  if (!base) throw new Error("usage: check-hook-lint.mjs <base-rev>");
  const files = parseNameStatus(git("diff", "--name-status", "-M", "--diff-filter=AMR", base, "HEAD"));
  if (!files.length) {
    console.log("hook lint: no changed .ts/.tsx files");
    return 0;
  }

  const now = hookProblems(lint(files.map((f) => f.file)), process.cwd());
  let failed = 0;
  for (const { file, basePath } of files) {
    const found = now[file] ?? [];
    if (!found.length) continue;
    let before = 0;
    if (basePath) {
      const old = lint(["--stdin", "--stdin-filename", basePath], git("show", `${base}:${basePath}`));
      before = Object.values(hookProblems(old, process.cwd()))[0]?.length ?? 0;
    }
    if (found.length <= before) continue;
    failed++;
    console.log(`${file}: ${before} hook problem(s) before, ${found.length} now`);
    for (const m of found) console.log(`  line ${m.line} ${m.ruleId}: ${m.message.split("\n")[0]}`);
  }
  if (failed) {
    console.log("\nFix the new hook problem(s) in the code. Do not silence them with eslint-disable.");
    return 1;
  } else {
    console.log(`hook lint: no new problems in ${files.length} changed file(s)`);
  }
  return 0;
}

function selfTest() {
  const hook = { ruleId: "react-hooks/exhaustive-deps", line: 1, message: "dep" };
  const report = (n) => JSON.stringify([{ filePath: path.resolve("a.tsx"), messages: Array(n).fill(hook) }]);
  const run = (status, before, now) =>
    main("base", {
      git: (cmd) => (cmd === "diff" ? status + "\ta.tsx\n" : "old source"),
      lint: (args) => report(args[0] === "--stdin" ? before : now),
    });
  const cases = [
    ["one more problem fails", run("M", 1, 2), 1],
    ["same problems pass", run("M", 2, 2), 0],
    ["fewer problems pass", run("M", 2, 1), 0],
    ["a new file with a problem fails", run("A", 5, 1), 1],
  ];
  const bad = cases.filter(([, got, want]) => got !== want);
  for (const [name] of bad) console.error("FAIL " + name);
  console.log((bad.length ? "FAIL" : "PASS") + " self-test: " + cases.length + " cases");
  return bad.length ? 1 : 0;
}

if (isEntryPoint(import.meta.url)) {
  const arg = process.argv[2];
  process.exitCode = arg === "--self-test" ? selfTest() : main(arg);
}
