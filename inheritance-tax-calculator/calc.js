/* 2026 상속세 면제한도 & 일괄공제·배우자상속공제 계산기 — 계산 로직
   근거(1차 출처, 확인일 2026-12-22):
     - 상속세 및 증여세법 [시행 2026. 1. 1.] [법률 제21219호, 2025. 12. 23., 일부개정]
       · 제13조(상속세 과세가액) · 제14조(상속재산의 가액에서 빼는 공과금 등)
       · 제18조(기초공제): 2억원
       · 제19조(배우자 상속공제): 한도금액 = (A−B+C)×D−E, 30억원, 실제 상속받은 금액 중 작은 금액.
         배우자가 실제 상속받은 금액이 없거나 5억원 미만이면 5억원 공제(④).
         배우자상속재산분할기한(신고기한 다음날부터 9개월)까지 분할·신고한 경우에 적용(②).
         D = 민법 제1009조 배우자 법정상속분(직계비속·직계존속과 공동상속 시 5할 가산)
       · 제20조(그 밖의 인적공제): 자녀 1명당 5천만원 / 미성년자 1천만원×19세까지 연수 /
         65세 이상 5천만원 / 장애인 1천만원×기대여명 연수(1년 미만 1년)
       · 제21조(일괄공제): 기초+인적 공제액과 5억원 중 큰 금액.
         배우자가 단독으로 상속받는 경우에는 일괄공제를 적용하지 않음(②)
       · 제22조(금융재산 상속공제): 순금융재산 2천만원 초과 → 20% 또는 2천만원 중 큰 금액(최대 2억원),
         2천만원 이하 → 전액
       · 제23조의2(동거주택 상속공제): 요건 충족 시 상속주택가액의 100%, 6억원 한도
       · 제24조(공제 적용의 한도): 상속공제 합계는 상속세 과세가액을 한도로 함
       · 제25조(과세표준 및 과세최저한): 과세표준 50만원 미만이면 부과하지 않음(②)
       · 제26조(상속세 세율): 1억원 이하 10% / 1억원 초과 5억원 이하 20%(누진공제 1천만원) /
         5억원 초과 10억원 이하 30%(6천만원) / 10억원 초과 30억원 이하 40%(1억6천만원) /
         30억원 초과 50%(4억6천만원)
       · 제27조(세대를 건너뛴 상속에 대한 할증과세): 자녀를 제외한 직계비속(손자녀 등)이 받으면
         상속세산출세액 × (그 상속인이 받은 재산가액 ÷ 상속재산가액) × 30%
         (그 직계비속이 미성년자이고 받은 상속재산가액 20억원 초과 → 40%). 대습상속은 제외.
       · 제67조(상속세 과세표준신고): 상속개시일이 속하는 달의 말일부터 6개월 이내
       · 제69조(신고세액 공제) ①: 기한 내 신고 시 (산출세액 + 제27조 할증)의 3%
     - 상속세 및 증여세법 시행령 제9조(공과금 및 장례비용) ②:
       장례 직접 소요 금액 500만원~1,000만원(최소 500만원·최대 1,000만원)
       + 봉안시설·자연장지 사용 금액 최대 500만원 → 합계 최대 1,500만원
     - 상속세 및 증여세법 시행령 제17조(배우자 상속재산의 가액): A = 상속으로 인하여 얻은
       자산총액 − 비과세 상속재산 − 공과금 및 채무 − 과세가액 불산입 재산
     - 국세청 상담사례(배우자 상속공제 한도·최소 5억원, 상속공제 한도), 국세청 상속세 신고 안내,
       국회예산정책처 「2025년 개정세법 심의 결과 및 주요 내용」(2025.12.4.):
       2024·2025년 세법개정안의 상속세 최고세율 인하·공제 확대·유산취득세 전환은 국회에서
       반영되지 않아 현행 유산세·현행 공제·현행 세율이 그대로 유지됨
*/
(function () {
  'use strict';

  /* ── 2026년 기준 상수 ─────────────────────────────────────────── */
  var BASIC_DEDUCTION = 200000000;        // 제18조: 기초공제 2억원
  var LUMP_SUM_DEDUCTION = 500000000;     // 제21조: 일괄공제 5억원
  var CHILD_DEDUCTION = 50000000;         // 제20조 ① 1호: 자녀 1명당 5천만원
  var MINOR_PER_YEAR = 10000000;          // 제20조 ① 2호: 미성년자 1천만원 × 19세까지 연수
  var ELDERLY_DEDUCTION = 50000000;       // 제20조 ① 3호: 65세 이상 1명당 5천만원
  var DISABLED_PER_YEAR = 10000000;       // 제20조 ① 4호: 장애인 1천만원 × 기대여명 연수
  var SPOUSE_CAP = 3000000000;            // 제19조 ① 2호: 30억원
  var SPOUSE_MIN = 500000000;             // 제19조 ④: 최소 5억원
  var FINANCIAL_FULL_THRESHOLD = 20000000; // 제22조 ① 2호: 순금융재산 2천만원 이하 → 전액
  var FINANCIAL_MIN = 20000000;           // 제22조 ① 1호: 20% 또는 2천만원 중 큰 금액
  var FINANCIAL_RATE = 0.20;
  var FINANCIAL_CAP = 200000000;          // 제22조 ①: 최대 2억원
  var COHAB_HOME_CAP = 600000000;         // 제23조의2: 6억원 한도
  var FUNERAL_MIN = 5000000;              // 시행령 제9조 ② 1호: 최소 500만원
  var FUNERAL_MAX = 10000000;             // 시행령 제9조 ② 1호: 최대 1,000만원
  var CREMATION_CAP = 5000000;            // 시행령 제9조 ② 2호: 봉안시설·자연장지 최대 500만원
  var TAX_MIN_BASE = 500000;              // 제25조 ②: 과세표준 50만원 미만은 부과하지 않음
  var SURCHARGE_STD = 0.30;               // 제27조: 세대생략 할증 30%
  var SURCHARGE_MINOR_HIGH = 0.40;        // 제27조: 미성년 세대생략 + 받은 재산 20억원 초과 → 40%
  var SURCHARGE_MINOR_THRESHOLD = 2000000000; // 20억원
  var FILING_CREDIT_RATE = 0.03;          // 제69조 ①: 기한 내 신고세액공제 3%
  var FILING_MONTHS = 6;                  // 제67조 ①: 상속개시일이 속하는 달의 말일부터 6개월
  var SPOUSE_SPLIT_MONTHS = 9;            // 제19조 ②: 신고기한 다음날부터 9개월
  var BRACKETS = [
    { upTo: 100000000, rate: 0.10, cut: 0, label: '1억원 이하' },
    { upTo: 500000000, rate: 0.20, cut: 10000000, label: '1억원 초과 5억원 이하' },
    { upTo: 1000000000, rate: 0.30, cut: 60000000, label: '5억원 초과 10억원 이하' },
    { upTo: 3000000000, rate: 0.40, cut: 160000000, label: '10억원 초과 30억원 이하' },
    { upTo: Infinity, rate: 0.50, cut: 460000000, label: '30억원 초과' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }
  function clamp(n, lo, hi) { n = Number(n); if (isNaN(n)) n = lo; return Math.min(hi, Math.max(lo, n)); }
  function clampInt(n, lo, hi) { n = Math.floor(Number(n) || 0); return Math.min(hi, Math.max(lo, n)); }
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

  function getBracket(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  /* ── 상속세 계산 (제13조·제14조·제18조~제27조·제69조) ──────────── */
  function compute(i) {
    i = i || {};
    var estate = Math.max(0, Number(i.estate) || 0);
    var financial = Math.min(estate, Math.max(0, Number(i.financial) || 0));
    var financialDebt = Math.min(financial, Math.max(0, Number(i.financialDebt) || 0));
    var publicCharges = Math.max(0, Number(i.publicCharges) || 0);
    var debt = Math.max(0, Number(i.debt) || 0);
    var funeralRaw = Math.max(0, Number(i.funeral) || 0);
    var cremationRaw = Math.max(0, Number(i.cremation) || 0);

    // 시행령 제9조 ②: 장례 직접 소요 금액은 500만원~1,000만원, 봉안시설·자연장지 사용액은 최대 500만원
    var funeralApplied = Math.min(FUNERAL_MAX, Math.max(FUNERAL_MIN, funeralRaw));
    var cremationApplied = Math.min(CREMATION_CAP, cremationRaw);
    var funeralDeduction = funeralApplied + cremationApplied;

    // 제13조·제14조: 상속세 과세가액 = 상속재산의 가액 − 공과금 − 장례비용 − 채무
    var deductions14 = publicCharges + debt + funeralDeduction;
    var taxableEstate = Math.max(0, estate - deductions14);

    var spouse = !!i.spouse;
    var heirType = (i.heirType === 'ancestor' || i.heirType === 'none') ? i.heirType : 'descendant';
    var heirCount = clampInt(i.heirCount, 0, 30);
    var children = (heirType === 'descendant') ? heirCount : 0;
    var ancestors = (heirType === 'ancestor') ? heirCount : 0;
    var minorYears = clampInt(i.minorYears, 0, 200);
    var elderly = clampInt(i.elderly, 0, 30);
    var disabledYears = clampInt(i.disabledYears, 0, 200);

    // 제20조 ①: 그 밖의 인적공제
    var childDeduction = children * CHILD_DEDUCTION;
    var minorDeduction = minorYears * MINOR_PER_YEAR;
    var elderlyDeduction = elderly * ELDERLY_DEDUCTION;
    var disabledDeduction = disabledYears * DISABLED_PER_YEAR;
    var personalDeduction = childDeduction + minorDeduction + elderlyDeduction + disabledDeduction;

    // 제18조 + 제20조 ① 합계 vs 제21조 일괄공제 5억원
    var basePlusPersonal = BASIC_DEDUCTION + personalDeduction;
    var spouseSole = spouse && heirType === 'none';   // 제21조 ②: 배우자 단독 상속 → 일괄공제 없음
    var lumpSum = LUMP_SUM_DEDUCTION;
    var lumpApplied = (!spouseSole) && (lumpSum > basePlusPersonal);
    var chosenBasic = spouseSole ? basePlusPersonal : Math.max(basePlusPersonal, lumpSum);

    // 제19조: 배우자 상속공제
    //   한도금액 = (A − B + C) × D − E
    //   A = 상속재산가액 − 공과금 − 채무 (시행령 제17조 ①, 비과세·불산입 재산은 이 계산기 범위 밖)
    //   B(수유자 유증) = 0, C(사전증여) = 0, E(배우자 사전증여 과세표준) = 0
    //   D = 민법 제1009조 배우자의 법정상속분
    var legalShareRatio = 0;
    if (spouse) {
      if (heirType === 'none') legalShareRatio = 1;
      else legalShareRatio = 1.5 / (1.5 + Math.max(0, heirCount));
    }
    var spouseLimitBase = Math.max(0, estate - publicCharges - debt);
    var spouseLimit = floorWon(spouseLimitBase * legalShareRatio);
    var spouseActual = Math.max(0, Number(i.spouseActual) || 0);
    var spouseSplit = (i.spouseSplit === undefined) ? true : !!i.spouseSplit;
    var spouseDeduction = 0;
    if (spouse) {
      if (!spouseSplit) {
        spouseDeduction = SPOUSE_MIN;                    // 분할·신고 요건 미충족 → 최소 5억원
      } else if (spouseActual < SPOUSE_MIN) {
        spouseDeduction = SPOUSE_MIN;                    // 제19조 ④: 실제 상속액 5억원 미만 → 5억원
      } else {
        spouseDeduction = Math.min(spouseActual, spouseLimit, SPOUSE_CAP);
        if (spouseDeduction < SPOUSE_MIN) spouseDeduction = SPOUSE_MIN;  // 한도액이 5억원 미만이어도 최소 5억원
      }
      // 공제는 상속세 과세가액을 넘을 수 없음(제24조) — 아래 합계 한도에서 처리
    }

    // 제22조: 금융재산 상속공제
    var finNet = Math.max(0, financial - financialDebt);
    var finDeduction = 0;
    if (finNet > 0) {
      if (finNet <= FINANCIAL_FULL_THRESHOLD) {
        finDeduction = finNet;
      } else {
        finDeduction = Math.min(FINANCIAL_CAP, Math.max(Math.floor(finNet * FINANCIAL_RATE), FINANCIAL_MIN));
      }
    }

    // 제23조의2: 동거주택 상속공제 (요건 충족 시 상속주택가액의 100%, 6억원 한도)
    var homeValue = Math.max(0, Number(i.home) || 0);
    var homeEligible = !!i.homeEligible;
    var homeDeduction = (homeEligible && homeValue > 0) ? Math.min(homeValue, COHAB_HOME_CAP) : 0;

    // 제24조: 상속공제 합계는 상속세 과세가액을 한도로 함
    var subtotalDeduction = chosenBasic + spouseDeduction + finDeduction + homeDeduction;
    var capApplied = subtotalDeduction > taxableEstate;
    var totalDeduction = Math.min(subtotalDeduction, taxableEstate);
    var taxBase = Math.max(0, taxableEstate - totalDeduction);   // 제25조 ①

    // 제25조 ②·제26조: 과세표준 50만원 미만이면 부과하지 않음
    var bracket = getBracket(taxBase);
    var underMinTax = taxBase > 0 && taxBase < TAX_MIN_BASE;
    var baseTax = (taxBase >= TAX_MIN_BASE) ? Math.max(0, floorWon(taxBase * bracket.rate - bracket.cut)) : 0;

    // 제27조: 세대를 건너뛴 상속에 대한 할증과세
    var genSkip = !!i.genSkip && !i.grandSkipExempt;
    var genSkipAmount = Math.max(0, Number(i.genSkipAmount) || 0);
    var genSkipMinor = !!i.genSkipMinor;
    var genskipRatio = (estate > 0) ? Math.min(1, genSkipAmount / estate) : 0;
    var surchargeRate = 0;
    if (genSkip) {
      surchargeRate = (genSkipMinor && genSkipAmount > SURCHARGE_MINOR_THRESHOLD) ? SURCHARGE_MINOR_HIGH : SURCHARGE_STD;
    }
    var surcharge = baseTax > 0 ? floorWon(baseTax * genskipRatio * surchargeRate) : 0;

    // 제69조 ①: 기한 내 신고 시 (산출세액 + 제27조 할증) × 3%
    var timelyFile = (i.timelyFile === undefined) ? true : !!i.timelyFile;
    var filingBase = Math.max(0, baseTax + surcharge);
    var filingCredit = (timelyFile && filingBase > 0) ? floorWon(filingBase * FILING_CREDIT_RATE) : 0;

    var finalTax = Math.max(0, baseTax + surcharge - filingCredit);   // 제70조
    var effectiveRate = estate > 0 ? finalTax / estate : 0;

    return {
      estate: estate, financial: financial, financialDebt: financialDebt,
      publicCharges: publicCharges, debt: debt,
      funeralRaw: funeralRaw, cremationRaw: cremationRaw,
      funeralApplied: funeralApplied, cremationApplied: cremationApplied,
      funeralDeduction: funeralDeduction, deductions14: deductions14,
      taxableEstate: taxableEstate,

      spouse: spouse, heirType: heirType, heirCount: heirCount,
      children: children, ancestors: ancestors,
      minorYears: minorYears, elderly: elderly, disabledYears: disabledYears,
      childDeduction: childDeduction, minorDeduction: minorDeduction,
      elderlyDeduction: elderlyDeduction, disabledDeduction: disabledDeduction,
      personalDeduction: personalDeduction,
      basicDeduction: BASIC_DEDUCTION, basePlusPersonal: basePlusPersonal,
      lumpSum: lumpSum, lumpApplied: lumpApplied, spouseSole: spouseSole, chosenBasic: chosenBasic,

      legalShareRatio: legalShareRatio, spouseLimitBase: spouseLimitBase, spouseLimit: spouseLimit,
      spouseActual: spouseActual, spouseSplit: spouseSplit, spouseDeduction: spouseDeduction,

      finNet: finNet, finDeduction: finDeduction,
      homeValue: homeValue, homeEligible: homeEligible, homeDeduction: homeDeduction,

      subtotalDeduction: subtotalDeduction, capApplied: capApplied, totalDeduction: totalDeduction,
      taxBase: taxBase,
      bracketLabel: bracket.label, bracketRate: bracket.rate, progressive: bracket.cut,
      underMinTax: underMinTax, baseTax: baseTax,

      genSkip: genSkip, genSkipAmount: genSkipAmount, genSkipMinor: genSkipMinor,
      grandSkipExempt: !!i.grandSkipExempt,
      genskipRatio: genskipRatio, surchargeRate: surchargeRate, surcharge: surcharge,
      timelyFile: timelyFile, filingBase: filingBase, filingCredit: filingCredit,
      finalTax: finalTax, effectiveRate: effectiveRate
    };
  }

  /* ── ② 배우자 실제 상속금액별 비교 ──────────────────────────────── */
  function computeSpouseComparison(base, tryAmount) {
    var r0 = compute(base);
    var legalShare = floorWon(r0.spouseLimitBase * r0.legalShareRatio);
    var trial = compute(Object.assign({}, base, { spouseActual: Math.max(0, Number(tryAmount) || 0) }));
    var cases = [
      { key: 'zero', label: '배우자 상속 0원 (최소공제)', amount: 0 },
      { key: 'five', label: '배우자 상속 5억원', amount: 500000000 },
      { key: 'ten', label: '배우자 상속 10억원', amount: 1000000000 },
      { key: 'legal', label: '법정상속분 상당액', amount: legalShare },
      { key: 'cap', label: '배우자 상속 30억원', amount: 3000000000 }
    ];
    var rows = cases.map(function (c) {
      var r = compute(Object.assign({}, base, { spouseActual: c.amount }));
      return {
        key: c.key, label: c.label, amount: c.amount,
        spouseDeduction: r.spouseDeduction, taxBase: r.taxBase,
        finalTax: r.finalTax, diff: r.finalTax - r0.finalTax
      };
    });
    return {
      base: r0, legalShare: legalShare, trial: trial, rows: rows,
      diff: trial.finalTax - r0.finalTax
    };
  }

  /* ── 화면 렌더링 ─────────────────────────────────────────────────── */
  var PRESETS = {
    'p-default': {
      estate: '2,000,000,000', financial: '300,000,000', financialDebt: '0',
      publicCharges: '0', debt: '200,000,000', funeral: '10,000,000', cremation: '0',
      spouse: 'yes', heirType: 'descendant', heirCount: '1', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '1,080,000,000', spouseSplit: true,
      home: '0', homeEligible: false,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-family2': {
      estate: '3,000,000,000', financial: '500,000,000', financialDebt: '0',
      publicCharges: '0', debt: '300,000,000', funeral: '10,000,000', cremation: '0',
      spouse: 'yes', heirType: 'descendant', heirCount: '2', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '1,157,142,857', spouseSplit: true,
      home: '0', homeEligible: false,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-three-kids': {
      estate: '1,500,000,000', financial: '200,000,000', financialDebt: '0',
      publicCharges: '0', debt: '0', funeral: '10,000,000', cremation: '0',
      spouse: 'no', heirType: 'descendant', heirCount: '3', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '0', spouseSplit: false,
      home: '0', homeEligible: false,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-home': {
      estate: '2,000,000,000', financial: '200,000,000', financialDebt: '0',
      publicCharges: '0', debt: '0', funeral: '10,000,000', cremation: '0',
      spouse: 'yes', heirType: 'descendant', heirCount: '1', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '1,200,000,000', spouseSplit: true,
      home: '500,000,000', homeEligible: true,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-genskip': {
      estate: '1,000,000,000', financial: '100,000,000', financialDebt: '0',
      publicCharges: '0', debt: '0', funeral: '10,000,000', cremation: '0',
      spouse: 'no', heirType: 'descendant', heirCount: '0', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '0', spouseSplit: false,
      home: '0', homeEligible: false,
      genSkip: true, genSkipMinor: false, genSkipAmount: '1,000,000,000', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-spouse-only': {
      estate: '1,500,000,000', financial: '300,000,000', financialDebt: '0',
      publicCharges: '0', debt: '0', funeral: '10,000,000', cremation: '0',
      spouse: 'yes', heirType: 'none', heirCount: '0', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '1,500,000,000', spouseSplit: true,
      home: '0', homeEligible: false,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    },
    'p-no-spouse': {
      estate: '1,000,000,000', financial: '0', financialDebt: '0',
      publicCharges: '0', debt: '0', funeral: '10,000,000', cremation: '0',
      spouse: 'no', heirType: 'descendant', heirCount: '1', minorYears: '0', elderly: '0', disabledYears: '0',
      spouseActual: '0', spouseSplit: false,
      home: '0', homeEligible: false,
      genSkip: false, genSkipMinor: false, genSkipAmount: '0', grandSkipExempt: false,
      timelyFile: 'yes'
    }
  };
  var DEFAULT_PRESET = 'p-default';

  function readInputs() {
    return {
      estate: num((el('estate') || {}).value),
      financial: num((el('financial') || {}).value),
      financialDebt: num((el('financialDebt') || {}).value),
      publicCharges: num((el('publicCharges') || {}).value),
      debt: num((el('debt') || {}).value),
      funeral: num((el('funeral') || {}).value),
      cremation: num((el('cremation') || {}).value),
      spouse: ((el('spouse') || {}).value || 'yes') === 'yes',
      heirType: (el('heirType') || {}).value || 'descendant',
      heirCount: num((el('heirCount') || {}).value),
      minorYears: num((el('minorYears') || {}).value),
      elderly: num((el('elderly') || {}).value),
      disabledYears: num((el('disabledYears') || {}).value),
      spouseActual: num((el('spouseActual') || {}).value),
      spouseSplit: !!((el('spouseSplit') || {}).checked),
      home: num((el('home') || {}).value),
      homeEligible: !!((el('homeEligible') || {}).checked),
      genSkip: !!((el('genSkip') || {}).checked),
      genSkipMinor: !!((el('genSkipMinor') || {}).checked),
      genSkipAmount: num((el('genSkipAmount') || {}).value),
      grandSkipExempt: !!((el('grandSkipExempt') || {}).checked),
      timelyFile: ((el('timelyFile') || {}).value || 'yes') === 'yes'
    };
  }

  var lastResult = null;

  function renderMain() {
    if (!el('estate')) return;
    var inp = readInputs();
    var r = compute(inp);
    lastResult = r;

    el('resBig').textContent = won(r.finalTax);
    el('resCap').textContent = '예상 납부세액 (상속세 산출세액 + 세대생략 할증 − 신고세액공제 3%)';
    el('resSub').textContent = r.finalTax === 0
      ? (r.underMinTax
        ? '과세표준이 50만원 미만이어서 상속세를 부과하지 않습니다(제25조 ②).'
        : '상속공제가 과세가액을 모두 덮어 낼 상속세가 없습니다.')
      : ('과세표준 ' + won(r.taxBase) + ' × ' + Math.round(r.bracketRate * 100) + '% − 누진공제 ' + won(r.progressive)
        + ' = 산출세액 ' + won(r.baseTax)
        + (r.surcharge > 0 ? ' + 세대생략 할증 ' + won(r.surcharge) : '')
        + ' − 신고세액공제 ' + won(r.filingCredit));

    el('miniTaxable').textContent = won(r.taxableEstate);
    el('miniDeduction').textContent = won(r.totalDeduction);
    el('miniBase').textContent = won(r.taxBase);
    el('miniRate').textContent = pct(r.effectiveRate);

    var hero = el('resHero');
    hero.className = 'result-hero' + (r.finalTax === 0 ? ' win-region' : '');

    var personalNote = '자녀 ' + r.children + '명 × 5,000만원 = ' + won(r.childDeduction)
      + ' · 미성년 연수 ' + r.minorYears + '년 × 1,000만원 = ' + won(r.minorDeduction)
      + ' · 65세 이상 ' + r.elderly + '명 × 5,000만원 = ' + won(r.elderlyDeduction)
      + ' · 장애인 기대여명 ' + r.disabledYears + '년 × 1,000만원 = ' + won(r.disabledDeduction);

    var chosenLabel = r.spouseSole
      ? '배우자 단독 상속 → 일괄공제 없이 기초+인적공제만 적용 (제21조 ②)'
      : (r.lumpApplied
        ? '일괄공제 5억원 > 기초+인적 ' + won(r.basePlusPersonal) + ' → 일괄공제 적용 (차이 ' + won(r.lumpSum - r.basePlusPersonal) + ')'
        : '기초+인적 ' + won(r.basePlusPersonal) + ' ≥ 일괄공제 5억원 → 기초+인적공제 적용 (차이 ' + won(r.basePlusPersonal - r.lumpSum) + ')');

    var spouseNote;
    if (!r.spouse) {
      spouseNote = '배우자 없음 → 해당 없음';
    } else if (!r.spouseSplit) {
      spouseNote = '배우자상속재산분할기한 내 분할·신고 미충족 → 최소 5억원만 공제 (제19조 ②·④)';
    } else {
      spouseNote = '실제 상속 ' + won(r.spouseActual) + ' · 한도(법정상속분 ' + (Math.round(r.legalShareRatio * 10000) / 100)
        + '% × ' + won(r.spouseLimitBase) + ' = ' + won(r.spouseLimit) + ') · 30억원 중 가장 작은 금액'
        + (r.spouseActual < SPOUSE_MIN ? ' — 실제 상속액이 5억원 미만이라 최소 5억원 공제' : '');
    }

    var finNote;
    if (r.finNet <= 0) finNote = '순금융재산 없음 → 해당 없음';
    else if (r.finNet <= FINANCIAL_FULL_THRESHOLD) finNote = '순금융재산 ' + won(r.finNet) + ' (2천만원 이하 → 전액 공제)';
    else finNote = '순금융재산 ' + won(r.finNet) + ' × 20% (또는 2천만원 중 큰 금액), 최대 2억원';

    var homeNote = (r.homeEligible && r.homeValue > 0)
      ? '상속주택가액 ' + won(r.homeValue) + ' × 100%, 6억원 한도 (10년 이상 동거·1세대 1주택·직계비속 상속인)'
      : (r.homeValue > 0 ? '요건 미충족 → 해당 없음' : '해당 없음');

    var taxNote = r.underMinTax
      ? '과세표준 ' + won(r.taxBase) + ' < 50만원 → 상속세 부과 안 함 (제25조 ②)'
      : (r.taxBase > 0
        ? (r.bracketLabel + ' · 세율 ' + Math.round(r.bracketRate * 100) + '% · 누진공제 ' + won(r.progressive))
        : '과세표준 0원 (공제 한도 내)');

    var surchargeNote = r.genSkip
      ? ('세대생략 상속 재산 ' + won(r.genSkipAmount) + ' ÷ 상속재산가액 ' + won(r.estate) + ' = ' + pct(r.genskipRatio)
        + ' × 산출세액 × ' + Math.round(r.surchargeRate * 100) + '%'
        + (r.surchargeRate === SURCHARGE_MINOR_HIGH ? ' (미성년 + 받은 재산 20억원 초과)' : ''))
      : (r.grandSkipExempt && inp.genSkip ? '대습상속 → 할증 없음 (제27조 단서)' : '해당 없음');

    var filingNote = r.timelyFile
      ? '기한 내 신고 3% (' + won(r.filingBase) + ' × 3%)'
      : '기한 내 신고 아님 → 3% 공제 없음 (무신고가산세 등 별도)';

    var sgn = function (v, sign) { return v > 0 ? sign + won(v) : won(0); };
    var rows = [
      ['상속재산가액 (총액)', '피상속인이 남긴 재산 — 부동산·금융·기타', won(r.estate)],
      ['(−) 공과금', r.publicCharges > 0 ? '제14조 ① 1호 — 상속개시일 현재 피상속인에게 납부 의무가 있는 세금·공공요금 등' : '해당 없음', sgn(r.publicCharges, '−')],
      ['(−) 채무', r.debt > 0 ? '제14조 ① 3호 — 피상속인의 채무 (상속인에게 진 10년 내 증여채무 등은 제외)' : '해당 없음', sgn(r.debt, '−')],
      ['(−) 장례비용 공제 (시행령 제9조 ②)', '장례 직접 소요 ' + won(r.funeralApplied) + ' (500만~1,000만원) + 봉안시설·자연장지 ' + won(r.cremationApplied) + ' (최대 500만원)',
        sgn(r.funeralDeduction, '−')],
      ['상속세 과세가액 (제13조·제14조)', '상속재산가액 − 공과금 − 채무 − 장례비용', '<strong>' + won(r.taxableEstate) + '</strong>'],
      ['(−) 기초공제 (제18조)', '2억원', sgn(r.basicDeduction, '−')],
      ['(−) 그 밖의 인적공제 (제20조 ①)', personalNote, sgn(r.personalDeduction, '−')],
      ['기초공제 + 인적공제 합계', '제18조 + 제20조 ①', won(r.basePlusPersonal)],
      ['(−) 일괄공제 (제21조)', '기초+인적 합계와 비교하는 5억원' + (r.spouseSole ? ' — 배우자 단독 상속은 일괄공제 없음' : ''), won(r.lumpSum)],
      ['→ 적용하는 기본 공제 (기초+인적 vs 일괄)', chosenLabel, '<strong>' + won(r.chosenBasic) + '</strong>'],
      ['(−) 배우자 상속공제 (제19조)', spouseNote, sgn(r.spouseDeduction, '−')],
      ['(−) 금융재산 상속공제 (제22조)', finNote, sgn(r.finDeduction, '−')],
      ['(−) 동거주택 상속공제 (제23조의2)', homeNote, sgn(r.homeDeduction, '−')],
      ['상속공제 합계 (제24조 한도)', (r.capApplied ? '공제 합계 ' + won(r.subtotalDeduction) + ' → 과세가액 ' + won(r.taxableEstate) + '로 한도 적용' : '기본 공제 + 배우자 + 금융재산 + 동거주택'),
        '<strong>' + won(r.totalDeduction) + '</strong>'],
      ['과세표준 (제25조)', '과세가액 ' + won(r.taxableEstate) + ' − 상속공제 ' + won(r.totalDeduction), '<strong>' + won(r.taxBase) + '</strong>'],
      ['상속세 산출세액 (제26조)', taxNote, won(r.baseTax)],
      ['(+) 세대생략 할증 (제27조)', surchargeNote, sgn(r.surcharge, '+')],
      ['(−) 신고세액공제 (제69조 ①)', filingNote, sgn(r.filingCredit, '−')],
      ['<strong>납부할 세액 (예상)</strong>', '산출세액 + 세대생략 할증 − 신고세액공제', '<strong>' + won(r.finalTax) + '</strong>'],
      ['실효세율', '납부할 세액 ÷ 상속재산가액 ' + won(r.estate), pct(r.effectiveRate)]
    ];
    el('detailBody').innerHTML = rows.map(function (row) {
      return '<tr><th>' + row[0] + '</th><td>' + row[1] + '</td><td class="num">' + row[2] + '</td></tr>';
    }).join('');

    // 메시지 박스
    var msg = el('resMsg');
    var notes = [];
    var level = 'ok';
    if (r.finalTax === 0) {
      if (r.underMinTax) {
        notes.push('과세표준이 ' + won(r.taxBase) + '으로 50만원 미만입니다. 상속세를 부과하지 않습니다(제25조 ②).');
      } else {
        notes.push('상속공제가 과세가액을 모두 덮어 상속세가 0원입니다.');
      }
    } else {
      level = 'pay';
      notes.push('예상 납부세액은 ' + won(r.finalTax) + ', 상속재산가액 기준 실효세율은 ' + pct(r.effectiveRate) + '입니다.');
    }
    if (r.spouseSole) {
      notes.push('배우자가 단독으로 상속받는 경우에는 일괄공제(5억원)를 적용할 수 없어 기초공제+인적공제만 적용합니다(제21조 ②).');
    } else if (r.lumpApplied) {
      notes.push('일괄공제 5억원이 기초공제+인적공제 ' + won(r.basePlusPersonal) + '보다 커서 일괄공제를 적용했습니다(제21조 ①).');
    } else {
      notes.push('기초공제+인적공제 ' + won(r.basePlusPersonal) + '이 일괄공제 5억원보다 커서 기초공제+인적공제를 적용했습니다(제21조 ①).');
    }
    if (!r.spouse) {
      notes.push('배우자가 없어 배우자 상속공제는 적용하지 않습니다.');
    } else if (!r.spouseSplit) {
      notes.push('배우자상속재산분할기한(신고기한 다음날부터 9개월)까지 배우자의 상속재산을 분할·신고하지 않으면 배우자 상속공제는 최소 5억원만 적용됩니다(제19조 ②·④).');
    } else if (r.spouseActual < SPOUSE_MIN) {
      notes.push('배우자가 실제 상속받은 금액이 5억원 미만(또는 없음)이면 5억원을 공제합니다(제19조 ④).');
    } else if (r.spouseActual > r.spouseLimit) {
      notes.push('배우자가 실제 받은 금액(' + won(r.spouseActual) + ')이 법정상속분 한도(' + won(r.spouseLimit) + ')를 넘어 공제는 한도까지만 적용됩니다(제19조 ①).');
    }
    if (r.spouse && r.spouseSplit && r.spouseLimit > SPOUSE_CAP) {
      notes.push('배우자 상속공제는 30억원이 한도입니다(제19조 ① 2호).');
    }
    if (r.capApplied) {
      notes.push('상속공제 합계가 상속세 과세가액을 넘어 과세가액을 한도로 공제했습니다(제24조).');
    }
    if (r.finNet > 0 && r.finNet * FINANCIAL_RATE > FINANCIAL_CAP) {
      notes.push('금융재산 상속공제는 최대 2억원입니다(제22조 ①).');
    }
    if (r.finNet > FINANCIAL_FULL_THRESHOLD && r.finNet * FINANCIAL_RATE < FINANCIAL_MIN) {
      notes.push('순금융재산이 2천만원을 넘어도 20%가 2천만원보다 작으면 2천만원을 공제합니다(제22조 ① 1호).');
    }
    if (r.homeValue > 0 && !r.homeEligible) {
      notes.push('동거주택 상속공제 요건(10년 이상 같은 주택에서 동거·1세대 1주택·무주택 상속인이 상속받은 주택)을 충족해야 적용됩니다(제23조의2).');
    }
    if (r.genSkip) {
      notes.push('세대생략 할증 — 상속세산출세액 × (세대생략 상속인이 받은 재산 ÷ 상속재산가액) × ' + Math.round(r.surchargeRate * 100) + '%. 미성년자이면서 받은 재산가액이 20억원을 초과하면 40%, 대습상속은 할증하지 않습니다(제27조).');
      if (r.genSkipMinor && r.genSkipAmount <= SURCHARGE_MINOR_THRESHOLD) {
        notes.push('미성년자이어도 받은 상속재산가액이 20억원 이하이면 할증률은 30%입니다(제27조).');
      }
    }
    if (inp.genSkip && r.grandSkipExempt) {
      notes.push('대습상속(민법 제1001조)으로 받은 재산은 세대생략 할증 대상에서 제외됩니다(제27조 단서).');
    }
    if (!r.timelyFile) {
      notes.push('기한 내 신고하지 않으면 3% 신고세액공제를 받지 못하고 무신고가산세 20%(과소신고 10%)와 납부지연 가산세가 붙을 수 있습니다.');
    }
    if (r.taxableEstate > 0) {
      notes.push('신고기한은 상속개시일이 속하는 달의 말일부터 6개월입니다(제67조 ①). 이 계산기는 사전증여재산 합산·증여세액공제(제28조)·재해손실 공제(제23조)·가업·영농상속공제·감정평가수수료는 반영하지 않았습니다.');
    }
    msg.innerHTML = '<strong>' + (level === 'ok' ? '✔ ' : 'ℹ ') + (r.finalTax === 0 ? '상속세 0원' : '예상 납부세액 ' + won(r.finalTax)) + '</strong><br />'
      + notes.map(function (t) { return '· ' + t; }).join('<br />');
    msg.className = 'warn' + (level === 'ok' ? ' elig-ok' : '');

    renderSpouseCompare(r);
  }

  function renderSpouseCompare(baseResult) {
    if (!el('spouseTry')) return;
    var base = readInputs();
    var tryAmount = num(el('spouseTry').value);
    var c = computeSpouseComparison(base, tryAmount);
    var t = c.trial;

    el('spouseTryBig').textContent = won(t.finalTax);
    el('spouseTryCap').textContent = '배우자 실제 상속 ' + won(t.spouseActual) + '일 때 예상 납부세액';
    el('spouseTrySub').textContent = '배우자 상속공제 ' + won(t.spouseDeduction) + ' · 과세표준 ' + won(t.taxBase)
      + (t.finalTax === 0 ? ' → 상속세 0원' : '');
    el('spouseTryDed').textContent = won(t.spouseDeduction);
    el('spouseTryBase').textContent = won(t.taxBase);
    el('spouseTryTax').textContent = won(t.finalTax);
    el('spouseTryDiff').textContent = (c.diff === 0 ? '0원' : (c.diff > 0 ? '+' : '−') + won(Math.abs(c.diff)));
    var hero = el('spouseTryHero');
    hero.className = 'result-hero' + (t.finalTax === 0 ? ' win-region' : '');

    el('spouseRows').innerHTML = c.rows.map(function (row) {
      var diffTxt = row.diff === 0 ? '0원' : (row.diff > 0 ? '+' : '−') + won(Math.abs(row.diff));
      return '<tr><th>' + row.label + '</th>'
        + '<td class="num">' + won(row.amount) + '</td>'
        + '<td class="num">' + won(row.spouseDeduction) + '</td>'
        + '<td class="num">' + won(row.taxBase) + '</td>'
        + '<td class="num"><strong>' + won(row.finalTax) + '</strong></td>'
        + '<td class="num">' + diffTxt + '</td></tr>';
    }).join('');

    el('spouseCompareNote').textContent = '배우자 상속공제 한도 = (상속재산가액 − 공과금 − 채무) × 배우자의 법정상속분(D, 현재 '
      + (Math.round(c.base.legalShareRatio * 10000) / 100) + '%) − 배우자 사전증여 과세표준(이 계산기는 0), 여기에 30억원 한도와 실제 상속받은 금액을 함께 비교합니다. '
      + '배우자가 실제 상속받은 금액이 5억원 미만이면 최소 5억원을 공제합니다(제19조 ④). '
      + '법정상속분 상당액은 ' + won(c.legalShare) + '입니다. 위 ①의 상속재산·인적공제·금융재산·동거주택·세대생략·신고 설정을 그대로 적용했습니다.';
  }

  /* ── 값 설정·바인딩 ──────────────────────────────────────────────── */
  function setValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!obj[id];
      else e.value = obj[id];
    });
    if (el('spouseTry')) {
      var r0 = compute(readInputs());
      el('spouseTry').value = comma(floorWon(r0.spouseLimitBase * r0.legalShareRatio));
    }
    renderMain();
  }

  function bindControls() {
    ['spouse', 'heirType', 'heirCount', 'minorYears', 'elderly', 'disabledYears',
      'spouseSplit', 'homeEligible', 'genSkip', 'genSkipMinor', 'grandSkipExempt', 'timelyFile'].forEach(function (id) {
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
        if (inp.id === 'spouseTry') renderSpouseCompare(lastResult); else renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        if (target.id === 'spouseTry') renderSpouseCompare(lastResult); else renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill-legal]'), function (btn) {
      btn.addEventListener('click', function () {
        var base = readInputs();
        var r = compute(base);
        var legal = floorWon(r.spouseLimitBase * r.legalShareRatio);
        el('spouseTry').value = comma(legal);
        renderSpouseCompare(lastResult);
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
    var rbs = el('resetSpouseBtn');
    if (rbs) rbs.addEventListener('click', function () {
      var r = compute(readInputs());
      el('spouseTry').value = comma(floorWon(r.spouseLimitBase * r.legalShareRatio));
      renderSpouseCompare(lastResult);
    });
  }

  function init() {
    if (!el('estate')) return;
    bindControls();
    setValues(PRESETS[DEFAULT_PRESET]);
    if (el('spouseTry')) {
      var r0 = compute(readInputs());
      el('spouseTry').value = comma(floorWon(r0.spouseLimitBase * r0.legalShareRatio));
      renderSpouseCompare(r0);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__inheritanceTaxCalc = {
    compute: compute,
    computeSpouseComparison: computeSpouseComparison,
    getBracket: getBracket,
    floorWon: floorWon,
    won: won,
    comma: comma,
    pct: pct,
    PRESETS: PRESETS,
    CONST: {
      BASIC_DEDUCTION: BASIC_DEDUCTION, LUMP_SUM_DEDUCTION: LUMP_SUM_DEDUCTION,
      CHILD_DEDUCTION: CHILD_DEDUCTION, MINOR_PER_YEAR: MINOR_PER_YEAR,
      ELDERLY_DEDUCTION: ELDERLY_DEDUCTION, DISABLED_PER_YEAR: DISABLED_PER_YEAR,
      SPOUSE_CAP: SPOUSE_CAP, SPOUSE_MIN: SPOUSE_MIN,
      FINANCIAL_FULL_THRESHOLD: FINANCIAL_FULL_THRESHOLD, FINANCIAL_MIN: FINANCIAL_MIN,
      FINANCIAL_RATE: FINANCIAL_RATE, FINANCIAL_CAP: FINANCIAL_CAP,
      COHAB_HOME_CAP: COHAB_HOME_CAP,
      FUNERAL_MIN: FUNERAL_MIN, FUNERAL_MAX: FUNERAL_MAX, CREMATION_CAP: CREMATION_CAP,
      TAX_MIN_BASE: TAX_MIN_BASE,
      SURCHARGE_STD: SURCHARGE_STD, SURCHARGE_MINOR_HIGH: SURCHARGE_MINOR_HIGH,
      SURCHARGE_MINOR_THRESHOLD: SURCHARGE_MINOR_THRESHOLD,
      FILING_CREDIT_RATE: FILING_CREDIT_RATE, FILING_MONTHS: FILING_MONTHS,
      SPOUSE_SPLIT_MONTHS: SPOUSE_SPLIT_MONTHS,
      BRACKETS: BRACKETS
    }
  };
})();
