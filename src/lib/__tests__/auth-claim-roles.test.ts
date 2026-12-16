// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  claimLinkToken,
  applyClaimRoleChoice,
  EMPTY_CLAIM_CHOICE,
  readClaimRoleChoice,
  recordClaimRoleTap,
  writeClaimRoleChoice,
  type ClaimRoleChoice,
  initialClaimSignupRoles,
  loadClaimSignupRoles,
  withClaimRoles,
  type SignupRole,
} from "@/lib/auth-otp-routing";

const RT = "/claim/teacher-link/tok123";
const ON = { claimAnyone: true, teacherClaimSignup: true };
const OFF = { claimAnyone: false, teacherClaimSignup: true };
const BOTH_OFF = { claimAnyone: false, teacherClaimSignup: false };
const DANCER: SignupRole[] = ["dancer"];

/** What the roles step shows after the peek, the way Auth.tsx runs it. */
const afterPeek = async (peek: Parameters<typeof loadClaimSignupRoles>[1], choice: ClaimRoleChoice = EMPTY_CLAIM_CHOICE) => {
  const start = applyClaimRoleChoice(initialClaimSignupRoles(DANCER, RT, ON), null, choice);
  const roles = await loadClaimSignupRoles(RT, peek);
  return applyClaimRoleChoice(start, roles, choice);
};

describe("claim link sign-up roles (claim anyone)", () => {
  it("reads the token from a claim returnTo only", () => {
    expect(claimLinkToken(RT)).toBe("tok123");
    expect(claimLinkToken(`${RT}?x=1`)).toBe("tok123");
    expect(claimLinkToken("/claim/teacher/tok123")).toBeNull();
    expect(claimLinkToken("/events")).toBeNull();
    expect(claimLinkToken(null)).toBeNull();
  });

  it("maps claim roles to sign-up roles in screen order, kept with the default", () => {
    expect(withClaimRoles(DANCER, ["djing"])).toEqual(["dancer", "dj"]);
    expect(withClaimRoles(["organiser"], ["teaching", "dancing"])).toEqual(["dancer", "organiser", "teacher"]);
    expect(withClaimRoles(DANCER, ["unknown"])).toEqual(["dancer"]);
  });

  it("DJ-only profile: Teacher not ticked, DJ and Dancer ticked", async () => {
    expect(await afterPeek(async () => ({ status: "open", roles: ["djing"] }))).toEqual(["dancer", "dj"]);
  });

  it("all three roles ticked", async () => {
    expect(await afterPeek(async () => ({ status: "open", roles: ["teaching", "djing", "dancing"] }))).toEqual([
      "dancer",
      "teacher",
      "dj",
    ]);
  });

  it("peek error: Dancer only", async () => {
    expect(await afterPeek(async () => { throw new Error("network"); })).toEqual(["dancer"]);
  });

  it.each(["used", "revoked", "expired", "invalid"])("link %s: Dancer only", async (status) => {
    expect(await afterPeek(async () => ({ status, roles: ["teaching"] }))).toEqual(["dancer"]);
  });

  it("a tick during the load keeps the profile's roles: claim roles + ticked - unticked", async () => {
    let choice = recordClaimRoleTap(EMPTY_CLAIM_CHOICE, "organiser", false);
    expect(await afterPeek(async () => ({ status: "open", roles: ["djing"] }), choice)).toEqual(["dancer", "organiser", "dj"]);
    choice = recordClaimRoleTap(choice, "dancer", true);
    expect(await afterPeek(async () => ({ status: "open", roles: ["teaching", "djing"] }), choice)).toEqual([
      "organiser",
      "teacher",
      "dj",
    ]);
  });

  it("an untick is never re-added by the peek, and the last tap on a role wins", async () => {
    const off = recordClaimRoleTap(EMPTY_CLAIM_CHOICE, "teacher", true);
    expect(await afterPeek(async () => ({ status: "open", roles: ["teaching", "djing"] }), off)).toEqual(["dancer", "dj"]);
    const backOn = recordClaimRoleTap(off, "teacher", false);
    expect(backOn).toEqual({ added: ["teacher"], removed: [], confirmed: false });
  });

  it("the choice survives a reload for the same link only, and junk in storage is ignored", () => {
    sessionStorage.clear();
    const choice: ClaimRoleChoice = { added: ["organiser"], removed: ["teacher"], confirmed: true };
    writeClaimRoleChoice("tok123", choice);
    expect(readClaimRoleChoice("tok123")).toEqual(choice);
    expect(readClaimRoleChoice("other")).toEqual(EMPTY_CLAIM_CHOICE);
    sessionStorage.setItem("claim_signup_roles_v1", JSON.stringify({ token: "tok123", added: ["admin", "dj"], removed: "x", confirmed: "yes" }));
    expect(readClaimRoleChoice("tok123")).toEqual({ added: ["dj"], removed: [], confirmed: false });
    sessionStorage.setItem("claim_signup_roles_v1", "{not json");
    expect(readClaimRoleChoice("tok123")).toEqual(EMPTY_CLAIM_CHOICE);
  });

  it("switch on: no Teacher before the peek answers", () => {
    expect(initialClaimSignupRoles(DANCER, RT, ON)).toEqual(["dancer"]);
  });

  it("switch off: unchanged output (Teacher ticked with the teacher-claim switch, else the default)", () => {
    expect(initialClaimSignupRoles(DANCER, RT, OFF)).toEqual(["dancer", "teacher"]);
    expect(initialClaimSignupRoles(DANCER, RT, BOTH_OFF)).toEqual(["dancer"]);
    expect(initialClaimSignupRoles(["dancer", "dj"], "/events", OFF)).toEqual(["dancer", "dj"]);
  });

  it("non-claim returnTo: no peek call", async () => {
    const peek = vi.fn(async () => ({ status: "open", roles: ["teaching"] }));
    expect(await loadClaimSignupRoles("/events", peek)).toBeNull();
    expect(await loadClaimSignupRoles(null, peek)).toBeNull();
    expect(await loadClaimSignupRoles("/claim/teacher/tok", peek)).toBeNull();
    expect(peek).not.toHaveBeenCalled();
    await loadClaimSignupRoles(RT, peek);
    expect(peek).toHaveBeenCalledWith("tok123");
  });
});
