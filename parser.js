// parser.js — Açık Mevzuat ayrıştırıcı çekirdeği (tarayıcı + Node.js uyumlu)
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MevzuatParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const AL = 'A-Za-zçğıöşüÇĞİÖŞÜ';
  const LET = '[A-Za-zçğıöşüÇĞİÖŞÜâîûÂÎÛ]';
  const OK = { 'geçici': 'gecici', 'ek': 'ek', 'mükerrer': 'mukerrer' };

  // Kısaltma tablosu (kanun no, ad, kısaltma)
  const KIS_TABLO = [
    ['ay', '2709', 'TÜRKİYE CUMHURİYETİ ANAYASASI'],
    ['tck', '5237', 'TÜRK CEZA KANUNU'],
    ['cmk', '5271', 'CEZA MUHAKEMESİ KANUNU'],
    ['tmk', '4721', 'TÜRK MEDENİ KANUNU'],
    ['tbk', '6098', 'TÜRK BORÇLAR KANUNU'],
    ['hmk', '6100', 'HUKUK MUHAKEMELERİ KANUNU'],
    ['ttk', '6102', 'TÜRK TİCARET KANUNU'],
    ['iik', '2004', 'İCRA VE İFLAS KANUNU'],
    ['iyuk', '2577', 'İDARİ YARGILAMA USULÜ KANUNU'],
    ['imk', '2576', 'BÖLGE İDARE MAHKEMELERİ, İDARE MAHKEMELERİ VE VERGİ MAHKEMELERİNİN KURULUŞU VE GÖREVLERİ HAKKINDA KANUN'],
    ['dk', '2575', 'DANIŞTAY KANUNU'],
    ['iş', '4857', 'İŞ KANUNU'],
    ['dmk', '657', 'DEVLET MEMURLARI KANUNU'],
    ['sgk', '5510', 'SOSYAL SİGORTALAR VE GENEL SAĞLIK SİGORTASI KANUNU'],
    ['kvkk', '6698', 'KİŞİSEL VERİLERİN KORUNMASI KANUNU'],
    ['tkhk', '6502', 'TÜKETİCİNİN KORUNMASI HAKKINDA KANUN'],
    ['ktk', '2918', 'KARAYOLLARI TRAFİK KANUNU'],
    ['teb', '7201', 'TEBLİGAT KANUNU'],
    ['av', '1136', 'AVUKATLIK KANUNU'],
    ['aym', '6216', 'ANAYASA MAHKEMESİNİN KURULUŞU VE YARGILAMA USULLERİ HAKKINDA KANUN'],
    ['bam', '5235', 'ADLÎ YARGI İLK DERECE MAHKEMELERİ İLE BÖLGE ADLİYE MAHKEMELERİNİN KURULUŞ, GÖREV VE YETKİLERİ HAKKINDA KANUN'],
    ['kk', '2942', 'KAMULAŞTIRMA KANUNU'],
    ['bk', '5393', 'BELEDİYE KANUNU'],
    ['ohal', '2935', 'OLAĞANÜSTÜ HAL KANUNU'],
    ['sayk', '6085', 'SAYIŞTAY KANUNU'],
    ['sk', '5684', 'SİGORTACILIK KANUNU'],
    ['uk', '2247', 'UYUŞMAZLIK MAHKEMESİNİN KURULUŞ VE İŞLEYİŞİ HAKKINDA KANUN'],
    ['my', '4483', 'MEMURLAR VE DİĞER KAMU GÖREVLİLERİNİN YARGILANMASI HAKKINDA KANUN'],
    ['faiz', '3095', 'KANUNİ FAİZ VE TEMERRÜT FAİZİNE İLİŞKİN KANUN'],
    ['sendika', '6356', 'SENDİKALAR VE TOPLU İŞ SÖZLEŞMESİ KANUNU'],
    ['titrk', '6750', 'TİCARİ İŞLEMLERDE TAŞINIR REHNİ KANUNU'],
    ['spk', '2820', 'SİYASÎ PARTİLER KANUNU'],
    ['mvk', '2839', 'MİLLETVEKİLİ SEÇİMİ KANUNU'],
    ['cbs', '6271', 'CUMHURBAŞKANI SEÇİMİ KANUNU'],
    ['ddk', '2443', 'DEVLET DENETLEME KURULUNA İLİŞKİN BAZI DÜZENLEMELER HAKKINDA KANUN'],
    ['cuk', '6706', 'CEZAÎ KONULARDA ULUSLARARASI ADLİ İŞ BİRLİĞİ KANUNU'],
    ['bds', '4632', 'BİREYSEL EMEKLİLİK TASARRUF VE YATIRIM SİSTEMİ KANUNU'],
    ['vuk', '213', 'VERGİ USUL KANUNU'],
    ['kdv', '3065', 'KATMA DEĞER VERGİSİ KANUNU'],
    ['gvk', '193', 'GELİR VERGİSİ KANUNU'],
    ['kmk', '634', 'KAT MÜLKİYETİ KANUNU'],
    ['cgtik', '5275', 'CEZA VE GÜVENLİK TEDBİRLERİNİN İNFAZI HAKKINDA KANUN'],
    ['pvk', '2559', 'POLİS VAZİFE VE SALAHİYET KANUNU'],
    ['kab', '5326', 'KABAHATLER KANUNU'],
    ['tckk', '5326', 'KABAHATLER KANUNU'],
    ['not', '1512', 'NOTERLİK KANUNU'],
    ['möhuk', '5718', 'MİLLETLERARASI ÖZEL HUKUK VE USUL HUKUKU HAKKINDA KANUN'],
    ['smk', '6769', 'SINAİ MÜLKİYET KANUNU'],
    ['fsek', '5846', 'FİKİR VE SANAT ESERLERİ KANUNU'],
    ['kik', '4734', 'KAMU İHALE KANUNU'],
    ['otv', '4760', 'ÖZEL TÜKETİM VERGİSİ KANUNU'],
    ['cbk', '1', '1 SAYILI CUMHURBAŞKANLIĞI TEŞKİLATI HAKKINDA CUMHURBAŞKANLIĞI KARARNAMESİ', 'CB_KARARNAME'],
    ['cbk2', '2', 'GENEL KADRO VE USULÜ HAKKINDA CUMHURBAŞKANLIĞI KARARNAMESİ', 'CB_KARARNAME'],
    ['cbk3', '3', 'ÜST KADEME KAMU YÖNETİCİLERİ İLE KAMU KURUM VE KURULUŞLARINDA ATAMA USULLERİNE DAİR CUMHURBAŞKANLIĞI KARARNAMESİ', 'CB_KARARNAME'],
    ['cbk4', '4', 'BAKANLIKLARA BAĞLI, İLGİLİ, İLİŞKİLİ KURUM VE KURULUŞLAR İLE DİĞER KURUM VE KURULUŞLARIN TEŞKİLATI HAKKINDA CUMHURBAŞKANLIĞI KARARNAMESİ', 'CB_KARARNAME'],
    ['kit', '233', 'KAMU İKTİSADİ TEŞEBBÜSLERİ HAKKINDA KANUN HÜKMÜNDE KARARNAME', 'KHK'],
    ['humk', '1086', 'HUKUK USULÜ MUHAKEMELERİ KANUNU', 'MULGA'],
    ['cmuk', '1412', 'CEZA MUHAKEMELERİ USULÜ KANUNU', 'MULGA'],
    ['etck', '765', 'TÜRK CEZA KANUNUNUN YÜRÜRLÜKTEN KALDIRILMIŞ HÜKÜMLERİ', 'MULGA'],
    ['ebk', '818', 'BORÇLAR KANUNUNUN YÜRÜRLÜKTEN KALDIRILMIŞ HÜKÜMLERİ', 'MULGA'],
    ['emk', '743', 'TÜRK KANUNU MEDENİSİNİN YÜRÜRLÜKTEN KALDIRILMIŞ HÜKÜMLERİ', 'MULGA'],
    ['ettk', '6762', 'TÜRK TİCARET KANUNUNUN YÜRÜRLÜKTEN KALDIRILAN HÜKÜMLERİ', 'MULGA'],
    ['eiş', '1475', 'İŞ KANUNU', 'KANUN'],
  ];

  const norm = (s) => String(s || '').replace(/[İıI]/g, 'i').toLowerCase();
  const trDusur = (s) => norm(s).replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toSup = (n) => String(n).replace(/\d/g, (d) => SUPD[+d]);

  const _KUCUK = new Set(['ve', 'ile', 'hakkında', 'için', 'veya', 'da', 'de', 'ya']);
  function trTitle(s) {
    if (!s) return '';
    let ilk = true;
    return String(s).replace(new RegExp(`[${AL}]+`, 'g'), (tok) => {
      const lw = tok.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
      if (!ilk && _KUCUK.has(lw)) return lw;
      ilk = false;
      const first = lw[0] === 'i' ? 'İ' : lw[0] === 'ı' ? 'I' : lw[0].toUpperCase();
      return first + lw.slice(1);
    });
  }

  const AB = {};
  const AB_TUR = {};
  const NO_TO_AB = {};
  const NO_TO_TABLO_AD = {};
  const STEMLER = [];
  for (const [kis, no, ad, tur = 'KANUN'] of KIS_TABLO) {
    AB[norm(kis)] = no;
    AB[trDusur(kis)] = no;
    AB_TUR[norm(kis)] = tur;
    AB_TUR[trDusur(kis)] = tur;
    if (tur === 'KANUN' || tur === 'MULGA') {
      if (!NO_TO_AB[no]) NO_TO_AB[no] = kis.toLocaleUpperCase('tr');
      if (!NO_TO_TABLO_AD[no]) NO_TO_TABLO_AD[no] = norm(ad);
    }
    const na = norm(ad);
    if (tur === 'KANUN') {
      if (na.endsWith('kanunu')) STEMLER.push([na.slice(0, -1), no]);
      else if (na.endsWith('anayasasi')) STEMLER.push(['anayasa', no]);
    }
  }
  STEMLER.sort((a, b) => b[0].length - a[0].length);

  const MU_SLUG = /yururlukten-kaldiril|mulga/i;

  const HEAD_RE = /^((?:(?:geçici|ek|mükerrer)\s+)*)madde[\s:\-–—]*(\d+(?:\/[a-zçğıöşü]+)?)/;
  const SON_RE = new RegExp(
    '(?:' +
    '(?:^|\\b)(?:\\d+\\s+)?sayili\\s+kanun(?:a|un|lara)?\\s+(?:ek\\s+ve\\s+değişiklik|işlenemeyen)\\b' +
    '|\\bişlenemeyen\\s+hükümler\\b' +
    '|\\bkanun(?:a|lara)?\\s+ek\\s+ve\\s+değişiklik\\b' +
    '|\\bek\\s+ve\\s+değişiklik\\s+getiren\\b' +
    '|^yürürlüğe\\s+giriş\\s+tarih(?:i|leri|lerini)?\\s*:?$' +
    '|\\byürürlüğe\\s+giriş\\s+tarih(?:i|leri|lerini)\\s+göster(?:ir|en)\\b' +
    '|\\bk(?:hk|ararname)(?:ye|lere)?\\s+ek\\s+ve\\s+değişiklik\\b' +
    ')'
  );
  const BIRIM_RE = /^(?:\S+[ \t]+){0,3}(kitap|kisim|bap|bab|bölüm|fasil|ayirim)[ \t0-9ivxlcdm:.\-–—]*$/;
  const BIRIM_ETIKETLI = /^(?:\S+[ \t]+){0,2}(kitap|kisim|bap|bab|bölüm|fasil|ayirim)[ \t]*[0-9ivxlcdm]*[ \t]*[:\-–—][ \t]*\S/;
  const NOT_RE = /\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/g;
  const NOT_FULL_RE = /^\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)$/;
  const SADECE_MULGA_RE = /^\((?:Mülga|İptal)[^)]*\)$/i;
  const META_RE = /^\s*(?:Kanun\s+Numaras|Kabul\s+Tarihi|Yayımland|Tertip\s*:|Dayandığı|Resm[iî]\s+Gazete)/i;
  const TARIH_RE = /(?<!\d)(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})(?!\d)/g;

  const FN_BR_LINE = /^\s*\[(\d+)\][ \t]*(.*)$/;
  const FN_MD_LINE = /^\s*\[\^(\d+)\]:[ \t]*(.*)$/;
  const FN_PA_LINE = /^\s*\((\d+)\)[ \t]+(.*)$/;
  const FN_REF_ONLY = /^\s*(?:\[\^?\d+\][ \t]*)+$/;

  function maxTarih(s) {
    let best = '';
    TARIH_RE.lastIndex = 0;
    let m;
    while ((m = TARIH_RE.exec(s))) {
      const d = m[3] + m[2].padStart(2, '0') + m[1].padStart(2, '0');
      if (d > best) best = d;
    }
    return best;
  }

  function parseHead(line, gevsek) {
    const s = line.replace(/^[\s#*]+/, '');
    const n = norm(s);
    const m = n.match(HEAD_RE);
    if (!m) return null;
    if (!gevsek && !/^\s*(?:[-–—:.*]|$|\((?:ek|değişik|mülga|iptal|yeniden|başliği)(?![a-zçğıöşüA-ZÇĞİÖŞÜ]))/.test(n.slice(m[0].length))) return null;
    const p = m[1].trim();
    const num = m[2];
    const key = p.split(/\s+/).filter(Boolean).map((x) => OK[x]).join('') + num;
    const rest = s.slice(m[0].length).replace(/^[\s*]*(?:[-–—:.][\s*]*)+/, '').replace(/^[\s*]+/, '');
    return { key, p, num, rest };
  }

  function head(line, gevsek) {
    const h = parseHead(line, gevsek);
    return h ? h.key : null;
  }

  function son(line) {
    const s = line.replace(/^[\s#*]+/, '').trim();
    if (/^\[\^\d+\]:/.test(s)) return true;
    if (!s || s.length > 160) return false;
    const isUpper = s === s.toLocaleUpperCase('tr') && s !== s.toLocaleLowerCase('tr');
    if (/^[a-zçğıöşü]/.test(s) || (!isUpper && (s.endsWith('.') || s.endsWith(')')))) return false;
    return SON_RE.test(norm(s));
  }

  function bodyLine(v) {
    v = v.replace(/[ \t\r]+$/, '');
    if (!v.trim()) return false;
    if (/^\s*\((?:Ek|Değişik|Mülga|İptal|Yeniden)[\s:]/.test(v) || v.endsWith('md.)')) return true;
    if (/^#+\s/.test(v)) return false;
    if (/^\*\*.*\*\*(?:\[\^?\d+\])?$/.test(v) && !/[.:;!?]\*\*(?:\[\^?\d+\])?$/.test(v)) return false;
    if (/(?:kitap|kisim|bap|bab|bölüm|fasil|ayirim)[\s0-9ivxlcdm:.\-]*\**$/.test(norm(v))) return false;
    if (/^[IVXLCDM]+\s*[-–—.]\s*[A-ZÇĞİÖŞÜ]/.test(v)) return false;
    if (/^[A-ZÇĞİÖŞÜ0-9\s\W_]+$/.test(v) && !/[a-zçğıöşü]/.test(v)) return false;
    if (/^([a-zçğıöşü])\1{0,2}\)\s+[A-ZÇĞİÖŞÜ]/.test(v) && v.length <= 80 && v.split(/\s+/).length <= 9 &&
        !/[.;:!?,]["'”’)]*\s*$/.test(v) &&
        !['ve', 'veya', 'ile', 'da', 'de', 'ya', 'ki', 'ise', 'olarak', 'için'].includes(norm(v.split(/\s+/).pop()))) {
      return false;
    }
    if (/:(?:\s*\[\^?\d+\])*\s*\**$/.test(v)) return false;
    if (v.length < 110 && BIRIM_ETIKETLI.test(norm(v))) return false;
    if (/^[A-ZÇĞİÖŞÜ]\)\s*[A-ZÇĞİÖŞÜ]/.test(v) && v.length < 120 && !/[.;:!?,]["'”’)]*\s*$/.test(v)) return false;
    if (/^\s*\\?\(\d+\\?\)/.test(v)) return true;
    if (/[.:;!?]["'”’)]*(?:\s*\[\^?\d+\])*\s*$/.test(v)) return true;
    if (/^\s*(?:[a-zçğıöşüA-ZÇĞİÖŞÜ0-9]+\\?\)|-)\s/.test(v)) return true;
    return v.length > 85;
  }

  function clean(x) {
    return String(x || '')
      .replace(NOT_RE, '')
      .replace(/\*\*|^#+\s*|\\(?=[^\w\s])/g, '')
      .replace(/\s*\[\^?\d+\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function baslikAdayi(l) {
    if (parseHead(l, true) || son(l)) return false;
    const t = l.replace(NOT_RE, '').replace(/\[\^?\d+\]|\*\*/g, '').trim();
    if (!t || t.length > 220 || META_RE.test(t) || /^\d+$/.test(t)) return false;
    if (/^[(\[]|^[a-zçğıöşü0-9]{1,3}\)\s+[a-zçğıöşü0-9]|^-\s|^[A-ZÇĞİÖŞÜ]\)\s+[a-zçğıöşü]/.test(t)) return false;
    if (/[.;!?]["'”’)]*$/.test(t)) return false;
    return true;
  }

  function baslikBirlestir(metin) {
    const ln = metin.split('\n');
    const o = [];
    let i = 0;
    while (i < ln.length) {
      const l = ln[i];
      let j = i + 1;
      while (j < ln.length && !ln[j].trim()) j++;
      let yeni = null;
      if (j < ln.length && j - i <= 4 && l.trim()) {
        const s1 = l.trim(), s2 = ln[j].trim();
        const m = s1.match(/^\**\s*([IVXLCDM]{2,8}|[A-ZÇĞİÖŞÜ])\s*([.\-–—]?)\s*\**$/);
        if (m && (m[2] !== '' || m[1].length >= 2)) {
          if (/^\**[A-ZÇĞİÖŞÜa-zçğıöşü]/.test(s2) && s2.length <= 120 && !parseHead(s2, true) &&
              (/^\**[A-ZÇĞİÖŞÜ]{2,}/.test(s2) || !/[.;!?:]\**$/.test(s2))) {
            yeni = `${m[1]}${m[2] || '.'} ${s2}`;
          }
        }
        if (yeni === null && s1.length <= 72 &&
            /^\**(?:(?:[IVXLCDM]+|[A-ZÇĞİÖŞÜ]|\d{1,2}|[a-zçğıöşü])\\?\.\s+|(?:[IVXLCDM]+|\d{1,2}|[A-ZÇĞİÖŞÜ])\s*[-–—]\s+|[A-ZÇĞİÖŞÜ]\)\s*)?[A-ZÇĞİÖŞÜ].*[a-zçğıöşüA-ZÇĞİÖŞÜ0-9\]*]$/.test(s1) &&
            !s1.startsWith('[') && s1.split(/\s+/).length <= 8 && !parseHead(s1, true) &&
            /^\**[a-zçğıöşü]/.test(s2) && !/^\**[a-zçğıöşü]\)/.test(s2) && s2.length <= 100) {
          yeni = s1 + ' ' + s2;
        }
      }
      if (yeni !== null) {
        ln[j] = yeni;
        i = j;
        continue;
      }
      o.push(l);
      i++;
    }
    return o.join('\n');
  }

  const _ONEK = '(?:(?:Geçici|GEÇİCİ|Ek|EK|Mükerrer|MÜKERRER)[ \\t]+)*';
  const _MADDE = '[Mm][Aa][Dd][Dd][Ee]';
  const _BIRIM = 'KİTAP|KISIM|BAP|BAB|BÖLÜM|FASIL|AYIRIM';

  function prep(md) {
    let t = String(md || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u00ad/g, '');
    t = t.replace(/\\\[(\d+)\\\]/g, '[$1]');
    t = t.replace(/\\[ \t]*(?=\n)/g, '');
    t = t.replace(/\([ \t\n]*(Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)([^()]*)\)/gi,
      (_, a, b) => `(${a}${b.replace(/\s+/g, ' ')})`);
    t = t.replace(new RegExp(`^[ \\t]*(\\**)([${AL}]+(?:[ \\t]+[${AL}]+){0,2})[ \\t]*\\**[ \\t]*\\n+[ \\t]*\\**(${_BIRIM})(?=[ \\t\\n:.\\-–—*]|$)`, 'gmi'), '$1$2 $3');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**)(Geçici|GEÇİCİ|Ek|EK|Mükerrer|MÜKERRER)\\**[ \\t]*\\n+[ \\t]*\\**(${_MADDE}\\b)`, 'gm'), '$1$2 $3');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+)[ \\t]*/[ \\t]*(?:\\n+[ \\t]*)?([${AL}]+)(?=[ \\t\\n:\\-–—.*]|$)`, 'gm'), '$1/$2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?)\\**(?=[ \\t]*\\n+[ \\t]*[-–—:])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?[ \\t]*\\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı))`, 'gmi'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?[ \\t]*[-–—:.*])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+)[ \\t]*\\n+[ \\t]*(\\/[${AL}]+)(?:[ \\t]*\\n+[ \\t]*([-–—:]+))?`, 'gm'),
      (_, a, b, c) => `${a}${b} ${c || ''}`);
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+(?:\\/[${AL}]+)?)[ \\t]*\\n+[ \\t]*([-–—:])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`^([^\\n]+)((?:[ \\t]*\\n+[ \\t]*\\[\\^?\\d+\\])+)[ \\t]*(?=(?:[ \\t]*\\n)+[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t:\\-–—]+\\d+)`, 'gm'),
      (_, a, b) => a + b.replace(/\s+/g, ' '));
    t = t.replace(new RegExp(`^([ \\t]*(?:[IVXLCDM]+|\\d+|[A-ZÇĞİÖŞÜ])[.)\\-–—][^\\n:]+:)[ \\t]+((?:(?:Geçici|GEÇİCİ|Ek|EK)[ \\t]+)?${_MADDE}[ \\t]+\\d+)`, 'gm'), '$1\n\n$2');
    const ln = t.split('\n');
    let kes = ln.length;
    for (let x = 0; x < ln.length; x++) {
      if (son(ln[x])) { kes = x; break; }
    }
    const bas = baslikBirlestir(ln.slice(0, kes).join('\n'));
    return kes < ln.length ? bas + '\n' + ln.slice(kes).join('\n') : bas;
  }

  function fnMetinTemizle(parts) {
    const outParas = [];
    let buf = [];
    for (const p of parts) {
      const s = p.trim();
      if (!s) {
        if (buf.length) { outParas.push(buf.join(' ')); buf = []; }
      } else {
        buf.push(s);
      }
    }
    if (buf.length) outParas.push(buf.join(' '));
    return outParas.map((txt) => txt
      .replace(/\s+/g, ' ')
      .replace(/\*\*/g, '')
      .replace(/\\([().\[\]])/g, '$1')
      .replace(/==(?:[RGSMC0]::)?/g, '')
      .trim()
    ).filter(Boolean).join('\n');
  }

  function fnBlokBaslangici(lines, end) {
    const ms = [];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(FN_BR_LINE);
      if (m) ms.push([i, parseInt(m[1], 10)]);
    }
    if (!ms.length) return null;
    const ones = [];
    for (let idx = 0; idx < ms.length; idx++) if (ms[idx][1] === 1) ones.push(idx);
    if (ones.length) {
      const idx = ones[ones.length - 1];
      const sIdx = ms[idx][0];
      const seq = ms.slice(idx).map((x) => x[1]);
      let artan = true;
      for (let k = 0; k < seq.length - 1; k++) if (seq[k + 1] <= seq[k]) { artan = false; break; }
      let basSonra = false;
      for (let k = sIdx + 1; k < lines.length; k++) if (parseHead(lines[k])) { basSonra = true; break; }
      if (seq.length >= 2 && (artan || (sIdx >= end && seq[seq.length - 1] >= seq.length - 2)) && (sIdx >= end || !basSonra)) {
        return sIdx;
      }
      if (seq.length === 1 && !basSonra) {
        if (sIdx >= end || /(?<!\\)\[1\]/.test(lines.slice(0, sIdx).join('\n'))) return sIdx;
      }
    }
    if (end < lines.length) {
      const after = ms.filter((x) => x[0] >= end);
      if (after.length >= 2) {
        let k = after.length - 1;
        while (k > 0 && after[k - 1][1] < after[k][1]) k--;
        if (after.length - k >= 2) return after[k][0];
      }
    }
    return null;
  }

  function fnParse(lines, end) {
    const br = {};
    const n = lines.length;
    // 1) Pandoc [^n]:
    let i = 0;
    while (i < n) {
      const m = lines[i].match(FN_MD_LINE);
      if (!m) { i++; continue; }
      const num = String(parseInt(m[1], 10));
      const parts = m[2].trim() ? [m[2]] : [];
      let j = i + 1;
      while (j < n) {
        const lj = lines[j];
        if (FN_MD_LINE.test(lj)) break;
        if (!lj.trim()) {
          if (j + 1 < n && /^(?: {4}|\t)\S/.test(lines[j + 1])) { parts.push(''); j++; continue; }
          break;
        }
        if (parseHead(lj)) break;
        parts.push(lj.trim());
        j++;
      }
      const txt = fnMetinTemizle(parts);
      if (txt.length > 5) br[num] = txt;
      i = j;
    }

    // 2) Belge sonu [n] dipnot bloğu
    const fnStart = fnBlokBaslangici(lines, end);
    if (fnStart !== null) {
      i = fnStart;
      while (i < n) {
        const m = lines[i].match(FN_BR_LINE);
        if (!m) { i++; continue; }
        const num = String(parseInt(m[1], 10));
        const parts = m[2].trim() ? [m[2]] : [];
        let j = i + 1;
        while (j < n) {
          const lj = lines[j];
          if (FN_BR_LINE.test(lj)) break;
          parts.push(lj);
          j++;
        }
        const txt = fnMetinTemizle(parts);
        if (txt.length > 5) br[num] = txt;
        i = j;
      }
    }

    if (Object.keys(br).length) return { fn: br, fnStart };

    // 3) Yedek (n) biçimi (yalnızca [n] / [^n]: yoksa ve end sonrasında)
    const pa = {};
    i = end;
    while (i < n) {
      const m = lines[i].match(FN_PA_LINE);
      if (!m) { i++; continue; }
      const num = String(parseInt(m[1], 10));
      const parts = m[2].trim() ? [m[2]] : [];
      let j = i + 1;
      while (j < n) {
        const lj = lines[j];
        if (FN_PA_LINE.test(lj) || parseHead(lj) || !lj.trim()) break;
        parts.push(lj.trim());
        j++;
      }
      const txt = fnMetinTemizle(parts);
      if (txt.length > 5 && !/^(?:#+\s*)?(?:(?:Geçici|Ek|Mükerrer)\s+)?Madde\s+\d+/i.test(txt)) {
        pa[num] = txt;
      }
      i = j;
    }
    return { fn: pa, fnStart };
  }

  const NOT_LET = `(?!${LET})`;
  const PAREN_REF_LA = `(?!\\s*(?:numaral[ıiİ]|say[ıiİ]l[ıiİ]|nolu|['’]?(?:[iİ]?nc[iİ]|ı?nc[ıI]|u?ncu|ü?ncü))${NOT_LET})`;
  const INLINE_NOT_BAS = new RegExp(
    '^\\((?:' +
    `ek\\s+(?:cümle(?:ler)?|son\\s+cümle|ibare(?:ler)?|kelime(?:ler)?|sözcük(?:ler)?|parantez)` +
    `|(?:değişik|mülga|iptal|yeniden(?:\\s+düzenle(?:me|nen))?)\\s+(?:(?:${norm('ikinci|üçüncü|dördüncü|beşinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu|son')})\\s+)?(?:cümle(?:ler)?|ibare(?:ler)?|kelime(?:ler)?|sözcük(?:ler)?|parantez)` +
    `)${NOT_LET}`
  );
  const FIKRA_NOT_BAS = new RegExp(`^\\((?:ek|değişik|mülga|iptal|yeniden(?:\\s+düzenle(?:me|nen))?)\\s+(?:[^\\s)]+\\s+)?fikra${NOT_LET}`);
  const NOT_BAS = /^\((?:değişik|ek|mülga|iptal|yeniden)[^)]*\)/;
  const PARA_BASLA = new RegExp(`^(?:\\(\\d+\\)${PAREN_REF_LA}|\\((?:Değ[iİ]ş[iİ]k|Ek|Mülga|[iİ]ptal|Yen[iİ]den)[^)]*\\)|[${AL}0-9]{1,3}\\)\\s|\\d+\\s*[-–—]\\s|[IVXLCDM]+\\.\\s|[-*]\\s)`, 'i');
  const TEK_NUM = new RegExp(`^(?:\\(\\d+\\)|\\d{1,2}\\.|[${AL}]\\))$`);
  const ITEM_BAS = new RegExp(`^(?:\\(\\d+\\)${PAREN_REF_LA}|\\d{1,2}\\.(?:\\s|$)|[${AL}0-9]{1,3}\\)(?:\\s|$)|\\d+\\s*[-–—]\\s|[IVXLCDM]+(?:\\.|\\s*[-–—])\\s|[-*]\\s)`, 'i');
  const LIST_ITEM_BAS = new RegExp(`^(?:[${AL}0-9]{1,3}\\)\\s|\\d{1,2}\\.\\s|[IVXLCDM]+(?:\\.|\\s*[-–—])\\s|[-*]\\s)`);
  const ELL_SON = /\(\s*(?:\.{2,3}|…)\s*\)(?:\s*(?:\[\^?\d+\]|\d{1,3}))*$/;
  const INLINE_NOT_SON = new RegExp(
    `\\((?<ic>(?:ek|değişik|mülga|iptal|yeniden(?:\\s+düzenle(?:me|nen))?)\\s+` +
    `(?:(?:${norm('birinci|ikinci|üçüncü|dördüncü|beşinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu|son')})\\s+)?` +
    `(?:cümle(?:ler)?|ibare(?:ler)?|kelime(?:ler)?|sözcük(?:ler)?|parantez)[^)]*)\\)` +
    `(?:\\s*(?:\\[\\^?\\d+\\]|\\d{1,3}))*$`
  );
  const ELL_BAS = /^\(\s*(?:\.{2,3}|…)\s*\)/;
  const MULGA_FIKRA_ELL = /^\s*(?:\((?:mülga|iptal)[^)]*fikra[^)]*\)\s*)+\(\s*(?:\.{2,3}|…)\s*\)(?:\s*(?:\[\^?\d+\]|\d{1,3}))*$/;
  const MULGA_FIKRA_TEK = /^\s*(?:(?:\(\d+\)|\d{1,2}\.)\s*)?(?:\((?:(?:ek|değişik)[^)]*;\s*)?(?:mülga|iptal)[^)]*(?:fikra|madde)[^)]*\)\s*)+(?:\(\s*(?:\.{2,3}|…)\s*\)\s*)?(?:\[\^?\d+\]|\d{1,3})*\s*$/;
  const NOT_SATIR_RE = new RegExp(`^(?:(?<num>(?:\\(\\d+\\)|\\d{1,2}\\.|[${AL}]\\)))\\s*)?(?<notlar>(?:\\((?:${norm('ek|değişik|mülga|iptal|yeniden|başlığı')})[^)]*\\)\\s*)+)(?:\\[\\^?\\d+\\]\\s*|\\d{1,3}\\s*)*$`);
  const PAREN_REF_BAS = new RegExp(`^\\(\\d+\\)\\s*(?:${norm('numaralı|sayılı|nolu')}|['’]?(?:i?nci|u?ncu|ü?ncü))${NOT_LET}`);
  const BENT_REF_BAS = /^\([a-zçğıöşü]\)(?:,\s*\([a-zçğıöşü]\)|\s+(?:ve|veya|ile|ya\s+da)\s+\([a-zçğıöşü]\))*\s+ben[dt]/;
  const FN_ONLY_BLK = /^(?:\[\^?\d+\][ \t]*)+$/;
  const TURKCE_YUKLEM_SON = new RegExp(`(?:${norm('düzenlenir|uygulanır|yapılır|verilir|edilir|olur|sayılır|bulunur|bulunmaz|alınır|ödenir|konulur|kurulur|tutulur|görülür|aranmaz|edilemez|verilemez|olamaz|geçemez|başlar|biter|girer|yürütür|yaptırılır|yetkilidir|saklıdır|zorundadır|mecburdur|tabidir|yükümlüdür|sorumludur|bağlıdır|kesindir|geçerlidir|mümkündür|gerekir|gerektirir|kalır|çıkarılır|kesilir|öngörülür|belirlenir|gösterilir|istenebilir|hükmolunur|cezalandırılır|kaldırılmıştır|eklenmiştir|değiştirilmiştir')})$`);
  const SADECE_MULGA_NORM = /^\((?:mülga|iptal)[^)]*\)$/;
  const NOT_RE_NORM = new RegExp(`\\((?:${norm('ek|değişik|mülga|iptal|yeniden|başlığı')})[^)]*\\)`, 'g');

  function notSatirDurumu(s) {
    const sTemiz = norm(s.replace(/\*\*/g, '')).trim();
    const m = sTemiz.match(NOT_SATIR_RE);
    if (!m || !m.groups) return null;
    const notlar = m.groups.notlar.match(NOT_RE_NORM);
    if (!notlar || !notlar.length) return null;
    const sonN = notlar[notlar.length - 1];
    const lastIsMulga = SADECE_MULGA_NORM.test(sonN) && !/yeniden|değişik/.test(sonN);
    return { hasNum: Boolean(m.groups.num), lastIsMulga };
  }

  function paraSonTemiz(s) {
    return s.replace(/\*\*/g, '').replace(/(?:\s*\[\^?\d+\])+\s*$/, '').trim();
  }

  function temizlePara(p) {
    return p
      .replace(/\*\*/g, '')
      .replace(/\x0c/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\\([^\w\s\\])/g, '$1')
      .replace(/^#+[ \t]*/, '')
      .replace(/==(?:[RGSMC0]::)?/g, '')
      .trim();
  }

  function paras(satirlar) {
    let t = satirlar.join('\n');
    t = t.replace(/(^|[ \t])([A-ZÇĞİÖŞÜa-zçğıöşü])\n([a-zçğıöşü]{2,})/gm, '$1$2$3');
    t = t.replace(/(^|[ \t])ve\nya(?=[ \t\n.,;:!?]|$)/gm, '$1veya');
    t = t.replace(/(^|[ \t])\(\n(\d{1,2}\))/gm, '$1($2');
    t = t.replace(/^(\d{1,2})[ \t]+\.(?=[ \t]|$)/gm, '$1.');
    const out = [];
    let buf = '';
    for (let line of t.split('\n')) {
      line = line.trim();
      if (/^[-–—]{3,}$/.test(line)) continue;
      if (!line) {
        if (buf) { out.push(buf); buf = ''; }
        continue;
      }
      const nline = norm(line);
      if (buf && INLINE_NOT_BAS.test(nline)) {
        buf = buf + ' ' + line;
        continue;
      }
      if (NOT_BAS.test(nline)) {
        if (!buf || TEK_NUM.test(buf) || notSatirDurumu(buf) !== null || /[.;:!?…"'”’]\s*$/.test(paraSonTemiz(buf))) {
          if (buf) out.push(buf);
          buf = line;
        } else {
          buf = buf + ' ' + line;
        }
        continue;
      }
      if (PARA_BASLA.test(line)) {
        if (buf) out.push(buf);
        buf = line;
        continue;
      }
      buf = buf ? buf + ' ' + line : line;
    }
    if (buf) out.push(buf);

    const res = [];
    for (const p of out) {
      if (!res.length) {
        res.push(p);
        continue;
      }
      const prev = res[res.length - 1];
      const np = norm(p);
      // 1. Yalnız dipnot referansı bloğu
      if (FN_ONLY_BLK.test(p)) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 2. Tek başına fıkra/bent numarası "(1)" / "2." / "a)"
      if (TEK_NUM.test(prev) && !ITEM_BAS.test(p)) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 3. Başlık/not satırı ile gövdesinin veya art arda değişiklik notlarının birleştirilmesi
      const ns = notSatirDurumu(prev);
      if (ns !== null && !ITEM_BAS.test(p)) {
        if (!ns.lastIsMulga) {
          if (NOT_SATIR_RE.test(norm(p.replace(/\*\*/g, '')).trim())) {
            if (ns.hasNum || !FIKRA_NOT_BAS.test(np)) {
              res[res.length - 1] = prev + ' ' + p;
              continue;
            }
          } else if (!FIKRA_NOT_BAS.test(np)) {
            res[res.length - 1] = prev + ' ' + p;
            continue;
          }
        } else if (ns.hasNum && new RegExp(`^\\((?:yeniden|değişik)${NOT_LET}`).test(np) && !FIKRA_NOT_BAS.test(np)) {
          res[res.length - 1] = prev + ' ' + p;
          continue;
        }
      }
      // 4. Kaldırılmış ibare (…) [N] sonrası devam
      const prevNb = prev.replace(/\*\*/g, '').trim();
      const prevNbNorm = norm(prevNb);
      if (ELL_SON.test(prevNb) && !MULGA_FIKRA_ELL.test(prevNbNorm) && !ITEM_BAS.test(p) && !FIKRA_NOT_BAS.test(np)) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 4b. Satır içi değişiklik/ek cümle notu ile biten paragrafın devam cümlesi
      const mIn = prevNbNorm.match(INLINE_NOT_SON);
      if (mIn && mIn.groups && !ITEM_BAS.test(p) && !FIKRA_NOT_BAS.test(np)) {
        const sonIc = mIn.groups.ic.split(';').pop().trim();
        const sonMulga = new RegExp(`^(?:mülga|iptal)${NOT_LET}`).test(sonIc);
        if ((!sonMulga && !NOT_BAS.test(np)) || (sonMulga && ELL_BAS.test(p))) {
          res[res.length - 1] = prev + ' ' + p;
          continue;
        }
      }
      // 5. Boş satır sonrası satır içi (Ek cümle / Değişik cümle / Mülga cümle / Ek ibare) devamı
      if (INLINE_NOT_BAS.test(np) && !MULGA_FIKRA_TEK.test(prevNbNorm) && !/:\s*$/.test(paraSonTemiz(prev))) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 6. Cümle içi "(N) numaralı / sayılı ..." atıfının boş satırla bölünmesi
      if (PAREN_REF_BAS.test(np) && !/[.;:!?…"'”’]\s*$/.test(paraSonTemiz(prev))) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      if (BENT_REF_BAS.test(np) && p.length >= 25 && /[a-zçğıöşü]/.test(paraSonTemiz(prev)) && !/[.;:!?…"'”’,\]]\s*$/.test(paraSonTemiz(prev))) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 7. Cümle ortası küçük harfle devam eden boş satır kırılması
      const pt = paraSonTemiz(prev);
      const ptNd = /^\(\d+\)\s+\d+$/.test(pt) ? pt : pt.replace(/(?:\s+\d{1,3})+$/, '').trim();
      if (/^[a-zçğıöşü]/.test(p) && !ITEM_BAS.test(p) && /[a-zçğıöşü]/.test(pt) && !/[.;:!?…"'”’]\s*$/.test(ptNd)) {
        if (!(LIST_ITEM_BAS.test(prev) && ptNd.endsWith(','))) {
          res[res.length - 1] = prev + ' ' + p;
          continue;
        }
      }
      // 8. Özel isim başlangıcı nedeniyle büyük harfle devam eden cümle ortası kırılma (muhafazakâr)
      const openParen = (prev.match(/\(/g) || []).length > (prev.match(/\)/g) || []).length;
      const openQuote = ((prev.match(/"/g) || []).length % 2) === 1;
      const prevProseOpen = (
        pt.length >= 25 &&
        /[a-zçğıöşü]/.test(pt) &&
        !(/^[A-Za-zÇĞİÖŞÜçğıöşü0-9]{1,2}\)\s/.test(pt) && pt.length < 65) &&
        !/^\((?!\d+\))[^)]+\)\s+[A-ZÇĞİÖŞÜ][^.]{1,45}$/.test(pt) &&
        !/[.;:!?…"'”’)\]]\s*(?:\d{1,3}\s*)*$/.test(pt) &&
        !pt.endsWith(',') &&
        !TURKCE_YUKLEM_SON.test(norm(ptNd))
      );
      if ((openParen || openQuote || prevProseOpen) &&
          /^[A-ZÇĞİÖŞÜ]/.test(p) &&
          /[a-zçğıöşü]/.test(p) &&
          !ITEM_BAS.test(p) &&
          !NOT_BAS.test(np) &&
          !/^[^.]{1,45}\s*:/.test(p) &&
          (p.length >= 25 || /[.!?]\s*(?:\[\^?\d+\]\s*)*$/.test(p))) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      // 8b. Numaralı fıkra "(N) ..." açık uçlu satır devamı (kısa başlangıç, tarih/sayı, tırnak veya bent atfı)
      if (/^\(\d+\)\s+/.test(ptNd) &&
          notSatirDurumu(prev) === null &&
          !/[.;:!?…"'”’)\]]$/.test(ptNd) &&
          !TURKCE_YUKLEM_SON.test(norm(ptNd)) &&
          !ITEM_BAS.test(p) &&
          !NOT_BAS.test(np) &&
          !/^[^.]{1,45}\s*:\s*\S/.test(p) &&
          ((!ptNd.endsWith(',') && /^[A-ZÇĞİÖŞÜa-zçğıöşü0-9“"'(]/.test(p)) ||
           (ptNd.endsWith(',') && /^\d/.test(p)))) {
        res[res.length - 1] = prev + ' ' + p;
        continue;
      }
      res.push(p);
    }
    return res.map(temizlePara).filter(Boolean);
  }

  const OUT_RES = [
    /^([IVXLCDM]+|[A-ZÇĞİÖŞÜ]|\d{1,2}|[a-zçğıöşü])\\?\.[ \t]+(?=\S)/,
    /^([IVXLCDM]+|\d{1,2}|[A-ZÇĞİÖŞÜ])[ \t]*[-–—][ \t]+(?=\S)/,
    /^([A-ZÇĞİÖŞÜ])\)[ \t]*(?=\S)/,
    /^(([a-zçğıöşü])\2{0,2})\)[ \t]+(?=[A-ZÇĞİÖŞÜ])/,
  ];
  function outlineMatch(it) {
    for (const rx of OUT_RES) {
      const m = it.match(rx);
      if (m) return [m[1], m[0].length];
    }
    return null;
  }
  function outlineSeviye(tok) {
    if (/^\d{1,2}$/.test(tok)) return 6;
    if (/^([a-zçğıöşü])\1{0,2}$/.test(tok)) return 6 + tok.length;
    if (/^[IVXLCDM]+$/.test(tok) && (tok.length > 1 || 'IVX'.includes(tok))) return 5;
    return 4;
  }
  function birimSeviye(tur) {
    return { kitap: 1, kisim: 2, bap: 2, bab: 2, 'bölüm': 3, ayirim: 3, fasil: 3 }[tur] || 4;
  }

  function baslikSatirlari(lines, end) {
    const zor = new Set();
    for (let hi = 0; hi < end; hi++) {
      if (!parseHead(lines[hi])) continue;
      let j = hi - 1;
      while (j >= 0 && !lines[j].trim()) j--;
      if (j < 0) continue;
      if ((j === hi - 1 || j === 0 || !lines[j - 1].trim()) && baslikAdayi(lines[j])) zor.add(j);
    }
    return zor;
  }

  function parse(md) {
    const t = prep(md);
    const L = t.split('\n');
    let end = L.length;
    for (let i = 0; i < L.length; i++) {
      if (son(L[i])) { end = i; break; }
    }
    const { fn, fnStart } = fnParse(L, end);
    if (fnStart !== null && fnStart < end) end = fnStart;

    const zorunlu = baslikSatirlari(L, end);
    const arts = [];
    const seen = new Set();
    const nodes = [];
    const stack = {};
    const pre = [];
    let pend = [];
    let cur = null;
    const genelFns = new Set();

    const flushPend = () => {
      if (pend.length) {
        (cur ? cur.lines : pre).push(...pend);
        pend = [];
      }
    };

    for (let i = 0; i < end; i++) {
      const l = L[i];
      const h = parseHead(l);
      if (h) {
        const rawItems = [];
        for (const x of pend) {
          if (!x.trim()) continue;
          if (FN_REF_ONLY.test(x) && rawItems.length) rawItems[rawItems.length - 1] += ' ' + x.trim();
          else rawItems.push(x);
        }
        const items = rawItems.map((x) => [
          clean(x),
          (x.match(/\[\^?(\d+)\]/g) || []).map((n) => String(parseInt(n.replace(/\D/g, ''), 10))),
        ]);
        pend = [];
        let node = null, buf = [], sonAnahat = null;

        const kapatBuf = (hedef) => {
          for (const [it, fns_] of buf) {
            if (hedef) hedef.txt += (hedef.txt.includes(': ') ? ' ' : ': ') + it;
            else if (!arts.length && fns_.length) fns_.forEach((f) => genelFns.add(f));
          }
          buf = [];
        };
        const yeniDugum = (lv, it, anahat, fns_) => {
          kapatBuf(node);
          node = { t: 'H', lvl: lv, txt: it };
          if (anahat && fns_ && fns_.length) node._fns = [...fns_];
          nodes.push(node);
          for (const k of Object.keys(stack)) if (+k >= lv) delete stack[k];
          stack[lv] = node;
          sonAnahat = anahat ? node : null;
        };

        for (const [it, fns_] of items) {
          if (!it || META_RE.test(it)) {
            if (!arts.length && fns_.length) fns_.forEach((f) => genelFns.add(f));
            continue;
          }
          let b = it.length < 85 ? norm(it).match(BIRIM_RE) : null;
          if (!b && it.length < 110) b = norm(it).match(BIRIM_ETIKETLI);
          const om = it.length < 160 ? outlineMatch(it) : null;
          if (b) yeniDugum(birimSeviye(b[1]), it, false);
          else if (/^(?:ek|geçici|mükerrer)\s+maddeler?\s*:?$/.test(norm(it))) {
            for (const k of Object.keys(stack)) delete stack[k];
            yeniDugum(1, it, false);
          } else if (om) yeniDugum(outlineSeviye(om[0]), it, true, fns_);
          else { buf.push([it, fns_]); sonAnahat = null; }
        }

        let title = '', titleFns = [];
        if (buf.length) [title, titleFns] = buf.pop();
        kapatBuf(node);
        if (!title && sonAnahat && node === sonAnahat) {
          const om = outlineMatch(sonAnahat.txt);
          title = om ? sonAnahat.txt.slice(om[1]).trim() : sonAnahat.txt;
          titleFns = sonAnahat._fns || [];
          const ni = nodes.indexOf(sonAnahat);
          if (ni >= 0) nodes.splice(ni, 1);
          for (const k of Object.keys(stack)) if (stack[k] === sonAnahat) delete stack[k];
        }
        if (sonAnahat) delete sonAnahat._fns;

        const sec = Object.keys(stack).sort((a, b) => +a - +b).map((k) => stack[k].txt);
        const art = { k: h.key, title, titleFns: [...new Set(titleFns)], sec, lines: [], paras: [], fns: [], sondeg: '' };
        if (seen.has(h.key)) {
          cur = art; // yinelenen madde: at
          if (h.rest) cur.lines.push(h.rest);
          continue;
        }
        seen.add(h.key);
        arts.push(art);
        nodes.push({ t: 'M', key: h.key });
        cur = art;
        if (h.rest) cur.lines.push(h.rest);
        continue;
      }

      const s = l.trim();
      if (!s) {
        if (pend.length) pend.push('');
        else if (cur) cur.lines.push('');
        else pre.push('');
        continue;
      }
      if (FN_REF_ONLY.test(l)) {
        if (pend.some((x) => x.trim())) pend.push(l);
        else if (cur) {
          while (cur.lines.length && !cur.lines[cur.lines.length - 1].trim()) cur.lines.pop();
          cur.lines.push(l);
        } else pre.push(l);
        continue;
      }
      if (!zorunlu.has(i) && bodyLine(l)) {
        flushPend();
        (cur ? cur.lines : pre).push(l);
      } else {
        pend.push(l);
      }
    }

    if (cur) {
      for (const x of pend) if (!BIRIM_RE.test(norm(x.trim()))) cur.lines.push(x);
    }
    for (const x of pre) {
      const ms = x.match(/\[\^?(\d+)\]/g);
      if (ms) ms.forEach((n) => genelFns.add(String(parseInt(n.replace(/\D/g, ''), 10))));
    }
    // Giriş metni (örn. Anayasa Başlangıç)
    const preBody = pre.filter((x) => x.trim() && !META_RE.test(x) && bodyLine(x));
    if (preBody.reduce((a, b) => a + b.length, 0) > 400 && arts.length) {
      const g = {
        k: 'giris', title: 'Başlangıç', titleFns: [], sec: [],
        lines: pre.filter((x) => !x.trim() || (bodyLine(x) && !META_RE.test(x))),
        paras: [], fns: [], sondeg: '',
      };
      arts.unshift(g);
      nodes.unshift({ t: 'M', key: 'giris' });
    }

    const idx = {};
    arts.forEach((a, i) => {
      idx[a.k] = i;
      a.paras = paras(a.lines);
      const refSet = new Set(a.titleFns);
      for (const p of a.paras) {
        const ms = p.match(/\[\^?(\d+)\]/g);
        if (ms) ms.forEach((n) => refSet.add(String(parseInt(n.replace(/\D/g, ''), 10))));
      }
      a.fns = [...refSet].sort((x, y) => +x - +y);
      let best = '';
      for (const p of a.paras) {
        NOT_RE.lastIndex = 0;
        let nm;
        while ((nm = NOT_RE.exec(p))) {
          const d = maxTarih(nm[0]);
          if (d > best) best = d;
        }
      }
      for (const k of a.fns) {
        if (fn[k]) {
          const d = maxTarih(fn[k]);
          if (d > best) best = d;
        }
      }
      a.sondeg = best;
    });

    const genelFnsArr = [...genelFns].filter((x) => fn[x]).sort((x, y) => +x - +y);
    return { arts, fn, idx, nodes, genelFns: genelFnsArr };
  }

  // ---- Madde anahtarı & etiketi ----
  const etiket = (k) => {
    if (k === 'giris') return 'Başlangıç';
    const m = String(k).match(/^((?:gecici|ek|mukerrer)*)(.*)$/);
    if (!m) return 'Madde ' + k;
    const on = m[1].replace(/gecici/g, 'Geçici ').replace(/ek/g, 'Ek ').replace(/mukerrer/g, 'Mükerrer ');
    return on + 'Madde ' + m[2].toUpperCase();
  };

  const anahtar = (t) => {
    t = norm(t).replace(/\s+/g, '').replace(/geci\u0307ci/g, 'geçici');
    if (t === 'giris' || t === 'giriş' || t === 'başlangıç' || t === 'baslangic') return 'giris';
    const m = t.match(/^(ek|e|geçici|gecici|g|mükerrer|mukerrer)[./:-]?(\d+(?:\/[a-zçğıöşü]+)?)$/);
    if (m) return ({ e: 'ek', ek: 'ek', g: 'gecici', 'geçici': 'gecici', gecici: 'gecici' }[m[1]] || 'mukerrer') + m[2];
    return /^\d+(?:\/[a-zçğıöşü]+)?$/.test(t) ? t : null;
  };

  // Fıkra ve bent haritası
  const FIKRA_PAR_RE = /^\s*(?:\((?:Ek|Değişik|Mülga|İptal|Yeniden)[^)]*\)\s*)*\((\d+)\)/;
  const FIKRA_NOK_RE = /^\s*(?:\((?:Ek|Değişik|Mülga|İptal|Yeniden)[^)]*\)\s*)*(\d{1,2})\.(?:\s|$)/;
  const BENT_RE = new RegExp(`^\\s*([${AL}])\\)\\s`);

  function fikraHaritasi(ps) {
    const hasPar = ps.some((p) => FIKRA_PAR_RE.test(p));
    const fRx = hasPar ? FIKRA_PAR_RE : FIKRA_NOK_RE;
    const has = hasPar || ps.some((p) => FIKRA_NOK_RE.test(p));
    const out = [];
    let cf = 0;
    for (const p of ps) {
      const fm = p.match(fRx);
      const bm = p.match(BENT_RE);
      if (fm) { cf = parseInt(fm[1], 10); out.push([cf, '']); }
      else if (bm) out.push([cf, bm[1].toLowerCase()]);
      else if (has || /^\s*\((?:Ek|Değişik|Mülga)\s+(?:cümle|ibare|bent)/.test(p)) out.push([cf, '']);
      else { cf++; out.push([cf, '']); }
    }
    return out;
  }

  // ---- İç ve Dış Atıf Çözümleyici (k betiğindeki ctx_ext + atiflar karşılığı) ----
  const L_ORD = `[iuü]?nc[iuü](?!${LET})`;
  const L_NUM = `\\d{1,4}(?!\\d)(?:\\/[a-zçğıöşü]{1,2}(?!${LET}))?`;
  const L_ITEM = `(?:(?:ek|geçici|mükerrer)\\s+)?${L_NUM}(?:\\s*['’]?\\s*${L_ORD})?`;
  const L_FNR = `(?:\\s*\\[\\^?\\d+\\])*`;
  const L_SEP = `(?:\\s*,\\s*|\\s+(?:ve|veya|ile|ila|ya\\s+da)\\s+|\\s*[-–—]\\s*)`;
  const L_LIST = new RegExp(`(?<![\\w/.,\\-–—\\[])(${L_ITEM}${L_FNR}(?:${L_SEP}${L_ITEM}${L_FNR})*)\\s+madde${LET}*`, 'g');
  const L_ITEM_RE = new RegExp(`(?<![\\[\\^0-9/])((?:(ek|geçici|mükerrer)\\s+)?(${L_NUM}))(?:\\s*['’]?\\s*(${L_ORD}))?`, 'g');
  const L_EK_RE = new RegExp(`(?<!\\w)(ek|geçici|mükerrer)\\s+madde\\s*[:\\-–]?\\s*(${L_NUM})`, 'g');
  const L_TOK = new RegExp(`(?<!\\w)(?:(\\d+)\\s+sayili(?!${LET})|(anayasa|kanun(?!i(?!${LET})|î)|kararname|khk|cbk)${LET}*)`, 'g');
  const PM = { ek: 'ek', 'geçici': 'gecici', 'mükerrer': 'mukerrer' };

  function ctxExt(n, pos, selfNo) {
    let seg = n.slice(Math.max(0, pos - 500), pos);
    seg = seg.replace(/\((?:ek|değişik|mülga|iptal|yeniden|başlığı)[^)]*\)/g, '');
    const lastSent = seg.search(/[.!?]\s+[^.!?]*$/);
    if (lastSent >= 0) seg = seg.slice(lastSent + 2);
    let state = 'int', last = null, pend = null, extNo = null;
    L_TOK.lastIndex = 0;
    let m;
    while ((m = L_TOK.exec(seg))) {
      const sayi = m[1], noun = m[2], st = m.index;
      if (sayi) {
        pend = sayi;
        state = (sayi === String(selfNo)) ? 'int' : 'ext';
        last = state;
        extNo = state === 'int' ? null : sayi;
        continue;
      }
      const before = seg.slice(0, st);
      if (new RegExp(`(?:^|[\\W\\d_])(?:bu|isbu|işbu)\\s+(?:${LET}+\\s+){0,3}$`).test(before)) {
        state = 'int'; last = 'int'; pend = null; extNo = null;
      } else if (new RegExp(`(?:^|[\\W\\d_])(?:ayni|anilan|adi\\s+geçen|sözü\\s+edilen)\\s+(?:${LET}+\\s+){0,2}$`).test(before)) {
        state = last || 'ext';
      } else if (pend) {
        pend = null;
      } else if (noun === 'anayasa' && String(selfNo) === '2709') {
        state = 'int'; last = 'int'; extNo = null;
      } else {
        state = 'ext'; last = 'ext'; extNo = null;
      }
    }
    if (state === 'ext' && extNo === null) {
      let en = -1, enNo = null;
      for (const [stem, no] of STEMLER) {
        const k = seg.lastIndexOf(stem);
        if (k > en) { en = k; enNo = no; }
      }
      if (enNo !== null) {
        if (enNo === String(selfNo)) return [false, null];
        extNo = enNo;
      }
    }
    return [state === 'ext', extNo];
  }

  function paraAtiflar(p, selfNo, selfKey, hasLocal) {
    const n = norm(p);
    if (n.length !== p.length) return [];
    const notes = [];
    const noteRx = /\((?:ek|değişik|mülga|iptal|yeniden|başlığı)[^)]*\)/g;
    let nm;
    while ((nm = noteRx.exec(n))) notes.push([nm.index, nm.index + nm[0].length]);
    const inNote = (q) => notes.some(([a, b]) => a <= q && q < b);

    const cand = [];
    L_LIST.lastIndex = 0;
    let lm;
    while ((lm = L_LIST.exec(n))) {
      if (inNote(lm.index)) continue;
      const lst = lm[1];
      const ls = lm.index;
      const it = [];
      L_ITEM_RE.lastIndex = 0;
      let im;
      while ((im = L_ITEM_RE.exec(lst))) {
        const pre = im[2], num = im[3], ordv = im[4];
        const a0 = im.index;
        const e0 = a0 + im[0].length;
        it.push([ls + a0, ls + e0, (pre ? PM[pre] : '') + num, Boolean(ordv) || num.includes('/')]);
      }
      if (it.length && it[it.length - 1][3]) {
        cand.push([lm.index, it.map((x) => [x[0], x[1], x[2]])]);
      }
    }
    L_EK_RE.lastIndex = 0;
    let em;
    while ((em = L_EK_RE.exec(n))) {
      if (!inNote(em.index)) {
        cand.push([em.index, [[em.index, em.index + em[0].length, PM[em[1]] + em[2]]]]);
      }
    }

    const out = [];
    cand.sort((a, b) => a[0] - b[0]);
    for (const [pos, items] of cand) {
      const [ext, eno] = ctxExt(n, pos, selfNo);
      if (ext) {
        if (!eno) continue;
        for (const [a, b, key] of items) out.push({ a, b, ext: true, lawNo: eno, key });
      } else {
        for (const [a, b, key] of items) {
          if (key !== selfKey && (!hasLocal || hasLocal(key))) {
            out.push({ a, b, ext: false, lawNo: String(selfNo || ''), key });
          }
        }
      }
    }
    // Örtüşenleri temizle
    out.sort((x, y) => x.a - y.a || y.b - x.b);
    const cleanOut = [];
    let lastB = -1;
    for (const r of out) {
      if (r.a >= lastB) { cleanOut.push(r); lastB = r.b; }
    }
    return cleanOut;
  }

  function maddeAtiflari(a, selfNo, hasLocal) {
    const map = new Map();
    for (const p of a.paras) {
      for (const r of paraAtiflar(p, selfNo, a.k, hasLocal)) {
        const id = (r.ext ? r.lawNo : 'self') + ':' + r.key;
        if (!map.has(id)) map.set(id, { ext: r.ext, lawNo: r.lawNo, key: r.key });
      }
    }
    return [...map.values()];
  }

  // ---- Anahtar Kelime Boyama ----
  const W = {
    g: 'hak(?!kında|kındaki)[a-zçğıöşü]*|özgürlük[a-zçğıöşü]*|eşitlik[a-zçğıöşü]*|adalet|kamu yarar[a-zçğıöşü]*|hukuki yarar|adil yargılanma|savunma hakk[a-zçğıöşü]*|hukuki dinlenilme hakk[a-zçğıöşü]*|masumiyet karines[a-zçğıöşü]*|beraat|tahliye|lehe kanun|yargılamanın yenilenmes[a-zçğıöşü]*|yürütmenin durdurulmas[a-zçğıöşü]*|telafisi güç|açıkça hukuka aykır[a-zçğıöşü]*|yürürlük|kesinleşm[a-zçğıöşü]*|derhal|zorunlu[a-zçğıöşü]*|yükümlü[a-zçğıöşü]*|indirim[a-zçğıöşü]*|indirilir|meşru savunma|meşru müdafaa|zorunluluk hal[a-zçğıöşü]*',
    r: 'ceza[a-zçğıöşü]*|yaptırım[a-zçğıöşü]*|iptal[a-zçğıöşü]*|fesih|geçersiz[a-zçğıöşü]*|batıl|hükümsüz[a-zçğıöşü]*|yok hükmündedir|suç[a-zçğıöşü]*|müsadere|güvenlik tedbir[a-zçğıöşü]*|hapis|müebbet|yakalama|gözalt[a-zçğıöşü]*|tutukla[a-zçğıöşü]*|adli kontrol|redd[a-zçğıöşü]*|düş[a-zçğıöşü]*|haciz[a-zçğıöşü]*|iflas[a-zçğıöşü]*|konkordato|görevsiz[a-zçğıöşü]*|yetkisiz[a-zçğıöşü]*|işlemden kaldırıl[a-zçğıöşü]*',
    y: 'iyi ?niyet[a-zçğıöşü]*|kötü ?niyet[a-zçğıöşü]*|dürüstlük kural[a-zçğıöşü]*|hakkaniyet|kusur[a-zçğıöşü]*|illiyet bağ[a-zçğıöşü]*|ispat[a-zçğıöşü]*|karine[a-zçğıöşü]*|zamanaşım[a-zçğıöşü]*|hak düşürücü[a-zçğıöşü]*|takdir[a-zçğıöşü]*|makul süre|özen[a-zçğıöşü]*|basiretli tacir|muvazaa[a-zçğıöşü]*|gabin|ikrah|kötüye kullan[a-zçğıöşü]*|ölçülülük|orantılı[a-zçğıöşü]*|açıkça',
    m: 'dava[a-zçğıöşü]*|delil[a-zçğıöşü]*|tanık[a-zçğıöşü]*|bilirkiş[a-zçğıöşü]*|keşif|yemin|ikrar|hüküm|itiraz[a-zçğıöşü]*|istinaf|temyiz|kanun yol[a-zçğıöşü]*|soruşturma|kovuşturma|iddianame|şüpheli|sanık|mağdur|katılan|müdafi|vekil|ifade|sorgu|takipsizlik|icra|takip|ödeme emri|şikâyet[a-zçğıöşü]*|menfi tespit|istirdat|istihkak|rehin|ipotek|tescil|tacir|velayet|vesayet|nafaka|miras[a-zçğıöşü]*|tereke|vasiyet|tebligat|tebliğ|duruşma|tensip|danıştay|bölge idare mahkemes[a-zçğıöşü]*|idare mahkemes[a-zçğıöşü]*|vergi mahkemes[a-zçğıöşü]*|idari işlem|idari eylem',
    t: 'nitelikli hâl|nitelikli hal|ağırlaştırıcı neden|hafifletici neden|kadın[a-zçğıöşü]*|çocuk[a-zçğıöşü]*|üstsoy[a-zçğıöşü]*|altsoy[a-zçğıöşü]*|silah[a-zçğıöşü]*|gece vakti|tasarlayarak|örgüt[a-zçğıöşü]*|teşebbüs[a-zçğıöşü]*|iştirak[a-zçğıöşü]*|azmettiren|zincirleme suç|makul şüphe|kuvvetli şüphe|şikâyete bağlı|resen|kesin yetk[a-zçğıöşü]*|ihtiyati tedbir|ihtiyati haciz|kamu düzen[a-zçğıöşü]*',
  };
  const KW = Object.entries(W).map(([k, v]) => [new RegExp(`(?<![a-zçğıöşü])(?:${norm(v)})(?![a-zçğıöşü])`, 'g'), k]);

  function paint(s, q, uh, kwOn = true) {
    const n = norm(s);
    if (n.length !== s.length) return esc(s);
    const c = [];
    const mk = (a, b, cl) => { for (let i = a; i < b; i++) if (!c[i]) c[i] = cl; };
    if (uh && uh.length) {
      uh.forEach(([t, cl]) => {
        const x = norm(t);
        if (!x) return;
        let idx = n.indexOf(x);
        while (idx >= 0) { mk(idx, idx + x.length, 'u' + cl); idx = n.indexOf(x, idx + x.length); }
      });
    }
    if (q) {
      const x = norm(q);
      if (x) {
        for (let i = n.indexOf(x); i >= 0; i = n.indexOf(x, i + x.length)) mk(i, i + x.length, 'q');
      }
    }
    if (kwOn) {
      KW.forEach(([re, cl]) => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(n))) {
          if (!m[0].length) { re.lastIndex++; continue; }
          mk(m.index, m.index + m[0].length, cl);
        }
      });
    }
    let h = '', i = 0;
    while (i < s.length) {
      let j = i + 1;
      while (j < s.length && c[j] === c[i]) j++;
      const seg = esc(s.slice(i, j));
      h += c[i] ? `<span class="${c[i]}">${seg}</span>` : seg;
      i = j;
    }
    return h;
  }

  function renderPara(p, opts) {
    const { q = '', uh = [], selfNo = '', selfKey = '', hasLocal = null, kwOn = true, fnMap = null, parasalSpans = null } = opts || {};
    const refs = paraAtiflar(p, selfNo, selfKey, hasLocal);
    // Tokenize paragraph into: [plain, note, fn, link, parasal]
    const spans = [];
    // Notes
    const noteRx = /\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/g;
    let m;
    while ((m = noteRx.exec(p))) spans.push({ a: m.index, b: m.index + m[0].length, t: 'note', v: m[0] });
    // Footnotes
    const fnRx = /\[\^?(\d+)\]/g;
    while ((m = fnRx.exec(p))) spans.push({ a: m.index, b: m.index + m[0].length, t: 'fn', v: String(parseInt(m[1], 10)) });
    // Links (only where not inside note/fn)
    for (const r of refs) {
      if (!spans.some((sp) => r.a < sp.b && r.b > sp.a)) {
        spans.push({ a: r.a, b: r.b, t: 'link', r });
      }
    }
    // Parasal sınırlar / İPC tutarları (note/fn/link ile çakışmadığı yerde)
    if (Array.isArray(parasalSpans)) {
      for (const ps of parasalSpans) {
        if (ps && ps.b > ps.a && !spans.some((sp) => ps.a < sp.b && ps.b > sp.a)) {
          spans.push({ a: ps.a, b: ps.b, t: 'parasal', ps });
        }
      }
    }
    spans.sort((x, y) => x.a - y.a);

    let html = '', cur = 0;
    for (const sp of spans) {
      if (sp.a < cur) continue;
      if (sp.a > cur) html += paint(p.slice(cur, sp.a), q, uh, kwOn);
      if (sp.t === 'note') {
        html += `<i class="note-tag">${esc(sp.v)}</i>`;
      } else if (sp.t === 'fn') {
        const hasFn = !fnMap || Boolean(fnMap[sp.v]);
        html += `<sup class="fn-ref${hasFn ? '' : ' fn-missing'}" data-f="${sp.v}" role="button" tabindex="0" aria-label="Dipnot ${sp.v}">${sp.v}</sup>`;
      } else if (sp.t === 'link') {
        const txt = esc(p.slice(sp.a, sp.b));
        if (sp.r.ext) {
          const ab = NO_TO_AB[sp.r.lawNo] || sp.r.lawNo;
          html += `<a class="xref xref-ext" data-law="${esc(sp.r.lawNo)}" data-k="${esc(sp.r.key)}" title="${esc(ab)} · ${esc(etiket(sp.r.key))}">${txt}</a>`;
        } else {
          html += `<a class="xref" data-k="${esc(sp.r.key)}" title="${esc(etiket(sp.r.key))}">${txt}</a>`;
        }
      } else if (sp.t === 'parasal') {
        const inner = paint(p.slice(sp.a, sp.b), q, uh, kwOn);
        const titleAttr = sp.ps.title ? ` title="${esc(sp.ps.title)}"` : '';
        const badgeHtml = sp.ps.badge
          ? `<span class="money-pill${sp.ps.isOto ? ' is-oto' : ''}" data-parasal="1"${titleAttr}>${esc(sp.ps.badge)}</span>`
          : '';
        html += `<span class="money-hit" data-parasal="1"${titleAttr}>${inner}</span>${badgeHtml}`;
      }
      cur = sp.b;
    }
    if (cur < p.length) html += paint(p.slice(cur), q, uh, kwOn);

    // Format leading fıkra / bent markers
    const isParFikra = /^\(\d+\)/.test(p);
    const isNokFikra = !isParFikra && /^\d{1,2}\.(?:\s|$)/.test(p);
    const isBent = !isParFikra && !isNokFikra && BENT_RE.test(p);
    if (isParFikra) html = html.replace(/^(\(\d+\))/, '<b class="f-num">$1</b>');
    else if (isNokFikra) html = html.replace(/^(\d{1,2}\.)/, '<b class="f-num">$1</b>');
    else if (isBent) html = html.replace(new RegExp(`^([${AL}]\\))`), '<b class="b-num">$1</b>');

    const cls = isBent ? 'para para-bent' : (isParFikra || isNokFikra) ? 'para para-fikra' : 'para';
    return `<p class="${cls}">${html}</p>`;
  }

  // ---- Arama ----
  function aramaSonuc(a, q) {
    const x = norm(q);
    if (!x) return [];
    const o = [];
    for (const p of a.paras) {
      for (const s of p.split(/(?<=[.;!?])\s+/)) {
        const ns = norm(s);
        const pos = ns.indexOf(x);
        if (pos >= 0) {
          o.push(s.length > 220 ? (pos > 80 ? '… ' : '') + s.slice(Math.max(0, pos - 80), pos + 130) + (pos + 130 < s.length ? ' …' : '') : s);
        }
      }
    }
    return o;
  }

  // ---- Mülga eski metinler ----
  function eski(md, key) {
    const out = [];
    let bol = '', hd = false, buf = [];
    const fl = () => { if (hd && buf.length) out.push([bol, buf.join(' ')]); buf = []; };
    for (let l of prep(md).split('\n')) {
      l = l.replace(/\*\*/g, '').trim();
      if (/^\d+(?:-\d+)?$/.test(l)) continue;
      if (/^\d+[ \t]*[-–—.][ \t]*[\d/]+.*(?:sayılı|Kararı)/i.test(l)) { fl(); hd = false; bol = l; continue; }
      if (/^(?:[-_–—]{5,}|\d{4}\s+SAYILI\s+KANUNA\s+EK)/i.test(l)) { fl(); hd = false; continue; }
      const k = head(l, true);
      if (k) { fl(); hd = k === key; if (hd) buf.push(l); continue; }
      if (hd && l) buf.push(l);
    }
    fl();
    return out;
  }

  // ---- Değişiklik Tablosu (k betiğindeki degisiklik_tablosu karşılığı) ----
  const _tarihBlok = (s) => /^\(?\d{1,2}[./]\d{1,2}[./]\d{4}\)?/.test(s) || /(?:yayımı|yayımlandığı|yürürlüğe|başlayarak|ay\s+sonra|yıl\s+sonra|gün\s+sonra|tarihinde|tarihten\s+itibaren)/i.test(s);
  const _kanunBlok = (s) => /^(?:\d{1,4}|(?:KHK|CBK)\/\d+)$/i.test(s) || /^(?:Anayasa\s+Mahkemesi|İptal\s+Eden|E\s*[.:]\s*\d{4}\/)/i.test(s);

  function hucreMaddeVar(hucre, key) {
    const c = norm(hucre).replace(/\bmadde(?:ler)?\b/g, '');
    for (let item of c.split(/\s*(?:[,;]|\bve\b)\s*/)) {
      item = item.trim();
      if (!item) continue;
      let p = '';
      while (true) {
        const mm = item.match(/^(geçici|ek|mükerrer)\s+/);
        if (!mm) break;
        p += OK[mm[1]];
        item = item.slice(mm[0].length);
      }
      const r = item.match(/^(\d+)(?:\/([a-zçğıöşü]+))?\s*[-–—]\s*(\d+)(?:\/[a-zçğıöşü]+)?$/);
      if (r) {
        if (key.includes('/')) continue;
        const q = key.match(new RegExp(`^${p}(\\d+)$`));
        if (q && +r[1] <= +q[1] && +q[1] <= +r[3]) return true;
      } else if (p + item.replace(/\s+/g, '') === key) {
        return true;
      }
    }
    return false;
  }

  function degisiklikTablosu(raw, key) {
    let t = String(raw || '').replace(/\*\*/g, '').replace(/\\([().\[\]])/g, '$1');
    const m = t.match(/(?:KANUNA EK VE DEĞİŞİKLİK GETİREN|YÜRÜRLÜĞE GİRİŞ TARİHLERİNİ GÖSTERİR)([\s\S]*)/i);
    if (!m) return { sadece: [], hepsi: [] };
    let tblLines = m[1].split('\n');
    const cut = fnBlokBaslangici(tblLines, 0);
    if (cut !== null) tblLines = tblLines.slice(0, cut);
    let tbl = tblLines.join('\n').replace(/^[ \t]*\[\^\d+\]:[\s\S]*/m, '').replace(/\[\^?\d+\]/g, '');
    const blocks = [];
    for (let b of tbl.split(/\n[ \t]*\n+/)) {
      b = b.replace(/\s+/g, ' ').trim();
      if (!b || /^(?:KANUNA EK|ANAYASA MAHKEMESİ|YÜRÜRLÜĞE GİRİŞ|Değiştiren Kanunun|sayılı Kanunun|Yürürlüğe Giriş|Tarihi$)/i.test(b)) continue;
      blocks.push(b);
    }
    const rows = [];
    let i = 0, last = '-';
    const tarihDevam = (idx, d) => {
      while (idx < blocks.length && /^\(\d{1,2}[./]\d{1,2}[./]\d{4}.*\)$/.test(blocks[idx])) {
        d += ' ' + blocks[idx];
        idx++;
      }
      return [idx, d];
    };
    const aymKisalt = (s) => s.replace(/^Anayasa\s+Mahkemesi(?:nin|’nin|'nin)?\s+([\d./]+)\s+Tarihli\s+ve\s+(E[.:]\s*[^,]+).*$/i, 'AYM ($1 $2)');
    while (i < blocks.length) {
      const b = blocks[i];
      if (_kanunBlok(b) && i + 2 < blocks.length && !_tarihBlok(blocks[i + 1]) && _tarihBlok(blocks[i + 2])) {
        const law = aymKisalt(b), arts = blocks[i + 1];
        let d = blocks[i + 2];
        [i, d] = tarihDevam(i + 3, d);
        last = law;
        rows.push([law, arts, d]);
      } else if (!_tarihBlok(b) && i + 1 < blocks.length && _tarihBlok(blocks[i + 1])) {
        let d;
        [i, d] = tarihDevam(i + 2, blocks[i + 1]);
        rows.push([last, b, d]);
      } else {
        if (/^Anayasa\s+Mahkemesi/i.test(b)) last = aymKisalt(b);
        i++;
      }
    }
    return { sadece: key ? rows.filter((r) => hucreMaddeVar(r[1], key)) : [], hepsi: rows };
  }

  const ESKI_KANUN_ESLE = [
    ['hukuk usulü muhakemeleri kanun', '6100'],
    ['ceza muhakemeleri usulü kanun', '5271'],
    ['türk kanunu medenisi', '4721'],
  ];

  function ilgiliKanunlar(a, selfNo) {
    const found = new Set();
    const sNo = String(selfNo || '');
    for (const p of a.paras) {
      const n = norm(p).replace(/\((?:ek|değişik|mülga|iptal|yeniden|başlığı)[^)]*\)/g, '');
      const rx = /\b(\d{2,4})\s+sayili\s+(?:kanun|türk|ceza|hukuk|vergi|idari|icra|borçlar|ticaret|medeni|belediye|devlet|sosyal|anayasa)/g;
      let m;
      while ((m = rx.exec(n))) {
        if (m[1] !== sNo) found.add(m[1]);
      }
      for (const [stem, no] of STEMLER) {
        if (no !== sNo && n.includes(stem)) found.add(no);
      }
      for (const [stem, no] of ESKI_KANUN_ESLE) {
        if (no !== sNo && n.includes(stem)) found.add(no);
      }
    }
    return [...found];
  }

  function gelenAtiflar(parsed, selfNo, targetKey) {
    if (!parsed._backlinks) {
      const bl = Object.create(null);
      const hasLocal = (k) => parsed.idx[k] != null;
      for (const a of parsed.arts) {
        for (const r of maddeAtiflari(a, selfNo, hasLocal)) {
          if (!r.ext && r.key !== a.k) {
            if (!bl[r.key]) bl[r.key] = [];
            bl[r.key].push(a.k);
          }
        }
      }
      parsed._backlinks = bl;
    }
    return parsed._backlinks[targetKey] || [];
  }

  return {
    KIS_TABLO, AB, AB_TUR, NO_TO_AB, NO_TO_TABLO_AD, MU_SLUG,
    norm, trDusur, esc, toSup, trTitle,
    parseHead, head, son, prep, fnBlokBaslangici, fnParse, parse, paras,
    etiket, anahtar, fikraHaritasi, paraAtiflar, maddeAtiflari,
    ilgiliKanunlar, gelenAtiflar,
    paint, renderPara, aramaSonuc, eski, degisiklikTablosu, maxTarih,
  };
});
