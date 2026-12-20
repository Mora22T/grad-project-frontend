import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import i18n from "@/i18n";
import ProfilePage from "@/pages/shared/ProfilePage";
import AcademicDataPage from "@/pages/student/AcademicDataPage";
import StudentDashboardPage from "@/pages/student/StudentDashboardPage";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useTheme: vi.fn(),
  useToast: vi.fn(),
  dashboard: vi.fn(),
  academicData: vi.fn(),
  saveOnboarding: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("@/hooks/useTheme", () => ({ useTheme: mocks.useTheme }));
vi.mock("@/hooks/useToast", () => ({ useToast: mocks.useToast }));
vi.mock("@/services/api/auth", () => ({
  authApi: { saveOnboarding: mocks.saveOnboarding },
}));
vi.mock("@/services/api/student/student", () => ({
  studentApi: {
    dashboard: mocks.dashboard,
    academicData: mocks.academicData,
  },
}));

const academicRecord = () => ({
  profile: {
    university_id: "2025-0001",
    cohort_year: 2025,
    bylaw_code: "bylaw_2025",
    program_name: "Computer Science",
    track_name: null,
    english_path: "english_1",
    math_path: "calculus_1",
  },
  summary: {
    cgpa: "3.70",
    credits_passed: 36,
    graduation_credits: 138,
    credits_remaining: 102,
    progress_percent: 26.1,
    standing: "sophomore",
    standing_band: { min_credits_passed: 27 },
    unresolved_count: 1,
  },
  terms: [
    {
      term: { term_type: "fall", academic_year: 2025 },
      credits_attempted: 3,
      credits_passed: 3,
      courses: [
        {
          code: "CS101",
          title: "Foundations",
          credits: 3,
          attempt_state: "passed",
          letter: "A",
          grade_points: 4,
        },
      ],
    },
    {
      term: { term_type: "spring", academic_year: 2026 },
      credits_attempted: 3,
      credits_passed: 3,
      courses: [
        {
          code: "CS201",
          title: "Algorithms",
          credits: 3,
          attempt_state: "passed",
          letter: "A",
          grade_points: 4,
        },
      ],
    },
  ],
  in_progress: [
    {
      course_id: 2,
      code: "CS102",
      title: "Unresolved Programming",
      credits: 3,
      attempt_state: "unresolved",
      term: { term_type: "spring", academic_year: 2026 },
    },
  ],
});

const dashboardRecord = () => ({
  profile: {
    university_id: "2025-0001",
    cohort_year: 2025,
    bylaw_code: "bylaw_2025",
    program_name: "Computer Science",
    track_name: "Big Data",
    english_path: "english_1",
    math_path: "calculus_1",
    full_name: null,
  },
  summary: {
    cgpa: "3.70",
    credits_passed: 36,
    graduation_credits: 138,
    credits_remaining: 102,
    progress_percent: 26.1,
    standing: "sophomore",
    standing_band: { min_credits_passed: 27 },
    unresolved_count: 1,
  },
  planning_term: { id: 9, academic_year: 2026, term_type: "fall" },
  planning_position: { study_year: 2, term_type: "fall", ordinal: 3 },
  has_template: true,
  run: { id: "run-1", finished_at: "2026-11-30T11:49:45.143Z", status: "completed" },
  decision_counts: { open: 1, not_open: 0, not_decided: 2 },
  credit_limit: {
    max_credits: 21,
    min_credits: null,
    graduating: false,
    matched_row: { population: "past_first_year", source_reference: "Art. 10" },
  },
  expected_this_term: [
    {
      course_id: 117,
      code: "CSCI 311",
      title: "Computer Architecture",
      credits: 3,
      plan_study_year: 2,
      plan_term_type: "fall",
      plan_status: "this_term",
      eligibility: "eligible",
      offering: { decision_status: "open" },
    },
  ],
  remaining_counts: {
    remaining: 30,
    remaining_credits: 90,
    open_elective_slots: 4,
    eligible: 6,
    unresolved: 1,
    not_eligible: 23,
    behind: 0,
    this_term: 5,
    later: 25,
    expected_for_me: 5,
  },
});

