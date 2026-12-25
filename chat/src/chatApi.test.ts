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

import { FORBIDDEN, peopleByIds, sendMessage } from "./chatApi";

afterEach(() => vi.unstubAllGlobals());

describe("peopleByIds", () => {
  it("asks for the named people only, a hundred at a time, and for nobody when there are none", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/session")) return Response.json({ token: "t", expires_at: Date.now() / 1000 + 3600 });
      asked.push(url);
      const ids = new URL(url, "https://portal").searchParams.get("ids")!.split(",");
      return Response.json(ids.map((user_id) => ({ user_id, display_name: user_id, username: user_id })));
    });

    expect((await peopleByIds([])).size).toBe(0);
    expect(asked).toEqual([]);

    const ids = Array.from({ length: 150 }, (_, n) => `p${n}`);
    expect((await peopleByIds([...ids, "p0"])).size).toBe(150);
    expect(asked).toHaveLength(2);
    expect(asked.every((url) => url.startsWith("/chat/v1/people?ids="))).toBe(true);
  });
});

describe("sendMessage", () => {
  it("tells a room the person may not write to from a chat they are not signed in to", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/session")
        ? Response.json({ token: "t", expires_at: Date.now() / 1000 + 3600 })
        : new Response("", { status: 403 }),
    );
    await expect(sendMessage("r", "hi")).rejects.toThrow(FORBIDDEN);
  });
});
