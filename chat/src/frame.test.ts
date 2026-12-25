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

import { beforeEach, describe, expect, it, vi } from "vitest";

const A = "a9b2947a-9a06-42e9-8d10-691002192d36";
const B = "eaa79c36-20ad-4426-9e17-aa65b0a3e643";

/** As much of the DOM as the frame needs: every address given to a frame is a load. */
class FakeElement {
  static loads: string[] = [];
  parentElement: FakeElement | null = null;
  isConnected = true;
  set src(address: string) {
    FakeElement.loads.push(address);
  }
  addEventListener() {}
  appendChild(node: FakeElement) {
    node.parentElement = this;
  }
  moveBefore(node: FakeElement) {
    node.parentElement = this;
  }
  remove() {
    this.parentElement = null;
  }
}

const visitPage = (room: string | null, key: string) => {
  window.location.search = room ? `?room=${room}` : "";
  (window.history as { state: unknown }).state = { key };
};

const mount = async () => {
  const { borrowFrame, openRoom } = await import("./frame");
  const lent = borrowFrame(new FakeElement() as unknown as HTMLElement, "", "Chat", () => undefined);
  openRoom();
  return lent.give;
};

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  FakeElement.loads = [];
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("document", {
    createElement: () => new FakeElement(),
    body: new FakeElement(),
    documentElement: { dataset: { theme: "light" } },
  });
  vi.stubGlobal("window", { location: { search: "" }, history: { state: null }, setTimeout, clearTimeout });
});

describe("the conversation of the page's address", () => {
  it("is loaded once, however often a new count mounts the page again", async () => {
    visitPage(A, "one");
    for (let count = 0; count < 5; count++) (await mount())();
    expect(FakeElement.loads).toEqual([`/chat/rooms/${A}?theme=light`]);
  });

  it("is opened on every navigation, also one to the same address, on the page that is open too", async () => {
    visitPage(null, "one");
    await mount();
    const { openRoom } = await import("./frame");
    visitPage(A, "two");
    openRoom();
    openRoom();
    visitPage(B, "three");
    openRoom();
    visitPage(B, "four");
    openRoom();
    expect(FakeElement.loads).toEqual(
      ["", `rooms/${A}`, `rooms/${B}`, `rooms/${B}`].map((path) => `/chat/${path}?theme=light`),
    );
  });

  it("is loaded again after the person left the chat", async () => {
    visitPage(A, "one");
    (await mount())();
    vi.advanceTimersByTime(1500);
    visitPage(A, "two");
    await mount();
    expect(FakeElement.loads).toHaveLength(2);
  });
});

describe("the chat's colours", () => {
  it("are the portal's, not the system's", async () => {
    const { chatAddress } = await import("./frame");
    expect(chatAddress()).toBe("/chat/?theme=light");
    document.documentElement.dataset.theme = "dark";
    expect(chatAddress()).toBe("/chat/?theme=dark");
  });

  it("are told to the open chat", async () => {
    const { tellTheme } = await import("./theme");
    const postMessage = vi.fn();
    (window.location as { origin: string }).origin = "https://portal.example";
    document.documentElement.dataset.theme = "dark";
    tellTheme({ contentWindow: { postMessage } } as unknown as HTMLIFrameElement);
    expect(postMessage).toHaveBeenCalledWith({ cws: "theme", theme: "dark" }, "https://portal.example");
  });
});
