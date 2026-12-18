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

import Frame from "./Frame";
import { t } from "./locales";

/**
 * The chat service, on the portal's own host under /chat/ (a route the portal's router sends to it, README.md): it
 * takes the person's portal session and shows the chat of this portal; every portal has a chat of its own.
 */
const HOME = "/chat/";

const Page = () => <Frame src={HOME} title={t("label")} allow="clipboard-write" />;

export default Page;
