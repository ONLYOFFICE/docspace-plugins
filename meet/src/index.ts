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
  IArticleNavigationItem,
  IArticleNavigationPlugin,
  IPlugin,
  PluginLocale,
  PluginStatus,
  Section,
} from "@onlyoffice/docspace-plugin-sdk";

import Page from "./Page";
import { currentLocale, setLocale, t } from "./locales";

/** The page's address is /p/meet: unique among every plugin a portal has. */
const KEY = "meet";

const pageItem = (): IArticleNavigationItem => ({
  key: KEY,
  label: t("label"),
  icon: "icon-20.svg",
  component: Page,
  appears: [Section.Files],
});

class Meet implements IPlugin, IArticleNavigationPlugin {
  status: PluginStatus = PluginStatus.active;

  articleNavigationItems: Map<string, IArticleNavigationItem> = new Map();

  // registered here, not at module scope: the language is set only after the bundle runs
  onLoadCallback = async (): Promise<void> => {
    this.addArticleNavigationItem(pageItem());
  };

  updateStatus = (status: PluginStatus): void => {
    this.status = status;
  };

  getStatus = (): PluginStatus => this.status;

  setOnLoadCallback = (callback: () => Promise<void>): void => {
    this.onLoadCallback = callback;
  };

  // the label is captured when the item is built: rebuilt in the new language
  setLanguage = (language: PluginLocale): void => {
    setLocale(language);
    if (this.articleNavigationItems.has(KEY)) this.updateArticleNavigationItem(pageItem());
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

const plugin = new Meet();

export default plugin;
