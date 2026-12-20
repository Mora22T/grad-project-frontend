import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, IconButton, Select } from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { formatNumber } from "@/utils/format";

const key = (x) => `${x.academic_year}-${x.term_type}`;

/**
 * The plan stored for a student (tables student_plan / student_plan_slot), term by term.
 * Read only unless `edit` ({ save(terms), remove(), queryKey }) is given: then each course can be
 * moved to another term of the plan or taken out, and the plan saved or deleted.
 */
export function SavedPlanView({ plan, edit }) {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const [terms, setTerms] = useState(plan.terms);
  const [dirty, setDirty] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const term = (x) => t("customPlan.term", { season: t(`customPlan.season.${x.term_type}`), year: x.academic_year });
  const refresh = () => client.invalidateQueries({ queryKey: edit.queryKey });
  const save = useMutation({
    mutationFn: () =>
      edit.save(
        terms
          .filter((x) => x.courses.length)
          .map((x) => ({
            academic_year: x.academic_year,
            term_type: x.term_type,
            courses: x.courses.map((c) => ({ course_id: c.course_id })),
          })),
      ),
    onSuccess: () => {
      toast.success(t("savedPlan.saved"));
      setDirty(false);
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: edit?.remove,
    onSuccess: () => {
      setAskDelete(false);
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const move = (from, index, toKey) => {
    const next = terms.map((x) => ({ ...x, courses: [...x.courses] }));
    const [course] = next.find((x) => key(x) === from).courses.splice(index, 1);
    next.find((x) => key(x) === toKey).courses.push(course);
    setTerms(next);
    setDirty(true);
  };
  const drop = (from, index) => {
    const next = terms.map((x) => ({ ...x, courses: [...x.courses] }));
    next.find((x) => key(x) === from).courses.splice(index, 1);
    setTerms(next);
    setDirty(true);
  };
  const credits = (x) => x.courses.reduce((sum, c) => sum + c.credits, 0);
  const last = plan.projected_graduation;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="saved-plan">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="saved-plan" className="text-headline-sm font-medium">{t("savedPlan.title")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{t(`savedPlan.source.${plan.source}`)}</Badge>
          {last && <Badge tone="neutral">{t("savedPlan.last", { term: term(last) })}</Badge>}
        </div>
      </div>
      <Alert tone="policy">{edit ? t("savedPlan.editInfo") : t("savedPlan.studentInfo")}</Alert>
      <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {terms.map((x) => (
          <li key={key(x)} className="min-w-0">
            <Card className="h-full">
              <CardHeader title={term(x)} actions={<Badge tone="neutral">{t("savedPlan.credits", { credits: formatNumber(credits(x)) })}</Badge>} />
              <CardBody>
                <ul className="flex flex-col gap-2">
                  {x.courses.map((c, i) => (
                    <li key={`${c.course_id ?? "e"}-${i}`} className="flex flex-wrap items-center justify-between gap-2 text-body-md">
                      <span className="min-w-0">
                        <bdi className="font-medium">{c.code ?? t("customPlan.elective")}</bdi>{" "}
                        <span className="text-on-surface-variant">{c.title}</span>{" "}
                        <span className="text-label-md text-on-surface-variant">{formatNumber(c.credits)}</span>
                      </span>
                      {edit && (
                        <span className="flex items-center gap-1">
                          <Select
                            aria-label={t("savedPlan.moveTo")}
                            className="w-36"
                            value={key(x)}
                            onChange={(e) => move(key(x), i, e.target.value)}
                            options={terms.map((y) => ({ value: key(y), label: term(y) }))}
                          />
                          <IconButton icon="close" label={t("savedPlan.remove")} onClick={() => drop(key(x), i)} />
                        </span>
                      )}
                    </li>
                  ))}
                  {x.courses.length === 0 && <li className="text-body-sm text-on-surface-variant">{t("savedPlan.emptyTerm")}</li>}
                </ul>
              </CardBody>
            </Card>
          </li>
        ))}
      </ol>
      {edit && (
        <div className="flex flex-wrap gap-2">
          <Button icon="save" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>
            {t("savedPlan.saveChanges")}
          </Button>
          <Button variant="secondary" icon="delete" onClick={() => setAskDelete(true)}>
            {t("savedPlan.delete")}
          </Button>
          <ConfirmDialog
            open={askDelete}
            onClose={() => setAskDelete(false)}
            onConfirm={() => remove.mutate()}
            title={t("savedPlan.deleteTitle")}
            description={t("savedPlan.deleteBody")}
            confirmLabel={t("savedPlan.delete")}
            loading={remove.isPending}
            tone="danger"
          />
        </div>
      )}
    </section>
  );
}
