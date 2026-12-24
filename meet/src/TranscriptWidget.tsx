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

import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit";
import { useCurrentFile } from "@onlyoffice/docspace-plugin-sdk/react";
import { useSyncExternalStore } from "react";

import { transcriptText, transcripts, watchTranscripts } from "./transcripts";
import styles from "./TranscriptWidget.module.css";

/** A card on a video's Metadata tab: how far the transcript the person asked for is, and then the document. */
export function TranscriptWidget() {
  const file = useCurrentFile();
  const items = useSyncExternalStore(watchTranscripts, transcripts);
  // the newest first
  const item = file ? items.find((one) => String(one.file) === String(file.id)) : undefined;
  if (!item) return null;

  const text = transcriptText(item);
  const percent = item.state === "ready" ? 100 : item.state === "working" ? (item.percent ?? 0) : null;

  return (
    <section className={styles.card} data-testid="meet-transcript-status">
      <span role="status">{text}</span>
      {percent !== null ? (
        <div className={styles.track} role="progressbar" aria-label={text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className={styles.done} style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      {item.state === "saved" && item.document ? (
        <Link href={`/doceditor?fileId=${item.document}`} target={LinkTarget.blank} rel="noopener" color="accent" fontWeight={600}>
          {`${item.title.replace(/\.[^.]+$/, "")} transcript.docx`}
        </Link>
      ) : null}
    </section>
  );
}
