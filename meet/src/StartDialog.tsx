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

import { Button, ButtonSize, Text } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useState } from "react";

import { openMeeting, startRequest } from "./joinRoom";
import { t } from "./locales";
import { inviteRoomContacts } from "./meeting";
import { BLOCKED, reasonText } from "./reason";

/** Asks before a room's meeting is started from the room's menu: starting it invites everyone in the room. */
export function StartDialog() {
  // kept as it was when the dialog opened
  const [{ roomId, url, active }] = useState(() => ({ ...startRequest }));
  const { closeModal, showToast } = usePluginActions();
  const [inviting, setInviting] = useState(false);
  const enter = async () => {
    if (!openMeeting(url)) {
      showToast({
        type: ToastType.error,
        title: `${t("meeting.failed")}${reasonText(new Error(BLOCKED))}`,
      });
      return;
    }
    if (!active) {
      setInviting(true);
      const told = await inviteRoomContacts(roomId).catch(() => false);
      if (!told) showToast({ type: ToastType.error, title: t("meeting.inviteIncomplete") });
    }
    closeModal();
  };
  return (
    <div
      style={{ display: "flex", flexDirection: "column", width: 440, maxWidth: "100%", gap: 16 }}
    >
      <Text fontSize="13px">{t(active ? "meeting.live" : "meeting.confirm")}</Text>
      <div style={{ display: "flex", gap: 8 }}>
        <Button
          primary
          scale
          size={ButtonSize.normal}
          label={t(active ? "meeting.join" : "meeting.start")}
          isLoading={inviting}
          onClick={enter}
        />
        <Button
          scale
          size={ButtonSize.normal}
          label={t("settings.cancel")}
          isDisabled={inviting}
          onClick={closeModal}
        />
      </div>
    </div>
  );
}
