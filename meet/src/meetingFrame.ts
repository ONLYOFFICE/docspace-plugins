/*
 * (c) Copyright Ascensio System SIA 2026
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import styles from "./AppFrame.module.css";
import { THEME_EVENT, portalScheme } from "./theme";

/** What the meeting's own header shows, for the bar over it (the meeting leaves its header out: hideMeetingHeader). */
export type TMeetingInfo = {
  /** The meeting's name as its header shows it. */
  name: string;
  /** When the meeting's timer started, in milliseconds since the epoch; absent before. */
  startedAt?: number;
  /** The link the meeting's "Copy link" copies; absent where the meeting would not offer it. */
  link?: string;
};

// One meeting frame at a time: the bar of the page that shows it reads the meeting from here.
let shown: TMeetingInfo | null = null;
const watchers = new Set<() => void>();
let leaveShown: (() => void) | undefined;
// the meetings' home page is shown in the frame (cws-meet:home): the bar then carries its settings
let home = false;
let settingsShown: (() => void) | undefined;

const notify = () => {
  for (const fn of watchers) fn();
};

const show = (next: TMeetingInfo | null) => {
  if (next === shown) return;
  shown = next;
  notify();
};

const showHome = (next: boolean) => {
  if (next === home) return;
  home = next;
  notify();
};

/** Whether the meetings' home page is in the frame (useSyncExternalStore with watchMeetingInfo). */
export const meetingHome = (): boolean => home;

/** The bar's settings button: the home page opens its settings, as its own gear did. */
export const openMeetingSettings = (): void => settingsShown?.();

/** The meeting the person is in, or null (useSyncExternalStore with watchMeetingInfo). */
export const meetingInfo = (): TMeetingInfo | null => shown;

/** Calls `fn` whenever meetingInfo() or meetingHome() changes; → the function that stops it. */
export const watchMeetingInfo = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => watchers.delete(fn);
};

/** The bar's back arrow: the meeting leaves as with its own "Leave" and goes on to its home page. */
export const leaveMeeting = (): void => leaveShown?.();

/** The message cws-meet:info as the meeting sends it (useEmbeddedMeeting in onlyoffice-meet), or null if malformed. */
/** The meeting the person is in, kept for the tab (sessionStorage), so a reload of the portal opens it again. */
const KEPT = "meet-current-meeting";

// The portal's page is going away (a reload): the meeting leaves on its own beforeunload, after the portal's, and says
// so before the portal's pagehide; that must not forget it, or the reload would not open it again. A person who stays
// on the page (the browser's question answered "stay") gets the usual forgetting back two seconds later.
let unloading = false;
let watched: Window | undefined;
const watchUnload = () => {
  if (watched === window) return;
  watched = window;
  window.addEventListener("beforeunload", () => {
    unloading = true;
    setTimeout(() => {
      unloading = false;
    }, 2000);
  });
};

const keep = (link: string | undefined) => {
  if (!link && unloading) return;
  try {
    if (link) window.sessionStorage.setItem(KEPT, link);
    else window.sessionStorage.removeItem(KEPT);
  } catch {
    /* no storage: a reload opens the meetings' start page */
  }
};

/** The meeting a reload of the portal interrupted, if any: its link, without the person's language and scheme. */
export const keptMeeting = (): string | undefined => {
  try {
    const link = window.sessionStorage.getItem(KEPT) ?? "";
    return /^https?:\/\//.test(link) ? link : undefined;
  } catch {
    return undefined;
  }
};

/** While the person is in a meeting, leaving or reloading the portal asks first (the browser's own question). */
const askBeforeLeaving = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = "";
};

export const readMeetingInfo = (data: unknown): TMeetingInfo | null => {
  const d = data as Record<string, unknown> | null;
  if (!d || typeof d.name !== "string") return null;
  const startedAt = typeof d.startedAt === "number" && Number.isFinite(d.startedAt) ? d.startedAt : undefined;
  const link = typeof d.link === "string" && /^https?:\/\//.test(d.link) ? d.link : undefined;
  return { name: d.name, startedAt, link };
};

