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

import { Button, ButtonSize, ComboBox, FieldContainer, Text, Textarea } from "@onlyoffice/apps-ui-kit";
import { ToastType } from "@onlyoffice/docspace-plugin-sdk";
import { usePluginAPI, usePluginActions } from "@onlyoffice/docspace-plugin-sdk/react";
import { useEffect, useState } from "react";

import { NOT_SIGNED_IN, peopleByIds, rooms, sendMessage } from "./chatApi";
import { t, tf } from "./locales";
import { type TTarget, chatText, peerIds, targetsOf } from "./targets";

/**
 * "Send to chat" on a file, as in Digital Workspace (integrations/docspace-actions SendDialog): a conversation or a
 * room of the person's chat, a note, and the file as a view-only link that opens for people of the portal only.
 */

/** The file the dialog sends: set by the context menu item right before it opens the dialog (a dialog opened from a
 *  class-side callback gets no current file). */
export const request: { fileId: string | number } = { fileId: 0 };

type TShare = { access?: number; sharedTo?: { shareLink?: string; internal?: boolean; isExpired?: boolean } };
type TApi = ReturnType<typeof usePluginAPI>;

const listOf = <T,>(v: T[] | { items?: T[] } | undefined | null): T[] =>
  Array.isArray(v) ? v : Array.isArray(v?.items) ? v.items : [];

/** The link that goes with the file: a view-only link that opens for people signed in to the portal only (the file's
 *  own internal link, or one made now, named WORKSPACE_LINK), never its public link; where the person may not make
 *  links, the file's address in the portal (it opens for those who already have access). */
const WORKSPACE_LINK = "Workspace link";
async function workspaceLink(api: TApi, fileId: string | number, webUrl: string): Promise<string> {
  const unwrap = <T,>(r: T | { response?: T }): T | undefined =>
    r && typeof r === "object" && "response" in r ? (r as { response?: T }).response : (r as T);
  try {
    const links = listOf(
      unwrap(await api.get<TShare[] | { items?: TShare[] } | { response?: TShare[] }>(`/files/file/${fileId}/links`)) as
        | TShare[]
        | { items?: TShare[] },
    );
    const own = links.find((l) => l.access === 2 && l.sharedTo?.internal && !l.sharedTo?.isExpired && l.sharedTo?.shareLink);
    if (own?.sharedTo?.shareLink) return own.sharedTo.shareLink;
    const made = unwrap(
      await api.put<TShare | { response?: TShare }>(`/files/file/${fileId}/links`, {
        access: 2,
        primary: false,
        internal: true,
        title: WORKSPACE_LINK,
      }),
    );
    if (made?.sharedTo?.shareLink) return made.sharedTo.shareLink;
  } catch {
    // no right to make links here: the portal's own address of the file
  }
  if (webUrl) return webUrl;
  throw new Error("no link to the file");
}

export function SendDialog() {
  const { fileId } = request;
  const api = usePluginAPI();
  const { closeModal, showToast } = usePluginActions();
  const [targets, setTargets] = useState<TTarget[] | null>(null);
  const [target, setTarget] = useState<TTarget | null>(null);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [webUrl, setWebUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const explain = (e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === NOT_SIGNED_IN) return tf("notSignedIn", { app: t("app.chat") });
    return tf("failed", { error: msg });
  };

  useEffect(() => {
    let alive = true;
    api
      .get<{ title: string; webUrl?: string }>(`/files/file/${fileId}`)
      .then((f) => {
        if (!alive) return;
        setTitle(f.title);
        setWebUrl(f.webUrl ?? "");
      })
      .catch(() => alive && setTitle(`#${fileId}`));
    rooms()
      .then(async (list) => [list, await peopleByIds(peerIds(list))] as const)
      .then(([list, who]) => {
        if (!alive) return;
        const found = targetsOf(list, who);
        setTargets(found);
        setTarget(found[0] ?? null);
      })
      .catch((e) => alive && setError(explain(e)));
    return () => {
      alive = false;
    };
    // the dialog is opened anew for every request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async () => {
    if (!target) return;
    setBusy(true);
    setError("");
    try {
      const link = await workspaceLink(api, fileId, webUrl);
      await sendMessage(target.id, chatText(text, title, link));
      showToast({ type: ToastType.success, title: tf("done.chat", { target: target.label }) });
      closeModal();
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  };

  const options = (targets ?? []).map((x) => ({ key: x.id, label: x.label }));
  const selected = target ? { key: target.id, label: target.label } : { key: "", label: t("loading") };

  return (
    <div style={{ display: "flex", flexDirection: "column", width: 440, maxWidth: "100%", boxSizing: "border-box" }}>
      <Text fontSize="13px" style={{ marginBottom: 16, overflowWrap: "anywhere" }}>
        📄 {title}
      </Text>
      <FieldContainer isVertical labelVisible labelText={t("field.chat")}>
        {targets && targets.length === 0 ? (
          <Text fontSize="13px">{t("empty")}</Text>
        ) : (
          <ComboBox
            options={options}
            selectedOption={selected}
            onSelect={(o: { key: string | number }) => setTarget((targets ?? []).find((x) => x.id === String(o.key)) ?? null)}
            scaledOptions
            scaled
            dropDownMaxHeight={240}
            isDisabled={!targets || busy}
          />
        )}
      </FieldContainer>
      <FieldContainer isVertical labelVisible labelText={t("field.message")}>
        {/* a block box: the kit's Textarea wrapper has no width of its own, so as a flex item it shrank to a 1px line
            that still took the typing */}
        <div style={{ display: "block", width: "100%" }}>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} heightTextArea="72px" isDisabled={busy} />
        </div>
      </FieldContainer>
      <Text fontSize="12px" color="var(--text-secondary-color, #a3a9ae)" style={{ marginBottom: 16 }}>
        {t("linkNote")}
      </Text>
      {error ? (
        <Text fontSize="13px" color="var(--input-error-color, #f24724)" style={{ marginBottom: 16 }}>
          {error}
        </Text>
      ) : null}
      <div style={{ display: "flex", gap: 8 }}>
        <Button primary scale size={ButtonSize.normal} label={t("button.chat")} isLoading={busy} isDisabled={!target} onClick={send} />
        <Button scale size={ButtonSize.normal} label={t("button.cancel")} onClick={() => closeModal()} />
      </div>
    </div>
  );
}
