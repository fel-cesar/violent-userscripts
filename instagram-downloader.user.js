// ==UserScript==
// @name         Instagram - Media Downloader
// @namespace    local.ig-downloader
// @version      0.2.1
// @description  Buttons to download the current photo/video, or every slide of a post as one ZIP, at the largest size Instagram serves.
// @match        https://www.instagram.com/*
// @noframes
// @homepageURL  https://github.com/fel-cesar/violent-userscripts
// @updateURL    https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/instagram-downloader.user.js
// @downloadURL  https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/instagram-downloader.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// No libraries. Instagram's largest videos come as separate video and audio streams (DASH),
// so this file joins them itself (no re-encoding) and writes its own ZIP.

(() => {
  'use strict';
  const VERSION = '0.2.1'; // keep in sync with @version

  // <pure>
  // ---------------------------------------------------------------- MP4: join one video and one audio stream
  const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  const set32 = (b, o, v) => { b[o] = v >>> 24; b[o + 1] = v >>> 16; b[o + 2] = v >>> 8; b[o + 3] = v; };
  const u64 = (b, o) => u32(b, o) * 4294967296 + u32(b, o + 4);
  const set64 = (b, o, v) => { set32(b, o, Math.floor(v / 4294967296)); set32(b, o + 4, v % 4294967296); };

  // child boxes of a buffer, starting at `from`; each one is a view, header included
  function boxes(b, from = 0) {
    const out = [];
    for (let o = from; o + 8 <= b.length;) {
      let size = u32(b, o);
      if (size === 1) size = u64(b, o + 8);
      if (size === 0) size = b.length - o;
      if (size < 8 || o + size > b.length) throw new Error('bad MP4');
      out.push({ type: String.fromCharCode(...b.subarray(o + 4, o + 8)), data: b.subarray(o, o + size), at: o });
      o += size;
    }
    return out;
  }
  const kid = (box, type) => boxes(box, 8).find((x) => x.type === type)?.data;
  const need = (x) => { if (!x) throw new Error('unsupported MP4'); return x; };

  function makeBox(type, parts) {
    const out = new Uint8Array(8 + parts.reduce((n, p) => n + p.length, 0));
    set32(out, 0, out.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    let o = 8;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  function readStream(buf) {
    const top = boxes(buf);
    const moov = need(top.find((x) => x.type === 'moov')).data;
    const mvhd = need(kid(moov, 'mvhd'));
    const trak = need(kid(moov, 'trak'));
    const trex = need(kid(need(kid(moov, 'mvex')), 'trex'));
    const mdhd = need(kid(need(kid(trak, 'mdia')), 'mdhd'));
    const timescale = u32(mdhd, mdhd[8] === 1 ? 28 : 20);
    const frags = [];
    let cur = null;
    for (const x of top) {
      if (x.type === 'moof') {
        const tfdt = need(kid(need(kid(x.data, 'traf')), 'tfdt'));
        cur = { at: x.at, time: (tfdt[8] === 1 ? u64(tfdt, 12) : u32(tfdt, 12)) / timescale, moof: x.data, rest: [] };
        frags.push(cur);
      } else if (x.type === 'mdat' && cur) cur.rest.push(x.data);
    }
    if (!frags.length) throw new Error('not a fragmented MP4');
    return { ftyp: need(top.find((x) => x.type === 'ftyp')).data, mvhd, trak, trex, frags, movieScale: u32(mvhd, mvhd[8] === 1 ? 28 : 20) };
  }

  // give a track its id, and convert its movie-timescale durations to the output's timescale
  function patchTrak(trak, id, ratio) {
    const t = trak.slice();
    const tkhd = need(kid(t, 'tkhd'));
    const v1 = tkhd[8] === 1;
    set32(tkhd, v1 ? 28 : 20, id);
    if (v1) set64(tkhd, 36, Math.round(u64(tkhd, 36) * ratio));
    else set32(tkhd, 28, Math.round(u32(tkhd, 28) * ratio));
    const edts = kid(t, 'edts');
    const elst = edts && kid(edts, 'elst');
    if (elst) {
      const long = elst[8] === 1;
      for (let i = 0, o = 16; i < u32(elst, 12); i++, o += long ? 20 : 12) {
        if (long) set64(elst, o, Math.round(u64(elst, o) * ratio));
        else set32(elst, o, Math.round(u32(elst, o) * ratio));
      }
    }
    return t;
  }

  // returns the output file as a list of chunks
  function mergeMp4(videoBuf, audioBuf) {
    const v = readStream(videoBuf), a = readStream(audioBuf);
    const mvhd = v.mvhd.slice();
    set32(mvhd, mvhd.length - 4, 3); // next_track_ID
    const trex = [v.trex, a.trex].map((x, i) => { const c = x.slice(); set32(c, 12, i + 1); return c; });
    const moov = makeBox('moov', [mvhd, patchTrak(v.trak, 1, 1), patchTrak(a.trak, 2, v.movieScale / a.movieScale), makeBox('mvex', trex)]);
    const out = [v.ftyp, moov];
    let pos = v.ftyp.length + moov.length;
    const all = [...v.frags.map((f) => ({ ...f, id: 1 })), ...a.frags.map((f) => ({ ...f, id: 2 }))].sort((x, y) => x.time - y.time);
    all.forEach((f, i) => {
      const moof = f.moof.slice();
      set32(need(kid(moof, 'mfhd')), 12, i + 1);
      const tfhd = need(kid(need(kid(moof, 'traf')), 'tfhd'));
      set32(tfhd, 12, f.id);
      if (tfhd[11] & 1) set64(tfhd, 16, u64(tfhd, 16) - f.at + pos); // absolute data offset
      out.push(moof, ...f.rest);
      pos += moof.length + f.rest.reduce((n, r) => n + r.length, 0);
    });
    return out;
  }

  // ---------------------------------------------------------------- ZIP (stored, no compression: media is already compressed)
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

  function record(length, fields, name) {
    const out = new Uint8Array(length + name.length);
    const view = new DataView(out.buffer);
    for (const [offset, size, value] of fields) view[size === 2 ? 'setUint16' : 'setUint32'](offset, value, true);
    out.set(name, length);
    return out;
  }

  // files: [{ name, data: Uint8Array }]; returns chunks
  function zip(files) {
    const chunks = [], central = [];
    let pos = 0;
    for (const f of files) {
      const name = new TextEncoder().encode(f.name), crc = crc32(f.data), n = f.data.length;
      const local = record(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [12, 2, 33], [14, 4, crc], [18, 4, n], [22, 4, n], [26, 2, name.length]], name);
      central.push(record(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, 33], [16, 4, crc], [20, 4, n], [24, 4, n], [28, 2, name.length], [42, 4, pos]], name));
      chunks.push(local, f.data);
      pos += local.length + n;
    }
    const size = central.reduce((s, c) => s + c.length, 0);
    const end = record(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, pos]], new Uint8Array(0));
    return [...chunks, ...central, end];
  }
  // </pure>

  // ---------------------------------------------------------------- Instagram
  const APP_ID = '936619743392459'; // the public id Instagram's own web app sends
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const CODE_RE = /\/(?:p|reel|reels|tv)\/(?!audio\/)([A-Za-z0-9_-]{5,})/;

  const visibleHeight = (el) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)); };

  // the post being looked at: the open one (URL), else the most visible one in the feed
  function currentPost() {
    const dialog = document.querySelector('[role="dialog"] article');
    const fromUrl = CODE_RE.exec(location.pathname);
    if (fromUrl) return { code: fromUrl[1], root: dialog || document.querySelector('main') || document.body };
    const best = [...document.querySelectorAll('article')].filter(visibleHeight).sort((x, y) => visibleHeight(y) - visibleHeight(x))[0];
    const link = best && [...best.querySelectorAll('a[href]')].map((el) => CODE_RE.exec(el.getAttribute('href'))).find(Boolean);
    return link ? { code: link[1], root: best } : null;
  }

  // which carousel slide is on screen: Instagram places slide N at translateX(N * slide width)
  function slideIndex(root, count) {
    let best = null;
    for (const li of root.querySelectorAll('ul > li')) {
      const m = /translateX\(([\d.]+)px\)/.exec(li.style.transform);
      const r = li.getBoundingClientRect();
      if (!m || r.width < 100) continue;
      const off = Math.abs(r.left - li.closest('ul').parentElement.parentElement.getBoundingClientRect().left);
      if (!best || off < best.off) best = { off, index: Math.round(m[1] / r.width) };
    }
    const fromUrl = Number(new URLSearchParams(location.search).get('img_index') || 1) - 1;
    return Math.min(count - 1, Math.max(0, best ? best.index : fromUrl));
  }

  async function mediaInfo(code) {
    let id = 0n;
    for (const c of code.slice(0, 11)) id = id * 64n + BigInt(ALPHABET.indexOf(c));
    const res = await fetch(`/api/v1/media/${id}/info/`, { headers: { 'X-IG-App-ID': APP_ID } });
    if (!res.ok) throw new Error(`Instagram answered ${res.status}. Are you logged in?`);
    const item = (await res.json()).items?.[0];
    if (!item) throw new Error('post not found');
    return item;
  }

  const area = (x) => x.width * x.height;
  const largest = (list) => [...(list || [])].sort((x, y) => area(y) - area(x))[0];

  // download modes: which video codec to take
  const MODES = {
    best: { label: 'Best', codec: null }, // largest resolution, whatever the codec
    vp9: { label: 'VP9', codec: /^vp0?9/i },
    h264: { label: 'H.264', codec: /^avc/i }, // plays almost everywhere
  };

  function dashStreams(manifest, codec) {
    const reps = [...new DOMParser().parseFromString(manifest, 'text/xml').querySelectorAll('Representation')].map((r) => ({
      width: Number(r.getAttribute('width')) || 0,
      height: Number(r.getAttribute('height')) || 0,
      bandwidth: Number(r.getAttribute('bandwidth')) || 0,
      codecs: r.getAttribute('codecs') || r.parentElement.getAttribute('codecs') || '',
      url: r.querySelector('BaseURL')?.textContent,
    })).filter((r) => r.url);
    const rank = (x, y) => area(y) - area(x) || y.bandwidth - x.bandwidth;
    return { video: reps.filter((r) => r.width && (!codec || codec.test(r.codecs))).sort(rank)[0], audio: reps.filter((r) => !r.width).sort(rank)[0] };
  }

  async function bytes(url) {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error(`download failed (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  }

  // one slide -> { data, ext, type, width, height, note }
  async function slideFile(m, mode) {
    if (m.media_type !== 2) {
      const img = largest(m.image_versions2?.candidates);
      if (!img) throw new Error('no image found');
      const data = await bytes(img.url);
      const [ext, type] = data[0] === 0x89 ? ['png', 'image/png'] : data[0] === 0x52 ? ['webp', 'image/webp'] : data[0] === 0xff ? ['jpg', 'image/jpeg'] : ['heic', 'image/heic'];
      return { data, ext, type, width: img.width, height: img.height };
    }
    const simple = largest(m.video_versions); // one file with sound, always H.264
    const { codec } = MODES[mode];
    const manifest = m.video_dash_manifest;
    let dash = manifest ? dashStreams(manifest, codec) : {};
    let note = '';
    if (mode === 'vp9' && !dash.video) {
      note = 'no VP9 version, saved another format';
      dash = manifest ? dashStreams(manifest, null) : {};
    }
    const wantVp9 = mode === 'vp9' && !note;
    if (dash.video && (!simple || wantVp9 || area(dash.video) > area(simple))) {
      try {
        const video = await bytes(dash.video.url);
        const data = dash.audio ? new Uint8Array(await new Blob(mergeMp4(video, await bytes(dash.audio.url))).arrayBuffer()) : video;
        return { data, ext: 'mp4', type: 'video/mp4', width: dash.video.width, height: dash.video.height, note };
      } catch (e) {
        if (!simple) throw e;
        console.warn('[ig-downloader] could not join the streams:', e);
        note = 'smaller version (joining failed)';
      }
    }
    if (!simple) throw new Error('no video found');
    return { data: await bytes(simple.url), ext: 'mp4', type: 'video/mp4', width: simple.width, height: simple.height, note };
  }

  function save(chunks, type, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type }));
    a.download = name;
    document.documentElement.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // ---------------------------------------------------------------- panel
  const KEY = 'igdl-mode';
  const el = (tag, css, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; };
  const panel = el('div', 'position:fixed;right:20px;bottom:96px;z-index:2147483647;display:none;flex-direction:column;align-items:flex-end;gap:6px;font:600 13px system-ui,sans-serif;');
  panel.id = 'igdl-panel';
  const status = el('div', 'display:none;max-width:260px;padding:6px 10px;border-radius:8px;background:#000d;color:#fff;font-weight:400;');
  const row = el('div', 'display:flex;gap:6px;align-items:center;padding:6px;border-radius:12px;background:#000d;color:#fff;box-shadow:0 4px 16px #0006;');
  row.title = `Instagram Media Downloader v${VERSION}`;
  const button = (text) => el('button', 'border:0;border-radius:8px;padding:7px 12px;background:#0095f6;color:#fff;font:inherit;cursor:pointer;', text);
  const one = button('⬇ Current');
  const all = button('⬇ All');
  const select = el('select', 'border:0;border-radius:8px;padding:6px 4px;background:#333;color:#fff;font:inherit;font-weight:400;cursor:pointer;');
  select.title = 'Video format. Best: largest size, any codec. VP9: the VP9 stream. H.264: plays almost everywhere, sometimes smaller.';
  for (const [value, { label }] of Object.entries(MODES)) {
    const option = el('option', '', label);
    option.value = value;
    select.appendChild(option);
  }
  try {
    // 0.1.x had an "H.264" checkbox: keep that choice
    const saved = localStorage.getItem(KEY) || (localStorage.getItem('igdl-compatible') === '1' ? 'h264' : 'best');
    select.value = MODES[saved] ? saved : 'best';
  } catch (_) {}
  select.onchange = () => { try { localStorage.setItem(KEY, select.value); } catch (_) {} };
  const version = el('span', 'padding:0 4px;color:#aaa;font-weight:400;font-size:11px;', `v${VERSION}`);
  row.append(one, all, select, version);
  panel.append(status, row);
  // keep Instagram from treating clicks here as "clicked outside the post"
  for (const type of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let busy = false, hide = 0;
  const say = (text) => { clearTimeout(hide); status.textContent = text; status.style.display = text ? 'block' : 'none'; };

  async function run(everything) {
    const post = currentPost();
    if (busy || !post) return;
    busy = true;
    one.disabled = all.disabled = true;
    try {
      say('Reading the post…');
      const item = await mediaInfo(post.code);
      const slides = item.carousel_media || [item];
      const current = slideIndex(post.root, slides.length);
      const wanted = everything ? slides.map((_, i) => i) : [current];
      const base = `${item.user?.username || 'instagram'}-${post.code.slice(0, 11)}`;
      const files = [], failed = [], notes = [];
      for (const i of wanted) {
        say(`Downloading ${files.length + failed.length + 1} of ${wanted.length}…`);
        try {
          const f = await slideFile(slides[i], select.value);
          f.name = slides.length > 1 ? `${base}-${String(i + 1).padStart(2, '0')}.${f.ext}` : `${base}.${f.ext}`;
          if (f.note) notes.push(`${i + 1}: ${f.note}`);
          files.push(f);
        } catch (e) {
          console.warn('[ig-downloader]', e);
          failed.push(`${i + 1} (${e.message})`);
        }
      }
      if (!files.length) throw new Error(failed.join(', '));
      if (files.length === 1) save([files[0].data], files[0].type, files[0].name);
      else save(zip(files), 'application/zip', `${base}.zip`);
      const sizes = files.length === 1 ? `${files[0].width}×${files[0].height}` : `${files.length} files in one ZIP`;
      say([`Saved: ${sizes}`, failed.length ? `Failed: ${failed.join(', ')}` : '', notes.join('; ')].filter(Boolean).join('. '));
      if (!failed.length) hide = setTimeout(() => say(''), 8000);
    } catch (e) {
      console.warn('[ig-downloader]', e);
      say(`Error: ${e.message}`);
    } finally {
      busy = false;
      one.disabled = all.disabled = false;
    }
  }
  one.onclick = () => run(false);
  all.onclick = () => run(true);

  // Instagram is a single-page app: show the panel only while there is a post to download
  const refresh = () => {
    if (!panel.isConnected) document.documentElement.appendChild(panel);
    panel.style.display = busy || currentPost() ? 'flex' : 'none';
  };
  setInterval(refresh, 800);
  refresh();
})();
