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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { askTranscript, openTranscripts, refusalText, takeNews, transcriptText, underWay, type TTranscript } from "./transcripts";

const item = (state: TTranscript["state"], more: Partial<TTranscript> = {}): TTranscript => ({
  id: "1",
  file: 12,
  title: "Sales.mp4",
  state,
  ...more,
});

const answers: { status: number; body: unknown }[] = [];
const asked: string[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    asked.push(`${url} ${init.body}`);
    const { status, body } = answers.shift()!;
    const page = typeof body === "string";
    const headers = new Headers({ "Content-Type": page ? "text/html; charset=utf-8" : "application/json" });
    return { ok: status < 300, status, headers, json: async () => (page ? Promise.reject(new SyntaxError()) : body) };
  });
});

afterEach(() => {
  answers.length = 0;
  asked.length = 0;
  vi.useRealTimers();
});

const answer = (...items: TTranscript[]) => answers.push({ status: 202, body: { transcripts: items } });

describe("a video's transcript", () => {
  it("is asked for, followed until it is saved, and told of once", async () => {
    answer(item("fetching"));
    expect(await askTranscript(12)).toMatchObject({ state: "fetching" });
    expect(asked).toEqual(['/gate/v1/transcripts {"file":12}']);

    answer(item("working", { percent: 40 }));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(transcriptText(underWay()[0])).toBe("Transcript: in progress, 40%");

    // the gate restarts: asked again
    answers.push({ status: 502, body: {} });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(underWay()).toHaveLength(1);

    answer(item("ready"));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(takeNews()).toHaveLength(0);
    answer(item("saved"));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(underWay()).toHaveLength(0);
    expect(takeNews().map(transcriptText)).toEqual(["Transcript: ready"]);
    expect(takeNews()).toHaveLength(0);

    // nothing under way: nothing is asked any more
    const count = asked.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(asked).toHaveLength(count);
  });

  it("has no menu item where the installation makes none", async () => {
    answers.push({ status: 404, body: { error: "not_found" } });
    expect(await openTranscripts()).toBe(false);
  });

  it("tells an installation without meetings from a gate that is down", async () => {
    answers.push({ status: 200, body: "<!doctype html>" });
    expect(await openTranscripts()).toBe("absent");
    answers.push({ status: 502, body: "<html>" });
    expect(await openTranscripts()).toBe(false);
  });

  it("that ended before the portal opened is no news", async () => {
    answer(item("failed", { id: "2", error: "no_speech" }));
    expect(await openTranscripts()).toBe(true);
    expect(takeNews()).toHaveLength(0);
  });
});

describe("the texts", () => {
  it("say the place in the queue and why there is no transcript", () => {
    expect(transcriptText(item("queued", { place: 1 }))).toBe("Transcript: in line");
    expect(transcriptText(item("queued", { place: 3 }))).toBe("Transcript: in line (3)");
    expect(transcriptText(item("failed", { error: "no_speech" }))).toBe("Transcript: not made, no speech found");
    expect(transcriptText(item("failed", { error: "interrupted" }))).toBe("Transcript: failed, the video is kept");
    expect(refusalText(new Error("queue_full"))).toContain("Too many videos");
    expect(refusalText(new Error("no_access"))).toBe("The transcript could not be started: you have no access");
  });
});
