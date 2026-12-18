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
import { useCallback, useRef } from "react";

import { CHAT } from "./chatApi";
import { t } from "./locales";
import { SELECTOR_LABELS, useSelectorBridge } from "./selectorBridge";
import { roomChatKey } from "./targets";

/** The "Chat" tab of a room's info panel (index.ts); the room's chat card opens it. */
export const ROOM_CHAT_TAB = "chat-room-chat";

/** "Chat" tab of a room's info panel: the room's own conversation with its members, as in Digital Workspace. */
export function RoomChatTab() {
  const item = useCurrentFile();
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useCallback(() => frame.current, []);
  // the portal's own file selector for the conversation's attachments
  useSelectorBridge(current, SELECTOR_LABELS());
  if (!item?.id || !item.isRoom) return null;
  return (
    <iframe
      ref={frame}
      key={item.id}
      title={t("tab.chat")}
      src={`${CHAT}?${new URLSearchParams({ key: roomChatKey(item.id) }).toString()}`}
      allow="clipboard-write"
      style={{
        display: "block",
        width: "100%",
        // the tab has no height of its own: the conversation takes what the panel shows below the room's title
        height: "calc(100vh - 190px)",
        minHeight: 360,
        border: 0,
        borderRadius: 6,
        background: "var(--background-color, transparent)",
      }}
    />
  );
}
