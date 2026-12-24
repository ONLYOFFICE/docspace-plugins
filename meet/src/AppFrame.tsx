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

import { Button, ButtonSize, Text } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import styles from "./AppFrame.module.css";
import { HOME, borrowFrame } from "./frame";
import { GuestRooms } from "./GuestRooms";
import { guestKnown, isGuest } from "./guest";
import { t } from "./locales";
import { leaveMeeting, meetingHome, meetingInfo, openMeetingSettings, watchMeetingInfo } from "./meetingFrame";

/**
 * The meetings on their portal page, as Digital Workspace draws them (integrations/docspace-plugin AppFrame): a
 * slim bar (title + "open in a new tab") and the meeting app in a frame filling the rest of the window. The section body scrolls and has no fixed
 * height, so the frame measures its own top edge and takes what is left of the
 * viewport — otherwise the app would get a 150px default frame or a second scrollbar.
 *
 * The portal pads its section (20px at the sides, more below); an app reads best edge to
 * edge, so the page pulls itself out to the section's edges with negative margins, and
 * lifts its bar to the middle of the portal logo. Measured, not hard-coded: the padding
 * and the logo move with the layout (collapsed sidebar, other portal versions). A plugin
 * may not restyle the portal's own containers.
 */
/** Where the page sat last time (margins out to the section's edges, the bar level with the logo; the frame's height):
 *  the next app's page starts there instead of at 0 and moving after the first paint, which made the bar jump when
 *  switching apps. Kept for the tab, so a reload starts there too. */
const PLACE = "meet-frame-place";
type TPlace = { left: number; right: number; top: number; bottom: number; height: number };
const readPlace = (): TPlace => {
  try {
    const p = JSON.parse(sessionStorage.getItem(PLACE) || "null") as TPlace | null;
    if (p && [p.left, p.right, p.top, p.bottom, p.height].every((n) => typeof n === "number")) return p;
  } catch {
    // no storage: start at 0
  }
  return { left: 0, right: 0, top: 0, bottom: 0, height: 0 };
};
let place = readPlace();
const keepPlace = (next: Partial<TPlace>) => {
  place = { ...place, ...next };
  try {
    sessionStorage.setItem(PLACE, JSON.stringify(place));
  } catch {
    // kept in memory only
  }
};

/** How long after it is opened the page's place is checked before every paint, in milliseconds. */
const SETTLE_MS = 3000;

/** The width under which the bar is the compact one (AppFrame.module.css has the same). */
const NARROW = "(max-width: 600px)";

/** A window without matchMedia (an embedded runtime, a test) is a wide one. */
const media = (): MediaQueryList | null => (typeof window.matchMedia === "function" ? window.matchMedia(NARROW) : null);

/** A box with an arrow out of it: "open in a new tab", in the button's own colour. */
const NewTabIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path
      fill="currentColor"
      d="M9 1h6v6h-1.5V3.56L8.03 9.03 6.97 7.97l5.47-5.47H9V1zM2.5 3H7v1.5H2.5v9h9V9H13v4.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 1 13.5v-9A1.5 1.5 0 0 1 2.5 3z"
    />
  </svg>
);

/** A chain link: the meeting's "Copy link". */
const LinkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path
      fill="currentColor"
      d="M6.94 4.4 8.7 2.64a3.5 3.5 0 0 1 4.95 4.95L11.9 9.35l-1.06-1.06 1.76-1.76a2 2 0 0 0-2.83-2.83L8 5.46 6.94 4.4zM9.06 11.6 7.3 13.36a3.5 3.5 0 0 1-4.95-4.95L4.1 6.65l1.06 1.06L3.4 9.47a2 2 0 0 0 2.83 2.83L8 10.54l1.06 1.06zm-3.12-.6L4.88 9.94l5.06-5.06L11 5.94 5.94 11z"
    />
  </svg>
);

