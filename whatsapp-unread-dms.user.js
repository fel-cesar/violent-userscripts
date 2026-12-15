// ==UserScript==
// @name         WhatsApp Web - Unread DMs
// @namespace    local.wa-unread-dms
// @version      0.9.1
// @description  Smart list: unread chats that are NOT groups, in the left rail under Meta AI
// @match        https://web.whatsapp.com/*
// @noframes
// @homepageURL  https://github.com/fel-cesar/violent-userscripts
// @updateURL    https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js
// @downloadURL  https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js
// @require      https://cdn.jsdelivr.net/npm/@wppconnect/wa-js@4.8.6/dist/wppconnect-wa.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Auto-update: Violentmonkey checks @updateURL periodically (or via "Check for updates").
// Bump @version on each change so the update is picked up.
// WA-JS is pinned above on purpose: to upgrade, change the version in @require, then
// re-save the script (Violentmonkey re-downloads required files on save/update).

(() => {
  'use strict';
  const VERSION = '0.9.1'; // keep in sync with @version

  // ---------------------------------------------------------------- settings
  const KEY = 'wau-opts';
  const opts = Object.assign(
    { includeMuted: true, includeArchived: false, savedOnly: false, markedOnly: false, markedFirst: true, sort: 'newest', tabTitle: true, menuOpen: false },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })()
  );
  const saveOpts = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (_) {} try { updateSummary(); } catch (_) {} };

  // ------------------------------------------------------------------ styles
  const style = document.createElement('style');
  style.textContent = `
  #wau-rail{position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center}
  #wau-rail.wau-float{position:fixed;right:16px;bottom:16px;z-index:99999;background:#00a884;border-radius:20px}
  #wau-btn{position:relative;width:40px;height:40px;border:0;background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--wau-icon,#8696a0)}
  #wau-btn:hover,#wau-btn.active{background:rgba(134,150,160,.2)}
  #wau-rail.wau-loading #wau-count{display:none!important}
  #wau-rail.wau-loading #wau-btn{opacity:.55}
  #wau-rail.wau-loading::after{content:'';position:absolute;inset:5px;border:2px solid transparent;border-top-color:#00a884;border-radius:50%;animation:wau-spin .8s linear infinite;pointer-events:none}
  @keyframes wau-spin{to{transform:rotate(360deg)}}
  .wau-loadmsg{padding:22px 16px;color:var(--wau-muted);text-align:center;display:flex;align-items:center;justify-content:center;gap:10px}
  .wau-spinner{width:16px;height:16px;border:2px solid var(--wau-line);border-top-color:#00a884;border-radius:50%;animation:wau-spin .8s linear infinite}
  #wau-count{position:absolute;top:1px;right:-2px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#00a884;color:#111b21;font:700 10px/16px system-ui;text-align:center;display:none}
  #wau-panel{position:fixed;z-index:99999;width:360px;display:none;flex-direction:column;border-radius:12px;box-shadow:0 4px 20px #0007;font:14px system-ui;overflow:hidden;background:#202c33;color:#e9edef;--wau-line:#2a3942;--wau-muted:#8696a0;--wau-hover:#2a3942;--wau-sel:#374248;--wau-input:#2a3942}
  #wau-panel.wau-light{background:#fff;color:#111b21;--wau-line:#e9edef;--wau-muted:#667781;--wau-hover:#f0f2f5;--wau-sel:#e2e8eb;--wau-input:#f0f2f5}
  #wau-panel.open{display:flex}
  #wau-head{padding:10px 12px 6px;font-weight:600;display:flex;align-items:baseline;justify-content:space-between}
  .wau-ver{font:400 11px system-ui;color:var(--wau-muted)}
  .wau-hr{display:flex;align-items:center;gap:8px}
  #wau-gear{border:0;background:transparent;color:var(--wau-muted);cursor:pointer;border-radius:6px;padding:3px 5px;display:flex;align-items:center}
  #wau-gear:hover,#wau-gear.on{background:var(--wau-hover);color:inherit}
  #wau-menu{display:none;padding-bottom:2px}
  #wau-menu.open{display:block}
  #wau-sum{margin:-2px 12px 8px;font-size:11px;color:var(--wau-muted);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #wau-sum:hover{color:inherit}
  #wau-search{margin:0 12px 8px;padding:7px 10px;border:0;border-radius:8px;background:var(--wau-input);color:inherit;font:14px system-ui;outline:none}
  #wau-search::placeholder{color:var(--wau-muted)}
  .wau-optrow{padding:4px 12px;font-size:12px;display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;color:var(--wau-muted)}
  .wau-optrow label{display:flex;align-items:center;gap:4px;white-space:nowrap}
  .wau-optrow select{background:var(--wau-input);color:inherit;border:0;border-radius:6px;padding:2px 4px;font:12px system-ui}
  .wau-sep{border-bottom:1px solid var(--wau-line);margin-top:4px}
  #wau-list{overflow-y:auto;flex:1}
  .wau-row{display:flex;justify-content:space-between;gap:8px;padding:9px 12px;cursor:pointer;border-bottom:1px solid var(--wau-line)}
  .wau-row:hover{background:var(--wau-hover)}
  .wau-row.sel{background:var(--wau-sel)}
  .wau-main{min-width:0;flex:1}
  .wau-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .wau-push{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;font-style:italic;color:var(--wau-muted);margin-top:1px}
  .wau-prev{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--wau-muted);margin-top:2px}
  .wau-meta{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;font-size:12px;color:var(--wau-muted)}
  .wau-badge{background:#00a884;color:#111b21;border-radius:10px;padding:1px 7px;font-weight:700}
  .wau-badge.marked{background:#53bdeb;color:#111b21;font-size:11px}
  .wau-empty{padding:16px;color:var(--wau-muted);text-align:center}
  #wau-foot{padding:6px 12px;font-size:11px;color:var(--wau-muted);border-top:1px solid var(--wau-line)}`;
  document.head.appendChild(style);

  // ---------------------------------------------------------------- elements
  const rail = document.createElement('div');
  rail.id = 'wau-rail';
  const btn = document.createElement('button');
  btn.id = 'wau-btn';
  btn.type = 'button';
  btn.title = 'Unread (non-group) v' + VERSION + '  -  Alt+Shift+U';
  btn.setAttribute('aria-label', 'Unread non-group chats');
  btn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><circle cx="15.5" cy="10.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="9.5" cy="10.5" r="1.6" fill="currentColor" stroke="none"/></svg>`;
  const count = document.createElement('span');
  count.id = 'wau-count';
  rail.append(btn, count);

  const panel = document.createElement('div');
  panel.id = 'wau-panel';
  const head = document.createElement('div');
  head.id = 'wau-head';
  head.textContent = 'Unread (non-group)';
  const ver = document.createElement('span');
  ver.className = 'wau-ver';
  ver.textContent = 'v' + VERSION;
  const gear = document.createElement('button');
  gear.id = 'wau-gear';
  gear.type = 'button';
  gear.title = 'Options';
  gear.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  const hr = document.createElement('span');
  hr.className = 'wau-hr';
  hr.append(ver, gear);
  head.appendChild(hr);
  const search = document.createElement('input');
  search.id = 'wau-search';
  search.type = 'search';
  search.placeholder = 'Search name, number or text';
  search.autocomplete = 'off';
  const row1 = document.createElement('div');
  row1.className = 'wau-optrow';
  const row2 = document.createElement('div');
  row2.className = 'wau-optrow';
  const sep = document.createElement('div');
  sep.className = 'wau-sep';
  const list = document.createElement('div');
  list.id = 'wau-list';
  const foot = document.createElement('div');
  foot.id = 'wau-foot';
  foot.textContent = 'Alt+Shift+U open/close  ·  ↑ ↓ move  ·  Enter open chat  ·  Esc close';
  const menu = document.createElement('div');
  menu.id = 'wau-menu';
  menu.append(row1, row2);
  const sum = document.createElement('div');
  sum.id = 'wau-sum';
  sum.title = 'Click to change filters and sorting';
  const SORT_LABELS = { newest: 'newest first', oldest: 'oldest first', unread: 'most unread', name: 'name A-Z' };
  function updateSummary() {
    const on = [opts.includeMuted && 'muted', opts.includeArchived && 'archived', opts.savedOnly && 'saved only', opts.markedOnly && 'marked only'].filter(Boolean);
    sum.textContent = (on.length ? 'Including: ' + on.join(', ') : 'No extras') + '  ·  ' + (SORT_LABELS[opts.sort] || opts.sort);
  }
  function applyMenu() {
    menu.classList.toggle('open', !!opts.menuOpen);
    gear.classList.toggle('on', !!opts.menuOpen);
    sum.style.display = opts.menuOpen ? 'none' : 'block';
    updateSummary();
  }
  gear.onclick = (e) => { e.stopPropagation(); opts.menuOpen = !opts.menuOpen; saveOpts(); applyMenu(); };
  sum.onclick = gear.onclick;
  panel.append(head, search, sum, menu, sep, list, foot);
  document.body.appendChild(panel);

  const addToggle = (parent, label, key, after) => {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = !!opts[key];
    c.onchange = () => { opts[key] = c.checked; saveOpts(); if (after) after(); refresh(); };
    l.append(c, ' ' + label);
    parent.appendChild(l);
  };
  addToggle(row1, 'muted', 'includeMuted');
  addToggle(row1, 'archived', 'includeArchived');
  addToggle(row1, 'saved only', 'savedOnly');
  addToggle(row1, 'marked only', 'markedOnly');
  addToggle(row2, 'marked first', 'markedFirst', () => { lastSig = ''; render(); });

  const sortLbl = document.createElement('label');
  sortLbl.append('Sort ');
  const sortSel = document.createElement('select');
  [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['unread', 'Most unread'], ['name', 'Name A-Z']].forEach(([v, t]) => {
    const o = document.createElement('option');
    o.value = v; o.textContent = t;
    sortSel.appendChild(o);
  });
  sortSel.value = opts.sort;
  sortSel.onchange = () => { opts.sort = sortSel.value; saveOpts(); render(); };
  sortLbl.appendChild(sortSel);
  row2.appendChild(sortLbl);
  addToggle(row2, 'tab title count', 'tabTitle', () => { titleCount = all.length; applyTitle(); });
  applyMenu();

  // ------------------------------------------------- mounting under Meta AI
  function findAnchor() {
    const b = document.querySelector('button[aria-label="Meta AI"]');
    if (!b) return null;
    let n = b;
    while (n.parentElement && n.parentElement.children.length === 1) n = n.parentElement;
    return n; // the 40x40 item inside the nav rail group
  }

  // WhatsApp's splash screen has no side rail yet: stay hidden until the app UI exists
  const appLoaded = () => !!document.querySelector('[data-testid="navbar-primary-section"], #pane-side');

  let mountQueued = false;
  function ensureMounted() {
    mountQueued = false;
    const anchor = findAnchor();
    if (!anchor && !appLoaded()) {
      if (rail.isConnected) rail.remove();
      return;
    }
    if (anchor) {
      if (rail.previousElementSibling !== anchor || rail.parentElement !== anchor.parentElement) anchor.after(rail);
      rail.classList.remove('wau-float');
      const nav = document.querySelector('[data-testid="navbar-primary-section"] button:not(#wau-btn)');
      if (nav) rail.style.setProperty('--wau-icon', getComputedStyle(nav).color);
    } else if (!rail.isConnected || !rail.classList.contains('wau-float')) {
      rail.classList.add('wau-float');
      document.body.appendChild(rail);
    }
  }
  const queueMount = () => { if (!mountQueued) { mountQueued = true; requestAnimationFrame(ensureMounted); } };
  new MutationObserver(queueMount).observe(document.body, { childList: true, subtree: true });
  ensureMounted();

  // ------------------------------------------------------------- open/close
  const isOpen = () => panel.classList.contains('open');

  function placePanel() {
    const r = btn.getBoundingClientRect();
    panel.classList.toggle('wau-light', !document.body.classList.contains('dark'));
    if (rail.classList.contains('wau-float')) {
      panel.style.left = 'auto';
      panel.style.right = '16px';
      panel.style.top = 'auto';
      panel.style.bottom = (innerHeight - r.top + 8) + 'px';
      panel.style.maxHeight = Math.max(200, r.top - 16) + 'px';
    } else {
      panel.style.right = 'auto';
      panel.style.left = (r.right + 12) + 'px';
      panel.style.bottom = 'auto';
      panel.style.top = Math.max(8, r.top) + 'px';
      panel.style.maxHeight = Math.max(200, innerHeight - r.top - 16) + 'px';
    }
  }

  function setOpen(open) {
    if (open && !rail.isConnected) return; // still on the splash screen
    if (open) {
      placePanel();
      search.value = '';
      selectedId = null;
      lastSig = '';
    }
    panel.classList.toggle('open', open);
    btn.classList.toggle('active', open);
    if (open) { render(); setTimeout(() => search.focus(), 0); }
  }

  btn.onclick = (e) => { e.stopPropagation(); setOpen(!isOpen()); };
  document.addEventListener('mousedown', (e) => {
    if (isOpen() && !panel.contains(e.target) && !rail.contains(e.target)) setOpen(false);
  }, true);
  addEventListener('resize', () => { if (isOpen()) placePanel(); });

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.code === 'KeyU') {
      e.preventDefault(); e.stopPropagation();
      setOpen(!isOpen());
      return;
    }
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); return; }
    if (!panel.contains(document.activeElement)) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); move(-1); }
    else if (e.key === 'Enter' && document.activeElement === search) {
      e.preventDefault(); e.stopPropagation();
      const rows = view();
      const r = rows.find((x) => idOf(x.c) === selectedId) || rows[0];
      if (r) openChat(r.c);
    }
  }, true);

  // -------------------------------------------------------------------- data
  const idOf = (c) => (c.id && c.id._serialized) || String(c.id);
  // contact.name = your address-book name. WhatsApp's chat.formattedTitle sometimes shows only the
  // phone number for saved contacts (chats keyed by LID), so prefer contact.name first.
  // The name an UNSAVED person set for themselves (WhatsApp shows it as "~name"); empty for saved contacts.
  const pushOf = (c) => {
    const ct = c.contact || {};
    return ct.isMyContact === true ? '' : String(ct.pushname || '').trim();
  };
  const nameOf = (c) => {
    const ct = c.contact || {};
    return ct.name || c.formattedTitle || ct.verifiedName || ct.pushname || c.name || (c.id && c.id.user) || '?';
  };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const isUnread = (c) => c.unreadCount > 0 || c.unreadCount === -1 || c.markedUnread === true;
  const unreadVal = (c) => (c.unreadCount > 0 ? c.unreadCount : 1);
  // "Mark as unread" in WhatsApp = unreadCount of -1 (no real unread messages, just your flag)
  const isMarked = (c) => c.unreadCount === -1 || c.markedUnread === true;

  const fmtTime = (t) => {
    if (!t) return '';
    const d = new Date(t * 1000);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
  };

  const LABELS = {
    image: '📷 Photo', video: '🎥 Video', ptt: '🎤 Voice message', audio: '🎵 Audio', sticker: 'Sticker',
    location: '📍 Location', vcard: '👤 Contact', multi_vcard: '👤 Contacts', call_log: '📞 Call',
    revoked: '🚫 Deleted message', gif: 'GIF',
  };

  function previewOf(c) {
    try {
      const m = c.msgs && typeof c.msgs.last === 'function' ? c.msgs.last() : null;
      if (!m) return '';
      let t;
      if (m.type === 'chat') {
        t = m.body || '';
      } else {
        // never use .body for media: it holds a base64 thumbnail
        const label = LABELS[m.type] || (m.type === 'document' ? '📄 ' + (m.filename || 'Document') : '');
        t = [label, m.caption || ''].filter(Boolean).join(' ');
        if (!t) t = '[' + (m.type || 'message') + ']';
      }
      t = String(t).replace(/\s+/g, ' ').trim().slice(0, 140);
      return m.id && m.id.fromMe ? 'You: ' + t : t;
    } catch (_) { return ''; }
  }

  let all = [];          // chats passing the checkbox filters
  let titleCount = 0;
  let selectedId = null;
  let lastSig = '';
  let ready = false;     // true once WhatsApp has handed over its chat list
  const setLoading = () => rail.classList.toggle('wau-loading', !ready);
  setLoading();
  setTimeout(() => { if (!ready) { ready = true; setLoading(); if (isOpen()) render(); } }, 30000); // empty account: stop spinning

  async function getChats() {
    const chats = await WPP.chat.list({ onlyUsers: true });
    if (chats.length && !ready) { ready = true; setLoading(); lastSig = ''; }
    return chats
      .filter((c) => !c.isGroup && isUnread(c))
      .filter((c) => opts.includeArchived || !c.archive)
      .filter((c) => opts.includeMuted || !(c.mute && c.mute.isMuted))
      .filter((c) => !opts.savedOnly || (c.contact && c.contact.isMyContact === true))
      .filter((c) => !opts.markedOnly || isMarked(c));
  }

  const sorters = {
    newest: (a, b) => (b.c.t || 0) - (a.c.t || 0),
    oldest: (a, b) => (a.c.t || 0) - (b.c.t || 0),
    unread: (a, b) => unreadVal(b.c) - unreadVal(a.c) || (b.c.t || 0) - (a.c.t || 0),
    name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  };

  function view() {
    const q = norm(search.value.trim());
    let rows = all.map((c) => {
      const name = nameOf(c);
      const p = pushOf(c);
      return { c, name, push: p && p !== name ? p : '', preview: previewOf(c) };
    });
    if (q) rows = rows.filter((r) => norm(r.name + ' ' + r.push + ' ' + ((r.c.id && r.c.id.user) || '') + ' ' + r.preview).includes(q));
    const base = sorters[opts.sort] || sorters.newest;
    return rows.sort((a, b) => {
      if (opts.markedFirst) {
        const d = (isMarked(b.c) ? 1 : 0) - (isMarked(a.c) ? 1 : 0); // chats you flagged "mark as unread" first
        if (d) return d;
      }
      return base(a, b);
    });
  }

  function openChat(c) {
    WPP.chat.openChatBottom(idOf(c));
    setOpen(false);
  }

  function move(delta) {
    const rows = view();
    if (!rows.length) return;
    let i = rows.findIndex((r) => idOf(r.c) === selectedId);
    i = i < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, i + delta));
    selectedId = idOf(rows[i].c);
    render();
    const el = list.querySelector('.wau-row.sel');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    if (!ready) {
      if (lastSig === 'loading') return;
      lastSig = 'loading';
      const m = document.createElement('div');
      m.className = 'wau-loadmsg';
      const sp = document.createElement('div');
      sp.className = 'wau-spinner';
      m.append(sp, 'Loading chats...');
      list.replaceChildren(m);
      return;
    }
    const rows = view();
    if (!rows.some((r) => idOf(r.c) === selectedId)) selectedId = rows[0] ? idOf(rows[0].c) : null;
    const sig = rows.map((r) => [idOf(r.c), r.c.unreadCount, r.c.t, r.name, r.push, r.preview].join('|')).join('\n') + '#' + selectedId;
    if (sig === lastSig) return;
    lastSig = sig;

    const keep = list.scrollTop;
    list.replaceChildren();
    if (!rows.length) {
      const e = document.createElement('div');
      e.className = 'wau-empty';
      e.textContent = all.length ? 'No match' : 'Nothing unread';
      list.appendChild(e);
    }
    for (const r of rows) {
      const c = r.c;
      const row = document.createElement('div');
      row.className = 'wau-row' + (idOf(c) === selectedId ? ' sel' : '');
      const main = document.createElement('div');
      main.className = 'wau-main';
      const name = document.createElement('div');
      name.className = 'wau-name';
      name.textContent = r.name;
      const prev = document.createElement('div');
      prev.className = 'wau-prev';
      prev.textContent = r.preview;
      main.append(name);
      if (r.push) {
        const push = document.createElement('div');
        push.className = 'wau-push';
        push.textContent = '~' + r.push;
        main.append(push);
      }
      main.append(prev);
      const meta = document.createElement('div');
      meta.className = 'wau-meta';
      const time = document.createElement('span');
      time.textContent = fmtTime(c.t);
      const badge = document.createElement('span');
      badge.className = 'wau-badge';
      if (c.unreadCount > 0) {
        badge.textContent = c.unreadCount;
      } else {
        badge.textContent = 'Marked';
        badge.classList.add('marked');
      }
      meta.append(time, badge);
      row.append(main, meta);
      row.onclick = () => openChat(c);
      row.onmouseenter = () => {
        if (selectedId !== idOf(c)) {
          list.querySelectorAll('.wau-row.sel').forEach((x) => x.classList.remove('sel'));
          row.classList.add('sel');
          selectedId = idOf(c);
          lastSig = '';
        }
      };
      list.appendChild(row);
    }
    list.scrollTop = keep;
  }

  search.addEventListener('input', () => { selectedId = null; render(); });

  // ------------------------------------------------------------- tab title
  function applyTitle() {
    if (!opts.tabTitle) return;
    const want = titleCount > 0 ? `(${titleCount}) WhatsApp` : 'WhatsApp';
    if (document.title !== want) document.title = want;
  }
  (function watchTitle() {
    const t = document.querySelector('title');
    if (!t) { setTimeout(watchTitle, 500); return; }
    new MutationObserver(applyTitle).observe(t, { childList: true, characterData: true, subtree: true });
  })();

  // ----------------------------------------------------------------- refresh
  let busy = false;
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      all = await getChats();
      titleCount = all.length;
      count.textContent = all.length > 99 ? '99+' : String(all.length);
      count.style.display = all.length ? 'block' : 'none';
      applyTitle();
      if (isOpen()) render();
    } catch (err) {
      console.error('[WAU] refresh failed', err);
    } finally {
      busy = false;
    }
  }

  function start() {
    console.log('[WAU] WA-JS ready', window.WPP && WPP.version);
    refresh();
    setInterval(refresh, 4000);
    try {
      WPP.on('chat.new_message', refresh);
      WPP.on('chat.active_chat', refresh);
    } catch (_) { /* polling covers it */ }
  }

  (function boot() {
    if (window.WPP && WPP.isReady) start();
    else if (window.WPP && WPP.webpack) WPP.webpack.onReady(start);
    else setTimeout(boot, 500);
  })();

  window.__wau = { setOpen, refresh };
})();
