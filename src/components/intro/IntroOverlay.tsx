"use client";

import { AnimatePresence, motion } from "framer-motion";
import type Lenis from "lenis";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { setIntroPhase, useIntroPhase } from "../../lib/use-intro-phase";

export type IntroImage = {
  src: string;
  title: string;
};

type IntroOverlayProps = {
  firstName: string;
  lastName: string;
  initials: string;
  titles: string[];
  location: string;
  /** Pool of images (from the Events section) for the moodboard. */
  images: IntroImage[];
};

/** Max columns rendered; CSS shows 3 / 4 / 6 depending on viewport. */
const COLUMNS = 6;
const COLUMN_STAGGER = 0.07;
const COLUMN_DURATION = 0.9;
const SHUTTER_MS = ((COLUMNS - 1) * COLUMN_STAGGER + COLUMN_DURATION) * 1000 + 80;
const EASE_SHUTTER = [0.76, 0, 0.24, 1] as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const READY_MS = 1650;
/** Wheel/touch must be idle this long before scrolling unlocks. */
const SCROLL_QUIET_MS = 350;
/** Hard cap on how long we wait for that, after the shutters finish. */
const MAX_SETTLE_MS = 2500;
/** A pause this long between wheel events starts a new scroll gesture. */
const WHEEL_GESTURE_GAP_MS = 220;
/** Upward wheel distance (px) needed at the top to bring the intro back. */
const PULL_THRESHOLD = 120;
/** Finger travel (px) when pulling down at the top on touch screens. */
const TOUCH_PULL_THRESHOLD = 90;
/** Ignore pulls right after the intro closes (leftover momentum). */
const REPLAY_COOLDOWN_MS = 800;
/** Moodboard tiles: 3 on mobile, 5 from md up. */
const MOODBOARD_SIZE = 5;

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

/**
 * Controls when the intro is on screen. The first visit of a session shows
 * it automatically; scrolling up past the top of the page brings it back
 * (shutters drop from the top, right to left). Every showing picks a new
 * random set of moodboard images.
 */
