import { afterEach, describe, expect, it, vi } from "vitest";
import { isDoorReturnTo } from "@/lib/doorLink";
import { isTaskReturnTo } from "@/lib/auth-otp-routing";
import { resumeSkips } from "@/lib/resumeOnSignIn";
import {
  callbackErrorCopy,
  continueAsLanding,
  isOtpSignupDisabledError,
  landingPathAfterAuth,
  SIGNED_IN_LANDING_PATH,
  normalizeLandingRole,
  shouldHonorReturnTo,
} from "@/lib/auth-otp-routing";
import type { SidesFacts } from "@/lib/accountRouting";

const door = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/featureFlags", async (orig) => {
  const m = await orig<typeof import("@/lib/featureFlags")>();
  return { ...m, flags: { ...m.flags, get organiserDoor() { return door.on; } } };
});

describe("isOtpSignupDisabledError", () => {
  it("matches the GoTrue 422 otp_disabled code", () => {
    expect(isOtpSignupDisabledError({ status: 422, code: "otp_disabled", message: "Signups not allowed for otp" })).toBe(true);
  });

  it("matches on the message when the code is missing", () => {
    expect(isOtpSignupDisabledError({ message: "Signups not allowed for otp" })).toBe(true);
    expect(isOtpSignupDisabledError(new Error("Signup not allowed"))).toBe(true);
  });

  it("does not match other errors or non-errors", () => {
    expect(isOtpSignupDisabledError({ code: "over_email_send_rate_limit", message: "rate limited" })).toBe(false);
    expect(isOtpSignupDisabledError(new Error("network"))).toBe(false);
    expect(isOtpSignupDisabledError(null)).toBe(false);
    expect(isOtpSignupDisabledError("otp_disabled")).toBe(false);
  });
});

describe("shouldHonorReturnTo", () => {
  const rt = "/organisers/ritmo";

  it("a sign-in always honours returnTo", () => {
    expect(shouldHonorReturnTo({ returnTo: rt, isSignupFlow: false, organiserSelfServe: false })).toBe(true);
    expect(shouldHonorReturnTo({ returnTo: rt, isSignupFlow: false, organiserSelfServe: true })).toBe(true);
  });

  it("a sign-up honours returnTo once organiser self-serve is on (claim card round-trip)", () => {
    expect(shouldHonorReturnTo({ returnTo: rt, isSignupFlow: true, organiserSelfServe: true })).toBe(true);
  });

  it("a sign-up keeps the legacy create-profile routing with self-serve off", () => {
    expect(shouldHonorReturnTo({ returnTo: rt, isSignupFlow: true, organiserSelfServe: false })).toBe(false);
  });

  it("no returnTo, nothing to honour", () => {
    expect(shouldHonorReturnTo({ returnTo: null, isSignupFlow: false, organiserSelfServe: true })).toBe(false);
  });
});

describe("shouldHonorReturnTo: a ticket buyer's sign-up", () => {
  const signup = (returnTo: string, organiserSelfServe: boolean) => shouldHonorReturnTo({ returnTo, isSignupFlow: true, organiserSelfServe });
  it.each(["/account/my-tickets", "/app/tickets"])("honours %s with organiser self-serve off", (rt) => {
    expect(signup(rt, false)).toBe(true);
    expect(signup(rt, true)).toBe(true);
  });
  it.each(["/account/my-tickets/x", "/account/my-tickets?next=//evil.com", "/app/tickets/", "//evil.com", "https://evil.com", "/account", "/app/tickets#x"])("does not widen to %s", (rt) => {
    expect(signup(rt, false)).toBe(false);
  });
});

