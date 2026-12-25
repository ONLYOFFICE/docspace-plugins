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
  FilesType,
  type IArticleNavigationItem,
  type IArticleNavigationPlugin,
  type IContextMenuItem,
  type IContextMenuPlugin,
  type Events,
  type IEventListenerItem,
  type IEventListenerPlugin,
  type IInfoPanelWidgetItem,
  type IInfoPanelWidgetPlugin,
  type IMainButtonItem,
  type IMainButtonPlugin,
  type IMessage,
  type IPlugin,
  PluginLocale,
  PluginStatus,
  Section,
  ToastType,
  UserRole,
} from "@onlyoffice/docspace-plugin-sdk";

import AppFrame from "./AppFrame";
import { withPortalLook } from "./frame";
import { currentLocale, setLocale, t } from "./locales";
import { enterRoom } from "./joinRoom";
import { fileMeeting, roomOfFolder } from "./meeting";
import { MeetingDialog, request } from "./MeetingDialog";
import { BLOCKED, reasonText } from "./reason";
import { RoomMeetingWidget } from "./RoomMeetingWidget";
import { StartDialog } from "./StartDialog";
import { TranscriptWidget } from "./TranscriptWidget";
import { progressMessage } from "./transcriptProgress";
import { THEME_EVENT, menuIcon, transcriptIcon, watchTheme } from "./theme";
import {
  TRANSCRIPTS_EVENT,
  VIDEOS,
  askTranscript,
  openTranscripts,
  refusalText,
  takeNews,
  transcriptText,
  transcripts,
  underWay,
} from "./transcripts";

/** The page's address is /p/meet: unique among every plugin a portal has. */
const KEY = "meet";
const ROOM_MEETING_WIDGET = "meet-room-meeting";
const TRANSCRIPT_WIDGET = "meet-transcript-status";

/** The portal's own people. A guest has only the meetings of their rooms: "Room meeting" and the room's card. (In the
 *  SDK's older UsersType `user` is the guest, and an ordinary user is `collaborator`.) */
const MEMBERS = [UserRole.owner, UserRole.fullAdmin, UserRole.roomAdmin, UserRole.user];

const pageItem = (): IArticleNavigationItem => ({
  key: KEY,
  label: t("name"),
  icon: "icon-20.svg",
  component: AppFrame,
  appears: [Section.Files],
  // the meetings' card on the Home page
  dashboardCard: { description: t("desc") },
});

/** "Room meeting" in a room's menu, which the room's header shows too (the SDK has no button of the header): joins the
 *  room's meeting, or asks whether to start it and invite the room's people. */
const roomMeetingItem = (): IContextMenuItem => ({
  key: "meet-room",
  label: t("meeting.room"),
  icon: menuIcon(),
  fileType: [FilesType.room],
  placement: "top",
  onItemClick: async (id: string | number): Promise<IMessage> => {
    const { ask, problem } = await enterRoom(id);
    if (problem) return { actions: [Actions.showToast], toastProps: [{ type: ToastType.error, title: problem }] };
    if (!ask) return { actions: [] };
    return {
      actions: [Actions.showModal],
      modalDialogProps: {
        dialogHeader: t("meeting.room"),
        dialogBodyComponent: StartDialog,
        autoMaxWidth: true,
        autoMaxHeight: true,
      },
    };
  },
});

/** Documents, spreadsheets, presentations and PDFs: what the editor opens, so what a meeting can present. */
const PRESENTABLE = [".docx", ".doc", ".odt", ".rtf", ".txt", ".xlsx", ".xls", ".ods", ".csv", ".pptx", ".ppt", ".odp", ".pdf"];

/** "Meeting with this document": the file's room's meeting, or the file's own, in a new tab. The tab is opened within
 *  the click, so no pop-up blocker stops it; its address follows the gate's answer. */
const meetingItem = (): IContextMenuItem => ({
  key: "meet-document",
  label: t("menu.meeting"),
  icon: menuIcon(),
  fileType: [FilesType.file],
  fileExt: PRESENTABLE,
  usersTypes: MEMBERS,
  onItemClick: async (id: string | number): Promise<IMessage> => {
    let tab: Window | null = null;
    try {
      tab = window.open("about:blank", "_blank");
      if (!tab) throw new Error(BLOCKED);
      const { url } = await fileMeeting(id);
      tab.opener = null;
      tab.location.replace(withPortalLook(url));
      return { actions: [] };
    } catch (e) {
      tab?.close();
      return {
        actions: [Actions.showToast],
        toastProps: [{ type: ToastType.error, title: `${t("meeting.failed")}${reasonText(e)}` }],
      };
    }
  },
});

