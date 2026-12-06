// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { renderToString } from "react-dom/server";

const emit = vi.fn();
vi.mock("@/lib/profileViewEmit", () => ({ emitProfileView: (a: unknown) => emit(a) }));

import { FestivalHeadliners, showHeadlinersBlock } from "../FestivalHeadliners";
import type { FestivalHeadliner } from "@/modules/event-page/types";

const mk = (n: number, over: Partial<FestivalHeadliner> = {}): FestivalHeadliner => ({
  id: `p${n}`, displayName: `Act ${n}`, avatarUrl: null, href: `/dancers/p${n}`, nationalityCode: "GB", role: "performer", ...over,
});
const renderIt = (hs: FestivalHeadliner[]) =>
  render(<MemoryRouter><FestivalHeadliners headliners={hs} styleFor={() => "Sensual"} eventId="e1" /></MemoryRouter>);

describe("showHeadlinersBlock", () => {
  it("flag off = old section", () => expect(showHeadlinersBlock(false, [mk(1)])).toBe(false));
  it("flag on + none = old section", () => {
    expect(showHeadlinersBlock(true, [])).toBe(false);
    expect(showHeadlinersBlock(true, undefined)).toBe(false);
  });
  it("flag on + some = new block", () => expect(showHeadlinersBlock(true, [mk(1)])).toBe(true));
});

describe("FestivalHeadliners", () => {
  beforeEach(() => emit.mockClear());
  afterEach(() => cleanup());

  it("one act is centred, singular count", () => {
    const { container } = renderIt([mk(1)]);
    expect(container.querySelector(".fh-grid.is-one")).toBeTruthy();
    expect(screen.getByText("1 Act")).toBeTruthy();
  });

  it("six render in saved order, not deduped", () => {
    const hs = [mk(3), mk(1), mk(1), mk(6), mk(2), mk(5)];
    renderIt(hs);
    const names = screen.getAllByTestId("headliner-cell").map((c) => c.querySelector(".fh-name")?.textContent);
    expect(names).toEqual(["Act 3", "Act 1", "Act 1", "Act 6", "Act 2", "Act 5"]);
    expect(screen.getByText("6 Acts")).toBeTruthy();
  });

  it("no photo shows first letter, no name shows Artist", () => {
    renderIt([mk(1, { displayName: null })]);
    expect(screen.getByText("Artist")).toBeTruthy();
    expect(screen.getByText("?")).toBeTruthy();
  });

  it("tap opens sheet; View profile has the href and emits the view", () => {
    renderIt([mk(1), mk(2)]);
    fireEvent.click(screen.getAllByTestId("headliner-cell")[1]);
    const link = screen.getByRole("link", { name: "View profile" });
    expect(link.getAttribute("href")).toBe("/dancers/p2");
    fireEvent.click(link);
    expect(emit).toHaveBeenCalledWith({ personId: "p2", profileType: "dancer", context: "festival-lineup", eventId: "e1" });
  });

  it("no href = no View profile button", () => {
    renderIt([mk(1, { href: null })]);
    fireEvent.click(screen.getByTestId("headliner-cell"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByText("View profile")).toBeNull();
  });

  it("Escape closes the sheet", () => {
    renderIt([mk(1)]);
    fireEvent.click(screen.getByTestId("headliner-cell"));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("FestivalHeadliners server render", () => {
  it("style element is not HTML-escaped", () => {
    const html = renderToString(
      <MemoryRouter><FestivalHeadliners headliners={[mk(1)]} styleFor={() => "Sensual"} eventId="e1" /></MemoryRouter>,
    );
    const css = /<style[^>]*>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "";
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toContain("&gt;");
    expect(css).not.toContain("&#x27;");
  });
});