/** The browser reloads an iframe when it is removed or reparented. Keep Meet in one host and move the host visually.
 *  The meeting's origin is not known here: the frame opens the portal's gate, which sends it on to the meeting service
 *  of the deployment. It is the origin of the first meeting message from the frame's own window, and only that origin
 *  is answered and listened to afterwards. */
export function hostMeetingFrame(frame: HTMLIFrameElement, onIdle: () => void) {
  watchUnload();
  let origin = "";
  const host = document.createElement("div");
  host.className = styles.meetingHost;
  host.hidden = true;
  host.appendChild(frame);
  document.body.appendChild(host);

  let slot: HTMLElement | null = null;
  let joined = false;
  let restoreFocus = false;
  let navigate: (() => void) | undefined;
  let observer: ResizeObserver | undefined;

  const fit = () => {
    if (!slot?.isConnected) return;
    const { left, top, width, height } = slot.getBoundingClientRect();
    Object.assign(host.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
  };

  const sync = () => {
    const compact = !slot && joined;
    host.hidden = !slot && !compact;
    host.classList.toggle(styles.meetingCompact, compact);
    if (compact) host.removeAttribute("style");
    else if (slot) fit();
    tellTheme();
    // bar: the page's bar shows the meeting's name, timer and "Copy link", so the meeting leaves its own header out
    if (origin) frame.contentWindow?.postMessage({ type: "cws-meet:display", compact, bar: true }, origin);
  };

  // the meeting takes the portal's colour scheme, also when the person changes it
  const tellTheme = () =>
    origin && frame.contentWindow?.postMessage({ type: "cws-meet:theme", theme: portalScheme() }, origin);

  const message = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    if (!origin && typeof event.data?.type === "string" && event.data.type.startsWith("cws-meet:")) origin = event.origin;
    if (event.origin !== origin) return;
    switch (event.data?.type) {
      case "cws-meet:joined":
        joined = true;
        window.addEventListener("beforeunload", askBeforeLeaving);
        showHome(false);
        sync();
        break;
      case "cws-meet:ready":
        // the meeting's page (before joining too): the home is no longer shown
        showHome(false);
        sync();
        break;
      case "cws-meet:home":
        // the home page leaves its title and settings to the bar once it hears `bar` (sync answers with it)
        showHome(event.data.shown === true);
        if (home) sync();
        break;
      case "cws-meet:info":
        if (joined) {
          const info = readMeetingInfo(event.data);
          show(info);
          keep(info?.link);
        }
        break;
      case "cws-meet:left":
        joined = false;
        window.removeEventListener("beforeunload", askBeforeLeaving);
        keep(undefined);
        show(null);
        sync();
        if (!slot) onIdle();
        break;
      case "cws-meet:restore":
        if (!slot && joined) {
          restoreFocus = true;
          navigate?.();
        }
        break;
    }
  };
  window.addEventListener("message", message);
  window.addEventListener(THEME_EVENT, tellTheme);
  frame.addEventListener("load", sync);
  leaveShown = () => origin && frame.contentWindow?.postMessage({ type: "cws-meet:leave" }, origin);
  settingsShown = () => origin && frame.contentWindow?.postMessage({ type: "cws-meet:settings" }, origin);

  const unplace = () => {
    observer?.disconnect();
    window.removeEventListener("resize", fit);
    window.removeEventListener("scroll", fit, true);
  };

  return {
    get joined() {
      return joined;
    },
    place(next: HTMLElement, restore: () => void) {
      unplace();
      slot = next;
      navigate = restore;
      observer = new ResizeObserver(fit);
      observer.observe(next);
      window.addEventListener("resize", fit);
      window.addEventListener("scroll", fit, true);
      sync();
      if (restoreFocus) {
        restoreFocus = false;
        frame.focus();
      }
      return () => {
        if (slot !== next) return;
        unplace();
        slot = null;
        sync();
        if (!joined) onIdle();
      };
    },
    dispose() {
      unplace();
      window.removeEventListener("message", message);
      window.removeEventListener(THEME_EVENT, tellTheme);
      window.removeEventListener("beforeunload", askBeforeLeaving);
      frame.removeEventListener("load", sync);
      host.remove();
      leaveShown = undefined;
      settingsShown = undefined;
      show(null);
      showHome(false);
    },
  };
}
