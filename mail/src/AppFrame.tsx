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
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import styles from "./AppFrame.module.css";
import { APPS, type TApp, appAddress } from "./apps";
import { t } from "./locales";
import { THEME_EVENT, tellTheme } from "./theme";

/**
 * Mail or the calendar on its portal page, drawn as the page of the plugin `chat` is (its AppFrame, which came from
 * Digital Workspace's integrations/docspace-plugin): a slim bar (title + "open in a new tab") and the app in a frame
 * filling the rest of the window. The section body scrolls and has no fixed height, so the frame measures its own top
 * edge and takes what is left of the viewport.
 *
 * The portal pads its section; the app reads best edge to edge, so the page pulls itself out to the section's edges
 * with negative margins, measured rather than hard-coded (the padding moves with the layout). A plugin may not
 * restyle the portal's own containers.
 */
/** Where the page sat last time: the next mount starts there instead of moving after the first paint. Kept for the
 *  tab, so a reload starts there too. */
const PLACE = "mail-frame-place";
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

const AppFrame = ({ app }: { app: TApp }) => {
  const page = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>(place.height);
  const [edge, setEdge] = useState({ left: place.left, right: place.right, top: place.top, bottom: place.bottom });
  /** The margins the page has now, for the measurements between two renders. */
  const edgeNow = useRef(edge);
  const [loaded, setLoaded] = useState(false);
  const label = t(APPS[app].name);
  // the address as it was when the page opened: a later change of the theme is told, not loaded
  const [address] = useState(() => appAddress(app));
  const [narrow, setNarrow] = useState(() => media()?.matches ?? false);
  useLayoutEffect(() => {
    const query = media();
    if (!query) return;
    const follow = () => setNarrow(query.matches);
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  // the person changes the portal's theme while the app is open
  useEffect(() => {
    const tell = () => tellTheme(frame.current);
    window.addEventListener(THEME_EVENT, tell);
    return () => window.removeEventListener(THEME_EVENT, tell);
  }, []);

  // a layout effect: the first measurement lands before the first paint, so the page shows in its place at once
  useLayoutEffect(() => {
    // While the frame fits the window, a scroll of an ancestor (the app focusing a field) is undone. A capture
    // listener on the document: the page may be mounted before it is attached under the scroller.
    let fits = true;
    const hold = (e: Event) => {
      const target = e.target;
      if (fits && target instanceof HTMLElement && target.scrollTop !== 0 && box.current && target.contains(box.current))
        target.scrollTop = 0;
    };
    document.addEventListener("scroll", hold, true);
    const fit = () => {
      const section = document.getElementById("section")?.getBoundingClientRect();
      const own = page.current?.getBoundingClientRect();
      // the section's padding and footer below the page make its scroller taller than the window: the bottom margin
      // takes up what the scroller can still scroll (only while the frame fits the window)
      const scroller = page.current?.closest(".section-scroll");
      const over = scroller && fits ? scroller.scrollHeight - scroller.clientHeight : 0;
      const barHeight = bar.current?.offsetHeight ?? 0;
      if (section && own && barHeight) {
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
      id={`${APPS[app].key}-page`}
      ref={page}
      className={styles.page}
      style={{ marginLeft: edge.left, marginRight: edge.right, marginTop: edge.top, marginBottom: edge.bottom }}
    >
      <div ref={bar} className={styles.bar}>
        {/* as the portal's own sections draw their header (Files: an h1, 18/24 bold; "AI Chat": a small accent button) */}
        <h1 className={styles.title}>{label}</h1>
        <div className={styles.actions}>
          <Button
            size={ButtonSize.small}
            accent
            minWidth="auto"
            style={{ padding: "0 10px" }}
            label={narrow ? "" : t("openInNewTab")}
            title={t("openInNewTab")}
            aria-label={t("openInNewTab")}
            icon={<NewTabIcon />}
            testId={`${APPS[app].key}-new-tab`}
            onClick={() => window.open(appAddress(app), "_blank", "noopener")}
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
        <iframe
          ref={frame}
          id={`${APPS[app].key}-frame`}
          className={styles.frame}
          title={label}
          src={address}
          allow="clipboard-write"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => {
            setLoaded(true);
            // a page the app loaded again by itself may have an older ?theme=
            tellTheme(frame.current);
          }}
        />
      </div>
    </div>
  );
};

/** The pages of the sidebar entries: the portal draws a page's component with no properties. */
export const MailPage = () => <AppFrame app="mail" />;
export const CalendarPage = () => <AppFrame app="calendar" />;
