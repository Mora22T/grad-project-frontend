import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Badge, Button, Dialog, Icon } from "@/components/ui";
import { ROLE_HOME } from "@/config/roles";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import { gsap, MEDIA, useGSAP } from "@/motion/gsap";
import { EASE, SPRING } from "@/motion/tokens";
import { PATHS } from "@/routes/paths";
import { cn } from "@/utils/cn";
import nuLogo from "@/assets/nu-logo.png";

// Students sign in with their university ID only; there is no student password signup.
const STUDENT_SIGN_IN = `${PATHS.login}?as=student`;

const TABS = ["planning", "progress", "decisions", "getStarted"];
const AUTOPLAY_SECONDS = 8;

const FEATURES = [
  { key: "records", icon: "description" },
  { key: "decisions", icon: "fact_check" },
  { key: "languages", icon: "translate" },
];

const PLANNING_TOOLS = [
  { key: "courses", icon: "menu_book" },
  { key: "programs", icon: "account_tree" },
  { key: "studyPlans", icon: "schema" },
  { key: "bylaws", icon: "gavel" },
  { key: "terms", icon: "calendar_month" },
  { key: "gradeScales", icon: "grading" },
];

const PROGRESS_ITEMS = [
  { key: "transcript", icon: "receipt_long" },
  { key: "gpa", icon: "functions" },
  { key: "credits", icon: "school" },
  { key: "standing", icon: "verified_user" },
];

const DECISION_STEPS = [
  { key: "term", icon: "calendar_month" },
  { key: "review", icon: "manage_search" },
  { key: "record", icon: "fact_check" },
];

const ROLE_CARDS = [
  { key: "admin", icon: "admin_panel_settings", badgeTone: "primary" },
  { key: "coordinator", icon: "hub", badgeTone: "warning" },
  { key: "student", icon: "school", badgeTone: "success" },
  { key: "advisor", icon: "assignment_ind", badgeTone: "neutral" },
];

// Panel content: the container staggers its children in, each child rises 10 px.
const stage = {
  initial: {},
  animate: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.12, ease: EASE.out } },
};
const rise = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE.out } },
};

// Dark mode: primary-fixed is a light tint, so icons sit on a translucent primary wash instead.
function IconTile({ name, size = 20, className }) {
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-transform duration-200 ease-out group-hover:-translate-y-0.5",
        className,
      )}
    >
      <Icon name={name} size={size} />
    </span>
  );
}

function PanelIntro({ id, title, description }) {
  return (
    <m.div variants={rise} className="max-w-xl">
      <h2 id={id} className="font-serif text-2xl font-medium text-on-surface">
        {title}
      </h2>
      <p className="mt-1.5 text-body-md text-on-surface-variant">{description}</p>
    </m.div>
  );
}

function PlanningPanel({ t }) {
  return (
    <>
      <PanelIntro
        id="tab-title"
        title={t("planning.title")}
        description={t("planning.description")}
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 flex-1 auto-rows-fr">
        {PLANNING_TOOLS.map(({ key, icon }) => (
          <m.article
            key={key}
            variants={rise}
            className="group rounded-lg border border-outline-variant p-4 transition-colors duration-200 hover:border-primary/40"
          >
            <IconTile name={icon} />
            <h3 className="mt-3 text-label-lg font-medium text-on-surface">
              {t(`planning.items.${key}.title`)}
            </h3>
            <p className="mt-1 text-body-sm text-on-surface-variant">
              {t(`planning.items.${key}.description`)}
            </p>
          </m.article>
        ))}
      </div>
    </>
  );
}

function ProgressPanel({ t }) {
  return (
    <>
      <PanelIntro
        id="tab-title"
        title={t("progress.title")}
        description={t("progress.description")}
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 flex-1 auto-rows-fr">
        {PROGRESS_ITEMS.map(({ key, icon }) => (
          <m.article
            key={key}
            variants={rise}
            className="group flex items-center gap-3 rounded-lg border border-outline-variant p-4 transition-colors duration-200 hover:border-primary/40"
          >
            <IconTile name={icon} />
            <h3 className="text-label-lg font-medium text-on-surface">
              {t(`progress.items.${key}`)}
            </h3>
          </m.article>
        ))}
      </div>
      <m.p
        variants={rise}
        className="mt-4 inline-flex items-center gap-2 text-body-sm text-on-surface-variant"
      >
        <Icon name="lock" size={16} className="text-primary" />
        {t("progress.privacy")}
      </m.p>
    </>
  );
}

