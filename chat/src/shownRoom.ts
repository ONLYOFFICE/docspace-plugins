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
/** The room whose Chat tab is on the screen, as the tab itself tells. */
let shown: string | null = null;

export const chatTabRoom = (): string | null => shown;

/** Called by the tab when it shows a room's chat; → the function to call when it goes. */
export const showsChatOf = (id: string | number): (() => void) => {
  const own = String(id);
  shown = own;
  return () => {
    if (shown === own) shown = null;
  };
};
