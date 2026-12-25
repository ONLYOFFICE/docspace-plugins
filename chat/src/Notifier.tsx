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

import { Tooltip } from "@onlyoffice/apps-ui-kit";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useState } from "react";

import { rooms, unreadOf } from "./chatApi";
import {
  BADGES_EVENT,
  REREAD_EVENT,
  badgeText,
  getCount,
  listenOpenChat,
  setCount,
  setRoomCounts,
} from "./counts";
import { t, tf } from "./locales";
import { poll } from "./poll";
import { roomCountsOf } from "./roomsBadge";

/**
 * The chat's unread messages, as Digital Workspace's bell shows the apps' counts (integrations/docspace-actions
 * Notifier). It sits in the sidebar's button slot, so it stays mounted on every page: it reads the count and hands it
 * to the sidebar entry through counts.ts. The chat open on the page tells its own count; otherwise it is read every
 * 15 seconds while the tab is seen (less often while the chat does not answer), and at once when the person leaves the
 * chat's page. The same list of rooms gives the numbers on Rooms and on the rooms in the list.
 */

const EVERY = 15_000;

/** The chat's page: the chat counts there itself, and a second reader with the same session is not needed. */
const chatOpen = (): boolean => window.location.pathname.startsWith("/p/chat");

/** The bell lives in the footer of every sidebar and the SDK gives an article button no `appears`: shown in the main
 *  one only (not in Settings or Accounts, whose paths start with their own segment). */
export function Notifier() {
  return /^\/(portal-settings|accounts)(\/|$)/.test(window.location.pathname) ? null : <Bell />;
}

function Bell() {
  const { navigate } = usePluginActions();
  const [count, setShown] = useState(getCount);

  useEffect(() => {
    const update = () => setShown(getCount());
    window.addEventListener(BADGES_EVENT, update);
    return () => window.removeEventListener(BADGES_EVENT, update);
  }, []);

  useEffect(() => {
    let alive = true;
    // rejects when the person is not signed in to the chat yet or the chat does not answer: the count stays as it was
    const load = async () => {
      if (chatOpen()) return;
      const list = await rooms();
      if (!alive) return;
      setCount(unreadOf(list));
      setRoomCounts(roomCountsOf(list));
    };
    const read = () => void load().catch(() => undefined);
    // the open chat tells its total and not the rooms: the rooms are read once it has been quiet for a second
    let quiet = 0;
    const stopOpenChat = listenOpenChat(() => {
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        rooms().then(
          (list) => alive && setRoomCounts(roomCountsOf(list)),
          () => undefined,
        );
      }, 1000);
    });
    const reread = () => read();
    window.addEventListener(REREAD_EVENT, reread);
    // after the page itself: the count is not worth slowing the portal down
    const stopPoll = poll(load, EVERY, 3000);
    // what the person read in the chat sends no event: the count is read as soon as they leave its page (the portal's
    // navigation fires no event: the path is watched)
    let open = chatOpen();
    const watch = window.setInterval(() => {
      const now = chatOpen();
      if (open && !now) {
        read();
        // the entry did not redraw while its page was open: let it catch up now
        window.dispatchEvent(new Event(BADGES_EVENT));
      }
      open = now;
    }, 1000);
    return () => {
      alive = false;
      stopOpenChat();
      window.removeEventListener(REREAD_EVENT, reread);
      window.clearTimeout(quiet);
      stopPoll();
      window.clearInterval(watch);
    };
  }, []);

  const title = count ? tf("roomChat.unread", { n: count }) : t("bell.none");
  // the portal's own tooltip (the kit's), as its sidebar items have, not the browser's title
  return (
    <>
      <Tooltip id="chat-bell-tooltip" place="right" />
      <button
        type="button"
        data-chat-bell
        data-tooltip-id="chat-bell-tooltip"
        data-tooltip-content={title}
        aria-label={title}
        onClick={() => navigate("/p/chat")}
        style={{
          position: "relative",
          width: 32,
          height: 32,
          padding: 0,
          border: 0,
          borderRadius: 4,
          background: "transparent",
          cursor: "pointer",
          color: "var(--icon-button-color, #657077)",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block", margin: "6px auto" }}>
          <path
            fill="currentColor"
            d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"
          />
        </svg>
        {count ? (
          <span
            data-chat-bell-count
            style={{
              position: "absolute",
              top: 2,
              right: 0,
              minWidth: 16,
              height: 16,
              padding: "0 4px",
              boxSizing: "border-box",
              borderRadius: 8,
              background: "var(--color-scheme-main-accent, #f2675a)",
              color: "#fff",
              font: "600 10px/16px sans-serif",
              textAlign: "center",
            }}
          >
            {badgeText(count)}
          </span>
        ) : null}
      </button>
    </>
  );
}
