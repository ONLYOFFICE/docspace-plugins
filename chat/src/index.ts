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
  type Events,
  FilesType,
  type IArticleBadgeItem,
  type IArticleBadgePlugin,
  type IArticleButtonItem,
  type IArticleButtonPlugin,
  type IArticleNavigationItem,
  type IArticleNavigationPlugin,
  type IContextMenuItem,
  type IContextMenuPlugin,
  type IEventListenerItem,
  type IEventListenerPlugin,
  type IInfoPanelItem,
  type IInfoPanelPlugin,
  type IInfoPanelWidgetItem,
  type IInfoPanelWidgetPlugin,
  type IMessage,
  type IPlugin,
  PluginLocale,
  PluginStatus,
  Section,
  UserRole,
} from "@onlyoffice/docspace-plugin-sdk";

import AppFrame from "./AppFrame";
import { loadBrand } from "./brand";
import { BADGES_EVENT, ROOMS_EVENT, badgeText, getCount, getRoomCounts } from "./counts";
import { keepsFrame } from "./frame";
import { currentLocale, setLocale, t } from "./locales";
import { Notifier } from "./Notifier";
import { ROOM_CHAT_TAB, RoomChatTab } from "./RoomChatTab";
import { RoomChatWidget } from "./RoomChatWidget";
import { loadUnreadRooms } from "./roomsBadge";
import { SendDialog, request } from "./SendDialog";
import { isAbsent } from "./service";
import { THEME_EVENT, menuIcon, watchTheme } from "./theme";

/** The page's address is /p/chat: unique among every plugin a portal has. */
const KEY = "chat";
const ROOM_CHAT_WIDGET = "chat-room-chat-card";

/** `badge` on a sidebar entry: drawn by a portal with module events (not in the SDK typings yet). */
type TBadgedItem = IArticleNavigationItem & { badge?: number | string };

/** A portal that draws badges calls setModuleEvents: then the count is a badge and the entry keeps its plain name;
 *  otherwise the count goes into the label, "Chat (12)". */
let badges = false;

const label = (): string => {
  const n = badges ? 0 : getCount();
  return n ? `${t("name")} (${badgeText(n)})` : t("name");
};

// Only in the main sidebar: the chat is no part of the portal settings or the accounts section.
const pageItem = (): TBadgedItem => ({
  key: KEY,
  label: label(),
  icon: "icon-20.svg",
  component: AppFrame,
  appears: [Section.Files],
  // the chat's card on the Home page
  dashboardCard: { description: t("desc") },
  ...(badges ? { badge: badgeText(getCount()) } : {}),
});

/** The rooms with unread messages in their chats, behind the badge of Rooms, and
 *  the number of those messages on each room in the list. No `onMarkAsRead`: the panel's button is shared with
 *  the new files, and marking those read must not clear messages the person never saw. */
const roomsBadge = (): IArticleBadgeItem => ({
  key: "chat-rooms-badge",
  section: "rooms",
  label: t("roomChat.title"),
  count: Object.keys(getRoomCounts()).length,
  rooms: getRoomCounts(),
  notifications: { onLoad: loadUnreadRooms },
});

/** "Send to chat" on a file: a view-only link to it in a conversation or a room of the person's chat. */
const sendItem = (): IContextMenuItem => ({
  key: "chat-send",
  label: t("menu.chat"),
  icon: menuIcon(),
  // the portal tells images and media (audio too, as `video`) from other files
  fileType: [FilesType.file, FilesType.image, FilesType.video],
  // a guest of the portal may not share its files (in the SDK's older UsersType `user` is the guest)
  usersTypes: [UserRole.owner, UserRole.fullAdmin, UserRole.roomAdmin, UserRole.user],
  onItemClick: (id: string | number): IMessage => {
    request.fileId = id;
    return {
      actions: [Actions.showModal],
      modalDialogProps: {
        dialogHeader: t("dialog.chat"),
        dialogBodyComponent: SendDialog,
        autoMaxWidth: true,
        autoMaxHeight: true,
      },
    };
  },
});

/** "Chat" tab of a room's info panel: the room's conversation with its members. */
const roomChatTab = (): IInfoPanelItem => ({
  key: ROOM_CHAT_TAB,
  subMenu: { name: t("tab.chat") },
  component: RoomChatTab,
  filesType: [FilesType.room],
  isHeaderVisible: true,
});

