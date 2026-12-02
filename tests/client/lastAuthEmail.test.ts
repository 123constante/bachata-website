// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readLastAuthEmail } from "@/lib/lastAuthEmail";

describe("readLastAuthEmail", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("returns the saved value", () => {
    localStorage.setItem("auth_last_email", "a@b.co");
    expect(readLastAuthEmail()).toBe("a@b.co");
  });

  it("returns empty string when unset", () => {
    expect(readLastAuthEmail()).toBe("");
  });

  it("returns empty string when getItem throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readLastAuthEmail()).toBe("");
  });
});
