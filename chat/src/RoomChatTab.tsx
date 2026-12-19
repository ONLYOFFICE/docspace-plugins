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
import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { CHAT } from "./chatApi";
import { useFullScreenViewer } from "./fullScreen";
import { t } from "./locales";
import styles from "./RoomChatTab.module.css";
import { SELECTOR_LABELS, useSelectorBridge } from "./selectorBridge";
import { roomChatKey } from "./targets";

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

export function RoomChatTab() {
  const item = useCurrentFile();
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useCallback(() => frame.current, []);
  const { box, edge } = useEdgeToEdge();
  // the portal's own file selector for the conversation's attachments
  useSelectorBridge(current, SELECTOR_LABELS());
  // a picture opened in the conversation is shown over the whole portal
  useFullScreenViewer(current);
  if (!item?.id || !item.isRoom) return <div ref={box} />;
  return (
    <div ref={box} style={{ marginLeft: -edge.left, marginRight: -edge.right }}>
      <iframe
        ref={frame}
        key={item.id}
        title={t("tab.chat")}
        src={`${CHAT}?${new URLSearchParams({ key: roomChatKey(item.id) }).toString()}`}
        allow="clipboard-write"
        className={styles.frame}
      />
    </div>
  );
}