export default function IntroOverlay({ images, ...content }: IntroOverlayProps) {
  const phase = useIntroPhase();
  const [session, setSession] = useState(0);
  const [mounted, setMounted] = useState(true);
  const [picks, setPicks] = useState<IntroImage[]>([]);
  const hiddenAtRef = useRef(0);

  // The intro can be off screen for two reasons: it was closed, or it was
  // skipped on load (already seen this session, or a deep link like
  // /#resume). Both must allow pulling it back.
  const showing = mounted && !(session === 0 && phase === "done");

  // Random picks happen after hydration so server and client HTML match.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPicks(pickRandom(images, MOODBOARD_SIZE)));
    return () => cancelAnimationFrame(frame);
  }, [images]);

  const replay = useCallback(() => {
    setPicks(pickRandom(images, MOODBOARD_SIZE));
    setSession((current) => current + 1);
    setMounted(true);
    // The page stays visible under the closing shutters; it switches to
    // "active" (Hero hidden, ready to reveal again) once fully covered.
    setIntroPhase("covering");
  }, [images]);

  // Pulling up past the very top of the page brings the intro back.
  // Only a gesture that *starts* at the top counts, so momentum from
  // scrolling up through the page does not trigger it by accident.
  useEffect(() => {
    if (showing) return;

    const atTop = () => window.scrollY <= 1;
    const cooledDown = () => performance.now() - hiddenAtRef.current > REPLAY_COOLDOWN_MS;

    let lastWheelAt = 0;
    let gestureFromTop = false;
    let pulled = 0;

    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      if (now - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        gestureFromTop = atTop();
        pulled = 0;
      }
      lastWheelAt = now;

      if (event.deltaY > 0 || !atTop()) {
        gestureFromTop = false;
        return;
      }
      if (!gestureFromTop || !cooledDown()) return;

      pulled -= event.deltaY;
      if (pulled >= PULL_THRESHOLD) {
        gestureFromTop = false;
        replay();
      }
    };

    let touchStartY: number | null = null;
    const onTouchStart = (event: TouchEvent) => {
      touchStartY = atTop() ? (event.touches[0]?.clientY ?? null) : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const currentY = event.touches[0]?.clientY;
      if (touchStartY === null || currentY === undefined || !atTop() || !cooledDown()) return;
      if (currentY - touchStartY > TOUCH_PULL_THRESHOLD) {
        touchStartY = null;
        replay();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [showing, replay]);

  const handleDone = useCallback(() => {
    hiddenAtRef.current = performance.now();
    setMounted(false);
  }, []);

  if (!showing) return null;

  return (
    <IntroStage
      key={session}
      {...content}
      images={picks}
      slots={Math.min(images.length, MOODBOARD_SIZE)}
      cover={session > 0}
      onDone={handleDone}
    />
  );
}

type IntroStageProps = Omit<IntroOverlayProps, "images"> & {
  images: IntroImage[];
  slots: number;
  /**
   * Replay: shutters first close over the page — the exact reverse of
   * opening (they drop from the top, right column first).
   */
  cover: boolean;
  onDone: () => void;
};

function IntroStage({
  firstName,
  lastName,
  initials,
  titles,
  location,
  images,
  slots,
  cover,
  onDone,
}: IntroStageProps) {
  const [opening, setOpening] = useState(false);
  const [ready, setReady] = useState(false);
  const [time, setTime] = useState("--:--:--");
  const [titleIndex, setTitleIndex] = useState(0);
  const openingRef = useRef(false);
  const lastInputRef = useRef(0);
  // Only used for animation timing (never rendered), so reading the viewport
  // here cannot cause a hydration mismatch.
  const [visibleColumns] = useState(visibleColumnCount);

  /** Opening runs left -> right; closing (cover) runs right -> left. */
  const columnDelay = (index: number) => {
    if (opening) return index * COLUMN_STAGGER;
    if (cover) return Math.max(visibleColumns - 1 - index, 0) * COLUMN_STAGGER;
    return 0;
  };

  const open = useCallback(() => {
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    setIntroPhase("opening");

    // The shutters always play (also with the OS "reduce motion" setting):
    // it is a short, one-off transition and the closing animation uses the
    // same panels, so opening must match it.
    const totalMs = SHUTTER_MS;

    // A wheel flick / trackpad inertia keeps firing for a while. Keep the
    // scroll locked until that input goes quiet, otherwise the leftover
    // momentum scrolls the page past the Hero as soon as it unlocks.
    const startedAt = performance.now();
    const finish = () => {
      const now = performance.now();
      const stillScrolling = now - lastInputRef.current < SCROLL_QUIET_MS;
      if (stillScrolling && now - startedAt < totalMs + MAX_SETTLE_MS) {
        window.setTimeout(finish, 80);
        return;
      }
      scrollToTop();
      onDone();
      setIntroPhase("done");
    };
    window.setTimeout(finish, totalMs);
  }, [onDone]);

  // Replay: once the shutters fully cover the page, jump back to the top.
  useEffect(() => {
    if (!cover) return;
    const id = window.setTimeout(() => {
      scrollToTop();
      setIntroPhase("active");
    }, SHUTTER_MS);
    return () => window.clearTimeout(id);
  }, [cover]);

  // Remember the last scroll-like input (used by `finish` above).
  useEffect(() => {
    const mark = () => {
      lastInputRef.current = performance.now();
    };
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    return () => {
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchmove", mark);
    };
  }, []);

  // Enable the enter triggers once the name has revealed.
  useEffect(() => {
    const readyTimer = window.setTimeout(() => setReady(true), READY_MS);
    return () => window.clearTimeout(readyTimer);
  }, []);

  // Live Jakarta clock.
  useEffect(() => {
    const update = () => setTime(timeFormatter.format(new Date()));
    const first = requestAnimationFrame(update);
    const id = window.setInterval(update, 1000);
    return () => {
      cancelAnimationFrame(first);
      window.clearInterval(id);
    };
  }, []);

  // Rotating role titles.
  useEffect(() => {
    if (titles.length < 2) return;
    const id = window.setInterval(
      () => setTitleIndex((current) => (current + 1) % titles.length),
      2600,
    );
    return () => window.clearInterval(id);
  }, [titles.length]);

  // Enter triggers: wheel, swipe up, keyboard.
  useEffect(() => {
    if (!ready || opening) return;

    let touchStartY: number | null = null;

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) > 4) open();
    };
    const onTouchStart = (event: TouchEvent) => {
      touchStartY = event.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const currentY = event.touches[0]?.clientY;
      if (touchStartY !== null && currentY !== undefined && touchStartY - currentY > 30) {
        open();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (["Enter", " ", "ArrowDown", "PageDown", "Spacebar"].includes(event.key)) {
        event.preventDefault();
        open();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [ready, opening, open]);

  const contentProps: IntroContentProps = {
    firstName,
    lastName,
    initials,
    location,
    time,
    title: titles[titleIndex] ?? "",
    images,
    slots,
  };

  const lift = opening;

  return (
    <div
      className="intro-overlay fixed inset-0 z-[100] overflow-hidden"
      style={{ pointerEvents: opening ? "none" : "auto" }}
      onClick={() => ready && open()}
    >
      {Array.from({ length: COLUMNS }, (_, index) => (
        <motion.div
          key={index}
          aria-hidden="true"
          className="intro-column absolute top-0 h-full overflow-hidden bg-[#020807]"
          style={{
            left: `calc(${index} * 100% / var(--intro-cols))`,
            width: `calc(100% / var(--intro-cols) + 1px)`,
          }}
          initial={cover ? { y: "-100%" } : false}
          animate={{ y: lift ? "-100%" : "0%" }}
          transition={{
            duration: COLUMN_DURATION,
            ease: EASE_SHUTTER,
            delay: columnDelay(index),
          }}
        >
          {/* Each column holds the full intro, offset so together they form one image. */}
          <div
            className="absolute top-0 h-full w-screen"
            style={{ left: `calc(${-index} * 100vw / var(--intro-cols))` }}
          >
            <motion.div
              className="h-full w-full"
              initial={cover ? { y: "-14%" } : false}
              animate={{ y: lift ? "-14%" : "0%" }}
              transition={{
                duration: COLUMN_DURATION,
                ease: EASE_SHUTTER,
                delay: columnDelay(index),
              }}
            >
              <IntroContent {...contentProps} />
            </motion.div>
          </div>

          {/* Grid line = the seam between this shutter and the previous one. */}
          {index > 0 && (
            <motion.span
              className="absolute left-0 top-0 z-10 h-full w-px origin-top bg-white/[0.1]"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.1 + index * 0.08 }}
            />
          )}
        </motion.div>
      ))}

      {/* Interactive layer, rendered once above the shutters. */}
      <AnimatePresence>
        {ready && !opening && (
          <motion.button
            type="button"
            aria-label="Enter site"
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
            className="group absolute bottom-5 right-4 z-10 flex items-center gap-2 text-[0.56rem] font-semibold uppercase tracking-[0.22em] text-white/60 transition hover:text-white md:bottom-7 md:right-8 md:gap-2.5 md:text-[0.62rem]"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          >
            <span className="relative flex size-1.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-cyan-200/70" />
              <span className="relative size-1.5 rounded-full bg-cyan-200" />
            </span>
            <span>Scroll</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

type IntroContentProps = {
  firstName: string;
  lastName: string;
  initials: string;
  location: string;
  time: string;
  title: string;
  images: IntroImage[];
  slots: number;
};

function IntroContent({
  firstName,
  lastName,
  initials,
  location,
  time,
  title,
  images,
  slots,
}: IntroContentProps) {
  const metaReveal = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
  };

  return (
    <div className="relative flex h-full w-full flex-col justify-between px-4 py-5 md:px-8 md:py-7">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60vw_45vh_at_15%_40%,rgba(103,232,249,0.07),transparent_70%),radial-gradient(45vw_40vh_at_90%_85%,rgba(110,231,183,0.05),transparent_70%)]" />

      <CornerMarks />

      {/* Top meta row */}
      <motion.div
        className="relative flex items-start justify-between gap-4 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-white/55 md:text-[0.68rem]"
        {...metaReveal}
        transition={{ duration: 0.7, ease: EASE_OUT, delay: 1.1 }}
      >
        {/* Same mark as the navbar logo */}
        <span className="relative block size-8 overflow-hidden border border-white/20 bg-white md:size-10">
          <Image
            src="/icon.svg"
            alt={`${initials} logo`}
            fill
            unoptimized
            loading="eager"
            sizes="40px"
            className="object-cover"
          />
        </span>
        <span className="self-center text-right tabular-nums">
          GMT+7 <span className="text-white/85">{time}</span>
        </span>
      </motion.div>

      <motion.div
        className="relative mt-4 h-px origin-left bg-white/10"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.3 }}
      />

      {/* Name + moodboard */}
      <div className="relative flex flex-1 flex-col justify-start pt-[6vh] pb-4 md:justify-center md:py-4">
        <motion.p
          className="mb-3 text-center text-[0.62rem] font-semibold uppercase tracking-[0.3em] text-cyan-200/80 md:mb-4 md:text-xs"
          {...metaReveal}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: 1.0 }}
        >
          At a glance
        </motion.p>

        <div
          className="text-center font-black uppercase leading-[0.86] tracking-[-0.04em] text-white [--name-max:20vw] md:[--name-max:11vw]"
          style={{ fontSize: `min(var(--name-max), ${fitNameSize(firstName, lastName)}vw)` }}
        >
          <SplitLine text={firstName} delay={0.45} />
          {lastName && (
            <SplitLine
              text={lastName}
              delay={0.6}
              className="text-white/90"
              outlineIndex={0}
            />
          )}
        </div>

        <motion.div
          className="mt-4 flex min-h-7 items-center justify-center gap-3 md:mt-5"
          {...metaReveal}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: 1.25 }}
        >
          <span className="h-px w-8 shrink-0 bg-cyan-200/60 md:w-14" />
          <span className="relative block overflow-hidden text-center text-sm font-medium text-white/75 md:text-lg">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={title}
                className="block"
                initial={{ y: "100%" }}
                animate={{ y: "0%" }}
                exit={{ y: "-100%" }}
                transition={{ duration: 0.5, ease: EASE_OUT }}
              >
                {title}
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="h-px w-8 shrink-0 bg-cyan-200/60 md:w-14" />
        </motion.div>

        {slots > 0 && <Moodboard images={images} slots={slots} />}
      </div>

      {/* Bottom row */}
      <motion.div
        className="relative flex items-end justify-between gap-4 text-[0.56rem] font-semibold uppercase tracking-[0.22em] text-white/60 md:text-[0.62rem]"
        {...metaReveal}
        transition={{ duration: 0.7, ease: EASE_OUT, delay: 1.15 }}
      >
        {/* Location comes from profiles.location */}
        <span className="flex max-w-[55%] items-center gap-2">
          <span className="relative flex size-1.5 shrink-0">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/70" />
            <span className="relative size-1.5 rounded-full bg-emerald-400" />
          </span>
          <span className="truncate">{location}</span>
        </span>
      </motion.div>
    </div>
  );
}

