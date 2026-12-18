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

import { PluginLocale } from "@onlyoffice/docspace-plugin-sdk";

import tables from "./i18n.json";

/**
 * The texts are Digital Workspace's own (its integrations/i18n tables, sections "docspace-plugin" and
 * "docspace-actions"), copied with every language it has by scripts/dw-i18n.py, so the chat reads the same in both.
 * English is the source and the fallback; t() accepts only its keys.
 */
export type TStrings = (typeof tables)["en"];
export type TKey = keyof TStrings;

const all = tables as Record<string, Partial<TStrings>>;
const EN = tables.en;

let locale: PluginLocale = PluginLocale.EN_US;
let table: Partial<TStrings> = EN;

/** The portal's language: the exact culture, then its base language, then English. */
export const setLocale = (next: PluginLocale): void => {
  locale = next || PluginLocale.EN_US;
  table = all[locale] ?? all[locale.split("-")[0]] ?? EN;
};

export const currentLocale = (): PluginLocale => locale;

/** The portal's language as given, for numbers and lists. */
export const currentLanguage = (): string => locale;

export const t = (key: TKey): string => table[key] ?? EN[key];

/** t() with placeholders: every {name} filled from `values`, a missing one left as it is. */
export const tf = (key: TKey, values: Record<string, string | number>): string =>
  t(key).replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
