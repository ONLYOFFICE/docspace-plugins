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

import { poll } from "./poll";

let hidden = false;
let seen: () => void = () => undefined;

beforeEach(() => {
  hidden = false;
  vi.useFakeTimers();
  vi.stubGlobal("document", {
    get hidden() {
      return hidden;
    },
    addEventListener: (_: string, on: () => void) => {
      seen = on;
    },
    removeEventListener: () => undefined,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("poll", () => {
  it("reads at once and then on every interval until it is stopped", async () => {
    const read = vi.fn(async () => undefined);
    const stop = poll(read, 1000);
    await vi.advanceTimersByTimeAsync(2000);
    expect(read).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it("asks for nothing in a hidden tab and reads once it is seen", async () => {
    const read = vi.fn(async () => undefined);
    hidden = true;
    const stop = poll(read, 1000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).not.toHaveBeenCalled();
    hidden = false;
    seen();
    seen();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    stop();
  });

  it("waits twice as long after each failure, five minutes at most, and returns to its pace", async () => {
    let fails = true;
    const read = vi.fn(async () => {
      if (fails) throw new Error("down");
    });
    const stop = poll(read, 15_000);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(2);
    // 60, 120, 240 s, then 300 s each
    await vi.advanceTimersByTimeAsync((60 + 120 + 240 + 300) * 1000);
    expect(read).toHaveBeenCalledTimes(6);
    fails = false;
    await vi.advanceTimersByTimeAsync(300_000);
    expect(read).toHaveBeenCalledTimes(7);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(read).toHaveBeenCalledTimes(8);
    stop();
  });
});
