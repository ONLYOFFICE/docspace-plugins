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

import { Button, ButtonSize, RoomIcon, Text } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useRef, useState } from "react";

import frame from "./AppFrame.module.css";
import styles from "./GuestRooms.module.css";
import { type TRoom, myRooms } from "./guest";
import { joinRoom } from "./joinRoom";
import { currentLanguage, t } from "./locales";
import { type TRoomMeetingStatus, roomMeeting } from "./meeting";
import { reasonText } from "./reason";
import { useSectionEdge } from "./sectionEdge";

const REFRESH_MS = 30_000;

/** The rooms whose meetings are looked at: each is a request, and the portal has a budget of them. */
const WATCHED = 20;

type TStatuses = Record<string, TRoomMeetingStatus | null>;

/** Which of the rooms' meetings run, asked one after another and again every half a minute while the page is seen. */
const useStatuses = (rooms: TRoom[] | null): TStatuses => {
  const [statuses, setStatuses] = useState<TStatuses>({});
  useEffect(() => {
    if (!rooms?.length) return;
    const controller = new AbortController();
    let timer = 0;
    const refresh = async () => {
      for (const { id } of document.hidden ? [] : rooms.slice(0, WATCHED)) {
        const status = await roomMeeting(id, controller.signal).then(
          (meeting) => meeting?.status ?? null,
          () => null,
        );
        if (controller.signal.aborted) return;
        setStatuses((all) => ({ ...all, [id]: status }));
      }
      timer = window.setTimeout(refresh, REFRESH_MS);
    };
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [rooms]);
  return statuses;
};

const RoomCard = ({ room, status, join }: { room: TRoom; status?: TRoomMeetingStatus | null; join: () => void }) => {
  const live = Boolean(status?.count);
  const names = status?.names ?? [];
  const extra = (status?.count ?? 0) - names.length;
  const people = `${new Intl.ListFormat(currentLanguage()).format(names)}${extra > 0 ? ` +${extra}` : ""}`;
  // until the meeting's state is known the button says what is true either way
  const action = t(live || status === undefined ? "meeting.join" : "meeting.start");
  return (
    <li className={live ? `${styles.card} ${styles.live}` : styles.card}>
      <div className={styles.head}>
        <div className={styles.icon}>
          <RoomIcon
            title={room.title}
            color={room.logo?.color ?? ""}
            logo={room.logo}
            showDefault={!room.logo?.medium && !room.logo?.cover}
            size="32px"
            radius="6px"
          />
        </div>
        <div className={styles.text}>
          <span className={styles.name} title={room.title}>
            {room.title}
          </span>
          {live && (
            <span className={styles.status} title={people}>
              <strong>{t("meeting.live")}</strong>
              {names.length ? ` · ${people}` : ""}
            </span>
          )}
        </div>
      </div>
      <Button
        scale
        primary={live}
        size={ButtonSize.small}
        label={action}
        aria-label={`${action}: ${room.title}`}
        onClick={join}
      />
    </li>
  );
};

/** The meetings' page of a guest of the portal: the rooms shared with them, each with its meeting. */
export const GuestRooms = () => {
  const { showToast } = usePluginActions();
  const page = useRef<HTMLDivElement>(null);
  const edge = useSectionEdge(page);
  const [rooms, setRooms] = useState<TRoom[] | null>(null);
  const [failure, setFailure] = useState("");
  const statuses = useStatuses(rooms);

  useEffect(() => {
    let gone = false;
    myRooms().then(
      (list) => !gone && setRooms(list),
      (e) => !gone && setFailure(reasonText(e)),
    );
    return () => {
      gone = true;
    };
  }, []);

  const join = async (id: TRoom["id"]) => {
    const problem = await joinRoom(id);
    if (problem) showToast({ type: ToastType.error, title: problem });
  };

  const note = failure
    ? t("failed").replace("{error}", failure)
    : !rooms
      ? t("loading")
      : t(rooms.length ? "guest.hint" : "guest.empty");

  return (
    <div id="meet-page" ref={page} className={frame.page} style={edge} data-testid="meet-guest-rooms">
      <div className={frame.bar}>
        <h1 className={frame.title}>{t("name")}</h1>
      </div>
      <div className={rooms?.length ? styles.body : `${styles.body} ${styles.alone}`}>
        <Text fontSize="13px" lineHeight="20px" color="color-mix(in srgb, var(--text-color, #333) 76%, var(--background-color, #fff))">
          {note}
        </Text>
        {rooms?.length ? (
          <ul className={styles.rooms}>
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} status={statuses[room.id]} join={() => void join(room.id)} />
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
};
