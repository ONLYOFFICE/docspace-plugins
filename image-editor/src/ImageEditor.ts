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

import plugin from ".";
import { Actions, ToastType } from "@onlyoffice/docspace-plugin-sdk";
import type {
  File as TFile,
  IMessage,
  IToast,
} from "@onlyoffice/docspace-plugin-sdk";
import { imageEditorModalDialogProps, saveExitButton, dialogBody } from "./Dialog";
import { i18n } from "./locales";
import colorPickerStyles from "tui-color-picker/dist/tui-color-picker.min.css?raw";
import colorPickerScript from "tui-color-picker/dist/tui-color-picker.min.js?raw";
import fileSaverScript from "file-saver/dist/FileSaver.min.js?raw";
import editorStyles from "tui-image-editor/dist/tui-image-editor.min.css?raw";
import editorScript from "tui-image-editor/dist/tui-image-editor.min.js?raw";

class ImageEditorPlugin {
  imageEditor: any;
  apiURL: string = "";
  currentFileId: number | null = null;
  saveRequestRunning: boolean = false;

  createAPIUrl = () => {
    const api = plugin.getAPI();

    this.apiURL = api.origin.replace(/\/+$/, "");

    const params = [api.proxy, api.prefix];

    if (this.apiURL) {
      params.forEach((part) => {
        if (!part) return;
        const newPart = part.trim().replace(/^\/+/, "");
        this.apiURL += newPart
          ? this.apiURL.length > 0 && this.apiURL[this.apiURL.length - 1] === "/"
            ? newPart
            : `/${newPart}`
          : "";
      });
    }
  };

  setAPIUrl = (url: string) => {
    this.apiURL = url;
  };

  getAPIUrl = () => {
    return this.apiURL;
  };

