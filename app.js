// app.js — Açık Mevzuat Web & Mobil PWA İstemcisi
(function () {
  'use strict';

  const P = window.MevzuatParser;
  const PR = window.MevzuatParasal;
  const {
    AB, AB_TUR, NO_TO_AB, NO_TO_TABLO_AD, MU_SLUG,
    norm, trDusur, esc, toSup, trTitle,
    parse, etiket, anahtar, kanunAnahtarCoz, fikraHaritasi,
    maddeAtiflari, ilgiliKanunlar, gelenAtiflar,
    bolumCoz, bolumEtiketOzet, renderNoteHtml, stripNoteMarkup,
    paint, computeArticleHlLayers, renderPara, renderBlocks, aramaSonuc, eski, degisiklikTablosu,
  } = P;

  const $ = (s, ctx = document) => ctx.querySelector(s);
  const v = $('#v');
  const nv = $('#nv');
  const sb = $('#sb');
  const sheetRoot = $('#sheet-root');
  const toastEl = $('#ts');

  // ---- Varsayılan Çevrimdışı Çekirdek Paket (En çok kullanılan yürürlükteki kanunlar + CBK/KHK; mülga isteğe bağlı) ----
  const DEFAULT_FAVS = ['5237', '5271', '4721', '6098', '6100', '6102', '2004', '2709', '2577', '4857', 'cbk:1', '6502'];
  const CORE_LAW_NOS = new Set([
    '2709', '5237', '5271', '4721', '6098', '6100', '6102', '2004', '2577', '2576', '2575',
    '4857', '657', '5510', '6698', '6502', '2918', '7201', '1136', '5684', '6216', '5235',
    '213', '3065', '634', '5275', '5326', '5393', '2942', '4483', '2247', '5718', '1475',
  ]);
  const CORE_CBK_NOS = new Set(['1', '2', '3', '4', '34']);
  const CORE_KHK_NOS = new Set(['233']);

  const APP_V = 'v28';

  const getJSON = (k, def) => { try { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x ?? def; } catch { return def; } };
  const setJSON = (k, val) => { try { localStorage.setItem(k, JSON.stringify(val)); } catch {} };

  const cfg = () => ({
    repo: localStorage.getItem('repo') || 'riassan/acik-mevzuat',
    br: localStorage.getItem('br') || 'main',
    theme: localStorage.getItem('theme') || 'auto',
    fontSize: parseInt(localStorage.getItem('fontSize') || '18', 10) || 18,
    hlLevel: Math.max(50, Math.min(200, parseInt(localStorage.getItem('hlLevel') || '135', 10) || 135)),
    readFont: localStorage.getItem('readFont') === 'sans' ? 'sans' : 'serif',
    readLh: ['compact', 'normal', 'relaxed'].includes(localStorage.getItem('readLh')) ? localStorage.getItem('readLh') : 'normal',
    kwOn: localStorage.getItem('kwOn') !== '0',
    parasalOn: localStorage.getItem('parasalOn') !== '0',
    parasalYil: localStorage.getItem('parasalYil') || 'oto',
  });

  const getFavs = () => getJSON('fav', DEFAULT_FAVS).map(String);
  const setFavs = (arr) => setJSON('fav', [...new Set(arr.map(String))]);

  let hl = getJSON('hl', {});
  let notes = getJSON('notes', {});
  let links = getJSON('links', {});
  let kGoc = getJSON('kGoc', {});
  let recents = getJSON('recents', []);
  let catalog = getJSON('catalog', []);
  let histIndex = getJSON('histIndex', null);
  let histSha = getJSON('histSha', {});
  let gerekceIndex = getJSON('gerekceIndex', null);
  let gerekceSha = getJSON('gerekceSha', {});
  try {
    if (localStorage.getItem('histFmtV') !== '2') {
      histSha = {};
      localStorage.setItem('histFmtV', '2');
      setJSON('histSha', {});
    }
  } catch {}
  let histSyncedThisSession = false;
  let gerekceSyncedThisSession = false;
  let _docsCache = null;
  let _docsBySlugCache = null;
  const _invalidateDocsCache = () => { _docsCache = null; _docsBySlugCache = null; };
  let curArtCtx = null;
  let lastValidSel = null;
  let restoringSelection = false;
  let quizMode = false;
  let fikraStripOpen = false;
  let pendingScrollQuote = '';
  let nbLawFilter = 'all';
  let nbColorFilter = 'all';

  const saveHl = () => setJSON('hl', hl);
  const saveNotes = () => setJSON('notes', notes);
  const saveLinks = () => setJSON('links', links);
  const saveKGoc = () => setJSON('kGoc', kGoc);
  const saveHistSha = () => setJSON('histSha', histSha);
  const saveGerekceSha = () => setJSON('gerekceSha', gerekceSha);

  // ---- Zengin Vurgu & Renk Eşlemesi (k betiği ile birebir uyumlu) ----
  const HL_COLOR_NORM = { r: 'r', k: 'r', g: 'g', y: 'y', s: 'y', m: 'm', t: 't', c: 't' };
  const HL_TO_K_COLOR = { r: 'r', g: 'g', y: 's', m: 'm', t: 'c', '': '' };
  const HL_COLOR_NAMES = { r: 'Kırmızı', g: 'Yeşil', y: 'Sarı', m: 'Mavi', t: 'Turkuaz' };
  const HL_LABEL_TO_CODE = { kirmizi: 'r', yesil: 'g', sari: 'y', mavi: 'm', mor: 'm', turkuaz: 't' };

  function normHlColor(col) {
    const k = String(col || '').trim().toLowerCase();
    return HL_COLOR_NORM[k] || '';
  }

  function normHlItem(x) {
    if (Array.isArray(x)) {
      const m = String(x[0] || '');
      const r = normHlColor(x[1]);
      if (!m.trim() || !r) return null;
      return { m, r, b: false, it: false, n: 0, t: Date.now() };
    }
    if (x && typeof x === 'object') {
      const m = String(x.m != null ? x.m : (x.text || ''));
      const r = normHlColor(x.r != null ? x.r : x.color);
      const b = Boolean(x.b);
      const it = Boolean(x.it);
      const n = parseInt(x.n, 10) || 0;
      const rawT = Number(x.t) || 0;
      const t = rawT > 0 ? (rawT < 1e12 ? rawT * 1000 : rawT) : Date.now();
      if (!m.trim() || (!r && !b && !it)) return null;
      return { m, r, b, it, n, t };
    }
    return null;
  }

  function hlStyleLabel(item) {
    const h = normHlItem(item);
    if (!h) return 'Biçim';
    const parts = [];
    if (h.r && HL_COLOR_NAMES[h.r]) parts.push(HL_COLOR_NAMES[h.r]);
    if (h.b) parts.push('Kalın');
    if (h.it) parts.push('İtalik');
    return parts.length ? parts.join(' + ') : 'Biçim';
  }

  function hlStyleClass(item) {
    const h = normHlItem(item);
    if (!h) return '';
    const parts = [];
    if (h.r) parts.push('u' + h.r);
    if (h.b) parts.push('ub');
    if (h.it) parts.push('ui');
    return parts.join(' ');
  }

  function mergeHighlight(mk, rawItem) {
    const hasTs = Boolean(rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem) && Number(rawItem.t) > 0);
    const item = normHlItem(rawItem);
    if (!item) return 'skip';
    const arr = Array.isArray(hl[mk]) ? hl[mk].map(normHlItem).filter(Boolean) : [];
    const keyM = norm(item.m.trim());
    const idx = arr.findIndex((x) => norm(x.m.trim()) === keyM && (x.n || 0) === (item.n || 0));
    if (idx >= 0) {
      const ex = arr[idx];
      if (hasTs && item.t > (ex.t || 0)) {
        const changed = (ex.r !== item.r || Boolean(ex.b) !== Boolean(item.b) || Boolean(ex.it) !== Boolean(item.it));
        if (changed) {
          ex.r = item.r;
          ex.b = item.b;
          ex.it = item.it;
          ex.t = item.t;
          hl[mk] = arr;
          return 'updated';
        }
        return 'skip';
      }
      let changed = false;
      if (item.r && item.r !== ex.r) { ex.r = item.r; changed = true; }
      if (item.b && !ex.b) { ex.b = true; changed = true; }
      if (item.it && !ex.it) { ex.it = true; changed = true; }
      if (changed) {
        ex.t = Math.max(ex.t || 0, item.t || 0);
        hl[mk] = arr;
        return 'updated';
      }
      hl[mk] = arr;
      return 'skip';
    }
    arr.push(item);
    hl[mk] = arr;
    return 'added';
  }

  function mergeNote(mk, rawItem) {
    if (!rawItem || typeof rawItem !== 'object') return 'skip';
    const q = String(rawItem.q != null ? rawItem.q : (rawItem.m || '')).trim();
    const text = String(rawItem.text != null ? rawItem.text : (rawItem.x || '')).trim();
    if (!text) return 'skip';
    const n = parseInt(rawItem.n, 10) || 0;
    const rawT = Number(rawItem.t) || 0;
    const t = rawT > 0 ? (rawT < 1e12 ? rawT * 1000 : rawT) : Date.now();
    const arr = Array.isArray(notes[mk]) ? notes[mk] : [];
    const sig = norm(q) + '\0' + norm(text);
    const exists = arr.some((x) => x && (norm(String(x.q || '').trim()) + '\0' + norm(String(x.text || '').trim())) === sig);
    if (exists) return 'skip';
    const id = rawItem.id != null ? rawItem.id : (Date.now() + Math.random());
    arr.push({ id, q, text, n, t });
    notes[mk] = arr;
    return 'added';
  }

  function deleteHighlightItem(slug, key, idx) {
    const mk = slug + '|' + key;
    if (!Array.isArray(hl[mk])) return false;
    const next = hl[mk].filter((_, i) => i !== idx);
    if (next.length === hl[mk].length) return false;
    if (next.length) hl[mk] = next;
    else delete hl[mk];
    saveHl();
    return true;
  }

  function deleteNoteItem(slug, key, id) {
    const mk = slug + '|' + key;
    if (!Array.isArray(notes[mk])) return false;
    const next = notes[mk].filter((x) => String(x.id) !== String(id));
    if (next.length === notes[mk].length) return false;
    if (next.length) notes[mk] = next;
    else delete notes[mk];
    saveNotes();
    return true;
  }

  function hfToFikraNum(hf) {
    const m = String(hf || '').match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function getOutgoingLinks(slug, key) {
    return links[slug + '|' + key] || [];
  }

  function getIncomingLinks(slug, key) {
    const out = [];
    for (const [mk, arr] of Object.entries(links)) {
      if (!Array.isArray(arr)) continue;
      const bar = mk.indexOf('|');
      if (bar < 0) continue;
      const srcSlug = mk.slice(0, bar);
      const srcKey = mk.slice(bar + 1);
      for (const r of arr) {
        if (r && r.hl === slug && r.hk === key) {
          out.push({ id: r.id, srcSlug, srcKey, hf: r.hf || null, ac: r.ac || '', t: r.t || 0 });
        }
      }
    }
    return out;
  }

  function addManualLinks(srcSlug, srcKey, items) {
    const mk = srcSlug + '|' + srcKey;
    if (!Array.isArray(links[mk])) links[mk] = [];
    let added = 0, updated = 0;
    for (const it of items) {
      if (!it || !it.hl || !it.hk) continue;
      const normHf = it.hf != null && String(it.hf).trim() ? String(it.hf).trim() : null;
      if (it.hl === srcSlug && it.hk === srcKey && !normHf) continue;
      const exist = links[mk].find((x) => x.hl === it.hl && x.hk === it.hk && ((x.hf != null && String(x.hf).trim()) ? String(x.hf).trim() : null) === normHf);
      const rawT = Number(it.t) || 0;
      const ts = rawT > 0 ? (rawT < 1e12 ? rawT * 1000 : rawT) : Date.now();
      if (exist) {
        if (it.ac && it.ac !== exist.ac) { exist.ac = it.ac; exist.t = ts; updated++; }
      } else {
        links[mk].push({
          id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          hl: it.hl,
          hNo: it.hNo || '',
          hTitle: it.hTitle || '',
          hBadge: it.hBadge || '',
          hk: it.hk,
          hf: normHf,
          ac: it.ac || '',
          t: ts,
        });
        added++;
      }
    }
    if (!links[mk].length) delete links[mk];
    saveLinks();
    return { added, updated };
  }

  function deleteManualLink(id) {
    let removed = false;
    for (const mk of Object.keys(links)) {
      const arr = links[mk];
      if (!Array.isArray(arr)) continue;
      const next = arr.filter((x) => String(x.id) !== String(id));
      if (next.length !== arr.length) {
        removed = true;
        if (next.length) links[mk] = next;
        else delete links[mk];
      }
    }
    if (removed) saveLinks();
    return removed;
  }

  // ---- k ↔ Site Çift Yönlü İçe/Dışa Aktarım Motoru ----
  function resolveKLawId(lid, docs) {
    const raw = String(lid || '').trim();
    if (!raw) return null;
    if (raw === 'y:cbk') return pickDoc('1', docs, 'CB_KARARNAME');
    if (raw === 'y:kit') return pickDoc('233', docs, 'KHK');
    const cbkM = raw.match(/^cbk:(\d+)(?::(.+))?$/i);
    if (cbkM) {
      if (cbkM[2]) {
        const tail = trDusur(cbkM[2]);
        const hit = docs.find((x) => x.type === 'CB_KARARNAME' && String(x.no) === cbkM[1] && trDusur(x.k).includes(tail));
        if (hit) return hit;
      }
      return pickDoc(cbkM[1], docs, 'CB_KARARNAME');
    }
    const khkM = raw.match(/^khk:(\d+)(?::(.+))?$/i);
    if (khkM) {
      if (khkM[2]) {
        const tail = trDusur(khkM[2]);
        const hit = docs.find((x) => x.type === 'KHK' && String(x.no) === khkM[1] && trDusur(x.k).includes(tail));
        if (hit) return hit;
      }
      return pickDoc(khkM[1], docs, 'KHK');
    }
    const mulgaM = raw.match(/^mulga:(\d+)(?::(.+))?$/i);
    if (mulgaM) {
      if (mulgaM[2]) {
        const tail = trDusur(mulgaM[2]);
        const hit = docs.find((x) => (x.mulga || x.type === 'MULGA') && String(x.no) === mulgaM[1] && trDusur(x.k).includes(tail));
        if (hit) return hit;
      }
      return pickDoc(mulgaM[1], docs, 'MULGA');
    }
    const yerelM = raw.match(/^y:(.+)$/i);
    if (yerelM) {
      const slug = 'yerel-' + yerelM[1];
      return docs.find((x) => x.k === slug) || { k: slug, no: '', title: yerelM[1], type: 'KANUN', mulga: false };
    }
    const secM = raw.match(/^(\d+):(.+)$/);
    if (secM) {
      const no = secM[1];
      const tail = trDusur(secM[2]);
      const match = docs.find((x) => String(x.no) === no && trDusur(x.k).includes(tail));
      return match || pickDoc(no, docs, 'KANUN') || pickDoc(no, docs, null);
    }
    if (/^\d+$/.test(raw)) {
      return pickDoc(raw, docs, 'KANUN') || pickDoc(raw, docs, 'MULGA') || pickDoc(raw, docs, null);
    }
    return resolveLawToken(raw, docs);
  }

  function _slugKisa(slug) {
    const idx = slug.indexOf('-');
    return (idx >= 0 ? slug.slice(idx + 1) : slug).slice(0, 24);
  }

  function toKLawId(slug, bySlug, docs) {
    const s = String(slug || '');
    if (s.startsWith('yerel-')) return 'y:' + s.slice(6);
    const doc = bySlug.get(s);
    if (doc) {
      const no = String(doc.no || '');
      if (doc.type === 'CB_KARARNAME' && no) {
        const prim = pickDoc(no, docs, 'CB_KARARNAME');
        const dups = docs.filter((x) => x.type === 'CB_KARARNAME' && String(x.no) === no);
        return (dups.length > 1 && prim && prim.k !== doc.k) ? `cbk:${no}:${_slugKisa(s)}` : `cbk:${no}`;
      }
      if (doc.type === 'KHK' && no) {
        const prim = pickDoc(no, docs, 'KHK');
        const dups = docs.filter((x) => x.type === 'KHK' && String(x.no) === no);
        return (dups.length > 1 && prim && prim.k !== doc.k) ? `khk:${no}:${_slugKisa(s)}` : `khk:${no}`;
      }
      if ((doc.mulga || doc.type === 'MULGA') && no) {
        const hasActive = docs.some((x) => String(x.no) === no && !x.mulga && x.type !== 'MULGA');
        const mulDups = docs.filter((x) => String(x.no) === no && (x.mulga || x.type === 'MULGA'));
        const prim = pickDoc(no, docs, 'MULGA');
        if (mulDups.length > 1 && prim && prim.k !== doc.k) return `mulga:${no}:${_slugKisa(s)}`;
        return hasActive ? 'mulga:' + no : no;
      }
      if (no) {
        const activeDups = docs.filter((x) => x.type === 'KANUN' && !x.mulga && String(x.no) === no);
        const prim = pickDoc(no, docs, 'KANUN');
        if (activeDups.length > 1 && prim && prim.k !== doc.k) return `${no}:${_slugKisa(s)}`;
        return no;
      }
    }
    const m = s.match(/^(\d+)-/);
    return m ? m[1] : s;
  }

  function resolveLawByTitle(rawTitle, docs) {
    const clean = String(rawTitle || '').trim();
    if (!clean) return null;
    const qd = trDusur(clean);
    const exactAll = docs.filter((x) => trDusur(x.title) === qd);
    if (exactAll.length) {
      return exactAll.find((x) => x.type === 'KANUN' && !x.mulga) || exactAll.find((x) => !x.mulga) || exactAll[0];
    }
    for (const [no, ad] of Object.entries(NO_TO_TABLO_AD)) {
      if (trDusur(ad) === qd) {
        const found = pickDoc(no, docs, 'KANUN') || pickDoc(no, docs, null);
        if (found) return found;
      }
    }
    const qn = norm(clean);
    const abNo = AB[qn] || AB[qd];
    if (abNo) {
      const found = pickDoc(abNo, docs, AB_TUR[qn] || AB_TUR[qd] || 'KANUN');
      if (found) return found;
    }
    const leadNum = clean.match(/^(\d{2,5})\b/);
    if (leadNum) {
      const found = pickDoc(leadNum[1], docs, 'KANUN') || pickDoc(leadNum[1], docs, null);
      if (found) return found;
    }
    const startsActive = docs.filter((x) => !x.mulga && trDusur(x.title).startsWith(qd));
    if (startsActive.length === 1) return startsActive[0];
    const startsAll = docs.filter((x) => trDusur(x.title).startsWith(qd));
    if (startsAll.length === 1) return startsAll[0];
    const incActive = docs.filter((x) => !x.mulga && trDusur(x.title).includes(qd));
    if (incActive.length === 1) return incActive[0];
    const incAll = docs.filter((x) => trDusur(x.title).includes(qd));
    if (incAll.length === 1) return incAll[0];
    return null;
  }

  function parseMdArtKey(headingLeft) {
    let s = String(headingLeft || '').trim();
    if (!s) return '';
    const ns = norm(s);
    if (ns === 'giris' || ns === 'giriş' || ns === 'baslangic' || ns === 'başlangıç') return 'giris';
    const dupM = s.match(/^(.+?)\s+\((\d+)\)$/);
    const core = dupM ? dupM[1].trim() : s;
    const dupSuf = dupM ? `_${dupM[2]}` : '';
    const coreNoM = core.replace(/^madde\s+/i, '').trim();
    const k = anahtar(coreNoM);
    if (k) return k + dupSuf;
    return trDusur(coreNoM).replace(/\s+/g, '') + dupSuf;
  }

  function isDefterMarkdown(text) {
    const t = String(text || '').replace(/^\uFEFF/, '');
    if (/^#\s+(?:Mevzuat\s+)?Çalışma\s+defterim\b/im.test(t.slice(0, 200))) return true;
    if (/^- (?:▌ \[|✎ |🔗 )/m.test(t)) return true;
    if (/^- \*\*(?:Madde|Ek Madde|Geçici Madde|Mükerrer Madde|Cetvel|Liste|Tarife|Tablo|Çizelge|Giriş)[^*]*\*\* (?:\(Not\)|\(Bağlantı\)|\[)/m.test(t)) return true;
    return false;
  }

  function _formatImportToast(stats) {
    const parts = [];
    if (stats.hlAdd) parts.push(`${stats.hlAdd} vurgu`);
    if (stats.hlUpd) parts.push(`${stats.hlUpd} vurgu güncellendi`);
    if (stats.noteAdd) parts.push(`${stats.noteAdd} not`);
    if (stats.linkAdd) parts.push(`${stats.linkAdd} bağlantı`);
    if (stats.linkUpd) parts.push(`${stats.linkUpd} bağlantı güncellendi`);
    let msg = parts.length ? `İçe aktarıldı: ${parts.join(', ')} ✓` : 'Tüm kayıtlar zaten mevcuttu ✓';
    if (stats.skippedLaws) msg += ` (${stats.skippedLaws} kanun eşleşmedi)`;
    return msg;
  }

  async function _ensureDocsForSync() {
    if (!catalog.length) await fetchCatalog(true);
    await refreshMeta();
    return allDocuments();
  }

  async function importKDefter(d) {
    const docs = await _ensureDocsForSync();
    const stats = { hlAdd: 0, hlUpd: 0, noteAdd: 0, linkAdd: 0, linkUpd: 0, skippedLaws: 0 };
    const skippedSet = new Set();
    let hlDirty = false, noteDirty = false, linkDirty = false, gocDirty = false;

    for (const [lid, arts] of Object.entries(d.k || {})) {
      if (!arts || typeof arts !== 'object') continue;
      const srcDoc = resolveKLawId(lid, docs);
      if (!srcDoc) { skippedSet.add(lid); continue; }
      const srcSlug = srcDoc.k;
      for (const [artKey, rec] of Object.entries(arts)) {
        if (!rec || typeof rec !== 'object') continue;
        const mk = srcSlug + '|' + artKey;
        if (Array.isArray(rec.v)) {
          for (const vItem of rec.v) {
            const st = mergeHighlight(mk, vItem);
            if (st === 'added') { stats.hlAdd++; hlDirty = true; }
            else if (st === 'updated') { stats.hlUpd++; hlDirty = true; }
          }
        }
        if (Array.isArray(rec.n)) {
          for (const nItem of rec.n) {
            const st = mergeNote(mk, nItem);
            if (st === 'added') { stats.noteAdd++; noteDirty = true; }
          }
        }
        if (Array.isArray(rec.b)) {
          const linkItems = [];
          for (const bItem of rec.b) {
            if (!bItem || !bItem.hl || !bItem.hk) continue;
            const tDoc = resolveKLawId(bItem.hl, docs);
            if (!tDoc) continue;
            const tBadge = badgeInfo(tDoc).text;
            linkItems.push({
              hl: tDoc.k,
              hNo: tDoc.no || String(bItem.hl),
              hTitle: tDoc.title || '',
              hBadge: tBadge,
              hk: String(bItem.hk),
              hf: bItem.hf != null && String(bItem.hf).trim() ? String(bItem.hf).trim() : null,
              ac: bItem.ac || '',
              t: bItem.t || 0,
            });
          }
          if (linkItems.length) {
            const { added, updated } = addManualLinks(srcSlug, artKey, linkItems);
            stats.linkAdd += added;
            stats.linkUpd += updated;
            if (added || updated) linkDirty = true;
          }
        }
      }
    }
    if (d.goc && typeof d.goc === 'object') {
      kGoc = { ...kGoc, ...d.goc };
      saveKGoc();
      gocDirty = true;
    }
    if (hlDirty) saveHl();
    if (noteDirty) saveNotes();
    if (linkDirty) saveLinks();
    void gocDirty;
    stats.skippedLaws = skippedSet.size;
    return stats;
  }

  function importSiteBackup(d) {
    const stats = { hlAdd: 0, hlUpd: 0, noteAdd: 0, linkAdd: 0, linkUpd: 0, skippedLaws: 0 };
    let hlDirty = false, noteDirty = false, linkDirty = false;
    if (d.hl && typeof d.hl === 'object') {
      for (const [mk, arr] of Object.entries(d.hl)) {
        if (!Array.isArray(arr)) continue;
        for (const item of arr) {
          const st = mergeHighlight(mk, item);
          if (st === 'added') { stats.hlAdd++; hlDirty = true; }
          else if (st === 'updated') { stats.hlUpd++; hlDirty = true; }
        }
      }
    }
    if (d.notes && typeof d.notes === 'object') {
      for (const [mk, arr] of Object.entries(d.notes)) {
        if (!Array.isArray(arr)) continue;
        for (const item of arr) {
          const st = mergeNote(mk, item);
          if (st === 'added') { stats.noteAdd++; noteDirty = true; }
        }
      }
    }
    if (d.links && typeof d.links === 'object') {
      for (const [mk, arr] of Object.entries(d.links)) {
        if (!Array.isArray(arr)) continue;
        const bar = mk.indexOf('|');
        if (bar < 0) continue;
        const { added, updated } = addManualLinks(mk.slice(0, bar), mk.slice(bar + 1), arr);
        stats.linkAdd += added;
        stats.linkUpd += updated;
        if (added || updated) linkDirty = true;
      }
    }
    if (d.kGoc && typeof d.kGoc === 'object') {
      kGoc = { ...kGoc, ...d.kGoc };
      saveKGoc();
    }
    if (Array.isArray(d.fav)) setFavs([...getFavs(), ...d.fav]);
    if (PR && d.parasalUser) PR.saveUserData(d.parasalUser);
    if (hlDirty) saveHl();
    if (noteDirty) saveNotes();
    if (linkDirty) saveLinks();
    return stats;
  }

  function _parseMdLinkTarget(targetStr, docs) {
    const raw = String(targetStr || '').trim();
    if (!raw) return null;
    const m = raw.match(/^(cbk\s+\d+|khk\s+\d+|m[üu]lga\s+\d+|\S+)\s+(.+)$/i);
    if (!m) return null;
    const lawTok = m[1].trim();
    const rest = m[2].trim();
    let tDoc = null;
    const cbkM = lawTok.match(/^cbk\s+(\d+)$/i);
    const khkM = lawTok.match(/^khk\s+(\d+)$/i);
    const mulM = lawTok.match(/^m[üu]lga\s+(\d+)$/i);
    if (cbkM) tDoc = pickDoc(cbkM[1], docs, 'CB_KARARNAME');
    else if (khkM) tDoc = pickDoc(khkM[1], docs, 'KHK');
    else if (mulM) tDoc = pickDoc(mulM[1], docs, 'MULGA');
    else tDoc = resolveLawToken(lawTok, docs);
    if (!tDoc) return null;
    let artPart = rest;
    let hf = null;
    const fm = rest.match(/^(.+?)\/(\d+(?:-\d+)?(?:-[a-zçğıöşü])?)$/i);
    if (fm) {
      artPart = fm[1].trim();
      hf = fm[2].toLowerCase();
    }
    const hk = parseMdArtKey(artPart);
    if (!hk) return null;
    return {
      hl: tDoc.k,
      hNo: tDoc.no || '',
      hTitle: tDoc.title || '',
      hBadge: badgeInfo(tDoc).text,
      hk,
      hf,
    };
  }

  function _parseMdHlLabel(label) {
    let r = '', b = false, it = false, n = 0;
    let s = String(label || '').trim();
    const nm = s.match(/\s+#(\d+)$/);
    if (nm) {
      n = Math.max(0, parseInt(nm[1], 10) - 1);
      s = s.slice(0, nm.index).trim();
    }
    for (const part of s.split('+')) {
      const p = trDusur(part.trim());
      if (!p) continue;
      if (HL_LABEL_TO_CODE[p]) r = HL_LABEL_TO_CODE[p];
      else if (p === 'kalin' || p === 'bold') b = true;
      else if (p === 'italik' || p === 'italic') it = true;
    }
    if (!r && !b && !it) return null;
    return { r, b, it, n };
  }

  async function importDefterMarkdown(text) {
    const docs = await _ensureDocsForSync();
    const stats = { hlAdd: 0, hlUpd: 0, noteAdd: 0, linkAdd: 0, linkUpd: 0, skippedLaws: 0 };
    const skippedSet = new Set();
    let hlDirty = false, noteDirty = false, linkDirty = false;
    let curDoc = null;
    let curKey = null;
    let curNote = null;
    let curHl = null;

    const flushNote = () => {
      if (!curNote) return;
      const bodyTxt = curNote.lines.join('\n').trim();
      if (bodyTxt) {
        const st = mergeNote(curNote.slug + '|' + curNote.key, { q: curNote.q, text: bodyTxt, n: 0, t: Date.now() });
        if (st === 'added') { stats.noteAdd++; noteDirty = true; }
      }
      curNote = null;
    };

    const flushHl = () => {
      if (!curHl) return;
      const mTxt = curHl.lines.join('\n').trim();
      if (mTxt) {
        const st = mergeHighlight(curHl.slug + '|' + curHl.key, { m: mTxt, r: curHl.r, b: curHl.b, it: curHl.it, n: curHl.n || 0 });
        if (st === 'added') { stats.hlAdd++; hlDirty = true; }
        else if (st === 'updated') { stats.hlUpd++; hlDirty = true; }
      }
      curHl = null;
    };

    const lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (curNote) {
        if (line.startsWith('  ')) {
          curNote.lines.push(line.slice(2));
          continue;
        }
        if (line === '' && li + 1 < lines.length && lines[li + 1].startsWith('  ')) {
          curNote.lines.push('');
          continue;
        }
        flushNote();
      }
      if (curHl) {
        if (line.startsWith('  ')) {
          curHl.lines.push(line.slice(2));
          continue;
        }
        if (line === '' && li + 1 < lines.length && lines[li + 1].startsWith('  ')) {
          curHl.lines.push('');
          continue;
        }
        flushHl();
      }
      if (!line.trim()) continue;
      if (line.startsWith('# ')) continue;
      if (line.startsWith('## ')) {
        const rawHeading = line.slice(3).trim();
        const idM = rawHeading.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
        if (idM) {
          curDoc = resolveKLawId(idM[2].trim(), docs) || resolveLawByTitle(idM[1].trim(), docs);
        } else {
          curDoc = resolveLawByTitle(rawHeading, docs);
        }
        if (!curDoc) skippedSet.add(rawHeading);
        curKey = null;
        continue;
      }
      if (line.startsWith('### ')) {
        const left = line.slice(4).split(/\s+[–—-]\s+/)[0].trim();
        curKey = parseMdArtKey(left);
        continue;
      }
      if (!curDoc) continue;

      // k formatı: vurgu (çok satırlı devam satırları 2 boşluk girintili)
      const kv = line.match(/^- ▌ \[([^\]]+)\]\s*(.*)$/);
      if (kv && curKey) {
        const style = _parseMdHlLabel(kv[1]);
        if (style) {
          curHl = { slug: curDoc.k, key: curKey, r: style.r, b: style.b, it: style.it, n: style.n || 0, lines: [kv[2]] };
        }
        continue;
      }

      // k formatı: not (çok satırlı devam satırları 2 boşluk girintili)
      if (line.startsWith('- ✎ ') && curKey) {
        const rest = line.slice(4);
        const qm = rest.match(/^“([\s\S]*?)”\s*→\s*(.*)$/);
        curNote = qm
          ? { slug: curDoc.k, key: curKey, q: qm[1], lines: [qm[2]] }
          : { slug: curDoc.k, key: curKey, q: '', lines: [rest] };
        continue;
      }

      // k formatı: elle bağlantı
      const kl = line.match(/^- 🔗\s+(.+)$/);
      if (kl && curKey) {
        const parts = kl[1].trim().split(/\s+[—–]\s+/);
        const left = parts[0].trim();
        const ac = parts.slice(1).join(' — ').trim();
        const target = _parseMdLinkTarget(left, docs);
        if (target) {
          const { added, updated } = addManualLinks(curDoc.k, curKey, [{ ...target, ac, t: Date.now() }]);
          stats.linkAdd += added;
          stats.linkUpd += updated;
          if (added || updated) linkDirty = true;
        }
        continue;
      }

      // Eski site Markdown formatı: - **Madde X** (Not) / (Bağlantı) / [Renk]: ...
      const sn = line.match(/^- \*\*(.+?)\*\* \(Not\)(?: — “(.*?)”)?: (.*)$/);
      if (sn) {
        const artKey = parseMdArtKey(sn[1]);
        if (artKey) curNote = { slug: curDoc.k, key: artKey, q: sn[2] || '', lines: [sn[3]] };
        continue;
      }
      const sl = line.match(/^- \*\*(.+?)\*\* \(Bağlantı\) → ((?:cbk|khk|m[üu]lga)\s+\d+|\S+)\s+(.+?)(?:\s+[—–]\s+(.*))?$/i);
      if (sl) {
        const artKey = parseMdArtKey(sl[1]);
        const target = _parseMdLinkTarget(`${sl[2]} ${sl[3]}`, docs);
        if (artKey && target) {
          const { added, updated } = addManualLinks(curDoc.k, artKey, [{ ...target, ac: (sl[4] || '').trim(), t: Date.now() }]);
          stats.linkAdd += added;
          stats.linkUpd += updated;
          if (added || updated) linkDirty = true;
        }
        continue;
      }
      const sh = line.match(/^- \*\*(.+?)\*\* \[([^\]]+)\]: (.*)$/);
      if (sh) {
        const artKey = parseMdArtKey(sh[1]);
        const style = _parseMdHlLabel(sh[2]);
        if (artKey && style) {
          curHl = { slug: curDoc.k, key: artKey, r: style.r, b: style.b, it: style.it, n: style.n || 0, lines: [sh[3]] };
        }
      }
    }
    flushNote();
    flushHl();
    if (hlDirty) saveHl();
    if (noteDirty) saveNotes();
    if (linkDirty) saveLinks();
    stats.skippedLaws = skippedSet.size;
    return stats;
  }

  async function importBackupFile(file) {
    if (!file) return null;
    const text = await file.text();
    const trimmed = text.replace(/^\uFEFF/, '').trim();
    const isMdName = /\.md$/i.test(file.name || '');
    if (isMdName || (!trimmed.startsWith('{') && isDefterMarkdown(text))) {
      if (!isDefterMarkdown(text)) {
        toast('Bu Markdown dosyası bir çalışma defteri yedeği gibi görünmüyor');
        return null;
      }
      const stats = await importDefterMarkdown(text);
      toast(_formatImportToast(stats));
      return stats;
    }
    let d;
    try {
      d = JSON.parse(trimmed);
    } catch {
      toast('Geçersiz yedek dosyası (JSON/MD okunamadı)');
      return null;
    }
    if (d && typeof d.k === 'object' && !Array.isArray(d.k)) {
      const stats = await importKDefter(d);
      toast(_formatImportToast(stats));
      return stats;
    }
    if (d && (d.hl || d.notes || d.links || Array.isArray(d.fav) || d.parasalUser)) {
      const stats = importSiteBackup(d);
      toast(_formatImportToast(stats));
      return stats;
    }
    toast('Tanınmayan yedek formatı — veri aktarılmadı');
    return null;
  }

  function _downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function buildKDefterExport() {
    const docs = allDocuments();
    const bySlug = new Map(docs.map((x) => [x.k, x]));
    let sayac = 0;
    const kOut = {};
    const ensureSlot = (lid, artKey) => {
      if (!kOut[lid]) kOut[lid] = {};
      if (!kOut[lid][artKey]) kOut[lid][artKey] = { v: [], n: [], b: [] };
      return kOut[lid][artKey];
    };
    const toSec = (t) => {
      const num = Number(t) || 0;
      if (!num) return Math.floor(Date.now() / 1000);
      return num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
    };
    for (const [mk, list] of Object.entries(hl)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const lid = toKLawId(mk.slice(0, bar), bySlug, docs);
      const artKey = mk.slice(bar + 1);
      const slot = ensureSlot(lid, artKey);
      for (const raw of list) {
        const h = normHlItem(raw);
        if (!h) continue;
        sayac++;
        const obj = { i: sayac, m: h.m, n: h.n || 0, r: HL_TO_K_COLOR[h.r] != null ? HL_TO_K_COLOR[h.r] : '', t: toSec(h.t) };
        if (h.b) obj.b = true;
        if (h.it) obj.it = true;
        slot.v.push(obj);
      }
    }
    for (const [mk, list] of Object.entries(notes)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const lid = toKLawId(mk.slice(0, bar), bySlug, docs);
      const artKey = mk.slice(bar + 1);
      const slot = ensureSlot(lid, artKey);
      for (const n of list) {
        if (!n || !String(n.text || '').trim()) continue;
        sayac++;
        slot.n.push({ i: sayac, m: n.q || '', n: n.n || 0, x: n.text, t: toSec(n.t) });
      }
    }
    for (const [mk, list] of Object.entries(links)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const lid = toKLawId(mk.slice(0, bar), bySlug, docs);
      const artKey = mk.slice(bar + 1);
      const slot = ensureSlot(lid, artKey);
      for (const lk of list) {
        if (!lk || !lk.hl || !lk.hk) continue;
        sayac++;
        slot.b.push({
          i: sayac,
          hl: toKLawId(lk.hl, bySlug, docs),
          hk: String(lk.hk),
          hf: lk.hf ? String(lk.hf) : '',
          ac: lk.ac || '',
          t: toSec(lk.t),
        });
      }
    }
    return { v: 1, sayac, k: kOut, goc: { ...kGoc } };
  }

  function buildDefterMarkdown() {
    const docs = allDocuments();
    const bySlug = new Map(docs.map((x) => [x.k, x]));
    const groups = new Map();
    const ensure = (slug, key) => {
      if (!groups.has(slug)) groups.set(slug, new Map());
      const am = groups.get(slug);
      if (!am.has(key)) am.set(key, { v: [], n: [], b: [] });
      return am.get(key);
    };
    for (const [mk, list] of Object.entries(hl)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const slot = ensure(mk.slice(0, bar), mk.slice(bar + 1));
      for (const raw of list) {
        const h = normHlItem(raw);
        if (h) slot.v.push(h);
      }
    }
    for (const [mk, list] of Object.entries(notes)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const slot = ensure(mk.slice(0, bar), mk.slice(bar + 1));
      for (const n of list) {
        if (n && String(n.text || '').trim()) slot.n.push(n);
      }
    }
    for (const [mk, list] of Object.entries(links)) {
      const bar = mk.indexOf('|');
      if (bar < 0 || !Array.isArray(list)) continue;
      const slot = ensure(mk.slice(0, bar), mk.slice(bar + 1));
      for (const lk of list) {
        if (lk && lk.hl && lk.hk) slot.b.push(lk);
      }
    }

    const out = ['# Çalışma defterim', ''];
    for (const [slug, artMap] of groups) {
      const meta = bySlug.get(slug);
      const kId = toKLawId(slug, bySlug, docs);
      out.push(`## ${meta ? trTitle(meta.title) : slug} [${kId}]`, '');
      for (const [artKey, slot] of artMap) {
        out.push(`### ${trTitle(etiket(artKey))}`);
        for (const h of slot.v) {
          const occ = (h.n || 0) > 0 ? ` #${(h.n || 0) + 1}` : '';
          out.push(`- ▌ [${hlStyleLabel(h)}${occ}] ${h.m.replace(/\r?\n/g, '\n  ')}`);
        }
        for (const n of slot.n) {
          const prefix = n.q ? `“${String(n.q).replace(/\r?\n/g, ' ')}” → ` : '';
          out.push(`- ✎ ${prefix}${String(n.text).replace(/\r?\n/g, '\n  ')}`);
        }
        for (const lk of slot.b) {
          const tMeta = bySlug.get(lk.hl);
          const tAb = lk.hBadge || (tMeta ? badgeInfo(tMeta).text : (lk.hNo || lk.hl));
          const fkSuf = lk.hf ? `/${lk.hf}` : '';
          const ac = lk.ac ? ` — ${lk.ac}` : '';
          out.push(`- 🔗 ${tAb} ${trTitle(etiket(lk.hk))}${fkSuf}${ac}`);
        }
        out.push('');
      }
    }
    return out.join('\n');
  }

  async function parseManualLinkExpr(curLawObj, rawInput, extraNote = '') {
    const raw = String(rawInput || '').trim();
    if (!raw) return { items: [], errors: ['Hedef madde girilmedi'] };
    let head = raw, inlineAc = '';
    const sepM = raw.match(/\s+(?::|—)\s+(.+)$/);
    if (sepM) {
      head = raw.slice(0, sepM.index).trim();
      inlineAc = sepM[1].trim();
    }
    const ac = (String(extraNote || '').trim() || inlineAc);
    if (!catalog.length) await fetchCatalog(true);
    const docs = allDocuments();
    const items = [];
    const errors = [];

    const segs = head.split(';').map((s) => s.trim()).filter(Boolean);
    for (const seg of segs) {
      let targetDoc = null;
      let targetLaw = curLawObj;
      let rest = seg;

      // "cbk 4 12, 14" veya "khk 233 5"
      const preM = seg.match(/^(cbk|khk)\s+(\d+)\s+(.+)$/i);
      if (preM) {
        targetDoc = pickDoc(preM[2], docs, preM[1].toLowerCase() === 'cbk' ? 'CB_KARARNAME' : 'KHK');
        if (!targetDoc) { errors.push(`Bulunamadı: ${preM[1].toUpperCase()} ${preM[2]}`); continue; }
        rest = preM[3].trim();
      } else {
        const spIdx = seg.search(/\s+/);
        if (spIdx > 0) {
          const firstTok = seg.slice(0, spIdx);
          const afterTok = seg.slice(spIdx + 1).trim();
          const firstNorm = trDusur(firstTok);
          const isArtPrefix = /^(?:madde|md\.?|m\.?|ek|gecici|geçici|mukerrer|mükerrer|cetvel|tarife|liste|tablo|cizelge|çizelge)$/i.test(firstNorm);
          if (!isArtPrefix && afterTok) {
            const cand = resolveLawToken(firstTok, docs);
            if (cand) {
              targetDoc = cand;
              rest = afterTok;
            }
          }
        }
      }

      if (targetDoc && targetDoc.k !== curLawObj.f) {
        targetLaw = await loadLaw(targetDoc.k, true);
        if (!targetLaw) {
          errors.push(`Belge indirilemedi: ${targetDoc.title || targetDoc.k}`);
          continue;
        }
      }
      const tMeta = targetDoc || { k: targetLaw.f, no: targetLaw.no, title: targetLaw.t, type: targetLaw.type, mulga: targetLaw.mulga };
      const tBadge = badgeInfo(targetLaw).text;

      const toks = rest.split(',').map((t) => t.trim()).filter(Boolean);
      for (const tok0 of toks) {
        let tok = tok0.replace(/^(?:madde|md\.?|m\.?)\s+/i, '').trim();
        let fk = null;
        const fm = tok.match(/^(.+?)\/(\d+(?:-\d+)?(?:-[a-zçğıöşü])?)$/i);
        if (fm) { tok = fm[1].trim(); fk = fm[2].toLowerCase(); }

        // Sayı aralığı desteği: 82-85 (en fazla 30 madde)
        const rngM = tok.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
        if (rngM && !fk) {
          const a0 = parseInt(rngM[1], 10), b0 = parseInt(rngM[2], 10);
          if (b0 >= a0 && b0 - a0 <= 30) {
            for (let num = a0; num <= b0; num++) {
              const rk = kanunAnahtarCoz(targetLaw, String(num));
              if (rk && targetLaw.idx[rk] != null) {
                items.push({ hl: targetLaw.f, hNo: targetLaw.no, hTitle: targetLaw.t, hBadge: tBadge, hk: rk, hf: null, ac });
              }
            }
            continue;
          }
        }

        const rawK = anahtar(tok) || tok;
        const resolved = kanunAnahtarCoz(targetLaw, rawK);
        if (resolved && targetLaw.idx[resolved] != null) {
          items.push({ hl: targetLaw.f, hNo: targetLaw.no, hTitle: targetLaw.t, hBadge: tBadge, hk: resolved, hf: fk, ac });
        } else {
          errors.push(`${tBadge} ${tok0} bulunamadı`);
        }
      }
    }
    return { items, errors };
  }

  const pushRecent = (item) => {
    recents = recents.filter((r) => !(r.f === item.f && r.k === item.k));
    recents.unshift({ ...item, t: Date.now() });
    if (recents.length > 24) recents.length = 24;
    setJSON('recents', recents);
  };

  const HL_PALETTES = {
    light: {
      r: [239, 83, 80, 0.30],
      g: [46, 184, 114, 0.29],
      y: [245, 200, 32, 0.38],
      m: [56, 139, 240, 0.29],
      t: [24, 186, 186, 0.29],
      minA: 0.12, maxA: 0.78,
    },
    dark: {
      r: [255, 107, 94, 0.32],
      g: [72, 214, 142, 0.30],
      y: [242, 198, 48, 0.32],
      m: [92, 168, 255, 0.32],
      t: [56, 208, 208, 0.30],
      minA: 0.14, maxA: 0.68,
    },
  };
  const READ_LH_MAP = { compact: '1.58', normal: '1.74', relaxed: '1.92' };
  const HL_PRESETS = [[70, 'Hafif'], [100, 'Orta'], [135, 'Belirgin'], [180, 'Canlı']];

  function applyPrefs() {
    const c = cfg();
    const root = document.documentElement;
    if (c.theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', c.theme);
    root.style.setProperty('--read-size', `${Math.max(14, Math.min(24, c.fontSize))}px`);
    root.style.setProperty('--read-lh', READ_LH_MAP[c.readLh] || '1.74');
    root.style.setProperty('--font-read-active', c.readFont === 'sans' ? 'var(--font-ui)' : 'var(--font-read)');
    const dark = c.theme === 'dark' || (c.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    const pal = dark ? HL_PALETTES.dark : HL_PALETTES.light;
    const scale = c.hlLevel / 100;
    const rgba = (col) => {
      const a = Math.max(pal.minA, Math.min(pal.maxA, col[3] * scale));
      return `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${a.toFixed(2)})`;
    };
    root.style.setProperty('--hl-r', rgba(pal.r));
    root.style.setProperty('--nhl-r', rgba(pal.r));
    root.style.setProperty('--hl-g', rgba(pal.g));
    root.style.setProperty('--nhl-g', rgba(pal.g));
    root.style.setProperty('--hl-y', rgba(pal.y));
    root.style.setProperty('--nhl-s', rgba(pal.y));
    root.style.setProperty('--hl-m', rgba(pal.m));
    root.style.setProperty('--nhl-m', rgba(pal.m));
    root.style.setProperty('--hl-t', rgba(pal.t));
    root.style.setProperty('--nhl-c', rgba(pal.t));
    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = dark ? '#0f151b' : (c.theme === 'sepia' ? '#efe6d5' : '#f6f3eb');
    }
  }
  applyPrefs();
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs);
  } catch {}

  function buildAppearanceControlsHtml(c, includeExtras = false) {
    const presetHtml = HL_PRESETS.map(([val, lbl]) => (
      `<button type="button" class="btn${Math.abs(c.hlLevel - val) <= 2 ? ' is-on' : ''}" data-hlp="${val}">${lbl}</button>`
    )).join('');
    return `
      <div class="appear-block">
        <div>
          <div class="appear-lbl"><span>Tema</span></div>
          <div class="seg-group" data-grp="theme">
            ${[['auto', 'Sistem'], ['light', 'Kâğıt'], ['sepia', 'Sepya'], ['dark', 'Gece']].map(([k, l]) =>
              `<button type="button" class="btn${c.theme === k ? ' is-on' : ''}" data-th="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div>
          <div class="appear-lbl"><span>Yazı Boyutu</span><span class="appear-val" data-fs-val>${c.fontSize}px</span></div>
          <div class="seg-group">
            <button type="button" class="btn" data-fs="-1">A−</button>
            <button type="button" class="btn" data-fs="0" disabled style="opacity:.82" data-fs-mid>${c.fontSize}px</button>
            <button type="button" class="btn" data-fs="1">A+</button>
          </div>
        </div>
        <div class="seg-pair">
          <div>
            <div class="appear-lbl"><span>Yazı Tipi</span></div>
            <div class="seg-group" data-grp="font">
              <button type="button" class="btn${c.readFont === 'serif' ? ' is-on' : ''}" data-rf="serif" style="font-family:var(--font-read)">Serif</button>
              <button type="button" class="btn${c.readFont === 'sans' ? ' is-on' : ''}" data-rf="sans" style="font-family:var(--font-ui)">Sans</button>
            </div>
          </div>
          <div>
            <div class="appear-lbl"><span>Satır Aralığı</span></div>
            <div class="seg-group" data-grp="lh">
              ${[['compact', 'Sıkı'], ['normal', 'Normal'], ['relaxed', 'Geniş']].map(([k, l]) =>
                `<button type="button" class="btn${c.readLh === k ? ' is-on' : ''}" data-lh="${k}">${l}</button>`).join('')}
            </div>
          </div>
        </div>
        <div>
          <div class="appear-lbl"><span>Vurgu Canlılığı</span><span class="appear-val" data-hl-val>%${c.hlLevel}</span></div>
          <input type="range" class="hl-range" id="hl-level" min="50" max="200" step="5" value="${c.hlLevel}" aria-label="Vurgu canlılığı">
          <div class="hl-presets" data-grp="hlp">${presetHtml}</div>
          <div class="hl-preview-strip" aria-label="Vurgu önizleme">
            <span class="uy">Sarı</span>
            <span class="ug">Yeşil</span>
            <span class="ur">Kırmızı</span>
            <span class="um">Mavi</span>
            <span class="ut">Turkuaz</span>
          </div>
        </div>
        <button type="button" class="btn${c.kwOn ? ' is-on' : ''}" data-kw-toggle style="width:100%">
          Hukuki kavram renklendirmesi: ${c.kwOn ? 'Açık' : 'Kapalı'}
        </button>
        ${includeExtras ? `
        <button type="button" class="btn${c.parasalOn ? ' is-on' : ''}" data-pr-toggle style="width:100%">
          Parasal sınır ve İPC rozetleri: ${c.parasalOn ? 'Açık' : 'Kapalı'}
        </button>` : ''}
      </div>`;
  }

  function bindAppearanceControls(container, onLiveReRender = null) {
    const syncHlPresets = (val) => {
      container.querySelectorAll('[data-hl-val]').forEach((el) => { el.textContent = `%${val}`; });
      container.querySelectorAll('[data-hlp]').forEach((b) => b.classList.toggle('is-on', Math.abs(val - Number(b.dataset.hlp)) <= 2));
      const rng = container.querySelector('#hl-level');
      if (rng && Number(rng.value) !== val) rng.value = String(val);
    };
    const rng = container.querySelector('#hl-level');
    if (rng) {
      rng.oninput = () => {
        const val = Math.max(50, Math.min(200, parseInt(rng.value, 10) || 135));
        localStorage.setItem('hlLevel', String(val));
        applyPrefs();
        syncHlPresets(val);
      };
    }
    container.onclick = (e) => {
      const th = e.target.closest('[data-th]');
      if (th) {
        localStorage.setItem('theme', th.dataset.th);
        applyPrefs();
        container.querySelectorAll('[data-th]').forEach((x) => x.classList.toggle('is-on', x === th));
        return;
      }
      const fs = e.target.closest('[data-fs]');
      if (fs && fs.dataset.fs !== '0') {
        const v_ = Math.max(14, Math.min(24, cfg().fontSize + parseInt(fs.dataset.fs, 10)));
        localStorage.setItem('fontSize', String(v_));
        applyPrefs();
        container.querySelectorAll('[data-fs-val], [data-fs-mid]').forEach((el) => { el.textContent = v_ + 'px'; });
        return;
      }
      const rf = e.target.closest('[data-rf]');
      if (rf) {
        localStorage.setItem('readFont', rf.dataset.rf);
        applyPrefs();
        container.querySelectorAll('[data-rf]').forEach((x) => x.classList.toggle('is-on', x === rf));
        return;
      }
      const lh = e.target.closest('[data-lh]');
      if (lh) {
        localStorage.setItem('readLh', lh.dataset.lh);
        applyPrefs();
        container.querySelectorAll('[data-lh]').forEach((x) => x.classList.toggle('is-on', x === lh));
        return;
      }
      const hlp = e.target.closest('[data-hlp]');
      if (hlp) {
        const val = Math.max(50, Math.min(200, parseInt(hlp.dataset.hlp, 10) || 135));
        localStorage.setItem('hlLevel', String(val));
        applyPrefs();
        syncHlPresets(val);
        return;
      }
      const kw = e.target.closest('[data-kw-toggle]');
      if (kw) {
        const next = !cfg().kwOn;
        localStorage.setItem('kwOn', next ? '1' : '0');
        kw.classList.toggle('is-on', next);
        kw.textContent = `Hukuki kavram renklendirmesi: ${next ? 'Açık' : 'Kapalı'}`;
        if (onLiveReRender) onLiveReRender();
        toast(next ? 'Kavram renklendirmesi açıldı' : 'Kavram renklendirmesi kapatıldı');
        return;
      }
      const pr = e.target.closest('[data-pr-toggle]');
      if (pr) {
        const next = !cfg().parasalOn;
        localStorage.setItem('parasalOn', next ? '1' : '0');
        pr.classList.toggle('is-on', next);
        pr.textContent = `Parasal sınır ve İPC rozetleri: ${next ? 'Açık' : 'Kapalı'}`;
        if (onLiveReRender) onLiveReRender();
        toast(next ? 'Parasal sınır gösterimi açıldı' : 'Parasal sınır gösterimi kapatıldı');
      }
    };
  }

  function openAppearanceSheet() {
    openSheet({
      title: 'Okuma Görünümü',
      subtitle: 'Tema, yazı boyutu, aralık ve vurgu canlılığı',
      modal: true,
      bodyHtml: buildAppearanceControlsHtml(cfg(), true),
      footHtml: '<button class="btn btn-primary" id="ap-done">Tamam</button>',
      onMount: (body, foot) => {
        bindAppearanceControls(body, () => {
          if (curView === 'a' && curArtCtx) refreshArticleBodyInPlace();
        });
        $('#ap-done', foot).onclick = closeSheet;
      },
    });
  }

  function openShortcutsSheet() {
    const rows = [
      ['/ · Ctrl+K', 'Hızlı erişim & arama'],
      ['← · →', 'Önceki / sonraki madde'],
      ['b · .', 'İçindekiler dizini'],
      ['c', 'Cetvel ve listeler'],
      ['a · l', 'Atıflar ve bağlantılar'],
      ['L', 'Elle bağlantı ekle'],
      ['n', 'Maddeye not ekle'],
      ['t', 'Değişiklik tarihçesi'],
      ['G', 'Kanun ve madde gerekçesi'],
      ['g', 'Görünüm & vurgu canlılığı'],
      ['e', 'Ezber modu (aç/kapat)'],
      ['p', 'Parasal rozetler (aç/kapat)'],
      ['Shift+P', 'Parasal sınırlar ekranı'],
      ['Esc', 'Pencereyi / seçimi kapat'],
      ['?', 'Bu kısayol rehberi'],
    ];
    openSheet({
      title: 'Klavye Kısayolları',
      subtitle: 'Masaüstünde hızlı gezinme ve çalışma tuşları',
      modal: true,
      bodyHtml: `<div class="kbd-grid">${rows.map(([k, d]) => `<div class="kbd-row"><span>${esc(d)}</span><kbd>${esc(k)}</kbd></div>`).join('')}</div>`,
      footHtml: '<button class="btn btn-primary" id="kbd-done">Kapat</button>',
      onMount: (_, foot) => { $('#kbd-done', foot).onclick = closeSheet; },
    });
  }

  function updateReadProgress() {
    const bar = $('#read-prog');
    if (!bar) return;
    if (curView !== 'a') {
      bar.hidden = true;
      bar.style.width = '0%';
      return;
    }
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (max <= 40) {
      bar.hidden = true;
      bar.style.width = '0%';
      return;
    }
    bar.hidden = false;
    const pct = Math.max(0, Math.min(100, (window.scrollY / max) * 100));
    bar.style.width = pct.toFixed(1) + '%';
  }
  window.addEventListener('scroll', updateReadProgress, { passive: true });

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
    const slug = doc.k || doc.f || '';
    if (doc.mulga || doc.type === 'MULGA' || (slug && MU_SLUG.test(slug))) {
      return 'mulga:' + (doc.no || slug);
    }
    return String(doc.no || '');
  }

  function badgeInfo(doc) {
    if (!doc) return { text: '', cls: '' };
    if (doc.type === 'CB_KARARNAME') return { text: 'CBK ' + (doc.no || ''), cls: 'badge-cbk' };
    if (doc.type === 'KHK') return { text: 'KHK ' + (doc.no || ''), cls: 'badge-khk' };
    if (doc.mulga || doc.type === 'MULGA') {
      const ab = NO_TO_AB[doc.no];
      return { text: ab || (doc.no ? 'MÜLGA ' + doc.no : 'MÜLGA'), cls: 'badge-mulga' };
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
      // Mülga kanunlar ve arşivler artık otomatik indirilmez; yalnızca kullanıcı yıldızladıysa pakette tutulur
      return favSet.has('mulga:' + no) || favSet.has(d.k);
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
    _invalidateDocsCache();
    return ALL_META;
  }

  function allDocuments() {
    if (_docsCache) return _docsCache;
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
    _docsBySlugCache = bySlug;
    _docsCache = [...bySlug.values()].sort((a, b) => (parseInt(a.no, 10) || 1e9) - (parseInt(b.no, 10) || 1e9) || norm(a.title).localeCompare(norm(b.title)));
    return _docsCache;
  }

  function allDocsBySlug() {
    if (!_docsBySlugCache) allDocuments();
    return _docsBySlugCache;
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
    if (s.startsWith('mulga:')) return pickDoc(s.slice(6), docs, 'MULGA') || docs.find((d) => d.k === s.slice(6)) || null;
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

  const _CETVEL_LIST_TERMS = new Set([
    'cetvel', 'cetveller', 'tarife', 'tarifeler', 'liste', 'listeler',
    'tablo', 'tablolar', 'cizelge', 'cizelgeler',
  ]);
  const isCetvelListQuery = (s) => _CETVEL_LIST_TERMS.has(trDusur(s).trim());

  function parseQueryJump(rawInput) {
    const s = rawInput.trim();
    if (!s) return null;
    const parts = s.split(/\s+/);
    const p0 = trDusur(parts[0]);
    if (p0 === 'parasal' || p0 === 'ydo') {
      if (parts.length === 1) return { type: 'parasal', sub: p0 === 'ydo' ? 'ydo' : '' };
      const subTok = trDusur(parts[1]);
      if (subTok === 'ydo' || subTok === 'hesap') return { type: 'parasal', sub: subTok };
      const target = resolveLawToken(parts.slice(1).join(' '), allDocuments());
      return { type: 'parasal', sub: target ? target.no : subTok, law: target || null };
    }
    if (curLaw && (curView === 'a' || curView === 'l')) {
      if (isCetvelListQuery(s) && curLaw.cetvelOgeleri && curLaw.cetvelOgeleri.length) {
        return { type: 'cetvel-list', law: curLaw };
      }
      const noPrefix = s.replace(/^madde\s+/i, '');
      const fm = noPrefix.match(/^(.+?)\/(\d+)$/);
      if (fm) {
        const kRaw = anahtar(fm[1]);
        const k = kanunAnahtarCoz(curLaw, kRaw || fm[1]);
        if (k && curLaw.idx[k] != null) return { type: 'art', f: curLaw.f, k, fk: parseInt(fm[2], 10) };
      }
      const kRaw = anahtar(noPrefix);
      const k = kanunAnahtarCoz(curLaw, kRaw || noPrefix);
      if (k && curLaw.idx[k] != null) return { type: 'art', f: curLaw.f, k, fk: null };
    }
    const docs = allDocuments();
    // "cbk 4 12" -> CBK No. 4 Madde 12
    if (parts.length >= 2 && /^(cbk|khk)$/i.test(parts[0]) && /^\d+$/.test(parts[1])) {
      const target = pickDoc(parts[1], docs, parts[0].toLowerCase() === 'cbk' ? 'CB_KARARNAME' : 'KHK');
      if (target) {
        if (parts.length === 2) return { type: 'law', law: target };
        const rest = parts.slice(2).join(' ').replace(/^madde\s+/i, '');
        if (isCetvelListQuery(rest)) return { type: 'law-cetvel', law: target };
        const fm = rest.match(/^(.+?)\/(\d+)$/);
        if (fm && anahtar(fm[1])) return { type: 'art', f: target.k, law: target, k: anahtar(fm[1]), fk: parseInt(fm[2], 10) };
        if (anahtar(rest)) return { type: 'art', f: target.k, law: target, k: anahtar(rest), fk: null };
        return { type: 'law-search', law: target, q: rest };
      }
    }
    const targetLaw = resolveLawToken(parts[0], docs);
    if (targetLaw) {
      if (parts.length === 1) return { type: 'law', law: targetLaw };
      const rest = parts.slice(1).join(' ').replace(/^madde\s+/i, '');
      if (isCetvelListQuery(rest)) return { type: 'law-cetvel', law: targetLaw };
      const fm = rest.match(/^(.+?)\/(\d+)$/);
      if (fm && anahtar(fm[1])) return { type: 'art', f: targetLaw.k, law: targetLaw, k: anahtar(fm[1]), fk: parseInt(fm[2], 10) };
      if (anahtar(rest)) return { type: 'art', f: targetLaw.k, law: targetLaw, k: anahtar(rest), fk: null };
      return { type: 'law-search', law: targetLaw, q: rest };
    }
    return null;
  }

  // ---- Katalog, Varsayılan Paket & İsteğe Bağlı (On-Demand) İndirme ----
  async function fetchCatalog(silent = false) {
    if (!navigator.onLine) return null;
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
        _invalidateDocsCache();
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

  function _slugHasUserData(slug) {
    const pfx = slug + '|';
    for (const k of Object.keys(hl)) { if (k.startsWith(pfx) && Array.isArray(hl[k]) && hl[k].length) return true; }
    for (const k of Object.keys(notes)) { if (k.startsWith(pfx) && Array.isArray(notes[k]) && notes[k].length) return true; }
    for (const [k, lst] of Object.entries(links)) {
      if (!Array.isArray(lst) || !lst.length) continue;
      if (k.startsWith(pfx)) return true;
      if (lst.some((r) => r && r.hl === slug)) return true;
    }
    return false;
  }

  async function cleanupAutoMulgaOnce() {
    if (localStorage.getItem('coreInitV4') === '1') return 0;
    const favSet = new Set(getFavs());
    let removed = 0;
    for (const m of ALL_META) {
      if (!m || !m.k || m.k.startsWith('yerel-')) continue;
      if (!(m.mulga || m.type === 'MULGA' || MU_SLUG.test(m.k))) continue;
      if (favSet.has(favIdOf(m)) || favSet.has(m.k) || _slugHasUserData(m.k)) continue;
      try {
        await deleteDoc(m.k);
        PARSED_CACHE.delete(m.k);
        removed++;
      } catch { /* ignore */ }
    }
    if (removed) await refreshMeta();
    return removed;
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
    if (!navigator.onLine) return;
    if (bgSyncState && bgSyncState.running) return;
    await refreshMeta();
    const alreadyInit = localStorage.getItem('coreInitV4') === '1';
    if (!alreadyInit) {
      await cleanupAutoMulgaOnce();
    }
    if (alreadyInit && ALL_META.length >= 15) {
      if (!histSyncedThisSession && Object.keys(histSha).length < 20) {
        histSyncedThisSession = true;
        syncHistories(null).catch(() => {});
      }
      if (!gerekceSyncedThisSession && Object.keys(gerekceSha).length < 15) {
        gerekceSyncedThisSession = true;
        syncGerekceler(ALL_META.filter((m) => !m.mulga).map((m) => m.k)).catch(() => {});
      }
      return;
    }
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
    if (res.err === 0) localStorage.setItem('coreInitV4', '1');
    if (res.ok > 0) {
      toast(`Varsayılan paket hazır (${res.ok} belge)`);
      if (curView === 'h' && !($('#fq') && $('#fq').value.trim())) renderHome();
    }
    if (!histSyncedThisSession && navigator.onLine && Object.keys(histSha).length < 20) {
      histSyncedThisSession = true;
      syncHistories(null).catch(() => {});
    }
    if (!gerekceSyncedThisSession && navigator.onLine && Object.keys(gerekceSha).length < 15) {
      gerekceSyncedThisSession = true;
      syncGerekceler(bundle.map((d) => d.k)).catch(() => {});
    }
  }

  async function loadLaw(slug, autoDownload = true) {
    if (PARSED_CACHE.has(slug)) return PARSED_CACHE.get(slug);
    let rec = await getF(slug);
    if (!rec && autoDownload) {
      if (!navigator.onLine) {
        toast('Çevrimdışı: Bu belge cihazda indirili değil');
        return null;
      }
      if (!catalog.length) await fetchCatalog(true);
      const catItem = catalog.find((x) => x.k === slug);
      try {
        toast('İndiriliyor…');
        const md = await downloadLawBySlug(slug, catItem);
        rec = { k: slug, md };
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
    return { segs, q: params.get('q') || '', fk: params.get('f') ? parseInt(params.get('f'), 10) : null, tab: params.get('tab') || '' };
  }

  function handleTableFilter(inp) {
    const wrap = inp && inp.closest('.ct-wrap');
    if (!wrap) return;
    const q = trDusur(inp.value.trim());
    const dataRows = wrap.querySelectorAll('tr.ct-data-row');
    const secRows = wrap.querySelectorAll('tr.ct-sec-row');
    const secVisible = new Set();
    let shown = 0;
    dataRows.forEach((tr) => {
      const match = !q || trDusur(tr.textContent).includes(q);
      tr.hidden = !match;
      if (match) {
        shown++;
        if (tr.dataset.secGrp) secVisible.add(tr.dataset.secGrp);
      }
    });
    secRows.forEach((sr) => {
      const secMatch = Boolean(q && trDusur(sr.textContent).includes(q));
      const show = !q || secVisible.has(sr.dataset.sec) || secMatch;
      sr.hidden = !show;
      if (secMatch) {
        wrap.querySelectorAll(`tr.ct-data-row[data-sec-grp="${sr.dataset.sec}"]`).forEach((dr) => {
          if (dr.hidden) { dr.hidden = false; shown++; }
        });
      }
    });
    const cnt = wrap.querySelector('.ct-count');
    if (cnt) {
      const total = cnt.dataset.total || String(dataRows.length);
      cnt.textContent = q ? `${shown} / ${total} satır` : `${total} satır`;
    }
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
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  };

  // ---- PWA Kurulum Yönetimi ----
  let deferredInstallPrompt = window.__pwaPrompt || null;
  const isStandalone = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  const isIOS = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  async function triggerPwaInstall() {
    if (!deferredInstallPrompt) {
      openPwaGuideSheet();
      return;
    }
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    window.__pwaPrompt = null;
    updatePwaUi();
    try {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        toast('Mevzuat ana ekrana ekleniyor…');
      }
    } catch {
      openPwaGuideSheet();
    }
    updatePwaUi();
  }

  function openPwaGuideSheet() {
    openSheet({
      title: 'Uygulama Olarak Yükle',
      subtitle: 'Tam ekran ve çevrimdışı kullanım',
      bodyHtml: `
        <div class="pwa-guide-head">Android (Chrome / Edge)</div>
        <ol class="pwa-steps">
          <li>Sağ üstteki <strong>⋮ Menü</strong> simgesine dokunun.</li>
          <li><strong>Uygulamayı yükle</strong> veya <strong>Ana ekrana ekle</strong> seçeneğine dokunun.</li>
          <li>Chrome’da “Yükle” pasif görünüyorsa siteyi bir kez yenileyip Ayarlar → <strong>Önbelleği Temizle &amp; Uygulamayı Yenile</strong> düğmesine basın; ardından yeniden deneyin.</li>
          <li>Telefonda <strong>AdGuard</strong> veya benzeri bir içerik engelleyici açıksa <em>Rahatsız Edici Öğeler / Mobil Uygulama Banner’ları</em> filtresi <code>&lt;link rel="manifest"&gt;</code> etiketini kaldırarak PWA kurulumunu engelleyebilir. Kurulum sırasında bu site için engelleyiciyi duraklatın (veya izin listesine ekleyin); kurulumdan sonra tekrar açabilirsiniz.</li>
        </ol>
        <div class="pwa-guide-head">Samsung Internet</div>
        <ol class="pwa-steps">
          <li>Adres çubuğundaki <strong>+ (Yükle)</strong> simgesine veya sağ alttaki <strong>≡ Menü → Sayfayı şuraya ekle → Ana ekran / Uygulamalar ekranı</strong> seçeneğine dokunun.</li>
          <li>Android 14+ cihazlarda Samsung’un oluşturduğu WebAPK için <em>Play Protect</em> uyarısı çıkarsa <strong>Diğer ayrıntılar → Yine de yükle</strong> ile devam edebilir veya Chrome üzerinden kurabilirsiniz.</li>
        </ol>
        <div class="pwa-guide-head">iPhone / iPad (Safari)</div>
        <ol class="pwa-steps">
          <li>Alttaki <strong>Paylaş</strong> simgesine (yukarı oklu kare) dokunun.</li>
          <li>Listeyi aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine dokunun.</li>
          <li>Sağ üstteki <strong>Ekle</strong> düğmesine basın.</li>
        </ol>
        <div class="pwa-guide-head">Masaüstü (Chrome / Edge)</div>
        <ol class="pwa-steps">
          <li>Adres çubuğunun sağındaki <strong>Yükle</strong> simgesine veya <strong>⋮ Menü → Mevzuat uygulamasını yükle</strong> seçeneğine tıklayın.</li>
        </ol>`,
      footHtml: `<button class="btn btn-primary" id="pwa-guide-ok" style="flex:1">Tamam</button>`,
      onMount: (root) => {
        const ok = $('#pwa-guide-ok', root);
        if (ok) ok.onclick = closeSheet;
      },
    });
  }

  function updatePwaUi() {
    const standalone = isStandalone();
    const banner = $('#pwa-install-banner');
    if (banner) {
      let dismissed = false;
      try { dismissed = localStorage.getItem('pwaDismissed') === '1'; } catch {}
      const show = !standalone && !dismissed && (Boolean(deferredInstallPrompt) || isIOS());
      banner.hidden = !show;
      if (show) {
        const sub = deferredInstallPrompt
          ? 'Çevrimdışı ve tam ekran uygulama olarak kurun.'
          : 'Safari’den Paylaş → Ana Ekrana Ekle ile ekleyin.';
        const cta = deferredInstallPrompt ? 'Yükle' : 'Nasıl?';
        banner.innerHTML = `
          <div class="pwa-banner-icon">${IC.install}</div>
          <div class="pwa-banner-body"><strong>Uygulama Olarak Yükle</strong>${sub}</div>
          <div class="pwa-banner-actions">
            <button class="btn btn-primary btn-sm" id="pwa-banner-go">${cta}</button>
            <button class="icon-btn" id="pwa-banner-x" aria-label="Kapat" style="width:32px;height:32px">${IC.close}</button>
          </div>`;
        $('#pwa-banner-go', banner).onclick = () => (deferredInstallPrompt ? triggerPwaInstall() : openPwaGuideSheet());
        $('#pwa-banner-x', banner).onclick = () => {
          try { localStorage.setItem('pwaDismissed', '1'); } catch {}
          banner.hidden = true;
        };
      }
    }

    const diag = $('#pwa-diag-slot');
    if (diag) {
      const isSecure = window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      const hasManifest = Boolean(document.querySelector('link[rel="manifest"]'));
      const hasSwCtrl = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);
      const pill = (ok, txt) => `<span class="pwa-diag-item ${ok ? 'is-ok' : 'is-warn'}">${ok ? '✓' : '•'} ${esc(txt)}</span>`;
      diag.innerHTML = [
        pill(isSecure, isSecure ? 'HTTPS hazır' : 'HTTPS gerekli'),
        `<span class="pwa-diag-item ${hasManifest ? 'is-ok' : 'is-warn'}" id="pwa-diag-manifest">${hasManifest ? '✓ Manifest bağlı' : '• Manifest etiketi eksik'}</span>`,
        `<span class="pwa-diag-item ${hasSwCtrl ? 'is-ok' : 'is-warn'}" id="pwa-diag-sw">${hasSwCtrl ? '✓ SW aktif' : '• SW bekleniyor'}</span>`,
        pill(standalone || Boolean(deferredInstallPrompt), standalone ? 'Kurulu' : (deferredInstallPrompt ? 'Kuruluma hazır' : 'Menüden kurulabilir')),
        `<span class="pwa-diag-item">${APP_V}</span>`,
      ].join('');
      const alertBox = $('#pwa-diag-alert');
      if (alertBox) { alertBox.hidden = true; alertBox.innerHTML = ''; }
      if (!navigator.onLine) {
        const mEl = $('#pwa-diag-manifest');
        if (mEl) {
          mEl.className = 'pwa-diag-item is-ok';
          mEl.textContent = '✓ Çevrimdışı hazır';
        }
      } else fetch('manifest.webmanifest', { cache: 'no-store' }).then(async (res) => {
        const mEl = $('#pwa-diag-manifest');
        const aEl = $('#pwa-diag-alert');
        if (!mEl) return;
        if (!res.ok) {
          mEl.className = 'pwa-diag-item is-warn';
          mEl.textContent = `• Manifest alınamadı (HTTP ${res.status})`;
          if (aEl) {
            aEl.innerHTML = `<strong>Manifest dosyasına erişilemedi (HTTP ${esc(String(res.status))}).</strong> Bağlantıyı kontrol edip sayfayı yenileyin.`;
            aEl.hidden = false;
          }
          return;
        }
        let j = null;
        try { j = await res.json(); } catch {}
        const valid = Boolean(j && (j.name || j.short_name) && Array.isArray(j.icons) && j.icons.length);
        if (!valid) {
          mEl.className = 'pwa-diag-item is-warn';
          mEl.textContent = '• Manifest geçersiz';
          if (aEl) {
            aEl.innerHTML = `<strong>Manifest dosyası geçerli JSON biçiminde değil.</strong> Önbelleği temizleyip sayfayı yenileyin.`;
            aEl.hidden = false;
          }
        } else if (hasManifest) {
          mEl.className = 'pwa-diag-item is-ok';
          mEl.textContent = '✓ Manifest hazır';
          if (aEl) { aEl.hidden = true; aEl.innerHTML = ''; }
        } else {
          mEl.className = 'pwa-diag-item is-warn';
          mEl.textContent = '• Manifest etiketi engellendi';
          if (aEl) {
            aEl.innerHTML = `<strong>Manifest dosyası sunucuda mevcut, ancak sayfa etiketinden silinmiş.</strong> Telefonda <strong>AdGuard</strong> veya benzeri bir reklam engelleyici kullanıyorsanız <em>Rahatsız Edici Öğeler / Mobil Uygulama Banner’ları</em> filtresi <code>&lt;link rel="manifest"&gt;</code> etiketini kaldırarak PWA kurulumunu engeller. Kurulum sırasında bu site için engelleyiciyi duraklatın (veya izin listesine ekleyin), sayfayı yenileyip kurun; kurulumdan sonra tekrar açabilirsiniz.`;
            aEl.hidden = false;
          }
        }
      }).catch(() => {
        const mEl = $('#pwa-diag-manifest');
        const aEl = $('#pwa-diag-alert');
        if (!mEl) return;
        mEl.className = 'pwa-diag-item is-warn';
        mEl.textContent = '• Manifest alınamadı (ağ hatası)';
        if (aEl) {
          aEl.innerHTML = `<strong>Manifest dosyası alınamadı (ağ hatası).</strong> İnternet bağlantınızı kontrol edip sayfayı yenileyin.`;
          aEl.hidden = false;
        }
      });
      if (!hasSwCtrl && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => {
          const el = $('#pwa-diag-sw');
          if (!el || !reg) return;
          if (reg.active) {
            el.className = 'pwa-diag-item is-ok';
            el.textContent = '✓ SW kayıtlı (yenileyince devralır)';
          }
        }).catch(() => {});
      }
    }

    const slot = $('#pwa-settings-slot');
    if (slot) {
      if (standalone) {
        slot.innerHTML = `<div class="pwa-status-ok">✓ Uygulama olarak kurulu (tam ekran)</div>`;
      } else if (deferredInstallPrompt) {
        slot.innerHTML = `
          <button class="btn btn-primary" id="pwa-set-install" style="width:100%">Uygulamayı Yükle</button>
          <button class="btn btn-ghost btn-sm" id="pwa-set-guide" style="width:100%;margin-top:6px">Elle kurulum adımlarını göster</button>`;
        $('#pwa-set-install', slot).onclick = triggerPwaInstall;
        $('#pwa-set-guide', slot).onclick = openPwaGuideSheet;
      } else {
        slot.innerHTML = `<button class="btn btn-primary" id="pwa-set-guide" style="width:100%">Ana Ekrana Ekleme Rehberi</button>`;
        $('#pwa-set-guide', slot).onclick = openPwaGuideSheet;
      }
    }
  }

  window.__onPwaPrompt = () => {
    deferredInstallPrompt = window.__pwaPrompt || null;
    updatePwaUi();
  };

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    window.__pwaPrompt = null;
    try { localStorage.removeItem('pwaDismissed'); } catch {}
    toast('Mevzuat uygulama olarak yüklendi');
    updatePwaUi();
  });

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

  function _turEtiketi(r) {
    if (r.kaynak === 'oto') return { text: '~Tahmini İPC', cls: 'is-oto' };
    if (r.tur === 'ydo') return { text: 'YDO', cls: 'is-ydo' };
    if (r.tur === 'sabit') return { text: 'Sabit', cls: 'is-sabit' };
    if (r.tur === 'karar') return { text: 'CB Kararı', cls: 'is-karar' };
    if (r.tur === 'teblig') return { text: 'Tebliğ', cls: 'is-teblig' };
    return { text: 'Bilgi', cls: '' };
  }

  function buildParasalCard(law, a, pInfo, merged, hedefYil, compact = false) {
    if (!PR || !pInfo || !pInfo.kayitlar || !pInfo.kayitlar.length) return '';
    const { ydo, kayitlar } = merged;
    const yillar = PR.mevcutYillar(ydo).slice(-4);
    const hasYdoItem = pInfo.kayitlar.some((r) => r.tur === 'ydo' || r.tur === 'bilgi');
    const title = pInfo.isOto ? '₺ Tahmini Parasal Değerler' : '₺ Güncel Parasal Değerler';

    const yearBarHtml = hasYdoItem ? `<div class="parasal-year-bar">${
      yillar.map((y) => `<button type="button" class="py-btn${y === hedefYil ? ' is-on' : ''}" data-pyil="${y}">${y}</button>`).join('')
    }</div>` : '';

    const itemsHtml = pInfo.kayitlar.map((r) => {
      const tb = _turEtiketi(r);
      const calc = PR.parasalHesapla(r, hedefYil, ydo);
      const nextYil = hedefYil + 1;
      const oranStr = ydo[hedefYil];
      const nextCalc = (r.tur === 'ydo' && oranStr != null) ? PR.parasalHesapla(r, nextYil, ydo) : null;
      const warnDate = PR.parasalDegisimUyarisi(a, r);

      if (r.tur === 'bilgi') {
        const siblings = kayitlar.filter((x) => x.kanun === String(law.no) && x.madde !== r.madde && x.tur === 'ydo');
        const sibHtml = siblings.length ? `<div class="parasal-summary-list">${
          siblings.map((s) => {
            const sc = PR.parasalHesapla(s, hedefYil, ydo);
            if (compact) {
              return `<div class="parasal-summary-row" data-peek-self="${esc(s.madde)}">
                <span><b>${esc(etiket(s.madde))}</b> · ${esc(s.etiket)}</span>
                <span style="font-weight:700;color:var(--g);white-space:nowrap">${esc(PR.tlBicim(sc.val))}</span>
              </div>`;
            }
            return `<a class="parasal-summary-row" href="${L(law.f, s.madde)}">
              <span><b>${esc(etiket(s.madde))}</b> · ${esc(s.etiket)}</span>
              <span style="font-weight:700;color:var(--g);white-space:nowrap">${esc(PR.tlBicim(sc.val))}</span>
            </a>`;
          }).join('')
        }</div>` : '';
        return `<div class="parasal-item">
          <div class="parasal-item-top">
            <span class="parasal-item-title">${esc(r.etiket)}</span>
            <span class="parasal-type-badge">${esc(hedefYil)} Özeti</span>
          </div>
          <div class="parasal-meta">${esc(r.dayanak)}${r.esas_tarih ? ` · <b>Esas tarih:</b> ${esc(r.esas_tarih)}` : ''}</div>
          ${r.not ? `<div class="parasal-meta">${esc(r.not)}</div>` : ''}
          ${sibHtml}
        </div>`;
      }

      const mainTxt = calc.val != null
        ? `${r.tur === 'ydo' ? `${hedefYil}: ` : ''}${PR.tlBicim(calc.val)}`
        : (calc.durum === 'gecmis_yok' ? `${hedefYil}: Baz yılı (${r.baz_yil}) öncesi` : 'Metin/Tebliğ esaslı');
      const nextHtml = (nextCalc && nextCalc.val != null)
        ? `<span class="parasal-amt-next">${nextYil} (YDO %${PR.fmtOran(oranStr)}): ${esc(PR.tlBicim(nextCalc.val))}</span>`
        : '';

      return `<div class="parasal-item">
        <div class="parasal-item-top">
          <span class="parasal-item-title">${esc(r.etiket)}</span>
          <span class="parasal-type-badge ${tb.cls}">${esc(tb.text)}</span>
        </div>
        <div class="parasal-amounts">
          <span class="parasal-amt-main${calc.val == null || r.tur !== 'ydo' ? ' is-muted' : ''}">${esc(mainTxt)}</span>
          ${nextHtml}
        </div>
        <div class="parasal-meta">${esc(r.dayanak)}${r.esas_tarih ? ` · <b>Esas tarih:</b> ${esc(r.esas_tarih)}` : ''}</div>
        ${r.not ? `<div class="parasal-meta">${esc(r.not)}</div>` : ''}
        ${warnDate ? `<div class="parasal-warn">⚠ Bu maddede ${esc(warnDate)} tarihli değişiklik var; güncel metni kontrol ediniz.</div>` : ''}
      </div>`;
    }).join('');

    const footerNote = pInfo.isOto
      ? `<div class="parasal-meta" style="margin-top:8px">5326 m.17/7 ve değişiklik tarihine göre otomatik tahmin edilmiştir; resmî tebliğ ile teyit ediniz.</div>`
      : '';

    return `
      <section class="sub-card parasal-card" id="${compact ? 'parasal-peek-section' : 'parasal-section'}">
        <div class="sub-card-hd">
          <div class="parasal-head-left">
            <span>${title}</span>
            ${yearBarHtml}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" data-open-parasal="${esc(law.no)}">Tüm Tablo →</button>
        </div>
        ${itemsHtml}
        ${footerNote}
      </section>`;
  }

  // ---- Madde / Dış Kanun Önizleme (Peek Sheet) ----
  async function openArticlePeek(targetLawNoOrSlug, targetKey, isSlug = false, targetFk = null) {
    openSheet({
      title: isSlug ? etiket(targetKey) : `${NO_TO_AB[targetLawNoOrSlug] || targetLawNoOrSlug} · ${etiket(targetKey)}`,
      subtitle: 'Yükleniyor…',
      bodyHtml: '<p style="color:var(--mut)">İçerik hazırlanıyor…</p>',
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
    const resolvedKey = kanunAnahtarCoz(law, targetKey) || targetKey;
    const idx = law.idx[resolvedKey];
    if (idx == null) {
      openSheet({
        title: trTitle(law.t),
        subtitle: `${etiket(targetKey, law)} bulunamadı`,
        bodyHtml: '<p style="color:var(--mut)">Bu madde veya cetvel metinde yer almıyor (mülga veya farklı numaralandırılmış olabilir).</p>',
        footHtml: `<button class="btn btn-primary" id="sh-go-law">Metni Aç</button>`,
        onMount: (_, foot) => { $('#sh-go-law', foot).onclick = () => { closeSheet(); location.hash = L(law.f); }; },
      });
      return;
    }
    const a = law.arts[idx];
    const hasLocal = (k) => law.idx[k] != null;
    const c = cfg();
    const kwOn = c.kwOn;
    const merged = PR ? PR.getMergedData() : null;
    const hedefYil = PR ? PR.aktifYil(c.parasalYil) : new Date().getFullYear();
    const parasalOn = Boolean(PR && c.parasalOn && !law.mulga && !a.cetvel);
    const pInfo = parasalOn ? PR.maddeParasalKayitlari(law, a, fikraHaritasi, merged) : { kayitlar: [], isOto: false };
    const pSpans = (parasalOn && pInfo.kayitlar.length) ? PR.paraParasalSpanlari(a, pInfo.kayitlar, hedefYil, merged.ydo) : {};
    const parasalHtml = parasalOn ? buildParasalCard(law, a, pInfo, merged, hedefYil, true) : '';
    const fMap = targetFk != null ? fikraHaritasi(a.paras) : null;
    const innerBodyHtml = a.tabloBloklar
      ? renderBlocks(a.tabloBloklar, {
          selfNo: law.no, selfKey: a.k, hasLocal, cetvelHarita: law.cetvelHarita,
          law, art: a, kwOn, fnMap: law.fn, parasalSpansMap: pSpans,
          fMap, fk: targetFk, focusActive: targetFk != null,
        })
      : a.paras.map((p, pi) => {
          let h = renderPara(p, {
            selfNo: law.no, selfKey: a.k, hasLocal, cetvelHarita: law.cetvelHarita,
            law, art: a, paraIdx: pi, kwOn, fnMap: law.fn, parasalSpans: pSpans[pi] || null,
          });
          if (targetFk != null && fMap) {
            const isHit = fMap[pi] && fMap[pi][0] === targetFk;
            h = h.replace('<p class="', `<p class="${isHit ? 'is-focused ' : 'is-dimmed '}`);
          }
          return h;
        }).join('');

    const bodyHtml = `
      ${a.sec.length ? `<div class="art-crumb">${esc(a.sec.join(' › '))}</div>` : ''}
      <div class="art-body${a.tabloBloklar ? ' has-table' : ''}" style="font-size:calc(var(--read-size) - 1px)">
        ${innerBodyHtml}
      </div>
      ${parasalHtml}
      ${a.fns.filter((n) => law.fn[n]).length ? `
        <div class="sub-card" style="margin-top:14px">
          <div class="sub-card-hd">Dipnotlar</div>
          ${a.fns.filter((n) => law.fn[n]).map((n) => `<div class="fn-item" data-f="${n}"><span class="fn-item-num">${toSup(n)}</span><div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>`).join('')}
        </div>` : ''}`;

    const bi = badgeInfo(law);
    openSheet({
      title: `${etiket(a.k, law)}${targetFk ? '/' + targetFk : ''}${a.title ? ' — ' + a.title : ''}`,
      subtitle: `${bi.text ? bi.text + ' · ' : ''}${trTitle(law.t)}`,
      bodyHtml,
      footHtml: `
        <button class="btn" id="sh-peek-cp">${IC.copy} Kopyala</button>
        <button class="btn btn-primary" id="sh-peek-go">${a.cetvel ? 'Cetvele Git →' : 'Maddeye Git →'}</button>`,
      onMount: (body, foot) => {
        if (targetFk != null) {
          const foc = body.querySelector('.is-focused');
          if (foc) setTimeout(() => foc.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
        }
        $('#sh-peek-go', foot).onclick = () => { closeSheet(); location.hash = L(law.f, a.k, '', targetFk); };
        $('#sh-peek-cp', foot).onclick = () => navigator.clipboard.writeText(`${trTitle(law.t)} ${etiket(a.k, law)}\n\n${a.paras.join('\n')}`).then(() => toast('Kopyalandı'));
        body.oninput = (e) => {
          const inp = e.target.closest('.ct-filter-in');
          if (inp) handleTableFilter(inp);
        };
        body.onclick = (e) => {
          const py = e.target.closest('[data-pyil]');
          if (py) {
            localStorage.setItem('parasalYil', py.dataset.pyil);
            openArticlePeek(law.f, a.k, true, targetFk);
            return;
          }
          const op = e.target.closest('[data-open-parasal]');
          if (op) {
            closeSheet();
            location.hash = '#/parasal/' + encodeURIComponent(op.dataset.openParasal);
            return;
          }
          const ps = e.target.closest('[data-peek-self]');
          if (ps) { openArticlePeek(law.f, ps.dataset.peekSelf, true); return; }
          const pm = e.target.closest('[data-parasal]');
          if (pm) {
            const sec = $('#parasal-peek-section', body);
            if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
          const xr = e.target.closest('a.xref');
          if (xr) {
            e.preventDefault();
            if (xr.dataset.sec) openSectionSheet(xr.dataset.law || law.f, xr.dataset.sec, !xr.dataset.law);
            else if (xr.dataset.law) openArticlePeek(xr.dataset.law, xr.dataset.k, false);
            else openArticlePeek(law.f, xr.dataset.k, true);
            return;
          }
          const fnEl = e.target.closest('[data-f]');
          if (fnEl) openFootnoteSheet(law, fnEl.dataset.f);
        };
      },
    });
  }

  // ---- Bölüm / Kısım / Kitap Atıf Çekmecesi ----
  async function openSectionSheet(targetLawNoOrSlug, secSpec, isSlug = false) {
    openSheet({
      title: 'Bölüm Maddeleri',
      subtitle: 'Yükleniyor…',
      bodyHtml: '<p style="color:var(--mut)">Bölüm kapsamı hazırlanıyor…</p>',
    });
    const law = isSlug ? await loadLaw(targetLawNoOrSlug, true) : await loadLawByNo(targetLawNoOrSlug, 'KANUN');
    if (!law) {
      openSheet({
        title: `${targetLawNoOrSlug} sayılı Kanun`,
        subtitle: 'Bu belge depoda bulunamadı veya indirilemedi',
        bodyHtml: '<p style="color:var(--mut)">İnternet bağlantınızı kontrol edin veya Ayarlar’dan kataloğu güncelleyin.</p>',
      });
      return;
    }
    const dugumler = bolumCoz(law, secSpec);
    const bi = badgeInfo(law);
    if (!dugumler.length) {
      openSheet({
        title: 'Bölüm Bulunamadı',
        subtitle: `${bi.text} · ${trTitle(law.t)}`,
        bodyHtml: `<p style="color:var(--mut)">“${esc(bolumEtiketOzet(null, secSpec))}” bu metinde eşleştirilemedi.</p>`,
        footHtml: '<button class="btn btn-primary" id="sh-sec-law">Belgeyi Aç</button>',
        onMount: (_, foot) => { $('#sh-sec-law', foot).onclick = () => { closeSheet(); location.hash = L(law.f); }; },
      });
      return;
    }

    const ozet = bolumEtiketOzet(law, secSpec);
    const allKeys = [];
    for (const d of dugumler) {
      for (const k of d.keys) if (!allKeys.includes(k)) allKeys.push(k);
    }

    openSheet({
      title: dugumler.length === 1 ? trTitle(dugumler[0].etiket) : 'Bölüm Maddeleri',
      subtitle: `${bi.text} · ${ozet}`,
      bodyHtml: `
        <div class="input-box" style="margin-bottom:10px">
          ${IC.search}
          <input id="sec-q" type="search" placeholder="Bölüm içindeki ${allKeys.length} maddede süz…" autocomplete="off">
        </div>
        <div id="sec-list"></div>`,
      footHtml: `<button class="btn" id="sh-sec-law">${bi.text} Tüm Metin →</button>`,
      onMount: (body, foot) => {
        const inp = $('#sec-q', body);
        const list = $('#sec-list', body);
        $('#sh-sec-law', foot).onclick = () => { closeSheet(); location.hash = L(law.f); };

        const draw = () => {
          const q = trDusur(inp.value.trim());
          let h = '';
          let shown = 0;
          for (const d of dugumler) {
            const rows = [];
            for (const k of d.keys) {
              const a = law.arts[law.idx[k]];
              if (!a) continue;
              const lbl = etiket(k, law);
              const snippet = (a.paras[0] || '').slice(0, 110);
              if (q && !trDusur(`${lbl} ${a.title} ${snippet}`).includes(q)) continue;
              shown++;
              rows.push(`<div class="list-item" data-peek-k="${esc(k)}">
                <span class="item-no">${esc(lbl.replace(/^Madde /, 'm.'))}</span>
                <div class="item-body">
                  <div class="item-title">${esc(a.title || snippet.slice(0, 72) || lbl)}</div>
                  ${a.title && snippet ? `<span class="item-sub">${esc(snippet)}${a.paras[0].length > 110 ? '…' : ''}</span>` : ''}
                </div>
                <button class="btn btn-sm" data-go-k="${esc(k)}">Git →</button>
              </div>`);
            }
            if (rows.length) {
              h += `<div class="sec-grp-hd"><span>§ ${esc(trTitle(d.yolTxt))}${d.baslik ? ' — ' + esc(d.baslik) : ''}</span><span class="sec-grp-cnt">${rows.length} md.</span></div>`;
              h += `<div class="card-list" style="margin-bottom:10px">${rows.join('')}</div>`;
            }
          }
          list.innerHTML = shown ? h : '<p style="color:var(--mut)">Süzgece uyan madde bulunamadı.</p>';
        };

        inp.oninput = draw;
        list.onclick = (e) => {
          const gk = e.target.closest('[data-go-k]');
          if (gk) { e.stopPropagation(); closeSheet(); location.hash = L(law.f, gk.dataset.goK); return; }
          const pk = e.target.closest('[data-peek-k]');
          if (pk) openArticlePeek(law.f, pk.dataset.peekK, true);
        };
        draw();
      },
    });
  }

  // ---- Elle Madde Bağlantısı Ekleme Modalı ----
  function openManualLinkSheet(law, a) {
    const bi = badgeInfo(law);
    const docs = allDocuments();
    const favSet = new Set(getFavs());
    const sortedDocs = [...docs].sort((x, y) => {
      const fx = favSet.has(x.no) || favSet.has(`cbk:${x.no}`) ? 1 : 0;
      const fy = favSet.has(y.no) || favSet.has(`cbk:${y.no}`) ? 1 : 0;
      if (fx !== fy) return fy - fx;
      if (Boolean(x.offline) !== Boolean(y.offline)) return x.offline ? -1 : 1;
      return (parseInt(x.no, 10) || 1e9) - (parseInt(y.no, 10) || 1e9);
    });
    const lawOptions = [`<option value="">Bu belge (${esc(bi.text)})</option>`].concat(
      sortedDocs.filter((d) => d.k !== law.f && !d.mulga).slice(0, 120).map((d) => {
        const db = badgeInfo(d).text;
        const tok = d.type === 'CB_KARARNAME' ? `cbk ${d.no}` : (d.type === 'KHK' ? `khk ${d.no}` : (NO_TO_AB[d.no] || d.no));
        return `<option value="${esc(tok)}">${esc(db)} — ${esc(trTitle(d.title).slice(0, 44))}</option>`;
      })
    ).join('');

    const curOut = getOutgoingLinks(law.f, a.k);
    openSheet({
      title: 'Bağlantı Ekle',
      subtitle: `${bi.text} · ${etiket(a.k, law)}`,
      modal: true,
      bodyHtml: `
        <div class="mlink-form">
          <label class="mlink-lbl" for="ml-expr">Hedef madde(ler)</label>
          <input id="ml-expr" class="field" type="text" placeholder="82, 83; cmk 100, 102/2 : açıklama" autocomplete="off">
          <div class="mlink-hint">Aynı kanun: <code>82, 83</code> veya <code>82-85</code> · Başka kanun: <code>cmk 100/2; hmk 200</code> · Açıklama için <code>: not</code></div>

          <div class="mlink-picker">
            <select id="ml-law" class="field mlink-sel" aria-label="Kanun seç">${lawOptions}</select>
            <input id="ml-art" class="field mlink-art" type="text" placeholder="Madde (ör. 100/2)" autocomplete="off">
            <button type="button" class="btn btn-sm" id="ml-append">+ Ekle</button>
          </div>

          <label class="mlink-lbl" for="ml-ac" style="margin-top:10px">Açıklama (isteğe bağlı)</label>
          <input id="ml-ac" class="field" type="text" placeholder="Örn. Nitelikli hal, tutuklama şartı…" autocomplete="off">

          <div id="ml-err" class="mlink-err" hidden></div>

          ${curOut.length ? `
            <div class="sec-label" style="margin-top:14px">Mevcut Bağlantılar (${curOut.length})</div>
            <div class="mlink-existing" id="ml-cur">
              ${curOut.map((r) => `<span class="chip chip-mlink">
                <span>→ ${r.hl !== law.f ? `<b>${esc(r.hBadge || r.hNo)}</b> ` : ''}${esc(etiket(r.hk).replace(/^Madde /, 'm.'))}${r.hf ? '/' + r.hf : ''}${r.ac ? ' · ' + esc(r.ac.slice(0, 24)) : ''}</span>
                <button type="button" class="mlink-x" data-del-cur="${esc(r.id)}" aria-label="Sil">×</button>
              </span>`).join('')}
            </div>` : ''}
        </div>`,
      footHtml: `
        <button class="btn" id="ml-cancel">Vazgeç</button>
        <button class="btn btn-primary" id="ml-save">Bağlantı Ekle</button>`,
      onMount: (body, foot) => {
        const exprEl = $('#ml-expr', body);
        const lawSel = $('#ml-law', body);
        const artEl = $('#ml-art', body);
        const acEl = $('#ml-ac', body);
        const errEl = $('#ml-err', body);
        const saveBtn = $('#ml-save', foot);

        $('#ml-cancel', foot).onclick = closeSheet;
        $('#ml-append', body).onclick = () => {
          const artVal = artEl.value.trim();
          if (!artVal) { artEl.focus(); return; }
          const lawTok = lawSel.value.trim();
          const piece = lawTok ? `${lawTok} ${artVal}` : artVal;
          const prev = exprEl.value.trim();
          exprEl.value = prev ? `${prev}; ${piece}` : piece;
          artEl.value = '';
          artEl.focus();
        };
        artEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); $('#ml-append', body).click(); }
        });

        const curBox = $('#ml-cur', body);
        if (curBox) {
          curBox.onclick = (e) => {
            const dx = e.target.closest('[data-del-cur]');
            if (!dx) return;
            deleteManualLink(dx.dataset.delCur);
            dx.closest('.chip').remove();
            toast('Bağlantı silindi');
            if (curView === 'a' && curLaw && curLaw.f === law.f && curKey === a.k) {
              const { q: hq, fk: hfk } = parseHash();
              renderArticle(curLaw, curKey, hq, hfk);
            }
          };
        }

        const doSave = async () => {
          let raw = exprEl.value.trim();
          if (!raw && artEl.value.trim()) {
            const lawTok = lawSel.value.trim();
            raw = lawTok ? `${lawTok} ${artEl.value.trim()}` : artEl.value.trim();
          }
          if (!raw) {
            errEl.textContent = 'Lütfen en az bir hedef madde girin.';
            errEl.hidden = false;
            exprEl.focus();
            return;
          }
          saveBtn.disabled = true;
          saveBtn.textContent = 'Kontrol ediliyor…';
          errEl.hidden = true;
          const { items, errors } = await parseManualLinkExpr(law, raw, acEl.value.trim());
          saveBtn.disabled = false;
          saveBtn.textContent = 'Bağlantı Ekle';
          if (!items.length) {
            errEl.textContent = errors.join(' · ') || 'Geçerli hedef madde bulunamadı.';
            errEl.hidden = false;
            return;
          }
          const { added, updated } = addManualLinks(law.f, a.k, items);
          closeSheet();
          const msgParts = [];
          if (added) msgParts.push(`${added} bağlantı eklendi`);
          if (updated) msgParts.push(`${updated} açıklama güncellendi`);
          if (!added && !updated) msgParts.push('Bağlantı zaten mevcut');
          if (errors.length) msgParts.push(`(${errors.length} atlandı)`);
          toast(msgParts.join(' · '));
          if (curView === 'a' && curLaw && curLaw.f === law.f && curKey === a.k) {
            const { q: hq, fk: hfk } = parseHash();
            renderArticle(curLaw, curKey, hq, hfk);
          } else {
            route();
          }
        };

        saveBtn.onclick = doSave;
        exprEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); doSave(); }
        });
        acEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); doSave(); }
        });
        setTimeout(() => exprEl.focus(), 40);
      },
    });
  }

  // ---- Hızlı Erişim / Komut Paleti (⚡) ----
  function openQuickJump() {
    const placeholder = curLaw && (curView === 'a' || curView === 'l')
      ? `Madde (17, 17/2, ek1), c1, cetvel, kanun (tck 81)…`
      : `Kanun, CBK, parasal veya madde/cetvel: iyuk 17, 5018 c1…`;
    openSheet({
      title: 'Hızlı Erişim',
      subtitle: curLaw && (curView === 'a' || curView === 'l') ? `Açık: ${badgeInfo(curLaw).text} · ${trTitle(curLaw.t)}` : 'Kanun, CBK, eski kanun, parasal sınır, cetvel veya madde yazın',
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
            html += `<div class="chip-row" style="margin-bottom:10px">
              <a class="chip chip-money" data-go="#/parasal"><b>₺</b> Parasal Sınırlar &amp; YDO</a>
              <a class="chip" data-go="#/parasal/ydo"><b>%</b> YDO Tablosu</a>
              <a class="chip" data-go="#/parasal/hesap"><b>∑</b> YDO Hesaplayıcı</a>
            </div>`;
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
            res.innerHTML = html || '<p style="color:var(--mut)">Örnek: <b>iyuk 17</b>, <b>tck 81/2</b>, <b>5018 c1</b>, <b>cbk 1</b></p>';
            return;
          }

          const jump = parseQueryJump(val);
          if (jump) {
            if (jump.type === 'parasal') {
              const pSub = jump.law ? trTitle(jump.law.title) : (jump.sub === 'ydo' ? 'VUK Mük. m.298 oranları' : jump.sub === 'hesap' ? 'Ardışık YDO hesaplayıcı' : 'Tüm ana kanunlar');
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">₺ Git</span><div class="item-body"><div class="item-title">Parasal Sınırlar &amp; YDO${jump.sub ? ` (${esc(jump.sub.toUpperCase())})` : ''}</div><span class="item-sub">${esc(pSub)}</span></div></a>`;
            } else if (jump.type === 'cetvel-list') {
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">⊞ Cetvel</span><div class="item-body"><div class="item-title">Cetveller (${jump.law.cetvelOgeleri.length})</div><span class="item-sub">${esc(trTitle(jump.law.t))}</span></div></a>`;
            } else if (jump.type === 'law-cetvel') {
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">⊞ Cetvel</span><div class="item-body"><div class="item-title">Cetveller — ${esc(trTitle(jump.law.title))}</div><span class="item-sub">${jump.law.offline ? 'Cetvel dizinini aç' : 'Tıklayınca anlık indirilir ☁'}</span></div></a>`;
            } else if (jump.type === 'art') {
              const tTitle = jump.law ? trTitle(jump.law.title) : trTitle(curLaw.t);
              const fkTxt = jump.fk ? ` · ${jump.fk}. fıkra` : '';
              const lbl = jump.law ? etiket(jump.k) : etiket(jump.k, curLaw);
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">⚡ Git</span><div class="item-body"><div class="item-title">${esc(lbl)}${esc(fkTxt)}</div><span class="item-sub">${esc(tTitle)}</span></div></a>`;
            } else if (jump.type === 'law') {
              const bi = badgeInfo(jump.law);
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">${esc(bi.text)}</span><div class="item-body"><div class="item-title">${esc(trTitle(jump.law.title))}</div><span class="item-sub">${jump.law.offline ? 'Çevrimdışı hazır' : 'Tıklayınca anlık indirilir ☁'}</span></div></a>`;
            } else if (jump.type === 'law-search') {
              html += `<a class="list-item is-active" data-jump="1"><span class="item-no">Ara</span><div class="item-body"><div class="item-title">“${esc(jump.q)}” — ${esc(trTitle(jump.law.title))}</div><span class="item-sub">Belge içinde ara</span></div></a>`;
            }
          }

          if (curLaw && (curView === 'a' || curView === 'l') && val.length >= 2 && (!jump || (jump.type !== 'law' && jump.type !== 'parasal' && jump.type !== 'law-cetvel'))) {
            const nq = norm(val);
            const hits = [];
            for (const a of curLaw.arts) {
              const lbl = etiket(a.k, curLaw);
              if (norm(a.title).includes(nq) || norm(lbl).includes(nq)) hits.push([a, []]);
              else {
                const sn = aramaSonuc(a, val);
                if (sn.length) hits.push([a, sn]);
              }
              if (hits.length >= 12) break;
            }
            if (hits.length) {
              html += `<div class="sec-label">Açık Belgede Eşleşenler</div><div class="card-list">` +
                hits.map(([a, sn]) => {
                  const lbl = etiket(a.k, curLaw);
                  return `<a class="list-item" data-go="${esc(L(curLaw.f, a.k, val))}"><span class="item-no">${esc(lbl)}</span><div class="item-body"><div class="item-title">${esc(a.title || lbl)}</div>${sn[0] ? `<span class="item-sub">${paint(sn[0], val, [], false)}</span>` : ''}</div></a>`;
                }).join('') +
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
            if (jump.type === 'parasal') location.hash = '#/parasal' + (jump.sub ? '/' + encodeURIComponent(jump.sub) : '');
            else if (jump.type === 'cetvel-list') openTocSheet(jump.law, curKey, 'cetvel');
            else if (jump.type === 'law-cetvel') location.hash = L(jump.law.k) + '?tab=cetvel';
            else if (jump.type === 'art') location.hash = L(jump.f, jump.k, '', jump.fk);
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

  // ---- İçindekiler & Cetvel Çekmecesi ----
  function openTocSheet(law, activeKey, initialTab = '') {
    const ctOgeleri = law.cetvelOgeleri || [];
    const hasCetvels = ctOgeleri.length > 0;
    const normalArts = law.arts.filter((a) => !a.cetvel);
    const activeArt = activeKey && law.idx[activeKey] != null ? law.arts[law.idx[activeKey]] : null;
    let tab = (initialTab === 'cetvel' && hasCetvels)
      ? 'cetvel'
      : (initialTab === 'madde' ? 'madde' : (activeArt && activeArt.cetvel && hasCetvels ? 'cetvel' : 'madde'));

    openSheet({
      title: 'İçindekiler',
      subtitle: `${trTitle(law.t)} · ${normalArts.length} madde${hasCetvels ? ` · ${ctOgeleri.length} cetvel` : ''}`,
      bodyHtml: `
        ${hasCetvels ? `
          <div class="tabs" id="toc-tabs">
            <button class="tab-btn${tab === 'madde' ? ' is-on' : ''}" data-tt="madde">Maddeler (${normalArts.length})</button>
            <button class="tab-btn${tab === 'cetvel' ? ' is-on' : ''}" data-tt="cetvel">⊞ Cetveller (${ctOgeleri.length})</button>
          </div>` : ''}
        <div class="input-box" style="margin-bottom:10px">
          ${IC.search}
          <input id="toc-q" type="search" autocomplete="off" placeholder="${tab === 'cetvel' ? 'Cetvel, tarife veya liste süz…' : 'Madde no veya başlık süz…'}">
        </div>
        <div id="toc-list"></div>`,
      onMount: (body) => {
        const inp = $('#toc-q', body);
        const list = $('#toc-list', body);
        const draw = () => {
          const q = trDusur(inp.value.trim());
          let h = '';
          if (tab === 'cetvel') {
            for (const c of ctOgeleri) {
              const hay = trDusur(`${c.label} ${c.title || ''} ${c.mLabel || ''} ${c.key}`);
              if (q && !hay.includes(q)) continue;
              const active = c.key === activeKey;
              h += `<a class="list-item${active ? ' is-active' : ''}" data-k="${esc(c.key)}">
                <span class="item-no">${esc(c.label)}</span>
                <div class="item-body">
                  <div class="item-title">${esc(c.title || (c.inline ? c.mLabel + ' içi tablo' : '—'))}</div>
                  ${c.inline && c.mLabel ? `<span class="item-sub">${esc(c.mLabel)} içinde</span>` : ''}
                </div>
                ${c.inline ? '<span class="item-meta">Madde içi</span>' : '<span class="item-meta">⊞</span>'}
              </a>`;
            }
            list.innerHTML = h || '<p style="color:var(--mut)">Eşleşen cetvel yok.</p>';
          } else {
            let lastSec = '';
            for (const a of normalArts) {
              const lbl = etiket(a.k, law);
              const hay = trDusur(`${lbl} ${a.k} ${a.title} ${a.sec.join(' ')}`);
              if (q && !hay.includes(q)) continue;
              const secStr = a.sec.join(' › ');
              if (!q && secStr && secStr !== lastSec) {
                h += `<div class="toc-group-hd">${esc(secStr)}</div>`;
                lastSec = secStr;
              }
              const active = a.k === activeKey;
              const noteCount = (notes[law.f + '|' + a.k] || []).length;
              const metas = [];
              if (a.tabloBloklar) metas.push('⊞');
              if (noteCount) metas.push(`✎ ${noteCount}`);
              h += `<a class="list-item${active ? ' is-active' : ''}" data-k="${esc(a.k)}">
                <span class="item-no">${esc(lbl)}</span>
                <div class="item-body"><div class="item-title">${esc(a.title || '—')}</div></div>
                ${metas.length ? `<span class="item-meta">${esc(metas.join(' · '))}</span>` : ''}
              </a>`;
            }
            list.innerHTML = h || '<p style="color:var(--mut)">Eşleşen madde yok.</p>';
          }
          if (!q) {
            const act = list.querySelector('.is-active');
            if (act) setTimeout(() => act.scrollIntoView({ block: 'center' }), 30);
          }
        };
        if (hasCetvels) {
          $('#toc-tabs', body).onclick = (e) => {
            const b = e.target.closest('[data-tt]');
            if (!b) return;
            tab = b.dataset.tt;
            body.querySelectorAll('#toc-tabs .tab-btn').forEach((x) => x.classList.toggle('is-on', x === b));
            inp.placeholder = tab === 'cetvel' ? 'Cetvel, tarife veya liste süz…' : 'Madde no veya başlık süz…';
            draw();
          };
        }
        inp.oninput = draw;
        list.onclick = (e) => {
          const it = e.target.closest('[data-k]');
          if (it) { closeSheet(); location.hash = L(law.f, it.dataset.k); }
        };
        draw();
      },
    });
  }

  // ---- Bağlantılar (Atıflar + Elle Bağlantılar + Gelen Atıflar + Geçmiş) ----
  function openConnectionsSheet(law, a, initialTab = 'out') {
    const hasLocal = (k) => law.idx[k] != null;
    const outgoing = maddeAtiflari(a, law.no, hasLocal, law.cetvelHarita, law);
    const extLaws = ilgiliKanunlar(a, law.no);
    const incoming = gelenAtiflar(law, law.no, a.k);
    const docs = allDocuments();
    const bySlug = new Map(docs.map((x) => [x.k, x]));
    let tab = initialTab || 'out';

    const curManOut = () => getOutgoingLinks(law.f, a.k);
    const curManIn = () => getIncomingLinks(law.f, a.k);

    const manTotal = curManOut().length + curManIn().length;
    openSheet({
      title: 'Bağlantılar',
      subtitle: `${badgeInfo(law).text} · ${etiket(a.k, law)}`,
      bodyHtml: `
        <div class="tabs" id="conn-tabs">
          <button class="tab-btn${tab === 'out' ? ' is-on' : ''}" data-tab="out">Atıflar (${outgoing.length + extLaws.length})</button>
          <button class="tab-btn${tab === 'man' ? ' is-on' : ''}" data-tab="man" id="conn-tab-man">Elle (${manTotal})</button>
          <button class="tab-btn${tab === 'in' ? ' is-on' : ''}" data-tab="in" id="conn-tab-in">Gelen (${incoming.length + curManIn().length})</button>
          <button class="tab-btn${tab === 'rec' ? ' is-on' : ''}" data-tab="rec">Geçmiş (${recents.length})</button>
        </div>
        <div id="conn-pane"></div>`,
      footHtml: `<button class="btn btn-primary" id="conn-add-link">+ Bağlantı Ekle</button>`,
      onMount: (body, foot) => {
        const pane = $('#conn-pane', body);
        $('#conn-add-link', foot).onclick = () => openManualLinkSheet(law, a);

        const updateCounts = () => {
          const mo = curManOut().length, mi = curManIn().length;
          const tm = $('#conn-tab-man', body);
          if (tm) tm.textContent = `Elle (${mo + mi})`;
          const ti = $('#conn-tab-in', body);
          if (ti) ti.textContent = `Gelen (${incoming.length + mi})`;
        };

        const draw = () => {
          updateCounts();
          if (tab === 'out') {
            let h = '';
            const secs = outgoing.filter((r) => r.isSec);
            const loc = outgoing.filter((r) => !r.ext && !r.isSec);
            const ext = outgoing.filter((r) => r.ext && !r.isSec);
            if (secs.length) {
              h += '<div class="sec-label">Bölüm / Kısım Atıfları</div><div class="card-list">';
              for (const r of secs) {
                const ab = r.ext ? (NO_TO_AB[r.lawNo] || r.lawNo) : '§';
                const ozet = bolumEtiketOzet(r.ext ? null : law, r.key);
                const found = r.ext ? pickDoc(r.lawNo, docs, 'KANUN') : null;
                h += `<div class="list-item" data-open-sec="${esc(r.key)}"${r.ext ? ` data-law="${esc(r.lawNo)}"` : ''}>
                  <span class="item-no" style="color:var(--sec)">${esc(ab)}</span>
                  <div class="item-body"><div class="item-title">${esc(ozet)}</div><span class="item-sub">${esc(r.ext ? (found ? trTitle(found.title) : r.lawNo + ' sayılı Kanun') : 'Tıkla: bölüm maddeleri')}</span></div>
                  <span class="item-meta">Aç ›</span>
                </div>`;
              }
              h += '</div>';
            }
            if (loc.length) {
              h += '<div class="sec-label">Bu Belgedeki İlgili Madde &amp; Cetveller</div><div class="card-list">';
              for (const r of loc) {
                const ta = law.arts[law.idx[r.key]];
                h += `<div class="list-item" data-peek-self="${esc(r.key)}">
                  <span class="item-no">${esc(etiket(r.key, law))}</span>
                  <div class="item-body"><div class="item-title">${esc((ta && ta.title) || 'Önizle')}</div><span class="item-sub">Tıkla: önizle</span></div>
                  <button class="btn btn-sm" data-go-self="${esc(r.key)}">Git →</button>
                </div>`;
              }
              h += '</div>';
            }
            if (ext.length) {
              h += '<div class="sec-label">Diğer Kanunlara Atıflar</div><div class="card-list">';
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
            const citedExtNos = new Set(outgoing.filter((r) => r.ext).map((x) => x.lawNo));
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
          } else if (tab === 'man') {
            const mo = curManOut();
            const mi = curManIn();
            let h = '';
            if (mo.length) {
              h += `<div class="sec-label">Giden Bağlantılar (${mo.length})</div><div class="card-list">`;
              for (const r of mo) {
                const meta = bySlug.get(r.hl);
                const ab = r.hBadge || (meta ? badgeInfo(meta).text : (r.hNo || 'MD'));
                const fkSuf = r.hf ? `/${r.hf}` : '';
                h += `<div class="list-item" data-peek-link="${esc(r.hl)}" data-k="${esc(r.hk)}"${r.hf ? ` data-fk="${r.hf}"` : ''}>
                  <span class="item-no" style="color:var(--mlink)">→ ${esc(ab)}</span>
                  <div class="item-body">
                    <div class="item-title">${esc(etiket(r.hk))}${esc(fkSuf)}</div>
                    <span class="item-sub">${esc(r.ac || (meta ? trTitle(meta.title) : trTitle(r.hTitle || r.hl)))}</span>
                  </div>
                  <button class="btn btn-sm" data-go-link="${esc(r.hl)}" data-k="${esc(r.hk)}"${r.hf ? ` data-fk="${r.hf}"` : ''}>Git →</button>
                  <button class="btn btn-sm btn-ghost" data-del-link="${esc(r.id)}" style="color:var(--r)" aria-label="Sil">×</button>
                </div>`;
              }
              h += '</div>';
            }
            if (mi.length) {
              h += `<div class="sec-label">Buraya Bağlananlar (${mi.length})</div><div class="card-list">`;
              for (const r of mi) {
                const meta = bySlug.get(r.srcSlug);
                const ab = meta ? badgeInfo(meta).text : r.srcSlug.slice(0, 6).toUpperCase();
                h += `<div class="list-item" data-peek-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">
                  <span class="item-no" style="color:var(--mlink)">← ${esc(ab)}</span>
                  <div class="item-body">
                    <div class="item-title">${esc(etiket(r.srcKey))}</div>
                    <span class="item-sub">${esc(r.ac || (meta ? trTitle(meta.title) : r.srcSlug))}</span>
                  </div>
                  <button class="btn btn-sm" data-go-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">Git →</button>
                  <button class="btn btn-sm btn-ghost" data-del-link="${esc(r.id)}" style="color:var(--r)" aria-label="Sil">×</button>
                </div>`;
              }
              h += '</div>';
            }
            pane.innerHTML = h || '<p style="color:var(--mut)">Bu madde için elle eklenmiş bağlantı yok. Alttaki “+ Bağlantı Ekle” tuşuyla aynı veya farklı kanun maddelerine bağlantı ekleyebilirsiniz.</p>';
          } else if (tab === 'in') {
            const mi = curManIn();
            let h = '';
            if (mi.length) {
              h += `<div class="sec-label">Elle Bağlanan Maddeler (${mi.length})</div><div class="card-list">`;
              for (const r of mi) {
                const meta = bySlug.get(r.srcSlug);
                const ab = meta ? badgeInfo(meta).text : r.srcSlug.slice(0, 6).toUpperCase();
                h += `<div class="list-item" data-peek-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">
                  <span class="item-no" style="color:var(--mlink)">← ${esc(ab)}</span>
                  <div class="item-body"><div class="item-title">${esc(etiket(r.srcKey))}</div><span class="item-sub">${esc(r.ac || (meta ? trTitle(meta.title) : r.srcSlug))}</span></div>
                  <button class="btn btn-sm" data-go-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">Git →</button>
                </div>`;
              }
              h += '</div>';
            }
            if (incoming.length) {
              h += '<div class="sec-label">Metin İçi Atıf Yapan Maddeler</div><div class="card-list">' +
                incoming.map((k) => {
                  const ta = law.arts[law.idx[k]];
                  return `<div class="list-item" data-peek-self="${esc(k)}">
                    <span class="item-no">${esc(etiket(k, law))}</span>
                    <div class="item-body"><div class="item-title">${esc((ta && ta.title) || 'Önizle')}</div><span class="item-sub">${esc(ta && ta.sec.length ? ta.sec[ta.sec.length - 1] : '')}</span></div>
                    <button class="btn btn-sm" data-go-self="${esc(k)}">Git →</button>
                  </div>`;
                }).join('') + '</div>';
            }
            pane.innerHTML = h || '<p style="color:var(--mut)">Başka maddelerden bu bölüme doğrudan atıf bulunamadı.</p>';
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
          const dl = e.target.closest('[data-del-link]');
          if (dl) {
            e.stopPropagation();
            deleteManualLink(dl.dataset.delLink);
            toast('Bağlantı silindi');
            draw();
            if (curView === 'a' && curLaw && curLaw.f === law.f && curKey === a.k) {
              const { q: hq, fk: hfk } = parseHash();
              renderArticle(curLaw, curKey, hq, hfk);
            }
            return;
          }
          const gl = e.target.closest('[data-go-link]');
          if (gl) {
            e.stopPropagation();
            closeSheet();
            location.hash = L(gl.dataset.goLink, gl.dataset.k, '', gl.dataset.fk ? parseInt(gl.dataset.fk, 10) : null);
            return;
          }
          const pl = e.target.closest('[data-peek-link]');
          if (pl) {
            openArticlePeek(pl.dataset.peekLink, pl.dataset.k, true, pl.dataset.fk ? parseInt(pl.dataset.fk, 10) : null);
            return;
          }
          const os = e.target.closest('[data-open-sec]');
          if (os) {
            openSectionSheet(os.dataset.law || law.f, os.dataset.openSec, !os.dataset.law);
            return;
          }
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

  // ---- Tarihçe Çekmecesi (TBMM + AYM + UYAP Mülga) ----
  const TARIHCE_CACHE = new Map();
  const _isoToTr = (iso) => {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
  };

  async function loadLawHistory(law, force = false) {
    const slug = law && law.f;
    if (!slug) return null;
    const idbKey = '__hist__:' + slug;
    if (!force && TARIHCE_CACHE.has(slug)) {
      const cached = TARIHCE_CACHE.get(slug);
      if (!cached || !cached.missing || (Date.now() - (cached.checkedAt || 0) < 6 * 3600 * 1000)) {
        return cached.missing ? null : cached;
      }
    }
    if (!force) {
      try {
        const rec = await getF(idbKey);
        if (rec && rec.md) {
          const parsed = JSON.parse(rec.md);
          if (parsed && !parsed.missing) {
            TARIHCE_CACHE.set(slug, parsed);
            return parsed;
          }
          if (parsed && parsed.missing && (Date.now() - (parsed.checkedAt || 0) < 6 * 3600 * 1000)) {
            TARIHCE_CACHE.set(slug, parsed);
            return null;
          }
        }
      } catch { /* ignore */ }
    }
    if (!navigator.onLine) return null;
    const { repo, br } = cfg();
    const url = `https://raw.githubusercontent.com/${repo}/${br}/kanunlar/${encodeURIComponent(slug)}/tarihce.json`;
    try {
      const res = await fetch(url, force ? { cache: 'no-store' } : undefined);
      if (res.status === 404) {
        const miss = { missing: true, checkedAt: Date.now() };
        TARIHCE_CACHE.set(slug, miss);
        try { await dbTx('f', 'readwrite', (s) => s.put({ k: idbKey, md: JSON.stringify(miss) })); } catch { /* ignore */ }
        return null;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data && typeof data === 'object' && data.maddeler) {
        TARIHCE_CACHE.set(slug, data);
        const idxEntry = histIndex && histIndex.laws && histIndex.laws[slug];
        histSha[slug] = (idxEntry && idxEntry.tarihce_sha256) || data.source_sha256 || String(data.generated_at || Date.now());
        saveHistSha();
        try { await dbTx('f', 'readwrite', (s) => s.put({ k: idbKey, md: JSON.stringify(data) })); } catch { /* ignore */ }
        return data;
      }
      return null;
    } catch {
      // Çevrimdışıysa bellekte/IDB'de varsa onu kullan
      try {
        const rec = await getF(idbKey);
        if (rec && rec.md) {
          const parsed = JSON.parse(rec.md);
          if (parsed && !parsed.missing) return parsed;
        }
      } catch { /* ignore */ }
      return null;
    }
  }

  async function fetchHistoryIndex(silent = true) {
    if (!navigator.onLine) return histIndex;
    const { repo, br } = cfg();
    const url = `https://raw.githubusercontent.com/${repo}/${br}/tarihce-indeks.json`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data && data.laws && typeof data.laws === 'object') {
        histIndex = data;
        setJSON('histIndex', data);
        return data;
      }
    } catch (e) {
      if (!silent) toast('Tarihçe indeksi alınamadı: ' + e.message);
    }
    return histIndex;
  }

  async function syncHistories(targetSlugs = null, onProgress = null) {
    if (!navigator.onLine) return { total: 0, ok: 0, err: 0 };
    const idx = await fetchHistoryIndex(true);
    if (!idx || !idx.laws) return { total: 0, ok: 0, err: 0 };
    const allSlugs = Object.keys(idx.laws);
    const candidates = targetSlugs
      ? allSlugs.filter((s) => targetSlugs.includes(s))
      : allSlugs;
    const todo = [];
    for (const slug of candidates) {
      const info = idx.laws[slug] || {};
      const remoteSha = info.tarihce_sha256 || info.sha256;
      const hasSha = remoteSha && histSha[slug] === remoteSha;
      if (hasSha) {
        try {
          const rec = await getF('__hist__:' + slug);
          if (rec && rec.md) continue;
        } catch { /* indirmeye ekle */ }
      }
      todo.push(slug);
    }
    if (!todo.length) return { total: 0, ok: 0, err: 0 };
    const { repo, br } = cfg();
    let done = 0, err = 0;
    const queue = [...todo];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const slug = queue.shift();
        const url = `https://raw.githubusercontent.com/${repo}/${br}/kanunlar/${encodeURIComponent(slug)}/tarihce.json`;
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          if (data && typeof data === 'object' && data.maddeler) {
            TARIHCE_CACHE.set(slug, data);
            await dbTx('f', 'readwrite', (s) => s.put({ k: '__hist__:' + slug, md: JSON.stringify(data) }));
            const info = idx.laws[slug] || {};
            histSha[slug] = info.tarihce_sha256 || info.sha256 || data.source_sha256 || String(data.generated_at || Date.now());
          } else {
            err++;
          }
        } catch {
          err++;
        }
        done++;
        if (onProgress) onProgress(done, todo.length, err);
      }
    }));
    saveHistSha();
    return { total: todo.length, ok: done - err, err };
  }

  // ---- TBMM Kanun Gerekçeleri (Genel + Madde Gerekçesi + Teselsül + Komisyon Notu) ----
  const GEREKCE_CACHE = new Map();

  function hasGerekceFor(slug) {
    if (!slug) return false;
    if (GEREKCE_CACHE.has(slug)) {
      const c = GEREKCE_CACHE.get(slug);
      return Boolean(c && !c.missing);
    }
    if (gerekceSha && gerekceSha[slug]) return true;
    if (gerekceIndex && gerekceIndex.laws && gerekceIndex.laws[slug]) return true;
    return false;
  }

  async function loadGerekce(slug, force = false) {
    if (!slug) return null;
    const idbKey = '__gerekce__:' + slug;
    if (!force && GEREKCE_CACHE.has(slug)) {
      const cached = GEREKCE_CACHE.get(slug);
      if (!cached || !cached.missing || (Date.now() - (cached.checkedAt || 0) < 6 * 3600 * 1000)) {
        return cached.missing ? null : cached;
      }
    }
    if (!force) {
      try {
        const rec = await getF(idbKey);
        if (rec && rec.md) {
          const parsed = JSON.parse(rec.md);
          if (parsed && !parsed.missing) {
            GEREKCE_CACHE.set(slug, parsed);
            return parsed;
          }
          if (parsed && parsed.missing && (Date.now() - (parsed.checkedAt || 0) < 6 * 3600 * 1000)) {
            GEREKCE_CACHE.set(slug, parsed);
            return null;
          }
        }
      } catch { /* ignore */ }
    }
    if (!navigator.onLine) return null;
    const { repo, br } = cfg();
    const url = `https://raw.githubusercontent.com/${repo}/${br}/kanunlar/${encodeURIComponent(slug)}/gerekce.json`;
    try {
      const res = await fetch(url, force ? { cache: 'no-store' } : undefined);
      if (res.status === 404) {
        const miss = { missing: true, checkedAt: Date.now() };
        GEREKCE_CACHE.set(slug, miss);
        try { await dbTx('f', 'readwrite', (s) => s.put({ k: idbKey, md: JSON.stringify(miss) })); } catch { /* ignore */ }
        return null;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data && typeof data === 'object' && (data.maddeler || data.genel_gerekce)) {
        GEREKCE_CACHE.set(slug, data);
        const idxEntry = gerekceIndex && gerekceIndex.laws && gerekceIndex.laws[slug];
        gerekceSha[slug] = (idxEntry && idxEntry.gerekce_sha256) || String(data.generated_at || Date.now());
        saveGerekceSha();
        try { await dbTx('f', 'readwrite', (s) => s.put({ k: idbKey, md: JSON.stringify(data) })); } catch { /* ignore */ }
        return data;
      }
      return null;
    } catch {
      try {
        const rec = await getF(idbKey);
        if (rec && rec.md) {
          const parsed = JSON.parse(rec.md);
          if (parsed && !parsed.missing) return parsed;
        }
      } catch { /* ignore */ }
      return null;
    }
  }

  async function fetchGerekceIndex(silent = true) {
    if (!navigator.onLine) return gerekceIndex;
    const { repo, br } = cfg();
    const url = `https://raw.githubusercontent.com/${repo}/${br}/gerekce-indeks.json`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data && data.laws && typeof data.laws === 'object') {
        gerekceIndex = data;
        setJSON('gerekceIndex', data);
        return data;
      }
    } catch (e) {
      if (!silent) toast('Gerekçe indeksi alınamadı: ' + e.message);
    }
    return gerekceIndex;
  }

  async function syncGerekceler(targetSlugs = null, onProgress = null) {
    if (!navigator.onLine) return { total: 0, ok: 0, err: 0 };
    const idx = await fetchGerekceIndex(true);
    if (!idx || !idx.laws) return { total: 0, ok: 0, err: 0 };
    const allSlugs = Object.keys(idx.laws);
    const candidates = targetSlugs
      ? allSlugs.filter((s) => targetSlugs.includes(s))
      : allSlugs;
    const todo = [];
    for (const slug of candidates) {
      const info = idx.laws[slug] || {};
      const remoteSha = info.gerekce_sha256;
      const hasSha = remoteSha && gerekceSha[slug] === remoteSha;
      if (hasSha) {
        try {
          const rec = await getF('__gerekce__:' + slug);
          if (rec && rec.md) continue;
        } catch { /* indirmeye ekle */ }
      }
      todo.push(slug);
    }
    if (!todo.length) return { total: 0, ok: 0, err: 0 };
    const { repo, br } = cfg();
    let done = 0, err = 0;
    const queue = [...todo];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const slug = queue.shift();
        const url = `https://raw.githubusercontent.com/${repo}/${br}/kanunlar/${encodeURIComponent(slug)}/gerekce.json`;
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          if (data && typeof data === 'object' && (data.maddeler || data.genel_gerekce)) {
            GEREKCE_CACHE.set(slug, data);
            await dbTx('f', 'readwrite', (s) => s.put({ k: '__gerekce__:' + slug, md: JSON.stringify(data) }));
            const info = idx.laws[slug] || {};
            gerekceSha[slug] = info.gerekce_sha256 || String(data.generated_at || Date.now());
          } else {
            err++;
          }
        } catch {
          err++;
        }
        done++;
        if (onProgress) onProgress(done, todo.length, err);
      }
    }));
    saveGerekceSha();
    return { total: todo.length, ok: done - err, err };
  }

  function _gerekceHighlightHtml(rawText, q) {
    const clean = String(rawText || '');
    if (!q) return { html: esc(clean), hits: 0 };
    const nq = norm(q).trim();
    if (!nq) return { html: esc(clean), hits: 0 };
    const nc = norm(clean);
    let idx = nc.indexOf(nq);
    if (idx < 0) return { html: esc(clean), hits: 0 };
    let out = '';
    let pos = 0;
    let hits = 0;
    while (idx >= 0 && hits < 120) {
      out += esc(clean.slice(pos, idx));
      out += `<mark class="gk-hit">${esc(clean.slice(idx, idx + nq.length))}</mark>`;
      pos = idx + nq.length;
      hits++;
      idx = nc.indexOf(nq, pos);
    }
    out += esc(clean.slice(pos));
    return { html: out, hits };
  }

  function _renderGerekceParas(text, q = '') {
    const raw = String(text || '').trim();
    if (!raw) return { html: '', hits: 0 };
    const paras = raw.split(/\n{2,}|\n/).map((x) => x.trim()).filter(Boolean);
    let totalHits = 0;
    const html = paras.map((p) => {
      const isSub = p.length <= 92 && (
        /^(?:[IVXLC]+[.)]|[A-ZÇĞİÖŞÜ][.)]|\d+[.)])\s+[A-ZÇĞİÖŞÜ]/.test(p)
        || (p === p.toLocaleUpperCase('tr') && p.length >= 4 && !/[.;]$/.test(p))
      );
      const { html: inner, hits } = _gerekceHighlightHtml(p, q);
      totalHits += hits;
      return `<p${isSub ? ' class="is-subhead"' : ''}>${inner}</p>`;
    }).join('');
    return { html, hits: totalHits };
  }

  function openGerekceSheet(law, art = null) {
    let data = GEREKCE_CACHE.get(law.f);
    if (data && data.missing) data = null;
    let loading = !GEREKCE_CACHE.has(law.f) && !law.mulga;
    const getArtRec = (d) => (d && art && d.maddeler ? d.maddeler[art.k] : null);
    let tab = art ? ((getArtRec(data) || loading) ? 'madde' : 'genel') : 'genel';
    let q = '';

    openSheet({
      title: art ? `Gerekçe · ${etiket(art.k, law)}` : 'Genel Gerekçe',
      subtitle: trTitle(law.t),
      bodyHtml: `
        ${art ? `<div class="tabs" id="gk-tabs">
          <button class="tab-btn${tab === 'madde' ? ' is-on' : ''}" data-gktab="madde">Madde Gerekçesi</button>
          <button class="tab-btn${tab === 'genel' ? ' is-on' : ''}" data-gktab="genel">Genel Gerekçe</button>
        </div>` : ''}
        <div id="gk-pane"></div>`,
      onMount: (body) => {
        const pane = $('#gk-pane', body);
        const tabsEl = $('#gk-tabs', body);

        const draw = () => {
          if (tabsEl) {
            tabsEl.querySelectorAll('[data-gktab]').forEach((b) => b.classList.toggle('is-on', b.dataset.gktab === tab));
          }
          if (loading) {
            pane.innerHTML = '<div class="hist-loading">TBMM kanun gerekçesi yükleniyor…</div>';
            return;
          }
          if (!data) {
            pane.innerHTML = `<div class="hist-empty">
              ${navigator.onLine
                ? 'Bu kanun için TBMM gerekçe kaydı henüz bulunamadı.'
                : 'Çevrimdışı mod — bu kanunun TBMM gerekçesi cihazda henüz kayıtlı değil. Çevrimiçi olduğunuzda Ayarlar’dan <strong>Kanun Gerekçelerini Çevrimdışı İndir</strong> ile kaydedebilirsiniz.'}
              <div style="margin-top:8px"><button type="button" class="btn btn-sm" id="gk-refresh">↻ GitHub'dan Kontrol Et</button></div>
            </div>`;
            const rb = $('#gk-refresh', pane);
            if (rb) rb.onclick = async () => {
              if (!navigator.onLine) { toast('Çevrimdışı: İnternet gerekli'); return; }
              loading = true; draw();
              data = await loadGerekce(law.f, true);
              loading = false;
              if (art && !getArtRec(data)) tab = 'genel';
              draw();
            };
            return;
          }

          const ky = data.kaynak || {};
          const ssParts = [];
          if (ky.donem) ssParts.push(`Dönem ${ky.donem}`);
          if (ky.sira_sayisi) ssParts.push(`S. Sayısı ${ky.sira_sayisi}`);
          const artRec = getArtRec(data);
          const tbmmUrl = (tab === 'genel' && ky.genel_url) ? ky.genel_url : (ky.url || ky.teklif_url || '');
          const isTasariShifted = Boolean(tab === 'madde' && artRec && artRec.tasari_madde && String(artRec.tasari_madde) !== String(art.k));

          const metaBarHtml = `<div class="gerekce-meta-bar">
            <span class="gerekce-ss-pill">TBMM${ssParts.length ? ' · ' + esc(ssParts.join(' · ')) : ''}</span>
            ${isTasariShifted ? `<span class="gerekce-teselsul-pill" title="Tasarı/Komisyon madde numarası ile kabul edilen kanun madde numarası arasındaki teselsül eşleşmesi">${String(artRec.tasari_madde).startsWith('Kom.') ? `Komisyon m.${esc(String(artRec.tasari_madde).slice(4))}` : `Tasarı m.${esc(artRec.tasari_madde)}`} → Kanun m.${esc(art.k)}</span>` : ''}
            <span class="gerekce-meta-actions">
              <button type="button" class="btn btn-sm btn-ghost" id="gk-copy">Kopyala</button>
              <button type="button" class="btn btn-sm btn-ghost" id="gk-refresh" title="Yenile">↻</button>
              ${tbmmUrl ? `<a class="gerekce-ext-link" href="${esc(tbmmUrl)}" target="_blank" rel="noopener noreferrer">TBMM ↗</a>` : ''}
            </span>
          </div>`;

          let noticeHtml = '';
          let komHtml = '';
          let activeText = '';
          if (tab === 'madde') {
            if (artRec && artRec.metin) {
              activeText = artRec.metin;
              if (artRec.komisyon_notu) {
                komHtml = `<div class="gerekce-komisyon-box"><div class="gerekce-komisyon-hd">Komisyon Raporu Notu</div><div>${esc(artRec.komisyon_notu)}</div></div>`;
              }
            } else {
              noticeHtml = `<div class="gerekce-notice">Bu madde (${esc(etiket(art.k, law))}) için ilk TBMM Sıra Sayısı gerekçesi bulunamadı. Sonradan eklenen (Ek/Geçici) veya yeniden düzenlenen bir madde olabilir. Aşağıdan <b>Genel Gerekçe</b> sekmesine geçebilirsiniz.</div>`;
              activeText = '';
            }
          } else {
            if (art && !artRec) {
              noticeHtml = `<div class="gerekce-notice">${esc(etiket(art.k, law))} için ayrı madde gerekçesi yer almadığından kanunun <b>Genel Gerekçe</b> metni gösteriliyor.</div>`;
            }
            activeText = data.genel_gerekce || '';
          }

          const showSearch = activeText.length > 400;
          const rendered = _renderGerekceParas(activeText, q);
          const bodyContent = activeText
            ? `<div class="gerekce-body" id="gk-body">${rendered.html}</div>`
            : `<div class="hist-empty">${tab === 'madde' ? 'Madde gerekçesi kaydı yok.' : 'Bu kaynakta Genel Gerekçe metni yer almıyor.'}</div>`;

          pane.innerHTML = metaBarHtml + noticeHtml +
            (showSearch ? `<div class="gerekce-search-row"><input id="gk-search" class="field" type="search" placeholder="Gerekçe içinde ara…" value="${esc(q)}"><span class="gerekce-hit-count" id="gk-hits">${q ? `${rendered.hits} eşleşme` : ''}</span></div>` : '') +
            komHtml + bodyContent;

          const srch = $('#gk-search', pane);
          if (srch) {
            srch.oninput = () => {
              q = srch.value;
              const r = _renderGerekceParas(activeText, q);
              const bEl = $('#gk-body', pane);
              if (bEl) bEl.innerHTML = r.html;
              const hEl = $('#gk-hits', pane);
              if (hEl) hEl.textContent = q.trim() ? `${r.hits} eşleşme` : '';
            };
          }
          const cp = $('#gk-copy', pane);
          if (cp) cp.onclick = () => {
            if (!activeText) { toast('Kopyalanacak metin yok'); return; }
            const head = `${trTitle(law.t)} — ${tab === 'madde' && art ? `${etiket(art.k, law)} Gerekçesi` : 'Genel Gerekçe'}`;
            navigator.clipboard.writeText(`${head}\n\n${activeText}`).then(() => toast('Gerekçe kopyalandı'));
          };
          const rf = $('#gk-refresh', pane);
          if (rf) rf.onclick = async () => {
            if (!navigator.onLine) { toast('Çevrimdışı: İnternet gerekli'); return; }
            loading = true; draw();
            data = await loadGerekce(law.f, true);
            loading = false; draw();
          };
        };

        if (tabsEl) {
          tabsEl.onclick = (e) => {
            const b = e.target.closest('[data-gktab]');
            if (!b) return;
            tab = b.dataset.gktab;
            draw();
          };
        }

        draw();
        if (loading) {
          loadGerekce(law.f, false).then((loaded) => {
            data = loaded;
            loading = false;
            if (art && data && !getArtRec(data)) tab = 'genel';
            draw();
          });
        }
      },
    });
  }

  // ---- Türkçe Mevzuat Fark (Diff) Motoru ----
  const HIST_STOP_WORDS = new Set([
    've', 'veya', 'ile', 'bir', 'bu', 'da', 'de', 'icin', 'gibi', 'olan', 'olarak',
    'gore', 'kadar', 'halinde', 'madde', 'maddenin', 'fikra', 'fikrasinda', 'fikrasinin',
    'kanun', 'kanunun', 'ise', 'daha', 'her', 'su', 'o', 'ki', 'en', 'ya', 'yahut', 'ancak',
  ]);
  const _diffFoldTr = (s) => norm(String(s || ''))
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/['’‘`´]/g, '');

  function _diffNormWord(w) {
    return _diffFoldTr(w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  }

  function _tokenizeWithSep(str) {
    const out = [];
    const rx = /([\p{L}\p{N}]+(?:['’‘-][\p{L}\p{N}]+)*)/gu;
    let last = 0;
    let m;
    while ((m = rx.exec(str))) {
      if (m.index > last) out.push({ raw: str.slice(last, m.index), norm: '', isWord: false });
      out.push({ raw: m[0], norm: _diffNormWord(m[0]), isWord: true });
      last = rx.lastIndex;
    }
    if (last < str.length) out.push({ raw: str.slice(last), norm: '', isWord: false });
    return out;
  }

  function _makeRefCand(text, fikraNo) {
    const tokens = _tokenizeWithSep(text);
    const words = [];
    const contentSet = new Set();
    for (const tok of tokens) {
      if (tok.isWord && tok.norm) {
        words.push(tok.norm);
        if (tok.norm.length >= 3 && !HIST_STOP_WORDS.has(tok.norm)) contentSet.add(tok.norm);
      }
    }
    return { text, tokens, words, contentSet, fikraNo: fikraNo || '' };
  }

  function _buildCurrentRef(paras) {
    const curParas = [];
    for (const raw of (paras || [])) {
      let s = String(raw || '')
        .replace(/\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/gi, ' ')
        .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, '')
        .replace(/\[\d+\]/g, '')
        .replace(/^(?:(?:Ek|Geçici|Mükerrer)\s+)?Madde\s+\d+(?:\/[a-zçğıöşü]+)?\s*[-–—.:]?\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!s) continue;
      const fm = s.match(/^\((\d+)\)/);
      curParas.push(_makeRefCand(s, fm ? fm[1] : ''));
    }
    const curFikraGroups = [];
    for (let i = 0; i < curParas.length; i++) {
      if (curParas[i].fikraNo) {
        let j = i + 1;
        // Tüm bentleri ve fıkra sonu kapanış cümlesini ("gerekir.", "karar verilebilir.") aynı fıkra grubuna dahil et
        while (j < curParas.length && !curParas[j].fikraNo) j++;
        if (j > i + 1) {
          const joined = curParas.slice(i, j).map((x) => x.text).join('\n');
          curFikraGroups.push(_makeRefCand(joined, curParas[i].fikraNo));
        }
      } else if (/^(?:[a-zçğıöşü]\)|\d+[.)-])/.test(curParas[i].text) && i + 1 < curParas.length) {
        const nxt = curParas[i + 1];
        if (!nxt.fikraNo && !/^(?:[a-zçğıöşü]\)|\d+[.)-])/.test(nxt.text)) {
          curFikraGroups.push(_makeRefCand(`${curParas[i].text}\n${nxt.text}`, ''));
        }
      }
    }
    const curFullNorm = curParas.map((p) => p.words.join(' ')).join(' ');
    return { curParas, curFikraGroups, curFullNorm };
  }

  function _splitStatutePreamble(rawText) {
    const rawLines = String(rawText || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
    // Tek başına kalan "(5)", "“(6)", "a)", "1." satırlarını izleyen satırla birleştir
    const merged = [];
    for (let i = 0; i < rawLines.length; i++) {
      const ln = rawLines[i].replace(/^([“"])\s+([a-zçğıöşü]\)|\(\d+)/i, '$1$2');
      if (/^[“"]$/.test(ln) && i + 1 < rawLines.length) {
        merged.push(ln + rawLines[i + 1]);
        i++;
      } else if (/^[“"]?(?:\(\d+(?:\/[a-zçğıöşü]+)?\)|[a-zçğıöşü]\)|\d+[.)])$/i.test(ln) && i + 1 < rawLines.length) {
        merged.push(`${ln} ${rawLines[i + 1]}`);
        i++;
      } else {
        merged.push(ln);
      }
    }
    // Satır sonunda asılı kalmış "a)", "b)", "c)" işaretlerini sonraki satır başına taşı
    const lines = [];
    const dangRx = /^(.*?[;:,.\s])([a-zçğıöşü]\)|\d+[.)])$/;
    const hasMarkRx = /^(?:[a-zçğıöşü]\)|\d+[.)]|[“"]?\(\d+(?:\/[a-zçğıöşü]+)?\)|MADDE\b)/i;
    for (let i = 0; i < merged.length; i++) {
      const cur = merged[i];
      if (i + 1 < merged.length) {
        const dm = cur.match(dangRx);
        if (dm && !hasMarkRx.test(merged[i + 1])) {
          const headTxt = dm[1].trimEnd();
          if (headTxt) lines.push(headTxt);
          merged[i + 1] = `${dm[2]} ${merged[i + 1]}`;
          continue;
        }
      }
      lines.push(cur);
    }
    if (!lines.length) return { kind: 'body', preamble: '', bodyParas: [] };
    const isAmHead = /^MADDE\s+\d+\s*[-–—.]/i.test(lines[0]);
    if (isAmHead && lines.length >= 2 && /(?:değiştirilmiştir|eklenmiştir|yeniden düzenlenmiştir|kaldırılmıştır|teselsül|eklenmiş|değiştirilmiş)/i.test(lines[0])) {
      return { kind: 'body', preamble: lines[0], bodyParas: lines.slice(1) };
    }
    if (isAmHead) {
      const full = lines.join(' ');
      if (/yürürlükten\s+kaldırılmıştır/i.test(full) && !/[“"][^“”"]{4,}[”"]/.test(full)) {
        return { kind: 'notice', preamble: full, bodyParas: [] };
      }
      if (/(?:ibaresi|ibareleri|ibaresinden|cümlesi|kelimesi|sözcüğü|şeklinde\s+değiştirilmiştir|çıkarılmıştır|eklenmiştir)/i.test(full) && /[“"][^“”"]{2,}[”"]/.test(full)) {
        return { kind: 'inline_quotes', text: full };
      }
    }
    return { kind: 'body', preamble: '', bodyParas: lines };
  }

  function _groupFikraBlocks(bodyParas) {
    const blocks = [];
    const fkStartRx = /^[“"]?\(\d+(?:\/[a-zçğıöşü]+)?\)/i;
    let i = 0;
    while (i < bodyParas.length) {
      if (fkStartRx.test(bodyParas[i])) {
        let j = i + 1;
        while (j < bodyParas.length && !fkStartRx.test(bodyParas[j])) j++;
        blocks.push(bodyParas.slice(i, j).join('\n'));
        i = j;
      } else {
        blocks.push(bodyParas[i]);
        i++;
      }
    }
    return blocks;
  }

  function _lcsAlign(oldWords, curWords) {
    const m = oldWords.length;
    const n = curWords.length;
    const oldMatched = new Uint8Array(m);
    const curMatched = new Uint8Array(n);
    if (!m || !n) return { oldMatched, curMatched, ops: null };

    if (m * n > 250000) {
      // Büyük metinler için hızlı O(m+n) bigram + kelime frekansı yedeği
      const curBi = new Set();
      const curCnt = new Map();
      for (let j = 0; j < n; j++) {
        const w = curWords[j];
        curCnt.set(w, (curCnt.get(w) || 0) + 1);
        if (j + 1 < n) curBi.add(w + '\x00' + curWords[j + 1]);
      }
      for (let i = 0; i < m; i++) {
        const w = oldWords[i];
        const biOk = (i + 1 < m && curBi.has(w + '\x00' + oldWords[i + 1])) ||
          (i > 0 && curBi.has(oldWords[i - 1] + '\x00' + w));
        const rem = curCnt.get(w) || 0;
        if (biOk && rem > 0) {
          oldMatched[i] = 1;
          curCnt.set(w, rem - 1);
        }
      }
      return { oldMatched, curMatched, ops: null };
    }

    const stride = n + 1;
    const dp = new Int32Array((m + 1) * stride);
    for (let i = m - 1; i >= 0; i--) {
      const ow = oldWords[i];
      const row = i * stride;
      const next = (i + 1) * stride;
      for (let j = n - 1; j >= 0; j--) {
        if (ow === curWords[j]) dp[row + j] = dp[next + j + 1] + 1;
        else dp[row + j] = dp[next + j] >= dp[row + j + 1] ? dp[next + j] : dp[row + j + 1];
      }
    }
    const ops = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (oldWords[i] === curWords[j]) {
        oldMatched[i] = 1;
        curMatched[j] = 1;
        ops.push({ type: 'eq', oi: i, ci: j });
        i++; j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
        ops.push({ type: 'del', oi: i });
        i++;
      } else {
        ops.push({ type: 'ins', ci: j });
        j++;
      }
    }
    while (i < m) { ops.push({ type: 'del', oi: i }); i++; }
    while (j < n) { ops.push({ type: 'ins', ci: j }); j++; }
    return { oldMatched, curMatched, ops };
  }

  function _semanticCleanup(oldWords, oldMatched) {
    const m = oldWords.length;
    let i = 0;
    while (i < m) {
      if (oldMatched[i] !== 1) { i++; continue; }
      let j = i;
      while (j < m && oldMatched[j] === 1) j++;
      const runLen = j - i;
      const boundedLeft = i > 0 && oldMatched[i - 1] === 0;
      const boundedRight = j < m && oldMatched[j] === 0;
      if (boundedLeft && boundedRight) {
        let allTrivial = runLen === 1;
        if (!allTrivial && runLen <= 2) {
          allTrivial = true;
          for (let k = i; k < j; k++) {
            const w = oldWords[k];
            if (w.length > 2 && !HIST_STOP_WORDS.has(w)) { allTrivial = false; break; }
          }
        }
        if (allTrivial) {
          for (let k = i; k < j; k++) oldMatched[k] = 0;
        }
      }
      i = j;
    }
  }

  function _diffBodyPara(paraRaw, curRef) {
    let leadQ = '', trailQ = '';
    let work = String(paraRaw || '');
    if (/^[“"]/.test(work)) { leadQ = work[0]; work = work.slice(1); }
    if (/[”"]$/.test(work) && work.length > 0) { trailQ = work[work.length - 1]; work = work.slice(0, -1); }
    let headPrefix = '';
    const hm = work.match(/^((?:(?:Ek|Geçici|Mükerrer)\s+)?Madde\s+\d+(?:\/[a-zçğıöşü]+)?\s*[-–—.:]?\s*)/i);
    if (hm) {
      headPrefix = hm[1];
      work = work.slice(headPrefix.length);
    }
    const tokens = _tokenizeWithSep(work);
    const oldWords = [];
    const oldWordTokIdx = [];
    const oldContentSet = new Set();
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (tok.isWord && tok.norm) {
        oldWords.push(tok.norm);
        oldWordTokIdx.push(t);
        if (tok.norm.length >= 3 && !HIST_STOP_WORDS.has(tok.norm)) oldContentSet.add(tok.norm);
      }
    }
    const totalWords = oldWords.length;
    if (!totalWords) {
      return { leadQ, trailQ, headPrefix, tokens, oldWordTokIdx, oldMatched: new Uint8Array(0), bestCand: null, ops: null, diffWords: 0, totalWords: 0 };
    }
    const fm = work.match(/^\((\d+)\)/);
    const fikraNo = fm ? fm[1] : '';
    const cands = [...curRef.curParas, ...curRef.curFikraGroups];
    if (!cands.length) {
      return { leadQ, trailQ, headPrefix, tokens, oldWordTokIdx, oldMatched: new Uint8Array(totalWords), bestCand: null, ops: null, diffWords: totalWords, totalWords };
    }
    let bestCand = null, bestScore = 0, bestOverlap = 0;
    for (const c of cands) {
      let overlap = 0;
      for (const w of oldContentSet) if (c.contentSet.has(w)) overlap++;
      // Sørensen–Dice benzerliği + eşleşen fıkra numarası bonusu (kısa fıkraların uzun fıkraya yapışmasını önler)
      let score = (2 * overlap) / Math.max(1, oldContentSet.size + c.contentSet.size);
      if (fikraNo && c.fikraNo === fikraNo && overlap >= 2) score += 0.20;
      if (score > bestScore || (score === bestScore && overlap > bestOverlap)) {
        bestScore = score;
        bestOverlap = overlap;
        bestCand = c;
      }
    }
    if (!bestCand || (bestScore < 0.16 && bestOverlap < 3)) {
      return { leadQ, trailQ, headPrefix, tokens, oldWordTokIdx, oldMatched: new Uint8Array(totalWords), bestCand: null, ops: null, diffWords: totalWords, totalWords };
    }
    const { oldMatched, ops } = _lcsAlign(oldWords, bestCand.words);
    _semanticCleanup(oldWords, oldMatched);
    let diffWords = 0;
    for (let i = 0; i < totalWords; i++) if (oldMatched[i] === 0) diffWords++;
    return { leadQ, trailQ, headPrefix, tokens, oldWordTokIdx, oldMatched, bestCand, ops, diffWords, totalWords };
  }

  function _emitSplitParas(rawSeg, wrapTag, clsAttr, pBuf, curObj) {
    const pieces = String(rawSeg).split('\n');
    for (let i = 0; i < pieces.length; i++) {
      if (i > 0) {
        pBuf.push(curObj.html);
        curObj.html = '';
      }
      const part = pieces[i];
      if (!part) continue;
      if (wrapTag) curObj.html += `<${wrapTag}${clsAttr}>${esc(part)}</${wrapTag}>`;
      else curObj.html += esc(part);
    }
  }

  function _renderInlineQuotesHtml(text, curRef) {
    const rx = /([“"])([^“”"]{2,})([”"])/g;
    let out = '', last = 0, m, diffWords = 0, totalWords = 0;
    while ((m = rx.exec(text))) {
      if (m.index > last) out += `<span class="hist-preamble">${esc(text.slice(last, m.index))}</span>`;
      const inner = m[2];
      const normPhrase = _tokenizeWithSep(inner).filter((t) => t.isWord && t.norm).map((t) => t.norm).join(' ');
      const wc = normPhrase ? normPhrase.split(' ').length : 0;
      totalWords += wc;
      const found = Boolean(normPhrase && curRef.curFullNorm.includes(normPhrase));
      if (found) {
        out += `${esc(m[1])}<span class="hist-diff-kept">${esc(inner)}</span>${esc(m[3])}`;
      } else {
        diffWords += wc;
        out += `${esc(m[1])}<mark class="hist-diff-del">${esc(inner)}</mark>${esc(m[3])}`;
      }
      last = rx.lastIndex;
    }
    if (last < text.length) out += `<span class="hist-preamble">${esc(text.slice(last))}</span>`;
    return { html: `<p>${out}</p>`, diffWords, totalWords };
  }

  function _renderDiffText(rawText, curRef, mode = 'diff') {
    const split = _splitStatutePreamble(rawText);
    if (split.kind === 'notice') {
      return {
        html: `<p class="hist-preamble">${esc(split.preamble)}</p>`,
        diffWords: 0,
        totalWords: 0,
        diffPct: 0,
        isNotice: true,
      };
    }
    if (split.kind === 'inline_quotes') {
      if (mode === 'plain') {
        return { html: `<p>${esc(split.text)}</p>`, diffWords: 0, totalWords: 0, diffPct: 0, isNotice: false };
      }
      const qRes = _renderInlineQuotesHtml(split.text, curRef);
      return {
        html: qRes.html,
        diffWords: qRes.diffWords,
        totalWords: qRes.totalWords,
        diffPct: qRes.totalWords ? Math.round((qRes.diffWords / qRes.totalWords) * 100) : 0,
        isNotice: false,
      };
    }

    const parts = [];
    let diffWords = 0, totalWords = 0;
    const hasInlinePre = Boolean(
      split.preamble &&
      /(?:ibaresi|ibareleri|ibaresinden|cümlesi|kelimesi|sözcüğü|şeklinde\s+değiştirilmiştir|çıkarılmıştır|eklenmiştir)/i.test(split.preamble) &&
      /[“"][^“”"]{2,}[”"]/.test(split.preamble)
    );
    if (split.preamble) {
      if (mode !== 'plain' && hasInlinePre) {
        const pq = _renderInlineQuotesHtml(split.preamble, curRef);
        parts.push(pq.html);
        diffWords += pq.diffWords;
        totalWords += pq.totalWords;
      } else {
        parts.push(`<p class="hist-preamble">${esc(split.preamble)}</p>`);
      }
    }
    if (mode === 'plain') {
      for (const p of split.bodyParas) parts.push(`<p>${esc(p)}</p>`);
      return { html: parts.join(''), diffWords: 0, totalWords: 0, diffPct: 0, isNotice: false };
    }

    const blocks = _groupFikraBlocks(split.bodyParas);
    for (const block of blocks) {
      const res = _diffBodyPara(block, curRef);
      diffWords += res.diffWords;
      totalWords += res.totalWords;
      const prefixHtml = esc(res.leadQ + res.headPrefix);
      const suffixHtml = esc(res.trailQ);

      if (!res.totalWords) {
        for (const sub of block.split('\n')) parts.push(`<p>${esc(sub)}</p>`);
        continue;
      }
      const pBuf = [];
      const curObj = { html: '' };
      if (mode === 'compare' && res.ops && res.bestCand) {
        const curTokIdx = [];
        for (let t = 0; t < res.bestCand.tokens.length; t++) {
          if (res.bestCand.tokens[t].isWord && res.bestCand.tokens[t].norm) curTokIdx.push(t);
        }
        let prevOldTok = 0;
        let delBuf = '';
        let insBuf = '';
        const flush = () => {
          if (delBuf) { _emitSplitParas(delBuf, 'del', ' class="hist-diff-del"', pBuf, curObj); delBuf = ''; }
          if (insBuf) { _emitSplitParas(insBuf, 'ins', ' class="hist-diff-ins"', pBuf, curObj); insBuf = ''; }
        };
        let prevCurTok = 0;
        for (const op of res.ops) {
          if (op.type === 'eq') {
            flush();
            const ot = res.oldWordTokIdx[op.oi];
            for (let x = prevOldTok; x <= ot; x++) _emitSplitParas(res.tokens[x].raw, '', '', pBuf, curObj);
            prevOldTok = ot + 1;
            prevCurTok = curTokIdx[op.ci] + 1;
          } else if (op.type === 'del') {
            const ot = res.oldWordTokIdx[op.oi];
            if (!delBuf) {
              for (let x = prevOldTok; x < ot; x++) _emitSplitParas(res.tokens[x].raw, '', '', pBuf, curObj);
            } else {
              for (let x = prevOldTok; x < ot; x++) delBuf += res.tokens[x].raw;
            }
            delBuf += res.tokens[ot].raw;
            prevOldTok = ot + 1;
          } else if (op.type === 'ins') {
            const ct = curTokIdx[op.ci];
            if (insBuf) {
              for (let x = prevCurTok; x < ct; x++) insBuf += res.bestCand.tokens[x].raw;
            }
            insBuf += res.bestCand.tokens[ct].raw;
            prevCurTok = ct + 1;
          }
        }
        flush();
        for (let x = prevOldTok; x < res.tokens.length; x++) _emitSplitParas(res.tokens[x].raw, '', '', pBuf, curObj);
        pBuf.push(curObj.html);
        for (let pi = 0; pi < pBuf.length; pi++) {
          const pre = pi === 0 ? prefixHtml : '';
          const suf = pi === pBuf.length - 1 ? suffixHtml : '';
          if (pre || pBuf[pi] || suf) parts.push(`<p>${pre}${pBuf[pi]}${suf}</p>`);
        }
        continue;
      }

      if (mode === 'compare' && !res.bestCand) {
        _emitSplitParas(res.tokens.map((t) => t.raw).join(''), 'del', ' class="hist-diff-del"', pBuf, curObj);
        pBuf.push(curObj.html);
        for (let pi = 0; pi < pBuf.length; pi++) {
          const pre = pi === 0 ? prefixHtml : '';
          const suf = pi === pBuf.length - 1 ? suffixHtml : '';
          if (pre || pBuf[pi] || suf) parts.push(`<p>${pre}${pBuf[pi]}${suf}</p>`);
        }
        continue;
      }

      // Default 'diff' mode: contiguous <mark class="hist-diff-del"> runs split cleanly across '\n'
      const tokDiff = new Uint8Array(res.tokens.length);
      for (let i = 0; i < res.oldWordTokIdx.length; i++) {
        if (res.oldMatched[i] === 0) tokDiff[res.oldWordTokIdx[i]] = 1;
      }
      for (let i = 0; i < res.oldWordTokIdx.length - 1; i++) {
        if (res.oldMatched[i] === 0 && res.oldMatched[i + 1] === 0) {
          for (let x = res.oldWordTokIdx[i] + 1; x < res.oldWordTokIdx[i + 1]; x++) {
            if (!res.tokens[x].raw.includes('\n')) tokDiff[x] = 1;
          }
        }
      }
      let ti = 0;
      while (ti < res.tokens.length) {
        const isD = tokDiff[ti] === 1;
        let tj = ti;
        let seg = '';
        while (tj < res.tokens.length && (tokDiff[tj] === 1) === isD) {
          seg += res.tokens[tj].raw;
          tj++;
        }
        _emitSplitParas(seg, isD ? 'mark' : '', isD ? ' class="hist-diff-del"' : '', pBuf, curObj);
        ti = tj;
      }
      pBuf.push(curObj.html);
      for (let pi = 0; pi < pBuf.length; pi++) {
        const pre = pi === 0 ? prefixHtml : '';
        const suf = pi === pBuf.length - 1 ? suffixHtml : '';
        if (pre || pBuf[pi] || suf) parts.push(`<p>${pre}${pBuf[pi]}${suf}</p>`);
      }
    }
    return {
      html: parts.join(''),
      diffWords,
      totalWords,
      diffPct: totalWords ? Math.round((diffWords / totalWords) * 100) : 0,
      isNotice: false,
    };
  }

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
    const curRef = _buildCurrentRef(a.paras);

    let histData = TARIHCE_CACHE.get(law.f);
    if (histData && histData.missing) histData = null;
    let histLoading = !TARIHCE_CACHE.has(law.f) && !law.mulga;
    let tab = (histData || oldTexts.length || histLoading) ? 'gecmis' : 'madde';

    let sortDesc = true;
    let onlyAym = false;
    let globalDiffMode = 'diff';
    const expandedIds = new Set();
    let autoExpandedDone = false;
    const cardModeMap = new Map();
    const diffCache = new Map();

    const extractTrIso = (str) => {
      const m = String(str || '').match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
      if (!m) return '';
      return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    };

    const previewSnippet = (txt, maxLen = 112) => {
      const s = String(txt || '').replace(/\s+/g, ' ').trim();
      return s.length > maxLen ? s.slice(0, maxLen).trim() + '…' : s;
    };

    const buildEntries = () => {
      const tm = histData && histData.maddeler ? histData.maddeler[a.k] : null;
      const list = [];
      if (tm && Array.isArray(tm.olaylar)) {
        tm.olaylar.forEach((ev, idx) => {
          const iso = String(ev.tarih || '');
          const dt = _isoToTr(iso);
          if (ev.tur === 'aym') {
            const meta = [];
            if (ev.sonuc) meta.push(ev.sonuc);
            if (ev.rg_tarihi) meta.push(`RG: ${_isoToTr(ev.rg_tarihi)}${ev.rg_sayisi ? '/' + ev.rg_sayisi : ''}`);
            if (ev.erteleme) meta.push(`Erteleme: ${ev.erteleme}`);
            if (ev.dayanak) meta.push(`Anayasa m. ${ev.dayanak}`);
            list.push({
              id: `aym-${idx}-${ev.esas_no || ''}`,
              kind: 'aym',
              isoDate: iso,
              origIdx: idx,
              rank: 2,
              displayDate: dt,
              badge: 'AYM İPTAL',
              badgeCls: 'badge-aym',
              title: `E.${ev.esas_no || '?'} · K.${ev.karar_no || '?'}`,
              preview: previewSnippet(meta.join(' · ') || ev.onceki_metin || ev.konu || ''),
              mainText: ev.onceki_metin || '',
              meta,
              konu: ev.konu || '',
              url: ev.url || '',
              oldSource: ev.onceki_kaynak || 'Önceki TBMM metni',
            });
          } else {
            const lbl = ev.etiket || (ev.kanun_no ? `${ev.kanun_no} sayılı Kanun` : 'Değişiklik');
            list.push({
              id: `deg-${idx}-${ev.kanun_no || ''}`,
              kind: 'deg',
              isoDate: iso,
              origIdx: idx,
              rank: 2,
              displayDate: dt,
              badge: (ev.islem || 'Değişiklik').toLocaleUpperCase('tr'),
              badgeCls: 'badge-deg',
              title: lbl,
              preview: previewSnippet(ev.metin || 'Arşivden metin çekilemedi'),
              mainText: ev.metin || '',
              meta: [],
              konu: '',
              url: ev.url || '',
              oldSource: '',
            });
          }
        });
      }
      oldTexts.forEach(([b, t], idx) => {
        const iso = extractTrIso(b);
        list.push({
          id: `mulga-${idx}`,
          kind: 'mulga',
          isoDate: iso,
          origIdx: idx,
          rank: iso ? 2 : 1,
          displayDate: iso ? _isoToTr(iso) : '',
          badge: 'UYAP MÜLGA',
          badgeCls: 'badge-mulga',
          title: b || 'Eski Metin',
          preview: previewSnippet(t),
          mainText: t || '',
          meta: [],
          konu: '',
          url: '',
          oldSource: '',
        });
      });
      if (tm && tm.ilk && tm.ilk.metin) {
        const iso = String(tm.ilk.tarih || '');
        list.push({
          id: 'ilk-0',
          kind: 'ilk',
          isoDate: iso,
          origIdx: -1,
          rank: 0,
          displayDate: _isoToTr(iso),
          badge: 'İLK METİN',
          badgeCls: 'badge-ilk',
          title: 'TBMM Kabul Metni',
          preview: previewSnippet(tm.ilk.metin),
          mainText: tm.ilk.metin,
          meta: [],
          konu: '',
          url: '',
          oldSource: '',
        });
      }

      list.sort((x, y) => {
        if (x.kind === 'ilk' || y.kind === 'ilk') {
          if (x.kind === y.kind) return 0;
          return sortDesc ? (x.kind === 'ilk' ? 1 : -1) : (x.kind === 'ilk' ? -1 : 1);
        }
        if (x.isoDate && y.isoDate && x.isoDate !== y.isoDate) {
          return sortDesc ? y.isoDate.localeCompare(x.isoDate) : x.isoDate.localeCompare(y.isoDate);
        }
        if (x.isoDate !== y.isoDate) {
          if (!x.isoDate) return sortDesc ? 1 : -1;
          return sortDesc ? -1 : 1;
        }
        if (x.rank !== y.rank) return sortDesc ? y.rank - x.rank : x.rank - y.rank;
        return sortDesc ? y.origIdx - x.origIdx : x.origIdx - y.origIdx;
      });
      return list;
    };

    const getDiff = (entry, mode) => {
      if (!entry.mainText) return null;
      const key = `${entry.id}:${mode}`;
      if (diffCache.has(key)) return diffCache.get(key);
      const res = _renderDiffText(entry.mainText, curRef, mode);
      diffCache.set(key, res);
      return res;
    };

    const gecmisCount = () => {
      const tm = histData && histData.maddeler ? histData.maddeler[a.k] : null;
      const evN = tm ? ((tm.ilk ? 1 : 0) + (tm.olaylar ? tm.olaylar.length : 0)) : 0;
      return evN + oldTexts.length;
    };

    openSheet({
      title: `Tarihçe · ${etiket(a.k, law)}`,
      subtitle: trTitle(law.t),
      bodyHtml: `
        <div class="tabs" id="hist-tabs">
          <button class="tab-btn${tab === 'gecmis' ? ' is-on' : ''}" data-tab="gecmis">Geçmiş Halleri (<span id="hist-gc">${histLoading ? '…' : gecmisCount()}</span>)</button>
          <button class="tab-btn${tab === 'madde' ? ' is-on' : ''}" data-tab="madde">Madde (${inlineNotes.length + fns.length})</button>
          <button class="tab-btn${tab === 'tablo' ? ' is-on' : ''}" data-tab="tablo">Tablo (${tbl.hepsi.length})</button>
        </div>
        <div id="hist-pane"></div>`,
      onMount: (body) => {
        const pane = $('#hist-pane', body);
        const gcEl = $('#hist-gc', body);
        const renderTable = (rows) => `
          <div class="hist-table-wrap"><table class="hist-table">
            <thead><tr><th>Mevzuat</th><th>Maddeler</th><th>Yürürlük</th></tr></thead>
            <tbody>${rows.map(([l, m, d]) => `<tr><td>${esc(l)}</td><td>${esc(m)}</td><td>${esc(d)}</td></tr>`).join('')}</tbody>
          </table></div>`;

        const renderTbmmBar = () => {
          const tb = histData && histData.tbmm;
          const url = tb && tb.detay_url;
          const btnRefresh = `<button type="button" class="btn btn-sm btn-ghost" id="hist-refresh">↻ Güncelle</button>`;
          if (!url) return '';
          return `<div class="hist-tbmm-bar">
            <a class="hist-tbmm-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">TBMM Mevzuat Portalında Tüm Sürümleri Aç (#step-9) ↗</a>
            ${btnRefresh}
          </div>`;
        };

        const draw = () => {
          if (gcEl) gcEl.textContent = histLoading ? '…' : String(gecmisCount());
          if (tab === 'gecmis') {
            if (histLoading) {
              pane.innerHTML = '<div class="hist-loading">TBMM ve AYM geçmiş metinleri yükleniyor…</div>';
              return;
            }
            const allEntries = buildEntries();
            if (!autoExpandedDone && allEntries.length) {
              expandedIds.add(allEntries[0].id);
              autoExpandedDone = true;
            }
            const aymTotal = allEntries.filter((x) => x.kind === 'aym').length;
            const visibleEntries = onlyAym ? allEntries.filter((x) => x.kind === 'aym') : allEntries;
            const allExpanded = visibleEntries.length > 0 && visibleEntries.every((x) => expandedIds.has(x.id));

            const controlsHtml = allEntries.length
              ? `<div class="hist-controls">
                  <button type="button" class="hist-ctrl-btn" id="hist-sort-btn">${sortDesc ? '↓ Güncel → Eski' : '↑ Eski → Güncel'}</button>
                  ${aymTotal > 0 ? `<button type="button" class="hist-ctrl-btn is-aym${onlyAym ? ' is-on' : ''}" id="hist-aym-btn">AYM (${aymTotal})</button>` : ''}
                  <button type="button" class="hist-ctrl-btn is-diff${globalDiffMode !== 'plain' ? ' is-on' : ''}" id="hist-diff-btn">Fark Vurgusu</button>
                  <button type="button" class="hist-ctrl-btn" id="hist-exp-all">${allExpanded ? 'Daralt' : 'Tümünü Aç'}</button>
                </div>`
              : '';

            const cardsHtml = visibleEntries.map((entry) => {
              const isOpen = expandedIds.has(entry.id);
              const cardMode = cardModeMap.get(entry.id) || globalDiffMode;
              // Fark istatistik rozeti yalnızca kart açıkken veya önbellekte zaten hesaplıysa gösterilir (sıfır başlangıç maliyeti)
              const cachedStat = diffCache.get(`${entry.id}:diff`) || diffCache.get(`${entry.id}:compare`);
              const diffRes = isOpen ? getDiff(entry, cardMode) : cachedStat;
              let statPill = '';
              if (diffRes && !diffRes.isNotice && diffRes.totalWords > 0) {
                if (diffRes.diffWords === 0) {
                  statPill = `<span class="hist-stat-pill is-same">Güncel metinle aynı ✓</span>`;
                } else {
                  statPill = `<span class="hist-stat-pill is-diff">%${diffRes.diffPct} farklı</span>`;
                }
              }

              const clsKind = entry.kind === 'aym' ? 'is-aym' : (entry.kind === 'ilk' ? 'is-ilk' : (entry.kind === 'mulga' ? 'is-mulga' : 'is-deg'));
              let panelHtml = '';
              if (isOpen) {
                const showTools = Boolean(entry.mainText && !(diffRes && diffRes.isNotice));
                const toolsHtml = showTools
                  ? `<div class="hist-card-tools">
                      <div class="hist-mode-seg" role="group" aria-label="Karşılaştırma kipi">
                        <button type="button" class="hist-mode-btn${cardMode === 'diff' ? ' is-on' : ''}" data-hmode="diff" data-hid="${esc(entry.id)}">Farklar</button>
                        <button type="button" class="hist-mode-btn${cardMode === 'compare' ? ' is-on' : ''}" data-hmode="compare" data-hid="${esc(entry.id)}">+/- Kıyasla</button>
                        <button type="button" class="hist-mode-btn${cardMode === 'plain' ? ' is-on' : ''}" data-hmode="plain" data-hid="${esc(entry.id)}">Düz</button>
                      </div>
                      ${cardMode !== 'plain' ? `<span class="hist-diff-legend">${cardMode === 'compare' ? 'Kırmızı: eski · Yeşil: güncel' : 'Kırmızı: şimdiki metinden farklı'}</span>` : ''}
                      <button type="button" class="hist-copy-btn" data-hcopy="${esc(entry.id)}">Kopyala</button>
                    </div>`
                  : '';

                if (entry.kind === 'aym') {
                  const oldBox = entry.mainText
                    ? `<div class="hist-aym-old">
                        <div class="hist-aym-old-hd">İptal Edilen Eski Metin <span>${esc(entry.oldSource)}</span></div>
                        <div class="hist-aym-old-body">${diffRes ? diffRes.html : ''}</div>
                      </div>`
                    : '';
                  panelHtml = `<div class="hist-card-panel">
                    ${toolsHtml}
                    ${entry.meta.length ? `<div class="hist-aym-meta">${esc(entry.meta.join(' · '))}</div>` : ''}
                    ${oldBox}
                    ${entry.konu ? `<div class="hist-aym-konu">${esc(entry.konu)}</div>` : ''}
                    ${entry.url ? `<a class="hist-ext-link" href="${esc(entry.url)}" target="_blank" rel="noopener noreferrer">AYM Kararını Aç ↗</a>` : ''}
                  </div>`;
                } else {
                  const bodyContent = entry.mainText
                    ? (diffRes ? diffRes.html : '')
                    : `<p class="hist-muted">Bu değişiklik metni arşivden çekilemedi.${entry.url ? ` <a href="${esc(entry.url)}" target="_blank" rel="noopener noreferrer">TBMM'de aç ↗</a>` : ''}</p>`;
                  panelHtml = `<div class="hist-card-panel">
                    ${toolsHtml}
                    <div class="hist-card-body">${bodyContent}</div>
                    ${entry.url ? `<a class="hist-ext-link" href="${esc(entry.url)}" target="_blank" rel="noopener noreferrer">Değiştiren Kanunu TBMM'de Gör ↗</a>` : ''}
                  </div>`;
                }
              }

              return `<article class="hist-card ${clsKind}${isOpen ? ' is-open' : ''}" data-hid="${esc(entry.id)}">
                <button type="button" class="hist-card-hd-btn" data-htoggle="${esc(entry.id)}" aria-expanded="${isOpen ? 'true' : 'false'}">
                  <div class="hist-card-hd">
                    <span class="hist-badge ${entry.badgeCls}">${esc(entry.badge)}</span>
                    ${entry.displayDate ? `<span class="hist-date">${esc(entry.displayDate)}</span>` : ''}
                    <span class="hist-ek">${esc(entry.title)}</span>
                    ${statPill}
                    <span class="hist-chev" aria-hidden="true">${isOpen ? '▾' : '▸'}</span>
                  </div>
                  ${!isOpen && entry.preview ? `<div class="hist-preview">${esc(entry.preview)}</div>` : ''}
                </button>
                ${panelHtml}
              </article>`;
            });

            let htmlOut = renderTbmmBar() + controlsHtml;
            if (visibleEntries.length) {
              htmlOut += `<div class="hist-timeline">${cardsHtml.join('')}</div>`;
            } else if (onlyAym && allEntries.length) {
              htmlOut += `<div class="hist-empty">Bu maddede AYM iptal kararı bulunmuyor.</div>`;
            } else if (histData && histData.tbmm && !inlineNotes.length) {
              htmlOut += `<div class="hist-empty">Bu madde ilk kabul edildiği tarihten bu yana değişmemiştir.</div>`;
            } else if (!histData && !oldTexts.length && !navigator.onLine) {
              htmlOut += `<div class="hist-empty">Çevrimdışı mod — bu kanunun TBMM/AYM tarihçesi cihazda henüz kayıtlı değil. Çevrimiçi olduğunuzda Ayarlar’dan <strong>Tarihçeleri Çevrimdışı İndir</strong> ile kaydedebilirsiniz.</div>`;
            } else {
              htmlOut += `<div class="hist-empty">Bu madde için henüz TBMM/AYM geçmiş metin kaydı bulunamadı.
                <div style="margin-top:8px"><button type="button" class="btn btn-sm" id="hist-refresh">↻ GitHub'dan Kontrol Et</button></div>
              </div>`;
            }
            pane.innerHTML = htmlOut;

            const refBtn = $('#hist-refresh', pane);
            if (refBtn) {
              refBtn.onclick = async () => {
                if (!navigator.onLine) { toast('Çevrimdışı: Güncelleme için internet gerekli'); return; }
                histLoading = true;
                diffCache.clear();
                draw();
                histData = await loadLawHistory(law, true);
                histLoading = false;
                autoExpandedDone = false;
                expandedIds.clear();
                draw();
              };
            }
            const sortBtn = $('#hist-sort-btn', pane);
            if (sortBtn) sortBtn.onclick = () => { sortDesc = !sortDesc; draw(); };
            const aymBtn = $('#hist-aym-btn', pane);
            if (aymBtn) aymBtn.onclick = () => { onlyAym = !onlyAym; draw(); };
            const diffBtn = $('#hist-diff-btn', pane);
            if (diffBtn) {
              diffBtn.onclick = () => {
                globalDiffMode = globalDiffMode === 'plain' ? 'diff' : 'plain';
                cardModeMap.clear();
                draw();
              };
            }
            const expBtn = $('#hist-exp-all', pane);
            if (expBtn) {
              expBtn.onclick = () => {
                if (allExpanded) {
                  visibleEntries.forEach((x) => expandedIds.delete(x.id));
                } else {
                  visibleEntries.forEach((x) => expandedIds.add(x.id));
                }
                draw();
              };
            }
            pane.onclick = (e) => {
              const tBtn = e.target.closest('[data-htoggle]');
              if (tBtn) {
                const id = tBtn.dataset.htoggle;
                if (expandedIds.has(id)) expandedIds.delete(id);
                else expandedIds.add(id);
                draw();
                return;
              }
              const mBtn = e.target.closest('[data-hmode]');
              if (mBtn) {
                cardModeMap.set(mBtn.dataset.hid, mBtn.dataset.hmode);
                draw();
                return;
              }
              const cBtn = e.target.closest('[data-hcopy]');
              if (cBtn) {
                const found = allEntries.find((x) => x.id === cBtn.dataset.hcopy);
                if (found && found.mainText) {
                  navigator.clipboard?.writeText(found.mainText)
                    .then(() => toast('Sürüm metni kopyalandı'))
                    .catch(() => toast('Kopyalanamadı'));
                }
              }
            };
          } else if (tab === 'madde') {
            pane.onclick = null;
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
          } else {
            pane.onclick = null;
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

        if (histLoading) {
          loadLawHistory(law, false).then((d) => {
            if (!body.isConnected) return;
            histData = d;
            histLoading = false;
            draw();
          });
        }
      },
    });
  }

  // ---- Zengin Not Ekle / Düzenle (Vurgu + Kalın/İtalik + Canlı Önizleme) ----
  function openNoteEditor(slug, key, quote = '', existingId = null) {
    const mapKey = slug + '|' + key;
    const arr = notes[mapKey] || [];
    const item = existingId != null ? arr.find((x) => String(x.id) === String(existingId)) : null;
    const qText = item ? item.q : quote;
    const initText = item ? item.text : '';
    const hasMarkup = (s) => /==|\*|\|/.test(s || '');
    const initMono = initText.includes('|');

    openSheet({
      title: item ? 'Notu Düzenle' : 'Yeni Not',
      subtitle: `${etiket(key)}${qText ? ' · seçili metne' : ' · maddeye'}`,
      modal: true,
      bodyHtml: `
        ${qText ? `<div class="note-quote" style="margin-bottom:10px">“${esc(qText.slice(0, 160))}${qText.length > 160 ? '…' : ''}”</div>` : ''}
        <div class="note-toolbar" id="note-tb" role="toolbar" aria-label="Biçimlendirme">
          <button type="button" class="ntb-btn" data-wrap="==|==" title="Sarı vurgu (==metin==)"><span class="ntb-swatch nhl-s"></span>Sarı</button>
          <button type="button" class="ntb-btn" data-wrap="==r:|==" title="Kırmızı vurgu (==r:metin==)"><span class="ntb-swatch nhl-r"></span>Kırmızı</button>
          <button type="button" class="ntb-btn" data-wrap="==g:|==" title="Yeşil vurgu (==g:metin==)"><span class="ntb-swatch nhl-g"></span>Yeşil</button>
          <button type="button" class="ntb-btn" data-wrap="==m:|==" title="Mavi vurgu (==m:metin==)"><span class="ntb-swatch nhl-m"></span>Mavi</button>
          <button type="button" class="ntb-btn" data-wrap="==c:|==" title="Turkuaz vurgu (==c:metin==)"><span class="ntb-swatch nhl-c"></span>Turkuaz</button>
          <span class="ntb-sep"></span>
          <button type="button" class="ntb-btn ntb-fmt" data-wrap="**|**" title="Kalın (Ctrl+B)"><b>B</b></button>
          <button type="button" class="ntb-btn ntb-fmt" data-wrap="*|*" title="İtalik (Ctrl+I)"><i>I</i></button>
          <button type="button" class="ntb-btn" id="note-tbl-btn" data-act="table" title="Tablo şablonu seç / özel tablo ekle">⊞ Tablo</button>
          <button type="button" class="ntb-btn${initMono ? ' is-on' : ''}" id="note-mono-btn" title="Hizalı (monospace) yazı tipi">Mono</button>
          <button type="button" class="ntb-btn ntb-fmt" data-act="clear" title="Seçimdeki biçimi temizle">✕</button>
          <button type="button" class="ntb-btn ntb-pv" id="note-pv-btn" title="Önizlemeyi aç/kapat">Önizle</button>
        </div>
        <div id="note-tbl-picker" class="note-tbl-picker" hidden>
          <div class="ntp-presets">
            <button type="button" class="ntp-chip" data-tpl="2col">2 Sütun Karşılaştırma</button>
            <button type="button" class="ntp-chip" data-tpl="3col">3 Sütun (Kriter/A/B)</button>
            <button type="button" class="ntp-chip" data-tpl="sure">Süre · Kural · İstisna</button>
            <button type="button" class="ntp-chip" data-tpl="gorev">Mahkeme · Görev · Kanun Yolu</button>
            <button type="button" class="ntp-chip" data-tpl="headless">Başlıksız 2 Sütun</button>
            <button type="button" class="ntp-chip is-accent" data-tpl="sel">Seçimi Dönüştür</button>
          </div>
          <div class="ntp-custom">
            <label>Satır <input type="number" id="ntp-rows" min="2" max="15" value="4"></label>
            <label>Sütun <input type="number" id="ntp-cols" min="2" max="5" value="2"></label>
            <label class="ntp-chk"><input type="checkbox" id="ntp-hdr" checked> Başlıklı</label>
            <button type="button" class="btn btn-sm btn-primary" id="ntp-add">Ekle</button>
          </div>
        </div>
        <textarea id="note-ta" class="field note-ta${initMono ? ' is-mono' : ''}" rows="7" placeholder="Notunuzu yazın… (Karşılaştırma için | ile sütun ayırabilirsiniz)">${esc(initText)}</textarea>
        <div id="note-pv-wrap" class="note-preview-wrap"${hasMarkup(initText) ? '' : ' hidden'}>
          <div class="note-preview-hd">Canlı Önizleme</div>
          <div id="note-pv" class="note-preview">${renderNoteHtml(initText)}</div>
        </div>
        <div class="mlink-hint" style="margin-top:6px">Kısayollar: <code>Ctrl+B</code> kalın · <code>Ctrl+I</code> italik · <code>Ctrl+S</code> kaydet · Tablo: <code>Başlık 1 | Başlık 2</code> ve altına <code>--- | ---</code></div>`,
      footHtml: `
        ${item ? '<button class="btn" id="note-del" style="color:var(--r)">Sil</button>' : ''}
        <button class="btn" id="note-cancel">Vazgeç</button>
        <button class="btn btn-primary" id="note-save">Kaydet</button>`,
      onMount: (body, foot) => {
        const ta = $('#note-ta', body);
        const pvWrap = $('#note-pv-wrap', body);
        const pvEl = $('#note-pv', body);
        const pvBtn = $('#note-pv-btn', body);
        const monoBtn = $('#note-mono-btn', body);
        const tblBtn = $('#note-tbl-btn', body);
        const tblPicker = $('#note-tbl-picker', body);
        let pvForce = false;

        const syncPreview = () => {
          const val = ta.value;
          const show = pvForce || hasMarkup(val);
          pvWrap.hidden = !show;
          pvBtn.classList.toggle('is-on', show);
          if (show) pvEl.innerHTML = val.trim() ? renderNoteHtml(val) : '<span style="color:var(--mut)">Önizleme boş…</span>';
        };

        const wrapSel = (pre, suf, ph = 'metin') => {
          const s = ta.selectionStart ?? ta.value.length;
          const e = ta.selectionEnd ?? ta.value.length;
          const val = ta.value;
          const sel = val.slice(s, e);
          if (sel && sel.startsWith(pre) && sel.endsWith(suf) && sel.length >= pre.length + suf.length) {
            const inner = sel.slice(pre.length, sel.length - suf.length);
            ta.value = val.slice(0, s) + inner + val.slice(e);
            ta.setSelectionRange(s, s + inner.length);
          } else if (s >= pre.length && val.slice(s - pre.length, s) === pre && val.slice(e, e + suf.length) === suf) {
            ta.value = val.slice(0, s - pre.length) + sel + val.slice(e + suf.length);
            ta.setSelectionRange(s - pre.length, e - pre.length);
          } else {
            const bodyTxt = sel || ph;
            ta.value = val.slice(0, s) + pre + bodyTxt + suf + val.slice(e);
            ta.setSelectionRange(s + pre.length, s + pre.length + bodyTxt.length);
          }
          ta.focus();
          syncPreview();
        };

        const formatPipeGrid = (grid, titled = true) => {
          const cols = Math.max(2, ...grid.map((r) => r.length));
          const norm = grid.map((r) => Array.from({ length: cols }, (_, j) => String(r[j] ?? '').trim()));
          const cw = Array.from({ length: cols }, (_, j) => Math.max(3, ...norm.map((r) => stripNoteMarkup(r[j]).length)));
          const out = [];
          norm.forEach((r, ri) => {
            out.push(r.map((c, j) => c + ' '.repeat(Math.max(0, cw[j] - stripNoteMarkup(c).length))).join(' | ').trimEnd());
            if (titled && ri === 0) out.push(cw.map((w) => '-'.repeat(w)).join(' | '));
          });
          return out.join('\n');
        };

        const insertPipeText = (tbl, replaceStart = null, replaceEnd = null) => {
          const s = replaceStart != null ? replaceStart : (ta.selectionStart ?? ta.value.length);
          const en = replaceEnd != null ? replaceEnd : (ta.selectionEnd ?? ta.value.length);
          const val = ta.value;
          const prefix = replaceStart == null && s > 0 && val[s - 1] !== '\n' ? '\n\n' : '';
          const suffix = replaceEnd == null && en < val.length && val[en] !== '\n' ? '\n' : '';
          const chunk = `${prefix}${tbl}${suffix}`;
          ta.value = val.slice(0, s) + chunk + val.slice(en);
          ta.classList.add('is-mono');
          monoBtn.classList.add('is-on');
          if (tblPicker) tblPicker.hidden = true;
          if (tblBtn) tblBtn.classList.remove('is-on');
          ta.focus();
          ta.setSelectionRange(s + chunk.length, s + chunk.length);
          syncPreview();
        };

        const insertTablePreset = (tpl) => {
          if (tpl === '2col') {
            insertPipeText(formatPipeGrid([['Kavram A', 'Kavram B'], ['Özellik 1', 'Özellik 1'], ['Özellik 2', 'Özellik 2'], ['Sonuç', 'Sonuç']], true));
          } else if (tpl === '3col') {
            insertPipeText(formatPipeGrid([['Kriter', 'Kavram A', 'Kavram B'], ['Kaynak', '', ''], ['Şart', '', ''], ['Sonuç', '', '']], true));
          } else if (tpl === 'sure') {
            insertPipeText(formatPipeGrid([['Konu', 'Süre / Kural', 'İstisna / Not'], ['', '', ''], ['', '', ''], ['', '', '']], true));
          } else if (tpl === 'gorev') {
            insertPipeText(formatPipeGrid([['Konu / Suç', 'Görevli Mahkeme', 'Kanun Yolu / Süre'], ['', '', ''], ['', '', ''], ['', '', '']], true));
          } else if (tpl === 'headless') {
            insertPipeText(formatPipeGrid([['Kriter 1', 'Açıklama 1'], ['Kriter 2', 'Açıklama 2'], ['Kriter 3', 'Açıklama 3']], false));
          } else if (tpl === 'sel') {
            const s = ta.selectionStart ?? ta.value.length;
            const en = ta.selectionEnd ?? ta.value.length;
            const sel = ta.value.slice(s, en).trim();
            if (!sel || !sel.includes('\n')) {
              toast('Önce çok satırlı metni seçin');
              return;
            }
            const grid = sel.split(/\r?\n/).filter((x) => x.trim()).map((ln) => (
              ln.includes('|')
                ? ln.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
                : ln.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean)
            ));
            insertPipeText(formatPipeGrid(grid, true), s, en);
          }
        };

        if (tblPicker) {
          tblPicker.onclick = (e) => {
            const chip = e.target.closest('[data-tpl]');
            if (chip) { insertTablePreset(chip.dataset.tpl); return; }
            if (e.target.closest('#ntp-add')) {
              const nr = Math.max(2, Math.min(15, parseInt($('#ntp-rows', tblPicker).value, 10) || 4));
              const nc = Math.max(2, Math.min(5, parseInt($('#ntp-cols', tblPicker).value, 10) || 2));
              const titled = $('#ntp-hdr', tblPicker).checked;
              const grid = [];
              if (titled) grid.push(Array.from({ length: nc }, (_, j) => `Sütun ${j + 1}`));
              const bodyN = titled ? Math.max(1, nr - 1) : nr;
              for (let i = 0; i < bodyN; i++) grid.push(Array.from({ length: nc }, (_, j) => (titled ? '' : `…`)));
              if (titled && bodyN > 0) grid[grid.length - bodyN][0] = 'Satır 1';
              insertPipeText(formatPipeGrid(grid, titled));
            }
          };
        }

        $('#note-tb', body).onclick = (e) => {
          const btn = e.target.closest('button');
          if (!btn) return;
          if (btn.id === 'note-pv-btn') {
            pvForce = !pvForce;
            if (!pvForce && hasMarkup(ta.value)) pvWrap.hidden = !pvWrap.hidden;
            else syncPreview();
            pvBtn.classList.toggle('is-on', !pvWrap.hidden);
            return;
          }
          if (btn.id === 'note-mono-btn') {
            const on = ta.classList.toggle('is-mono');
            btn.classList.toggle('is-on', on);
            ta.focus();
            return;
          }
          if (btn.dataset.act === 'table') {
            if (tblPicker) {
              const show = tblPicker.hidden;
              tblPicker.hidden = !show;
              btn.classList.toggle('is-on', show);
            } else {
              insertTablePreset('2col');
            }
            return;
          }
          if (btn.dataset.act === 'clear') {
            const s = ta.selectionStart ?? 0;
            const en = ta.selectionEnd ?? ta.value.length;
            if (en > s) {
              const cleaned = stripNoteMarkup(ta.value.slice(s, en));
              ta.value = ta.value.slice(0, s) + cleaned + ta.value.slice(en);
              ta.setSelectionRange(s, s + cleaned.length);
            } else {
              ta.value = stripNoteMarkup(ta.value);
            }
            ta.focus();
            syncPreview();
            return;
          }
          if (btn.dataset.wrap) {
            const [pre, suf] = btn.dataset.wrap.split('|');
            wrapSel(pre, suf);
          }
        };

        ta.oninput = syncPreview;
        ta.addEventListener('keydown', (e) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          const k = e.key.toLowerCase();
          if (k === 'b') { e.preventDefault(); wrapSel('**', '**'); }
          else if (k === 'i') { e.preventDefault(); wrapSel('*', '*'); }
          else if (k === 's') { e.preventDefault(); $('#note-save', foot).click(); }
          else if (k === 'h' && e.shiftKey) { e.preventDefault(); wrapSel('==', '=='); }
        });

        $('#note-cancel', foot).onclick = closeSheet;
        if (item) {
          $('#note-del', foot).onclick = () => {
            notes[mapKey] = arr.filter((x) => String(x.id) !== String(existingId));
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
              notes[mapKey] = arr.filter((x) => String(x.id) !== String(existingId));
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
        syncPreview();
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

    const buildEntries = () => {
      const entries = [];
      for (const [mk, list] of Object.entries(notes)) {
        const bar = mk.indexOf('|');
        if (bar < 0 || !Array.isArray(list)) continue;
        const slug = mk.slice(0, bar), k = mk.slice(bar + 1);
        for (const n of list) entries.push({ type: 'note', slug, k, ...n });
      }
      for (const [mk, list] of Object.entries(hl)) {
        const bar = mk.indexOf('|');
        if (bar < 0 || !Array.isArray(list)) continue;
        const slug = mk.slice(0, bar), k = mk.slice(bar + 1);
        list.forEach((raw, hlIdx) => {
          const item = normHlItem(raw);
          if (item) entries.push({ type: 'hl', slug, k, hlIdx, item, text: item.m, color: item.r });
        });
      }
      for (const [mk, list] of Object.entries(links)) {
        const bar = mk.indexOf('|');
        if (bar < 0 || !Array.isArray(list)) continue;
        const slug = mk.slice(0, bar), k = mk.slice(bar + 1);
        for (const lk of list) entries.push({ type: 'link', slug, k, ...lk });
      }
      return entries;
    };

    let nbFilter = 'all';
    let entries = buildEntries();
    const renderStat = (list = entries) => `${list.filter((x) => x.type === 'note').length} not · ${list.filter((x) => x.type === 'hl').length} vurgu · ${list.filter((x) => x.type === 'link').length} bağlantı`;

    const lawOptsHtml = () => {
      const counts = new Map();
      for (const e of entries) counts.set(e.slug, (counts.get(e.slug) || 0) + 1);
      const opts = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug, cnt]) => {
        const meta = bySlug.get(slug);
        const ab = meta ? badgeInfo(meta).text : slug.slice(0, 8).toUpperCase();
        const nm = meta ? trTitle(meta.title).slice(0, 34) : slug;
        return `<option value="${esc(slug)}"${nbLawFilter === slug ? ' selected' : ''}>${esc(ab)} — ${esc(nm)} (${cnt})</option>`;
      });
      return `<option value="all"${nbLawFilter === 'all' ? ' selected' : ''}>Tüm kanunlar (${entries.length})</option>${opts.join('')}`;
    };

    const colorDots = [
      ['all', '', 'Tümü', 'Tümü'],
      ['y', '#f2c94c', '', 'Sarı'],
      ['g', '#5fd49a', '', 'Yeşil'],
      ['r', '#ff7b6b', '', 'Kırmızı'],
      ['m', '#5b9ef5', '', 'Mavi'],
      ['t', '#53d1d1', '', 'Turkuaz'],
    ].map(([c, bg, txt, lbl]) => (
      `<button type="button" class="nb-cdot${nbColorFilter === c ? ' is-on' : ''}" data-nc="${c}" title="${lbl}"${bg ? ` style="background:${bg};border-color:transparent"` : ''}>${txt}</button>`
    )).join('');

    v.innerHTML = `
      <div class="law-head-bar" style="flex-wrap:wrap;gap:8px">
        <span class="law-stat" id="nb-stat">${renderStat()}</span>
        <div class="nb-actions">
          <button class="btn btn-sm" id="nb-imp">İçe Aktar</button>
          <input id="nb-imp-file" type="file" accept=".json,.md" hidden>
          <button class="btn btn-sm" id="nb-exp-k" title="k betiği ile birebir uyumlu defter.json indir">defter.json (k)</button>
          <button class="btn btn-sm" id="nb-md">Markdown</button>
        </div>
      </div>
      <div class="nb-filter-row" id="nb-filters">
        <button class="chip is-on" data-nf="all">Tümü</button>
        <button class="chip" data-nf="note">Notlar</button>
        <button class="chip" data-nf="hl">Vurgular</button>
        <button class="chip" data-nf="link">Bağlantılar</button>
      </div>
      <div class="nb-subfilters">
        <select id="nb-law" class="field nb-law-sel" aria-label="Kanun filtresi">${lawOptsHtml()}</select>
        <div class="nb-color-row" id="nb-colors" role="group" aria-label="Renk filtresi">${colorDots}</div>
      </div>
      <div class="input-box" style="margin-bottom:12px">
        ${IC.search}
        <input id="nb-q" type="search" placeholder="Not, vurgu veya bağlantılarda ara…">
      </div>
      <div id="nb-list"></div>`;

    const draw = () => {
      entries = buildEntries();
      const lawSel = $('#nb-law');
      if (lawSel) {
        if (nbLawFilter !== 'all' && !entries.some((x) => x.slug === nbLawFilter)) nbLawFilter = 'all';
        lawSel.innerHTML = lawOptsHtml();
      }
      const colorsEl = $('#nb-colors');
      if (colorsEl) colorsEl.hidden = (nbFilter === 'note' || nbFilter === 'link');
      const q = trDusur($('#nb-q').value.trim());
      const filtered = entries.filter((x) => {
        if (nbFilter !== 'all' && x.type !== nbFilter) return false;
        if (nbLawFilter !== 'all' && x.slug !== nbLawFilter) return false;
        if (nbColorFilter !== 'all' && (x.type !== 'hl' || x.color !== nbColorFilter)) return false;
        if (!q) return true;
        const meta = bySlug.get(x.slug);
        if (x.type === 'link') {
          const tMeta = bySlug.get(x.hl);
          return trDusur(`${etiket(x.k)} ${meta ? meta.title : x.slug} ${x.hBadge || ''} ${etiket(x.hk)} ${x.ac || ''} ${tMeta ? tMeta.title : x.hTitle || x.hl}`).includes(q);
        }
        const bodyTxt = x.type === 'note' ? stripNoteMarkup(x.text || '') : (x.text || '');
        const styleTxt = x.type === 'hl' ? hlStyleLabel(x.item) : '';
        return trDusur(`${bodyTxt} ${styleTxt} ${x.q || ''} ${etiket(x.k)} ${meta ? meta.title : x.slug}`).includes(q);
      });
      const stEl = $('#nb-stat');
      if (stEl) {
        stEl.textContent = (nbLawFilter !== 'all' || nbColorFilter !== 'all' || q)
          ? `${filtered.length} / ${entries.length} kayıt · ${renderStat(filtered)}`
          : renderStat(entries);
      }
      if (!filtered.length) {
        $('#nb-list').innerHTML = `<div class="empty-state"><h2>Eşleşen kayıt yok</h2><p>Filtreleri sıfırlayabilir, bir maddede metin seçip vurgulayabilir veya <b>k</b> betiğinden çıkan <code>defter.json</code> / <code>.md</code> dosyasını içe aktarabilirsiniz.</p></div>`;
        return;
      }
      $('#nb-list').innerHTML = '<div class="card-list">' + filtered.map((x) => {
        const meta = bySlug.get(x.slug);
        const ab = meta ? badgeInfo(meta).text : x.slug.slice(0, 6).toUpperCase();
        if (x.type === 'note') {
          const sq = x.q ? ` data-scroll-q="${esc(x.q.slice(0, 120))}"` : '';
          return `<div class="list-item" data-go-nb="${esc(L(x.slug, x.k))}"${sq}>
            <span class="item-no">${esc(ab)}</span>
            <div class="item-body">
              <div class="item-title">${esc(etiket(x.k))} · ✎ Not</div>
              ${x.q ? `<div class="note-quote">“${esc(x.q.slice(0, 90))}”</div>` : ''}
              <div class="item-sub note-rendered" style="color:var(--ink)">${renderNoteHtml(x.text)}</div>
            </div>
            <div class="nb-item-actions">
              <button class="btn btn-sm btn-ghost" data-edit-nb-note="${esc(x.id)}" data-nb-slug="${esc(x.slug)}" data-nb-k="${esc(x.k)}" aria-label="Düzenle">✎</button>
              <button class="btn btn-sm btn-ghost" data-del-nb-note="${esc(x.id)}" data-nb-slug="${esc(x.slug)}" data-nb-k="${esc(x.k)}" style="color:var(--r)" aria-label="Sil">×</button>
            </div>
          </div>`;
        }
        if (x.type === 'link') {
          const tMeta = bySlug.get(x.hl);
          const tAb = x.hBadge || (tMeta ? badgeInfo(tMeta).text : (x.hNo || 'MD'));
          const fkSuf = x.hf ? `/${x.hf}` : '';
          return `<div class="list-item" data-go-nb="${esc(L(x.slug, x.k))}">
            <span class="item-no" style="color:var(--mlink)">${esc(ab)}</span>
            <div class="item-body">
              <div class="item-title">${esc(etiket(x.k))} → <b style="color:var(--mlink)">${esc(tAb)} ${esc(etiket(x.hk))}${esc(fkSuf)}</b></div>
              <span class="item-sub">${esc(x.ac || (tMeta ? trTitle(tMeta.title) : trTitle(x.hTitle || x.hl)))}</span>
            </div>
            <button class="btn btn-sm" data-go-nb="${esc(L(x.hl, x.hk, '', hfToFikraNum(x.hf)))}">Hedefe →</button>
            <button class="btn btn-sm btn-ghost" data-del-nb-link="${esc(x.id)}" style="color:var(--r)" aria-label="Sil">×</button>
          </div>`;
        }
        const cls = hlStyleClass(x.item);
        const lbl = hlStyleLabel(x.item);
        return `<div class="list-item" data-go-nb="${esc(L(x.slug, x.k))}" data-scroll-q="${esc(x.text.slice(0, 120))}">
          <span class="item-no">${esc(ab)}</span>
          <div class="item-body">
            <div class="item-title">${esc(etiket(x.k))} · <span class="${esc(cls)}" style="padding:1px 6px">${esc(lbl)}</span></div>
            <span class="item-sub" style="color:var(--ink)">${esc(x.text)}</span>
          </div>
          <button class="btn btn-sm btn-ghost" data-del-nb-hl="${x.hlIdx}" data-nb-slug="${esc(x.slug)}" data-nb-k="${esc(x.k)}" style="color:var(--r)" aria-label="Sil">×</button>
        </div>`;
      }).join('') + '</div>';
    };

    $('#nb-filters').onclick = (e) => {
      const b = e.target.closest('[data-nf]');
      if (!b) return;
      nbFilter = b.dataset.nf;
      if (nbFilter === 'note' || nbFilter === 'link') nbColorFilter = 'all';
      $('#nb-filters').querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
      $('#nb-colors').querySelectorAll('[data-nc]').forEach((x) => x.classList.toggle('is-on', x.dataset.nc === nbColorFilter));
      draw();
    };
    $('#nb-law').onchange = (e) => {
      nbLawFilter = e.target.value || 'all';
      draw();
    };
    $('#nb-colors').onclick = (e) => {
      const b = e.target.closest('[data-nc]');
      if (!b) return;
      nbColorFilter = b.dataset.nc;
      $('#nb-colors').querySelectorAll('[data-nc]').forEach((x) => x.classList.toggle('is-on', x === b));
      draw();
    };

    $('#nb-list').onclick = (e) => {
      const delLk = e.target.closest('[data-del-nb-link]');
      if (delLk) {
        e.stopPropagation();
        deleteManualLink(delLk.dataset.delNbLink);
        toast('Bağlantı silindi');
        draw();
        return;
      }
      const delHl = e.target.closest('[data-del-nb-hl]');
      if (delHl) {
        e.stopPropagation();
        deleteHighlightItem(delHl.dataset.nbSlug, delHl.dataset.nbK, parseInt(delHl.dataset.delNbHl, 10));
        toast('Vurgu silindi');
        draw();
        return;
      }
      const editNote = e.target.closest('[data-edit-nb-note]');
      if (editNote) {
        e.stopPropagation();
        openNoteEditor(editNote.dataset.nbSlug, editNote.dataset.nbK, '', editNote.dataset.editNbNote);
        return;
      }
      const delNote = e.target.closest('[data-del-nb-note]');
      if (delNote) {
        e.stopPropagation();
        deleteNoteItem(delNote.dataset.nbSlug, delNote.dataset.nbK, delNote.dataset.delNbNote);
        toast('Not silindi');
        draw();
        return;
      }
      const go = e.target.closest('[data-go-nb]');
      if (go) {
        pendingScrollQuote = go.dataset.scrollQ || '';
        location.hash = go.dataset.goNb;
      }
    };

    $('#nb-q').oninput = draw;
    $('#nb-imp').onclick = () => $('#nb-imp-file').click();
    $('#nb-imp-file').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await importBackupFile(f);
      draw();
    };
    $('#nb-exp-k').onclick = () => {
      const data = buildKDefterExport();
      _downloadFile(JSON.stringify(data, null, 1), 'defter.json', 'application/json');
      toast('k uyumlu defter.json indirildi');
    };
    $('#nb-md').onclick = () => {
      _downloadFile(buildDefterMarkdown(), 'mevzuat-notlarim.md', 'text/markdown;charset=utf-8');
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
      <div class="pwa-banner" id="pwa-install-banner" hidden></div>
      <div class="hero-search">
        <form id="home-form" class="input-box">
          ${IC.search}
          <input id="fq" type="search" autocomplete="off" placeholder="Kanun, CBK veya madde: iyuk 17, cbk 1, humk…">
          <button class="btn btn-primary btn-sm" type="submit">Aç</button>
        </form>
        <div class="hero-hint">Örnek: <code>iyuk 17</code> · <code>tck 81/2</code> · <code>5018 c1</code> · <code>parasal</code> · <code>cbk 1</code></div>
      </div>
      <div id="home-top"></div>
      <div class="tabs" id="home-tabs">
        <button class="tab-btn${homeTab === 'all' ? ' is-on' : ''}" data-ht="all">Tümü</button>
        <button class="tab-btn${homeTab === 'offline' ? ' is-on' : ''}" data-ht="offline">Cihazda (${offlineCount})</button>
        <button class="tab-btn${homeTab === 'kanun' ? ' is-on' : ''}" data-ht="kanun">Kanun (${kanunCount})</button>
        <button class="tab-btn${homeTab === 'cbk' ? ' is-on' : ''}" data-ht="cbk">CBK/KHK (${cbkCount})</button>
        <button class="tab-btn${homeTab === 'mulga' ? ' is-on' : ''}" data-ht="mulga">Mülga (${mulgaCount})</button>
      </div>
      <div id="home-list"></div>`;

    updateBgBanner();
    updatePwaUi();

    const draw = () => {
      const raw = $('#fq').value.trim();
      const q = norm(raw);
      const qd = trDusur(raw);
      let topHtml = '';

      if (!raw) {
        if (PR) {
          const merged = PR.getMergedData();
          const hy = PR.aktifYil(cfg().parasalYil);
          const oranN = merged.ydo[hy];
          const subTxt = oranN != null
            ? `${hy} sınırları ve ${hy + 1} (YDO %${PR.fmtOran(oranN)}) tahminleri · İPC & Hesaplayıcı`
            : `${hy} güncel sınırları, İPC tablosu & YDO hesaplayıcı`;
          topHtml += `<a class="parasal-home-banner" href="#/parasal">
            <span class="parasal-home-icon">₺</span>
            <div class="parasal-home-body">
              <div class="parasal-home-title">Parasal Sınırlar &amp; Yeniden Değerleme</div>
              <div class="parasal-home-sub">${esc(subTxt)}</div>
            </div>
            <span class="item-meta">Aç ›</span>
          </a>`;
        }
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
        if (jump && jump.type === 'parasal') {
          topHtml += `<a class="list-item is-active" style="margin-bottom:10px" href="#/parasal${jump.sub ? '/' + encodeURIComponent(jump.sub) : ''}">
            <span class="item-no">₺ Git</span>
            <div class="item-body"><div class="item-title">Parasal Sınırlar &amp; YDO${jump.sub ? ` (${esc(jump.sub.toUpperCase())})` : ''}</div><span class="item-sub">${esc(jump.law ? trTitle(jump.law.title) : 'Tablo ve hesaplayıcıyı aç')}</span></div>
          </a>`;
        } else if (jump && jump.type === 'law-cetvel') {
          const bi = badgeInfo(jump.law);
          topHtml += `<a class="list-item is-active" style="margin-bottom:10px" href="${L(jump.law.k)}?tab=cetvel">
            <span class="item-no">⊞ Git</span>
            <div class="item-body"><div class="item-title">${esc(bi.text)} · Cetveller</div><span class="item-sub">${esc(trTitle(jump.law.title))}</span></div>
          </a>`;
        } else if (jump && jump.type === 'art') {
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
      if (homeTab === 'offline') pool = docs.filter((x) => x.offline);
      else if (homeTab === 'kanun') pool = docs.filter((x) => x.type === 'KANUN' && !x.mulga);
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

      if (raw || (!navigator.onLine && homeTab === 'all')) {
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
        if (jump.type === 'parasal') location.hash = '#/parasal' + (jump.sub ? '/' + encodeURIComponent(jump.sub) : '');
        else if (jump.type === 'law-cetvel') location.hash = L(jump.law.k) + '?tab=cetvel';
        else if (jump.type === 'art') location.hash = L(jump.f, jump.k, '', jump.fk);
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
  function renderLaw(law, q, tab = '') {
    curView = 'l';
    curLaw = law;
    curKey = '';
    nv.hidden = true;
    sb.hidden = true;
    const bi = badgeInfo(law);
    setHeader(trTitle(law.t), bi.text, () => { location.hash = L(law.f); }, bi.cls);

    const fid = favIdOf(law);
    const isFav = () => Boolean(fid) && getFavs().includes(fid);
    const fnCount = Object.keys(law.fn).length;
    const ctOgeleri = law.cetvelOgeleri || [];
    const ctCount = ctOgeleri.length;
    const artCount = law.arts.filter((a) => !a.cetvel).length;
    const hasParasal = Boolean(PR && !law.mulga && PR.getMergedData().kayitlar.some((r) => r.kanun === String(law.no)));

    const ctStripHtml = (!q && ctCount) ? `
      <div class="ct-strip" id="ct-strip">
        <div class="sec-label" style="margin:2px 0 6px"><span class="sec-accent">Cetveller &amp; Tarifeler (${ctCount})</span></div>
        <div class="chip-row">
          ${ctOgeleri.map((c) => `
            <a class="chip chip-ct" href="${esc(L(law.f, c.key))}" title="${esc(c.title || c.label)}">
              <b>⊞</b> ${esc(c.label)}${c.inline && c.mLabel ? ` <span class="chip-sub">(${esc(c.mLabel)})</span>` : ''}
            </a>`).join('')}
        </div>
      </div>` : '';

    v.innerHTML = `
      <div class="law-head-bar">
        <span class="law-stat">${artCount} madde${ctCount ? ` · ${ctCount} cetvel` : ''} · ${fnCount} dipnot${law.mulga ? ' · Mülga/Eski' : ''}</span>
        ${ctCount ? `<button class="btn btn-sm ct-nav-btn" id="cetvel-btn">⊞ Cetveller (${ctCount})</button>` : ''}
        ${hasParasal ? `<a class="btn btn-sm" href="#/parasal/${esc(law.no)}" style="text-decoration:none;color:var(--g)">₺ Parasal</a>` : ''}
        ${!law.mulga && hasGerekceFor(law.f) ? `<button class="btn btn-sm btn-gerekce" id="gerekce-law-btn">📜 Genel Gerekçe</button>` : ''}
        ${fid ? `<button class="btn btn-sm" id="fav-btn">${isFav() ? '★ Sık Kullanılan' : '☆ Sık Kullan'}</button>` : ''}
        ${law.genelFns.length ? `<button class="btn btn-sm" id="gen-fn-btn">Genel Dipnot (${law.genelFns.length})</button>` : ''}
      </div>
      <div class="dual-form">
        <form id="gf" class="input-box">
          ${IC.bolt}
          <input id="gm" autocomplete="off" placeholder="Madde / cetvel: 17, ek1, c1" enterkeyhint="go">
          <button class="btn btn-primary btn-sm" type="submit">Git</button>
        </form>
        <form id="kf" class="input-box">
          ${IC.search}
          <input id="ks" type="search" placeholder="Bu belgede ara…" enterkeyhint="search" value="${esc(q)}">
          <button class="btn btn-sm" type="submit">Ara</button>
        </form>
      </div>
      ${ctStripHtml}
      <div id="rs"></div>`;

    if ($('#gerekce-law-btn')) {
      $('#gerekce-law-btn').onclick = () => openGerekceSheet(law, null);
    }
    if ($('#cetvel-btn')) {
      $('#cetvel-btn').onclick = () => openTocSheet(law, '', 'cetvel');
    }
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
      const rawVal = $('#gm').value.trim();
      if (isCetvelListQuery(rawVal)) {
        if (ctCount) openTocSheet(law, '', 'cetvel');
        else toast('Bu belgede cetvel bulunamadı');
        return;
      }
      const val = rawVal.replace(/^madde\s+/i, '');
      const fm = val.match(/^(.+?)\/(\d+)$/);
      if (fm) {
        const k = kanunAnahtarCoz(law, anahtar(fm[1]) || fm[1]);
        if (k && law.idx[k] != null) { location.hash = L(law.f, k, '', parseInt(fm[2], 10)); return; }
      }
      const k = kanunAnahtarCoz(law, anahtar(val) || val);
      if (k && law.idx[k] != null) location.hash = L(law.f, k);
      else toast('Madde veya cetvel bulunamadı');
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
        const lbl = etiket(a.k, law);
        if (sn.length || norm(a.title).includes(nq) || norm(lbl).includes(nq)) results.push([a, sn]);
      }
      rs.innerHTML = `<div class="sec-label"><span>${results.length} bölümde bulundu</span>${results.length ? `<a href="${L(law.f)}" style="color:var(--ac);text-decoration:none">Temizle</a>` : ''}</div>` +
        (results.length
          ? '<div class="card-list">' + results.slice(0, 200).map(([a, sn]) => {
            const lbl = etiket(a.k, law);
            return `
            <a class="list-item" href="${L(law.f, a.k, q)}">
              <span class="item-no">${esc(lbl)}</span>
              <div class="item-body">
                <div class="item-title">${a.title ? paint(a.title, q, [], false) : esc(lbl)}</div>
                ${sn.slice(0, 3).map((s) => `<span class="item-sub">${paint(s, q, [], false)}</span>`).join('')}
              </div>
              ${a.cetvel || a.tabloBloklar ? '<span class="item-meta">⊞</span>' : ''}
            </a>`;
          }).join('') + '</div>'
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
        const hasLinks = (links[mk] && links[mk].length);
        const metas = [];
        if (a.cetvel || a.tabloBloklar) metas.push('⊞');
        if (hasLinks) metas.push('🔗');
        if (hasWork) metas.push('✎');
        el.innerHTML = `
          <span class="item-no">${esc(etiket(a.k, law))}</span>
          <div class="item-body"><div class="item-title">${esc(a.title || '—')}</div></div>
          ${metas.length ? `<span class="item-meta">${esc(metas.join(' · '))}</span>` : ''}`;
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

    if (tab === 'cetvel' && ctCount) {
      setTimeout(() => openTocSheet(law, '', 'cetvel'), 20);
    }
  }

  function buildArticleBodyInner(ctx) {
    const { law, art: a, q, fk, fMap } = ctx;
    const mk = law.f + '|' + a.k;
    const uh = hl[mk] || [];
    const hasLocal = (key) => law.idx[key] != null;
    const c = cfg();
    const kwOn = c.kwOn;
    const merged = PR ? PR.getMergedData() : null;
    const hedefYil = PR ? PR.aktifYil(c.parasalYil) : new Date().getFullYear();
    const parasalOn = Boolean(PR && c.parasalOn && !law.mulga && !a.cetvel);
    const pInfo = parasalOn ? PR.maddeParasalKayitlari(law, a, fikraHaritasi, merged) : { kayitlar: [], isOto: false };
    const pSpans = (parasalOn && pInfo.kayitlar.length) ? PR.paraParasalSpanlari(a, pInfo.kayitlar, hedefYil, merged.ydo) : {};
    const artHl = (uh && uh.length) ? computeArticleHlLayers(a, uh) : null;
    return a.tabloBloklar
      ? renderBlocks(a.tabloBloklar, {
          q, uh, artHl, selfNo: law.no, selfKey: a.k, hasLocal,
          cetvelHarita: law.cetvelHarita, law, art: a, kwOn, fnMap: law.fn,
          parasalSpansMap: pSpans, fMap, fk, focusActive,
        })
      : a.paras.map((p, pi) => {
          let h = renderPara(p, {
            q, uh, artHl, selfNo: law.no, selfKey: a.k, hasLocal,
            cetvelHarita: law.cetvelHarita, law, art: a, paraIdx: pi, kwOn, fnMap: law.fn,
            parasalSpans: pSpans[pi] || null,
          });
          if (fk != null && focusActive && fMap) {
            const isHit = fMap[pi] && fMap[pi][0] === fk;
            h = h.replace('<p class="', `<p class="${isHit ? 'is-focused ' : 'is-dimmed '}`);
          }
          return h;
        }).join('');
  }

  function refreshArticleBodyInPlace() {
    if (!curArtCtx) return;
    const body = $('#art-body');
    if (!body) return;
    body.innerHTML = buildArticleBodyInner(curArtCtx);
    body.classList.toggle('is-quiz', quizMode);
    const mk = curArtCtx.law.f + '|' + curArtCtx.art.k;
    const hasHl = Boolean((hl[mk] || []).length);
    const qb = $('#btn-quiz');
    if (qb) {
      qb.hidden = !hasHl;
      qb.classList.toggle('is-on', quizMode && hasHl);
      qb.setAttribute('aria-pressed', String(Boolean(quizMode && hasHl)));
      qb.innerHTML = `<b>${quizMode && hasHl ? '👁' : '◌'}</b> ${quizMode && hasHl ? 'Ezber Açık' : 'Ezber'}`;
    }
    updateReadProgress();
  }

  // ---- Madde / Cetvel Okuma Ekranı ----
  function renderArticle(law, k, q = '', fk = null) {
    const resolvedK = kanunAnahtarCoz(law, k);
    const idx = resolvedK != null ? law.idx[resolvedK] : null;
    if (idx == null) return renderLaw(law, q);
    const a = law.arts[idx];
    const sameArt = Boolean(curArtCtx && curArtCtx.law.f === law.f && curArtCtx.art.k === a.k);
    if (!sameArt) {
      quizMode = false;
      fikraStripOpen = false;
      lastValidSel = null;
    }
    curView = 'a';
    curLaw = law;
    curKey = a.k;
    curFikra = fk;
    focusActive = fk != null;
    sb.hidden = true;

    const lbl = etiket(a.k, law);
    const bi = badgeInfo(law);
    setHeader(trTitle(law.t), bi.text, () => { location.hash = L(law.f); }, bi.cls);
    pushRecent({ f: law.f, k: a.k, label: `${lbl}${a.title ? ' — ' + a.title.slice(0, 32) : ''}`, lawTitle: law.t, no: law.no, badge: bi.text });

    const mk = law.f + '|' + a.k;
    const uh = hl[mk] || [];
    const artNotes = notes[mk] || [];
    const manOut = getOutgoingLinks(law.f, a.k);
    const manIn = getIncomingLinks(law.f, a.k);
    const bySlug = allDocsBySlug();
    const hasLocal = (key) => law.idx[key] != null;
    const c = cfg();
    const kwOn = c.kwOn;
    const merged = PR ? PR.getMergedData() : null;
    const hedefYil = PR ? PR.aktifYil(c.parasalYil) : new Date().getFullYear();
    const parasalOn = Boolean(PR && c.parasalOn && !law.mulga && !a.cetvel);
    const pInfo = parasalOn ? PR.maddeParasalKayitlari(law, a, fikraHaritasi, merged) : { kayitlar: [], isOto: false };
    const pSpans = (parasalOn && pInfo.kayitlar.length) ? PR.paraParasalSpanlari(a, pInfo.kayitlar, hedefYil, merged.ydo) : {};
    const parasalHtml = parasalOn ? buildParasalCard(law, a, pInfo, merged, hedefYil, false) : '';

    const outgoing = maddeAtiflari(a, law.no, hasLocal, law.cetvelHarita, law);
    const extLaws = ilgiliKanunlar(a, law.no);
    const incoming = gelenAtiflar(law, law.no, a.k);
    const validFns = a.fns.filter((n) => law.fn[n]);
    const totalConn = outgoing.length + incoming.length + extLaws.length + manOut.length + manIn.length;
    const fMap = fk != null ? fikraHaritasi(a.paras) : null;
    curArtCtx = { law, art: a, q, fk, fMap };

    const fikraJumpList = [];
    if (!a.cetvel && a.paras.length >= 6) {
      const seenF = new Set();
      let domPi = 0;
      const paraSrc = a.tabloBloklar
        ? a.tabloBloklar.filter((b) => b.t === 'p').map((b) => b.metin)
        : a.paras;
      for (const pt of paraSrc) {
        const mf = String(pt || '').match(/^\((\d{1,3})\)(?:\s|$)/) || String(pt || '').match(/^(\d{1,2})\.(?:\s|$)/);
        if (mf) {
          const fnNum = parseInt(mf[1], 10);
          if (!seenF.has(fnNum)) {
            seenF.add(fnNum);
            fikraJumpList.push([fnNum, domPi]);
          }
        }
        domPi++;
      }
    }

    const chips = [];
    if (fk != null) {
      chips.push(`<button class="chip chip-fn" id="toggle-focus">${focusActive ? `Odak: ${fk}. fıkra (Tümünü göster)` : `${fk}. fıkraya odaklan`}</button>`);
    }
    if (uh.length) {
      chips.push(`<button class="chip chip-quiz${quizMode ? ' is-on' : ''}" id="btn-quiz" aria-pressed="${quizMode ? 'true' : 'false'}" title="Vurgulanan yerleri gizleyip kendini sına (e)"><b>${quizMode ? '👁' : '◌'}</b> ${quizMode ? 'Ezber Açık' : 'Ezber'}</button>`);
    }
    if (fikraJumpList.length >= 6) {
      chips.push(`<button class="chip chip-fn${fikraStripOpen ? ' is-on' : ''}" id="toggle-fj" aria-expanded="${fikraStripOpen ? 'true' : 'false'}"><b>¶</b> Fıkralar (${fikraJumpList.length})</button>`);
    }
    const ctOgeleri = law.cetvelOgeleri || [];
    if (ctOgeleri.length) {
      chips.push(`<button class="chip chip-ct" id="open-ct-btn"><b>⊞</b> Cetveller (${ctOgeleri.length})</button>`);
      if (a.cetvel) {
        const navSlice = ctOgeleri.filter((x) => !x.inline).slice(0, 8);
        for (const co of navSlice) {
          const isCur = co.key === a.k;
          chips.push(`<a class="chip${isCur ? ' is-ct-cur' : ''}" href="${esc(L(law.f, co.key))}" title="${esc(co.title || co.label)}">${esc(co.label)}</a>`);
        }
      }
    }
    if (parasalOn && pInfo.kayitlar.length) {
      const firstRec = pInfo.kayitlar.find((r) => r.baz_tutar != null) || pInfo.kayitlar[0];
      const fc = PR.parasalHesapla(firstRec, hedefYil, merged.ydo);
      const pPrefix = firstRec.tur === 'ydo' ? `${hedefYil}: ` : (firstRec.tur === 'sabit' ? 'Sabit ' : '');
      const pLbl = fc.val != null ? `₺ ${pPrefix}${PR.tlBicim(fc.val)}${pInfo.kayitlar.length > 1 ? ` (+${pInfo.kayitlar.length - 1})` : ''}` : '₺ Parasal bilgi';
      chips.push(`<button class="chip chip-money" id="jump-parasal-btn">${esc(pLbl)}</button>`);
    }
    for (const r of manOut.slice(0, 4)) {
      const same = r.hl === law.f;
      const tMeta = bySlug.get(r.hl);
      const tAb = r.hBadge || (tMeta ? badgeInfo(tMeta).text : r.hNo);
      const fkSuf = r.hf ? `/${r.hf}` : '';
      chips.push(`<button class="chip chip-mlink" data-peek-link="${esc(r.hl)}" data-k="${esc(r.hk)}"${r.hf ? ` data-fk="${r.hf}"` : ''} title="${esc(r.ac || '')}"><b>🔗</b> ${same ? '' : `${esc(tAb)} `}${esc(etiket(r.hk).replace(/^Madde /, 'm.'))}${esc(fkSuf)}</button>`);
    }
    for (const r of outgoing.slice(0, 6)) {
      if (r.isSec) {
        const rab = r.ext ? (NO_TO_AB[r.lawNo] || r.lawNo) : '';
        const oz = bolumEtiketOzet(r.ext ? null : law, r.key);
        const shortOz = oz.length > 34 ? oz.slice(0, 32) + '…' : oz;
        chips.push(`<button class="chip chip-sec" data-open-sec="${esc(r.key)}"${r.ext ? ` data-law="${esc(r.lawNo)}"` : ''} title="${esc(oz)}"><b>§${rab ? ' ' + esc(rab) : ''}</b> ${esc(shortOz)}</button>`);
      } else if (r.ext) {
        const rab = NO_TO_AB[r.lawNo] || r.lawNo;
        chips.push(`<button class="chip chip-ext" data-peek-ext="${esc(r.lawNo)}" data-k="${esc(r.key)}"><b>${esc(rab)}</b> ${esc(etiket(r.key).replace(/^Madde /, 'm.'))}</button>`);
      } else {
        chips.push(`<button class="chip chip-link" data-peek-self="${esc(r.key)}"><b>→</b> ${esc(etiket(r.key, law).replace(/^Madde /, 'm.'))}</button>`);
      }
    }
    const citedExtNos = new Set(outgoing.filter((r) => r.ext).map((r) => r.lawNo));
    for (const no of extLaws.filter((n) => !citedExtNos.has(n)).slice(0, 3)) {
      chips.push(`<button class="chip chip-ext" data-open-no="${esc(no)}"><b>${esc(NO_TO_AB[no] || no)}</b> Kanun ›</button>`);
    }
    if (incoming.length + manIn.length) chips.push(`<button class="chip" id="open-in-btn"><b>← ${incoming.length + manIn.length}</b> gelen atıf</button>`);
    if (validFns.length) chips.push(`<button class="chip chip-fn" id="jump-fn-btn">${validFns.slice(0, 4).map(toSup).join(' ')} ${validFns.length} dipnot</button>`);

    const fikraJumpHtml = fikraJumpList.length >= 6
      ? `<div class="fikra-jump-strip" id="fikra-jump-strip"${fikraStripOpen ? '' : ' hidden'}>${
          fikraJumpList.map(([fnNum, domPi]) => `<button type="button" class="fj-btn" data-fj-pi="${domPi}">(${fnNum})</button>`).join('')
        }</div>`
      : '';

    const titleSups = a.titleFns.filter((n) => law.fn[n]).map((n) => `<sup class="fn-ref" data-f="${n}" role="button" tabindex="0">${n}</sup>`).join('');
    const sonDegText = a.sondeg ? `Son değişiklik: ${a.sondeg.slice(6, 8)}.${a.sondeg.slice(4, 6)}.${a.sondeg.slice(0, 4)}` : '';
    const artBodyHtml = buildArticleBodyInner(curArtCtx);

    const ctTotal = (law.cetveller || []).length;
    const normTotal = law.arts.filter((x) => !x.cetvel).length;
    const counterText = a.cetvel
      ? `Cetvel ${(law.cetveller || []).indexOf(a.k) + 1} / ${ctTotal || 1}`
      : `${idx + 1} / ${normTotal || law.arts.length}`;

    const manualLinksHtml = (manOut.length || manIn.length) ? `
      <section class="sub-card" id="mlink-section">
        <div class="sub-card-hd">
          <span>Bağlantılarım (${manOut.length + manIn.length})</span>
          <button class="btn btn-sm" id="add-link-inline">+ Bağlantı Ekle</button>
        </div>
        <div class="mlink-list">
          ${manOut.map((r) => {
            const tMeta = bySlug.get(r.hl);
            const tAb = r.hBadge || (tMeta ? badgeInfo(tMeta).text : (r.hNo || 'MD'));
            const fkSuf = r.hf ? `/${r.hf}` : '';
            const same = r.hl === law.f;
            return `<div class="mlink-item" data-peek-link="${esc(r.hl)}" data-k="${esc(r.hk)}"${r.hf ? ` data-fk="${r.hf}"` : ''}>
              <span class="mlink-dir">→</span>
              <div class="mlink-body">
                <div class="mlink-title">${same ? '' : `<b>${esc(tAb)}</b> `}${esc(etiket(r.hk))}${esc(fkSuf)}</div>
                ${r.ac ? `<div class="mlink-ac">${esc(r.ac)}</div>` : (tMeta && !same ? `<div class="mlink-ac">${esc(trTitle(tMeta.title))}</div>` : '')}
              </div>
              <button class="btn btn-sm" data-go-link="${esc(r.hl)}" data-k="${esc(r.hk)}"${r.hf ? ` data-fk="${r.hf}"` : ''}>Git →</button>
              <button class="btn btn-sm btn-ghost" data-del-link="${esc(r.id)}" style="color:var(--r)" aria-label="Sil">×</button>
            </div>`;
          }).join('')}
          ${manIn.map((r) => {
            const sMeta = bySlug.get(r.srcSlug);
            const sAb = sMeta ? badgeInfo(sMeta).text : r.srcSlug.slice(0, 6).toUpperCase();
            const same = r.srcSlug === law.f;
            return `<div class="mlink-item is-in" data-peek-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">
              <span class="mlink-dir">←</span>
              <div class="mlink-body">
                <div class="mlink-title">${same ? '' : `<b>${esc(sAb)}</b> `}${esc(etiket(r.srcKey))}</div>
                ${r.ac ? `<div class="mlink-ac">${esc(r.ac)}</div>` : (sMeta && !same ? `<div class="mlink-ac">${esc(trTitle(sMeta.title))}</div>` : '')}
              </div>
              <button class="btn btn-sm" data-go-link="${esc(r.srcSlug)}" data-k="${esc(r.srcKey)}">Git →</button>
              <button class="btn btn-sm btn-ghost" data-del-link="${esc(r.id)}" style="color:var(--r)" aria-label="Sil">×</button>
            </div>`;
          }).join('')}
        </div>
      </section>` : '';

    const notesHtml = artNotes.length ? `
      <section class="sub-card">
        <div class="sub-card-hd">
          <span>Notlarım (${artNotes.length})</span>
          <button class="btn btn-sm" id="add-note-inline">+ Not Ekle</button>
        </div>
        ${artNotes.map((n) => `
          <div class="note-item">
            ${n.q ? `<div class="note-quote">“${esc(n.q.slice(0, 140))}${n.q.length > 140 ? '…' : ''}”</div>` : ''}
            <div class="note-text note-rendered">${renderNoteHtml(n.text)}</div>
            <div class="note-actions"><button class="btn btn-sm btn-ghost" data-edit-note="${n.id}">Düzenle</button></div>
          </div>`).join('')}
      </section>` : '';

    const fnHtml = validFns.length ? `
      <section class="sub-card" id="fn-section">
        <div class="sub-card-hd"><span>Bu Bölümdeki Dipnotlar (${validFns.length})</span></div>
        ${validFns.map((n) => `
          <div class="fn-item" data-f="${n}">
            <span class="fn-item-num">${toSup(n)}</span>
            <div class="fn-item-txt">${law.fn[n].split('\n').map((x) => `<p>${esc(x)}</p>`).join('')}</div>
          </div>`).join('')}
      </section>` : '';

    v.innerHTML = `
      <article class="art-shell${a.cetvel ? ' is-cetvel' : ''}">
        ${a.sec.length ? `<div class="art-crumb">${esc(a.sec.join(' › '))}</div>` : ''}
        <div class="art-header">
          <div class="art-title-row">
            <span class="art-num-pill${a.cetvel ? ' is-cetvel' : ''}">${esc(lbl)}</span>
            ${a.title ? `<h2 class="art-heading">${esc(a.title)}${titleSups}</h2>` : (titleSups ? `<h2 class="art-heading">${titleSups}</h2>` : '')}
          </div>
          <div class="art-meta-row">
            <span>${counterText}${sonDegText ? ` · ${sonDegText}` : ''}</span>
            <span style="display:inline-flex;align-items:center;gap:2px;margin-left:auto;flex-wrap:wrap;justify-content:flex-end">
              ${!law.mulga && !a.cetvel && (hasGerekceFor(law.f) || (!gerekceIndex && !law.f.startsWith('yerel-'))) ? `<button class="btn btn-sm btn-ghost btn-gerekce-art" id="btn-gerekce" title="TBMM Kanun ve Madde Gerekçesi (Shift+G)">📜 Gerekçe</button>` : ''}
              <button class="btn btn-sm btn-ghost appear-btn" id="btn-appear" title="Okuma görünümü ve vurgu canlılığı (g)">Aa</button>
              <button class="btn btn-sm btn-ghost" id="btn-copy-art">${IC.copy} Kopyala</button>
              <button class="btn btn-sm btn-ghost" id="btn-add-link">${IC.link} Bağlantı</button>
              <button class="btn btn-sm btn-ghost" id="btn-add-note">${IC.note} Not</button>
            </span>
          </div>
        </div>
        ${(chips.length || fikraJumpHtml) ? `<div class="art-connections">${chips.length ? `<div class="chip-row">${chips.join('')}</div>` : ''}${fikraJumpHtml}</div>` : ''}
        <div class="art-body${a.tabloBloklar ? ' has-table' : ''}${quizMode ? ' is-quiz' : ''}" id="art-body">${artBodyHtml}</div>
      </article>
      ${parasalHtml}
      ${manualLinksHtml}
      ${notesHtml}
      ${fnHtml}`;

    updateReadProgress();

    if (pendingScrollQuote) {
      const want = norm(pendingScrollQuote.replace(/\s+/g, ' ').trim()).slice(0, 60);
      pendingScrollQuote = '';
      if (want.length >= 3) {
        setTimeout(() => {
          const body = $('#art-body');
          if (!body) return;
          const hlMatch = [...body.querySelectorAll('.ur,.ug,.uy,.um,.ut,.us,.uc')].find((el) => norm(el.textContent).includes(want));
          const targetEl = hlMatch || [...body.querySelectorAll('.para')].find((el) => norm(el.textContent).includes(want));
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetEl.classList.add('is-pulse');
            setTimeout(() => targetEl.classList.remove('is-pulse'), 1400);
          }
        }, 70);
      }
    } else if (fk != null && focusActive) {
      const foc = v.querySelector('.is-focused');
      if (foc) setTimeout(() => foc.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }

    const keys = q ? law.arts.filter((x) => norm(x.paras.join(' ') + ' ' + x.title + ' ' + etiket(x.k, law)).includes(norm(q))).map((x) => x.k) : law.arts.map((x) => x.k);
    const pos = keys.indexOf(a.k);
    const step = (d) => {
      const nextK = keys[pos + d];
      if (nextK) location.hash = L(law.f, nextK, q);
      else toast(d < 0 ? 'İlk bölüm' : 'Son bölüm');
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

    if ($('#btn-gerekce')) $('#btn-gerekce').onclick = () => openGerekceSheet(law, a);
    $('#btn-appear').onclick = openAppearanceSheet;
    $('#btn-copy-art').onclick = () => {
      const txt = `${trTitle(law.t)} — ${lbl}${a.title ? ' (' + a.title + ')' : ''}\n\n${a.paras.join('\n')}`;
      navigator.clipboard.writeText(txt).then(() => toast(a.cetvel ? 'Cetvel kopyalandı' : 'Madde kopyalandı'));
    };
    $('#btn-add-link').onclick = () => openManualLinkSheet(law, a);
    if ($('#add-link-inline')) $('#add-link-inline').onclick = () => openManualLinkSheet(law, a);
    $('#btn-add-note').onclick = () => openNoteEditor(law.f, a.k);
    if ($('#add-note-inline')) $('#add-note-inline').onclick = () => openNoteEditor(law.f, a.k);
    if ($('#open-ct-btn')) $('#open-ct-btn').onclick = () => openTocSheet(law, a.k, 'cetvel');
    if ($('#btn-quiz')) {
      $('#btn-quiz').onclick = () => {
        quizMode = !quizMode;
        const body = $('#art-body');
        if (body) {
          body.classList.toggle('is-quiz', quizMode);
          if (!quizMode) body.querySelectorAll('.is-revealed').forEach((el) => el.classList.remove('is-revealed'));
        }
        const qb = $('#btn-quiz');
        qb.classList.toggle('is-on', quizMode);
        qb.setAttribute('aria-pressed', String(quizMode));
        qb.innerHTML = `<b>${quizMode ? '👁' : '◌'}</b> ${quizMode ? 'Ezber Açık' : 'Ezber'}`;
        toast(quizMode ? 'Ezber modu açık — vurgulara dokunarak açın' : 'Ezber modu kapatıldı');
      };
    }
    if ($('#toggle-fj')) {
      $('#toggle-fj').onclick = () => {
        fikraStripOpen = !fikraStripOpen;
        const st = $('#fikra-jump-strip');
        if (st) st.hidden = !fikraStripOpen;
        $('#toggle-fj').classList.toggle('is-on', fikraStripOpen);
        $('#toggle-fj').setAttribute('aria-expanded', String(fikraStripOpen));
      };
    }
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
    if ($('#open-in-btn')) $('#open-in-btn').onclick = () => openConnectionsSheet(law, a, 'in');
    if ($('#jump-fn-btn')) $('#jump-fn-btn').onclick = () => $('#fn-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if ($('#jump-parasal-btn')) $('#jump-parasal-btn').onclick = () => {
      const sec = $('#parasal-section');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    v.oninput = (e) => {
      const inp = e.target.closest('.ct-filter-in');
      if (inp) handleTableFilter(inp);
    };

    v.onclick = (e) => {
      const fjBtn = e.target.closest('[data-fj-pi]');
      if (fjBtn) {
        const pi = parseInt(fjBtn.dataset.fjPi, 10);
        const target = $('#art-body')?.querySelectorAll('.para')[pi];
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.remove('is-pulse');
          void target.offsetWidth;
          target.classList.add('is-pulse');
          setTimeout(() => target.classList.remove('is-pulse'), 1400);
        }
        return;
      }
      if (quizMode && !getSelection().toString().trim()) {
        const hlTap = e.target.closest('#art-body .ur, #art-body .ug, #art-body .uy, #art-body .um, #art-body .ut, #art-body .us, #art-body .uc');
        if (hlTap && !e.target.closest('a.xref, sup.fn-ref')) {
          hlTap.classList.toggle('is-revealed');
          return;
        }
      }
      const py = e.target.closest('[data-pyil]');
      if (py) {
        localStorage.setItem('parasalYil', py.dataset.pyil);
        renderArticle(law, a.k, q, fk);
        return;
      }
      const op = e.target.closest('[data-open-parasal]');
      if (op) {
        location.hash = '#/parasal/' + encodeURIComponent(op.dataset.openParasal);
        return;
      }
      const pm = e.target.closest('[data-parasal]');
      if (pm && !getSelection().toString().trim()) {
        const sec = $('#parasal-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const dl = e.target.closest('[data-del-link]');
      if (dl) {
        e.stopPropagation();
        deleteManualLink(dl.dataset.delLink);
        toast('Bağlantı silindi');
        renderArticle(law, a.k, q, fk);
        return;
      }
      const gl = e.target.closest('[data-go-link]');
      if (gl) {
        e.stopPropagation();
        location.hash = L(gl.dataset.goLink, gl.dataset.k, '', gl.dataset.fk ? parseInt(gl.dataset.fk, 10) : null);
        return;
      }
      const pl = e.target.closest('[data-peek-link]');
      if (pl) {
        openArticlePeek(pl.dataset.peekLink, pl.dataset.k, true, pl.dataset.fk ? parseInt(pl.dataset.fk, 10) : null);
        return;
      }
      const os = e.target.closest('[data-open-sec]');
      if (os) {
        openSectionSheet(os.dataset.law || law.f, os.dataset.openSec, !os.dataset.law);
        return;
      }
      const editBtn = e.target.closest('[data-edit-note]');
      if (editBtn) { openNoteEditor(law.f, a.k, '', editBtn.dataset.editNote); return; }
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
        if (xr.dataset.sec) openSectionSheet(xr.dataset.law || law.f, xr.dataset.sec, !xr.dataset.law);
        else if (xr.dataset.law) openArticlePeek(xr.dataset.law, xr.dataset.k, false);
        else openArticlePeek(law.f, xr.dataset.k, true);
        return;
      }
      const fnEl = e.target.closest('[data-f]');
      if (fnEl) openFootnoteSheet(law, fnEl.dataset.f);
    };

    let sx = 0, sy = 0;
    v.ontouchstart = (e) => {
      if (e.touches.length !== 1 || e.target.closest('.ct-scroll')) { sx = 0; return; }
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

  // ---- Metin Seçimi: Vurgu (Renk + Kalın + İtalik) + Not + Kopyala Çubuğu ----
  sb.innerHTML = [
    ['y', '#f2c94c', 'Sarı'],
    ['g', '#5fd49a', 'Yeşil'],
    ['r', '#ff7b6b', 'Kırmızı'],
    ['m', '#5b9ef5', 'Mavi'],
    ['t', '#53d1d1', 'Turkuaz'],
  ].map(([c, bg, lbl]) => `<button data-c="${c}" title="${lbl}" style="background:${bg};border-color:transparent"></button>`).join('') +
    `<button class="sb-fmt" data-fmt="b" title="Kalın (renkle birleşir)"><b>B</b></button>` +
    `<button class="sb-fmt" data-fmt="it" title="İtalik (renkle birleşir)"><i>I</i></button>` +
    `<button data-c="0" title="Vurguyu kaldır">✕</button>` +
    `<span class="sep"></span><button data-act="note" title="Seçili metne not ekle">${IC.note}</button><button data-act="copy" title="Kopyala">${IC.copy}</button><button class="sb-done" data-act="done" title="Seçimi kapat (Esc)">✓</button>`;

  function _rawCharOffsetInPara(paraEl, container, offset) {
    try {
      const r = document.createRange();
      r.selectNodeContents(paraEl);
      r.setEnd(container, offset);
      return r.toString().length;
    } catch {
      return 0;
    }
  }

  function _domPointAtOffset(paraEl, targetOff, isEnd) {
    const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT);
    let acc = 0, lastNode = null, node;
    while ((node = walker.nextNode())) {
      lastNode = node;
      const len = node.nodeValue.length;
      if (isEnd ? (acc + len >= targetOff) : (acc + len > targetOff)) {
        return { node, offset: Math.max(0, Math.min(len, targetOff - acc)) };
      }
      acc += len;
    }
    if (lastNode) return { node: lastNode, offset: lastNode.nodeValue.length };
    return { node: paraEl, offset: 0 };
  }

  function captureDomSelection(artBody, rangeOverride = null) {
    if (!artBody) return null;
    const sel = getSelection();
    const range = rangeOverride || (sel && sel.rangeCount ? sel.getRangeAt(0) : null);
    if (!range || range.collapsed) return null;
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
    const startPara = startEl && startEl.closest('.para');
    const endPara = endEl && endEl.closest('.para');
    if (!startPara || !endPara || !artBody.contains(startPara) || !artBody.contains(endPara)) return null;
    const paras = [...artBody.querySelectorAll('.para')];
    const startDomPi = paras.indexOf(startPara);
    const endDomPi = paras.indexOf(endPara);
    if (startDomPi < 0 || endDomPi < 0) return null;
    return {
      startDomPi,
      startOff: _rawCharOffsetInPara(startPara, range.startContainer, range.startOffset),
      endDomPi,
      endOff: _rawCharOffsetInPara(endPara, range.endContainer, range.endOffset),
      text: range.toString(),
    };
  }

  function restoreDomSelection(artBody, snap) {
    if (!artBody || !snap) return null;
    const paras = artBody.querySelectorAll('.para');
    const startPara = paras[snap.startDomPi];
    const endPara = paras[snap.endDomPi];
    if (!startPara || !endPara) return null;
    try {
      const sp = _domPointAtOffset(startPara, snap.startOff, false);
      const ep = _domPointAtOffset(endPara, snap.endOff, true);
      const range = document.createRange();
      range.setStart(sp.node, sp.offset);
      range.setEnd(ep.node, ep.offset);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      return range;
    } catch {
      return null;
    }
  }

  function _paraOffsetFromDom(paraEl, container, offset) {
    const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT);
    let total = 0;
    let node;
    while ((node = walker.nextNode())) {
      const supEl = node.parentElement && node.parentElement.closest('sup.fn-ref');
      if (supEl) {
        const fnStr = `[${supEl.dataset.f || node.textContent}]`;
        if (node === container) {
          total += Math.min(offset, fnStr.length);
          break;
        }
        total += fnStr.length;
        continue;
      }
      if (node === container) {
        total += offset;
        break;
      }
      total += node.textContent.length;
    }
    return total;
  }

  function computeSelectionOccurrence(selLine, domRange = null) {
    if (!curLaw || !curKey || !selLine) return 0;
    const sel = getSelection();
    const range = domRange || (sel && sel.rangeCount ? sel.getRangeAt(0) : null);
    if (!range) return 0;
    const artIdx = curLaw.idx[curKey];
    if (artIdx == null) return 0;
    const a = curLaw.arts[artIdx];
    const artBody = $('#art-body');
    if (!artBody) return 0;
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const paraEl = startEl && startEl.closest('.para');
    if (!paraEl || !artBody.contains(paraEl)) return 0;
    const paraEls = [...artBody.querySelectorAll('.para')];
    const domPi = paraEls.indexOf(paraEl);
    if (domPi < 0) return 0;
    let pi = domPi;
    if (a.tabloBloklar) {
      let pSeen = 0, curPi = 0;
      for (const b of a.tabloBloklar) {
        if (b.t === 'p') {
          if (pSeen === domPi) { pi = b._pi != null ? b._pi : curPi; break; }
          pSeen++; curPi++;
        } else if (b.t === 'baslik') curPi++;
        else if (b.t === 'tablo') {
          curPi += (b.alt ? 1 : 0) + ((b.sutunlar || []).length ? 1 : 0) + (b.satirlar || []).length;
        }
      }
    }
    if (!a.paras[pi]) return 0;
    let poff = 0;
    for (let i = 0; i < pi; i++) poff += a.paras[i].length + 1;
    const localOff = _paraOffsetFromDom(paraEl, range.startContainer, range.startOffset);
    const artStart = poff + Math.min(localOff, a.paras[pi].length);
    const fullN = norm(a.paras.join('\n'));
    const needleN = norm(String(selLine).replace(/\s+/g, ' ').trim());
    if (!needleN) return 0;
    let occ = 0, idx = fullN.indexOf(needleN);
    while (idx >= 0 && idx < artStart) {
      occ++;
      idx = fullN.indexOf(needleN, idx + needleN.length);
    }
    return occ;
  }

  function applySelectionStyle(selText, { color, toggleB = false, toggleIt = false, clear = false }, domRange = null) {
    if (!curLaw || !curKey) return;
    const key = curLaw.f + '|' + curKey;
    let arr = (hl[key] || []).map(normHlItem).filter(Boolean);
    const lines = String(selText || '').split(/\r?\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length >= 2);
    if (!lines.length) return;
    if (clear) {
      arr = arr.filter((item) => {
        const segs = item.m.includes('\n') ? item.m.split(/\r?\n+/).map((s) => norm(s.trim())).filter(Boolean) : [norm(item.m.trim())];
        return !lines.some((x, li) => {
          const nx = norm(x);
          const occ = li === 0 ? computeSelectionOccurrence(x, domRange) : null;
          if (occ !== null && item.m.trim() && norm(item.m.trim()) === nx) {
            return (item.n || 0) === occ;
          }
          return segs.some((sg) => sg.includes(nx) || nx.includes(sg));
        });
      });
    } else {
      for (let li = 0; li < lines.length; li++) {
        const x = lines[li];
        const nx = norm(x);
        const occN = li === 0 ? computeSelectionOccurrence(x, domRange) : 0;
        const idx = arr.findIndex((item) => norm(item.m.trim()) === nx && (item.n || 0) === occN);
        if (idx >= 0) {
          const ex = arr[idx];
          if (color !== undefined) ex.r = (ex.r === color) ? '' : color;
          if (toggleB) ex.b = !ex.b;
          if (toggleIt) ex.it = !ex.it;
          ex.t = Date.now();
          if (!ex.r && !ex.b && !ex.it) arr.splice(idx, 1);
        } else {
          // Katmanlı vurgu: mevcut dış renk/biçim vurgularını silmeden üstüne uygula
          arr.push({
            m: x,
            r: color || '',
            b: Boolean(toggleB),
            it: Boolean(toggleIt),
            n: occN,
            t: Date.now(),
          });
        }
      }
    }
    if (arr.length) hl[key] = arr;
    else delete hl[key];
    saveHl();
  }

  function syncSelectionBarState(selText, domRange = null) {
    let activeR = '', activeB = false, activeIt = false;
    if (curLaw && curKey && selText) {
      const list = (hl[curLaw.f + '|' + curKey] || []).map(normHlItem).filter(Boolean);
      const ns = norm(selText.replace(/\s+/g, ' ').trim());
      if (ns) {
        const occN = computeSelectionOccurrence(selText.split(/\r?\n+/)[0] || selText, domRange);
        for (const h of list) {
          const segs = h.m.includes('\n') ? h.m.split(/\r?\n+/).map((s) => norm(s.trim())).filter(Boolean) : [norm(h.m.trim())];
          const exactSame = norm(h.m.trim()) === ns;
          if (exactSame ? ((h.n || 0) === occN) : segs.some((sg) => sg.includes(ns))) {
            if (h.r) activeR = h.r;
            if (h.b) activeB = true;
            if (h.it) activeIt = true;
          }
        }
      }
    }
    sb.querySelectorAll('button[data-c]').forEach((btn) => {
      const c = btn.dataset.c;
      btn.classList.toggle('is-on', c !== '0' && c === activeR);
    });
    const bBtn = sb.querySelector('button[data-fmt="b"]');
    const iBtn = sb.querySelector('button[data-fmt="it"]');
    if (bBtn) bBtn.classList.toggle('is-on', activeB);
    if (iBtn) iBtn.classList.toggle('is-on', activeIt);
  }

  sb.onmousedown = (e) => {
    if (e.target.closest('button')) e.preventDefault();
  };

  sb.onpointerdown = (e) => {
    const b = e.target.closest('button');
    if (!b || !curLaw) return;
    e.preventDefault();
    const sel = getSelection();
    const liveText = sel.toString().trim();
    const liveRange = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const saved = (lastValidSel && lastValidSel.lawF === curLaw.f && lastValidSel.artK === curKey) ? lastValidSel : null;
    const selText = liveText.length >= 2 ? liveText : (saved ? saved.text : '');
    if (selText.length < 2) return;

    if (b.dataset.act === 'done') {
      sel.removeAllRanges();
      lastValidSel = null;
      sb.hidden = true;
      return;
    }
    if (b.dataset.act === 'copy') {
      navigator.clipboard.writeText(selText).then(() => toast('Seçim kopyalandı'));
      return;
    }
    if (b.dataset.act === 'note') {
      sel.removeAllRanges();
      lastValidSel = null;
      sb.hidden = true;
      openNoteEditor(curLaw.f, curKey, selText.replace(/\s+/g, ' '));
      return;
    }

    const artBody = $('#art-body');
    const snap = (liveRange && captureDomSelection(artBody, liveRange)) || (saved && saved.snap) || null;
    const domRange = liveRange || (snap ? restoreDomSelection(artBody, snap) : null);

    if (b.dataset.fmt === 'b') {
      applySelectionStyle(selText, { toggleB: true }, domRange);
    } else if (b.dataset.fmt === 'it') {
      applySelectionStyle(selText, { toggleIt: true }, domRange);
    } else if (b.dataset.c === '0') {
      applySelectionStyle(selText, { clear: true }, domRange);
    } else if (b.dataset.c) {
      applySelectionStyle(selText, { color: b.dataset.c }, domRange);
    } else {
      return;
    }

    restoringSelection = true;
    refreshArticleBodyInPlace();
    const restoredRange = snap ? restoreDomSelection($('#art-body'), snap) : null;
    lastValidSel = { text: selText, snap, lawF: curLaw.f, artK: curKey };
    syncSelectionBarState(selText, restoredRange);
    sb.hidden = false;
    requestAnimationFrame(() => { restoringSelection = false; });
  };

  document.addEventListener('selectionchange', () => {
    if (restoringSelection) return;
    const sel = getSelection();
    const selText = sel.toString().trim();
    const artBody = $('#art-body');
    const range = sel.rangeCount ? sel.getRangeAt(0) : null;
    const inArt = Boolean(range && artBody && artBody.contains(range.commonAncestorContainer));
    const show = curView === 'a' && selText.length >= 2 && sheetRoot.hidden && (!artBody || inArt);
    sb.hidden = !show;
    if (show && curLaw) {
      const snap = captureDomSelection(artBody, range);
      lastValidSel = { text: selText, snap, lawF: curLaw.f, artK: curKey };
      syncSelectionBarState(selText, range);
    } else if (!selText) {
      lastValidSel = null;
    }
  });

  // ---- Parasal Sınırlar, YDO Oranları & Hesaplayıcı Ekranı ----
  let parasalSearchQuery = '';

  function openAddParasalModal(onSaved) {
    const c = cfg();
    const merged = PR.getMergedData();
    const defYil = PR.aktifYil(c.parasalYil);
    openSheet({
      title: 'Özel Parasal Sınır Ekle',
      subtitle: 'Tarayıcıda saklanır; ilgili kanun maddesinde otomatik görünür',
      modal: true,
      bodyHtml: `
        <form id="pr-add-form" style="display:grid;gap:9px">
          <div class="calc-grid">
            <div>
              <div class="sec-label" style="margin:0 0 4px">Kanun (no veya kısaltma)</div>
              <input id="pa-law" class="field" placeholder="ör. tmk, 4721, hmk" required>
            </div>
            <div>
              <div class="sec-label" style="margin:0 0 4px">Madde No</div>
              <input id="pa-mad" class="field" placeholder="ör. 175, ek1, 42/a" required>
            </div>
          </div>
          <div>
            <div class="sec-label" style="margin:0 0 4px">Konu / Etiket</div>
            <input id="pa-lbl" class="field" placeholder="ör. Sözleşme sınırı" required>
          </div>
          <div class="calc-grid">
            <div>
              <div class="sec-label" style="margin:0 0 4px">Baz Yıl</div>
              <input id="pa-yil" type="number" class="field" value="${defYil}" min="2014" max="2040" required>
            </div>
            <div>
              <div class="sec-label" style="margin:0 0 4px">Tutar (TL veya alt-üst)</div>
              <input id="pa-amt" class="field" placeholder="ör. 30000 veya 500-5000" required>
            </div>
          </div>
          <div class="calc-grid">
            <div>
              <div class="sec-label" style="margin:0 0 4px">Artış Türü</div>
              <select id="pa-tur" class="field">
                <option value="ydo">YDO ile artar</option>
                <option value="sabit">Sabit (artmaz)</option>
              </select>
            </div>
            <div>
              <div class="sec-label" style="margin:0 0 4px">Yuvarlama Kuralı</div>
              <select id="pa-yuv" class="field">
                <option value="1000">1.000 TL altına ↓</option>
                <option value="1">1 TL altına ↓</option>
                <option value="0">Yuvarlamasız</option>
              </select>
            </div>
          </div>
        </form>`,
      footHtml: '<button class="btn" id="pa-cancel">Vazgeç</button><button class="btn btn-primary" id="pa-save">Kaydet</button>',
      onMount: (body, foot) => {
        $('#pa-cancel', foot).onclick = closeSheet;
        const submit = () => {
          const rawLaw = $('#pa-law', body).value.trim();
          const rawMad = $('#pa-mad', body).value.trim();
          const lbl = $('#pa-lbl', body).value.trim();
          const byil = parseInt($('#pa-yil', body).value, 10) || defYil;
          const rawAmt = $('#pa-amt', body).value.trim().replace(/\./g, '');
          const tur = $('#pa-tur', body).value;
          const yuv = parseInt($('#pa-yuv', body).value, 10) || 0;

          const resolved = resolveLawToken(rawLaw, allDocuments());
          const kanunNo = resolved ? String(resolved.no) : (rawLaw.match(/^\d+$/) ? rawLaw : '');
          const madKey = anahtar(rawMad) || PR.trLower(rawMad);
          let tutar = null;
          const rm = rawAmt.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
          if (rm) tutar = [parseInt(rm[1], 10), parseInt(rm[2], 10)];
          else if (/^\d+$/.test(rawAmt)) tutar = parseInt(rawAmt, 10);

          if (!kanunNo || !madKey || !lbl || tutar == null) {
            toast('Kanun, madde, etiket ve geçerli tutar giriniz');
            return;
          }
          PR.addUserRecord({
            kanun: kanunNo,
            madde: madKey,
            kod: 'ozel_' + Date.now().toString(36),
            etiket: lbl,
            tur,
            baz_yil: byil,
            baz_tutar: tutar,
            yuvarla: tur === 'sabit' ? 0 : yuv,
          });
          closeSheet();
          toast('Özel parasal kayıt eklendi');
          if (onSaved) onSaved(merged);
        };
        $('#pa-save', foot).onclick = submit;
        $('#pa-add-form', body).onsubmit = (e) => { e.preventDefault(); submit(); };
        setTimeout(() => $('#pa-law', body).focus(), 40);
      },
    });
  }

  async function renderParasalView(filterLawNo = '', initialTab = 'sinirlar') {
    curView = 'p';
    nv.hidden = true;
    sb.hidden = true;
    setHeader('Parasal Sınırlar & YDO', '₺ YDO', () => { location.hash = '#/parasal'; });
    if (!PR) {
      v.innerHTML = '<div class="empty-state"><h2>Modül yüklenemedi</h2></div>';
      return;
    }

    let activeTab = initialTab || 'sinirlar';
    let activeLaw = filterLawNo ? String(filterLawNo) : '';

    const openParasalArticle = async (kanunNo, maddeKey) => {
      if (!catalog.length) await fetchCatalog(true);
      const item = pickDoc(kanunNo, allDocuments(), 'KANUN');
      if (!item) {
        toast(`${kanunNo} sayılı Kanun katalogda bulunamadı`);
        return;
      }
      location.hash = L(item.k, maddeKey);
    };

    const drawView = () => {
      const c = cfg();
      const merged = PR.getMergedData();
      const { ydo, teblig, kayitlar } = merged;
      const userData = PR.getUserData();
      const yillar = PR.mevcutYillar(ydo);
      const hedefYil = PR.aktifYil(c.parasalYil);

      v.innerHTML = `
        <div class="tabs" id="pr-tabs">
          <button class="tab-btn${activeTab === 'sinirlar' ? ' is-on' : ''}" data-pt="sinirlar">Sınırlar &amp; Cezalar</button>
          <button class="tab-btn${activeTab === 'ydo' ? ' is-on' : ''}" data-pt="ydo">YDO Oranları</button>
          <button class="tab-btn${activeTab === 'hesap' ? ' is-on' : ''}" data-pt="hesap">Hesaplayıcı</button>
        </div>
        <div id="pr-pane"></div>`;

      $('#pr-tabs').onclick = (e) => {
        const b = e.target.closest('[data-pt]');
        if (!b) return;
        activeTab = b.dataset.pt;
        drawView();
      };

      const pane = $('#pr-pane');

      if (activeTab === 'sinirlar') {
        const lawNos = [];
        for (const r of kayitlar) {
          if (!lawNos.includes(r.kanun)) lawNos.push(r.kanun);
        }
        const yilSecHtml = `<div class="parasal-toolbar">
          <div class="parasal-year-bar">
            ${yillar.map((y) => `<button type="button" class="py-btn${y === hedefYil ? ' is-on' : ''}" data-pyil="${y}">${y}</button>`).join('')}
          </div>
          <button type="button" class="btn btn-sm" id="pr-add-btn" style="margin-left:auto">+ Özel Sınır</button>
        </div>`;

        const lawChipsHtml = `<div class="chip-row" id="pr-law-chips" style="margin-bottom:8px">
          <button type="button" class="chip${!activeLaw ? ' is-on' : ''}" data-plaw="" style="${!activeLaw ? 'border-color:var(--ac);background:var(--ac-soft)' : ''}">Tümü (${kayitlar.length})</button>
          ${lawNos.map((no) => {
            const on = activeLaw === no;
            return `<button type="button" class="chip${on ? ' is-on' : ''}" data-plaw="${esc(no)}" style="${on ? 'border-color:var(--ac);background:var(--ac-soft)' : ''}"><b>${esc(PR.kanunKisaAd(no))}</b></button>`;
          }).join('')}
        </div>`;

        pane.innerHTML = `
          ${yilSecHtml}
          <div class="input-box" style="margin-bottom:10px">
            ${IC.search}
            <input id="pr-q" type="search" autocomplete="off" placeholder="Sınır, ceza veya madde ara (istinaf, senet, 341, ipc…)" value="${esc(parasalSearchQuery)}">
          </div>
          ${lawChipsHtml}
          <div id="pr-list"></div>`;

        const drawList = () => {
          const toks = trDusur(parasalSearchQuery).split(/\s+/).filter(Boolean);
          const list = kayitlar.filter((r) => {
            if (activeLaw && r.kanun !== activeLaw) return false;
            if (!toks.length) return true;
            const hay = trDusur(`${r.kanun} ${PR.kanunKisaAd(r.kanun)} ${r.madde} ${r.etiket} ${r.dayanak} ${r.not}`);
            return toks.every((t) => hay.includes(t));
          });

          if (!list.length) {
            $('#pr-list').innerHTML = '<div class="empty-state"><h2>Eşleşen kayıt yok</h2><p>Farklı bir kanun filtresi veya arama terimi deneyin.</p></div>';
            return;
          }

          const nextYil = hedefYil + 1;
          const nextOran = ydo[hedefYil];

          $('#pr-list').innerHTML = '<div class="card-list">' + list.map((r) => {
            const tb = _turEtiketi(r);
            const calc = PR.parasalHesapla(r, hedefYil, ydo);
            const nextCalc = (r.tur === 'ydo' && nextOran != null) ? PR.parasalHesapla(r, nextYil, ydo) : null;
            const isFixed = r.tur !== 'ydo';
            const valHtml = calc.val != null
              ? `<div class="parasal-row-main${isFixed ? ' is-fixed' : ''}">${esc(PR.tlBicim(calc.val))}</div>`
              : `<div class="parasal-row-main is-fixed">${esc(tb.text)}</div>`;
            const nextHtml = (nextCalc && nextCalc.val != null)
              ? `<div class="parasal-row-next">${nextYil}: ${esc(PR.tlBicim(nextCalc.val))}</div>`
              : '';
            const delBtn = r.kaynak === 'kullanici'
              ? `<button type="button" class="btn btn-sm btn-ghost" data-del-rec="${esc(r.kanun)}|${esc(r.madde)}|${esc(r.kod)}" style="color:var(--r);margin-top:4px">Sil</button>`
              : '';

            return `<div class="parasal-grid-row" data-go-art="${esc(r.kanun)}|${esc(r.madde)}">
              <div class="item-body">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px">
                  <span class="law-badge">${esc(PR.kanunKisaAd(r.kanun))}</span>
                  <span class="item-no" style="min-width:auto">m.${esc(r.madde)}</span>
                  <span class="parasal-type-badge ${tb.cls}">${esc(tb.text)}</span>
                  ${r.kaynak === 'kullanici' ? '<span class="parasal-type-badge is-oto">Özel</span>' : ''}
                </div>
                <div class="item-title">${esc(r.etiket)}</div>
                <span class="item-sub">${esc(r.dayanak)}${r.esas_tarih ? ` · ${esc(r.esas_tarih)}` : ''}</span>
              </div>
              <div class="parasal-row-vals">
                ${valHtml}
                ${nextHtml}
                ${delBtn}
              </div>
            </div>`;
          }).join('') + '</div>';
        };

        pane.onclick = (e) => {
          const py = e.target.closest('[data-pyil]');
          if (py) { localStorage.setItem('parasalYil', py.dataset.pyil); drawView(); return; }
          const pl = e.target.closest('[data-plaw]');
          if (pl) { activeLaw = pl.dataset.plaw; drawView(); return; }
          const del = e.target.closest('[data-del-rec]');
          if (del) {
            e.stopPropagation();
            const [kn, md, kd] = del.dataset.delRec.split('|');
            PR.deleteUserRecord(kn, md, kd);
            toast('Özel kayıt silindi');
            drawView();
            return;
          }
          const row = e.target.closest('[data-go-art]');
          if (row) {
            const [kn, md] = row.dataset.goArt.split('|');
            openParasalArticle(kn, md);
          }
        };
        $('#pr-add-btn').onclick = () => openAddParasalModal(() => drawView());
        $('#pr-q').oninput = (e) => { parasalSearchQuery = e.target.value; drawList(); };
        drawList();
      } else if (activeTab === 'ydo') {
        const ydoKeys = Object.keys(ydo).map((x) => parseInt(x, 10)).sort((a, b) => a - b);
        const nextMissingYil = (ydoKeys.length ? ydoKeys[ydoKeys.length - 1] : 2026) + 1;

        pane.innerHTML = `
          <div class="setting-card">
            <h3>Yeni YDO Oranı Ekle / Güncelle</h3>
            <p class="setting-desc">VUK Mük. m.298 uyarınca Y yılı YDO'su Y+1 yılı parasal sınırlarını belirler.</p>
            <form id="ydo-form" style="display:grid;gap:8px">
              <div class="calc-grid">
                <input id="ydo-y" type="number" class="field" placeholder="Yıl (ör. ${nextMissingYil})" value="${nextMissingYil}" min="2000" max="2050" required>
                <input id="ydo-o" class="field" placeholder="Oran % (ör. 20,00)" required>
              </div>
              <div style="display:flex;gap:8px">
                <input id="ydo-t" class="field" placeholder="Resmî tebliğ notu (isteğe bağlı)">
                <button class="btn btn-primary" type="submit" style="white-space:nowrap">Kaydet</button>
              </div>
            </form>
          </div>
          <div class="setting-card" style="overflow-x:auto">
            <h3>Yeniden Değerleme Oranları</h3>
            <table class="ydo-table">
              <thead><tr><th>YDO Yılı</th><th>Oran</th><th>Sınır Yılı</th><th>Tebliğ / Kaynak</th><th></th></tr></thead>
              <tbody>
                ${ydoKeys.map((y) => {
                  const isCustom = Object.prototype.hasOwnProperty.call(userData.ydo || {}, String(y));
                  return `<tr>
                    <td><b>${y}</b></td>
                    <td class="ydo-rate">%${esc(PR.fmtOran(ydo[y]))}</td>
                    <td>${y + 1}</td>
                    <td>${esc(teblig[y] || 'Resmî VUK')}${isCustom ? ' <span class="parasal-type-badge is-oto">Özel</span>' : ''}</td>
                    <td>${isCustom ? `<button type="button" class="btn btn-sm btn-ghost" data-del-ydo="${y}" style="color:var(--r)">Sil</button>` : ''}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>`;

        $('#ydo-form').onsubmit = (e) => {
          e.preventDefault();
          const y = $('#ydo-y').value.trim();
          const o = $('#ydo-o').value.trim();
          const tb = $('#ydo-t').value.trim();
          if (!PR.saveUserYdo(y, o, tb)) {
            toast('Geçerli yıl ve yüzde oranı giriniz');
            return;
          }
          toast(`YDO ${y} = %${o.replace('.', ',')} kaydedildi (${Number(y) + 1} sınırları hesaplanabilir)`);
          drawView();
        };
        pane.onclick = (e) => {
          const del = e.target.closest('[data-del-ydo]');
          if (del) {
            PR.deleteUserYdo(del.dataset.delYdo);
            toast(`${del.dataset.delYdo} özel YDO kaydı silindi`);
            drawView();
          }
        };
      } else {
        const ydoYears = Object.keys(ydo).map((x) => parseInt(x, 10)).sort((a, b) => a - b);
        const minY = ydoYears.length ? ydoYears[0] : 2014;
        const maxBaz = ydoYears.length ? ydoYears[ydoYears.length - 1] : 2026;
        const maxHedef = maxBaz + 1;
        const fromOpts = [];
        for (let y = minY; y <= maxBaz; y++) fromOpts.push(y);
        const toOpts = [];
        for (let y = minY + 1; y <= maxHedef; y++) toOpts.push(y);

        pane.innerHTML = `
          <div class="setting-card">
            <h3>Ardışık YDO Sınır Hesaplayıcı</h3>
            <p class="setting-desc">Kanuni usule göre her yılın tutarı bir önceki yılın yuvarlanmış değeri üzerinden hesaplanır.</p>
            <div class="calc-grid">
              <div>
                <div class="sec-label" style="margin:0 0 4px">Başlangıç Tutarı (TL)</div>
                <input id="calc-amt" type="number" class="field" value="50000" min="1">
              </div>
              <div>
                <div class="sec-label" style="margin:0 0 4px">Yuvarlama (Floor)</div>
                <select id="calc-round" class="field">
                  <option value="1000" selected>1.000 TL altı atılır (HMK/İYUK/İİK)</option>
                  <option value="1">1 TL altı atılır (5326 m.17 İPC)</option>
                  <option value="0">Yuvarlamasız (tam TL)</option>
                </select>
              </div>
              <div>
                <div class="sec-label" style="margin:0 0 4px">Baz Yıl</div>
                <select id="calc-from" class="field">
                  ${fromOpts.map((y) => `<option value="${y}"${y === 2026 ? ' selected' : ''}>${y}</option>`).join('')}
                </select>
              </div>
              <div>
                <div class="sec-label" style="margin:0 0 4px">Hedef Yıl</div>
                <select id="calc-to" class="field">
                  ${toOpts.map((y) => `<option value="${y}"${y === Math.min(2027, maxHedef) ? ' selected' : ''}>${y}</option>`).join('')}
                </select>
              </div>
            </div>
            <div id="calc-out"></div>
          </div>`;

        const updateCalc = () => {
          const amt = parseInt($('#calc-amt').value, 10);
          const by = parseInt($('#calc-from').value, 10);
          const hy = parseInt($('#calc-to').value, 10);
          const yuv = parseInt($('#calc-round').value, 10) || 0;
          const out = $('#calc-out');

          if (!Number.isFinite(amt) || amt <= 0) {
            out.innerHTML = '<p class="setting-desc">Geçerli bir tutar giriniz.</p>';
            return;
          }
          if (hy < by) {
            out.innerHTML = '<p class="setting-desc">Hedef yıl baz yıldan küçük olamaz.</p>';
            return;
          }
          const res = PR.hesaplaAdimli(amt, by, hy, yuv, ydo);
          if (res.eksikYil != null) {
            out.innerHTML = `<div class="parasal-warn">${res.eksikYil} yılı YDO oranı eksik. "YDO Oranları" sekmesinden ekleyebilirsiniz.</div>`;
            return;
          }
          const stepsHtml = res.steps.length ? `
            <table class="ydo-table" style="margin-top:8px">
              <thead><tr><th>Uygulama Yılı</th><th>Kullanılan YDO</th><th>Önceki</th><th>Yeni Tutar</th></tr></thead>
              <tbody>
                ${res.steps.map((s) => `<tr>
                  <td><b>${s.yil}</b></td>
                  <td>${s.ydoYil} (%${esc(PR.fmtOran(s.oran))})</td>
                  <td>${esc(PR.tlBicim(s.onceki))}</td>
                  <td class="ydo-rate">${esc(PR.tlBicim(s.sonuc))}</td>
                </tr>`).join('')}
              </tbody>
            </table>` : '';
          out.innerHTML = `
            <div class="calc-result">
              <div style="font-size:12.5px;color:var(--mut)">${by} → ${hy} Hesaplanan Güncel Tutar</div>
              <div class="calc-result-val">${esc(PR.tlBicim(res.val))}</div>
            </div>
            ${stepsHtml}`;
        };

        ['#calc-amt', '#calc-round', '#calc-from', '#calc-to'].forEach((sel) => {
          $(sel).oninput = updateCalc;
          $(sel).onchange = updateCalc;
        });
        updateCalc();
      }
    };

    drawView();
  }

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
    const parasalYillar = PR ? PR.mevcutYillar(PR.getMergedData().ydo).slice(-3) : [2025, 2026, 2027];

    v.innerHTML = `
      <div class="setting-card">
        <h3>Görünüm ve Okuma</h3>
        <p class="setting-desc">Göz yormayan tema, yazı tipi, satır aralığı ve vurgu canlılığı ayarları.</p>
        <div id="settings-appear">${buildAppearanceControlsHtml(c, false)}</div>
      </div>

      <div class="setting-card">
        <h3>Parasal Sınırlar &amp; YDO</h3>
        <p class="setting-desc">Madde içinde güncel parasal tutar rozetlerini ve alt özet kutusunu gösterir (${PR ? PR.aktifYil(c.parasalYil) : 'oto'}).</p>
        <button class="btn${c.parasalOn ? ' is-on' : ''}" id="parasal-toggle" style="width:100%;margin-bottom:10px">
          Parasal sınır ve İPC gösterimi: ${c.parasalOn ? 'Açık' : 'Kapalı'}
        </button>
        <div class="seg-group" id="parasal-yil-seg" style="margin-bottom:10px">
          <button class="btn${c.parasalYil === 'oto' ? ' is-on' : ''}" data-py="oto">Otomatik</button>
          ${parasalYillar.map((y) => `<button class="btn${String(c.parasalYil) === String(y) ? ' is-on' : ''}" data-py="${y}">${y}</button>`).join('')}
        </div>
        <button class="btn btn-sm" id="open-parasal-btn" style="width:100%">Parasal Sınırlar &amp; YDO Ekranını Aç →</button>
      </div>

      <div class="setting-card">
        <h3>Çevrimdışı Paket & Depo</h3>
        <p class="setting-desc">
          Cihazda: <b>${kanunC}</b> kanun · <b>${cbkC}</b> CBK/KHK · <b>${mulgaC}</b> mülga · <b>${Object.keys(histSha).length}</b> tarihçe · <b>${Object.keys(gerekceSha).length}</b> gerekçe (~${mb} MB)<br>
          Katalog: <b>${catalog.length}</b> belge (mülga ve diğer belgeler tıklandığında anlık indirilir)
        </p>
        <div style="display:grid;gap:8px;margin-bottom:10px">
          <input id="rp" class="field" placeholder="kullanici/depo" value="${esc(c.repo)}">
          <input id="br" class="field" placeholder="dal (main)" value="${esc(c.br)}">
        </div>
        <div class="seg-group" style="margin-bottom:8px">
          <button class="btn btn-primary" id="sync-core">Varsayılan Paketi Güncelle</button>
          <button class="btn" id="prune-core">Arşivi Sadeleştir</button>
        </div>
        <div class="seg-group" style="margin-bottom:8px">
          <button class="btn btn-sm" id="sync-hist">Tarihçeleri İndir (TBMM/AYM)</button>
          <button class="btn btn-sm" id="sync-gerekce">Gerekçeleri İndir (TBMM)</button>
        </div>
        <button class="btn btn-ghost btn-sm" id="sync-all" style="width:100%">Tüm Depoyu Çevrimdışı İndir (${catalog.length || '1200+'} belge)</button>
        <div class="progress-bar" id="pg-wrap" hidden><div class="progress-fill" id="pg-fill"></div></div>
        <p id="lg" class="setting-desc" style="margin:8px 0 0"></p>
      </div>

      <div class="setting-card">
        <h3>Uygulama Olarak Yükle (PWA)</h3>
        <p class="setting-desc">Ana ekrana ekleyerek tarayıcı çubuğu olmadan, tam ekran ve çevrimdışı uygulama gibi kullanabilirsiniz.</p>
        <div id="pwa-diag-slot" class="pwa-diag"></div>
        <div id="pwa-diag-alert" class="pwa-diag-alert" hidden></div>
        <div id="pwa-settings-slot"></div>
        <button class="btn btn-sm btn-ghost" id="pwa-reset-cache" style="width:100%;margin-top:8px">Önbelleği Temizle &amp; Uygulamayı Yenile</button>
      </div>

      <div class="setting-card">
        <h3>Yerel Mevzuat &amp; Defter Yedekleme</h3>
        <p class="setting-desc">Özel kanun <code>.md</code> dosyalarını içe aktarın; çalışma defterini <b>k</b> betiği (<code>defter.json</code> / <code>.md</code>) veya site yedeğiyle iki yönlü eşitleyin.</p>
        ${(() => {
          const yDocs = ALL_META.filter((m) => m.k.startsWith('yerel-'));
          if (!yDocs.length) return '';
          return `<div class="sec-label" style="margin:6px 0 4px">Yerel Belgeler (${yDocs.length})</div><div class="yerel-list" id="yerel-list">` +
            yDocs.map((m) => `<div class="yerel-item"><span class="yerel-item-name">${esc(trTitle(m.title || m.k))}</span><button class="btn btn-sm btn-ghost" data-del-yerel="${esc(m.k)}" style="color:var(--r)">Sil</button></div>`).join('') +
            `</div>`;
        })()}
        <input id="fl" type="file" accept=".md,.txt,.json" multiple class="field" style="margin-bottom:10px">
        <div class="seg-group" style="margin-bottom:8px">
          <button class="btn btn-primary" id="bk-import">Yedekten / k’dan İçe Aktar</button>
          <input id="bk-file" type="file" accept=".json,.md" hidden>
        </div>
        <div class="seg-group">
          <button class="btn" id="bk-export-k" title="k betiğinin ~/.local/share/k/defter.json dosyası ile birebir uyumlu">k Uyumlu İndir (defter.json)</button>
          <button class="btn" id="bk-export">Tam Site Yedeği (JSON)</button>
        </div>
      </div>`;

    updatePwaUi();

    $('#pwa-reset-cache').onclick = async () => {
      try {
        localStorage.removeItem('pwaDismissed');
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        toast('Önbellek temizlendi, yenileniyor…');
        setTimeout(() => location.reload(), 300);
      } catch {
        toast('Önbellek temizlenemedi; tarayıcıdan yenileyin');
      }
    };

    const yList = $('#yerel-list');
    if (yList) {
      yList.onclick = async (e) => {
        const del = e.target.closest('[data-del-yerel]');
        if (!del) return;
        const k = del.dataset.delYerel;
        await deleteDoc(k);
        PARSED_CACHE.delete(k);
        await refreshMeta();
        toast('Yerel belge silindi');
        renderSettings();
      };
    }

    bindAppearanceControls($('#settings-appear'));
    $('#parasal-toggle').onclick = () => {
      const next = !cfg().parasalOn;
      localStorage.setItem('parasalOn', next ? '1' : '0');
      $('#parasal-toggle').classList.toggle('is-on', next);
      $('#parasal-toggle').textContent = `Parasal sınır ve İPC gösterimi: ${next ? 'Açık' : 'Kapalı'}`;
      toast(next ? 'Parasal sınır gösterimi açıldı' : 'Parasal sınır gösterimi kapatıldı');
    };
    $('#parasal-yil-seg').onclick = (e) => {
      const b = e.target.closest('[data-py]');
      if (!b) return;
      localStorage.setItem('parasalYil', b.dataset.py);
      $('#parasal-yil-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
      toast(`Parasal hedef yıl: ${b.dataset.py === 'oto' ? 'Otomatik' : b.dataset.py}`);
    };
    $('#open-parasal-btn').onclick = () => { location.hash = '#/parasal'; };

    const runSync = async (onlyCore) => {
      if (!navigator.onLine) { toast('Çevrimdışı: Güncelleme için internet gerekli'); return; }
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
        pgFill.style.width = Math.round((done / total) * 65) + '%';
        lg(`İndiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      lg('TBMM & AYM tarihçeleri kontrol ediliyor…');
      const hRes = await syncHistories(onlyCore ? targetDocs.map((d) => d.k) : null, (done, total, err) => {
        pgFill.style.width = (65 + Math.round((done / total) * 18)) + '%';
        lg(`Tarihçeler indiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      lg('TBMM kanun gerekçeleri kontrol ediliyor…');
      const gRes = await syncGerekceler(onlyCore ? targetDocs.map((d) => d.k) : null, (done, total, err) => {
        pgFill.style.width = (83 + Math.round((done / total) * 17)) + '%';
        lg(`Gerekçeler indiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      pgFill.style.width = '100%';
      if (onlyCore && res.err === 0) localStorage.setItem('coreInitV4', '1');
      if (res.total === 0 && hRes.total === 0 && gRes.total === 0) {
        lg('Seçili paket, tarihçeler ve gerekçeler zaten güncel ✓');
        toast('Her şey güncel');
      } else {
        lg(`Tamamlandı: ${res.ok} belge · ${hRes.ok} tarihçe · ${gRes.ok} gerekçe güncellendi${(res.err + hRes.err + gRes.err) ? `, ${res.err + hRes.err + gRes.err} hata` : ''} ✓`);
        toast(`${res.ok} belge · ${hRes.ok} tarihçe · ${gRes.ok} gerekçe`);
      }
      renderSettings();
    };

    $('#sync-core').onclick = () => runSync(true);
    $('#sync-all').onclick = () => runSync(false);
    $('#sync-hist').onclick = async () => {
      if (!navigator.onLine) { toast('Çevrimdışı: İndirmek için internet gerekli'); return; }
      const pgWrap = $('#pg-wrap'), pgFill = $('#pg-fill');
      const lg = (t) => { $('#lg').textContent = t; };
      pgWrap.hidden = false; pgFill.style.width = '8%';
      lg('Tarihçe indeksi alınıyor…');
      const hRes = await syncHistories(null, (done, total, err) => {
        pgFill.style.width = Math.round((done / total) * 100) + '%';
        lg(`Tarihçeler indiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      pgFill.style.width = '100%';
      if (hRes.total === 0) {
        lg('Tüm TBMM/AYM tarihçeleri zaten cihazda güncel ✓');
        toast('Tarihçeler güncel');
      } else {
        lg(`Tamamlandı: ${hRes.ok} tarihçe çevrimdışı kaydedildi${hRes.err ? `, ${hRes.err} hata` : ''} ✓`);
        toast(`${hRes.ok} tarihçe kaydedildi`);
      }
      renderSettings();
    };
    $('#sync-gerekce').onclick = async () => {
      if (!navigator.onLine) { toast('Çevrimdışı: İndirmek için internet gerekli'); return; }
      const pgWrap = $('#pg-wrap'), pgFill = $('#pg-fill');
      const lg = (t) => { $('#lg').textContent = t; };
      pgWrap.hidden = false; pgFill.style.width = '8%';
      lg('Gerekçe indeksi alınıyor…');
      const gRes = await syncGerekceler(null, (done, total, err) => {
        pgFill.style.width = Math.round((done / total) * 100) + '%';
        lg(`Gerekçeler indiriliyor: ${done} / ${total}${err ? ` (${err} hata)` : ''}`);
      });
      pgFill.style.width = '100%';
      if (gRes.total === 0) {
        lg('Tüm TBMM kanun gerekçeleri zaten cihazda güncel ✓');
        toast('Gerekçeler güncel');
      } else {
        lg(`Tamamlandı: ${gRes.ok} gerekçe çevrimdışı kaydedildi${gRes.err ? `, ${gRes.err} hata` : ''} ✓`);
        toast(`${gRes.ok} gerekçe kaydedildi`);
      }
      renderSettings();
    };

    $('#prune-core').onclick = async () => {
      await refreshMeta();
      let removed = 0;
      let histChanged = false;
      let gerekceChanged = false;
      for (const m of ALL_META) {
        if (m.k.startsWith('yerel-')) continue;
        if (!isDefaultBundleDoc(m)) {
          await deleteDoc(m.k);
          try { await dbTx('f', 'readwrite', (f) => { f.delete('__hist__:' + m.k); f.delete('__gerekce__:' + m.k); }); } catch { /* ignore */ }
          TARIHCE_CACHE.delete(m.k);
          GEREKCE_CACHE.delete(m.k);
          if (m.k in histSha) { delete histSha[m.k]; histChanged = true; }
          if (m.k in gerekceSha) { delete gerekceSha[m.k]; gerekceChanged = true; }
          PARSED_CACHE.delete(m.k);
          removed++;
        }
      }
      if (histChanged) saveHistSha();
      if (gerekceChanged) saveGerekceSha();
      await refreshMeta();
      toast(removed ? `${removed} ek belge temizlendi; çekirdek paket korundu` : 'Arşiv zaten sade ✓');
      renderSettings();
    };

    $('#fl').onchange = async (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      let lawCount = 0;
      let defterStats = null;
      for (const f of files) {
        if (/\.json$/i.test(f.name)) {
          await importBackupFile(f);
          continue;
        }
        const txt = await f.text();
        if (isDefterMarkdown(txt)) {
          const st = await importDefterMarkdown(txt);
          defterStats = defterStats
            ? {
                hlAdd: defterStats.hlAdd + st.hlAdd,
                hlUpd: defterStats.hlUpd + st.hlUpd,
                noteAdd: defterStats.noteAdd + st.noteAdd,
                linkAdd: defterStats.linkAdd + st.linkAdd,
                linkUpd: defterStats.linkUpd + st.linkUpd,
                skippedLaws: defterStats.skippedLaws + st.skippedLaws,
              }
            : st;
          continue;
        }
        const slug = 'yerel-' + f.name.replace(/\.\w+$/, '');
        await saveDoc(slug, txt, 'yerel-' + Date.now(), { mulga: false, type: 'KANUN' });
        lawCount++;
      }
      await refreshMeta();
      if (defterStats && !lawCount) {
        toast('Not defteri algılandı ve deftere aktarıldı — ' + _formatImportToast(defterStats));
      } else if (defterStats && lawCount) {
        toast(`${lawCount} kanun eklendi · ` + _formatImportToast(defterStats));
      } else if (lawCount) {
        toast(`${lawCount} dosya içe aktarıldı`);
      }
      renderSettings();
    };

    $('#bk-export-k').onclick = () => {
      const data = buildKDefterExport();
      _downloadFile(JSON.stringify(data, null, 1), 'defter.json', 'application/json');
      toast('k uyumlu defter.json indirildi');
    };
    $('#bk-export').onclick = () => {
      const data = { v: 5, exportedAt: new Date().toISOString(), hl, notes, links, kGoc, fav: getFavs(), parasalUser: PR ? PR.getUserData() : null };
      _downloadFile(JSON.stringify(data, null, 2), 'mevzuat-yedek.json', 'application/json');
      toast('Yedek indirildi');
    };
    $('#bk-import').onclick = () => $('#bk-file').click();
    $('#bk-file').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await importBackupFile(f);
      renderSettings();
    };
  }

  // ---- Yönlendirici ----
  async function route() {
    closeSheet();
    scrollTo(0, 0);
    lastValidSel = null;
    sb.hidden = true;
    v.onclick = v.oninput = v.ontouchstart = v.ontouchend = null;
    const { segs, q, fk, tab } = parseHash();
    const isArt = segs[0] === 'l' && segs[1] && segs[2];
    if (!isArt) {
      curArtCtx = null;
      quizMode = false;
      const bar = $('#read-prog');
      if (bar) { bar.hidden = true; bar.style.width = '0%'; }
    }
    if (segs[0] === 'ayar') return renderSettings();
    if (segs[0] === 'defter') return renderNotebook();
    if (segs[0] === 'parasal') {
      const sub = (segs[1] || '').toLowerCase();
      if (sub === 'ydo' || sub === 'hesap') return renderParasalView('', sub);
      return renderParasalView(segs[1] || '', 'sinirlar');
    }
    if (segs[0] === 'l' && segs[1]) {
      const law = await loadLaw(segs[1], true);
      if (!law) { toast('Belge yüklenemedi'); return renderHome(); }
      return segs[2] ? renderArticle(law, segs[2], q, fk) : renderLaw(law, q, tab);
    }
    return renderHome();
  }

  // ---- Üst Çubuk & Klavye Kısayolları ----
  $('#bk').onclick = () => (history.length > 1 && curView !== 'h') ? history.back() : (location.hash = '#/');
  $('#btn-hm').onclick = () => { location.hash = '#/'; };
  $('#btn-qj').onclick = openQuickJump;
  $('#btn-pr').onclick = () => { location.hash = '#/parasal'; };
  $('#btn-nb').onclick = () => { location.hash = '#/defter'; };
  $('#btn-st').onclick = () => { location.hash = '#/ayar'; };

  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openQuickJump();
      return;
    }
    if (e.key === 'Escape') {
      if (!sheetRoot.hidden) {
        e.preventDefault();
        closeSheet();
        return;
      }
      if (!sb.hidden) {
        e.preventDefault();
        getSelection().removeAllRanges();
        lastValidSel = null;
        sb.hidden = true;
        return;
      }
    }
    if (typing || !sheetRoot.hidden) return;
    if (e.key === '/') { e.preventDefault(); openQuickJump(); }
    else if (e.key === '?') { e.preventDefault(); openShortcutsSheet(); }
    else if (e.key === 'P') {
      e.preventDefault();
      location.hash = (curLaw && (curView === 'a' || curView === 'l')) ? '#/parasal/' + encodeURIComponent(curLaw.no) : '#/parasal';
    } else if ((curView === 'a' || curView === 'l') && curLaw) {
      if (e.key === 'c') {
        if (curLaw.cetvelOgeleri && curLaw.cetvelOgeleri.length) openTocSheet(curLaw, curKey, 'cetvel');
        else toast('Bu belgede cetvel bulunamadı');
      } else if (e.key === 'b' || e.key === '.') {
        openTocSheet(curLaw, curKey);
      } else if (curView === 'a') {
        if (e.key === 'ArrowLeft') { const b = $('#dk-pv'); if (b) b.click(); }
        else if (e.key === 'ArrowRight') { const b = $('#dk-nx'); if (b) b.click(); }
        else if (e.key === 't') openHistorySheet(curLaw, curLaw.arts[curLaw.idx[curKey]]);
        else if (e.key === 'G') {
          const art = curLaw.arts[curLaw.idx[curKey]];
          if (!curLaw.mulga && art && !art.cetvel) openGerekceSheet(curLaw, art);
        }
        else if (e.key === 'l' || e.key === 'a') openConnectionsSheet(curLaw, curLaw.arts[curLaw.idx[curKey]]);
        else if (e.key === 'L') openManualLinkSheet(curLaw, curLaw.arts[curLaw.idx[curKey]]);
        else if (e.key === 'n') openNoteEditor(curLaw.f, curKey);
        else if (e.key === 'g') openAppearanceSheet();
        else if (e.key === 'e') {
          const qb = $('#btn-quiz');
          if (qb && !qb.hidden) qb.click();
          else toast('Bu maddede henüz vurgu yok');
        } else if (e.key === 'p') {
          const next = !cfg().parasalOn;
          localStorage.setItem('parasalOn', next ? '1' : '0');
          toast(next ? 'Parasal sınır gösterimi açıldı' : 'Parasal sınır gösterimi kapatıldı');
          const { q: hq, fk: hfk } = parseHash();
          renderArticle(curLaw, curKey, hq, hfk);
        }
      }
    }
  });

  const updateOnlineUi = () => {
    const pill = $('#offline-pill');
    if (pill) pill.hidden = navigator.onLine;
  };
  window.addEventListener('offline', () => {
    updateOnlineUi();
    toast('Çevrimdışı mod — cihazdaki belgeler kullanıma hazır');
    if (curView === 'h') renderHome();
    else if (curView === 's') renderSettings();
  });
  window.addEventListener('online', () => {
    updateOnlineUi();
    toast('İnternet bağlantısı geri geldi');
    if (curView === 's') updatePwaUi();
  });

  window.addEventListener('hashchange', route);
  updateOnlineUi();
  route();
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !swReloaded) {
        swReloaded = true;
        location.reload();
      }
    });
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => {});
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {});
    }
  }
})();
