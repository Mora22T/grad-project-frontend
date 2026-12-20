import { ROLES } from "@/config/roles";
import { PATHS } from "@/routes/paths";

/**
 * Top navigation per role, in the order the designs show.
 * `label` is a key in the "nav" i18n namespace; `icon` is a Material Symbols name.
 * `end` makes the link active only on an exact match (used for dashboards).
 */
export const NAVIGATION = Object.freeze({
  [ROLES.ADMIN]: [
    { to: PATHS.admin.dashboard, label: "dashboard", icon: "dashboard", end: true },
    { to: PATHS.admin.users, label: "users", icon: "group" },
    { to: PATHS.admin.advisorAssignments, label: "advisorAssignments", icon: "supervisor_account" },
    { to: PATHS.admin.universityData, label: "universityData", icon: "account_balance" },
    { to: PATHS.admin.courses, label: "courses", icon: "menu_book" },
    { to: PATHS.admin.programs, label: "programs", icon: "account_tree" },
    { to: PATHS.admin.studyPlans, label: "studyPlans", icon: "list_alt" },
    { to: PATHS.admin.bylaws, label: "bylaws", icon: "gavel" },
    { to: PATHS.admin.creditLimits, label: "creditLimits", icon: "speed" },
    { to: PATHS.admin.gradeScales, label: "gradeScales", icon: "grade" },
    { to: PATHS.admin.terms, label: "terms", icon: "calendar_month" },
    { to: PATHS.admin.imports, label: "imports", icon: "upload_file" },
    { to: PATHS.admin.dataGaps, label: "dataGaps", icon: "report" },
    { to: PATHS.admin.audit, label: "audit", icon: "history" },
  ],
  [ROLES.COORDINATOR]: [
    {
      to: PATHS.coordinator.dashboard,
      forecastContext: "term",
      label: "dashboard",
      icon: "dashboard",
      end: true,
    },
    {
      to: PATHS.coordinator.forecastRuns,
      forecastContext: "term",
      label: "forecast",
      icon: "monitoring",
      also: [PATHS.coordinator.courseForecasts],
    },
    {
      to: PATHS.coordinator.sections,
      forecastContext: "run",
      label: "sections",
      icon: "view_column",
    },
    {
      to: PATHS.coordinator.decisions,
      label: "decisions",
      icon: "fact_check",
      also: [PATHS.coordinator.decisionHistory],
    },
    { to: PATHS.coordinator.rules, label: "rules", icon: "gavel" },
    { to: PATHS.coordinator.creditLimits, label: "creditLimits", icon: "speed" },
    { to: PATHS.coordinator.studyPlans, label: "studyPlans", icon: "list_alt" },
    { to: PATHS.coordinator.dataGaps, label: "dataGaps", icon: "report" },
    {
      to: PATHS.coordinator.advisorAssignments,
      label: "advisorAssignments",
      icon: "supervisor_account",
    },
  ],
  [ROLES.STUDENT]: [
    { to: PATHS.student.dashboard, label: "dashboard", icon: "dashboard", end: true },
    { to: PATHS.student.academicData, label: "academicData", icon: "school" },
    { to: PATHS.student.expectedOfferings, label: "expectedOfferings", icon: "event_available" },
    { to: PATHS.student.myPlan, label: "myPlan", icon: "account_tree" },
    { to: PATHS.student.myCourses, label: "myCourses", icon: "menu_book" },
  ],
  [ROLES.ADVISOR]: [
    { to: PATHS.advisor.dashboard, label: "dashboard", icon: "dashboard", end: true },
    { to: PATHS.advisor.students, forecastContext: "term", label: "students", icon: "groups" },
    { to: PATHS.advisor.addDropRequests, label: "addDropRequests", icon: "swap_horiz" },
    {
      to: PATHS.advisor.offerings,
      forecastContext: "term",
      label: "offeringInformation",
      icon: "event_note",
    },
    { to: PATHS.advisor.rules, label: "rules", icon: "gavel" },
  ],
});