// W2 walk finding 7: "Sign in" on a public page, then sign up as an Organiser, landed back on that
// page, so the new organiser never reached /account/o. A plain public browse page gives way to the
// organiser landing; a claim or invite returnTo is the task itself and is kept; a sign-in is unchanged.
describe("shouldHonorReturnTo: an organiser sign-up", () => {
  const signup = (returnTo: string) => shouldHonorReturnTo({ returnTo, isSignupFlow: true, organiserSelfServe: true, organiserSignup: true });

  it.each(["/", "/parties", "/classes", "/event/abc-123", "/dancers/ana", "/bachata-london-monday", "/festivals?city=london", "/organisers", "/organisers/", "/organisers?city=london", "/join/class", "/join/class/", "/claim", "/claim/", "/join/a/abc"])(
    "a plain public page (%s) gives way to /account/o",
    (rt) => {
      expect(signup(rt)).toBe(false);
    },
  );

  it.each([
    "/organisers/ritmo?claim=1",
    "/event/abc-123?claim=1",
    "/organisers/ritmo",
    "/join/class/abc",
    "/claim/tok",
    "/claim/teacher/x",
    "/claim/teacher-link/x",
    "/invite/tok-1",
    "/invite?token=tok-1",
    "/account/o/events/s1",
    "/finish-profile?returnTo=%2Faccount%2Fo",
  ])("a claim, invite or account returnTo (%s) is kept", (rt) => {
    expect(signup(rt)).toBe(true);
  });

  it("a sign-in is unchanged, whatever the role", () => {
    expect(shouldHonorReturnTo({ returnTo: "/parties", isSignupFlow: false, organiserSelfServe: true, organiserSignup: true })).toBe(true);
  });

  it("a dancer sign-up is unchanged", () => {
    expect(shouldHonorReturnTo({ returnTo: "/parties", isSignupFlow: true, organiserSelfServe: true, organiserSignup: false })).toBe(true);
  });
});

describe("callbackErrorCopy", () => {
  // Arc 1 flow 9b: the approved, shorter words; each ends on what the person can do.
  it.each([
    ["expired", "That sign-in link has run out. Enter your email and we will send a new one."],
    ["invalid", "That sign-in link did not work. Enter your email and we will send a new one."],
    ["timeout", "Signing in took too long. Enter your email and we will send a new one."],
    ["manual", "To sign in, enter your email and we'll send you a link."],
  ])("explains %s", (reason, copy) => {
    expect(callbackErrorCopy(reason)).toBe(copy);
  });

  it("shows nothing for no reason or an unknown one", () => {
    expect(callbackErrorCopy(null)).toBeNull();
    expect(callbackErrorCopy("")).toBeNull();
    expect(callbackErrorCopy("<script>")).toBeNull();
  });
});

describe("landingPathAfterAuth (no returnTo)", () => {
  const on = { organiserSelfServe: true };

  // Owner workflow 2026-10-15: /account/continue reads the person's sides and
  // goes straight to the only one, or shows "Continue as...".
  it("sends every sign-in to /account/continue, whatever role the metadata carries", () => {
    for (const role of [null, "dancer", "organiser", "teacher", "dj"]) {
      expect(landingPathAfterAuth({ ...on, role, isSignup: false })).toBe(SIGNED_IN_LANDING_PATH);
    }
    expect(SIGNED_IN_LANDING_PATH).toBe("/account/continue");
  });

  it("sends a dancer sign-up to /account/continue (the dancer app's onboarding follows)", () => {
    expect(landingPathAfterAuth({ ...on, role: "dancer", isSignup: true })).toBe(SIGNED_IN_LANDING_PATH);
    expect(landingPathAfterAuth({ ...on, role: null, isSignup: true })).toBe(SIGNED_IN_LANDING_PATH);
  });

  it.each(["organiser", "teacher", "dj", "vendor", "videographer"])("sends a %s sign-up to the organiser onboarding, as before", (role) => {
    expect(landingPathAfterAuth({ ...on, role, isSignup: true })).toBe("/account/o");
  });

  it("lands every role home with the flag off (the create-* pages are retired)", () => {
    const off = { organiserSelfServe: false };
    expect(landingPathAfterAuth({ ...off, role: "organiser" })).toBe("/");
    expect(landingPathAfterAuth({ ...off, role: "videographer" })).toBe("/");
    // /profile was unrouted 2026-09-12 (a 404): the rest land home.
    expect(landingPathAfterAuth({ ...off, role: "dancer" })).toBe("/");
    expect(landingPathAfterAuth({ ...off, role: "dj" })).toBe("/");
    expect(landingPathAfterAuth({ ...off, role: null })).toBe("/");
  });
});

describe("normalizeLandingRole", () => {
  it("normalises role strings and drops non-strings", () => {
    expect(normalizeLandingRole(" Dancer ")).toBe("dancer");
    expect(normalizeLandingRole("")).toBeNull();
    expect(normalizeLandingRole(undefined)).toBeNull();
    expect(normalizeLandingRole(3)).toBeNull();
  });
});

