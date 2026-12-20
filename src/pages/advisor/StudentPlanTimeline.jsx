import { useTranslation } from "react-i18next";
import { PlanGrid, TermPanel } from "@/features/admin/study-plans/PlanGrid";
import { formatNumber } from "@/utils/format";
import { termLabel } from "./advisorData";

const STATE = { active: "registered" };
const TERM_ORDER = { fall: 0, spring: 1, summer: 2 };

function allSlots(plan) {
  return [
    ...plan.terms.flatMap((term) => term.slots.map((slot) => ({ slot, term }))),
    ...(plan.extra_slots ?? []).map((slot) => ({ slot, term: slot })),
  ];
}

const withTotals = (term) => ({
  ...term,
  slot_count: term.slots.length,
  credits: term.slots.reduce((sum, slot) => sum + Number(slot.credits ?? 0), 0),
});

/**
 * The same plan grid (study years, fall / spring panels, the same cards), filled with what the
 * student really took, then one panel with the plan courses he never enrolled in. Built from the
 * transcript (GET /advisor/students/:id) and the plan (…/plan); no new route.
 */
export function StudentPlanTimeline({ plan, transcript }) {
  const { t } = useTranslation(["planProgress", "advisor", "adminStudyPlans"]);
  const slots = allSlots(plan);
  const onPlan = new Map();
  for (const entry of slots) {
    if (entry.slot.slot_kind === "course") onPlan.set(entry.slot.course_id, entry);
    else for (const c of entry.slot.pool_courses ?? []) onPlan.set(c.id, entry);
  }

  // Study year = the student's own count of fall and spring terms; a summer belongs to the year before it.
  const years = [];
  for (const term of transcript) {
    const before = years.at(-1) ?? { regular: 0 };
    const regular = before.regular + (term.term_type === "summer" ? 0 : 1);
    years.push({ regular, year: Math.max(1, Math.ceil(regular / 2)) });
  }
  const taken = transcript.map((term, index) => {
    const { year } = years[index];
    return withTotals({
      study_year: year,
      term_type: term.term_type,
      label: termLabel((k, o) => t(`advisor:${k}`, o), term),
      slots: term.courses.map((c, i) => {
        const entry = onPlan.get(c.course_id);
        const sameType = entry?.term.term_type === term.term_type;
        return {
          id: `e${c.enrollment_id}`,
          position: i + 1,
          slot_kind: "course",
          course_code: c.code,
          course_title: c.title,
          credits: c.credits,
          prerequisites: entry?.slot.prerequisites,
          hide_prereq: !entry,
          note: !entry
            ? t("planProgress:offPlan")
            : sameType
              ? null
              : t("planProgress:plannedAt", {
                  year: formatNumber(entry.term.study_year),
                  term: t(`adminStudyPlans:termType.${entry.term.term_type}`),
                }),
          progress: { status: STATE[c.attempt_state] ?? c.attempt_state, letter: c.letter },
        };
      }),
    });
  });
  const takenPlan = {
    terms: taken.sort(
      (a, b) => a.study_year - b.study_year || TERM_ORDER[a.term_type] - TERM_ORDER[b.term_type],
    ),
  };

  // Never enrolled: one panel, in plan order, each card saying where the sheet puts it.
  const notEnrolled = slots
    .filter(({ slot }) => slot.progress?.status === "not_taken")
    .sort((a, b) => a.term.study_year - b.term.study_year)
    .map(({ slot, term }, i) => ({
      ...slot,
      position: i + 1,
      note: t("planProgress:plannedAt", {
        year: formatNumber(term.study_year),
        term: t(`adminStudyPlans:termType.${term.term_type}`),
      }),
    }));
  const missingPanel = withTotals({
    study_year: 0,
    term_type: "fall",
    label: `${t("planProgress:notTakenTitle")} · ${formatNumber(notEnrolled.length)}`,
    slots: notEnrolled,
  });

  return (
    <div className="flex flex-col gap-8">
      <PlanGrid plan={takenPlan} />
      <section className="flex flex-col gap-2">
        <p className="text-body-sm text-on-surface-variant">{t("planProgress:notTakenHint")}</p>
        {notEnrolled.length === 0 ? (
          <p className="rounded-lg border border-dashed border-outline-variant p-4 text-center text-body-sm text-on-surface-variant">
            {t("planProgress:nothingMissing")}
          </p>
        ) : (
          <TermPanel term={missingPanel} />
        )}
      </section>
    </div>
  );
}
