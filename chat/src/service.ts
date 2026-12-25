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

/**
 * Whether an answer is not the service's own. Where the installation has no such service, the portal's router sends its
 * address on to the portal, which answers with a page: 200, 404 or 405, depending on the method and the installation.
 * The service itself answers this address with JSON or with nothing. An error of the router (5xx) is a service that is
 * down for a while.
 */
export const isPortalPage = ({ status, headers }: Pick<Response, "status" | "headers">): boolean =>
  (status < 300 || status === 404 || status === 405) &&
  /^text\/html\b/i.test(headers.get("content-type") ?? "");

/** How long the plugin waits for the answer: a chat that is silent for longer is there, only slow or down. */
const LIMIT = 5_000;

/** Whether the installation has no chat; asked before the plugin shows anything. */
export const isAbsent = async (): Promise<boolean> => {
  try {
    return isPortalPage(
      await fetch("/chat/v1/config", {
        credentials: "same-origin",
        signal: AbortSignal.timeout(LIMIT),
      }),
    );
  } catch {
    return false;
  }
};
