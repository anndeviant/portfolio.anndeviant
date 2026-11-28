"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useId, useMemo, useState, type FormEvent } from "react";

import { getProfileContactLinks } from "../../lib/profile-contact";
import type { ProfileRow } from "../../types/database";

type ContactProps = {
  profile: ProfileRow;
};

type Status = "idle" | "sending" | "sent" | "error";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const fieldClass =
  "w-full border border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition hover:border-white/25 focus:border-cyan-200 focus:bg-white/[0.05] md:text-base";
const labelClass =
  "mb-2 block text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/55 md:text-[0.68rem]";

export default function Contact({ profile }: ContactProps) {
  const links = useMemo(() => getProfileContactLinks(profile), [profile]);
  const email = links.find((link) => link.label.toLowerCase() === "email");
  const socials = links.filter((link) => link !== email);

  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const formId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());

    setStatus("sending");
    setError(null);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = (await response.json()) as { success: boolean; error?: string };

      if (!response.ok || !result.success) {
        setStatus("error");
        setError(result.error ?? "Could not send your message. Please try again later.");
        return;
      }

      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
      setError("Network error. Please check your connection and try again.");
    }
  }

  return (
    <section id="contact" className="relative px-4 py-18 md:px-8 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 md:gap-14 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Left: headline + direct channels */}
        <motion.div
          className="lg:sticky lg:top-28 lg:h-fit"
          initial={{ opacity: 0, y: 34 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.85, ease: EASE_OUT }}
        >
          <p className="mb-3 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cyan-200/80 md:mb-5 md:text-xs md:tracking-[0.22em]">
            Contact Me
          </p>
          <h2 className="max-w-xl text-balance text-4xl font-black leading-[0.95] text-white md:text-8xl">
            Let&apos;s build something together.
          </h2>
          <p className="mt-5 max-w-md text-pretty text-sm leading-7 text-white/60 md:mt-7 md:text-base">
            Open to roles, freelance projects, and collaborations. Send a message
            and I&apos;ll get back to you as soon as I can.
          </p>

          {(email || socials.length > 0) && (
            <div className="mt-8 border-l border-white/15 pl-5 md:mt-10 md:pl-6">
              {email && (
                <a
                  href={email.url}
                  className="block w-fit break-all text-lg font-bold text-white transition hover:text-cyan-200 md:text-2xl"
                >
                  {email.url.replace(/^mailto:/, "")}
                </a>
              )}
              {socials.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {socials.map((link) => (
                    <a
                      key={`${link.label}-${link.url}`}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold uppercase tracking-[0.15em] text-white/60 transition hover:text-cyan-200 md:text-sm md:tracking-[0.18em]"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* Right: form */}
        <motion.div
          className="relative border border-white/10 bg-black/30 p-5 md:p-8"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.1 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {status === "sent" ? (
              <motion.div
                key="sent"
                className="flex min-h-[24rem] flex-col items-start justify-center"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.5, ease: EASE_OUT }}
                role="status"
              >
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cyan-200/80 md:text-xs">
                  Message sent
                </p>
                <h3 className="mt-3 text-3xl font-black leading-tight text-white md:text-5xl">
                  Thank you!
                </h3>
                <p className="mt-3 max-w-sm text-sm leading-7 text-white/60 md:text-base">
                  Your message has arrived. If you left an email, I&apos;ll reply there.
                </p>
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="mt-7 border border-white/20 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white/80 transition hover:border-white/50 hover:text-white"
                >
                  Send another
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={handleSubmit}
                className="grid gap-5"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.5, ease: EASE_OUT }}
              >
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor={`${formId}-name`} className={labelClass}>
                      Name
                    </label>
                    <input
                      id={`${formId}-name`}
                      name="name"
                      required
                      maxLength={100}
                      autoComplete="name"
                      placeholder="Your name"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-email`} className={labelClass}>
                      Email <span className="text-white/30">(optional)</span>
                    </label>
                    <input
                      id={`${formId}-email`}
                      name="email"
                      type="email"
                      maxLength={200}
                      autoComplete="email"
                      placeholder="you@example.com"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor={`${formId}-subject`} className={labelClass}>
                    Subject <span className="text-white/30">(optional)</span>
                  </label>
                  <input
                    id={`${formId}-subject`}
                    name="subject"
                    maxLength={150}
                    placeholder="What is it about?"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor={`${formId}-message`} className={labelClass}>
                    Message
                  </label>
                  <textarea
                    id={`${formId}-message`}
                    name="message"
                    required
                    maxLength={5000}
                    rows={6}
                    placeholder="Tell me about your project or opportunity..."
                    className={`${fieldClass} resize-y`}
                  />
                </div>

                {/* Honeypot: invisible to people, catches simple bots. */}
                <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
                  <label htmlFor={`${formId}-website`}>Website</label>
                  <input
                    id={`${formId}-website`}
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                {status === "error" && error && (
                  <p
                    role="alert"
                    className="border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-white/40">
                    Leave an email if you&apos;d like a reply.
                  </p>
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    className="inline-flex min-h-12 items-center gap-3 border border-cyan-200/70 bg-cyan-200 px-6 text-xs font-black uppercase tracking-[0.14em] !text-black transition hover:bg-white disabled:cursor-wait disabled:opacity-60 md:text-sm md:tracking-[0.16em]"
                  >
                    {status === "sending" ? "Sending..." : "Send Message"}
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
