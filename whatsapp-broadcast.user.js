// ==UserScript==
// @name         WhatsApp Web - Broadcast
// @namespace    local.wa-broadcast
// @version      0.2.1
// @description  Rail button: send one message (with or without media) to several contacts, paced and confirmed by you
// @match        https://web.whatsapp.com/*
// @noframes
// @homepageURL  https://github.com/fel-cesar/violent-userscripts
// @updateURL    https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-broadcast.user.js
// @downloadURL  https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-broadcast.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Needs WA-JS (window.WPP). It is loaded by the "WhatsApp Web - Unread DMs" script from this repo,
// so keep that script installed.
//
// Contacts: saved ones plus unsaved numbers WhatsApp already knows. Saved lists and templates are kept locally.
//
// Heads-up: WhatsApp's terms forbid bulk and automated messaging, and accounts get banned for it.
// This script is built to stay on the careful side: saved contacts only, small batches, a random
// pause between messages, a daily cap, and YOU confirm every batch. It never sends on its own.

(() => {
  'use strict';
  const VERSION = '0.2.1'; // keep in sync with @version
  const MAX_BATCH = 30; // hard cap on recipients per batch
  const MAX_ERRORS = 3; // stop the batch after this many failures in a row
  const MAX_FILE_MB = 64;

  // ---------------------------------------------------------------- settings
  const KEY = 'wbc-opts';
  const opts = Object.assign(
    { text: '', templates: [], lists: [], delayMin: 10, delayMax: 30, dailyCap: 60, sent: { day: '', n: 0 } },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })()
  );
  const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD, local time
  if (!opts.sent || opts.sent.day !== today()) opts.sent = { day: today(), n: 0 };
  const saveOpts = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (_) {} };

  // ------------------------------------------------------------------ styles
  const style = document.createElement('style');
  style.textContent = `
  #wbc-rail{position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center}
  #wbc-rail.wbc-float{position:fixed;right:16px;bottom:208px;z-index:99999;background:#00a884;border-radius:20px}
  #wbc-btn{position:relative;width:40px;height:40px;border:0;background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--wbc-icon,#8696a0)}
  #wbc-btn:hover,#wbc-btn.active{background:rgba(134,150,160,.2)}
  #wbc-rail.wbc-running #wbc-btn{color:#00a884}
  #wbc-rail.wbc-running::after{content:'';position:absolute;inset:5px;border:2px solid transparent;border-top-color:#00a884;border-radius:50%;animation:wbc-spin .9s linear infinite;pointer-events:none}
  @keyframes wbc-spin{to{transform:rotate(360deg)}}
  #wbc-panel{position:fixed;z-index:99999;width:380px;display:none;flex-direction:column;border-radius:12px;box-shadow:0 4px 20px #0007;font:14px system-ui;overflow:hidden;background:#202c33;color:#e9edef;--wbc-line:#2a3942;--wbc-muted:#8696a0;--wbc-hover:#2a3942;--wbc-input:#2a3942}
  #wbc-panel.wbc-light{background:#fff;color:#111b21;--wbc-line:#e9edef;--wbc-muted:#667781;--wbc-hover:#f0f2f5;--wbc-input:#f0f2f5}
  #wbc-panel.open{display:flex}
  #wbc-head{padding:10px 12px 4px;font-weight:600;display:flex;align-items:baseline;justify-content:space-between}
  .wbc-ver{font:400 11px system-ui;color:var(--wbc-muted)}
  #wbc-body{overflow-y:auto;flex:1;min-height:0}
  .wbc-note{padding:0 12px 6px;font-size:11px;color:var(--wbc-muted)}
  .wbc-sec{padding:8px 12px 4px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--wbc-muted);display:flex;justify-content:space-between;align-items:center}
  .wbc-sec b{color:inherit;font-weight:600;text-transform:none;letter-spacing:0}
  .wbc-link{border:0;background:transparent;color:#00a884;cursor:pointer;font:12px system-ui;padding:0 0 0 8px}
  .wbc-in,#wbc-text{margin:0 12px 6px;padding:7px 10px;border:0;border-radius:8px;background:var(--wbc-input);color:inherit;font:14px system-ui;outline:none;width:calc(100% - 24px);box-sizing:border-box}
  #wbc-text{resize:vertical;min-height:84px}
  .wbc-in::placeholder,#wbc-text::placeholder{color:var(--wbc-muted)}
  #wbc-list{max-height:170px;overflow-y:auto;border-top:1px solid var(--wbc-line);border-bottom:1px solid var(--wbc-line)}
  .wbc-row{display:flex;align-items:center;gap:8px;padding:5px 12px;cursor:pointer}
  .wbc-row:hover{background:var(--wbc-hover)}
  .wbc-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .wbc-num{font-size:11px;color:var(--wbc-muted)}
  .wbc-tag{font-size:10px;padding:1px 5px;border-radius:6px;background:var(--wbc-hover);color:var(--wbc-muted)}
  .wbc-bank{margin:0 12px 6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .wbc-bank select,.wbc-bank input{background:var(--wbc-input);color:inherit;border:0;border-radius:6px;padding:4px 6px;font:12px system-ui;min-width:0;flex:1}
  .wbc-empty{padding:12px;color:var(--wbc-muted);text-align:center;font-size:12px}
  .wbc-hint{padding:0 12px 6px;font-size:11px;color:var(--wbc-muted)}
  #wbc-filerow{padding:0 12px 6px;display:flex;align-items:center;gap:8px;font-size:12px}
  .wbc-btn2{border:1px solid var(--wbc-line);background:transparent;color:inherit;border-radius:8px;padding:5px 10px;cursor:pointer;font:13px system-ui}
  .wbc-btn2:hover{background:var(--wbc-hover)}
  .wbc-btn2:disabled{opacity:.45;cursor:default}
  #wbc-filechip{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--wbc-muted)}
  #wbc-prev{margin:0 12px 6px;padding:6px 8px;border-radius:8px;background:var(--wbc-hover);font-size:12px;white-space:pre-wrap;word-break:break-word;max-height:90px;overflow:auto;display:none}
  #wbc-prev.on{display:block}
  #wbc-limits{margin:0 12px 6px;font-size:12px;color:var(--wbc-muted)}
  #wbc-limits summary{cursor:pointer}
  #wbc-limits .wbc-lrow{display:flex;align-items:center;gap:6px;margin:6px 0;flex-wrap:wrap}
  #wbc-limits input{width:56px;background:var(--wbc-input);color:inherit;border:0;border-radius:6px;padding:3px 5px;font:12px system-ui}
  #wbc-actions{padding:4px 12px 8px;display:flex;gap:8px}
  #wbc-go{flex:1;padding:9px 12px;border:0;border-radius:8px;background:#00a884;color:#111b21;font:600 14px system-ui;cursor:pointer}
  #wbc-go:disabled{opacity:.45;cursor:default}
  #wbc-confirm,#wbc-run{display:none;margin:0 12px 8px;padding:10px;border-radius:8px;border:1px solid var(--wbc-line);font-size:13px}
  #wbc-confirm.on,#wbc-run.on{display:block}
  #wbc-confirm .wbc-crow,#wbc-run .wbc-crow{display:flex;gap:8px;margin-top:8px}
  #wbc-confirm .wbc-crow button.ok{flex:1;padding:8px;border:0;border-radius:8px;background:#00a884;color:#111b21;font:600 13px system-ui;cursor:pointer}
  #wbc-bar{height:6px;border-radius:3px;background:var(--wbc-input);overflow:hidden;margin:6px 0}
  #wbc-bar i{display:block;height:100%;width:0;background:#00a884;transition:width .3s}
  #wbc-status{padding:0 12px 6px;font-size:12px;color:var(--wbc-muted);min-height:16px}
  #wbc-log{padding:0 12px 10px;font-size:11px;color:var(--wbc-muted);max-height:110px;overflow-y:auto;white-space:pre-wrap}
  #wbc-log .bad{color:#f15c6d}`;
  document.head.appendChild(style);

  // ---------------------------------------------------------------- elements
  const rail = document.createElement('div');
  rail.id = 'wbc-rail';
  const btn = document.createElement('button');
  btn.id = 'wbc-btn';
  btn.type = 'button';
  btn.title = 'Broadcast v' + VERSION;
  btn.setAttribute('aria-label', 'Broadcast');
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>';
  rail.appendChild(btn);

  const panel = document.createElement('div');
  panel.id = 'wbc-panel';
  panel.innerHTML = `
    <div id="wbc-head"><span>Broadcast</span><span class="wbc-ver">v${VERSION}</span></div>
    <div id="wbc-body">
      <div class="wbc-note">Pauses between messages. You confirm every batch. Unsaved numbers are marked.</div>
      <div class="wbc-sec"><span>Recipients <b id="wbc-seln"></b></span><span><button class="wbc-link" id="wbc-all" type="button">Select shown</button><button class="wbc-link" id="wbc-none" type="button">Clear</button></span></div>
      <input class="wbc-in" id="wbc-search" placeholder="Search name or number..." autocomplete="off">
      <div class="wbc-bank"><select id="wbc-lsel"><option value="">Saved lists...</option></select><input id="wbc-lname" placeholder="List name"><button class="wbc-link" id="wbc-lsave" type="button">Save</button><button class="wbc-link" id="wbc-ldel" type="button">Delete</button></div>
      <div id="wbc-list"></div>
      <div class="wbc-sec"><span>Message</span></div>
      <div class="wbc-bank"><select id="wbc-tsel"><option value="">Templates...</option></select><input id="wbc-tname" placeholder="Template name"><button class="wbc-link" id="wbc-tsave" type="button">Save</button><button class="wbc-link" id="wbc-tdel" type="button">Delete</button></div>
      <textarea id="wbc-text" placeholder="Write your message..."></textarea>
      <div class="wbc-hint">{name} = first name &middot; {Hi|Hello|Hey} = one picked at random</div>
      <div id="wbc-filerow"><button class="wbc-btn2" id="wbc-attach" type="button">Attach media</button><span id="wbc-filechip"></span><button class="wbc-link" id="wbc-unattach" type="button" style="display:none">Remove</button><input id="wbc-file" type="file" style="display:none"></div>
      <div id="wbc-prev"></div>
      <details id="wbc-limits"><summary id="wbc-limsum"></summary>
        <div class="wbc-lrow">Pause between messages <input id="wbc-dmin" type="number" min="5" max="300"> to <input id="wbc-dmax" type="number" min="5" max="300"> s</div>
        <div class="wbc-lrow">Daily cap <input id="wbc-cap" type="number" min="1" max="300"> messages</div>
      </details>
      <div id="wbc-actions"><button class="wbc-btn2" id="wbc-test" type="button">Test to myself</button><button id="wbc-go" type="button"></button></div>
      <div id="wbc-confirm"><div id="wbc-ctext"></div><div class="wbc-crow"><button class="ok" id="wbc-yes" type="button">Yes, send</button><button class="wbc-btn2" id="wbc-no" type="button">Cancel</button></div></div>
      <div id="wbc-run"><div id="wbc-rtext"></div><div id="wbc-bar"><i></i></div><div class="wbc-crow"><button class="wbc-btn2" id="wbc-pause" type="button">Pause</button><button class="wbc-btn2" id="wbc-stop" type="button">Stop</button></div></div>
      <div id="wbc-status"></div>
      <div id="wbc-log"></div>
    </div>`;
  document.body.appendChild(panel);
  const $ = (id) => panel.querySelector('#' + id);
  const el = {
    seln: $('wbc-seln'), all: $('wbc-all'), none: $('wbc-none'), search: $('wbc-search'), list: $('wbc-list'),
    text: $('wbc-text'), attach: $('wbc-attach'), unattach: $('wbc-unattach'), file: $('wbc-file'), chip: $('wbc-filechip'),
    prev: $('wbc-prev'), limsum: $('wbc-limsum'), dmin: $('wbc-dmin'), dmax: $('wbc-dmax'), cap: $('wbc-cap'),
    test: $('wbc-test'), go: $('wbc-go'), confirm: $('wbc-confirm'), ctext: $('wbc-ctext'), yes: $('wbc-yes'), no: $('wbc-no'),
    run: $('wbc-run'), rtext: $('wbc-rtext'), bar: panel.querySelector('#wbc-bar i'), pause: $('wbc-pause'), stop: $('wbc-stop'),
    status: $('wbc-status'), log: $('wbc-log'),
    lsel: $('wbc-lsel'), lname: $('wbc-lname'), lsave: $('wbc-lsave'), ldel: $('wbc-ldel'),
    tsel: $('wbc-tsel'), tname: $('wbc-tname'), tsave: $('wbc-tsave'), tdel: $('wbc-tdel'),
  };

  // ------------------------------------------------------------------- state
  let contacts = []; // [{id, name, number, saved}]
  let contactsAt = 0;
  const sel = new Map(); // id -> contact
  let file = null;
  const run = { active: false, pause: false, stop: false };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const W = () => (window.WPP && window.WPP.isReady ? window.WPP : null);

  // --------------------------------------------------------------- templating
  // {a|b|c} -> one at random; {nome} / {name} -> first name of the recipient
  function render(tpl, c) {
    const first = ((c && c.name) || '').trim().split(/\s+/)[0] || '';
    let out = String(tpl).replace(/\{([^{}]*\|[^{}]*)\}/g, (_, g) => { const o = g.split('|'); return o[Math.floor(Math.random() * o.length)]; });
    // {name} (and the older {nome}); with no known name it disappears together with its separator
    out = first ? out.replace(/\{(nome|name)\}/gi, first) : out.replace(/[,\s]*\{(nome|name)\}/gi, '');
    return out.trim();
  }

  // ------------------------------------------------------------------ contacts
  async function loadContacts(force) {
    const w = W();
    if (!w) return false;
    if (!force && contacts.length && Date.now() - contactsAt < 60000) return true;
    let list = [];
    try { list = await w.contact.list(); } catch (_) {}
    const map = new Map();
    const isSaved = (c) => !!c && !!c.isMyContact && !!c.name && String(c.name).replace(/\D/g, '') !== String((c.id && c.id.user) || '');
    // saved contacts only come from the address book; the full contact store also holds every group participant (tens of thousands)
    for (const c of list || []) {
      if (!c || !c.id || c.id.server !== 'c.us' || c.isMe || !isSaved(c)) continue;
      map.set(c.id._serialized, { id: c.id._serialized, name: String(c.name), number: c.id.user, saved: true });
    }
    // unsaved: only people you actually have a chat with (chats are keyed by lid, the phone number is on the contact)
    try {
      const me = (w.conn.getMyUserId() || {})._serialized;
      for (const ch of (await w.chat.list({ onlyUsers: true })) || []) {
        const ct = ch.contact || {};
        const pn = ch.id.server === 'c.us' ? ch.id : ct.phoneNumber;
        const id = pn && pn._serialized;
        if (!id || !/@c\.us$/.test(id) || id === me || map.has(id) || ct.isMe) continue;
        map.set(id, { id, name: isSaved(ct) ? String(ct.name) : ct.pushname ? String(ct.pushname) : '', number: pn.user, saved: isSaved(ct) });
      }
    } catch (_) {}
    contacts = [...map.values()].sort((a, b) => (a.saved === b.saved ? (a.name || a.number).localeCompare(b.name || b.number, undefined, { sensitivity: 'base', numeric: true }) : a.saved ? -1 : 1));
    contactsAt = Date.now();
    return true;
  }

  const fmtNum = (n) => (n && n.length > 6 ? '+' + n : n || '');

  function renderList() {
    const q = el.search.value.trim().toLowerCase();
    const w = W();
    if (!w) { el.list.innerHTML = '<div class="wbc-empty">Waiting for WA-JS (needs the Unread DMs script)...</div>'; return; }
    if (!contacts.length) { el.list.innerHTML = '<div class="wbc-empty">Loading contacts...</div>'; return; }
    const shown = contacts.filter((c) => !q || (c.name || '').toLowerCase().includes(q) || c.number.includes(q.replace(/\D/g, '') || '\u0000'));
    el.list.textContent = '';
    if (!shown.length) { el.list.innerHTML = '<div class="wbc-empty">No contact matches.</div>'; return; }
    const frag = document.createDocumentFragment();
    for (const c of shown.slice(0, 200)) {
      const row = document.createElement('label');
      row.className = 'wbc-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = sel.has(c.id);
      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (sel.size >= MAX_BATCH) { cb.checked = false; say(`At most ${MAX_BATCH} recipients per batch.`); return; }
          sel.set(c.id, c);
        } else sel.delete(c.id);
        update();
      });
      const nm = document.createElement('span');
      nm.className = 'wbc-name';
      nm.textContent = c.saved ? c.name : (c.name ? '~' + c.name : fmtNum(c.number));
      const num = document.createElement('span');
      num.className = 'wbc-num';
      num.textContent = c.saved || c.name ? fmtNum(c.number) : '';
      row.append(cb, nm, num);
      if (!c.saved) { const tg = document.createElement('span'); tg.className = 'wbc-tag'; tg.textContent = 'unsaved'; row.append(tg); }
      frag.appendChild(row);
    }
    if (shown.length > 200) { const m = document.createElement('div'); m.className = 'wbc-empty'; m.textContent = `${shown.length - 200} more: refine the search`; frag.appendChild(m); }
    el.list.appendChild(frag);
  }

  // ---------------------------------------------------------------------- UI
  const say = (t) => { el.status.textContent = t || ''; };
  const hhmmss = () => new Date().toLocaleTimeString('en-GB');
  function log(t, bad) {
    const d = document.createElement('div');
    if (bad) d.className = 'bad';
    d.textContent = hhmmss() + ' ' + t;
    el.log.appendChild(d);
    while (el.log.childNodes.length > 200) el.log.removeChild(el.log.firstChild);
    el.log.scrollTop = el.log.scrollHeight;
  }
  const sentLeft = () => Math.max(0, opts.dailyCap - (opts.sent.day === today() ? opts.sent.n : 0));
  const eta = (n) => Math.max(1, Math.round((n * (opts.delayMin + opts.delayMax)) / 2 / 60));

  function update() {
    const n = sel.size;
    el.seln.textContent = n ? `(${n}/${MAX_BATCH})` : '';
    el.go.textContent = n ? `Send to ${n} contact${n > 1 ? 's' : ''}` : 'Pick recipients';
    const hasContent = !!(el.text.value.trim() || file);
    el.go.disabled = run.active || !n || !hasContent;
    el.test.disabled = run.active || !hasContent;
    el.limsum.textContent = `Limits: ${opts.delayMin}-${opts.delayMax} s pause · sent today ${opts.sent.n}/${opts.dailyCap}`;
    // preview of the rendered message for the first recipient
    const first = [...sel.values()][0];
    const t = el.text.value.trim();
    if (t || file) {
      el.prev.classList.add('on');
      el.prev.textContent = (first ? `Preview for ${first.name}:\n` : 'Preview:\n') + (render(t, first || { name: 'Name' }) || '(media only)');
    } else el.prev.classList.remove('on');
    rail.classList.toggle('wbc-running', run.active);
    btn.title = 'Broadcast v' + VERSION + (run.active ? ' · sending...' : '');
  }

  function setFile(f) {
    if (f && f.size > MAX_FILE_MB * 1048576) { say(`File too large (max ${MAX_FILE_MB} MB).`); return; }
    file = f || null;
    el.chip.textContent = f ? `${f.name} (${f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'})` : '';
    el.unattach.style.display = f ? '' : 'none';
    el.attach.textContent = f ? 'Change media' : 'Attach media';
    if (!f) el.file.value = '';
    update();
  }

  el.attach.addEventListener('click', () => el.file.click());
  el.file.addEventListener('change', () => setFile(el.file.files[0] || null));
  el.unattach.addEventListener('click', () => setFile(null));
  el.text.addEventListener('paste', (e) => {
    const f = [...((e.clipboardData && e.clipboardData.files) || [])][0];
    if (f) { e.preventDefault(); setFile(f); }
  });
  let saveT = 0;
  el.text.addEventListener('input', () => { update(); clearTimeout(saveT); saveT = setTimeout(() => { opts.text = el.text.value; saveOpts(); }, 400); });
  el.search.addEventListener('input', renderList);
  el.all.addEventListener('click', () => {
    const q = el.search.value.trim().toLowerCase();
    const shown = contacts.filter((c) => !q || (c.name || '').toLowerCase().includes(q) || c.number.includes(q.replace(/\D/g, '') || '\u0000'));
    for (const c of shown) { if (sel.size >= MAX_BATCH) { say(`At most ${MAX_BATCH} recipients per batch.`); break; } sel.set(c.id, c); }
    renderList(); update();
  });
  el.none.addEventListener('click', () => { sel.clear(); renderList(); update(); });
  const bindNum = (input, key, lo, hi) => input.addEventListener('change', () => {
    let v = Math.round(+input.value || opts[key]);
    v = Math.min(hi, Math.max(lo, v));
    opts[key] = v;
    if (opts.delayMax < opts.delayMin) { if (key === 'delayMin') opts.delayMax = v; else opts.delayMin = v; }
    el.dmin.value = opts.delayMin; el.dmax.value = opts.delayMax; el.cap.value = opts.dailyCap;
    saveOpts(); update();
  });
  bindNum(el.dmin, 'delayMin', 5, 300); bindNum(el.dmax, 'delayMax', 5, 300); bindNum(el.cap, 'dailyCap', 1, 300);

  // ------------------------------------------------------ saved lists/templates
  function fillBank(sel2, items, ph) {
    sel2.textContent = '';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = ph; sel2.appendChild(o0);
    items.forEach((it, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = it.name; sel2.appendChild(o); });
  }
  function refreshBanks() { fillBank(el.lsel, opts.lists, 'Saved lists...'); fillBank(el.tsel, opts.templates, 'Templates...'); }
  const upsert = (arr, item) => { const i = arr.findIndex((x) => x.name.toLowerCase() === item.name.toLowerCase()); if (i >= 0) arr[i] = item; else arr.push(item); };
  el.tsave.addEventListener('click', () => {
    const name = el.tname.value.trim() || (el.tsel.value !== '' ? el.tsel.selectedOptions[0].textContent : '');
    if (!name || !el.text.value.trim()) { say('Write a message and a template name first.'); return; }
    upsert(opts.templates, { name: name.slice(0, 40), text: el.text.value }); saveOpts(); refreshBanks(); el.tname.value = ''; say('Template saved.');
  });
  el.tsel.addEventListener('change', () => {
    const t = opts.templates[+el.tsel.value];
    if (t) { el.text.value = t.text; opts.text = t.text; saveOpts(); update(); }
  });
  el.tdel.addEventListener('click', () => {
    if (el.tsel.value === '') return;
    opts.templates.splice(+el.tsel.value, 1); saveOpts(); refreshBanks(); say('Template deleted.');
  });
  el.lsave.addEventListener('click', () => {
    const name = el.lname.value.trim() || (el.lsel.value !== '' ? el.lsel.selectedOptions[0].textContent : '');
    if (!name || !sel.size) { say('Select recipients and give the list a name first.'); return; }
    upsert(opts.lists, { name: name.slice(0, 40), items: [...sel.values()].map((c) => ({ id: c.id, name: c.name, number: c.number, saved: c.saved })) });
    saveOpts(); refreshBanks(); el.lname.value = ''; say('List saved.');
  });
  el.lsel.addEventListener('change', () => {
    const l = opts.lists[+el.lsel.value];
    if (!l) return;
    sel.clear();
    for (const it of l.items.slice(0, MAX_BATCH)) sel.set(it.id, contacts.find((c) => c.id === it.id) || it);
    renderList(); update(); say(`Loaded "${l.name}": ${sel.size} recipient(s).`);
  });
  el.ldel.addEventListener('click', () => {
    if (el.lsel.value === '') return;
    opts.lists.splice(+el.lsel.value, 1); saveOpts(); refreshBanks(); say('List deleted.');
  });

  // ------------------------------------------------------------------ sending
  function fileType(f) {
    const t = (f.type || '').toLowerCase();
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('video/')) return 'video';
    if (t.startsWith('audio/')) return 'audio';
    return 'document';
  }

  async function sendOne(id, text) {
    const w = W();
    if (!w) throw new Error('WA-JS not ready');
    let r;
    if (file) r = await w.chat.sendFileMessage(id, file, { type: fileType(file), caption: text || undefined, filename: file.name, createChat: true });
    else r = await w.chat.sendTextMessage(id, text, { createChat: true });
    // wait for the server result when WA-JS exposes it
    if (r && r.sendMsgResult && typeof r.sendMsgResult.then === 'function') {
      const res = await r.sendMsgResult;
      const code = res && (res.messageSendResult || res);
      if (typeof code === 'string' && code !== 'OK') throw new Error(code);
    }
    return r;
  }

  async function testToMe() {
    const w = W();
    if (!w) { say('WA-JS not ready.'); return; }
    const t = el.text.value.trim();
    if (!t && !file) return;
    el.test.disabled = true;
    try {
      const me = w.conn.getMyUserId()._serialized;
      await sendOne(me, render(t, { name: 'Test' }));
      say('Test sent to your own chat.');
      log('Test sent to yourself');
    } catch (e) {
      say('Test failed: ' + (e && e.message ? e.message : e));
      log('Test failed: ' + (e && e.message ? e.message : e), true);
    }
    update();
  }

  function askConfirm() {
    const n = sel.size;
    if (!n || run.active) return;
    if (n > sentLeft()) { say(`That would pass your daily cap (${opts.sent.n}/${opts.dailyCap} sent today). Send fewer or raise the cap in Limits.`); return; }
    el.ctext.textContent = `Send ${file ? 'this media' + (el.text.value.trim() ? ' with your text' : '') : 'this message'} to ${n} contact${n > 1 ? 's' : ''}? ` +
      `One every ${opts.delayMin}-${opts.delayMax} s, about ${eta(n)} min in total. Keep this tab open.`;
    el.confirm.classList.add('on');
    el.go.disabled = true;
    el.test.disabled = true;
  }
  const hideConfirm = () => { el.confirm.classList.remove('on'); update(); };

  async function runBatch() {
    el.confirm.classList.remove('on');
    const list = [...sel.values()];
    const tpl = el.text.value;
    run.active = true; run.pause = false; run.stop = false;
    el.run.classList.add('on');
    el.pause.textContent = 'Pause';
    update();
    log(`Batch started: ${list.length} contact(s)${file ? ' + media' : ''}`);
    let ok = 0, fail = 0, streak = 0;
    for (let i = 0; i < list.length; i++) {
      if (run.stop) break;
      while (run.pause && !run.stop) await sleep(300);
      if (run.stop) break;
      const c = list[i];
      el.rtext.textContent = `Sending ${i + 1}/${list.length}: ${c.name}`;
      el.bar.style.width = (i / list.length) * 100 + '%';
      try {
        await sendOne(c.id, render(tpl, c));
        ok++; streak = 0;
        opts.sent = { day: today(), n: (opts.sent.day === today() ? opts.sent.n : 0) + 1 };
        saveOpts();
        log('✓ ' + c.name);
      } catch (e) {
        fail++; streak++;
        log(`✗ ${c.name}: ${e && e.message ? e.message : e}`, true);
        if (streak >= MAX_ERRORS) { log(`Stopped: ${MAX_ERRORS} failures in a row`, true); run.stop = true; break; }
      }
      update();
      if (i < list.length - 1 && !run.stop) {
        let wait = Math.round(rand(opts.delayMin, opts.delayMax));
        while (wait > 0 && !run.stop) {
          if (run.pause) { el.rtext.textContent = `Paused after ${i + 1}/${list.length}`; await sleep(300); continue; }
          el.rtext.textContent = `Sent ${i + 1}/${list.length} · next in ${wait} s`;
          await sleep(1000);
          wait--;
        }
      }
    }
    run.active = false;
    el.run.classList.remove('on');
    el.bar.style.width = '0';
    const msg = `${run.stop ? 'Stopped' : 'Done'}: ${ok} sent, ${fail} failed` + (run.stop && ok + fail < list.length ? `, ${list.length - ok - fail} not sent` : '');
    say(msg);
    log(msg, fail > 0);
    update();
  }

  el.test.addEventListener('click', testToMe);
  el.go.addEventListener('click', askConfirm);
  el.no.addEventListener('click', hideConfirm);
  el.yes.addEventListener('click', runBatch);
  el.pause.addEventListener('click', () => { run.pause = !run.pause; el.pause.textContent = run.pause ? 'Resume' : 'Pause'; });
  el.stop.addEventListener('click', () => { run.stop = true; run.pause = false; });
  window.addEventListener('beforeunload', (e) => { if (run.active) { e.preventDefault(); e.returnValue = ''; } });

  // -------------------------------------------------------------- open/close
  const isOpen = () => panel.classList.contains('open');
  function placePanel() {
    const r = btn.getBoundingClientRect();
    panel.classList.toggle('wbc-light', !document.body.classList.contains('dark'));
    if (rail.classList.contains('wbc-float')) {
      panel.style.left = 'auto'; panel.style.right = '16px'; panel.style.top = 'auto';
      panel.style.bottom = (innerHeight - r.top + 8) + 'px';
      panel.style.maxHeight = Math.max(260, r.top - 16) + 'px';
    } else {
      panel.style.right = 'auto'; panel.style.bottom = 'auto';
      panel.style.left = (r.right + 12) + 'px';
      panel.style.top = Math.max(8, Math.min(r.top, innerHeight - 520)) + 'px';
      panel.style.maxHeight = (innerHeight - Math.max(8, Math.min(r.top, innerHeight - 520)) - 16) + 'px';
    }
  }
  async function setOpen(open) {
    if (open && !rail.isConnected) return; // still on the splash screen
    if (open) {
      placePanel();
      el.text.value = el.text.value || opts.text || '';
      el.dmin.value = opts.delayMin; el.dmax.value = opts.delayMax; el.cap.value = opts.dailyCap;
      refreshBanks(); renderList(); update();
    }
    panel.classList.toggle('open', open);
    btn.classList.toggle('active', open);
    if (open) { await loadContacts(true); renderList(); update(); }
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!isOpen()); });
  document.addEventListener('mousedown', (e) => {
    if (isOpen() && !panel.contains(e.target) && !rail.contains(e.target)) setOpen(false);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen() && !run.active) setOpen(false); });
  addEventListener('resize', () => { if (isOpen()) placePanel(); });

  // ---------------------------------------------------------------- mounting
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
    if (!appLoaded()) { if (rail.isConnected) rail.remove(); return; }
    const inRail = (s) => { const x = document.querySelector(s); return x && !/-float\b/.test(x.className) ? x : null; };
    const prev = inRail('#wam-rail') || inRail('#wau-rail');
    const target = prev || (document.querySelector('#wau-rail, #wam-rail') ? null : findMetaAI());
    if (target) {
      if (rail.previousElementSibling !== target || rail.parentElement !== target.parentElement) target.after(rail);
      rail.classList.remove('wbc-float');
      const nav = document.querySelector('[data-testid="navbar-primary-section"] button:not(#wbc-btn):not(#wam-btn):not(#wau-btn):not(.wqol-rbtn)');
      if (nav) rail.style.setProperty('--wbc-icon', getComputedStyle(nav).color);
    } else if (!rail.isConnected || !rail.classList.contains('wbc-float')) {
      rail.classList.add('wbc-float');
      document.body.appendChild(rail);
    }
  }
  const queueMount = () => { if (!mountQueued) { mountQueued = true; requestAnimationFrame(ensureMounted); } };
  new MutationObserver(queueMount).observe(document.body, { childList: true, subtree: true });
  ensureMounted();

  // keep the contact list fresh while the panel is open and WA-JS comes up late
  setInterval(async () => { if (isOpen() && !run.active && !contacts.length && W()) { await loadContacts(true); renderList(); update(); } }, 2000);
  update();
})();
