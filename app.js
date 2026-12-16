// app.js — Açık Mevzuat Web & Mobil PWA İstemcisi
(function () {
  'use strict';

  const P = window.MevzuatParser;
  const {
    AB, AB_TUR, NO_TO_AB, NO_TO_TABLO_AD, MU_SLUG,
    norm, trDusur, esc, toSup, trTitle,
    parse, etiket, anahtar, fikraHaritasi,
    maddeAtiflari, ilgiliKanunlar, gelenAtiflar,
    paint, renderPara, aramaSonuc, eski, degisiklikTablosu,
  } = P;

  const $ = (s, ctx = document) => ctx.querySelector(s);
  const v = $('#v');
  const nv = $('#nv');
  const sb = $('#sb');
  const sheetRoot = $('#sheet-root');
  const toastEl = $('#ts');

  // ---- Varsayılan Çevrimdışı Çekirdek Paket (En çok kullanılan kanunlar + CBK'lar + eski/mülga halleri) ----
  const DEFAULT_FAVS = ['5237', '5271', '4721', '6098', '6100', '6102', '2004', '2709', '2577', '4857', 'cbk:1', '6502'];
  const CORE_LAW_NOS = new Set([
    '2709', '5237', '5271', '4721', '6098', '6100', '6102', '2004', '2577', '2576', '2575',
    '4857', '657', '5510', '6698', '6502', '2918', '7201', '1136', '6216', '5235',
    '213', '3065', '634', '5275', '5326', '5393', '2942', '4483', '2247', '5718', '1475',
  ]);
  const CORE_CBK_NOS = new Set(['1', '2', '3', '4', '34']);
  const CORE_KHK_NOS = new Set(['233']);
  // Çekirdek kanunların yürürlükten kalkmış selef kanunları (Eski TCK, BK, HUMK, CMUK, MK, TTK, İş)
  const CORE_OLD_NOS = new Set(['765', '818', '1086', '1412', '743', '6762', '1475']);

  const getJSON = (k, def) => { try { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x ?? def; } catch { return def; } };
  const setJSON = (k, val) => { try { localStorage.setItem(k, JSON.stringify(val)); } catch {} };

  const cfg = () => ({
    repo: localStorage.getItem('repo') || 'riassan/acik-mevzuat',
    br: localStorage.getItem('br') || 'main',
    theme: localStorage.getItem('theme') || 'auto',
    fontSize: parseInt(localStorage.getItem('fontSize') || '18', 10) || 18,
    kwOn: localStorage.getItem('kwOn') !== '0',
  });

  const getFavs = () => getJSON('fav', DEFAULT_FAVS).map(String);
  const setFavs = (arr) => setJSON('fav', [...new Set(arr.map(String))]);

  let hl = getJSON('hl', {});
  let notes = getJSON('notes', {});
  let recents = getJSON('recents', []);
  let catalog = getJSON('catalog', []);

  const saveHl = () => setJSON('hl', hl);
  const saveNotes = () => setJSON('notes', notes);
  const pushRecent = (item) => {
    recents = recents.filter((r) => !(r.f === item.f && r.k === item.k));
    recents.unshift({ ...item, t: Date.now() });
    if (recents.length > 24) recents.length = 24;
    setJSON('recents', recents);
  };

  function applyPrefs() {
    const c = cfg();
    const root = document.documentElement;
    if (c.theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', c.theme);
    root.style.setProperty('--read-size', `${Math.max(14, Math.min(24, c.fontSize))}px`);
    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) {
      const dark = c.theme === 'dark' || (c.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
      metaTheme.content = dark ? '#0f151b' : (c.theme === 'sepia' ? '#efe6d5' : '#f6f3eb');
    }
  }
  applyPrefs();

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2400);
  }

  // ---- IndexedDB (v1 uyumlu) ----
  const dbPromise = new Promise((ok, no) => {
    const req = indexedDB.open('mevzuat', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('f')) req.result.createObjectStore('f', { keyPath: 'k' });
      if (!req.result.objectStoreNames.contains('m')) req.result.createObjectStore('m', { keyPath: 'k' });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });

  const dbTx = async (stores, mode, fn) => {
    const d = await dbPromise;
    return new Promise((ok, no) => {
      const t = d.transaction(stores, mode);
      const q = fn(...[].concat(stores).map((x) => t.objectStore(x)));
      t.oncomplete = () => ok(q && q.result);
      t.onerror = () => no(t.error);
    });
  };
  const getF = (k) => dbTx('f', 'readonly', (s) => s.get(k));
  const allM = () => dbTx('m', 'readonly', (s) => s.getAll());
  const deleteDoc = (k) => dbTx(['f', 'm'], 'readwrite', (f, m) => { f.delete(k); m.delete(k); });
  const saveDoc = (k, md, sha, meta) => {
    const title = (meta && meta.title) || baslikTahmin(md, k);
    const type = (meta && meta.type) || (MU_SLUG.test(k) ? 'MULGA' : 'KANUN');
    const mulga = Boolean((meta && meta.mulga) || type === 'MULGA' || MU_SLUG.test(k));
    const no = (meta && meta.no) || (k.match(/^(\d+)-/) ? k.match(/^(\d+)-/)[1] : '');
    return dbTx(['f', 'm'], 'readwrite', (f, m) => {
      f.put({ k, md });
      m.put({ k, sha, title, mulga, no, type, size: md.length });
    });
  };

  function baslikTahmin(md, k) {
    for (const l of String(md || '').split('\n').slice(0, 25)) {
      const t = l.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/\s*\(No\.\s*\d+\)\s*$/, '').trim();
      if (/(KANUN|KARARNAME|ANAYASA|TÜZÜK|YÖNETMELİK)/i.test(t) && t.length > 8 && t.length < 200) return t;
    }
    return k.replace(/^\d+-/, '').replace(/-/g, ' ').toLocaleUpperCase('tr');
  }

  // ---- Bellek İçi Durum & Tür Yardımcıları ----
  const PARSED_CACHE = new Map();
  let ALL_META = [];
  let curLaw = null;
  let curView = '';
  let curKey = '';
  let curFikra = null;
  let focusActive = true;
  let currentSheetClose = null;
  let homeTab = 'all'; // all | kanun | cbk | mulga
  let bgSyncState = null; // { running, done, total }

  function favIdOf(doc) {
    if (!doc) return '';
    if (doc.type === 'CB_KARARNAME') return 'cbk:' + doc.no;
    if (doc.type === 'KHK') return 'khk:' + doc.no;
    return String(doc.no || '');
  }

  function badgeInfo(doc) {
    if (!doc) return { text: '', cls: '' };
    if (doc.type === 'CB_KARARNAME') return { text: 'CBK ' + (doc.no || ''), cls: 'badge-cbk' };
    if (doc.type === 'KHK') return { text: 'KHK ' + (doc.no || ''), cls: 'badge-khk' };
    if (doc.mulga || doc.type === 'MULGA') {
      const ab = NO_TO_AB[doc.no];
      return { text: ab || 'MÜLGA', cls: 'badge-mulga' };
    }
    return { text: NO_TO_AB[doc.no] || doc.no || '', cls: '' };
  }

  function isDefaultBundleDoc(d) {
    if (!d) return false;
    const favSet = new Set(getFavs());
    const no = String(d.no || '');
    const t = d.type || (d.mulga ? 'MULGA' : 'KANUN');
    if (t === 'CB_KARARNAME') return CORE_CBK_NOS.has(no) || favSet.has('cbk:' + no);
    if (t === 'KHK') return CORE_KHK_NOS.has(no) || favSet.has('khk:' + no);
    if (t === 'MULGA' || d.mulga) {
      // Çekirdek kanunların mülga hükümler arşivi veya eski selef kanunları (765, 818, 1086, 1412, 743, 6762, 1475)
      if (CORE_OLD_NOS.has(no) || favSet.has(no)) return true;
      if ((CORE_LAW_NOS.has(no) || favSet.has(no)) && MU_SLUG.test(d.k)) return true;
      return false;
    }
    return CORE_LAW_NOS.has(no) || favSet.has(no);
  }

  async function refreshMeta() {
    const ms = await allM();
    ALL_META = ms.map((x) => {
      const no = x.no || (x.k.match(/^(\d+)-/) ? x.k.match(/^(\d+)-/)[1] : '');
      const type = x.type || (MU_SLUG.test(x.k) ? 'MULGA' : 'KANUN');
      const mulga = Boolean(x.mulga || type === 'MULGA' || MU_SLUG.test(x.k));
      return { ...x, no, type, mulga };
    });
    return ALL_META;
  }

  function allDocuments() {
    const bySlug = new Map();
    for (const c of catalog) {
      bySlug.set(c.k, { ...c, offline: false });
    }
    for (const m of ALL_META) {
      const prev = bySlug.get(m.k);
      bySlug.set(m.k, {
        k: m.k,
        no: m.no || (prev && prev.no) || '',
        title: (prev && prev.title) || m.title,
        type: (prev && prev.type) || m.type || (m.mulga ? 'MULGA' : 'KANUN'),
        mulga: prev ? prev.mulga : m.mulga,
        path: (prev && prev.path) || `kanunlar/${m.k}/metin.md`,
        sha: m.sha,
        size: m.size || 0,
        offline: true,
      });
    }
    return [...bySlug.values()].sort((a, b) => (parseInt(a.no, 10) || 1e9) - (parseInt(b.no, 10) || 1e9) || norm(a.title).localeCompare(norm(b.title)));
  }

  function pickDoc(no, list, preferType = 'KANUN') {
    const sNo = String(no);
    const docs = list || allDocuments();
    let cands = docs.filter((x) => String(x.no) === sNo);
    if (!cands.length) return null;
    if (preferType) {
      const exactType = cands.filter((x) => x.type === preferType);
      if (exactType.length) cands = exactType;
      else if (preferType === 'KANUN') {
        const active = cands.filter((x) => !x.mulga && x.type !== 'CB_KARARNAME' && x.type !== 'KHK');
        if (active.length) cands = active;
      }
    }
    if (cands.length === 1) return cands[0];
    const tabloAd = preferType === 'KANUN' ? (NO_TO_TABLO_AD[sNo] || '') : '';
    cands.sort((a, b) => {
      const am = tabloAd && norm(a.title) === tabloAd ? 1 : 0;
      const bm = tabloAd && norm(b.title) === tabloAd ? 1 : 0;
      if (am !== bm) return bm - am;
      if (Boolean(a.mulga) !== Boolean(b.mulga)) return a.mulga ? 1 : -1;
      if (Boolean(a.offline) !== Boolean(b.offline)) return a.offline ? -1 : 1;
      return (b.size || 0) - (a.size || 0);
    });
    return cands[0];
  }

  function pickFavDoc(favId, docs) {
    const s = String(favId);
    if (s.startsWith('cbk:')) return pickDoc(s.slice(4), docs, 'CB_KARARNAME');
    if (s.startsWith('khk:')) return pickDoc(s.slice(4), docs, 'KHK');
    return pickDoc(s, docs, 'KANUN');
  }

  function resolveLawToken(tok, list) {
    const q = norm(tok).trim();
    const qd = trDusur(tok).trim();
    if (!q) return null;
    const docs = list || allDocuments();
    // "cbk1", "cbk4", "khk233" gibi önekli kısa yazımlar
    const cbkM = qd.match(/^cbk[-:/]?(\d+)$/);
    if (cbkM) return pickDoc(cbkM[1], docs, 'CB_KARARNAME');
    const khkM = qd.match(/^khk[-:/]?(\d+)$/);
    if (khkM) return pickDoc(khkM[1], docs, 'KHK');
    const abNo = AB[q] || AB[qd];
    if (abNo) return pickDoc(abNo, docs, AB_TUR[q] || AB_TUR[qd] || 'KANUN');
    if (/^\d+$/.test(q)) return pickDoc(q, docs, 'KANUN') || pickDoc(q, docs, null);
    const exact = docs.find((x) => x.k === q || trDusur(x.title) === qd);
    if (exact) return exact;
    const starts = docs.filter((x) => !x.mulga && trDusur(x.title).startsWith(qd));
    if (starts.length === 1) return starts[0];
    return null;
  }

  function parseQueryJump(rawInput) {
    const s = rawInput.trim();
    if (!s) return null;
    const parts = s.split(/\s+/);
    if (curLaw && (curView === 'a' || curView === 'l')) {
      const joined = parts.length === 2 && /^(ek|e|geçici|gecici|g|mükerrer|mukerrer)$/i.test(parts[0]) ? parts[0] + parts[1] : s;
      const fm = joined.match(/^(.+?)\/(\d+)$/);
      if (fm) {
        const k = anahtar(fm[1]);
        if (k && curLaw.idx[k] != null) return { type: 'art', f: curLaw.f, k, fk: parseInt(fm[2], 10) };
      }
      const k = anahtar(joined.replace(/^madde\s*/i, ''));
      if (k && curLaw.idx[k] != null) return { type: 'art', f: curLaw.f, k, fk: null };
    }
    const docs = allDocuments();
    // "cbk 4 12" -> CBK No. 4 Madde 12
    if (parts.length >= 2 && /^(cbk|khk)$/i.test(parts[0]) && /^\d+$/.test(parts[1])) {
      const target = pickDoc(parts[1], docs, parts[0].toLowerCase() === 'cbk' ? 'CB_KARARNAME' : 'KHK');
      if (target) {
        if (parts.length === 2) return { type: 'law', law: target };
        const rest = parts.slice(2).join(' ').replace(/^madde\s*/i, '');
        const normRest = rest.replace(/^(ek|e|geçici|gecici|g|mükerrer|mukerrer)\s+(\d)/i, '$1$2');
        const fm = normRest.match(/^(.+?)\/(\d+)$/);
        if (fm && anahtar(fm[1])) return { type: 'art', f: target.k, law: target, k: anahtar(fm[1]), fk: parseInt(fm[2], 10) };
        if (anahtar(normRest)) return { type: 'art', f: target.k, law: target, k: anahtar(normRest), fk: null };
        return { type: 'law-search', law: target, q: rest };
      }
    }
    const targetLaw = resolveLawToken(parts[0], docs);
    if (targetLaw) {
      if (parts.length === 1) return { type: 'law', law: targetLaw };
      const rest = parts.slice(1).join(' ').replace(/^madde\s*/i, '');
      const normRest = rest.replace(/^(ek|e|geçici|gecici|g|mükerrer|mukerrer)\s+(\d)/i, '$1$2');
      const fm = normRest.match(/^(.+?)\/(\d+)$/);
      if (fm && anahtar(fm[1])) return { type: 'art', f: targetLaw.k, law: targetLaw, k: anahtar(fm[1]), fk: parseInt(fm[2], 10) };
      if (anahtar(normRest)) return { type: 'art', f: targetLaw.k, law: targetLaw, k: anahtar(normRest), fk: null };
      return { type: 'law-search', law: targetLaw, q: rest };
    }
    return null;
  }

  // ---- Katalog, Varsayılan Paket & İsteğe Bağlı (On-Demand) İndirme ----
  async function fetchCatalog(silent = false) {
    const { repo, br } = cfg();
    const url = `https://raw.githubusercontent.com/${repo}/${br}/indeks.json`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const docs = Array.isArray(data.documents) ? data.documents : [];
      const parsed = [];
      for (const d of docs) {
        if (!d.path) continue;
        const slug = d.path.replace(/^kanunlar\//, '').replace(/\/metin\.md$/, '');
        const type = d.type || (MU_SLUG.test(slug) ? 'MULGA' : 'KANUN');
        const mulga = type === 'MULGA' || MU_SLUG.test(slug);
        parsed.push({
          k: slug,
          no: String(d.law_number || (slug.match(/^(\d+)-/) ? slug.match(/^(\d+)-/)[1] : '')),
          title: d.title || slug,
          type,
          mulga,
          path: `${d.path.replace(/\/$/, '')}/metin.md`,
          sha: d.content_sha256 || '',
        });
      }
      if (parsed.length) {
        catalog = parsed;
        setJSON('catalog', catalog);
      }
      return parsed;
    } catch (e) {
      if (!silent) toast('Katalog alınamadı: ' + e.message);
      return null;
    }
  }

  async function downloadLawBySlug(slug, itemMeta) {
    const { repo, br } = cfg();
    const path = (itemMeta && itemMeta.path) || `kanunlar/${slug}/metin.md`;
    const url = `https://raw.githubusercontent.com/${repo}/${br}/${path.split('/').map(encodeURIComponent).join('/')}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('İndirilemedi (HTTP ' + res.status + ')');
    const md = await res.text();
    await saveDoc(slug, md, (itemMeta && itemMeta.sha) || String(md.length), itemMeta);
    PARSED_CACHE.delete(slug);
    await refreshMeta();
    return md;
  }

  async function syncDocs(targetDocs, onProgress) {
    await refreshMeta();
    const have = new Map(ALL_META.map((m) => [m.k, m]));
    for (const d of targetDocs) {
      const cur = have.get(d.k);
      if (cur && d.title && (cur.title !== d.title || cur.type !== d.type || cur.mulga !== d.mulga)) {
        await dbTx('m', 'readwrite', (s) => s.put({ ...cur, title: d.title, type: d.type, mulga: d.mulga, no: d.no }));
      }
    }
    const todo = targetDocs.filter((d) => {
      const cur = have.get(d.k);
      return !(cur && cur.sha && d.sha && cur.sha === d.sha);
    });
    if (!todo.length) return { total: 0, ok: 0, err: 0 };
    let done = 0, err = 0;
    const queue = [...todo];
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const item = queue.shift();
        try { await downloadLawBySlug(item.k, item); }
        catch { err++; }
        done++;
        if (onProgress) onProgress(done, todo.length, err);
      }
    }));
    PARSED_CACHE.clear();
    await refreshMeta();
    return { total: todo.length, ok: done - err, err };
  }

  function updateBgBanner() {
    const el = $('#bg-sync-banner');
    if (!el) return;
    if (!bgSyncState || !bgSyncState.running) { el.hidden = true; return; }
    el.hidden = false;
    const pct = bgSyncState.total ? Math.round((bgSyncState.done / bgSyncState.total) * 100) : 10;
    el.innerHTML = `<span>Varsayılan paket hazırlanıyor: <b>${bgSyncState.done}/${bgSyncState.total}</b></span><div class="sync-bar"><i style="width:${pct}%"></i></div>`;
  }

  let catalogSyncedThisSession = false;

  async function ensureDefaultBundle() {
    if (bgSyncState && bgSyncState.running) return;
    await refreshMeta();
    // İlk açılışta veya varsayılan çekirdek paket henüz kurulmadıysa arka planda sadece çekirdek paketi indir
    const alreadyInit = localStorage.getItem('coreInitV3') === '1';
    if (alreadyInit && ALL_META.length >= 15) return;
    const docs = catalog.length ? catalog : (await fetchCatalog(true));
    if (!docs || !docs.length) return;
    const bundle = docs.filter(isDefaultBundleDoc);
    if (!bundle.length) return;
    bgSyncState = { running: true, done: 0, total: bundle.length };
    updateBgBanner();
    const res = await syncDocs(bundle, (done, total) => {
      bgSyncState = { running: true, done, total };
      updateBgBanner();
    });
    bgSyncState = null;
    updateBgBanner();
    if (res.err === 0) localStorage.setItem('coreInitV3', '1');
    if (res.ok > 0) {
      toast(`Varsayılan paket hazır (${res.ok} belge)`);
      if (curView === 'h' && !($('#fq') && $('#fq').value.trim())) renderHome();
    }
  }

  async function loadLaw(slug, autoDownload = true) {
    if (PARSED_CACHE.has(slug)) return PARSED_CACHE.get(slug);
    let rec = await getF(slug);
    if (!rec && autoDownload) {
      if (!catalog.length) await fetchCatalog(true);
      const catItem = catalog.find((x) => x.k === slug);
      try {
        toast('İndiriliyor…');
        const md = await downloadLawBySlug(slug, catItem);
        rec = { k: slug, md };
        // Eğer bu kanunun katalogda mülga hükümler arşivi varsa arka planda onu da çek
        if (catItem && !catItem.mulga && catItem.no) {
          const mulgaArch = catalog.find((x) => x.k !== slug && x.no === catItem.no && MU_SLUG.test(x.k));
          if (mulgaArch && !ALL_META.some((m) => m.k === mulgaArch.k)) {
            downloadLawBySlug(mulgaArch.k, mulgaArch).then(() => PARSED_CACHE.delete(slug)).catch(() => {});
          }
        }
      } catch {
        return null;
      }
    }
    if (!rec) return null;
    if (!ALL_META.length) await refreshMeta();
    const meta = ALL_META.find((m) => m.k === slug) || catalog.find((c) => c.k === slug) || {};
    const no = meta.no || (slug.match(/^(\d+)-/) ? slug.match(/^(\d+)-/)[1] : '');
    const type = meta.type || (MU_SLUG.test(slug) ? 'MULGA' : 'KANUN');
    const eskiDocs = [];
    for (const m of ALL_META) {
      if (m.k !== slug && m.no === no && MU_SLUG.test(m.k)) {
        const x = await getF(m.k);
        if (x) eskiDocs.push(x.md);
      }
    }
    const parsed = parse(rec.md);
    const obj = {
      f: slug,
      no,
      type,
      mulga: Boolean(meta.mulga || type === 'MULGA' || MU_SLUG.test(slug)),
      t: meta.title || baslikTahmin(rec.md, slug),
      raw: rec.md,
      eski: eskiDocs,
      ...parsed,
    };
    PARSED_CACHE.set(slug, obj);
    return obj;
  }

  async function loadLawByNo(no, preferType = 'KANUN') {
    if (!catalog.length) await fetchCatalog(true);
    const item = pickDoc(no, allDocuments(), preferType);
    if (!item) return null;
    return loadLaw(item.k, true);
  }

  // ---- URL Yardımcıları ----
  const L = (f, k = '', q = '', fk = null) =>
    '#/l/' + encodeURIComponent(f) +
    (k ? '/' + encodeURIComponent(k) : '') +
    (fk ? '?f=' + fk + (q ? '&q=' + encodeURIComponent(q) : '') : (q ? '?q=' + encodeURIComponent(q) : ''));

  function parseHash() {
    const raw = location.hash.slice(1) || '/';
    const [p, qs = ''] = raw.split('?');
    const segs = p.split('/').filter(Boolean).map(decodeURIComponent);
    const params = new URLSearchParams(qs);
    return { segs, q: params.get('q') || '', fk: params.get('f') ? parseInt(params.get('f'), 10) : null };
  }

  // ---- SVG İkonlar ----
  const IC = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>',
    toc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h12M4 18h16"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  };

  // ---- Üst Başlık Güncelleme ----
  function setHeader(text, badge = '', onTitleClick = null, badgeCls = '') {
    $('#ttl').textContent = text;
    const b = $('#ttl-badge');
    b.className = 'law-badge' + (badgeCls ? ' ' + badgeCls : '');
    if (badge) { b.textContent = badge; b.hidden = false; }
    else b.hidden = true;
    $('#ttl-wrap').onclick = onTitleClick || (() => { location.hash = '#/'; });
    const isHome = curView === 'h';
    $('#bk').style.visibility = isHome ? 'hidden' : 'visible';
    $('#btn-hm').hidden = isHome;
  }

  // ---- Alt Çekmece (Sheet / Modal) Motoru ----
  function closeSheet() {
    if (currentSheetClose) {
      const fn = currentSheetClose;
      currentSheetClose = null;
      fn();
    }
    sheetRoot.innerHTML = '';
    sheetRoot.hidden = true;
  }

  function openSheet({ title, subtitle = '', bodyHtml = '', footHtml = '', modal = false, onMount = null, onClose = null }) {
    closeSheet();
    currentSheetClose = onClose;
    sheetRoot.hidden = false;
    sheetRoot.innerHTML = `
      <div class="sheet-backdrop${modal ? ' is-modal' : ''}" id="sh-bg">
        <div class="sheet-panel" role="dialog" aria-modal="true">
          <div class="sheet-handle"></div>
          <div class="sheet-head">
            <div class="sheet-head-title">
              ${esc(title)}
              ${subtitle ? `<span class="sheet-head-sub">${esc(subtitle)}</span>` : ''}
            </div>
            <button class="icon-btn" id="sh-x" aria-label="Kapat">${IC.close}</button>
          </div>
          <div class="sheet-body" id="sh-body">${bodyHtml}</div>
          ${footHtml ? `<div class="sheet-foot" id="sh-foot">${footHtml}</div>` : ''}
        </div>
      </div>`;
    $('#sh-x').onclick = closeSheet;
    $('#sh-bg').onclick = (e) => { if (e.target.id === 'sh-bg') closeSheet(); };
    if (onMount) onMount($('#sh-body'), $('#sh-foot'));
  }

  // ---- Dipnot Önizleme ----
  function openFootnoteSheet(law, num) {
    const txt = law.fn[String(num)];
    if (!txt) return toast(`[${num}] numaralı dipnot metni bulunamadı`);
    const bodyHtml = txt.split('\n').map((p) => `<p class="para">${esc(p)}</p>`).join('');
    openSheet({
      title: `Dipnot ${toSup(num)}`,
      subtitle: trTitle(law.t),
      bodyHtml: `<div class="art-body" style="font-size:16px">${bodyHtml}</div>`,
      footHtml: `<button class="btn" id="sh-cp-fn">${IC.copy} Kopyala</button><button class="btn btn-primary" id="sh-ok">Tamam</button>`,
      onMount: (_, foot) => {
        $('#sh-ok', foot).onclick = closeSheet;
        $('#sh-cp-fn', foot).onclick = () => navigator.clipboard.writeText(`[${num}] ${txt}`).then(() => toast('Dipnot kopyalandı'));
      },
    });
  }

  // ---- Madde / Dış Kanun Önizleme (Peek Sheet) ----
  async function openArticlePeek(targetLawNoOrSlug, targetKey, isSlug = false) {
    openSheet({
      title: isSlug ? etiket(targetKey) : `${NO_TO_AB[targetLawNoOrSlug] || targetLawNoOrSlug} · ${etiket(targetKey)}`,
      subtitle: 'Yükleniyor…',
      bodyHtml: '<p style="color:var(--mut)">Madde hazırlanıyor…</p>',
    });
    const law = isSlug ? await loadLaw(targetLawNoOrSlug, true) : await loadLawByNo(targetLawNoOrSlug, 'KANUN');
    if (!law) {
      openSheet({
        title: `${targetLawNoOrSlug} sayılı Kanun`,
        subtitle: 'Bu belge depoda bulunamadı veya indirilemedi',
        bodyHtml: '<p style="color:var(--mut)">İnternet bağlantınızı kontrol edin veya Ayarlar’dan kataloğu güncelleyin.</p>',
        footHtml: '<button class="btn btn-primary" id="sh-go-set">Ayarlara Git</button>',
        onMount: (_, foot) => { $('#sh-go-set', foot).onclick = () => { closeSheet(); location.hash = '#/ayar'; }; },
      });
      return;
    }
    const idx = law.idx[targetKey];
    if (idx == null) {
      openSheet({
        title: trTitle(law.t),
        subtitle: `${etiket(targetKey)} bulunamadı`,
        bodyHtml: '<p style="color:var(--mut)">Bu madde numarası metinde yer almıyor (mülga veya farklı numaralandırılmış olabilir).</p>',
        footHtml: `<button class="btn btn-primary" id="sh-go-law">Metni Aç</button>`,
        onMount: (_, foot) => { $('#sh-go-law', foot).onclick = () => { closeSheet(); location.hash = L(law.f); }; },
      });
      return;
    }
    const a = law.arts[idx];
    const hasLocal = (k) => law.idx[k] != null;
    const kwOn = cfg().kwOn;
    const bodyHtml = `
      ${a.sec.length ? `<div class="art-crumb">${esc(a.sec.join(' › '))}</div>` : ''}
      <div class="art-body" style="font-size:calc(var(--read-size) - 1px)">
        ${a.paras.map((p) => renderPara(p, { selfNo: law.no, selfKey: a.k, hasLocal, kwOn, fnMap: law.fn })).join('')}
      </div>
      ${a.fns.filter((n) => law.fn[n]).length ? `
        <div class="sub-card" style="margin-top:14px">
          <div class="sub-card-hd">Dipnotlar</div>
          ${a.fns.filter((n) => law.fn[n]).map((n) => `<div class="fn-item" data-f="${n}"><span class="fn-item-num">${toSup(n)}</span><div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>`).join('')}
        </div>` : ''}`;

    const bi = badgeInfo(law);
    openSheet({
      title: `${etiket(a.k)}${a.title ? ' — ' + a.title : ''}`,
      subtitle: `${bi.text ? bi.text + ' · ' : ''}${trTitle(law.t)}`,
      bodyHtml,
      footHtml: `
        <button class="btn" id="sh-peek-cp">${IC.copy} Kopyala</button>
        <button class="btn btn-primary" id="sh-peek-go">Maddeye Git →</button>`,
      onMount: (body, foot) => {
        $('#sh-peek-go', foot).onclick = () => { closeSheet(); location.hash = L(law.f, a.k); };
        $('#sh-peek-cp', foot).onclick = () => navigator.clipboard.writeText(`${trTitle(law.t)} ${etiket(a.k)}\n\n${a.paras.join('\n')}`).then(() => toast('Kopyalandı'));
        body.onclick = (e) => {
          const xr = e.target.closest('a.xref');
          if (xr) {
            e.preventDefault();
            if (xr.dataset.law) openArticlePeek(xr.dataset.law, xr.dataset.k, false);
            else openArticlePeek(law.f, xr.dataset.k, true);
            return;
          }
          const fnEl = e.target.closest('[data-f]');
          if (fnEl) openFootnoteSheet(law, fnEl.dataset.f);
        };
      },
    });
  }

  // ---- Hızlı Erişim / Komut Paleti (⚡) ----
  function openQuickJump() {
    const placeholder = curLaw && (curView === 'a' || curView === 'l')
      ? `Madde (17, 17/2, ek1), kanun (tck 81, cbk 1) veya kelime…`
      : `Kanun, CBK veya madde: iyuk 17, cbk 1, humk 10…`;
    openSheet({
      title: 'Hızlı Erişim',
      subtitle: curLaw && (curView === 'a' || curView === 'l') ? `Açık: ${badgeInfo(curLaw).text} · ${trTitle(curLaw.t)}` : 'Kanun, CBK, eski kanun veya madde yazın',
      modal: true,
      bodyHtml: `
        <form id="qj-form" class="input-box" style="margin-bottom:12px">
          ${IC.search}
          <input id="qj-in" type="search" autocomplete="off" placeholder="${esc(placeholder)}">
          <button class="btn btn-primary btn-sm" type="submit">Git</button>
        </form>
        <div id="qj-res"></div>`,
      onMount: (body) => {
        const inp = $('#qj-in', body);
        const res = $('#qj-res', body);
        const docs = allDocuments();

        const render = () => {
          const val = inp.value.trim();
          let html = '';
          if (!val) {
            if (recents.length) {
              html += '<div class="sec-label">Son Gezilenler</div><div class="card-list">' +
                recents.slice(0, 8).map((r) => `<a class="list-item" data-go="${esc(L(r.f, r.k))}"><span class="item-no">${esc(r.badge || NO_TO_AB[r.no] || r.no || 'MD')}</span><div class="item-body"><div class="item-title">${esc(r.label)}</div><span class="item-sub">${esc(trTitle(r.lawTitle))}</span></div></a>`).join('') +
                '</div>';
            }
            const favList = getFavs().map((id) => pickFavDoc(id, docs)).filter(Boolean);
            if (favList.length) {
              html += '<div class="sec-label">Sık Kullanılanlar</div><div class="chip-row">' +
                favList.map((x) => `<a class="chip" data-go="${esc(L(x.k))}"><b>${esc(badgeInfo(x).text)}</b> ${esc(trTitle(x.title).slice(0, 24))}</a>`).join('') +
                '</div>';
            }
            res.innerHTML = html || '<p style="color:var(--mut)">Örnek: <b>iyuk 17</b>, <b>tck 81/2</b>, <b>cbk 1</b>, <b>humk</b></p>';
            return;
          }

          const jump = parseQueryJump(val);
          if (jump) {
            if (jump.type === 'art') {
              const tTitle = jump.law ? trTitle(jump.law.title) : trTitle(curLaw.t);
              const fkTxt = jump.fk ? ` · ${jump.fk}. fıkra` : '';
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">⚡ Git</span><div class="item-body"><div class="item-title">${esc(etiket(jump.k))}${esc(fkTxt)}</div><span class="item-sub">${esc(tTitle)}</span></div></a>`;
            } else if (jump.type === 'law') {
              const bi = badgeInfo(jump.law);
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">${esc(bi.text)}</span><div class="item-body"><div class="item-title">${esc(trTitle(jump.law.title))}</div><span class="item-sub">${jump.law.offline ? 'Çevrimdışı hazır' : 'Tıklayınca anlık indirilir ☁'}</span></div></a>`;
            } else if (jump.type === 'law-search') {
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">Ara</span><div class="item-body"><div class="item-title">“${esc(jump.q)}” — ${esc(trTitle(jump.law.title))}</div><span class="item-sub">Belge içinde ara</span></div></a>`;
            }
          }

          if (curLaw && (curView === 'a' || curView === 'l') && val.length >= 2 && (!jump || jump.type !== 'law')) {
            const nq = norm(val);
            const hits = [];
            for (const a of curLaw.arts) {
              if (norm(a.title).includes(nq) || norm(etiket(a.k)).includes(nq)) hits.push([a, []]);
              else {
                const sn = aramaSonuc(a, val);
                if (sn.length) hits.push([a, sn]);
              }
              if (hits.length >= 12) break;
            }
            if (hits.length) {
              html += `<div class="sec-label">Açık Belgede Eşleşenler</div><div class="card-list">` +
                hits.map(([a, sn]) => `<a class="list-item" data-go="${esc(L(curLaw.f, a.k, val))}"><span class="item-no">${esc(etiket(a.k))}</span><div class="item-body"><div class="item-title">${esc(a.title || etiket(a.k))}</div>${sn[0] ? `<span class="item-sub">${paint(sn[0], val, [], false)}</span>` : ''}</div></a>`).join('') +
                '</div>';
            }
          }

          const toks = trDusur(val).split(/\s+/).filter(Boolean);
          const lawHits = docs.filter((x) => {
            const bi = badgeInfo(x);
            const hay = trDusur(`${x.title} ${x.no} ${bi.text} ${x.type} ${x.k}`);
            return toks.every((t) => hay.includes(t));
          }).sort((a, b) => (a.mulga ? 1 : 0) - (b.mulga ? 1 : 0) || (b.offline ? 1 : 0) - (a.offline ? 1 : 0)).slice(0, 12);

          if (lawHits.length) {
            html += `<div class="sec-label">Mevzuat</div><div class="card-list">` +
              lawHits.map((x) => {
                const bi = badgeInfo(x);
                return `<a class="list-item" data-go="${esc(L(x.k))}"><span class="item-no">${esc(bi.text || x.no)}</span><div class="item-body"><div class="item-title">${esc(trTitle(x.title))}</div><span class="item-sub">No. ${esc(x.no)}${x.mulga ? ' · mülga/eski' : ''}${x.offline ? '' : ' · ☁ anlık yüklenir'}</span></div></a>`;
              }).join('') +
              '</div>';
          }

          res.innerHTML = html || '<p style="color:var(--mut)">Eşleşme bulunamadı.</p>';
        };

        const runJump = () => {
          const val = inp.value.trim();
          const jump = parseQueryJump(val);
          if (jump) {
            closeSheet();
            if (jump.type === 'art') location.hash = L(jump.f, jump.k, '', jump.fk);
            else if (jump.type === 'law') location.hash = L(jump.law.k);
            else if (jump.type === 'law-search') location.hash = L(jump.law.k, '', jump.q);
            return;
          }
          const firstLink = res.querySelector('[data-go]');
          if (firstLink) { closeSheet(); location.hash = firstLink.dataset.go; }
          else if (curLaw && (curView === 'a' || curView === 'l') && val) { closeSheet(); location.hash = L(curLaw.f, '', val); }
          else toast('Eşleşme bulunamadı');
        };

        $('#qj-form', body).onsubmit = (e) => { e.preventDefault(); runJump(); };
        inp.oninput = render;
        res.onclick = (e) => {
          const j = e.target.closest('[data-jump]');
          if (j) { e.preventDefault(); runJump(); return; }
          const g = e.target.closest('[data-go]');
          if (g) { e.preventDefault(); closeSheet(); location.hash = g.dataset.go; }
        };
        render();
        setTimeout(() => inp.focus(), 40);
      },
    });
  }

  // ---- İçindekiler (TOC) Çekmecesi ----
  function openTocSheet(law, activeKey) {
    openSheet({
      title: 'İçindekiler',
      subtitle: `${trTitle(law.t)} · ${law.arts.length} madde`,
      bodyHtml: `
        <div class="input-box" style="margin-bottom:10px">
          ${IC.search}
          <input id="toc-q" type="search" autocomplete="off" placeholder="Madde no veya başlık süz…">
        </div>
        <div id="toc-list"></div>`,
      onMount: (body) => {
        const inp = $('#toc-q', body);
        const list = $('#toc-list', body);
        const draw = () => {
          const q = trDusur(inp.value.trim());
          let h = '';
          let lastSec = '';
          for (const a of law.arts) {
            const hay = trDusur(`${etiket(a.k)} ${a.k} ${a.title} ${a.sec.join(' ')}`);
            if (q && !hay.includes(q)) continue;
            const secStr = a.sec.join(' › ');
            if (!q && secStr && secStr !== lastSec) {
              h += `<div class="toc-group-hd">${esc(secStr)}</div>`;
              lastSec = secStr;
            }
            const active = a.k === activeKey;
            const noteCount = (notes[law.f + '|' + a.k] || []).length;
            h += `<a class="list-item${active ? ' is-active' : ''}" data-k="${esc(a.k)}">
              <span class="item-no">${esc(etiket(a.k))}</span>
              <div class="item-body"><div class="item-title">${esc(a.title || '—')}</div></div>
              ${noteCount ? `<span class="item-meta">✎ ${noteCount}</span>` : ''}
            </a>`;
          }
          list.innerHTML = h || '<p style="color:var(--mut)">Eşleşen madde yok.</p>';
          if (!q) {
            const act = list.querySelector('.is-active');
            if (act) setTimeout(() => act.scrollIntoView({ block: 'center' }), 30);
          }
        };
        inp.oninput = draw;
        list.onclick = (e) => {
          const it = e.target.closest('[data-k]');
          if (it) { closeSheet(); location.hash = L(law.f, it.dataset.k); }
        };
        draw();
      },
    });
  }

  // ---- Bağlantılar (Atıflar + Gelen Atıflar + İlgili Kanunlar + Son Gezilenler) ----
  function openConnectionsSheet(law, a) {
    const hasLocal = (k) => law.idx[k] != null;
    const outgoing = maddeAtiflari(a, law.no, hasLocal);
    const extLaws = ilgiliKanunlar(a, law.no);
    const incoming = gelenAtiflar(law, law.no, a.k);
    const docs = allDocuments();
    let tab = 'out';

    openSheet({
      title: 'Bağlantılar',
      subtitle: `${badgeInfo(law).text} · ${etiket(a.k)}`,
      bodyHtml: `
        <div class="tabs" id="conn-tabs">
          <button class="tab-btn is-on" data-tab="out">Atıflar (${outgoing.length + extLaws.length})</button>
          <button class="tab-btn" data-tab="in">Gelen (${incoming.length})</button>
          <button class="tab-btn" data-tab="rec">Geçmiş (${recents.length})</button>
        </div>
        <div id="conn-pane"></div>`,
      onMount: (body) => {
        const pane = $('#conn-pane', body);
        const draw = () => {
          if (tab === 'out') {
            let h = '';
            const loc = outgoing.filter((r) => !r.ext);
            const ext = outgoing.filter((r) => r.ext);
            if (loc.length) {
              h += '<div class="sec-label">Bu Belgedeki İlgili Maddeler</div><div class="card-list">';
              for (const r of loc) {
                const ta = law.arts[law.idx[r.key]];
                h += `<div class="list-item" data-peek-self="${esc(r.key)}">
                  <span class="item-no">${esc(etiket(r.key))}</span>
                  <div class="item-body"><div class="item-title">${esc((ta && ta.title) || 'Önizle')}</div><span class="item-sub">Tıkla: önizle</span></div>
                  <button class="btn btn-sm" data-go-self="${esc(r.key)}">Git →</button>
                </div>`;
              }
              h += '</div>';
            }
            if (ext.length) {
              h += '<div class="sec-label">Diğer Kanunlara Madde Atıfları</div><div class="card-list">';
              for (const r of ext) {
                const ab = NO_TO_AB[r.lawNo] || r.lawNo;
                const found = pickDoc(r.lawNo, docs, 'KANUN');
                h += `<div class="list-item" data-peek-ext="${esc(r.lawNo)}" data-k="${esc(r.key)}">
                  <span class="item-no" style="color:var(--ext)">${esc(ab)}</span>
                  <div class="item-body"><div class="item-title">${esc(etiket(r.key))}</div><span class="item-sub">${esc(found ? trTitle(found.title) : r.lawNo + ' sayılı Kanun')}</span></div>
                  <span class="item-meta">Önizle ›</span>
                </div>`;
              }
              h += '</div>';
            }
            const citedExtNos = new Set(ext.map((x) => x.lawNo));
            const extraLaws = extLaws.filter((no) => !citedExtNos.has(no));
            if (extraLaws.length) {
              h += '<div class="sec-label">Anılan Kanunlar</div><div class="card-list">';
              for (const no of extraLaws) {
                const found = pickDoc(no, docs, 'KANUN');
                const ab = NO_TO_AB[no] || no;
                h += `<a class="list-item" data-open-no="${esc(no)}">
                  <span class="item-no" style="color:var(--ext)">${esc(ab)}</span>
                  <div class="item-body"><div class="item-title">${esc(found ? trTitle(found.title) : no + ' sayılı Kanun')}</div><span class="item-sub">No. ${esc(no)}${found && found.offline ? ' · çevrimdışı hazır' : ' · ☁ anlık yüklenir'}</span></div>
                  <span class="item-meta">Aç ›</span>
                </a>`;
              }
              h += '</div>';
            }
            pane.innerHTML = h || '<p style="color:var(--mut)">Bu maddede başka madde veya kanuna doğrudan atıf tespit edilmedi.</p>';
          } else if (tab === 'in') {
            if (!incoming.length) {
              pane.innerHTML = '<p style="color:var(--mut)">Başka maddelerden bu maddeye doğrudan atıf bulunamadı.</p>';
              return;
            }
            pane.innerHTML = '<div class="sec-label">Bu Maddeye Atıf Yapan Maddeler</div><div class="card-list">' +
              incoming.map((k) => {
                const ta = law.arts[law.idx[k]];
                return `<div class="list-item" data-peek-self="${esc(k)}">
                  <span class="item-no">${esc(etiket(k))}</span>
                  <div class="item-body"><div class="item-title">${esc((ta && ta.title) || 'Önizle')}</div><span class="item-sub">${esc(ta && ta.sec.length ? ta.sec[ta.sec.length - 1] : '')}</span></div>
                  <button class="btn btn-sm" data-go-self="${esc(k)}">Git →</button>
                </div>`;
              }).join('') + '</div>';
          } else {
            if (!recents.length) {
              pane.innerHTML = '<p style="color:var(--mut)">Henüz gezinme geçmişi yok.</p>';
              return;
            }
            pane.innerHTML = '<div class="card-list">' +
              recents.map((r) => `<a class="list-item" data-go-url="${esc(L(r.f, r.k))}">
                <span class="item-no">${esc(r.badge || NO_TO_AB[r.no] || r.no || 'MD')}</span>
                <div class="item-body"><div class="item-title">${esc(r.label)}</div><span class="item-sub">${esc(trTitle(r.lawTitle))}</span></div>
              </a>`).join('') + '</div>';
          }
        };

        $('#conn-tabs', body).onclick = (e) => {
          const b = e.target.closest('[data-tab]');
          if (!b) return;
          tab = b.dataset.tab;
          body.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('is-on', x === b));
          draw();
        };

        pane.onclick = (e) => {
          const gs = e.target.closest('[data-go-self]');
          if (gs) { e.stopPropagation(); closeSheet(); location.hash = L(law.f, gs.dataset.goSelf); return; }
          const ps = e.target.closest('[data-peek-self]');
          if (ps) { openArticlePeek(law.f, ps.dataset.peekSelf, true); return; }
          const pe = e.target.closest('[data-peek-ext]');
          if (pe) { openArticlePeek(pe.dataset.peekExt, pe.dataset.k, false); return; }
          const on = e.target.closest('[data-open-no]');
          if (on) {
            const item = pickDoc(on.dataset.openNo, docs, 'KANUN');
            if (item) { closeSheet(); location.hash = L(item.k); }
            else toast(`${on.dataset.openNo} sayılı Kanun katalogda yok`);
            return;
          }
          const gu = e.target.closest('[data-go-url]');
          if (gu) { closeSheet(); location.hash = gu.dataset.goUrl; }
        };
        draw();
      },
    });
  }

  // ---- Tarihçe Çekmecesi ----
  function openHistorySheet(law, a) {
    const inlineNotes = [];
    const nRx = /\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/g;
    for (const p of a.paras) {
      let m;
      while ((m = nRx.exec(p))) inlineNotes.push(m[0]);
    }
    const fns = a.fns.filter((n) => law.fn[n]);
    const oldTexts = law.eski.flatMap((md) => eski(md, a.k));
    const tbl = degisiklikTablosu(law.raw, a.k);
    let tab = 'madde';

    openSheet({
      title: `Tarihçe · ${etiket(a.k)}`,
      subtitle: trTitle(law.t),
      bodyHtml: `
        <div class="tabs" id="hist-tabs">
          <button class="tab-btn is-on" data-tab="madde">Madde (${inlineNotes.length + fns.length})</button>
          <button class="tab-btn" data-tab="eski">Eski Metin (${oldTexts.length})</button>
          <button class="tab-btn" data-tab="tablo">Tablo (${tbl.hepsi.length})</button>
        </div>
        <div id="hist-pane"></div>`,
      onMount: (body) => {
        const pane = $('#hist-pane', body);
        const renderTable = (rows) => `
          <table class="hist-table">
            <thead><tr><th>Mevzuat</th><th>Maddeler</th><th>Yürürlük</th></tr></thead>
            <tbody>${rows.map(([l, m, d]) => `<tr><td>${esc(l)}</td><td>${esc(m)}</td><td>${esc(d)}</td></tr>`).join('')}</tbody>
          </table>`;

        const draw = () => {
          if (tab === 'madde') {
            let h = '';
            if (inlineNotes.length) {
              h += '<div class="sec-label">Madde İçi Değişiklik Kayıtları</div><div class="card-list">' +
                inlineNotes.map((x) => `<div class="list-item"><div class="item-body"><i class="note-tag" style="font-size:13.5px">${esc(x)}</i></div></div>`).join('') +
                '</div>';
            }
            if (fns.length) {
              h += '<div class="sec-label">Dipnotlar</div><div class="sub-card" style="margin-top:0">' +
                fns.map((n) => `<div class="fn-item"><span class="fn-item-num">${toSup(n)}</span><div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>`).join('') +
                '</div>';
            }
            if (tbl.sadece.length) {
              h += `<div class="sec-label">Bu Maddeyi Etkileyen Mevzuat (${tbl.sadece.length})</div>` + renderTable([...tbl.sadece].reverse());
            }
            pane.innerHTML = h || '<p style="color:var(--mut)">Bu madde için değişiklik kaydı bulunamadı.</p>';
          } else if (tab === 'eski') {
            if (!oldTexts.length) {
              pane.innerHTML = '<p style="color:var(--mut)">Bu madde için yürürlükten kaldırılmış eski metin arşivi bulunamadı.</p>';
              return;
            }
            pane.innerHTML = oldTexts.map(([b, t]) => `
              <div class="sub-card" style="margin-top:0;margin-bottom:10px">
                <div class="sub-card-hd">${esc(b || 'Eski Metin')}</div>
                <div class="art-body" style="font-size:15.5px">${esc(t)}</div>
              </div>`).join('');
          } else {
            if (!tbl.hepsi.length) {
              pane.innerHTML = '<p style="color:var(--mut)">Bu belgede yürürlük/değişiklik tablosu bulunamadı.</p>';
              return;
            }
            pane.innerHTML = `<div class="sec-label">Tüm Değişiklikler (Sondan Başa · ${tbl.hepsi.length})</div>` + renderTable([...tbl.hepsi].reverse());
          }
        };
        $('#hist-tabs', body).onclick = (e) => {
          const b = e.target.closest('[data-tab]');
          if (!b) return;
          tab = b.dataset.tab;
          body.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('is-on', x === b));
          draw();
        };
        draw();
      },
    });
  }

  // ---- Not Ekle / Düzenle ----
  function openNoteEditor(slug, key, quote = '', existingId = null) {
    const mapKey = slug + '|' + key;
    const arr = notes[mapKey] || [];
    const item = existingId ? arr.find((x) => x.id === existingId) : null;
    const qText = item ? item.q : quote;
    openSheet({
      title: item ? 'Notu Düzenle' : 'Yeni Not',
      subtitle: `${etiket(key)}${qText ? ' · seçili metne' : ' · maddeye'}`,
      modal: true,
      bodyHtml: `
        ${qText ? `<div class="note-quote" style="margin-bottom:10px">“${esc(qText.slice(0, 160))}${qText.length > 160 ? '…' : ''}”</div>` : ''}
        <textarea id="note-ta" class="field" rows="5" placeholder="Notunuzu yazın…">${esc(item ? item.text : '')}</textarea>`,
      footHtml: `
        ${item ? '<button class="btn" id="note-del" style="color:var(--r)">Sil</button>' : ''}
        <button class="btn" id="note-cancel">Vazgeç</button>
        <button class="btn btn-primary" id="note-save">Kaydet</button>`,
      onMount: (body, foot) => {
        const ta = $('#note-ta', body);
        $('#note-cancel', foot).onclick = closeSheet;
        if (item) {
          $('#note-del', foot).onclick = () => {
            notes[mapKey] = arr.filter((x) => x.id !== existingId);
            if (!notes[mapKey].length) delete notes[mapKey];
            saveNotes();
            closeSheet();
            toast('Not silindi');
            route();
          };
        }
        $('#note-save', foot).onclick = () => {
          const txt = ta.value.trim();
          if (!txt) {
            if (item) {
              notes[mapKey] = arr.filter((x) => x.id !== existingId);
              if (!notes[mapKey].length) delete notes[mapKey];
              saveNotes();
              toast('Not silindi');
            }
            closeSheet();
            route();
            return;
          }
          if (item) { item.text = txt; item.t = Date.now(); }
          else {
            if (!notes[mapKey]) notes[mapKey] = [];
            notes[mapKey].push({ id: Date.now() + Math.random(), q: qText, text: txt, t: Date.now() });
          }
          saveNotes();
          closeSheet();
          toast('Not kaydedildi');
          route();
        };
        setTimeout(() => ta.focus(), 40);
      },
    });
  }

  // ---- Çalışma Defterim ----
  async function renderNotebook() {
    curView = 'n';
    nv.hidden = true;
    sb.hidden = true;
    setHeader('Çalışma Defterim', 'DEFTER');
    await refreshMeta();
    const docs = allDocuments();
    const bySlug = new Map(docs.map((x) => [x.k, x]));

    const entries = [];
    for (const [mk, list] of Object.entries(notes)) {
      const [slug, k] = mk.split('|');
      for (const n of list) entries.push({ type: 'note', slug, k, ...n });
    }
    for (const [mk, list] of Object.entries(hl)) {
      const [slug, k] = mk.split('|');
      for (const [text, color] of list) entries.push({ type: 'hl', slug, k, text, color });
    }

    const colorNames = { r: 'Kırmızı', g: 'Yeşil', y: 'Sarı', m: 'Mor', t: 'Turkuaz' };
    v.innerHTML = `
      <div class="law-head-bar">
        <span class="law-stat">${entries.filter((x) => x.type === 'note').length} not · ${entries.filter((x) => x.type === 'hl').length} vurgu</span>
        <button class="btn btn-sm" id="nb-md">Markdown İndir</button>
      </div>
      <div class="input-box" style="margin-bottom:12px">
        ${IC.search}
        <input id="nb-q" type="search" placeholder="Not veya vurgularda ara…">
      </div>
      <div id="nb-list"></div>`;

    const draw = () => {
      const q = trDusur($('#nb-q').value.trim());
      const filtered = entries.filter((x) => {
        if (!q) return true;
        const meta = bySlug.get(x.slug);
        return trDusur(`${x.text || ''} ${x.q || ''} ${etiket(x.k)} ${meta ? meta.title : x.slug}`).includes(q);
      });
      if (!filtered.length) {
        $('#nb-list').innerHTML = `<div class="empty-state"><h2>Henüz kayıt yok</h2><p>Bir maddede metin seçip vurgulayabilir veya not ekleyebilirsiniz.</p></div>`;
        return;
      }
      $('#nb-list').innerHTML = '<div class="card-list">' + filtered.map((x) => {
        const meta = bySlug.get(x.slug);
        const ab = meta ? badgeInfo(meta).text : x.slug.slice(0, 6).toUpperCase();
        if (x.type === 'note') {
          return `<a class="list-item" href="${L(x.slug, x.k)}">
            <span class="item-no">${esc(ab)}</span>
            <div class="item-body">
              <div class="item-title">${esc(etiket(x.k))} · ✎ Not</div>
              ${x.q ? `<div class="note-quote">“${esc(x.q.slice(0, 90))}”</div>` : ''}
              <span class="item-sub" style="color:var(--ink)">${esc(x.text)}</span>
            </div>
          </a>`;
        }
        return `<a class="list-item" href="${L(x.slug, x.k)}">
          <span class="item-no">${esc(ab)}</span>
          <div class="item-body">
            <div class="item-title">${esc(etiket(x.k))} · <span class="u${esc(x.color)}" style="padding:1px 6px">${esc(colorNames[x.color] || x.color)}</span></div>
            <span class="item-sub" style="color:var(--ink)">${esc(x.text)}</span>
          </div>
        </a>`;
      }).join('') + '</div>';
    };
    $('#nb-q').oninput = draw;
    $('#nb-md').onclick = () => {
      const lines = ['# Mevzuat Çalışma Defterim', ''];
      const groups = new Map();
      for (const x of entries) {
        if (!groups.has(x.slug)) groups.set(x.slug, []);
        groups.get(x.slug).push(x);
      }
      for (const [slug, arr] of groups) {
        const meta = bySlug.get(slug);
        lines.push(`## ${meta ? trTitle(meta.title) : slug}`, '');
        for (const x of arr) {
          if (x.type === 'note') lines.push(`- **${etiket(x.k)}** (Not)${x.q ? ` — “${x.q}”` : ''}: ${x.text}`);
          else lines.push(`- **${etiket(x.k)}** [${colorNames[x.color] || x.color}]: ${x.text}`);
        }
        lines.push('');
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mevzuat-notlarim.md';
      a.click();
      toast('Markdown dosyası indirildi');
    };
    draw();
  }

  // ---- Ana Sayfa ----
  async function renderHome() {
    curView = 'h';
    nv.hidden = true;
    sb.hidden = true;
    setHeader('Mevzuat');
    await refreshMeta();

    // Oturum başına bir kez kataloğu arka planda tazele (yeni CBK/KHK/kanunlar anında görünsün)
    if (!catalog.length || !catalogSyncedThisSession) {
      catalogSyncedThisSession = true;
      const hadCatalog = catalog.length > 0;
      fetchCatalog(true).then((r) => {
        if (r) {
          ensureDefaultBundle();
          if (curView === 'h' && (!hadCatalog || !($('#fq') && $('#fq').value.trim()))) renderHome();
        }
      });
    } else {
      ensureDefaultBundle();
    }

    const docs = allDocuments();
    const offlineCount = docs.filter((x) => x.offline).length;
    const kanunCount = docs.filter((x) => x.type === 'KANUN' && !x.mulga).length;
    const cbkCount = docs.filter((x) => x.type === 'CB_KARARNAME' || x.type === 'KHK').length;
    const mulgaCount = docs.filter((x) => x.mulga || x.type === 'MULGA').length;

    if (!docs.length) {
      v.innerHTML = `
        <div class="empty-state">
          <h2>Açık Mevzuat Hazırlanıyor…</h2>
          <p>Resmî mevzuat kataloğu alınıyor. Çevrimdışıysa Ayarlar’dan depo bağlantısını kontrol edebilirsiniz.</p>
          <button class="btn btn-primary" id="go-setup">Ayarlara Git</button>
        </div>`;
      $('#go-setup').onclick = () => { location.hash = '#/ayar'; };
      return;
    }

    v.innerHTML = `
      <div class="sync-banner" id="bg-sync-banner" hidden></div>
      <div class="hero-search">
        <form id="home-form" class="input-box">
          ${IC.search}
          <input id="fq" type="search" autocomplete="off" placeholder="Kanun, CBK veya madde: iyuk 17, cbk 1, humk…">
          <button class="btn btn-primary btn-sm" type="submit">Aç</button>
        </form>
        <div class="hero-hint">Örnek: <code>iyuk 17</code> · <code>tck 81/2</code> · <code>cbk 1</code> · <code>humk</code></div>
      </div>
      <div id="home-top"></div>
      <div class="tabs" id="home-tabs">
        <button class="tab-btn${homeTab === 'all' ? ' is-on' : ''}" data-ht="all">Tümü</button>
        <button class="tab-btn${homeTab === 'kanun' ? ' is-on' : ''}" data-ht="kanun">Kanun (${kanunCount})</button>
        <button class="tab-btn${homeTab === 'cbk' ? ' is-on' : ''}" data-ht="cbk">CBK/KHK (${cbkCount})</button>
        <button class="tab-btn${homeTab === 'mulga' ? ' is-on' : ''}" data-ht="mulga">Mülga (${mulgaCount})</button>
      </div>
      <div id="home-list"></div>`;

    updateBgBanner();

    const draw = () => {
      const raw = $('#fq').value.trim();
      const q = norm(raw);
      const qd = trDusur(raw);
      let topHtml = '';

      if (!raw) {
        if (recents.length) {
          topHtml += `<div class="sec-label"><span>Son Açılanlar</span></div><div class="chip-row">` +
            recents.slice(0, 10).map((r) => `<a class="chip" href="${L(r.f, r.k)}"><b>${esc(r.badge || NO_TO_AB[r.no] || r.no || 'MD')}</b> ${esc(r.label)}</a>`).join('') +
            '</div>';
        }
        const favItems = getFavs().map((id) => pickFavDoc(id, docs)).filter(Boolean);
        if (favItems.length) {
          topHtml += `<div class="sec-label"><span class="sec-accent">Sık Kullanılanlar</span><span>${offlineCount} çevrimdışı · diğerleri ☁ anlık</span></div><div class="fav-grid">` +
            favItems.map((x) => {
              const bi = badgeInfo(x);
              return `<a class="fav-card" href="${L(x.k)}">
                <div class="fav-top"><span class="fav-ab">${esc(bi.text)}</span><span class="fav-no">${esc(x.no)}${x.offline ? '' : ' · ☁'}</span></div>
                <div class="fav-name">${esc(trTitle(x.title))}</div>
              </a>`;
            }).join('') +
            '</div>';
        }
      } else {
        const jump = parseQueryJump(raw);
        if (jump && jump.type === 'art') {
          const bi = badgeInfo(jump.law);
          topHtml += `<a class="list-item is-active" style="margin-bottom:10px" href="${L(jump.f, jump.k, '', jump.fk)}">
            <span class="item-no">⚡ Git</span>
            <div class="item-body"><div class="item-title">${esc(bi.text)} · ${esc(etiket(jump.k))}${jump.fk ? ` (${jump.fk}. fıkra)` : ''}</div><span class="item-sub">${esc(trTitle(jump.law.title))}</span></div>
          </a>`;
        }
      }
      $('#home-top').innerHTML = topHtml;

      // Sekme filtresi
      let pool = docs;
      if (homeTab === 'kanun') pool = docs.filter((x) => x.type === 'KANUN' && !x.mulga);
      else if (homeTab === 'cbk') pool = docs.filter((x) => x.type === 'CB_KARARNAME' || x.type === 'KHK');
      else if (homeTab === 'mulga') pool = docs.filter((x) => x.mulga || x.type === 'MULGA');
      else if (!raw) pool = docs.filter((x) => !x.mulga); // Tümü sekmesinde aramasızken aktif kanun + CBK/KHK önde

      const toks = qd.split(/\s+/).filter(Boolean);
      const abNo = AB[q] || AB[qd];
      const abTur = AB_TUR[q] || AB_TUR[qd];
      const filtered = pool.filter((x) => {
        if (!toks.length) return true;
        if (abNo && String(x.no) === String(abNo) && (!abTur || x.type === abTur)) return true;
        const bi = badgeInfo(x);
        const hay = trDusur(`${x.title} ${x.no} ${bi.text} ${x.type} ${x.k}`);
        return toks.every((t) => hay.includes(t));
      });

      if (raw) {
        filtered.sort((a, b) => (a.mulga ? 1 : 0) - (b.mulga ? 1 : 0) || (b.offline ? 1 : 0) - (a.offline ? 1 : 0));
      }

      $('#home-list').innerHTML = '<div class="card-list">' +
        filtered.slice(0, 120).map((x) => {
          const bi = badgeInfo(x);
          const showBadge = x.type !== 'KANUN' || NO_TO_AB[x.no];
          return `<a class="list-item" href="${L(x.k)}">
            <span class="item-no">${esc(x.no || '—')}</span>
            <div class="item-body"><div class="item-title">${esc(trTitle(x.title))}</div></div>
            ${showBadge ? `<span class="law-badge ${bi.cls}">${esc(bi.text)}</span>` : ''}
            ${x.offline ? '' : '<span class="item-meta" title="Tıklayınca anlık indirilir">☁</span>'}
          </a>`;
        }).join('') +
        '</div>' +
        (filtered.length > 120 ? `<p style="text-align:center;color:var(--mut);font-size:13px;margin-top:12px">+${filtered.length - 120} belge daha — daraltmak için yazın</p>` : '') +
        (!filtered.length ? '<div class="empty-state"><h2>Sonuç bulunamadı</h2><p>Farklı bir kelime ya da sekme deneyin.</p></div>' : '');
    };

    $('#home-tabs').onclick = (e) => {
      const b = e.target.closest('[data-ht]');
      if (!b) return;
      homeTab = b.dataset.ht;
      $('#home-tabs').querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('is-on', x === b));
      draw();
    };

    $('#home-form').onsubmit = (e) => {
      e.preventDefault();
      const raw = $('#fq').value.trim();
      const jump = parseQueryJump(raw);
      if (jump) {
        if (jump.type === 'art') location.hash = L(jump.f, jump.k, '', jump.fk);
        else if (jump.type === 'law') location.hash = L(jump.law.k);
        else if (jump.type === 'law-search') location.hash = L(jump.law.k, '', jump.q);
        return;
      }
      const first = $('#home-list a.list-item, #home-top a.fav-card');
      if (first) location.hash = first.getAttribute('href');
    };
    $('#fq').oninput = draw;
    draw();
  }

  // ---- Kanun / CBK İçindekiler Ekranı ----
  function renderLaw(law, q) {
    curView = 'l';
    curLaw = law;
    nv.hidden = true;
    sb.hidden = true;
    const bi = badgeInfo(law);
    setHeader(trTitle(law.t), bi.text, () => { location.hash = L(law.f); }, bi.cls);

    const fid = favIdOf(law);
    const isFav = () => Boolean(fid) && getFavs().includes(fid);
    const fnCount = Object.keys(law.fn).length;

    v.innerHTML = `
      <div class="law-head-bar">
        <span class="law-stat">${law.arts.length} madde · ${fnCount} dipnot${law.mulga ? ' · Mülga/Eski' : ''}</span>
        ${fid ? `<button class="btn btn-sm" id="fav-btn">${isFav() ? '★ Sık Kullanılan' : '☆ Sık Kullan'}</button>` : ''}
        ${law.genelFns.length ? `<button class="btn btn-sm" id="gen-fn-btn">Genel Dipnot (${law.genelFns.length})</button>` : ''}
      </div>
      <div class="dual-form">
        <form id="gf" class="input-box">
          ${IC.bolt}
          <input id="gm" autocomplete="off" placeholder="Maddeye git: 17, 17/2, ek1, g2" enterkeyhint="go">
          <button class="btn btn-primary btn-sm" type="submit">Git</button>
        </form>
        <form id="kf" class="input-box">
          ${IC.search}
          <input id="ks" type="search" placeholder="Bu belgede ara…" enterkeyhint="search" value="${esc(q)}">
          <button class="btn btn-sm" type="submit">Ara</button>
        </form>
      </div>
      <div id="rs"></div>`;

    if (fid && $('#fav-btn')) {
      $('#fav-btn').onclick = () => {
        const on = isFav();
        setFavs(on ? getFavs().filter((x) => x !== fid) : [...getFavs(), fid]);
        $('#fav-btn').textContent = !on ? '★ Sık Kullanılan' : '☆ Sık Kullan';
        toast(!on ? 'Sık kullanılanlara eklendi' : 'Sık kullanılanlardan çıkarıldı');
      };
    }
    if ($('#gen-fn-btn')) {
      $('#gen-fn-btn').onclick = () => {
        openSheet({
          title: 'Genel Dipnotlar',
          subtitle: trTitle(law.t),
          bodyHtml: law.genelFns.map((n) => `<div class="fn-item"><span class="fn-item-num">${toSup(n)}</span><div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>`).join(''),
        });
      };
    }

    $('#gf').onsubmit = (e) => {
      e.preventDefault();
      const val = $('#gm').value.trim().replace(/^madde\s*/i, '');
      const fm = val.match(/^(.+?)\/(\d+)$/);
      if (fm) {
        const k = anahtar(fm[1]);
        if (k && law.idx[k] != null) { location.hash = L(law.f, k, '', parseInt(fm[2], 10)); return; }
      }
      const k = anahtar(val);
      if (k && law.idx[k] != null) location.hash = L(law.f, k);
      else toast('Madde bulunamadı');
    };
    $('#kf').onsubmit = (e) => {
      e.preventDefault();
      location.hash = L(law.f, '', $('#ks').value.trim());
    };

    const rs = $('#rs');
    if (q) {
      const results = [];
      const nq = norm(q);
      for (const a of law.arts) {
        const sn = aramaSonuc(a, q);
        if (sn.length || norm(a.title).includes(nq)) results.push([a, sn]);
      }
      rs.innerHTML = `<div class="sec-label"><span>${results.length} maddede bulundu</span>${results.length ? `<a href="${L(law.f)}" style="color:var(--ac);text-decoration:none">Temizle</a>` : ''}</div>` +
        (results.length
          ? '<div class="card-list">' + results.slice(0, 200).map(([a, sn]) => `
            <a class="list-item" href="${L(law.f, a.k, q)}">
              <span class="item-no">${esc(etiket(a.k))}</span>
              <div class="item-body">
                <div class="item-title">${a.title ? paint(a.title, q, [], false) : esc(etiket(a.k))}</div>
                ${sn.slice(0, 3).map((s) => `<span class="item-sub">${paint(s, q, [], false)}</span>`).join('')}
              </div>
            </a>`).join('') + '</div>'
          : '<div class="empty-state"><h2>Sonuç bulunamadı</h2><p>Farklı bir kelime ile tekrar deneyin.</p></div>');
      return;
    }

    let rendered = 0;
    let lastSec = '';
    const CHUNK = 180;
    const container = document.createElement('div');
    const moreBtn = document.createElement('button');
    moreBtn.className = 'btn';
    moreBtn.style.cssText = 'width:100%;margin-top:12px';

    const appendChunk = () => {
      const frag = document.createDocumentFragment();
      const end = Math.min(rendered + CHUNK, law.arts.length);
      for (let i = rendered; i < end; i++) {
        const a = law.arts[i];
        const secStr = a.sec.join(' › ');
        if (secStr && secStr !== lastSec) {
          const hd = document.createElement('div');
          hd.className = 'toc-group-hd';
          hd.textContent = secStr;
          frag.appendChild(hd);
          lastSec = secStr;
        }
        const el = document.createElement('a');
        el.className = 'list-item';
        el.style.marginBottom = '6px';
        el.href = L(law.f, a.k);
        const mk = law.f + '|' + a.k;
        const hasWork = (notes[mk] && notes[mk].length) || (hl[mk] && hl[mk].length);
        el.innerHTML = `
          <span class="item-no">${esc(etiket(a.k))}</span>
          <div class="item-body"><div class="item-title">${esc(a.title || '—')}</div></div>
          ${hasWork ? '<span class="item-meta">✎</span>' : ''}`;
        frag.appendChild(el);
      }
      container.appendChild(frag);
      rendered = end;
      if (rendered < law.arts.length) {
        moreBtn.textContent = `Daha fazla göster (${rendered} / ${law.arts.length})`;
        moreBtn.hidden = false;
      } else moreBtn.hidden = true;
    };

    moreBtn.onclick = appendChunk;
    rs.innerHTML = '';
    rs.appendChild(container);
    rs.appendChild(moreBtn);
    appendChunk();
  }

  // ---- Madde Okuma Ekranı ----
  function renderArticle(law, k, q = '', fk = null) {
    const idx = law.idx[k];
    if (idx == null) return renderLaw(law, q);
    curView = 'a';
    curLaw = law;
    curKey = k;
    curFikra = fk;
    focusActive = fk != null;
    sb.hidden = true;

    const a = law.arts[idx];
    const bi = badgeInfo(law);
    setHeader(trTitle(law.t), bi.text, () => { location.hash = L(law.f); }, bi.cls);
    pushRecent({ f: law.f, k: a.k, label: `${etiket(a.k)}${a.title ? ' — ' + a.title.slice(0, 32) : ''}`, lawTitle: law.t, no: law.no, badge: bi.text });

    const mk = law.f + '|' + a.k;
    const uh = hl[mk] || [];
    const artNotes = notes[mk] || [];
    const hasLocal = (key) => law.idx[key] != null;
    const kwOn = cfg().kwOn;

    const outgoing = maddeAtiflari(a, law.no, hasLocal);
    const extLaws = ilgiliKanunlar(a, law.no);
    const incoming = gelenAtiflar(law, law.no, a.k);
    const validFns = a.fns.filter((n) => law.fn[n]);
    const totalConn = outgoing.length + incoming.length + extLaws.length;
    const fMap = fk != null ? fikraHaritasi(a.paras) : null;

    const chips = [];
    if (fk != null) {
      chips.push(`<button class="chip chip-fn" id="toggle-focus">${focusActive ? `Odak: ${fk}. fıkra (Tümünü göster)` : `${fk}. fıkraya odaklan`}</button>`);
    }
    for (const r of outgoing.slice(0, 6)) {
      if (r.ext) {
        const rab = NO_TO_AB[r.lawNo] || r.lawNo;
        chips.push(`<button class="chip chip-ext" data-peek-ext="${esc(r.lawNo)}" data-k="${esc(r.key)}"><b>${esc(rab)}</b> ${esc(etiket(r.key).replace('Madde ', 'm.'))}</button>`);
      } else {
        chips.push(`<button class="chip chip-link" data-peek-self="${esc(r.key)}"><b>→</b> ${esc(etiket(r.key).replace('Madde ', 'm.'))}</button>`);
      }
    }
    const citedExtNos = new Set(outgoing.filter((r) => r.ext).map((r) => r.lawNo));
    for (const no of extLaws.filter((n) => !citedExtNos.has(n)).slice(0, 3)) {
      chips.push(`<button class="chip chip-ext" data-open-no="${esc(no)}"><b>${esc(NO_TO_AB[no] || no)}</b> Kanun ›</button>`);
    }
    if (incoming.length) chips.push(`<button class="chip" id="open-in-btn"><b>← ${incoming.length}</b> gelen atıf</button>`);
    if (validFns.length) chips.push(`<button class="chip chip-fn" id="jump-fn-btn">${validFns.slice(0, 4).map(toSup).join(' ')} ${validFns.length} dipnot</button>`);

    const titleSups = a.titleFns.filter((n) => law.fn[n]).map((n) => `<sup class="fn-ref" data-f="${n}" role="button" tabindex="0">${n}</sup>`).join('');
    const sonDegText = a.sondeg ? `Son değişiklik: ${a.sondeg.slice(6, 8)}.${a.sondeg.slice(4, 6)}.${a.sondeg.slice(0, 4)}` : '';

    const parasHtml = a.paras.map((p, pi) => {
      let h = renderPara(p, { q, uh, selfNo: law.no, selfKey: a.k, hasLocal, kwOn, fnMap: law.fn });
      if (fk != null && focusActive && fMap) {
        const isHit = fMap[pi] && fMap[pi][0] === fk;
        h = h.replace('<p class="', `<p class="${isHit ? 'is-focused ' : 'is-dimmed '}`);
      }
      return h;
    }).join('');

    const notesHtml = artNotes.length ? `
      <section class="sub-card">
        <div class="sub-card-hd">
          <span>Notlarım (${artNotes.length})</span>
          <button class="btn btn-sm" id="add-note-inline">+ Not Ekle</button>
        </div>
        ${artNotes.map((n) => `
          <div class="note-item">
            ${n.q ? `<div class="note-quote">“${esc(n.q.slice(0, 140))}${n.q.length > 140 ? '…' : ''}”</div>` : ''}
            <div class="note-text">${esc(n.text)}</div>
            <div class="note-actions"><button class="btn btn-sm btn-ghost" data-edit-note="${n.id}">Düzenle</button></div>
          </div>`).join('')}
      </section>` : '';

    const fnHtml = validFns.length ? `
      <section class="sub-card" id="fn-section">
        <div class="sub-card-hd"><span>Bu Maddedeki Dipnotlar (${validFns.length})</span></div>
        ${validFns.map((n) => `
          <div class="fn-item" data-f="${n}">
            <span class="fn-item-num">${toSup(n)}</span>
            <div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div>
          </div>`).join('')}
      </section>` : '';

    v.innerHTML = `
      <article class="art-shell">
        ${a.sec.length ? `<div class="art-crumb">${esc(a.sec.join(' › '))}</div>` : ''}
        <div class="art-header">
          <div class="art-title-row">
            <span class="art-num-pill">${esc(etiket(a.k))}</span>
            ${a.title ? `<h2 class="art-heading">${esc(a.title)}${titleSups}</h2>` : (titleSups ? `<h2 class="art-heading">${titleSups}</h2>` : '')}
          </div>
          <div class="art-meta-row">
            <span>${idx + 1} / ${law.arts.length}${sonDegText ? ` · ${sonDegText}` : ''}</span>
            <span style="display:inline-flex;align-items:center;gap:2px;margin-left:auto">
              <button class="btn btn-sm btn-ghost" id="btn-copy-art">${IC.copy} Kopyala</button>
              <button class="btn btn-sm btn-ghost" id="btn-add-note">${IC.note} Not</button>
            </span>
          </div>
        </div>
        ${chips.length ? `<div class="art-connections"><div class="chip-row">${chips.join('')}</div></div>` : ''}
        <div class="art-body" id="art-body">${parasHtml}</div>
      </article>
      ${notesHtml}
      ${fnHtml}`;

    if (fk != null && focusActive) {
      const foc = v.querySelector('.is-focused');
      if (foc) setTimeout(() => foc.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }

    const keys = q ? law.arts.filter((x) => norm(x.paras.join(' ') + ' ' + x.title).includes(norm(q))).map((x) => x.k) : law.arts.map((x) => x.k);
    const pos = keys.indexOf(a.k);
    const step = (d) => {
      const nextK = keys[pos + d];
      if (nextK) location.hash = L(law.f, nextK, q);
      else toast(d < 0 ? 'İlk madde' : 'Son madde');
    };

    nv.hidden = false;
    nv.innerHTML = `<div class="dock-inner">
      <button class="dock-btn" id="dk-pv" aria-label="Önceki madde">${IC.back}<span>Önceki</span></button>
      <button class="dock-btn" id="dk-toc" aria-label="İçindekiler">${IC.toc}<span>Dizin</span></button>
      <button class="dock-btn is-primary" id="dk-qj" aria-label="Hızlı git">${IC.bolt}<span>Hızlı Git</span></button>
      <button class="dock-btn" id="dk-conn" aria-label="Bağlantılar">${IC.link}${totalConn ? `<span class="badge-dot">${Math.min(totalConn, 99)}</span>` : ''}<span>Bağlantı</span></button>
      <button class="dock-btn" id="dk-hist" aria-label="Tarihçe">${IC.clock}<span>Tarihçe</span></button>
      <button class="dock-btn" id="dk-nx" aria-label="Sonraki madde">${IC.next}<span>Sonraki</span></button>
    </div>`;

    $('#dk-pv').onclick = () => step(-1);
    $('#dk-nx').onclick = () => step(1);
    $('#dk-toc').onclick = () => openTocSheet(law, a.k);
    $('#dk-qj').onclick = openQuickJump;
    $('#dk-conn').onclick = () => openConnectionsSheet(law, a);
    $('#dk-hist').onclick = () => openHistorySheet(law, a);

    $('#btn-copy-art').onclick = () => {
      const txt = `${trTitle(law.t)} — ${etiket(a.k)}${a.title ? ' (' + a.title + ')' : ''}\n\n${a.paras.join('\n')}`;
      navigator.clipboard.writeText(txt).then(() => toast('Madde kopyalandı'));
    };
    $('#btn-add-note').onclick = () => openNoteEditor(law.f, a.k);
    if ($('#add-note-inline')) $('#add-note-inline').onclick = () => openNoteEditor(law.f, a.k);
    if ($('#toggle-focus')) {
      $('#toggle-focus').onclick = () => {
        focusActive = !focusActive;
        const body = $('#art-body');
        body.querySelectorAll('.para').forEach((el, pi) => {
          const isHit = fMap && fMap[pi] && fMap[pi][0] === fk;
          el.classList.toggle('is-focused', focusActive && isHit);
          el.classList.toggle('is-dimmed', focusActive && !isHit);
        });
        $('#toggle-focus').textContent = focusActive ? `Odak: ${fk}. fıkra (Tümünü göster)` : `${fk}. fıkraya odaklan`;
      };
    }
    if ($('#open-in-btn')) $('#open-in-btn').onclick = () => openConnectionsSheet(law, a);
    if ($('#jump-fn-btn')) $('#jump-fn-btn').onclick = () => $('#fn-section').scrollIntoView({ behavior: 'smooth', block: 'start' });

    v.onclick = (e) => {
      const editBtn = e.target.closest('[data-edit-note]');
      if (editBtn) { openNoteEditor(law.f, a.k, '', parseFloat(editBtn.dataset.editNote)); return; }
      const ps = e.target.closest('[data-peek-self]');
      if (ps) { openArticlePeek(law.f, ps.dataset.peekSelf, true); return; }
      const pe = e.target.closest('[data-peek-ext]');
      if (pe) { openArticlePeek(pe.dataset.peekExt, pe.dataset.k, false); return; }
      const on = e.target.closest('[data-open-no]');
      if (on) {
        const item = pickDoc(on.dataset.openNo, allDocuments(), 'KANUN');
        if (item) location.hash = L(item.k);
        else toast(`${on.dataset.openNo} sayılı Kanun katalogda yok`);
        return;
      }
      const xr = e.target.closest('a.xref');
      if (xr) {
        e.preventDefault();
        if (xr.dataset.law) openArticlePeek(xr.dataset.law, xr.dataset.k, false);
        else openArticlePeek(law.f, xr.dataset.k, true);
        return;
      }
      const fnEl = e.target.closest('[data-f]');
      if (fnEl) openFootnoteSheet(law, fnEl.dataset.f);
    };

    let sx = 0, sy = 0;
    v.ontouchstart = (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    v.ontouchend = (e) => {
      if (!sx || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      sx = sy = 0;
      if (Math.abs(dx) > 78 && Math.abs(dx) > Math.abs(dy) * 1.8 && !getSelection().toString().trim()) {
        step(dx < 0 ? 1 : -1);
      }
    };
  }

  // ---- Metin Seçimi: Vurgu + Not + Kopyala Çubuğu ----
  sb.innerHTML = [
    ['y', '#f2c94c', 'Sarı'],
    ['g', '#5fd49a', 'Yeşil'],
    ['r', '#ff7b6b', 'Kırmızı'],
    ['m', '#c49ee8', 'Mor'],
    ['t', '#53d1d1', 'Turkuaz'],
    ['0', '', 'Vurguyu kaldır'],
  ].map(([c, bg, lbl]) => `<button data-c="${c}" title="${lbl}" style="${bg ? `background:${bg};border-color:transparent` : ''}">${c === '0' ? '✕' : ''}</button>`).join('') +
    `<span class="sep"></span><button data-act="note" title="Seçili metne not ekle">${IC.note}</button><button data-act="copy" title="Kopyala">${IC.copy}</button>`;

  sb.onpointerdown = (e) => {
    const b = e.target.closest('button');
    if (!b || !curLaw) return;
    e.preventDefault();
    const selText = getSelection().toString().trim();
    if (!selText) return;
    if (b.dataset.act === 'copy') {
      navigator.clipboard.writeText(selText).then(() => toast('Seçim kopyalandı'));
      getSelection().removeAllRanges();
      sb.hidden = true;
      return;
    }
    if (b.dataset.act === 'note') {
      getSelection().removeAllRanges();
      sb.hidden = true;
      openNoteEditor(curLaw.f, curKey, selText.replace(/\s+/g, ' '));
      return;
    }
    const key = curLaw.f + '|' + curKey;
    let arr = hl[key] || [];
    selText.split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length > 2).forEach((x) => {
      arr = arr.filter((y) => !norm(y[0]).includes(norm(x)) && !norm(x).includes(norm(y[0])));
      if (b.dataset.c !== '0') arr.push([x, b.dataset.c]);
    });
    if (arr.length) hl[key] = arr;
    else delete hl[key];
    saveHl();
    getSelection().removeAllRanges();
    sb.hidden = true;
    route();
  };

  document.addEventListener('selectionchange', () => {
    sb.hidden = !(curView === 'a' && getSelection().toString().trim().length > 2 && sheetRoot.hidden);
  });

  // ---- Ayarlar & Hafif Çevrimdışı Paket Yönetimi ----
  async function renderSettings() {
    curView = 's';
    nv.hidden = true;
    sb.hidden = true;
    setHeader('Ayarlar', 'AYAR');
    await refreshMeta();
    const c = cfg();
    const kanunC = ALL_META.filter((x) => x.type === 'KANUN' && !x.mulga).length;
    const cbkC = ALL_META.filter((x) => x.type === 'CB_KARARNAME' || x.type === 'KHK').length;
    const mulgaC = ALL_META.filter((x) => x.mulga || x.type === 'MULGA').length;
    const mb = (ALL_META.reduce((s, x) => s + (x.size || 0), 0) / (1024 * 1024)).toFixed(1);

    v.innerHTML = `
      <div class="setting-card">
        <h3>Görünüm ve Okuma</h3>
        <p class="setting-desc">Göz yormayan tema ve yazı boyutu ayarları.</p>
        <div class="seg-group" id="theme-seg" style="margin-bottom:10px">
          ${[['auto', 'Sistem'], ['light', 'Kâğıt'], ['sepia', 'Sepya'], ['dark', 'Gece']].map(([k, l]) =>
            `<button class="btn${c.theme === k ? ' is-on' : ''}" data-th="${k}">${l}</button>`).join('')}
        </div>
        <div class="seg-group" style="margin-bottom:10px">
          <button class="btn" id="fs-down">A−</button>
          <button class="btn" id="fs-val" disabled style="opacity:.8">${c.fontSize}px</button>
          <button class="btn" id="fs-up">A+</button>
        </div>
        <button class="btn${c.kwOn ? ' is-on' : ''}" id="kw-toggle" style="width:100%">
          Hukuki kavram renklendirmesi: ${c.kwOn ? 'Açık' : 'Kapalı'}
        </button>
      </div>

      <div class="setting-card">
        <h3>Çevrimdışı Paket & Depo</h3>
        <p class="setting-desc">
          Cihazda: <b>${kanunC}</b> kanun · <b>${cbkC}</b> CBK/KHK · <b>${mulgaC}</b> mülga/eski (~${mb} MB)<br>
          Katalog: <b>${catalog.length}</b> belge (eksik olanlar tıklandığında anlık indirilir)
        </p>
        <div style="display:grid;gap:8px;margin-bottom:10px">
          <input id="rp" class="field" placeholder="kullanici/depo" value="${esc(c.repo)}">
          <input id="br" class="field" placeholder="dal (main)" value="${esc(c.br)}">
        </div>
        <div class="seg-group" style="margin-bottom:8px">
          <button class="btn btn-primary" id="sync-core">Varsayılan Paketi Güncelle</button>
          <button class="btn" id="prune-core">Arşivi Sadeleştir</button>
        </div>
        <button class="btn btn-ghost btn-sm" id="sync-all" style="width:100%">Tüm Depoyu Çevrimdışı İndir (${catalog.length || '1200+'} belge)</button>
        <div class="progress-bar" id="pg-wrap" hidden><div class="progress-fill" id="pg-fill"></div></div>
        <p id="lg" class="setting-desc" style="margin:8px 0 0"></p>
      </div>

      <div class="setting-card">
        <h3>Yerel Mevzuat & Yedekleme</h3>
        <p class="setting-desc">Özel .md dosyalarını içe aktarın; not ve vurgularınızı yedekleyin.</p>
        <input id="fl" type="file" accept=".md,.txt" multiple class="field" style="margin-bottom:10px">
        <div class="seg-group">
          <button class="btn" id="bk-export">Defteri Yedekle (JSON)</button>
          <button class="btn" id="bk-import">Yedekten Geri Yükle</button>
          <input id="bk-file" type="file" accept=".json" hidden>
        </div>
      </div>`;

    $('#theme-seg').onclick = (e) => {
      const b = e.target.closest('[data-th]');
      if (!b) return;
      localStorage.setItem('theme', b.dataset.th);
      applyPrefs();
      $('#theme-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
    };
    const setFs = (n) => {
      const v_ = Math.max(14, Math.min(24, n));
      localStorage.setItem('fontSize', String(v_));
      applyPrefs();
      $('#fs-val').textContent = v_ + 'px';
    };
    $('#fs-down').onclick = () => setFs(cfg().fontSize - 1);
    $('#fs-up').onclick = () => setFs(cfg().fontSize + 1);
    $('#kw-toggle').onclick = () => {
      const next = !cfg().kwOn;
      localStorage.setItem('kwOn', next ? '1' : '0');
      $('#kw-toggle').classList.toggle('is-on', next);
      $('#kw-toggle').textContent = `Hukuki kavram renklendirmesi: ${next ? 'Açık' : 'Kapalı'}`;
      toast(next ? 'Kavram renklendirmesi açıldı' : 'Kavram renklendirmesi kapatıldı');
    };

    const runSync = async (onlyCore) => {
      const repo = $('#rp').value.trim();
      const br = $('#br').value.trim() || 'main';
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { $('#lg').textContent = 'Depo adı “kullanici/depo” biçiminde olmalı.'; return; }
      localStorage.setItem('repo', repo);
      localStorage.setItem('br', br);
      const lg = (t) => { $('#lg').textContent = t; };
      const pgWrap = $('#pg-wrap'), pgFill = $('#pg-fill');
      pgWrap.hidden = false; pgFill.style.width = '5%';
      lg('Katalog (indeks.json) alınıyor…');

      const docs = await fetchCatalog(true);
      if (!docs || !docs.length) return lg('indeks.json alınamadı; depo adını veya internet bağlantınızı kontrol edin.');

      const targetDocs = onlyCore ? docs.filter(isDefaultBundleDoc) : docs;
      const res = await syncDocs(targetDocs, (done, total, err) => {
        pgFill.style.width = Math.round((done / total) * 100) + '%';
        lg(`İndiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      pgFill.style.width = '100%';
      if (onlyCore && res.err === 0) localStorage.setItem('coreInitV3', '1');
      if (res.total === 0) {
        lg('Seçili paket zaten güncel ✓');
        toast('Her şey güncel');
      } else {
        lg(`Tamamlandı: ${res.ok} belge güncellendi${res.err ? `, ${res.err} hata` : ''} ✓`);
        toast(`${res.ok} belge güncellendi`);
      }
      renderSettings();
    };

    $('#sync-core').onclick = () => runSync(true);
    $('#sync-all').onclick = () => runSync(false);

    $('#prune-core').onclick = async () => {
      await refreshMeta();
      let removed = 0;
      for (const m of ALL_META) {
        if (m.k.startsWith('yerel-')) continue;
        if (!isDefaultBundleDoc(m)) {
          await deleteDoc(m.k);
          PARSED_CACHE.delete(m.k);
          removed++;
        }
      }
      await refreshMeta();
      toast(removed ? `${removed} ek belge temizlendi; çekirdek paket korundu` : 'Arşiv zaten sade ✓');
      renderSettings();
    };

    $('#fl').onchange = async (e) => {
      let n = 0;
      for (const f of e.target.files) {
        const slug = 'yerel-' + f.name.replace(/\.\w+$/, '');
        await saveDoc(slug, await f.text(), 'yerel-' + Date.now(), { mulga: false, type: 'KANUN' });
        n++;
      }
      await refreshMeta();
      toast(`${n} dosya içe aktarıldı`);
      renderSettings();
    };

    $('#bk-export').onclick = () => {
      const data = { v: 2, exportedAt: new Date().toISOString(), hl, notes, fav: getFavs() };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mevzuat-yedek.json';
      a.click();
      toast('Yedek indirildi');
    };
    $('#bk-import').onclick = () => $('#bk-file').click();
    $('#bk-file').onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (d.hl) { hl = { ...hl, ...d.hl }; saveHl(); }
        if (d.notes) { notes = { ...notes, ...d.notes }; saveNotes(); }
        if (Array.isArray(d.fav)) setFavs(d.fav);
        toast('Yedek geri yüklendi ✓');
      } catch {
        toast('Geçersiz yedek dosyası');
      }
    };
  }

  // ---- Yönlendirici ----
  async function route() {
    closeSheet();
    scrollTo(0, 0);
    const { segs, q, fk } = parseHash();
    if (segs[0] === 'ayar') return renderSettings();
    if (segs[0] === 'defter') return renderNotebook();
    if (segs[0] === 'l' && segs[1]) {
      const law = await loadLaw(segs[1], true);
      if (!law) { toast('Belge yüklenemedi'); return renderHome(); }
      return segs[2] ? renderArticle(law, segs[2], q, fk) : renderLaw(law, q);
    }
    return renderHome();
  }

  // ---- Üst Çubuk & Klavye Kısayolları ----
  $('#bk').onclick = () => (history.length > 1 && curView !== 'h') ? history.back() : (location.hash = '#/');
  $('#btn-hm').onclick = () => { location.hash = '#/'; };
  $('#btn-qj').onclick = openQuickJump;
  $('#btn-nb').onclick = () => { location.hash = '#/defter'; };
  $('#btn-st').onclick = () => { location.hash = '#/ayar'; };

  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openQuickJump();
      return;
    }
    if (e.key === 'Escape' && !sheetRoot.hidden) {
      e.preventDefault();
      closeSheet();
      return;
    }
    if (typing || !sheetRoot.hidden) return;
    if (e.key === '/') { e.preventDefault(); openQuickJump(); }
    else if (curView === 'a' && curLaw) {
      if (e.key === 'ArrowLeft') { const b = $('#dk-pv'); if (b) b.click(); }
      else if (e.key === 'ArrowRight') { const b = $('#dk-nx'); if (b) b.click(); }
      else if (e.key === 'b' || e.key === '.') openTocSheet(curLaw, curKey);
      else if (e.key === 't') openHistorySheet(curLaw, curLaw.arts[curLaw.idx[curKey]]);
      else if (e.key === 'l') openConnectionsSheet(curLaw, curLaw.arts[curLaw.idx[curKey]]);
      else if (e.key === 'n') openNoteEditor(curLaw.f, curKey);
    }
  });

  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
