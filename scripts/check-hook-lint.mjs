#!/usr/bin/env node
/**
 * Fails a PR whose changed .ts/.tsx files have MORE React hook lint problems
 * (react-hooks/*, errors and warnings) than the same files had on the base.
 * Old problems pass. Owner click 2026-12-22.
 *
 * Count ratchet: swapping one hook problem for another in a file still passes.
 *
 *   node scripts/check-hook-lint.mjs <base-rev>
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAX = 256 * 1024 * 1024;

/** `git diff --name-status -M` text into [{ file, basePath }]; basePath null = new file. */
export function parseNameStatus(text) {
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"))
    .filter(([, ...paths]) => /\.tsx?$/.test(paths[paths.length - 1]))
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

function main(base) {
  if (!base) throw new Error("usage: check-hook-lint.mjs <base-rev>");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: MAX });
  const files = parseNameStatus(git("diff", "--name-status", "-M", "--diff-filter=AMR", base, "HEAD"));
  if (!files.length) return console.log("hook lint: no changed .ts/.tsx files");

  const now = hookProblems(eslint(files.map((f) => f.file)), process.cwd());
  let failed = 0;
  for (const { file, basePath } of files) {
    const found = now[file] ?? [];
    if (!found.length) continue;
    let before = 0;
    if (basePath) {
      const old = eslint(["--stdin", "--stdin-filename", basePath], git("show", `${base}:${basePath}`));
      before = Object.values(hookProblems(old, process.cwd()))[0]?.length ?? 0;
    }
    if (found.length <= before) continue;
    failed++;
    console.log(`${file}: ${before} hook problem(s) before, ${found.length} now`);
    for (const m of found) console.log(`  line ${m.line} ${m.ruleId}: ${m.message.split("\n")[0]}`);
  }
  if (failed) {
    console.log("\nFix the new hook problem(s) in the code. Do not silence them with eslint-disable.");
    process.exitCode = 1;
  } else {
    console.log(`hook lint: no new problems in ${files.length} changed file(s)`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]);