const TRANSCRIPT = "meet-transcript";

const toast = (type: ToastType, title: string): IMessage => ({
  actions: [Actions.showToast],
  toastProps: [{ type, title }],
});

/** "Make a transcript" in a video's menu: the gate puts the video in its queue, and the document comes beside it. */
const transcriptItem = (): IContextMenuItem => ({
  key: TRANSCRIPT,
  label: t("transcript.make"),
  icon: transcriptIcon(),
  fileType: [FilesType.file, FilesType.video],
  fileExt: VIDEOS,
  usersTypes: MEMBERS,
  onItemClick: async (id: string | number): Promise<IMessage> => {
    const before = underWay().some((item) => String(item.file) === String(id));
    try {
      const item = await askTranscript(id);
      if (before && item) return toast(ToastType.info, transcriptText(item));
      return toast(ToastType.success, t("transcript.where"));
    } catch (e) {
      return toast(ToastType.error, refusalText(e));
    }
  },
});

/** How far a video's transcript is, in that video's own menu while it is under way. */
const progressItems = (): IContextMenuItem[] =>
  underWay().map((item) => ({
    key: `${TRANSCRIPT}-${item.id}`,
    label: transcriptText(item),
    icon: transcriptIcon(),
    fileType: [FilesType.file, FilesType.video],
    itemId: [item.file],
    onItemClick: (): IMessage => toast(ToastType.info, t("transcript.where")),
  }));

/** "+" → Meeting: the meeting of the room the person is in, also from a folder of it; outside the rooms, the folder's own. */
const createItem = (): IMainButtonItem => ({
  key: "meet-create",
  label: t("create.meeting"),
  icon: menuIcon(),
  usersType: MEMBERS,
  onItemClick: async (folderId: string | number): Promise<IMessage> => {
    const room = await roomOfFolder(folderId).catch(() => undefined);
    request.folderId = room?.id ?? folderId;
    request.room = room?.title;
    return {
      actions: [Actions.showModal],
      modalDialogProps: {
        dialogHeader: t(room ? "meeting.room" : "dialog.meeting"),
        dialogBodyComponent: MeetingDialog,
        autoMaxWidth: true,
        autoMaxHeight: true,
      },
    };
  },
});