function DecisionsPanel({ t }) {
  return (
    <>
      <PanelIntro
        id="tab-title"
        title={t("decisions.title")}
        description={t("decisions.description")}
      />
      <ol className="mt-5 grid gap-3 sm:grid-cols-3 flex-1 auto-rows-fr">
        {DECISION_STEPS.map(({ key, icon }, index) => (
          <m.li
            key={key}
            variants={rise}
            className="group rounded-lg border border-outline-variant p-4 transition-colors duration-200 hover:border-primary/40"
          >
            <div className="flex items-center justify-between">
              <IconTile name={icon} />
              <span className="text-label-md text-on-surface-variant">
                {t("decisions.step", { number: index + 1 })}
              </span>
            </div>
            <h3 className="mt-3 text-label-lg font-medium text-on-surface">
              {t(`decisions.steps.${key}.title`)}
            </h3>
            <p className="mt-1 text-body-sm text-on-surface-variant">
              {t(`decisions.steps.${key}.description`)}
            </p>
          </m.li>
        ))}
      </ol>
      <m.div variants={rise} className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-label-md text-on-surface-variant">
          {t("decisions.componentsLabel")}
        </span>
        {["lecture", "tutorial", "lab"].map((key) => (
          <Badge key={key} tone="outline">
            {t(`decisions.components.${key}`)}
          </Badge>
        ))}
      </m.div>
    </>
  );
}

function RolesPanel({ t, onRole }) {
  return (
    <>
      <PanelIntro
        id="tab-title"
        title={t("getStarted.title")}
        description={t("getStarted.description")}
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 flex-1 auto-rows-fr">
        {ROLE_CARDS.map(({ key, icon, badgeTone }) => (
          <m.article
            key={key}
            variants={rise}
            className="group flex flex-col rounded-lg border border-outline-variant p-4 transition-colors duration-200 hover:border-primary/40"
          >
            <div className="flex items-center justify-between gap-2">
              <IconTile name={icon} />
              <Badge tone={badgeTone}>{t(`common:roles.${key}`, key)}</Badge>
            </div>
            <h3 className="mt-3 text-label-lg font-medium text-on-surface">
              {t(`roles.title.${key}`)}
            </h3>
            <p className="mt-1 flex-1 text-body-sm text-on-surface-variant">
              {t(`roles.desc.${key}`)}
            </p>
            <button
              type="button"
              onClick={() => onRole(key)}
              className="pressable mt-3 inline-flex items-center justify-between rounded-md border border-outline-variant px-3 py-1.5 text-label-md font-medium text-primary hover:bg-primary hover:text-on-primary"
            >
              <span>{t(`roles.action.${key}`)}</span>
              <Icon
                name="arrow_forward"
                size={16}
                flipRtl
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
              />
            </button>
          </m.article>
        ))}
      </div>
    </>
  );
}

