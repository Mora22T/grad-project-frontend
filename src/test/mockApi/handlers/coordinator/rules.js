import { courses, placements, requisites } from "../../data/courses";
import {
  bylaws,
  creditLimits,
  gradeScaleEntries,
  gradeScales,
  standingBands,
  programs,
  tracks,
} from "../../data/reference";
import { planTemplates } from "../../data/admin/study-plans";
import { students } from "../../data/people";
import { courseRef } from "../../data/coordinator/views";
import { mockError } from "../../errors";
import { requireRole } from "../../session";

/**
 * GET /courses/:courseId/rules is a CONTRACT endpoint (docs/api-contract.md): the stored
 * requisite groups for one course. Same group_number = AND, different groups = OR.
 *
 * GET /coordinator/bylaw-reference is a PROPOSAL for the Bylaw and rule reference screen:
 * the stored rule rows of both bylaws side by side, read-only.
 */

function toRequisite(row) {
  const band = row.standing_band_id
    ? standingBands.find((item) => item.id === row.standing_band_id)
    : null;
  const placement = row.placement_id
    ? placements.find((item) => item.id === row.placement_id)
    : null;
  return {
    id: row.id,
    requisite_type: row.requisite_type,
    required_course: row.required_course_id ? courseRef(row.required_course_id) : null,
    standing_band: band
      ? {
          id: band.id,
          level: band.level,
          min_credits_passed: band.min_credits_passed,
          max_credits_passed: band.max_credits_passed,
        }
      : null,
    placement: placement ? { id: placement.id, code: placement.code, name: placement.name } : null,
    source_reference: row.source_reference,
  };
}

// Draft backend PR #39: only stored bylaw fields enter the comparison.
const COMPARED_FIELDS = [
  "graduation_credits",
  "pass_percentage",
  "final_exam_min_percentage",
  "training_credits_excluded_from_gpa",
];
function comparison() {
  const old = bylaws.find((row) => row.code === "old_cs");
  const current = bylaws.find((row) => row.code === "bylaw_2025");
  return COMPARED_FIELDS.map((parameter) => ({
    parameter,
    old_cs: old?.[parameter] ?? null,
    bylaw_2025: current?.[parameter] ?? null,
    old_cs_source: old?.source_reference ?? null,
    bylaw_2025_source: current?.source_reference ?? null,
  }));
}

export default [
  {
    method: "GET",
    path: "/courses/:courseId/rules",
    handler: ({ params }) => {
      requireRole("coordinator");
      const course = courseRef(params.courseId);
      if (!course) throw mockError(404, "NOT_FOUND", `Course ${params.courseId} not found`);
      const rows = requisites.filter((row) => row.course_id === course.id);
      const groupNumbers = [...new Set(rows.map((row) => row.group_number))].sort((a, b) => a - b);
      return {
        course_id: course.id,
        course,
        groups: groupNumbers.map((groupNumber) => ({
          group_number: groupNumber,
          requisites: rows.filter((row) => row.group_number === groupNumber).map(toRequisite),
        })),
      };
    },
  },
  {
    method: "GET",
    path: "/coordinator/bylaw-reference",
    handler: () => {
      requireRole("coordinator");
      return bylawReferenceData();
    },
  },
];

export function bylawReferenceData() {
  return {
    bylaws: bylaws.map((bylaw) => {
      const limits = creditLimits
        .filter((limit) => limit.bylaw_id === bylaw.id)
        .sort((a, b) => a.priority - b.priority);
      const bands = standingBands.filter((band) => band.bylaw_id === bylaw.id);
      const scale = gradeScales.find((item) => item.bylaw_id === bylaw.id) ?? null;
      const courseIds = courses.filter((c) => c.bylaw_id === bylaw.id).map((c) => c.id);
      const requisiteCount = requisites.filter((r) => courseIds.includes(r.course_id)).length;
      const ownPrograms = programs.filter((program) => program.bylaw_id === bylaw.id);
      const ownTracks = tracks.filter((track) =>
        ownPrograms.some((program) => program.id === track.program_id),
      );
      const letters = gradeScaleEntries.filter((entry) => entry.grade_scale_id === scale?.id);
      return {
        ...bylaw,
        programs: ownPrograms,
        tracks: ownTracks,
        program_count: ownPrograms.length,
        track_count: ownTracks.length,
        credit_limit_count: limits.length,
        grade_scale_id: scale?.id ?? null,
        grade_letter_count: letters.length,
        standing_band_count: bands.length,
        plan_template_count: planTemplates.filter((plan) => plan.bylaw_id === bylaw.id).length,
        student_count: students.filter((student) => student.bylaw_id === bylaw.id).length,
        credit_limits: limits,
        standing_bands: bands,
        grade_scale: scale
          ? {
              ...scale,
              entries: letters,
            }
          : null,
        // Derived counts for the "Registered constraints" stat card.
        course_count: courseIds.length,
        requisite_count: requisiteCount,
        rule_count: limits.length,
      };
    }),
    // PR #39 leaves the class-size source open.
    class_sizes: null,
    comparison: comparison(),
  };
}
