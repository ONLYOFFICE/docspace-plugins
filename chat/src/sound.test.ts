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

const start = vi.fn();
const store = new Map<string, string>();
let resume = async (): Promise<void> => undefined;

class FakeAudio {
  currentTime = 0;
  destination = {};
  resume = () => resume();
  suspend = async () => undefined;
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() });
  createOscillator = () => ({ frequency: { value: 0 }, connect: (next: unknown) => next, start, stop: vi.fn() });
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: 1_000_000 });
  start.mockClear();
  store.clear();
  resume = async () => undefined;
  vi.stubGlobal("AudioContext", FakeAudio);
  vi.stubGlobal("window", {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("plays two notes, and not again for what the chat has just sounded for", async () => {
  const { playSound } = await import("./sound");
  await playSound();
  expect(start).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(15_000);
  await playSound();
  expect(start).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(5000);
  await playSound();
  expect(start).toHaveBeenCalledTimes(4);
});

it("is silent when the person turned the sound off in the chat", async () => {
  store.set("chat.muted", "1");
  const { playSound } = await import("./sound");
  await playSound();
  expect(start).not.toHaveBeenCalled();
});

it("does not play late, at the first click on the page", async () => {
  let click = () => {};
  resume = () => new Promise((resolve) => (click = resolve));
  const { playSound } = await import("./sound");
  const held = playSound();
  vi.advanceTimersByTime(60_000);
  click();
  await held;
  expect(start).not.toHaveBeenCalled();
});

it("plays when the browser takes a second or two to wake the audio device", async () => {
  resume = () => new Promise((resolve) => setTimeout(resolve, 1500));
  const { playSound } = await import("./sound");
  const slow = playSound();
  await vi.advanceTimersByTimeAsync(1500);
  await slow;
  expect(start).toHaveBeenCalledTimes(2);
});
