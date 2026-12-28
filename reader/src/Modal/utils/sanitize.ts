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

const MATHML_NS = "http://www.w3.org/1998/Math/MathML";

const CSS_COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/;
const CSS_STRING = /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?/;
const CSS_URL = /url\([^"'()]*\)/;
const MARKUP_WRAPPER = /<!--|-->|<!\[CDATA\[|\]\]>/;

const CSS_LITERAL = [CSS_COMMENT, CSS_STRING, CSS_URL]
  .map(({ source }) => source)
  .join("|");

const CSS_TOKEN = new RegExp(
  `(${CSS_LITERAL})|(${MARKUP_WRAPPER.source})|<(?![\\s=])`,
  "gi"
);

const cleanCss = (css: string) =>
  css.replace(CSS_TOKEN, (_token, literal?: string, wrapper?: string) => {
    if (literal) return literal.replace(/</g, "\\3c ");
    return wrapper ? "" : "< ";
  });

const isNeverShown = (node: Node) =>
  node.nodeType === Node.COMMENT_NODE ||
  (node instanceof Element &&
    node.namespaceURI === MATHML_NS &&
    node.localName.startsWith("annotation"));

DOMPurify.addHook("beforeSanitizeElements", (node) => {
  if (node instanceof HTMLStyleElement || node instanceof SVGStyleElement) {
    node.textContent = cleanCss(node.textContent ?? "");
    return;
  }

  Array.from(node.childNodes).forEach((child) => {
    if (isNeverShown(child)) child.remove();
  });
});

DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
  if (
    node instanceof SVGUseElement &&
    data.attrName.endsWith("href") &&
    !data.attrValue.startsWith("#")
  ) {
    data.keepAttr = false;
  }
});

export const sanitizeBookHtml = (html: string) =>
  DOMPurify.sanitize(html, {
    FORCE_BODY: true,
    ADD_TAGS: ["use"],
    FORBID_TAGS: ["form", "input", "button", "select", "textarea", "area"],
  });
