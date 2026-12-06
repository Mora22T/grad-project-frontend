import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, ErrorState, Icon, Skeleton } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuth } from "@/hooks/useAuth";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";

export default function AcademicDataPage() {
  const { t } = useTranslation(["studentAcademicData", "common"]);
  useDocumentTitle(t("title"));
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["student", "academic-data"],
    queryFn: studentApi.academicData,
  });

  // Derived student profile
  const profile = useMemo(() => {
    const raw = data?.profile ?? {};
    const fullName = user?.displayName || user?.username || "—";
    const initials =
      fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase() || "NU";

    return {
      fullName,
      initials,
      studentId: raw.university_id || "—",
      program: raw.program_name || "—",
      bylaw: raw.bylaw_code
        ? t(`studentInfo.bylaws.${raw.bylaw_code}`, { defaultValue: raw.bylaw_code })
        : "—",
      cohort: raw.cohort_year == null ? "—" : String(raw.cohort_year),
      majorTrack: raw.track_name || "—",
    };
  }, [data, t, user?.displayName, user?.username]);

  // Derived standing & progress metrics
  const standingMetrics = useMemo(() => {
    const summary = data?.summary ?? {};
    const progress = summary.progress_percent == null ? null : Number(summary.progress_percent);
    const coreArea = data?.credits_by_area?.find((area) =>
      area.area?.toLowerCase().includes("core"),
    );
    const elecArea = data?.credits_by_area?.find((area) =>
      area.area?.toLowerCase().includes("elective"),
    );

    return {
      standing: summary.standing ?? null,
      standingBand: summary.standing_band ?? null,
      cgpa: summary.cgpa ?? null,
      creditsPassed: summary.credits_passed ?? null,
      graduationCredits: summary.graduation_credits ?? null,
      progressPercent: progress != null && Number.isFinite(progress) ? progress : null,
      corePassed: coreArea?.credits_passed ?? null,
      coreTotal: coreArea?.required_credits ?? null,
      elecPassed: elecArea?.credits_passed ?? null,
      elecTotal: elecArea?.required_credits ?? null,
    };
  }, [data]);

  // The backend's in_progress list contains unresolved attempts, not active enrollments.
  const currentCourses = useMemo(() => {
    return (data?.in_progress ?? []).map((item) => {
      const termType = item.term?.term_type;
      const termName = [
        termType
          ? t(`terms.${termType}`, {
              defaultValue: termType.charAt(0).toUpperCase() + termType.slice(1),
            })
          : null,
        item.term?.academic_year,
      ]
        .filter(Boolean)
        .join(" ");
      return {
        code: item.code,
        title: item.title,
        credits: item.credits,
        termLabel: termName || "—",
      };
    });
  }, [data?.in_progress, t]);

  const totalCurrentCredits = useMemo(
    () => currentCourses.reduce((sum, course) => sum + (Number(course.credits) || 0), 0),
    [currentCourses],
  );

  // Derived completed courses
  const completedCourses = useMemo(() => {
    return (data?.terms ?? []).flatMap((termRow) => {
      const termType = termRow.term?.term_type;
      const termName = [
        termType
          ? t(`terms.${termType}`, {
              defaultValue: termType.charAt(0).toUpperCase() + termType.slice(1),
            })
          : null,
        termRow.term?.academic_year,
      ]
        .filter(Boolean)
        .join(" ");
      return (termRow.courses ?? [])
        .filter((course) => course.attempt_state === "passed")
        .map((course) => ({
          code: course.code,
          title: course.title,
          credits: course.credits,
          termLabel: termName || "—",
          letter: course.letter,
          gradePoints: course.grade_points,
        }));
    });
  }, [data?.terms, t]);

  const totalCompletedCredits = standingMetrics.creditsPassed;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
          <div className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-9 w-64" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-8 w-32 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-52 rounded-xl" />
          <Skeleton className="lg:col-span-5 h-52 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        error={error}
        onRetry={refetch}
        title={t("common:error.title", { defaultValue: "Failed to load academic data" })}
        description={t("common:error.description", {
          defaultValue: "An error occurred while fetching your academic records. Please try again.",
        })}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-secondary text-label-sm font-medium">
            <span>
              {t("breadcrumb", { defaultValue: "Curriculum Record / Undergraduate Cohort" })}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-medium text-on-surface tracking-tight">
            {t("title", { defaultValue: "My Academic Data" })}
          </h1>
        </div>
        <div className="flex items-center gap-3 self-start md:self-auto">
          {data?.planning_term?.academic_year && (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-label-sm font-medium border border-outline-variant/40">
              <span className="w-2 h-2 rounded-full bg-surface-tint" />
              {t("academicYear", { year: data.planning_term.academic_year })}
            </span>
          )}
          <Button
            variant="secondary"
            onClick={() => window.print()}
            className="gap-1.5 bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-outline-variant/60"
          >
            <Icon name="print" size={16} />
            <span>{t("exportAudit", { defaultValue: "Export Audit" })}</span>
          </Button>
        </div>
      </div>

      {/* Bento Grid: Student Info (7 cols) + Standing & Progress (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Section 1: Student Information Card */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl border border-outline-variant/60 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between pb-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center ring-2 ring-surface-tint shrink-0">
                <span className="font-serif text-headline-sm font-medium text-primary">
                  {profile.initials}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-serif text-headline-sm font-medium text-on-surface leading-tight">
                  {profile.fullName}
                </span>
                <span className="text-body-xs text-secondary mt-0.5">
                  {t("studentInfo.studentId", {
                    id: profile.studentId,
                    defaultValue: `Student ID: ${profile.studentId}`,
                  })}{" "}
                  · {t("studentInfo.degreeCandidate", { defaultValue: "Degree Candidate" })}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-2 bg-surface-container-low rounded-xl p-4 border border-outline-variant/40">
            <div className="flex flex-col min-w-0">
              <span className="text-label-sm text-secondary font-medium">
                {t("studentInfo.program", { defaultValue: "Program" })}
              </span>
              <span
                className="font-medium text-label-md text-on-surface mt-0.5 truncate"
                title={profile.program}
              >
                {profile.program}
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-label-sm text-secondary font-medium">
                {t("studentInfo.bylaw", { defaultValue: "Bylaw" })}
              </span>
              <span
                className="font-medium text-label-md text-on-surface mt-0.5 truncate"
                title={profile.bylaw}
              >
                {profile.bylaw}
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-label-sm text-secondary font-medium">
                {t("studentInfo.cohort", { defaultValue: "Cohort" })}
              </span>
              <span className="font-medium text-label-md text-on-surface mt-0.5">
                {profile.cohort}
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-label-sm text-secondary font-medium">
                {t("studentInfo.majorTrack", { defaultValue: "Major Track" })}
              </span>
              <span
                className="font-medium text-label-md text-on-surface mt-0.5 truncate"
                title={profile.majorTrack}
              >
                {profile.majorTrack}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Academic Standing & Progress Card */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant/60 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Icon name="equalizer" size={20} className="text-surface-tint" />
              <h2 className="font-serif text-headline-sm font-medium text-on-surface">
                {t("standingProgress.title", { defaultValue: "Standing & Progress" })}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-container-high text-on-surface-variant text-label-sm font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              <span>
                {standingMetrics.standing
                  ? t(`standingProgress.levels.${standingMetrics.standing}`, {
                      defaultValue: standingMetrics.standing.replaceAll("_", " "),
                    })
                  : t("standingProgress.statusPending", { defaultValue: "Status Pending" })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="p-3 rounded-xl bg-surface-container-low flex flex-col border border-outline-variant/30">
              <span className="text-label-sm text-secondary font-medium">
                {t("standingProgress.academicStanding", { defaultValue: "Academic Standing" })}
              </span>
              <span className="font-medium text-label-md text-on-surface mt-1">
                {standingMetrics.standing
                  ? t(`standingProgress.levels.${standingMetrics.standing}`, {
                      defaultValue: standingMetrics.standing.replaceAll("_", " "),
                    })
                  : t("standingProgress.notYetScored", { defaultValue: "Not yet scored" })}
              </span>
              <span className="text-label-sm text-outline mt-0.5">
                {standingMetrics.standingBand
                  ? t("standingProgress.minimumCredits", {
                      min: standingMetrics.standingBand.min_credits_passed,
                    })
                  : "—"}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low flex flex-col border border-outline-variant/30">
              <span className="text-label-sm text-secondary font-medium">
                {t("standingProgress.cumulativeGpa", { defaultValue: "Cumulative GPA" })}
              </span>
              <span className="font-medium text-label-md text-on-surface mt-1">
                {standingMetrics.cgpa ?? "—"} / 4.00
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between text-label-sm font-medium">
              <span className="text-secondary">
                {t("standingProgress.degreeCreditCompletion", {
                  defaultValue: "Degree Credit Completion",
                })}
              </span>
              <span className="text-on-surface">
                {standingMetrics.creditsPassed != null && standingMetrics.graduationCredits != null
                  ? t("standingProgress.creditsCount", {
                      passed: standingMetrics.creditsPassed,
                      total: standingMetrics.graduationCredits,
                    })
                  : "—"}
              </span>
            </div>

            {/* Progress Bar with Student Accent surface-tint */}
            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div
                className="grow-x h-full bg-surface-tint rounded-full"
                style={{
                  width: `${Math.min(100, Math.max(0, standingMetrics.progressPercent ?? 0))}%`,
                }}
              />
            </div>

            <div className="flex justify-between items-center text-label-sm text-secondary font-medium pt-0.5">
              {standingMetrics.corePassed != null && standingMetrics.coreTotal != null && (
                <span>
                  {t("standingProgress.coreBreakdown", {
                    passed: standingMetrics.corePassed,
                    total: standingMetrics.coreTotal,
                  })}
                </span>
              )}
              {standingMetrics.elecPassed != null && standingMetrics.elecTotal != null && (
                <span>
                  {t("standingProgress.electivesBreakdown", {
                    passed: standingMetrics.elecPassed,
                    total: standingMetrics.elecTotal,
                  })}
                </span>
              )}
              <span>
                {standingMetrics.progressPercent != null
                  ? t("standingProgress.completedPercent", {
                      percent: standingMetrics.progressPercent,
                    })
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Current Courses (In-Flight Term) */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-headline-md font-medium text-on-surface">
              {t("currentCourses.title", { defaultValue: "Current Courses" })}
            </h2>
            <span className="px-2 py-0.5 rounded text-label-sm font-medium bg-surface-container text-on-secondary-container">
              {currentCourses[0]?.termLabel || "—"}
            </span>
          </div>
          <span className="text-body-xs text-secondary font-medium">
            {t("currentCourses.unresolvedSummary", {
              count: currentCourses.length,
              credits: totalCurrentCredits,
              defaultValue: `${currentCourses.length} unresolved attempts (${totalCurrentCredits} credits)`,
            })}
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-surface-container-low text-label-sm font-medium text-secondary border-b border-outline-variant/40">
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.courseCode", { defaultValue: "Course Code" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.courseTitle", { defaultValue: "Course Title" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.credits", { defaultValue: "Credits" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.term", { defaultValue: "Term" })}
                  </th>
                  <th className="py-3 px-5 text-end">
                    {t("currentCourses.status", { defaultValue: "Status" })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container text-body-sm text-on-surface">
                {currentCourses.length ? (
                  currentCourses.map((course) => (
                    <tr
                      key={`${course.code}-${course.termLabel}`}
                      className="hover:bg-surface-container-low/70 transition-colors"
                    >
                      <td className="py-3 px-5 font-medium text-label-md text-primary">
                        {course.code}
                      </td>
                      <td className="py-3 px-5 font-medium text-label-md text-on-surface">
                        {course.title}
                      </td>
                      <td className="py-3 px-5 text-secondary">
                        {course.credits == null
                          ? "—"
                          : t("currentCourses.creditsUnit", { credits: course.credits })}
                      </td>
                      <td className="py-3 px-5 text-secondary">{course.termLabel}</td>
                      <td className="py-3 px-5 text-end">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-label-sm font-medium bg-surface-container text-on-surface-variant">
                          {t("currentCourses.pendingGrade", { defaultValue: "Grade pending" })}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4">
                      <EmptyState
                        title={t("currentCourses.empty", {
                          defaultValue: "No unresolved course attempts.",
                        })}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section 4: Completed Courses (Historical Transcript) */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-headline-md font-medium text-on-surface">
              {t("completedCourses.title", { defaultValue: "Completed Courses" })}
            </h2>
          </div>
          <span className="text-body-xs text-secondary font-medium">
            {t("completedCourses.passedSummary", {
              count: completedCourses.length,
              credits: totalCompletedCredits,
              defaultValue: `${completedCourses.length} courses passed (${totalCompletedCredits} earned credits)`,
            })}
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-surface-container-low text-label-sm font-medium text-secondary border-b border-outline-variant/40">
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.courseCode", { defaultValue: "Course Code" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.courseTitle", { defaultValue: "Course Title" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.credits", { defaultValue: "Credits" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("currentCourses.term", { defaultValue: "Term" })}
                  </th>
                  <th className="py-3 px-5 text-start">
                    {t("completedCourses.grade", { defaultValue: "Grade" })}
                  </th>
                  <th className="py-3 px-5 text-end">
                    {t("currentCourses.status", { defaultValue: "Status" })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container text-body-sm text-on-surface">
                {completedCourses.length ? (
                  completedCourses.map((course) => (
                    <tr
                      key={`${course.code}-${course.termLabel}`}
                      className="hover:bg-surface-container-low/70 transition-colors"
                    >
                      <td className="py-3 px-5 font-medium text-label-md text-primary">
                        {course.code}
                      </td>
                      <td className="py-3 px-5 font-medium text-label-md text-on-surface">
                        {course.title}
                      </td>
                      <td className="py-3 px-5 text-secondary">
                        {course.credits == null
                          ? "—"
                          : t("currentCourses.creditsUnit", { credits: course.credits })}
                      </td>
                      <td className="py-3 px-5 text-secondary">{course.termLabel}</td>
                      <td className="py-3 px-5">
                        <span className="font-medium text-label-md text-on-surface">
                          {course.letter ?? "—"}
                        </span>
                        <span className="text-label-sm text-secondary font-medium ms-1">
                          ({course.gradePoints ?? "—"})
                        </span>
                      </td>
                      <td className="py-3 px-5 text-end">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-label-sm font-medium bg-surface-container text-on-surface-variant">
                          <Icon name="check" size={13} />
                          {t("completedCourses.passed", { defaultValue: "Passed" })}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-4">
                      <EmptyState
                        title={t("completedCourses.empty", {
                          defaultValue: "No passed courses are recorded.",
                        })}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section 5: Departmental Prerequisite Rule Alert Card */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-surface-container-high text-primary flex items-center justify-center shrink-0">
            <Icon name="account_tree" size={24} />
          </div>
          <div className="flex flex-col">
            <span className="text-label-lg font-medium text-on-surface">
              {t("prerequisiteAlert.title", {
                defaultValue: "Departmental Prerequisite Rule Alert",
              })}
            </span>
            <p className="text-body-sm text-secondary mt-0.5 max-w-2xl leading-relaxed">
              {t("prerequisiteAlert.unavailableDescription", {
                defaultValue: "Prerequisite evaluations are not included in this academic record.",
              })}
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          onClick={() => navigate(PATHS.student.myCourses)}
          className="gap-1.5 whitespace-nowrap shrink-0"
        >
          <span>{t("prerequisiteAlert.viewDegreeTree", { defaultValue: "View Degree Tree" })}</span>
          <Icon name="arrow_forward" size={16} />
        </Button>
      </div>
    </div>
  );
}
