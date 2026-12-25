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

import { t } from "./locales";

/** Why a request failed, in the person's language: the gate's codes and HTTP statuses are for the log. */
const REFUSED = new Set([
  "access_denied",
  "no_access",
  "forbidden",
  "portal",
  "room",
  "unauthorized",
  "not_found",
]);

/** The portal's own files and rooms have numbers for ids; those of a connected storage have strings, which the meeting
 *  service does not take. */
export const STORAGE = "connected-storage";
export const inStorage = (id: string | number): boolean => !/^\d+$/.test(String(id));

export const BLOCKED = "tab-blocked";

export const reasonText = (error: unknown): string => {
  const code = String((error as Error)?.message || error);
  if (code === STORAGE) return t("reason.storage");
  if (code === BLOCKED) return t("module.blocked");
  if (REFUSED.has(code) || /^HTTP 40[134]$/.test(code)) return t("reason.noAccess");
  console.warn("[meet]", error);
  return t("reason.noAnswer");
};
