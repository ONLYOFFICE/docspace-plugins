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

import { fileMeeting, folderMeeting, inviteRoomContacts, meetingUrl, named, roomMeeting, roomOfFolder, withDocument } from "./meeting";
import { reasonText } from "./reason";

afterEach(() => vi.unstubAllGlobals());

describe("meetingUrl", () => {
  it("takes a meeting on the service the gate named", () => {
    const own = "https://portal.example";
    expect(meetingUrl("https://meet.example/t/room-1", "https://meet.example", own)).toBe("https://meet.example/t/room-1");
    expect(meetingUrl("https://localhost:9543/t/room-1", "https://localhost:9543", own)).toBe("https://localhost:9543/t/room-1");
  });

  it("takes a meeting on the portal's own host, whatever its scheme", () => {
    const own = "http://aaa.docspace.localhost:8092";
    expect(meetingUrl(`${own}/meet/room-1`, own, own)).toBe(`${own}/meet/room-1`);
    expect(meetingUrl(`${own}/meet/room-1`, own, "http://bbb.docspace.localhost:8092")).toBeUndefined();
  });

  it("refuses another host, a plain http service and a missing origin", () => {
    const own = "https://portal.example";
    expect(meetingUrl("https://evil.example/x", "https://meet.example", own)).toBeUndefined();
    expect(meetingUrl("https://meet.example.evil/x", "https://meet.example", own)).toBeUndefined();
    expect(meetingUrl("http://meet.example/x", "http://meet.example", own)).toBeUndefined();
    expect(meetingUrl("https://meet.example/x", undefined, own)).toBeUndefined();
  });
});

describe("withDocument", () => {
  const title = encodeURIComponent('"План & \\"смета\\".docx"');

  it("names the file after the meeting's own parameters", () => {
    const url = named("https://meet.example/t/room-1", "Sales");
    expect(withDocument(url, 12, 'План & "смета".docx')).toBe(`${url}&document.id=12&document.title=${title}`);
  });

  it("starts the fragment where the meeting has no name", () => {
    expect(withDocument("https://meet.example/t/room-1", 12, 'План & "смета".docx')).toBe(
      `https://meet.example/t/room-1#document.id=12&document.title=${title}`,
    );
  });
});

describe("fileMeeting", () => {
  it("opens the room's meeting with the file", async () => {
    const meetingOrigin = "https://meet.example";
    const url = `${meetingOrigin}/t/room-1`;
    vi.stubGlobal("fetch", async () => Response.json({ url, meetingOrigin, name: "Sales", title: "Plan.docx" }));
    vi.stubGlobal("window", { location: { origin: "https://portal.example" } });
    expect(await fileMeeting(12)).toEqual({ url: withDocument(named(url, "Sales"), 12, "Plan.docx"), title: "Plan.docx" });
  });
});

describe("named", () => {
  it("gives the meeting's name with its address", () => {
    expect(named("https://meet.example/t/file-1", "Отчёт.docx")).toBe(`https://meet.example/t/file-1#config.subject=${encodeURIComponent('"Отчёт.docx"')}`);
  });

  it("leaves the address alone without a name", () => {
    expect(named("https://meet.example/t/room-1", undefined)).toBe("https://meet.example/t/room-1");
    expect(named("https://meet.example/t/room-1", " ")).toBe("https://meet.example/t/room-1");
  });
});

describe("roomOfFolder", () => {
  const path = (list: unknown) => vi.stubGlobal("fetch", async () => Response.json({ response: list }));

  it("finds the room of a folder in it, and the room itself", async () => {
    path([{ id: 2, title: "Rooms" }, { id: 12, title: "Contracts", roomType: 5 }, { id: 40, title: "2026" }]);
    expect(await roomOfFolder(40)).toEqual({ id: 12, title: "Contracts" });
  });

  it("finds none outside the rooms and where the portal refuses", async () => {
    path([{ id: 3, title: "My documents" }, { id: 41, title: "Drafts" }]);
    expect(await roomOfFolder(41)).toBeUndefined();
    vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
    expect(await roomOfFolder(41)).toBeUndefined();
  });
});

describe("inviteRoomContacts", () => {
  const answer = (invitations: string, numbers = {}) =>
    vi.stubGlobal("fetch", async () => Response.json({ invitations, ...numbers }));

  it("is no failure without a chat to invite through", async () => {
    for (const result of ["sent", "already started", "empty", "unavailable"]) {
      answer(result);
      expect(await inviteRoomContacts(12)).toBe(true);
    }
  });

  it("is one where some were not told", async () => {
    answer("incomplete");
    expect(await inviteRoomContacts(12)).toBe(false);
    answer("incomplete", { recipients: 4, delivered: 2, unknown: 1 });
    expect(await inviteRoomContacts(12)).toBe(false);
  });

  it("is no failure where the rest never opened the chat", async () => {
    answer("incomplete", { recipients: 4, delivered: 3, unknown: 1 });
    expect(await inviteRoomContacts(12)).toBe(true);
    answer("incomplete", { recipients: 2, delivered: 0, unknown: 2 });
    expect(await inviteRoomContacts(12)).toBe(true);
  });
});

describe("a connected storage", () => {
  it("is not asked about: its rooms have no card, its folders a clear message", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    expect(await roomMeeting("sbox-1-|abc")).toBeNull();
    const error = await folderMeeting("sbox-1-|abc").catch((e: unknown) => e);
    expect(reasonText(error)).toBe("files and rooms in a connected storage are not supported");
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("reasonText", () => {
  it("shows no codes", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(reasonText(new Error("not_found"))).toBe("you have no access");
    expect(reasonText(new Error("HTTP 404"))).toBe("you have no access");
    expect(reasonText(new Error("upstream_failed"))).toBe("the meeting service does not answer, try again later");
  });
});
