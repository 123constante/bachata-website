// Cloudflare stage C: scripts/cf-deploy-env.mjs (env split) and the
// deploy-cloudflare.yml / post-merge-prod-alarm.yml workflow text.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parse as parseYaml } from "yaml";
// @ts-expect-error untyped .mjs script
import * as cfEnv from "../scripts/cf-deploy-env.mjs";

const ROOT = path.resolve(__dirname, "..");
const SCRIPT = path.join(ROOT, "scripts/cf-deploy-env.mjs");
const WF = readFileSync(path.join(ROOT, ".github/workflows/deploy-cloudflare.yml"), "utf8");
const ALARM = readFileSync(path.join(ROOT, ".github/workflows/post-merge-prod-alarm.yml"), "utf8");

const SECRET_A = "sbp_service_\u00e9_value_9f3a";
const SECRET_B = "anon-key-1c2d";
const MULTI = "-----BEGIN KEY-----\nline2 with 'quote' and \"dq\"\nline3 $HOME `x`\n-----END KEY-----";
/** Backslashes and a quote, written raw by the CLI; \t and \\ must survive as typed. */
const BACKSLASH = 'a\\d\\tz\\\\q"x';
const JSON_VAL = '{"a":1,"b":["x","y"]}';
const SENS = "[SENSITIVE]";

/**
 * What vercel@64.7.0 writes (dist/chunks/chunk-QW4W2UB6.js):
 * `${key}="${escapeValue(value)}"`, escapeValue replacing ONLY newline and CR.
 * Quotes and backslashes go out raw. Sensitive values come back as "[SENSITIVE]".
 */
const cliLine = (k: string, v: string) => `${k}="${v.replace(/\n/g, "\\n").replace(/\r/g, "\\r")}"`;
const cliFile = (o: Record<string, string>) =>
  ["# Created by Vercel CLI", ...Object.entries(o).map(([k, v]) => cliLine(k, v)), ""].join("\n");

const PULLED = cliFile({
  SUPABASE_URL: "https://stsd.example.supabase.co",
  SUPABASE_ANON_KEY: SECRET_B,
  SUPABASE_SERVICE_ROLE_KEY: SECRET_A,
  REVALIDATE_SECRET: BACKSLASH,
  OG_BAKE_SECRET: MULTI,
  OG_WHOLE_FLYER_EVENT_IDS: JSON_VAL,
  HOME_ON_ROOT: "true",
  IO_HEALTH_SECRET: "",
  VITE_ENABLE_NAV_V3: "true",
  VITE_WITH_QUOTE: 'say "hi"',
  SITE_URL: "https://www.bachatacalendar.co.uk",
  VERCEL_OIDC_TOKEN: "oidc-should-be-dropped",
  VERCEL_ENV: "development",
  LONDON_301: "line one\nline two",
});

function run(args: string[], env: Record<string, string> = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", ...env },
  });
}

function tmpFiles(content: string) {
  const dir = mkdtempSync(path.join(tmpdir(), "cfenv-"));
  const input = path.join(dir, ".env.production.local");
  writeFileSync(input, content);
  return { dir, input, build: path.join(dir, "build.env"), secrets: path.join(dir, "secrets.json") };
}

