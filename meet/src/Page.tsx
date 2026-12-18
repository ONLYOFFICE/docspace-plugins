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
 * The portal's gate (a route the portal's router sends to the meeting service, README.md) checks the person's
 * portal session and redirects to the meetings of this portal; every portal has meetings of its own.
 */
const HOME = "/gate/v1/home";

/** What a meeting may use in the frame: a call needs the camera and microphone, sharing needs the screen. */
const ALLOW = "camera; microphone; display-capture; fullscreen; autoplay; clipboard-write";

const Page = () => <Frame src={HOME} title={t("label")} allow={ALLOW} />;

export default Page;
