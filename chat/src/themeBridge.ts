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

import { useEffect } from "react";

import { THEME_EVENT, tellTheme } from "./theme";

/** The chat in `frame()` changes its colours with the portal while the calling component is mounted. */
export const useThemeBridge = (frame: () => HTMLIFrameElement | null): void => {
  useEffect(() => {
    const tell = () => tellTheme(frame());
    // what changed while no component listened
    tell();
    window.addEventListener(THEME_EVENT, tell);
    return () => window.removeEventListener(THEME_EVENT, tell);
  }, [frame]);
};