describe("parseDotenv", () => {
  it("reads the vercel@64.7.0 shape: raw quotes, JSON, raw backslashes, \\n expanded", () => {
    const m = cfEnv.parseDotenv(PULLED) as Map<string, string>;
    expect(m.get("OG_BAKE_SECRET")).toBe(MULTI);
    expect(m.get("REVALIDATE_SECRET")).toBe(BACKSLASH);
    expect(m.get("OG_WHOLE_FLYER_EVENT_IDS")).toBe(JSON_VAL);
    expect(m.get("VITE_WITH_QUOTE")).toBe('say "hi"');
    expect(m.get("HOME_ON_ROOT")).toBe("true");
    expect(m.get("SITE_URL")).toBe("https://www.bachatacalendar.co.uk");
    expect(m.get("LONDON_301")).toBe("line one\nline two");
    expect(m.get("IO_HEALTH_SECRET")).toBe("");
    expect(cfEnv.parseDotenv(cliFile({ CR: "a\rb" })).get("CR")).toBe("a\rb");
  });
  it("still reads single quotes, bare values, export and trailing comments", () => {
    const t = cfEnv.parseDotenv("A='single \\n # not a comment'\nB=true # c\nexport C=https://x.example\n");
    expect(t.get("A")).toBe("single \\n # not a comment");
    expect(t.get("B")).toBe("true");
    expect(t.get("C")).toBe("https://x.example");
  });
  it("handles CRLF files", () => {
    expect(cfEnv.parseDotenv('A="x\\ny"\r\nB=z\r\n').get("A")).toBe("x\ny");
  });
  it("rejects an unterminated quote and junk lines, naming no value", () => {
    expect(() => cfEnv.parseDotenv('A="never closed')).toThrow(/A: unterminated/);
    expect(() => cfEnv.parseDotenv("just junk")).toThrow(/line 1/);
  });
});

