import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/i18n";
import { AddDropChecker } from "./AddDropChecker";
import { ToastProvider } from "@/components/ui";
import { CustomPlanView } from "./CustomPlanView";
import { SavedPlanView } from "./SavedPlanView";

afterEach(cleanup);

const wrap = (ui) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
};

const base = {
  registered: [{ course_id: 1, course_code: "CSCI 311", title: "Architecture", credits: 3 }],
  addable: [{ course_id: 2, course_code: "CSCI 315", title: "Operating Systems", credits: 3 }],
  registered_credits: 18,
  credits_after: 18,
  credit_limit: { max_credits: 19 },
  allowed: true,
  problems: [],
  warnings: [],
};

describe("add/drop checker", () => {
  it("lists what is registered and addable, sends the picked ids, shows the verdict and problems", async () => {
    const check = vi.fn(async (body) =>
      body.add.length
        ? {
            ...base,
            credits_after: 21,
            allowed: false,
            problems: [{ code: "EXCEEDS_CREDIT_LIMIT", max_credits: 19 }],
          }
        : base,
    );
    wrap(<AddDropChecker queryKey={["t"]} check={check} />);
    await screen.findByText("CSCI 311");
    fireEvent.click(screen.getByRole("checkbox", { name: /CSCI 315/ }));
    fireEvent.click(screen.getByRole("button", { name: /check change/i }));
    await screen.findByText(/Not allowed/);
    expect(check).toHaveBeenLastCalledWith({ add: [2], drop: [] });
    expect(screen.getByText("Over the credit limit")).toBeTruthy();
    expect(screen.getByText(/21 credits against 19/)).toBeTruthy();
  });

  it("sends an allowed change to the advisor with the note, and offers nothing for a blocked one", async () => {
    const send = vi.fn(async () => ({ id: 1 }));
    const check = vi.fn(async (body) => (body.add.length ? { ...base, allowed: false, problems: [{ code: "EXCEEDS_CREDIT_LIMIT", max_credits: 19 }] } : base));
    wrap(<AddDropChecker queryKey={["req"]} check={check} request={{ send, queryKey: ["r"] }} />);
    await screen.findByText("CSCI 311");
    fireEvent.click(screen.getByRole("checkbox", { name: /CSCI 311/ }));
    fireEvent.click(screen.getByRole("button", { name: /check change/i }));
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "please" } });
    fireEvent.click(screen.getByRole("button", { name: /send to my advisor/i }));
    await waitFor(() => expect(send).toHaveBeenCalledWith({ add: [], drop: [1], note: "please" }));
    // Adding a course goes over the limit: no send button.
    fireEvent.click(await screen.findByRole("checkbox", { name: /CSCI 315/ }));
    fireEvent.click(screen.getByRole("button", { name: /check change/i }));
    await screen.findByText(/Not allowed/);
    expect(screen.queryByRole("button", { name: /send to my advisor/i })).toBeNull();
  });

  it("says so when there is no registration term", async () => {
    wrap(<AddDropChecker queryKey={["none"]} check={async () => null} />);
    await waitFor(() => expect(screen.getByText("No registration term")).toBeTruthy());
  });
});

describe("custom plan view", () => {
  const plan = {
    has_template: true,
    needs_custom_plan: true,
    reasons: ["probation"],
    credits_passed: 60,
    credits_expected_by_sheet: 70,
    cgpa: 1.8,
    terms: [
      {
        academic_year: 2027,
        term_type: "spring",
        max_credits: 12,
        credits: 6,
        courses: [{ kind: "course", course_id: 1, code: "CSCI 311", title: "Architecture", credits: 3 }, { kind: "elective", course_id: null, code: null, title: "Elective", credits: 3 }],
      },
    ],
    projected_graduation: { academic_year: 2029, term_type: "fall" },
    unplaced: [],
    assumptions: ["CGPA stays at its current value", "something new from the server"],
    warnings: [],
  };
  it("shows why, the projected last term, each term and the assumptions", () => {
    wrap(<CustomPlanView plan={plan} />);
    expect(screen.getByText(/CGPA is under 2.00/)).toBeTruthy();
    expect(screen.getByText("Fall 2029")).toBeTruthy();
    expect(screen.getByText("Spring 2027")).toBeTruthy();
    expect(screen.getByText("CSCI 311")).toBeTruthy();
    expect(screen.getByText("CGPA stays at its current value.")).toBeTruthy();
    expect(screen.getByText("something new from the server")).toBeTruthy();
  });
});

describe("saved plan", () => {
  const plan = {
    saved: true,
    source: "engine",
    updated_at: "2026-12-07T10:00:00Z",
    projected_graduation: { academic_year: 2028, term_type: "spring" },
    terms: [
      { academic_year: 2027, term_type: "fall", credits: 6, courses: [{ kind: "course", course_id: 5, code: "CSCI 413", title: "Compilers", credits: 3 }, { kind: "elective", course_id: null, code: null, title: null, credits: 3 }] },
      { academic_year: 2028, term_type: "spring", credits: 3, courses: [{ kind: "course", course_id: 6, code: "CSCI 495", title: "Project", credits: 3 }] },
    ],
  };

  it("is read only for the student", () => {
    wrap(<SavedPlanView plan={plan} />);
    expect(screen.getByText("CSCI 413")).toBeTruthy();
    expect(screen.getByText(/Last term: Spring 2028/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /save changes/i })).toBeNull();
  });

  it("lets the advisor move a course and saves the whole plan", async () => {
    const save = vi.fn(async () => ({}));
    wrap(<SavedPlanView plan={plan} edit={{ save, remove: vi.fn(), queryKey: ["x"] }} />);
    const move = screen.getAllByLabelText("Move to term")[0];
    fireEvent.change(move, { target: { value: "2028-spring" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const body = save.mock.calls[0][0];
    expect(body.find((x) => x.academic_year === 2027).courses).toEqual([{ course_id: null }]);
    expect(body.find((x) => x.academic_year === 2028).courses).toEqual([{ course_id: 6 }, { course_id: 5 }]);
  });
});
