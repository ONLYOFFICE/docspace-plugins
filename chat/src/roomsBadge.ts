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


import { Actions, type INotification } from "@onlyoffice/docspace-plugin-sdk";

import { type TUnreadRoom, type TRoom, roomPage, unreadRooms } from "./chatApi";
import type { TRoomCounts } from "./counts";
import { roomChatPath } from "./roomBridge";
import { portalRoomId } from "./targets";

/**
 * The lines behind the badge of the portal's Rooms: the rooms with unread messages in their chats, one line for each: the
 * message that names the person, else the newest. The entry of the chat itself counts the messages of every conversation.
 */

/** Unread messages in the chats of the portal's rooms, by room. */
export const roomCountsOf = (list: TRoom[]): TRoomCounts => {
  const counts: TRoomCounts = {};
  for (const room of list) {
    const id = portalRoomId(room.key);
    if (id && room.unread > 0) counts[id] = room.unread;
  }
  return counts;
};

/** The text of a message without the chat's Markdown: the portal shows it as it is written. */
export const plainText = (message: TUnreadRoom["message"]): string =>
  message.body
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, "$1")
    .replace(/^\s*(?:#{1,6}|>)\s+/gm, "")
    .replace(/```\w*\n|```|\*\*|~~|`/g, "")
    .replace(/\s+/g, " ")
    .trim() || (message.files ?? []).map((file) => file.name).join(", ");

export const toNotification = ({ room_id, room_name, room_key, author, message }: TUnreadRoom): INotification => {
  const name = author?.display_name || author?.username;
  const text = plainText(message);
  const portalRoom = portalRoomId(room_key);
  return {
    id: room_id,
    // the same line in the panel of that room in the list
    roomId: portalRoom,
    date: message.created_at,
    title: room_name,
    text: name ? `${name}: ${text}` : text,
    // without a photo the portal draws the initials of the title
    avatar: author?.avatar ?? "",
    // a message of a room is read in the room, in its Chat tab: the person stays with the room's files
    onClick: () => ({
      actions: [Actions.navigate],
      navigatePath: portalRoom ? roomChatPath(portalRoom) : roomPage(room_id),
    }),
  };
};

/** Read on every opening of the panel. A failure is left to the portal, which tells the person about it: an empty list
 *  would say there is nothing new. */
export const loadUnreadRooms = async (): Promise<{ notifications: INotification[] }> => ({
  notifications: (await unreadRooms()).filter((room) => portalRoomId(room.room_key)).map(toNotification),
});