describe("splitEnv", () => {
  const pulledFile = () => cfEnv.parseDotenv(PULLED);
  it("puts only runtime names in the secrets, and omits empties", () => {
    const r = cfEnv.splitEnv(pulledFile(), {});
    expect(Object.keys(r.secrets).sort()).toEqual(
      ["HOME_ON_ROOT", "LONDON_301", "OG_BAKE_SECRET", "OG_WHOLE_FLYER_EVENT_IDS", "REVALIDATE_SECRET", "SITE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL"],
    );
    expect(r.secrets).not.toHaveProperty("IO_HEALTH_SECRET");
    expect(r.secrets).not.toHaveProperty("VITE_ENABLE_NAV_V3");
    expect(r.missing).toEqual(["IO_HEALTH_SECRET"]);
    expect(r.code).toBe(0);
  });
  it("build values drop VERCEL_* and empties, keep VITE_* and the rest", () => {
    const r = cfEnv.splitEnv(pulledFile(), {});
    expect(r.build.has("VITE_ENABLE_NAV_V3")).toBe(true);
    expect(r.build.has("SUPABASE_URL")).toBe(true);
    expect(r.build.has("VERCEL_OIDC_TOKEN")).toBe(false);
    expect(r.build.has("VERCEL_ENV")).toBe(false);
    expect(r.build.has("IO_HEALTH_SECRET")).toBe(false);
  });
  it("falls back to the GitHub secret only for the GITHUB_FALLBACK names, only when empty", () => {
    const p = cfEnv.parseDotenv('SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\nIO_HEALTH_SECRET=""\nOG_BAKE_SECRET=""\nHOME_ON_ROOT=""\n');
    const r = cfEnv.splitEnv(p, { IO_HEALTH_SECRET: "gh-io", OG_BAKE_SECRET: "gh-og", SUPABASE_SERVICE_ROLE_KEY: "gh-sr", HOME_ON_ROOT: "gh-h" });
    expect(r.secrets.IO_HEALTH_SECRET).toBe("gh-io");
    expect(r.secrets.SUPABASE_SERVICE_ROLE_KEY).toBe("gh-sr");
    expect(r.secrets.OG_BAKE_SECRET).toBe("gh-og");
    expect(r.secrets).not.toHaveProperty("HOME_ON_ROOT");
    const pulledWins = cfEnv.splitEnv(cfEnv.parseDotenv("IO_HEALTH_SECRET=pulled\n"), { IO_HEALTH_SECRET: "gh" });
    expect(pulledWins.secrets.IO_HEALTH_SECRET).toBe("pulled");
  });
  it("SUPABASE_SERVICE_KEY satisfies the service-role want", () => {
    const r = cfEnv.splitEnv(cfEnv.parseDotenv("SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\nSUPABASE_SERVICE_KEY=s\n"), {});
    expect(r.missing).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
  it.each([
    ["no SUPABASE_URL", "SUPABASE_ANON_KEY=k\n", {}, 1],
    ["no SUPABASE_ANON_KEY", "SUPABASE_URL=u\n", {}, 1],
    ["empty SUPABASE_URL", 'SUPABASE_URL=""\nSUPABASE_ANON_KEY=k\n', {}, 1],
    ["no REVALIDATE_SECRET, origin off", "SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\n", {}, 0],
    ["no REVALIDATE_SECRET, origin on", "SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\n", { CF_VERCEL_ORIGIN: "1" }, 1],
    ["REVALIDATE_SECRET set, origin on", "SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\nREVALIDATE_SECRET=r\n", { CF_VERCEL_ORIGIN: "1" }, 0],
  ])("exit code: %s", (_label, text, env, code) => {
    expect(cfEnv.splitEnv(cfEnv.parseDotenv(text), env).code).toBe(code);
  });
});

describe("the [SENSITIVE] placeholder is never a value", () => {
  const base = { SUPABASE_URL: "u", SUPABASE_ANON_KEY: "k" };
  const pulledWith = (o: Record<string, string>) => cfEnv.parseDotenv(cliFile({ ...base, ...o }));
  it("is treated as empty in both outputs, listed by name, and the GitHub fallback fires", () => {
    const r = cfEnv.splitEnv(pulledWith({
      SUPABASE_SERVICE_ROLE_KEY: SENS, OG_BAKE_SECRET: SENS, IO_HEALTH_SECRET: SENS,
      REVALIDATE_SECRET: SENS, SERVER_ONLY_THING: SENS, PLAIN_EMPTY: "",
    }), { IO_HEALTH_SECRET: "gh-io" });
    expect(r.code).toBe(0);
    expect(r.secrets).toEqual({ SUPABASE_URL: "u", SUPABASE_ANON_KEY: "k", IO_HEALTH_SECRET: "gh-io" });
    expect(JSON.stringify(r.secrets)).not.toContain(SENS);
    expect([...r.build.values()]).not.toContain(SENS);
    expect(r.build.has("SERVER_ONLY_THING")).toBe(false);
    expect([...r.placeholders].sort()).toEqual(
      ["IO_HEALTH_SECRET", "OG_BAKE_SECRET", "REVALIDATE_SECRET", "SERVER_ONLY_THING", "SUPABASE_SERVICE_ROLE_KEY"],
    );
    expect(r.empty).toEqual(["PLAIN_EMPTY"]);
    expect(r.missing).toEqual(expect.arrayContaining(["SUPABASE_SERVICE_ROLE_KEY", "OG_BAKE_SECRET", "REVALIDATE_SECRET"]));
  });
  it.each([
    ["SUPABASE_URL placeholder", { SUPABASE_URL: SENS }, {}, 1],
    ["REVALIDATE_SECRET placeholder, origin on", { REVALIDATE_SECRET: SENS }, { CF_VERCEL_ORIGIN: "1" }, 1],
    ["REVALIDATE_SECRET placeholder, origin off", { REVALIDATE_SECRET: SENS }, {}, 0],
    ["VITE_* build flag placeholder", { VITE_ENABLE_X: SENS }, {}, 1],
    ["VITE_* runtime name placeholder", { VITE_ENABLE_TEACHER_DETAIL: SENS }, {}, 1],
    ["VITE_* the workflow sets itself", { VITE_VERCEL_ENV: SENS }, {}, 0],
  ])("exit code: %s", (_label, o, env, code) => {
    expect(cfEnv.splitEnv(pulledWith(o), env).code).toBe(code);
  });
  it("the CLI names placeholders and empties, writes no placeholder, fails on a VITE_* one", () => {
    const t = tmpFiles(cliFile({ ...base, OG_BAKE_SECRET: SENS, PLAIN_EMPTY: "", OTHER_EMPTY: "", VITE_ENABLE_X: SENS }));
    const r = run(["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets], { CF_VERCEL_ORIGIN: "1", IO_HEALTH_SECRET: "real-gh-value" });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/placeholder.*\(2\): OG_BAKE_SECRET, VITE_ENABLE_X$/m);
    expect(r.stdout).toMatch(/empty in the pull \(2\): OTHER_EMPTY, PLAIN_EMPTY$/m);
    expect(r.stderr).toMatch(/FAILED: .*VITE_ENABLE_X/);
    expect(r.stderr).toMatch(/FAILED: .*REVALIDATE_SECRET/);
    expect(readFileSync(t.secrets, "utf8")).not.toContain(SENS);
    expect(readFileSync(t.build, "utf8")).not.toContain(SENS);
    expect(JSON.parse(readFileSync(t.secrets, "utf8")).IO_HEALTH_SECRET).toBe("real-gh-value");
  });
});

describe("CLI", () => {
  it("writes both files, prints names only, never a value", () => {
    const t = tmpFiles(PULLED);
    const r = run(["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets]);
    expect(r.status).toBe(0);
    const out = r.stdout + r.stderr;
    for (const v of [SECRET_A, SECRET_B, BACKSLASH, JSON_VAL, "BEGIN KEY", "stsd.example", "oidc-should"]) {
      expect(out).not.toContain(v);
    }
    expect(out).toMatch(/runtime secrets \(9\): .*SUPABASE_ANON_KEY/);
    expect(out).toMatch(/^MISSING: IO_HEALTH_SECRET$/m);
    const secrets = JSON.parse(readFileSync(t.secrets, "utf8"));
    expect(secrets.OG_BAKE_SECRET).toBe(MULTI);
    expect(secrets.SUPABASE_SERVICE_ROLE_KEY).toBe(SECRET_A);
    expect(secrets.REVALIDATE_SECRET).toBe(BACKSLASH);
    expect(secrets.OG_WHOLE_FLYER_EVENT_IDS).toBe(JSON_VAL);
    expect(statSync(t.secrets).mode & 0o077).toBe(0);
  });
  it("the build file round-trips through sh (quotes, $, backticks, newlines)", () => {
    const t = tmpFiles(PULLED);
    run(["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets]);
    const sh = spawnSync("sh", ["-c", `set -a; . "${t.build}"; set +a; printf '%s' "$OG_BAKE_SECRET"`], { encoding: "utf8" });
    expect(sh.stdout).toBe(MULTI);
    const sh2 = spawnSync("sh", ["-c", `. "${t.build}"; printf '%s|%s|%s|%s' "$VITE_WITH_QUOTE" "$REVALIDATE_SECRET" "$OG_WHOLE_FLYER_EVENT_IDS" "\${VERCEL_OIDC_TOKEN:-unset}"`], { encoding: "utf8" });
    expect(sh2.stdout).toBe(`say "hi"|${BACKSLASH}|${JSON_VAL}|unset`);
  });
  it("exit 1 with a named FAILED line when SUPABASE_URL is missing", () => {
    const t = tmpFiles("SUPABASE_ANON_KEY=k\n");
    const r = run(["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/FAILED: .*SUPABASE_URL/);
  });
  it("exit 1 when CF_VERCEL_ORIGIN=1 and REVALIDATE_SECRET is missing", () => {
    const t = tmpFiles("SUPABASE_URL=u\nSUPABASE_ANON_KEY=k\n");
    const args = ["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets];
    expect(run(args).status).toBe(0);
    expect(run(args, { CF_VERCEL_ORIGIN: "1" }).status).toBe(1);
  });
  it("exit 2 on bad arguments or an unreadable/malformed input, value not echoed", () => {
    expect(run([]).status).toBe(2);
    expect(run(["--in"]).status).toBe(2);
    expect(run(["--nope", "x"]).status).toBe(2);
    const t = tmpFiles(`A="${SECRET_A}`);
    const r = run(["--in", t.input, "--build-out", t.build, "--secrets-out", t.secrets]);
    expect(r.status).toBe(2);
    expect(r.stdout + r.stderr).not.toContain(SECRET_A);
    expect(run(["--in", "/nonexistent/x", "--build-out", t.build, "--secrets-out", t.secrets]).status).toBe(2);
  });
});

/** Every process.env name server code reads at run time (the brief's grep). */
function serverEnvReads(): Set<string> {
  const names = new Set<string>();
  const walk = (dir: string, out: string[]) => {
    for (const n of readdirSync(dir)) {
      const p = path.join(dir, n);
      if (statSync(p).isDirectory()) {
        if (n === "__tests__" || n === "node_modules") continue;
        walk(p, out);
      } else if (/\.(ts|tsx|mjs|js)$/.test(n) && !/\.test\./.test(n)) {
        out.push(p);
      }
    }
    return out;
  };
  const files = [
    ...walk(path.join(ROOT, "app"), []),
    ...walk(path.join(ROOT, "workers"), []),
    ...walk(path.join(ROOT, "api"), []),
    ...walk(path.join(ROOT, "src/lib"), []),
    path.join(ROOT, "middleware.ts"),
  ];
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/process\.env\.([A-Z_][A-Z0-9_]*)/g)) names.add(m[1]);
    // Helpers that take `env = process.env` and read env.NAME.
    if (/env[^=\n]*=\s*process\.env\b/.test(src)) {
      for (const m of src.matchAll(/\benv\.([A-Z_][A-Z0-9_]*)/g)) names.add(m[1]);
    }
  }
  return names;
}

describe("runtime name list cannot drift", () => {
  it("every server process.env read is uploaded or excluded with a reason", () => {
    const listed = new Set([...cfEnv.RUNTIME_NAMES, ...Object.keys(cfEnv.NOT_RUNTIME)]);
    const unlisted = [...serverEnvReads()].filter((n) => !listed.has(n)).sort();
    expect(unlisted).toEqual([]);
  });
  it("no name is both uploaded and excluded, and the lists only name real reads", () => {
    const reads = serverEnvReads();
    for (const n of cfEnv.RUNTIME_NAMES) expect(n in cfEnv.NOT_RUNTIME).toBe(false);
    for (const n of [...cfEnv.RUNTIME_NAMES, ...Object.keys(cfEnv.NOT_RUNTIME)]) expect(reads.has(n)).toBe(true);
  });
});

type Step = { name?: string; uses?: string; run?: string; if?: string; env?: Record<string, string> };

describe("deploy-cloudflare.yml", () => {
  const wf = parseYaml(WF);
  const job = wf.jobs["deploy-cloudflare"];
  const steps: Step[] = job.steps;
  const idx = (re: RegExp) => steps.findIndex((s) => re.test(s.run ?? ""));

  it("is named Deploy Cloudflare (the alarm matches on the name)", () => {
    expect(wf.name).toBe("Deploy Cloudflare");
  });
  it("runs on main only, push gated by CF_DEPLOY_ENABLED, manual always", () => {
    expect(wf.on.push.branches).toEqual(["main"]);
    expect(wf.on).toHaveProperty("workflow_dispatch");
    expect(job.if).toContain("github.ref == 'refs/heads/main'");
    expect(job.if).toContain("github.event_name == 'workflow_dispatch' || vars.CF_DEPLOY_ENABLED == 'true'");
  });
  it("uses the trusted environment and its own concurrency group", () => {
    expect(job.environment.name).toBe("trusted");
    expect(wf.concurrency.group).toBe("deploy-cloudflare");
    expect(wf.concurrency["cancel-in-progress"]).toBe(false);
  });
  it("pins actions and the Vercel CLI", () => {
    for (const s of steps.filter((x) => x.uses)) expect(s.uses).toMatch(/@v\d+$/);
    expect(WF).toContain("vercel@64.7.0");
  });
  it("skips (green) when a secret or the account id is missing, or main moved on", () => {
    const check = steps[0].run ?? "";
    for (const n of ["VERCEL_TOKEN", "VERCEL_ORG_ID", "VERCEL_PROJECT_ID", "CLOUDFLARE_DEPLOY_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) {
      expect(check).toContain(n);
    }
    expect(check).toContain("::notice");
    expect(check).toContain("main moved on");
  });
  it("deploys with the deploy token, not the purge-only token", () => {
    const deploy = steps.find((s) => /wrangler deploy/.test(s.run ?? ""))!;
    expect(deploy.env?.CLOUDFLARE_API_TOKEN).toBe("${{ secrets.CLOUDFLARE_DEPLOY_TOKEN }}");
    expect(WF).not.toContain("secrets.CLOUDFLARE_API_TOKEN");
  });
  it("order: pull, split, build (CF_WORKERS=1), carry, then deploy with the secrets file", () => {
    const pull = idx(/vercel pull --yes --environment=production/);
    const split = idx(/cf-deploy-env\.mjs/);
    const build = idx(/npm run build/);
    const carry = idx(/cf-carry-assets\.mjs --from https:\/\/www\.bachatacalendar\.co\.uk/);
    const deploy = idx(/wrangler deploy/);
    expect([pull, split, build, carry, deploy].every((i) => i >= 0)).toBe(true);
    expect(pull < split && split < build && build < carry && carry < deploy).toBe(true);
    expect(steps[deploy].run).toContain("--secrets-file");
    const b = steps[build].run ?? "";
    for (const v of ["CF_WORKERS=1", "VERCEL_ENV=production", 'VERCEL_DEPLOYMENT_ID="cf-${SHA}-${RUN_ID}-${RUN_ATTEMPT}"', 'VERCEL_GIT_COMMIT_SHA="$SHA"', "--max-old-space-size=6144"]) {
      expect(b).toContain(v);
    }
  });
  it("build values never reach $GITHUB_ENV", () => {
    expect(WF).not.toMatch(/cf-build\.env[^\n]*GITHUB_ENV|GITHUB_ENV[^\n]*cf-build/);
  });
  it("never sets CF_HOST_OVERRIDE or global_fetch_strictly_public", () => {
    const code = WF.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
    expect(code).not.toContain("CF_HOST_OVERRIDE");
    expect(code).not.toContain("global_fetch_strictly_public");
  });
  it("CF_VERCEL_ORIGIN:1 only when the variable is 1; purge + smoke then, workers.dev smoke otherwise", () => {
    const deploy = steps[idx(/wrangler deploy/)].run ?? "";
    expect(deploy).toMatch(/if \[ "\$\{CF_VERCEL_ORIGIN:-\}" = "1" \]; then vars\+=\(--var CF_VERCEL_ORIGIN:1\)/);
    const post = steps.find((s) => /cloudflare-purge-on-deploy\.yml/.test(s.run ?? ""))!;
    expect(post.if).toContain("env.CF_VERCEL_ORIGIN == '1'");
    expect(post.run).toContain("prod-smoke.yml");
    const smoke = steps.find((s) => /\/terms/.test(s.run ?? ""))!;
    expect(smoke.if).toContain("env.CF_VERCEL_ORIGIN != '1'");
    expect(smoke.run).toMatch(/x-frame-options/i);
  });
});

describe("post-merge-prod-alarm.yml reacts to Deploy Cloudflare", () => {
  const wf = parseYaml(ALARM);
  const brake = wf.jobs.brake;
  it("listens for the Deploy Cloudflare workflow_run", () => {
    expect(wf.on.workflow_run.workflows).toContain("Deploy Cloudflare");
  });
  it("only red conclusions trip it (skipped/green do not)", () => {
    expect(brake.if).toContain('["failure","timed_out","startup_failure"]');
    expect(brake.if).not.toContain("skipped");
  });
  it("a Worker red with no CF_VERCEL_ORIGIN raises an issue only: no auto-merge brake", () => {
    expect(brake.env.CF_ONLY).toContain("github.event.workflow_run.name == 'Deploy Cloudflare'");
    expect(brake.env.CF_ONLY).toContain("vars.CF_VERCEL_ORIGIN != '1'");
    const steps: Step[] = brake.steps;
    const disable = steps.find((s) => s.name === "Disable auto-merge on every open PR")!;
    expect(disable.if).toBe("env.CF_ONLY != 'true'");
    const cfIssue = steps.find((s) => /cloudflare-deploy-red/.test(s.run ?? ""))!;
    expect(cfIssue.if).toBe("env.CF_ONLY == 'true'");
    const prodIssue = steps.find((s) => s.name === "Open or update the alarm issue")!;
    expect(prodIssue.if).toBe("env.CF_ONLY != 'true'");
  });
  it("never rolls anything back", () => {
    expect(ALARM).not.toMatch(/vercel rollback|wrangler rollback/);
  });
});
