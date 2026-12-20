import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import "@/i18n";
import MyPlanPage from "@/pages/student/MyPlanPage";

const mocks = vi.hoisted(() => ({ plan: vi.fn(), academicData: vi.fn() }));
vi.mock("@/services/api/student/student", () => ({
  studentApi: { plan: mocks.plan, academicData: mocks.academicData },
}));

const taken = (id, code, state, letter) => ({
  enrollment_id: id,
  course_id: id,
  code,
  title: `${code} title`,
  credits: 3,
  attempt_state: state,
  letter,
});
// The student route nests the term; the page flattens it for the timeline.
const academicData = {
  terms: [
    {
      term: { id: 1, academic_year: 2023, term_type: "fall" },
      courses: [taken(1, "CSCI 101", "passed", "A"), taken(5, "ARTS 201", "passed", "B")],
    },
  ],
};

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
    mocks.academicData.mockResolvedValue(academicData);
    renderPage();
    expect(await screen.findByText("CSCI 101")).toBeTruthy();
    expect(screen.getByText(/Passed · A/)).toBeTruthy();
    expect(screen.getByText("Registered")).toBeTruthy();
    expect(screen.getByText(/Failed · F/)).toBeTruthy();
    expect(screen.getAllByText(/Not taken/).length).toBeGreaterThan(0);
  });

  it("shows what the student really took next to the plan sheet", async () => {
    mocks.plan.mockResolvedValue(plan);
    mocks.academicData.mockResolvedValue(academicData);
    renderPage();
    expect(await screen.findByText("ENGL 101")).toBeTruthy(); // the plan sheet comes first
    expect(screen.queryByText("ARTS 201")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "What was taken" }));
    expect(await screen.findByText("ARTS 201")).toBeTruthy(); // taken, not on the sheet
    expect(screen.getAllByText("Not on plan").length).toBeGreaterThan(0);
  });

  it("says so when the student has no plan sheet", async () => {
    mocks.plan.mockResolvedValue({ ...plan, has_template: false });
    renderPage();
    expect(await screen.findByText("No plan sheet for this student")).toBeTruthy();
  });
});
