// ==UserScript==
// @name         WhatsApp Web - Quality of Life
// @namespace    local.wa-qol
// @version      0.1.0
// @description  Small layout tweaks with no menus: collapse the chat list (rail button, edge handle, hover peek, Alt+Shift+L)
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

(() => {
  'use strict';
  const VERSION = '0.1.0'; // keep in sync with @version
  const ANIM_MS = 180;
  const PEEK_DELAY = 150; // hover on the edge this long before the list slides in
  const PEEK_LEAVE = 350; // after the mouse leaves, wait this long before the list slides out

  // ---------------------------------------------------------------- settings
  const KEY = 'wqol-opts';
  const opts = Object.assign(
    { hidden: false },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } })()
  );
  const saveOpts = () => { try { localStorage.setItem(KEY, JSON.stringify({ hidden: opts.hidden })); } catch (_) {} };

  // ------------------------------------------------------------------ styles
  const style = document.createElement('style');
  style.textContent = `
  #wqol-rail{position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center}
  #wqol-rail.wqol-float{position:fixed;right:16px;bottom:112px;z-index:99999;background:#00a884;border-radius:20px}
  #wqol-btn{position:relative;width:40px;height:40px;border:0;background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--wqol-icon,#8696a0)}
  #wqol-btn:hover{background:rgba(134,150,160,.2)}
  #wqol-rail.wqol-off #wqol-btn{color:#00a884}
  [data-wqol-col]{transition:flex-basis ${ANIM_MS}ms ease,max-width ${ANIM_MS}ms ease,width ${ANIM_MS}ms ease,min-width ${ANIM_MS}ms ease}
  [data-wqol-col].wqol-hidden{flex:0 0 0!important;flex-basis:0!important;width:0!important;min-width:0!important;max-width:0!important;overflow:hidden!important;border:0!important;visibility:hidden;transition:flex-basis ${ANIM_MS}ms ease,max-width ${ANIM_MS}ms ease,width ${ANIM_MS}ms ease,min-width ${ANIM_MS}ms ease,visibility 0s linear ${ANIM_MS}ms}
  [data-wqol-col].wqol-peek{position:fixed!important;top:0;bottom:0;left:var(--wqol-left)!important;width:var(--wqol-w)!important;max-width:none!important;min-width:0!important;flex:none!important;z-index:99990;box-shadow:8px 0 28px #0009;animation:wqol-in ${ANIM_MS}ms ease}
  @keyframes wqol-in{from{transform:translateX(-14px);opacity:0}to{transform:none;opacity:1}}
  #wqol-edge{position:fixed;top:50%;width:16px;height:84px;margin-top:-42px;z-index:99995;display:none;align-items:center;justify-content:center;cursor:pointer;transition:left ${ANIM_MS}ms ease}
  #wqol-edge.on{display:flex}
  #wqol-edge i{width:14px;height:44px;border-radius:7px;background:#202c33;color:#aebac1;box-shadow:0 1px 6px #0006;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .12s}
  #wqol-edge.light i{background:#fff;color:#54656f}
  #wqol-edge:hover i,#wqol-edge.hidden i{opacity:1}
  #wqol-edge.hidden:not(:hover) i{opacity:.4}`;
  document.head.appendChild(style);

  // ---------------------------------------------------------------- elements
  const ICON = (open) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9.5 4.5v15"/><path d="${open ? 'M16.5 9.5l-2.5 2.5 2.5 2.5' : 'M14 9.5l2.5 2.5-2.5 2.5'}"/></svg>`;

  const rail = document.createElement('div');
  rail.id = 'wqol-rail';
  const btn = document.createElement('button');
  btn.id = 'wqol-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Collapse or expand the chat list');
  rail.appendChild(btn);

  const edge = document.createElement('div');
  edge.id = 'wqol-edge';
  const edgeI = document.createElement('i');
  edge.appendChild(edgeI);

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
    if (!col || col.classList.contains('wqol-hidden') || col.classList.contains('wqol-peek')) return;
    const r = col.getBoundingClientRect();
    const row = col.parentElement.getBoundingClientRect();
    if (r.width < 50) return;
    geom.left = r.left;
    geom.width = r.width;
    geom.ratio = row.width ? r.width / row.width : 0.4;
  }

  const peekWidth = () => Math.round((col.parentElement.getBoundingClientRect().width || window.innerWidth) * geom.ratio) || geom.width;

  function apply() {
    if (!col) return;
    const hidden = opts.hidden;
    if (!hidden) peek = false;
    if (hidden && peek) col.style.setProperty('--wqol-w', peekWidth() + 'px');
    col.style.setProperty('--wqol-left', geom.left + 'px');
    col.classList.toggle('wqol-hidden', hidden && !peek);
    col.classList.toggle('wqol-peek', hidden && peek);
    if (!hidden) requestAnimationFrame(() => setTimeout(() => { measure(); placeEdge(); }, ANIM_MS + 30));

    rail.classList.toggle('wqol-off', hidden);
    btn.innerHTML = ICON(!hidden);
    btn.title = (hidden ? 'Show chat list' : 'Hide chat list') + ' (Alt+Shift+L) · QoL v' + VERSION;
    edgeI.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${hidden ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg>`;
    edge.title = hidden ? 'Show chat list' : 'Hide chat list';
    edge.classList.toggle('hidden', hidden);
    edge.classList.toggle('light', !document.body.classList.contains('dark'));
    placeEdge();
  }

  function placeEdge() {
    if (!col) { edge.classList.remove('on'); return; }
    edge.classList.add('on');
    const x = !opts.hidden ? geom.left + geom.width : (peek ? geom.left + peekWidth() : geom.left);
    edge.style.left = (x - (opts.hidden && !peek ? 0 : 8)) + 'px';
  }

  function setHidden(v) {
    clearTimeout(peekTimer); clearTimeout(leaveTimer);
    if (!col) col = findCol();
    if (col && !opts.hidden) measure();
    opts.hidden = v;
    peek = false;
    saveOpts();
    apply();
  }
  const toggle = () => setHidden(!opts.hidden);

  btn.addEventListener('click', toggle);
  edge.addEventListener('click', () => { if (opts.hidden && peek) { setHidden(false); } else toggle(); });

  // --------------------------------------------------------------- hover peek
  const startPeek = () => {
    clearTimeout(leaveTimer);
    if (!opts.hidden || peek) return;
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => { peek = true; apply(); }, PEEK_DELAY);
  };
  const typingInside = () => {
    const a = document.activeElement;
    return !!(col && a && col.contains(a) && (a.tagName === 'INPUT' || a.isContentEditable));
  };
  const endPeek = (delay) => {
    clearTimeout(peekTimer); clearTimeout(leaveTimer);
    if (!opts.hidden) return;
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

  // ----------------------------------------------------------------- shortcut
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyL') { e.preventDefault(); toggle(); return; }
    if (e.key === 'Escape' && peek && !typingInside()) { peek = false; apply(); }
  }, true);

  // --------------------------------------------------------------- mounting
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
    const loaded = appLoaded();
    if (!loaded) {
      if (rail.isConnected) rail.remove();
      if (edge.isConnected) edge.remove();
      return;
    }
    if (!edge.isConnected) document.body.appendChild(edge);

    // sit under the other two scripts' buttons when they are in the rail
    const prev = ['#wam-rail', '#wau-rail']
      .map((s) => document.querySelector(s))
      .find((el) => el && !/-float\b/.test(el.className));
    const target = prev || (document.querySelector('#wau-rail, #wam-rail') ? null : findMetaAI());
    if (target) {
      if (rail.previousElementSibling !== target || rail.parentElement !== target.parentElement) target.after(rail);
      rail.classList.remove('wqol-float');
      const nav = document.querySelector('[data-testid="navbar-primary-section"] button:not(#wqol-btn):not(#wam-btn):not(#wau-btn)');
      if (nav) rail.style.setProperty('--wqol-icon', getComputedStyle(nav).color);
    } else if (!rail.isConnected || !rail.classList.contains('wqol-float')) {
      rail.classList.add('wqol-float');
      document.body.appendChild(rail);
    }

    // (re)attach to the column; WhatsApp may re-render it
    const c = findCol();
    if (c && c !== col) {
      col = c;
      col.setAttribute('data-wqol-col', '');
      measure(); // first sight: the column is still in its natural position, even if we collapse next
      apply();
    }
  }
  const queueMount = () => { if (!mountQueued) { mountQueued = true; requestAnimationFrame(ensureMounted); } };
  new MutationObserver(queueMount).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => { if (!opts.hidden) { measure(); } placeEdge(); if (peek) apply(); });
  btn.innerHTML = ICON(!opts.hidden);
  ensureMounted();
})();
