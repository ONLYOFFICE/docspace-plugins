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

import { describe, expect, it } from "vitest";

import type { TPerson, TRoom } from "./chatApi";
import { chatText, roomStateOf, targetsOf } from "./targets";

const room = (over: Partial<TRoom>): TRoom =>
  ({ id: "r", name: "Room", role: "member", kind: "group", last_seq: 0, last_read_seq: 0, unread: 0, ...over }) as TRoom;

const people = new Map<string, TPerson>([
  ["ann", { user_id: "ann", display_name: "Ann", username: "ann" }],
  ["bot", { user_id: "bot", display_name: "Bot", username: "bot", bot: true }],
]);

describe("targetsOf", () => {
  it("offers conversations and rooms, not notices, bots nor rooms only owners write to", () => {
    const list = targetsOf(
      [
        room({ id: "1", name: "Zeta" }),
        room({ id: "2", kind: "direct", peer_user_id: "ann" }),
        room({ id: "3", kind: "direct", peer_user_id: "bot" }),
        room({ id: "4", section: "notifications" }),
        room({ id: "5", name: "News", read_only: true }),
        room({ id: "6", name: "Own", read_only: true, role: "owner" }),
      ],
      people,
    );
    expect(list.map((x) => x.label)).toEqual(["@Ann", "#Own", "#Zeta"]);
  });
});

describe("chatText", () => {
  it("puts the note above the file's link and keeps brackets out of the title", () => {
    expect(chatText(" see ", "a[1].docx", "https://p/x")).toBe("see\n📄 [a1.docx](https://p/x)");
    expect(chatText("", "b.docx", "https://p/y")).toBe("📄 [b.docx](https://p/y)");
  });
});

describe("roomStateOf", () => {
  it("counts people, not bots, and names who else is online", () => {
    const state = roomStateOf(room({ unread: 2 }), ["ann", "bot", "me"], new Set(["ann", "me", "bot"]), people, "me");
    expect(state).toEqual({ unread: 2, mentions: 0, members: 2, online: ["Ann"] });
  });
});
