import { formatNumber } from "@/utils/format";

export function termName(t, term) {
  return term
    ? t("termName", {
        season: t(`terms.${term.term_type}`, { defaultValue: "—" }),
        year: formatNumber(term.academic_year, { useGrouping: false }),
      })
    : "—";
}

/**
 * Splits a run's method label ("prediction v5; seed 20261220, 1000 draws; without registrations above the credit
 * cap; code abc1234") into its parts, so the page can show the code version and the two switches apart.
 * @param {string|null|undefined} text
 */
export function parseMethodLabel(text) {
  const parts = String(text ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const code = parts.find((part) => part.startsWith("code "))?.slice(5) ?? null;
  const isPrediction = parts[0]?.startsWith("prediction");
  return {
    method: parts.filter((part) => !part.startsWith("code ") && !part.startsWith("without ")).join("; ") || null,
    code,
    isPrediction: Boolean(isPrediction),
    outsideIncluded: !parts.some((part) => part.includes("without students missing a prerequisite")),
    aboveCapIncluded: !parts.some((part) => part.includes("without registrations above the credit cap")),
  };
}

/**
 * What the coordinator did to one course of a prediction run, read from the course's own source text:
 * "estimate" (a typed headcount replaced the model's), "low" (marked offered, nothing typed) or null.
 * @param {string|null|undefined} text
 */
export function courseMark(text) {
  const value = String(text ?? "");
  if (value.includes("coordinator estimate")) return "estimate";
  if (value.includes("marked offered, no estimate")) return "low";
  return null;
}
