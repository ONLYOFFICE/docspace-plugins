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

import { CHAT } from "./chatApi";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect } from "react";

import { ROOM_CHAT_TAB } from "./RoomChatTab";
import { chatTabRoom } from "./shownRoom";

/**
 * "Open room" in the chat's own menu. The chat in the page's frame asks for it by postMessage
 * (`{cws: "room", id}` with the id of a room of the portal) and is answered with the same message: a chat that gets no
 * answer opens the room by itself, by loading the portal anew.
 *
 * The room is opened with its Chat tab. The portal's info panel hears "open" only on the page of files and rooms, which
 * comes up some time after the navigation, so the panel is asked until the tab is there.
 */

const EVERY = 200;
const GIVE_UP = 15_000;

/** On a phone the panel covers the whole room, and the person asked to see the room. */
const PHONE = "(max-width: 600px)";

type TActions = { navigate: (path: string) => void; openInfoPanel: (tab: string) => void };

let asking = 0;

export const openRoomWithChat = (id: string, { navigate, openInfoPanel }: TActions, forChat = false): void => {
  window.clearInterval(asking);
  const page = `/rooms/shared/${id}`;
  navigate(`${page}/filter?folder=${id}`);
  // `forChat`: the person asked for the chat itself, a message of it, and gets it on a phone too
  if (!forChat && window.matchMedia?.(PHONE).matches) return;
  const until = Date.now() + GIVE_UP;
  let there = false;
  asking = window.setInterval(() => {
    const now = window.location.pathname;
    const on = now === page || now.startsWith(`${page}/`);
    // done, too late, or the person went on to another page
    if (chatTabRoom() === id || Date.now() > until || (there && !on)) {
      window.clearInterval(asking);
      return;
    }
    there = on;
    if (on) openInfoPanel(ROOM_CHAT_TAB);
  }, EVERY);
};

/** The portal opens the Chat tab of the room on the screen when it hears this (index.ts). */
export const CHAT_TAB_EVENT = "cws-chat-room-tab";

/**
 * A room opened with its Chat tab from a callback that answers the portal with a message, where the actions of a
 * component are not at hand: → the path to navigate to; the tab is asked for with CHAT_TAB_EVENT.
 */
export const roomChatPath = (id: string): string => {
  let path = "";
  openRoomWithChat(
    id,
    {
      navigate: (to) => {
        path = to;
      },
      openInfoPanel: () => window.dispatchEvent(new Event(CHAT_TAB_EVENT)),
    },
    true,
  );
  return path;
};

/** Opens the rooms the chat in `frame()` asks for while the calling component is mounted. */
export const useRoomBridge = (frame: () => HTMLIFrameElement | null): void => {
  const { navigate, openInfoPanel } = usePluginActions();
  useEffect(() => {
    const listener = (e: MessageEvent) => {
      const d = e.data as { cws?: unknown; id?: unknown } | null;
      const target = frame()?.contentWindow;
      if (e.origin !== window.location.origin || !target || e.source !== target || d?.cws !== "room") return;
      if (typeof d.id !== "string" || !/^[1-9]\d*$/.test(d.id)) return;
      target.postMessage({ cws: "room", id: d.id }, window.location.origin);
      openRoomWithChat(d.id, { navigate, openInfoPanel });
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [frame, navigate, openInfoPanel]);
};
