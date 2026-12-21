import { getRunCourse, listRunCourses } from "./forecastRuns";

/**
 * Section calculation, built from the forecast run's course rows (backend #56): class sizes
 * and implied sections are stored on each offering_forecast row, so nothing is recomputed.
 * implied = ceil(sized_on / class_size); sized_on is the level the prediction run chose (mean, P70 by default,
 * or P80; sizing_level, from the server) and the headcount on runs without a prediction. Null for a component the course lacks.
 * Component entry: { component_type, exists, lab_kind, weekly_contact_hours, class_size,
 *   implied_sections, formula, open }
 */

const COMPONENT_TYPES = ["lecture", "tutorial", "lab"];

// One section row from a run course row. `components` (course_component rows) is known only
// on the detail read; without it a component exists when the run stored a class size for it.
function toSectionRow(row, components = null) {
  const decision = row.decision ?? null;
  const sizedOn = row.sized_on ?? row.headcount_p80 ?? row.predicted_headcount ?? null;
  const parts = COMPONENT_TYPES.map((type) => {
    const stored = components?.find((c) => c.component_type === type) ?? null;
    const classSize = row[`${type}_class_size`] ?? null;
    return {
      component_type: type,
      exists: components ? Boolean(stored) : classSize != null,
      lab_kind: stored?.lab_kind ?? null,
      weekly_contact_hours: stored?.weekly_contact_hours ?? null,
      class_size: classSize,
      implied_sections: classSize == null ? null : (row[`implied_${type}_sections`] ?? null),
      // Display only; the stored implied count is the source of truth.
      formula:
        classSize && sizedOn != null ? `ceil(${sizedOn} / ${classSize})` : null,
      open: decision ? decision[`${type}_open`] : null,
    };
  });
  return {
    offering_forecast_id: row.offering_forecast_id,
    forecast_run_id: row.forecast_run_id,
    academic_term_id: row.academic_term_id,
    course_id: row.course_id,
    course_code: row.course_code,
    course_title: row.course_title,
    bylaw_code: row.bylaw_code,
    method: row.method,
    predicted_headcount: row.predicted_headcount,
    headcount_p80: row.headcount_p80 ?? null,
    sizing_level: row.sizing_level ?? (row.headcount_p80 != null ? "p80" : null),
    sized_on: sizedOn,
    is_incomplete: row.is_incomplete,
    has_components: parts.some((part) => part.exists),
    components: parts,
    decision_status:
      row.decision_status ??
      (decision &&
      [decision.lecture_open, decision.tutorial_open, decision.lab_open].some((f) => f != null)
        ? "decided"
        : "pending"),
  };
}

// The class sizes the run stored, per component (null where no course used it).
function classSizes(rows) {
  return Object.fromEntries(
    COMPONENT_TYPES.map((type) => [
      type,
      rows.find((row) => row[`${type}_class_size`] != null)?.[`${type}_class_size`] ?? null,
    ]),
  );
}

/**
 * One page of section rows for a run.
 * @param {string} runId
 * @param {{ page?: number, page_size?: number }} [query]
 */
export async function listRunSections(runId, query = {}) {
  const data = await listRunCourses(runId, { page: query.page, page_size: query.page_size });
  return {
    ...data,
    items: data.items.map((row) => toSectionRow(row)),
    class_sizes: classSizes(data.items),
  };
}

/**
 * One course's sections, with its stored components (lab kind, weekly hours).
 * @param {string} runId
 * @param {number} courseId
 */
export async function getRunCourseSections(runId, courseId) {
  const detail = await getRunCourse(runId, courseId);
  return { ...toSectionRow(detail, detail.components ?? []), class_sizes: classSizes([detail]) };
}
