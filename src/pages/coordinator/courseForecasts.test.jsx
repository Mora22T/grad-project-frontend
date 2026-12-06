import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, fireEvent, render, screen, within } from "@testing-library/react";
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

import CourseForecastsPage from "./CourseForecastsPage";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
const RUN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

it("keeps forecast rows scoped by bylaw and represents the unavailable 2025 sheet as zero baseline demand", async () => {
  const { items } = await listRunCourses(RUN_ID, { page_size: 100 });
  const old = items.find((row) => row.bylaw_code === "old_cs");
  const current = items.find((row) => row.bylaw_code === "bylaw_2025");
  expect(old.predicted_headcount).toMatch(/\.\d{2}$/);
  expect(old.implied_lecture_sections).toBeNull();
  expect(current).toMatchObject({
    method: "simple_count",
    predicted_headcount: "0.00",
    rule_numbers: [],
  });
  expect(
    items.every(
      (row) =>
        row.is_incomplete ===
        [
          "unresolved_pair_count",
          "null_cap_student_count",
          "first_year_undefined_student_count",
          "cap_flag_unknown_student_count",
        ].some((key) => row[key] > 0),
    ),
  ).toBe(true);
});

it("opens a standalone course preview and filters the matrix", async () => {
  open(CourseForecastsPage, "/coordinator/course-forecasts");
  const table = await screen.findByRole("table", { name: "Demand by course" });
  fireEvent.click(within(table).getAllByRole("button")[0]);
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "not-a-course" } });
  await screen.findByText("No courses match these filters.");
});
