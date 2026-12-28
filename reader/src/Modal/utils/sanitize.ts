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

import DOMPurify from "dompurify";

const cleanCss = (css: string) =>
  css
    .replace(/<!--|-->|<!\[CDATA\[|\]\]>/g, "")
    .replace(/<(?![\s=])/g, "\\3c ");

DOMPurify.addHook("beforeSanitizeElements", (node) => {
  if (node instanceof HTMLStyleElement || node instanceof SVGStyleElement) {
    node.textContent = cleanCss(node.textContent ?? "");
    return;
  }

  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === Node.COMMENT_NODE) child.remove();
  });
});

export const sanitizeBookHtml = (html: string) =>
  DOMPurify.sanitize(html, { FORCE_BODY: true });
