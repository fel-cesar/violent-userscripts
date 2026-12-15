# violent-userscripts

Personal [Violentmonkey](https://violentmonkey.github.io/) userscripts.

## Scripts

| Script | What it does | Install |
| --- | --- | --- |
| WhatsApp Web - Unread DMs | Adds an "Unread (non-group)" list under Meta AI in the WhatsApp Web side rail, with search, sort, filters (muted, archived, saved only, marked only), message previews and a tab-title count. | [Install](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js) |
| WhatsApp Web - Mark groups & channels read | Adds a rail button under the Unread DMs one. One click (after a confirmation panel) marks all groups and channels as read, with a keep-unread exceptions list, toggles for groups, channels, muted and archived, and optional auto-read (on receive with a short debounce, or every 5 min to 1 hour). Needs the Unread DMs script installed, because that one loads WA-JS. | [Install](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-mark-read.user.js) |

Opening an install link with Violentmonkey enabled shows its install page. Each script has `@updateURL` / `@downloadURL`
pointing at this repo, so Violentmonkey updates it automatically (or use "Check for updates" in its dashboard).

## Notes

- The Unread DMs script uses [WA-JS](https://github.com/wppconnect-team/wa-js), pinned in `@require`. The Mark read script reuses it instead of loading it a second time.
- Both scripts run only inside your own logged-in WhatsApp Web tab; nothing is sent anywhere else.
- Marking a group as read sends read receipts exactly like opening it would. Auto-read is off by default and does this automatically.
- Each panel shows its running version (top right), so you can check that an update was picked up.
- Bump `@version` in a script's header on every change so updates are picked up.
