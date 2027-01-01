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

import { afterEach, describe, expect, it, vi } from "vitest";

import { isAbsent, isPortalPage } from "./service";

const html = (status: number) =>
  new Response("<!doctype html>", {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

afterEach(() => vi.unstubAllGlobals());

describe("isPortalPage", () => {
  it("tells the portal's page from mail's answer", () => {
    for (const status of [200, 404, 405]) expect(isPortalPage(html(status))).toBe(true);
    expect(isPortalPage(new Response(null, { status: 204 }))).toBe(false);
    expect(isPortalPage(Response.json({ error: "not_found" }, { status: 404 }))).toBe(false);
  });

  it("takes an error page of the router for mail that is down", () => {
    for (const status of [401, 403, 500, 502, 503, 504])
      expect(isPortalPage(html(status))).toBe(false);
  });
});

describe("isAbsent", () => {
  it("asks mail's own address on the portal, and is true only where the portal answers instead", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (address: string) => {
      asked.push(address);
      return html(200);
    });
    expect(await isAbsent()).toBe(true);
    expect(asked).toEqual(["/mail/healthz"]);
    vi.stubGlobal("fetch", async () => new Response(null, { status: 204 }));
    expect(await isAbsent()).toBe(false);
    vi.stubGlobal("fetch", async () => html(502));
    expect(await isAbsent()).toBe(false);
  });

  it("is false for mail that does not answer", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    expect(await isAbsent()).toBe(false);
  });
});
