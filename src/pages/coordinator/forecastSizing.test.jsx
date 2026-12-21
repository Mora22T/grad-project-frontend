import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { createForecastRun } from "@/services/api/coordinator/forecastRuns";
import { listRunSections } from "@/services/api/coordinator/sections";

// Section sizing level (2026-12-21): P70 by default, mean or P80 by choice; the server sizes and reports it.
const apiUrl = "http://example.invalid/api";
const fetchMock = vi.fn();
const initialEnv = { ...env };
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const bodies = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  Object.assign(env, { apiUrl, useMocks: true, realApiPaths: ["/forecast-runs"] });
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  Object.assign(env, initialEnv);
  vi.unstubAllGlobals();
});

it("sends P70 unless the coordinator chose another level", async () => {
  fetchMock.mockImplementation(async () => json({ forecast_run_id: "r1", course_count: 1 }, 201));
  await createForecastRun({ targetTermId: 7, informationCutoffTermId: 6 });
  await createForecastRun({ targetTermId: 7, informationCutoffTermId: 6, sizingLevel: "mean" });
  expect(bodies().map((body) => body.sizingLevel)).toEqual(["p70", "mean"]);
});

it("section rows use the run's own level, and older prediction rows read as P80", async () => {
  const base = { forecast_run_id: "r1", academic_term_id: 7, bylaw_code: "old_cs", method: "rates", predicted_headcount: "100.00", lecture_class_size: 60, implied_lecture_sections: 2, is_incomplete: false };
  fetchMock.mockImplementation(async () =>
    json({
      items: [
        { ...base, offering_forecast_id: 1, course_id: 1, course_code: "CSCI 101", headcount_p80: "125.00", headcount_p70: "118.00", sizing_level: "p70", sized_on: 118 },
        { ...base, offering_forecast_id: 2, course_id: 2, course_code: "CSCI 102", headcount_p80: "125.00" },
        { ...base, offering_forecast_id: 3, course_id: 3, course_code: "CSCI 103" },
      ],
      page: 1, page_size: 100, total: 3,
    }),
  );
  const { items } = await listRunSections("r1", { page_size: 100 });
  const byCode = Object.fromEntries(items.map((row) => [row.course_code, row]));
  expect([byCode["CSCI 101"].sizing_level, byCode["CSCI 101"].sized_on]).toEqual(["p70", 118]);
  expect([byCode["CSCI 102"].sizing_level, byCode["CSCI 102"].sized_on]).toEqual(["p80", "125.00"]);
  expect([byCode["CSCI 103"].sizing_level, byCode["CSCI 103"].sized_on]).toEqual([null, "100.00"]);
});
