import { afterEach, beforeEach, expect, it } from "vitest";
import { env } from "@/config/env";
import { exportForecastRuns } from "@/services/api/coordinator/forecastRuns";
import { forecastRuns } from "@/test/mockApi/data/forecasts";
import { appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";

const priorEnv = { ...env };
beforeEach(() => {
  Object.assign(env, { useMocks: true, realApiPaths: [] });
  setSessionUser(appUsers.find((user) => user.username === "coordinator"));
});
afterEach(() => {
  Object.assign(env, priorEnv);
  setSessionUser(null);
});

it("asks the server for the detailed file of a term and gets CSV text with a header row", async () => {
  const run = forecastRuns[0];
  const csv = await exportForecastRuns({ termId: run.academic_term_id });
  expect(typeof csv).toBe("string");
  const lines = csv.trim().split("\n");
  expect(lines[0]).toBe("run_id,course_code");
  expect(lines.length).toBeGreaterThan(1);
  expect(lines[1].startsWith(run.id)).toBe(true);
});
