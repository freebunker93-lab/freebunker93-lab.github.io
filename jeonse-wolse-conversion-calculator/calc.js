/* 2026 전월세 전환율 계산 코어
 * 근거: 주택임대차보호법 제7조의2(월차임 전환 시 산정률의 제한), 같은 법 시행령 제9조
 *       한국은행 기준금리 3.25%(2026.11.26 인상) 기준
 * 계산은 전부 브라우저 안에서 이뤄지며 서버로 아무것도 보내지 않는다.
 */
(function (global) {
  'use strict';

  var RULES = {
    baseRate: 3.25,        // 한국은행 기준금리 (2026.11.26 금통위 인상, 3.00% → 3.25%)
    baseRateDate: '2026-11-26',
    decreeRate1: 10,       // 시행령 제9조① — "대통령령으로 정하는 비율" 연 1할(10%)
    decreeRate2: 2,        // 시행령 제9조② — "대통령령으로 정하는 이율" 연 2퍼센트
    renewCapPct: 5,        // 법 제7조② — 약정한 차임·보증금의 20분의 1
    asOf: '2026-12-15'
  };

  // 법정 전환율 상한 = 두 기준 중 낮은 비율
  function legalCap() {
    return Math.min(RULES.decreeRate1, RULES.baseRate + RULES.decreeRate2); // 5.25
  }

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /* ① 전세 보증금의 일부를 월세로 전환
   * 월세 = 전환금액 × 연 전환율 ÷ 12
   */
  function toMonthly(input) {
    var before = n(input.depositBefore);
    var after = n(input.depositAfter);
    var rate = n(input.rate);
    var cap = legalCap();
    var converted = before - after;

    var valid = before > 0 && after >= 0 && converted > 0 && rate > 0;
    var monthly = valid ? (converted * (rate / 100)) / 12 : 0;
    var monthlyCap = valid ? (converted * (cap / 100)) / 12 : 0;

    return {
      valid: valid,
      cap: cap,
      converted: converted,
      rate: rate,
      monthly: monthly,
      monthlyCap: monthlyCap,
      yearly: valid ? converted * (rate / 100) : 0,
      yearlyCap: valid ? converted * (cap / 100) : 0,
      per10m: valid ? (10000000 * (rate / 100)) / 12 : 0,
      overCap: valid && rate > cap + 1e-9,
      depositOver: after > before
    };
  }

  /* ② 월세를 보증금으로 되돌릴 때(역산)
   * 환산 보증금 = 월세 × 12 ÷ 연 전환율
   */
  function toDeposit(input) {
    var keep = n(input.depositKeep);
    var monthly = n(input.monthly);
    var rate = n(input.rate);
    var cap = legalCap();
    var valid = monthly > 0 && rate > 0;

    var deposit = valid ? (monthly * 12) / (rate / 100) : 0;
    var depositCap = valid ? (monthly * 12) / (cap / 100) : 0;

    return {
      valid: valid,
      cap: cap,
      keep: keep,
      monthly: monthly,
      rate: rate,
      deposit: deposit,
      total: deposit + (keep > 0 ? keep : 0),
      depositAtCap: depositCap,
      yearly: monthly * 12,
      per10m: valid ? (10000000 * (rate / 100)) / 12 : 0,
      overCap: valid && rate > cap + 1e-9
    };
  }

  /* ③ 제시된 조건의 실제 전환율 검사
   * 실제 전환율(%) = 월세 × 12 ÷ 전환금액 × 100
   */
  function checkRate(input) {
    var converted = n(input.converted);
    var monthly = n(input.monthly);
    var cap = legalCap();
    var valid = converted > 0 && monthly >= 0;

    var actual = valid ? ((monthly * 12) / converted) * 100 : 0;
    var capMonthly = valid ? (converted * (cap / 100)) / 12 : 0;
    var excessMonthly = valid ? Math.max(0, monthly - capMonthly) : 0;

    return {
      valid: valid,
      cap: cap,
      converted: converted,
      monthly: monthly,
      actual: actual,
      capMonthly: capMonthly,
      excessMonthly: excessMonthly,
      excessYearly: excessMonthly * 12,
      overCap: valid && actual > cap + 1e-9
    };
  }

  /* ④ 계약갱신·증액 청구의 5% 상한 (법 제7조②)
   * 보증금·월세 각각 약정액의 20분의 1까지
   */
  function renewCap(input) {
    var deposit = n(input.deposit);
    var monthly = n(input.monthly);
    var pct = RULES.renewCapPct / 100;
    var valid = deposit > 0 || monthly > 0;

    return {
      valid: valid,
      pct: RULES.renewCapPct,
      deposit: deposit,
      monthly: monthly,
      depositCap: deposit * pct,
      monthlyCap: monthly * pct,
      depositMax: deposit * (1 + pct),
      monthlyMax: monthly * (1 + pct)
    };
  }

  global.JWCALC = {
    RULES: RULES,
    legalCap: legalCap,
    toMonthly: toMonthly,
    toDeposit: toDeposit,
    checkRate: checkRate,
    renewCap: renewCap
  };
})(window);
