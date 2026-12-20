import { http } from "@/services/http";

/**
 * Advisor views of assigned students (backend /api/advisor/*, only the advisor's assigned students).
 * A student not assigned to the signed-in advisor answers 403 FORBIDDEN.
 * Flag codes: low_cgpa | unresolved_attempt | failed_outstanding | no_template | null_credit_cap.
 */
export const advisorStudentsApi = {
  /**
   * GET /advisor/students
   * @param {{ q?: string, bylaw?: "old_cs"|"bylaw_2025"|"all", standing?: string,
   *   flag?: string, sort?: string, page?: number, page_size?: number }} [query]
   *   standing: a standing level or "not_scored"; flag: one flag code.
   * @returns {Promise<{ items: Array<{ id, university_id, full_name, cohort_year, bylaw_id,
   *   bylaw_code, program_code, track_code, has_template, credits_passed, graduation_credits,
   *   progress_percent, cgpa, standing, standing_status, unresolved_count, flags }>,
   *   total: number, page: number, page_size: number }>}
   */
  list: (query) => http.get("/advisor/students", { query }),

  /**
   * GET /advisor/students/:studentId — academic overview.
   * @param {number|string} studentId
   * @returns {Promise<{ student_status, profile, summary, flags?: string[], information_cutoff_term,
   *   transcript: Array<{ academic_term_id, academic_year, term_type, credits_attempted,
   *   credits_passed, term_gpa, courses: Array<{ enrollment_id, course_id, code, title, credits,
   *   counts_in_gpa, status, attempt_state, percentage, final_exam_percentage, letter,
   *   attempt_number }> }>, credit_limit: { academic_term_id, term_type, cgpa, matched_row,
   *   floor_row, max_credits, min_credits, unevaluated_populations, data_gap_ids } }>}
   *   Non-active students return historical profile, summary, and transcript only.
   *   summary = academicSummary() + graduation_credits, credits_remaining, progress_percent,
   *   standing_status ("scored" | "not_scored").
   */
  get: (studentId) => http.get(`/advisor/students/${encodeURIComponent(studentId)}`),

  /**
   * GET /advisor/students/:studentId/courses — offering-relevant remaining plan courses.
   * @param {number|string} studentId
   * @param {{ academic_term_id?: number, eligibility?: "eligible"|"not_eligible"|"unresolved",
   *   projection?: "expected"|"unresolved"|"later" }} [query]
   * @returns {Promise<{ profile, summary, next_standing, planning_term,
   *   counts: { remaining, remaining_credits, eligible, unresolved, not_eligible },
   *   items: Array<{ course_id, code, title, credits, counts_toward_degree, plan_semester,
   *   plan_year, plan_term, attempts, last_attempt, eligibility, requisite_groups, projection,
   *   offering }> }>} Non-active students receive HISTORICAL_RECORDS_ONLY.
   *   offering is the same course-level object as advisorOfferingsApi rows.
   */
  courses: (studentId, query) =>
    http.get(`/advisor/students/${encodeURIComponent(studentId)}/courses`, { query }),

  /**
   * GET /advisor/students/:studentId/plan: the plan sheet with the student's progress (same body
   * as studentApi.plan). Not assigned: 403; graduated or transferred: 403 HISTORICAL_RECORDS_ONLY.
   */
  plan: (studentId) => http.get(`/advisor/students/${encodeURIComponent(studentId)}/plan`),

  /** POST /advisor/students/:studentId/add-drop/check (read only). */
  addDropCheck: (studentId, body) =>
    http.post(`/advisor/students/${encodeURIComponent(studentId)}/add-drop/check`, body),

  /** GET /advisor/students/:studentId/custom-plan (same body as studentApi.customPlan). */
  customPlan: (studentId) =>
    http.get(`/advisor/students/${encodeURIComponent(studentId)}/custom-plan`),

  /** GET /advisor/students/:studentId/expected-graduation. */
  expectedGraduation: (studentId) =>
    http.get(`/advisor/students/${encodeURIComponent(studentId)}/expected-graduation`),

  /** GET /advisor/students/:studentId/saved-plan: the saved plan or { saved: false }. */
  savedPlan: (studentId) => http.get(`/advisor/students/${encodeURIComponent(studentId)}/saved-plan`),

  /** POST: store the engine's current proposal as the student's plan. */
  saveEnginePlan: (studentId) => http.post(`/advisor/students/${encodeURIComponent(studentId)}/saved-plan`),

  /** PUT { terms: [{ academic_year, term_type, courses: [{ course_id }] }] }: replace the plan. */
  replaceSavedPlan: (studentId, terms) =>
    http.put(`/advisor/students/${encodeURIComponent(studentId)}/saved-plan`, { terms }),

  /** DELETE: remove the saved plan. */
  deleteSavedPlan: (studentId) => http.delete(`/advisor/students/${encodeURIComponent(studentId)}/saved-plan`),
};
