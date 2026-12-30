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

import { CHAT } from "./chatApi";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./RoomChatTab", () => ({ ROOM_CHAT_TAB: "tab" }));

import { openRoomWithChat } from "./roomBridge";
import { showsChatOf } from "./shownRoom";

let phone = false;
const navigate = vi.fn();
const openInfoPanel = vi.fn();
const goTo = (pathname: string) => {
  window.location.pathname = pathname;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  phone = false;
  vi.stubGlobal("window", {
    location: { pathname: "/p/chat" },
    matchMedia: () => ({ matches: phone }),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    clearInterval: (id: number) => clearInterval(id),
  });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("a room opened from the chat", () => {
  it("gets its Chat tab once its page is there, and is then left alone", () => {
    openRoomWithChat("14", { navigate, openInfoPanel });
    expect(navigate).toHaveBeenCalledWith("/rooms/shared/14/filter?folder=14");
    vi.advanceTimersByTime(1000);
    expect(openInfoPanel).not.toHaveBeenCalled();

    goTo("/rooms/shared/14/filter");
    vi.advanceTimersByTime(400);
    expect(openInfoPanel).toHaveBeenCalledWith("tab");

    const gone = showsChatOf(14);
    openInfoPanel.mockClear();
    vi.advanceTimersByTime(400);
    // the person closes the panel: it does not come back
    gone();
    vi.advanceTimersByTime(5000);
    expect(openInfoPanel).not.toHaveBeenCalled();
  });

  it("is not followed to another page, nor asked for without end", () => {
    openRoomWithChat("14", { navigate, openInfoPanel });
    goTo("/rooms/shared/14/filter");
    vi.advanceTimersByTime(200);
    goTo("/rooms/shared/141/filter");
    openInfoPanel.mockClear();
    vi.advanceTimersByTime(1000);
    goTo("/rooms/shared/14/filter");
    vi.advanceTimersByTime(1000);
    expect(openInfoPanel).not.toHaveBeenCalled();

    openRoomWithChat("14", { navigate, openInfoPanel });
    vi.advanceTimersByTime(20_000);
    openInfoPanel.mockClear();
    vi.advanceTimersByTime(5000);
    expect(openInfoPanel).not.toHaveBeenCalled();
  });

  it("is opened without the panel on a phone, which the panel would cover", () => {
    phone = true;
    openRoomWithChat("14", { navigate, openInfoPanel });
    goTo("/rooms/shared/14/filter");
    vi.advanceTimersByTime(1000);
    expect(navigate).toHaveBeenCalled();
    expect(openInfoPanel).not.toHaveBeenCalled();
  });

  it("gets the tab on a phone too when it is a message of the chat that was asked for", () => {
    phone = true;
    openRoomWithChat("14", { navigate, openInfoPanel }, true);
    goTo("/rooms/shared/14/filter");
    vi.advanceTimersByTime(400);
    expect(openInfoPanel).toHaveBeenCalledWith("tab");
  });
});
