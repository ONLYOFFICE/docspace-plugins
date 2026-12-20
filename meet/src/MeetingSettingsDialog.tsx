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

import { Button, ButtonSize, Text, ToggleButton } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useState } from "react";

import { t } from "./locales";
import { saveRoomMeetingSettings, type TRoomMeetingSettings } from "./meeting";

/** The room the dialog is about, set by the room's card right before it opens the dialog (a dialog gets no current
 *  file); `saved` tells the card what the gate stored. */
export const settingsRequest: {
  roomId: string | number;
  settings: TRoomMeetingSettings;
  joinBeforeHostAvailable: boolean;
  saved: (settings: TRoomMeetingSettings) => void;
} = {
  roomId: 0,
  settings: { lobby: true, startAudioMuted: false, startVideoMuted: false, joinBeforeHost: false },
  joinBeforeHostAvailable: false,
  saved: () => undefined,
};

/** One setting: its switch and, below it, what it does. */
function Setting(props: {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {/* The kit's switch has no size of its own (its label is absolute): the row gives it one. */}
      <div style={{ position: "relative", height: 20, display: "flex", alignItems: "center", flex: "0 0 auto" }}>
        <ToggleButton
          id={props.id}
          dataTestId={props.id}
          label={props.label}
          isChecked={props.checked}
          isDisabled={props.disabled}
          onChange={(event) => props.onChange(event.target.checked)}
        />
      </div>
      {props.hint ? (
        // Under the label, which starts after the kit's 28-pixel switch and its 8-pixel gap: the hint reads as the
        // label's, not as a line of its own under the switch.
        <div style={{ paddingInlineStart: 36 }}>
          <Text fontSize="12px" color="var(--text-secondary-color, var(--text-color))">
            {props.hint}
          </Text>
        </div>
      ) : null}
    </div>
  );
}

/** The settings of a room's meeting, for those who may edit the room: the waiting room, joining muted or without
 *  video, guests before the host. They apply to the people who join after they were saved. */
export function MeetingSettingsDialog() {
  const { roomId, joinBeforeHostAvailable, saved } = settingsRequest;
  const { closeModal, showToast } = usePluginActions();
  const [settings, setSettings] = useState<TRoomMeetingSettings>(settingsRequest.settings);
  const [saving, setSaving] = useState(false);
  const change = (patch: Partial<TRoomMeetingSettings>) =>
    setSettings((current) => {
      const next = { ...current, ...patch };
      // Guests before the host only without the waiting room: with it they would wait for nobody.
      return next.lobby ? { ...next, joinBeforeHost: false } : next;
    });
  const save = async () => {
    setSaving(true);
    try {
      const stored = await saveRoomMeetingSettings(roomId, settings);
      saved(stored);
      showToast({ type: ToastType.success, title: t("settings.saved") });
      closeModal();
    } catch {
      showToast({ type: ToastType.error, title: t("settings.failed") });
      setSaving(false);
    }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 440, maxWidth: "100%", gap: 16 }}>
      <Setting
        id="meet-settings-lobby"
        label={t("settings.lobby")}
        hint={t("settings.lobbyHint")}
        checked={settings.lobby}
        onChange={(lobby) => change({ lobby })}
      />
      <Setting
        id="meet-settings-audio"
        label={t("settings.audio")}
        checked={settings.startAudioMuted}
        onChange={(startAudioMuted) => change({ startAudioMuted })}
      />
      <Setting
        id="meet-settings-video"
        label={t("settings.video")}
        checked={settings.startVideoMuted}
        onChange={(startVideoMuted) => change({ startVideoMuted })}
      />
      {joinBeforeHostAvailable ? (
        <Setting
          id="meet-settings-early"
          label={t("settings.early")}
          hint={settings.lobby ? t("settings.earlyHint") : undefined}
          checked={settings.joinBeforeHost}
          disabled={settings.lobby}
          onChange={(joinBeforeHost) => change({ joinBeforeHost })}
        />
      ) : null}
      <Text fontSize="12px" color="var(--text-secondary-color, var(--text-color))">
        {t("settings.applies")}
      </Text>
      <div style={{ display: "flex", gap: 8 }}>
        <Button primary scale size={ButtonSize.normal} label={t("settings.save")} isLoading={saving} onClick={save} />
        <Button scale size={ButtonSize.normal} label={t("settings.cancel")} isDisabled={saving} onClick={closeModal} />
      </div>
    </div>
  );
}
