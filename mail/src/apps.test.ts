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

import { afterEach, expect, it, vi } from "vitest";

import { appAddress } from "./apps";

afterEach(() => vi.unstubAllGlobals());

const theme = (value?: string) =>
  vi.stubGlobal("document", { documentElement: { dataset: value ? { theme: value } : {} } });

it("opens mail and the calendar under /mail/ in the portal's colours", () => {
  theme("dark");
  expect(appAddress("mail")).toBe("/mail/?theme=dark");
  expect(appAddress("calendar")).toBe("/mail/calendar?theme=dark");
  theme();
  expect(appAddress("mail")).toBe("/mail/?theme=light");
});
