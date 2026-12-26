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

import { afterEach, beforeEach, expect, it, vi } from "vitest";

const rooms = vi.fn(async () => [{ id: "a", key: "room:1", unread: 3 }]);
vi.mock("./chatApi", () => ({
  rooms: () => rooms(),
  unreadOf: (list: { unread: number }[]) => list.reduce((sum, room) => sum + room.unread, 0),
}));

const playSound = vi.fn();
vi.mock("./sound", () => ({ playSound: () => playSound() }));

const location = { pathname: "/", origin: "https://portal" };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  rooms.mockClear();
  playSound.mockClear();
  location.pathname = "/";
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location }));
  vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("reads the count without anything on the page, once for each interval however often it is started", async () => {
  const { watchCounts } = await import("./watchCounts");
  const { getCount, getRoomCounts } = await import("./counts");
  watchCounts();
  watchCounts();
  await vi.advanceTimersByTimeAsync(3000);
  expect(rooms).toHaveBeenCalledTimes(1);
  expect(getCount()).toBe(3);
  expect(getRoomCounts()).toEqual({ "1": 3 });
  await vi.advanceTimersByTimeAsync(15_000);
  expect(rooms).toHaveBeenCalledTimes(2);
});

it.each(["/p/chat", "/portal-settings/integration", "/accounts/people"])(
  "asks for nothing on %s and reads as soon as the person leaves it",
  async (path) => {
    location.pathname = path;
    const { watchCounts } = await import("./watchCounts");
    watchCounts();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rooms).not.toHaveBeenCalled();
    location.pathname = "/";
    await vi.advanceTimersByTimeAsync(1000);
    expect(rooms).toHaveBeenCalledTimes(1);
  },
);

it("sounds when more messages wait than before, not for those found at the start or for fewer", async () => {
  const { watchCounts } = await import("./watchCounts");
  const waiting = (unread: number) => rooms.mockResolvedValueOnce([{ id: "a", key: "room:1", unread }]);
  waiting(3);
  watchCounts();
  await vi.advanceTimersByTimeAsync(3000);
  expect(playSound).not.toHaveBeenCalled();
  waiting(4);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(playSound).toHaveBeenCalledTimes(1);
  waiting(1);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(playSound).toHaveBeenCalledTimes(1);
});
