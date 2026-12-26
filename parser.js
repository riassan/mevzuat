// parser.js — Açık Mevzuat ayrıştırıcı çekirdeği (tarayıcı + Node.js uyumlu)
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MevzuatParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PARSER_V = 19;
  const SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const AL = 'A-Za-zçğıöşüÇĞİÖŞÜ';
  const LET = '[A-Za-zçğıöşüÇĞİÖŞÜâîûÂÎÛ]';
  const NOT_LET = `(?!${LET})`;
  const TI = '[Iıİi]';
  const OK = { 'geçici': 'gecici', 'ek': 'ek', 'mükerrer': 'mukerrer', 'muvakkat': 'gecici' };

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
    ['skk', '6356', 'SENDİKALAR VE TOPLU İŞ SÖZLEŞMESİ KANUNU'],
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
    ['cbk34', '34', 'TÜRKİYE ADALET AKADEMİSİ HAKKINDA CUMHURBAŞKANLIĞI KARARNAMESİ', 'CB_KARARNAME'],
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
  const trLower = (s) => String(s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  const trUpper = (s) => String(s || '').replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
  const isUpper = (s) => /[A-ZÇĞİÖŞÜ]/.test(s) && !/[a-zçğıöşü]/.test(s);
  const isLowerChar = (ch) => /^[a-zçğıöşü]$/.test(ch || '');
  const isAlphaChar = (ch) => /^[A-Za-zçğıöşüÇĞİÖŞÜâîûÂÎÛ]$/.test(ch || '');
  const numEtiket = (n) => String(n || '').replace(/\/(.+)$/, (_, x) => '/' + trUpper(x));
  const trDusur = (s) => norm(s).replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toSup = (n) => String(n).replace(/\d/g, (d) => SUPD[+d]);

  const _KUCUK = new Set(['ve', 'ile', 'hakkında', 'için', 'veya', 'da', 'de', 'ya']);
  function trTitle(s) {
    if (!s) return '';
    let ilk = true;
    return String(s).replace(new RegExp(`[${AL}]+`, 'g'), (tok) => {
      const lw = trLower(tok);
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

  const HEAD_RE = /^((?:(?:geçici|ek|mükerrer|muvakkat)\s+)*)madde[\s:\-–—\u2012]*(\d+(?:\/[a-zçğıöşü]+)?)/;
  const SON_RE = new RegExp(
    '(?:' +
    '(?:^|\\b)(?:\\d+\\s+)?sayili\\s+kanun(?:a|un|lara)?\\s+(?:ek\\s+ve\\s+değişiklik|işlenemeyen)\\b' +
    '|\\bişlenemeyen\\s+hükümler\\b' +
    '|\\bkanun(?:a|lara)?\\s+ek\\s+ve\\s+değişiklik\\b' +
    '|\\bek\\s+ve\\s+değişiklik\\s+getiren\\b' +
    '|^yürürlüğe\\s+giriş\\s+tarih(?:i|ini|leri|lerini)?\\s*:?$' +
    '|\\byürürlüğe\\s+giriş\\s+tarih(?:i|ini|leri|lerini)\\s+göster(?:ir|en)\\b' +
    '|\\bk(?:hk|arar?name)(?:ye|lere|sine|sinde|sinin)?\\s+(?:ek\\s+ve\\s+)?değişiklik\\b(?!\\s+yapilmasina\\s+dair)' +
    '|\\bcumhurbaşkanliği\\s+karar?name(?:si|sine|sinde|sinin)?\\s+(?:ek\\s+ve\\s+)?değişiklik\\b(?!\\s+yapilmasina\\s+dair)' +
    '|\\b(?:kanun(?:a|un|lara)?|k(?:hk|arar?name)(?:ye|lere|sine|sinde|sinin)?)\\s+işlenemeyen\\b' +
    '|^(?:\\d+\\s+sayili\\s+kanunun\\s+)?mülga\\s+hükümler(?:i)?\\s*:?$' +
    ')'
  );
  const BIRIM_RE = /^(?:\S+[ \t]+){0,3}(kitap|kisim|bap|bab|bölüm|fasil|ayirim)[ \t0-9ivxlcdm:.\-–—]*$/;
  const BIRIM_ETIKETLI = /^(?:\S+[ \t]+){0,2}(kitap|kisim|bap|bab|bölüm|fasil|ayirim)[ \t]*[0-9ivxlcdm]*[ \t]*[:\-–—][ \t]*\S/;
  const NOT_RE = /\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/g;
  const NOT_FULL_RE = /^\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)$/;
  const SADECE_MULGA_RE = /^\((?:Mülga|İptal)[^)]*\)$/i;
  const META_RE = /^\s*(?:Kanun\s+Numaras|Kabul\s+Tarihi|Yayımland|Tertip\s*:|Dayandığı|Resm[iî]\s+Gazete)/i;
  const TARIH_RE = /(?<!\d)(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})(?!\d)/g;
  const TARIH_BAS_RE = /^(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})(?!\d)/;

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

  const _PH_OK_RE = new RegExp(`^\\s*(?:[-–—\\u2012:.*]|$|\\((?:ek|değişik|mülga|iptal|yeniden|başliği)${NOT_LET})`);
  const _PH_SEP_RE = new RegExp(`^\\s*(?:[-–—\\u2012:.]|\\((?:ek|değişik|mülga|iptal|yeniden|başliği)${NOT_LET})`);
  const _PH_BAD_PAREN_RE = /^\s*\.?\s*\)/;
  const _PH_BAD_DOT_RE = new RegExp(`^\\s*\\.\\s*(?:fikr|bend|bent|madd|cuml|paragraf|sayili|tarih|numarali|hukm|alt\\s+bend|\\d{1,2}\\s*\\.\\s*(?:19|20)\\d{2}|ve${NOT_LET}|veya${NOT_LET}|ile${NOT_LET}|ila${NOT_LET})`);

  function parseHead(line, gevsek) {
    const s = line.replace(/^[\s#*]+/, '');
    if (!s || (s[0] !== 'M' && s[0] !== 'E' && s[0] !== 'G')) return null;
    const n = norm(s);
    const m = n.match(HEAD_RE);
    if (!m) return null;
    const kalanN = n.slice(m[0].length);
    if (!gevsek) {
      if (_PH_BAD_PAREN_RE.test(kalanN) || !_PH_OK_RE.test(kalanN) || _PH_BAD_DOT_RE.test(kalanN)) return null;
    }
    const hasSep = _PH_SEP_RE.test(kalanN);
    const p = m[1].trim();
    const num = trLower(n.length === s.length ? s.slice(m[0].length - m[2].length, m[0].length) : m[2]);
    const key = p.split(/\s+/).filter(Boolean).map((x) => OK[x]).join('') + num;
    const rest = s.slice(m[0].length).replace(/^[\s*]*(?:[-–—\u2012:.][\s*]*)+/, '').replace(/^[\s*]+/, '');
    return { key, p, num, rest, hasSep };
  }

  function head(line, gevsek) {
    const h = parseHead(line, gevsek);
    return h ? h.key : null;
  }

  function son(line, lines = null, idx = -1) {
    const s = line.replace(/^[\s#*]+/, '').replace(/[\s*]+$/, '');
    if (/^\[\^\d+\]:/.test(s)) return true;
    if (!s || s.length > 160) return false;
    if (parseHead(s)) return false;
    const upp = isUpper(s);
    if (/^[a-zçğıöşü]/.test(s) || (!upp && (s.endsWith('.') || s.endsWith(')') || s.endsWith(',')))) return false;
    if (!upp && lines && idx >= 0) {
      for (let j = idx + 1; j < Math.min(lines.length, idx + 3); j++) {
        const nx = String(lines[j] || '').trim();
        if (nx) {
          if (/^[a-zçğıöşü]/.test(nx)) return false;
          break;
        }
      }
    }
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
    if (/[A-ZÇĞİÖŞÜ]/.test(v) && /^[A-ZÇĞİÖŞÜ0-9\s\W_]+$/.test(v) && !/[a-zçğıöşü]/.test(v)) return false;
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
        if (yeni === null && s1.length <= 120 &&
            /^\**(?:(?:[IVXLCDM]+|[A-ZÇĞİÖŞÜ]|\d{1,2}|[a-zçğıöşü])\\?\.\s+|(?:[IVXLCDM]+|\d{1,2}|[A-ZÇĞİÖŞÜ])\s*[-–—]\s+|[A-ZÇĞİÖŞÜ]\)\s*)?[A-ZÇĞİÖŞÜ].*[a-zçğıöşüA-ZÇĞİÖŞÜ0-9\]*]$/.test(s1) &&
            !s1.startsWith('[') && s1.split(/\s+/).length <= 18 && !parseHead(s1, true) &&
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

  const _ONEK = '(?:(?:Geçici|GEÇİCİ|Ek|EK|Mükerrer|MÜKERRER|Muvakkat|MUVAKKAT)[ \\t]+)*';
  const _MADDE = '[Mm][Aa][Dd][Dd][Ee]';
  const _BIRIM = 'KİTAP|KISIM|BAP|BAB|BÖLÜM|FASIL|AYIRIM';
  const _OI_CT_SAY = `(?:SAY${TI}L${TI}|NUMARAL${TI})`;
  const _OI_CT_TUR = `(?:CETVEL|L${TI}STE|TAR${TI}FE(?:[ \\t]+CETVEL${TI})?|TABLO|[Çç]${TI}ZELGE)${NOT_LET}`;
  const _OI_CT_NO = `(?:\\((?:[IVXLCDM]{1,6}(?:/[${AL}0-9]+)?|\\d{1,2}(?:/[${AL}0-9]+)?)\\)|[IVXLCDM]{1,6}(?:/[${AL}0-9]+)?|\\d{1,2}(?:/[${AL}0-9]+)?)`;
  const _OI_LL_CETVEL_RE = new RegExp(`\\(\\s*ll\\s*\\)\\s*(SAY${TI}L${TI}\\s+CETVEL)(?:\\s*\\))?`, 'gi');
  const _OI_CETVEL_SPLIT_RE = new RegExp(
    '(?:' +
    `(^[ \\t]*\\**${_OI_CT_NO}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(${_OI_CT_SAY}[ \\t]+${_OI_CT_TUR})` +
    `|(^[ \\t]*\\**${_OI_CT_NO}[ \\t]+${_OI_CT_SAY}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(${_OI_CT_TUR})` +
    ')',
    'gmi'
  );
  const _OI_GECICI_OCR_RE = /(^[ \t]*(?:#+[ \t]*)?\**)(G)\n(eçici|EÇİCİ)(?![A-Za-zçğıöşüÇĞİÖŞÜ])/gm;
  const _OI_ONEK_LOOP_RE = /(^[ \t]*(?:#+[ \t]*)?\**)(Geçici|GEÇİCİ|Ek|EK|Mükerrer|MÜKERRER|Muvakkat|MUVAKKAT)\**[ \t]*\n+[ \t]*\**((?:Geçici|GEÇİCİ|Ek|EK|Mükerrer|MÜKERRER|Muvakkat|MUVAKKAT|Madde|MADDE)(?![A-Za-zçğıöşüÇĞİÖŞÜ]))/gm;
  const _OI_EDIT_WRAP_RE = /(İŞLENEMEYEN|EK[ \t]+VE[ \t]+DEĞİŞİKLİK|YÜRÜRLÜĞE[ \t]+GİRİŞ)(?:[ \t]*\n)+[ \t]*(HÜKÜMLER|GETİREN|TARİH)/g;

  function prep(md) {
    let t = String(md || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u00ad/g, '').replace(/[\u0399\u0406]/g, 'I');
    t = t.replace(_OI_LL_CETVEL_RE, '(II) $1');
    t = t.replace(_OI_CETVEL_SPLIT_RE, (_, a, b, c, d) => `${a || c} ${b || d}`);
    t = t.replace(/\\\[(\d+)\\\]/g, '[$1]');
    t = t.replace(/\\[ \t]*(?=\n)/g, '');
    t = t.replace(/\([ \t\n]*(Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)([^()]*)\)/gi,
      (_, a, b) => `(${a}${b.replace(/\s+/g, ' ')})`);
    t = t.replace(_OI_EDIT_WRAP_RE, '$1 $2');
    t = t.replace(new RegExp(`^[ \\t]*(\\**)([${AL}]+(?:[ \\t]+[${AL}]+){0,2})[ \\t]*\\**[ \\t]*\\n+[ \\t]*\\**(${_BIRIM})(?=[ \\t\\n:.\\-–—*]|$)`, 'gmi'), '$1$2 $3');
    t = t.replace(_OI_GECICI_OCR_RE, '$1$2$3');
    for (let k = 0; k < 3; k++) {
      const nt = t.replace(_OI_ONEK_LOOP_RE, '$1$2 $3');
      if (nt === t) break;
      t = nt;
    }
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+)[ \\t]*/[ \\t]*(?:\\n+[ \\t]*)?([${AL}]+)(?=[ \\t\\n:\\-–—\\u2012.*]|$)`, 'gm'), '$1/$2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?)\\**(?=(?:[ \\t]*\\n+[ \\t]*\\[\\^?\\d+\\])*[ \\t]*\\n+[ \\t]*[-–—\\u2012:])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?[ \\t]*\\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı))`, 'gmi'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}\\**)(?:[ \\t]*\\n)+[ \\t]*\\**(\\d+(?:\\/[${AL}]+)?[ \\t]*[-–—\\u2012:.*])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+)[ \\t]*\\n+[ \\t]*(\\/[${AL}]+)(?:[ \\t]*\\n+[ \\t]*([-–—\\u2012:]+))?`, 'gm'),
      (_, a, b, c) => `${a}${b} ${c || ''}`);
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t]+\\d+(?:\\/[${AL}]+)?)[ \\t]*\\n+[ \\t]*([-–—\\u2012:])`, 'gm'), '$1 $2');
    t = t.replace(new RegExp(`(^[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}(?:Madde|MADDE)[ \\t]+\\d+(?:\\/[${AL}]+)?)((?:[ \\t]*\\n+[ \\t]*\\[\\^?\\d+\\])+)[ \\t]*\\n+[ \\t]*([-–—\\u2012:])`, 'gm'),
      (_, a, fns, dash) => `${a} ${dash} ${fns.replace(/\s+/g, ' ').trim()}`);
    t = t.replace(new RegExp(`^([^\\n]+)((?:[ \\t]*\\n+[ \\t]*\\[\\^?\\d+\\])+)[ \\t]*(?=(?:[ \\t]*\\n)+[ \\t]*(?:#+[ \\t]*)?\\**${_ONEK}${_MADDE}[ \\t:\\-–—\\u2012]+\\d+)`, 'gm'),
      (_, a, b) => a + b.replace(/\s+/g, ' '));
    t = t.replace(new RegExp(`^([ \\t]*(?:[IVXLCDM]+|\\d+|[A-ZÇĞİÖŞÜ])[.)\\-–—][^\\n:]+:)[ \\t]+((?:(?:Geçici|GEÇİCİ|Ek|EK|Muvakkat|MUVAKKAT)[ \\t]+)?${_MADDE}[ \\t]+\\d+)`, 'gm'), '$1\n\n$2');
    const ln = t.split('\n');
    let kes = ln.length;
    for (let x = 0; x < ln.length; x++) {
      if (son(ln[x], ln, x)) { kes = x; break; }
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
    t = t.replace(/(\S)[ \t]*\n+[ \t]*([.,;:!?)\]])(?!\.)/g, '$1$2');
    t = t.replace(/\([ \t]*\n+[ \t]*(\S)/g, '($1');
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
    if (/^\d{1,2}$/.test(tok)) return 7;
    if (/^([a-zçğıöşü])\1{0,2}$/.test(tok)) return 7 + tok.length;
    if (/^[IVXLCDM]+$/.test(tok) && (tok.length > 1 || 'IVX'.includes(tok))) return 6;
    return 5;
  }
  function birimSeviye(tur) {
    return { kitap: 1, kisim: 2, bap: 2, bab: 2, 'bölüm': 3, fasil: 3, ayirim: 4 }[tur] || 5;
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

  // ============================================================================
  //  CETVEL, LİSTE, TARİFE VE TABLO AYRIŞTIRICI (PARSER_V = 17)
  // ============================================================================
  const isNotBas = (s) => NOT_BAS.test(norm(s));
  const _FN_REF_ALL_RE = /\[\^?(\d+)\]/g;
  const _CT_SUBS_TRIM_RE = /\s*\[\^?\d+\]/g;
  const _T_SAY = `(?:say${TI}l${TI}|numaral${TI})`;
  const _T_TUR = `(?:cetvel|l${TI}ste|tar${TI}fe|tablo|[çÇ]${TI}zelge)`;

  const _CT_EDIT_BASLIK_RE = new RegExp(
    '(?:' +
    '(?:sayili\\s+kanun(?:a|un|lara)?|k(?:hk|arar?name)(?:ye|lere|sine|sinde|sinin)?|mevzuata?)\\s+(?:ek\\s+ve\\s+)?değişiklik' +
    '|\\b(?:kanun(?:a|un|lara)?|k(?:hk|arar?name)(?:ye|lere|sine|sinde|sinin)?)\\s+işlenemeyen\\b' +
    '|yürürlüğe\\s+giriş\\s+tarih' +
    '|işlenemeyen\\s+hükümler' +
    '|mülga\\s+hükümler' +
    '|değiştiren\\s+(?:kanunun|khk|karar?name|cumhurbaşkanliği|mevzuatin)' +
    '|\\bek\\s+ve\\s+değişiklik\\s+getiren\\b' +
    ')'
  );
  const _CT_EDIT_KOLON_RE = /^(?:değiştiren\s+(?:kanunun|khk|karar?namenin|cumhurbaşkanliği|mevzuatin)|farkli\s+tarihte\s+yürürlüğe|yürürlüğe\s+giriş\s+tarihi\b)/;

  const _CT_SAYILI_RE = new RegExp(
    `^\\**(?:[#]+\\s*)?` +
    `(?:\\((?<pno>[IVXLCDMivxlcdm0-9]+(?:/[${AL}0-9]+)?)\\)|(?<ano>[IVXLCDMivxlcdm]{1,6}|\\d{1,2}(?:/[${AL}0-9]+)?))` +
    `[.\\s\\-–—]+` +
    `(?<etiket>${_T_SAY})\\s+` +
    `(?<tur>${_T_TUR})` +
    `(?:\\s*\\((?<ek_not>[^)]{1,60})\\)|\\s+(?<ek_bas>[${AL}0-9][${AL}0-9\\s,\\-–—/()]{2,90}))?` +
    `(?:[\\s*]*\\[\\^?\\d+\\])*` +
    `[\\s*]*$`,
    'i'
  );
  const _CT_EK_RE = new RegExp(
    `^\\**(?:[#]+\\s*)?` +
    `(?<no>[Ee][Kk](?:\\s*[-–—]?\\s*\\d{1,2}|(?:\\s*[-–—]\\s*|\\s+)[IVXLCDMivxlcdm]{1,5})?)` +
    `(?:\\s+${_T_SAY})?` +
    `(?:\\s+(?<tur>${_T_TUR}))?` +
    `(?:[\\s*]*\\[\\^?\\d+\\])*` +
    `[\\s*]*$`,
    'i'
  );
  const _CT_TABLO_NO_RE = new RegExp(
    `^\\**(?:[#]+\\s*)?` +
    `(?<tur>tablo|[çÇ]${TI}zelge|cetvel|l${TI}ste|tar${TI}fe)\\s*[-–—:]?\\s*` +
    `(?<no>\\(?[IVXLCDMivxlcdm0-9]+(?:/[${AL}0-9]+)?\\)?)` +
    `(?:[\\s*]*\\[\\^?\\d+\\])*` +
    `[\\s*]*$`,
    'i'
  );
  const _CT_ADLI_RE = new RegExp(
    `^\\**(?:[#]+\\s*)?` +
    `(?<ad>[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ0-9\\s,\\-–—/()'"]{2,90}\\s+` +
    `(?<tur>CETVELİ?|LİSTESİ?|TARİFESİ?|TABLOSU|ÇİZELGESİ?))` +
    `(?:[\\s*]*\\[\\^?\\d+\\])*` +
    `[\\s*]*$`
  );
  const _CT_ALT_CETVEL_NORM_RE = /^\**(?:[#]+\s*)?\(([a-zçğıöşü])\)\s*(cetveli?|bölümü|listesi|tablosu)\s*\**$/;
  const _CT_REF_SUFFIX_RE = new RegExp(`(?:cetvel|liste|tarife|tablo|çizelge)(?:ler)?(?:in|ın|un|ün|i|ı|e|a|de|da|den|dan)${NOT_LET}`);
  const _CT_EDIT_TARIH_SONRA_RE = new RegExp(`^\\d{1,2}/\\d{1,2}/\\d{4}${NOT_LET}|\\btarihini\\s+izleyen\\b|\\byayimi\\s+tarihinde\\b`);
  const _CT_ROMEN_VAL = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  const _CT_TUR_MAP = {
    cetvel: 'cetvel', cetveli: 'cetvel',
    liste: 'liste', listesi: 'liste',
    tarife: 'tarife', tarifesi: 'tarife',
    tablo: 'tablo', tablosu: 'tablo',
    cizelge: 'cizelge', 'çizelge': 'cizelge', 'çizelgesi': 'cizelge', cizelgesi: 'cizelge',
    ek: 'ek',
  };
  const _CT_TUR_ETIKET = {
    cetvel: 'Sayılı Cetvel', liste: 'Sayılı Liste',
    tarife: 'Sayılı Tarife', tablo: 'Sayılı Tablo',
    cizelge: 'Sayılı Çizelge',
  };
  const _CT_HDR_CUES = [
    'sira no', 'g.t.i.p', 'gtip', 'kadro', 'kadrosu', 'pozisyon', 'görev', 'unvan', 'unvani', 'unvan grubu',
    'sinif', 'sinifi', 'hizmet sinifi', 'derece', 'derecesi', 'kademe', 'kademeler', 'ek gösterge', 'ek göstergeler', 'gösterge',
    'vergi orani', 'vergi tutari', 'asgari maktu', 'maktu', 'kanunla getirilen',
    'uygulanacak olan', 'uygulanan miktar', 'uygulanacak', 'yaş', 'silindir hacmi', 'motor',
    'ağirlik', 'koltuk', 'taşit', 'kağidin cinsi', 'harç tutari', 'tutari', 'tutar',
    'miktar', 'orani', 'il', 'il adi', 'ilçe adi', 'il/ilçe', 'ili', 'ilçesi', 'mahallesi', 'pafta', 'ada', 'parsel',
    'sulu arazi', 'kuru arazi', 'dikili arazi', 'örtüalti arazi', '(da)', 'ova', 'mal ismi', 'ürün cinsi', 'görev süresi',
    'puan', 'cezanin cinsi', 'ceza puani', 'ceza miktari', 'kat sayi', 'katsayi', 'cetvel', 'fark',
    'ücret', 'ödenecek', 'birimi', 'adedi', 'adet', 'toplam', 'serbest kadro', 'kurumu', 'teşkilati',
    'damga vergisine tâbi', 'harçlar', 'taşitlarin yaşlari', 'satir', 'numarasi', 'satir numarasi',
    'bağli olduğu', 'bölge müdürlüğünün', 'bölge müdürlüğüne', 'bölge merkezi', 'kütüphane', 'tespit', 'fikrasinin', 'maddenin',
  ];

  const _CT_NUM_VAL_RE = /^(?:[-–—]|0|%\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)*\s*%?|binde\s+\d+(?:[.,]\d+)?|\(?\d{1,3}(?:\.\d{3})*(?:,\d+)?\s*(?:tl|ytl|kr|kuruş|lira|yaş|yil|ay|gün)?\)?|ücretsiz|harçsiz|maktu|\+?\d{3,5})$/;
  const _CT_DEG_VAL_RE = /^\d{1,2}(?:\s*[-–—]\s*\d{1,2})?$/;
  const _CT_EG_VAL_RE = /^(?:0|-|\+?\d{3,5}(?:\.\d{3})*)$/;
  const _CT_GTIP_RE = /^\d{2,4}(?:\.\d{2,}){1,3}$/;
  const _CT_SEQ_DOT_RE = /^(\d{1,3}(?:[-/][a-zA-Z0-9]{1,3})?)\s*(?:([).])|[-–—])(?:\s+(.*)|(?=\[\^?\d+\])(.*))?$/;
  const _CT_SUB_SEC_RE = /^([A-ZÇĞİÖŞÜ])\)\s+(.+)$/;
  const _CT_ROMEN_SEC_RE = /^([IVXLCDM]{1,6})\s*[-–—.]\s*(.+)$/;
  const _CT_PROSE_NOTE_RE = /^(?:ihtar|not|açiklama|dipnot)\s*[:.]/;
  const _CT_AMT_TOKEN_RE = /^(?:\(?\s*binde\s+\d+(?:[.,]\d+)?\s*\)?|\(?\s*%\s*\d+(?:[.,]\d+)?\s*\)?|\(?\s*\d+(?:,\d+|\.\d{3})+\s*%?\s*(?:tl|ytl|kuruş|krş?|lira)?\s*\)?|\(?\s*\d{1,6}\s+(?:tl|ytl|kuruş|krş?|lira)\s*\)?|ücretsiz|harçsiz|vergisiz|maktu)$/;
  const _CT_AGE_RE = new RegExp(`^(?:\\d{1,2}\\s*[-–—]\\s*\\d{1,2}\\s*yaş|\\d{1,2}\\s*ve\\s*yukari\\s*yaş|yaşi\\s*üzeri)${NOT_LET}`);
  const _CT_ENG_RE = new RegExp(`(?:cm³|cm3|(?:^|[^${AL}])cc${NOT_LET}|aşmayan|aşamayan|arasi|üzeri|kg|ağirlik|koltuk|beygir|tl\\s*ve|tl['’]?ye\\s*kadar)`);
  const _CT_VEH_RE = /^(?:\d{1,2}\s*[-–—]\s*|i{1,3}\s*[-–—]|otomobil|motosiklet|minibüs|otobüs|kamyon|kamyonet|panelvan|uçak|helikopter|yat|kotra|tekne)/;
  const _CT_DIGIT_RE = /^\d{1,3}$/;

  const isNumVal = (s) => _CT_NUM_VAL_RE.test(norm(s));
  const isAmtTok = (s) => _CT_AMT_TOKEN_RE.test(norm(s));
  const isAgeCell = (s) => _CT_AGE_RE.test(norm(s));
  const isEngCell = (s) => _CT_ENG_RE.test(norm(s));
  const isVehCell = (s) => _CT_VEH_RE.test(norm(s));
  const isProseNote = (s) => _CT_PROSE_NOTE_RE.test(norm(s));
  const isAltCetvel = (s) => _CT_ALT_CETVEL_NORM_RE.test(norm(s));

  function romenSayiya(s) {
    const u = String(s || '').toUpperCase().trim();
    if (!u || ![...u].every((c) => _CT_ROMEN_VAL[c] != null)) return trLower(s);
    let tot = 0, prev = 0;
    for (let i = u.length - 1; i >= 0; i--) {
      const val = _CT_ROMEN_VAL[u[i]];
      tot = val < prev ? tot - val : tot + val;
      prev = val;
    }
    return String(tot);
  }

  function normCetvelNo(noRaw) {
    const s = String(noRaw || '').replace(/^[(\[.\s]+|[)\].\s]+$/g, '').trim();
    if (!s) return '';
    if (s.includes('/')) {
      const idx = s.indexOf('/');
      const p1 = s.slice(0, idx), p2 = s.slice(idx + 1);
      const p1n = /^[IVXLCDM]+$/i.test(p1) ? romenSayiya(p1) : trLower(p1);
      return p1n + '/' + trLower(p2);
    }
    if (/^[IVXLCDM]+$/i.test(s)) return romenSayiya(s);
    const m = s.match(/^EK\s*[-–—]?\s*([IVXLCDM]+|\d+)?$/i);
    if (m) {
      let sfx = m[1] || '';
      if (sfx && /^[IVXLCDM]+$/i.test(sfx)) sfx = romenSayiya(sfx);
      return sfx ? 'ek' + trLower(sfx) : 'ek';
    }
    return trLower(s);
  }

  function editoryalBaslikMi(s) {
    const st = String(s || '').replace(/^[\s#*]+/, '').replace(/[\s*]+$/, '');
    if (!st) return false;
    const ns = norm(st);
    return SON_RE.test(ns) || _CT_EDIT_BASLIK_RE.test(ns);
  }

  function editoryalTabloBaslarMi(lines, idx) {
    const st = temizlePara(lines[idx] || '');
    if (!st) return false;
    const nst = norm(st);
    if (_CT_EDIT_BASLIK_RE.test(nst)) return true;
    if (!_CT_EDIT_KOLON_RE.test(nst)) return false;
    if (nst.includes('yürürlüğe giriş tarihi')) return true;
    const gorulduDeg = nst.startsWith('değiştiren');
    let say = 0, j = idx + 1;
    const n = lines.length;
    while (j < n && say < 12) {
      const sj = temizlePara(lines[j] || '');
      if (sj) {
        say++;
        const nsj = norm(sj);
        if (gorulduDeg && (nsj.includes('yürürlüğe giriş') || nsj.includes('resmî gazete') || nsj.includes('resmi gazete'))) {
          return true;
        }
      }
      j++;
    }
    return false;
  }

  function editoryalSatirBaglamiMi(lines, i, skipUntil, isUpperFlag = false) {
    const n = lines.length;
    if (!isUpperFlag) {
      const oncekiler = [];
      for (let k = i - 1; k > Math.max(-1, i - 6); k--) {
        const s = temizlePara(lines[k] || '');
        if (s) {
          oncekiler.push(s);
          if (oncekiler.length >= 2) break;
        }
      }
      for (const s of oncekiler) {
        if (/^(?:\d{1,5}|KHK[/ -]?\d+)$/i.test(s)) return true;
        if (TARIH_BAS_RE.test(s) || _CT_EDIT_TARIH_SONRA_RE.test(norm(s))) return true;
      }
    }
    const sonrakiler = [];
    for (let k = skipUntil + 1; k < Math.min(n, skipUntil + 6); k++) {
      const s = temizlePara(lines[k] || '');
      if (s) {
        sonrakiler.push(s);
        if (sonrakiler.length >= 2) break;
      }
    }
    for (const s of sonrakiler) {
      if (TARIH_BAS_RE.test(s) || _CT_EDIT_TARIH_SONRA_RE.test(norm(s))) return true;
    }
    return false;
  }

  function sonrakiDoluSatirlar(lines, idx, limit = 12) {
    const out = [];
    let j = idx;
    const n = lines.length;
    while (j < n && out.length < limit) {
      const s = temizlePara(lines[j] || '');
      if (s) out.push([j, s]);
      j++;
    }
    return out;
  }

  function tabloBenzeriDevamMi(lines, idx) {
    const sonraki = sonrakiDoluSatirlar(lines, idx + 1, 14);
    if (!sonraki.length) return false;
    let kisa = 0, ipucu = 0;
    for (const [, s] of sonraki) {
      const ns = norm(s);
      if (_CT_EDIT_BASLIK_RE.test(ns) || _CT_EDIT_KOLON_RE.test(ns)) return false;
      if (_CT_SEQ_DOT_RE.test(s) || _CT_GTIP_RE.test(s) || isNumVal(s) || isAmtTok(s)) ipucu++;
      else if (_CT_HDR_CUES.some((cue) => ns.includes(cue))) ipucu++;
      if (s.length <= 75 && !s.endsWith('.')) kisa++;
    }
    return ipucu >= 1 || kisa >= 3;
  }

  const cetvelBasligiCozHam = (s) => _CT_SAYILI_RE.test(s) || _CT_EK_RE.test(s) || _CT_TABLO_NO_RE.test(s);

  function tabloKolonBasligiMi(s) {
    const st = temizlePara(s);
    if (!st || st.length > 90) return false;
    if (isAgeCell(st)) return true;
    const nst = norm(st);
    if (new Set([
      '(tl)', '(ytl)', '(%)', '(da)', 'tl', 'tutari', 'tutar', 'orani', 'yaş',
      'derece', 'dereceler', 'derecesi', 'ek gösterge', 'ek göstergeler',
      'sira no', 'no', 'unvan', 'unvani', 'birimi', 'sinifi', 'adedi',
      'toplam', 'kadrosu', 'kurumu', 'teşkilati',
    ]).has(nst)) return true;
    return _CT_HDR_CUES.some((cue) =>
      nst === cue || nst.startsWith(cue + ' ') || nst.startsWith(cue + '/') ||
      nst.endsWith(' ' + cue) || nst.endsWith('/' + cue)
    );
  }

  function baslikSonrasiEkler(lines, i) {
    const n = lines.length;
    const fns = [];
    const skipLines = new Set();
    let j = i + 1;
    let notGoruldu = false, notSay = 0;
    const fnAdd = (rawS) => {
      const ms = String(rawS || '').match(_FN_REF_ALL_RE);
      if (ms) ms.forEach((x) => fns.push(String(parseInt(x.replace(/\D/g, ''), 10))));
    };
    while (j < n && j - i <= 10) {
      const rawS = (lines[j] || '').trim();
      if (!rawS) { j++; continue; }
      const cleanS = temizlePara(rawS);
      if (FN_REF_ONLY.test(rawS)) {
        fnAdd(rawS);
        skipLines.add(j);
        j++;
        continue;
      }
      if (isNotBas(cleanS) && !_CT_SEQ_DOT_RE.test(cleanS) && notSay < 2) {
        notGoruldu = true;
        notSay++;
        j++;
        continue;
      }
      if (isUpper(cleanS) && cleanS.length <= 110 &&
          !cetvelBasligiCozHam(cleanS) &&
          !editoryalBaslikMi(cleanS) &&
          !_CT_EDIT_KOLON_RE.test(norm(cleanS)) &&
          !tabloKolonBasligiMi(cleanS) &&
          !_CT_SEQ_DOT_RE.test(cleanS) &&
          !_CT_SUB_SEC_RE.test(cleanS) &&
          !_CT_ROMEN_SEC_RE.test(cleanS) &&
          !isAltCetvel(cleanS)) {
        const altParcalar = [];
        let k = j;
        while (k < n) {
          const rsK = (lines[k] || '').trim();
          if (!rsK) break;
          const clK = temizlePara(rsK);
          if (isUpper(clK) && clK.length <= 110 &&
              !cetvelBasligiCozHam(clK) &&
              !tabloKolonBasligiMi(clK) &&
              !_CT_SEQ_DOT_RE.test(clK) &&
              !_CT_SUB_SEC_RE.test(clK) &&
              !_CT_ROMEN_SEC_RE.test(clK) &&
              !isAltCetvel(clK)) {
            altParcalar.push(clK.replace(_CT_SUBS_TRIM_RE, '').trim());
            fnAdd(rsK);
            skipLines.add(k);
            k++;
          } else break;
        }
        if (altParcalar.length) {
          const skipUntil = !notGoruldu ? (k - 1) : i;
          return { subT: altParcalar.join(' '), subFns: fns, skipUntil, skipLines };
        }
      }
      break;
    }
    let skipUntil = i;
    while (skipLines.has(skipUntil + 1) && !notGoruldu) skipUntil++;
    return { subT: '', subFns: fns, skipUntil, skipLines };
  }

  function cetvelBasligiCoz(lines, i, inlineMod = false) {
    const rawL = (lines[i] || '').trim();
    if (!rawL || rawL.length > 150) return null;
    if (editoryalBaslikMi(rawL) || editoryalTabloBaslarMi(lines, i)) return null;
    const cleanS = temizlePara(rawL);
    if (!cleanS || isLowerChar(cleanS[0]) || parseHead(cleanS, true)) return null;
    if (isAltCetvel(cleanS)) return null;
    const nc = norm(cleanS);
    if (_CT_REF_SUFFIX_RE.test(nc)) return null;
    const titleFns = [];
    const msTitle = rawL.match(_FN_REF_ALL_RE);
    if (msTitle) msTitle.forEach((x) => titleFns.push(String(parseInt(x.replace(/\D/g, ''), 10))));
    const testLine = rawL.replace(_CT_SUBS_TRIM_RE, '').trim();
    const cekirdek = temizlePara(testLine.replace(/\([^)]*\)/g, ''));
    const isUpp = Boolean(cekirdek) && isUpper(cekirdek);

    let m = testLine.match(_CT_SAYILI_RE);
    if (m && m.groups) {
      const ekBas = (m.groups.ek_bas || '').trim();
      if (ekBas && /[a-zçğıöşü]/.test(ekBas)) return null;
      const rawNo = (m.groups.pno || m.groups.ano || '').trim();
      const turRaw = norm(m.groups.tur);
      const tur = _CT_TUR_MAP[turRaw] || 'cetvel';
      const noNorm = normCetvelNo(rawNo);
      const dispNo = (m.groups.pno || /^[IVXLCDM]+(?:\/[A-Z0-9]+)?$/i.test(rawNo))
        ? `(${trUpper(rawNo)})`
        : rawNo;
      let etiketTur = _CT_TUR_ETIKET[tur] || 'Sayılı Cetvel';
      if (norm(m.groups.etiket) === 'numarali') etiketTur = etiketTur.replace('Sayılı', 'Numaralı');
      const label = `${dispNo} ${etiketTur}`;
      const ekNot = (m.groups.ek_not || '').trim();
      let title = ekBas ? ekBas : ((!ekNot || isNotBas('(' + ekNot + ')')) ? '' : ekNot);
      let skipUntil = i, skipLines = new Set();
      if (!title || ekBas) {
        const sub = baslikSonrasiEkler(lines, i);
        if (sub.subT) title = (title + ' ' + sub.subT).trim();
        titleFns.push(...sub.subFns);
        skipUntil = sub.skipUntil;
        skipLines = sub.skipLines;
      }
      return {
        tur, no: noNorm, raw_no: rawNo, label, title,
        title_fns: [...new Set(titleFns)].sort((a, b) => +a - +b),
        skip_until: skipUntil, skip_lines: skipLines, is_upper: isUpp,
      };
    }

    m = testLine.match(_CT_EK_RE);
    if (m && m.groups && !inlineMod) {
      let rawNo = m.groups.no.trim().replace(/\s+/g, '-');
      if (norm(rawNo) === 'ek' && !m.groups.tur) {
        const sonEk = sonrakiDoluSatirlar(lines, i + 1, 1);
        if (!(sonEk.length && /^(?:liste|cetvel|tablo|tarife|çizelge)/.test(norm(sonEk[0][1])))) rawNo = '';
      }
      if (rawNo) {
        const tur = _CT_TUR_MAP[norm(m.groups.tur || 'ek')] || 'ek';
        let noNorm = normCetvelNo(rawNo);
        if (!noNorm.startsWith('ek')) noNorm = 'ek' + noNorm;
        if (tabloBenzeriDevamMi(lines, i)) {
          let label = /^ek/i.test(rawNo) ? rawNo.toUpperCase() : trTitle(rawNo);
          if (m.groups.tur) label += ' ' + trTitle(m.groups.tur);
          const sub = baslikSonrasiEkler(lines, i);
          titleFns.push(...sub.subFns);
          return {
            tur, no: noNorm, raw_no: rawNo, label, title: sub.subT,
            title_fns: [...new Set(titleFns)].sort((a, b) => +a - +b),
            skip_until: sub.skipUntil, skip_lines: sub.skipLines, is_upper: isUpp,
          };
        }
      }
    }

    m = testLine.match(_CT_TABLO_NO_RE);
    if (m && m.groups && tabloBenzeriDevamMi(lines, i)) {
      const tur = _CT_TUR_MAP[norm(m.groups.tur)] || 'tablo';
      const rawNo = m.groups.no.replace(/^[()]+|[()]+$/g, '');
      const noNorm = normCetvelNo(rawNo);
      const label = `${trTitle(m.groups.tur)} ${trUpper(rawNo)}`;
      return {
        tur, no: noNorm, raw_no: rawNo, label, title: '',
        title_fns: [...new Set(titleFns)].sort((a, b) => +a - +b),
        skip_until: i, skip_lines: new Set(), is_upper: isUpp,
      };
    }

    if (!inlineMod) {
      m = testLine.match(_CT_ADLI_RE);
      if (m && m.groups) {
        const ad = temizlePara(m.groups.ad);
        const nad = norm(ad);
        if (!/\b(?:sayili|numarali)\b/.test(nad) && tabloBenzeriDevamMi(lines, i)) {
          const tur = _CT_TUR_MAP[norm(m.groups.tur)] || 'cetvel';
          return {
            tur, no: '1', raw_no: '1', label: trTitle(ad), title: '',
            title_fns: [...new Set(titleFns)].sort((a, b) => +a - +b),
            skip_until: i, skip_lines: new Set(), is_upper: isUpp,
          };
        }
      }
    }
    return null;
  }

  function cetvelAnahtarSec(cb, kullanilan) {
    const tur = cb.tur;
    const no = cb.no || '1';
    const base = (tur === 'ek' && no.startsWith('ek')) ? no : (tur + no);
    let cand = base;
    let n = 2;
    while (kullanilan.has(cand)) { cand = `${base}_${n}`; n++; }
    return cand;
  }

  function cetvelHaritaKaydet(harita, key, cb, siraNo) {
    const add = (k) => { if (k && !(k in harita)) harita[k] = key; };
    const tur = cb.tur, no = cb.no;
    add('c' + siraNo);
    if (no) {
      add('c' + no);
      add('c' + no.replace(/\//g, ''));
      add(tur + no);
      add(tur + no.replace(/\//g, ''));
      add('cetvel' + no);
    }
    add(key);
    const rawN = norm(cb.raw_no || '').replace(/^[()\s]+|[()\s]+$/g, '');
    if (rawN) {
      add(tur + rawN);
      add('c' + rawN);
    }
  }

  function cetvelRawDilim(lines, start, end, skipLines) {
    if (!skipLines || !skipLines.size) return lines.slice(start, end);
    const out = [];
    for (let k = start; k < end; k++) if (!skipLines.has(k)) out.push(lines[k]);
    return out;
  }

  function p2CetvelleriAyir(rawLines) {
    const n = rawLines.length;
    if (n < 5) return null;
    let ilkI = null, ilkCb = null, gorulduGovde = false;
    for (let i = 0; i < n; i++) {
      const l = rawLines[i];
      const st = l.trim();
      if (!st) continue;
      const cb = cetvelBasligiCoz(rawLines, i, false);
      if (cb && gorulduGovde) {
        let prev = '';
        for (let j = i - 1; j >= 0; j--) {
          if (rawLines[j].trim()) { prev = temizlePara(rawLines[j]); break; }
        }
        let digerCetvel = false;
        for (let k = cb.skip_until + 1; k < n; k++) {
          if (cetvelBasligiCoz(rawLines, k, false)) { digerCetvel = true; break; }
        }
        if (prev.endsWith(':') && !digerCetvel && !norm(prev).endsWith('yürütür.') && !norm(prev).endsWith('girer.')) {
          return null;
        }
        ilkI = i; ilkCb = cb;
        break;
      }
      if (bodyLine(l) || st.length > 15) gorulduGovde = true;
    }
    if (ilkI === null) return null;
    const cetveller = [];
    let bekleyenEk = [];
    let curCb = ilkCb;
    let curStart = ilkCb.skip_until + 1;
    let i = curStart;
    while (i < n) {
      if (editoryalBaslikMi(rawLines[i]) || editoryalTabloBaslarMi(rawLines, i)) {
        let endC = i;
        while (endC > curStart && !rawLines[endC - 1].trim()) endC--;
        if (endC > curStart && /^\d{1,5}$/.test(rawLines[endC - 1].trim())) endC--;
        curCb.raw = cetvelRawDilim(rawLines, curStart, endC, curCb.skip_lines);
        if (curCb.raw.some((x) => x.trim())) {
          if (bekleyenEk.length) {
            curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
            bekleyenEk = [];
          }
          cetveller.push(curCb);
        }
        curCb = null;
        break;
      }
      const ncb = cetvelBasligiCoz(rawLines, i, false);
      if (ncb) {
        curCb.raw = cetvelRawDilim(rawLines, curStart, i, curCb.skip_lines);
        if (curCb.raw.some((x) => x.trim())) {
          if (bekleyenEk.length) {
            curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
            bekleyenEk = [];
          }
          cetveller.push(curCb);
        } else {
          bekleyenEk.push(curCb);
        }
        curCb = ncb;
        curStart = ncb.skip_until + 1;
        i = curStart;
        continue;
      }
      i++;
    }
    if (curCb !== null) {
      curCb.raw = cetvelRawDilim(rawLines, curStart, n, curCb.skip_lines);
      if (curCb.raw.some((x) => x.trim())) {
        if (bekleyenEk.length) {
          curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
          bekleyenEk = [];
        }
        cetveller.push(curCb);
      }
    }
    if (!cetveller.length) return null;
    return [rawLines.slice(0, ilkI), cetveller];
  }

  function p34CetvelleriBul(lines, tail, fnEnd) {
    const cetveller = [];
    let bekleyenEk = [];
    let mode = 'skip', curCb = null, curStart = tail, i = tail;
    while (i < fnEnd) {
      const l = lines[i], st = l.trim();
      if (!st) { i++; continue; }
      if (editoryalBaslikMi(l) || editoryalTabloBaslarMi(lines, i)) {
        if (mode === 'cetvel' && curCb !== null) {
          let endC = i;
          while (endC > curStart && !lines[endC - 1].trim()) endC--;
          if (endC > curStart && /^\d{1,5}$/.test(lines[endC - 1].trim())) endC--;
          curCb.raw = cetvelRawDilim(lines, curStart, endC, curCb.skip_lines);
          if (curCb.raw.some((x) => x.trim())) {
            if (bekleyenEk.length) {
              curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
              bekleyenEk = [];
            }
            cetveller.push(curCb);
          }
          curCb = null;
        }
        bekleyenEk = [];
        mode = 'editoryal';
        i++;
        continue;
      }
      const cb = cetvelBasligiCoz(lines, i, false);
      if (cb) {
        if (editoryalSatirBaglamiMi(lines, i, cb.skip_until, cb.is_upper)) { i++; continue; }
        if (mode === 'editoryal' && !(cb.is_upper && tabloBenzeriDevamMi(lines, cb.skip_until))) { i++; continue; }
        if (mode === 'cetvel' && curCb !== null) {
          curCb.raw = cetvelRawDilim(lines, curStart, i, curCb.skip_lines);
          if (curCb.raw.some((x) => x.trim())) {
            if (bekleyenEk.length) {
              curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
              bekleyenEk = [];
            }
            cetveller.push(curCb);
          } else {
            bekleyenEk.push(curCb);
          }
        }
        mode = 'cetvel';
        curCb = cb;
        curStart = cb.skip_until + 1;
        i = curStart;
        continue;
      }
      i++;
    }
    if (mode === 'cetvel' && curCb !== null) {
      curCb.raw = cetvelRawDilim(lines, curStart, fnEnd, curCb.skip_lines);
      if (curCb.raw.some((x) => x.trim())) {
        if (bekleyenEk.length) {
          curCb.ek_anahtarlar = [...(curCb.ek_anahtarlar || []), ...bekleyenEk];
          bekleyenEk = [];
        }
        cetveller.push(curCb);
      }
    }
    return cetveller;
  }

  function p1OlasiligiVar(rawLines) {
    if (rawLines.length < 5) return false;
    for (const l of rawLines) {
      const st = l.trim();
      if (!st || st.length > 140) continue;
      const nst = norm(st);
      if ((nst.includes('sayili') || nst.includes('numarali')) &&
          (nst.includes('cetvel') || nst.includes('tarife') || nst.includes('liste') || nst.includes('tablo'))) return true;
      if (nst.startsWith('tablo') || nst.startsWith('çizelge')) return true;
      if (new Set(['sira no', 'ek gösterge', 'ek göstergeler', 'derece', 'dereceler', 'yaş', 'vergi tutari', 'g.t.i.p. no']).has(nst) ||
          nst.endsWith("tl'ye kadar") || nst.endsWith('tl’ye kadar')) return true;
    }
    return false;
  }

  function p1SatirlariAyir(rawLines, fn) {
    const n = rawLines.length;
    const parcalar = [];
    let proseBuf = [];
    let i = 0, bulundu = false;
    while (i < n) {
      const cb = cetvelBasligiCoz(rawLines, i, true);
      let adsizBas = false;
      if (!cb && tabloKolonBasligiMi(rawLines[i])) {
        const sonS = sonrakiDoluSatirlar(rawLines, i + 1, 4);
        if (sonS.length && sonS.slice(0, 2).some(([, s]) => tabloKolonBasligiMi(s) || isNumVal(s))) adsizBas = true;
      }
      if (!cb && !adsizBas && /(?:tl'ye kadar|tl’ye kadar)$/i.test(rawLines[i].trim())) {
        const sonS = sonrakiDoluSatirlar(rawLines, i + 1, 3);
        if (sonS.length && sonS[0][1].startsWith('%')) adsizBas = true;
      }
      if (cb || adsizBas) {
        if (proseBuf.length) { parcalar.push(['prose', proseBuf]); proseBuf = []; }
        const basIdx = cb ? cb.skip_until + 1 : i;
        let j = basIdx;
        const tabSatirlar = [];
        while (j < n) {
          if (j > basIdx && cetvelBasligiCoz(rawLines, j, true)) break;
          const st = temizlePara(rawLines[j]);
          if (j > basIdx + 2 && (/^\(\d+\)\s+\S/.test(st) || /^\(?(?:ek|değişik)\s+(?:fikra|cümle)(?![a-zçğıöşü])/.test(norm(st)))) {
            if (st.length > 60 || st.endsWith('.')) break;
          }
          if (j > basIdx + 4 && st.length > 135 && st.endsWith('.') && !_CT_SEQ_DOT_RE.test(st) && !isProseNote(st) &&
              (!st.includes('TL') || /(?:vergilendirilir|yetkilidir|esas alınır|uygulanır)\./i.test(st))) {
            break;
          }
          tabSatirlar.push(rawLines[j]);
          j++;
        }
        const { bloklar: tbTest } = cetvelGovdeCoz(tabSatirlar, fn);
        if (tbTest.some((b) => b.t === 'tablo')) {
          bulundu = true;
          parcalar.push(cb ? ['tablo_cb', [cb, tabSatirlar]] : ['tablo', tabSatirlar]);
        } else {
          if (cb) proseBuf.push(...rawLines.slice(i, j));
          else proseBuf.push(...tabSatirlar);
        }
        i = j;
        continue;
      }
      proseBuf.push(rawLines[i]);
      i++;
    }
    if (!bulundu) return null;
    if (proseBuf.length) parcalar.push(['prose', proseBuf]);
    return parcalar;
  }

  function duzMetinTemizle(s, refs) {
    let txt = String(s || '')
      .replace(/\*\*/g, '')
      .replace(/\x0c/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\\([^\w\s\\])/g, '$1')
      .replace(/^#+[ \t]*/, '')
      .replace(/==(?:[RGSMC0]::)?/g, '');
    txt = txt.replace(/[ \t]*\[\^?(\d+)\]/g, (_, d) => {
      const k = String(parseInt(d, 10));
      if (refs && !refs.includes(k)) refs.push(k);
      return `[${k}]`;
    });
    return txt.trim();
  }

  function hucreSatiriIsle(line, fn, refs, allowBareFn = true, prevTxt = '') {
    const raw = String(line || '').trim();
    const bold = raw.startsWith('**') && raw.endsWith('**') && raw.length > 4;
    let s = duzMetinTemizle(raw, refs);
    if (allowBareFn && s && _CT_DIGIT_RE.test(s)) {
      const k = String(parseInt(s, 10));
      if (fn && fn[k] && prevTxt) {
        const pt = prevTxt.trimEnd();
        if (pt.endsWith(')') || pt.endsWith('md.') || (pt === '0' && +k >= 10) ||
            (!isNumVal(pt) && !_CT_SEQ_DOT_RE.test(pt) && !/\d$/.test(pt))) {
          if (refs && !refs.includes(k)) refs.push(k);
          return { s: `[${k}]`, bold, isBareFn: true };
        }
      }
    }
    const mTail = s.match(/^(.*\))\s+(\d{1,3})$/);
    if (allowBareFn && mTail) {
      const k = String(parseInt(mTail[2], 10));
      if (fn && fn[k]) {
        if (refs && !refs.includes(k)) refs.push(k);
        s = `${mTail[1]}[${k}]`;
      }
    }
    return { s, bold, isBareFn: false };
  }

  function hucreBloklari(rawLines, fn, refs) {
    const bloklar = [];
    let cur = [];
    for (const l of rawLines) {
      const st = l.trim();
      if (!st) {
        if (cur.length) { bloklar.push(cur); cur = []; }
      } else {
        const stC = temizlePara(st);
        if (cur.length && (_CT_SEQ_DOT_RE.test(stC) || _CT_SUB_SEC_RE.test(stC) || isAltCetvel(stC) || isProseNote(stC))) {
          bloklar.push(cur);
          cur = [l];
        } else {
          cur.push(l);
        }
      }
    }
    if (cur.length) bloklar.push(cur);

    const sonuc = [];
    for (const b of bloklar) {
      const parcalar = [];
      let allBold = true;
      for (const rawL of b) {
        const prevT = parcalar.length ? parcalar[parcalar.length - 1] : '';
        const { s, bold, isBareFn } = hucreSatiriIsle(rawL, fn, refs, true, prevT);
        if (!s) continue;
        if (!bold) allBold = false;
        if (isBareFn && parcalar.length) {
          parcalar[parcalar.length - 1] += s;
        } else if (parcalar.length && s.startsWith('(') && (s.includes('md.)') || s.includes('Ek:') || s.includes('Değişik:') || s.includes('Mülga:') || s.includes('İptal:'))) {
          parcalar[parcalar.length - 1] += ' ' + s;
        } else if (parcalar.length && s && isLowerChar(s[0]) && (s.length >= 2 || !s.endsWith(')'))) {
          const pt = parcalar[parcalar.length - 1];
          if (pt && isAlphaChar(pt[pt.length - 1]) && (pt.length === 1 || '-–— '.includes(pt[pt.length - 2]))) {
            parcalar[parcalar.length - 1] += s;
          } else {
            parcalar.push(s);
          }
        } else {
          parcalar.push(s);
        }
      }
      if (!parcalar.length) continue;
      const txt = parcalar.join(' ').replace(/[ \t]+(?=\[\^?\d+\])/g, '').trim();
      if (sonuc.length && /^(?:\[\^?\d+\])+$/.test(txt)) {
        sonuc[sonuc.length - 1].txt += txt;
        continue;
      }
      if (sonuc.length && /^(?:yaş|ve\s+yukari\s+yaş)$/.test(norm(txt)) && /^\d{1,2}(?:\s*[-–—]\s*\d{1,2})?$/.test(sonuc[sonuc.length - 1].txt)) {
        sonuc[sonuc.length - 1].txt += ' ' + txt;
        continue;
      }
      if (sonuc.length && /^\d{1,3}(?:[-/][a-zA-Z0-9]{1,3})?[).]$/.test(sonuc[sonuc.length - 1].txt)) {
        if (!(sonuc[sonuc.length - 1].txt.endsWith('.') && tabloKolonBasligiMi(txt))) {
          sonuc[sonuc.length - 1].txt += ' ' + txt;
          sonuc[sonuc.length - 1].bold = sonuc[sonuc.length - 1].bold || allBold;
          continue;
        }
      }
      if (sonuc.length && isNotBas(txt) && /^\d{1,3}(?:[-/][a-zA-Z0-9]{1,3})?[).]/.test(sonuc[sonuc.length - 1].txt)) {
        sonuc[sonuc.length - 1].txt += ' ' + txt;
        continue;
      }
      sonuc.push({ txt, bold: allBold });
    }
    return sonuc;
  }

  function hizaHesapla(sutunlar, satirlar) {
    const k = sutunlar.length;
    const hizalar = [];
    for (let j = 0; j < k; j++) {
      let say = 0, top = 0;
      for (const sat of satirlar) {
        if (!Array.isArray(sat) || j >= sat.length) continue;
        const v = sat[j].trim();
        if (!v) continue;
        top++;
        if (isNumVal(v) || isAmtTok(v)) say++;
      }
      const nk = j < sutunlar.length ? norm(sutunlar[j]) : '';
      if (j === 0 && (nk === 'no' || nk === 'sira no' || nk === 'sıra' || nk === 'sira' || nk === 'g.t.i.p. no' || nk === 'gtip')) hizalar.push('L');
      else if (top > 0 && say / top >= 0.65) hizalar.push('R');
      else hizalar.push('L');
    }
    return hizalar;
  }

  function mtvRowspanCoz(bloklar, idx, nBlok, sutunlar) {
    const satirlar = [];
    let i = idx;
    const k = sutunlar.length;
    let curTip = '', curMot = '', tipYazildi = false, motYazildi = false;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      if (t.length > 130 && t.endsWith('.')) break;
      if (isVehCell(t) && !isAgeCell(t) && !isNumVal(t)) {
        curTip = t; tipYazildi = false; curMot = ''; motYazildi = false; i++;
        continue;
      }
      if (isEngCell(t) && !isAgeCell(t) && !isNumVal(t)) {
        curMot = t; motYazildi = false; i++;
        continue;
      }
      if (isAgeCell(t)) {
        let val = '';
        if (i + 1 < nBlok && (isNumVal(bloklar[i + 1].txt) || isAmtTok(bloklar[i + 1].txt))) {
          val = bloklar[i + 1].txt;
          i += 2;
        } else i++;
        const c0 = !tipYazildi ? curTip : '';
        const c1 = !motYazildi ? curMot : '';
        tipYazildi = true; motYazildi = true;
        if (k === 4) satirlar.push([c0, c1, t, val]);
        else if (k === 3) satirlar.push([c0 || c1, t, val]);
        else satirlar.push([t, val]);
        continue;
      }
      if (i + 1 < nBlok && (isNumVal(bloklar[i + 1].txt) || isAmtTok(bloklar[i + 1].txt))) {
        const c0 = !tipYazildi ? curTip : '';
        tipYazildi = true;
        if (k === 3) satirlar.push([c0, t, bloklar[i + 1].txt]);
        else satirlar.push([c0 ? `${c0} - ${t}` : t, bloklar[i + 1].txt]);
        i += 2;
        continue;
      }
      break;
    }
    return [satirlar, i];
  }

  function baslikSutunlariTopla(bloklar, start, nBlok) {
    const rawH = [];
    let j = start;
    while (j < nBlok && rawH.length < 12) {
      const t = bloklar[j].txt;
      if (tabloKolonBasligiMi(t) || (bloklar[j].bold && t.length <= 38 && !_CT_SEQ_DOT_RE.test(t) && !_CT_SUB_SEC_RE.test(t) && !_CT_ROMEN_SEC_RE.test(t))) {
        rawH.push(t);
        j++;
      } else if (new Set(['(TL)', '(YTL)', '(%)', '(A)', '(B)', 'Tutarı', 'Oranı', 'Olan']).has(t) && rawH.length) {
        rawH[rawH.length - 1] += ' ' + t;
        j++;
      } else break;
    }
    if (rawH.length < 2) return [null, start, '', 0];
    let hdrs = [];
    for (const h of rawH) {
      const nh = norm(h);
      if (hdrs.length && (
        new Set(['(tl)', '(ytl)', '(%)', '(da)', 'tutari', 'orani', 'olan', 'miktar', 'miktari', 'süresi', 'numarasi', 'adi']).has(nh) ||
        new Set(['uygulanacak', 'asgari maktu', 'vergi', 'kanunla', 'satir']).has(norm(hdrs[hdrs.length - 1])) ||
        (nh === 'adi' && (norm(hdrs[hdrs.length - 1]).endsWith('müdürlüğünün') || norm(hdrs[hdrs.length - 1]).endsWith('kurumunun')))
      )) {
        hdrs[hdrs.length - 1] += ' ' + h;
      } else if (hdrs.length && nh.startsWith('ile ödenecek') && norm(hdrs[hdrs.length - 1]).includes('yaş')) {
        hdrs[hdrs.length - 1] += ' ' + h;
      } else {
        hdrs.push(h);
      }
    }
    const ilkYas = hdrs.findIndex((h) => isAgeCell(h));
    if (ilkYas >= 1 && hdrs.slice(ilkYas).filter((h) => isAgeCell(h)).length >= 2) {
      const yaslar = hdrs.slice(ilkYas).filter((h) => isAgeCell(h));
      let leadHdrs = hdrs.slice(0, ilkYas).filter((h) => !norm(h).includes('taşitlarin yaşlari'));
      const ustParcalar = hdrs.slice(0, ilkYas).filter((h) => norm(h).includes('taşitlarin yaşlari'));
      if (!leadHdrs.length) leadHdrs = [hdrs[0]];
      const ustBas = ustParcalar.join(' ').trim();
      return [leadHdrs.concat(yaslar), j, ustBas, leadHdrs.length];
    }
    if (hdrs.length === 2 && (norm(hdrs[0]).includes('kanunla getirilen') || norm(hdrs[1]).includes('uygulanacak'))) {
      hdrs = ['Konu / İşlem'].concat(hdrs);
    }
    const veriBloklar = bloklar.slice(j, Math.min(nBlok, j + 45)).filter((b) => !b.txt.startsWith('(') && !isNotBas(b.txt));
    if (veriBloklar.length >= 4) {
      const gIdx = [];
      veriBloklar.forEach((b, idx) => { if (_CT_GTIP_RE.test(b.txt)) gIdx.push(idx); });
      if (gIdx.length >= 2 && gIdx[1] - gIdx[0] >= 2 && gIdx[1] - gIdx[0] <= 6) {
        const stride = gIdx[1] - gIdx[0];
        while (hdrs.length > stride && hdrs.length >= 2) {
          hdrs[hdrs.length - 2] += ' ' + hdrs[hdrs.length - 1];
          hdrs.pop();
        }
      } else {
        const seqIdx = [];
        veriBloklar.forEach((b, idx) => { if (idx < 25 && ['1', '2', '3', '4'].includes(b.txt)) seqIdx.push(idx); });
        if (seqIdx.length >= 2 && veriBloklar[seqIdx[0]].txt === '1') {
          const iki = seqIdx.filter((idx) => idx > seqIdx[0] && veriBloklar[idx].txt === '2');
          if (iki.length && iki[0] - seqIdx[0] >= 2 && iki[0] - seqIdx[0] <= 6) {
            const stride = iki[0] - seqIdx[0];
            while (hdrs.length > stride && hdrs.length >= 2) {
              hdrs[hdrs.length - 2] += ' ' + hdrs[hdrs.length - 1];
              hdrs.pop();
            }
          }
        }
      }
    }
    return [hdrs, j, '', 0];
  }

  function yatayYasTarifeCoz(bloklar, start, nBlok, hdrs, spanAlt, kLead = 1) {
    const kAges = hdrs.length - kLead;
    const satirlar = [];
    let i = start, lastDataEndI = start;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      if (/^\(?(?:ek|değişik)\s+(?:fikra|cümle)(?![a-zçğıöşü])/.test(norm(t)) || /^[a-zçğıöşü]\)\s+/.test(t)) break;
      if ((t.length > 45 && isLowerChar(t[0])) || (t.length > 120 && (t.endsWith('.') || t.endsWith(',')) && !isVehCell(t))) break;
      if (t.length > 160 && t.endsWith('.')) break;
      if (kLead > 1) {
        if (isVehCell(t) && !isEngCell(t) && !isAgeCell(t)) {
          let lblV = t, j = i + 1;
          while (j < nBlok && isNotBas(bloklar[j].txt)) { lblV += ' ' + bloklar[j].txt; j++; }
          satirlar.push({ bolum: lblV });
          i = j;
          continue;
        }
        const txtBlks = [];
        let j = i;
        while (j < nBlok && txtBlks.length < kLead) {
          const bt = bloklar[j].txt;
          if (editoryalBaslikMi(bt) || isProseNote(bt) || isAltCetvel(bt)) break;
          if (/^\(?(?:ek|değişik)\s+(?:fikra|cümle)(?![a-zçğıöşü])/.test(norm(bt)) || /^[a-zçğıöşü]\)\s+/.test(bt)) break;
          if ((bt.length > 45 && isLowerChar(bt[0])) || (bt.length > 120 && (bt.endsWith('.') || bt.endsWith(',')) && !isVehCell(bt))) break;
          if (bt.length > 160 && bt.endsWith('.')) break;
          if (isVehCell(bt) && !isEngCell(bt) && !isAgeCell(bt)) break;
          if (isNumVal(bt) || isAmtTok(bt)) break;
          if (isNotBas(bt) && txtBlks.length) {
            txtBlks[txtBlks.length - 1] += ' ' + bt;
            j++;
            continue;
          }
          txtBlks.push(bt);
          j++;
        }
        const numBlks = [];
        let kv = j;
        const needN = kAges + Math.max(kLead - txtBlks.length, 0);
        while (kv < nBlok && numBlks.length < needN) {
          const vt = bloklar[kv].txt;
          if (isNumVal(vt) || isAmtTok(vt)) { numBlks.push(vt); kv++; }
          else break;
        }
        if (numBlks.length >= kAges && txtBlks.length) {
          const ages = numBlks.slice(numBlks.length - kAges);
          let lead = txtBlks.concat(numBlks.slice(0, numBlks.length - kAges));
          if (lead.length === kLead - 1 && kLead === 3) {
            const l0 = lead[0].toLowerCase();
            lead = (l0.includes('cm³') || l0.includes('cm3')) ? [lead[0], '', lead[1]] : ['', lead[0], lead[1]];
          } else if (lead.length < kLead) {
            while (lead.length < kLead) lead.push('');
          } else if (lead.length > kLead) {
            lead = lead.slice(0, kLead - 1).concat([lead.slice(kLead - 1).join(' ')]);
          }
          satirlar.push(lead.concat(ages));
          i = kv;
          lastDataEndI = kv;
        } else if (numBlks.length && txtBlks.length) {
          const lead = txtBlks.slice(0, kLead);
          while (lead.length < kLead) lead.push('');
          const ag = numBlks.slice(0, kAges);
          while (ag.length < kAges) ag.push('');
          satirlar.push(lead.concat(ag));
          i = kv;
          lastDataEndI = kv;
        } else {
          if (!satirlar.length && t.length > 60) break;
          let lblB = txtBlks.length ? txtBlks.join(' ') : t;
          let nxt = txtBlks.length ? j : i + 1;
          while (nxt < nBlok && isNotBas(bloklar[nxt].txt)) { lblB += ' ' + bloklar[nxt].txt; nxt++; }
          satirlar.push({ bolum: lblB });
          i = nxt;
        }
        continue;
      }

      let lbl = t, j = i + 1;
      while (j < nBlok && isNotBas(bloklar[j].txt)) { lbl += ' ' + bloklar[j].txt; j++; }
      const vals = [];
      let kv = j;
      while (kv < nBlok && vals.length < kAges) {
        const vt = bloklar[kv].txt;
        if (isNumVal(vt) || isAmtTok(vt)) { vals.push(vt); kv++; }
        else break;
      }
      if (vals.length === kAges) {
        satirlar.push([lbl].concat(vals));
        i = kv;
        lastDataEndI = kv;
      } else if (vals.length) {
        while (vals.length < kAges) vals.push('');
        satirlar.push([lbl].concat(vals));
        i = kv;
        lastDataEndI = kv;
      } else {
        satirlar.push({ bolum: lbl });
        i = j;
      }
    }
    if (satirlar.length && !Array.isArray(satirlar[satirlar.length - 1])) {
      while (satirlar.length && !Array.isArray(satirlar[satirlar.length - 1])) satirlar.pop();
      i = lastDataEndI;
    }
    if (!satirlar.some(Array.isArray)) return null;
    return [{ t: 'tablo', alt: spanAlt, sutunlar: hdrs, hizalar: hizaHesapla(hdrs, satirlar), satirlar }, i];
  }

  function ekGostergeIzgaraCoz(bloklar, start, nBlok, hdrs) {
    const k = hdrs.length;
    const satirlar = [];
    let i = start;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      if (_CT_ROMEN_SEC_RE.test(t)) { satirlar.push({ bolum: t }); i++; continue; }
      const labels = [];
      let j = i;
      while (j < nBlok && labels.length < 12) {
        const lt = bloklar[j].txt;
        if (editoryalBaslikMi(lt) || isProseNote(lt) || isAltCetvel(lt) || _CT_ROMEN_SEC_RE.test(lt)) break;
        if (_CT_DEG_VAL_RE.test(lt) || _CT_EG_VAL_RE.test(lt)) break;
        labels.push(lt);
        j++;
      }
      const degs = [];
      let kd = j;
      while (kd < nBlok && degs.length < 30 && _CT_DEG_VAL_RE.test(bloklar[kd].txt)) { degs.push(bloklar[kd].txt); kd++; }
      const egs = [];
      let ke = kd;
      while (ke < nBlok && egs.length < 30 && _CT_EG_VAL_RE.test(bloklar[ke].txt)) { egs.push(bloklar[ke].txt); ke++; }

      if (labels.length && degs.length && egs.length) {
        if (labels.length === 1 && degs.length === egs.length) {
          for (let ir = 0; ir < degs.length; ir++) {
            const lb = ir === 0 ? labels[0] : '';
            satirlar.push(k >= 3 ? [lb, degs[ir], egs[ir]] : [(lb + (lb ? ' ' : '') + degs[ir]).trim(), egs[ir]]);
          }
          i = ke; continue;
        }
        if (labels.length === egs.length && degs.length === 1) {
          for (let ir = 0; ir < labels.length; ir++) {
            const dv = ir === 0 ? degs[0] : '';
            satirlar.push(k >= 3 ? [labels[ir], dv, egs[ir]] : [labels[ir], egs[ir]]);
          }
          i = ke; continue;
        }
        if (labels.length >= 2 && degs.length === 1 && egs.length === 1) {
          for (const lb of labels.slice(0, -1)) satirlar.push({ bolum: lb });
          const lastLb = labels[labels.length - 1];
          satirlar.push(k >= 3 ? [lastLb, degs[0], egs[0]] : [lastLb, egs[0]]);
          i = ke; continue;
        }
        const adet = Math.min(degs.length, egs.length);
        labels.forEach((lb, il) => {
          if (il === labels.length - 1) {
            for (let ir = 0; ir < adet; ir++) {
              satirlar.push(k >= 3 ? [ir === 0 ? lb : '', degs[ir], egs[ir]] : [ir === 0 ? lb : degs[ir], egs[ir]]);
            }
          } else satirlar.push({ bolum: lb });
        });
        i = egs.length > adet ? kd + adet : ke;
        continue;
      }
      if (!labels.length && degs.length && degs.length === egs.length) {
        const pad = Array(Math.max(k - 2, 0)).fill('');
        for (let ir = 0; ir < degs.length; ir++) satirlar.push(pad.concat([degs[ir], egs[ir]]));
        i = ke; continue;
      }
      if (labels.length && !degs.length && !egs.length) {
        if (labels.length === 1 && labels[0].length > 200 && labels[0].endsWith('.')) break;
        for (const lb of labels) satirlar.push({ bolum: lb });
        i = j; continue;
      }
      break;
    }
    if (!satirlar.some(Array.isArray)) return null;
    const outHdrs = k > 3 ? hdrs.slice(0, 3) : hdrs;
    return [{ t: 'tablo', alt: '', sutunlar: outHdrs, hizalar: hizaHesapla(outHdrs, satirlar), satirlar }, i];
  }

  function hiyerarsikTarifeCoz(bloklar, start, nBlok, hdrs = null) {
    const win = bloklar.slice(start, Math.min(nBlok, start + 60));
    const sayAmt = win.filter((b) => isAmtTok(b.txt)).length;
    const sayHiy = win.filter((b) => _CT_ROMEN_SEC_RE.test(b.txt) || _CT_SEQ_DOT_RE.test(b.txt) || _CT_SUB_SEC_RE.test(b.txt)).length;
    if (sayAmt < 2 || sayHiy + sayAmt < 4) return null;
    let ciftMi = Boolean(hdrs && hdrs.length === 3);
    if (!ciftMi && !hdrs) {
      for (let j = start; j < Math.min(nBlok - 1, start + 50); j++) {
        if (isAmtTok(bloklar[j].txt) && isAmtTok(bloklar[j + 1].txt)) { ciftMi = true; break; }
      }
    }
    let sutunlar;
    if (hdrs && (hdrs.length === 2 || hdrs.length === 3)) {
      sutunlar = hdrs;
      ciftMi = hdrs.length === 3;
    } else {
      sutunlar = ciftMi ? ['Konu / İşlem', 'Kanunla Getirilen', 'Uygulanacak'] : ['Konu / İşlem', 'Oran / Tutar'];
    }
    const satirlar = [];
    let i = start;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      if (t.replace(/\[(\d+)\]/g, '$1').length > 220 && !isAmtTok(t)) break;
      if (!hdrs) {
        const rhSub = baslikSutunlariTopla(bloklar, i, nBlok);
        if (rhSub[0] && rhSub[0].length === 3 && norm(rhSub[0][1]).includes('kanunla getirilen')) {
          sutunlar = rhSub[0]; ciftMi = true; i = rhSub[1];
          continue;
        }
      }
      if (isAmtTok(t)) {
        if (satirlar.length && Array.isArray(satirlar[satirlar.length - 1]) && !satirlar[satirlar.length - 1][satirlar[satirlar.length - 1].length - 1]) {
          satirlar[satirlar.length - 1][satirlar[satirlar.length - 1].length - 1] = t;
        }
        i++; continue;
      }
      const vals = [];
      let j = i + 1;
      const maxV = ciftMi ? 2 : 1;
      while (j < nBlok && vals.length < maxV) {
        const tv = bloklar[j].txt;
        if (isAmtTok(tv)) { vals.push(tv); j++; }
        else break;
      }
      if (!vals.length && (_CT_ROMEN_SEC_RE.test(t) || (bloklar[i].bold && t.length < 70))) {
        satirlar.push({ bolum: t }); i = j; continue;
      }
      if (ciftMi) {
        if (vals.length === 0) satirlar.push([t, '', '']);
        else if (vals.length === 1) satirlar.push([t, '', vals[0]]);
        else satirlar.push([t, vals[0], vals[1]]);
      } else {
        satirlar.push([t, vals.length ? vals[0] : '']);
      }
      i = j;
    }
    if (satirlar.filter(Array.isArray).length < 2) return null;
    return [{ t: 'tablo', alt: '', sutunlar, hizalar: hizaHesapla(sutunlar, satirlar), satirlar }, i];
  }

  function baslikliIzgaraCoz(bloklar, start, nBlok) {
    const resH = baslikSutunlariTopla(bloklar, start, nBlok);
    if (!resH || !resH[0]) return null;
    const [hdrs, j, spanAlt, kLead] = resH;
    if (hdrs.length < 2) return null;
    if (kLead) return yatayYasTarifeCoz(bloklar, j, nBlok, hdrs, spanAlt, kLead);

    const nhJoin = hdrs.map((x) => norm(x)).join(' ');
    if ((nhJoin.includes('silindir') || nhJoin.includes('taşit') || nhJoin.includes('koltuk') || nhJoin.includes('kalkiş')) &&
        (nhJoin.includes('yaş') || nhJoin.includes('tutar') || nhJoin.includes('vergi'))) {
      const [sats, endI] = mtvRowspanCoz(bloklar, j, nBlok, hdrs);
      if (sats.length) return [{ t: 'tablo', alt: spanAlt, sutunlar: hdrs, hizalar: hizaHesapla(hdrs, sats), satirlar: sats }, endI];
    }
    if (nhJoin.includes('kanunla getirilen') ||
        (nhJoin.includes('uygulanacak') && !nhJoin.includes('vergi tutari') && !nhJoin.includes('gtip') && !nhJoin.includes('g.t.i.p')) ||
        nhJoin.includes('kağidin cinsi') || nhJoin.includes('harç tutari')) {
      const ht = hiyerarsikTarifeCoz(bloklar, j, nBlok, hdrs.slice(0, 3));
      if (ht) return ht;
    }
    if ((nhJoin.includes('ek gösterge') || nhJoin.includes('derece')) && !nhJoin.includes('gtip') && !nhJoin.includes('g.t.i.p') && !nhJoin.includes('sira no')) {
      const egTab = ekGostergeIzgaraCoz(bloklar, j, nBlok, hdrs);
      if (egTab) return egTab;
    }
    if (bloklar.slice(j, Math.min(nBlok, j + 10)).some((b) => _CT_ROMEN_SEC_RE.test(b.txt))) {
      const ht = hiyerarsikTarifeCoz(bloklar, j, nBlok, hdrs.slice(0, 3));
      if (ht) return ht;
    }

    const k = hdrs.length;
    const satirlar = [];
    let i = j;
    const n0 = norm(hdrs[0]);
    const siraModu = n0 === 'sira no' || n0 === 'sira' || n0 === 'no';
    const gtipModu = n0.includes('g.t.i.p') || n0.includes('gtip');
    let beklenenNo = 1;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      if (t.length > 160 && t.endsWith('.')) break;
      if (gtipModu && !_CT_GTIP_RE.test(t) && (t.startsWith('(') || _CT_SUB_SEC_RE.test(t) || (bloklar[i].bold && t.length <= 100))) {
        let hasGtipSoon = false;
        for (let m_ = i + 1; m_ < Math.min(nBlok, i + 4); m_++) if (_CT_GTIP_RE.test(bloklar[m_].txt)) { hasGtipSoon = true; break; }
        if (hasGtipSoon) { satirlar.push({ bolum: t }); i++; continue; }
      }
      if (!gtipModu && !siraModu && _CT_SUB_SEC_RE.test(t)) { satirlar.push({ bolum: t }); i++; continue; }
      if (i + k > nBlok) break;
      const row = [];
      for (let c = 0; c < k; c++) row.push(bloklar[i + c].txt);
      if (siraModu && _CT_DIGIT_RE.test(row[0])) {
        beklenenNo = parseInt(row[0], 10) + 1;
        i += k;
        while (i < nBlok && !_CT_DIGIT_RE.test(bloklar[i].txt) && !isAltCetvel(bloklar[i].txt) && !isProseNote(bloklar[i].txt) && bloklar[i].txt.length <= 120) {
          if (editoryalBaslikMi(bloklar[i].txt)) break;
          if (isNotBas(bloklar[i].txt) || (i + 1 < nBlok && bloklar[i + 1].txt === String(beklenenNo))) {
            row[row.length - 1] += ' ' + bloklar[i].txt;
            i++;
          } else break;
        }
      } else if (gtipModu && _CT_GTIP_RE.test(row[0])) {
        i += k;
        while (i < nBlok && isNotBas(bloklar[i].txt)) { row[1] += ' ' + bloklar[i].txt; i++; }
      } else {
        i += k;
      }
      satirlar.push(row);
    }
    if (!satirlar.length) return null;
    return [{ t: 'tablo', alt: spanAlt, sutunlar: hdrs, hizalar: hizaHesapla(hdrs, satirlar), satirlar }, i];
  }

  function numaraliListeCoz(bloklar, start, nBlok) {
    const itemSay = bloklar.slice(start, Math.min(nBlok, start + 40)).filter((b) => _CT_SEQ_DOT_RE.test(b.txt)).length;
    if (itemSay < 2) return null;
    const satirlar = [];
    let tutarVar = false;
    let i = start;
    const canCont = (jj) => {
      if (jj >= nBlok) return false;
      const bt = bloklar[jj].txt;
      if (isNotBas(bt)) return true;
      return !bloklar[jj].bold && !isUpper(bt) && !_CT_SEQ_DOT_RE.test(bt) && !_CT_SUB_SEC_RE.test(bt) &&
        !isAltCetvel(bt) && !editoryalBaslikMi(bt) && !isProseNote(bt) && !isAmtTok(bt) && !isNumVal(bt) &&
        bt.length <= 120 && jj + 1 < nBlok && (_CT_SEQ_DOT_RE.test(bloklar[jj + 1].txt) || _CT_SUB_SEC_RE.test(bloklar[jj + 1].txt));
    };
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      const ms = t.match(_CT_SUB_SEC_RE);
      if (ms && (isUpper(t) || (t.length <= 85 && !t.endsWith('.')))) {
        satirlar.push({ bolum: t }); i++; continue;
      }
      const mn = t.match(_CT_SEQ_DOT_RE);
      if (mn) {
        const no = mn[1];
        let acik = (mn[3] || mn[4] || '').trim();
        let j = i + 1;
        while (j < nBlok && canCont(j)) { acik = (acik + ' ' + bloklar[j].txt).trim(); j++; }
        const acikSade = acik.replace(NOT_RE, '').replace(_FN_REF_ALL_RE, '').trim();
        if (!acikSade && j < nBlok) {
          const nt = bloklar[j].txt;
          if (!_CT_SEQ_DOT_RE.test(nt) && !_CT_SUB_SEC_RE.test(nt) && !isAltCetvel(nt) && !editoryalBaslikMi(nt) && !isAmtTok(nt)) {
            acik = (acik + ' ' + nt).trim();
            j++;
            while (j < nBlok && canCont(j)) { acik = (acik + ' ' + bloklar[j].txt).trim(); j++; }
          }
        }
        let tutar = '';
        if (j < nBlok && (isAmtTok(bloklar[j].txt) || ((tutarVar || !/^\d{4}$/.test(bloklar[j].txt)) && isNumVal(bloklar[j].txt)))) {
          if (!_CT_SEQ_DOT_RE.test(bloklar[j].txt)) {
            tutar = bloklar[j].txt;
            tutarVar = true;
            j++;
          }
        }
        satirlar.push([no, acik, tutar]);
        i = j;
        continue;
      }
      if (t.length <= 95 && !t.endsWith('.') && (bloklar[i].bold || isUpper(t))) {
        satirlar.push({ bolum: t }); i++; continue;
      }
      break;
    }
    if (satirlar.filter(Array.isArray).length < 2) return null;
    let sutunlar;
    if (tutarVar) {
      sutunlar = ['No', 'Kurum / Açıklama', 'Tutar / Oran'];
    } else {
      sutunlar = ['No', 'Kurum / Açıklama'];
      for (const s of satirlar) if (Array.isArray(s)) s.length = 2;
    }
    return [{ t: 'tablo', alt: '', sutunlar, hizalar: hizaHesapla(sutunlar, satirlar), satirlar }, i];
  }

  function anahtarDegerCoz(bloklar, start, nBlok) {
    const kv = [];
    let i = start;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t) || isProseNote(t) || isAltCetvel(t)) break;
      const m = t.match(/^([^:]{2,50}):\s+(.+)$/);
      if (m && !isNotBas(t)) { kv.push([m[1].trim(), m[2].trim()]); i++; }
      else break;
    }
    if (kv.length >= 3) {
      return [{ t: 'tablo', alt: '', sutunlar: ['Alan', 'Bilgi / Değer'], hizalar: ['L', 'L'], satirlar: kv }, i];
    }
    return null;
  }

  function cetvelGovdeCoz(rawLines, fn) {
    const refs = [];
    const bloklar = hucreBloklari(rawLines, fn, refs);
    const out = [];
    let i = 0;
    const nBlok = bloklar.length;
    while (i < nBlok) {
      const t = bloklar[i].txt;
      if (editoryalBaslikMi(t)) break;
      if (FN_REF_ONLY.test(t)) {
        if (out.length && (out[out.length - 1].t === 'p' || out[out.length - 1].t === 'baslik')) out[out.length - 1].metin += t;
        i++; continue;
      }
      if (isAltCetvel(t)) { out.push({ t: 'baslik', metin: t }); i++; continue; }
      if (isNotBas(t) && !_CT_SEQ_DOT_RE.test(t)) { out.push({ t: 'p', metin: t }); i++; continue; }
      if (isProseNote(t)) { out.push({ t: 'p', metin: t }); i++; continue; }
      if (!tabloKolonBasligiMi(t) && !_CT_ROMEN_SEC_RE.test(t) && i + 1 < nBlok) {
        const nh = baslikSutunlariTopla(bloklar, i + 1, nBlok);
        if (nh && nh[0] && t.length <= 120 && !t.endsWith('.') && !_CT_SEQ_DOT_RE.test(t)) {
          out.push({ t: 'baslik', metin: t }); i++; continue;
        }
      }
      const res = baslikliIzgaraCoz(bloklar, i, nBlok) ||
        hiyerarsikTarifeCoz(bloklar, i, nBlok) ||
        numaraliListeCoz(bloklar, i, nBlok) ||
        anahtarDegerCoz(bloklar, i, nBlok);
      if (res) {
        const [tab, ni] = res;
        if (out.length && out[out.length - 1].t === 'baslik' && !tab.alt) tab.alt = out.pop().metin;
        out.push(tab);
        i = ni;
        continue;
      }
      if (bloklar[i].bold || (t.length <= 85 && !t.endsWith('.') && !isNotBas(t))) out.push({ t: 'baslik', metin: t });
      else out.push({ t: 'p', metin: t });
      i++;
    }
    return { bloklar: out, refs };
  }

  function tabloDuzMetinler(bloklar) {
    const out = [];
    for (const b of bloklar) {
      if (b.t === 'p') {
        const txt = (b.metin || '').trim();
        if (txt) { b._pi = out.length; out.push(txt); }
      } else if (b.t === 'baslik') {
        const txt = (b.metin || '').trim();
        if (txt) out.push(txt);
      } else if (b.t === 'tablo') {
        const alt = (b.alt || '').trim();
        if (alt) out.push(alt);
        const sut = (b.sutunlar || []).map((x) => String(x).trim()).filter(Boolean);
        if (sut.length) out.push(sut.join(' | '));
        for (const sat of b.satirlar || []) {
          if (Array.isArray(sat)) {
            const vals = sat.map((x) => String(x).trim()).filter(Boolean);
            if (vals.length) out.push(vals.join(' | '));
          } else {
            const txt = String(sat.bolum || '').trim();
            if (txt) out.push(txt);
          }
        }
      }
    }
    return out;
  }

  function parse(md) {
    const t = prep(md);
    const L = t.split('\n');
    let end = L.length;
    for (let i = 0; i < L.length; i++) {
      if (son(L[i], L, i)) {
        end = i;
        while (end > 0 && !L[end - 1].trim()) end--;
        if (end > 0 && /^\d{1,5}$/.test(L[end - 1].trim())) end--;
        break;
      }
    }
    const { fn, fnStart } = fnParse(L, end);
    if (fnStart !== null && fnStart < end) end = fnStart;

    const _splitBlocks = (sliceLines) => {
      const blocks = [];
      let curBlk = [];
      for (const ln of sliceLines) {
        if (!ln.trim()) {
          if (curBlk.length) {
            if (blocks.length && curBlk.every((x) => FN_REF_ONLY.test(x))) blocks[blocks.length - 1].push(...curBlk);
            else blocks.push(curBlk);
            curBlk = [];
          }
        } else {
          curBlk.push(ln);
        }
      }
      if (curBlk.length) {
        if (blocks.length && curBlk.every((x) => FN_REF_ONLY.test(x))) blocks[blocks.length - 1].push(...curBlk);
        else blocks.push(curBlk);
      }
      return blocks;
    };

    const _isStructHeading = (cleaned, rawJoined) => {
      if (!cleaned) return false;
      const nc = norm(cleaned);
      if (cleaned.length < 85 && BIRIM_RE.test(nc)) return true;
      if (cleaned.length < 110 && BIRIM_ETIKETLI.test(nc)) return true;
      if (/^(?:ek|geçici|mükerrer|muvakkat)\s+maddeler?\s*:?$/.test(nc)) return true;
      if (cleaned.length < 160 && outlineMatch(cleaned)) return true;
      if (/^#+\s/.test(rawJoined.trim())) return true;
      if (isUpper(cleaned) && (cleaned.match(/[A-ZÇĞİÖŞÜ]/g) || []).length >= 2 && cleaned.length <= 120 &&
          !TARIH_BAS_RE.test(cleaned) && !META_RE.test(cleaned) && !cetvelBasligiCozHam(cleaned)) return true;
      return false;
    };

    const _canPeelHeading = (blk) => {
      const rawJoined = blk.map((x) => x.trim()).join(' ');
      const cleaned = clean(rawJoined);
      if (!cleaned) return /başl[ıi]k|başl[ıi][ğg][ıi]/i.test(rawJoined);
      if (blk.length > 4 || cleaned.length > 220 || META_RE.test(cleaned) || /^\d+$/.test(cleaned)) return false;
      if (!/[A-Za-zçğıöşüÇĞİÖŞÜ]/.test(cleaned)) return false;
      if (/^[a-zçğıöşü]/.test(cleaned)) {
        const words = cleaned.split(/\s+/);
        const lastW = norm(words[words.length - 1]);
        const isSub = /^([a-zçğıöşü])\1{0,2}\)\s+[A-ZÇĞİÖŞÜ]/.test(cleaned) &&
          cleaned.length <= 80 && words.length <= 9 &&
          !/[.;:!?,]["'”’)]*\s*$/.test(cleaned) &&
          !['ve', 'veya', 'ile', 'da', 'de', 'ya', 'ki', 'ise', 'olarak', 'için'].includes(lastW);
        if (!isSub) return false;
      }
      if (/^\(\d+\)|^-\s|^[a-zçğıöşü0-9]{1,3}\)\s+[a-zçğıöşü0-9]|^[A-ZÇĞİÖŞÜ]\)\s+[a-zçğıöşü]/.test(cleaned)) return false;
      if (/^[\[\(]/.test(cleaned) && !/^\((?:Başlığı|Değişik\s+başlık)/i.test(rawJoined)) return false;
      if (/[.;!?,]["'”’)]*$/.test(cleaned)) return false;
      const nc = norm(cleaned);
      if (cleaned.endsWith(':')) {
        const bodyBefore = nc.slice(0, -1).trim();
        if (cleaned.length > 95 || TURKCE_YUKLEM_SON.test(bodyBefore) || /[a-zçğıöşü]{4,}\.\s+/.test(cleaned)) return false;
      }
      if (/[a-zçğıöşü]{3,}\.\s+[A-ZÇĞİÖŞÜ]/.test(cleaned)) return false;
      if (TURKCE_YUKLEM_SON.test(nc)) return false;
      if (!_isStructHeading(cleaned, rawJoined) && /(?:^|\s)(?:ve|veya|ile|da|de|ya|ki|ise|olarak|için|üzere)$/.test(nc)) return false;
      if (cleaned.length <= 85 && nc !== 'ek' && !editoryalBaslikMi(cleaned) && cetvelBasligiCozHam(cleaned)) return false;
      return true;
    };

    const _peelBlocks = (sliceLines) => {
      const blocks = _splitBlocks(sliceLines);
      let firstCetvelBidx = null;
      for (let bi = 0; bi < blocks.length; bi++) {
        const rj = blocks[bi].map((x) => x.trim()).join(' ');
        const cl = clean(rj);
        if (cl && cl.length <= 85 && !/[.,;]$/.test(cl) && norm(cl) !== 'ek' && !editoryalBaslikMi(cl) && cetvelBasligiCozHam(cl)) {
          firstCetvelBidx = bi;
          break;
        }
      }
      const peeled = [];
      let splitIdx = blocks.length;
      for (let bi = blocks.length - 1; bi >= 0; bi--) {
        if (firstCetvelBidx !== null && bi <= firstCetvelBidx) break;
        const blk = blocks[bi];
        if (!_canPeelHeading(blk)) break;
        const rj = blk.map((x) => x.trim()).join(' ');
        const cl = clean(rj);
        if (peeled.length === 0 || _isStructHeading(cl, rj)) {
          peeled.push(blk);
          splitIdx = bi;
        } else {
          let hasStructAbove = false;
          for (let up = bi - 1; up >= Math.max(0, bi - 2); up--) {
            if (firstCetvelBidx !== null && up <= firstCetvelBidx) break;
            if (!_canPeelHeading(blocks[up])) break;
            const urj = blocks[up].map((x) => x.trim()).join(' ');
            if (_isStructHeading(clean(urj), urj)) { hasStructAbove = true; break; }
          }
          if (hasStructAbove) {
            peeled.push(blk);
            splitIdx = bi;
          } else {
            break;
          }
        }
      }
      peeled.reverse();
      return { bodyBlocks: blocks.slice(0, splitIdx), peeledBlocks: peeled };
    };

    const _blocksToLines = (blocks) => {
      const out = [];
      blocks.forEach((blk, idx) => {
        if (idx > 0) out.push('');
        out.push(...blk);
      });
      return out;
    };

    // Pass 1: validated article head locations
    const heads = [];
    const seenRawKeys = new Set();
    let inCetvel = false;
    const _nearNonEmpty = (idx, dir, limit) => {
      for (let step = 1; step <= limit; step++) {
        const j = idx + dir * step;
        if (j < 0 || j >= end) break;
        const st = L[j].trim();
        if (st) return st;
      }
      return '';
    };
    const _AMEND_PREV_RE = /(?:değiştirilmiştir|eklenmiştir|düzenlenmiştir|aşağıdaki\s+gibidir)[.:]?$|şekilde:$/;

    for (let i = 0; i < end; i++) {
      const l = L[i];
      const s = l.trim();
      if (!s) continue;
      const sClean = temizlePara(s);
      if (inCetvel) {
        if (BIRIM_RE.test(norm(sClean)) || /^(?:ek|geçici|mükerrer|muvakkat)\s+maddeler?\s*:?$/.test(norm(sClean))) {
          inCetvel = false;
        }
      }
      const h = parseHead(l);
      if (h) {
        const prevS = _nearNonEmpty(i, -1, 2);
        const nextS = _nearNonEmpty(i, 1, 3);
        // Rule A: parenthetical split guard (e.g. CMK 253 "suçunda (\nmadde 125\n)")
        if (prevS && (prevS.match(/\(/g) || []).length > (prevS.match(/\)/g) || []).length && nextS.startsWith(')')) {
          continue;
        }
        // Rule B: bare "Madde N" cell guard (e.g. Law 3520 lists, 4734 threshold table)
        if (!h.hasSep) {
          if (inCetvel) continue;
          if (nextS && (TARIH_BAS_RE.test(nextS) || /^[\d.,\s%-]+$/.test(nextS) || nextS.startsWith(')'))) continue;
        }
        // Rule C: quoted amending article guard (e.g. 4708, 5228, 4629)
        if (seenRawKeys.has(h.key)) {
          const prev4 = _nearNonEmpty(i, -1, 4);
          if (prev4 && (_AMEND_PREV_RE.test(norm(prev4)) || ((prev4.match(/"/g) || []).length % 2 === 1))) {
            continue;
          }
        }
        heads.push({ i, h });
        seenRawKeys.add(h.key);
        inCetvel = false;
        continue;
      }
      if (heads.length && !inCetvel && sClean.length <= 85 && !/[.,;]$/.test(sClean) && norm(sClean) !== 'ek' && !editoryalBaslikMi(sClean) && cetvelBasligiCozHam(sClean)) {
        inCetvel = true;
      }
    }

    // Pass 2: Backwards Block-Level Heading Peeling + strict conservation
    const arts = [];
    const seen = new Set();
    const nodes = [];
    const stack = {};
    const genelFns = new Set();
    const pre = [];
    const curSec = () => Object.keys(stack).sort((a, b) => +a - +b).map((k) => stack[k].txt);

    const _consumePeeled = (peeledBlocks, prevArt, isBeforeFirst) => {
      let node = null, buf = [], sonAnahat = null;
      const kapatBuf = (hedef) => {
        for (const [rawX, it, fns_] of buf) {
          if (hedef) hedef.txt += (hedef.txt.includes(': ') ? ' ' : ': ') + it;
          else if (prevArt) prevArt.lines.push(rawX);
          else if (isBeforeFirst && fns_.length) fns_.forEach((f) => genelFns.add(f));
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
      for (const blk of peeledBlocks) {
        const rawX = blk.map((x) => x.trim()).join(' ');
        const it = clean(rawX);
        const fns_ = (rawX.match(/\[\^?(\d+)\]/g) || []).map((n) => String(parseInt(n.replace(/\D/g, ''), 10)));
        if (!it || META_RE.test(it)) {
          if (!arts.length && fns_.length) fns_.forEach((f) => genelFns.add(f));
          continue;
        }
        let b = it.length < 85 ? norm(it).match(BIRIM_RE) : null;
        if (!b && it.length < 110) b = norm(it).match(BIRIM_ETIKETLI);
        const om = it.length < 160 ? outlineMatch(it) : null;
        if (b) yeniDugum(birimSeviye(b[1]), it, false);
        else if (/^(?:ek|geçici|mükerrer|muvakkat)\s+maddeler?\s*:?$/.test(norm(it))) {
          for (const k of Object.keys(stack)) delete stack[k];
          yeniDugum(1, it, false);
        } else if (om) yeniDugum(outlineSeviye(om[0]), it, true, fns_);
        else { buf.push([rawX, it, fns_]); sonAnahat = null; }
      }
      let title = '', titleFns = [];
      if (buf.length) {
        const popped = buf.pop();
        title = popped[1];
        titleFns = popped[2];
      }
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
      return { title, titleFns };
    };

    if (heads.length) {
      const preSlice = L.slice(0, heads[0].i);
      const { bodyBlocks: preBodyBlocks, peeledBlocks: prePeeled } = _peelBlocks(preSlice);
      pre.push(..._blocksToLines(preBodyBlocks));
      for (const x of pre) {
        const ms = x.match(/\[\^?(\d+)\]/g);
        if (ms) ms.forEach((n) => genelFns.add(String(parseInt(n.replace(/\D/g, ''), 10))));
      }
      let nextTitleInfo = _consumePeeled(prePeeled, null, true);

      for (let hi = 0; hi < heads.length; hi++) {
        const { h } = heads[hi];
        const baseKey = h.key;
        const baseLabel = (h.p ? h.p.split(/\s+/).filter(Boolean).map((x) => ({ 'geçici': 'Geçici', 'ek': 'Ek', 'mükerrer': 'Mükerrer', 'muvakkat': 'Muvakkat' }[x] || '')).join(' ') + ' ' : '') + 'Madde ' + numEtiket(h.num);
        let key = baseKey;
        let label = baseLabel;
        if (seen.has(baseKey)) {
          let dupN = 2;
          while (seen.has(`${baseKey}_${dupN}`)) dupN++;
          key = `${baseKey}_${dupN}`;
          label = `${baseLabel} (${dupN})`;
        }
        seen.add(key);
        const sec = curSec();
        const art = {
          k: key, label, title: nextTitleInfo.title,
          titleFns: [...new Set(nextTitleInfo.titleFns)], sec,
          lines: [], paras: [], fns: [], sondeg: '', cetvel: false, tabloBloklar: null,
        };
        if (h.rest) art.lines.push(h.rest);
        arts.push(art);
        nodes.push({ t: 'M', key });

        const sliceStart = heads[hi].i + 1;
        const sliceEnd = hi + 1 < heads.length ? heads[hi + 1].i : end;
        const slice = L.slice(sliceStart, sliceEnd);
        if (hi + 1 < heads.length) {
          const { bodyBlocks, peeledBlocks } = _peelBlocks(slice);
          if (bodyBlocks.length) {
            if (art.lines.length) art.lines.push('');
            art.lines.push(..._blocksToLines(bodyBlocks));
          }
          nextTitleInfo = _consumePeeled(peeledBlocks, art, false);
        } else {
          const blocks = _splitBlocks(slice);
          while (blocks.length && blocks[blocks.length - 1].length === 1 && BIRIM_RE.test(norm(blocks[blocks.length - 1][0].trim()))) {
            blocks.pop();
          }
          if (blocks.length) {
            if (art.lines.length) art.lines.push('');
            art.lines.push(..._blocksToLines(blocks));
          }
        }
      }
    } else {
      pre.push(...L.slice(0, end));
    }

    // Giriş metni (örn. Anayasa Başlangıç) — blok düzeyinde filtrele ki sarılmış satırlar ve dipnotlar kaybolmasın
    let girisStarted = false, sawBaslangic = false;
    const girisTitleFns = [], girisBlocks = [];
    for (const blk of _splitBlocks(pre)) {
      const joined = blk.map((x) => x.trim()).join(' ').trim();
      if (!joined) continue;
      const blkFns = (joined.match(/\[\^?(\d+)\]/g) || []).map((n) => String(parseInt(n.replace(/\D/g, ''), 10)));
      if (!girisStarted) {
        const cleaned = clean(joined);
        if (/^(?:başlangiç|giriş)$/.test(norm(cleaned))) {
          girisTitleFns.push(...blkFns);
          sawBaslangic = true;
          continue;
        }
        if (sawBaslangic && FN_ONLY_BLK.test(joined)) {
          girisTitleFns.push(...blkFns);
          continue;
        }
        if (/^(?:#|>|---+$)/.test(joined) ||
            META_RE.test(joined) ||
            (joined.length < 160 && blk.some((x) => META_RE.test(x.trim()))) ||
            /^[:\d\s.\-/()]+$/.test(joined) ||
            FN_ONLY_BLK.test(joined) ||
            !/[a-zçğıöşü]/.test(joined) ||
            !bodyLine(joined)) {
          continue;
        }
        girisStarted = true;
        girisBlocks.push(blk);
      } else {
        if (/^\d{1,5}$/.test(joined) || (joined.length < 120 && META_RE.test(joined))) continue;
        girisBlocks.push(blk);
      }
    }
    if (girisBlocks.reduce((acc, b) => acc + b.join(' ').length, 0) > 400 && arts.length) {
      const g = {
        k: 'giris', title: 'Başlangıç', titleFns: [...new Set(girisTitleFns)], sec: [],
        lines: _blocksToLines(girisBlocks),
        paras: [], fns: [], sondeg: '', cetvel: false, tabloBloklar: null,
      };
      arts.unshift(g);
      nodes.unshift({ t: 'M', key: 'giris' });
    }

    // P2 (son madde / bölüm içi müstakil cetveller) ve P3/P4 (son..fnStart arası cetveller)
    const cetvelParcalari = [];
    const p2Hedef = arts.length ? arts[arts.length - 1] : null;
    const midHedefler = arts.filter((a) => a !== p2Hedef).map((a) => [a, a.sec]);
    for (const [midM, ownPath] of midHedefler) {
      if (!midM.lines.some((x) => { const tx = x.trim(); return tx && tx.length <= 95 && cetvelBasligiCozHam(temizlePara(tx)); })) continue;
      const p2Mid = p2CetvelleriAyir(midM.lines);
      if (!p2Mid) continue;
      const badMid = p2Mid[1].some((c_) => c_.raw.some((x) => {
        const xs = x.trim();
        return /^\((?:\d+|ek\s+fikra|değişik\s+fikra)(?![a-zçğıöşü])/.test(norm(xs)) ||
          (xs.length > 160 && xs.endsWith('.')) ||
          Boolean(parseHead(xs, true));
      }));
      if (badMid) continue;
      midM.lines = p2Mid[0];
      if (ownPath && ownPath.length) {
        let tAlt = ownPath[ownPath.length - 1];
        if (tAlt.includes(':') && BIRIM_RE.test(norm(tAlt.split(':', 1)[0]))) {
          tAlt = tAlt.slice(tAlt.indexOf(':') + 1).trim();
        }
        for (const c_ of p2Mid[1]) if (!c_.title && tAlt) c_.title = tAlt;
      }
      cetvelParcalari.push(...p2Mid[1]);
    }
    if (p2Hedef) {
      const p2Parcalar = p2CetvelleriAyir(p2Hedef.lines);
      if (p2Parcalar) {
        p2Hedef.lines = p2Parcalar[0];
        cetvelParcalari.push(...p2Parcalar[1]);
      }
    }
    const fnEnd = fnStart !== null ? fnStart : L.length;
    if (end < fnEnd) cetvelParcalari.push(...p34CetvelleriBul(L, end, fnEnd));

    const cetveller = [], cetvelOgeleri = [], cetvelHarita = Object.create(null);
    if (cetvelParcalari.length) nodes.push({ t: 'H', lvl: 1, txt: 'Cetveller' });
    const kullanilanKeys = new Set(arts.map((a) => a.k));
    cetvelParcalari.forEach((cBilgi, cIdx0) => {
      const cIdx = cIdx0 + 1;
      const key = cetvelAnahtarSec(cBilgi, kullanilanKeys);
      kullanilanKeys.add(key);
      const cm = {
        k: key, label: cBilgi.label, title: cBilgi.title,
        titleFns: cBilgi.title_fns || [], sec: ['Cetveller'],
        lines: cBilgi.raw, paras: [], fns: [], sondeg: '',
        cetvel: true, tabloBloklar: null,
      };
      arts.push(cm);
      nodes.push({ t: 'M', key });
      cetveller.push(key);
      cetvelOgeleri.push({ key, label: cm.label, title: cm.title, inline: false });
      cetvelHaritaKaydet(cetvelHarita, key, cBilgi, cIdx);
      for (const ekCb of (cBilgi.ek_anahtarlar || [])) cetvelHaritaKaydet(cetvelHarita, key, ekCb, cIdx);
    });

    const idx = {};
    arts.forEach((a, i) => {
      idx[a.k] = i;
      let extraRefs = [];
      if (a.cetvel) {
        const res = cetvelGovdeCoz(a.lines, fn);
        extraRefs = res.refs;
        a.tabloBloklar = res.bloklar;
        a.paras = tabloDuzMetinler(res.bloklar);
      } else {
        const p1Parcalar = p1OlasiligiVar(a.lines) ? p1SatirlariAyir(a.lines, fn) : null;
        if (!p1Parcalar) {
          a.paras = paras(a.lines);
          a.tabloBloklar = null;
        } else {
          const bloklar = [];
          for (const [tip, veri] of p1Parcalar) {
            if (tip === 'prose') {
              for (const p of paras(veri)) if (p.trim()) bloklar.push({ t: 'p', metin: p });
            } else if (tip === 'tablo_cb') {
              const [cb, tLines] = veri;
              const res = cetvelGovdeCoz(tLines, fn);
              extraRefs.push(...res.refs);
              const subBaslik = cb.label + (cb.title ? ' — ' + cb.title : '');
              let ilklendi = false;
              for (const tb of res.bloklar) {
                if (tb.t === 'tablo' && !ilklendi) {
                  tb.cetvel_meta = cb;
                  if (!tb.alt) tb.alt = subBaslik;
                  ilklendi = true;
                }
              }
              if (!ilklendi) bloklar.push({ t: 'baslik', metin: subBaslik });
              bloklar.push(...res.bloklar);
            } else {
              const res = cetvelGovdeCoz(veri, fn);
              extraRefs.push(...res.refs);
              bloklar.push(...res.bloklar);
            }
          }
          a.tabloBloklar = bloklar;
          a.paras = tabloDuzMetinler(bloklar);
        }
      }
      a.lines = null;

      const refSet = new Set([...(a.titleFns || []), ...extraRefs]);
      for (const p of a.paras) {
        const ms = p.match(/\[\^?(\d+)\]/g);
        if (ms) ms.forEach((n) => refSet.add(String(parseInt(n.replace(/\D/g, ''), 10))));
      }
      a.fns = [...refSet].filter((x) => fn[x] || a.paras.some((p) => p.includes(`[${x}]`)) || a.titleFns.includes(x)).sort((x, y) => +x - +y);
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

    // P1 (madde içi satır arası cetvel/tarife/tablo) ve cetvel öge indekslemesi
    let p1Sayac = cetveller.length;
    const p1Ogeler = [];
    for (const a of arts) {
      if (a.cetvel || !a.tabloBloklar) continue;
      const basliklar = [];
      for (const b of a.tabloBloklar) {
        if (b.t === 'tablo' && b.cetvel_meta) basliklar.push([b.cetvel_meta, b.alt || '']);
      }
      if (basliklar.length) {
        for (const [cb, alt] of basliklar) {
          p1Sayac++;
          p1Ogeler.push({ key: a.k, label: cb.label, title: cb.title || alt, inline: true, mLabel: etiket(a.k) });
          cetvelHaritaKaydet(cetvelHarita, a.k, cb, p1Sayac);
        }
      } else if (a.tabloBloklar.some((b) => b.t === 'tablo')) {
        const tbFirst = a.tabloBloklar.find((b) => b.t === 'tablo');
        p1Ogeler.push({ key: a.k, label: etiket(a.k) + ' (Tablo)', title: a.title || (tbFirst && tbFirst.alt) || '', inline: true, mLabel: etiket(a.k) });
      }
    }
    const tumCetvelOgeleri = p1Ogeler.length ? p1Ogeler.concat(cetvelOgeleri) : cetvelOgeleri;
    const genelFnsArr = [...genelFns].filter((x) => fn[x]).sort((x, y) => +x - +y);
    const parsedOut = { arts, fn, idx, nodes, genelFns: genelFnsArr, cetveller, cetvelOgeleri: tumCetvelOgeleri, cetvelHarita };
    parsedOut.bolumler = bolumIndeksi(parsedOut);
    return parsedOut;
  }

  // ---- Madde & Cetvel anahtarı & etiketi ----
  const _CT_ETIKET_AD = { c: 'Cetvel', cetvel: 'Cetvel', liste: 'Liste', tarife: 'Tarife', tablo: 'Tablo', cizelge: 'Çizelge', ek: 'Ek' };
  const etiket = (k, law = null) => {
    const s = String(k || '');
    if (s.startsWith('sec:')) return bolumEtiketOzet(law, s);
    if (law && law.idx && law.idx[s] != null && law.arts[law.idx[s]].label) return law.arts[law.idx[s]].label;
    if (s === 'giris') return 'Başlangıç';
    const ctExt = s.match(/^ct:(cetvel|liste|tarife|tablo|cizelge|ek):(.+)$/);
    if (ctExt) return _CT_ETIKET_AD[ctExt[1]] + ' ' + numEtiket(ctExt[2]);
    const ctOwn = s.match(/^(cetvel|liste|tarife|tablo|cizelge|c)(.+)$/);
    if (ctOwn) return _CT_ETIKET_AD[ctOwn[1]] + ' ' + numEtiket(ctOwn[2]);
    const dupM = s.match(/^(.+?)_(\d+)$/);
    const core = dupM ? dupM[1] : s;
    const dupSuf = dupM ? ` (${dupM[2]})` : '';
    const m = core.match(/^((?:gecici|ek|mukerrer)*)(.*)$/);
    if (!m) return 'Madde ' + core + dupSuf;
    const on = m[1].replace(/gecici/g, 'Geçici ').replace(/ek/g, 'Ek ').replace(/mukerrer/g, 'Mükerrer ');
    return on + 'Madde ' + numEtiket(m[2]) + dupSuf;
  };

  const _CT_KEY_CMD_RE = new RegExp(
    `^\\(?([ivxlcdm]+|\\d+(?:/[^\\W\\d_]+)?)\\)?\\s*(?:sayılı|sayili|numaralı|numarali)\\s*(cetvel|liste|tarife|tablo|çizelge|cizelge)i?$` +
    `|^(cetvel|liste|tarife|tablo|çizelge|cizelge|c)\\s*[./:\\-]?\\s*\\(?([ivxlcdm]+|\\d+(?:/[^\\W\\d_]+)?)\\)?$`
  );
  const _CT_TUR_KISA = { 'çizelge': 'cizelge', cizelge: 'cizelge', cetvel: 'cetvel', liste: 'liste', tarife: 'tarife', tablo: 'tablo', c: 'c' };

  function cetvelAnahtarAyikla(t) {
    const raw = String(t || '').trim();
    const m = norm(raw).match(_CT_KEY_CMD_RE);
    if (!m) return null;
    const tlOrig = trLower(raw).replace(/İ/g, 'i');
    const m2 = tlOrig.match(_CT_KEY_CMD_RE);
    let noRaw, turRaw;
    if (m[1]) {
      noRaw = (m2 && m2[1] && m2[1].includes('/')) ? m2[1] : m[1];
      turRaw = m[2];
    } else {
      turRaw = m[3];
      noRaw = (m2 && m2[4] && m2[4].includes('/')) ? m2[4] : m[4];
    }
    const tur = _CT_TUR_KISA[norm(turRaw)] || 'cetvel';
    const noN = normCetvelNo(noRaw);
    return noN ? (tur + noN) : null;
  }

  const anahtar = (t) => {
    const ham = String(t || '').trim();
    if (!ham) return null;
    const nh = norm(ham);
    if (nh === 'giris' || nh === 'giriş' || nh === 'başlangıç' || nh === 'baslangic') return 'giris';
    const ct = cetvelAnahtarAyikla(ham);
    if (ct) return ct;
    const trOrig = trLower(ham).replace(/\s+/g, '');
    let s = norm(ham).replace(/\s+/g, '').replace(/geci\u0307ci/g, 'geçici');
    let onek = '', pos = 0;
    while (true) {
      const m = s.slice(pos).match(/^(ek|e|geçici|gecici|g|mükerrer|mukerrer|muvakkat)(?:[./:-]+|(?=\d|ek|geçici|gecici|mükerrer|mukerrer|muvakkat))/);
      if (!m) break;
      onek += ({ e: 'ek', ek: 'ek', g: 'gecici', 'geçici': 'gecici', gecici: 'gecici', muvakkat: 'gecici' }[m[1]] || 'mukerrer');
      const sepM = s.slice(pos).match(/^(?:ek|e|geçici|gecici|g|mükerrer|mukerrer|muvakkat)[./:-]+/);
      pos += sepM ? sepM[0].length : m[1].length;
    }
    const tail = (trOrig.length === s.length ? trOrig : s).slice(pos);
    return /^\d+(?:\/[a-zçğıöşü]+)?(?:_\d+)?$/.test(tail) ? onek + tail : null;
  };

  function kanunAnahtarCoz(law, key) {
    if (!law || !key) return null;
    const s = String(key);
    if (law.idx && law.idx[s] != null) return s;
    const ctM = s.match(/^ct:(cetvel|liste|tarife|tablo|cizelge|ek):(.+)$/);
    if (ctM) {
      const [, tur, no] = ctM;
      const harita = law.cetvelHarita || {};
      return harita[tur + no] || harita['c' + no] || harita['cetvel' + no] || harita[no] || null;
    }
    const harita = law.cetvelHarita || {};
    if (harita[s]) return harita[s];
    const kl = trLower(s);
    if (law.idx && law.idx[kl] != null) return kl;
    if (harita[kl]) return harita[kl];
    const kn = norm(s);
    if (law.idx && law.idx[kn] != null) return kn;
    return harita[kn] || null;
  }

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
  const L_MADDE_ON_RE = new RegExp(`(?<!\\w)(?:madde|md\\.)\\s+(${L_NUM}(?:(?:\\s*,\\s*|\\s+(?:ve|veya|ile|ila)\\s+)${L_NUM})*)(?![\\s]*[-–—])`, 'g');
  const L_CT_ITEM = `\\(?[ivxlcdm0-9]+(?:/[a-zçğıöşü0-9]+)?\\)?`;
  const L_CT_LIST = new RegExp(`(?<![\\w/.\\-\\[])(${L_CT_ITEM}${L_FNR}(?:${L_SEP}${L_CT_ITEM}${L_FNR})*)\\s+(?:sayili|numarali)\\s+(cetvel|liste|tarife|tablo|çizelge)(?:ler)?${LET}*`, 'g');
  const L_CT_TOK_RE = /\(?([ivxlcdm]+|\d+(?:\/[a-zçğıöşü0-9]+)?)\)?/g;
  const L_TOK = new RegExp(`(?<!\\w)(?:(\\d+)\\s+sayili(?!${LET})|(anayasa|kanun(?!i(?!${LET})|î)|kararname|khk|cbk)${LET}*)`, 'g');
  const PM = { ek: 'ek', 'geçici': 'gecici', 'mükerrer': 'mukerrer' };
  const CT_ATIF_TUR = { cetvel: 'cetvel', liste: 'liste', tarife: 'tarife', tablo: 'tablo', 'çizelge': 'cizelge', cizelge: 'cizelge' };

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

  // ---- Bölüm / Kısım / Kitap / Ayırım İndeksi ve Atıf Çözümleyici (PARSER_V = 18) ----
  const _SEC_RANK = { kitap: 1, kisim: 2, bolum: 3, ayirim: 4 };
  const _SEC_AD = { kitap: 'Kitap', kisim: 'Kısım', bolum: 'Bölüm', ayirim: 'Ayırım' };
  const _SEC_TUR_MAP = {
    kitap: 'kitap', kitab: 'kitap',
    kisim: 'kisim', kism: 'kisim', klsim: 'kisim', klsm: 'kisim', bap: 'kisim', bab: 'kisim',
    'bölüm': 'bolum', bolum: 'bolum', fasil: 'bolum',
    ayirim: 'ayirim',
  };
  const _SIRA_SOZLUK = {
    birinci: 1, ikinci: 2, 'üçüncü': 3, ucuncu: 3, 'dördüncü': 4, dorduncu: 4,
    'beşinci': 5, besinci: 5, altinci: 6, 'altıncı': 6, yedinci: 7, sekizinci: 8,
    dokuzuncu: 9, onuncu: 10,
    onbirinci: 11, onikinci: 12, 'onüçüncü': 13, onucuncu: 13,
    'ondördüncü': 14, ondorduncu: 14, 'onbeşinci': 15, onbesinci: 15,
    onaltinci: 16, 'onaltıncı': 16, onyedinci: 17, onsekizinci: 18,
    ondokuzuncu: 19, yirminci: 20,
    yirmibirinci: 21, yirmiikinci: 22, 'yirmiüçüncü': 23, yirmiucuncu: 23,
    'yirmidördüncü': 24, yirmidorduncu: 24, 'yirmibeşinci': 25, yirmibesinci: 25,
    yirmialtinci: 26, 'yirmialtıncı': 26, yirmiyedinci: 27, yirmisekizinci: 28,
    yirmidokuzuncu: 29, otuzuncu: 30,
  };
  const _SAYI_SOZLUK = {
    bir: 1, iki: 2, 'üç': 3, uc: 3, 'dört': 4, dort: 4,
    'beş': 5, bes: 5, alti: 6, 'altı': 6, yedi: 7, sekiz: 8,
    dokuz: 9, on: 10,
    onbir: 11, oniki: 12, 'onüç': 13, onuc: 13, 'ondört': 14, ondort: 14,
    'onbeş': 15, onbes: 15, onalti: 16, 'onaltı': 16, onyedi: 17, onsekiz: 18,
    ondokuz: 19, yirmi: 20,
  };
  const _ROMEN_VAL = { I: 1, V: 5, X: 10, L: 50 };

  function _romenCoz(s) {
    const t = String(s || '').trim().replace(/\.$/, '');
    if (!t || !/^[IVXL]+$/.test(t)) return null;
    let tot = 0, prev = 0;
    for (let i = t.length - 1; i >= 0; i--) {
      const v = _ROMEN_VAL[t[i]];
      tot += v < prev ? -v : v;
      prev = v;
    }
    return (tot >= 1 && tot <= 40) ? tot : null;
  }

  function _siraNoCoz(tokNorm, tokHam = null, sayiIzin = false) {
    const t = String(tokNorm || '').replace(/^[ .’']+|[ .’']+$/g, '').replace(/\s+/g, '');
    if (_SIRA_SOZLUK[t] != null) return _SIRA_SOZLUK[t];
    if (sayiIzin && _SAYI_SOZLUK[t] != null) return _SAYI_SOZLUK[t];
    const mn = t.match(/^(\d{1,2})(?:[iuü]?nc[iuü])?$/);
    if (mn) {
      const v = parseInt(mn[1], 10);
      return (v >= 1 && v <= 40) ? v : null;
    }
    const ham = String(tokHam != null ? tokHam : tokNorm || '').trim().replace(/\.$/, '');
    if (ham && /^[IVXL]+$/.test(ham)) return _romenCoz(ham);
    return null;
  }

  function _birimTurNorm(w) {
    const wn = norm(w).split("'")[0].split('’')[0];
    for (const [kok, tur] of Object.entries(_SEC_TUR_MAP)) {
      if (wn === kok || wn.startsWith(kok)) return tur;
    }
    return null;
  }

  function _baslikBirimCoz(etiketHam) {
    const en = norm(etiketHam).trim();
    const rx = new RegExp(`(?<!${LET})(kitap|k[il]sim|bap|bab|bölüm|bolum|fasil|ayirim)(?!${LET})`);
    const m = en.match(rx);
    if (!m) return null;
    const tur = _birimTurNorm(m[1]);
    if (!tur) return null;
    const idx0 = m.index;
    const onceN = en.slice(0, idx0).replace(/^[ :\-–—.]+|[ :\-–—.]+$/g, '');
    const sonraN = en.slice(idx0 + m[0].length).replace(/^[ :\-–—.]+|[ :\-–—.]+$/g, '');
    const onceH = etiketHam.slice(0, idx0).replace(/^[ :\-–—.]+|[ :\-–—.]+$/g, '');
    const sonraH = etiketHam.slice(idx0 + m[0].length).replace(/^[ :\-–—.]+|[ :\-–—.]+$/g, '');
    let no = onceN ? _siraNoCoz(onceN, onceH, true) : null;
    if (no == null && sonraN) no = _siraNoCoz(sonraN, sonraH, true);
    return no != null ? [tur, no] : null;
  }

  function _yolKey(yol) {
    return yol.map(([t, no]) => `${t}=${no}`).join('/');
  }

  function bolumIndeksi(law) {
    const liste = [];
    const yolMap = Object.create(null);
    const maddeYol = Object.create(null);
    const stack = {};
    const artsByKey = Object.create(null);
    for (const a of (law && law.arts) || []) artsByKey[a.k] = a;

    for (const nd of (law && law.nodes) || []) {
      if (nd.t === 'H') {
        const txt = nd.txt || '';
        const ci = txt.indexOf(': ');
        const etiketHam = (ci >= 0 ? txt.slice(0, ci) : txt).trim();
        const baslik = (ci >= 0 ? txt.slice(ci + 2) : '').trim();
        const coz = _baslikBirimCoz(etiketHam);
        if (coz) {
          const [tur, no] = coz;
          const rank = _SEC_RANK[tur];
          for (const rk of Object.keys(stack)) if (+rk >= rank) delete stack[rk];
          const ustArr = Object.keys(stack).map(Number).sort((a, b) => a - b).map((rk) => stack[rk]);
          const yol = ustArr.map((s_) => [s_.tur, s_.no]).concat([[tur, no]]);
          const yolTxt = ustArr.map((s_) => s_.etiket).concat([etiketHam]).join(' › ');
          const kayit = { tur, no, lvl: rank, etiket: etiketHam, baslik, yol, yolTxt, keys: [] };
          stack[rank] = kayit;
          liste.push(kayit);
          yolMap[_yolKey(yol)] = kayit;
        } else if ((nd.lvl || 9) === 1) {
          for (const rk of Object.keys(stack)) delete stack[rk];
        }
      } else if (nd.t === 'M') {
        const a = artsByKey[nd.key];
        if (a && !a.cetvel) {
          const vals = Object.keys(stack).map(Number).sort((x, y) => x - y).map((rk) => stack[rk]);
          if (vals.length) {
            maddeYol[nd.key] = vals.map((s_) => [s_.tur, s_.no]);
            for (const s_ of vals) s_.keys.push(nd.key);
          }
        }
      }
    }
    return { liste, yolMap, maddeYol };
  }

  function kanunBolumleri(law) {
    if (!law) return { liste: [], yolMap: Object.create(null), maddeYol: Object.create(null) };
    if (!law.bolumler) law.bolumler = bolumIndeksi(law);
    return law.bolumler;
  }

  function bolumYolKodla(parcalar) {
    return 'sec:' + parcalar.map(([t, nos]) => `${t}=${nos.join(',')}`).join('/');
  }

  function bolumYolCozSpec(spec) {
    if (typeof spec !== 'string' || !spec.startsWith('sec:')) return null;
    const govde = spec.slice(4);
    if (!govde) return null;
    const out = [];
    for (const p of govde.split('/')) {
      const eq = p.indexOf('=');
      if (eq < 0) return null;
      const tur = p.slice(0, eq);
      const ns = p.slice(eq + 1);
      if (!_SEC_RANK[tur]) return null;
      const nos = ns.split(',').filter((x) => /^\d+$/.test(x)).map((x) => parseInt(x, 10));
      if (!nos.length) return null;
      out.push([tur, nos]);
    }
    return out;
  }

  function bolumBulTek(law, yol) {
    const bi = kanunBolumleri(law);
    const hit = bi.yolMap[_yolKey(yol)];
    if (hit) return hit;
    if (yol.length) {
      const suffix = _yolKey(yol);
      const adaylar = bi.liste.filter((n_) => n_.yol.length >= yol.length && _yolKey(n_.yol.slice(-yol.length)) === suffix);
      if (adaylar.length === 1) return adaylar[0];
    }
    return null;
  }

  function bolumCoz(law, spec) {
    const parcalar = bolumYolCozSpec(spec);
    if (!parcalar || !law) return [];
    const ust = parcalar.slice(0, -1).map(([t, ns]) => [t, ns[0]]);
    const [sonTur, sonNos] = parcalar[parcalar.length - 1];
    const sonuc = [];
    for (const no of sonNos) {
      const nd = bolumBulTek(law, ust.concat([[sonTur, no]]));
      if (nd && !sonuc.includes(nd)) sonuc.push(nd);
    }
    return sonuc;
  }

  function bolumEtiketOzet(law, spec) {
    const dugumler = law ? bolumCoz(law, spec) : [];
    if (dugumler.length) {
      const tumKeys = [];
      for (const d of dugumler) {
        for (const k of d.keys) if (!tumKeys.includes(k)) tumKeys.push(k);
      }
      const aralik = tumKeys.length > 1
        ? ` (m.${tumKeys[0]}–${tumKeys[tumKeys.length - 1]} · ${tumKeys.length} md.)`
        : (tumKeys.length === 1 ? ` (m.${tumKeys[0]})` : '');
      if (dugumler.length === 1) {
        const d = dugumler[0];
        return trTitle(d.yolTxt) + (d.baslik ? `: ${d.baslik}` : '') + aralik;
      }
      const ustYol = dugumler[0].yol.slice(0, -1);
      const ustTxt = ustYol.map(([t, no]) => `${no}. ${_SEC_AD[t]}`).join(' › ');
      const nos = dugumler.map((d) => d.no).join(', ');
      return `${ustTxt ? ustTxt + ' › ' : ''}${nos}. ${_SEC_AD[dugumler[0].tur]}ler${aralik}`;
    }
    const parcalar = bolumYolCozSpec(spec);
    if (!parcalar) return spec;
    return parcalar.map(([t, ns]) => `${ns.join(',')}. ${_SEC_AD[t]}`).join(' › ');
  }

  const _SEC_SIRA_KEL = '(?:(?:on|yirmi)\\s+)?(?:birinci|ikinci|üçüncü|ucuncu|dördüncü|dorduncu|beşinci|besinci|altinci|altıncı|yedinci|sekizinci|dokuzuncu|onuncu|yirminci|otuzuncu)';
  const _SEC_SAYI_KEL = '(?:(?:on|yirmi)\\s+)?(?:bir|iki|üç|uc|dört|dort|beş|bes|alti|altı|yedi|sekiz|dokuz|on)';
  const _SEC_ORD_TOK = `(?:${_SEC_SIRA_KEL}|\\d{1,2}\\s*(?:\\.|['’]?\\s*[iuü]?nc[iuü])|[ivxl]{1,5}\\.)`;
  const _SEC_ANY_TOK = `(?:${_SEC_ORD_TOK}|${_SEC_SAYI_KEL})`;
  const _SEC_UNIT_PAT =
    "(?:kitap(?:'?(?:ta|taki|tan|lar|larda|lardaki|lardan|lari|larin|larinda|larindaki))?|kitabi[a-zçğıöşü']*" +
    "|k[il]sim(?:'?(?:da|de|daki|deki|dan|den|lar|larda|lardaki|lardan|lari|larin|larinda|larindaki|in|a|e|i))?|k[il]smi(?:n|na|nda|ndan|ndaki|nin|ni)?" +
    "|bölüm(?:'?(?:ü|ün|üne|ünde|ündeki|ünden|de|deki|den|ler|lerde|lerdeki|lerden|leri|lerin|lerinde|lerindeki|lerinden|e|i))?" +
    "|bolum(?:'?(?:u|un|une|unde|undeki|unden|de|deki|den|ler|lerde|lerdeki|lerden|leri|lerin|lerinde|lerindeki|lerinden|e|i))?" +
    "|ayirim(?:'?(?:a|i|in|da|daki|dan|lar|larda|lardaki|lardan|lari|larin|larinda|larindaki))?)";
  const _SEC_LIST_SEP = '(?:\\s*,\\s*|\\s+(?:ve|veya|ile|ila|ya\\s+da)\\s+)';
  const _SEC_SEG_RE = new RegExp(`(?<!${LET}|\\d)(${_SEC_ANY_TOK}(?:${_SEC_LIST_SEP}${_SEC_ANY_TOK})*)\\s+(${_SEC_UNIT_PAT})(?!${LET})`, 'g');
  const _SEC_TOK_RE = new RegExp(`(?<!${LET}|\\d)(${_SEC_ANY_TOK})(?!${LET})`, 'g');
  const _SEC_CONN_RE = /^\s*(?:,\s*|\s+)(?:(?:altinda(?:ki)?|içinde(?:ki)?|kapsaminda(?:ki)?)\s+)?$/;
  const _SEC_BU_UST_RE = new RegExp(`(?<!${LET})bu\\s+(kitabin|kismin|bölümün|bolumun)\\s+$`);
  const _SEC_BU_KENDI_RE = new RegExp(`(?<!${LET})bu\\s+(kitap[a-zçğıöşü']*|kitab[a-zçğıöşü']*|k[il]sim[a-zçğıöşü']*|k[il]sm[a-zçğıöşü']*|bölüm[a-zçğıöşü']*|bolum[a-zçğıöşü']*|ayirim[a-zçğıöşü']*)(?!${LET})`, 'g');
  const _SEC_KENDI_BAGLAM_RE = /^\s*(?:yer\s+alan|yazili|tanimlanan|belirlenen|öngörülen|düzenlenen|hükümler|hüküm|suçlar|suç|haklar|süreler|esaslar|şartlar|kurallar|gösterilen|sayilan|belirtilen|özel\s+hüküm|kendisine\s+taninan|tabi|kapsaminda|ürün\s+kirasina|sözü\s+edilen|özel)/;
  const _SEC_YASA_CAPA_RE = new RegExp(`(?:bu\\s+kanun${LET}*|işbu\\s+kanun${LET}*|anayasa${LET}*|sayili\\s+(?:${LET}+\\s+){0,5}kanun${LET}*|kanun(?:un|unun|da|daki)?)\\s+$`);
  const _SEC_HAL_EKI_RE = /(?:da|de|daki|deki|dan|den|nin|nun|nün|in|un|ün|nda|nde|ndaki|ndeki|ler|lari|leri|lerinde|lerindeki|altinda|hükümler)$/;
  const _SEC_BASLANGIC_RE = new RegExp(`(?<!${LET})başlangiç\\s+kismi(?!${LET})`, 'g');

  function _secTokenCoz(lstN, lstH, basePos) {
    const toks = [];
    _SEC_TOK_RE.lastIndex = 0;
    let tm;
    while ((tm = _SEC_TOK_RE.exec(lstN))) {
      const a = tm.index, b = a + tm[1].length;
      const tn = lstN.slice(a, b);
      const th = lstH.slice(a, b);
      if (/^[ivxl]{1,5}\.$/.test(tn) && !/^[IVXL]{1,5}\.$/.test(th)) return [];
      const noSira = _siraNoCoz(tn, th, false);
      const noSayi = _siraNoCoz(tn, th, true);
      if (noSayi == null) return [];
      toks.push([basePos + a, basePos + b, noSayi, noSira != null]);
    }
    if (!toks.length || !toks[toks.length - 1][3]) return [];
    return toks.map(([a, b, no]) => [a, b, no]);
  }

  function maddeBolumAtiflari(law, a, selfNo = '') {
    if (!law || !a || !a.paras) return [];
    const sNo = String(selfNo || law.no || '');
    if (a._secRefsLaw === (law.f || sNo) && a._secRefsByPara) return a._secRefsByPara;
    const bi = kanunBolumleri(law);
    const mYol = bi.maddeYol[a.k] || [];
    const byPara = [];
    let maddeEbeveyn = null;

    for (let pi = 0; pi < a.paras.length; pi++) {
      const p = a.paras[pi];
      const n = norm(p);
      const paraOut = [];
      byPara.push(paraOut);
      if (n.length !== p.length) continue;

      const notes = [];
      const noteRx = /\((?:ek|değişik|mülga|iptal|yeniden|başlığı)[^)]*\)/g;
      let nm;
      while ((nm = noteRx.exec(n))) notes.push([nm.index, nm.index + nm[0].length]);
      const inNote = (q) => notes.some(([x0, x1]) => x0 <= q && q < x1);
      const araliklar = [];
      const ekle = (ra, rb, ext, lawNo, key, isSec) => {
        if (araliklar.some(([ea, eb]) => ra < eb && rb > ea)) return;
        araliklar.push([ra, rb]);
        paraOut.push({ a: ra, b: rb, ext, lawNo, key, isCetvel: false, isSec });
      };

      if (law.idx && law.idx.giris != null) {
        _SEC_BASLANGIC_RE.lastIndex = 0;
        let bm;
        while ((bm = _SEC_BASLANGIC_RE.exec(n))) {
          if (!inNote(bm.index)) ekle(bm.index, bm.index + bm[0].length, false, sNo, 'giris', false);
        }
      }

      const segs = [];
      _SEC_SEG_RE.lastIndex = 0;
      let sm;
      while ((sm = _SEC_SEG_RE.exec(n))) {
        if (inNote(sm.index)) continue;
        const ls = sm.index, le = ls + sm[1].length;
        const ue = sm.index + sm[0].length, us = ue - sm[2].length;
        const tur = _birimTurNorm(sm[2]);
        if (!tur) continue;
        const toks = _secTokenCoz(n.slice(ls, le), p.slice(ls, le), ls);
        if (!toks.length) continue;
        segs.push({
          a: sm.index, b: ue, ua: us, ub: ue,
          tur, rank: _SEC_RANK[tur], toks,
          unitN: sm[2], ham: p.slice(sm.index, ue),
        });
      }

      const zincirler = [];
      for (let si = 0; si < segs.length;) {
        const z = [segs[si]];
        let sj = si + 1;
        while (sj < segs.length) {
          const once = z[z.length - 1], sonra = segs[sj];
          if (sonra.rank > once.rank && once.toks.length === 1 && _SEC_CONN_RE.test(n.slice(once.b, sonra.a))) {
            z.push(sonra);
            sj++;
            continue;
          }
          break;
        }
        zincirler.push(z);
        si = sj;
      }

      let cumleEbeveyn = null, cumleEbeveynPos = -1;
      for (const z of zincirler) {
        const ilk = z[0], son = z[z.length - 1];
        const onceki = n.slice(0, ilk.a);
        if (cumleEbeveynPos >= 0 && /[.!?]\s/.test(n.slice(cumleEbeveynPos, ilk.a))) {
          cumleEbeveyn = null;
          cumleEbeveynPos = -1;
        }
        const [ext, eno] = ctxExt(n, ilk.a, sNo);
        if (ext && !eno) continue;
        const hedefNo = ext ? eno : sNo;

        let ustYol = [];
        const bmUst = !ext ? onceki.match(_SEC_BU_UST_RE) : null;
        if (bmUst) {
          const buTur = _birimTurNorm(bmUst[1]);
          const buRank = _SEC_RANK[buTur] || 0;
          if (buRank && buRank < ilk.rank && mYol.length) {
            const es = mYol.filter(([t_]) => _SEC_RANK[t_] <= buRank);
            if (es.length && es[es.length - 1][0] === buTur) ustYol = es.map(([t_, no_]) => [t_, [no_]]);
            else continue;
          } else continue;
        } else if (z.length === 1) {
          const hasAnchor = _SEC_YASA_CAPA_RE.test(onceki);
          const isAllcapsOrRomen = /\b(?:K[IlİI]S[Iİ]M|K[Iİ]TAP|BÖLÜM|AYIRIM)\b/.test(ilk.ham) || /^[IVXL]{1,5}\./.test(ilk.ham);
          const hasLocOrCtx = _SEC_HAL_EKI_RE.test(ilk.unitN) || /^\s*(?:altinda|içinde|yer\s+alan|yazili|hükümler)/.test(n.slice(son.b, son.b + 35));
          let miras = null;
          if (!ext && cumleEbeveyn && _SEC_RANK[cumleEbeveyn[cumleEbeveyn.length - 1][0]] < ilk.rank) miras = cumleEbeveyn;
          else if (!ext && isAllcapsOrRomen && maddeEbeveyn && _SEC_RANK[maddeEbeveyn[maddeEbeveyn.length - 1][0]] < ilk.rank) miras = maddeEbeveyn;
          if (miras) {
            ustYol = miras.map(([t_, no_]) => [t_, [no_]]);
          } else if (ext) {
            if (!hasLocOrCtx || /^\s*olup\b/.test(n.slice(son.b, son.b + 15))) continue;
          } else {
            if (!(hasAnchor || isAllcapsOrRomen)) continue;
            if (!hasLocOrCtx && !isAllcapsOrRomen) continue;
          }
        }

        const tamUst = ustYol.concat(z.slice(0, -1).map((seg) => [seg.tur, [seg.toks[0][2]]]));
        const sonNos = son.toks.map((t) => t[2]);
        const tamSpec = bolumYolKodla(tamUst.concat([[son.tur, sonNos]]));
        if (!ext) {
          if (!bolumCoz(law, tamSpec).length) continue;
          if (z.length >= 2) {
            const ebe = tamUst.map(([t_, ns_]) => [t_, ns_[0]]);
            cumleEbeveyn = ebe; cumleEbeveynPos = son.b; maddeEbeveyn = ebe;
          } else if (sonNos.length === 1 && son.rank <= 2) {
            const ebe = tamUst.map(([t_, ns_]) => [t_, ns_[0]]).concat([[son.tur, sonNos[0]]]);
            cumleEbeveyn = ebe; cumleEbeveynPos = son.b; maddeEbeveyn = ebe;
          }
        }

        if (son.toks.length === 1) {
          ekle(ilk.a, son.b, ext, hedefNo, tamSpec, true);
        } else {
          if (z.length >= 2) {
            const ustSpec = bolumYolKodla(tamUst);
            if (ext || bolumCoz(law, ustSpec).length) ekle(ilk.a, z[z.length - 2].b, ext, hedefNo, ustSpec, true);
          }
          for (const [ta, tb, no] of son.toks) {
            const tekSpec = bolumYolKodla(tamUst.concat([[son.tur, [no]]]));
            if (ext || bolumCoz(law, tekSpec).length) ekle(ta, tb, ext, hedefNo, tekSpec, true);
          }
          ekle(son.ua, son.ub, ext, hedefNo, tamSpec, true);
        }
      }

      if (mYol.length) {
        _SEC_BU_KENDI_RE.lastIndex = 0;
        let rm;
        while ((rm = _SEC_BU_KENDI_RE.exec(n))) {
          const ra = rm.index, rb = ra + rm[0].length;
          if (inNote(ra) || araliklar.some(([ea, eb]) => ra < eb && rb > ea)) continue;
          if (zincirler.some((z) => z[0].a - rb >= 0 && z[0].a - rb <= 2)) continue;
          const tur = _birimTurNorm(rm[1]);
          if (!tur) continue;
          const rank = _SEC_RANK[tur];
          const es = mYol.filter(([t_]) => _SEC_RANK[t_] <= rank);
          if (!es.length || es[es.length - 1][0] !== tur) continue;
          const onceK = n.slice(0, ra).trimEnd();
          const cumleBasi = !onceK || /(?:[.!?;:,)]|(?:^|\s)(?:ve|veya|ile|hariç))$/.test(onceK);
          const kanunOn = new RegExp(`(?<!${LET})kanun${LET}*$`).test(onceK);
          const sonraK = n.slice(rb, rb + 45);
          if (!(_SEC_KENDI_BAGLAM_RE.test(sonraK) || kanunOn || (cumleBasi && /^\s+\S/.test(sonraK) && /(?:da|de|daki|deki|ünde|ündeki|hükümler)/.test(rm[1] + sonraK.slice(0, 20))))) {
            continue;
          }
          const spec = bolumYolKodla(es.map(([t_, no_]) => [t_, [no_]]));
          if (bolumCoz(law, spec).length) ekle(ra, rb, false, sNo, spec, true);
        }
      }
    }

    a._secRefsLaw = law.f || sNo;
    a._secRefsByPara = byPara;
    return byPara;
  }

  function paraAtiflar(p, selfNo, selfKey, hasLocal, cetvelHarita = null, extraSecRefs = null) {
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
        cand.push([lm.index, 'm', it.map((x) => [x[0], x[1], x[2]])]);
      }
    }
    L_EK_RE.lastIndex = 0;
    let em;
    while ((em = L_EK_RE.exec(n))) {
      if (!inNote(em.index)) {
        cand.push([em.index, 'm', [[em.index, em.index + em[0].length, PM[em[1]] + em[2]]]]);
      }
    }
    L_MADDE_ON_RE.lastIndex = 0;
    let om;
    while ((om = L_MADDE_ON_RE.exec(n))) {
      if (inNote(om.index) || om.index === 0) continue;
      const lst = om[1];
      const ls = om.index + om[0].indexOf(lst);
      const itOn = [];
      L_ITEM_RE.lastIndex = 0;
      let im;
      while ((im = L_ITEM_RE.exec(lst))) {
        const a0 = im.index + im[0].indexOf(im[3]);
        itOn.push([ls + a0, ls + a0 + im[3].length, im[3]]);
      }
      if (itOn.length) cand.push([om.index, 'm', itOn]);
    }
    L_CT_LIST.lastIndex = 0;
    let cm;
    while ((cm = L_CT_LIST.exec(n))) {
      if (inNote(cm.index)) continue;
      const lst = cm[1];
      const ls = cm.index;
      const turK = CT_ATIF_TUR[cm[2]] || 'cetvel';
      const ctIt = [];
      L_CT_TOK_RE.lastIndex = 0;
      let tm;
      while ((tm = L_CT_TOK_RE.exec(lst))) {
        const noN = normCetvelNo(tm[1]);
        if (!noN) continue;
        ctIt.push([ls + tm.index, ls + tm.index + tm[0].length, [turK, noN]]);
      }
      if (ctIt.length) cand.push([cm.index, 'c', ctIt]);
    }

    const harita = cetvelHarita || {};
    const out = [];
    cand.sort((a, b) => a[0] - b[0]);
    for (const [pos, turC, items] of cand) {
      const [ext, eno] = ctxExt(n, pos, selfNo);
      if (turC === 'm') {
        if (ext) {
          if (!eno) continue;
          for (const [a, b, key] of items) out.push({ a, b, ext: true, lawNo: eno, key, isCetvel: false, isSec: false });
        } else {
          for (const [a, b, key] of items) {
            if (key !== selfKey && (!hasLocal || hasLocal(key))) {
              out.push({ a, b, ext: false, lawNo: String(selfNo || ''), key, isCetvel: false, isSec: false });
            }
          }
        }
      } else {
        if (ext) {
          if (!eno) continue;
          for (const [a, b, [turK, noN]] of items) {
            out.push({ a, b, ext: true, lawNo: eno, key: `ct:${turK}:${noN}`, isCetvel: true, isSec: false });
          }
        } else {
          for (const [a, b, [turK, noN]] of items) {
            const ckey = harita[turK + noN] || harita['c' + noN] || harita['cetvel' + noN];
            if (ckey && ckey !== selfKey && (!hasLocal || hasLocal(ckey))) {
              out.push({ a, b, ext: false, lawNo: String(selfNo || ''), key: ckey, isCetvel: true, isSec: false });
            }
          }
        }
      }
    }
    if (Array.isArray(extraSecRefs) && extraSecRefs.length) {
      for (const r of extraSecRefs) {
        if (!out.some((x) => r.a < x.b && r.b > x.a)) out.push(r);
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

  function maddeAtiflari(a, selfNo, hasLocal, cetvelHarita = null, law = null) {
    const map = new Map();
    const secByPara = law ? maddeBolumAtiflari(law, a, selfNo) : null;
    a.paras.forEach((p, pi) => {
      const secRefs = secByPara ? secByPara[pi] : null;
      for (const r of paraAtiflar(p, selfNo, a.k, hasLocal, cetvelHarita, secRefs)) {
        const id = (r.ext ? r.lawNo : 'self') + ':' + r.key;
        if (!map.has(id)) map.set(id, { ext: r.ext, lawNo: r.lawNo, key: r.key, isCetvel: Boolean(r.isCetvel), isSec: Boolean(r.isSec) });
      }
    });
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

  const _HL_COLOR_NORM = { r: 'r', k: 'r', g: 'g', y: 'y', s: 'y', m: 'm', t: 't', c: 't' };
  function _normHlColor(col) {
    const k = String(col || '').trim().toLowerCase();
    return _HL_COLOR_NORM[k] || '';
  }

  function _normHlList(uh) {
    const out = [];
    if (!Array.isArray(uh)) return out;
    for (const item of uh) {
      if (Array.isArray(item)) {
        const m = String(item[0] || '');
        const r = _normHlColor(item[1]);
        if (m && r) out.push({ m, r, b: false, it: false, n: 0 });
      } else if (item && typeof item === 'object') {
        const m = String(item.m || item.text || '');
        const r = _normHlColor(item.r != null ? item.r : item.color);
        const b = Boolean(item.b);
        const it = Boolean(item.it);
        const n = parseInt(item.n, 10) || 0;
        if (m && (r || b || it)) out.push({ m, r, b, it, n });
      }
    }
    return out;
  }

  function _nthIndexOf(hay, needle, n) {
    if (!needle) return -1;
    let pos = -1;
    const occ = Math.max(0, n | 0);
    for (let k = 0; k <= occ; k++) {
      pos = hay.indexOf(needle, pos + 1);
      if (pos < 0) return -1;
    }
    return pos;
  }

  function _buildFnSupView(text) {
    const out = [];
    const mapStart = [];
    const mapEnd = [];
    const re = /[ \t]*\[\^?(\d+)\]/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      for (let i = last; i < m.index; i++) {
        out.push(text[i]);
        mapStart.push(i);
        mapEnd.push(i + 1);
      }
      const sup = toSup(parseInt(m[1], 10));
      for (let j = 0; j < sup.length; j++) {
        out.push(sup[j]);
        mapStart.push(m.index);
        mapEnd.push(m.index + m[0].length);
      }
      last = m.index + m[0].length;
    }
    for (let i = last; i < text.length; i++) {
      out.push(text[i]);
      mapStart.push(i);
      mapEnd.push(i + 1);
    }
    return { str: out.join(''), mapStart, mapEnd };
  }

  function _normFnNeedle(s) {
    return norm(String(s || '').replace(/[ \t]*\[\^?(\d+)\]/g, (_, d) => toSup(parseInt(d, 10))));
  }

  function _applyHlItemsToText(text, uh) {
    const len = text.length;
    const bg = new Array(len).fill('');
    const bold = new Array(len).fill(false);
    const ital = new Array(len).fill(false);
    const items = _normHlList(uh);
    if (!items.length || !len) return { bg, bold, ital };
    const n = norm(text);
    if (n.length !== len) return { bg, bold, ital };
    let fnView = null;
    let fnNorm = '';
    const ensureFnView = () => {
      if (fnView === null) {
        fnView = _buildFnSupView(text);
        fnNorm = norm(fnView.str);
        if (fnNorm.length !== fnView.str.length) fnNorm = '';
      }
    };
    const paintRange = (a, b, h) => {
      const s0 = Math.max(0, a);
      const e0 = Math.min(len, b);
      for (let i = s0; i < e0; i++) {
        if (h.r) bg[i] = 'u' + h.r;
        if (h.b) bold[i] = true;
        if (h.it) ital[i] = true;
      }
    };
    const findSpan = (rawNeedle, occ, startFrom = 0) => {
      if (!rawNeedle) return null;
      const hay = startFrom > 0 ? n.slice(startFrom) : n;
      const nNeedle = norm(rawNeedle);
      let idx = _nthIndexOf(hay, nNeedle, occ);
      if (idx >= 0) return [startFrom + idx, startFrom + idx + nNeedle.length];
      ensureFnView();
      if (fnNorm) {
        const fnNeedle = _normFnNeedle(rawNeedle);
        const fnStart = startFrom > 0 ? fnView.mapStart.findIndex((o) => o >= startFrom) : 0;
        if (fnNeedle && fnStart >= 0) {
          idx = _nthIndexOf(fnStart > 0 ? fnNorm.slice(fnStart) : fnNorm, fnNeedle, occ);
          if (idx >= 0) {
            const p0 = fnStart + idx;
            const p1 = p0 + fnNeedle.length - 1;
            if (p1 < fnView.mapEnd.length) return [fnView.mapStart[p0], fnView.mapEnd[p1]];
          }
        }
      }
      return null;
    };

    for (const h of items) {
      const rawM = String(h.m || '');
      if (!rawM) continue;
      let sp = findSpan(rawM, h.n || 0);
      if (!sp && rawM !== rawM.trim()) sp = findSpan(rawM.trim(), h.n || 0);
      if (sp) {
        paintRange(sp[0], sp[1], h);
        continue;
      }
      if (rawM.includes('\n')) {
        const segs = rawM.split(/\r?\n+/).map((x) => x.trim()).filter(Boolean);
        let cursor = 0;
        let firstOk = true;
        for (let si = 0; si < segs.length; si++) {
          const occ = si === 0 ? (h.n || 0) : 0;
          const spSeg = findSpan(segs[si], occ, si === 0 ? 0 : cursor);
          if (spSeg) {
            paintRange(spSeg[0], spSeg[1], h);
            cursor = spSeg[1];
          } else if (si === 0) {
            firstOk = false;
            break;
          }
        }
        void firstOk;
      }
    }
    return { bg, bold, ital };
  }

  function computeArticleHlLayers(art, uh) {
    const parasList = (art && Array.isArray(art.paras)) ? art.paras : [];
    const poff = [];
    let o = 0;
    for (const p of parasList) {
      poff.push(o);
      o += p.length + 1;
    }
    const full = parasList.join('\n');
    const lay = _applyHlItemsToText(full, uh);
    return { bg: lay.bg, bold: lay.bold, ital: lay.ital, poff };
  }

  function _computeHlLayers(text, uh) {
    return _applyHlItemsToText(text, uh);
  }

  function paint(s, q, uh, kwOn = true, preHl = null) {
    const n = norm(s);
    if (n.length !== s.length) return esc(s);
    const len = s.length;
    let bg, bold, ital, offset = 0;
    if (preHl && preHl.bg && preHl.bold && preHl.ital) {
      bg = preHl.bg;
      bold = preHl.bold;
      ital = preHl.ital;
      offset = preHl.offset || 0;
    } else {
      const lay = _computeHlLayers(s, uh);
      bg = lay.bg;
      bold = lay.bold;
      ital = lay.ital;
    }
    const qHit = new Array(len).fill(false);
    if (q) {
      const x = norm(q);
      if (x) {
        for (let i = n.indexOf(x); i >= 0; i = n.indexOf(x, i + x.length)) {
          for (let k = i; k < i + x.length; k++) qHit[k] = true;
        }
      }
    }
    const kw = new Array(len).fill('');
    if (kwOn) {
      KW.forEach(([re, cl]) => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(n))) {
          if (!m[0].length) { re.lastIndex++; continue; }
          for (let k = m.index; k < m.index + m[0].length; k++) {
            if (!kw[k]) kw[k] = cl;
          }
        }
      });
    }
    const clsAt = (i) => {
      const parts = [];
      const hi = offset + i;
      if (qHit[i]) {
        parts.push('q');
        if (bold[hi]) parts.push('ub');
        if (ital[hi]) parts.push('ui');
        return parts.join(' ');
      }
      if (bg[hi]) parts.push(bg[hi]);
      if (bold[hi]) parts.push('ub');
      if (ital[hi]) parts.push('ui');
      if (kw[i]) parts.push(kw[i]);
      return parts.join(' ');
    };
    let h = '', i = 0;
    while (i < len) {
      const cl = clsAt(i);
      let j = i + 1;
      while (j < len && clsAt(j) === cl) j++;
      const seg = esc(s.slice(i, j));
      h += cl ? `<span class="${cl}">${seg}</span>` : seg;
      i = j;
    }
    return h;
  }

  function renderInline(p, opts) {
    const {
      q = '', uh = [], artHl = null, selfNo = '', selfKey = '', hasLocal = null,
      cetvelHarita = null, law = null, art = null, paraIdx = -1,
      kwOn = true, fnMap = null, parasalSpans = null,
    } = opts || {};
    const ch = cetvelHarita || (law && law.cetvelHarita) || null;
    let extraSecRefs = null;
    if (law && art && paraIdx >= 0) {
      const secByPara = maddeBolumAtiflari(law, art, selfNo);
      extraSecRefs = secByPara[paraIdx] || null;
    }
    let hlLayers = null;
    if (artHl && paraIdx >= 0 && artHl.poff && artHl.poff[paraIdx] != null && norm(p).length === p.length) {
      const p0 = artHl.poff[paraIdx];
      hlLayers = {
        bg: artHl.bg.slice(p0, p0 + p.length),
        bold: artHl.bold.slice(p0, p0 + p.length),
        ital: artHl.ital.slice(p0, p0 + p.length),
      };
    } else if (uh && uh.length && norm(p).length === p.length) {
      hlLayers = _computeHlLayers(p, uh);
    }
    const linkHlClasses = (aIdx, bIdx) => {
      if (!hlLayers) return '';
      let lbg = '', lb = false, li = false;
      for (let i = aIdx; i < bIdx; i++) {
        if (hlLayers.bg[i]) lbg = hlLayers.bg[i];
        if (hlLayers.bold[i]) lb = true;
        if (hlLayers.ital[i]) li = true;
      }
      const ps = [];
      if (lbg) ps.push(lbg);
      if (lb) ps.push('ub');
      if (li) ps.push('ui');
      return ps.length ? ' ' + ps.join(' ') : '';
    };
    const refs = paraAtiflar(p, selfNo, selfKey, hasLocal, ch, extraSecRefs);
    const spans = [];
    const noteRx = /\((?:Ek|Değişik|Mülga|İptal|Yeniden|Başlığı)[^)]*\)/g;
    let m;
    while ((m = noteRx.exec(p))) spans.push({ a: m.index, b: m.index + m[0].length, t: 'note', v: m[0] });
    const fnRx = /\[\^?(\d+)\]/g;
    while ((m = fnRx.exec(p))) spans.push({ a: m.index, b: m.index + m[0].length, t: 'fn', v: String(parseInt(m[1], 10)) });
    for (const r of refs) {
      if (!spans.some((sp) => r.a < sp.b && r.b > sp.a)) {
        spans.push({ a: r.a, b: r.b, t: 'link', r });
      }
    }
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
      if (sp.a > cur) {
        const preHl = hlLayers ? { ...hlLayers, offset: cur } : null;
        html += paint(p.slice(cur, sp.a), q, uh, kwOn, preHl);
      }
      if (sp.t === 'note') {
        const preHl = hlLayers ? { ...hlLayers, offset: sp.a } : null;
        html += `<i class="note-tag">${paint(sp.v, q, uh, false, preHl)}</i>`;
      } else if (sp.t === 'fn') {
        const hasFn = !fnMap || Boolean(fnMap[sp.v]);
        html += `<sup class="fn-ref${hasFn ? '' : ' fn-missing'}" data-f="${sp.v}" role="button" tabindex="0" aria-label="Dipnot ${sp.v}">${sp.v}</sup>`;
      } else if (sp.t === 'link') {
        const txt = esc(p.slice(sp.a, sp.b));
        const lhl = linkHlClasses(sp.a, sp.b);
        if (sp.r.isSec) {
          if (sp.r.ext) {
            const ab = NO_TO_AB[sp.r.lawNo] || sp.r.lawNo;
            html += `<a class="xref xref-sec xref-ext${lhl}" data-law="${esc(sp.r.lawNo)}" data-sec="${esc(sp.r.key)}" title="${esc(ab)} · ${esc(bolumEtiketOzet(null, sp.r.key))}">${txt}</a>`;
          } else {
            html += `<a class="xref xref-sec${lhl}" data-sec="${esc(sp.r.key)}" title="${esc(bolumEtiketOzet(law, sp.r.key))}">${txt}</a>`;
          }
        } else {
          const ctCls = sp.r.isCetvel ? ' xref-ct' : '';
          if (sp.r.ext) {
            const ab = NO_TO_AB[sp.r.lawNo] || sp.r.lawNo;
            html += `<a class="xref xref-ext${ctCls}${lhl}" data-law="${esc(sp.r.lawNo)}" data-k="${esc(sp.r.key)}" title="${esc(ab)} · ${esc(etiket(sp.r.key))}">${txt}</a>`;
          } else {
            html += `<a class="xref${ctCls}${lhl}" data-k="${esc(sp.r.key)}" title="${esc(etiket(sp.r.key, law))}">${txt}</a>`;
          }
        }
      } else if (sp.t === 'parasal') {
        const preHl = hlLayers ? { ...hlLayers, offset: sp.a } : null;
        const inner = paint(p.slice(sp.a, sp.b), q, uh, kwOn, preHl);
        const titleAttr = sp.ps.title ? ` title="${esc(sp.ps.title)}"` : '';
        const badgeHtml = sp.ps.badge
          ? `<span class="money-pill${sp.ps.isOto ? ' is-oto' : ''}" data-parasal="1"${titleAttr}>${esc(sp.ps.badge)}</span>`
          : '';
        html += `<span class="money-hit" data-parasal="1"${titleAttr}>${inner}</span>${badgeHtml}`;
      }
      cur = sp.b;
    }
    if (cur < p.length) {
      const preHl = hlLayers ? { ...hlLayers, offset: cur } : null;
      html += paint(p.slice(cur), q, uh, kwOn, preHl);
    }
    return html;
  }

  function renderPara(p, opts) {
    let html = renderInline(p, opts);
    // Format leading fıkra / bent markers (even when wrapped in highlight spans)
    const isParFikra = /^\(\d+\)/.test(p);
    const isNokFikra = !isParFikra && /^\d{1,2}\.(?:\s|$)/.test(p);
    const isBent = !isParFikra && !isNokFikra && BENT_RE.test(p);
    if (isParFikra) html = html.replace(/^((?:<span[^>]*>)*)(\(\d+\))/, '$1<b class="f-num">$2</b>');
    else if (isNokFikra) html = html.replace(/^((?:<span[^>]*>)*)(\d{1,2}\.)/, '$1<b class="f-num">$2</b>');
    else if (isBent) html = html.replace(new RegExp(`^((?:<span[^>]*>)*)([${AL}]\\))`), '$1<b class="b-num">$2</b>');

    const cls = isBent ? 'para para-bent' : (isParFikra || isNokFikra) ? 'para para-fikra' : 'para';
    return `<p class="${cls}">${html}</p>`;
  }

  function renderTable(tbl, opts) {
    const cellOpts = { ...opts, kwOn: false, parasalSpans: null, paraIdx: -1 };
    const sutunlar = tbl.sutunlar || [];
    const hizalar = tbl.hizalar || [];
    const satirlar = tbl.satirlar || [];
    const dataCount = satirlar.filter(Array.isArray).length;
    const nk0 = sutunlar.length ? norm(sutunlar[0]) : '';
    const firstIsKey = nk0 === 'no' || nk0 === 'sira no' || nk0 === 'sira' || nk0 === 'sıra' || nk0 === 'g.t.i.p. no' || nk0 === 'gtip';

    const capHtml = tbl.alt ? `<div class="ct-caption">${renderInline(tbl.alt, cellOpts)}</div>` : '';
    const filterHtml = dataCount >= 15
      ? `<input type="search" class="ct-filter-in" placeholder="Tabloda süz (${dataCount})…" aria-label="Tabloda süz">`
      : '';
    const headBar = `<div class="ct-headbar">${capHtml}<span class="ct-count" data-total="${dataCount}">${dataCount} satır</span>${filterHtml}</div>`;

    const thHtml = sutunlar.map((h, ci) => {
      const cls = hizalar[ci] === 'R' ? ' class="ct-num"' : '';
      return `<th${cls}>${renderInline(String(h || ''), cellOpts)}</th>`;
    }).join('');

    let secId = 0;
    const rowsHtml = satirlar.map((sat) => {
      if (!Array.isArray(sat)) {
        secId++;
        return `<tr class="ct-sec-row" data-sec="${secId}"><td colspan="${Math.max(sutunlar.length, 1)}">${renderInline(String(sat.bolum || ''), cellOpts)}</td></tr>`;
      }
      const tds = sutunlar.map((_, ci) => {
        const val = ci < sat.length ? String(sat[ci] || '') : '';
        const classes = [];
        if (hizalar[ci] === 'R') classes.push('ct-num');
        else if (ci === 0 && firstIsKey) classes.push('ct-key');
        if (classes.length && val.length > 35) classes.push('ct-wrap-cell');
        const clsAttr = classes.length ? ` class="${classes.join(' ')}"` : '';
        return `<td${clsAttr}>${val ? renderInline(val, cellOpts) : ''}</td>`;
      }).join('');
      return `<tr class="ct-data-row"${secId ? ` data-sec-grp="${secId}"` : ''}>${tds}</tr>`;
    }).join('');

    return `<div class="ct-wrap">${headBar}<div class="ct-scroll"><table class="ct-table"><thead><tr>${thHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div></div>`;
  }

  function renderBlocks(bloklar, opts) {
    const { parasalSpansMap = null, fMap = null, fk = null, focusActive = false } = opts || {};
    const cellOpts = { ...opts, kwOn: false, parasalSpans: null, paraIdx: -1 };
    return (bloklar || []).map((b) => {
      if (b.t === 'p') {
        const pi = b._pi != null ? b._pi : -1;
        const pSpans = (parasalSpansMap && pi >= 0) ? (parasalSpansMap[pi] || null) : null;
        let h = renderPara(b.metin, { ...opts, paraIdx: pi, parasalSpans: pSpans });
        if (fk != null && focusActive && fMap && pi >= 0) {
          const isHit = fMap[pi] && fMap[pi][0] === fk;
          h = h.replace('<p class="', `<p class="${isHit ? 'is-focused ' : 'is-dimmed '}`);
        }
        return h;
      }
      if (b.t === 'baslik') return `<h3 class="ct-subhead">${renderInline(b.metin || '', cellOpts)}</h3>`;
      if (b.t === 'tablo') return renderTable(b, opts);
      return '';
    }).join('');
  }

  // ---- Not Biçimlendirme ve Renkli Vurgu (==[renk:]...==, **kalın**, *italik*) ----
  const _NOT_RENK_MAP = {
    r: 'r', k: 'r', kirmizi: 'r', 'kırmızı': 'r', red: 'r',
    g: 'g', y: 'g', yesil: 'g', 'yeşil': 'g', green: 'g',
    s: 's', sari: 's', 'sarı': 's', yellow: 's',
    m: 'm', mavi: 'm', blue: 'm',
    c: 'c', t: 'c', turkuaz: 'c', cyan: 'c',
  };
  const _NOT_BICIM_SRC = '==(?:\\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]{1,10})\\s*::?\\s*)?(.+?)==|\\*\\*\\*(.+?)\\*\\*\\*|\\*\\*(.+?)\\*\\*|\\*(?!\\s)(.+?)(?<!\\s)\\*';
  const _NOT_BICIM_RE = new RegExp(_NOT_BICIM_SRC, 'g');

  function stripNoteMarkup(text) {
    let s = String(text || '');
    for (let pass = 0; pass < 4; pass++) {
      const next = s.replace(_NOT_BICIM_RE, (_, _c, hlTxt, biTxt, boldTxt, italTxt) => (
        hlTxt != null ? hlTxt : (biTxt != null ? biTxt : (boldTxt != null ? boldTxt : (italTxt || '')))
      ));
      if (next === s) break;
      s = next;
    }
    return s;
  }

  function _renderNoteInline(seg, depth = 0) {
    if (!seg) return '';
    if (depth >= 6) return esc(seg);
    const re = new RegExp(_NOT_BICIM_SRC, 'g');
    let out = '', pos = 0, m;
    while ((m = re.exec(seg))) {
      if (m.index > pos) out += esc(seg.slice(pos, m.index));
      if (m[2] != null) {
        const rkHam = (m[1] || 's').trim();
        const rk = _NOT_RENK_MAP[norm(rkHam)] || _NOT_RENK_MAP[rkHam.toLowerCase()] || 's';
        out += `<mark class="nhl nhl-${rk}">${_renderNoteInline(m[2], depth + 1)}</mark>`;
      } else if (m[3] != null) {
        out += `<strong><em>${_renderNoteInline(m[3], depth + 1)}</em></strong>`;
      } else if (m[4] != null) {
        out += `<strong>${_renderNoteInline(m[4], depth + 1)}</strong>`;
      } else if (m[5] != null) {
        out += `<em>${_renderNoteInline(m[5], depth + 1)}</em>`;
      }
      pos = m.index + m[0].length;
    }
    if (pos < seg.length) out += esc(seg.slice(pos));
    return out;
  }

  function _isNoteTableSep(line) {
    const s = String(line || '').trim();
    if (!s || (!s.includes('|') && !s.includes('+'))) return false;
    const dashes = (s.match(/[-=–—─━]/g) || []).length;
    if (dashes < 3) return false;
    return s.replace(/[\s|:+\-=–—─━]/g, '').length === 0;
  }

  function _stripOuterPipes(line) {
    let s = String(line || '').trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return s;
  }

  function _lineHasNotePipe(line) {
    const s = String(line || '').trim();
    if (!s || !s.includes('|')) return false;
    const inner = _stripOuterPipes(s);
    if (!inner.includes('|')) return false;
    const parts = inner.split('|');
    return parts.length >= 2 && parts.some((p) => p.trim().length > 0);
  }

  function _cleanNoteCellAlignDot(cell) {
    let c = String(cell || '').trim();
    // PC'de hizalama için satır başına konulan ".     Başlık" noktasını temizle
    c = c.replace(/^\.\s{2,}(.+)$/, '$1').trim();
    c = c.replace(/^(==(?:\s*[a-zA-ZçğıöşüÇĞİÖŞÜ]{1,10}\s*::?\s*)?)\.\s{2,}(.+?==)$/, '$1$2');
    return c;
  }

  function _splitNoteTableRow(line, cleanDot = false) {
    return _stripOuterPipes(line).split('|').map((raw) => {
      const c = raw.trim();
      return cleanDot ? _cleanNoteCellAlignDot(c) : c;
    });
  }

  function _parseNoteTableAlign(sepLine, colCount) {
    const cells = _stripOuterPipes(sepLine).split(/[|+]/).map((x) => x.trim());
    const out = [];
    for (let i = 0; i < colCount; i++) {
      const c = cells[i] || '';
      const l = c.startsWith(':');
      const r = c.endsWith(':');
      out.push(l && r ? 'center' : (r ? 'right' : ''));
    }
    return out;
  }

  function _renderNoteTable(headerCells, bodyRows, aligns) {
    const cols = Math.max(
      headerCells ? headerCells.length : 0,
      ...bodyRows.map((r) => r.length),
      2
    );
    const alAttr = (ci) => {
      const al = aligns && aligns[ci];
      return al ? ` style="text-align:${al}"` : '';
    };
    const thead = headerCells
      ? `<thead><tr>${Array.from({ length: cols }, (_, ci) => `<th${alAttr(ci)}>${_renderNoteInline(headerCells[ci] || '', 0)}</th>`).join('')}</tr></thead>`
      : '';
    const tbodyRows = bodyRows.map((row) => (
      `<tr>${Array.from({ length: cols }, (_, ci) => `<td${alAttr(ci)}>${_renderNoteInline(row[ci] || '', 0)}</td>`).join('')}</tr>`
    )).join('');
    return `<div class="note-tbl-wrap"><table class="note-tbl${headerCells ? '' : ' is-headless'}">${thead}<tbody>${tbodyRows}</tbody></table></div>`;
  }

  function renderNoteHtml(text) {
    const raw = String(text || '').replace(/\r\n?/g, '\n');
    if (!raw) return '';
    const lines = raw.split('\n');
    const blocks = [];
    let proseBuf = [];
    const flushProse = (trimTrailingBlank = false) => {
      if (trimTrailingBlank && proseBuf.length && proseBuf[proseBuf.length - 1].trim() === '') {
        proseBuf.pop();
      }
      if (!proseBuf.length) return;
      blocks.push(`<div class="note-prose">${proseBuf.map((ln) => _renderNoteInline(ln, 0)).join('<br>')}</div>`);
      proseBuf = [];
    };

    for (let i = 0; i < lines.length; i++) {
      // Kural 1: Başlık | Başlık + ---- | ---- ayırıcı satırlı tablo
      if (_lineHasNotePipe(lines[i]) && i + 1 < lines.length && _isNoteTableSep(lines[i + 1])) {
        flushProse(true);
        const header = _splitNoteTableRow(lines[i], true);
        const aligns = _parseNoteTableAlign(lines[i + 1], header.length);
        const rows = [];
        let j = i + 2;
        while (j < lines.length) {
          if (_isNoteTableSep(lines[j])) { j++; continue; }
          if (_lineHasNotePipe(lines[j])) {
            rows.push(_splitNoteTableRow(lines[j], true));
            j++;
          } else {
            break;
          }
        }
        blocks.push(_renderNoteTable(header, rows, aligns));
        i = j - 1;
        if (i + 1 < lines.length && lines[i + 1].trim() === '') i++;
        continue;
      }

      // Kural 2: Ayırıcı satırsız ardışık | sütunlu karşılaştırma satırları (>= 2 satır, tutarlı sütun sayısı)
      if (_lineHasNotePipe(lines[i]) && !_isNoteTableSep(lines[i]) && i + 1 < lines.length && _lineHasNotePipe(lines[i + 1]) && !_isNoteTableSep(lines[i + 1])) {
        let j = i;
        const peekRows = [];
        while (j < lines.length && _lineHasNotePipe(lines[j]) && !_isNoteTableSep(lines[j])) {
          peekRows.push(_splitNoteTableRow(lines[j], j === i));
          j++;
        }
        const lens = peekRows.map((r) => r.length);
        const minL = Math.min(...lens), maxL = Math.max(...lens);
        if (peekRows.length >= 2 && minL >= 2 && maxL - minL <= 1) {
          flushProse(true);
          blocks.push(_renderNoteTable(null, peekRows, []));
          i = j - 1;
          if (i + 1 < lines.length && lines[i + 1].trim() === '') i++;
          continue;
        }
      }

      proseBuf.push(lines[i]);
    }
    flushProse(false);
    return blocks.join('');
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
        for (const r of maddeAtiflari(a, selfNo, hasLocal, parsed.cetvelHarita)) {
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
    PARSER_V, KIS_TABLO, AB, AB_TUR, NO_TO_AB, NO_TO_TABLO_AD, MU_SLUG,
    norm, trLower, trUpper, trDusur, esc, toSup, trTitle,
    parseHead, head, son, prep, fnBlokBaslangici, fnParse, parse, paras,
    etiket, anahtar, kanunAnahtarCoz, fikraHaritasi, paraAtiflar, maddeAtiflari,
    bolumIndeksi, kanunBolumleri, bolumCoz, bolumEtiketOzet, maddeBolumAtiflari,
    ilgiliKanunlar, gelenAtiflar,
    paint, computeArticleHlLayers, renderInline, renderPara, renderTable, renderBlocks,
    renderNoteHtml, stripNoteMarkup,
    aramaSonuc, eski, degisiklikTablosu, maxTarih,
  };
});
