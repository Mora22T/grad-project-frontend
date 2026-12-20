import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { saveCsvText } from "@/pages/coordinator/forecastData";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { formatNumber } from "@/utils/format";
import { AdvisorFacts, AdvisorState, AdvisorStatus, DegreeProgress } from "./AdvisorControls";
import { advisorUrl, codeLabel, paths, termLabel } from "./advisorData";

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export default function StudentOverviewPage() {
  const { t } = useTranslation("advisor");
  const { studentId } = useParams();
  const [params] = useSearchParams();
  const termId = params.get("termId");
  const back = advisorUrl(paths.students, { termId });
  const [gradOpen, setGradOpen] = useState(false);
  const query = useQuery({
    queryKey: ["advisor", "student", studentId],
    queryFn: () => advisorStudentsApi.get(studentId),
  });
  const data = query.isError ? undefined : query.data;
  if (!data)
    return (
      <div className="space-y-4">
        <PageHeader title={t("studentOverview")} />
        <AdvisorState query={query} back={back} />
      </div>
    );

  const {
    student_status: studentStatus,
    profile,
    summary,
    transcript,
    credit_limit: limits,
    information_cutoff_term: cutoff,
    flags = [],
    expected_graduation: grad,
  } = data;
  const nonActive = ["graduated", "transferred"].includes(studentStatus);
  const displayName = profile.full_name ?? profile.university_id;
  // Courses registered this term with no grade yet (attempt_state "active").
  const current = transcript.flatMap((term) =>
    term.courses.filter((row) => row.attempt_state === "active").map((row) => ({ ...row, term })),
  );
  const currentCredits = current.reduce((sum, row) => sum + Number(row.credits ?? 0), 0);
  const takenCredits = transcript.reduce((sum, term) => sum + Number(term.credits_attempted ?? 0), 0);
  const exportCsv = () => {
    const rows = [
      [t("term"), t("course"), t("credits"), t("grade"), t("academicStatus")],
      ...transcript.flatMap((term) =>
        term.courses.map((c) => [
          termLabel(t, term),
          c.code,
          c.credits,
          c.letter ?? "",
          t(`attemptState.${c.attempt_state}`, { defaultValue: c.attempt_state ?? "" }),
        ]),
      ),
      [],
      [t("term"), t("totalAttempted"), t("totalPassed"), t("termGpa", { value: "" })],
      ...transcript.map((term) => [
        termLabel(t, term),
        term.credits_attempted,
        term.credits_passed,
        term.term_gpa ?? "",
      ]),
      [],
      [t("totalAttempted"), takenCredits],
      [t("totalPassed"), summary?.credits_passed ?? ""],
      [t("cumulativeGpa"), summary?.cgpa ?? ""],
    ];
    saveCsvText(
      `transcript-${profile.university_id}`,
      rows.map((row) => row.map(csvCell).join(",")).join("\n"),
    );
  };
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <>
          <bdi className="font-medium">{row.code}</bdi>
          <span className="block">{row.title}</span>
        </>
      ),
    },
    { key: "credit", header: t("credits"), render: (row) => formatNumber(row.credits) },
    { key: "attempt", header: t("attempt"), render: (row) => formatNumber(row.attempt_number) },
    { key: "grade", header: t("grade"), render: (row) => <bdi>{row.letter ?? "—"}</bdi> },
    {
      key: "status",
      header: t("academicStatus"),
      render: (row) => (
        <AdvisorStatus group="attemptState" value={row.attempt_state ?? row.status} />
      ),
    },
  ];
  const currentColumns = [
    columns[0],
    columns[1],
    { key: "term", header: t("term"), render: (row) => termLabel(t, row.term) },
    columns[4],
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <Button as={Link} variant="ghost" icon="arrow_back" to={back}>
          {t("students")}
        </Button>
      </div>
      <PageHeader
        title={t("studentOverviewNamed", { name: displayName })}
        meta={
          <>
            <Badge tone="outline">
              <bdi>{profile.university_id}</bdi>
            </Badge>
            {nonActive && (
              <Badge tone="neutral">{t(`studentStatus.${studentStatus}`)}</Badge>
            )}
            <Badge>{t("readOnly")}</Badge>
          </>
        }
        actions={!nonActive && (
          <div className="flex flex-wrap gap-2">
            <Button as={Link} icon="account_tree" to={advisorUrl(paths.studentPlan, { studentId })}>
              {t("studyPlan")}
            </Button>
            <Button variant="secondary" icon="school" onClick={() => setGradOpen(true)}>
              {t("expectedGrad.button")}
            </Button>
            <Button
              as={Link}
              variant="secondary"
              icon="list_alt"
              to={advisorUrl(paths.studentCourses, { studentId, termId })}
            >
              {t("remainingCourses")}
            </Button>
            <Button as={Link} variant="secondary" icon="route" to={advisorUrl(paths.studentCustomPlan, { studentId })}>
              {t("advising:customPlanLink")}
            </Button>
            <Button as={Link} variant="secondary" icon="swap_horiz" to={advisorUrl(paths.studentAddDrop, { studentId })}>
              {t("advising:addDropLink")}
            </Button>
          </div>
        )}
      />
      <Dialog
        open={gradOpen}
        onClose={() => setGradOpen(false)}
        title={t("expectedGrad.title")}
        description={t("expectedGrad.note")}
        size="sm"
      >
        {grad?.year ? (
          <div className="space-y-4">
            <p className="font-serif text-headline-lg font-medium text-on-surface">
              {termLabel(t, { term_type: grad.term_type, academic_year: grad.year })}
            </p>
            <AdvisorFacts
              items={[
                [t("expectedGrad.remaining"), formatNumber(grad.remaining_credits)],
                [t("expectedGrad.pace"), formatNumber(grad.credits_per_term)],
                [t("expectedGrad.termsLeft"), formatNumber(grad.terms_left)],
              ]}
            />
          </div>
        ) : (
          <p>{t("expectedGrad.unknown")}</p>
        )}
      </Dialog>
      {nonActive && (
        <Alert tone="policy" title={t("historicalOnlyTitle")}>
          {t("historicalOnlyBody")}
        </Alert>
      )}
      <Card className="min-w-0">
        <CardHeader
          title={t("academicProfile")}
          subtitle={cutoff && t("cutoff", { term: termLabel(t, cutoff) })}
        />
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <AdvisorFacts
            items={[
              [t("bylaw"), codeLabel(t, "bylaws", profile.bylaw_code)],
              [t("program"), profile.program_name ?? profile.program_code],
              [t("track"), profile.track_name ?? profile.track_code],
              [t("cohort"), formatNumber(profile.cohort_year, { useGrouping: false })],
              [
                t("academicStanding"),
                <AdvisorStatus
                  group="standing"
                  value={summary.standing ?? summary.standing_status}
                />,
              ],
            ]}
          />
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label={t("cgpa")}
                value={formatNumber(summary.cgpa, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              />
              <StatCard
                label={t("completedCredits")}
                value={formatNumber(summary.credits_passed)}
              />
            </div>
            <DegreeProgress row={summary} />
            {!nonActive && (
              <div className="flex flex-wrap gap-1.5">
                {flags.map((flag) => (
                  <Badge key={flag} tone="warning">
                    {codeLabel(t, "flags", flag)}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
      {!nonActive && <Card>
        <CardHeader
          title={t("creditLimits")}
          subtitle={limits?.term_type ? codeLabel(t, "terms", limits.term_type) : undefined}
        />
        <div className="space-y-3 p-4">
          {limits ? (
            <AdvisorFacts
              items={[
                [t("minCredits"), formatNumber(limits.min_credits)],
                [t("maxCredits"), formatNumber(limits.max_credits)],
                [t("capSource"), limits.matched_row?.source_reference],
                [t("floorSource"), limits.floor_row?.source_reference],
              ]}
            />
          ) : (
            <p>{t("noLimits")}</p>
          )}
          {limits?.unevaluated_populations?.length > 0 && (
            <Alert tone="warning" title={t("unevaluatedCreditRules")}>
              {limits.unevaluated_populations
                .map((value) => codeLabel(t, "populations", value))
                .join(" · ")}
            </Alert>
          )}
        </div>
      </Card>}
      {!nonActive && <Card className="min-w-0">
        <CardHeader
          title={t("currentTerm")}
          subtitle={t("currentTermHint")}
          actions={
            current.length > 0 && (
              <Badge tone="outline">
                {t("creditLoad", { count: formatNumber(currentCredits) })}
              </Badge>
            )
          }
        />
        <DataTable
          columns={currentColumns}
          rows={current}
          getRowId={(row) => row.enrollment_id}
          minWidth={560}
          caption={t("currentTerm")}
          empty={t("noCurrentTerm")}
        />
      </Card>}
      <Card className="min-w-0">
        <CardHeader
          title={t("transcript")}
          subtitle={t("transcriptHint")}
          actions={
            <Button variant="secondary" icon="download" onClick={exportCsv} disabled={!transcript.length}>
              {t("exportTranscript")}
            </Button>
          }
        />
        {transcript.length ? (
          <div className="divide-y divide-outline-variant/60">
            {[...transcript].reverse().map((term, index) => (
              <details key={term.academic_term_id} open={index === 0}>
                <summary className="cursor-pointer px-4 py-3 font-medium">
                  {termLabel(t, term)}{" "}
                  <span className="ms-2 text-body-sm font-normal text-on-surface-variant">
                    {t("termGpa", { value: formatNumber(term.term_gpa) })}
                  </span>
                </summary>
                <DataTable
                  columns={columns}
                  rows={term.courses}
                  getRowId={(row) => row.enrollment_id}
                  minWidth={620}
                  caption={termLabel(t, term)}
                  empty={t("noTranscript")}
                />
                <div className="flex flex-wrap items-center justify-end gap-x-8 gap-y-2 border-t border-outline-variant/60 bg-surface-container-low px-4 py-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-label-md text-on-surface-variant">{t("creditsTaken")}</span>
                    <span className="text-headline-sm font-medium tabular-nums text-on-surface">
                      {formatNumber(term.credits_attempted ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-label-md text-on-surface-variant">{t("creditsPassed")}</span>
                    <span className="text-headline-sm font-medium tabular-nums text-success">
                      {formatNumber(term.credits_passed ?? 0)}
                    </span>
                  </div>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <AdvisorState empty="noTranscript" />
        )}
        {transcript.length > 0 && (
          <dl className="grid grid-cols-2 gap-4 border-t border-outline-variant/60 bg-surface-container-low p-4 sm:grid-cols-4">
            {[
              [t("totalAttempted"), formatNumber(takenCredits)],
              [t("totalPassed"), formatNumber(summary?.credits_passed ?? 0)],
              [t("cumulativeGpa"), summary?.cgpa == null ? "—" : formatNumber(summary.cgpa)],
              [t("degreeCredits"), formatNumber(summary?.graduation_credits ?? 0)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-label-sm font-medium text-secondary">{label}</dt>
                <dd className="mt-0.5 text-headline-sm font-medium text-on-surface">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
    </div>
  );
}
