"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import {
  splitList,
  splitParagraphs,
} from "../../lib/data-utils";
import { getProfileContactLinks } from "../../lib/profile-contact";
import { useIntroPhase } from "../../lib/use-intro-phase";
import type { ProfileRow } from "../../types/database";

type HeroProps = {
  profile: ProfileRow;
};

export default function Hero({ profile }: HeroProps) {
  const [activeTitle, setActiveTitle] = useState(0);
  const titles = useMemo(
    () => parseTitles(profile.descriptions),
    [profile.descriptions],
  );
  const summary = useMemo(
    () => splitParagraphs(profile.summary),
    [profile.summary],
  );
  const contactLinks = useMemo(() => getProfileContactLinks(profile), [profile]);
  const introPhase = useIntroPhase();
  const revealed = introPhase !== "active";
  // When coming out of the shutters, wait for the first columns to clear.
  const baseDelay = introPhase === "opening" ? 0.35 : 0.1;
  const headlineWords = `I'm ${profile.name ?? "Annas"}`.split(" ");

  useEffect(() => {
    if (titles.length < 2) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setActiveTitle((current) => (current + 1) % titles.length);
    }, 2600);

    return () => window.clearInterval(intervalId);
  }, [titles.length]);

  return (
    <section
      id="top"
      className="relative overflow-hidden px-4 pb-16 pt-24 md:px-8 md:py-28"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-8 md:gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
        <motion.div
          className="relative z-10 max-w-5xl"
          initial="hidden"
          animate={revealed ? "show" : "hidden"}
          variants={{
            hidden: {},
            show: { transition: { delayChildren: baseDelay, staggerChildren: 0.08 } },
          }}
        >
          <motion.p
            variants={riseVariants}
            className="mb-4 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cyan-200/80 md:mb-5 md:text-xs md:tracking-[0.22em]">
            {profile.location ?? "Indonesia"}
          </motion.p>

          <h1 className="max-w-5xl text-balance text-5xl font-black leading-[0.95] text-white md:text-7xl lg:text-8xl xl:text-9xl">
            {headlineWords.map((word, index) => (
              <span
                key={`${word}-${index}`}
                className="mr-[0.22em] inline-block overflow-hidden pb-[0.06em] align-top last:mr-0"
              >
                <motion.span className="inline-block" variants={maskVariants}>
                  {word}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.div variants={riseVariants} className="mt-4 min-h-9 overflow-hidden md:mt-6 md:min-h-12">
            <motion.p
              key={titles[activeTitle]}
              className="text-xl font-semibold leading-snug text-white/80 md:text-3xl lg:text-4xl"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -28 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              {titles[activeTitle]}
            </motion.p>
          </motion.div>

          <motion.div variants={riseVariants} className="mt-7 flex flex-wrap items-center gap-3 md:mt-8 md:gap-4">
            <a
              href="#projects"
              className="group inline-flex min-h-10 items-center gap-2 border border-cyan-200/70 bg-cyan-200 px-4 text-xs font-black uppercase tracking-[0.12em] !text-black transition hover:bg-white hover:!text-black md:min-h-12 md:gap-3 md:px-5 md:text-sm md:tracking-[0.16em]"
            >
              Explore Work
            </a>
            <a
              href="#resume"
              className="inline-flex min-h-10 items-center border border-white/20 px-4 text-xs font-bold uppercase tracking-[0.12em] text-white/80 transition hover:border-white/50 hover:text-white md:min-h-12 md:px-5 md:text-sm md:tracking-[0.16em]"
            >
              View Timeline
            </a>
          </motion.div>

          <motion.div variants={riseVariants} className="mt-7 max-w-3xl border-l border-white/15 pl-5 md:mt-9 md:pl-6">
            <h2 className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-cyan-100/80 md:text-xs md:tracking-[0.22em]">
              Profile Summary
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-6 text-white/68 md:text-base md:leading-7">
              {summary.slice(0, 2).map((paragraph) => (
                <p key={paragraph} className="text-pretty">
                  {paragraph}
                </p>
              ))}
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          className="relative mx-auto w-full max-w-[17rem] md:max-w-sm lg:mx-0 lg:max-w-md lg:justify-self-end xl:max-w-[29rem]"
          initial="hidden"
          animate={revealed ? "show" : "hidden"}
          variants={{
            hidden: {},
            show: { transition: { delayChildren: baseDelay + 0.3, staggerChildren: 0.12 } },
          }}
        >
          <motion.div
            variants={curtainVariants}
            className="relative aspect-[4/5] max-h-[30rem] overflow-hidden border border-white/10 bg-white/[0.035]"
          >
            <motion.div className="absolute inset-0" variants={zoomVariants}>
            {profile.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt={`${profile.name ?? "Portfolio owner"} portrait`}
                fill
                priority
                sizes="(min-width: 1024px) 32rem, 90vw"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center text-6xl font-black text-white">
                {profile.initials ?? "AS"}
              </div>
            )}
            </motion.div>
          </motion.div>

          <motion.div variants={riseVariants} className="mt-4 grid gap-2 border-l border-white/10 pl-4 md:mt-5 md:gap-3 md:pl-5">
            {contactLinks.map((link) => (
              <a
                key={`${link.label}-${link.url}`}
                href={link.url}
                target={link.url.startsWith("http") ? "_blank" : undefined}
                rel={link.url.startsWith("http") ? "noreferrer" : undefined}
                className="text-xs font-semibold uppercase tracking-[0.15em] text-white/60 transition hover:text-cyan-200 md:text-sm md:tracking-[0.18em]"
              >
                {link.label}
              </a>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const riseVariants = {
  hidden: { opacity: 0, y: 34 },
  show: { opacity: 1, y: 0, transition: { duration: 0.85, ease: EASE_OUT } },
};

const maskVariants = {
  hidden: { y: "110%" },
  show: { y: "0%", transition: { duration: 1, ease: EASE_OUT } },
};

/** Photo opens from the bottom up, echoing the intro shutters. */
const curtainVariants = {
  hidden: { clipPath: "inset(100% 0% 0% 0%)" },
  show: {
    clipPath: "inset(0% 0% 0% 0%)",
    transition: { duration: 1.1, ease: [0.76, 0, 0.24, 1] as const },
  },
};

const zoomVariants = {
  hidden: { scale: 1.18 },
  show: { scale: 1, transition: { duration: 1.6, ease: EASE_OUT } },
};

function parseTitles(value: string | null): string[] {
  const titles = splitList(value);
  return titles.length > 0 ? titles : ["Software Engineer and AI Builder"];
}
