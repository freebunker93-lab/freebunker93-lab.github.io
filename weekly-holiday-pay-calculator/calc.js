/* 주휴수당·최저임금 계산 코어 — 2026년 기준
 * 모든 계산은 근로기준법 제55조, 같은 법 시행령 제30조·별표 2, 고용노동부 고시 제2025-47호를 근거로 직접 작성했습니다.
 * 브라우저와 node에서 같은 코드를 씁니다.
 */
(function (root) {
  'use strict';

  var RULES = {
    minWage2026: 10320,   // 고용노동부 고시 제2025-47호 (2026.1.1~12.31)
    minWage2025: 10030,   // 2026년 최저임금은 2025년보다 290원 인상 (고용노동부 2025.8.5 보도자료)
    minWage2027: 10700,   // 고용노동부 고시 제2026-60호 (2027.1.1~)
    minWeekHours: 15,     // 근로기준법 제18조③ — 4주 평균 1주 소정근로시간 15시간 미만은 제55조 적용 제외
    capDailyHours: 8,     // 주휴수당 산정의 1일 소정근로시간 상한 (행정해석·시행령 별표 2)
    monthlyWeeks: 365 / 7 / 12,
    monthlyHours209: 209  // 주 40시간 근로자의 고시 월 환산 기준시간 (주당 유급주휴 8시간 포함)
  };

  function round(n) { return Math.round(n); }

  /** @returns {object} 주휴수당 계산 결과 */
  function calc(input) {
    var wage = Number(input.wage) || 0;
    var weekHours = Number(input.weekHours) || 0;
    var workDays = Number(input.workDays) || 5;
    var normalDays = Number(input.normalDays) || 5;   // 통상근로자의 1주 소정근로일 수
    var mode = input.mode === 'daily' ? 'daily' : 'proportion';
    var attended = !!input.attended;

    var valid = wage > 0 && weekHours > 0 && normalDays > 0;

    // 1일 소정근로시간
    //  - proportion: 단시간근로자를 통상근로자(주 5일·40시간)에 비례해 산정 (시행령 별표 2 방식, 일반 계산기 기본값)
    //  - daily: 근로계약상 정상근로일의 소정근로시간을 그대로 사용 (고용노동부 행정해석 방식)
    var dailyRaw = mode === 'daily' ? weekHours / (workDays || 5) : weekHours / normalDays;
    var daily = Math.min(RULES.capDailyHours, dailyRaw);

    var hourEligible = weekHours >= RULES.minWeekHours;
    var eligible = valid && hourEligible && attended;
    var reason = '';
    if (!valid) reason = 'input';
    else if (!hourEligible) reason = 'hours';
    else if (!attended) reason = 'absent';

    var holidayHours = eligible ? daily : 0;
    var holidayPay = round(holidayHours * wage);
    var weekWorkPay = round(weekHours * wage);
    var weekTotal = weekWorkPay + holidayPay;

    var monthlyHoursRaw = (weekHours + holidayHours) * RULES.monthlyWeeks;
    var use209 = weekHours === 40 && normalDays === 5 && holidayHours === RULES.capDailyHours;
    var monthlyHours = use209 ? RULES.monthlyHours209 : Math.round(monthlyHoursRaw * 100) / 100;
    var monthlyPay = round(monthlyHours * wage);

    var effectiveHourly = weekHours > 0 ? weekTotal / weekHours : 0;
    var belowMin = valid && wage < RULES.minWage2026;
    var gapToMin = belowMin ? (RULES.minWage2026 - wage) * weekHours : 0;

    return {
      valid: valid,
      wage: wage,
      weekHours: weekHours,
      workDays: workDays,
      normalDays: normalDays,
      mode: mode,
      attended: attended,
      dailyRaw: dailyRaw,
      daily: daily,
      dailyCapped: dailyRaw > RULES.capDailyHours,
      hourEligible: hourEligible,
      eligible: eligible,
      reason: reason,
      holidayHours: holidayHours,
      holidayPay: holidayPay,
      weekWorkPay: weekWorkPay,
      weekTotal: weekTotal,
      monthlyHours: monthlyHours,
      monthlyHoursBasis: use209 ? '209' : 'weeks',
      monthlyPay: monthlyPay,
      effectiveHourly: effectiveHourly,
      belowMin: belowMin,
      gapToMin: gapToMin,
      minWage: RULES.minWage2026
    };
  }

  var api = { RULES: RULES, calc: calc, round: round };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WHCALC = api;
})(typeof window !== 'undefined' ? window : globalThis);
