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

import type { TPerson, TRoom } from "./chatApi";

/**
 * What the portal shows of the chat, worked out from the person's rooms: the same rules as the chat's own actions page
 * (`rust/web/src/actions/targets.ts` of ONLYOFFICE Chat), so a file goes to the same places from DocSpace as in
 * Digital Workspace.
 */

export type TTarget = { id: string; label: string; kind: "direct" | "group" };

export const personName = (people: Map<string, TPerson>, userId: string): string => {
  const person = people.get(userId);
  return person?.display_name || person?.username || "Former member";
};

const title = (room: TRoom, people: Map<string, TPerson>): string =>
  room.kind === "direct" && room.peer_user_id ? personName(people, room.peer_user_id) : room.name;

const isBotPeer = (room: TRoom, people: Map<string, TPerson>) =>
  room.kind === "direct" && Boolean(room.peer_user_id && people.get(room.peer_user_id)?.bot);

/** How the workspace names a conversation: `@person` or `#room`. */
export const label = (room: TRoom, people: Map<string, TPerson>): string =>
  `${room.kind === "direct" ? "@" : "#"}${title(room, people)}`;

/** Where the person may send a file: their conversations and rooms, not the notices nor rooms only owners write to. */
export const targetsOf = (rooms: TRoom[], people: Map<string, TPerson>): TTarget[] =>
  rooms
    .filter(
      (room) =>
        room.section !== "notifications" && !isBotPeer(room, people) && (!room.read_only || room.role === "owner"),
    )
    .map((room) => ({ id: room.id, label: label(room, people), kind: room.kind === "direct" ? ("direct" as const) : ("group" as const) }))
    .sort((a, b) => a.label.slice(1).localeCompare(b.label.slice(1)));

/** The message that carries a file: the person's note, then the file as a link the chat shows as a file. */
export const chatText = (message: string, fileTitle: string, link: string): string =>
  `${message.trim() ? `${message.trim()}\n` : ""}📄 [${fileTitle.replace(/[[\]]/g, "")}](${link})`;

/** A room's chat for the person: what is unread there and which of its other people have the chat open. */
export type TRoomChatState = { unread: number; mentions: number; members: number; online: string[] };

export const roomStateOf = (
  room: TRoom | undefined,
  memberIds: string[],
  online: ReadonlySet<string>,
  people: Map<string, TPerson>,
  meId: string,
): TRoomChatState | null => {
  if (!room) return null;
  const humans = memberIds.filter((id) => !people.get(id)?.bot);
  return {
    unread: room.unread,
    mentions: room.mentions ?? 0,
    members: humans.length,
    online: humans.filter((id) => id !== meId && online.has(id)).map((id) => personName(people, id)),
  };
};

/** The chat of a DocSpace room alone, as the chat keeps it for the room's members (key room:<id>). */
export const roomChatKey = (roomId: number | string): string => `room:${roomId}`;

/** The portal's room a chat belongs to; undefined for a conversation of no room. */
export const portalRoomId = (key: string | null | undefined): string | undefined =>
  key?.startsWith(roomChatKey("")) ? key.slice(roomChatKey("").length) : undefined;

/** At most this many names are spelled out; the rest is a count. */
const NAMES_SHOWN = 3;

export const onlineNames = (online: string[]): { names: string[]; extra: number } => ({
  names: online.slice(0, NAMES_SHOWN),
  extra: Math.max(0, online.length - NAMES_SHOWN),
});