export default function LandingPage() {
  const { t } = useTranslation(["landing", "common"]);
  useDocumentTitle(`${t("systemTitle")} - ${t("universityName")}`);

  const { user } = useAuth();
  const navigate = useNavigate();
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [active, setActive] = useState(TABS[0]);
  // Autoplay walks the tabs until the visitor picks one; hovering or focusing the panel pauses it.
  const [autoplay, setAutoplay] = useState(true);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef(null);

  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  const playing = autoplay && !reduceMotion;

  const choose = (id) => {
    setActive(id);
    setAutoplay(false);
  };
  const advance = () => setActive((id) => TABS[(TABS.indexOf(id) + 1) % TABS.length]);

  const onTabKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const dir = document.documentElement.dir === "rtl" ? -1 : 1;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(active) + step * dir + TABS.length) % TABS.length];
    choose(next);
    event.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
  };

  const handleRoleAction = (roleKey) => {
    if (user && user.role === roleKey) {
      navigate(ROLE_HOME[roleKey] ?? PATHS.login);
    } else {
      navigate(PATHS.login);
    }
  };

  // Entrance: header, headline word by word, actions, feature list, then the panel.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MEDIA.motionOk, () => {
        const q = gsap.utils.selector(rootRef);
        const clear = { clearProps: "transform,opacity,visibility" };
        const tl = gsap.timeline({ defaults: { ease: "power3.out", duration: 0.55, ...clear } });
        tl.from(q("[data-intro=header] > *"), { autoAlpha: 0, y: -12, stagger: 0.08 })
          .from(q("[data-intro=badge]"), { autoAlpha: 0, y: 12, scale: 0.97 }, 0.1)
          .from(q("[data-word]"), { autoAlpha: 0, y: 28, stagger: 0.05, duration: 0.7 }, 0.18)
          .from(q("[data-intro=text]"), { autoAlpha: 0, y: 14 }, 0.5)
          .from(q("[data-intro=cta] > *"), { autoAlpha: 0, y: 14, stagger: 0.08 }, 0.6)
          .from(q("[data-intro=feature]"), { autoAlpha: 0, x: -14, stagger: 0.08 }, 0.72)
          .from(q("[data-intro=panel]"), { autoAlpha: 0, y: 28, scale: 0.985, duration: 0.8 }, 0.3)
          .from(q("[data-intro=tab]"), { autoAlpha: 0, y: 8, stagger: 0.06 }, 0.7)
          .from(q("[data-intro=grid]"), { autoAlpha: 0, duration: 1.2, ease: "none" }, 0);
      });

      // The grid drifts a little against the pointer (fine pointers only).
      mm.add(`${MEDIA.motionOk} and ${MEDIA.hover}`, () => {
        const layer = rootRef.current.querySelector("[data-parallax]");
        const x = gsap.quickTo(layer, "x", { duration: 0.9, ease: "power3.out" });
        const y = gsap.quickTo(layer, "y", { duration: 0.9, ease: "power3.out" });
        const move = (event) => {
          x((event.clientX / window.innerWidth - 0.5) * -28);
          y((event.clientY / window.innerHeight - 0.5) * -28);
        };
        window.addEventListener("pointermove", move);
        return () => window.removeEventListener("pointermove", move);
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  const words = t("hero.headline").split(" ");

  return (
    <div
      ref={rootRef}
      className="relative isolate flex h-dvh flex-col overflow-x-hidden overflow-y-auto bg-background text-on-background lg:overflow-hidden"
    >
      <div
        aria-hidden="true"
        data-intro="grid"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]"
      >
        <div data-parallax className="absolute -inset-16">
          <div className="landing-grid absolute -inset-12" />
        </div>
      </div>

      <header
        data-intro="header"
        className="mx-auto flex w-full max-w-[1440px] shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-8"
      >
        <Link
          to={PATHS.landing}
          className="flex min-w-0 items-center gap-2.5"
          aria-label={t("branding")}
        >
          <img src={nuLogo} alt="" className="size-9 shrink-0 object-contain sm:size-10" />
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate font-serif text-body-md font-medium">
              {t("branding")}
            </span>
            <span className="block truncate text-label-sm text-on-surface-variant">
              {t("systemTitle")}
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <PreferenceControls className="overflow-hidden rounded-full border border-outline-variant [&>button]:rounded-full" />
          {user ? (
            <Button
              as={Link}
              to={ROLE_HOME[user.role] ?? PATHS.login}
              size="sm"
              icon="dashboard"
              className="hidden sm:inline-flex"
            >
              {t("actions.goToDashboard")}
            </Button>
          ) : (
            <>
              <Button as={Link} to={PATHS.login} variant="secondary" size="sm">
                {t("actions.signIn")}
              </Button>
              <Button
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => setContactModalOpen(true)}
              >
                {t("actions.createAccount")}
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-8 px-4 py-6 sm:px-8 lg:min-h-0 lg:grid-cols-12 lg:gap-12 lg:py-8">
        <section
          aria-labelledby="overview-title"
          className="flex flex-col justify-center lg:col-span-5"
        >
          <p
            data-intro="badge"
            className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-label-md text-primary"
          >
            <Icon name="school" size={16} />
            {t("hero.badge")}
          </p>
          <h1
            id="overview-title"
            aria-label={t("hero.headline")}
            className="font-serif text-4xl font-medium leading-[1.1] text-on-surface lg:text-[3.25rem]"
          >
            {words.map((word, index) => (
              <span key={index} aria-hidden="true">
                <span data-word className="inline-block">
                  {word}
                </span>{" "}
              </span>
            ))}
          </h1>
          <p data-intro="text" className="mt-5 max-w-lg text-body-lg text-on-surface-variant">
            {t("hero.description")}
          </p>
          <div data-intro="cta" className="mt-7 flex flex-wrap gap-3">
            <Button
              as="a"
              href="#panel"
              iconEnd="arrow_forward"
              onClick={(event) => {
                event.preventDefault();
                choose("getStarted");
              }}
            >
              {t("actions.explore")}
            </Button>
            <Button as={Link} to={STUDENT_SIGN_IN} variant="secondary">
              {t("actions.studentSignIn")}
            </Button>
          </div>
          <ul className="mt-8 flex flex-col gap-2.5">
            {FEATURES.map(({ key, icon }) => (
              <li
                key={key}
                data-intro="feature"
                className="flex items-center gap-2.5 text-body-md text-on-surface"
              >
                <Icon name={icon} size={19} className="text-primary" />
                {t(`features.${key}`)}
              </li>
            ))}
          </ul>
        </section>

        <section
          id="panel"
          data-intro="panel"
          aria-label={t("nav.sectionsLabel")}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          className="flex min-h-[28rem] flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest/90 lg:col-span-7 lg:my-auto lg:h-full lg:max-h-[40rem]"
        >
          <div
            role="tablist"
            aria-label={t("nav.label")}
            onKeyDown={onTabKeyDown}
            className="grid shrink-0 grid-cols-4 border-b border-outline-variant"
          >
            {TABS.map((id) => {
              const selected = active === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  data-value={id}
                  data-intro="tab"
                  aria-selected={selected}
                  aria-controls="tab-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => choose(id)}
                  className={cn(
                    "pressable relative truncate px-2 py-3.5 text-label-md font-medium transition-colors duration-150 sm:px-4 sm:text-label-lg",
                    selected ? "text-primary" : "text-on-surface-variant hover:text-on-surface",
                  )}
                >
                  {t(`nav.${id}`)}
                  {selected && (
                    <m.span
                      layoutId="landing-tab"
                      transition={SPRING.indicator}
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-outline-variant"
                    >
                      {playing && (
                        <span
                          key={`${id}-${autoplay}`}
                          onAnimationEnd={advance}
                          style={{
                            animationDuration: `${AUTOPLAY_SECONDS}s`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                          className="landing-tab-progress absolute inset-0 bg-primary"
                        />
                      )}
                      {!playing && <span className="absolute inset-0 bg-primary" />}
                    </m.span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            id="tab-panel"
            role="tabpanel"
            aria-labelledby={`tab-${active}`}
            className="relative min-h-0 flex-1 overflow-y-auto p-5 scrollbar-none sm:p-7"
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={active}
                variants={stage}
                initial="initial"
                animate="animate"
                exit="exit"
                className="flex min-h-full flex-col"
              >
                {active === "planning" && <PlanningPanel t={t} />}
                {active === "progress" && <ProgressPanel t={t} />}
                {active === "decisions" && <DecisionsPanel t={t} />}
                {active === "getStarted" && <RolesPanel t={t} onRole={handleRoleAction} />}
              </m.div>
            </AnimatePresence>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1440px] shrink-0 flex-col gap-1 px-4 pb-4 text-label-md text-on-surface-variant sm:flex-row sm:justify-between sm:px-8">
        <p>{t("footer.university")}</p>
        <p>{t("footer.tagline")}</p>
      </footer>

      <Dialog
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        title={t("contactModal.title")}
        size="sm"
        footer={
          <div className="flex flex-wrap gap-2">
            <Link
              to={STUDENT_SIGN_IN}
              className="inline-flex h-9 items-center justify-center rounded-md border border-outline-variant px-4 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
            >
              {t("contactModal.studentSignIn")}
            </Link>
            <a
              href={`mailto:${t("contactModal.email")}?subject=ACOPS%20Account%20Request`}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90"
            >
              <Icon name="mail" size={16} className="me-1.5" />
              <span>{t("contactModal.email")}</span>
            </a>
            <Button variant="secondary" size="sm" onClick={() => setContactModalOpen(false)}>
              {t("contactModal.close")}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-body-sm text-on-surface-variant">
          <p className="leading-relaxed">{t("contactModal.desc")}</p>
          <div className="space-y-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-3 text-xs">
            <div className="flex items-center gap-2 font-medium text-on-surface">
              <Icon name="domain" size={16} className="text-primary" />
              <span>{t("branding")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="location_on" size={16} />
              <span>{t("contactModal.office")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="email" size={16} />
              <span>{t("contactModal.email")}</span>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
