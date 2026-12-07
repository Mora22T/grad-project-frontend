import { http } from "@/services/http";

/**
 * GET /advisor/rules: the stored bylaw rules (credit limits, standing bands, grade scale),
 * the bylaw comparison, and the courses that need a number of passed credits. Read only.
 * @returns {Promise<{ bylaws: object[], comparison: object[],
 *   credit_requirements: Array<{ course_id: number, code: string, title: string,
 *   bylaw_code: string, min_credits_passed: number, source_reference: string }> }>}
 */
export function getAdvisorRules() {
  return http.get("/advisor/rules");
}
