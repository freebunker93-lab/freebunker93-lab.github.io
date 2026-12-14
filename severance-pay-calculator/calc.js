/* ============================================================
   2026 퇴직금·실업급여(구직급여) 계산 코어
   - 퇴직금: 근로자퇴직급여 보장법 제8조, 근로기준법 제2조
   - 구직급여: 고용보험법 제45·46·50조, 시행령 제68조,
               고용노동부 「고용보험 안내」(2026.2) 상한·하한
   DOM과 분리된 순수 함수 모음 (node에서 그대로 검증 가능)
   ============================================================ */
(function (root) {
  'use strict';

  /* ---- 적용 기준표 ---- */
  var RULES = {
    2025: {
      label: '2025년 이하 이직',
      minWage: 10030,          // 2025년 최저임금 시간급
      lowerPerHour: 8024,      // 10,030 × 80%  → 8시간 64,192원
      upperBase: 110000,       // 2025.12.31 이전 이직자 기초일액 상한
      upperDaily: 66000,       // 110,000 × 60%
      upperConfirmed: true
    },
    2026: {
      label: '2026년 이직',
      minWage: 10320,          // 2026년 최저임금 시간급(고용노동부 고시)
      lowerPerHour: 8256,      // 10,320 × 80%  → 8시간 66,048원
      upperBase: 113500,       // 급여기초임금일액 상한(고용보험법 시행령 제68조①)
      upperDaily: 68100,       // 113,500 × 60%
      upperConfirmed: true
    },
    2027: {
      label: '2027년 이직(예상)',
      minWage: 10700,          // 2027년 최저임금 시간급(고용노동부 고시 제2026-60호)
      lowerPerHour: 8560,      // 10,700 × 80%  → 8시간 68,480원
      upperBase: 113500,       // 2027년 상한액 고시 전 → 현행 시행령 유지 가정
      upperDaily: 68100,
      upperConfirmed: false    // 상한액 미고시(하한 68,480원이 2026년 상한보다 높음)
    }
  };

  /* ---- 날짜 유틸 ---- */
  function toDate(s) {
    if (!s) return null;
    var p = String(s).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return null;
    return d;
  }

  function addMonthsClamped(d, n) {
    var day = d.getDate();
    var target = new Date(d.getFullYear(), d.getMonth() + n, 1);
    var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return target;
  }

  function diffDays(a, b) {
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  /* 평균임금 산정기간 = 퇴직일 이전 3개월(퇴직일 포함)
     - 퇴직일이 그 달의 말일이면 「3개월 전 달의 말일」까지를 뺀다(3/31 → 1/1~3/31, 4/30 → 2/1~4/30)
     - 그 밖의 날짜는 3개월 전 같은 날의 다음 날부터(12/15 → 9/16~12/15) */
  function avgPeriod(quitStr, joinStr) {
    var q = toDate(quitStr);
    if (!q) return null;
    var lastOfQ = new Date(q.getFullYear(), q.getMonth() + 1, 0).getDate();
    var anchor;
    if (q.getDate() === lastOfQ) {
      var t = new Date(q.getFullYear(), q.getMonth() - 3, 1);
      anchor = new Date(t.getFullYear(), t.getMonth() + 1, 0);
    } else {
      anchor = addMonthsClamped(q, -3);
    }
    var start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    start.setDate(start.getDate() + 1);
    /* 취업 후 3개월 미만이면 실제 근로기간 전체(근로기준법 제2조①6 단서) */
    var j = toDate(joinStr);
    if (j && j > start) start = j;
    return { start: start, end: q, days: diffDays(start, q) + 1 };
  }

  function fmtDate(d) {
    if (!d) return '';
    var m = String(d.getMonth() + 1), day = String(d.getDate());
    return d.getFullYear() + '.' + (m.length < 2 ? '0' + m : m) + '.' + (day.length < 2 ? '0' + day : day);
  }

  /* 근속기간: 입사일 ~ 퇴사일 (초일 산입) */
  function workDays(joinStr, quitStr) {
    var j = toDate(joinStr), q = toDate(quitStr);
    if (!j || !q || q < j) return 0;
    return diffDays(j, q) + 1;
  }

  function periodsBetween(joinStr, quitStr) {
    var j = toDate(joinStr), q = toDate(quitStr);
    if (!j || !q || q < j) return { years: 0, months: 0, days: 0 };
    var years = q.getFullYear() - j.getFullYear();
    var months = q.getMonth() - j.getMonth();
    var days = q.getDate() - j.getDate();
    if (days < 0) {
      months -= 1;
      var pm = new Date(q.getFullYear(), q.getMonth(), 0).getDate();
      days += pm;
    }
    if (months < 0) { years -= 1; months += 12; }
    return { years: years, months: months, days: days };
  }

  /* ---- 퇴직금 ---- */
  function severance(opt) {
    opt = opt || {};
    var wd = workDays(opt.join, opt.quit);
    var p = avgPeriod(opt.quit, opt.join);
    if (!p || wd <= 0) return null;

    var threeMonthTotal = Number(opt.threeMonthTotal) || 0;
    var bonusAnnual = Number(opt.bonusAnnual) || 0;
    var bonusIncluded = bonusAnnual * 3 / 12;          // 3개월 초과 지급분은 3/12 반영
    var normalDaily = Number(opt.normalDaily) || 0;

    var avg = (threeMonthTotal + bonusIncluded) / p.days;  // 1일 평균임금
    var effective = Math.max(avg, normalDaily);            // 통상임금이 더 크면 통상임금
    var eligible = wd >= 365;                              // 계속근로 1년 미만은 법정퇴직금 없음
    var amount = eligible ? effective * 30 * (wd / 365) : 0;

    return {
      workDays: wd,
      periods: periodsBetween(opt.join, opt.quit),
      periodStart: fmtDate(p.start),
      periodEnd: fmtDate(p.end),
      periodDays: p.days,
      threeMonthTotal: threeMonthTotal,
      bonusIncluded: bonusIncluded,
      avgDaily: avg,
      normalDaily: normalDaily,
      usedNormal: normalDaily > avg,
      effectiveDaily: effective,
      monthEquivalent: effective * 30,
      eligible: eligible,
      amount: amount
    };
  }

  /* ---- 소정급여일수 (고용보험법 별표 1) ---- */
  function payableDays(insuredMonths, over50) {
    var m = Number(insuredMonths) || 0;
    var t = over50 ? [120, 180, 210, 240, 270] : [120, 150, 180, 210, 240];
    if (m < 12) return t[0];
    if (m < 36) return t[1];
    if (m < 60) return t[2];
    if (m < 120) return t[3];
    return t[4];
  }

  /* ---- 구직급여(실업급여) ---- */
  function unemployment(opt) {
    opt = opt || {};
    var year = String(opt.year || '2026');
    var r = RULES[year] || RULES['2026'];
    var hours = Number(opt.hours) || 8;
    var avgDaily = Number(opt.avgDaily) || 0;
    var normalDaily = Number(opt.normalDaily) || 0;

    var lowestBasis = r.minWage * hours;        // 최저기초일액 (고용보험법 제45조④)
    var lowestDaily = r.minWage * hours * 0.8;  // 최저구직급여일액 (제46조)

    var basis = Math.max(avgDaily, normalDaily, lowestBasis);
    var basisFloorApplied = basis > Math.max(avgDaily, normalDaily);
    var capped = false;
    if (basis > r.upperBase) { basis = r.upperBase; capped = true; }

    var daily = basis * 0.6;
    var floored = false;
    if (daily < lowestDaily) { daily = lowestDaily; floored = true; }

    var age = Number(opt.age) || 0;
    var over50 = opt.disabled ? true : age >= 50;
    var insuredMonths = Number(opt.insuredMonths) || 0;
    var days = payableDays(insuredMonths, over50);

    return {
      year: year,
      rule: r,
      hours: hours,
      basis: basis,
      basisFloorApplied: basisFloorApplied,
      capped: capped,
      upperUnconfirmed: !r.upperConfirmed,
      daily: daily,
      floored: floored,
      lowestDaily: lowestDaily,
      lowestBasis: lowestBasis,
      over50: over50,
      age: age,
      insuredMonths: insuredMonths,
      payDays: days,
      total: daily * days,
      meetsBasePeriod: insuredMonths >= 6,
      dailyCapped60: basis * 0.6,          // 상한 적용 후 60% (하한 적용 전)
      rawDaily60: Math.max(avgDaily, normalDaily) * 0.6
    };
  }

  var API = {
    RULES: RULES,
    toDate: toDate,
    addMonthsClamped: addMonthsClamped,
    avgPeriod: avgPeriod,
    workDays: workDays,
    periodsBetween: periodsBetween,
    severance: severance,
    payableDays: payableDays,
    unemployment: unemployment
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JJCALC = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