/** A gear: the meetings' settings, the icon of the home page's own gear (left out under this bar). */
const GearIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M15.75 12C15.75 14.0711 14.0711 15.75 12 15.75C9.92896 15.75 8.25003 14.0711 8.25003 12C8.25003 9.92893 9.92896 8.25 12 8.25C14.0711 8.25 15.75 9.92893 15.75 12ZM14.25 12C14.25 13.2426 13.2427 14.25 12 14.25C10.7574 14.25 9.75003 13.2426 9.75003 12C9.75003 10.7574 10.7574 9.75 12 9.75C13.2427 9.75 14.25 10.7574 14.25 12Z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M9.02643 3.44749C9.02643 2.37832 9.89315 1.5 10.9623 1.5H13.0377C14.1069 1.5 14.9736 2.37832 14.9736 3.44748C14.9736 4.92702 16.5781 5.86926 17.8566 5.12458C18.7767 4.58861 19.9573 4.90494 20.4862 5.82918L21.5414 7.67299C22.072 8.60019 21.7554 9.78179 20.8323 10.3195C19.5443 11.0697 19.5443 12.9303 20.8323 13.6805C21.7554 14.2182 22.072 15.3998 21.5414 16.327L20.4862 18.1708C19.9573 19.0951 18.7767 19.4114 17.8566 18.8754C16.5781 18.1308 14.9736 19.073 14.9736 20.5525C14.9736 21.6217 14.1069 22.5 13.0377 22.5H10.9623C9.89315 22.5 9.02643 21.6217 9.02643 20.5525C9.02643 19.073 7.42192 18.1307 6.14344 18.8754C5.22327 19.4114 4.04264 19.0951 3.51373 18.1708L2.45859 16.327C1.92798 15.3998 2.24458 14.2182 3.16769 13.6805C4.45563 12.9303 4.45563 11.0697 3.16769 10.3195C2.24458 9.7818 1.92798 8.60019 2.45859 7.67299L3.51373 5.8292C4.04264 4.90495 5.22327 4.58862 6.14344 5.12459C7.42192 5.86928 9.02643 4.92704 9.02643 3.44749ZM10.9623 3H13.0377C13.2668 3 13.4736 3.19507 13.4736 3.44748C13.4736 6.05746 16.31 7.76133 18.6115 6.42073C18.812 6.30398 19.0691 6.37289 19.1843 6.57421L20.2395 8.41802C20.3609 8.63009 20.2884 8.90035 20.0773 9.02333C17.796 10.3521 17.796 13.6479 20.0773 14.9767C20.2884 15.0997 20.3609 15.3699 20.2395 15.582L19.1843 17.4258C19.0691 17.6271 18.812 17.696 18.6115 17.5793C16.31 16.2387 13.4736 17.9425 13.4736 20.5525C13.4736 20.8049 13.2668 21 13.0377 21H10.9623C10.7332 21 10.5264 20.8049 10.5264 20.5525C10.5264 17.9425 7.69 16.2387 5.38846 17.5793C5.18802 17.696 4.93084 17.6271 4.81563 17.4258L3.76048 15.582C3.63912 15.3699 3.71153 15.0997 3.92267 14.9767C6.20397 13.6479 6.20397 10.3521 3.92267 9.02333C3.71153 8.90035 3.63912 8.63009 3.76048 8.41802L4.81563 6.57423C4.93084 6.3729 5.18802 6.30399 5.38846 6.42074C7.69001 7.76135 10.5264 6.05749 10.5264 3.44749C10.5264 3.19507 10.7332 3 10.9623 3Z"
    />
  </svg>
);

/** The portal's back arrow (a room's header): leaves the meeting. */
const BackIcon = () => (
  <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true">
    <path fill="currentColor" d="M7.53 2.47 8.6 3.53 4.38 7.75H16v1.5H4.38l4.22 4.22-1.07 1.06L1.47 8.5l6.06-6.03z" />
  </svg>
);

