import { PATHS } from "./paths";
import { lazyPage } from "./lazyPage";

const p = PATHS.advisor;

export const advisorRoutes = [
  { path: p.dashboard, ...lazyPage(() => import("@/pages/advisor/AdvisorDashboardPage")) },
  { path: p.students, ...lazyPage(() => import("@/pages/advisor/AdvisorStudentsPage")) },
  { path: p.studentOverview, ...lazyPage(() => import("@/pages/advisor/StudentOverviewPage")) },
  { path: p.studentCourses, ...lazyPage(() => import("@/pages/advisor/StudentCoursesPage")) },
  { path: p.studentPlan, ...lazyPage(() => import("@/pages/advisor/StudentPlanPage")) },
  { path: p.studentCustomPlan, ...lazyPage(() => import("@/pages/advisor/StudentCustomPlanPage")) },
  { path: p.studentAddDrop, ...lazyPage(() => import("@/pages/advisor/StudentAddDropPage")) },
  { path: p.addDropRequests, ...lazyPage(() => import("@/pages/advisor/AddDropRequestsPage")) },
  { path: p.rules, ...lazyPage(() => import("@/pages/advisor/AdvisorRulesPage")) },
  { path: p.offerings, ...lazyPage(() => import("@/pages/advisor/OfferingForecastPage")) },
  {
    path: p.offeringForecast,
    ...lazyPage(() => import("@/pages/advisor/OfferingInformationPage")),
  },
];
