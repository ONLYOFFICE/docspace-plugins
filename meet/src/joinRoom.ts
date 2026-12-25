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

import { withPortalLook } from "./frame";
import { t } from "./locales";
import { inviteRoomContacts, roomMeeting } from "./meeting";
import { BLOCKED, STORAGE, inStorage, reasonText } from "./reason";

/**
 * Opens a room's meeting in a new tab and, where nobody is in it, invites the room's people as the room's card does.
 * Call it within the click: the tab is opened at once, so no pop-up blocker stops it. The text to show the person when
 * something went wrong, else undefined.
 */
export async function joinRoom(id: string | number): Promise<string | undefined> {
  const tab = window.open("about:blank", "_blank");
  try {
    if (!tab) throw new Error(BLOCKED);
    if (inStorage(id)) throw new Error(STORAGE);
    const meeting = await roomMeeting(id);
    if (!meeting) throw new Error("access_denied");
    tab.opener = null;
    tab.location.replace(withPortalLook(meeting.url));
    const told = Boolean(meeting.status?.count) || (await inviteRoomContacts(id).catch(() => false));
    return told ? undefined : t("meeting.inviteIncomplete");
  } catch (e) {
    tab?.close();
    return `${t("meeting.failed")}${reasonText(e)}`;
  }
}

/** Opens a meeting in a new tab; false where the browser blocked the tab. */
export function openMeeting(url: string): boolean {
  const address = withPortalLook(url);
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  tab.opener = null;
  tab.location.replace(address);
  return true;
}

/** The room whose meeting the dialog asks about: set right before it is opened (a dialog gets no current file). */
export const startRequest: { roomId: string | number; url: string; active: boolean } = { roomId: 0, url: "", active: false };

/**
 * "Room meeting" in a room's menu: a meeting with people in it opens at once. One nobody is in is asked about first
 * (`ask`), as starting it invites the whole room; so is one whose tab the browser blocked, as the answer of the gate
 * came too long after the click.
 */
export async function enterRoom(id: string | number): Promise<{ ask?: boolean; problem?: string }> {
  try {
    if (inStorage(id)) throw new Error(STORAGE);
    const meeting = await roomMeeting(id);
    if (!meeting) throw new Error("access_denied");
    const active = Boolean(meeting.status?.count);
    if (active && openMeeting(meeting.url)) return {};
    Object.assign(startRequest, { roomId: id, url: meeting.url, active });
    return { ask: true };
  } catch (e) {
    return { problem: `${t("meeting.failed")}${reasonText(e)}` };
  }
}