describe("shouldHonorReturnTo: a door invite link (organiser R4 slice a)", () => {
  const link = `/door/join/${"c".repeat(64)}`;
  it.each([
    ["sign-up, organiser flags off", { isSignupFlow: true, organiserSelfServe: false }, true],
    ["sign-up, organiser sign-up", { isSignupFlow: true, organiserSelfServe: true, organiserSignup: true }, true],
    ["sign-in", { isSignupFlow: false, organiserSelfServe: false }, true],
  ] as const)("%s comes back to the link", (_n, f, want) => {
    expect(shouldHonorReturnTo({ returnTo: link, ...f })).toBe(want);
  });
  it("only a real link shape is honoured by that rule", () => {
    expect(shouldHonorReturnTo({ returnTo: "/door/join/nope", isSignupFlow: true, organiserSelfServe: false })).toBe(false);
    expect(shouldHonorReturnTo({ returnTo: "/door/not-a-uuid", isSignupFlow: true, organiserSelfServe: false })).toBe(false);
  });
  it("a raffle door link comes back to itself, and only that exact shape", () => {
    const tok = "a".repeat(24);
    const ok = (r: string) => shouldHonorReturnTo({ returnTo: r, isSignupFlow: true, organiserSelfServe: false });
    expect(ok(`/raffle/door/${tok}`)).toBe(true);
    expect(isDoorReturnTo(`/raffle/door/${tok}`)).toBe(true);
    for (const bad of ["/raffle/door/x", `/raffle/door/${tok}/more`, `/raffle/door/${tok}?a=1`]) {
      expect(isDoorReturnTo(bad)).toBe(false);
      expect(ok(bad)).toBe(false);
    }
  });
  it("a ticket link comes back to the same ticket for a sign-in, a sign-up and an organiser sign-up, and only that exact shape", () => {
    for (const hex of ["ab".repeat(32), "AB".repeat(32)]) {
      expect(isDoorReturnTo(`/t/${hex}`)).toBe(true);
      expect(resumeSkips(`/t/${hex}`)).toBe(true);
      for (const organiserSignup of [false, true]) for (const isSignupFlow of [false, true]) {
        expect(shouldHonorReturnTo({ returnTo: `/t/${hex}`, isSignupFlow, organiserSelfServe: true, organiserSignup })).toBe(true);
      }
    }
    for (const bad of ["/t/", "/t/abc", `/t/${"g".repeat(64)}`, `/t/${"a".repeat(65)}`, `/t/${"a".repeat(64)}/x`, `/t/${"a".repeat(64)}?a=1`, `//t/${"a".repeat(64)}`]) {
      expect(isDoorReturnTo(bad), bad).toBe(false);
    }
  });
  it("the seat-only door screen comes back too (its AuthGuard sends people to sign in)", () => {
    expect(shouldHonorReturnTo({ returnTo: "/door/11111111-1111-4111-8111-111111111111", isSignupFlow: true, organiserSelfServe: false })).toBe(true);
  });
});

// Review 3574 N2: with the front door on, only an "organiser" account is organiser intent.
describe("continueAsLanding: account type, no page", () => {
  afterEach(() => { door.on = false; });
  const facts = (userType: string, dancer: SidesFacts["dancer"]) => ({
    organisers: [], dancer, areaAllowed: true, dancerFace: null, organiserIntent: true, userType,
    openRequestCount: 0, isAdmin: false, deletion: null,
  });
  const at = (on: boolean, userType: string, dancer: SidesFacts["dancer"], p3Live: boolean) => {
    door.on = on;
    return continueAsLanding(facts(userType, dancer), p3Live);
  };
  const cases = ["teacher", "dj", "vendor"].flatMap((role) =>
    (["complete", "incomplete", "no_profile"] as const).flatMap((dancer) => [true, false].map((p3) => [role, dancer, p3] as const)));

  it.each(cases)("%s, dancer %s, P3 %s: the door switch changes nothing but never picks the door", (role, dancer, p3) => {
    const on = at(true, role, dancer, p3);
    expect(JSON.stringify(on)).not.toContain("add-events");
    expect(on).toEqual(at(false, role, dancer, p3));
  });

  it.each(["complete", "incomplete", "no_profile"] as const)("organiser, dancer %s: the door when on, not when off", (dancer) => {
    expect(at(true, "organiser", dancer, true)).toEqual({ kind: "go", to: "/add-events" });
    expect(JSON.stringify(at(false, "organiser", dancer, true))).not.toContain("add-events");
  });
});

describe("isTaskReturnTo: a ticket link", () => {
  it("a new organiser sign-up still returns to the ticket", () => {
    expect(isTaskReturnTo(`/t/${"a".repeat(64)}`)).toBe(true);
    expect(isTaskReturnTo("/t/abc")).toBe(false);
  });
});
