/**
 * Shared, server-safe constants for the intro overlay.
 *
 * The intro phase lives on `<html data-intro="...">` so CSS (scroll lock),
 * Lenis and React components can all read the same source of truth.
 *   covering -> replay: shutters are closing over the page, scroll locked
 *   active  -> intro is showing, scroll locked
 *   opening -> shutters are lifting, Hero starts revealing
 *   done    -> intro finished or skipped
 */
export type IntroPhase = "covering" | "active" | "opening" | "done";

export const INTRO_EVENT = "intro:change";
export const INTRO_STORAGE_KEY = "portfolio-intro-seen";

/**
 * Runs before the page paints. Shows the intro once per browser session and
 * skips it when the URL targets a section directly (e.g. /#projects).
 */
export const introInitScript = `(function(){var d=document.documentElement;var seen=false;try{seen=sessionStorage.getItem("${INTRO_STORAGE_KEY}")==="1";}catch(e){}if(seen||location.hash){d.dataset.intro="done";return;}d.dataset.intro="active";try{if("scrollRestoration" in history){history.scrollRestoration="manual";}}catch(e){}window.scrollTo(0,0);})();`;
