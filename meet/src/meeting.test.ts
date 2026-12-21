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

import { meetingUrl, named } from "./meeting";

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

describe("named", () => {
  it("gives the meeting's name with its address", () => {
    expect(named("https://meet.example/t/file-1", "Отчёт.docx")).toBe(`https://meet.example/t/file-1#config.subject=${encodeURIComponent('"Отчёт.docx"')}`);
  });

  it("leaves the address alone without a name", () => {
    expect(named("https://meet.example/t/room-1", undefined)).toBe("https://meet.example/t/room-1");
    expect(named("https://meet.example/t/room-1", " ")).toBe("https://meet.example/t/room-1");
  });
});
