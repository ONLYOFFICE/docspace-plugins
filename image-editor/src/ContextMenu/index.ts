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

import { Devices, FilesType, IContextMenuItem, FilesSecurity } from "@onlyoffice/docspace-plugin-sdk";
import imageEditorPlugin from "../ImageEditor";
import { supportedFormats } from "../properties.json";
import { i18n } from "../locales";

const canEncodeWebp = document
  .createElement("canvas")
  .toDataURL("image/webp")
  .startsWith("data:image/webp;");

export const contextMenuItem: () => IContextMenuItem = () => {
  return {
    key: "image-editor-context-menu-item",
    label: i18n.t("context_menu_edit_image"),
    onClick: (id: number) => imageEditorPlugin.openFile(id),
    icon: "image-editor.svg",
    fileType: [FilesType.image],
    devices: [Devices.desktop, Devices.mobile, Devices.tablet],
    fileExt: supportedFormats.filter((ext) => ext !== ".webp" || canEncodeWebp),
    itemSecurity: [FilesSecurity.Edit],
  };
};
