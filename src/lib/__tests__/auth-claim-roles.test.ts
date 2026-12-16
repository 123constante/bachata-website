// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  claimLinkToken,
  applyClaimRoleChoice,
  EMPTY_CLAIM_CHOICE,
  readClaimRoleChoice,
  recordClaimRoleTap,
  confirmClaimRoles,
  confirmedClaimRoles,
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
    const choice: ClaimRoleChoice = { added: ["organiser"], removed: ["teacher"], confirmed: true, roles: ["dancer", "organiser"] };
    writeClaimRoleChoice("tok123", choice);
    expect(readClaimRoleChoice("tok123")).toEqual(choice);
    expect(readClaimRoleChoice("other")).toEqual(EMPTY_CLAIM_CHOICE);
    sessionStorage.setItem("claim_signup_roles_v1", JSON.stringify({ token: "tok123", added: ["admin", "dj"], removed: "x", confirmed: "yes" }));
    expect(readClaimRoleChoice("tok123")).toEqual({ added: ["dj"], removed: [], confirmed: false });
    sessionStorage.setItem("claim_signup_roles_v1", "{not json");
    expect(readClaimRoleChoice("tok123")).toEqual(EMPTY_CLAIM_CHOICE);
  });

  it("fix 1: Continue stores the shown set, in screen order; an empty set is no confirmation", () => {
    expect(confirmClaimRoles(EMPTY_CLAIM_CHOICE, ["dj", "dancer"])).toEqual({ ...EMPTY_CLAIM_CHOICE, confirmed: true, roles: ["dancer", "dj"] });
    expect(confirmClaimRoles(EMPTY_CLAIM_CHOICE, [])).toEqual(EMPTY_CLAIM_CHOICE);
    expect(confirmedClaimRoles(EMPTY_CLAIM_CHOICE)).toBeNull();
  });

  it.each([
    ["answers with other roles", async () => ({ status: "open", roles: ["teaching", "djing"] })],
    ["fails", async () => { throw new Error("down"); }],
    ["says the link is used", async () => ({ status: "used", roles: [] })],
  ])("fix 2: after a reload the ticks are the confirmed set when the peek %s", async (_l, peek) => {
    sessionStorage.clear();
    writeClaimRoleChoice("tok123", confirmClaimRoles(EMPTY_CLAIM_CHOICE, ["dancer", "organiser"]));
    const reloaded = readClaimRoleChoice("tok123");
    expect(applyClaimRoleChoice(initialClaimSignupRoles(DANCER, RT, ON), null, reloaded)).toEqual(["dancer", "organiser"]);
    expect(await afterPeek(peek, reloaded)).toEqual(["dancer", "organiser"]);
  });

  it("fix 3: a tap after Continue updates the stored set", () => {
    let choice = confirmClaimRoles(EMPTY_CLAIM_CHOICE, ["dancer", "teacher"]);
    choice = recordClaimRoleTap(choice, "teacher", true);
    choice = recordClaimRoleTap(choice, "dj", false);
    expect(confirmedClaimRoles(choice)).toEqual(["dancer", "dj"]);
    sessionStorage.clear();
    writeClaimRoleChoice("tok123", choice);
    expect(confirmedClaimRoles(readClaimRoleChoice("tok123"))).toEqual(["dancer", "dj"]);
  });

  it("fix 4: unticking every role, or a stored empty or missing set, is no confirmation", () => {
    const emptied = recordClaimRoleTap(confirmClaimRoles(EMPTY_CLAIM_CHOICE, ["dancer"]), "dancer", true);
    expect(emptied.confirmed).toBe(false);
    expect(confirmedClaimRoles(emptied)).toBeNull();
    for (const roles of [[], undefined, "dancer"]) {
      sessionStorage.setItem("claim_signup_roles_v1", JSON.stringify({ token: "tok123", added: [], removed: [], confirmed: true, roles }));
      expect(readClaimRoleChoice("tok123").confirmed).toBe(false);
    }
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
