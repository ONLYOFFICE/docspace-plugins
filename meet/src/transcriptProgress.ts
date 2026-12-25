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

import {
  Actions,
  FloatingOperationType,
  type IFloatingOperation,
  type IFloatingOperationsButton,
  type IMessage,
} from "@onlyoffice/docspace-plugin-sdk";

import { tf } from "./locales";
import type { TTranscript } from "./transcripts";

/**
 * The transcripts in the portal's floating progress button: those under way, and with them those that have ended since
 * the button appeared. Once all have ended the button says so and hides by itself, and they are not shown again.
 */
const ID = "meet-transcripts";

/** The ids the button shows. */
const shown = new Set<string>();
let operations: IFloatingOperation[] = [];

const ended = ({ state }: TTranscript): boolean => state === "saved" || state === "failed";

const operation = (item: TTranscript): IFloatingOperation => ({
  id: item.id,
  label: tf("transcript.name", { title: item.title }),
  operation: FloatingOperationType.Convert,
  alert: item.state === "failed",
  completed: ended(item),
  // in line, or the speech models are on their way: a turning ring instead of 0%
  percent: item.state === "ready" ? 100 : item.state === "working" && item.percent ? item.percent : undefined,
});

const button = (): IFloatingOperationsButton => ({
  id: ID,
  operations,
  operationsCompleted: operations.every(({ completed }) => completed),
  operationsAlert: operations.some(({ alert }) => alert),
  // a transcript under way goes on without the portal: there is nothing to cancel
  showCancelButton: false,
  onCancelOperationFromList: (id: string): IMessage => {
    operations = operations.filter((item) => item.id !== id);
    shown.delete(id);
    return operations.length
      ? { actions: [Actions.updateFloatingOperationsButton], floatingOperationsButtonProps: button() }
      : { actions: [Actions.removeFloatingOperationsButton], floatingOperationsButtonPropsId: ID };
  },
});

/** What the portal is told to draw the button by; no actions when there is nothing to show. */
export const progressMessage = (items: TTranscript[]): IMessage & { actions: Actions[] } => {
  items.filter((item) => !ended(item)).forEach(({ id }) => shown.add(id));
  if (!shown.size) return { actions: [] };
  operations = items.filter(({ id }) => shown.has(id)).map(operation);
  if (operations.every(({ completed }) => completed)) shown.clear();
  // the portal adds a button it does not have, and updates only one it has
  return {
    actions: [Actions.addFloatingOperationsButton, Actions.updateFloatingOperationsButton],
    floatingOperationsButtonProps: button(),
  };
};
