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

import { STORAGE, inStorage } from "./reason";

/**
 * The meetings of the portal's rooms and files, from the portal's gate (a route the portal's router sends to the
 * meeting service): the same address every time for the same room or file, under this portal's meetings. The gate
 * checks the person's own access to the room or file; only an address on the meeting service it names is taken.
 */

export type TRoomMeetingStatus = { startedAt: number | null; count: number; names: string[] };

/** The settings of a room's meeting, as the gate keeps them (OpenSpec change room-meeting-settings in the meetings'
 *  repository). */
export type TRoomMeetingSettings = {
  lobby: boolean;
  startAudioMuted: boolean;
  startVideoMuted: boolean;
  joinBeforeHost: boolean;
};

type TAnswer = {
  url?: string;
  meetingOrigin?: string;
  title?: string;
  name?: string;
  status?: TRoomMeetingStatus | null;
  settings?: TRoomMeetingSettings;
  mayEdit?: boolean;
  joinBeforeHostAvailable?: boolean;
  error?: string;
};

/**
 * `url` when it is a meeting on the meeting service the gate named, else undefined: an https service, or the portal's
 * own host, where its meetings live under `/meet/` (the portal's own scheme, http on a development stack).
 */
export const meetingUrl = (url: unknown, origin: unknown, own: string = window.location.origin): string | undefined =>
  typeof url === "string" &&
  typeof origin === "string" &&
  (/^https:\/\/[^/]+$/.test(origin) || origin === own) &&
  url.startsWith(`${origin}/`)
    ? url
    : undefined;

/**
 * The address with the meeting's name (the room's, or the document's outside any room), which the address does not
 * carry: the meeting app shows it before joining and its moderator names the meeting with it (config.subject).
 */
export const named = (url: string, name: unknown): string =>
  typeof name === "string" && name.trim() ? `${url}#config.subject=${encodeURIComponent(JSON.stringify(name.trim()))}` : url;

/**
 * The address with the document the meeting is opened from: the meeting app takes it out of the address, opens it on the
 * person's stage and shares it when they join (OpenSpec change portal-document in the meetings' repository). An older
 * meeting app passes it over.
 */
export const withDocument = (url: string, id: string | number, title: string): string =>
  `${url}${url.includes("#") ? "&" : "#"}document.id=${encodeURIComponent(id)}&document.title=${encodeURIComponent(JSON.stringify(title))}`;

const ask = async (query: Record<string, string>, signal?: AbortSignal): Promise<{ status: number; body: TAnswer }> => {
  const response = await fetch(`/gate/v1/meeting?${new URLSearchParams(query)}`, { credentials: "same-origin", signal });
  return { status: response.status, body: (await response.json().catch(() => ({}))) as TAnswer };
};

/** A room's meeting and who is in it now; null where the person may not see the room (no card then). */
export async function roomMeeting(roomId: string | number, signal?: AbortSignal) {
  if (inStorage(roomId)) return null;
  const { status, body } = await ask({ folder: String(roomId), status: "1" }, signal);
  if (status === 401 || status === 403 || status === 404) return null;
  if (status !== 200) throw new Error(body.error || `HTTP ${status}`);
  const url = meetingUrl(body.url, body.meetingOrigin);
  if (!url) throw new Error("Invalid meeting address");
  return {
    url: named(url, body.name),
    status: body.status ?? null,
    // An older gate answers without settings: the card then offers none.
    settings: body.settings ?? null,
    mayEdit: Boolean(body.settings && body.mayEdit),
    joinBeforeHostAvailable: Boolean(body.joinBeforeHostAvailable),
  };
}

/** Saves a room's meeting settings; the settings as the gate stored them. Only those who may edit the room may. */
export async function saveRoomMeetingSettings(
  roomId: string | number,
  settings: TRoomMeetingSettings,
): Promise<TRoomMeetingSettings> {
  const response = await fetch(`/gate/v1/meeting/settings?${new URLSearchParams({ folder: String(roomId) })}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
  const body = (await response.json().catch(() => ({}))) as { settings?: TRoomMeetingSettings; error?: string };
  if (!response.ok || !body.settings) throw new Error(body.error || `HTTP ${response.status}`);
  return body.settings;
}

/** The room a folder is or lies in, by the portal's own path to it; undefined outside the rooms, and where the person
 *  sees the folder but not its room. */
export async function roomOfFolder(folderId: string | number): Promise<{ id: string | number; title: string } | undefined> {
  const response = await fetch(`/api/2.0/files/folder/${encodeURIComponent(folderId)}/path`, { credentials: "same-origin" });
  if (!response.ok) return undefined;
  const { response: path } = (await response.json().catch(() => ({}))) as {
    response?: { id: string | number; title: string; roomType?: number | null }[];
  };
  const room = path?.find(({ roomType }) => roomType != null);
  return room && { id: room.id, title: room.title };
}

/** The meeting of a room, or of a folder outside the rooms, by its id. */
export async function folderMeeting(folderId: string | number): Promise<string> {
  if (inStorage(folderId)) throw new Error(STORAGE);
  const { status, body } = await ask({ folder: String(folderId) });
  const url = status === 200 ? meetingUrl(body.url, body.meetingOrigin) : undefined;
  if (!url) throw new Error(body.error || `HTTP ${status}`);
  return named(url, body.name);
}

/** A file's meeting, which opens with the file: its room's, or, outside any room, its own. */
export async function fileMeeting(fileId: string | number): Promise<{ url: string; title: string }> {
  if (inStorage(fileId)) throw new Error(STORAGE);
  const { status, body } = await ask({ file: String(fileId) });
  const url = status === 200 ? meetingUrl(body.url, body.meetingOrigin) : undefined;
  if (!url) throw new Error(body.error || `HTTP ${status}`);
  const title = body.title || "";
  return { url: withDocument(named(url, body.name), fileId, title), title };
}

/** What the gate answers when nobody is left untold; `unavailable`: there is no chat to tell anybody through. */
const TOLD = ["sent", "already started", "empty", "unavailable"];

/** Invites the room's other people to its meeting by the chat's bot; false where some could not be told. People who never
 *  opened the chat (`unknown`) are not a failure: the chat has nobody to write to. An older gate does not count them. */
export async function inviteRoomContacts(roomId: string | number): Promise<boolean> {
  const response = await fetch("/gate/v1/meeting/invite", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ room: roomId }),
    keepalive: true,
  });
  if (!response.ok) return false;
  const { invitations, recipients, delivered, unknown } = (await response.json().catch(() => ({}))) as {
    invitations?: string;
    recipients?: number;
    delivered?: number;
    unknown?: number;
  };
  if (invitations === "incomplete" && unknown) return (delivered ?? 0) + unknown === recipients;
  return TOLD.includes(invitations ?? "");
}
