# violent-userscripts

[English](README.md) | [Português (BR)](README.pt-BR.md)

[![Star](https://img.shields.io/github/stars/fel-cesar/violent-userscripts?style=social&label=Star)](https://github.com/fel-cesar/violent-userscripts) [![Follow @fel-cesar](https://img.shields.io/github/followers/fel-cesar?style=social&label=Follow%20%40fel-cesar)](https://github.com/fel-cesar)

Personal [Violentmonkey](https://violentmonkey.github.io/) userscripts for WhatsApp Web and Instagram.

> [!IMPORTANT]
> **You need [Violentmonkey](https://violentmonkey.github.io/) installed first.** These scripts do nothing on their own: they run through that free browser extension.
> We recommend Violentmonkey over Tampermonkey because it is free and open source (FOSS), so anyone can inspect exactly what the extension does.
> Get it for [Chrome / Chromium browsers](https://chrome.google.com/webstore/detail/violent-monkey/jinjaccalgkegednnccohejagnlnfdag) · [Firefox](https://addons.mozilla.org/firefox/addon/violentmonkey/) · [Edge](https://microsoftedge.microsoft.com/addons/detail/eeagobfjdenkkddmbclomhiblgggliao).
> On Chrome 138+, if the scripts do not run, open `chrome://extensions`, open Violentmonkey's **Details** and turn on **Allow User Scripts** (older versions: turn on **Developer mode**).

## Quick start

1. Install **Violentmonkey** (see above).
2. Click an **Install with Violentmonkey** button below. A Violentmonkey tab opens with the script.
3. Click **Confirm installation** in that tab.
4. Open or reload [WhatsApp Web](https://web.whatsapp.com/). After the loading screen, the new buttons appear in the left side rail. (For the Instagram downloader, reload instagram.com and open a post instead.)
5. Install **Unread DMs** first: **Mark read** needs it. They appear under Meta AI (Unread DMs, then Mark read); **Quality of Life** is the sliders icon at the bottom of the rail, above Media.

GitHub opens links in the same tab, so for install buttons that open in a new tab, with a step-by-step guide, use the [install page](https://fel-cesar.github.io/violent-userscripts/).

## Scripts

### WhatsApp Web - Unread DMs

[![Install with Violentmonkey](https://img.shields.io/badge/Unread%20DMs-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js)

Adds an "Unread (non-group)" list under Meta AI in the WhatsApp Web side rail.

- Search, sort (newest, oldest, most unread, name), message previews and a tab-title count.
- Filters in a collapsible options menu: muted, archived, saved only, marked only, marked first.
- Chats you flagged "Mark as unread" show a blue badge, and unsaved contacts show their `~name` under the number.
- Keyboard: `Alt+Shift+U` opens it, arrows move, `Enter` opens the chat, `Esc` closes.

### WhatsApp Web - Mark groups & channels read

[![Install with Violentmonkey](https://img.shields.io/badge/Mark%20read-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-mark-read.user.js)

Adds a rail button under the Unread DMs one.

- One click opens a panel, and a second click on "Mark N as read" marks all unread groups and channels as read.
- Exceptions: chats you want to keep unread (collapsible list, remembered).
- Options (collapsible menu): include groups, channels, muted, archived.
- Optional auto-read: when messages arrive (short debounce) and/or every 5 min to 1 hour. Off by default. Small badges on the rail icon show which mode is on: a bolt for on receive, a clock for the timer.
- **Needs the Unread DMs script installed**, because that one loads WA-JS.

### WhatsApp Web - Quality of Life

[![Install with Violentmonkey](https://img.shields.io/badge/Quality%20of%20Life-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-qol.user.js)

Small layout tweaks, each with its own switch in an options menu (the sliders icon at the bottom of the side rail, above Media; its knobs move when you hover it). Standalone: it needs neither WA-JS nor the other scripts.

- Collapse the chat list so the open chat gets the full width: a handle on the divider, or `Alt+Shift+L`. WhatsApp always starts with the list visible.
- Hover peek: while the list is hidden, point at its edge and it slides over the chat; picking a chat closes it again.
- The Chats icon (top left) also toggles the list; from another tab it just switches back to Chats.
- Fixed list width (default 380px, adjustable in the menu) instead of 40% of the window, since a wider list is of no use.
- Narrow window: lifts WhatsApp's minimum width (about 750px) so a side panel or small window no longer clips the chat.

### WhatsApp Web - Broadcast

[![Install with Violentmonkey](https://img.shields.io/badge/Broadcast-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-broadcast.user.js)

Send one message (with or without a photo, video, audio or file) to several saved contacts, one by one with a random pause. A megaphone button sits under the Mark read button.

- Pick up to 30 contacts (saved ones first, then unsaved numbers from your chats, marked "unsaved"), write the message, and confirm once. Nothing is ever sent without that confirmation.
- `{name}` becomes each person's first name; `{Hi|Hello|Hey}` picks one option at random, so the texts are not identical.
- The panel speaks English or Portuguese: it follows your browser language on first use, and the PT/EN button in its header switches (and remembers).
- More variables: `{full name}`, `{number}`, `{date}`, `{weekday}` (Portuguese aliases `{nome completo}`, `{numero}`, `{data}`, `{dia}` also work).
- History of batches (who got what and when). Anyone who already got a batch in the last N days (default 7, set in Limits) is flagged and skipped by default, so nobody gets the same message twice.
- Schedule a batch for a time up to 7 days ahead. It never starts by itself: at that time the panel opens and asks you to confirm. The tab must stay open.
- Drag the panel by its header; it returns to its place when you reopen it.
- The panel can be resized (the size is remembered) and the Recipients and Message sections fold.
- Save recipient lists and message templates, and reuse them.
- Optional media (attach or paste an image); the text becomes the caption.
- "Test to myself" sends the exact message to your own chat first.
- Pause between messages (default 10-30 s), a daily cap (default 60), Pause/Stop, a log, and an automatic stop after 3 failures in a row.
- **Needs the Unread DMs script installed**, because that one loads WA-JS.
- WhatsApp's terms forbid bulk and automated messaging and accounts can be banned for it. Use it for people who expect to hear from you, in small batches, at your own risk.

### Instagram - Media Downloader

[![Install with Violentmonkey](https://img.shields.io/badge/Instagram%20Downloader-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/instagram-downloader.user.js)

A ⬇ icon on each post opens a small download menu: it sits in the post's action row, or beside the **⋯** button when the row is full. Where neither is available (reels, for example), a round button appears at the bottom right. Standalone.

- **Download current** saves the photo or video you are looking at (in a carousel, the slide on screen).
- **All (N)** saves every slide, photos and videos, as one ZIP, so the browser does not block multiple downloads. The button shows progress, and you can cancel.
- Largest size Instagram serves. Larger videos usually come as separate VP9 video and AAC audio; the script joins them into one MP4 without re-encoding. That takes longer and needs memory for long videos.
- VP9 plays in Chrome, Firefox and VLC, but some players and editors (QuickTime, for example) may not open it. Pick the video format in the dropdown (remembered): **Best** (largest size, any codec), **VP9**, or **H.264** (most compatible, sometimes lower resolution). Photos are always the largest size.
- Uses your logged-in session and only Instagram's own servers. Stories are not supported.
- Download only what you have the right to keep, and do not repost other people's work without permission.

## Updating

Each script has `@updateURL` / `@downloadURL` pointing at this repo, so Violentmonkey updates it on its own schedule (about once a day by default),
or use "Check for updates" in its dashboard, then reload WhatsApp Web. Each panel shows its running version at the top right (Quality of Life shows it in its button tooltip; the Instagram downloader, at the bottom of its menu).

## Notes

- The Unread DMs script uses [WA-JS](https://github.com/wppconnect-team/wa-js), pinned in `@require`. The Mark read script reuses it instead of loading it a second time.
- All scripts run only inside your own logged-in WhatsApp Web or Instagram tab; nothing is sent anywhere else.
- Marking a group as read sends read receipts exactly like opening it would. Auto-read does this automatically.
- Bump `@version` in a script's header (and its `VERSION` constant) on every change so updates are picked up.

## License

Free to use, copy and modify under the [MIT License](LICENSE): keep the copyright notice and credit the author (Felipe Cesar). **Use at your own risk**: the scripts are provided as is, with no warranty. They automate parts of your own WhatsApp Web and Instagram tabs, so you are responsible for how you use them (for example, marking groups as read sends read receipts).