/** The time since `startedAt` as the meeting's own timer shows it (mm:ss, from an hour hh:mm:ss); ticks every second. */
const useElapsed = (startedAt?: number): string => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === undefined) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [startedAt]);
  if (startedAt === undefined) return "";
  const s = Math.max(0, Math.floor((now - startedAt) / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const ms = `${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  return h ? `${two(h)}:${ms}` : ms;
};

const MeetingsFrame = () => {
  const { navigate, showToast } = usePluginActions();
  // the meeting the person is in (the meetings app only): the bar takes the place of the meeting's own header
  const meeting = useSyncExternalStore(watchMeetingInfo, meetingInfo, meetingInfo);
  // the meetings' home page in the frame: its title is this bar's, and its settings are a button here
  const home = useSyncExternalStore(watchMeetingInfo, meetingHome, meetingHome);
  const elapsed = useElapsed(meeting?.startedAt);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const page = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>(place.height);
  const [edge, setEdge] = useState({ left: place.left, right: place.right, top: place.top, bottom: place.bottom });
  /** The margins the page has now, for the measurements between two renders. */
  const edgeNow = useRef(edge);
  const [loaded, setLoaded] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  const label = t("name");
  // a phone: the portal's header, this bar and the app's own header stack up, so the bar is slimmer and its button
  // only the icon (its name stays as the tooltip and for screen readers)
  const [narrow, setNarrow] = useState(() => media()?.matches ?? false);
  useLayoutEffect(() => {
    const query = media();
    if (!query) return;
    const follow = () => setNarrow(query.matches);
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  // the app's frame lives outside React (frame.ts): a page mounted again, as the portal does when the entry redraws,
  // gets the same frame back instead of loading the app anew. Layout effect: its cleanup runs while the page is still
  // in the document, so the frame can be moved out of it without reloading.
  useLayoutEffect(() => {
    if (!slot.current) return;
    const lent = borrowFrame(
      slot.current,
      styles.frame,
      label,
      () => setLoaded(true),
      () => navigateRef.current("/p/meet"),
    );
    if (lent.loaded) setLoaded(true);
    return lent.give;
  }, [label]);

  // a layout effect: the first measurement lands before the first paint, so the page shows in its place at once
  useLayoutEffect(() => {
    // The section scroller keeps some space below the page, so the full-height frame overflows it
    // slightly and the meeting focusing a field scrolls the whole portal
    // page. While the frame fits the window, any scroll of an ancestor is undone. A capture
    // listener on the document: the page may be mounted before it is attached under the scroller.
    let fits = true;
    const hold = (e: Event) => {
      const t = e.target;
      if (fits && t instanceof HTMLElement && t.scrollTop !== 0 && box.current && t.contains(box.current))
        t.scrollTop = 0;
    };
    document.addEventListener("scroll", hold, true);
    const fit = () => {
      const section = document.getElementById("section")?.getBoundingClientRect();
      const own = page.current?.getBoundingClientRect();
      // the section's padding and footer below the page (56px in 4.1) make its scroller taller than the window: a wheel
      // turn over the app, once the app itself can scroll no further, scrolls the portal by that much and `hold` takes it
      // back, so the app shook (bug 86287). The bottom margin takes up what the scroller can still scroll.
      const scroller = page.current?.closest(".section-scroll");
      // (only while the frame fits the window: a smaller window scrolls the page on purpose)
      const over = scroller && fits ? scroller.scrollHeight - scroller.clientHeight : 0;
      const barHeight = bar.current?.offsetHeight ?? 0;
      if (section && own && barHeight) {
        // the margins in effect now are part of where the page is: adjust them by what is still off
        const e = edgeNow.current;
        const next = {
          left: Math.round(Math.min(0, e.left - (own.left - section.left))),
          right: Math.round(Math.min(0, e.right - (section.right - own.right))),
          // the bar takes the place of the portal's own section header (as on Files): flush with the section's top
          top: Math.round(Math.min(0, e.top - (own.top - section.top))),
          bottom: Math.round(Math.min(0, e.bottom - over)),
        };
        if (next.left !== e.left || next.right !== e.right || next.top !== e.top || next.bottom !== e.bottom) {
          edgeNow.current = next;
          keepPlace(next);
          setEdge(next);
          // at once too: React would draw it a frame later, and the page would be seen jumping
          if (page.current)
            Object.assign(page.current.style, {
              marginLeft: `${next.left}px`,
              marginRight: `${next.right}px`,
              marginTop: `${next.top}px`,
              marginBottom: `${next.bottom}px`,
            });
        }
      }
      const top = box.current?.getBoundingClientRect().top ?? 0;
      const free = window.innerHeight - Math.max(0, top);
      fits = free >= 320;
      const h = Math.max(320, free);
      if (h !== place.height) keepPlace({ height: h });
      if (box.current) box.current.style.height = `${h}px`;
      setHeight(h);
    };
    fit();
    // The page may be mounted while the header of the section the person comes from (Files) still stands over it, and
    // the portal animates the page in: for the first seconds the place is checked before every paint, so nobody sees it
    // move; later changes are rare, and the interval finds them.
    const settled = performance.now() + SETTLE_MS;
    let frame = window.requestAnimationFrame(function settle() {
      fit();
      if (performance.now() < settled) frame = window.requestAnimationFrame(settle);
    });
    const late = window.setInterval(fit, 500);
    window.addEventListener("resize", fit);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(late);
      window.removeEventListener("resize", fit);
      document.removeEventListener("scroll", hold, true);
    };
  }, []);

  return (
    <div
      id="meet-page"
      ref={page}
      className={styles.page}
      style={{ marginLeft: edge.left, marginRight: edge.right, marginTop: edge.top, marginBottom: edge.bottom }}
    >
      <div ref={bar} className={styles.bar}>
        {meeting ? (
          // as the portal's header of a room: back to the list, the name, and here the meeting's timer
          <div className={styles.heading}>
            <button
              type="button"
              className={styles.back}
              title={t("meetingLeave")}
              aria-label={t("meetingLeave")}
              data-testid={`meet-leave`}
              onClick={leaveMeeting}
            >
              <BackIcon />
            </button>
            <span className={styles.divider} aria-hidden="true" />
            <h1 className={styles.title} title={meeting.name}>
              {meeting.name}
            </h1>
            {elapsed && <span className={styles.timer}>{elapsed}</span>}
          </div>
        ) : (
          // as the portal's own sections draw their header (Files: an h1, 18/24 bold; "AI Chat": a small accent button)
          <h1 className={styles.title}>{label}</h1>
        )}
        <div className={styles.actions}>
          {home && !meeting && (
            <Button
              size={ButtonSize.small}
              minWidth="auto"
              style={{ padding: "0 7px" }}
              label=""
              title={t("meetingSettings")}
              aria-label={t("meetingSettings")}
              icon={<GearIcon />}
              testId="meet-settings"
              onClick={openMeetingSettings}
            />
          )}
          {meeting?.link && (
            <Button
              size={ButtonSize.small}
              minWidth="auto"
              style={{ padding: "0 10px" }}
              label={narrow ? "" : t("meetingCopyLink")}
              title={t("meetingCopyLink")}
              aria-label={t("meetingCopyLink")}
              icon={<LinkIcon />}
              testId="meet-copy-link"
              onClick={() => {
                const link = meeting.link ?? "";
                void navigator.clipboard
                  .writeText(link)
                  .then(() => showToast({ type: ToastType.success, title: t("meetingLinkCopied") }))
                  .catch(() => window.prompt(t("meetingCopyLink"), link));
              }}
            />
          )}
          <Button
            size={ButtonSize.small}
            // in a meeting two equal buttons, as on the mockup; elsewhere the portal's accent one
            accent={!meeting}
            minWidth="auto"
            // as the portal's own "AI Chat" (its button narrows the kit's 28px side padding to 10px)
            style={{ padding: "0 10px" }}
            label={narrow ? "" : t("openInNewTab")}
            title={t("openInNewTab")}
            aria-label={t("openInNewTab")}
            icon={<NewTabIcon />}
            testId="meet-new-tab"
            onClick={() => window.open(HOME, "_blank", "noopener")}
          />
        </div>
      </div>
      <div ref={box} className={styles.frameBox} style={height ? { height } : undefined}>
        {!loaded && (
          <output className={styles.loading}>
            <span className={styles.spinner} aria-hidden="true" />
            <Text fontSize="13px" color="var(--text-secondary, #555f65)">
              {t("loading")}
            </Text>
          </output>
        )}
        <div ref={slot} className={styles.slot} />
      </div>
    </div>
  );
};

/** The meetings' home page is the portal's own people's; a guest gets the meetings of their rooms. */
const AppFrame = () => {
  const [guest, setGuest] = useState(guestKnown);
  useEffect(() => {
    if (guest !== undefined) return;
    let gone = false;
    void isGuest().then((answer) => !gone && setGuest(answer));
    return () => {
      gone = true;
    };
  }, [guest]);
  if (guest === undefined) return null;
  return guest ? <GuestRooms /> : <MeetingsFrame />;
};

export default AppFrame;
