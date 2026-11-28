"use client";

import { useSyncExternalStore } from "react";

import {
  INTRO_EVENT,
  INTRO_STORAGE_KEY,
  type IntroPhase,
} from "./intro-script";

export function getIntroPhase(): IntroPhase {
  const value = document.documentElement.dataset.intro;
  return value === "covering" || value === "active" || value === "opening"
    ? value
    : "done";
}

export function setIntroPhase(phase: IntroPhase) {
  document.documentElement.dataset.intro = phase;

  if (phase === "done") {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Storage can be unavailable (private mode); the intro simply shows again.
    }

    try {
      history.scrollRestoration = "auto";
    } catch {
      // Ignore browsers without scrollRestoration support.
    }
  }

  window.dispatchEvent(new Event(INTRO_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(INTRO_EVENT, callback);
  return () => window.removeEventListener(INTRO_EVENT, callback);
}

/** Server render assumes the intro is active so the overlay is in the HTML. */
export function useIntroPhase(): IntroPhase {
  return useSyncExternalStore(subscribe, getIntroPhase, () => "active");
}
