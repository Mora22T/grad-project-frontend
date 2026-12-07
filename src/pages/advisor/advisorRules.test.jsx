import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import { env } from "@/config/env";
import { appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";
import AdvisorRulesPage from "./AdvisorRulesPage";

configure({ asyncUtilTimeout: 5000 });
const priorEnv = { ...env };
beforeEach(() => {
  Object.assign(env, { useMocks: true, realApiPaths: [] });
  setSessionUser(appUsers.find((user) => user.role === "advisor"));
});
afterEach(() => {
  cleanup();
  Object.assign(env, priorEnv);
  setSessionUser(null);
});

it("shows the five rule sections, read only, with add/drop marked as not defined", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/advisor/rules", element: <AdvisorRulesPage /> }], {
    initialEntries: ["/advisor/rules"],
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  for (const name of ["Advising", "Registration", "Courses", "Add / drop", "Grades"]) {
    expect(await screen.findByRole("tab", { name })).toBeTruthy();
  }
  await screen.findByRole("table", { name: "Old CS bylaw · Academic standing" });
  fireEvent.click(screen.getByRole("tab", { name: "Registration" }));
  await screen.findByRole("table", { name: "2025 bylaw · Credit limits" });
  fireEvent.click(screen.getByRole("tab", { name: "Grades" }));
  await screen.findByRole("table", { name: "2025 bylaw · Grade scale" });
  fireEvent.click(screen.getByRole("tab", { name: "Add / drop" }));
  await screen.findByText("Add/drop follows the credit limit");
});
