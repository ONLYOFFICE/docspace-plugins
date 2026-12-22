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

import { describe, expect, it } from "vitest";

import { meetLanguage } from "./frame";

describe("meetLanguage", () => {
  it.each([
    ["ar-SA", "ar"],
    ["az", "az"],
    ["bg", "bg"],
    ["cs", "cs"],
    ["de", "de"],
    ["el-GR", "el"],
    ["en", "en"],
    ["es", "es"],
    ["fi", "fi"],
    ["fr", "fr"],
    ["hy-AM", "hy"],
    ["it", "it"],
    ["ja-JP", "ja"],
    ["ko-KR", "ko"],
    ["lo-LA", "lo"],
    ["lv", "lv"],
    ["nl", "nl"],
    ["pl", "pl"],
    ["pt", "pt"],
    ["pt-BR", "pt-BR"],
    ["ro", "ro"],
    ["ru", "ru"],
    ["si", "si"],
    ["sk", "sk"],
    ["sl", "sl"],
    ["sq-AL", "sq"],
    ["sr-Cyrl-RS", "sr"],
    ["sr-Latn-RS", "sr-Latn"],
    ["tr", "tr"],
    ["uk-UA", "uk"],
    ["vi", "vi"],
    ["zh-CN", "zh-CN"],
  ])("gives the meetings the portal's %s as %s", (culture, code) => {
    expect(meetLanguage(culture)).toBe(code);
  });

  it("takes Chinese by its region and English for a language the meetings do not have", () => {
    expect(meetLanguage("zh-Hant-HK")).toBe("zh-TW");
    expect(meetLanguage("xx-YY")).toBe("en");
    expect(meetLanguage("")).toBe("en");
  });
});
