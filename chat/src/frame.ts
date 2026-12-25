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
import { portalScheme, tellTheme } from "./theme";

/**
 * The chat's iframe, kept outside React, as Digital Workspace's app pages keep theirs. The portal mounts a plugin's
 * page again whenever the plugin redraws its own sidebar entry (a new unread count), and an iframe that leaves the
 * document reloads: the chat would start over on every count. So the page borrows this one frame: on unmount it is
 * moved into a hidden holder with Element.moveBefore (a move that keeps a frame's document alive), and the page
 * mounted right after takes it back. If no page takes it within a moment, the person really left: the frame is
 * dropped. Browsers without moveBefore get a new frame per mount (the entry then waits for the page to close).
 */

type TMovable = Element & { moveBefore?: (node: Node, child: Node | null) => void };

/** True where a frame can change places without reloading (asked when needed: not every runtime has Element). */
export const keepsFrame = (): boolean =>
  typeof Element !== "undefined" && typeof (Element.prototype as TMovable).moveBefore === "function";

let frame: HTMLIFrameElement | null = null;
let loaded = false;
let holder: HTMLDivElement | null = null;
let dropTimer = 0;
const onLoaded = new Set<() => void>();

/** The frame of the chat page, while there is one: the selector and the count answer only it. */
export const chatFrame = (): HTMLIFrameElement | null => frame;

/** The conversation named in the page's address: `/p/chat?room=<id>`, what a sent file's toast and the bell link to. */
const askedRoom = (): string | null => {
  const room = new URLSearchParams(window.location.search).get("room");
  return room && /^[0-9a-f-]{36}$/i.test(room) ? room : null;
};

/** Where the chat opens: the conversation of the page's address, otherwise the chat's start; in the portal's colours. */
export const chatAddress = (): string => {
  const room = askedRoom();
  return `${CHAT}${room ? `rooms/${room}` : ""}?theme=${portalScheme()}`;
};

/** The visit to the page whose conversation the frame has been given: the portal's router gives every navigation a key
 *  of its own, also to the same address, and keeps it while the page is mounted again. */
let given = "";
const visit = (): string => {
  const state = window.history.state as { key?: unknown } | null;
  return `${typeof state?.key === "string" ? state.key : ""} ${window.location.search}`;
};

const create = (): HTMLIFrameElement => {
  const f = document.createElement("iframe");
  f.id = "chat-frame";
  f.allow = "clipboard-write";
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.addEventListener("load", () => {
    if (frame !== f) return;
    loaded = true;
    // a page the chat loaded again by itself may have an older ?theme=
    tellTheme(f);
    for (const fn of onLoaded) fn();
  });
  f.src = chatAddress();
  given = visit();
  return f;
};

const move = (parent: Element, f: HTMLIFrameElement) => {
  if (keepsFrame() && f.isConnected) (parent as TMovable).moveBefore?.(f, null);
  else parent.appendChild(f);
};

/** Opens the conversation of the page's address in the kept frame, once for each visit. The page is mounted again on
 *  every new count with the address it had: loading the conversation then would start the chat over, which tells its
 *  count anew, and so on without end. */
export const openRoom = (): void => {
  const now = visit();
  if (!frame || now === given) return;
  given = now;
  if (askedRoom()) frame.src = chatAddress();
};

/** Puts the chat's frame into `slot` (the same frame when the page was mounted again right away); → whether it has
 *  loaded already, and the function to call on unmount. */
export const borrowFrame = (
  slot: HTMLElement,
  className: string,
  title: string,
  onLoad: () => void,
): { loaded: boolean; give: () => void } => {
  window.clearTimeout(dropTimer);
  if (!frame || !keepsFrame()) {
    frame = create();
    loaded = false;
  }
  const f = frame;
  f.className = className;
  f.title = title;
  move(slot, f);
  onLoaded.add(onLoad);
  return {
    loaded,
    give: () => {
      onLoaded.delete(onLoad);
      if (!keepsFrame()) {
        if (frame === f) frame = null;
        return; // React removes it with the page
      }
      if (!holder) {
        holder = document.createElement("div");
        holder.hidden = true;
        holder.id = "chat-frame-holder";
        document.body.appendChild(holder);
      }
      move(holder, f);
      // a page mounted again takes it back at once; otherwise the person left the chat
      dropTimer = window.setTimeout(() => {
        if (f.parentElement === holder) {
          f.remove();
          if (frame === f) frame = null;
        }
      }, 1000);
    },
  };
};
