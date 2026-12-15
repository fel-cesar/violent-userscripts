# violent-userscripts

Personal [Violentmonkey](https://violentmonkey.github.io/) userscripts.

## Scripts

| Script | What it does | Install |
| --- | --- | --- |
| WhatsApp Web - Unread DMs | Adds an "Unread (non-group)" list under Meta AI in the WhatsApp Web side rail, with search, sort, filters (muted, archived, saved only, marked only), message previews and a tab-title count. | [Install](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js) |

Opening an install link with Violentmonkey enabled shows its install page. Each script has `@updateURL` / `@downloadURL`
pointing at this repo, so Violentmonkey updates it automatically (or use "Check for updates" in its dashboard).

## Notes

- The WhatsApp script uses [WA-JS](https://github.com/wppconnect-team/wa-js), pinned in `@require`, and only reads data in your own logged-in tab.
- Bump `@version` in a script's header on every change so updates are picked up.
