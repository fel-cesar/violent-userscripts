// ==UserScript==
// @name         WhatsApp Web - Mark groups & channels read
// @namespace    local.wa-mark-read
// @version      0.6.0
// @description  Rail button under "Unread DMs": mark all groups and channels as read, with a keep-unread exceptions list
// @match        https://web.whatsapp.com/*
// @noframes
// @homepageURL  https://github.com/fel-cesar/violent-userscripts
// @updateURL    https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-mark-read.user.js
// @downloadURL  https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-mark-read.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Needs WA-JS (window.WPP). It is loaded by the "WhatsApp Web - Unread DMs" script from this repo,
// so keep that script installed. Groups use WPP.chat.markIsRead; channels live in a separate WhatsApp
// store, so they use WhatsApp's own seen-action and are verified afterwards.
// Heads-up: marking a group as read sends read receipts exactly like opening it would.

(() => {
  'use strict';
  const VERSION = '0.6.0'; // keep in sync with @version
  const DEBOUNCE_MS = 4000; // auto-read on receive waits for this much quiet before marking

  // ---------------------------------------------------------------- settings
  const KEY = 'wam-opts';
  const opts = Object.assign(
    { groups: true, channels: true, includeMuted: true, includeArchived: true, autoReceive: false, autoEvery: 0, menuOpen: false, excOpen: true, exceptions: {} },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })()
  );
  if (!opts.exceptions || typeof opts.exceptions !== 'object') opts.exceptions = {};
  const saveOpts = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (_) {} try { updateSummary(); } catch (_) {} };

  // ------------------------------------------------------------------ styles
  const style = document.createElement('style');
  style.textContent = `
  #wam-rail{position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center}
  #wam-rail.wam-float{position:fixed;right:16px;bottom:64px;z-index:99999;background:#00a884;border-radius:20px}
  #wam-btn{position:relative;width:40px;height:40px;border:0;background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--wam-icon,#8696a0)}
  #wam-btn:hover,#wam-btn.active{background:rgba(134,150,160,.2)}
  .wam-b{position:absolute;bottom:3px;width:13px;height:13px;display:none;pointer-events:none;z-index:1;color:#00a884;filter:drop-shadow(0 0 1.5px rgba(17,27,33,.95)) drop-shadow(0 0 1px rgba(17,27,33,.95))}
  .wam-b svg{display:block}
  #wam-rail.wam-recv #wam-b-recv{display:block;right:3px}
  #wam-rail.wam-time #wam-b-time{display:block;left:3px}
  #wam-rail.wam-loading .wam-b{display:none!important}
  #wam-rail.wam-float .wam-b{color:#111b21;filter:none}
  #wam-rail.wam-loading #wam-count{display:none!important}
  #wam-rail.wam-loading #wam-btn{opacity:.55}
  #wam-rail.wam-loading::after{content:'';position:absolute;inset:5px;border:2px solid transparent;border-top-color:#00a884;border-radius:50%;animation:wam-spin .8s linear infinite;pointer-events:none}
  @keyframes wam-spin{to{transform:rotate(360deg)}}
  .wam-loadmsg{padding:22px 16px;color:var(--wam-muted);text-align:center;display:flex;align-items:center;justify-content:center;gap:10px}
  .wam-spinner{width:16px;height:16px;border:2px solid var(--wam-line);border-top-color:#00a884;border-radius:50%;animation:wam-spin .8s linear infinite}
  #wam-count{position:absolute;top:1px;right:-2px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#8696a0;color:#111b21;font:700 10px/16px system-ui;text-align:center;display:none}
  #wam-panel{position:fixed;z-index:99999;width:360px;display:none;flex-direction:column;border-radius:12px;box-shadow:0 4px 20px #0007;font:14px system-ui;overflow:hidden;background:#202c33;color:#e9edef;--wam-line:#2a3942;--wam-muted:#8696a0;--wam-hover:#2a3942;--wam-input:#2a3942}
  #wam-panel.wam-light{background:#fff;color:#111b21;--wam-line:#e9edef;--wam-muted:#667781;--wam-hover:#f0f2f5;--wam-input:#f0f2f5}
  #wam-panel.open{display:flex}
  #wam-head{padding:10px 12px 6px;font-weight:600;display:flex;align-items:baseline;justify-content:space-between}
  .wam-ver{font:400 11px system-ui;color:var(--wam-muted)}
  .wam-hr{display:flex;align-items:center;gap:8px}
  #wam-gear{border:0;background:transparent;color:var(--wam-muted);cursor:pointer;border-radius:6px;padding:3px 5px;display:flex;align-items:center}
  #wam-gear:hover,#wam-gear.on{background:var(--wam-hover);color:inherit}
  #wam-menu{display:none}
  #wam-menu.open{display:block}
  #wam-sum{margin:-2px 12px 4px;font-size:11px;color:var(--wam-muted);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #wam-sum:hover{color:inherit}
  #wam-auto{padding:8px 12px;border-top:1px solid var(--wam-line);font-size:12px;display:flex;flex-direction:column;gap:6px}
  #wam-auto label{display:flex;align-items:center;gap:6px}
  #wam-auto select{background:var(--wam-input);color:inherit;border:0;border-radius:6px;padding:2px 4px;font:12px system-ui}
  #wam-auto .wam-note{color:var(--wam-muted);font-size:11px}
  .wam-optrow{padding:4px 12px;font-size:12px;display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;color:var(--wam-muted)}
  .wam-optrow label{display:flex;align-items:center;gap:4px;white-space:nowrap}
  #wam-summary{padding:8px 12px 4px;font-size:13px}
  #wam-go{margin:4px 12px 4px;padding:9px 12px;border:0;border-radius:8px;background:#00a884;color:#111b21;font:600 14px system-ui;cursor:pointer}
  #wam-go:disabled{opacity:.45;cursor:default}
  #wam-status{padding:2px 12px 8px;font-size:12px;color:var(--wam-muted);min-height:16px}
  #wam-exc-head{padding:8px 12px 4px;font-weight:600;border-top:1px solid var(--wam-line);display:flex;align-items:center;justify-content:space-between;cursor:pointer;user-select:none}
  #wam-exc-head:hover{background:var(--wam-hover)}
  #wam-exc-head svg{transition:transform .15s;color:var(--wam-muted)}
  #wam-exc-head.collapsed svg{transform:rotate(-90deg)}
  #wam-exc-head .wam-exc-n{font-weight:400;font-size:12px;color:var(--wam-muted);margin-left:6px}
  #wam-exc-sub{padding:0 12px 6px;font-size:12px;color:var(--wam-muted)}
  #wam-search{margin:0 12px 8px;padding:7px 10px;border:0;border-radius:8px;background:var(--wam-input);color:inherit;font:14px system-ui;outline:none}
  #wam-search::placeholder{color:var(--wam-muted)}
  #wam-list{overflow-y:auto;flex:1;min-height:60px}
  .wam-sec{padding:6px 12px 2px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--wam-muted)}
  .wam-row{display:flex;align-items:center;gap:8px;padding:7px 12px;cursor:pointer;border-bottom:1px solid var(--wam-line)}
  .wam-row:hover{background:var(--wam-hover)}
  .wam-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .wam-tag{font-size:10px;color:var(--wam-muted);border:1px solid var(--wam-line);border-radius:6px;padding:0 5px}
  .wam-badge{background:#00a884;color:#111b21;border-radius:10px;padding:1px 7px;font-size:12px;font-weight:700}
  .wam-empty{padding:12px;color:var(--wam-muted);text-align:center;font-size:12px}`;
  document.head.appendChild(style);

  // ---------------------------------------------------------------- elements
  const rail = document.createElement('div');
  rail.id = 'wam-rail';
  const btn = document.createElement('button');
  btn.id = 'wam-btn';
  btn.type = 'button';
  btn.title = 'Mark groups & channels as read v' + VERSION;
  btn.setAttribute('aria-label', 'Mark groups and channels as read');
  btn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 13l4 4L14 8"/><path d="M10 15.5l1.5 1.5L21 7"/></svg>`;
  const count = document.createElement('span');
  count.id = 'wam-count';
  // auto-read badges: bolt = auto on receive, clock = auto every N minutes (both can show at once)
  const bRecv = document.createElement('span');
  bRecv.id = 'wam-b-recv';
  bRecv.className = 'wam-b';
  bRecv.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  const bTime = document.createElement('span');
  bTime.id = 'wam-b-time';
  bTime.className = 'wam-b';
  bTime.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/></svg>';
  rail.append(btn, count, bRecv, bTime);

  const panel = document.createElement('div');
  panel.id = 'wam-panel';
  const head = document.createElement('div');
  head.id = 'wam-head';
  head.textContent = 'Mark groups & channels as read';
  const ver = document.createElement('span');
  ver.className = 'wam-ver';
  ver.textContent = 'v' + VERSION;
  const gear = document.createElement('button');
  gear.id = 'wam-gear';
  gear.type = 'button';
  gear.title = 'Options';
  gear.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  const hr = document.createElement('span');
  hr.className = 'wam-hr';
  hr.append(ver, gear);
  head.appendChild(hr);
  const optRow = document.createElement('div');
  optRow.className = 'wam-optrow';
  const summary = document.createElement('div');
  summary.id = 'wam-summary';
  const go = document.createElement('button');
  go.id = 'wam-go';
  go.type = 'button';
  const status = document.createElement('div');
  status.id = 'wam-status';
  const excHead = document.createElement('div');
  excHead.id = 'wam-exc-head';
  const excLabel = document.createElement('span');
  const excN = document.createElement('span');
  excN.className = 'wam-exc-n';
  excLabel.append('Exceptions (kept unread)', excN);
  const chev = document.createElement('span');
  chev.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  chev.style.display = 'flex';
  excHead.append(excLabel, chev);
  const excSub = document.createElement('div');
  excSub.id = 'wam-exc-sub';
  excSub.textContent = 'Tick a group or channel to skip it when marking all as read.';
  const search = document.createElement('input');
  search.id = 'wam-search';
  search.type = 'search';
  search.placeholder = 'Search groups and channels';
  search.autocomplete = 'off';
  const list = document.createElement('div');
  list.id = 'wam-list';
  const autoBox = document.createElement('div');
  autoBox.id = 'wam-auto';
  const recvLbl = document.createElement('label');
  const recvCb = document.createElement('input');
  recvCb.type = 'checkbox';
  recvCb.checked = !!opts.autoReceive;
  recvCb.onchange = () => { opts.autoReceive = recvCb.checked; saveOpts(); lastAutoSig = ''; checkAuto(); };
  recvLbl.append(recvCb, ' Auto-read on receive (after a short pause)');
  const everyLbl = document.createElement('label');
  const everySel = document.createElement('select');
  [[0, 'Off'], [5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 hour']].forEach(([v, t]) => {
    const o = document.createElement('option');
    o.value = String(v); o.textContent = t;
    everySel.appendChild(o);
  });
  everySel.value = String(opts.autoEvery);
  if (everySel.value !== String(opts.autoEvery)) everySel.value = '0';
  everySel.onchange = () => { opts.autoEvery = Number(everySel.value) || 0; saveOpts(); lastTimed = Date.now(); };
  everyLbl.append('Auto-read every ', everySel);
  const autoNote = document.createElement('div');
  autoNote.className = 'wam-note';
  autoNote.textContent = 'Uses the filters and exceptions above. Sends read receipts automatically.';
  autoBox.append(recvLbl, everyLbl, autoNote);
  const menu = document.createElement('div');
  menu.id = 'wam-menu';
  menu.append(optRow, autoBox);
  const optSum = document.createElement('div');
  optSum.id = 'wam-sum';
  optSum.title = 'Click to change options and auto-read';
  let autoLabel = ''; // e.g. 'on receive + every 15 min'; empty when auto-read is off
  function updateSummary() {
    const on = [opts.groups && 'groups', opts.channels && 'channels', opts.includeMuted && 'muted', opts.includeArchived && 'archived'].filter(Boolean);
    const auto = [opts.autoReceive && 'on receive', opts.autoEvery && 'every ' + (opts.autoEvery === 60 ? '1 h' : opts.autoEvery + ' min')].filter(Boolean);
    autoLabel = auto.join(' + ');
    rail.classList.toggle('wam-recv', !!opts.autoReceive);
    rail.classList.toggle('wam-time', !!opts.autoEvery);
    btn.title = 'Mark groups & channels as read v' + VERSION + (autoLabel ? ' · auto-read: ' + autoLabel : '');
    optSum.textContent = (on.length ? on.join(', ') : 'nothing selected') + '  ·  auto: ' + (auto.length ? auto.join(' + ') : 'off');
  }
  function applyMenu() {
    menu.classList.toggle('open', !!opts.menuOpen);
    gear.classList.toggle('on', !!opts.menuOpen);
    optSum.style.display = opts.menuOpen ? 'none' : 'block';
    updateSummary();
  }
  gear.onclick = (e) => { e.stopPropagation(); opts.menuOpen = !opts.menuOpen; saveOpts(); applyMenu(); };
  optSum.onclick = gear.onclick;
  function applyExc() {
    const open = opts.excOpen !== false;
    excHead.classList.toggle('collapsed', !open);
    for (const el of [excSub, search, list]) el.style.display = open ? '' : 'none';
    const n = Object.keys(opts.exceptions).length;
    excN.textContent = n ? ' · ' + n : '';
  }
  excHead.onclick = () => { opts.excOpen = opts.excOpen === false; saveOpts(); applyExc(); lastSig = ''; renderAll(); };
  panel.append(head, optSum, menu, summary, go, status, excHead, excSub, search, list);
  document.body.appendChild(panel);

  const addToggle = (label, key) => {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = !!opts[key];
    c.onchange = () => { opts[key] = c.checked; saveOpts(); renderAll(); };
    l.append(c, ' ' + label);
    optRow.appendChild(l);
  };
  addToggle('groups', 'groups');
  addToggle('channels', 'channels');
  addToggle('muted', 'includeMuted');
  addToggle('archived', 'includeArchived');
  applyMenu();
  applyExc();

  // ------------------------------------------- mounting under "Unread DMs"
  function findMetaAI() {
    const b = document.querySelector('button[aria-label="Meta AI"]');
    if (!b) return null;
    let n = b;
    while (n.parentElement && n.parentElement.children.length === 1) n = n.parentElement;
    return n;
  }

  // WhatsApp's splash screen has no side rail yet: stay hidden until the app UI exists
  const appLoaded = () => !!document.querySelector('[data-testid="navbar-primary-section"], #pane-side');

  let mountQueued = false;
  function ensureMounted() {
    mountQueued = false;
    if (!appLoaded() && !document.querySelector('#wau-rail')) {
      if (rail.isConnected) rail.remove();
      return;
    }
    const dms = document.querySelector('#wau-rail');
    const dmsInRail = dms && !dms.classList.contains('wau-float');
    const target = dmsInRail ? dms : (dms ? null : findMetaAI());
    if (target) {
      if (rail.previousElementSibling !== target || rail.parentElement !== target.parentElement) target.after(rail);
      rail.classList.remove('wam-float');
      const nav = document.querySelector('[data-testid="navbar-primary-section"] button:not(#wam-btn):not(#wau-btn)');
      if (nav) rail.style.setProperty('--wam-icon', getComputedStyle(nav).color);
    } else if (!rail.isConnected || !rail.classList.contains('wam-float')) {
      rail.classList.add('wam-float');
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
    panel.classList.toggle('wam-light', !document.body.classList.contains('dark'));
    if (rail.classList.contains('wam-float')) {
      panel.style.left = 'auto';
      panel.style.right = '16px';
      panel.style.top = 'auto';
      panel.style.bottom = (innerHeight - r.top + 8) + 'px';
      panel.style.maxHeight = Math.max(240, r.top - 16) + 'px';
    } else {
      panel.style.right = 'auto';
      panel.style.left = (r.right + 12) + 'px';
      panel.style.bottom = 'auto';
      panel.style.top = Math.max(8, r.top) + 'px';
      panel.style.maxHeight = Math.max(240, innerHeight - r.top - 16) + 'px';
    }
  }

  function setOpen(open) {
    if (open && !rail.isConnected) return; // still on the splash screen
    if (open) { placePanel(); search.value = ''; lastSig = ''; }
    panel.classList.toggle('open', open);
    btn.classList.toggle('active', open);
    if (open) { refresh(); }
  }

  btn.onclick = (e) => { e.stopPropagation(); setOpen(!isOpen()); };
  document.addEventListener('mousedown', (e) => {
    if (isOpen() && !panel.contains(e.target) && !rail.contains(e.target)) setOpen(false);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) setOpen(false); });
  addEventListener('resize', () => { if (isOpen()) placePanel(); });

  // -------------------------------------------------------------------- data
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const idOf = (c) => (c.id && c.id._serialized) || String(c.id);
  const nameOf = (c) => c.formattedTitle || c.name || (c.contact && c.contact.name) || (c.id && c.id.user) || '?';
  const hasUnread = (c) => c.unreadCount > 0 || c.unreadCount === -1;
  const unreadN = (c) => (c.unreadCount > 0 ? c.unreadCount : (c.unreadCount === -1 ? 1 : 0));

  function channelModels() {
    try {
      const mod = window.require('WAWebNewsletterCollection');
      const coll = mod.NewsletterCollection || mod.default || mod;
      return coll.getModelsArray ? coll.getModelsArray() : (coll._models || []);
    } catch (_) { return []; }
  }

  let ready = false; // true once WhatsApp has handed over its chat list
  const setLoading = () => rail.classList.toggle('wam-loading', !ready);
  setLoading();
  setTimeout(() => { if (!ready) { ready = true; setLoading(); lastSig = ''; renderAll(); } }, 30000); // empty account: stop spinning
  let rows = []; // every group + channel: { id, name, kind, unread, muted, archived, raw }

  async function loadRows() {
    const out = [];
    const chats = await WPP.chat.list();
    if (chats.length && !ready) { ready = true; setLoading(); lastSig = ''; }
    for (const c of chats) {
      if (!c.isGroup) continue;
      out.push({ id: idOf(c), name: nameOf(c), kind: 'Group', unread: unreadN(c), muted: !!(c.mute && c.mute.isMuted), archived: !!c.archive, raw: c });
    }
    for (const m of channelModels()) {
      out.push({ id: idOf(m), name: nameOf(m), kind: 'Channel', unread: unreadN(m), muted: !!(m.mute && m.mute.isMuted), archived: false, raw: m });
    }
    return out;
  }

  const kindOn = (r) => (r.kind === 'Group' ? opts.groups : opts.channels);
  const pending = () => rows.filter((r) => r.unread > 0 && kindOn(r) && (opts.includeMuted || !r.muted) && (opts.includeArchived || !r.archived) && !opts.exceptions[r.id]);

  // ------------------------------------------------------------------ marking
  async function markGroup(t) {
    await WPP.chat.markIsRead(t.id);
    await sleep(250);
    if (t.raw.unreadCount > 0) {
      // community announcement groups can hold hidden system notices that markIsRead ignores
      await window.require('WAWebUpdateUnreadChatAction').markSeen(t.raw);
      await sleep(400);
      if (t.raw.unreadCount > 0) throw new Error('still unread');
    }
  }
  async function markChannel(m) {
    const U = window.require('WAWebUpdateUnreadChatAction');
    // same action WhatsApp uses for chats; signature differs between versions, so try both forms
    try { await U.sendSeen({ chat: m, afterAvailable: false }); } catch (_) {}
    await sleep(500);
    if (m.unreadCount > 0) { try { await U.sendSeen(m, false); } catch (_) {} await sleep(500); }
    if (m.unreadCount > 0) throw new Error('still unread');
  }

  let running = false;
  async function markAll() {
    if (running) return;
    const targets = pending();
    if (!targets.length) return;
    running = true;
    renderAll();
    let ok = 0;
    const failed = [];
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      status.textContent = `Marking ${i + 1} of ${targets.length}...`;
      try {
        if (t.kind === 'Group') await markGroup(t);
        else await markChannel(t.raw);
        ok++;
      } catch (err) {
        failed.push(t.name);
        console.warn('[WAM] could not mark as read:', t.kind, err);
      }
      await sleep(120 + Math.random() * 130); // gentle pace
    }
    running = false;
    await refresh();
    status.textContent = `Marked ${ok} as read.` + (failed.length ? ` ${failed.length} failed (${failed.slice(0, 3).join(', ')}${failed.length > 3 ? ', ...' : ''}).` : '');
  }
  go.onclick = markAll;

  // ------------------------------------------------------------- auto-read
  let lastAutoSig = '';
  let lastTimed = Date.now();
  let debTimer = null;
  const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  async function autoRun(reason) {
    if (running || !ready || !pending().length) return;
    await markAll();
    status.textContent = `Auto (${reason}, ${stamp()}): ` + status.textContent;
  }
  // called after every refresh: when the set of pending unread changes, wait for quiet, then mark
  function checkAuto() {
    if (!opts.autoReceive || !ready) return;
    const p = pending();
    const sig = p.map((r) => r.id + ':' + r.unread).join(',');
    if (!sig) { lastAutoSig = ''; return; }
    if (sig === lastAutoSig) return; // unchanged (e.g. a chat that failed to mark): do not loop
    lastAutoSig = sig;
    clearTimeout(debTimer);
    debTimer = setTimeout(() => autoRun('on receive'), DEBOUNCE_MS);
  }
  setInterval(() => {
    if (opts.autoEvery && Date.now() - lastTimed >= opts.autoEvery * 60000) {
      lastTimed = Date.now();
      autoRun('timer');
    }
  }, 15000);
  let hooked = false;
  function hookEvents() {
    if (hooked) return;
    try { WPP.on('chat.new_message', () => setTimeout(refresh, 600)); hooked = true; } catch (_) { /* polling covers it */ }
  }

  // ---------------------------------------------------------------- rendering
  let lastSig = '';

  function toggleException(r) {
    if (opts.exceptions[r.id]) delete opts.exceptions[r.id];
    else opts.exceptions[r.id] = r.name;
    saveOpts();
    lastSig = '';
    renderAll();
  }

  function makeRow(r, checked) {
    const row = document.createElement('div');
    row.className = 'wam-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.onclick = (e) => e.stopPropagation();
    cb.onchange = () => toggleException(r);
    const name = document.createElement('div');
    name.className = 'wam-name';
    name.textContent = r.name;
    const tag = document.createElement('span');
    tag.className = 'wam-tag';
    tag.textContent = r.kind;
    row.append(cb, name, tag);
    if (r.unread > 0) {
      const b = document.createElement('span');
      b.className = 'wam-badge';
      b.textContent = r.unread > 999 ? '999+' : String(r.unread);
      row.append(b);
    }
    row.onclick = () => toggleException(r);
    return row;
  }

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function renderAll() {
    const p = pending();
    const g = p.filter((r) => r.kind === 'Group').length;
    const c = p.filter((r) => r.kind === 'Channel').length;
    const skipped = rows.filter((r) => r.unread > 0 && kindOn(r) && opts.exceptions[r.id]).length;
    count.textContent = p.length > 99 ? '99+' : String(p.length);
    count.style.display = p.length ? 'block' : 'none';
    btn.title = `Mark groups & channels as read (${p.length} unread)` + (autoLabel ? ` · auto-read: ${autoLabel}` : '');
    summary.textContent = `${g} group${g === 1 ? '' : 's'} and ${c} channel${c === 1 ? '' : 's'} with unread` + (skipped ? ` (${skipped} kept unread by exceptions)` : '');
    go.disabled = running || !p.length;
    go.textContent = running ? 'Working...' : (p.length ? `Mark ${p.length} as read` : 'Nothing to mark');
    applyExc();
    if (!ready) {
      go.disabled = true;
      go.textContent = 'Loading...';
      if (!isOpen() || lastSig === 'loading') return;
      lastSig = 'loading';
      const m = document.createElement('div');
      m.className = 'wam-loadmsg';
      const sp = document.createElement('div');
      sp.className = 'wam-spinner';
      m.append(sp, 'Loading chats...');
      list.replaceChildren(m);
      return;
    }
    if (!isOpen()) return;

    const q = norm(search.value.trim());
    const excIds = new Set(Object.keys(opts.exceptions));
    const excRows = [...excIds].map((id) => rows.find((r) => r.id === id) || { id, name: opts.exceptions[id], kind: '?', unread: 0 })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    let others = rows.filter((r) => !excIds.has(r.id));
    if (q) others = others.filter((r) => norm(r.name).includes(q));
    else others = others.filter((r) => r.unread > 0);
    others.sort((a, b) => b.unread - a.unread || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    const shown = others.slice(0, 40);

    const sig = [excRows.map((r) => r.id + r.unread).join(','), shown.map((r) => r.id + ':' + r.unread).join(','), q, running].join('#');
    if (sig === lastSig) return;
    lastSig = sig;

    const keep = list.scrollTop;
    list.replaceChildren();
    const sec = (t) => { const d = document.createElement('div'); d.className = 'wam-sec'; d.textContent = t; list.appendChild(d); };
    if (excRows.length) { sec(`Exceptions (${excRows.length})`); excRows.forEach((r) => list.appendChild(makeRow(r, true))); }
    sec(q ? 'Search results' : 'Unread now');
    if (!shown.length) {
      const e = document.createElement('div');
      e.className = 'wam-empty';
      e.textContent = q ? 'No match' : 'No other unread groups or channels';
      list.appendChild(e);
    }
    shown.forEach((r) => list.appendChild(makeRow(r, false)));
    if (others.length > shown.length) {
      const e = document.createElement('div');
      e.className = 'wam-empty';
      e.textContent = `${others.length - shown.length} more - refine the search`;
      list.appendChild(e);
    }
    list.scrollTop = keep;
  }

  search.addEventListener('input', () => { lastSig = ''; renderAll(); });

  // ----------------------------------------------------------------- refresh
  let busy = false;
  async function refresh() {
    if (busy || running) return;
    if (!window.WPP || !WPP.isReady) { go.disabled = true; status.textContent = 'Waiting for WA-JS (needs the Unread DMs script)...'; renderAll(); return; }
    busy = true;
    try {
      rows = await loadRows();
      hookEvents();
      checkAuto();
      if (status.textContent.startsWith('Waiting')) status.textContent = '';
      renderAll();
    } catch (err) {
      console.error('[WAM] refresh failed', err);
    } finally {
      busy = false;
    }
  }

  setInterval(refresh, 5000);
  setTimeout(refresh, 1500);
})();
