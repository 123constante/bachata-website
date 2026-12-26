// @vitest-environment jsdom
// B76: a dropped connection is not a dead link. Both pages split "refused" from "could not ask".
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EraseGuestEntry from "../EraseGuestEntry";
import ExportGuestEntry from "../ExportGuestEntry";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/layout/GlobalLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

const ENTRY = { kind: "raffle", id: "e1", event_id: "ev1", first_name: "Sam", status: "entered", created_at: "2026-12-01T10:00:00Z", deleted_at: null };
const OK = { data: { ok: true, entry: ENTRY }, error: null };
const refused = (reason: string) => ({ data: { ok: false, reason }, error: null });
const OFFLINE = { data: null, error: { code: "", message: "TypeError: Failed to fetch" } };
const UNCONFIRMED = /We could not confirm that\. Check your connection and try again\./;

const PAGES = [
  { path: "erase", Page: EraseGuestEntry, ready: "Erase my data" },
  { path: "export", Page: ExportGuestEntry, ready: "Download as JSON" },
];
const mount = ({ path, Page }: (typeof PAGES)[number]) =>
  render(
    <MemoryRouter initialEntries={[`/${path}/t`]}>
      <Routes><Route path={`/${path}/:token`} element={<Page />} /></Routes>
    </MemoryRouter>,
  );

beforeEach(() => { rpc.mockReset(); });
afterEach(cleanup);

describe.each(PAGES)("/$path/:token", (p) => {
  it.each([
    ["a network error", () => rpc.mockResolvedValueOnce(OFFLINE)],
    ["a rejected call", () => rpc.mockRejectedValueOnce(new Error("socket_boom"))],
    ["a server fault", () => rpc.mockResolvedValueOnce({ data: null, error: { code: "57014", message: "canceling statement" } })],
    ["an empty reply", () => rpc.mockResolvedValueOnce({ data: null, error: null })],
  ])("%s offers Try again, never 'not valid' or raw text; retry opens it", async (_n, fail) => {
    fail();
    mount(p);
    const again = await screen.findByRole("button", { name: "Try again" });
    expect(document.body.textContent).not.toMatch(/not valid|Failed to fetch|socket_boom|canceling/);
    rpc.mockResolvedValue(OK);
    fireEvent.click(again);
    expect(await screen.findByRole("button", { name: p.ready })).toBeTruthy();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["invalid_token", refused("invalid_token")],
    ["entry_not_found", refused("entry_not_found")],
    ["a token that is not a uuid", { data: null, error: { code: "22P02", message: "invalid input syntax for type uuid" } }],
  ])("%s is not valid, with words and no Try again", async (_n, reply) => {
    rpc.mockResolvedValue(reply);
    mount(p);
    expect(await screen.findByText("This link is not valid")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/entry_not_found|invalid_token|input syntax/);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("a used token keeps its own message", async () => {
    rpc.mockResolvedValue(refused("token_consumed"));
    mount(p);
    expect(await screen.findByText(/already erased|used to erase/)).toBeTruthy();
    expect(screen.queryByText("This link is not valid")).toBeNull();
  });
});

describe("the erase itself", () => {
  const erase = async () => fireEvent.click(await screen.findByRole("button", { name: "Erase my data" }));

  it("a lost reply is unconfirmed; a second tap finds it already erased", async () => {
    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce(OFFLINE);
    mount(PAGES[0]);
    await erase();
    expect((await screen.findByRole("alert")).textContent).toMatch(UNCONFIRMED);
    expect(document.body.textContent).not.toMatch(/Failed to fetch/);
    rpc.mockResolvedValueOnce({ data: { ok: true, already_consumed: true }, error: null });
    await erase();
    expect(await screen.findByText("Your data was already erased")).toBeTruthy();
  });

  it("entry_already_removed reads as already erased", async () => {
    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce(refused("entry_already_removed"));
    mount(PAGES[0]);
    await erase();
    expect(await screen.findByText("Your data was already erased")).toBeTruthy();
  });

  it("a clean erase says Erased", async () => {
    rpc.mockResolvedValueOnce(OK).mockResolvedValueOnce({ data: { ok: true, already_consumed: false }, error: null });
    mount(PAGES[0]);
    await erase();
    expect(await screen.findByText("Erased")).toBeTruthy();
  });
});
