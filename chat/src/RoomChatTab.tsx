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

import { useCurrentFile } from "@onlyoffice/docspace-plugin-sdk/react";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { CHAT } from "./chatApi";
import { REREAD_EVENT, getRoomCounts } from "./counts";
import { useFullScreenViewer } from "./fullScreen";
import { t } from "./locales";
import styles from "./RoomChatTab.module.css";
import { SELECTOR_LABELS, useSelectorBridge } from "./selectorBridge";
import { showsChatOf } from "./shownRoom";
import { roomChatKey } from "./targets";
import { portalScheme, tellTheme } from "./theme";
import { useThemeBridge } from "./themeBridge";

export const ROOM_CHAT_TAB = "chat-room-chat";

/** How far the panel's own padding keeps the tab from the panel's edges: the conversation is drawn edge to edge. */
const useEdgeToEdge = () => {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: 0, right: 0 });
  useLayoutEffect(() => {
    const parent = box.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const own = parent.getBoundingClientRect();
      // the first box wider than the tab is the panel's body; the panel itself is the outermost box that starts where
      // it does: the body keeps room for the panel's scroll bar, which the conversation does not need
      let body: HTMLElement | null = null;
      for (let wider = parent.parentElement; wider && !body; wider = wider.parentElement)
        if (wider.clientWidth > own.width + 1) body = wider;
      if (!body) return;
      const start = body.getBoundingClientRect().left + body.clientLeft;
      let panel = body;
      for (let up = body.parentElement; up; up = up.parentElement) {
        if (Math.abs(up.getBoundingClientRect().left - start) > 1) break;
        panel = up;
      }
      const end = Math.min(panel.getBoundingClientRect().right, document.documentElement.clientWidth);
      const next = { left: Math.max(0, Math.round(own.left - start)), right: Math.max(0, Math.round(end - own.right)) };
      setEdge((e) => (e.left === next.left && e.right === next.right ? e : next));
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(parent);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return { box, edge };
};

/** Less than this the conversation is of no use: the panel scrolls instead. */
const MIN_HEIGHT = 360;

/** What the panel scrolls its content in; null where the page itself does. The portal's scroll bar is known by its class:
 *  while everything fits, its style says that it does not scroll. */
const scrollerOf = (from: HTMLElement): HTMLElement | null => {
  const portals = from.closest<HTMLElement>(".ScrollbarsCustom-Scroller, .scroller");
  if (portals) return portals;
  for (let up = from.parentElement; up && up !== document.body; up = up.parentElement)
    if (/auto|scroll/.test(getComputedStyle(up).overflowY)) return up;
  return null;
};

/**
 * The height from the tab's own top to where the panel ends on the screen, so that the conversation's input is always
 * seen. Measured: what is above depends on the portal (its bar over the page, as the one that asks to activate the
 * e-mail) and on the room's title. `under` takes up the panel's own space below the tab, which would make it scroll.
 */
const useRestOfPanel = (box: RefObject<HTMLDivElement | null>, shown: boolean) => {
  const [rest, setRest] = useState<{ height: number; under: number } | null>(null);
  useLayoutEffect(() => {
    const own = box.current;
    if (!own || !shown) return;
    const scroller = scrollerOf(own);
    const measure = () => {
      const scrolled = scroller ? scroller.scrollTop : window.scrollY;
      const top = own.getBoundingClientRect().top + scrolled;
      const end = Math.min(scroller?.getBoundingClientRect().bottom ?? window.innerHeight, window.innerHeight);
      const free = Math.floor(end - top);
      const height = Math.max(MIN_HEIGHT, free);
      const over = scroller && free >= MIN_HEIGHT ? scroller.scrollHeight - scroller.clientHeight : 0;
      setRest((was) => {
        // the overflow counts only once the height is the right one
        if (was?.height !== height) return { height, under: was?.under ?? 0 };
        return over > 0 ? { height, under: was.under - over } : was;
      });
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(scroller ?? document.body);
    window.addEventListener("resize", measure);
    // the portal's bar may come and go, and the panel slide in, without a change of any size here
    const late = window.setInterval(measure, 500);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.clearInterval(late);
    };
  }, [box, shown]);
  return rest;
};

const REREAD_MS = 3000;

/** The conversation here tells no count. While the room has unread messages, the counts are read again every few
 *  seconds, so that the badge goes soon after the person has read it; and once more when they leave the tab. */
const useFreshCounts = (roomId: string | number | undefined) => {
  useEffect(() => {
    if (roomId === undefined) return;
    const reread = () => window.dispatchEvent(new Event(REREAD_EVENT));
    const timer = window.setInterval(() => {
      if (!document.hidden && getRoomCounts()[roomId]) reread();
    }, REREAD_MS);
    return () => {
      window.clearInterval(timer);
      reread();
    };
  }, [roomId]);
};

export function RoomChatTab() {
  const item = useCurrentFile();
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useCallback(() => frame.current, []);
  const { box, edge } = useEdgeToEdge();
  const rest = useRestOfPanel(box, Boolean(item?.id && item.isRoom));
  const shownId = item?.isRoom && item.id ? item.id : undefined;
  useFreshCounts(shownId);
  // for roomBridge.ts: this room's chat is on the screen
  useEffect(() => (shownId === undefined ? undefined : showsChatOf(shownId)), [shownId]);
  // the portal's own file selector for the conversation's attachments
  useSelectorBridge(current, SELECTOR_LABELS());
  // the person changes the portal's theme while the conversation is open
  useThemeBridge(current);
  // a picture opened in the conversation is shown over the whole portal
  useFullScreenViewer(current);
  // kept while the room is the same: another ?theme= in the address would load the conversation anew
  const address = useMemo(
    () =>
      shownId === undefined
        ? undefined
        : `${CHAT}?${new URLSearchParams({ key: roomChatKey(shownId), theme: portalScheme() }).toString()}`,
    [shownId],
  );
  if (!item?.id || !item.isRoom) return <div ref={box} />;
  return (
    <div
      ref={box}
      className={styles.box}
      style={{ marginLeft: -edge.left, marginRight: -edge.right, height: rest?.height, marginBottom: rest?.under }}
    >
      <iframe
        ref={frame}
        key={item.id}
        title={t("tab.chat")}
        src={address}
        onLoad={() => tellTheme(frame.current)}
        allow="clipboard-write"
        className={styles.frame}
      />
    </div>
  );
}
