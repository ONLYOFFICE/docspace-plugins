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
 * Whether the person is a guest of the portal. A guest has only the meetings of the rooms shared with them (the gate
 * asks DocSpace for each), so the meetings' own home page is not theirs. The SDK's current user does not say it.
 */

/** The room's picture as the portal gives it; `medium` is empty where the room has none and shows its initials. */
export type TRoomLogo = {
  original: string;
  large: string;
  medium: string;
  small: string;
  color?: string;
  cover?: { id: string; data: string };
};

export type TRoom = { id: number | string; title: string; logo?: TRoomLogo };

let known: boolean | undefined;
let asking: Promise<boolean> | undefined;

/** The answer once it is known: a page mounted again draws at once. */
export const guestKnown = (): boolean | undefined => known;

const get = async (path: string): Promise<unknown> => {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return ((await response.json()) as { response?: unknown }).response;
};

/** Asks DocSpace once. No answer reads as "not a guest" for this time only: the gate decides anyway. */
export const isGuest = (): Promise<boolean> => {
  asking ??= get("/api/2.0/people/@self")
    .then((self) => {
      known = (self as { isVisitor?: boolean } | undefined)?.isVisitor === true;
      return known;
    })
    .catch(() => {
      asking = undefined;
      return false;
    });
  return asking;
};

/** The rooms the person is in, as the portal lists them. */
export const myRooms = async (): Promise<TRoom[]> => {
  const list = (await get("/api/2.0/files/rooms?count=100")) as { folders?: TRoom[] } | undefined;
  return (list?.folders ?? []).map(({ id, title, logo }) => ({ id, title, logo }));
};