class Chat
  implements
    IPlugin,
    IArticleNavigationPlugin,
    IArticleButtonPlugin,
    IArticleBadgePlugin,
    IEventListenerPlugin,
    IContextMenuPlugin,
    IInfoPanelPlugin,
    IInfoPanelWidgetPlugin
{
  status: PluginStatus = PluginStatus.active;

  articleNavigationItems: Map<string, IArticleNavigationItem> = new Map();

  articleButtonItems: Map<string, IArticleButtonItem> = new Map();

  articleBadgeItems: Map<string, IArticleBadgeItem> = new Map();

  eventListenerItems: Map<string, IEventListenerItem> = new Map();

  contextMenuItems: Map<string, IContextMenuItem> = new Map();

  infoPanelItems: Map<string, IInfoPanelItem> = new Map();

  infoPanelWidgetItems: Map<string, IInfoPanelWidgetItem> = new Map();

  /** BADGES_EVENT: the count changed; the entry is drawn again with it. The portal subscribes any event name as a
   *  window listener and calls the handler without the event. */
  private badgeListener = (): IEventListenerItem => ({
    key: "chat-badge",
    eventType: BADGES_EVENT as Events,
    eventHandler: (): IMessage => {
      // the portal mounts the page again when its entry redraws: where the frame can be kept (frame.ts) that costs
      // nothing; elsewhere the chat would reload, so the entry waits until the person leaves (the bell then sends
      // the event again)
      if (!keepsFrame() && window.location.pathname.startsWith(`/p/${KEY}`)) return { actions: [] };
      const next = pageItem();
      const cur = this.articleNavigationItems.get(KEY) as TBadgedItem | undefined;
      if (!cur || (cur.label === next.label && cur.badge === next.badge)) return { actions: [] };
      this.updateArticleNavigationItem(next);
      return { actions: [Actions.updateArticleNavigationItems] };
    },
  });

  /** ROOMS_EVENT: the rooms with unread messages changed. Apart from badgeListener, which holds back while the chat's
   *  page is open: the badge of Rooms draws nothing of that page. */
  private roomsListener = (): IEventListenerItem => ({
    key: "chat-rooms",
    eventType: ROOMS_EVENT as Events,
    eventHandler: (): IMessage => {
      this.updateArticleBadgeItem(roomsBadge());
      return { actions: [Actions.updateArticleBadgeItems] };
    },
  });

  /** The portal's theme changed: the menu item is drawn again with that theme's icon. */
  private themeListener = (): IEventListenerItem => ({
    key: "chat-theme",
    eventType: THEME_EVENT as Events,
    eventHandler: (): IMessage => {
      this.updateContextMenuItem(sendItem());
      return { actions: [Actions.updateContextMenuItems] };
    },
  });

  /** Called by a portal that draws badges on sidebar entries, before onLoadCallback. */
  setModuleEvents = (): void => {
    badges = true;
  };

  // registered here, not at module scope: the language is set only after the bundle runs
  onLoadCallback = async (): Promise<void> => {
    // on by default, also where the installation has no chat: the portal then draws nothing of a hidden plugin
    this.status = (await isAbsent()) ? PluginStatus.hide : PluginStatus.active;
    if (this.status === PluginStatus.hide) return;
    this.addArticleNavigationItem(pageItem());
    this.addArticleButtonItem({ key: "chat-notifier", component: Notifier });
    this.addArticleBadgeItem(roomsBadge());
    this.addEventListenerItem(this.badgeListener());
    this.addEventListenerItem(this.roomsListener());
    this.addEventListenerItem(this.themeListener());
    watchTheme();
    void loadBrand();
    this.addContextMenuItem(sendItem());
    this.addInfoPanelItem(roomChatTab());
    this.addInfoPanelWidgetItem({
      key: ROOM_CHAT_WIDGET,
      component: RoomChatWidget,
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
    if (this.articleBadgeItems.size) this.updateArticleBadgeItem(roomsBadge());
    if (this.contextMenuItems.size) this.updateContextMenuItem(sendItem());
    if (this.infoPanelItems.size) this.updateInfoPanelItem(roomChatTab());
  };

  getLanguage = (): PluginLocale => currentLocale();

  addArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };

  getArticleNavigationItems = (): Map<string, IArticleNavigationItem> => this.articleNavigationItems;

  updateArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };

  addArticleButtonItem = (item: IArticleButtonItem): void => {
    this.articleButtonItems.set(item.key, item);
  };

  getArticleButtonItems = (): Map<string, IArticleButtonItem> => this.articleButtonItems;

  updateArticleButtonItem = (item: IArticleButtonItem): void => {
    this.articleButtonItems.set(item.key, item);
  };

  addArticleBadgeItem = (item: IArticleBadgeItem): void => {
    this.articleBadgeItems.set(item.key, item);
  };

  getArticleBadgeItems = (): Map<string, IArticleBadgeItem> => this.articleBadgeItems;

  updateArticleBadgeItem = (item: IArticleBadgeItem): void => {
    this.articleBadgeItems.set(item.key, item);
  };

  addEventListenerItem = (item: IEventListenerItem): void => {
    this.eventListenerItems.set(item.key, item);
  };

  getEventListenerItems = (): Map<string, IEventListenerItem> => this.eventListenerItems;

  addContextMenuItem = (item: IContextMenuItem): void => {
    this.contextMenuItems.set(item.key, item);
  };

  getContextMenuItems = (): Map<string, IContextMenuItem> => this.contextMenuItems;

  getContextMenuItemsKeys = (): string[] => Array.from(this.contextMenuItems.keys());

  updateContextMenuItem = (item: IContextMenuItem): void => {
    this.contextMenuItems.set(item.key, item);
  };

  addInfoPanelItem = (item: IInfoPanelItem): void => {
    this.infoPanelItems.set(item.key, item);
  };

  getInfoPanelItems = (): Map<string, IInfoPanelItem> => this.infoPanelItems;

  updateInfoPanelItem = (item: IInfoPanelItem): void => {
    this.infoPanelItems.set(item.key, item);
  };

  addInfoPanelWidgetItem = (item: IInfoPanelWidgetItem): void => {
    this.infoPanelWidgetItems.set(item.key, item);
  };

  getInfoPanelWidgetItems = (): Map<string, IInfoPanelWidgetItem> => this.infoPanelWidgetItems;

  updateInfoPanelWidgetItem = (item: IInfoPanelWidgetItem): void => {
    this.infoPanelWidgetItems.set(item.key, item);
  };
}

const plugin = new Chat();

export default plugin;
