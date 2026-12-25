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

/**
 * The icon of the plugin's menu items (a file's menu, "+"). The portal draws a plugin's menu icon as an image, which
 * its theme cannot recolour, so each theme has its own file, drawn as the portal's own menu icons are (16 px, 2 px
 * lines, the menu's text colour). The portal keeps the person's theme in <html data-theme>.
 */
export const THEME_EVENT = "chat-theme";

const dark = (): boolean => typeof document !== "undefined" && document.documentElement?.dataset?.theme === "dark";

/** The portal's colour scheme, which the chat is told to take (?theme=, {cws: "theme"}): by itself it knows only the
 *  system's. */
export const portalScheme = (): "dark" | "light" => (dark() ? "dark" : "light");

/** Tells the chat in the frame the portal's colour scheme. */
export const tellTheme = (frame: HTMLIFrameElement | null): void =>
  frame?.contentWindow?.postMessage({ cws: "theme", theme: portalScheme() }, window.location.origin);

export const menuIcon = (): string => (dark() ? "menu-16-dark.svg" : "menu-16.svg");

/** Announces a change of the portal's theme as THEME_EVENT, for the items to be drawn again with the other icon. */
export const watchTheme = (): void => {
  if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
  let was = dark();
  new MutationObserver(() => {
    if (dark() === was) return;
    was = dark();
    window.dispatchEvent(new Event(THEME_EVENT));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
};