class Meet
  implements
    IPlugin,
    IArticleNavigationPlugin,
    IContextMenuPlugin,
    IMainButtonPlugin,
    IInfoPanelWidgetPlugin,
    IEventListenerPlugin
{
  status: PluginStatus = PluginStatus.active;

  articleNavigationItems: Map<string, IArticleNavigationItem> = new Map();

  contextMenuItems: Map<string, IContextMenuItem> = new Map();

  mainButtonItems: Map<string, IMainButtonItem> = new Map();

  infoPanelWidgetItems: Map<string, IInfoPanelWidgetItem> = new Map();

  eventListenerItems: Map<string, IEventListenerItem> = new Map();

  /** The portal's theme changed: the menu items are drawn again with that theme's icon. The portal subscribes any
   *  event name as a window listener. */
  private themeListener = (): IEventListenerItem => ({
    key: "meet-theme",
    eventType: THEME_EVENT as Events,
    eventHandler: (): IMessage => {
      this.updateContextMenuItem(meetingItem());
      this.updateContextMenuItem(roomMeetingItem());
      this.drawTranscripts();
      this.updateMainButtonItem(createItem());
      return { actions: [Actions.updateContextMenuItems, Actions.updateMainButtonItems] };
    },
  });

  private transcripts = false;

  /** The transcripts' menu items anew: "Make a transcript", and one for every video whose transcript is under way. */
  private drawTranscripts = (): void => {
    if (!this.transcripts) return;
    for (const key of this.getContextMenuItemsKeys()) if (key.startsWith(TRANSCRIPT)) this.contextMenuItems.delete(key);
    [transcriptItem(), ...progressItems()].forEach(this.addContextMenuItem);
  };

  private transcriptsListener = (): IEventListenerItem => ({
    key: TRANSCRIPTS_EVENT,
    eventType: TRANSCRIPTS_EVENT as Events,
    eventHandler: (): IMessage => {
      this.drawTranscripts();
      const ended = takeNews();
      const progress = progressMessage(transcripts());
      return {
        ...progress,
        actions: [Actions.updateContextMenuItems, ...progress.actions, ...(ended.length ? [Actions.showToast] : [])],
        toastProps: ended.map((item) => ({
          type: item.state === "saved" ? ToastType.success : ToastType.warning,
          title: `${item.title}. ${transcriptText(item)}`,
        })),
      };
    },
  });

  // registered here, not at module scope: the language is set only after the bundle runs
  onLoadCallback = async (): Promise<void> => {
    const transcripts = await openTranscripts();
    // on by default, also where the installation has no meetings: the portal then draws nothing of a hidden plugin
    this.status = transcripts === "absent" ? PluginStatus.hide : PluginStatus.active;
    if (transcripts === "absent") return;
    this.addArticleNavigationItem(pageItem());
    this.addContextMenuItem(meetingItem());
    this.addContextMenuItem(roomMeetingItem());
    this.addMainButtonItem(createItem());
    this.addEventListenerItem(this.themeListener());
    this.addEventListenerItem(this.transcriptsListener());
    watchTheme();
    // the menu item is only where the gate has said that this installation makes transcripts
    this.transcripts = transcripts;
    this.drawTranscripts();
    // one under way from before is shown at once; the portal listens only after this callback
    if (underWay().length) setTimeout(() => window.dispatchEvent(new Event(TRANSCRIPTS_EVENT)), 1_000);
    this.addInfoPanelWidgetItem({
      key: ROOM_MEETING_WIDGET,
      component: RoomMeetingWidget,
      filesType: [FilesType.room],
      tabs: ["info_members", "info_details"],
    });
    this.addInfoPanelWidgetItem({
      key: TRANSCRIPT_WIDGET,
      component: TranscriptWidget,
      filesType: [FilesType.file, FilesType.video],
      filesExsts: VIDEOS,
      tabs: ["info_metadata"],
      usersTypes: MEMBERS,
    });
  };

  updateStatus = (status: PluginStatus): void => {
    this.status = status;
  };

  getStatus = (): PluginStatus => this.status;

  setOnLoadCallback = (callback: () => Promise<void>): void => {
    this.onLoadCallback = callback;
  };

  // the labels are captured when the items are built: rebuilt in the new language
  setLanguage = (language: PluginLocale): void => {
    setLocale(language);
    if (this.articleNavigationItems.has(KEY)) this.updateArticleNavigationItem(pageItem());
    if (this.contextMenuItems.size) {
      this.updateContextMenuItem(meetingItem());
      this.updateContextMenuItem(roomMeetingItem());
      this.drawTranscripts();
    }
    if (this.mainButtonItems.size) this.updateMainButtonItem(createItem());
  };

  getLanguage = (): PluginLocale => currentLocale();

  addArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };

  getArticleNavigationItems = (): Map<string, IArticleNavigationItem> => this.articleNavigationItems;

  updateArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };

  addContextMenuItem = (item: IContextMenuItem): void => {
    this.contextMenuItems.set(item.key, item);
  };

  getContextMenuItems = (): Map<string, IContextMenuItem> => this.contextMenuItems;

  getContextMenuItemsKeys = (): string[] => Array.from(this.contextMenuItems.keys());

  updateContextMenuItem = (item: IContextMenuItem): void => {
    this.contextMenuItems.set(item.key, item);
  };

  addMainButtonItem = (item: IMainButtonItem): void => {
    this.mainButtonItems.set(item.key, item);
  };

  getMainButtonItems = (): Map<string, IMainButtonItem> => this.mainButtonItems;

  updateMainButtonItem = (item: IMainButtonItem): void => {
    this.mainButtonItems.set(item.key, item);
  };

  addEventListenerItem = (item: IEventListenerItem): void => {
    this.eventListenerItems.set(item.key, item);
  };

  getEventListenerItems = (): Map<string, IEventListenerItem> => this.eventListenerItems;

  addInfoPanelWidgetItem = (item: IInfoPanelWidgetItem): void => {
    this.infoPanelWidgetItems.set(item.key, item);
  };

  getInfoPanelWidgetItems = (): Map<string, IInfoPanelWidgetItem> => this.infoPanelWidgetItems;

  updateInfoPanelWidgetItem = (item: IInfoPanelWidgetItem): void => {
    this.infoPanelWidgetItems.set(item.key, item);
  };
}

const plugin = new Meet();

export default plugin;