function renderPage(page) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  mocks.useAuth.mockReturnValue({
    user: {
      id: 1,
      role: "student",
      username: "test_student",
      displayName: "Test Student",
    },
    signOut: vi.fn(),
  });
  mocks.useTheme.mockReturnValue({
    theme: "dark",
    resolvedTheme: "dark",
    setTheme: vi.fn(),
  });
  mocks.useToast.mockReturnValue({ success: vi.fn(), error: vi.fn() });
  mocks.dashboard.mockResolvedValue(dashboardRecord());
  mocks.academicData.mockResolvedValue(academicRecord());
  mocks.saveOnboarding.mockResolvedValue({
    user: {
      id: 1,
      role: "student",
      username: "test_student",
      full_name: "Updated Student",
      student_id: 1,
    },
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("student academic integration", () => {
  it("renders the dashboard from the real API values with no demo blocks", async () => {
    renderPage(<StudentDashboardPage />);

    await waitFor(() => expect(document.title).toBe("Student dashboard · CS Planning"));
    expect(await screen.findByText("3.70")).toBeTruthy();
    expect(screen.getAllByText("2025-0001").length).toBeGreaterThan(0);
    expect(screen.getByText("Planning term: Fall 2026")).toBeTruthy();
    expect(screen.getByText("CSCI 311")).toBeTruthy();
    expect(screen.getByText("Computer Architecture")).toBeTruthy();
    expect(screen.queryByText(/headcount|forecast demand/i)).toBeNull();
    expect(screen.getAllByText("Eligible").length).toBeGreaterThan(0);
    expect(screen.getByText("Open")).toBeTruthy();
    expect(screen.getByText("21")).toBeTruthy();
    expect(screen.getByText("After first year")).toBeTruthy();
    expect(screen.getByText("No advisor yet")).toBeTruthy();
    expect(screen.getByText("CS102")).toBeTruthy();
    expect(screen.queryByText(/Demo data/i)).toBeNull();
    expect(screen.queryByText(/Hall 301|Dr\. Tarek|Timetable/)).toBeNull();
  });

  it("explains a missing plan sheet and a missing forecast instead of showing zeros", async () => {
    mocks.dashboard.mockResolvedValue({
      ...dashboardRecord(),
      has_template: false,
      run: null,
      expected_this_term: [],
    });
    renderPage(<StudentDashboardPage />);

    expect(await screen.findByText("No forecast yet")).toBeTruthy();
    expect(screen.getAllByText("We haven't matched your plan sheet yet").length).toBeGreaterThan(0);
    expect(screen.queryByText("CSCI 311")).toBeNull();
    expect(screen.queryByText("Courses left")).toBeNull();
  });

  it("renders transcript and unresolved attempts from the academic-data response", async () => {
    renderPage(<AcademicDataPage />);

    await waitFor(() => expect(document.title).toBe("My academic data · CS Planning"));
    expect(await screen.findByText("CS102")).toBeTruthy();
    expect(screen.getByText("Unresolved Programming")).toBeTruthy();
    expect(screen.getByText("Grade pending")).toBeTruthy();
    expect(screen.getByText("Foundations")).toBeTruthy();
    expect(screen.getByText("Algorithms")).toBeTruthy();
    expect(screen.getByText("Fall 2025")).toBeTruthy();
    expect(screen.getAllByText("Spring 2026").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Academic transcript" })).toBeTruthy();
    expect(screen.getAllByText("3 credits taken · 3 passed").length).toBe(2);
    expect(screen.getByRole("button", { name: /Export transcript/ })).toBeTruthy();
    expect(screen.queryByText("CSCI 201")).toBeNull();
  });

  it("shows the Arabic empty transcript state in RTL when no courses are returned", async () => {
    await i18n.changeLanguage("ar");
    mocks.academicData.mockResolvedValue({
      ...academicRecord(),
      terms: [],
      in_progress: [],
    });
    renderPage(<AcademicDataPage />);

    expect(await screen.findByText("لا توجد مواد مسجلة بعد.")).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
  });
});

describe("profile onboarding payload", () => {
  it("sends only supported profile preferences and a trimmed full name", async () => {
    renderPage(<ProfilePage />);

    await waitFor(() => expect(document.title).toBe("Account and Profile Settings · CS Planning"));
    fireEvent.change(await screen.findByLabelText("Full name"), {
      target: { value: "  Updated Student  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.saveOnboarding).toHaveBeenCalledWith({
        preferred_language: "en",
        preferred_theme: "dark",
        full_name: "Updated Student",
      }),
    );
  });
});
