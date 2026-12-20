import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import { appUsers, advisorAssignments } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";
import { advisorRoutes } from "@/routes/advisorRoutes";
import { advisorStudentsApi } from "@/services/api/advisor/students";

configure({ asyncUtilTimeout: 5000 });
const advisor = appUsers.find((user) => user.username === "advisor");

function open(path) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const router = createMemoryRouter(
    [{ hydrateFallbackElement: <div />, children: advisorRoutes }],
    { initialEntries: [path] },
  );
  render(
    <ThemeProvider>
      <PreferenceControls />
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => {
  setSessionUser(advisor);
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

afterEach(async () => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  await i18n.changeLanguage("en");
});

describe("Advisor routes on the mock reads", { timeout: 16000 }, () => {
  it("navigates from dashboard to the roster and paginates and filters assigned students", async () => {
    const router = open("/advisor");
    await screen.findByRole("heading", { name: "Advisor dashboard" });
    await screen.findByText("Degree progress of your students");
    expect(screen.getByRole("link", { name: "Offering forecast" }).getAttribute("href")).toMatch(
      /termId=/,
    );
    fireEvent.click(screen.getByRole("link", { name: "Your students" }));
    const roster = await screen.findByRole("table", { name: "Your student list" });
    expect(within(roster).getAllByRole("row")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(new URLSearchParams(router.state.location.search).get("page")).toBe("2"),
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole("table", { name: "Your student list" })).getAllByRole("row"),
      ).toHaveLength(4),
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing-student" } });
    await screen.findByText("No students match these filters. Try clearing them.");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Bylaw" }), {
      target: { value: "bylaw_2025" },
    });
    // The table stays on screen while the filtered page loads: wait for its new rows.
    await waitFor(() => {
      const filtered = screen.getByRole("table", { name: "Your student list" });
      expect(within(filtered).getAllByRole("link").length).toBeGreaterThan(0);
      expect(within(filtered).queryByText("Old CS bylaw")).toBeNull();
    });
  });

  it("shows assigned academic records and remaining courses, with eligibility inspection and navigation", async () => {
    const roster = await advisorStudentsApi.list();
    const row = roster.items.find((item) => item.credits_passed > 0);
    const router = open(`/advisor/students/${row.id}?termId=5`);
    await screen.findByRole("heading", { name: /Student Overview:/ });
    await screen.findByText("Academic transcript");
    expect(screen.getByRole("button", { name: /Export transcript/ })).toBeTruthy();
    expect(screen.getAllByText("Credits passed").length).toBeGreaterThan(0);
    expect(screen.getByText("Total credits taken")).toBeTruthy();
    expect(screen.getByText("Credit limits for registration")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Remaining courses" }));
    const table = await screen.findByRole("table", {
      name: "Course order and term forecast check",
    });
    expect(router.state.location.search).toBe("?termId=5");
    fireEvent.click(within(table).getAllByRole("button", { name: "View" })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog)
        .getByRole("link", { name: "Course offering details" })
        .getAttribute("href"),
    ).toContain("termId=5");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing-course" } });
    await screen.findByText("No courses match these filters. Try clearing them.");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Eligibility" }), {
      target: { value: "eligible" },
    });
    const eligible = await screen.findByRole("table", {
      name: "Course order and term forecast check",
    });
    expect(within(eligible).queryByText("Not eligible")).toBeNull();
  });

  it("rejects unassigned and unknown student URLs without exposing academic records", async () => {
    const unassigned = advisorAssignments[9][0];
    const router = open(`/advisor/students/${unassigned}`);
    await screen.findByText("You can't open this record.");
    expect(screen.queryByText("Academic transcript")).toBeNull();
    for (const studentId of [unassigned, 999999]) {
      await act(() => router.navigate(`/advisor/students/${studentId}/courses?termId=5`));
      await screen.findByText("You can't open this record.");
      expect(screen.queryByRole("table")).toBeNull();
    }
  });

  it("selects a term in the offering matrix and preserves it in course details and on direct entry", async () => {
    const router = open("/advisor/offerings");
    await screen.findByRole("heading", { name: "Offering forecast" });
    const term = await screen.findByRole("combobox", { name: "Term" });
    fireEvent.change(term, { target: { value: "5" } });
    const table = await screen.findByRole("table", { name: "Course offerings by term" });
    const link = within(table).getAllByRole("link")[0];
    expect(link.getAttribute("href")).toContain("termId=5");
    fireEvent.click(link);
    await screen.findByRole("heading", { name: /Course Offering Details:/ });
    await screen.findByRole("table", { name: "Sections and seats" });
    await screen.findByRole("table", { name: "Forecast evidence by rule" });
    expect(screen.getByRole("link", { name: "Offering forecast" }).getAttribute("href")).toBe(
      "/advisor/offerings?termId=5",
    );
    const url = router.state.location.pathname + router.state.location.search;
    cleanup();
    open(url);
    await screen.findByRole("heading", { name: /Course Offering Details:/ });
    expect(screen.getByRole("link", { name: "Offering forecast" }).getAttribute("href")).toBe(
      "/advisor/offerings?termId=5",
    );
  });

  it("renders course and term errors and can recover from an invalid term", async () => {
    const router = open("/advisor/offerings/999999?termId=5");
    await screen.findByText("We couldn't find this record.");
    await act(() => router.navigate("/advisor/offerings?termId=999999"));
    await screen.findByText("Choose a term from the list.");
    fireEvent.change(await screen.findByRole("combobox", { name: "Term" }), {
      target: { value: "5" },
    });
    await screen.findByRole("table", { name: "Course offerings by term" });
  });

  it("uses the shared settings controls to switch the theme and Arabic RTL", async () => {
    open("/advisor");
    await screen.findByRole("heading", { name: "Advisor dashboard" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleTheme") }));
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleLanguage") }));
    await screen.findByRole("heading", { name: "لوحة المرشد الأكاديمي" });
    expect(document.documentElement.dir).toBe("rtl");
  });
});
