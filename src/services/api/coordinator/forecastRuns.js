import { http } from "@/services/http";

/**
 * Forecast runs. CONTRACT endpoints (docs/api-contract.md, docs/forecast-io.md,
 * docs/evidence-format.md). Coordinator only; other roles get 403.
 */

/**
 * POST /forecast-runs (contract). Starts one baseline run.
 * @param {{ targetTermId: number, informationCutoffTermId: number,
 *   expectedIntake?: Array<{ termId: number, count: number, bylaw?: "old_cs"|"bylaw_2025" }>,
 *   includeOutsidePrerequisites?: boolean, includeAboveCapExceptions?: boolean,
 *   offeredCourseIds?: number[], sizingLevel?: "mean"|"p70"|"p80" }} body
 *   sizingLevel: what a prediction run's sections are sized on (default p70; stored with each row and in the label).
 *   offeredCourseIds: courses the coordinator marks as offered in the target season, on top of what history
 *   says (prediction runs only; a marked course has no history there, so its number is rough).
 *   The two switches default to true on the server (prediction runs only): students who register without
 *   a prerequisite passed, and registrations above the credit cap (council exceptions or swaps).
 *   The cutoff must precede the target term, otherwise 400 VALIDATION_ERROR. expectedIntake: starters the
 *   coordinator expects after the newest one in the data (an assumption, stored with the run).
 * @returns {Promise<{ forecast_run_id: string, students_without_template: number,
 *   academic_term_id: number, information_cutoff_term_id: number, status: string,
 *   course_count: number, incomplete_course_count: number, started_at: string,
 *   finished_at: string }>}
 */
export function createForecastRun({
  targetTermId,
  informationCutoffTermId,
  expectedIntake = [],
  includeOutsidePrerequisites = true,
  includeAboveCapExceptions = true,
  offeredCourseIds = [],
  offeredEstimates = [],
  sizingLevel = "p70",
}) {
  return http.post("/forecast-runs", {
    targetTermId,
    informationCutoffTermId,
    expectedIntake,
    includeOutsidePrerequisites,
    includeAboveCapExceptions,
    offeredCourseIds,
    offeredEstimates,
    sizingLevel,
  });
}

/**
 * GET /forecast-runs?termId= (contract). Runs for one target term. Omitting termId lists
 * every term's runs (mock extension, proposal).
 * @param {{ termId?: number, status?: string, sort?: string, page?: number,
 *   page_size?: number }} [query]
 * @returns {Promise<{ items: Array<{ id: string, forecast_run_id: string,
 *   academic_term_id: number, information_cutoff_term_id: number, status: string,
 *   method_label: string, started_by_name: string, started_at: string,
 *   finished_at: string, course_count: number, incomplete_course_count: number,
 *   students_without_template: number|null, error_message: string|null,
 *   term_type: string, academic_year: number, cutoff_term_type: string,
 *   cutoff_academic_year: number }>, total: number, page: number, page_size: number }>}
 */
export function listForecastRuns(query) {
  return http.get("/forecast-runs", { query });
}

/**
 * GET /forecast-runs/:runId/courses (contract). Dashboard rows for one run.
 * @param {string} runId
 * @param {{ q?: string, bylaw_code?: "old_cs"|"bylaw_2025", method?: string,
 *   is_incomplete?: boolean, decision_status?: "decided"|"pending",
 *   has_unresolved?: boolean, sort?: string, page?: number, page_size?: number }} [query]
 * @returns {Promise<{ items: Array<{ offering_forecast_id: number, forecast_run_id: string,
 *   course_id: number, course_code: string, course_title: string, credits: number,
 *   bylaw_code: string, method: "rates"|"simple_count", predicted_headcount: string,
 *   implied_lecture_sections: number|null, implied_tutorial_sections: number|null,
 *   implied_lab_sections: number|null, is_incomplete: boolean,
 *   unresolved_pair_count: number, null_cap_student_count: number,
 *   first_year_undefined_student_count: number, cap_flag_unknown_student_count: number,
 *   rule_numbers: number[], decision_status: "decided"|"pending",
 *   decision: object|null }>, total: number, page: number, page_size: number }>}
 *   Implied sections are null for old-bylaw courses. Never sum old + 2025 headcounts.
 */
export function listRunCourses(runId, query) {
  return http.get(`/forecast-runs/${encodeURIComponent(runId)}/courses`, { query });
}

/**
 * GET /forecast-runs/:runId/courses/:courseId (contract). evidence-format.md aggregate
 * (no student ids) plus extra row columns.
 * @param {string} runId
 * @param {number} courseId
 * @returns {Promise<{ forecast_run_id: string, course_id: number, method: string,
 *   source_reference: string, predicted_headcount: string, is_incomplete: boolean,
 *   unresolved_pair_count: number, null_cap_student_count: number,
 *   first_year_undefined_student_count: number, cap_flag_unknown_student_count: number,
 *   by_rule: Array<{ rule_number: number, line_count: number,
 *   trimmed_by_cap_count: number }>, unresolved_reasons: Array<{ unresolved_reason: string,
 *   line_count: number }>, offering_forecast_id: number, academic_term_id: number,
 *   information_cutoff_term_id: number, lecture_class_size: number|null,
 *   tutorial_class_size: number|null, lab_class_size: number|null,
 *   implied_lecture_sections: number|null, implied_tutorial_sections: number|null,
 *   implied_lab_sections: number|null, created_at: string, course: object,
 *   components: object[], line_count_total: number, trimmed_by_cap_total: number,
 *   decision: object|null }>}
 */
export function getRunCourse(runId, courseId) {
  return http.get(`/forecast-runs/${encodeURIComponent(runId)}/courses/${courseId}`);
}

/**
 * GET /forecast-runs/export?termId=&runId= (doctor meeting 2026-12-07). CSV text: every course
 * row of the term's runs (or of one run), all result columns plus line counts per rule.
 * @param {{ termId: number, runId?: string }} query
 * @returns {Promise<string>}
 */
export function exportForecastRuns(query) {
  return http.get("/forecast-runs/export", { query });
}

/**
 * GET /forecast-runs/:runId/pools. Head count on each elective / general-education pool box of a run.
 * @param {string} runId
 * @returns {Promise<{ forecast_run_id: string, items: Array<{ elective_pool_id: number,
 *   pool_name: string, predicted_headcount: string }> }>}
 */
export function listRunPools(runId) {
  return http.get(`/forecast-runs/${encodeURIComponent(runId)}/pools`);
}

/**
 * GET /forecast-runs/:runId/accuracy. The run against the registrations the data already holds for its term.
 * @param {string} runId
 * @returns {Promise<{ forecast_run_id: string, academic_term_id: number, available: boolean,
 *   total_forecast: number, total_registered: number, weighted_error: number|null, bias: number|null,
 *   within_range_share: number|null, items: Array<{ course_id: number, course_code: string,
 *   course_title: string, forecast: number, registered: number, difference: number,
 *   within_range: boolean|null }> }>}
 */
export function getRunAccuracy(runId) {
  return http.get(`/forecast-runs/${encodeURIComponent(runId)}/accuracy`);
}

/**
 * GET /forecast-runs/offerable-courses. The old-bylaw courses on a study-plan sheet or in an elective pool,
 * for the picker that marks courses as offered in a run's season.
 * @returns {Promise<{ items: Array<{ id: number, code: string, title: string, credits: number }> }>}
 */
export function listOfferableCourses() {
  return http.get("/forecast-runs/offerable-courses");
}
