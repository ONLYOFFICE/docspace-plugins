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
  UsersType,
} from "@onlyoffice/docspace-plugin-sdk";

import AppFrame from "./AppFrame";
import { withPortalLook } from "./frame";
import { currentLocale, setLocale, t } from "./locales";
import { fileMeeting, inviteRoomContacts, roomMeeting } from "./meeting";
import { MeetingDialog, request } from "./MeetingDialog";
import { RoomMeetingWidget } from "./RoomMeetingWidget";
import { THEME_EVENT, menuIcon, watchTheme } from "./theme";

/** The page's address is /p/meet: unique among every plugin a portal has. */
const KEY = "meet";
const ROOM_MEETING_WIDGET = "meet-room-meeting";

/** A guest of the portal has no meetings of its rooms (the gate refuses guests). */
const MEMBERS = [UsersType.owner, UsersType.docSpaceAdmin, UsersType.roomAdmin, UsersType.user];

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
 *  room's meeting, or starts it and invites the room's people as the room's card does. */
const roomMeetingItem = (): IContextMenuItem => ({
  key: "meet-room",
  label: t("meeting.room"),
  icon: menuIcon(),
  fileType: [FilesType.room],
  usersTypes: MEMBERS,
  placement: "top",
  onItemClick: async (id: string | number): Promise<IMessage> => {
    const tab = window.open("about:blank", "_blank");
    try {
      const meeting = await roomMeeting(id);
      if (!meeting) throw new Error("no access");
      if (tab) {
        tab.opener = null;
        tab.location.replace(withPortalLook(meeting.url));
      } else window.location.assign(withPortalLook(meeting.url));
      if (!meeting.status?.count && !(await inviteRoomContacts(id).catch(() => false))) {
        return { actions: [Actions.showToast], toastProps: [{ type: ToastType.error, title: t("meeting.inviteIncomplete") }] };
      }
      return { actions: [] };
    } catch (e) {
      tab?.close();
      return {
        actions: [Actions.showToast],
        toastProps: [{ type: ToastType.error, title: `${t("meeting.failed")}${String((e as Error)?.message || e)}` }],
      };
    }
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
      const { url } = await fileMeeting(id);
      if (tab) {
        tab.opener = null;
        tab.location.replace(withPortalLook(url));
      } else window.location.assign(withPortalLook(url));
      return { actions: [] };
    } catch (e) {
      tab?.close();
      return {
        actions: [Actions.showToast],
        toastProps: [{ type: ToastType.error, title: `${t("meeting.failed")}${String((e as Error)?.message || e)}` }],
      };
    }
  },
});

/** "+" → Meeting: the meeting of the room the person is in. */
const createItem = (): IMainButtonItem => ({
  key: "meet-create",
  label: t("create.meeting"),
  icon: menuIcon(),
  usersType: MEMBERS,
  onItemClick: (folderId: string | number): IMessage => {
    request.folderId = folderId;
    return {
      actions: [Actions.showModal],
      modalDialogProps: {
        dialogHeader: t("dialog.meeting"),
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
      this.updateMainButtonItem(createItem());
      return { actions: [Actions.updateContextMenuItems, Actions.updateMainButtonItems] };
    },
  });

  // registered here, not at module scope: the language is set only after the bundle runs
  onLoadCallback = async (): Promise<void> => {
    this.addArticleNavigationItem(pageItem());
    this.addContextMenuItem(meetingItem());
    this.addContextMenuItem(roomMeetingItem());
    this.addMainButtonItem(createItem());
    this.addEventListenerItem(this.themeListener());
    watchTheme();
    this.addInfoPanelWidgetItem({
      key: ROOM_MEETING_WIDGET,
      component: RoomMeetingWidget,
      filesType: [FilesType.room],
      tabs: ["info_members", "info_details"],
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
