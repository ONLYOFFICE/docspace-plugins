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

import { useLayoutEffect, useRef, useState } from "react";

import styles from "./Frame.module.css";

type TFrameProps = {
  /** Where the frame opens: an address on the portal's own host. */
  src: string;
  title: string;
  allow?: string;
};

/** Space left under the frame: the page must not scroll because of it. */
const BOTTOM = 8;

/** The service's own interface, filling the page from where it starts down to the bottom of the window. */
const Frame = ({ src, title, allow }: TFrameProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const fit = () => {
      const top = box.current?.getBoundingClientRect().top ?? 0;
      setHeight(Math.max(320, window.innerHeight - top - BOTTOM));
    };
    fit();
    window.addEventListener("resize", fit);
    // the portal's header and banners change height after the page is shown
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, []);

  return (
    <div ref={box} className={styles.box} style={height ? { height } : undefined}>
      <iframe className={styles.frame} src={src} title={title} allow={allow} referrerPolicy="same-origin" />
    </div>
  );
};

export default Frame;
