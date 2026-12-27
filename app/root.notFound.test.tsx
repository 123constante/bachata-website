// @vitest-environment jsdom
/** A 404 has its own title and noindex; a released ticket hold re-reads every ticket list. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/App", () => ({
  AppProviders: () => null,
  SeveralEmailsGate: () => null,
  createQueryClient: () => h.client,
  getBrowserQueryClient: () => h.client,
}));

import Root, { meta } from "./root";

afterEach(cleanup);

const metaFor = (status?: number) =>
  meta({ error: status ? { status, statusText: "", internal: false, data: null } : undefined } as never) as Array<Record<string, string>>;

describe("root meta", () => {
  it("404: its own title and noindex", () => {
    expect(metaFor(404)).toEqual([{ title: "Page not found | Bachata Calendar" }, { name: "robots", content: "noindex" }]);
  });
  it.each([undefined, 410, 500])("%s: the site defaults", (status) => {
    expect(metaFor(status)[0].title).toMatch(/^Bachata London/);
    expect(metaFor(status).some((m) => m.name === "robots")).toBe(false);
  });
});

it("hold released during a first read: that read is dropped and the list is read again", async () => {
  const client = new QueryClient();
  h.client = client;
  const router = createMemoryRouter([{ id: "root", path: "/", element: <Root />, loader: () => null }], { hydrationData: { loaderData: { root: null } } });
  render(<RouterProvider router={router} />);
  const read = vi.fn<unknown[], Promise<string>>().mockImplementationOnce(() => new Promise(() => {})).mockResolvedValue("on_sale");
  const off = new QueryObserver(client, { queryKey: ["public-ticket-types", "e1", null], queryFn: read }).subscribe(() => {});
  await act(async () => { window.dispatchEvent(new Event("bc:hold-released")); });
  await waitFor(() => expect(client.getQueryData(["public-ticket-types", "e1", null])).toBe("on_sale"));
  expect(read).toHaveBeenCalledTimes(2);
  off();
});
