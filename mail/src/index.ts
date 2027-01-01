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
  type IArticleNavigationItem,
  type IArticleNavigationPlugin,
  type IPlugin,
  PluginLocale,
  PluginStatus,
  Section,
  UserRole,
} from "@onlyoffice/docspace-plugin-sdk";

import { CalendarPage, MailPage } from "./AppFrame";
import { APPS, type TApp } from "./apps";
import { currentLocale, setLocale, t } from "./locales";
import { isAbsent } from "./service";
import { watchTheme } from "./theme";

const PAGES = { mail: MailPage, calendar: CalendarPage } as const;

// Only in the main sidebar, and not for guests of the portal: mail gives them no mailbox, so their entry would open a
// refusal.
const pageItem = (app: TApp): IArticleNavigationItem => ({
  key: APPS[app].key,
  label: t(APPS[app].name),
  icon: APPS[app].icon,
  component: PAGES[app],
  appears: [Section.Files],
  usersTypes: [UserRole.owner, UserRole.fullAdmin, UserRole.roomAdmin, UserRole.user],
  // the app's card on the Home page
  dashboardCard: { description: t(APPS[app].desc) },
});

const ALL = Object.keys(APPS) as TApp[];

class Mail implements IPlugin, IArticleNavigationPlugin {
  status: PluginStatus = PluginStatus.active;

  articleNavigationItems: Map<string, IArticleNavigationItem> = new Map();

  // registered here, not at module scope: the language is set only after the bundle runs
  onLoadCallback = async (): Promise<void> => {
    // on by default, also where the installation has no mail: the portal then draws nothing of a hidden plugin
    this.status = (await isAbsent()) ? PluginStatus.hide : PluginStatus.active;
    if (this.status === PluginStatus.hide) return;
    for (const app of ALL) this.addArticleNavigationItem(pageItem(app));
    watchTheme();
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
    for (const app of ALL)
      if (this.articleNavigationItems.has(APPS[app].key)) this.updateArticleNavigationItem(pageItem(app));
  };

  getLanguage = (): PluginLocale => currentLocale();

  addArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };

  getArticleNavigationItems = (): Map<string, IArticleNavigationItem> => this.articleNavigationItems;

  updateArticleNavigationItem = (item: IArticleNavigationItem): void => {
    this.articleNavigationItems.set(item.key, item);
  };
}

const plugin = new Mail();

export default plugin;
