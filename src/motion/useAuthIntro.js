import { gsap, MEDIA, useGSAP } from "./gsap";

/**
 * Sign-in / signup intro, one short timeline per visit: the campus panel lines rise,
 * then the form fields follow. Marks used: data-intro = brand | feature | panel.
 * Everything clears its inline transforms afterwards, so focus rings and layout are untouched.
 */
export function useAuthIntro(scope) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MEDIA.motionOk, () => {
        const q = gsap.utils.selector(scope);
        const panel = q("[data-intro=panel] > div:not(:has(form)), [data-intro=panel] form > *");
        const tl = gsap.timeline({
          defaults: {
            ease: "power3.out",
            duration: 0.42,
            clearProps: "transform,opacity,visibility",
          },
        });
        tl.from(q("[data-intro=brand] > *"), { autoAlpha: 0, y: 10, stagger: 0.06 })
          .from(q("[data-intro=feature]"), { autoAlpha: 0, y: 8, stagger: 0.05 }, 0.15)
          .from(panel, { autoAlpha: 0, y: 8, stagger: 0.04 }, 0.05);
      });
      return () => mm.revert();
    },
    { scope },
  );
}
