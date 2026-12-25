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

import { FilterType, type IMessage, SelectorType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect } from "react";

import { branded } from "./brand";
import { t } from "./locales";

/**
 * The portal's own file selector for the chat in a frame of this portal. The chat asks for it by postMessage
 * (`{cws: "selector", id, mode: "file" | "folder", name?}`) where in Digital Workspace it frames the selector page
 * `/cws-selector/`; the answer is that page's choice (`{cws: "selector", id, choice}`, no `choice` when cancelled):
 * `{type: "cws-file-selected", file: {id, title, fileExst}}` or `{type: "cws-folder-selected", id, title, path}`.
 * The chat then asks the portal's API itself: it is a page of the same portal.
 */

type TAsk = { cws?: string; id?: string; mode?: string; name?: string };

/** The rooms list: no file is saved there, as with the portal's own "Copy to". */
const roomsFolder = async (): Promise<string | number | undefined> => {
  try {
    const r = await fetch("/api/2.0/files/rooms?count=1", { credentials: "same-origin", headers: { Accept: "application/json" } });
    return r.ok ? ((await r.json()) as { response?: { current?: { id?: number } } }).response?.current?.id : undefined;
  } catch {
    return undefined;
  }
};

/** Answers the chat in `frame()` with the portal's selector while the calling component is mounted. */
export const useSelectorBridge = (frame: () => HTMLIFrameElement | null, labels: { fileHeader: string; file: string; folderHeader: string; folder: string }): void => {
  const { showSelector, closeSelector } = usePluginActions();
  useEffect(() => {
    const on = async (e: MessageEvent) => {
      const d = e.data as TAsk | null;
      const target = frame()?.contentWindow;
      if (e.origin !== window.location.origin || !target || e.source !== target || d?.cws !== "selector" || !d.id) return;
      const id = d.id;
      const answer = (choice?: unknown) => target.postMessage({ cws: "selector", id, choice }, window.location.origin);
      const done = (choice?: unknown): IMessage => {
        closeSelector();
        answer(choice);
        return { actions: [] };
      };
      const headerProps = { label: branded(d.mode === "folder" ? labels.folderHeader : labels.fileHeader), isCloseable: true };
      if (d.mode === "folder") {
        const rooms = await roomsFolder();
        showSelector({
          type: SelectorType.Files,
          props: {
            withHeader: true,
            headerProps,
            withBreadCrumbs: true,
            withSearch: true,
            withCreate: true,
            withCancelButton: true,
            submitButtonLabel: labels.folder,
            descriptionText: d.name ?? "",
            // as the portal's own "Copy to": not at the root, not on the rooms list, only where files may be added
            getIsDisabled: ({ isFirstLoad, isRoot, selectedItemId, selectedItemSecurity }) =>
              isFirstLoad ||
              isRoot ||
              (rooms !== undefined && String(selectedItemId) === String(rooms)) ||
              // the portal hands the folder's rights object here, though the SDK types it as the enum of their names
              !(selectedItemSecurity as unknown as Record<string, boolean> | undefined)?.Create,
            onSubmit: ({ selectedItemId, folderTitle, breadCrumbs }) =>
              done({
                type: "cws-folder-selected",
                id: selectedItemId,
                title: folderTitle,
                path: (breadCrumbs ?? []).map((b) => b.label).join(" / "),
              }),
            onCancel: () => done(),
          },
        });
        return;
      }
      showSelector({
        type: SelectorType.Files,
        props: {
          withHeader: true,
          headerProps,
          withBreadCrumbs: true,
          withSearch: true,
          withCancelButton: true,
          submitButtonLabel: labels.file,
          // files of every type, as the workspace's selector lists them
          filterParam: "ALL" as unknown as FilterType,
          getIsDisabled: ({ isFirstLoad, selectedFileInfo }) => isFirstLoad || !selectedFileInfo,
          onSubmit: ({ selectedFileInfo: f }) =>
            done(f ? { type: "cws-file-selected", file: { id: f.id, title: f.title, fileExst: f.fileExst } } : undefined),
          onCancel: () => done(),
        },
      });
    };
    const listener = (e: MessageEvent) => void on(e);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [frame, labels.fileHeader, labels.file, labels.folderHeader, labels.folder, showSelector, closeSelector]);
};

/** The selector's texts, Digital Workspace's own (its "selector" strings). */
export const SELECTOR_LABELS = () => ({
  fileHeader: t("select.fileHeader"),
  file: t("select.file"),
  folderHeader: t("select.folderHeader"),
  folder: t("select.folder"),
});
