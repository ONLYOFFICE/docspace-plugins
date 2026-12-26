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

// The chat's page plays the same sound for the messages it receives (onlyoffice-chat, rust/web/src/sound.ts) and keeps
// these keys on the portal's origin: its "Turn off sound" silences the plugin too, and a message it has sounded for is
// not sounded for again here, where the count comes up to 15 seconds later.
const MUTED = "chat.muted";
const SOUNDED_AT = "chat.soundedAt";

const HEARD_MS = 20_000;
/** A sound the browser held back for longer than this is not worth hearing any more. */
const LATE_MS = 1000;

const quiet = (): boolean => {
  try {
    if (window.localStorage.getItem(MUTED) === "1") return true;
    return Date.now() - (Number(window.localStorage.getItem(SOUNDED_AT)) || 0) < HEARD_MS;
  } catch {
    // whether the person turned the sound off cannot be known
    return true;
  }
};

let context: AudioContext | undefined;

/** Two short soft notes; the audio device is let go after them, or it would keep the computer awake. */
const ring = (audio: AudioContext) => {
  const start = audio.currentTime + 0.02;
  [784, 1047].forEach((frequency, index) => {
    const at = start + index * 0.11;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.12, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.3);
    if (index === 1) note.onended = () => void audio.suspend();
  });
};

/** Tells of new messages, unless the person turned the sound off in the chat or has just heard it. */
export const playSound = async (): Promise<void> => {
  if (quiet()) return;
  const asked = Date.now();
  try {
    context ??= new AudioContext();
    // before the first click on the page a browser may not play: it then waits here until that click
    await context.resume();
    if (Date.now() - asked > LATE_MS || quiet()) {
      void context.suspend();
      return;
    }
    window.localStorage.setItem(SOUNDED_AT, String(Date.now()));
    ring(context);
  } catch {
    // no sound here: the count still tells
  }
};
