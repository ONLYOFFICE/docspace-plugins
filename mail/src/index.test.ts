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

import { PluginLocale, PluginStatus, UserRole } from "@onlyoffice/docspace-plugin-sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./AppFrame", () => ({ MailPage: () => null, CalendarPage: () => null }));
vi.mock("./theme", () => ({ portalScheme: () => "light", watchTheme: () => undefined }));

beforeEach(() => vi.resetModules());

afterEach(() => vi.unstubAllGlobals());

const load = async (answer: () => Response) => {
  vi.stubGlobal("fetch", async () => answer());
  const { default: plugin } = await import("./index");
  await plugin.onLoadCallback();
  return plugin;
};

const page = (status: number) => () =>
  new Response("<!doctype html>", { status, headers: { "Content-Type": "text/html" } });

/** Mail's own answer to `healthz`. */
const healthy = () => new Response(null, { status: 204 });

it("hides itself where the installation has no mail", async () => {
  const plugin = await load(page(200));
  expect(plugin.getStatus()).toBe(PluginStatus.hide);
  expect(plugin.getArticleNavigationItems().size).toBe(0);
});

it("shows mail and the calendar where mail answers, and where it is down for a while", async () => {
  for (const answer of [healthy, page(502)]) {
    const plugin = await load(answer);
    expect(plugin.getStatus()).toBe(PluginStatus.active);
    expect([...plugin.getArticleNavigationItems().keys()]).toEqual(["mail", "mail-calendar"]);
    vi.resetModules();
  }
});

it("has no entry for a guest of the portal", async () => {
  const plugin = await load(healthy);
  for (const item of plugin.getArticleNavigationItems().values()) {
    expect(item.usersTypes).toContain(UserRole.user);
    expect(item.usersTypes).not.toContain(UserRole.guest);
  }
});

it("names its entries in the portal's language", async () => {
  const plugin = await load(healthy);
  plugin.setLanguage(PluginLocale.RU);
  const labels = [...plugin.getArticleNavigationItems().values()].map((item) => item.label);
  expect(labels).toEqual(["Почта", "Календарь"]);
});
