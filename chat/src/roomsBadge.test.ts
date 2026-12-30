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


import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./RoomChatTab", () => ({ ROOM_CHAT_TAB: "tab" }));

import type { TUnreadRoom, TRoom } from "./chatApi";
import { loadUnreadRooms, plainText, toNotification, roomCountsOf } from "./roomsBadge";

const room = (over: Partial<TRoom>): TRoom => ({ id: "r", name: "Room", kind: "group", unread: 1, ...over });

const waiting = (over: Partial<TUnreadRoom>): TUnreadRoom => ({
  room_id: "r",
  room_name: "Room",
  room_key: "room:7",
  author: { user_id: "ann", display_name: "Ann", username: "ann", avatar: "/photo.png" },
  message: { body: "hi", created_at: "2026-12-22T10:00:00Z" },
  ...over,
});

const text = (body: string, files?: { name: string }[]) => plainText({ body, files, created_at: "" });

describe("roomCountsOf", () => {
  it("counts the chats of the portal's rooms by the room", () => {
    const list = [
      room({ key: "room:1", unread: 3 }),
      room({ key: "room:2", unread: 0 }),
      room({ key: null }),
      room({ key: "project:4" }),
    ];
    expect(roomCountsOf(list)).toEqual({ 1: 3 });
  });
});

describe("plainText", () => {
  it("drops the Markdown and keeps names with underscores", () => {
    expect(text("# Plan\n> **see** [a.docx](https://p/x) `my_file_1` ~~no~~\n@ann")).toBe(
      "Plan see a.docx my_file_1 no @ann",
    );
  });

  it("names the files of a message without text", () => {
    expect(text("", [{ name: "a.png" }, { name: "b.png" }])).toBe("a.png, b.png");
  });
});

describe("toNotification", () => {
  it("shows the room, who wrote and what, and opens the room with its Chat tab", () => {
    vi.useFakeTimers();
    const heard: string[] = [];
    vi.stubGlobal("window", {
      location: { pathname: "/rooms/shared" },
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
      clearInterval: (id: number) => clearInterval(id),
      dispatchEvent: (event: Event) => heard.push(event.type),
    });
    const line = toNotification(waiting({ room_id: "a b" }));
    expect(line).toMatchObject({ id: "a b", roomId: "7", title: "Room", text: "Ann: hi", avatar: "/photo.png" });
    expect(line.onClick?.()).toMatchObject({ actions: ["navigate"], navigatePath: "/rooms/shared/7/filter?folder=7" });
    // the tab is asked for once the room's page is there
    vi.advanceTimersByTime(1000);
    expect(heard).toEqual([]);
    window.location.pathname = "/rooms/shared/7/filter";
    vi.advanceTimersByTime(400);
    expect(heard[0]).toBe("cws-chat-room-tab");
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("opens the chat's page for a conversation of no room", () => {
    const line = toNotification(waiting({ room_id: "a b", room_key: undefined }));
    expect(line.onClick?.()).toMatchObject({ navigatePath: "/p/chat?room=a%20b" });
  });

  it("shows the text alone when the author is not to be seen", () => {
    expect(toNotification(waiting({ author: undefined }))).toMatchObject({ text: "hi", avatar: "" });
  });
});

describe("loadUnreadRooms", () => {
  afterEach(() => vi.unstubAllGlobals());

  const serve = (answer: Response) =>
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/session") ? Response.json({ token: "t", expires_at: Date.now() / 1000 + 3600 }) : answer,
    );

  it("lists the portal's rooms and leaves the other conversations out", async () => {
    serve(Response.json([waiting({ room_id: "1" }), waiting({ room_id: "2", room_key: undefined })]));
    expect((await loadUnreadRooms()).notifications.map((x) => x.id)).toEqual(["1"]);
  });

  it("lets a failure through", async () => {
    serve(new Response(null, { status: 500 }));
    await expect(loadUnreadRooms()).rejects.toThrow("chat 500");
  });
});
