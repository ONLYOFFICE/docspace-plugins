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

import { describe, expect, it } from "vitest";

import { isPortalPage } from "./service";

const html = (status: number) =>
  new Response("<!doctype html>", {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

describe("isPortalPage", () => {
  it("tells the portal's page from the service's answer", () => {
    for (const status of [200, 404, 405]) expect(isPortalPage(html(status))).toBe(true);
    expect(isPortalPage(Response.json({}))).toBe(false);
    expect(isPortalPage(Response.json({ error: "not_found" }, { status: 404 }))).toBe(false);
    expect(isPortalPage(new Response(null, { status: 204 }))).toBe(false);
  });

  it("takes an error page of the router for a service that is down", () => {
    for (const status of [401, 403, 500, 502, 503, 504])
      expect(isPortalPage(html(status))).toBe(false);
  });
});
