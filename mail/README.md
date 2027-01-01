# mail

"Mail" and "Calendar" pages in the portal's sidebar (`/p/mail`, `/p/mail-calendar`) with ONLYOFFICE Mail in a frame:
the portal's own mail, calendar and contacts. One mail service serves many portals: each portal has a mail domain of
its own, and each person of it a mailbox.

Guests of the portal have neither entry: mail gives them no mailbox.

## What the portal needs

The plugin draws a frame and nothing else; the service is ONLYOFFICE Mail (`onlyoffice-mail`, `docs/onlyoffice-mail.md`).

- The portal's router sends `/mail/` on every portal host to the mail service, with `X-Forwarded-Host` and
  `X-Forwarded-Proto`. The service runs with `MAIL_WEB_BASE_PATH=/mail/` and `MAIL_PORTAL_API_URL`: it takes the person's
  portal session, and a portal gets its mail domain, and a person their mailbox, on their first use. That is the
  change `portal-mailboxes` of `onlyoffice-mail`: a mail service without it has no pages under `/mail/`.
- Mail is on the portal's own origin: the Content Security Policy needs nothing.
- The frame is told the portal's colour scheme (`?theme=`, and `{ cws: "theme" }` when the person changes it). The
  language is the portal's own cookie, which mail reads itself.
- Without the service the plugin shows nothing: it hides itself when the portal answers `/mail/healthz` instead of
  mail. Mail that is down for a while leaves the entries in their place.

## Build

```sh
yarn install
yarn build
```

The archive is `dist/plugin.zip`. A DocSpace image builds every folder of this repository into a system plugin; to
try it on one portal, upload the archive under Settings → Integration → Plugins and reload the page.

`@onlyoffice/docspace-plugin-sdk` 3.1 and `@onlyoffice/apps-ui-kit` 4.1 are not on npm yet: they are installed
from `onlyoffice-docspace-plugin-sdk-3.1.0-20261225.tgz` and `onlyoffice-apps-ui-kit-4.1.0.tgz` next to
`package.json`.

The texts are Digital Workspace's, every language it has:

```sh
python3 scripts/dw-i18n.py <digital-workspace>/integrations/i18n src/i18n.json \
  docspace-plugin:name.cws-mail=name.mail docspace-plugin:name.cws-calendar=name.calendar \
  docspace-plugin:desc.cws-mail=desc.mail docspace-plugin:desc.cws-calendar=desc.calendar \
  docspace-plugin:openInNewTab docspace-plugin:loading
```
