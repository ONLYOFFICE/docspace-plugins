# meet

A "Meetings" page in the portal's sidebar (`/p/meet`) with the portal's own video meetings in a frame. One meeting
service serves many portals: each portal sees only its own meetings.

## What the portal needs

The plugin draws a frame and nothing else; the meeting service is ONLYOFFICE Meet with its portal gate
(`onlyoffice-meet`, `rust/README.md`, "Portal gate").

- The portal's router sends `/gate/v1/sign-in` and `/gate/v1/home` on every portal host to the gate, with
  `X-Forwarded-Host` and `X-Forwarded-Proto`. The frame opens `/gate/v1/home`: the gate reads the person's portal
  session and redirects to the meetings of the portal.
- The meeting host is another origin: the portal's Content Security Policy must allow it in `frame-src`
  (Settings → Security → Content Security Policy, or `csp:default:frame` in the configuration).
- "Make a transcript" in a video's menu appears where the gate makes transcripts (`/gate/v1/transcripts` answers,
  `MEET_TRANSCRIPTS` of the installation). While one is under way, the video's menu, the
  portal's progress button and the video's Metadata tab say how far it is; the tab then links to the document.
- Without the gate the page shows the router's 404.

## Build

```sh
yarn install
yarn build
```

The archive is `dist/plugin.zip`. A DocSpace image builds every folder of this repository into a system plugin; to
try it on one portal, upload the archive under Settings → Integration → Plugins and reload the page.

`@onlyoffice/docspace-plugin-sdk` 3.1 and `@onlyoffice/apps-ui-kit` 4.1 are not on npm yet: they are installed
from `onlyoffice-docspace-plugin-sdk-3.1.0-20261215.5.tgz` and `onlyoffice-apps-ui-kit-4.1.0.tgz` next to
`package.json`. The SDK's packer has Windows line endings, which `yarn` leaves as they are and
the shell then cannot run; `postinstall` converts them.
