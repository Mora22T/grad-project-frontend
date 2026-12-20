import { http } from "@/services/http";

/**
 * The signed-in student's own views (backend /api/student/*, docs/api-contract.md).
 * The student comes from the session cookie, so no function takes a student id.
 * Students have no stored name: pages label them by university ID.
 * Enum fields are codes; the UI translates them.
 *   decision_status: open | not_open | not_decided | not_forecast
 *   eligibility:     eligible | not_eligible | unresolved (plus passed on offerings)
 *   plan_status:     behind | this_term | later
 */
export const studentApi = {
  /**
   * GET /student/dashboard (the planning term is the newest run's target term)
   * @returns {Promise<{ profile: object, summary: object, planning_term: object,
   *   planning_position: { study_year: number, term_type: string, ordinal: number },
   *   has_template: boolean, run: object|null,
   *   decision_counts: { open: number, not_open: number, not_decided: number },
   *   credit_limit: { max_credits: number|null, min_credits: number|null, graduating: boolean,
   *     matched_row: object|null },
   *   expected_this_term: object[], remaining_counts: object }>}
   */
  // No arguments: React Query passes its own context object to queryFn.
  dashboard: () => http.get("/student/dashboard"),

  /**
   * GET /student/academic-data
   * @returns {Promise<{ profile: object (incl. advisor_name, null when none is assigned),
   *   summary: { credits_passed, cgpa, standing, standing_band, attempts, unresolved_count,
   *     graduation_credits, credits_remaining, progress_percent },
   *   terms: Array<{ term: object, courses: object[], credits_attempted: number,
   *     credits_passed: number, term_gpa: string|null }>, in_progress: object[] }>}
   */
  academicData: () => http.get("/student/academic-data"),

  /**
   * GET /student/plan: the whole plan sheet in the admin plan grid shape, each slot with
   * `progress: { status, attempts, letter, taken? }` (passed | registered | failed | withdrawn |
   * unresolved | not_taken), plus has_template, source_sheet, graduation_credits, credits_passed,
   * credits_passed_on_sheet, credits_registered_on_sheet, counts per status.
   */
  plan: () => http.get("/student/plan"),

  /**
   * GET /student/expected-offerings
   * @param {{ academic_term_id?: number, q?: string, decision_status?: string,
   *   eligibility?: string, plan_status?: string, on_my_plan?: boolean,
   *   expected_for_me?: boolean, sort?: string, page?: number, page_size?: number }} [query]
   * @returns {Promise<{ term: object, run: object|null, summary: object, items: object[],
   *   total: number, page: number, page_size: number }>}
   */
  expectedOfferings: (query) => http.get("/student/expected-offerings", { query }),

  /**
   * GET /student/expected-offerings/:courseId (404 for a course outside the student's bylaw)
   * @param {number|string} courseId
   * @returns {Promise<{ term: object, run: object|null, course: object, components: object[],
   *   offering: object, eligibility: string, requisite_groups: object[], blocked_by: object[],
   *   plan: object|null, planning_position: object, expected_for_me: boolean,
   *   reasons: Array<{ code: string, ok: boolean|null, detail: string }>,
   *   same_plan_term_courses: object[], offering_history: object[] }>}
   */
  expectedOffering: (courseId) => http.get(`/student/expected-offerings/${courseId}`),

  /**
   * GET /student/my-courses: plan courses not yet passed.
   * @param {{ academic_term_id?: number, q?: string, plan_status?: string,
   *   eligibility?: string, decision_status?: string, expected_for_me?: boolean,
   *   sort?: string, page?: number, page_size?: number }} [query]
   * @returns {Promise<{ term: object, run: object|null, planning_position: object,
   *   has_template: boolean, source_sheet: string|null, summary: object,
   *   credit_limit: object, items: object[], total: number, page: number, page_size: number }>}
   */
  myCourses: (query) => http.get("/student/my-courses", { query }),

  /** POST /student/add-drop/check: read-only check of an add/drop against the credit limit. */
  addDropCheck: (body) => http.post("/student/add-drop/check", body),

  /** GET /student/add-drop/requests: this student's requests, newest first. */
  addDropRequests: () => http.get("/student/add-drop/requests"),

  /** POST /student/add-drop/requests { add, drop, note? }: ask the advisor. 409 ADD_DROP_NOT_ALLOWED / ADD_DROP_PENDING. */
  requestAddDrop: (body) => http.post("/student/add-drop/requests", body),

  /** POST /student/add-drop/requests/:id/cancel. */
  cancelAddDrop: (id) => http.post(`/student/add-drop/requests/${id}/cancel`),

  /** GET /student/saved-plan: the plan the advisor saved, or { saved: false }. */
  savedPlan: () => http.get("/student/saved-plan"),

  /** GET /student/custom-plan: the computed term-by-term plan with its projected last term. */
  customPlan: () => http.get("/student/custom-plan"),
};
