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

import { enterRoom, startRequest } from "./joinRoom";

// the portal's language and colours come from its page
vi.mock("./frame", () => ({ withPortalLook: (url: string) => url }));

afterEach(() => vi.unstubAllGlobals());

/** A portal whose room meeting has `count` people in it, and a browser that opens tabs or blocks them. */
const portal = (count: number, blocked = false) => {
  const asked: string[] = [];
  const origin = "https://meet.example";
  const tab = { opener: {}, location: { replace: vi.fn() }, close: vi.fn() };
  const open = vi.fn(() => (blocked ? null : tab));
  vi.stubGlobal("window", { open, location: { origin: "https://portal.example" } });
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    return Response.json({
      url: `${origin}/t/room-12`,
      meetingOrigin: origin,
      status: { startedAt: null, count, names: [] },
    });
  });
  return { asked, open, tab };
};

describe("enterRoom", () => {
  it("asks before it starts a meeting: no tab and no invitations until then", async () => {
    const { asked, open } = portal(0);
    expect(await enterRoom(12)).toEqual({ ask: true });
    expect(startRequest).toEqual({
      roomId: 12,
      url: "https://meet.example/t/room-12",
      active: false,
    });
    expect(open).not.toHaveBeenCalled();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("/gate/v1/meeting?");
  });

  it("opens a meeting with people in it at once, without invitations", async () => {
    const { asked, tab } = portal(2);
    expect(await enterRoom(12)).toEqual({});
    expect(tab.location.replace).toHaveBeenCalledOnce();
    expect(asked).toHaveLength(1);
  });

  it("offers to join where the browser blocked the tab", async () => {
    portal(2, true);
    expect(await enterRoom(12)).toEqual({ ask: true });
    expect(startRequest.active).toBe(true);
  });

  it("tells why a room has no meeting", async () => {
    portal(0);
    expect((await enterRoom("sbox-1-|abc")).problem).toContain("connected storage");
  });
});
