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

import { FORBIDDEN, NOT_SIGNED_IN } from "./chatApi";
import { t, tf } from "./locales";

/** Why the chat did not do what it was asked, in the person's language; codes and statuses are for the console. */
export const explain = (error: unknown): string => {
  const code = error instanceof Error ? error.message : String(error);
  if (code === NOT_SIGNED_IN) return tf("notSignedIn", { app: t("app.chat") });
  if (code === FORBIDDEN) return t("send.forbidden");
  console.warn("[chat]", error);
  return t("chat.noAnswer");
};
