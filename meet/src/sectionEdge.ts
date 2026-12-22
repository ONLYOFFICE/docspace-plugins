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

import { type CSSProperties, type RefObject, useLayoutEffect, useState } from "react";

/**
 * Margins that take a page out to the edges of the portal's padded section, so that its bar stands where the portal's
 * own section header does, level with the logo. Measured, as in AppFrame: the padding differs by layout and version.
 */
export const useSectionEdge = (page: RefObject<HTMLElement | null>): CSSProperties => {
  const [edge, setEdge] = useState({ marginLeft: 0, marginRight: 0, marginTop: 0 });
  useLayoutEffect(() => {
    const fit = () => {
      const section = document.getElementById("section");
      const own = page.current?.getBoundingClientRect();
      if (!section || !own) return;
      const box = section.getBoundingClientRect();
      // a long list scrolls the page inside the section: how far is no part of where the page belongs
      const scrolled = page.current?.closest(".section-scroll")?.scrollTop ?? 0;
      setEdge((e) => {
        const next = {
          marginLeft: Math.round(Math.min(0, e.marginLeft - (own.left - box.left))),
          marginRight: Math.round(Math.min(0, e.marginRight - (box.right - own.right))),
          marginTop: Math.round(Math.min(0, e.marginTop - (own.top + scrolled - box.top))),
        };
        return next.marginLeft === e.marginLeft && next.marginRight === e.marginRight && next.marginTop === e.marginTop
          ? e
          : next;
      });
    };
    fit();
    // the portal animates into a page opened from the sidebar, so the first measurement can be off
    const late = window.setInterval(fit, 500);
    window.addEventListener("resize", fit);
    return () => {
      window.clearInterval(late);
      window.removeEventListener("resize", fit);
    };
  }, [page]);
  return edge;
};
