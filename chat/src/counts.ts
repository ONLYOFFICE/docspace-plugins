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

/**
 * The chat's unread count, shared by the bell (Notifier.tsx, which reads it) and the sidebar entry (index.ts, which
 * draws it), as Digital Workspace's counts are: a change is announced by the window event "cws-badges", which the
 * portal hands to the plugin's event listener because a plugin may redraw only its own entries.
 */

export const BADGES_EVENT = "cws-badges";

/** The chat changed and its count should be read again (pushed by the portal's module events, when it has them, and by
 *  the chat of a room, which tells no count of its own). */
export const REREAD_EVENT = "cws-reread";

let count = 0;

export const getCount = (): number => count;

const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

export const setCount = (n: number): void => {
  if (!isCount(n) || n === count) return;
  count = n;
  window.dispatchEvent(new Event(BADGES_EVENT));
};

/** The unread messages in the chats of the portal's rooms changed: the badges of Rooms and of the rooms in the
 *  list are drawn again. An event of its
 *  own, since the rooms can change while the total of unread messages stays the same. */
export const ROOMS_EVENT = "cws-chat-rooms";

/** Unread messages in the rooms' chats, by the ID of the portal's room; a room with none is not there. */
export type TRoomCounts = Record<string, number>;

let roomCounts: TRoomCounts = {};

export const getRoomCounts = (): TRoomCounts => roomCounts;

export const setRoomCounts = (next: TRoomCounts): void => {
  const ids = Object.keys(next);
  if (ids.length === Object.keys(roomCounts).length && ids.every((id) => next[id] === roomCounts[id])) return;
  roomCounts = next;
  window.dispatchEvent(new Event(ROOMS_EVENT));
};

/** The badge text: the count, capped as the portal caps its own. */
export const badgeText = (n: number): number | string => (n > 99 ? "99+" : n);

/** The chat open on the page tells its own count (`{cws: "count", app: "chat", count}` from a frame of this portal),
 *  so the badge follows what the person reads there without any request of its own. It tells the total alone: `onCount`
 *  is for what has to be read again with it. Returns the remover. */
export const listenOpenChat = (onCount: () => void): (() => void) => {
  const on = (e: MessageEvent) => {
    const d = e.data as { cws?: string; app?: string; count?: unknown } | null;
    if (e.origin !== window.location.origin || !d || d.cws !== "count" || d.app !== "chat") return;
    if (!isCount(d.count)) return;
    setCount(d.count);
    onCount();
  };
  window.addEventListener("message", on);
  return () => window.removeEventListener("message", on);
};
