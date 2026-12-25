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

import { PluginStatus } from "@onlyoffice/docspace-plugin-sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./AppFrame", () => ({ default: () => null }));
vi.mock("./MeetingDialog", () => ({ MeetingDialog: () => null, request: {} }));
vi.mock("./RoomMeetingWidget", () => ({ RoomMeetingWidget: () => null }));
vi.mock("./StartDialog", () => ({ StartDialog: () => null }));
vi.mock("./TranscriptWidget", () => ({ TranscriptWidget: () => null }));
vi.mock("./theme", () => ({
  THEME_EVENT: "theme",
  menuIcon: () => "i.svg",
  transcriptIcon: () => "i.svg",
  watchTheme: () => undefined,
}));
vi.mock("./frame", () => ({ withPortalLook: (url: string) => url }));

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { pathname: "/" } }));
});

afterEach(() => vi.unstubAllGlobals());

const load = async (answer: () => Response) => {
  vi.stubGlobal("fetch", async () => answer());
  const { default: plugin } = await import("./index");
  await plugin.onLoadCallback();
  return plugin;
};

const page = (status: number) => () =>
  new Response("<!doctype html>", { status, headers: { "Content-Type": "text/html" } });

it("hides itself where the installation has no service", async () => {
  const plugin = await load(page(200));
  expect(plugin.getStatus()).toBe(PluginStatus.hide);
  expect(plugin.getArticleNavigationItems().size).toBe(0);
  expect(plugin.getContextMenuItems().size).toBe(0);
});

it("is shown where the service answers, and where it is down for a while", async () => {
  for (const answer of [() => new Response(null, { status: 204 }), page(502)]) {
    const plugin = await load(answer);
    expect(plugin.getStatus()).toBe(PluginStatus.active);
    expect(plugin.getArticleNavigationItems().size).toBe(1);
    vi.resetModules();
  }
});
