import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { bubbleTop, isTabStep, TOUR_TEXT, type TourStepId } from "@/utils/tour";

interface TourProps {
  step: TourStepId;
  /** "2 z 4". */
  count: string | null;
  /** Nothing follows: "Gotowe", nothing to skip. */
  last: boolean;
  /** The lit button was pressed. */
  onUsed: () => void;
  onNext: () => void;
  onSkip: () => void;
}

/** Room between the button and the ring around it. */
const RING_GAP = 6;
const EDGE = 12;
/** The bottom bar lies over the page: a button under it is not on the screen yet. */
const BAR = 96;
const BUBBLE_WIDTH = 300;
/** Corners of the ring around a button that has none of its own (a tab). */
const PLAIN_RADIUS = 8;
/** Its height before the first drawing, when it cannot be measured yet. */
const BUBBLE_HEIGHT = 144;

interface Place {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: string;
  bubbleTop: number;
  bubbleLeft: number;
}

/** Another window than the bubble is on the screen; the closed side menu waits left of it. */
const windowOpen = (bubble: HTMLElement | null) =>
  [...document.querySelectorAll('[role="dialog"]')].some((d) => d !== bubble && d.getBoundingClientRect().right > 0);

/**
 * The guide's current step (ADR 100): the screen dims, the button marked with `data-tour` stays lit in a ring, a bubble
 * says what it is for. The lit button works as always and pressing it ends the step. While the guide walks through the
 * tabs only the lit one can be pressed; later the rest of the screen works too.
 * Without its button on the screen nothing is shown.
 */
export function Tour({ step, count, last, onUsed, onNext, onSkip }: TourProps) {
  const [place, setPlace] = useState<Place | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const onTabs = isTabStep(step);
  const shown = place !== null;
  const { title, text } = TOUR_TEXT[step];

  useLayoutEffect(() => {
    let frame = 0;
    let last: string | null = null; // null: nothing read yet, so the last step's place still has to go
    let revealed = false;
    // Followed every frame: the button moves with scrolling, a banner or the keyboard. Only while a step is on.
    const follow = () => {
      frame = requestAnimationFrame(follow);
      // The first one on the screen: a phone and a computer may mark different elements.
      const target = [...document.querySelectorAll<HTMLElement>(`[data-tour~="${step}"]`)].find((el) => el.getBoundingClientRect().width > 0);
      const r = target?.getBoundingClientRect();
      if (!target || !r) {
        if (last !== "") setPlace(null);
        last = "";
        return;
      }
      // Once, and again after a window over the screen closes: what was picked there may have moved the button.
      if (windowOpen(bubble.current)) revealed = false;
      else if (!revealed) {
        revealed = true;
        if (!onTabs && (r.top < 0 || r.bottom > window.innerHeight - BAR)) target.scrollIntoView?.({ block: "center" });
      }
      const box = { top: r.top - RING_GAP, left: r.left - RING_GAP, width: r.width + 2 * RING_GAP, height: r.height + 2 * RING_GAP };
      const height = bubble.current?.offsetHeight || BUBBLE_HEIGHT;
      const width = Math.min(BUBBLE_WIDTH, window.innerWidth - 2 * EDGE);
      const next: Place = {
        ...box,
        radius: `${(parseFloat(getComputedStyle(target).borderRadius) || PLAIN_RADIUS) + RING_GAP}px`,
        bubbleTop: bubbleTop(box, height, { top: EDGE, bottom: window.innerHeight - EDGE }),
        // Beside a target as tall as the screen (the exercise library), not over it.
        bubbleLeft: r.height > window.innerHeight / 2 && r.left > width + 2 * EDGE ? box.left - EDGE - width : Math.max(EDGE, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - EDGE - width)),
      };
      const key = JSON.stringify(next);
      if (key !== last) setPlace(next);
      last = key;
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step, onTabs]);

  const pressed = useRef(onUsed);
  const skip = useRef(onSkip);
  useEffect(() => {
    pressed.current = onUsed;
    skip.current = onSkip;
  });
  useEffect(() => {
    const used = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest(`[data-tour~="${step}"]`)) pressed.current();
    };
    document.addEventListener("click", used, true);
    return () => document.removeEventListener("click", used, true);
  }, [step]);
  useEffect(() => {
    if (!onTabs || !shown) return;
    bubble.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, onTabs, shown]);

  if (!place) return null;
  const { top, left, width, height, radius } = place;
  const glide = onTabs ? "transition-all duration-200 ease-out motion-reduce:transition-none" : "";
  return (
    // Under the dialogs; a step to do also under the set editor and the drawer.
    <div className={`fixed inset-0 pointer-events-none ${onTabs ? "z-[45]" : "z-[34]"}`} data-testid="tour" data-step={step}>
      {onTabs && (
        <div
          className="absolute inset-0 pointer-events-auto"
          data-testid="tour-cover"
          // A hole over the lit button, so it gets the tap itself.
          style={{ clipPath: `path(evenodd, "M0 0H${window.innerWidth}V${window.innerHeight}H0ZM${left} ${top}h${width}v${height}h${-width}Z")` }}
        />
      )}
      <div
        aria-hidden="true"
        className={`absolute pointer-events-none ${glide}`}
        style={{ top, left, width, height, borderRadius: radius, border: "2px solid var(--gg-a1)", boxShadow: "0 0 0 100vmax rgba(0, 0, 0, 0.6)" }}
      />
      <div
        ref={bubble}
        role="dialog"
        tabIndex={-1}
        aria-modal={onTabs}
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className={`gg-modal gg-look-panel absolute rounded-2xl p-4 pointer-events-auto outline-none shadow-2xl ${glide}`}
        style={{
          top: place.bubbleTop,
          left: place.bubbleLeft,
          width: `min(${BUBBLE_WIDTH}px, calc(100vw - ${2 * EDGE}px))`,
          color: "var(--gg-text)",
        }}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="tour-title" className="m-0 font-barlow font-extrabold text-[18px] leading-6">
            {title}
          </h2>
          {count && (
            <span className="shrink-0 text-[12px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
              {count}
            </span>
          )}
        </div>
        <p id="tour-text" className="m-0 mt-0.5 text-[14px] leading-5" style={{ color: "var(--gg-text-sub)" }}>
          {text}
        </p>
        <div className="flex items-center justify-between gap-2 mt-3">
          {last ? (
            <span />
          ) : (
            <Button variant="ghost" className="-ml-3" onClick={onSkip}>
              Pomiń samouczek
            </Button>
          )}
          {/* In a step to do the lit button is the main one. */}
          <Button variant={onTabs ? "primary" : "secondary"} onClick={onNext}>
            {last ? "Gotowe" : "Dalej"}
          </Button>
        </div>
      </div>
    </div>
  );
}
