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

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit";
import { useCurrentFile, usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useState } from "react";

import { me, peopleByIds, roomOnline, rooms } from "./chatApi";
import { explain } from "./explain";
import { currentLanguage, t, tf } from "./locales";
import { poll } from "./poll";
import { ROOM_CHAT_TAB } from "./RoomChatTab";
import styles from "./RoomChatWidget.module.css";
import { type TRoomChatState, onlineShown, personName, roomChatKey } from "./targets";

const REFRESH_MS = 30_000;

/** The chat's icon (as in the sidebar), in the colour of its parent. */
const ChatIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "none", color: "var(--accent-main)" }}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M3 1H13A3 3 0 0 1 16 4V9A3 3 0 0 1 13 12H7.6L3.7 15.1A1 1 0 0 1 2 14.3V12A3 3 0 0 1 0 9V4A3 3 0 0 1 3 1ZM3 3A1 1 0 0 0 2 4V9A1 1 0 0 0 3 10H4V12.2L6.9 10H13A1 1 0 0 0 14 9V4A1 1 0 0 0 13 3ZM5 5H11A.5.5 0 0 1 11.5 5.5V6A.5.5 0 0 1 11 6.5H5A.5.5 0 0 1 4.5 6V5.5A.5.5 0 0 1 5 5ZM5 7.5H8.5A.5.5 0 0 1 9 8V8.5A.5.5 0 0 1 8.5 9H5A.5.5 0 0 1 4.5 8.5V8A.5.5 0 0 1 5 7.5Z"
    />
  </svg>
);

/** The room's chat for the person, or null where they are not in it (yet). */
async function readState(roomId: string | number): Promise<TRoomChatState | null> {
  const key = roomChatKey(roomId);
  const room = (await rooms()).find((r) => r.key === key);
  if (!room) return null;
  const [online, self] = await Promise.all([roomOnline(room.id), me()]);
  const { ids, extra } = onlineShown(online, self.user_id);
  const people = await peopleByIds(ids);
  return { unread: room.unread, mentions: room.mentions ?? 0, names: ids.map((id) => personName(people, id)), extra };
}

/** A card on a room's info panel: unread messages in the room's chat and who of its members is there now, as in
 *  Digital Workspace (integrations/docspace-actions RoomChatWidget). */
export function RoomChatWidget() {
  const room = useCurrentFile();
  if (room?.id == null) return null;
  return <ChatCard key={room.id} id={room.id} />;
}

function ChatCard({ id }: { id: string | number }) {
  // undefined until the chat has answered once
  const [state, setState] = useState<TRoomChatState | null>();
  const [failure, setFailure] = useState("");
  const { openInfoPanel } = usePluginActions();
  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      try {
        const result = await readState(id);
        if (stopped) return;
        setState(result);
        setFailure("");
      } catch (e) {
        if (!stopped) setFailure(explain(e));
        throw e;
      }
    };
    const stop = poll(refresh, REFRESH_MS);
    return () => {
      stopped = true;
      stop();
    };
  }, [id]);

  const language = currentLanguage();
  const unread = state?.unread ?? 0;
  const { names, extra } = state ?? { names: [], extra: 0 };
  const who = names.length
    ? new Intl.ListFormat(language).format(names) + (extra > 0 ? ` +${new Intl.NumberFormat(language).format(extra)}` : "")
    : "";
  const line = failure
    ? failure
    : state === undefined
      ? t("loading")
      : who
        ? tf("roomChat.online", { names: who })
        : t("roomChat.nobody");

  // the card shows before the room's chat exists: its tab makes it (the chat creates a room's chat on first open)
  return (
    <section aria-label={t("roomChat.title")} className={styles.card} data-testid="chat-room-chat">
      <div className={styles.heading}>
        <ChatIcon />
        <strong>{t("roomChat.title")}</strong>
        {unread > 0 ? (
          <span className={styles.elapsed}>
            {tf("roomChat.unread", { n: new Intl.NumberFormat(language).format(unread) })}
            {(state?.mentions ?? 0) > 0 ? " @" : ""}
          </span>
        ) : null}
      </div>
      <div className={styles.people}>
        <span>{line}</span>
      </div>
      <Button
        primary={unread > 0}
        scale
        size={ButtonSize.normal}
        label={t("roomChat.open")}
        onClick={() => openInfoPanel(ROOM_CHAT_TAB)}
      />
    </section>
  );
}
