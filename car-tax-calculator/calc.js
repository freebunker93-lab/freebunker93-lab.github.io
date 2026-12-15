/* 2026 자동차세 계산 코어 — 지방세법 제127조·제128조, 지방세법 시행령 제122조·제125조
   기준일 2026-12-15. 브라우저 안에서만 계산하며 어떤 값도 전송하지 않는다. */
(function (global) {
  'use strict';

  var RATE_TABLE = [
    { max: 1000, rate: 80 },
    { max: 1600, rate: 140 },
    { max: Infinity, rate: 200 }
  ];

  // 비영업용 승용자동차 cc당 세율 (지방세법 제127조제1항제1호 표준세율)
  function ccRate(cc) {
    for (var i = 0; i < RATE_TABLE.length; i++) {
      if (cc <= RATE_TABLE[i].max) return RATE_TABLE[i].rate;
    }
    return RATE_TABLE[RATE_TABLE.length - 1].rate;
  }

  // 차령 경감률(%) — 3년 이상 5%×(차령-2), 12년 초과는 12년으로 본다 (제127조제1항제2호)
  function ageReduction(age) {
    var n = Math.min(Math.max(age, 0), 12);
    if (age < 3) return 0;
    return 5 * (n - 2);
  }

  // 연세액(자동차세) — 3년 이상은 각 기분세액 A/2 - (A/2×5/100)(n-2)의 합
  function carTax(cc, age) {
    var rate = ccRate(cc);
    var base = cc * rate; // A
    if (age >= 3) {
      var n = Math.min(age, 12);
      var per = base / 2 - (base / 2) * 0.05 * (n - 2);
      return { rate: rate, base: base, reduction: ageReduction(age), per: per, annual: per * 2 };
    }
    return { rate: rate, base: base, reduction: 0, per: base / 2, annual: base };
  }

  // 지방교육세 — 자동차세액의 30% (지방세법 제151조제1항제7호)
  function eduTax(tax) { return tax * 0.3; }

  // 10원 미만 절사 표시 (실제 고지서 단수 처리와 같은 방식)
  function floor10(v) { return Math.floor(v / 10) * 10; }

  function compute(cc, age) {
    var t = carTax(cc, age);
    var edu = eduTax(t.annual);
    var total = t.annual + edu;
    // 연세액 10만 원 이하: 1기분에 전액 부과 (제128조제4항)
    var lowValue = t.annual <= 100000;
    var p1 = lowValue ? t.annual : t.per;
    var p2 = lowValue ? 0 : t.per;
    return {
      cc: cc, age: age, rate: t.rate, base: t.base, reduction: t.reduction,
      annual: t.annual, edu: edu, total: total,
      period1: p1, period1Edu: eduTax(p1), period1Total: p1 + eduTax(p1),
      period2: p2, period2Edu: eduTax(p2), period2Total: p2 + eduTax(p2),
      lowValue: lowValue
    };
  }

  // 연납 공제 (지방세법 제128조제3항, 시행령 제125조제3항·제6항 / 이자율 5%)
  var PREPAY = [
    { key: 'jan', label: '1월', from: '1월 16~31일', kind: 'days', days: 334, denom: 365, ofWhom: '연세액' },
    { key: 'mar', label: '3월', from: '3월 16~31일', kind: 'days', days: 275, denom: 365, ofWhom: '연세액' },
    { key: 'jun', label: '6월', from: '6월 16~30일', kind: 'rate', days: 0, denom: 1, ofWhom: '2기분' },
    { key: 'sep', label: '9월', from: '9월 16~30일', kind: 'days', days: 92, denom: 184, ofWhom: '2기분' }
  ];

  function prepayOptions(annual, period2) {
    return PREPAY.map(function (o) {
      var target = o.ofWhom === '연세액' ? annual : period2;
      var raw = o.kind === 'days' ? target * (o.days / o.denom) * 0.05 : target * 0.05;
      var cap = annual * 0.10; // 공제 한도: 연세액의 100분의 10
      var disc = Math.min(raw, cap);
      var tax = annual - disc;
      var edu = eduTax(tax);
      return {
        key: o.key, label: o.label, from: o.from, ofWhom: o.ofWhom,
        days: o.days, denom: o.denom,
        discount: disc, rate: disc / annual,
        tax: tax, edu: edu, total: tax + edu,
        saving: (annual + eduTax(annual)) - (tax + edu)
      };
    });
  }

  global.CARTAX = {
    ccRate: ccRate, ageReduction: ageReduction, carTax: carTax,
    eduTax: eduTax, floor10: floor10, compute: compute,
    prepayOptions: prepayOptions, PREPAY: PREPAY
  };
})(typeof window !== 'undefined' ? window : this);
