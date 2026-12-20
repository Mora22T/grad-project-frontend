import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { setSessionUser } from "@/test/mockApi/session";
import { saveOfferingDecision } from "@/services/api/coordinator/offeringDecisions";
import OfferingDecisionPage from "./OfferingDecisionPage";
import { readAssistantDraft } from "./assistantDraft";

configure({ asyncUtilTimeout: 4500 });

const record = {
  id: 6,
  academic_term_id: 7,
  course_id: 38,
  course_code: "CSC 207",
  course_title: "Computer Organization",
  bylaw_code: "bylaw_2025",
  components: ["lecture", "tutorial", "lab"],
  approved_by_name: "Coordinator",
  offering_forecast_id: 42,
  lecture_open: true,
  tutorial_open: false,
  lab_open: null,
  decision_notes: null,
  predicted_headcount: null,
  implied_lecture_sections: null,
  implied_tutorial_sections: 0,
  implied_lab_sections: null,
};

const apiUrl = "http://example.invalid/api";
const fetchMock = vi.fn();
const initialEnv = { ...env };
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const envelope = (items, page = 1, total = items.length, page_size = 10) => ({
  items,
  total,
  page,
  page_size,
});
const queries = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init.method === "GET")
    .map(([url]) => new URL(url).searchParams);
const puts = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init.method === "PUT")
    .map(([, init]) => JSON.parse(init.body));

function open(path = "/coordinator/decisions?termId=7") {
  return openEntry(path);
}

