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

import { t, tf } from "./locales";
import { STORAGE, inStorage, reasonText } from "./reason";

/**
 * The transcripts of the person's videos, made by the meeting service's own models and asked for through the portal's
 * gate (OpenSpec change portal-transcripts in the meetings' repository). The gate saves a ready document beside its
 * video with the person's session, on a request of theirs: `deliver`, sent when the portal opens and every now and then
 * while one is under way. Without transcripts in the installation the gate answers 404 and the menu has no item.
 */
export type TTranscript = {
  id: string;
  file: number;
  title: string;
  state: "fetching" | "queued" | "working" | "ready" | "saved" | "failed";
  place?: number;
  percent?: number;
  /** The saved document. */
  document?: number;
  error?: string;
};

export const TRANSCRIPTS_EVENT = "meet-transcripts";

/** What the recorder and people's own cameras make; the gate takes the same. */
export const VIDEOS = [".mp4", ".webm", ".mov", ".mkv", ".m4v", ".avi"];

const EVERY = 5_000;
const SOON = 3_000;

const over = ({ state }: TTranscript): boolean => state === "saved" || state === "failed";

let known: TTranscript[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let news: TTranscript[] = [];

export class Refused extends Error {}

const send = async (path: string, body: unknown): Promise<TTranscript[]> => {
  const response = await fetch(`/gate/v1/transcripts${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const answer = (await response.json().catch(() => ({}))) as { transcripts?: TTranscript[]; error?: string };
  if (!response.ok || !answer.transcripts) throw new Refused(answer.error || `HTTP ${response.status}`);
  return answer.transcripts;
};

/** Takes the gate's answer in: which ended since the last one is news; the portal is told when anything changed. */
export const take = (next: TTranscript[]): void => {
  const was = new Map(known.map((item) => [item.id, item]));
  const ended = next.filter((item) => over(item) && was.has(item.id) && !over(was.get(item.id)!));
  const changed = JSON.stringify(next) !== JSON.stringify(known);
  if (changed) known = next;
  news.push(...ended);
  if (changed && typeof window !== "undefined") window.dispatchEvent(new Event(TRANSCRIPTS_EVENT));
};

const follow = (): void => {
  clearTimeout(timer);
  const active = underWay();
  if (!active.length) return;
  // one just asked for changes at once; a ready one is being saved by the request that was told so
  const soon = active.some(({ state }) => state === "ready" || state === "fetching");
  timer = setTimeout(() => void look(), soon ? SOON : EVERY);
};

const look = async (): Promise<void> => {
  try {
    take(await send("/deliver", {}));
  } catch {
    // the service restarts, or the session is over: asked again while something is under way
  }
  follow();
};

/** When the portal opens: saves what became ready meanwhile. Whether this person has transcripts at all. */
export const openTranscripts = async (): Promise<boolean> => {
  try {
    take(await send("/deliver", {}));
    follow();
    return true;
  } catch {
    return false;
  }
};

/** The person's transcripts that have not ended. */
export const underWay = (): TTranscript[] => known.filter((item) => !over(item));

/** What the gate last said of the person's transcripts of a week, the newest first: the same array until it changes. */
export const transcripts = (): TTranscript[] => known;

/** Calls `changed` after each change of `transcripts()`; answers how to stop. */
export const watchTranscripts = (changed: () => void): (() => void) => {
  window.addEventListener(TRANSCRIPTS_EVENT, changed);
  return () => window.removeEventListener(TRANSCRIPTS_EVENT, changed);
};

/** Those that ended since the last call, for a message to the person. */
export const takeNews = (): TTranscript[] => {
  const taken = news;
  news = [];
  return taken;
};

/** Asks for a video's transcript; the video's own, which may have been under way already. */
export const askTranscript = async (file: string | number): Promise<TTranscript | undefined> => {
  if (inStorage(file)) throw new Error(STORAGE);
  take(await send("", { file: Number(file) }));
  follow();
  return underWay().find((item) => String(item.file) === String(file));
};

/** What the person reads about a transcript. */
export const transcriptText = ({ state, place, percent, error }: TTranscript): string => {
  if (state === "working") return tf("transcript.progress", { percent: percent ?? 0 });
  if (state === "ready" || state === "saved") return t("transcript.ready");
  if (state === "failed") {
    if (error === "no_speech" || error === "no_sound") return t("transcript.empty");
    if (error === "too_long") return t("transcript.tooLong");
    return t("transcript.failed");
  }
  return place && place > 1 ? `${t("transcript.queued")} (${place})` : t("transcript.queued");
};

/** Why a transcript could not be asked for. */
export const refusalText = (error: unknown): string => {
  const code = String((error as Error)?.message || error);
  if (code === "queue_full" || code === "no_space") return t("transcript.busy");
  if (code === "too_large") return t("transcript.tooLong");
  if (code === "no_rights") return t("transcript.rights");
  // someone else asked for the same video
  if (code === "under_way") return t("transcript.queued");
  return `${t("transcript.failedToStart")}${reasonText(error)}`;
};