  saveFile = async (fileExst: string, viewUrl: string) => {
    const editor = this.imageEditor;
    const fileId = this.currentFileId;
    const graphics = editor?._graphics;
    if (!graphics?.canvasImage) return false;

    const format = getCanvasFormat(fileExst);
    if (format === "jpeg") graphics.getCanvas().backgroundColor = "#fff";

    const quality = format === "webp" && (await isLosslessWebp(viewUrl)) ? 1 : 0.92;
    const dataUrl = editor.toDataURL({ format, quality });
    if (!dataUrl.startsWith(`data:image/${format};`)) return false;

    this.saveRequestRunning = true;

    const blob = await dataURLToBlob(dataUrl);

    const file = new File([blob], `blob`, {
      type: "",
      lastModified: new Date().getTime(),
    });

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${this.apiURL}/files/${fileId}/update`, {
        method: "PUT",
        body: formData,
      });
      this.saveRequestRunning = false;
      return response.ok;
    } catch (e) {
      this.saveRequestRunning = false;
      console.log(e);
      return false;
    }
  };

  openFile = async (id: TFile | any) => {
    if (!this.apiURL) this.createAPIUrl();

    let file = id;

    if (!id.fileExst) {
      file = (await (await fetch(`${this.apiURL}/files/file/${id}`)).json()).response;
    }

    const userRes = (await (await fetch(`${this.apiURL}/people/@self`)).json()).response;
    var { theme } = userRes;
    if (theme === "System") theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Base";

    const { security, title } = file;

    if (!security?.Download) {
      return {
        actions: [Actions.showToast],
        toastProps: [
          {
            type: ToastType.error,
            title: i18n.t("toast_no_permissions"),
          } as IToast,
        ],
      };
    }

    fetch(`${this.apiURL}/files/file/${file.id}/recent`, {
      method: "POST",
      body: JSON.stringify({
        fileIds: [file.id],
      }),
    });

    this.currentFileId = file.id;
    this.imageEditor = null;

    imageEditorModalDialogProps.dialogHeader = title;
    saveExitButton.onClick = async () => {
      const message: IMessage = {
        actions: [Actions.showToast],
      };

      const success = await this.saveFile(file.fileExst, file.viewUrl);

      const toastProps: IToast = {
        type: success ? ToastType.success : ToastType.error,
        title: success ? i18n.t("toast_file_saved") : i18n.t("toast_file_not_saved"),
      };

      message.toastProps = [toastProps];
      if (success) {
        message.actions?.push(Actions.closeModal);
      }

      return message;
    };

    saveExitButton.scale = isMobile();
    dialogBody.widthProp = isMobile() ? "100vw" : "90vw";

    const message: IMessage = {
      actions: [Actions.showModal],
      modalDialogProps: imageEditorModalDialogProps,
    };

    this.setupIframe(title, file.viewUrl, theme === "Dark");
    return message;
  };

  setupIframe = (title: string, url: string, dark: boolean) => {
    const iFrame = window.document.getElementById("image-editor-plugin-iframe") as HTMLIFrameElement;
    if (!iFrame) {
      setTimeout(() => {
        this.setupIframe(title, url, dark);
      }, 50);
      return;
    }

    const styles = getStyles();
    iFrame.contentWindow!.document.head.innerHTML = styles;

    [editorStyles, colorPickerStyles].forEach((css) => {
      const style = document.createElement("style");
      style.textContent = css;
      iFrame.contentWindow!.document.head.appendChild(style);
    });

    [colorPickerScript, fileSaverScript, editorScript].forEach((code) => {
      const script = document.createElement("script");
      script.textContent = code;
      iFrame.contentWindow!.document.body.appendChild(script);
    });

    const div = document.createElement("div");
    div.id = "tui-image-editor";
    iFrame.contentWindow!.document.body.appendChild(div);

    this.openImageEditor(iFrame, title, url, dark);
  };

  openImageEditor = (iframe: HTMLIFrameElement, title: string, url: string, dark: boolean) => {
    // @ts-ignore
    const tui = iframe.contentWindow!.tui;
    if (!tui || !tui.ImageEditor) {
      setTimeout(() => {
        this.openImageEditor(iframe, title, url, dark);
      }, 50);
      return;
    }

    const div = iframe.contentWindow!.document.getElementById("tui-image-editor");
    // @ts-ignore
    this.imageEditor = new tui.ImageEditor(div, {
      includeUI: {
        loadImage: {
          path: url,
          name: title.split(".").slice(0, -1).join("."),
        },
        theme: getTheme(dark),
        initMenu: "filter",
        uiSize: {
          width: "100%",
          height: "100%",
        },
        menuBarPosition: "right",
      },
      cssMaxWidth: iframe.contentWindow?.innerWidth,
      cssMaxHeight: iframe.contentWindow?.innerHeight,
      selectionStyle: {
        cornerSize: 20,
        rotatingPointOffset: 70,
      },
      usageStatistics: false,
    });
  };
}

function getCanvasFormat(fileExst: string): string {
  const ext = fileExst.replace(/^\./, "").toLowerCase();

  if (ext === "jpg" || ext === "jpeg") return "jpeg";
  if (ext === "webp") return "webp";

  return "png";
}

async function isLosslessWebp(url: string): Promise<boolean> {
  try {
    const response = await fetch(url);
    if (!response.ok) return true;

    return new TextDecoder("latin1").decode(await response.arrayBuffer()).includes("VP8L");
  } catch {
    return true;
  }
}

function dataURLToBlob(dataURL: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const parts = dataURL.split(";base64,");
    if (parts.length !== 2) {
      return reject(new Error("Invalid Data URL format"));
    }

    const mime = parts[0].split(":")[1];
    const raw = window.atob(parts[1]);
    const uInt8Array = new Uint8Array(raw.length);

    for (let i = 0; i < raw.length; i++) {
      uInt8Array[i] = raw.charCodeAt(i);
    }

    resolve(new Blob([uInt8Array], { type: mime }));
  });
}

function getStyles() {
  return `
    <style>
      body {
        margin: 0;
      }
    </style>
  `;
}

function getTheme(dark: boolean) {
  return {
    "common.bi.image": "",
    "common.bisize.width": "0px",
    "common.backgroundImage": "none",
    "common.backgroundColor": "#f3f4f6",
  };
}

function isMobile() {
  const userAgent = navigator.userAgent.toLowerCase();
  return /mobile|iphone|ipad|ipod|android|blackberry|mini|windows\sce|palm/i.test(userAgent);
}

const imageEditorPlugin = new ImageEditorPlugin();

export default imageEditorPlugin;