function openEntry(entry) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [{ path: "/coordinator/decisions", element: <OfferingDecisionPage /> }],
    { initialEntries: [entry] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function openEditor() {
  fireEvent.click(await screen.findByRole("button", { name: "Edit CSC 207" }));
  return await screen.findByRole("dialog");
}

beforeEach(() => {
  env.apiUrl = apiUrl;
  env.useMocks = true;
  env.realApiPaths = ["/auth", "/me", "/offering-decisions", "/data-gaps"];
  fetchMock
    .mockReset()
    .mockImplementation(async (_, init) =>
      init.method === "PUT" ? json(record) : json(envelope([record])),
    );
  vi.stubGlobal("fetch", fetchMock);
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
  setSessionUser(null);
  Object.assign(env, initialEnv);
  vi.unstubAllGlobals();
});

describe("Offering Decisions API page", () => {
  it("sends only documented fields and preserves nullable component flags", async () => {
    open();
    const editor = await openEditor();
    const lecture = within(editor).getByRole("group", { name: "Lecture" });
    const lab = within(editor).getByRole("group", { name: "Lab" });
    expect(within(lab).getByRole("radio", { name: "Not decided" }).checked).toBe(true);
    fireEvent.click(within(lecture).getByRole("radio", { name: "Not decided" }));
    fireEvent.click(within(lab).getByRole("radio", { name: "Open" }));
    fireEvent.change(within(editor).getByRole("textbox", { name: "Decision notes" }), {
      target: { value: "  Room confirmed  " },
    });
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await screen.findByText("Offering decision saved.");
    expect(puts()).toEqual([
      {
        course_id: 38,
        academic_term_id: 7,
        lecture_open: null,
        tutorial_open: false,
        lab_open: true,
        decision_notes: "Room confirmed",
      },
    ]);
    expect(queries()).toHaveLength(2);
    expect(
      fetchMock.mock.calls.every(
        ([url, init]) =>
          new URL(url).pathname === "/api/offering-decisions" && init.credentials === "include",
      ),
    ).toBe(true);
  });

  it("drops section and approver fields but forwards the named forecast row at the service boundary", async () => {
    await saveOfferingDecision({
      ...record,
      approvedBy: 12,
      lecture_open: null,
      decision_notes: "Verified",
    });
    expect(puts()).toEqual([
      {
        course_id: 38,
        academic_term_id: 7,
        offering_forecast_id: 42,
        lecture_open: null,
        tutorial_open: false,
        lab_open: null,
        decision_notes: "Verified",
      },
    ]);
  });

  it("names the forecast row of the viewed run when the run is for this term", async () => {
    env.realApiPaths = ["/auth", "/me", "/offering-decisions", "/data-gaps", "/forecast-runs"];
    fetchMock.mockImplementation(async (url, init) => {
      if (init.method === "PUT") return json(record);
      if (new URL(url).pathname.startsWith("/api/forecast-runs/"))
        return json({ offering_forecast_id: 901, academic_term_id: 7, course_id: 38 });
      return json(envelope([record]));
    });
    open("/coordinator/decisions?termId=7&runId=run-9");
    const editor = await openEditor();
    fireEvent.change(within(editor).getByRole("textbox", { name: "Decision notes" }), {
      target: { value: "Room confirmed" },
    });
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await screen.findByText("Offering decision saved.");
    expect(puts()[0].offering_forecast_id).toBe(901);
  });

  it("does not name a forecast row from a run of another term", async () => {
    env.realApiPaths = ["/auth", "/me", "/offering-decisions", "/data-gaps", "/forecast-runs"];
    fetchMock.mockImplementation(async (url, init) => {
      if (init.method === "PUT") return json(record);
      if (new URL(url).pathname.startsWith("/api/forecast-runs/"))
        return json({ offering_forecast_id: 902, academic_term_id: 8, course_id: 38 });
      return json(envelope([record]));
    });
    open("/coordinator/decisions?termId=7&runId=run-9");
    const editor = await openEditor();
    fireEvent.change(within(editor).getByRole("textbox", { name: "Decision notes" }), {
      target: { value: "Room confirmed" },
    });
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await screen.findByText("Offering decision saved.");
    expect(puts()[0]).not.toHaveProperty("offering_forecast_id");
  });

  it("keeps null headcount and counts as em dashes and preserves real zero", async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        envelope([
          record,
          {
            ...record,
            id: 7,
            course_id: 39,
            course_code: "CSC 208",
            predicted_headcount: "0.00",
          },
        ]),
      ),
    );
    open();
    const nullRow = (await screen.findByText("CSC 207")).closest("tr");
    const zeroRow = screen.getByText("CSC 208").closest("tr");
    expect(within(nullRow).getAllByRole("cell")[2].textContent).toBe("—");
    expect(within(zeroRow).getAllByRole("cell")[2].textContent).toBe("0");
    const editor = await openEditor();
    expect(within(editor).getByText("Implied sections · 0")).toBeTruthy();
    expect(within(editor).getAllByText("Implied sections · —")).toHaveLength(2);
  });

  it("requires notes when the flags disagree with an available forecast", async () => {
    fetchMock.mockResolvedValueOnce(json(envelope([{ ...record, implied_lecture_sections: 2 }])));
    open();
    const editor = await openEditor();
    fireEvent.click(
      within(within(editor).getByRole("group", { name: "Lecture" })).getByRole("radio", {
        name: "Closed",
      }),
    );
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    expect(puts()).toHaveLength(0);
    expect(
      within(editor).getByText("Add a reason when your decision is different from the forecast."),
    ).toBeTruthy();
  });

  it("handles a backend-required reason when the list provides no comparable counts", async () => {
    fetchMock.mockImplementation(async (_, init) => {
      if (init.method === "GET") return json(envelope([record]));
      if (JSON.parse(init.body).decision_notes) return json(record);
      return json(
        {
          error: {
            code: "VALIDATION_ERROR",
            details: [{ path: "decision_notes", code: "required_when_differs" }],
          },
        },
        400,
      );
    });
    open();
    const editor = await openEditor();
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await within(editor).findByText("Add a reason when your decision is different from the forecast.");
    fireEvent.change(within(editor).getByRole("textbox", { name: "Decision notes" }), {
      target: { value: "Schedule conflict" },
    });
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await screen.findByText("Offering decision saved.");
    expect(puts().map((body) => body.decision_notes)).toEqual([undefined, "Schedule conflict"]);
  });

  it("sends search, exact filters, sorting, and pages to the server", async () => {
    fetchMock.mockImplementation(async (url) => {
      const params = new URL(url).searchParams;
      const page = Number(params.get("page"));
      return json(
        envelope([{ ...record, course_code: page === 2 ? "PAGE 2" : "CSC 207" }], page, 24),
      );
    });
    open();
    await screen.findByText("CSC 207");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "organization" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Bylaw" }), {
      target: { value: "bylaw_2025" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Filter by course ID" }), {
      target: { value: "38" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), {
      target: { value: "-approved_at" },
    });
    await waitFor(() => expect(queries().at(-1).get("q")).toBe("organization"));
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    await screen.findByText("PAGE 2");
    expect(Object.fromEntries(queries().at(-1))).toEqual({
      termId: "7",
      q: "organization",
      bylaw_code: "bylaw_2025",
      course_id: "38",
      sort: "-approved_at",
      page: "2",
      page_size: "10",
    });
  });

  it("loads a term by ID and checks for an existing course decision before creating", async () => {
    open("/coordinator/decisions");
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Academic term ID" }), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Load term" }));
    await screen.findByText("CSC 207");
    fireEvent.click(screen.getByRole("button", { name: "Add decision" }));
    const editor = await screen.findByRole("dialog");
    fireEvent.change(within(editor).getByRole("textbox", { name: "Course ID" }), {
      target: { value: "38" },
    });
    fireEvent.click(within(editor).getByRole("button", { name: "Load course" }));
    const lecture = await within(editor).findByRole("group", { name: "Lecture" });
    expect(within(lecture).getByRole("radio", { name: "Open" }).checked).toBe(true);
    expect(Object.fromEntries(queries().at(-1))).toEqual({
      termId: "7",
      course_id: "38",
      page: "1",
      page_size: "1",
    });
  });

  it("prefills the editor from an assistant draft and saves only on Save", async () => {
    openEntry({
      pathname: "/coordinator/decisions",
      state: {
        assistantDraft: {
          kind: "offering_decision",
          values: {
            course_id: 38,
            academic_term_id: 7,
            lecture_open: false,
            lab_open: true,
            decision_notes: "Draft from the assistant",
          },
        },
      },
    });
    const editor = await screen.findByRole("dialog");
    const lecture = await within(editor).findByRole("group", { name: "Lecture" });
    expect(within(editor).getByText("From the assistant")).toBeTruthy();
    expect(within(lecture).getByRole("radio", { name: "Closed" }).checked).toBe(true);
    expect(puts()).toHaveLength(0);
    fireEvent.click(within(editor).getByRole("button", { name: "Save decision" }));
    await screen.findByText("Offering decision saved.");
    expect(puts()).toEqual([
      {
        course_id: 38,
        academic_term_id: 7,
        lecture_open: false,
        tutorial_open: false,
        lab_open: true,
        decision_notes: "Draft from the assistant",
      },
    ]);
  });

  it("ignores an assistant draft with unknown fields", () => {
    const values = { course_id: 38, academic_term_id: 7 };
    expect(readAssistantDraft({ assistantDraft: { kind: "offering_decision", values } })).toEqual({
      courseId: 38,
      termId: 7,
      flags: {},
      notes: null,
    });
    for (const bad of [
      { ...values, approved_by: 1 },
      { ...values, lecture_open: "yes" },
      { course_id: 38 },
    ]) {
      expect(
        readAssistantDraft({ assistantDraft: { kind: "offering_decision", values: bad } }),
      ).toBeNull();
    }
    expect(readAssistantDraft({ assistantDraft: { kind: "other", values } })).toBeNull();
    expect(
      readAssistantDraft({ assistantDraft: { kind: "offering_decision", values: null } }),
    ).toBeNull();
    expect(readAssistantDraft(null)).toBeNull();
  });
});
