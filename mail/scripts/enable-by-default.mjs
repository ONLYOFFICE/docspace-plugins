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

// `"enabled": true` in the archive's config.json: a system plugin with it is on in every portal whose administrator has
// not switched it off. The SDK's build-docspace-plugin does not write the field. A portal drops it from a plugin that
// is uploaded by hand.

import { readFile, writeFile } from "node:fs/promises";
import JSZip from "jszip";

const ARCHIVE = new URL("../dist/plugin.zip", import.meta.url);

const zip = await JSZip.loadAsync(await readFile(ARCHIVE));
const manifest = JSON.parse(await zip.file("config.json").async("string"));
zip.file("config.json", JSON.stringify({ ...manifest, enabled: true }, null, 2));
await writeFile(ARCHIVE, await zip.generateAsync({ type: "nodebuffer" }));
