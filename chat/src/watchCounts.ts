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

import { rooms, unreadOf } from "./chatApi";
import { BADGES_EVENT, REREAD_EVENT, getCount, listenOpenChat, setCount, setRoomCounts } from "./counts";
import { poll } from "./poll";
import { roomCountsOf } from "./roomsBadge";
import { playSound } from "./sound";

const EVERY = 15_000;

/** The chat's page: the chat counts there itself, and a second reader with the same session is not needed. */
const chatOpen = (): boolean => window.location.pathname.startsWith("/p/chat");

/** Settings and Accounts have sidebars of their own, without the chat. */
const noBadges = (): boolean => /^\/(portal-settings|accounts)(\/|$)/.test(window.location.pathname);

let stop: (() => void) | undefined;

/**
 * Reads the chat's unread messages for the sidebar entry, Rooms and the rooms in the list (counts.ts), on every page
 * of the portal. The chat open on the page tells its own count; otherwise it is read every 15 seconds while the tab is
 * seen (less often while the chat does not answer), and at once when the person leaves the chat's page. A second call,
 * when the plugin is switched on again, takes the place of the first. More unread messages than before make a sound.
 */
export const watchCounts = (): void => {
  stop?.();
  let alive = true;
  // what was waiting before the portal was opened makes no sound
  let known = false;
  // rejects when the person is not signed in to the chat yet or the chat does not answer: the count stays as it was
  const load = async () => {
    if (chatOpen() || noBadges()) return;
    const list = await rooms();
    if (!alive) return;
    const unread = unreadOf(list);
    if (known && unread > getCount()) void playSound();
    known = true;
    setCount(unread);
    setRoomCounts(roomCountsOf(list));
  };
  const read = () => void load().catch(() => undefined);
  // the open chat tells its total and not the rooms: the rooms are read once it has been quiet for a second
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const stopOpenChat = listenOpenChat(() => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      rooms().then(
        (list) => alive && setRoomCounts(roomCountsOf(list)),
        () => undefined,
      );
    }, 1000);
  });
  window.addEventListener(REREAD_EVENT, read);
  // after the page itself: the count is not worth slowing the portal down
  const stopPoll = poll(load, EVERY, 3000);
  // what the person read in the chat sends no event: the count is read as soon as they leave its page (the portal's
  // navigation fires no event: the path is watched)
  let was = { chat: chatOpen(), none: noBadges() };
  const watch = setInterval(() => {
    const now = { chat: chatOpen(), none: noBadges() };
    if ((was.chat && !now.chat) || (was.none && !now.none)) {
      read();
      // the entry did not redraw while its page was open: let it catch up now
      window.dispatchEvent(new Event(BADGES_EVENT));
    }
    was = now;
  }, 1000);
  stop = () => {
    alive = false;
    stopOpenChat();
    window.removeEventListener(REREAD_EVENT, read);
    clearTimeout(quiet);
    stopPoll();
    clearInterval(watch);
  };
};
