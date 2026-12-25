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
 * The team chat as the plugin asks it: the chat is a page of this portal (`/chat/` on its host), so the plugin trades
 * the person's portal session for a chat session (`POST /chat/v1/auth/docspace/session`, the portal's cookie) and
 * calls the chat's API with it. This is what Digital Workspace's actions helper (the chat's `/cws-actions/` page)
 * answers there, done here without a frame.
 */

export const CHAT = "/chat/";

/** The chat refused the person: they are not one of its people, or the portal has no chat. */
export const NOT_SIGNED_IN = "not-signed-in";

/** The chat knows the person but does not let them do this, for example write to that room. */
export const FORBIDDEN = "forbidden";

export type TRoom = {
  id: string;
  name: string;
  kind: "group" | "direct";
  key?: string | null;
  section?: string | null;
  read_only?: boolean;
  role?: string;
  peer_user_id?: string | null;
  unread: number;
  mentions?: number;
};

export type TPerson = { user_id: string; display_name: string; username: string; bot?: boolean; avatar?: string };

/** A room with unread messages and the one that stands for them: the newest that names the person, else the newest. */
export type TUnreadRoom = {
  room_id: string;
  room_name: string;
  room_key?: string;
  author?: TPerson;
  message: { body: string; created_at: string; files?: { name: string }[] };
};

type TSession = { token: string; expires_at: number };

let session: Promise<TSession> | null = null;

const signIn = async (): Promise<TSession> => {
  const response = await fetch(`${CHAT}v1/auth/docspace/session`, { method: "POST", credentials: "same-origin" });
  if (response.status === 401 || response.status === 403) throw new Error(NOT_SIGNED_IN);
  if (!response.ok) throw new Error(`chat ${response.status}`);
  return (await response.json()) as TSession;
};

/** The chat session, renewed a minute before it ends. */
const token = async (): Promise<string> => {
  const current = session && (await session.catch(() => null));
  if (!current || current.expires_at * 1000 - Date.now() < 60_000) {
    session = signIn();
    session.catch(() => {
      session = null;
    });
  }
  return (await session!).token;
};

const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const send = async () =>
    fetch(`${CHAT}${path.replace(/^\//, "")}`, {
      method,
      credentials: "same-origin",
      headers: {
        Authorization: `Bearer ${await token()}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let response = await send();
  if (response.status === 401) {
    session = null;
    response = await send();
  }
  if (response.status === 401) throw new Error(NOT_SIGNED_IN);
  if (response.status === 403) throw new Error(FORBIDDEN);
  if (!response.ok) throw new Error(`chat ${response.status}`);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
};

/** Every page of a listing that continues with `after=<id>`. */
const all = async <T>(path: string, key: (item: T) => string): Promise<T[]> => {
  const items: T[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await call<T[]>("GET", after ? `${path}?after=${encodeURIComponent(after)}` : path);
    items.push(...page);
    if (page.length < 100) return items;
    after = key(page[page.length - 1]);
  }
};

export const rooms = (): Promise<TRoom[]> => all<TRoom>("/v1/rooms", (room) => room.id);

/** The chat takes at most this many ids in one request. */
const PEOPLE_PAGE = 100;

/** These people, as far as the person sees them: a portal may have thousands, so nobody asks for all. */
export const peopleByIds = async (ids: Iterable<string>): Promise<Map<string, TPerson>> => {
  const wanted = [...new Set(ids)];
  const found = new Map<string, TPerson>();
  for (let start = 0; start < wanted.length; start += PEOPLE_PAGE) {
    const page = await call<TPerson[]>("GET", `/v1/people?ids=${wanted.slice(start, start + PEOPLE_PAGE).join(",")}`);
    for (const person of page) found.set(person.user_id, person);
  }
  return found;
};

export const me = (): Promise<TPerson> => call<TPerson>("GET", "/v1/me");

/** Which of the room's people, bots aside, have the chat open right now. */
export const roomOnline = async (roomId: string): Promise<string[]> =>
  (await call<{ online: string[] }>("GET", `/v1/rooms/${roomId}/people`)).online;

/** The conversations with unread messages, each with the message to show for it. */
export const unreadRooms = (): Promise<TUnreadRoom[]> => call("GET", "/v1/unread");

export const sendMessage = (roomId: string, body: string): Promise<unknown> =>
  call("POST", `/v1/rooms/${roomId}/messages`, { body });

/** Unread messages over every conversation of the person: the sidebar's count. */
export const unreadOf = (list: TRoom[]): number => list.reduce((sum, room) => sum + room.unread, 0);

/** Where a conversation opens in the portal: the chat's own page with the room in it. */
export const roomPage = (roomId: string): string => `/p/chat?room=${encodeURIComponent(roomId)}`;
