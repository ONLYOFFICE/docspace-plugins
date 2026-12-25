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

/** The name the texts are written with. */
const OWN = "ONLYOFFICE";

let brand = OWN;

/** Reads the portal's own name (its white label) once; without an answer the texts keep theirs. */
export const loadBrand = async (): Promise<void> => {
  try {
    const response = await fetch("/api/2.0/settings", { credentials: "same-origin" });
    const { response: settings } = (await response.json()) as { response?: { logoText?: string } };
    brand = settings?.logoText?.trim() || OWN;
  } catch {
    // the texts keep their name
  }
};

/** A text with the portal's own name in it. */
export const branded = (text: string): string => text.split(OWN).join(brand);
