/* Tempo · Gelgit bağımsız önizleme.
 * Tutarların hepsi preview-data.js içindeki motor çıktısıdır; bu dosya yalnızca
 * tarihleri biçimlendirir ve ekranları çizer. Bağımlılık yok, derleme yok.
 * URL parametreleri: screen, theme (light|dark|system), view (single|gallery|wire),
 * lang (tr|pseudo), dir (ltr|rtl), ts (1|1.3|2), w (390|320), stress=1, motion=reduce,
 * bare=1 (çerçevesiz, gerçek güvenli alanlar: iOS Simulator), shot=1 (yalnızca çerçeve: ekran görüntüsü)
 */
(function () {
  'use strict';
  var D = window.TEMPO_PREVIEW;
  var app = document.getElementById('app');
  var qs = new URLSearchParams(location.search);

  var state = {
    appearance: document.documentElement.getAttribute('data-theme') || 'system',
    view: qs.get('view') || 'single',
    screen: qs.get('screen') || 'today',
    lang: qs.get('lang') === 'pseudo' ? 'pseudo' : 'tr',
    dir: qs.get('dir') === 'rtl' ? 'rtl' : 'ltr',
    ts: [1, 1.3, 2].indexOf(Number(qs.get('ts'))) >= 0 ? Number(qs.get('ts')) : 1,
    narrow: qs.get('w') === '320',
    stress: qs.get('stress') === '1',
    bare: qs.get('bare') === '1',
    shot: qs.get('shot') === '1',
    reduceMotion: qs.get('motion') === 'reduce',
    debtTab: 'lent',
    calSel: D.meta.today,
    obAdjust: 'previous_business_day',
    toast: null,
    audit: null
  };

  // ---------------------------------------------------------------- metinler
  var T = {
    'app.name': 'Tempo',
    'months': 'Ocak,Şubat,Mart,Nisan,Mayıs,Haziran,Temmuz,Ağustos,Eylül,Ekim,Kasım,Aralık',
    'months.short': 'Oca,Şub,Mar,Nis,May,Haz,Tem,Ağu,Eyl,Eki,Kas,Ara',
    'days': 'Pazartesi,Salı,Çarşamba,Perşembe,Cuma,Cumartesi,Pazar',
    'days.short': 'Pzt,Sal,Çar,Per,Cum,Cmt,Paz',
    'tab.today': 'Bugün', 'tab.analysis': 'Analiz', 'tab.add': 'Hızlı ekle', 'tab.groups': 'Gruplar', 'tab.goals': 'Hedefler',
    'nav.tabs': 'Ana gezinme',
    'close': 'Kapat', 'back.today': 'Bugün', 'settings': 'Ayarlar',
    'proto.phase': 'Faz {n}', 'proto.v2': 'V2',
    'today.payday': 'Maaşa {n} gün',
    'today.left': 'Bugün harcayabileceğin',
    'today.fromTomorrow': 'Yarından itibaren günlük {x}',
    'today.planEnd': 'Planda · {date}',
    'today.paceEnd': 'Bu hızla',
    'today.paceEndNeg': 'Bu hızla · açık',
    'today.legend.actual': 'Gerçek', 'today.legend.plan': 'Plan', 'today.legend.pace': 'Bu hızla (tahmin)', 'today.legend.today': 'Bugün',
    'today.chartAlt': 'Serbest para bugün {now}. Dönem sonu ({date}): plana uyarsan {plan}, bu hızla {pace}.',
    'today.table': 'Günlük değerler (tablo)',
    'today.table.date': 'Gün', 'today.table.actual': 'Gerçek', 'today.table.plan': 'Plan', 'today.table.pace': 'Bu hızla',
    'today.paceText': 'Bugüne kadar {expected} harcaman beklenirdi, {actual} harcadın.',
    'today.receivable': 'Alacağın {x} kesin olmadığı için tahmine katılmadı.',
    'today.balanceBtn': 'Bakiye ve döküm', 'today.calendarBtn': 'Takvim',
    'today.watch': 'İzlenen bütçe',
    'today.watchLine': '%{p} · kalan {x}',
    'today.watchCaption': 'Bütçe {limit} · harcanan {spent} · dönemin geçen kısmı %{e}',
    'today.upcoming': 'Yaklaşan', 'today.toCalendar': 'Takvim',
    'pace.below': 'Planın gerisinde', 'pace.on_pace': 'Planda', 'pace.above': 'Biraz hızlı', 'pace.at_risk': 'Risk var', 'pace.exceeded': 'Bütçe aşıldı',
    'balance.title': 'Bakiye ve aylık döküm',
    'balance.spendable': 'Harcanabilir hesaplar', 'balance.bills': 'Ödenecek faturalar', 'balance.savings': 'Bu dönemin kalan birikimi', 'balance.free': 'Serbest para',
    'balance.freeNote': 'Serbest para, Gelgit kartındaki eğrinin bugünkü değeridir. Alacaklar dahil değildir.',
    'balance.month': 'Bu dönem', 'balance.income': 'Gelir', 'balance.fixed': 'Sabit ödemeler', 'balance.spent': 'Harcama', 'balance.saved': 'Birikim',
    'balance.toMonth': 'Aylık genel bakış', 'balance.toWallets': 'Cüzdanlar',
    'cal.title': 'Finansal takvim', 'cal.month': 'Aralık 2026',
    'cal.cycleEnd': 'Dönem sonu tahmini · {date}', 'cal.bills': 'Kalan faturalar',
    'cal.legend.water': 'Su = gün sonu tahmini nakit', 'cal.legend.bill': 'Fatura', 'cal.legend.savings': 'Birikim', 'cal.legend.payday': 'Maaş', 'cal.legend.receivable': 'Belirsiz alacak',
    'cal.phase.past': 'Geçmiş · gerçekleşen', 'cal.phase.today': 'Bugün', 'cal.phase.future': 'Tahmin',
    'cal.cashEnd': 'Gün sonu tahmini nakit', 'cal.noPlan': 'Planlı hareket yok. Günlük harcama tahmini {x}.',
    'cal.pastNote': 'Geçmiş günlerde yalnızca gerçekleşen hareketler gösterilir.',
    'cal.nextCycle': 'Sonraki dönem: yeni dönemin faturaları henüz planlanmadı, tahmin eksik.',
    'cal.uncertain': 'kesin değil · tahmine katılmadı',
    'cal.negDay': 'nakit eksiye iniyor',
    'cal.cellLabel': '{date}. {cash}{marks}',
    'kind.bill': 'fatura', 'kind.subscription': 'abonelik', 'kind.savings': 'birikim', 'kind.receivable': 'alacak', 'kind.payday': 'maaş',
    'item.aidat': 'Aidat', 'item.electricity': 'Elektrik', 'item.water': 'Su', 'item.gas': 'Doğalgaz', 'item.internet': 'İnternet',
    'item.emergency': 'Acil durum fonu', 'item.loan-to-friend': 'Arkadaştan alacak', 'item.motorcycle': 'Motosiklet', 'item.payday': 'Maaş',
    'cat.groceries': 'Market', 'cat.dining': 'Yeme-içme', 'cat.fuel': 'Akaryakıt', 'cat.shopping': 'Alışveriş', 'cat.coffee': 'Kahve',
    'cat.rent': 'Kira', 'cat.phone': 'Telefon', 'cat.transport': 'Ulaşım', 'cat.other': 'Diğer',
    'group.section': 'Gruplar', 'group.name': 'Kapadokya hafta sonu', 'group.meta': 'Gezi · 28–30 Kasım',
    'group.owesYou': 'Grup sana borçlu', 'group.paidShare': 'Ödediğin {paid} · kendi payın {share}',
    'group.budget': 'Bütçe {spent} / {limit}', 'group.remaining': 'Kalan {x}',
    'group.settle': '{n} ödemede kapanır', 'group.fewer': '{naive} yerine {n} transfer',
    'group.remind': 'Hatırlat', 'group.expenses': 'Giderler', 'group.all': 'Tümü ({n})',
    'group.paidBy.me': 'Sen ödedin', 'group.paidBy.other': '{name} ödedi', 'group.equal': '{n} kişiye eşit', 'group.yourShare': 'payın {x}',
    'group.privacy': 'Grup üyeleri birbirinin gelirini, bakiyesini ve kişisel hedeflerini göremez.',
    'member.me': 'Sen', 'member.m2': 'Deniz', 'member.m3': 'Ece', 'member.m4': 'Bora',
    'exp.lodging': 'Konaklama', 'exp.car': 'Araç kiralama', 'exp.dinner': 'Akşam yemeği', 'exp.fuel': 'Yakıt', 'exp.market': 'Market',
    'goals.title': 'Hedefler', 'goals.thisCycle': 'Bu dönem ayrılan',
    'goal.emergency': 'Acil durum fonu', 'goal.motorcycle': 'Motosiklet',
    'goal.status.on_track': 'Planda', 'goal.status.at_risk': 'Gecikme riski', 'goal.status.off_track': 'Yetişmiyor', 'goal.status.complete': 'Tamamlandı', 'goal.status.unscheduled': 'Tarihsiz',
    'goal.onTime': 'Hedef {deadline} · zamanında biter', 'goal.late': 'Hedef {deadline} · tahmini {eta}',
    'goal.monthly': 'ayda', 'goal.vesselAlt': '{name}: %{p} doldu, {saved} / {target}',
    'goal.tip': 'Ayda {extra} daha ayırırsan {name} hedefi {deadline} tarihine yetişir.',
    'goal.tipNote': 'Gereken aylık {req}. Bugünkü planla {days} gün geç biter.',
    'goal.apply': 'Uygula', 'goal.changeDate': 'Tarihi değiştir',
    'qa.title': 'Hızlı ekleme', 'qa.expense': 'Gider', 'qa.income': 'Gelir', 'qa.transfer': 'Transfer',
    'qa.meta': 'Bugün · Banka hesabı', 'qa.ifSaved': 'Kaydedersen', 'qa.leftToday': 'Bugün kalan', 'qa.daily': 'Yarından itibaren günlük',
    'qa.over': 'Yeme-içme bütçesi {x} aşılır', 'qa.save': 'Kaydet', 'qa.fixed': 'Prototip: tutar ₺150 sabit, önizleme motordan. Diğer kategoriler hesaplanmadı.',
    'qa.saved': 'Prototip: kayıt yapılmadı.',
    'an.month': 'Aylık genel bakış', 'an.categories': 'Kategoriler', 'an.title': 'Analiz',
    'an.cycle': 'Bu dönem · {range} · {day}/{len}. gün', 'an.income': 'Gelir', 'an.expectedIncome': 'Beklenen gelir: {x}',
    'an.row.fixed': 'Sabit ödemeler', 'an.row.savings': 'Birikim', 'an.row.free': 'Serbest harcama',
    'an.ofPlan': '{done} / {planned}', 'an.split': 'Değişken {v} · isteğe bağlı {d} · plan dışı zorunlu {e}',
    'an.kept': 'Bu dönemden elde kalan', 'an.carried': 'Önceki dönemden devreden {x} hesaplarda ayrıca duruyor.',
    'an.remaining': 'Dönem sonuna kadar', 'an.rem.commitments': 'Ödenecek faturalar', 'an.rem.savings': 'Ayrılacak birikim', 'an.rem.free': 'Harcanabilir plan',
    'an.noHistory': 'Dönem karşılaştırması için geçmiş veri yok (sentetik senaryo tek dönem).',
    'an.judgedTotal': 'Değerlendirilen harcama', 'an.share': '%{x}', 'an.budget': 'bütçe {limit} · %{p}',
    'an.fixedList': 'Sabit ödemeler (faturaya bağlı, tempoyu etkilemez)',
    'an.budget.ok': 'Bütçede', 'an.budget.warning': 'Sınıra yakın', 'an.budget.exceeded': 'Aşıldı',
    'w.title': 'Cüzdanlar', 'w.bank': 'Banka hesabı', 'w.cash': 'Nakit', 'w.savings': 'Birikim hesabı', 'w.fx': 'Döviz hesabı',
    'w.spendable': 'Harcanabilir', 'w.earmarked': 'Hedeflere ayrılmış', 'w.foreign': 'Yabancı para',
    'w.earmarks': 'Acil durum {a} · Motosiklet {b}',
    'w.byCurrency': 'Para birimine göre toplam', 'w.noMix': 'Farklı para birimleri birbirine eklenmez.',
    'w.indicative': 'Gösterge toplam (TRY)', 'w.rate': '1 {base} = {rate} {quote} · elle girilen örnek kur · {date}. Gösterge değer kayıtlara yazılmaz.',
    'w.add': 'Cüzdan ekle',
    'd.title': 'Borçlar ve alacaklar', 'd.lent': 'Alacaklarım', 'd.borrowed': 'Borçlarım',
    'd.totalLent': 'Toplam alacak', 'd.overdue': 'gecikmiş {x}', 'd.totalBorrowed': 'Toplam borç',
    'debt.friend-loan': 'Arkadaşa verilen borç', 'debt.colleague-loan': 'İş arkadaşına verilen borç', 'debt.family-loan': 'Aileden alınan borç',
    'd.status.open': 'Açık', 'd.status.partially_paid': 'Kısmen ödendi', 'd.status.settled': 'Kapandı', 'd.status.overdue': 'Gecikti',
    'd.due': 'Vade {date}', 'd.overdueDays': '{n} gün gecikti', 'd.paid': 'ödenen {x}', 'd.installments': '{n} taksit · sonraki {date}: {x}',
    'd.fromGroups': 'Gruplardan', 'd.note': 'Alacaklar tahsil edilene kadar harcanabilir paraya ve tahmine katılmaz.',
    'ob.step': 'Adım {i} / {n}', 'ob.skip': 'Atla', 'ob.q': 'Maaşın ayın kaçında yatıyor?',
    'ob.daysNote': 'Prototip: dönem önizlemesi yalnızca 22 için hesaplandı.',
    'ob.weekend': 'Maaş hafta sonuna denk gelirse?', 'ob.prev': 'Önceki iş günü yatar', 'ob.same': 'Aynı gün yatar',
    'ob.result': 'Bu dönemin', 'ob.range': '{range} · {n} gün', 'ob.sunday': '22 Kasım 2026 bir {day} günü.',
    'ob.continue': 'Devam',
    's.title': 'Ayarlar', 's.appearance': 'Görünüm', 's.system': 'Sistem', 's.light': 'Açık', 's.dark': 'Koyu',
    's.appearanceNote': 'Sistem seçeneği cihazın açık/koyu ayarını izler. Seçim bu cihazda saklanır ve açılışta ilk kareden önce uygulanır.',
    's.lang': 'Dil ve bölge', 's.language': 'Dil', 's.region': 'Bölge', 's.tz': 'Saat dilimi', 's.currency': 'Raporlama para birimi',
    's.tr': 'Türkçe', 's.turkey': 'Türkiye', 's.try': 'TRY · Türk lirası',
    's.langNote': 'Dil, bölge, saat dilimi ve para birimi birbirinden bağımsız ayarlardır.',
    's.a11y': 'Erişilebilirlik', 's.motion': 'Hareketi azalt', 's.textSize': 'Yazı boyutu', 's.followsSystem': 'Sistem ayarını izler',
    'chrome.title': 'Tempo · Gelgit önizleme', 'chrome.sub': 'Bağımsız HTML · sentetik veri · tutarlar motordan',
    'chrome.theme': 'Tema', 'chrome.view': 'Görünüm', 'chrome.screen': 'Ekran', 'chrome.lang': 'Metin', 'chrome.dir': 'Yön',
    'chrome.ts': 'Yazı boyutu', 'chrome.width': 'Genişlik', 'chrome.stress': 'Uzun tutar', 'chrome.motion': 'Hareket', 'chrome.audit': 'Denetle',
    'chrome.single': 'Tek ekran', 'chrome.gallery': 'Galeri', 'chrome.wire': 'Tel çerçeve',
    'chrome.pseudo': 'Pseudo', 'chrome.on': 'Açık', 'chrome.off': 'Kapalı', 'chrome.reduce': 'Azalt',
    'chrome.note': 'Tüm tutarlar @tempo/financial-engine çıktısıdır (npm run preview:build). Prototipte çalışmayan öğeler "Faz N" ya da "V2" etiketlidir ve devre dışıdır. Uzun tutar modu, senaryonun 100.000 katı ölçeklenmiş hâlinin motor çıktısını gösterir.',
    'light': 'açık', 'dark': 'koyu'
  };

  var ACC = { a: 'à', b: 'ƀ', c: 'ç', d: 'đ', e: 'é', f: 'ƒ', g: 'ğ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ', n: 'ñ', o: 'ö', p: 'þ', r: 'ŕ', s: 'š', t: 'ţ', u: 'ü', v: 'ṽ', w: 'ŵ', y: 'ý', z: 'ž',
    A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Đ', E: 'É', G: 'Ğ', H: 'Ĥ', I: 'Î', K: 'Ķ', L: 'Ļ', M: 'Ṁ', N: 'Ñ', O: 'Ö', P: 'Þ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Ü', Y: 'Ý', Z: 'Ž' };
  /** Pseudo-yerelleştirme: aksanlı harfler + %40 uzama + sınır işaretleri. {param} ve rakamlar korunur. */
  function pseudo(s) {
    var parts = String(s).split(/(\{[a-zA-Z]+\})/);
    var body = parts.map(function (p) { return /^\{[a-zA-Z]+\}$/.test(p) ? p : p.replace(/[A-Za-z]/g, function (c) { return ACC[c] || c; }); }).join('');
    var letters = String(s).replace(/\{[a-zA-Z]+\}/g, '').length;
    return '⟦' + body + ' ' + new Array(Math.ceil(letters * 0.4) + 1).join('·') + '⟧';
  }
  function t(key, params) {
    var s = T[key];
    if (s === undefined) { console.warn('eksik metin anahtarı', key); s = key; }
    if (state.lang === 'pseudo' && key.indexOf('months') !== 0 && key.indexOf('days') !== 0) s = pseudo(s);
    return s.replace(/\{([a-zA-Z]+)\}/g, function (_, k) { return params && params[k] !== undefined ? params[k] : '{' + k + '}'; });
  }
  /** Motorun Türkçe ürettiği öneri metni (pseudo modda aksanlanır). */
  function engineText(s) { return state.lang === 'pseudo' ? pseudo(s) : s; }
  function list(key) { var v = t(key).replace(/^⟦|·*⟧$/g, '').trim(); return v.split(','); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** Motorun biçimlediği tutar; binlik ayraçtan sonra satır kırılabilir, kesilmez. */
  function A(m, cls) { var text = typeof m === 'string' ? m : m.text; return '<span class="num amt' + (cls ? ' ' + cls : '') + '">' + esc(text).replace(/\./g, '.<wbr>') + '</span>'; }

  // ---------------------------------------------------------------- tarih
  function parts(iso) { var p = iso.split('-').map(Number); return { y: p[0], m: p[1], d: p[2] }; }
  function wd(iso) { var p = parts(iso); return (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7; }
  function dayLong(iso) { var p = parts(iso); return p.d + ' ' + list('months')[p.m - 1]; }
  function dayShort(iso) { var p = parts(iso); return p.d + ' ' + list('months.short')[p.m - 1]; }
  function dayYear(iso) { var p = parts(iso); return p.d + ' ' + list('months.short')[p.m - 1] + ' ' + p.y; }
  function weekdayName(iso) { return list('days')[wd(iso)]; }
  function range(a, b) { return dayShort(a) + ' – ' + dayShort(b); }
  function addDaysIso(iso, n) { var p = parts(iso); var d = new Date(Date.UTC(p.y, p.m - 1, p.d + n)); return d.toISOString().slice(0, 10); }

  // ---------------------------------------------------------------- simgeler
  var ICON = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3"/>',
    today: '<path d="M3 15c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1"/><circle cx="16" cy="7" r="3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    group: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.9.8 3.1 2.5 3.5 5.2"/>',
    goal: '<path d="M6 3h12l-1.5 17a2 2 0 01-2 1.8h-5a2 2 0 01-2-1.8z"/><path d="M6.8 12c2-1 3.3-1 5.2 0s3.2 1 5.2 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.5"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2M3 9h18"/>',
    cash: '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    vault: '<path d="M6 3h12l-1.5 17a2 2 0 01-2 1.8h-5a2 2 0 01-2-1.8z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'
  };
  function icon(name, cls, label) {
    var a = label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"';
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + a + '>' + ICON[name] + '</svg>';
  }
  function backIcon() { return state.dir === 'rtl' ? '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' : icon('back'); }
  function proto(n) { return '<span class="proto">' + esc(n === 'V2' ? t('proto.v2') : t('proto.phase', { n: n })) + '</span>'; }

  // ---------------------------------------------------------------- ekran kaydı
  var SCREENS = [
    { id: 'today', label: 'Bugün', tab: 'today' },
    { id: 'balance', label: 'Bakiye ve döküm (alt sayfa)', tab: 'today', sheet: 'balance', base: 'today' },
    { id: 'calendar', label: 'Finansal takvim', tab: 'today' },
    { id: 'quickadd', label: 'Hızlı ekleme (alt sayfa)', tab: 'add', sheet: 'quickadd', base: 'today' },
    { id: 'month', label: 'Analiz · aylık genel bakış', tab: 'analysis' },
    { id: 'categories', label: 'Analiz · kategoriler', tab: 'analysis' },
    { id: 'group', label: 'Ortak harcama', tab: 'groups' },
    { id: 'goals', label: 'Hedefler', tab: 'goals' },
    { id: 'wallets', label: 'Cüzdanlar', tab: 'today' },
    { id: 'debts', label: 'Borçlar ve alacaklar', tab: 'today' },
    { id: 'onboarding', label: 'Karşılama · maaş günü', tab: null },
    { id: 'settings', label: 'Ayarlar · görünüm', tab: 'today' }
  ];
  function screenDef(id) { for (var i = 0; i < SCREENS.length; i++) if (SCREENS[i].id === id) return SCREENS[i]; return SCREENS[0]; }

  // ---------------------------------------------------------------- Bugün
  function todayData() {
    var base = D.today;
    if (!state.stress) return base;
    var s = D.stress;
    var copy = Object.assign({}, base, { leftToday: s.leftToday, dailyFromTomorrow: s.dailyFromTomorrow, spendableCash: s.spendableCash, freeNow: s.freeNow, projection: Object.assign({}, base.projection, s.projection), series: s.series });
    return copy;
  }

  function tideChart(td) {
    var S = td.series, pts = S.points, n = pts.length;
    var W = 320, H = 116, top = 10, bottom = 8;
    var max = Math.max(S.max, 0), min = Math.min(S.min, 0);
    var span = max - min || 1;
    function x(k) { var v = (k / n) * W; return state.dir === 'rtl' ? W - v : v; }
    function y(v) { return top + ((max - v) / span) * (H - top - bottom); }
    var floor = H - bottom;
    var todayIdx = 0;
    for (var i = 0; i < n; i++) if (pts[i].phase === 'today') todayIdx = i + 1;
    // Gerçek: açılış + geçmiş günler + bugün
    var actual = [[x(0), y(S.opening)]];
    for (i = 0; i < todayIdx; i++) actual.push([x(i + 1), y(pts[i].actual)]);
    var area = 'M' + x(0) + ',' + floor + ' L' + actual.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L') + ' L' + x(todayIdx).toFixed(1) + ',' + floor + ' Z';
    var plan = [[x(0), y(S.opening)]].concat(pts.map(function (p, k) { return [x(k + 1), y(p.plan)]; }));
    var pace = [];
    for (i = todayIdx - 1; i < n; i++) if (pts[i].pace !== null) pace.push([x(i + 1), y(pts[i].pace)]);
    function line(a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
    var zeroY = y(0);
    var id = 'neg' + Math.random().toString(36).slice(2, 8);
    var alt = t('today.chartAlt', { now: td.freeNow.text, date: dayLong(td.cycle.lastDay), plan: td.projection.atPlan.text, pace: td.projection.atCurrentPace.text });
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(alt) + '">' +
      '<path class="tide-in" d="' + area + '" fill="var(--chart-flow)"/>' +
      (min < 0 ? '<line x1="0" x2="' + W + '" y1="' + zeroY.toFixed(1) + '" y2="' + zeroY.toFixed(1) + '" stroke="var(--text-on-hero-muted)" stroke-width="1" stroke-dasharray="2 3"/>' : '') +
      '<polyline points="' + line(plan) + '" fill="none" stroke="var(--chart-plan)" stroke-width="2" stroke-linejoin="round"/>' +
      '<polyline points="' + line(pace) + '" fill="none" stroke="var(--chart-pace)" stroke-width="2.5" stroke-dasharray="6 4" stroke-linecap="round"/>' +
      (min < 0 ? '<clipPath id="' + id + '"><rect x="0" y="' + zeroY.toFixed(1) + '" width="' + W + '" height="' + (H - zeroY).toFixed(1) + '"/></clipPath><polyline clip-path="url(#' + id + ')" points="' + line(pace) + '" fill="none" stroke="var(--chart-negative)" stroke-width="2.5" stroke-dasharray="6 4" stroke-linecap="round"/>' : '') +
      '<line x1="' + x(todayIdx).toFixed(1) + '" x2="' + x(todayIdx).toFixed(1) + '" y1="2" y2="' + floor + '" stroke="var(--text-on-hero)" stroke-width="1.5"/>' +
      '<circle cx="' + x(todayIdx).toFixed(1) + '" cy="' + y(pts[todayIdx - 1].actual).toFixed(1) + '" r="4" fill="var(--text-on-hero)"/>' +
      '</svg>';
    var axis = '<div class="t-caption muted" style="display:flex;justify-content:space-between;margin-top:4px"><span>' + esc(dayShort(td.cycle.start)) + '</span><span>' + esc(t('today.legend.today')) + ' · ' + esc(dayShort(td.date)) + '</span><span>' + esc(dayShort(td.cycle.lastDay)) + (min < 0 ? ' · ₺0 ┄' : '') + '</span></div>';
    var legend = '<div class="legend t-caption" aria-hidden="true">' +
      '<span><svg width="16" height="10"><rect width="16" height="10" rx="2" fill="var(--chart-flow)"/></svg>' + esc(t('today.legend.actual')) + '</span>' +
      '<span><svg width="18" height="10"><line x1="0" x2="18" y1="5" y2="5" stroke="var(--chart-plan)" stroke-width="2"/></svg>' + esc(t('today.legend.plan')) + '</span>' +
      '<span><svg width="18" height="10"><line x1="0" x2="18" y1="5" y2="5" stroke="var(--chart-pace)" stroke-width="2.5" stroke-dasharray="5 3"/></svg>' + esc(t('today.legend.pace')) + '</span></div>';
    var rows = pts.map(function (p) {
      return '<tr><th scope="row">' + esc(dayShort(p.date)) + '</th><td>' + (p.actualText ? esc(p.actualText) : '—') + '</td><td>' + esc(p.planText) + '</td><td>' + (p.paceText ? esc(p.paceText) : '—') + '</td></tr>';
    }).join('');
    var table = '<details class="t-caption" style="margin-top:8px"><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer">' + esc(t('today.table')) + '</summary><div style="overflow-x:auto"><table class="num" style="width:100%;border-collapse:collapse;text-align:end"><thead><tr><th scope="col" style="text-align:start">' + esc(t('today.table.date')) + '</th><th scope="col">' + esc(t('today.table.actual')) + '</th><th scope="col">' + esc(t('today.table.plan')) + '</th><th scope="col">' + esc(t('today.table.pace')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div></details>';
    return svg + axis + legend + table;
  }

  function topBar(title, opts) {
    opts = opts || {};
    var back = opts.back ? '<button class="back t-label" data-act="go" data-arg="' + opts.back + '">' + backIcon() + '<span>' + esc(opts.backLabel || t('back.today')) + '</span></button>' : '<span></span>';
    return '<div class="top">' + back + (opts.end || '') + '</div>' + (title ? '<h1 class="t-title" style="margin-bottom:14px">' + esc(title) + '</h1>' : '');
  }

  function renderToday() {
    var td = todayData();
    var paceBadge = { below: 'ok', on_pace: 'ok', above: 'warn', at_risk: 'bad', exceeded: 'bad' }[td.pace.state];
    var negPace = td.projection.atCurrentPace.minor < 0;
    var h = '<div class="top"><div><p class="t-label muted">' + esc(weekdayName(td.date)) + ', ' + esc(dayLong(td.date)) + '</p><p class="t-heading">' + esc(t('today.payday', { n: td.daysToPayday })) + '</p></div>' +
      '<button class="icon-btn" data-act="go" data-arg="settings" aria-label="' + esc(t('settings')) + '">' + icon('gear') + '</button></div>';
    h += '<section class="hero" aria-labelledby="tide-h">' +
      '<p class="t-label muted" id="tide-h">' + esc(t('today.left')) + '</p>' +
      '<p class="t-display figure" data-fit>' + A(td.leftToday) + '</p>' +
      '<p class="t-label muted">' + esc(t('today.fromTomorrow', { x: '§' })).replace('§', A(td.dailyFromTomorrow)) + '</p>' +
      tideChart(td) +
      '<div class="ends"><div><p class="t-caption muted">' + esc(t('today.planEnd', { date: dayShort(td.cycle.lastDay) })) + '</p><p class="t-amount">' + A(td.projection.atPlan) + '</p></div>' +
      '<div><p class="t-caption ' + (negPace ? 'neg' : 'pace-c') + '">' + esc(negPace ? t('today.paceEndNeg') : t('today.paceEnd')) + '</p><p class="t-amount ' + (negPace ? 'neg' : 'pace-c') + '">' + A(td.projection.atCurrentPace) + '</p></div></div>' +
      '</section>';
    h += '<div class="toggle-row"><button class="btn secondary t-label" data-act="go" data-arg="balance">' + icon('wallet') + esc(t('today.balanceBtn')) + '</button><button class="btn secondary t-label" data-act="go" data-arg="calendar">' + esc(t('today.calendarBtn')) + '</button></div>';
    h += '<section class="section card"><p class="t-strong"><span class="badge ' + paceBadge + ' t-label">' + icon(paceBadge === 'ok' ? 'check' : 'alert') + esc(t('pace.' + td.pace.state)) + '</span></p>' +
      '<p class="t-body" style="margin-top:8px">' + esc(t('today.paceText', { expected: '§1', actual: '§2' })).replace('§1', A(td.pace.expectedByNow)).replace('§2', A(td.pace.actual)) + '</p>' +
      '<p class="t-label muted" style="margin-top:6px">' + esc(t('today.receivable', { x: '§' })).replace('§', A(td.projection.receivablesExpected)) + '</p></section>';
    if (td.insights.length) h += '<div class="section tip t-body">' + icon('info') + '<p>' + esc(engineText(td.insights[0].text)) + '</p></div>';
    if (td.watch) {
      var w = td.watch;
      h += '<section class="section card"><div class="section-head"><h2 class="t-strong">' + esc(t('cat.' + w.categoryId)) + '</h2><span class="t-label ' + (w.state === 'ok' ? '' : 'warning') + '">' + esc(t('today.watchLine', { p: w.percent, x: '§' })).replace('§', A(w.remaining)) + '</span></div>' +
        '<div class="bar" role="img" aria-label="' + esc(t('cat.' + w.categoryId) + ' ' + t('today.watchLine', { p: w.percent, x: w.remaining.text })) + '"><i style="width:' + Math.min(100, w.percent) + '%"></i></div>' +
        '<p class="t-caption muted" style="margin-top:8px">' + esc(t('today.watchCaption', { limit: w.limit.text, spent: w.spent.text, e: td.elapsedPercent })) + '</p></section>';
    }
    h += '<section class="section"><div class="section-head"><h2 class="t-heading">' + esc(t('today.upcoming')) + '</h2><button class="link t-label" data-act="go" data-arg="calendar">' + esc(t('today.toCalendar')) + '</button></div><div class="rowlist">' +
      td.upcoming.map(function (u) {
        return '<div class="row"><div class="chip t-caption num" style="min-width:52px;justify-content:center">' + esc(dayShort(u.date)) + '</div><div class="grow"><p class="t-strong">' + esc(t('item.' + u.id)) + '</p><p class="t-caption muted">' + esc(weekdayName(u.date)) + ' · ' + esc(t('kind.' + u.kind)) + '</p></div><div class="end t-amount">' + A(u.amount) + '</div></div>';
      }).join('') + '</div></section>';
    return h;
  }

  function renderBalanceSheet() {
    var td = todayData(), w = D.wallets, m = D.month;
    var spendable = state.stress ? td.spendableCash : w.spendable;
    var free = state.stress ? td.freeNow : w.freeNow;
    var h = '<div class="top"><h2 class="t-heading" id="sheet-h">' + esc(t('balance.title')) + '</h2><button class="icon-btn" data-act="close" aria-label="' + esc(t('close')) + '">' + icon('close') + '</button></div>';
    h += '<div class="rowlist">' +
      '<div class="row"><span class="grow t-body">' + esc(t('balance.spendable')) + '</span><span class="end t-amount">' + A(spendable) + '</span></div>' +
      (state.stress ? '' : '<div class="row"><span class="grow t-body">− ' + esc(t('balance.bills')) + '</span><span class="end t-amount">' + A(w.reserved.commitments) + '</span></div>' +
      '<div class="row"><span class="grow t-body">− ' + esc(t('balance.savings')) + '</span><span class="end t-amount">' + A(w.reserved.savings) + '</span></div>') +
      '<div class="row"><span class="grow t-strong">= ' + esc(t('balance.free')) + '</span><span class="end t-amount">' + A(free) + '</span></div></div>';
    h += '<p class="t-caption muted" style="margin:8px 4px 0">' + esc(t('balance.freeNote')) + '</p>';
    if (!state.stress) {
      h += '<h3 class="t-strong" style="margin:18px 0 8px">' + esc(t('balance.month')) + ' · ' + esc(range(D.today.cycle.start, D.today.cycle.lastDay)) + '</h3><div class="rowlist">' +
        [['balance.income', m.income], ['balance.fixed', m.rows[0].done], ['balance.spent', m.rows[2].done], ['balance.saved', m.rows[1].done]].map(function (r) {
          return '<div class="row"><span class="grow t-body">' + esc(t(r[0])) + '</span><span class="end t-amount">' + A(r[1]) + '</span></div>';
        }).join('') + '</div>';
    }
    h += '<div class="toggle-row"><button class="btn secondary t-label" data-act="go" data-arg="month">' + esc(t('balance.toMonth')) + '</button><button class="btn secondary t-label" data-act="go" data-arg="wallets">' + esc(t('balance.toWallets')) + '</button></div>';
    return h;
  }

  // ---------------------------------------------------------------- Takvim
  function markerHtml(kind) {
    var k = kind === 'subscription' ? 'bill' : kind;
    return ['bill', 'savings', 'payday', 'receivable'].indexOf(k) >= 0 ? '<i class="mk ' + k + '"></i>' : '';
  }
  function renderCalendar() {
    var C = D.calendar;
    var h = topBar(t('cal.title'), { back: 'today' });
    h += '<div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><p class="t-caption muted">' + esc(t('cal.cycleEnd', { date: dayShort(C.cycleEnd.date) })) + '</p><p class="t-amount">' + A(C.cycleEnd.cash) + '</p></div><div><p class="t-caption muted">' + esc(t('cal.bills')) + '</p><p class="t-amount">' + A(C.billsRemaining) + '</p></div></div>';
    h += '<h2 class="t-heading" style="margin:16px 0 8px">' + esc(t('cal.month')) + '</h2>';
    var grid = list('days.short').map(function (d) { return '<span class="dow t-caption" aria-hidden="true">' + esc(d) + '</span>'; }).join('');
    var lead = wd(C.days[0].date);
    for (var i = 0; i < lead; i++) grid += '<span class="cell empty" aria-hidden="true"></span>';
    C.days.forEach(function (d) {
      var level = d.cash === null ? 0 : Math.max(0, Math.min(1, d.cash / C.scaleMax));
      var marks = d.markers.map(markerHtml).join('');
      var cls = ['cell', d.phase, d.nextCycle ? 'next' : '', d.date === D.meta.today ? 'today' : '', d.cash !== null && d.cash < 0 ? 'neg-day' : ''].join(' ');
      var markNames = d.planned.map(function (p) { return t('kind.' + p.kind) + ' ' + t('item.' + p.id); });
      var label = dayLong(d.date) + ', ' + weekdayName(d.date) + '. ' + (d.cashText ? t('cal.cashEnd') + ' ' + d.cashText : t('cal.phase.past')) + (markNames.length ? '. ' + markNames.join(', ') : '');
      grid += '<button class="' + cls + '" data-act="day" data-arg="' + d.date + '" aria-pressed="' + (state.calSel === d.date) + '" aria-label="' + esc(label) + '">' +
        (level > 0 ? '<span class="water tide-in" style="height:' + (level * 100).toFixed(1) + '%"></span>' : '') +
        '<span class="d t-label num">' + parts(d.date).d + '</span><span class="marks">' + marks + '</span></button>';
    });
    h += '<div class="cal-grid">' + grid + '</div>';
    h += '<div class="legend-row t-caption"><span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill="var(--calendar-water-cycle)"/></svg>' + esc(t('cal.legend.water')) + '</span>' +
      '<span><i class="mk bill"></i>' + esc(t('cal.legend.bill')) + '</span><span><i class="mk savings"></i>' + esc(t('cal.legend.savings')) + '</span><span><i class="mk payday"></i>' + esc(t('cal.legend.payday')) + '</span><span><i class="mk receivable"></i>' + esc(t('cal.legend.receivable')) + '</span></div>';
    var sel = C.days.filter(function (d) { return d.date === state.calSel; })[0] || C.days[0];
    var items = sel.planned.map(function (p) {
      return '<div class="row"><span class="marks" style="width:12px;display:flex;justify-content:center">' + markerHtml(p.kind) + '</span><div class="grow"><p class="t-strong">' + esc(t('item.' + p.id)) + '</p><p class="t-caption muted">' + esc(t('kind.' + p.kind)) + (p.certain ? '' : ' · ' + esc(t('cal.uncertain'))) + '</p></div><span class="end t-amount ' + (p.direction === 'in' ? 'success' : '') + '">' + A(p.amount) + '</span></div>';
    }).concat(sel.actual.map(function (a) {
      return '<div class="row"><span style="width:12px"></span><div class="grow"><p class="t-strong">' + esc(t('cat.' + a.category)) + '</p><p class="t-caption muted">' + esc(t('cal.phase.past')) + '</p></div><span class="end t-amount">' + A(a.amount) + '</span></div>';
    })).join('');
    h += '<section class="card" aria-live="polite"><p class="t-heading">' + esc(dayLong(sel.date)) + ', ' + esc(weekdayName(sel.date)) + '</p><p class="t-caption muted">' + esc(t('cal.phase.' + sel.phase)) + '</p>' +
      (sel.cashText ? '<p class="t-label" style="margin-top:8px">' + esc(t('cal.cashEnd')) + ' <span class="t-amount">' + A(sel.cashText, sel.cash < 0 ? 'danger' : '') + '</span>' + (sel.cash < 0 ? ' · <span class="danger">' + esc(t('cal.negDay')) + '</span>' : '') + '</p>' : '') +
      (items ? '<div style="margin-top:6px">' + items + '</div>' : '<p class="t-body muted" style="margin-top:8px">' + esc(sel.phase === 'past' ? t('cal.pastNote') : t('cal.noPlan', { x: C.estimate.text })) + '</p>') +
      (sel.nextCycle ? '<div class="banner warn t-caption" style="margin-top:8px">' + icon('info') + '<span>' + esc(t('cal.nextCycle')) + '</span></div>' : '') + '</section>';
    return h;
  }

  // ---------------------------------------------------------------- Grup
  function initial(id) { return t('member.' + id).replace(/^⟦/, '').charAt(0); }
  function renderGroup() {
    var G = D.group;
    var h = '<div class="top"><span class="t-label muted">' + esc(t('group.section')) + '</span><div class="avs" aria-hidden="true">' + G.members.map(function (m) { return '<span class="av t-label ' + (m === 'me' ? 'me' : '') + '">' + esc(initial(m)) + '</span>'; }).join('') + '</div></div>';
    h += '<h1 class="t-title">' + esc(t('group.name')) + '</h1><p class="t-label muted" style="margin-bottom:14px">' + esc(t('group.meta')) + '</p>';
    h += '<section class="hero"><p class="t-label muted">' + esc(t('group.owesYou')) + '</p><p class="t-title" style="margin:4px 0">' + A(G.myBalance) + '</p><p class="t-label muted">' + esc(t('group.paidShare', { paid: G.paidByMe.text, share: G.myShare.text })) + '</p></section>';
    h += '<section class="section card"><div class="section-head"><span class="t-label">' + esc(t('group.budget', { spent: G.budget.spent.text, limit: G.budget.limit.text })) + '</span><span class="t-label muted">' + esc(t('group.remaining', { x: G.budget.remaining.text })) + '</span></div><div class="bar" role="img" aria-label="' + esc(t('group.budget', { spent: G.budget.spent.text, limit: G.budget.limit.text })) + '"><i style="width:' + G.budget.percent + '%"></i></div></section>';
    h += '<section class="section"><div class="section-head"><h2 class="t-heading">' + esc(t('group.settle', { n: G.transfers.length })) + '</h2><span class="badge ok t-caption">' + esc(t('group.fewer', { naive: G.naiveTransferCount, n: G.transfers.length })) + '</span></div><div class="rowlist">' +
      G.transfers.map(function (tr) {
        return '<div class="row"><span class="av t-label" aria-hidden="true">' + esc(initial(tr.from)) + '</span><div class="grow"><p class="t-strong">' + esc(t('member.' + tr.from)) + ' → ' + esc(t('member.' + tr.to)) + '</p><p class="t-amount">' + A(tr.amount) + '</p></div><span class="end" style="display:flex;flex-direction:column;align-items:flex-end;gap:2px"><button class="btn secondary t-label" style="min-height:44px;padding:0 12px" aria-disabled="true">' + esc(t('group.remind')) + '</button>' + proto(5) + '</span></div>';
      }).join('') + '</div></section>';
    h += '<section class="section"><div class="section-head"><h2 class="t-heading">' + esc(t('group.expenses')) + '</h2><span class="t-label muted">' + esc(t('group.all', { n: G.expenses.length })) + '</span></div><div class="rowlist">' +
      G.expenses.map(function (e) {
        var who = e.payer === 'me' ? t('group.paidBy.me') : t('group.paidBy.other', { name: t('member.' + e.payer) });
        return '<div class="row"><div class="grow"><p class="t-strong">' + esc(t('exp.' + e.id)) + '</p><p class="t-caption muted">' + esc(who) + ' · ' + esc(t('group.equal', { n: e.memberCount })) + '</p></div><div class="end"><p class="t-amount">' + A(e.total) + '</p>' + (e.myShare ? '<p class="t-caption muted">' + esc(t('group.yourShare', { x: e.myShare.text })) + '</p>' : '') + '</div></div>';
      }).join('') + '</div></section>';
    h += '<p class="t-caption muted section" style="display:flex;gap:6px">' + icon('info') + esc(t('group.privacy')) + '</p>';
    return h;
  }

  // ---------------------------------------------------------------- Hedefler
  function vessel(g) {
    var name = t('goal.' + g.id);
    var lvl = Math.max(0, Math.min(100, g.percent));
    var topY = 14, bot = 120, y = bot - (bot - topY) * lvl / 100;
    return '<div class="vessel"><svg viewBox="0 0 120 132" role="img" aria-label="' + esc(t('goal.vesselAlt', { name: name, p: g.percent, saved: g.saved.text, target: g.target.text })) + '">' +
      '<clipPath id="v-' + g.id + state.dir + '"><path d="M22 12h76l-8 108a8 8 0 01-8 7.5H38a8 8 0 01-8-7.5z"/></clipPath>' +
      '<g clip-path="url(#v-' + g.id + state.dir + ')"><rect class="tide-in" x="0" y="' + y.toFixed(1) + '" width="120" height="' + (132 - y).toFixed(1) + '" fill="var(--chart-goal-water)"/></g>' +
      '<path d="M22 12h76l-8 108a8 8 0 01-8 7.5H38a8 8 0 01-8-7.5z" fill="none" stroke="var(--chart-goal-vessel)" stroke-width="3" stroke-linejoin="round"/></svg>' +
      '<p class="t-strong">' + esc(name) + '</p><p class="t-label num">%' + g.percent + '</p><p class="t-caption muted">' + A(g.saved) + ' / ' + A(g.target) + '</p>' +
      '<p style="margin-top:6px"><span class="badge t-caption ' + ({ on_track: 'ok', complete: 'ok', at_risk: 'warn', off_track: 'bad', unscheduled: 'neutral' }[g.status]) + '">' + esc(t('goal.status.' + g.status)) + '</span></p></div>';
  }
  function renderGoals() {
    var G = D.goals;
    var h = topBar(t('goals.title'), {});
    var pct = Math.round(G.contributedThisCycle.minor * 100 / G.plannedThisCycle.minor);
    h += '<section class="card"><div class="section-head"><span class="t-label">' + esc(t('goals.thisCycle')) + '</span><span class="t-amount">' + A(G.contributedThisCycle) + ' / ' + A(G.plannedThisCycle) + '</span></div><div class="bar lagoon" aria-hidden="true"><i style="width:' + pct + '%"></i></div></section>';
    h += '<section class="section vessels">' + G.items.map(vessel).join('') + '</section>';
    h += '<section class="section rowlist">' + G.items.map(function (g) {
      var line = g.status === 'on_track' ? t('goal.onTime', { deadline: dayYear(g.deadline) }) : t('goal.late', { deadline: dayYear(g.deadline), eta: dayYear(g.projectedCompletion) });
      return '<div class="row"><div class="grow"><p class="t-strong">' + esc(t('goal.' + g.id)) + '</p><p class="t-caption muted">' + esc(line) + '</p></div><div class="end"><p class="t-amount">' + A(g.allocatedMonthly) + '</p><p class="t-caption muted">' + esc(t('goal.monthly')) + '</p></div></div>';
    }).join('') + '</section>';
    var risky = G.items.filter(function (g) { return g.extraMonthlyNeeded; })[0];
    if (risky) {
      h += '<section class="section tip t-body">' + icon('info') + '<div><p>' + esc(t('goal.tip', { extra: risky.extraMonthlyNeeded.text, name: t('goal.' + risky.id), deadline: dayLong(risky.deadline) + ' ' + parts(risky.deadline).y })) + '</p><p class="t-caption" style="margin-top:4px">' + esc(t('goal.tipNote', { req: risky.requiredMonthly.text, days: risky.delayDays })) + '</p>' +
        '<div class="toggle-row"><button class="btn primary t-label" aria-disabled="true">' + esc(t('goal.apply')) + '</button><button class="btn secondary t-label" aria-disabled="true">' + esc(t('goal.changeDate')) + '</button></div><p style="margin-top:6px">' + proto(6) + '</p></div></section>';
    }
    return h;
  }

  // ---------------------------------------------------------------- Hızlı ekleme
  function renderQuickAdd() {
    var Q = D.quickAdd;
    var h = '<div class="top"><h2 class="t-heading" id="sheet-h">' + esc(t('qa.title')) + '</h2><button class="icon-btn" data-act="close" aria-label="' + esc(t('close')) + '">' + icon('close') + '</button></div>';
    h += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><div class="seg" role="radiogroup" aria-label="' + esc(t('qa.title')) + '"><button role="radio" aria-checked="true">' + esc(t('qa.expense')) + '</button><button role="radio" aria-checked="false" disabled>' + esc(t('qa.income')) + '</button><button role="radio" aria-checked="false" disabled>' + esc(t('qa.transfer')) + '</button></div>' + proto(3) + '</div>';
    h += '<p class="t-display amount-big">' + A(Q.amount) + '</p><p class="t-label muted" style="text-align:center">' + esc(t('qa.meta')) + '</p>';
    h += '<div class="chips" role="group" aria-label="' + esc(t('an.categories')) + '">' + ['dining', 'coffee', 'groceries', 'transport', 'shopping', 'other'].map(function (c) {
      return '<button class="t-label" aria-pressed="' + (c === Q.categoryId) + '"' + (c === Q.categoryId ? '' : ' disabled') + '>' + esc(t('cat.' + c)) + '</button>';
    }).join('') + '</div>';
    h += '<section class="card" style="background:var(--bg-canvas)"><p class="t-strong" style="margin-bottom:6px">' + esc(t('qa.ifSaved')) + '</p>' +
      '<div class="row"><span class="grow t-body">' + esc(t('qa.leftToday')) + '</span><span class="end t-amount">' + A(Q.leftToday.before, 'muted') + '<span class="arrow" aria-label="→">→</span>' + A(Q.leftToday.after) + '</span></div>' +
      '<div class="row"><span class="grow t-body">' + esc(t('qa.daily')) + '</span><span class="end t-amount">' + A(Q.dailyFromTomorrow.before, 'muted') + '<span class="arrow" aria-label="→">→</span>' + A(Q.dailyFromTomorrow.after) + '</span></div>' +
      (Q.category.state === 'exceeded' ? '<div class="banner bad t-label" style="margin-top:8px">' + icon('alert') + '<span>' + esc(t('qa.over', { x: Q.category.over.text })) + '</span></div>' : '') + '</section>';
    h += '<div class="keypad" aria-hidden="true">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map(function (k) { return '<button tabindex="-1" disabled>' + k + '</button>'; }).join('') + '</div>';
    h += '<p class="t-caption muted" style="margin-bottom:10px">' + esc(t('qa.fixed')) + '</p>';
    h += '<button class="btn primary block t-strong" data-act="save">' + esc(t('qa.save')) + '</button>';
    return h;
  }

  // ---------------------------------------------------------------- Analiz
  function analysisTabs(active) {
    return '<div class="seg" role="tablist" aria-label="' + esc(t('an.title')) + '" style="margin-bottom:14px"><button role="tab" aria-selected="' + (active === 'month') + '" data-act="go" data-arg="month">' + esc(t('an.month')) + '</button><button role="tab" aria-selected="' + (active === 'categories') + '" data-act="go" data-arg="categories">' + esc(t('an.categories')) + '</button></div>';
  }
  function renderMonth() {
    var M = D.month, td = D.today;
    var h = topBar(t('an.title'), {}) + analysisTabs('month');
    h += '<p class="t-label muted">' + esc(t('an.cycle', { range: range(td.cycle.start, td.cycle.lastDay), day: td.dayOfCycle, len: td.cycle.lengthDays })) + '</p>';
    h += '<section class="card" style="margin-top:10px"><p class="t-label muted">' + esc(t('an.income')) + '</p><p class="t-title">' + A(M.income) + '</p><p class="t-caption muted">' + esc(t('an.expectedIncome', { x: M.expectedIncomeRemaining.text })) + '</p></section>';
    h += '<section class="section rowlist">' + M.rows.map(function (r) {
      return '<div class="row" style="flex-wrap:wrap"><span class="grow t-strong">' + esc(t('an.row.' + r.id)) + '</span><span class="end t-label num">' + esc(t('an.ofPlan', { done: r.done.text, planned: r.planned.text })) + ' · %' + r.percent + '</span><div class="bar ' + (r.id === 'savings' ? 'lagoon' : '') + '" style="flex-basis:100%" aria-hidden="true"><i style="width:' + Math.min(100, r.percent) + '%"></i></div></div>';
    }).join('') + '</section>';
    h += '<p class="t-caption muted" style="margin:8px 4px 0">' + esc(t('an.split', { v: M.split.variable.text, d: M.split.discretionary.text, e: M.split.exempt.text })) + '</p>';
    h += '<section class="section card"><p class="t-label muted">' + esc(t('an.kept')) + '</p><p class="t-title">' + A(M.kept) + '</p><p class="t-caption muted">' + esc(t('an.carried', { x: M.carried.text })) + '</p></section>';
    h += '<section class="section"><h2 class="t-heading" style="margin-bottom:8px">' + esc(t('an.remaining')) + '</h2><div class="rowlist">' +
      [['an.rem.commitments', M.remaining.commitments], ['an.rem.savings', M.remaining.savings], ['an.rem.free', M.remaining.free]].map(function (r) { return '<div class="row"><span class="grow t-body">' + esc(t(r[0])) + '</span><span class="end t-amount">' + A(r[1]) + '</span></div>'; }).join('') + '</div></section>';
    h += '<p class="t-caption muted section" style="display:flex;gap:6px">' + icon('info') + esc(t('an.noHistory')) + '</p>';
    return h;
  }
  function bp(x) { return Math.floor(x / 100) + ',' + ('0' + (x % 100)).slice(-2); }
  function renderCategories() {
    var C = D.categories;
    var h = topBar(t('an.title'), {}) + analysisTabs('categories');
    h += '<section class="card"><p class="t-label muted">' + esc(t('an.judgedTotal')) + '</p><p class="t-title">' + A(C.total) + '</p></section>';
    h += '<section class="section rowlist">' + C.rows.map(function (r) {
      var b = r.budget;
      var badge = b ? '<span class="badge t-caption ' + ({ ok: 'ok', warning: 'warn', exceeded: 'bad' }[b.state]) + '">' + esc(t('an.budget.' + b.state)) + '</span>' : '';
      return '<div class="row" style="flex-wrap:wrap;gap:6px 12px"><span class="grow t-strong">' + esc(t('cat.' + r.id)) + '</span><span class="end"><span class="t-amount">' + A(r.spent) + '</span> <span class="t-caption muted num">' + esc(t('an.share', { x: bp(r.shareBp) })) + '</span></span>' +
        '<div class="bar" style="flex-basis:100%" aria-hidden="true"><i style="width:' + (r.shareBp / 100) + '%"></i></div>' +
        (b ? '<p class="t-caption muted" style="flex-basis:100%;display:flex;gap:8px;align-items:center">' + badge + esc(t('an.budget', { limit: b.limit.text, p: b.percent })) + '</p>' : '') + '</div>';
    }).join('') + '</section>';
    h += '<section class="section"><h2 class="t-strong" style="margin-bottom:8px">' + esc(t('an.fixedList')) + '</h2><div class="rowlist">' + C.fixed.map(function (f) {
      return '<div class="row"><span class="grow t-body">' + esc(t('cat.' + f.id)) + '</span><span class="end t-amount">' + A(f.spent) + '</span></div>';
    }).join('') + '</div></section>';
    return h;
  }

  // ---------------------------------------------------------------- Cüzdanlar
  function renderWallets() {
    var W = D.wallets;
    var h = topBar(t('w.title'), { back: 'today' });
    var ic = { bank: 'wallet', cash: 'cash', savings: 'vault', fx: 'globe' };
    h += '<div class="rowlist">' + W.items.map(function (w) {
      var tag = w.spendable ? '<span class="badge ok t-caption">' + esc(t('w.spendable')) + '</span>' : w.kind === 'savings' ? '<span class="badge neutral t-caption">' + esc(t('w.earmarked')) + '</span>' : '<span class="badge neutral t-caption">' + esc(t('w.foreign')) + ' · ' + w.currency + '</span>';
      var sub = w.kind === 'savings' ? '<p class="t-caption muted">' + esc(t('w.earmarks', { a: W.earmarks[0].amount.text, b: W.earmarks[1].amount.text })) + '</p>' : '';
      return '<div class="row"><span class="av" aria-hidden="true">' + icon(ic[w.kind]) + '</span><div class="grow"><p class="t-strong">' + esc(t('w.' + w.kind)) + '</p><p style="margin-top:2px">' + tag + '</p>' + sub + '</div><span class="end t-amount">' + A(w.balanceText) + '</span></div>';
    }).join('') + '</div>';
    h += '<section class="section card"><p class="t-strong" style="margin-bottom:4px">' + esc(t('w.byCurrency')) + '</p>' + W.totalsByCurrency.map(function (c) {
      return '<div class="row"><span class="grow t-body num">' + c.currency + '</span><span class="end t-amount">' + A(c.total) + '</span></div>';
    }).join('') + '<div class="banner ok t-caption" style="margin-top:6px">' + icon('info') + '<span>' + esc(t('w.noMix')) + '</span></div></section>';
    h += '<section class="section card"><p class="t-label muted">' + esc(t('w.indicative')) + '</p><p class="t-title">' + A(W.indicativeTotal) + '</p><p class="t-caption muted" style="margin-top:4px">' + esc(t('w.rate', { base: W.rate.base, rate: W.rate.rate.replace('.', ','), quote: W.rate.quote, date: dayYear(W.rate.asOf) })) + '</p></section>';
    h += '<div class="section" style="display:flex;gap:8px;align-items:center"><button class="btn secondary t-label" aria-disabled="true">' + icon('plus') + esc(t('w.add')) + '</button>' + proto(3) + '</div>';
    return h;
  }

  // ---------------------------------------------------------------- Borçlar
  function renderDebts() {
    var B = D.debts;
    var h = topBar(t('d.title'), { back: 'today' });
    h += '<div class="seg" role="tablist" aria-label="' + esc(t('d.title')) + '" style="margin-bottom:14px"><button role="tab" aria-selected="' + (state.debtTab === 'lent') + '" data-act="debtTab" data-arg="lent">' + esc(t('d.lent')) + '</button><button role="tab" aria-selected="' + (state.debtTab === 'borrowed') + '" data-act="debtTab" data-arg="borrowed">' + esc(t('d.borrowed')) + '</button></div>';
    h += '<section class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><p class="t-caption muted">' + esc(t('d.totalLent')) + '</p><p class="t-amount">' + A(B.totals.receivable) + '</p><p class="t-caption danger">' + esc(t('d.overdue', { x: B.totals.overdueReceivable.text })) + '</p></div><div><p class="t-caption muted">' + esc(t('d.totalBorrowed')) + '</p><p class="t-amount">' + A(B.totals.payable) + '</p></div></section>';
    var items = B.items.filter(function (d) { return d.direction === state.debtTab; });
    h += '<section class="section rowlist">' + items.map(function (d) {
      var cls = { open: 'neutral', partially_paid: 'warn', settled: 'ok', overdue: 'bad' }[d.status];
      var line = d.installments ? t('d.installments', { n: d.installments, date: dayShort(d.nextDue.dueOn), x: d.nextDue.amount.text }) : d.status === 'overdue' ? t('d.overdueDays', { n: d.overdueDays }) + ' · ' + t('d.paid', { x: d.paid.text }) : t('d.due', { date: dayShort(d.dueOn) });
      return '<div class="row"><div class="grow"><p class="t-strong">' + esc(t('debt.' + d.id)) + '</p><p class="t-caption muted">' + esc(line) + '</p></div><div class="end"><p class="t-amount">' + A(d.outstanding) + '</p><span class="badge t-caption ' + cls + '">' + (d.status === 'overdue' ? icon('clock') : '') + esc(t('d.status.' + d.status)) + '</span></div></div>';
    }).join('') +
      (state.debtTab === 'lent' ? '<div class="row"><div class="grow"><p class="t-strong">' + esc(t('d.fromGroups')) + '</p><button class="link t-caption" data-act="go" data-arg="group">' + esc(t('group.name')) + '</button></div><span class="end t-amount">' + A(B.fromGroups) + '</span></div>' : '') + '</section>';
    h += '<p class="t-caption muted section" style="display:flex;gap:6px">' + icon('info') + esc(t('d.note')) + '</p>';
    return h;
  }

  // ---------------------------------------------------------------- Karşılama
  function renderOnboarding() {
    var O = D.onboarding;
    var cyc = state.obAdjust === 'previous_business_day' ? O.previousBusinessDay : O.plain;
    var h = '<div class="top"><span class="t-label muted">' + esc(t('ob.step', { i: 3, n: 8 })) + '</span><button class="link t-label" data-act="go" data-arg="today">' + esc(t('ob.skip')) + '</button></div>';
    h += '<div class="bar lagoon" aria-hidden="true" style="margin-bottom:18px"><i style="width:37.5%"></i></div>';
    h += '<h1 class="t-title" style="margin-bottom:14px">' + esc(t('ob.q')) + '</h1>';
    var days = '';
    for (var d = 1; d <= 31; d++) days += '<button class="t-label num" aria-pressed="' + (d === O.payday) + '"' + (d === O.payday ? '' : ' aria-disabled="true"') + ' style="min-height:44px">' + d + '</button>';
    h += '<div class="chips ob-days" role="group" aria-label="' + esc(t('ob.q')) + '">' + days.replace(/<button class="t-label num"/g, '<button class="t-label num" style="padding:0"') + '</div>';
    h += '<p class="t-caption muted">' + esc(t('ob.daysNote')) + '</p>';
    h += '<h2 class="t-heading" style="margin:20px 0 8px">' + esc(t('ob.weekend')) + '</h2><div class="rowlist" role="radiogroup" aria-label="' + esc(t('ob.weekend')) + '">' +
      [['previous_business_day', 'ob.prev'], ['none', 'ob.same']].map(function (o) {
        var on = state.obAdjust === o[0];
        return '<button class="row" role="radio" aria-checked="' + on + '" data-act="obAdjust" data-arg="' + o[0] + '" style="width:100%;border:0;background:none;text-align:start;cursor:pointer;color:inherit"><span aria-hidden="true" style="width:20px;height:20px;border-radius:50%;border:2px solid ' + (on ? 'var(--bg-selected)' : 'var(--border-control)') + ';display:grid;place-items:center">' + (on ? '<span style="width:10px;height:10px;border-radius:50%;background:var(--bg-selected)"></span>' : '') + '</span><span class="grow t-body">' + esc(t(o[1])) + '</span></button>';
      }).join('') + '</div>';
    h += '<p class="t-caption muted" style="margin:6px 4px 0">' + esc(t('ob.sunday', { day: weekdayName('2026-11-22').toLowerCase() })) + '</p>';
    h += '<section class="section hero" aria-live="polite"><p class="t-label muted">' + esc(t('ob.result')) + '</p><p class="t-heading">' + esc(t('ob.range', { range: range(cyc.start, addDaysIso(cyc.end, -1)), n: cyc.lengthDays })) + '</p></section>';
    h += '<div class="section"><button class="btn primary block t-strong" data-act="go" data-arg="today">' + esc(t('ob.continue')) + '</button></div>';
    return h;
  }

  // ---------------------------------------------------------------- Ayarlar
  function mini(theme) {
    return '<span data-theme="' + theme + '" class="mini" style="background:var(--bg-canvas)"><i style="background:var(--bg-hero);height:14px"></i><i style="background:var(--text-secondary);width:60%"></i><i style="background:var(--bg-accent);width:35%"></i></span>';
  }
  function renderSettings() {
    var h = topBar(t('s.title'), { back: 'today' });
    h += '<h2 class="t-heading" style="margin-bottom:8px" id="appearance-h">' + esc(t('s.appearance')) + '</h2>';
    h += '<div class="radio-cards" role="radiogroup" aria-labelledby="appearance-h">' + ['system', 'light', 'dark'].map(function (v) {
      var preview = v === 'system' ? '<span style="display:grid;grid-template-columns:1fr 1fr;gap:3px">' + mini('light') + mini('dark') + '</span>' : mini(v);
      return '<button role="radio" aria-checked="' + (state.appearance === v) + '" data-act="theme" data-arg="' + v + '">' + preview + '<span class="t-label">' + esc(t('s.' + v)) + '</span></button>';
    }).join('') + '</div>';
    h += '<p class="t-caption muted" style="margin:8px 4px 0">' + esc(t('s.appearanceNote')) + '</p>';
    h += '<h2 class="t-heading" style="margin:22px 0 8px">' + esc(t('s.lang')) + '</h2><div class="rowlist">' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.language')) + '</span><span class="end t-label">' + esc(t('s.tr')) + ' ' + icon('check') + '</span></div>' +
      '<div class="row" style="flex-wrap:wrap"><span class="grow t-caption muted" lang="und">English · 中文（简体） · हिन्दी · Español · العربية</span>' + proto('V2') + '</div>' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.region')) + '</span><span class="end t-label">' + esc(t('s.turkey')) + '</span></div>' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.tz')) + '</span><span class="end t-label">Europe/Istanbul</span></div>' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.currency')) + '</span><span class="end t-label">' + esc(t('s.try')) + ' ' + proto(3) + '</span></div></div>';
    h += '<p class="t-caption muted" style="margin:8px 4px 0">' + esc(t('s.langNote')) + '</p>';
    h += '<h2 class="t-heading" style="margin:22px 0 8px">' + esc(t('s.a11y')) + '</h2><div class="rowlist">' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.motion')) + '</span><span class="end t-label muted">' + esc(t('s.followsSystem')) + '</span></div>' +
      '<div class="row"><span class="grow t-body">' + esc(t('s.textSize')) + '</span><span class="end t-label muted">' + esc(t('s.followsSystem')) + '</span></div></div>';
    return h;
  }

  var RENDER = { today: renderToday, calendar: renderCalendar, group: renderGroup, goals: renderGoals, month: renderMonth, categories: renderCategories, wallets: renderWallets, debts: renderDebts, onboarding: renderOnboarding, settings: renderSettings };

  // ---------------------------------------------------------------- çerçeve
  function tabbar(active) {
    var tabs = [['today', 'today', 'today'], ['analysis', 'chart', 'month'], ['add', 'plus', 'quickadd'], ['groups', 'group', 'group'], ['goals', 'goal', 'goals']];
    return '<nav class="tabbar" aria-label="' + esc(t('nav.tabs')) + '"><div role="tablist" style="display:contents">' + tabs.map(function (x) {
      if (x[0] === 'add') return '<button class="fab" role="tab" aria-selected="' + (active === 'add') + '" aria-label="' + esc(t('tab.add')) + '" data-act="go" data-arg="quickadd"><span>' + icon('plus') + '</span></button>';
      return '<button role="tab" aria-selected="' + (active === x[0]) + '" data-act="go" data-arg="' + x[2] + '">' + icon(x[1]) + '<span class="lbl">' + esc(t('tab.' + x[0])) + '</span></button>';
    }).join('') + '</div></nav>';
  }
  function frame(screenId, theme, caption) {
    var def = screenDef(screenId);
    var base = def.base || def.id;
    var content = RENDER[base]();
    var noTabs = def.tab === null;
    var sheet = '';
    if (def.sheet) sheet = '<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-h"><div class="grabber" aria-hidden="true"></div>' + (def.sheet === 'balance' ? renderBalanceSheet() : renderQuickAdd()) + '</div>';
    var cls = 'phone' + (state.narrow ? ' narrow' : '') + (state.reduceMotion ? ' reduce-motion' : '');
    var html = '<div class="' + cls + '" data-theme="' + theme + '" dir="' + state.dir + '" lang="tr" style="--ts:' + state.ts + '" data-screen="' + screenId + '">' +
      '<div class="statusbar" aria-hidden="true"><span>9:41</span><span class="icons"><i></i></span></div>' +
      '<main class="screen' + (noTabs ? ' no-tabs' : '') + '"' + (def.sheet ? ' aria-hidden="true" inert' : '') + '>' + content + '</main>' +
      (noTabs ? '' : tabbar(def.tab)) + sheet +
      (state.toast ? '<div class="toast" role="status">' + esc(state.toast) + '</div>' : '') +
      '<div class="home-ind" aria-hidden="true"></div></div>';
    return '<div class="frame-wrap">' + html + (caption ? '<div class="cap">' + esc(caption) + '</div>' : '') + '</div>';
  }

  // ---------------------------------------------------------------- tel çerçeve envanteri
  var INVENTORY = [
    [1, 'Splash', 'E', 2, null, ['logo']], [2, 'Karşılama', 'E', 2, null, ['h', 'text', 'btn', 'btn']], [3, 'Onboarding adımları', 'Y', 2, 'onboarding', []],
    [4, 'Giriş', 'E', 2, null, ['field', 'field', 'btn', 'btn']], [5, 'Kayıt', 'E', 2, null, ['field', 'field', 'field', 'btn']], [6, 'Şifre sıfırlama', 'S', 2, null, ['field', 'btn']],
    [7, 'Kilit ekranı', 'M', 2, null, ['logo', 'btn']], [8, 'Bugün (ana ekran)', 'E', '3–4', 'today', []], [9, 'Hızlı Ekle', 'S', 3, 'quickadd', []],
    [10, 'Gelir ekle', 'S', 3, null, ['h', 'field', 'chips', 'btn']], [11, 'Transfer', 'S', 3, null, ['field', 'field', 'field', 'btn']], [12, 'İşlem geçmişi', 'Y', 3, null, ['field', 'chips', 'row', 'row', 'row']],
    [13, 'İşlem ayrıntısı', 'S', 3, null, ['h', 'row', 'row', 'btn']], [14, 'Kategoriler', 'Y', 3, null, ['row', 'row', 'row', 'btn']], [15, 'Cüzdanlar', 'Y', 3, 'wallets', []],
    [16, 'Kredi kartları', 'Y', 3, null, ['h', 'bar', 'row', 'row']], [17, 'Harcama planı', 'Y', 4, null, ['h', 'bar', 'bar', 'row', 'row']], [18, 'Finansal takvim', 'Y', 6, 'calendar', []],
    [19, 'Analiz', 'E', 3, 'month', []], [20, 'Borçlar ve alacaklar', 'Y', 5, 'debts', []], [21, 'Borç ayrıntısı', 'Y', 5, null, ['h', 'row', 'row', 'btn']],
    [22, 'Grup listesi', 'E', 5, null, ['row', 'row', 'row', 'btn']], [23, 'Grup ayrıntısı', 'Y', 5, 'group', []], [24, 'Grup oluştur', 'S', 5, null, ['field', 'chips', 'field', 'btn']],
    [25, 'Grup daveti', 'M', 5, null, ['h', 'field', 'btn', 'btn']], [26, 'Grup gideri oluştur', 'S', 5, null, ['h', 'field', 'chips', 'row', 'btn']], [27, 'Hesaplaşma', 'Y', 5, 'group', []],
    [28, 'Hedefler', 'E', 6, 'goals', []], [29, 'Hedef oluştur', 'S', 6, null, ['field', 'field', 'field', 'btn']], [30, 'Hedef ayrıntısı', 'Y', 6, null, ['h', 'bar', 'row', 'row']],
    [31, 'Senaryo simülasyonu', 'S', 6, null, ['h', 'field', 'row', 'row', 'btn']], [32, 'Bildirimler', 'Y', 6, null, ['row', 'row', 'row']], [33, 'Profil', 'Y', 2, null, ['h', 'row', 'row', 'row']],
    [34, 'Ayarlar', 'Y', 2, 'settings', []], [35, 'Güvenlik', 'Y', 2, null, ['row', 'row', 'row']], [36, 'Gizlilik', 'Y', 7, null, ['text', 'row', 'row']],
    [37, 'Veri dışa aktarma', 'S', 7, null, ['text', 'btn', 'btn']], [38, 'Hesap silme', 'M', 7, null, ['h', 'text', 'btn']]
  ];
  function renderWire() {
    var shape = { h: 'box h', text: 'box', btn: 'box s', field: 'box', chips: 'box s', row: 'box', bar: 'box', logo: 'box h' };
    return '<div class="wire-grid">' + INVENTORY.map(function (r) {
      var hi = r[4];
      var body = hi ? '<p class="t-caption"><span class="badge ok">Yüksek doğruluk</span></p><button class="link t-caption" data-act="open" data-arg="' + hi + '">Önizlemede aç</button>' :
        r[5].map(function (b) { return '<div class="' + shape[b] + '"></div>'; }).join('') + '<p class="t-caption muted">Tel çerçeve</p>';
      return '<div class="wire"><b>' + r[0] + '. ' + esc(r[1]) + '</b><small>Tür ' + r[2] + ' · Faz ' + r[3] + '</small>' + body + '</div>';
    }).join('') + '</div>';
  }

  // ---------------------------------------------------------------- araç çubuğu
  function seg(label, act, options, current) {
    return '<div class="grp"><span>' + esc(label) + '</span><div class="seg" role="group" aria-label="' + esc(label) + '">' + options.map(function (o) {
      return '<button aria-pressed="' + (String(current) === String(o[0])) + '" data-act="' + act + '" data-arg="' + o[0] + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div></div>';
  }
  function chrome() {
    var opts = SCREENS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.screen ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('');
    return '<header class="chrome"><h1>' + esc(T['chrome.title']) + '<small>' + esc(T['chrome.sub']) + '</small></h1>' +
      seg(T['chrome.theme'], 'theme', [['system', T['s.system']], ['light', T['s.light']], ['dark', T['s.dark']]], state.appearance) +
      seg(T['chrome.view'], 'view', [['single', T['chrome.single']], ['gallery', T['chrome.gallery']], ['wire', T['chrome.wire']]], state.view) +
      '<div class="grp"><label for="screen-sel">' + esc(T['chrome.screen']) + '</label><select id="screen-sel" data-act="screen">' + opts + '</select></div>' +
      seg(T['chrome.lang'], 'lang', [['tr', T['s.tr']], ['pseudo', T['chrome.pseudo']]], state.lang) +
      seg(T['chrome.dir'], 'dir', [['ltr', 'LTR'], ['rtl', 'RTL']], state.dir) +
      seg(T['chrome.ts'], 'ts', [[1, '%100'], [1.3, '%130'], [2, '%200']], state.ts) +
      seg(T['chrome.width'], 'width', [['390', '390'], ['320', '320']], state.narrow ? '320' : '390') +
      seg(T['chrome.stress'], 'stress', [['0', T['chrome.off']], ['1', T['chrome.on']]], state.stress ? '1' : '0') +
      seg(T['chrome.motion'], 'motion', [['system', T['s.system']], ['reduce', T['chrome.reduce']]], state.reduceMotion ? 'reduce' : 'system') +
      '<div class="grp"><span>&nbsp;</span><button class="btn secondary" style="min-height:36px" data-act="audit">' + esc(T['chrome.audit']) + '</button></div>' +
      '<p class="note">' + esc(T['chrome.note']) + '</p></header>' + (state.audit ? auditHtml(state.audit) : '');
  }

  // ---------------------------------------------------------------- erişilebilirlik denetimi
  function parseColor(c) {
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function lum(c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function over(top, bottom) { var a = top.a; return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), a: 1 }; }
  function effectiveBg(el) {
    var layers = [];
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var c = parseColor(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    var bg = { r: 255, g: 255, b: 255, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return bg;
  }
  function runAudit() {
    var out = { frames: 0, texts: 0, contrast: [], targets: [], unnamed: [] };
    document.querySelectorAll('.phone').forEach(function (ph) {
      out.frames++;
      var where = ph.getAttribute('data-screen') + ' · ' + ph.getAttribute('data-theme');
      var walker = document.createTreeWalker(ph, NodeFilter.SHOW_TEXT);
      var seen = new Set();
      while (walker.nextNode()) {
        var node = walker.currentNode, el = node.parentElement;
        if (!node.nodeValue.trim() || !el || seen.has(el) || el.closest('svg, [aria-hidden="true"], .statusbar, details:not([open]) table')) continue;
        seen.add(el);
        var cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || el.getClientRects().length === 0) continue;
        out.texts++;
        var fg = parseColor(cs.color), bg = effectiveBg(el);
        if (!fg) continue;
        var size = parseFloat(cs.fontSize), weight = Number(cs.fontWeight) || 400;
        var disabled = !!el.closest('[disabled], [aria-disabled="true"]');
        var need = disabled ? 3 : (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5;
        var r = ratio(over(fg, bg), bg);
        if (r + 1e-6 < need) out.contrast.push(where + ': "' + node.nodeValue.trim().slice(0, 32) + '" ' + r.toFixed(2) + ' < ' + need);
      }
      ph.querySelectorAll('button, a, select, [role="button"], summary').forEach(function (b) {
        if (b.closest('[aria-hidden="true"], [inert]') || b.disabled && b.closest('.keypad')) return;
        var rect = b.getBoundingClientRect();
        if (!rect.width) return;
        if (rect.width < 44 - 0.5 || rect.height < 44 - 0.5) out.targets.push(where + ': ' + (b.getAttribute('aria-label') || b.textContent.trim().slice(0, 24)) + ' ' + Math.round(rect.width) + '×' + Math.round(rect.height));
        if (!(b.getAttribute('aria-label') || b.textContent.trim())) out.unnamed.push(where + ': ' + b.outerHTML.slice(0, 60));
      });
      ph.querySelectorAll('svg[role="img"]').forEach(function (s) { if (!s.getAttribute('aria-label')) out.unnamed.push(where + ': svg role=img etiketsiz'); });
    });
    return out;
  }
  function auditHtml(a) {
    function lst(x) { return x.length ? '<ul>' + x.slice(0, 40).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + (x.length > 40 ? '<li>… +' + (x.length - 40) + '</li>' : '') + '</ul>' : ' yok.'; }
    return '<section class="audit" aria-live="polite"><h2>Denetim · ' + a.frames + ' çerçeve, ' + a.texts + ' metin öğesi</h2>' +
      '<p><b>Kontrast hatası (' + a.contrast.length + '):</b>' + lst(a.contrast) + '</p>' +
      '<p><b>44pt altı dokunma hedefi (' + a.targets.length + '):</b>' + lst(a.targets) + '</p>' +
      '<p><b>Adsız denetim (' + a.unnamed.length + '):</b>' + lst(a.unnamed) + '</p></section>';
  }
  window.tempoAudit = runAudit;

  // ---------------------------------------------------------------- çizim ve olaylar
  function fit() {
    document.querySelectorAll('[data-fit]').forEach(function (el) {
      el.classList.remove('t-title'); el.classList.add('t-display');
      if (el.scrollWidth > el.clientWidth + 1) { el.classList.remove('t-display'); el.classList.add('t-title'); }
    });
  }
  function syncUrl() {
    var p = new URLSearchParams();
    if (state.screen !== 'today') p.set('screen', state.screen);
    if (state.appearance !== 'system') p.set('theme', state.appearance);
    if (state.view !== 'single') p.set('view', state.view);
    if (state.lang !== 'tr') p.set('lang', state.lang);
    if (state.dir !== 'ltr') p.set('dir', state.dir);
    if (state.ts !== 1) p.set('ts', state.ts);
    if (state.narrow) p.set('w', '320');
    if (state.stress) p.set('stress', '1');
    if (state.bare) p.set('bare', '1');
    if (state.shot) p.set('shot', '1');
    if (state.reduceMotion) p.set('motion', 'reduce');
    var s = p.toString();
    history.replaceState(null, '', s ? '?' + s : location.pathname);
  }
  function render() {
    var active = document.activeElement;
    var key = active && active.getAttribute && active.getAttribute('data-act') ? active.getAttribute('data-act') + '|' + (active.getAttribute('data-arg') || '') : null;
    document.documentElement.setAttribute('data-theme', state.appearance);
    document.body.classList.toggle('bare', state.bare);
    var stage;
    if (state.bare) stage = frame(state.screen, state.appearance, null);
    else if (state.shot) stage = frame(state.screen, state.appearance, null);
    else if (state.view === 'gallery') stage = '<div class="stage">' + SCREENS.map(function (s) { return frame(s.id, 'light', s.label + ' · ' + T.light) + frame(s.id, 'dark', s.label + ' · ' + T.dark); }).join('') + '</div>';
    else if (state.view === 'wire') stage = '<div class="stage" style="padding-bottom:12px"><p class="t-body muted" style="max-width:760px">Düşük doğruluk envanteri (docs/SCREEN_INVENTORY.md, 38 ekran). Yüksek doğruluklu olanlar bu önizlemede açılır; diğerleri tel çerçevedir.</p></div>' + renderWire();
    else stage = '<div class="stage">' + frame(state.screen, state.appearance, screenDef(state.screen).label) + '</div>';
    document.body.classList.toggle('shot', state.shot);
    app.innerHTML = (state.bare || state.shot ? '' : chrome()) + stage;
    fit();
    syncUrl();
    if (key) {
      var again = app.querySelector('[data-act="' + key.split('|')[0] + '"][data-arg="' + key.split('|')[1] + '"]');
      if (again) again.focus();
    }
    var dialog = app.querySelector('.sheet');
    if (dialog && !app.contains(active)) { var first = dialog.querySelector('button'); if (first) first.focus(); }
  }
  function go(id) {
    state.screen = id;
    state.toast = null;
    if (state.view !== 'single') state.view = 'single';
    render();
    var sc = app.querySelector('.screen'); if (sc) sc.scrollTop = 0;
  }
  app.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    var act = el.getAttribute('data-act'), arg = el.getAttribute('data-arg');
    if (act === 'select') return;
    switch (act) {
      case 'go': case 'open': go(arg); return;
      case 'close': go(screenDef(state.screen).base || 'today'); return;
      case 'save': state.screen = 'today'; state.toast = t('qa.saved'); render(); return;
      case 'day': state.calSel = arg; render(); return;
      case 'debtTab': state.debtTab = arg; render(); return;
      case 'obAdjust': state.obAdjust = arg; render(); return;
      case 'theme': state.appearance = arg; try { localStorage.setItem('tempo.appearance', arg); } catch (e) { /* özel mod */ } render(); return;
      case 'view': state.view = arg; render(); return;
      case 'lang': state.lang = arg; render(); return;
      case 'dir': state.dir = arg; render(); return;
      case 'ts': state.ts = Number(arg); render(); return;
      case 'width': state.narrow = arg === '320'; render(); return;
      case 'stress': state.stress = arg === '1'; render(); return;
      case 'motion': state.reduceMotion = arg === 'reduce'; render(); return;
      case 'audit': state.audit = runAudit(); render(); return;
    }
  });
  app.addEventListener('change', function (ev) {
    if (ev.target.matches('select[data-act="screen"]')) go(ev.target.value);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && screenDef(state.screen).sheet) go(screenDef(state.screen).base);
  });
  // Sistem teması değişince yalnızca "system" modunda yeniden çiz (CSS zaten uyar; denetim sonuçları için).
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (state.appearance === 'system') render(); });
  render();
})();
