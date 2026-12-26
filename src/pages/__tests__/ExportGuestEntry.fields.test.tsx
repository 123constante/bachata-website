// @vitest-environment jsdom
// A3 (P743): the export page and its JSON never carry staff fields.
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ExportGuestEntry from "../ExportGuestEntry";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/layout/GlobalLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

describe("ExportGuestEntry fields", () => {
  it("drops admin_note and unknown keys from the screen and the download", async () => {
    rpc.mockResolvedValue({
      error: null,
      data: {
        ok: true,
        entry: {
          kind: "raffle", id: "e1", event_id: "ev1", first_name: "Sam", status: "entered",
          created_at: "2026-12-01T10:00:00Z", deleted_at: null,
          admin_note: "chased twice", internal_flag: "secret",
        },
      },
    });
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob) => { saved = b; return "blob:x"; });
    URL.revokeObjectURL = vi.fn();
    render(
      <MemoryRouter initialEntries={["/export/t"]}>
        <Routes><Route path="/export/:token" element={<ExportGuestEntry />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByText("Download as JSON"));
    expect(screen.queryByText(/chased twice/)).toBeNull();
    const text = await new Promise<string>((ok) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.readAsText(saved as Blob);
    });
    expect(text).toContain("Sam");
    expect(text).not.toContain("chased twice");
    expect(text).not.toContain("secret");
  });
});
