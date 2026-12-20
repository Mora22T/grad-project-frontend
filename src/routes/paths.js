/**
 * Every URL in the app. Import from here instead of hard-coding strings,
 * so a path change is a one-line edit.
 */
export const PATHS = Object.freeze({
  // Public
  landing: "/",
  login: "/login",
  advisorSignUp: "/signup/advisor",
  sessionExpired: "/session-expired",

  // Shared (any signed-in role)
  notifications: "/notifications",
  help: "/help",
  profile: "/profile",
  messages: "/messages",

  admin: {
    dashboard: "/admin",
    users: "/admin/users",
    universityData: "/admin/university-data",
    courses: "/admin/courses",
    programs: "/admin/programs",
    studyPlans: "/admin/study-plans",
    bylaws: "/admin/bylaws",
    creditLimits: "/admin/credit-limits",
    creditLimitsImport: "/admin/credit-limits/import",
    gradeScales: "/admin/grade-scales",
    terms: "/admin/terms",
    imports: "/admin/imports",
    dataGaps: "/admin/data-gaps",
    audit: "/admin/audit",
    advisorAssignments: "/admin/advisor-assignments",
  },

  coordinator: {
    dashboard: "/coordinator",
    forecastRuns: "/coordinator/forecast-runs",
    forecastRunDetails: "/coordinator/forecast-runs/:runId",
    courseForecasts: "/coordinator/course-forecasts",
    courseForecastDetails: "/coordinator/course-forecasts/:courseId",
    sections: "/coordinator/sections",
    decisions: "/coordinator/decisions",
    decisionHistory: "/coordinator/decisions/history",
    rules: "/coordinator/rules",
    rulesImport: "/coordinator/rules-import",
    creditLimits: "/coordinator/credit-limits",
    studyPlans: "/coordinator/study-plans",
    dataGaps: "/coordinator/data-gaps",
    advisorAssignments: "/coordinator/advisor-assignments",
  },

  student: {
    dashboard: "/student",
    academicData: "/student/academic-data",
    expectedOfferings: "/student/expected-offerings",
    offeringDetails: "/student/expected-offerings/:courseId",
    myCourses: "/student/my-courses",
    myPlan: "/student/plan",
    customPlan: "/student/custom-plan",
    addDrop: "/student/add-drop",
  },

  advisor: {
    dashboard: "/advisor",
    students: "/advisor/students",
    studentOverview: "/advisor/students/:studentId",
    studentCourses: "/advisor/students/:studentId/courses",
    studentPlan: "/advisor/students/:studentId/plan",
    studentCustomPlan: "/advisor/students/:studentId/custom-plan",
    studentAddDrop: "/advisor/students/:studentId/add-drop",
    addDropRequests: "/advisor/add-drop-requests",
    offerings: "/advisor/offerings",
    offeringForecast: "/advisor/offerings/:courseId",
    rules: "/advisor/rules",
  },
});