/**
 * Staggered tile sizes give the moodboard an editorial, hand-placed feel.
 * Mobile: two rows (3 + 2). From md up: a single strip of 5.
 */
const TILE_LAYOUT = [
  "w-[calc((100%-1rem)/3)] h-[17vh] md:w-[19%] md:h-[80%]",
  "w-[calc((100%-1rem)/3)] h-[21vh] md:w-[13%] md:h-full",
  "w-[calc((100%-1rem)/3)] h-[14vh] md:w-[22%] md:h-[64%]",
  "w-[calc((100%-0.5rem)/2)] h-[13vh] md:w-[15%] md:h-[92%]",
  "w-[calc((100%-0.5rem)/2)] h-[16vh] md:w-[12%] md:h-[70%]",
];

function Moodboard({ images, slots }: { images: IntroImage[]; slots: number }) {
  return (
    <div className="mt-6 flex flex-wrap items-end justify-center gap-2 md:mt-8 md:h-[30vh] md:flex-nowrap md:gap-3">
      {TILE_LAYOUT.slice(0, slots).map((layout, index) => {
        const image = images[index];
        const delay = 0.85 + index * 0.09;
        return (
          <motion.figure
            key={index}
            className={`relative overflow-hidden border border-white/10 bg-white/[0.04] ${layout}`}
            initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
            transition={{ duration: 1, ease: EASE_SHUTTER, delay }}
          >
            {image && (
              <motion.div
                className="absolute inset-0"
                initial={{ scale: 1.2 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.6, ease: EASE_OUT, delay }}
              >
                <Image
                  src={image.src}
                  alt=""
                  fill
                  unoptimized
                  // Above the fold on the intro screen; lazy loading would
                  // delay the Largest Contentful Paint.
                  loading="eager"
                  draggable={false}
                  sizes="(min-width: 768px) 22vw, 36vw"
                  className="object-cover"
                />
              </motion.div>
            )}
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
          </motion.figure>
        );
      })}
    </div>
  );
}

