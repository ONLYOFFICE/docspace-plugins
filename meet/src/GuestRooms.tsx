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
import { useEffect, useState } from "react";

import styles from "./GuestRooms.module.css";
import { type TRoom, myRooms } from "./guest";
import { joinRoom } from "./joinRoom";
import { t } from "./locales";

/** The meetings' page of a guest of the portal: the rooms shared with them, each with its meeting. */
export const GuestRooms = () => {
  const { showToast } = usePluginActions();
  const [rooms, setRooms] = useState<TRoom[] | null>(null);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let gone = false;
    myRooms().then(
      (list) => !gone && setRooms(list),
      (e) => !gone && setFailure(String((e as Error)?.message || e)),
    );
    return () => {
      gone = true;
    };
  }, []);

  const join = async (id: TRoom["id"]) => {
    const problem = await joinRoom(id);
    if (problem) showToast({ type: ToastType.error, title: problem });
  };

  return (
    <div id="meet-page" className={styles.page} data-testid="meet-guest-rooms">
      <h1 className={styles.title}>{t("name")}</h1>
      {failure ? (
        <Text fontSize="13px">{t("failed").replace("{error}", failure)}</Text>
      ) : !rooms ? (
        <Text fontSize="13px">{t("loading")}</Text>
      ) : (
        <>
          <Text fontSize="13px" color="var(--text-secondary, #555f65)">
            {t(rooms.length ? "guest.hint" : "guest.empty")}
          </Text>
          <ul className={styles.rooms}>
            {rooms.map((room) => (
              <li key={room.id} className={styles.room}>
                <span className={styles.name} title={room.title}>
                  {room.title}
                </span>
                <Button
                  size={ButtonSize.small}
                  label={t("meeting.join")}
                  aria-label={`${t("meeting.join")}: ${room.title}`}
                  onClick={() => void join(room.id)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};
