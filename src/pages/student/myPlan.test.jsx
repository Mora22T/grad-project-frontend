import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import "@/i18n";
import MyPlanPage from "@/pages/student/MyPlanPage";

const mocks = vi.hoisted(() => ({ plan: vi.fn() }));
vi.mock("@/services/api/student/student", () => ({ studentApi: { plan: mocks.plan } }));

const slot = (id, position, code, status, letter = null) => ({
  id,
  position,
  slot_kind: "course",
  course_id: id,
  course_code: code,
  course_title: `${code} title`,
  credits: 3,
  prerequisites: [],
  progress: { status, attempts: status === "not_taken" ? 0 : 1, letter },
});
const plan = {
  has_template: true,
  source_sheet: "Science_Intensive_general",
  graduation_credits: 135,
  credits_passed: 3,
  credits_passed_on_sheet: 3,
  credits_registered_on_sheet: 3,
  counts: { passed: 1, registered: 1, failed: 1, withdrawn: 0, unresolved: 0, not_taken: 1 },
  terms: [
    {
      study_year: 1,
      term_type: "fall",
      slot_count: 4,
      credits: 12,
      not_guessed: false,
      slots: [
        slot(1, 1, "CSCI 101", "passed", "A"),
        slot(2, 2, "MATH 111", "registered"),
        slot(3, 3, "PHYS 101C", "failed", "F"),
        slot(4, 4, "ENGL 101", "not_taken"),
      ],
    },
  ],
  extra_slots: [],
  data_gaps: [],
};

afterEach(cleanup);

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MyPlanPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("student plan view", () => {
  it("marks each slot with passed, registered, failed or not taken", async () => {
    mocks.plan.mockResolvedValue(plan);
    renderPage();
    expect(await screen.findByText("CSCI 101")).toBeTruthy();
    expect(screen.getByText(/Passed · A/)).toBeTruthy();
    expect(screen.getByText("Registered")).toBeTruthy();
    expect(screen.getByText(/Failed · F/)).toBeTruthy();
    expect(screen.getAllByText(/Not taken/).length).toBeGreaterThan(0);
  });

  it("says so when the student has no plan sheet", async () => {
    mocks.plan.mockResolvedValue({ ...plan, has_template: false });
    renderPage();
    expect(await screen.findByText("No plan sheet for this student")).toBeTruthy();
  });
});
