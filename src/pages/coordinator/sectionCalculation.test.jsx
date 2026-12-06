import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";

configure({ asyncUtilTimeout: 5000 });
const priorEnv = { ...env };
beforeEach(() => {
  Object.assign(env, { useMocks: true, realApiPaths: [] });
  setSessionUser(appUsers.find((user) => user.username === "coordinator"));
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value() {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value() {
        this.open = false;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  Object.assign(env, priorEnv);
  setSessionUser(null);
  vi.unstubAllGlobals();
});

function open(Component, path, url = path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path, element: <Component /> }], { initialEntries: [url] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

import SectionCalculationPage from "./SectionCalculationPage";
import { listRunSections, getRunCourseSections } from "@/services/api/coordinator/sections";
const RUN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

it("uses stored capacities and preserves null counts for absent components", async () => {
  const data = await listRunSections(RUN_ID, { page_size: 100 });
  const old = data.items.find((row) => row.bylaw_code === "old_cs");
  expect(
    old.components.every((item) => item.class_size === null && item.implied_sections === null),
  ).toBe(true);
  const row = await getRunCourseSections(RUN_ID, 36);
  const caps = Object.fromEntries(
    row.components.map((item) => [item.component_type, item.class_size]),
  );
  expect(caps).toEqual({ lecture: 60, tutorial: 30, lab: 15 });
  for (const item of row.components) {
    expect(item.implied_sections).toBe(
      Math.ceil(Number(row.predicted_headcount) / item.class_size),
    );
  }
});

it("shows a dash for missing component capacity and demand on a direct link", async () => {
  open(
    SectionCalculationPage,
    "/coordinator/sections",
    "/coordinator/sections?runId=" + RUN_ID + "&courseId=18",
  );
  const dialog = await screen.findByRole("dialog");
  const table = await within(dialog).findByRole("table", { name: "Section calculation" });
  const lecture = within(table).getByText("Lecture").closest("tr");
  expect(
    within(lecture)
      .getAllByRole("cell")
      .slice(1, 5)
      .map((cell) => cell.textContent),
  ).toEqual(["—", "—", "—", "—"]);
});
