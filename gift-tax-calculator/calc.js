/* 2026 증여세 면제한도 & 혼인·출산 증여재산 공제 계산기 — 계산 로직
   근거(1차 출처, 확인일 2026-12-21):
     - 상속세 및 증여세법 [시행 2026. 1. 1.] [법률 제21219호, 2025. 12. 23., 일부개정]
       · 제26조(상속세 세율): 1억원 이하 10% / 1억원 초과 5억원 이하 20%(누진공제 1천만원) /
         5억원 초과 10억원 이하 30%(6천만원) / 10억원 초과 30억원 이하 40%(1억6천만원) /
         30억원 초과 50%(4억6천만원) → 제56조가 증여세에 이 세율을 적용
       · 제47조(증여세 과세가액) ① 증여재산가액 합계 − 수증자가 인수한 채무
         ② 증여일 전 10년 이내에 동일인(증여자가 직계존속인 경우 그 직계존속의 배우자를 포함)으로부터
            받은 증여재산가액을 합친 금액이 1천만원 이상이면 그 가액을 가산
         ③ 배우자 간 또는 직계존비속 간 부담부증여는 채무 인수를 하지 않은 것으로 추정
       · 제53조(증여재산 공제): 1. 배우자 6억원  2. 직계존속(수증자의 직계존속과 혼인 중인 배우자 포함)
         5천만원(미성년자 2천만원)  3. 직계비속 5천만원  4. 그 외 4촌 이내 혈족·3촌 이내 인척 1천만원
         (2025. 3. 14. 법률 제20777호로 '6촌 이내 혈족·4촌 이내 인척'에서 축소)
         · 그 증여를 받기 전 10년 이내에 공제받은 금액(제53조의2 공제액은 제외)과 합산해 한도 적용
       · 제53조의2(혼인·출산 증여재산 공제, 2023. 12. 31. 신설, 2024. 1. 1. 이후 증여분부터 적용)
         ① 혼인일(혼인관계증명서상 신고일) 전후 2년 이내 증여: 제2항 및 제53조제2호 공제와 별개로 1억원 공제
         ② 자녀의 출생일 또는 입양일부터 2년 이내 증여: 제1항 및 제53조제2호 공제와 별개로 1억원 공제
         ③ ①·②를 합한 금액(생애 통합) 1억원 초과분은 공제하지 않음
       · 제55조(증여세의 과세표준 및 과세최저한): 과세표준 = 제47조 제1항 과세가액 − 제53조·제53조의2·제54조 공제.
         과세표준이 50만원 미만이면 증여세를 부과하지 않음(②)
       · 제56조(증여세 세율): 제55조 과세표준에 제26조 세율을 적용한 증여세산출세액
       · 제57조(직계비속에 대한 증여의 할증과세): 수증자가 증여자의 자녀가 아닌 직계비속이면
         증여세산출세액의 30% 가산. 수증자가 그런 직계비속이면서 미성년자이고 증여재산가액이
         20억원을 초과하면 40%. 다만 증여자의 최근친인 직계비속이 사망해 그 사망자의 최근친인
         직계비속이 증여받은 경우(대습)에는 가산하지 않음
       · 제58조(납부세액공제): 제47조 제2항으로 가산한 증여재산에 대하여 납부하였거나 납부할
         증여세액(증여 당시 해당 재산에 대한 증여세산출세액)을 증여세산출세액에서 공제.
         한도 = 증여세산출세액 × (가산한 증여재산의 과세표준 ÷ 합산 과세표준)
       · 제68조(증여세 과세표준의 신고): 증여받은 날이 속하는 달의 말일부터 3개월 이내
       · 제69조(신고세액 공제) ②: 기한 내 신고 시 (증여세산출세액 + 제57조 가산액 − 다른 법률·법에 따라
         산출세액에서 공제·감면되는 금액)의 3%
     - 상속세 및 증여세법 시행령 제46조의3(직계비속에 대한 증여의 할증과세액 계산)
       : 할증과세액 = 산출세액 × (수증자의 부모를 제외한 직계존속에게서 받은 재산가액 ÷ 총증여재산가액)
         × 30%(또는 40%) − 종전에 납부한 할증과세액. 20억원 기준에는 제47조 제2항 가산 증여재산 포함
     - 국세청 상속·증여 세금상식 Ⅱ(2024.6.)·국세청 상담사례(혼인·출산 증여재산공제, 신고세액공제,
       직계비속 할증과세), 기획재정부 '2024년 새해 이렇게 달라집니다'(2024.1.1.)
*/
(function () {
  'use strict';

  /* ── 2026년 기준 상수 ─────────────────────────────────────────── */
  var DEDUCT_SPOUSE = 600000000;        // 제53조 제1호: 배우자 6억원
  var DEDUCT_ELDER = 50000000;          // 제53조 제2호: 직계존속 → 성년 5천만원
  var DEDUCT_ELDER_MINOR = 20000000;    // 제53조 제2호 단서: 직계존속 → 미성년 2천만원
  var DEDUCT_DESCENDANT = 50000000;     // 제53조 제3호: 직계비속 5천만원
  var DEDUCT_KIN = 10000000;            // 제53조 제4호: 4촌 이내 혈족·3촌 이내 인척 1천만원
  var MARRIAGE_LIMIT = 100000000;       // 제53조의2: 혼인·출산 증여재산 공제 생애 통합 1억원
  var AGG_MIN_PRIOR = 10000000;         // 제47조 제2항: 10년 내 동일인 증여재산가액 합계 1천만원 이상이면 가산
  var TAX_MIN_BASE = 500000;            // 제55조 제2항: 과세표준 50만원 미만은 부과하지 않음
  var SURCHARGE_STD = 0.30;             // 제57조: 세대생략 할증 30%
  var SURCHARGE_MINOR_HIGH = 0.40;      // 제57조: 미성년 세대생략 + 증여재산가액 20억원 초과 → 40%
  var SURCHARGE_MINOR_THRESHOLD = 2000000000; // 20억원
  var FILING_CREDIT_RATE = 0.03;        // 제69조 제2항: 기한 내 신고세액공제 3%
  var SCHEDULE_MONTHS = 3;              // 제68조: 증여받은 날이 속하는 달의 말일부터 3개월
  var BRACKETS = [
    { upTo: 100000000, rate: 0.10, cut: 0, label: '1억원 이하' },
    { upTo: 500000000, rate: 0.20, cut: 10000000, label: '1억원 초과 5억원 이하' },
    { upTo: 1000000000, rate: 0.30, cut: 60000000, label: '5억원 초과 10억원 이하' },
    { upTo: 3000000000, rate: 0.40, cut: 160000000, label: '10억원 초과 30억원 이하' },
    { upTo: Infinity, rate: 0.50, cut: 460000000, label: '30억원 초과' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }
  function clamp(n, lo, hi) { n = Number(n); if (isNaN(n)) n = lo; return Math.min(hi, Math.max(lo, n)); }
  function comma(v) {
    var s = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
    var neg = s.charAt(0) === '-';
    s = s.replace(/-/g, '');
    var parts = s.split('.');
    var head = parts[0].replace(/^0+(?=\d)/, '');
    if (head === '') head = '0';
    var out = head.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (parts.length > 1) out += '.' + parts[1].slice(0, 2);
    return (neg ? '-' : '') + out;
  }
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function won(n) { return comma(Math.round(n || 0)) + '원'; }
  function el(id) { return document.getElementById(id); }
  function pct(r) { return (Math.round((r || 0) * 10000) / 100).toFixed(2) + '%'; }

  /* ── 관계별 증여재산 공제 한도 (제53조) ───────────────────────── */
  function getRelLimit(rel, minor) {
    if (rel === 'spouse') return DEDUCT_SPOUSE;
    if (rel === 'elder') return minor ? DEDUCT_ELDER_MINOR : DEDUCT_ELDER;
    if (rel === 'descendant') return DEDUCT_DESCENDANT;
    return DEDUCT_KIN;
  }
  function getRelLabel(rel) {
    if (rel === 'spouse') return '배우자';
    if (rel === 'elder') return '직계존속';
    if (rel === 'descendant') return '직계비속';
    return '기타친족(4촌 이내 혈족·3촌 이내 인척)';
  }
  function getBracket(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  /* ── 증여세 계산 (제47조·제53조·제53조의2·제55조·제56조·제57조·제58조·제69조) ── */
  function computeGift(i) {
    var rel = (i.rel === 'spouse' || i.rel === 'descendant' || i.rel === 'kin') ? i.rel : 'elder';
    var minor = !!i.minor;
    var gift = Math.max(0, Number(i.gift) || 0);
    var debtRaw = Math.max(0, Number(i.debt) || 0);
    var debtApplied = Math.min(debtRaw, gift);           // 제47조 ①: 증여재산에 담보된 채무 중 수증자가 인수한 금액
    var thisGiftBase = gift - debtApplied;

    var priorGift = Math.max(0, Number(i.priorGift) || 0);
    var prevAdded = priorGift >= AGG_MIN_PRIOR ? priorGift : 0;  // 제47조 ②: 10년 내 동일인 증여 1천만원 이상이면 가산
    var taxableValue = thisGiftBase + prevAdded;         // 증여세 과세가액 (제47조 ①·②)
    var totalGiftValue = gift + prevAdded;               // 총 증여재산가액 (할증 20억 기준·비율 계산용)

    var relLimit = getRelLimit(rel, minor);
    var relDeduction = Math.min(relLimit, taxableValue); // 제53조

    // 제53조의2: 직계존속으로부터 혼인일 전후 2년 / 자녀 출생일·입양일부터 2년 이내 증여에 1억원(생애 통합)
    var marriageType = (i.marriageType === 'marriage' || i.marriageType === 'birth') ? i.marriageType : 'none';
    var marriageUsed = clamp(i.marriageUsed, 0, MARRIAGE_LIMIT);
    var marriageRemain = Math.max(0, MARRIAGE_LIMIT - marriageUsed);
    var marriageEligible = (rel === 'elder' && marriageType !== 'none');
    var afterRel = Math.max(0, taxableValue - relDeduction);
    var marriageDeduct = marriageEligible ? Math.min(marriageRemain, afterRel) : 0;

    var totalDeduction = relDeduction + marriageDeduct;
    var taxBase = Math.max(0, taxableValue - totalDeduction); // 제55조

    var bracket = getBracket(taxBase);
    var underMinTax = taxBase > 0 && taxBase < TAX_MIN_BASE;
    var baseTax = 0;
    if (taxBase >= TAX_MIN_BASE) {
      baseTax = Math.max(0, floorWon(taxBase * bracket.rate - bracket.cut)); // 제56조·제26조
    }

    // 제57조: 세대생략 할증
    var genSkip = !!i.genSkip;
    var surchargeRate = 0;
    if (genSkip) {
      surchargeRate = (minor && totalGiftValue > SURCHARGE_MINOR_THRESHOLD) ? SURCHARGE_MINOR_HIGH : SURCHARGE_STD;
    }
    var surcharge = baseTax > 0 ? floorWon(baseTax * surchargeRate) : 0;

    // 제58조: 기납부세액(증여 당시 증여세산출세액) 공제, 한도 = 산출세액 × 가산 증여재산 비율
    var priorTax = Math.max(0, Number(i.priorTax) || 0);
    var priorCreditLimit = (prevAdded > 0 && baseTax > 0)
      ? floorWon(baseTax * Math.min(1, prevAdded / (gift + prevAdded)))
      : 0;
    var priorCredit = Math.min(priorTax, priorCreditLimit);

    // 제69조 제2항: 기한 내 신고 시 3% 공제 (산출세액 + 할증 − 납부세액공제 기준)
    var timelyFile = (i.timelyFile === undefined) ? true : !!i.timelyFile;
    var filingBase = Math.max(0, baseTax + surcharge - priorCredit);
    var filingCredit = (timelyFile && filingBase > 0) ? floorWon(filingBase * FILING_CREDIT_RATE) : 0;

    var finalTax = Math.max(0, baseTax + surcharge - priorCredit - filingCredit);
    var effectiveRate = gift > 0 ? finalTax / gift : 0;
    var effectiveRateTotal = totalGiftValue > 0 ? (finalTax + priorTax) / totalGiftValue : 0;

    // 이 조건에서 세금 없이 증여 가능한 최대 금액 (공제 + 과세최저한 499,999원)
    var eligibleMarriageRemain = marriageEligible ? marriageRemain : 0;
    var zeroTaxMaxGift = Math.max(0, relLimit + eligibleMarriageRemain + (TAX_MIN_BASE - 1) - prevAdded + debtApplied);

    return {
      rel: rel, minor: minor, gift: gift, debtRaw: debtRaw, debtApplied: debtApplied,
      thisGiftBase: thisGiftBase, priorGift: priorGift, prevAdded: prevAdded,
      taxableValue: taxableValue, totalGiftValue: totalGiftValue,
      relLimit: relLimit, relDeduction: relDeduction,
      marriageType: marriageType, marriageUsed: marriageUsed, marriageRemain: marriageRemain,
      marriageEligible: marriageEligible, marriageDeduct: marriageDeduct,
      totalDeduction: totalDeduction, taxBase: taxBase,
      bracketLabel: bracket.label, bracketRate: bracket.rate, progressive: bracket.cut,
      underMinTax: underMinTax, baseTax: baseTax,
      genSkip: genSkip, surchargeRate: surchargeRate, surcharge: surcharge,
      priorTax: priorTax, priorCreditLimit: priorCreditLimit, priorCredit: priorCredit,
      timelyFile: timelyFile, filingBase: filingBase, filingCredit: filingCredit,
      finalTax: finalTax, effectiveRate: effectiveRate, effectiveRateTotal: effectiveRateTotal,
      zeroTaxMaxGift: zeroTaxMaxGift
    };
  }

  /* ── 10년 주기 분할 증여 시뮬레이터 ──────────────────────────────── */
  function computeSplit(totalAmount, count, base) {
    var total = Math.max(0, Number(totalAmount) || 0);
    var n = clamp(count, 1, 4);
    var per = n > 0 ? Math.floor(total / n) : total;
    var rows = [];
    var used = clamp(base.marriageUsed, 0, MARRIAGE_LIMIT);
    var sumFinal = 0, sumBase = 0, sumDeduct = 0, sumTaxBase = 0;
    for (var k = 0; k < n; k++) {
      var amt = (k === n - 1) ? (total - per * (n - 1)) : per;
      var inp = {
        rel: base.rel, minor: base.minor, gift: amt, debt: 0, priorGift: 0, priorTax: 0,
        marriageType: base.marriageType, marriageUsed: used, genSkip: base.genSkip, timelyFile: base.timelyFile
      };
      var r = computeGift(inp);
      used = Math.min(MARRIAGE_LIMIT, used + r.marriageDeduct);
      r.installment = amt;
      rows.push(r);
      sumFinal += r.finalTax; sumBase += r.baseTax; sumDeduct += r.totalDeduction; sumTaxBase += r.taxBase;
    }
    var oneTime = computeGift({
      rel: base.rel, minor: base.minor, gift: total, debt: 0, priorGift: 0, priorTax: 0,
      marriageType: base.marriageType, marriageUsed: clamp(base.marriageUsed, 0, MARRIAGE_LIMIT),
      genSkip: base.genSkip, timelyFile: base.timelyFile
    });
    return {
      total: total, count: n, per: per, rows: rows,
      sumFinal: sumFinal, sumBase: sumBase, sumDeduct: sumDeduct, sumTaxBase: sumTaxBase,
      oneTime: oneTime, savings: oneTime.finalTax - sumFinal
    };
  }

  /* ── 화면 렌더링 ─────────────────────────────────────────────────── */
  var PRESETS = {
    'p-wedding': {
      rel: 'elder', minor: 'no', giftAmount: '150,000,000', debtAssumed: '0', priorGift: '0', priorTaxPaid: '0',
      marriageType: 'marriage', marriageUsed: '0', genSkip: false, timelyFile: 'yes'
    },
    'p-adult': {
      rel: 'elder', minor: 'no', giftAmount: '300,000,000', debtAssumed: '0', priorGift: '0', priorTaxPaid: '0',
      marriageType: 'none', marriageUsed: '0', genSkip: false, timelyFile: 'yes'
    },
    'p-genskip': {
      rel: 'elder', minor: 'no', giftAmount: '100,000,000', debtAssumed: '0', priorGift: '0', priorTaxPaid: '0',
      marriageType: 'none', marriageUsed: '0', genSkip: true, timelyFile: 'yes'
    },
    'p-spouse': {
      rel: 'spouse', minor: 'no', giftAmount: '800,000,000', debtAssumed: '0', priorGift: '0', priorTaxPaid: '0',
      marriageType: 'none', marriageUsed: '0', genSkip: false, timelyFile: 'yes'
    },
    'p-prior': {
      rel: 'elder', minor: 'no', giftAmount: '100,000,000', debtAssumed: '0', priorGift: '100,000,000', priorTaxPaid: '5,000,000',
      marriageType: 'none', marriageUsed: '0', genSkip: false, timelyFile: 'yes'
    },
    'p-debt': {
      rel: 'elder', minor: 'no', giftAmount: '500,000,000', debtAssumed: '200,000,000', priorGift: '0', priorTaxPaid: '0',
      marriageType: 'none', marriageUsed: '0', genSkip: false, timelyFile: 'yes'
    }
  };
  var DEFAULT_PRESET = 'p-wedding';

  function readInputs() {
    return {
      rel: (el('rel') || {}).value || 'elder',
      minor: ((el('minor') || {}).value === 'yes'),
      gift: num((el('giftAmount') || {}).value),
      debt: num((el('debtAssumed') || {}).value),
      priorGift: num((el('priorGift') || {}).value),
      priorTax: num((el('priorTaxPaid') || {}).value),
      marriageType: (el('marriageType') || {}).value || 'none',
      marriageUsed: num((el('marriageUsed') || {}).value),
      genSkip: !!((el('genSkip') || {}).checked),
      timelyFile: ((el('timelyFile') || {}).value || 'yes') === 'yes'
    };
  }

  var lastResult = null;

  function renderMain() {
    if (!el('giftAmount')) return;
    var inp = readInputs();
    var r = computeGift(inp);
    lastResult = r;

    el('resBig').textContent = won(r.finalTax);
    el('resCap').textContent = '예상 납부세액 (증여세 산출세액 + 세대생략 할증 − 기납부세액 − 신고세액공제 3%)';
    el('resSub').textContent = (r.finalTax === 0
      ? (r.underMinTax ? '과세표준이 50만원 미만이어서 증여세를 부과하지 않습니다(제55조 ②).' : '증여재산 공제 한도 내여서 낼 증여세가 없습니다.')
      : ('과세표준 ' + won(r.taxBase) + ' × ' + Math.round(r.bracketRate * 100) + '% − 누진공제 ' + won(r.progressive) + ' = 산출세액 ' + won(r.baseTax) + (r.surcharge ? ' + 할증 ' + won(r.surcharge) : '') + (r.priorCredit ? ' − 기납부 ' + won(r.priorCredit) : '') + (r.filingCredit ? ' − 신고세액공제 ' + won(r.filingCredit) : '') + ' · 실효세율 ' + pct(r.effectiveRate)))
      + ' · 세금 없이 증여 가능한 금액 ' + won(r.zeroTaxMaxGift);

    el('miniTaxable').textContent = won(r.taxableValue);
    el('miniDeduction').textContent = won(r.totalDeduction);
    el('miniBase').textContent = won(r.taxBase);
    el('miniRate').textContent = pct(r.effectiveRate);

    var hero = el('resHero');
    hero.className = 'result-hero' + (r.finalTax === 0 ? ' win-region' : '');

    var relNote = r.rel === 'elder'
      ? ('직계존속 → ' + (r.minor ? '미성년 ' : '성년 ') + '수증자: ' + won(r.relLimit) + ' (10년 합산)')
      : (getRelLabel(r.rel) + ' → 수증자: ' + won(r.relLimit) + ' (10년 합산)');
    var priorNote = r.priorGift > 0
      ? (r.prevAdded > 0 ? '10년 내 동일인 증여 ' + won(r.priorGift) + ' 가산 (1천만원 이상)' : '10년 내 증여 ' + won(r.priorGift) + ' — 1천만원 미만이라 합산하지 않음')
      : '없음';
    var mariNote = r.marriageType === 'none'
      ? '적용 안 함'
      : (r.marriageEligible
        ? (r.marriageType === 'marriage' ? '혼인 (혼인신고일 전후 2년 이내)' : '출산·입양 (출생일·입양일부터 2년 이내)') + ' · 생애 한도 1억원 중 잔여 ' + won(r.marriageRemain) + ' 적용'
        : '직계존속으로부터의 증여가 아니어서 적용되지 않음');
    var taxNote = r.underMinTax
      ? '과세표준 ' + won(r.taxBase) + ' < 50만원 → 증여세 부과 안 함 (제55조 ②)'
      : (r.taxBase > 0
        ? (r.bracketLabel + ' · 세율 ' + Math.round(r.bracketRate * 100) + '% · 누진공제 ' + won(r.progressive))
        : '과세표준 0원 (공제 한도 내)');
    var surchargeNote = r.genSkip
      ? ('세대생략(증여자의 자녀가 아닌 직계비속) · ' + (r.surchargeRate === SURCHARGE_MINOR_HIGH ? '미성년 + 합산 증여재산가액 20억원 초과 → 40%' : '30%') + ' · ' + won(r.surcharge))
      : '해당 없음';
    var priorCreditNote = '기납부세액 ' + won(r.priorTax) + ' · 공제한도 ' + won(r.priorCreditLimit) + ' (산출세액 × 가산 증여재산 비중) → ' + won(r.priorCredit) + ' 공제';
    var filingNote = r.timelyFile
      ? '기한 내 신고 3% (' + won(r.filingBase) + ' × 3%)'
      : '기한 내 신고 아님 → 3% 공제 없음 (무신고가산세 등 별도)';

    var sgn = function (v, sign) { return v > 0 ? sign + won(v) : won(0); };
    var rows = [
      ['증여재산가액 (이번 증여)', '평가액 기준', won(r.gift)],
      ['(−) 수증자가 인수한 채무 (부담부증여)', r.debtApplied > 0 ? '제47조 ① — 증여세 과세가액에서 차감' : '해당 없음', sgn(r.debtApplied, '−')],
      ['(+) 10년 내 동일인 증여재산가액', priorNote, sgn(r.prevAdded, '+')],
      ['증여세 과세가액 (제47조)', '이번 증여가액 − 인수 채무 + 가산 증여재산가액', '<strong>' + won(r.taxableValue) + '</strong>'],
      ['(−) 증여재산 공제 (제53조)', relNote, sgn(r.relDeduction, '−')],
      ['(−) 혼인·출산 증여재산 공제 (제53조의2)', mariNote, sgn(r.marriageDeduct, '−')],
      ['과세표준 (제55조)', '과세가액 ' + won(r.taxableValue) + ' − 공제 ' + won(r.totalDeduction), '<strong>' + won(r.taxBase) + '</strong>'],
      ['증여세 산출세액 (제56조·제26조)', taxNote, won(r.baseTax)],
      ['(+) 세대생략 할증 (제57조)', surchargeNote, sgn(r.surcharge, '+')],
      ['(−) 기납부세액 공제 (제58조)', priorCreditNote, sgn(r.priorCredit, '−')],
      ['(−) 신고세액공제 (제69조 ②)', filingNote, sgn(r.filingCredit, '−')],
      ['<strong>납부할 세액 (예상)</strong>', '산출세액 + 할증 − 기납부세액 − 신고세액공제', '<strong>' + won(r.finalTax) + '</strong>'],
      ['실효세율', '납부할 세액 ÷ 이번 증여재산가액 ' + won(r.gift), pct(r.effectiveRate)],
      ['세금 없이 증여 가능한 금액', '공제 한도(관계별' + (r.marriageEligible ? ' + 혼인·출산 잔여' : '') + ') + 과세최저한 499,999원' + (r.prevAdded ? ' − 가산 증여 ' + won(r.prevAdded) : '') + (r.debtApplied ? ' + 인수 채무 ' + won(r.debtApplied) : ''), won(r.zeroTaxMaxGift)]
    ];
    el('detailBody').innerHTML = rows.map(function (row) {
      return '<tr><th>' + row[0] + '</th><td>' + row[1] + '</td><td class="num">' + row[2] + '</td></tr>';
    }).join('');

    // 메시지 박스
    var msg = el('resMsg');
    var notes = [];
    var level = 'ok';
    if (r.finalTax === 0) {
      level = 'ok';
      if (r.underMinTax) {
        notes.push('과세표준이 ' + won(r.taxBase) + '으로 50만원 미만입니다. 증여세를 부과하지 않습니다(제55조 ②).');
      } else {
        notes.push('증여재산 공제 한도 내여서 증여세가 0원입니다. 이 조건에서 ' + won(r.zeroTaxMaxGift) + '까지 세금 없이 증여할 수 있습니다(과세최저한 499,999원 포함).');
      }
    } else {
      level = 'pay';
      notes.push('예상 납부세액은 ' + won(r.finalTax) + ', 이번 증여재산가액 기준 실효세율은 ' + pct(r.effectiveRate) + '입니다.');
    }
    if (r.marriageType !== 'none' && !r.marriageEligible) {
      notes.push('혼인·출산 증여재산 공제는 직계존속(부모·조부모, 수증자 직계존속과 혼인 중인 배우자 포함)으로부터 받은 경우에만 적용됩니다. 이 경우 기본 증여재산 공제만 반영했습니다.');
    }
    if (r.marriageType !== 'none' && r.marriageEligible && r.marriageRemain === 0) {
      notes.push('혼인·출산 증여재산 공제 생애 한도 1억원을 이미 모두 사용해 추가 공제가 없습니다(제53조의2 ③).');
    }
    if (r.genSkip && r.rel !== 'elder') {
      notes.push('세대생략 할증은 증여자가 수증자의 부모가 아닌 직계존속(조부모 등)일 때 해당합니다. 증여자 관계를 직계존속으로 선택했는지 확인하세요.');
    }
    if (r.genSkip && r.minor && r.totalGiftValue <= SURCHARGE_MINOR_THRESHOLD) {
      notes.push('미성년자 세대생략이라도 합산 증여재산가액이 20억원 이하이면 할증률은 30%입니다(제57조).');
    }
    if (r.genSkip) {
      notes.push('증여자의 최근친 직계비속이 사망해 그 사망자의 최근친 직계비속이 증여받는 대습 증여는 할증하지 않습니다(제57조 단서). 합산 대상 중 수증자의 부모로부터 받은 재산이 섞여 있으면 시행령 제46조의3의 비율·종전 할증세액 차감을 적용해야 합니다.');
    }
    if (r.priorGift > 0 && r.priorGift < AGG_MIN_PRIOR) {
      notes.push('10년 내 동일인 증여재산가액이 1천만원 미만이면 합산하지 않습니다(제47조 ②). 공제도 10년 이내에 공제받은 금액과 합산합니다(제53조).');
    }
    if (r.priorGift >= AGG_MIN_PRIOR) {
      notes.push('10년 이내 동일인(증여자가 직계존속이면 그 배우자 포함)으로부터 받은 증여재산가액이 1천만원 이상이면 합산합니다(제47조 ②). 기납부세액 공제 한도는 가산 증여재산가액이 합산 증여재산가액에서 차지하는 비중으로 계산했으며(제58조 ②의 과세표준 비율을 재산가액 비율로 근사), 실제 공제액은 과세관청 계산과 다를 수 있습니다.');
    }
    if (!r.timelyFile) {
      notes.push('기한 내 신고하지 않으면 3% 신고세액공제를 받지 못하고, 무신고가산세 20%(과소신고 10%)와 납부지연 가산세가 붙을 수 있습니다(국세기본법 제47조의2~제47조의5).');
    }
    if (r.debtApplied > 0) {
      notes.push('채무 인수액은 증여세 과세가액에서 차감되지만(제47조 ①), 배우자 간·직계존비속 간 부담부증여는 채무를 인수하지 않은 것으로 추정합니다(제47조 ③, 국가·지방자치단체 채무 등 대통령령이 정하는 객관적으로 인정되는 채무는 예외). 채무 인수분은 증여자의 유산 양도로 보아 양도소득세가 과세될 수 있습니다.');
    }
    if (r.rel === 'kin') {
      notes.push('기타친족은 4촌 이내 혈족, 3촌 이내 인척이 한도 1천만원입니다(제53조 제4호, 2025. 3. 14. 개정). 그 밖의 관계(6촌 혈족 등)는 공제가 없습니다.');
    }
    msg.innerHTML = '<strong>' + (level === 'ok' ? '✔ ' : 'ℹ ') + (r.finalTax === 0 ? '증여세 0원' : '예상 납부세액 ' + won(r.finalTax)) + '</strong><br />'
      + notes.map(function (t) { return '· ' + t; }).join('<br />');
    msg.className = 'warn' + (level === 'ok' ? ' elig-ok' : '');

    renderSplit();
  }

  function renderSplit() {
    if (!el('splitHero') || !lastResult) return;
    var base = readInputs();
    var totalAmount = num((el('splitTotal') || {}).value);
    var count = Number((el('splitCount') || {}).value) || 3;
    var s = computeSplit(totalAmount, count, base);

    el('splitBig').textContent = won(s.sumFinal);
    el('splitCap').textContent = '10년 주기 ' + s.count + '회 분할 증여 시 총 예상 납부세액 (회차별 독립 계산)';
    el('splitSub').textContent = '한 번에 ' + won(s.total) + '을 증여하면 ' + won(s.oneTime.finalTax)
      + (s.savings > 0 ? ' → 10년 간격 ' + s.count + '회 분할로 ' + won(s.savings) + ' 절감' : ' → 분할해도 절감 없음(1회 또는 같은 결과)');
    el('splitOneTime').textContent = won(s.oneTime.finalTax);
    el('splitTotalTax').textContent = won(s.sumFinal);
    el('splitSaving').textContent = won(Math.max(0, s.savings));

    el('splitBody').innerHTML = s.rows.map(function (r, i) {
      return '<tr><th>' + (i + 1) + '회차' + (i === 0 ? ' (지금)' : ' (' + (i * 10) + '년 후)') + '</th>'
        + '<td>' + won(r.gift) + '</td>'
        + '<td class="num">' + won(r.totalDeduction) + '</td>'
        + '<td class="num">' + won(r.taxBase) + '</td>'
        + '<td class="num">' + won(r.baseTax) + '</td>'
        + '<td class="num">' + won(r.surcharge) + '</td>'
        + '<td class="num">' + won(r.filingCredit) + '</td>'
        + '<td class="num"><strong>' + won(r.finalTax) + '</strong></td></tr>';
    }).join('')
      + '<tr class="total-row"><th>합계</th><td>' + won(s.total) + '</td><td class="num">' + won(s.sumDeduct) + '</td><td class="num">' + won(s.sumTaxBase) + '</td><td class="num">' + won(s.sumBase) + '</td><td class="num">—</td><td class="num">—</td><td class="num">' + won(s.sumFinal) + '</td></tr>'
      + '<tr class="total-row"><th>한 번에 증여</th><td>' + won(s.total) + '</td><td class="num">' + won(s.oneTime.totalDeduction) + '</td><td class="num">' + won(s.oneTime.taxBase) + '</td><td class="num">' + won(s.oneTime.baseTax) + '</td><td class="num">' + won(s.oneTime.surcharge) + '</td><td class="num">' + won(s.oneTime.filingCredit) + '</td><td class="num">' + won(s.oneTime.finalTax) + '</td></tr>';

    el('splitNote').textContent = '10년 이내에 나누어 증여하면 합산 과세되어(제47조 ②) 절세 효과가 없고, 10년이 지나면 이전 증여가 합산 대상에서 빠져 증여재산 공제(직계존속 5천만원 등)를 다시 적용받을 수 있습니다. '
      + '혼인·출산 공제(생애 1억원)는 위 입력값의 잔여 한도를 첫 회차부터 차례로 적용했고, 세대생략 할증·기한 내 신고 3% 공제도 회차별로 반영했습니다. '
      + '이 시뮬레이터는 이해를 돕기 위한 참고용이며, 실제로는 증여 시점의 평가액·세법과 10년 합산 범위에 따라 달라집니다.';
  }

  /* ── 값 설정·바인딩 ──────────────────────────────────────────────── */
  function setValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!obj[id];
      else e.value = obj[id];
    });
    renderMain();
  }

  function bindControls() {
    ['rel', 'minor', 'debtAssumed', 'priorGift', 'priorTaxPaid', 'marriageType', 'marriageUsed', 'genSkip', 'timelyFile'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderMain); e.addEventListener('change', renderMain); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('input.money-input'), function (inp) {
      inp.addEventListener('blur', function () { inp.value = comma(inp.value); });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos != null && after !== before) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
        }
        if (inp.id === 'splitTotal') renderSplit(); else renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        if (target.id === 'splitTotal') renderSplit(); else renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () {
        var p = PRESETS[b.getAttribute('data-preset')];
        if (p) setValues(p);
      });
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { setValues(PRESETS[DEFAULT_PRESET]); });
    var rbs = el('resetSplitBtn');
    if (rbs) rbs.addEventListener('click', function () {
      el('splitTotal').value = '300,000,000';
      el('splitCount').value = '3';
      renderSplit();
    });
    var sc = el('splitCount');
    if (sc) { sc.addEventListener('change', renderSplit); sc.addEventListener('input', renderSplit); }
  }

  function init() {
    if (!el('giftAmount')) return;
    bindControls();
    setValues(PRESETS[DEFAULT_PRESET]);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__giftTaxCalc = {
    computeGift: computeGift,
    computeSplit: computeSplit,
    getRelLimit: getRelLimit,
    getBracket: getBracket,
    floorWon: floorWon,
    won: won,
    comma: comma,
    pct: pct,
    PRESETS: PRESETS,
    CONST: {
      DEDUCT_SPOUSE: DEDUCT_SPOUSE, DEDUCT_ELDER: DEDUCT_ELDER, DEDUCT_ELDER_MINOR: DEDUCT_ELDER_MINOR,
      DEDUCT_DESCENDANT: DEDUCT_DESCENDANT, DEDUCT_KIN: DEDUCT_KIN, MARRIAGE_LIMIT: MARRIAGE_LIMIT,
      AGG_MIN_PRIOR: AGG_MIN_PRIOR, TAX_MIN_BASE: TAX_MIN_BASE,
      SURCHARGE_STD: SURCHARGE_STD, SURCHARGE_MINOR_HIGH: SURCHARGE_MINOR_HIGH,
      SURCHARGE_MINOR_THRESHOLD: SURCHARGE_MINOR_THRESHOLD,
      FILING_CREDIT_RATE: FILING_CREDIT_RATE, SCHEDULE_MONTHS: SCHEDULE_MONTHS,
      BRACKETS: BRACKETS
    }
  };
})();
