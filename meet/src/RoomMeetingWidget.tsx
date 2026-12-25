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

import { Avatar, AvatarRole, AvatarSize, Button, ButtonSize } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { useCurrentFile, usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useRef, useState } from "react";

import { withPortalLook } from "./frame";
import { currentLanguage, t } from "./locales";
import { MeetingSettingsDialog, settingsRequest } from "./MeetingSettingsDialog";
import { inviteRoomContacts, roomMeeting } from "./meeting";
import { poll } from "./poll";
import { BLOCKED, reasonText } from "./reason";
import styles from "./RoomMeetingWidget.module.css";

const REFRESH_MS = 15_000;

/** The meetings' icon (as in the sidebar), in the colour of its parent. */
const MeetIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "none", color: "var(--accent-main)" }}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M2.5 3H8.5A2.5 2.5 0 0 1 11 5.5V10.5A2.5 2.5 0 0 1 8.5 13H2.5A2.5 2.5 0 0 1 0 10.5V5.5A2.5 2.5 0 0 1 2.5 3ZM2.5 5H8.5A.5.5 0 0 1 9 5.5V10.5A.5.5 0 0 1 8.5 11H2.5A.5.5 0 0 1 2 10.5V5.5A.5.5 0 0 1 2.5 5ZM12 6.6L15 4.6A.65.65 0 0 1 16 5.1V10.9A.65.65 0 0 1 15 11.4L12 9.4Z"
    />
  </svg>
);

/** A card on a room's info panel, as in Digital Workspace (integrations/docspace-actions RoomMeetingWidget): the room's
 *  meeting, who is in it and for how long; "Start meeting" opens it and invites the room's people through the chat. */
export function RoomMeetingWidget() {
  const room = useCurrentFile();
  if (room?.id == null) return null;
  return <MeetingCard key={room.id} id={room.id} />;
}

function MeetingCard({ id }: { id: string | number }) {
  const [meeting, setMeeting] = useState<Awaited<ReturnType<typeof roomMeeting>>>(null);
  const { showModal, showToast } = usePluginActions();
  const sending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const result = await roomMeeting(id, controller.signal);
        if (!controller.signal.aborted) setMeeting(result);
      } catch (e) {
        if (!controller.signal.aborted) setMeeting((previous) => previous && { ...previous, status: null });
        throw e;
      }
    };
    const stop = poll(refresh, REFRESH_MS);
    return () => {
      controller.abort();
      stop();
    };
  }, [id]);

  if (!meeting) return null;
  const { status, url } = meeting;
  const active = Boolean(status?.count);
  const language = currentLanguage();
  const elapsed = status?.startedAt ? Math.max(0, Math.floor((Date.now() - status.startedAt) / 60_000)) : null;
  const names = status?.names ?? [];
  const extra = (status?.count ?? 0) - names.length;

  const openSettings = () => {
    if (!meeting.settings) return;
    settingsRequest.roomId = id;
    settingsRequest.settings = meeting.settings;
    settingsRequest.joinBeforeHostAvailable = meeting.joinBeforeHostAvailable;
    settingsRequest.saved = (settings) => setMeeting((previous) => previous && { ...previous, settings });
    showModal({
      dialogHeader: t("settings.title"),
      dialogBodyComponent: MeetingSettingsDialog,
      autoMaxWidth: true,
      autoMaxHeight: true,
    });
  };

  const startMeeting = async () => {
    if (sending.current) return;
    // opened within the click, so no pop-up blocker stops it
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      showToast({ type: ToastType.error, title: `${t("meeting.failed")}${reasonText(new Error(BLOCKED))}` });
      return;
    }
    tab.opener = null;
    tab.location.replace(withPortalLook(url));
    sending.current = true;
    try {
      const sent = await inviteRoomContacts(id).catch(() => false);
      if (!sent) showToast({ type: ToastType.error, title: t("meeting.inviteIncomplete") });
    } finally {
      sending.current = false;
    }
  };

  return (
    <section aria-label={t("meeting.room")} className={styles.card} data-testid="meet-room-meeting">
      <div className={styles.heading}>
        <MeetIcon />
        {/* The card is a room's: "Room meeting", not the folder dialog's "Meeting of this folder". */}
        <strong>{t(active ? "meeting.live" : "meeting.room")}</strong>
        {active && elapsed !== null ? (
          <span className={styles.elapsed}>
            {new Intl.NumberFormat(language, { style: "unit", unit: "minute" }).format(elapsed)}
          </span>
        ) : null}
      </div>
      {active && names.length ? (
        <div className={styles.people}>
          <div aria-hidden="true" className={styles.avatars}>
            {names.map((name) => (
              <div key={name} className={styles.avatar}>
                <Avatar size={AvatarSize.min} role={AvatarRole.none} noClick userName={name} />
              </div>
            ))}
          </div>
          <span>
            {new Intl.ListFormat(language).format(names)}
            {extra > 0 ? ` +${new Intl.NumberFormat(language).format(extra)}` : ""}
          </span>
        </div>
      ) : null}
      <Button
        primary
        scale
        size={ButtonSize.normal}
        label={t(active ? "meeting.join" : "meeting.start")}
        onClick={active ? () => window.open(withPortalLook(url), "_blank", "noopener") : startMeeting}
      />
      {meeting.mayEdit ? (
        <Button
          scale
          size={ButtonSize.normal}
          label={t("settings.title")}
          testId="meet-room-meeting-settings"
          onClick={openSettings}
        />
      ) : null}
    </section>
  );
}
