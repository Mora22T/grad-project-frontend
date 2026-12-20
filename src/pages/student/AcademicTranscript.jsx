import { useTranslation } from "react-i18next";
import { Button, EmptyState, Icon } from "@/components/ui";
import { saveCsvText } from "@/pages/coordinator/forecastData";

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/**
 * The student's transcript: one block per semester with its credits attempted and passed, every
 * course with its grade and result, and the totals at the bottom. Data: GET /student/academic-data.
 */
export function AcademicTranscript({ data }) {
  const { t } = useTranslation("studentAcademicData");
  const terms = data?.terms ?? [];
  const summary = data?.summary ?? {};
  const termName = (term) =>
    [t(`terms.${term?.term_type}`, { defaultValue: term?.term_type ?? "" }), term?.academic_year]
      .filter(Boolean)
      .join(" ");
  const attempted = terms.reduce((sum, term) => sum + Number(term.credits_attempted ?? 0), 0);
  const statusLabel = (state) => t(`transcript.status.${state}`, { defaultValue: state ?? "—" });

  const exportCsv = () => {
    const lines = [
      [
        t("transcript.csv.term"),
        t("currentCourses.courseCode"),
        t("currentCourses.courseTitle"),
        t("currentCourses.credits"),
        t("completedCourses.grade"),
        t("currentCourses.status"),
      ],
      ...terms.flatMap((term) =>
        term.courses.map((c) => [
          termName(term.term),
          c.code,
          c.title,
          c.credits,
          c.letter ?? "",
          statusLabel(c.attempt_state),
        ]),
      ),
      [],
      [
        t("transcript.csv.term"),
        t("transcript.attempted"),
        t("transcript.passed"),
        t("transcript.gpa"),
      ],
      ...terms.map((term) => [
        termName(term.term),
        term.credits_attempted,
        term.credits_passed,
        term.term_gpa ?? "",
      ]),
      [],
      [t("transcript.totalAttempted"), attempted],
      [t("transcript.totalPassed"), summary.credits_passed ?? ""],
      [t("standingProgress.cumulativeGpa"), summary.cgpa ?? ""],
    ];
    saveCsvText("transcript", lines.map((row) => row.map(csvCell).join(",")).join("\n"));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-headline-md font-medium text-on-surface">
          {t("transcript.title")}
        </h2>
        <Button variant="secondary" onClick={exportCsv} disabled={!terms.length}>
          <Icon name="download" size={16} />
          <span>{t("transcript.export")}</span>
        </Button>
      </div>

      {terms.length === 0 ? (
        <EmptyState title={t("transcript.empty")} />
      ) : (
        terms.map(({ term, courses, credits_attempted, credits_passed, term_gpa }) => (
          <section
            key={term.id ?? termName(term)}
            className="overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 bg-surface-container-low px-5 py-3">
              <h3 className="text-label-lg font-medium text-on-surface">{termName(term)}</h3>
              <p className="text-label-md text-on-surface-variant">
                {t("transcript.termCredits", {
                  attempted: credits_attempted ?? 0,
                  passed: credits_passed ?? 0,
                })}
                {term_gpa != null && ` · ${t("transcript.termGpa", { value: term_gpa })}`}
              </p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start">
                <tbody className="divide-y divide-surface-container text-body-sm text-on-surface">
                  {courses.map((c) => (
                    <tr key={c.enrollment_id ?? `${c.code}-${term.id}`}>
                      <td className="px-5 py-3 text-label-md font-medium text-primary">{c.code}</td>
                      <td className="px-5 py-3">{c.title}</td>
                      <td className="px-5 py-3 text-secondary">
                        {c.credits == null
                          ? "—"
                          : t("currentCourses.creditsUnit", { credits: c.credits })}
                      </td>
                      <td className="px-5 py-3 font-medium">{c.letter ?? "—"}</td>
                      <td className="px-5 py-3 text-end">
                        <span className="inline-flex rounded bg-surface-container px-2.5 py-0.5 text-label-sm font-medium text-on-surface-variant">
                          {statusLabel(c.attempt_state)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      {terms.length > 0 && (
        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-outline-variant/60 bg-surface-container-low p-5 sm:grid-cols-4">
          {[
            [t("transcript.totalAttempted"), attempted],
            [t("transcript.totalPassed"), summary.credits_passed ?? "—"],
            [t("standingProgress.cumulativeGpa"), summary.cgpa ?? "—"],
            [t("transcript.degreeCredits"), summary.graduation_credits ?? "—"],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-label-sm font-medium text-secondary">{label}</dt>
              <dd className="mt-0.5 font-serif text-headline-sm font-medium text-on-surface">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
