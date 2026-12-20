import { http } from "@/services/http";

/**
 * Offering decisions. CONTRACT endpoints (docs/api-contract.md, forecast-io.md
 * "Decision is a separate PUT"). The approver always comes from the session.
 */

/**
 * GET /offering-decisions?termId= (contract). Decisions for one term.
 * @param {{ termId: number, q?: string, bylaw_code?: string, course_id?: number,
 *   sort?: string, page?: number, page_size?: number }} query termId is required (400).
 * @returns {Promise<{ items: Array<{ id: number, academic_term_id: number, course_id: number,
 *   offering_forecast_id: number|null, lecture_open: boolean|null,
 *   tutorial_open: boolean|null, lab_open: boolean|null, decision_notes: string|null,
 *   approved_by_user_id: number|null, approved_by_name: string|null,
 *   approved_at: string|null, created_at: string, updated_at: string, course_code: string,
 *   course_title: string, bylaw_code: string, components: string[],
 *   implied_lecture_sections: number|null, implied_tutorial_sections: number|null,
 *   implied_lab_sections: number|null, predicted_headcount: string|null,
 *   differs_from_implied: boolean }>, total: number, page: number, page_size: number }>}
 */
export function listOfferingDecisions({ termId, q, bylaw_code, course_id, sort, page, page_size }) {
  return http.get("/offering-decisions", {
    query: { termId, q, bylaw_code, course_id, sort, page, page_size },
  });
}

/**
 * PUT /offering-decisions (contract). Upserts the decision for one course and term.
 * The record is identified by course and term. offering_forecast_id is the forecast row of the run the
 * coordinator is viewing; without it the backend uses the newest usable row.
 * @param {{ course_id: number, academic_term_id: number,
 *   lecture_open: boolean|null, tutorial_open: boolean|null, lab_open: boolean|null,
 *   decision_notes?: string, offering_forecast_id?: number }} decision Flags are null for components the course lacks.
 *   decision_notes is required when the opening differs from the implied counts (400
 *   `required_when_differs`).
 * @returns {Promise<object>} The saved decision row (same shape as a list item).
 */
export function saveOfferingDecision({
  course_id,
  academic_term_id,
  lecture_open,
  tutorial_open,
  lab_open,
  decision_notes,
  offering_forecast_id,
}) {
  return http.put("/offering-decisions", {
    course_id,
    academic_term_id,
    ...(offering_forecast_id && { offering_forecast_id }),
    lecture_open,
    tutorial_open,
    lab_open,
    decision_notes,
  });
}
