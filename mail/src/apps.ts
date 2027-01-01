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

import { MAIL } from "./service";
import type { TKey } from "./locales";
import { portalScheme } from "./theme";

/** The two pages of the plugin. Both are ONLYOFFICE Mail: the calendar is a page of the same client. */
export type TApp = "mail" | "calendar";

type TEntry = {
  /** The page's address is /p/<key>: unique among every plugin a portal has. */
  key: string;
  name: TKey;
  desc: TKey;
  icon: string;
  /** The page of the client, after MAIL. */
  page: string;
};

export const APPS: Record<TApp, TEntry> = {
  mail: { key: "mail", name: "name.mail", desc: "desc.mail", icon: "mail-20.svg", page: "" },
  calendar: {
    key: "mail-calendar",
    name: "name.calendar",
    desc: "desc.calendar",
    icon: "calendar-20.svg",
    page: "calendar",
  },
};

/** Where an app opens, in the portal's colours. The language is the portal's own cookie, which mail reads itself. */
export const appAddress = (app: TApp): string => `${MAIL}${APPS[app].page}?theme=${portalScheme()}`;
