// parasal.js — Parasal sınırlar, İPC ve VUK Yeniden Değerleme (YDO) motoru (tarayıcı + Node.js uyumlu)
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MevzuatParasal = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // VUK Mük. m. 298 uyarınca resmî YDO (%): Y yılı oranı Y+1 yılı sınırlarını belirler.
  const YDO_VARSAYILAN = {
    2014: '10.11',
    2015: '5.58',
    2016: '3.38',
    2017: '14.47',
    2018: '23.73',
    2019: '22.58',
    2020: '9.11',
    2021: '36.20',
    2022: '122.93',
    2023: '58.46',
    2024: '43.93',
    2025: '25.49',
    2026: '27.83',
  };

  const YDO_TEBLIG = {
    2014: 'VUK GT 441',
    2015: 'VUK GT 457',
    2016: 'VUK GT 474',
    2017: 'VUK GT 484',
    2018: 'VUK GT 503',
    2019: 'VUK GT 512',
    2020: 'VUK GT 521',
    2021: 'VUK GT 533',
    2022: 'VUK GT 542',
    2023: 'VUK GT 554',
    2024: 'VUK GT 574',
    2025: 'VUK GT 585 (27.11.2025 RG)',
    2026: 'VUK GT 599 (24.11.2026 RG)',
  };

  const KANUN_KISA_AD = {
    '6100': 'HMK',
    '2577': 'İYUK',
    '2576': '2576',
    '2004': 'İİK',
    '6102': 'TTK',
    '5235': '5235',
    '6502': 'TKHK',
    '6698': 'KVKK',
    '1136': 'Avukatlık',
    '5684': 'Sigorta',
    '5326': 'Kabahatler',
    '5271': 'CMK',
    '5237': 'TCK',
  };

  const _pk = (
    kanun, madde, kod, etiket, tur, baz_yil, baz_tutar, yuvarla,
    dayanak, esas_tarih = '', metin_kalip = '', not_ = '', gecmis = null, baz_tarih = '20261231'
  ) => ({
    kanun: String(kanun),
    madde: String(madde),
    kod: String(kod),
    etiket,
    tur, // ydo | sabit | karar | teblig | bilgi
    baz_yil: baz_yil ? Number(baz_yil) : 2026,
    baz_tutar, // number | [alt, ust] | null
    yuvarla: Number(yuvarla || 0),
    dayanak: dayanak || '',
    esas_tarih: esas_tarih || '',
    metin_kalip: metin_kalip || '',
    not: not_ || '',
    gecmis: gecmis ? { ...gecmis } : {},
    baz_tarih: baz_tarih || '20261231',
    kaynak: 'resmi',
  });

  // Katman 1: Doğrulanmış kanuni parasal sınırlar, İPC, CB Kararı, Tebliğ ve Sabit hükümler (83 kayıt)
  const PARASAL_KAYITLAR = [
    // --- 6100 HMK ---
    _pk('6100', '200', 'senet', 'Senetle ispat sınırı (m.200)', 'ydo', 2026, 41000, 1000,
      'HMK Ek m.1 (YDO, 1.000 TL↓)', 'Hukuki işlemin yapıldığı tarih',
      'ikibinbeşyüz\\s+Türk\\s+Liras\\w*', '',
      { 2022: 6640, 2023: 14800, 2024: 23450, 2025: 33000 }),
    _pk('6100', '201', 'tanik', 'Senede karşı tanıkla ispat yasağı sınırı (m.201)', 'ydo', 2026, 41000, 1000,
      'HMK Ek m.1 (YDO, 1.000 TL↓)', 'Hukuki işlemin yapıldığı tarih',
      'ikibinbeşyüz\\s+Türk\\s+Liras\\w*', '',
      { 2022: 6640, 2023: 14800, 2024: 23450, 2025: 33000 }),
    _pk('6100', '341', 'istinaf', 'İstinaf kesinlik sınırı (m.341/2-4)', 'ydo', 2026, 50000, 1000,
      'HMK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'üç\\s*bin\\s+Türk\\s+Lira\\w*',
      'Manevi tazminat davalarında sınır uygulanmaz.',
      { 2022: 8000, 2023: 17830, 2024: 28250, 2025: 40000 }),
    _pk('6100', '362', 'temyiz', 'Temyiz kesinlik sınırı (m.362/1-a,2)', 'ydo', 2026, 682000, 1000,
      'HMK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'kırk\\s*bin\\s+Türk\\s+Lira\\w*', '',
      { 2022: 107090, 2023: 238730, 2024: 378290, 2025: 544000 }),
    _pk('6100', '362', 'bam_fark', 'BAM yeniden esas kararında temyiz fark sınırı (m.362/3)', 'ydo', 2026, 50000, 1000,
      'HMK m.341/2 atfı · Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      '341\\s+inci\\s+maddenin\\s+ikinci\\s+fıkras\\w*',
      'BAM kaldırma sonrası yeniden esas kararda ilk dereceyle fark sınırı (16/7/2026-7589/25 md.).'),
    _pk('6100', '369', 'durusma', "Yargıtay'da temyiz duruşma (murafaa) sınırı (m.369/2-3)", 'ydo', 2026, 1023000, 1000,
      'HMK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'altmış\\s*bin\\s+Türk\\s+Lira\\w*', '',
      { 2023: 358150, 2024: 567520, 2025: 816000 }),
    _pk('6100', 'ek1', 'ozet', 'HMK Parasal Sınırlar Özeti', 'bilgi', 2026, null, 0,
      "HMK Ek m.1 · 1 Ocak'ta VUK YDO ile artırılır (1.000 TL altı dikkate alınmaz).",
      'm.200-201: işlem tarihi · m.341, 362, 369: dava tarihi',
      'bin\\s+Türk\\s+liras\\w*',
      'HMK disiplin para cezaları (m.42, 49, 182, 218, 245, 253, 291, 329) Ek m.1 dışındadır.'),
    _pk('6100', '42', 'disiplin', 'Hâkimi ret disiplin para cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay yerleşik içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; kanunda yazılı 500–5.000 TL aralığı geçerlidir.'),
    _pk('6100', '49', 'disiplin', 'Davanın kötüniyetle açılması / ret cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),
    _pk('6100', '182', 'disiplin', 'Kötüniyetli ıslah disiplin para cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),
    _pk('6100', '218', 'disiplin', 'Belge incelemesine engel disiplin cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),
    _pk('6100', '245', 'disiplin', 'Tanık gelmeme disiplin para cezası (Sabit)', 'sabit', 2026, 500, 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; en fazla 500 TL uygulanır.'),
    _pk('6100', '253', 'disiplin', 'Tanıklıktan haksız çekinme disiplin cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),
    _pk('6100', '291', 'disiplin', 'Keşfe katlanmama disiplin para cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),
    _pk('6100', '329', 'disiplin', 'Kötüniyetli dava disiplin para cezası (Sabit)', 'sabit', 2026, [500, 5000], 0,
      'HMK Ek m.1 dışı — Yargıtay içtihadı', 'Karar tarihi',
      'beşyüz\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına',
      'YDO ile artmaz; 500–5.000 TL sabit geçerlidir.'),

    // --- 2577 İYUK & 2576 BİM ---
    _pk('2577', '17', 'durusma', 'Tam yargı ve vergi davaları duruşma sınırı (m.17/1)', 'ydo', 2026, 486000, 1000,
      'İYUK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'yirmibeş\\s*bin\\s+Türk\\s+Liras\\w*',
      'İptal davalarında parasal sınır aranmaz.',
      { 2022: 77000, 2023: 171000, 2024: 270000, 2025: 388000 }),
    _pk('2577', '45', 'istinaf', 'İdari yargı istinaf kesinlik sınırı (m.45/1)', 'ydo', 2026, 55000, 1000,
      'İYUK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'otuz\\s+bir\\s+bin\\s+Türk\\s+liras\\w*',
      '7524 s.K. (2/8/2024) ile 31.000 TL bazından güncellenmektedir.',
      { 2025: 44000 }),
    _pk('2577', '46', 'temyiz', 'Danıştay temyiz kesinlik sınırı (m.46/1-b)', 'ydo', 2026, 1661000, 1000,
      'İYUK Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      'dokuz\\s+yüz\\s+yirmi\\s+bin\\s+Türk\\s+liras\\w*',
      '7524 s.K. (2/8/2024) ile 920.000 TL bazından güncellenmektedir.',
      { 2025: 1324000 }),
    _pk('2577', '46', 'bim_fark', 'BİM yeniden kararında temyiz fark sınırı (m.46/2-e)', 'ydo', 2026, 55000, 1000,
      'İYUK m.45/1 atfı · Ek m.1 (YDO, 1.000 TL↓)', 'Davanın açıldığı tarih',
      '45\\s+inci\\s+maddenin\\s+birinci\\s+fıkras\\w*',
      'BİM kaldırma sonrası yeni kararda ilk dereceyle fark sınırı (16/7/2026-7589/6 md.).'),
    _pk('2577', 'ek1', 'ozet', 'İYUK Parasal Sınırlar Özeti', 'bilgi', 2026, null, 0,
      "İYUK Ek m.1 · 1 Ocak'ta VUK YDO ile artırılır (1.000 TL altı dikkate alınmaz).",
      'Davanın açıldığı tarih (7550 s.K.)', 'bin\\s+Türk\\s+liras\\w*'),
    _pk('2576', '7', 'tek_hakim', 'Tek hâkimle çözümlenecek davalar sınırı (m.7/1-a,2)', 'ydo', 2026, 486000, 1000,
      '2576 Ek m.1 (YDO, 1.000 TL↓)', 'Dava veya miktar artırım tarihi',
      'dört\\s+yüz\\s+seksen\\s+altı\\s+bin\\s+Türk\\s+Liras\\w*',
      '7589 s.K. (16/7/2026) ile metin 2026 tutarına (486.000 TL) güncellendi.',
      { 2022: 77000, 2023: 171000, 2024: 270000, 2025: 388000 }),
    _pk('2576', 'ek1', 'ozet', '2576 s.K. Tek Hâkim Sınırı Özeti', 'bilgi', 2026, null, 0,
      "2576 Ek m.1 · m.7 sınırı 1 Ocak'ta VUK YDO ile artırılır (1.000 TL↓).",
      'Dava veya miktar artırım tarihi', 'bin\\s+Türk\\s+liras\\w*'),

    // --- 2004 İİK ---
    _pk('2004', '119', 'pazarlik', 'Pazarlık suretiyle satış sınırı (m.119/5)', 'ydo', 2026, 52000, 1000,
      'İİK Ek m.1 (YDO, 1.000 TL↓)', 'Satış / işlem tarihi',
      'birmilyar\\s+liray\\w*', '',
      { 2022: 8280, 2023: 18450, 2024: 29230, 2025: 42000 }),
    _pk('2004', '226', 'sulh', 'İflas idaresinin sulh/tahkim yetkisi (m.226/2)', 'ydo', 2026, 106000, 1000,
      'İİK Ek m.1 (YDO, 1.000 TL↓)', 'İşlem tarihi',
      'ikimilyar\\s+liray\\w*', '', { 2025: 85000 }),
    _pk('2004', '326', 'muhlet', 'Fevkalade mühlete tabi olmayan alacak sınırı (m.326/1)', 'ydo', 2026, 25000, 1000,
      'İİK Ek m.1 (YDO, 1.000 TL↓)', 'Mühlet tarihi',
      'beşyüzmilyon\\s+lirad\\w*', '', { 2025: 20000 }),
    _pk('2004', '363', 'istinaf', 'İcra mahkemesi istinaf kesinlik sınırı (m.363/1)', 'ydo', 2026, 119000, 1000,
      'İİK Ek m.1 (YDO, 1.000 TL↓)', 'Şikâyet / dava tarihi (7571 s.K.)',
      'yedi\\s+bin\\s+Türk\\s+liras\\w*', '',
      { 2022: 18710, 2023: 41710, 2024: 66090, 2025: 95000 }),
    _pk('2004', '364', 'temyiz', 'İcra mahkemesi BAM kararı temyiz sınırı (m.364/1)', 'ydo', 2026, 682000, 1000,
      'İİK Ek m.1 (YDO, 1.000 TL↓)', 'Şikâyet / dava tarihi (7571 s.K.)',
      'elli\\s+sekiz\\s+bin\\s+sekiz\\s+yüz\\s+Türk\\s+liras\\w*', '',
      { 2022: 107090, 2023: 238730, 2024: 378290, 2025: 544000 }),
    _pk('2004', 'ek1', 'ozet', 'İİK Parasal Sınırlar Özeti', 'bilgi', 2026, null, 0,
      "İİK Ek m.1 · m.119, 226, 326, 363 ve 364 sınırları 1 Ocak'ta VUK YDO ile artırılır.",
      'm.363-364: şikâyet/dava tarihi (7571 s.K.)', 'bin\\s+Türk\\s+liras\\w*'),
    _pk('2004', '111/b', 'artirma_fark', 'e-Satış teklifler arası asgari artırma farkı (Sabit)', 'sabit', 2026, 1000, 0,
      'İİK m.111/b (7531 s.K., Ek m.1 dışı)', 'Artırma tarihi',
      'bin\\s+Türk\\s+lirasından',
      'Ek m.1 kapsamında değildir; kanunda yazılı 1.000 TL geçerlidir.'),
    _pk('2004', '114', 'ilan_limiti', 'Satış ilanı şekli parasal hadleri (Tebliğ · ÜFE)', 'teblig', 2026, [500000, 2000000], 0,
      "İİK m.114 · Her 1 Şubat'ta Aralık yıllık ÜFE (Adalet Bakanlığı Tebliği)",
      'İlan tarihi', '(?:beş\\s+yüz\\s+bin|iki\\s+milyon)\\s+Türk\\s+lira\\w*',
      "YDO ile değil, her yıl 1 Şubat'ta TÜİK ÜFE oranında güncellenir."),
    _pk('2004', '8/a', 'uyap_sorgu', 'UYAP mal/hak/alacak sorgu ücreti (Tebliğ)', 'teblig', 2026, null, 0,
      'İİK m.8/a (50 kuruş baz · YDO + Bakanlık 5× yetkisi)', 'Sorgu tarihi',
      'elli\\s+kuruş', 'Güncel tutar Adalet Bakanlığınca yıllık tebliğ/tarife ile belirlenir.'),
    _pk('2004', '269/b', 'eski_lira', 'Kira tahliye para cezası — 6 sıfır öncesi eski lira', 'sabit', 2026, null, 0,
      '5083 / 5252 s.K. (1988 tarihli metin · YDO uygulanmaz)', '',
      'yüzbin\\s+liradan\\s+beşyüzbin\\s+liraya',
      'YTL dönüşümü öncesi eski TL tutarıdır; YDO hesabı yapılmaz.'),
    _pk('2004', '275', 'eski_lira', 'Tahliye itiraz kaldırılması cezası — eski lira', 'sabit', 2026, null, 0,
      '5083 / 5252 s.K. (1988 tarihli metin · YDO uygulanmaz)', '',
      'yüzbin\\s+liradan\\s+beşyüzbin\\s+liraya',
      'YTL dönüşümü öncesi eski TL tutarıdır; YDO hesabı yapılmaz.'),

    // --- 6102 TTK & 5235 Adli Yargı Teşkilat ---
    _pk('6102', '4', 'basit_yargilama', 'Ticari davalarda basit yargılama usulü sınırı (m.4/2)', 'ydo', 2026, 2861000, 1000,
      'HMK Ek m.1/1 atfı (YDO, 1.000 TL↓ · AYM E.2025/274)', 'Davanın açıldığı tarih',
      'bir\\s+milyon\\s+Türk\\s+liras\\w*',
      'Kanuni formüle göre 2026: 2.861.000 TL (bazı rehberlerde 2.850.000 TL olarak da anılır).',
      { 2023: 1000000, 2024: 1584600, 2025: 2280000 }),
    _pk('5235', '5', 'atm_heyet', 'Asliye Ticaret Mahkemesi heyet / tek hâkim sınırı (m.5/3)', 'ydo', 2026, 2861000, 1000,
      'HMK Ek m.1/1 atfı (YDO, 1.000 TL↓ · AYM E.2025/274)', 'Davanın açıldığı tarih',
      'bir\\s+milyon\\s+Türk\\s+liras\\w*', '',
      { 2023: 1000000, 2024: 1584600, 2025: 2280000 }),
    _pk('6102', '33', 'ipc_33', 'Tescile davet İPC (m.33/2)', 'ydo', 2026, 22194, 1,
      '5326 m.17/7 · Ticaret Bakanlığı Tebliği (YDO, 1 TL↓)', 'Kabahat tarihi',
      'bin\\s*\\(22\\.194\\)\\s*Türk\\s+Liras\\w*'),
    _pk('6102', '38', 'ipc_38', 'Ticaret unvanına aykırılık / gerçeğe aykırı beyan İPC (m.38/1)', 'ydo', 2026, 44443, 1,
      '5326 m.17/7 · Ticaret Bakanlığı Tebliği (YDO, 1 TL↓)', 'Kabahat tarihi',
      'ikibin\\s*\\(44\\.443\\)\\s*Türk\\s+Liras\\w*'),
    _pk('6102', '51', 'ipc_51', 'Ticaret unvanı ve işletme adı bildirim İPC (m.51/2)', 'ydo', 2026, 44443, 1,
      '5326 m.17/7 · Ticaret Bakanlığı Tebliği (YDO, 1 TL↓)', 'Kabahat tarihi',
      'ikibin\\s*\\(44\\.443\\)\\s*Türk\\s+Liras\\w*'),
    _pk('6102', '562', 'ipc_1_2', 'Ticari defter, belge ve sicil yükümlülükleri İPC (m.562/1-2)', 'ydo', 2026, 88997, 1,
      '5326 m.17/7 · Ticaret Bakanlığı Tebliği (YDO, 1 TL↓)', 'Kabahat tarihi',
      'dörtbin\\s*\\(88\\.997\\)\\s*Türk\\s+Liras\\w*'),
    _pk('6102', '562', 'ipc_13a', 'Hamiline pay / pay defteri bildirim İPC (m.562/13-a)', 'ydo', 2026, 173801, 1,
      '5326 m.17/7 · Ticaret Bakanlığı Tebliği (YDO, 1 TL↓)', 'Kabahat tarihi',
      'yirmi\\s+bin\\s*\\(173\\.801\\)\\s*Türk\\s+liras\\w*'),
    _pk('6102', '914', 'ipc_tasima', 'Taşıyıcı bildirim İPC (m.914/2)', 'bilgi', 2026, null, 0,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi',
      'yüz\\s+Türk\\s+Lirasından\\s+binbeşyüz\\s+Türk\\s+Lirasına',
      'Metinde 100–1.500 TL (2012 yürürlük); Kabahatler m.17/7 gereği her yıl YDO ile artar.'),
    _pk('6102', '332', 'as_esas', 'Anonim şirket en az esas sermaye (CB Kararı)', 'karar', 2026, 250000, 0,
      "7887 sayılı CB Kararı (1/1/2024'ten beri; YDO uygulanmaz)", 'Kuruluş / artırım tarihi',
      'ellibin\\s+Türk\\s+Liras\\w*',
      "Kanun metninde 50.000 TL yazar; 7887 s. CB Kararı ile en az 250.000 TL'dir."),
    _pk('6102', '332', 'as_kayitli', 'Halka açık olmayan A.Ş. başlangıç sermayesi (CB Kararı)', 'karar', 2026, 500000, 0,
      "7887 sayılı CB Kararı (1/1/2024'ten beri; YDO uygulanmaz)", 'Kuruluş tarihi',
      'yüzbin\\s+Türk\\s+Liras\\w*',
      "Kanun metninde 100.000 TL yazar; 7887 s. CB Kararı ile en az 500.000 TL'dir."),
    _pk('6102', '580', 'ltd_esas', 'Limited şirket en az esas sermaye (CB Kararı)', 'karar', 2026, 50000, 0,
      "7887 sayılı CB Kararı (1/1/2024'ten beri; YDO uygulanmaz)", 'Kuruluş tarihi',
      'onbin\\s+Türk\\s+Liras\\w*',
      "Kanun metninde 10.000 TL yazar; 7887 s. CB Kararı ile en az 50.000 TL'dir."),
    _pk('6102', '1530', 'gec_odeme', 'Ticari geç ödeme asgari giderim (2026: 2.020 TL · faiz %43)', 'teblig', 2026, 2020, 0,
      "TTK m.1530/7 · TCMB Tebliği (Her yıl Ocak'ta ilan edilir)", 'Temerrüt tarihi',
      '', "YDO ile değil, TCMB'nin her yıl Ocak ayı tebliğiyle güncellenir."),
    _pk('6102', '296', 'sabit', 'Tasfiye memurunca bankaya yatırılacak asgari nakit (Sabit)', 'sabit', 2026, 1000, 0,
      'TTK m.296 (YDO uygulanmaz)', '', 'bin\\s+Türk\\s+liras\\w*'),
    _pk('6102', '404', 'sabit', 'Denetçi sır saklama sorumluluğu üst sınırı (Sabit)', 'sabit', 2026, [100000, 300000], 0,
      'TTK m.404 (YDO uygulanmaz)', '', '(?:yüzbin|üçyüzbin)\\s+Türk\\s+Liras\\w*'),
    _pk('6102', '439', 'sabit', 'Özel denetim için azınlık pay itibarî değer sınırı (Sabit)', 'sabit', 2026, 1000000, 0,
      'TTK m.439 (YDO uygulanmaz)', '', 'birmilyon\\s+Türk\\s+Liras\\w*'),
    _pk('6102', '476', 'sabit', 'Anonim şirket payının asgari itibarî değeri (Sabit: 1 kuruş)', 'sabit', 2026, null, 0,
      'TTK m.476 (YDO uygulanmaz)', '', 'bir\\s+kuruş\\w*'),
    _pk('6102', '583', 'sabit', 'Limited şirket payının asgari itibarî değeri (Sabit)', 'sabit', 2026, 25, 0,
      'TTK m.583 (YDO uygulanmaz)', '', 'yirmibeş\\s+Türk\\s+Liras\\w*'),
    _pk('6102', '618', 'sabit', 'Limited şirket oy hakkı birim değeri (Sabit)', 'sabit', 2026, 25, 0,
      'TTK m.618 (YDO uygulanmaz)', '', 'yirmibeş\\s+Türk\\s+Liras\\w*'),

    // --- 6502 TKHK ---
    _pk('6502', '68', 'thh', 'Tüketici Hakem Heyeti zorunlu başvuru sınırı (m.68/1)', 'ydo', 2026, 186000, 1000,
      '6502 m.68/4 (YDO, 1.000 TL↓)', 'Başvuru tarihi',
      'otuz\\s+bin\\s+Türk\\s+Liras\\w*', '',
      { 2025: 149000 }),

    // --- 6698 KVKK ---
    _pk('6698', '18', '18_a', 'Aydınlatma yükümlülüğüne aykırılık İPC (m.18/1-a)', 'ydo', 2026, [85437, 1709200], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'İhlal tarihi',
      '5\\.000\\s+Türk\\s+lirasından\\s+100\\.000\\s+Türk\\s+lirasına'),
    _pk('6698', '18', '18_b', 'Veri güvenliği yükümlülüğüne aykırılık İPC (m.18/1-b)', 'ydo', 2026, [256357, 17092242], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'İhlal tarihi',
      '15\\.000\\s+Türk\\s+lirasından\\s+1\\.000\\.000\\s+Türk\\s+lirasına'),
    _pk('6698', '18', '18_c', 'Kurul kararlarını yerine getirmeme İPC (m.18/1-c)', 'ydo', 2026, [427263, 17092242], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'İhlal tarihi',
      '25\\.000\\s+Türk\\s+lirasından\\s+1\\.000\\.000\\s+Türk\\s+lirasına'),
    _pk('6698', '18', '18_ch', 'VERBİS kayıt ve bildirim yükümlülüğü ihlali İPC (m.18/1-ç)', 'ydo', 2026, [341809, 17092242], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'İhlal tarihi',
      '20\\.000\\s+Türk\\s+lirasından\\s+1\\.000\\.000\\s+Türk\\s+lirasına'),
    _pk('6698', '18', '18_d', 'Standart sözleşme bildirim yükümlülüğü İPC (m.18/1-d)', 'ydo', 2026, [90308, 1806177], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'İhlal tarihi',
      '50\\.000\\s+Türk\\s+lirasından\\s+1\\.000\\.000\\s+Türk\\s+lirasına'),

    // --- 1136 Avukatlık Kanunu ---
    _pk('1136', '135', 'disiplin', 'Disiplin para cezası aralığı (m.135/3)', 'ydo', 2026, [20000, 200000], 1,
      '1136 m.135/3 · 7571 s.K. (YDO, 1 TL↓ · ilk artış 2027)', 'Disiplin fiili tarihi',
      'yirmibin\\s+Türk\\s+Lirası\\s+ila\\s+ikiyüzbin\\s+Türk\\s+Lirası',
      "24/12/2025-7571/6 md. ile 20.000–200.000 TL belirlendi; ilk YDO artışı 1/1/2027'dedir."),

    // --- 5684 Sigortacılık Kanunu ---
    _pk('5684', '30', 'itiraz', 'Sigorta Tahkim Komisyonu itiraz/kesinlik sınırı (Tebliğ)', 'teblig', 2026, 35000, 0,
      'SEDDK Tebliği (22.01.2026 · m.30/16 ÜFE yetkisi)', 'Başvuru / karar tarihi',
      'beş\\s*bin\\s+Türk\\s+Liras\\w*',
      'Otomatik YDO ile artmaz; SEDDK tebliği ile güncellenir.'),
    _pk('5684', '30', 'heyet', 'Sigorta Tahkim Komisyonu heyet zorunluluğu sınırı (Tebliğ)', 'teblig', 2026, 122000, 0,
      'SEDDK Tebliği (22.01.2026 · m.30/16 ÜFE yetkisi)', 'Başvuru tarihi',
      'onbeşbin\\s+Türk\\s+Liras\\w*',
      'Otomatik YDO ile artmaz; SEDDK tebliği ile güncellenir.'),
    _pk('5684', '30', 'temyiz', 'Sigorta Tahkim Komisyonu temyiz sınırı (Tebliğ)', 'teblig', 2026, 383000, 0,
      'SEDDK Tebliği (22.01.2026 · m.30/16 ÜFE yetkisi)', 'Başvuru / karar tarihi',
      'kırk\\s+bin\\s+Türk\\s+Liras\\w*',
      'Otomatik YDO ile artmaz; SEDDK tebliği ile güncellenir.'),

    // --- 5326 Kabahatler Kanunu ---
    _pk('5326', '17', 'genel', 'İdari para cezalarında yıllık YDO artış kuralı (m.17/7)', 'bilgi', 2026, null, 0,
      "5326 m.17/7 · Tüm maktu İPC'ler 1 Ocak'ta VUK YDO ile artar (1 TL küsuru atılır).",
      'Kabahat / fiil tarihi', 'bir\\s+Türk\\s+Liras\\w*'),
    _pk('5326', '28', 'kesinlik', 'Sulh ceza hâkimliği itiraz kesinlik sınırı (m.28/10, Sabit)', 'sabit', 2026, 15000, 0,
      '5326 m.28/10 (7499 s.K.)', 'Karar tarihi',
      'Onbeşbin\\s+Türk\\s+Liras\\w*',
      'YDO ile artmaz; 15.000 TL dâhil idari para cezalarına ilişkin karar kesindir.'),
    _pk('5326', '32', 'ipc', 'Emre aykırı davranış İPC (m.32/1)', 'ydo', 2026, 3705, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'yüz\\s+Türk\\s+Lirası'),
    _pk('5326', '33', 'ipc', 'Dilencilik İPC (m.33/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '34', 'ipc', 'Kumar oynama İPC (m.34/1)', 'ydo', 2026, 11604, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'bin\\s+Türk\\s+Lirası'),
    _pk('5326', '35', 'ipc', 'Sarhoşluk İPC (m.35/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '36', 'kisi', 'Gürültü İPC — gerçek kişi (m.36/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '36', 'isletme', 'Gürültü İPC — ticari işletme (m.36/2)', 'ydo', 2026, [38246, 191867], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'bin\\s+Türk\\s+Lirasından\\s+beşbin\\s+Türk\\s+Lirasına'),
    _pk('5326', '37', 'ipc', 'Rahatsız etme İPC (m.37/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '38', 'isgal', 'Kaldırım/yol işgali İPC (m.38/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '38', 'malzeme', 'İnşaat malzemesi yığma İPC (m.38/2)', 'ydo', 2026, [3705, 18991], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'yüz\\s+Türk\\s+Lirasından\\s+beşyüz\\s+Türk\\s+Lirasına'),
    _pk('5326', '39', 'ipc', 'Tütün mamulleri tüketimi İPC (m.39)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '40', 'ipc', 'Kimliği bildirmeme İPC (m.40/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),
    _pk('5326', '41', 'evsel', 'Evsel atık çevreyi kirletme İPC (m.41/1)', 'ydo', 2026, 564, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'yirmi\\s+Türk\\s+Lirası'),
    _pk('5326', '41', 'insaat_kisi', 'İnşaat atığı İPC — gerçek kişi (m.41/4)', 'ydo', 2026, [3705, 115021], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'yüz\\s+Türk\\s+Lirasından\\s+üçbin\\s+Türk\\s+Lirasına'),
    _pk('5326', '41', 'insaat_tuzel', 'İnşaat atığı İPC üst sınırı — tüzel kişi (m.41/4)', 'ydo', 2026, [3705, 191867], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'beşbin\\s+Türk\\s+Lirası'),
    _pk('5326', '42', 'ipc', 'Afiş asma İPC (m.42/1)', 'ydo', 2026, [3705, 115021], 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'yüz\\s+Türk\\s+Lirasından\\s+üçbin\\s+Türk\\s+Lirasına'),
    _pk('5326', '42/a', 'mesgul', "112 Acil'i meşgul etme İPC (m.42/A-1)", 'ydo', 2026, 1882, 1,
      '5326 m.17/7 (YDO, 1 TL↓ · 7547 s.K.)', 'Kabahat tarihi', 'binbeşyüz\\s+Türk\\s+Lirası'),
    _pk('5326', '42/a', 'ihbar', 'Asılsız 112 ihbarı İPC (m.42/A-2)', 'ydo', 2026, 18823, 1,
      '5326 m.17/7 (YDO, 1 TL↓ · 7547 s.K.)', 'Kabahat tarihi', 'onbeşbin\\s+Türk\\s+Lirası'),
    _pk('5326', '43', 'ipc', 'Silah taşıma İPC (m.43/1)', 'ydo', 2026, 1764, 1,
      '5326 m.17/7 (YDO, 1 TL↓)', 'Kabahat tarihi', 'elli\\s+Türk\\s+Lirası'),

    // --- 5271 CMK & 5237 TCK (Sabit koruma kayıtları) ---
    _pk('5271', '272', 'istinaf', 'Adli para cezası istinaf kesinlik sınırı (m.272/3-a, Sabit)', 'sabit', 2026, 15000, 0,
      'CMK m.272/3-a (7499 s.K.)', 'Karar tarihi',
      'onbeşbin\\s+Türk\\s+Liras\\w*',
      'CMK parasal sınırları YDO ile artmaz; kanunda yazılı 15.000 TL sabit geçerlidir.'),
    _pk('5237', '52', 'gun_adli', 'Bir gün karşılığı adli para cezası (m.52/2, Sabit)', 'sabit', 2026, [100, 500], 0,
      'TCK m.52/2 (7499 s.K.)', 'Suç tarihi',
      'yüz\\s+ve\\s+en\\s+fazla\\s+beşyüz\\s+Türk\\s+Liras\\w*',
      'YDO ile artmaz; günlük 100–500 TL aralığı kanunla sabitlenmiştir.'),
  ];

  // ---- Türkçe 1:1 Küçültme ve Regex Derleyici ----
  const _TR_MAP = {
    'İ': 'i', 'I': 'ı', 'Ç': 'ç', 'Ğ': 'ğ', 'Ö': 'ö', 'Ş': 'ş', 'Ü': 'ü',
    'Â': 'â', 'Î': 'î', 'Û': 'û',
  };

  function trLower(s) {
    let out = '';
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (_TR_MAP[ch]) out += _TR_MAP[ch];
      else {
        const code = ch.charCodeAt(0);
        out += (code >= 65 && code <= 90) ? String.fromCharCode(code + 32) : ch;
      }
    }
    return out;
  }

  const _trFold = (s) => trLower(s)
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o')
    .replace(/ş/g, 's').replace(/ü/g, 'u').replace(/â/g, 'a')
    .replace(/î/g, 'i').replace(/û/g, 'u');

  function compileTrPattern(kalip, globalFlag = true) {
    if (!kalip) return null;
    const src = String(kalip);
    let out = '';
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '\\' && i + 1 < src.length) {
        const nx = src[i + 1];
        if (nx === 'w') out += '[a-z0-9_çğıöşüâîû]';
        else out += '\\' + nx;
        i++;
      } else {
        out += trLower(src[i]);
      }
    }
    try {
      return new RegExp(out, globalFlag ? 'g' : '');
    } catch {
      return null;
    }
  }

  // ---- Kullanıcı Özelleştirmeleri (localStorage) ----
  const LS_KEY = 'parasalUser';

  function _lsGet() {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(LS_KEY);
    } catch {
      return null;
    }
  }

  function _lsSet(val) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(LS_KEY, val);
    } catch {}
  }

  function _normTutar(v) {
    if (Array.isArray(v) && v.length === 2) {
      const a = Number(v[0]), b = Number(v[1]);
      return Number.isFinite(a) && Number.isFinite(b) ? [Math.trunc(a), Math.trunc(b)] : null;
    }
    if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
    if (typeof v === 'string' && /^\d+$/.test(v.trim())) return parseInt(v.trim(), 10);
    return null;
  }

  function getUserData() {
    try {
      const d = JSON.parse(_lsGet() || 'null');
      if (d && typeof d === 'object') {
        return {
          ydo: (d.ydo && typeof d.ydo === 'object') ? d.ydo : {},
          teblig: (d.teblig && typeof d.teblig === 'object') ? d.teblig : {},
          kayitlar: Array.isArray(d.kayitlar) ? d.kayitlar : [],
        };
      }
    } catch {}
    return { ydo: {}, teblig: {}, kayitlar: [] };
  }

  function saveUserData(d) {
    _lsSet(JSON.stringify({
      ydo: d && d.ydo ? d.ydo : {},
      teblig: d && d.teblig ? d.teblig : {},
      kayitlar: Array.isArray(d && d.kayitlar) ? d.kayitlar : [],
    }));
  }

  function normOranStr(v) {
    const s = String(v ?? '').replace(',', '.').trim();
    if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
    return s;
  }

  function getMergedData() {
    const ydo = { ...YDO_VARSAYILAN };
    const teblig = { ...YDO_TEBLIG };
    const kayitlar = PARASAL_KAYITLAR.map((x) => ({ ...x, gecmis: { ...(x.gecmis || {}) } }));
    const konum = new Map();
    kayitlar.forEach((k, idx) => konum.set(`${k.kanun}|${k.madde}|${k.kod}`, idx));

    const user = getUserData();
    for (const [yk, ov] of Object.entries(user.ydo || {})) {
      const yi = parseInt(yk, 10);
      const ns = normOranStr(ov);
      if (Number.isInteger(yi) && yi >= 2000 && yi <= 2100 && ns !== null) {
        ydo[yi] = ns;
      }
    }
    for (const [yk, tb] of Object.entries(user.teblig || {})) {
      const yi = parseInt(yk, 10);
      if (Number.isInteger(yi) && tb) teblig[yi] = String(tb);
    }
    for (const r of (user.kayitlar || [])) {
      if (!r || !r.kanun || !r.madde) continue;
      const item = {
        kanun: String(r.kanun),
        madde: trLower(String(r.madde)),
        kod: String(r.kod || 'ozel'),
        etiket: String(r.etiket || `${r.kanun} m.${r.madde}`),
        tur: r.tur || 'ydo',
        baz_yil: parseInt(r.baz_yil, 10) || 2026,
        baz_tutar: _normTutar(r.baz_tutar),
        yuvarla: r.yuvarla != null ? (parseInt(r.yuvarla, 10) || 0) : 1000,
        dayanak: String(r.dayanak || 'Kullanıcı tanımı'),
        esas_tarih: String(r.esas_tarih || ''),
        metin_kalip: String(r.metin_kalip || ''),
        not: String(r.not || ''),
        gecmis: {},
        baz_tarih: String(r.baz_tarih || `${parseInt(r.baz_yil, 10) || 2026}1231`),
        kaynak: 'kullanici',
      };
      if (r.gecmis && typeof r.gecmis === 'object') {
        for (const [gk, gv] of Object.entries(r.gecmis)) {
          const nt = _normTutar(gv);
          if (nt != null) item.gecmis[parseInt(gk, 10)] = nt;
        }
      }
      const key = `${item.kanun}|${item.madde}|${item.kod}`;
      if (konum.has(key)) kayitlar[konum.get(key)] = item;
      else {
        konum.set(key, kayitlar.length);
        kayitlar.push(item);
      }
    }

    const indeks = new Map();
    for (const item of kayitlar) {
      const k = `${item.kanun}|${item.madde}`;
      if (!indeks.has(k)) indeks.set(k, []);
      indeks.get(k).push(item);
    }
    return { ydo, teblig, kayitlar, indeks };
  }

  function saveUserYdo(yil, oran, tebligNot = '') {
    const yi = parseInt(yil, 10);
    const ns = normOranStr(oran);
    if (!Number.isInteger(yi) || yi < 2000 || yi > 2100 || ns === null) return false;
    const d = getUserData();
    d.ydo[String(yi)] = ns;
    if (tebligNot) d.teblig[String(yi)] = String(tebligNot);
    else if (!d.teblig[String(yi)] && !YDO_TEBLIG[yi]) d.teblig[String(yi)] = 'Kullanıcı girişi';
    saveUserData(d);
    return true;
  }

  function deleteUserYdo(yil) {
    const ys = String(parseInt(yil, 10));
    const d = getUserData();
    const had = Object.prototype.hasOwnProperty.call(d.ydo, ys);
    delete d.ydo[ys];
    delete d.teblig[ys];
    saveUserData(d);
    return had;
  }

  function addUserRecord(rec) {
    if (!rec || !rec.kanun || !rec.madde) return false;
    const d = getUserData();
    const kanun = String(rec.kanun);
    const madde = trLower(String(rec.madde));
    const kod = String(rec.kod || 'ozel');
    d.kayitlar = (d.kayitlar || []).filter((x) => !(String(x.kanun) === kanun && trLower(String(x.madde)) === madde && String(x.kod || 'ozel') === kod));
    d.kayitlar.push({
      kanun,
      madde,
      kod,
      etiket: String(rec.etiket || `${kanun} m.${madde}`),
      tur: rec.tur || 'ydo',
      baz_yil: parseInt(rec.baz_yil, 10) || 2026,
      baz_tutar: _normTutar(rec.baz_tutar),
      yuvarla: rec.yuvarla != null ? (parseInt(rec.yuvarla, 10) || 0) : 1000,
      dayanak: String(rec.dayanak || 'Kullanıcı tanımı'),
      esas_tarih: String(rec.esas_tarih || ''),
      metin_kalip: String(rec.metin_kalip || ''),
      not: String(rec.not || ''),
      gecmis: {},
      baz_tarih: `${parseInt(rec.baz_yil, 10) || 2026}1231`,
      kaynak: 'kullanici',
    });
    saveUserData(d);
    return true;
  }

  function deleteUserRecord(kanun, madde, kod = null) {
    const d = getUserData();
    const before = (d.kayitlar || []).length;
    const sk = String(kanun);
    const sm = trLower(String(madde));
    d.kayitlar = (d.kayitlar || []).filter((x) => {
      if (String(x.kanun) !== sk || trLower(String(x.madde)) !== sm) return true;
      if (kod !== null && String(x.kod || 'ozel') !== String(kod)) return true;
      return false;
    });
    saveUserData(d);
    return before - d.kayitlar.length;
  }

  // ---- Kesin BigInt Ardışık YDO Motoru (Python Decimal ROUND_FLOOR ile birebir) ----
  function ydoAdimTek(tutar, oranStr, yuvarla) {
    const s = normOranStr(oranStr);
    if (s === null) return null;
    const [intPart, fracPart = ''] = s.split('.');
    const scale = 10n ** BigInt(fracPart.length);
    const oranScaled = BigInt(intPart + fracPart);
    const num = 100n * scale + oranScaled;
    const den = 100n * scale;
    const base = BigInt(Math.trunc(Number(tutar)));
    let tam = (base * num) / den;
    if (yuvarla && yuvarla > 1) {
      const y = BigInt(yuvarla);
      tam = (tam / y) * y;
    }
    return Number(tam);
  }

  function ydoAdim(tutar, oranStr, yuvarla) {
    if (tutar == null) return null;
    if (Array.isArray(tutar)) {
      const a = ydoAdimTek(tutar[0], oranStr, yuvarla);
      const b = ydoAdimTek(tutar[1], oranStr, yuvarla);
      return (a != null && b != null) ? [a, b] : null;
    }
    return ydoAdimTek(tutar, oranStr, yuvarla);
  }

  function parasalHesapla(kayit, hedefYil, ydoTablo) {
    const tur = kayit.tur || 'ydo';
    const bazTutar = kayit.baz_tutar != null ? kayit.baz_tutar : null;
    const bazYil = Number(kayit.baz_yil || 2026);
    const yuvarla = Number(kayit.yuvarla || 0);
    if (tur === 'sabit' || tur === 'karar' || tur === 'teblig' || tur === 'bilgi') {
      return { val: bazTutar, durum: tur, eksikYil: null };
    }
    if (hedefYil === bazYil) return { val: bazTutar, durum: 'tam', eksikYil: null };
    const gecmis = kayit.gecmis || {};
    if (Object.prototype.hasOwnProperty.call(gecmis, hedefYil)) {
      return { val: gecmis[hedefYil], durum: 'gecmis', eksikYil: null };
    }
    if (hedefYil < bazYil) return { val: null, durum: 'gecmis_yok', eksikYil: null };
    if (bazTutar == null) return { val: null, durum: 'bilgi', eksikYil: null };
    let cur = bazTutar;
    for (let y = bazYil; y < hedefYil; y++) {
      const oran = ydoTablo[y];
      if (oran == null) return { val: null, durum: 'ydo_eksik', eksikYil: y };
      cur = ydoAdim(cur, oran, yuvarla);
      if (cur == null) return { val: null, durum: 'ydo_eksik', eksikYil: y };
    }
    return { val: cur, durum: 'ydo', eksikYil: null };
  }

  function hesaplaAdimli(bazTutar, bazYil, hedefYil, yuvarla, ydoTablo) {
    const by = Number(bazYil);
    const hy = Number(hedefYil);
    const steps = [];
    if (hy < by) return { val: null, steps, eksikYil: null };
    let cur = Number(bazTutar);
    for (let y = by; y < hy; y++) {
      const oran = ydoTablo[y];
      if (oran == null) return { val: null, steps, eksikYil: y };
      const onceki = cur;
      cur = ydoAdimTek(cur, oran, Number(yuvarla || 0));
      steps.push({ yil: y + 1, ydoYil: y, oran: String(oran), onceki, sonuc: cur });
    }
    return { val: cur, steps, eksikYil: null };
  }

  const fmtNum = (n) => Math.trunc(Number(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  function tlBicim(val) {
    if (val == null) return '—';
    if (Array.isArray(val)) return `${fmtNum(val[0])} – ${fmtNum(val[1])} TL`;
    return `${fmtNum(val)} TL`;
  }

  function fmtOran(oranStr) {
    return String(oranStr ?? '').replace('.', ',');
  }

  function aktifYil(settingVal) {
    if (typeof settingVal === 'number' && Number.isInteger(settingVal)) return settingVal;
    if (typeof settingVal === 'string' && /^\d{4}$/.test(settingVal.trim())) return parseInt(settingVal.trim(), 10);
    return new Date().getFullYear();
  }

  function mevcutYillar(ydoTablo) {
    const yset = new Set([2025, 2026]);
    for (const y of Object.keys(ydoTablo || {})) {
      const yi = parseInt(y, 10);
      if (Number.isInteger(yi)) yset.add(yi + 1);
    }
    return [...yset].filter((y) => y >= 2025).sort((a, b) => a - b);
  }

  function kanunKisaAd(no) {
    const s = String(no || '');
    if (KANUN_KISA_AD[s]) return KANUN_KISA_AD[s];
    if (typeof MevzuatParser !== 'undefined' && MevzuatParser.NO_TO_AB && MevzuatParser.NO_TO_AB[s]) {
      return MevzuatParser.NO_TO_AB[s];
    }
    return s;
  }

  function parasalDegisimUyarisi(art, kayit) {
    if (!art || !kayit || kayit.tur === 'bilgi') return '';
    const bazT = kayit.baz_tarih || '20261231';
    const full = (art.paras || []).join('\n');
    const rx = /\((?:Değişik|Ek|Yeniden)[^()]*?(\d{1,2})[./](\d{1,2})[./](\d{4})\s*[-–—]\s*\d{3,5}/gi;
    let best = '', dm;
    while ((dm = rx.exec(full))) {
      const d = `${dm[3].padStart(4, '0')}${dm[2].padStart(2, '0')}${dm[1].padStart(2, '0')}`;
      if (d > best) best = d;
    }
    if (best && best > bazT) return `${best.slice(6)}.${best.slice(4, 6)}.${best.slice(0, 4)}`;
    return '';
  }

  // ---- Katman 2: Türkçe Sayı Ayrıştırıcı + İPC Otomatik Tespit ----
  const _TR_SAYI_KELIME = [
    ['milyar', 1000000000], ['milyon', 1000000], ['altmış', 60], ['yetmiş', 70],
    ['seksen', 80], ['doksan', 90], ['sıfır', 0], ['yirmi', 20], ['sekiz', 8],
    ['dokuz', 9], ['dört', 4], ['dörd', 4], ['otuz', 30], ['elli', 50],
    ['kırk', 40], ['yedi', 7], ['altı', 6], ['yüz', 100], ['bin', 1000],
    ['iki', 2], ['bir', 1], ['beş', 5], ['üç', 3], ['on', 10],
  ];

  function trSayiCoz(s) {
    if (!s) return null;
    const t = String(s).trim().replace(/\s+/g, '');
    if (!t) return null;
    if (/^\d+(?:\.\d{3})+$/.test(t)) return parseInt(t.replace(/\./g, ''), 10);
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    const w = trLower(t);
    let i = 0;
    const n = w.length;
    const toks = [];
    while (i < n) {
      let matched = null;
      for (const [kw, val] of _TR_SAYI_KELIME) {
        if (w.startsWith(kw, i)) {
          matched = [kw, val];
          break;
        }
      }
      if (!matched) return null;
      toks.push(matched[1]);
      i += matched[0].length;
    }
    if (!toks.length) return null;
    let total = 0, cur = 0;
    for (const v of toks) {
      if (v < 100) cur += v;
      else if (v === 100) cur = (cur || 1) * 100;
      else {
        total += (cur || 1) * v;
        cur = 0;
      }
    }
    return total + cur;
  }

  const _TL_SAYI_TOK = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+|(?:sıfır|bir|iki|üç|dört|dörd|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|milyar)(?:\\s*(?:sıfır|bir|iki|üç|dört|dörd|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|milyar))*)';
  const _LIRA_WORD = 'türk\\s+lira[a-zçğıöşüâîû]*';
  const _OTO_PAR_RE = new RegExp(`(${_TL_SAYI_TOK})\\s*\\((\\d{1,3}(?:\\.\\d{3})*|\\d+)\\)\\s*${_LIRA_WORD}`, 'g');
  const _OTO_ARALIK_RE = new RegExp(`(${_TL_SAYI_TOK})\\s+türk\\s+lirasından\\s+(${_TL_SAYI_TOK})\\s+${_LIRA_WORD}(?:\\s+kadar)?`, 'g');
  const _OTO_TEK_RE = new RegExp(`(${_TL_SAYI_TOK})\\s+${_LIRA_WORD}`, 'g');

  function parasalOtoTespit(law, art, ydoTablo, fikraHaritasiFn) {
    if (!law || !art || !art.paras || !art.paras.length || law.mulga) return [];
    if (/^(?:ek|gecici)/.test(art.k || '')) return [];
    const full = art.paras.join('\n');
    const nf = _trFold(full);
    const ipcVar = /idari\s+para\s+cezas/.test(nf);
    const ydoAtfi = nf.includes('yeniden degerleme oran');
    if (!ipcVar && !ydoAtfi) return [];

    let tebligBazYil = null;
    for (const fk of (art.fns || [])) {
      const ft = (law.fn && law.fn[fk]) || '';
      const tm = ft.match(/1\/1\/(20[12][0-9])|(20[12][0-9])\s+[Yy]ılında\s+[Uu]ygulanacak/);
      if (tm) {
        tebligBazYil = parseInt(tm[1] || tm[2], 10);
        break;
      }
    }

    const ydoKeys = Object.keys(ydoTablo || {}).map((x) => parseInt(x, 10)).filter(Number.isInteger);
    const maxYdo = ydoKeys.length ? Math.max(...ydoKeys) : 2026;
    const hm = typeof fikraHaritasiFn === 'function' ? fikraHaritasiFn(art.paras) : art.paras.map((_, i) => [i + 1, '']);
    const fikraYili = {};
    const degRx = /\((?:Değişik|Ek|Yeniden)[^()]*?\d{1,2}[./]\d{1,2}[./](\d{4})\s*[-–—]\s*\d{3,5}/gi;

    art.paras.forEach((p, pi) => {
      const fno = hm[pi] ? hm[pi][0] : 0;
      degRx.lastIndex = 0;
      let dm;
      while ((dm = degRx.exec(p))) {
        const yy = parseInt(dm[1], 10);
        if (yy > (fikraYili[fno] || 0)) fikraYili[fno] = yy;
      }
    });
    let kanunEnYeni = 0;
    for (const yy of Object.values(fikraYili)) {
      if (yy > kanunEnYeni) kanunEnYeni = yy;
    }

    const sonuc = [];
    const gorulenParaSpan = {};
    const cakisiyor = (pi, a, b) => (gorulenParaSpan[pi] || []).some(([x0, x1]) => !(b <= x0 || a >= x1));
    const ekleSpan = (pi, a, b) => {
      if (!gorulenParaSpan[pi]) gorulenParaSpan[pi] = [];
      gorulenParaSpan[pi].push([a, b]);
    };

    art.paras.forEach((p, pi) => {
      const fno = hm[pi] ? hm[pi][0] : 0;
      let pYili = 0;
      degRx.lastIndex = 0;
      let dm;
      while ((dm = degRx.exec(p))) {
        const yy = parseInt(dm[1], 10);
        if (yy > pYili) pYili = yy;
      }
      if (!pYili) pYili = fikraYili[fno] || kanunEnYeni;
      const lp = trLower(p);
      if (lp.length !== p.length) return;

      // 1) Parantez içi güncel tebliğ tutarı: yazı (XX.XXX) Türk Lirası
      _OTO_PAR_RE.lastIndex = 0;
      let mm;
      while ((mm = _OTO_PAR_RE.exec(lp))) {
        const val = trSayiCoz(mm[2]);
        const byil = tebligBazYil || maxYdo;
        if (val && byil >= 2014 && byil <= maxYdo + 1) {
          const gs = mm.index, ge = mm.index + mm[0].length;
          ekleSpan(pi, gs, ge);
          sonuc.push({
            kanun: String(law.no || ''),
            madde: String(art.k || ''),
            kod: `oto_${sonuc.length}`,
            etiket: tebligBazYil ? `Tebliğ İPC (${byil} baz)` : 'Tebliğ / Parantez İPC (~tahmini)',
            tur: 'ydo',
            baz_yil: byil,
            baz_tutar: val,
            yuvarla: 1,
            dayanak: '5326 m.17/7 · otomatik tespit (YDO, 1 TL↓)',
            esas_tarih: 'Kabahat / fiil tarihi',
            metin_kalip: '',
            paraIdx: pi,
            paraSpan: [gs, ge],
            not: `Dipnottaki ${byil} tebliğ bazına göre hesaplanır; resmî tabloyla teyit ediniz.`,
            gecmis: {},
            baz_tarih: `${byil}1231`,
            kaynak: 'oto',
          });
        }
      }

      // 2) Paragraf/fıkra değişikliği 2014+ ise aralık veya tek tutar
      if (!(pYili >= 2014 && pYili <= maxYdo + 1)) return;

      _OTO_ARALIK_RE.lastIndex = 0;
      while ((mm = _OTO_ARALIK_RE.exec(lp))) {
        const gs = mm.index, ge = mm.index + mm[0].length;
        if (cakisiyor(pi, gs, ge)) continue;
        const v1 = trSayiCoz(mm[1]), v2 = trSayiCoz(mm[2]);
        if (v1 && v2 && v1 < v2) {
          ekleSpan(pi, gs, ge);
          sonuc.push({
            kanun: String(law.no || ''),
            madde: String(art.k || ''),
            kod: `oto_${sonuc.length}`,
            etiket: 'İdari para cezası aralığı (~tahmini)',
            tur: 'ydo',
            baz_yil: pYili,
            baz_tutar: [v1, v2],
            yuvarla: 1,
            dayanak: `5326 m.17/7 · ${pYili} değişikliği esaslı (~tahmini)`,
            esas_tarih: 'Kabahat / fiil tarihi',
            metin_kalip: '',
            paraIdx: pi,
            paraSpan: [gs, ge],
            not: `${pYili} kanun değişikliğindeki tutardan tahmin edilmiştir; tebliğ tablosunu kontrol ediniz.`,
            gecmis: {},
            baz_tarih: `${pYili}1231`,
            kaynak: 'oto',
          });
        }
      }

      _OTO_TEK_RE.lastIndex = 0;
      while ((mm = _OTO_TEK_RE.exec(lp))) {
        const gs = mm.index, ge = mm.index + mm[0].length;
        if (cakisiyor(pi, gs, ge)) continue;
        const onc = trLower(p.slice(Math.max(0, gs - 25), gs));
        if (/(?:yüzde|binde|%|katı|küsür|küsur)\s*$/.test(onc)) continue;
        const sonr = trLower(p.slice(ge, ge + 30));
        if (/küsur|küsür|aşmayan\s+k[iı]s/.test(sonr)) continue;
        const val = trSayiCoz(mm[1]);
        if (val && val >= 10) {
          ekleSpan(pi, gs, ge);
          sonuc.push({
            kanun: String(law.no || ''),
            madde: String(art.k || ''),
            kod: `oto_${sonuc.length}`,
            etiket: 'İdari para cezası (~tahmini)',
            tur: 'ydo',
            baz_yil: pYili,
            baz_tutar: val,
            yuvarla: 1,
            dayanak: `5326 m.17/7 · ${pYili} değişikliği esaslı (~tahmini)`,
            esas_tarih: 'Kabahat / fiil tarihi',
            metin_kalip: '',
            paraIdx: pi,
            paraSpan: [gs, ge],
            not: `${pYili} kanun değişikliğindeki tutardan tahmin edilmiştir; tebliğ tablosunu kontrol ediniz.`,
            gecmis: {},
            baz_tarih: `${pYili}1231`,
            kaynak: 'oto',
          });
        }
      }
    });

    if (!sonuc.length && ipcVar && /\bTürk\s+[Ll]iras/.test(full)) {
      sonuc.push({
        kanun: String(law.no || ''),
        madde: String(art.k || ''),
        kod: 'oto_bilgi',
        etiket: 'İdari para cezası (YDO uygulanır — baz yıl belirlenemedi)',
        tur: 'bilgi',
        baz_yil: 2026,
        baz_tutar: null,
        yuvarla: 1,
        dayanak: "5326 m.17/7 · 1 Ocak'ta VUK YDO ile artırılır (1 TL↓)",
        esas_tarih: 'Kabahat tarihi',
        metin_kalip: '',
        paraIdx: -1,
        paraSpan: null,
        not: '2014 öncesi veya çok katmanlı baz nedeniyle kesin değer için tebliğe bakın.',
        gecmis: {},
        baz_tarih: '20261231',
        kaynak: 'oto',
      });
    }
    return sonuc.slice(0, 12);
  }

  function maddeParasalKayitlari(law, art, fikraHaritasiFn, mergedOverride = null) {
    if (!law || !art || law.mulga || law.type === 'MULGA') return { kayitlar: [], isOto: false };
    const { ydo, indeks } = mergedOverride || getMergedData();
    const key = `${String(law.no || '')}|${trLower(String(art.k || ''))}`;
    const res = indeks.get(key);
    if (res && res.length) return { kayitlar: res, isOto: false };
    return { kayitlar: parasalOtoTespit(law, art, ydo, fikraHaritasiFn), isOto: true };
  }

  function paraParasalSpanlari(art, kayitlar, hedefYil, ydoTablo) {
    const out = {};
    if (!art || !art.paras || !kayitlar || !kayitlar.length) return out;
    const candsByPara = {};
    const addCand = (pi, cand) => {
      if (!candsByPara[pi]) candsByPara[pi] = [];
      candsByPara[pi].push(cand);
    };

    for (const r of kayitlar) {
      const { val, durum } = parasalHesapla(r, hedefYil, ydoTablo);
      const isOto = r.kaynak === 'oto';
      const title = `${r.etiket}${val != null ? ` — ${hedefYil}: ${tlBicim(val)}` : ''}${r.esas_tarih ? ` (${r.esas_tarih})` : ''}`;

      const makeBadge = (snippet) => {
        if (r.tur === 'bilgi') return '';
        if (r.tur === 'sabit') return val != null ? `Sabit · ${tlBicim(val)}` : 'Sabit';
        if (r.tur === 'karar') return val != null ? `CBK: ${tlBicim(val)}` : 'CB Kararı';
        if (r.tur === 'teblig') return val != null ? `Tebliğ: ${tlBicim(val)}` : 'Tebliğ';
        if (val == null) return '';
        if (!Array.isArray(val) && snippet.includes(fmtNum(val)) && durum === 'tam') return `${hedefYil} ✓`;
        return `${isOto ? '~' : ''}${tlBicim(val)}`;
      };

      if (isOto) {
        if (r.paraIdx >= 0 && r.paraSpan && art.paras[r.paraIdx]) {
          const [a, b] = r.paraSpan;
          const snip = art.paras[r.paraIdx].slice(a, b);
          addCand(r.paraIdx, { a, b, badge: makeBadge(snip), title, isOto });
        }
        continue;
      }

      if (!r.metin_kalip) continue;
      const rx = compileTrPattern(r.metin_kalip, true);
      if (!rx) continue;
      art.paras.forEach((p, pi) => {
        const lp = trLower(p);
        if (lp.length !== p.length) return;
        rx.lastIndex = 0;
        let m;
        while ((m = rx.exec(lp))) {
          if (!m[0].length) { rx.lastIndex++; continue; }
          const a = m.index, b = m.index + m[0].length;
          const snip = p.slice(a, b);
          addCand(pi, { a, b, badge: makeBadge(snip), title, isOto: false });
        }
      });
    }

    for (const [pi, arr] of Object.entries(candsByPara)) {
      arr.sort((x, y) => x.a - y.a || (y.b - y.a) - (x.b - x.a));
      const clean = [];
      let lastB = -1;
      for (const c of arr) {
        if (c.a >= lastB) {
          clean.push(c);
          lastB = c.b;
        }
      }
      if (clean.length) out[pi] = clean;
    }
    return out;
  }

  return {
    YDO_VARSAYILAN,
    YDO_TEBLIG,
    KANUN_KISA_AD,
    PARASAL_KAYITLAR,
    trLower,
    compileTrPattern,
    getUserData,
    saveUserData,
    getMergedData,
    saveUserYdo,
    deleteUserYdo,
    addUserRecord,
    deleteUserRecord,
    ydoAdimTek,
    ydoAdim,
    parasalHesapla,
    hesaplaAdimli,
    fmtNum,
    tlBicim,
    fmtOran,
    aktifYil,
    mevcutYillar,
    kanunKisaAd,
    parasalDegisimUyarisi,
    trSayiCoz,
    parasalOtoTespit,
    maddeParasalKayitlari,
    paraParasalSpanlari,
  };
});
