import { courses, requisites } from "../../data/courses";
import { bylaws } from "../../data/reference";
import { requireRole } from "../../session";
import { bylawReferenceData } from "../coordinator/rules";

// Mirrors GET /api/advisor/rules: the bylaw rules plus the courses that need passed credits.
export default [
  {
    method: "GET",
    path: "/advisor/rules",
    handler: () => {
      requireRole("advisor");
      const { bylaws: rules, comparison } = bylawReferenceData();
      const credit_requirements = requisites
        .filter((row) => row.requisite_type === "credits")
        .map((row) => {
          const course = courses.find((c) => c.id === row.course_id);
          return {
            course_id: row.course_id,
            code: course?.code,
            title: course?.title,
            bylaw_code: bylaws.find((b) => b.id === course?.bylaw_id)?.code,
            min_credits_passed: row.min_credits_passed,
            source_reference: row.source_reference,
          };
        });
      return { bylaws: rules, comparison, credit_requirements };
    },
  },
];
