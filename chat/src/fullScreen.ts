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

import { useEffect } from "react";

/** Above the portal's own layers (its aside and its toasts), as the portal's own media viewer. */
const LAYER = "1100";

/** Stretches a frame of the chat over the whole window, and back. */
export const stretch = (frame: HTMLIFrameElement, on: boolean): void => {
  if (!on) {
    frame.style.cssText = frame.dataset.cwsStyle ?? "";
    delete frame.dataset.cwsStyle;
    return;
  }
  if (frame.dataset.cwsStyle === undefined) frame.dataset.cwsStyle = frame.style.cssText;
  Object.assign(frame.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    width: `${document.documentElement.clientWidth}px`,
    height: `${window.innerHeight}px`,
    maxWidth: "none",
    margin: "0",
    borderRadius: "0",
    background: "transparent",
    zIndex: LAYER,
  });
  // an ancestor that makes its own frame of reference (a transform) moves a fixed box: put it back in the corner
  const placed = frame.getBoundingClientRect();
  if (placed.left || placed.top) {
    frame.style.left = `${-placed.left}px`;
    frame.style.top = `${-placed.top}px`;
  }
};

/**
 * While the chat shows a picture in its media viewer (`{ cws: "viewer", open }` from the frame), the frame covers
 * the portal, so the viewer takes the whole window as the portal's own does.
 */
export const useFullScreenViewer = (frame: () => HTMLIFrameElement | null): void => {
  useEffect(() => {
    let open = false;
    const fit = () => {
      const f = frame();
      if (open && f) stretch(f, true);
    };
    const onMessage = (event: MessageEvent) => {
      const f = frame();
      const data = event.data as { cws?: unknown; open?: unknown } | null;
      if (
        !f ||
        event.source !== f.contentWindow ||
        event.origin !== window.location.origin ||
        data?.cws !== "viewer"
      )
        return;
      open = data.open === true;
      stretch(f, open);
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("resize", fit);
      const f = frame();
      if (open && f) stretch(f, false);
    };
  }, [frame]);
};
