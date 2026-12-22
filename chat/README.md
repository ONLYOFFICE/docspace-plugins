# chat

A "Chat" page in the portal's sidebar (`/p/chat`) with the portal's own team chat in a frame. One chat
service serves many portals: each portal sees only its own chat.

The badge of the portal's Rooms counts the rooms with unread messages in their chats, and its panel has a line for each:
the message that names the person (`@name`, `@all`, `@here`), else the newest. A click opens that chat. In the list of rooms each room has the number of its unread messages. The lines come from
the chat's `GET /v1/unread`: the chat service has to be of the same release as the plugin, or later. A portal before 4.1
leaves the badge of Rooms as it is.

"Open room" in the menu of a room's chat opens the room with its Chat tab, without loading the portal anew (on a phone
the room alone, which the info panel would cover).

## What the portal needs

The plugin draws a frame and nothing else; the chat service is ONLYOFFICE Chat (`onlyoffice-chat`,
`rust/server/README.md`).

- The portal's router sends `/chat/` on every portal host to the chat service, WebSocket upgrades included, with
  `X-Forwarded-Host` and `X-Forwarded-Proto`. The service runs with `CHAT_WEB_BASE_PATH=/chat/` and
  `CHAT_DOCSPACE_API_BASE_URL`: it takes the person's portal session, and a portal of the deployment gets a chat of
  its own on its first use (`CHAT_DOCSPACE_AUTO_PROVISION_PORTALS`).
- The chat is on the portal's own origin: the Content Security Policy needs nothing.
- Without the service the page shows the router's 404.

## Build

```sh
yarn install
yarn build
```

The archive is `dist/plugin.zip`. A DocSpace image builds every folder of this repository into a system plugin; to
try it on one portal, upload the archive under Settings → Integration → Plugins and reload the page.

`@onlyoffice/docspace-plugin-sdk` 3.1 and `@onlyoffice/apps-ui-kit` 4.1 are not on npm yet: they are installed
from `onlyoffice-docspace-plugin-sdk-3.1.0-20261222.8.tgz` and `onlyoffice-apps-ui-kit-4.1.0.tgz` next to
`package.json`. The SDK's packer has Windows line endings, which `yarn` leaves as they are and
the shell then cannot run; `postinstall` converts them.
