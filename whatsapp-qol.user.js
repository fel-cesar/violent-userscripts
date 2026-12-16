// ==UserScript==
// @name         WhatsApp Web - Quality of Life
// @namespace    local.wa-qol
// @version      0.5.4
// @description  Small layout tweaks with an options menu to switch each one on or off. Now: collapse the chat list (edge handle, hover peek, Alt+Shift+L)
// @match        https://web.whatsapp.com/*
// @noframes
// @homepageURL  https://github.com/fel-cesar/violent-userscripts
// @updateURL    https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-qol.user.js
// @downloadURL  https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-qol.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Standalone: needs neither WA-JS nor the other scripts. It only moves layout around.
// The chat list sits in one column next to the chat; we find it from #side (WhatsApp's class
// names are generated and change often) and shrink it to 0 width. Nothing is removed from the page.
// The rail button is a sliders icon (not a gear, so it is not mistaken for WhatsApp's settings): it opens a small menu with one switch per feature.

(() => {
  'use strict';
  const VERSION = '0.5.4'; // keep in sync with @version
  const ANIM_MS = 180;
  const PEEK_DELAY = 150; // hover on the edge this long before the list slides in
  const PEEK_LEAVE = 350; // after the mouse leaves, wait this long before the list slides out

  // ---------------------------------------------------------------- settings
  const KEY = 'wqol-opts';
  // collapse: feature on/off · peek: hover peek
  // chatsToggle: the Chats icon (top left) toggles the list · narrow: let the chat shrink below WhatsApp's minimum width
  // fixed/width: the expanded list has a fixed width (px) instead of 40% of the window
  // hidden (list currently collapsed) is NOT saved: WhatsApp always starts with the list visible.
  const opts = Object.assign(
    { collapse: true, peek: true, chatsToggle: true, narrow: true, fixed: true, width: 380 },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })()
  );
  opts.hidden = false;
  if (!(opts.width >= 240 && opts.width <= 700)) opts.width = 380;
  const saveOpts = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ collapse: opts.collapse, peek: opts.peek, chatsToggle: opts.chatsToggle, narrow: opts.narrow, fixed: opts.fixed, width: opts.width })); } catch (_) {}
  };
  const isHidden = () => opts.collapse && opts.hidden; // the list is really collapsed

  // ------------------------------------------------------------------ styles
  const style = document.createElement('style');
  style.textContent = `
  .wqol-rail{position:relative;width:40px;display:flex;flex-direction:column;align-items:center}
  .wqol-k{transition:transform .28s cubic-bezier(.3,.7,.3,1)}
  .wqol-k2{transition-delay:.04s}.wqol-k3{transition-delay:.08s}
  #wqol-btn:hover .wqol-k1,#wqol-btn.active .wqol-k1{transform:translateX(8px)}
  #wqol-btn:hover .wqol-k2,#wqol-btn.active .wqol-k2{transform:translateX(-8px)}
  #wqol-btn:hover .wqol-k3,#wqol-btn.active .wqol-k3{transform:translateX(6px)}
  @media (prefers-reduced-motion:reduce){.wqol-k{transition:none}}
  .wqol-sep{width:24px;height:1px;margin:5px 0 4px;background:rgba(134,150,160,.35)}
  #wqol-rail.wqol-float{position:fixed;right:16px;bottom:112px;z-index:99999;background:#00a884;border-radius:20px}
  .wqol-float .wqol-sep{display:none}
  [data-wqol-row][data-wqol-narrow]{min-width:0!important}
  [data-wqol-line="off"]{border-left-color:transparent!important;border-right-color:transparent!important;box-shadow:none!important}
  .wqol-rbtn{position:relative;width:40px;height:40px;border:0;background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--wqol-icon,#8696a0)}
  .wqol-rbtn:hover,.wqol-rbtn.active{background:rgba(134,150,160,.2)}
  [data-wqol-col][data-wqol-fixed]:not([data-wqol-state]){flex:0 0 var(--wqol-fw)!important;flex-basis:var(--wqol-fw)!important;width:var(--wqol-fw)!important;max-width:var(--wqol-fw)!important;min-width:0!important}
  [data-wqol-col]{transition:flex-basis ${ANIM_MS}ms ease,max-width ${ANIM_MS}ms ease,width ${ANIM_MS}ms ease,min-width ${ANIM_MS}ms ease}
  [data-wqol-col][data-wqol-state="hidden"]{flex:0 0 0!important;flex-basis:0!important;width:0!important;min-width:0!important;max-width:0!important;padding:0!important;margin:0!important;overflow:hidden!important;border:0!important;box-shadow:none!important;visibility:hidden;transition:flex-basis ${ANIM_MS}ms ease,max-width ${ANIM_MS}ms ease,width ${ANIM_MS}ms ease,min-width ${ANIM_MS}ms ease,visibility 0s linear ${ANIM_MS}ms}
  [data-wqol-col][data-wqol-state="peek"]{position:fixed!important;top:0;bottom:0;left:var(--wqol-left)!important;width:var(--wqol-w)!important;max-width:none!important;min-width:0!important;flex:none!important;z-index:99990;box-shadow:8px 0 28px #0009;animation:wqol-in ${ANIM_MS}ms ease}
  @keyframes wqol-in{from{transform:translateX(-14px);opacity:0}to{transform:none;opacity:1}}
  #wqol-edge{position:fixed;top:50%;width:30px;height:140px;margin-top:-70px;z-index:99995;display:none;align-items:center;justify-content:center;cursor:pointer;transition:left ${ANIM_MS}ms ease}
  #wqol-edge.on{display:flex}
  #wqol-edge i{width:24px;height:76px;border-radius:12px;background:#202c33;color:#aebac1;box-shadow:0 1px 8px #0007;display:flex;align-items:center;justify-content:center;opacity:.55;transition:opacity .12s,background .12s}
  #wqol-edge.light i{background:#fff;color:#54656f}
  #wqol-edge:hover i{opacity:1;background:#00a884;color:#111b21}
  #wqol-panel{position:fixed;z-index:99999;width:290px;display:none;flex-direction:column;border-radius:12px;box-shadow:0 4px 20px #0007;font:14px system-ui;overflow:hidden;background:#202c33;color:#e9edef;--q-line:#2a3942;--q-muted:#8696a0;--q-hover:#2a3942}
  #wqol-panel.wqol-light{background:#fff;color:#111b21;--q-line:#e9edef;--q-muted:#667781;--q-hover:#f0f2f5}
  #wqol-panel.open{display:flex}
  #wqol-head{padding:10px 12px 6px;font-weight:600;display:flex;align-items:baseline;justify-content:space-between}
  .wqol-ver{font:400 11px system-ui;color:var(--q-muted)}
  .wqol-row{display:flex;align-items:flex-start;gap:8px;padding:8px 12px;cursor:pointer}
  .wqol-row:hover{background:var(--q-hover)}
  .wqol-row input{margin:2px 0 0;accent-color:#00a884}
  .wqol-row small{display:block;color:var(--q-muted);font-size:11px;margin-top:1px}
  .wqol-sub{padding-left:34px;padding-top:5px;padding-bottom:5px;font-size:13px}
  .wqol-sub.dis{opacity:.4;pointer-events:none}
  .wqol-row select{margin-left:6px;background:var(--q-hover);color:inherit;border:0;border-radius:6px;padding:1px 4px;font:12px system-ui}
  .wqol-foot{padding:6px 12px 10px;border-top:1px solid var(--q-line);font-size:11px;color:var(--q-muted)}`;
  document.head.appendChild(style);

  // ---------------------------------------------------------------- elements
  // three sliders whose knobs slide on hover (and stay moved while the menu is open)
  const SLIDERS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle class="wqol-k wqol-k1" cx="8" cy="6" r="2.5" fill="currentColor" stroke="none"/><circle class="wqol-k wqol-k2" cx="16" cy="12" r="2.5" fill="currentColor" stroke="none"/><circle class="wqol-k wqol-k3" cx="10" cy="18" r="2.5" fill="currentColor" stroke="none"/></svg>';

  const rail = document.createElement('div');
  rail.id = 'wqol-rail';
  rail.className = 'wqol-rail';
  const btn = document.createElement('button');
  btn.id = 'wqol-btn';
  btn.className = 'wqol-rbtn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Quality of Life options');
  btn.title = 'Quality of Life options v' + VERSION;
  btn.innerHTML = SLIDERS;
  const sep = document.createElement('div');
  sep.className = 'wqol-sep';
  rail.append(btn, sep);

  const edge = document.createElement('div');
  edge.id = 'wqol-edge';
  const edgeI = document.createElement('i');
  edge.appendChild(edgeI);

  // ---------------------------------------------------------------- the menu
  const panel = document.createElement('div');
  panel.id = 'wqol-panel';
  const head = document.createElement('div');
  head.id = 'wqol-head';
  head.innerHTML = '<span>Quality of Life</span><span class="wqol-ver">v' + VERSION + '</span>';
  panel.appendChild(head);

  function addRow(key, title, hint, sub) {
    const row = document.createElement('label');
    row.className = 'wqol-row' + (sub ? ' wqol-sub' : '');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!opts[key];
    const txt = document.createElement('span');
    txt.innerHTML = '<span>' + title + '</span>' + (hint ? '<small>' + hint + '</small>' : '');
    row.append(cb, txt);
    cb.addEventListener('change', () => { opts[key] = cb.checked; saveOpts(); apply(); syncMenu(); });
    panel.appendChild(row);
    return { row, cb };
  }
  const rows = {
    collapse: addRow('collapse', 'Collapse chat list', 'Handle on the divider and Alt+Shift+L hide it so the chat gets the full width.'),
    peek: addRow('peek', 'Hover peek', 'Point at the left edge while hidden to slide the list over the chat.', true),
    chatsToggle: addRow('chatsToggle', 'Chats icon toggles the list', 'Click Chats (top left) to hide or show the list. From another tab it just switches back to Chats.', true),
    fixed: addRow('fixed', 'Fixed list width', 'The list keeps this width instead of 40% of the window, since a wider list is of no use.'),
    narrow: addRow('narrow', 'Narrow window', 'Lets the chat shrink below WhatsApp\'s minimum width (about 750px), so a side panel or small window does not clip it.'),
  };
  const wsel = document.createElement('select');
  [300, 340, 380, 420, 480, 560].forEach((v) => { const o = document.createElement('option'); o.value = v; o.textContent = v + 'px'; wsel.appendChild(o); });
  wsel.value = String(opts.width);
  if (wsel.value !== String(opts.width)) { const o = document.createElement('option'); o.value = opts.width; o.textContent = opts.width + 'px'; wsel.appendChild(o); wsel.value = String(opts.width); }
  wsel.addEventListener('change', () => { opts.width = +wsel.value; saveOpts(); apply(); });
  rows.fixed.row.firstElementChild.nextElementSibling.firstElementChild.appendChild(wsel);
  const foot = document.createElement('div');
  foot.className = 'wqol-foot';
  foot.textContent = 'More tweaks will show up here as switches.';
  panel.appendChild(foot);
  document.body.appendChild(panel);

  function syncMenu() {
    for (const k of Object.keys(rows)) rows[k].cb.checked = !!opts[k];
    rows.peek.row.classList.toggle('dis', !opts.collapse);
    rows.chatsToggle.row.classList.toggle('dis', !opts.collapse);
    wsel.disabled = !opts.fixed;
  }

  const isOpen = () => panel.classList.contains('open');
  function placePanel() {
    const r = btn.getBoundingClientRect();
    panel.classList.toggle('wqol-light', !document.body.classList.contains('dark'));
    if (rail.classList.contains('wqol-float')) {
      panel.style.left = 'auto';
      panel.style.right = '16px';
      panel.style.top = 'auto';
      panel.style.bottom = (innerHeight - r.top + 8) + 'px';
    } else {
      panel.style.right = 'auto';
      panel.style.left = (r.right + 12) + 'px';
      panel.style.top = 'auto';
      panel.style.bottom = Math.max(8, innerHeight - r.bottom) + 'px'; // grows upward from the button
    }
  }
  function setOpen(open) {
    if (open && !rail.isConnected) return; // still on the splash screen
    if (open) { placePanel(); syncMenu(); }
    panel.classList.toggle('open', open);
    btn.classList.toggle('active', open);
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!isOpen()); });
  document.addEventListener('mousedown', (e) => {
    if (isOpen() && !panel.contains(e.target) && !rail.contains(e.target)) setOpen(false);
  }, true);
  addEventListener('resize', () => { if (isOpen()) placePanel(); });

  // ----------------------------------------------------------- find the column
  // Walk up from #side to the child of the flex row that also holds the open chat.
  function findCol() {
    const side = document.querySelector('#side');
    if (!side) return null;
    let n = side;
    while (n.parentElement && n.parentElement !== document.body) {
      const p = n.parentElement;
      const cs = getComputedStyle(p);
      if (cs.display === 'flex' && cs.flexDirection === 'row' && p.children.length >= 2 &&
          n.getBoundingClientRect().width < p.getBoundingClientRect().width * 0.9) return n;
      n = p;
    }
    return null;
  }

  let col = null;
  const geom = { left: 0, ratio: 0.4, width: 0 };
  let peek = false;
  let peekTimer = 0, leaveTimer = 0;

  function measure() {
    if (!col || col.hasAttribute('data-wqol-state')) return;
    const r = col.getBoundingClientRect();
    const row = col.parentElement.getBoundingClientRect();
    if (r.width < 50) return;
    geom.left = r.left;
    geom.width = r.width;
    geom.ratio = row.width ? r.width / row.width : 0.4;
  }
  const rowWidth = () => col.parentElement.getBoundingClientRect().width || window.innerWidth;
  // fixed: the fixed width, but never more than 60% of the window; otherwise WhatsApp's own share (~40%)
  const listWidth = () => (opts.fixed ? Math.round(Math.min(opts.width, rowWidth() * 0.6)) : Math.round(rowWidth() * geom.ratio) || geom.width);
  // the peeking list stays usable in narrow windows: at least ~340px when there is room
  const peekWidth = () => Math.max(listWidth(), Math.min(340, innerWidth - geom.left - 24));

  function apply() {
    const hidden = isHidden();
    if (!hidden || !opts.peek) peek = false;
    if (col) {
      if (hidden && peek) col.style.setProperty('--wqol-w', peekWidth() + 'px');
      col.style.setProperty('--wqol-left', geom.left + 'px');
      if (hidden) col.setAttribute('data-wqol-state', peek ? 'peek' : 'hidden');
      else col.removeAttribute('data-wqol-state');
      if (!hidden) setTimeout(() => { measure(); placeEdge(); }, ANIM_MS + 30);
    }
    syncRow();
    markLines();
    setTimeout(markLines, ANIM_MS + 80);

    edgeI.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${hidden ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg>`;
    edge.title = (hidden ? 'Show chat list' : 'Hide chat list') + ' (Alt+Shift+L)';
    edge.classList.toggle('hidden', hidden);
    edge.classList.toggle('light', !document.body.classList.contains('dark'));
    placeEdge();
    ensureMounted();
  }

  // The row that holds list + chat: WhatsApp forces min-width ~748px on it. With "Narrow window" on we lift
  // that. Everything we set on WhatsApp's nodes is an attribute (React re-renders className and would wipe
  // classes). If the row is wider than the window, the browser scrolls an overflow:hidden ancestor to reach a
  // focused element (e.g. the message search box) and never scrolls back, so keep those ancestors at 0.
  function syncRow() {
    if (!col || !col.parentElement) return;
    const row = col.parentElement;
    row.setAttribute('data-wqol-row', '');
    document.documentElement.style.setProperty('--wqol-fw', 'min(' + opts.width + 'px, 60%)');
    if (opts.fixed) { if (!col.hasAttribute('data-wqol-fixed')) col.setAttribute('data-wqol-fixed', ''); } else col.removeAttribute('data-wqol-fixed');
    if (opts.narrow) { if (!row.hasAttribute('data-wqol-narrow')) row.setAttribute('data-wqol-narrow', ''); unscroll(); }
    else row.removeAttribute('data-wqol-narrow');
  }
  function unscroll() {
    for (let n = col && col.parentElement; n && n !== document.documentElement; n = n.parentElement) if (n.scrollLeft) n.scrollLeft = 0;
  }
  document.addEventListener('scroll', (e) => {
    if (opts.narrow && col && e.target && e.target.contains && e.target !== document && e.target.contains(col)) unscroll();
  }, true);

  // Overlay layers next to the column draw 1px borders at the list's left and right edges (the divider
  // between list and chat). They stay visible as a vertical line once the list is collapsed, so find
  // them and make the border transparent while collapsed.
  let lineEls = [];
  function findLines() {
    const out = [];
    if (!col || !col.parentElement) return out;
    // WhatsApp positions these layers for its own list width (a share of the window), not for our fixed
    // width, so the divider can sit well to the right of the list: accept any x from the list's left edge
    // up to about half the window.
    const L = geom.left, R = geom.left + Math.max(listWidth(), innerWidth * 0.5);
    const inZone = (v) => v >= L - 3 && v <= R + 3;
    const visibleBorder = (e) => {
      const cs = getComputedStyle(e);
      const vis = (w, st, c) => w !== '0px' && st !== 'none' && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c);
      return vis(cs.borderLeftWidth, cs.borderLeftStyle, cs.borderLeftColor) || vis(cs.borderRightWidth, cs.borderRightStyle, cs.borderRightColor);
    };
    // the panes themselves (list, chat pane, empty-chat pane) can carry the divider as their own border
    for (const sib of col.parentElement.children) {
      if (sib.getBoundingClientRect().height < innerHeight * 0.5) continue;
      if (visibleBorder(sib)) out.push(sib);
    }
    for (const sib of col.parentElement.children) {
      if (sib === col || sib.querySelector('#main')) continue; // never scan the open chat
      const pos = getComputedStyle(sib).position;
      if (pos !== 'absolute' && pos !== 'fixed') continue;
      let seen = 0;
      for (const e of [sib, ...sib.querySelectorAll('*')]) {
        if (++seen > 600) break;
        const cs = getComputedStyle(e);
        const bl = cs.borderLeftWidth !== '0px' && cs.borderLeftStyle !== 'none';
        const br = cs.borderRightWidth !== '0px' && cs.borderRightStyle !== 'none';
        if (!bl && !br) continue;
        const r = e.getBoundingClientRect();
        if (r.height < innerHeight * 0.5) continue;
        if ((bl && inZone(r.left)) || (br && inZone(r.right))) out.push(e);
      }
    }
    return out;
  }
  // The divider lines are always hidden (collapsed or not). WhatsApp re-creates those layers on its own,
  // so the scan is repeated (throttled) instead of only once when the list collapses.
  let linesAt = 0;
  function markLines() {
    linesAt = Date.now();
    const found = findLines();
    lineEls = [...new Set([...lineEls.filter((e) => e.isConnected), ...found])];
    lineEls.forEach((e) => e.setAttribute('data-wqol-line', 'off'));
  }
  const markLinesSoon = () => { if (Date.now() - linesAt > 700) markLines(); };

  function placeEdge() {
    const show = !!col && opts.collapse && rail.isConnected;
    edge.classList.toggle('on', show);
    if (!show) return;
    const hidden = isHidden();
    const x = !hidden ? geom.left + geom.width : (peek ? geom.left + peekWidth() : geom.left);
    edge.style.left = (x - (hidden && !peek ? 0 : 15)) + 'px';
  }

  function setHidden(v) {
    clearTimeout(peekTimer); clearTimeout(leaveTimer);
    if (!col) col = findCol();
    if (col && !isHidden()) measure();
    opts.hidden = v;
    peek = false;
    saveOpts();
    apply();
  }
  const toggle = () => { if (opts.collapse) setHidden(!opts.hidden); };

  edge.addEventListener('click', () => { if (isHidden() && peek) setHidden(false); else toggle(); });

  // --------------------------------------------------------------- hover peek
  const startPeek = () => {
    clearTimeout(leaveTimer);
    if (!isHidden() || !opts.peek || peek) return;
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => { peek = true; apply(); }, PEEK_DELAY);
  };
  const typingInside = () => {
    const a = document.activeElement;
    return !!(col && a && col.contains(a) && (a.tagName === 'INPUT' || a.isContentEditable));
  };
  const endPeek = (delay) => {
    clearTimeout(peekTimer); clearTimeout(leaveTimer);
    if (!isHidden()) return;
    leaveTimer = setTimeout(() => {
      if (!peek) return;
      if (typingInside() || edge.matches(':hover') || (col && col.matches(':hover'))) return;
      peek = false; apply();
    }, delay == null ? PEEK_LEAVE : delay);
  };
  edge.addEventListener('mouseenter', startPeek);
  edge.addEventListener('mouseleave', () => endPeek());
  document.addEventListener('mouseout', (e) => {
    if (peek && col && col.contains(e.target) && !col.contains(e.relatedTarget) && e.relatedTarget !== edge && !edge.contains(e.relatedTarget)) endPeek();
  }, true);
  // Picking a chat from the peeking list closes it again so the chat gets the room.
  document.addEventListener('click', (e) => {
    if (!peek || !col || !col.contains(e.target)) return;
    if (e.target.closest('#pane-side [role="listitem"], #pane-side [role="row"], #pane-side [data-testid="list-item"]')) endPeek(160);
  }, true);
  document.addEventListener('focusout', () => { if (peek) endPeek(); }, true);

  // ------------------------------------------------------------ Chats icon
  // First rail item is Chats. Clicking it on the Chats tab toggles the list; clicking any rail tab
  // while the list is hidden brings it back (that tab's content lives in the list).
  document.addEventListener('click', (e) => {
    if (!opts.collapse || !opts.chatsToggle || !e.target.closest) return;
    const b = e.target.closest('[data-testid="navbar-primary-section"] button[data-navbar-item]');
    if (!b) return;
    if (isHidden()) setHidden(false);
    else if (b.getAttribute('data-navbar-item-index') === '0' && b.getAttribute('data-navbar-item-selected') === 'true') setHidden(true);
  }, true);

  // ----------------------------------------------------------------- shortcut
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyL' && opts.collapse) { e.preventDefault(); toggle(); return; }
    if (e.key === 'Escape') {
      if (isOpen()) setOpen(false);
      else if (peek && !typingInside()) { peek = false; apply(); }
    }
  }, true);

  // --------------------------------------------------------------- mounting
  // WhatsApp's splash screen has no side rail yet: stay hidden until the app UI exists
  const appLoaded = () => !!document.querySelector('[data-testid="navbar-primary-section"], #pane-side');

  let mountQueued = false;
  function ensureMounted() {
    mountQueued = false;
    if (!appLoaded()) {
      rail.remove(); edge.remove();
      if (isOpen()) setOpen(false);
      return;
    }
    if (!edge.isConnected) document.body.appendChild(edge);
    markLinesSoon();

    // the options button lives at the bottom of the rail, above the Media icon (footer section)
    const flist = (document.querySelector('[data-testid="navbar-footer-section"]') || {}).firstElementChild;
    const anchor = flist && [...flist.children].find((c) => c !== rail);
    const iconEl = document.querySelector('[data-testid="navbar-primary-section"] button:not(.wqol-rbtn):not(#wam-btn):not(#wau-btn)');
    const iconColor = iconEl ? getComputedStyle(iconEl).color : '';
    if (anchor) {
      const next = rail.nextElementSibling;
      if (rail.parentElement !== flist || next !== anchor) flist.insertBefore(rail, anchor);
      rail.classList.remove('wqol-float');
    } else if (!rail.isConnected || !rail.classList.contains('wqol-float')) {
      // footer not found (WhatsApp changed its layout): floating button instead
      rail.classList.add('wqol-float');
      document.body.appendChild(rail);
    }
    if (iconColor) rail.style.setProperty('--wqol-icon', iconColor);

    // (re)attach to the column; WhatsApp may re-render it
    const c = findCol();
    if (c && c !== col) {
      col = c;
      col.setAttribute('data-wqol-col', '');
      measure(); // first sight: the column is still in its natural position, even if we collapse next
      apply();
    }
    syncRow();
    if (col && col.isConnected) { const st = isHidden() ? (peek ? 'peek' : 'hidden') : null; if (st ? col.getAttribute('data-wqol-state') !== st : col.hasAttribute('data-wqol-state')) apply(); }
    placeEdge();
  }
  const queueMount = () => { if (!mountQueued) { mountQueued = true; requestAnimationFrame(ensureMounted); } };
  new MutationObserver(queueMount).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => { if (!isHidden()) measure(); markLines(); placeEdge(); if (peek) apply(); });
  apply();
})();
