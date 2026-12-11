/**
 * City-home 1a-fix: pins the REAL root loader's HOME_ON_ROOT line (app/root.tsx).
 * Flag on + www-style host = { homeOnRoot: true }; flag on + event/organiser
 * sub-address = null; flag off = null.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loader } from "./root";

const run = (host: string) =>
  loader({ request: new Request(`https://${host}/`, { headers: { host } }) });

describe("root loader HOME_ON_ROOT", () => {
  beforeEach(() => {
    delete process.env.HOME_ON_ROOT;
    delete process.env.LONDON_301;
  });
  afterEach(() => {
    delete process.env.HOME_ON_ROOT;
    delete process.env.LONDON_301;
  });

  it("flag on + www / apex / preview host = homeOnRoot true", () => {
    process.env.HOME_ON_ROOT = "true";
    for (const h of ["www.bachatacalendar.co.uk", "bachatacalendar.co.uk", "x.vercel.app"]) {
      expect(run(h)).toEqual({ homeOnRoot: true });
    }
  });

  it("flag on + event / organiser sub-address = null (not the home page)", () => {
    process.env.HOME_ON_ROOT = "true";
    expect(run("lounge.bachatacalendar.co.uk")).toBeNull();
  });

  it("flag off = null on every host", () => {
    for (const h of ["www.bachatacalendar.co.uk", "lounge.bachatacalendar.co.uk"]) {
      expect(run(h)).toBeNull();
    }
  });

  it("LONDON_301 on, HOME_ON_ROOT off (rollback) = homeOnRoot true on www, so the clientLoader never 307s", () => {
    process.env.LONDON_301 = "true";
    expect(run("www.bachatacalendar.co.uk")).toEqual({ homeOnRoot: true });
    expect(run("lounge.bachatacalendar.co.uk")).toBeNull();
  });
});
