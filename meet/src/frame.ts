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

import { hostMeetingFrame, keptMeeting } from "./meetingFrame";
import { portalScheme } from "./theme";

/**
 * The meetings' iframe, kept outside React, as Digital Workspace keeps it (integrations/docspace-plugin frame.ts). The
 * browser reloads an iframe that leaves the document, and a call must survive the person moving around the portal: the
 * frame lives in one host (meetingFrame.ts) that sits over the page while it is open, and becomes a small window in a
 * corner when the person leaves the page during a meeting. Without a meeting, leaving the page drops the frame.
 */

/** The portal's gate (a route the portal's router sends to the meeting service) checks the person's portal session and
 *  sends the frame on to the meetings of this portal; every portal has meetings of its own. */
export const HOME = "/gate/v1/home";

/** What a meeting may use in the frame: a call needs the camera and microphone, sharing needs the screen. */
const ALLOW = "camera; microphone; display-capture; fullscreen; autoplay; clipboard-write";

/** Languages the meeting app translates (its lang/languages.json; re-check when it is upgraded). */
const MEET_LANGUAGES =
  "af ar az be bg ca cs da de dsb el en eo es es-US et eu fa fi fr fr-CA gl he hi hr hsb hu hy id is it ja kab kk ko lo lt lv ml mn mr nb nl no oc pl pt pt-BR ro ru sc si sk sl sq sr sr-Latn sv te tr uk vi zh-CN zh-TW".split(
    " ",
  );

/** The portal language (cookie asc_language, what the portal hands the plugins) in the meeting app's code, English if
 *  missing. */
export const meetLanguage = (culture: string): string => {
  const find = (code: string) => MEET_LANGUAGES.find((x) => x.toLowerCase() === code.toLowerCase());
  const [base, second = "", ...rest] = culture.split("-");
  const region = [second, ...rest].find((p) => p.length === 2) ?? "";
  if (base === "zh") return ["TW", "HK", "MO"].includes(region.toUpperCase()) ? "zh-TW" : "zh-CN";
  return (
    find(culture) ?? find(`${base}-${second}`) ?? find(`${base}-${region}`) ?? find(base) ?? "en"
  );
};

const portalLanguage = (): string =>
  /(?:^|;\s*)asc_language=([A-Za-z0-9-]+)/.exec(document.cookie)?.[1] ?? "";

/** The address of a meeting the person opens, in their portal language and colour scheme (?lang=, ?theme=; not for a
 *  link they share). */
export const withPortalLook = (url: string): string => {
  const lang = portalLanguage();
  const query = [lang && `lang=${meetLanguage(lang)}`, `theme=${portalScheme()}`]
    .filter(Boolean)
    .join("&");
  const [address, fragment] = url.split(/(?=#)/);
  return `${address}${address.includes("?") ? "&" : "?"}${query}${fragment ?? ""}`;
};

/**
 * The address with the person's name and e-mail from their portal profile: the meeting app reads userInfo.displayName
 * and userInfo.email (JSON values) from the fragment, so the welcome page, the pre-join screen and the call show who it
 * is. ?lang= and ?theme= open it in the person's portal language and colour scheme. The gate keeps them, and the fragment, on its way to the meeting.
 */
export const withUserInfo = async (url: string): Promise<string> => {
  const base = withPortalLook(url);
  try {
    const r = await fetch("/api/2.0/people/@self", { credentials: "same-origin" });
    const me = r.ok
      ? ((await r.json()) as { response?: Record<string, string> }).response
      : undefined;
    const name = me?.displayName || [me?.firstName, me?.lastName].filter(Boolean).join(" ");
    const params = [
      name && `userInfo.displayName=${encodeURIComponent(JSON.stringify(name))}`,
      me?.email && `userInfo.email=${encodeURIComponent(JSON.stringify(me.email))}`,
    ].filter(Boolean);
    return params.length ? `${base}#${params.join("&")}` : base;
  } catch {
    return base;
  }
};

let frame: HTMLIFrameElement | null = null;
let meetingHost: ReturnType<typeof hostMeetingFrame> | undefined;
let loaded = false;
let dropTimer = 0;
const onLoaded = new Set<() => void>();

const create = (): HTMLIFrameElement => {
  const f = document.createElement("iframe");
  f.id = "meet-frame";
  f.allow = ALLOW;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  // a reload of the portal in a meeting opens that meeting again, through the screen before joining
  const kept = keptMeeting();
  void (kept ? Promise.resolve(withPortalLook(kept)) : withUserInfo(HOME)).then((url) => {
    if (frame !== f) return;
    // listened to only once the real address is set: a frame without one fires "load" for about:blank
    f.addEventListener("load", () => {
      if (frame !== f) return;
      loaded = true;
      for (const fn of onLoaded) fn();
    });
    f.src = url;
  });
  return f;
};

/** Puts the meetings' frame over `slot` (the same frame when the page was mounted again, or the person comes back to a
 *  meeting in progress); → whether it has loaded already, and the function to call on unmount. `restoreMeeting` brings
 *  the person back to the page from the small window. */
export const borrowFrame = (
  slot: HTMLElement,
  className: string,
  title: string,
  onLoad: () => void,
  restoreMeeting: () => void,
): { loaded: boolean; give: () => void } => {
  window.clearTimeout(dropTimer);
  if (!frame || !meetingHost) {
    frame = create();
    loaded = false;
    const onIdle = () => {
      window.clearTimeout(dropTimer);
      dropTimer = window.setTimeout(() => {
        if (!meetingHost?.joined) {
          meetingHost?.dispose();
          meetingHost = undefined;
          frame = null;
        }
      }, 1000);
    };
    meetingHost = hostMeetingFrame(frame, onIdle);
  }
  frame.title = title;
  frame.className = className;
  onLoaded.add(onLoad);
  const release = meetingHost.place(slot, restoreMeeting);
  return {
    loaded,
    give: () => {
      onLoaded.delete(onLoad);
      release();
    },
  };
};