function pickRandom<T>(items: T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/** Mirrors the CSS breakpoints in globals.css (.intro-overlay --intro-cols). */
function visibleColumnCount(): number {
  if (typeof window === "undefined") return COLUMNS;
  if (window.matchMedia("(min-width: 1024px)").matches) return 6;
  if (window.matchMedia("(min-width: 768px)").matches) return 4;
  return 3;
}

function scrollToTop() {
  const lenis = (window as Window & { __portfolioLenis?: Lenis }).__portfolioLenis;
  lenis?.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
}

/** Black-weight caps in the system stack are ~0.78em wide; keep lines inside ~84vw. */
function fitNameSize(firstName: string, lastName: string): number {
  const CHAR_EM = 0.78;
  const first = 84 / (Math.max(firstName.length, 1) * CHAR_EM);
  const last = lastName ? 84 / (lastName.length * CHAR_EM) : Infinity;
  return Number(Math.min(first, last).toFixed(2));
}

function SplitLine({
  text,
  delay,
  className,
  outlineIndex,
}: {
  text: string;
  delay: number;
  className?: string;
  outlineIndex?: number;
}) {
  return (
    <div className={`block overflow-hidden whitespace-nowrap pb-[0.04em] ${className ?? ""}`}>
      {Array.from(text).map((char, index) => (
        <motion.span
          key={`${char}-${index}`}
          className={`inline-block ${index === outlineIndex ? "intro-outline" : ""}`}
          initial={{ y: "105%" }}
          animate={{ y: "0%" }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: delay + index * 0.035 }}
        >
          {char === " " ? " " : char}
        </motion.span>
      ))}
    </div>
  );
}

function CornerMarks() {
  const base = "pointer-events-none absolute size-3 border-white/30 md:size-4";
  return (
    <>
      <span className={`${base} left-2 top-2 border-l border-t md:left-4 md:top-4`} />
      <span className={`${base} right-2 top-2 border-r border-t md:right-4 md:top-4`} />
      <span className={`${base} bottom-2 left-2 border-b border-l md:bottom-4 md:left-4`} />
      <span className={`${base} bottom-2 right-2 border-b border-r md:bottom-4 md:right-4`} />
    </>
  );
}
