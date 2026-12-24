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

import { Actions } from "@onlyoffice/docspace-plugin-sdk";
import { describe, expect, it } from "vitest";

import { progressMessage } from "./transcriptProgress";
import type { TTranscript } from "./transcripts";

const item = (id: string, state: TTranscript["state"], more: Partial<TTranscript> = {}): TTranscript => ({
  id,
  file: Number(id),
  title: `${id}.mp4`,
  state,
  ...more,
});

describe("the portal's progress button", () => {
  it("shows a transcript from the line to its end, once", () => {
    // one that ended before the portal opened is not shown
    expect(progressMessage([item("1", "saved")]).actions).toEqual([]);

    const queued = progressMessage([item("2", "queued"), item("1", "saved")]);
    expect(queued.actions).toEqual([Actions.addFloatingOperationsButton, Actions.updateFloatingOperationsButton]);
    expect(queued.floatingOperationsButtonProps).toMatchObject({
      operationsCompleted: false,
      operations: [{ id: "2", label: "Transcript: 2.mp4", completed: false, percent: undefined }],
    });

    const working = progressMessage([item("2", "working", { percent: 40 })]);
    expect(working.floatingOperationsButtonProps?.operations?.[0].percent).toBe(40);

    const saved = progressMessage([item("2", "saved")]);
    expect(saved.floatingOperationsButtonProps).toMatchObject({ operationsCompleted: true, operationsAlert: false });

    expect(progressMessage([item("2", "saved")]).actions).toEqual([]);
  });

  it("keeps the ended ones while another is under way, until the person removes them", async () => {
    progressMessage([item("4", "queued"), item("3", "working")]);
    const { floatingOperationsButtonProps: button } = progressMessage([item("4", "working"), item("3", "failed")]);
    expect(button).toMatchObject({ operationsCompleted: false, operationsAlert: true });
    expect(button?.operations?.map(({ id, completed }) => [id, completed])).toEqual([
      ["4", false],
      ["3", true],
    ]);

    expect(await button?.onCancelOperationFromList?.("3")).toMatchObject({
      actions: [Actions.updateFloatingOperationsButton],
      floatingOperationsButtonProps: { operationsAlert: false, operations: [{ id: "4" }] },
    });
    const next = progressMessage([item("4", "working"), item("3", "failed")]);
    expect(next.floatingOperationsButtonProps?.operations).toHaveLength(1);
    expect(await button?.onCancelOperationFromList?.("4")).toMatchObject({
      actions: [Actions.removeFloatingOperationsButton],
    });
  });
});
