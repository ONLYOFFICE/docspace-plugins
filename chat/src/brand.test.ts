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

import { branded, loadBrand } from "./brand";

afterEach(() => vi.unstubAllGlobals());

it("names the portal by its white label, and as written where it has none", async () => {
  expect(branded("Save to ONLYOFFICE Apps")).toBe("Save to ONLYOFFICE Apps");
  vi.stubGlobal("fetch", async () => Response.json({ response: { logoText: "Acme" } }));
  await loadBrand();
  expect(branded("Save to ONLYOFFICE Apps")).toBe("Save to Acme Apps");
  vi.stubGlobal("fetch", async () => Response.json({ response: {} }));
  await loadBrand();
  expect(branded("File from ONLYOFFICE Apps")).toBe("File from ONLYOFFICE Apps");
});
