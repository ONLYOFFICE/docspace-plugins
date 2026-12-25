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

/** The longest pause between two tries of something that keeps failing. */
const SLOWEST = 5 * 60_000;

/**
 * Runs `read` now (or after `first` ms) and then every `every` ms, one run at a time. A hidden tab asks for nothing and
 * reads as soon as it is seen again; after a failure (a rejection) the pause doubles, up to five minutes, until `read`
 * works again. Answers how to stop.
 */
export const poll = (read: () => Promise<unknown>, every: number, first = 0): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pause = every;
  let missed = false;
  let stopped = false;
  const next = (after: number) => {
    timer = setTimeout(() => void run(), after);
  };
  const run = async () => {
    timer = undefined;
    if (document.hidden) {
      missed = true;
      return;
    }
    try {
      await read();
      pause = every;
    } catch {
      pause = Math.min(pause * 2, SLOWEST);
    }
    if (!stopped) next(pause);
  };
  const seen = () => {
    if (document.hidden || !missed) return;
    missed = false;
    void run();
  };
  document.addEventListener("visibilitychange", seen);
  next(first);
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", seen);
  };
};
