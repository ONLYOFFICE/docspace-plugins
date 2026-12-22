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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const answer = (response: unknown, status = 200) => new Response(JSON.stringify({ response }), { status });

describe("isGuest", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("asks once and remembers a guest", async () => {
    const fetch = vi.fn(async () => answer({ isVisitor: true }));
    vi.stubGlobal("fetch", fetch);
    const { guestKnown, isGuest } = await import("./guest");
    expect(guestKnown()).toBeUndefined();
    expect(await Promise.all([isGuest(), isGuest()])).toEqual([true, true]);
    expect(guestKnown()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("takes a user for no guest", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => answer({ isVisitor: false })));
    const { isGuest } = await import("./guest");
    expect(await isGuest()).toBe(false);
  });

  it("asks again after a failure", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(null, 500)).mockResolvedValueOnce(answer({ isVisitor: true }));
    vi.stubGlobal("fetch", fetch);
    const { guestKnown, isGuest } = await import("./guest");
    expect(await isGuest()).toBe(false);
    expect(guestKnown()).toBeUndefined();
    expect(await isGuest()).toBe(true);
  });
});

describe("myRooms", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives the rooms' ids and names", async () => {
    const logo = { original: "", large: "", medium: "", small: "", color: "6191F2" };
    vi.stubGlobal("fetch", vi.fn(async () => answer({ folders: [{ id: 7, title: "Room 1", logo, access: 2 }] })));
    const { myRooms } = await import("./guest");
    expect(await myRooms()).toEqual([{ id: 7, title: "Room 1", logo }]);
  });
});
