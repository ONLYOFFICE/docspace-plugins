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

import { Button, ButtonSize, Text, TextInput } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useState } from "react";

import { withPortalLook } from "./frame";
import { t, tf } from "./locales";
import { folderMeeting } from "./meeting";
import { reasonText } from "./reason";

/** The room the dialog is about, with its name, or a folder outside the rooms: set by the "+" menu item right before it opens the dialog (a dialog opened from a
 *  class-side callback gets no current file). */
export const request: { folderId: string | number; room?: string } = { folderId: 0 };

/** "+" → Meeting, as in Digital Workspace (integrations/docspace-actions CreateDialog): the room's own meeting (a
 *  folder's outside the rooms), the same address every time, to join or to copy. */
export function MeetingDialog() {
  const { folderId, room } = request;
  const { closeModal, showToast } = usePluginActions();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    folderMeeting(folderId).then(
      (u) => alive && setUrl(u),
      (e) => alive && setError(tf("failed", { error: reasonText(e) })),
    );
    return () => {
      alive = false;
    };
  }, [folderId]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast({ type: ToastType.success, title: t("meeting.copied") });
    } catch {
      showToast({ type: ToastType.error, title: url });
    }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 440, maxWidth: "100%", gap: 12 }}>
      <Text fontSize="13px">{room ?? t("meeting.about")}</Text>
      <TextInput type={"text" as never} value={url} isReadOnly scale aria-label={t(room ? "meeting.room" : "dialog.meeting")} onChange={() => undefined} />
      {error ? (
        <Text fontSize="13px" color="var(--input-error-color, #f24724)">
          {error}
        </Text>
      ) : null}
      <div style={{ display: "flex", gap: 8 }}>
        <Button
          primary
          scale
          size={ButtonSize.normal}
          label={t("meeting.join")}
          isDisabled={!url}
          onClick={() => {
            window.open(withPortalLook(url), "_blank", "noopener");
            closeModal();
          }}
        />
        <Button scale size={ButtonSize.normal} label={t("meeting.copy")} isDisabled={!url} onClick={copy} />
      </div>
    </div>
  );
}
