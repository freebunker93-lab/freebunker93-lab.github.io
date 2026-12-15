/* 2026 연차수당·미사용 연차 계산기 — 계산 코어 (window.ALCALC)
 * 기준: 근로기준법 제60조(연차 유급휴가), 제61조(사용 촉진), 제49조(임금채권 3년),
 *       시행령 제6조(통상임금), 고용노동부 1350 상담(2025.12.18·2026.01.07·2026.11.19)
 * 기준일 2026-12-15. 참고용 계산이며 노무·법률 자문이 아닙니다. */
(function (global) {
  "use strict";

  var MIN_HOURLY_2026 = 10320; // 고용노동부 고시 제2025-47호(2025.8.5), 2026.1.1~12.31
  var MONTHLY_HOURS_40 = 209; // 주 40시간 + 유급주휴 8시간 기준 월 소정근로시간
  var LEAVE_CAP = 25; // 제60조제4항 가산 포함 총 한도
  var FIRST_YEAR_CAP = 11; // 1년 미만 1개월 개근 1일, 최대 11일

  function num(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return isFinite(v) ? v : 0;
    var s = String(v).replace(/,/g, "").replace(/[^0-9.\-]/g, "");
    if (!s || s === "-" || s === ".") return 0;
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function won(n) {
    if (n === null || n === undefined || !isFinite(n)) return "-";
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function daysInMonth(y, m) { // m: 1~12
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  // "YYYY-MM-DD" 또는 Date → UTC 자정 기준 Date
  function toDate(v) {
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return null;
      return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()));
    }
    if (!v) return null;
    var m = String(v).trim().match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12) return null;
    if (d < 1 || d > daysInMonth(y, mo)) return null;
    return new Date(Date.UTC(y, mo - 1, d));
  }

  function fmt(d) {
    if (!d) return "-";
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
    return y + "-" + (m < 10 ? "0" + m : m) + "-" + (dd < 10 ? "0" + dd : dd);
  }

  function addDays(d, n) {
    return new Date(d.getTime() + n * 86400000);
  }

  function addMonths(d, n) {
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + n, dd = d.getUTCDate();
    var targetY = y + Math.floor(m / 12), targetM = ((m % 12) + 12) % 12;
    var last = daysInMonth(targetY, targetM + 1);
    if (dd > last) dd = last;
    return new Date(Date.UTC(targetY, targetM, dd));
  }

  function addYears(d, n) {
    var y = d.getUTCFullYear() + n, m = d.getUTCMonth(), dd = d.getUTCDate();
    if (m === 1 && dd === 29 && daysInMonth(y, 2) === 28) dd = 28; // 2/29 → 2/28
    return new Date(Date.UTC(y, m, dd));
  }

  function diffDays(a, b) { // b - a (일)
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  // 완전히 지난 개월 수 (입사일 → 기준일)
  function fullMonths(a, b) {
    var months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
    if (b.getUTCDate() < a.getUTCDate()) months -= 1;
    return months < 0 ? 0 : months;
  }

  function fullYears(a, b) {
    var years = b.getUTCFullYear() - a.getUTCFullYear();
    var anniv = addYears(a, years);
    if (anniv.getTime() > b.getTime()) years -= 1;
    return years < 0 ? 0 : years;
  }

  /* ① 통상시급·1일 통상임금
   * mode: "monthly" (월 통상임금 ÷ 월 소정근로시간) | "hourly" (시급 직접 입력) */
  function wage(o) {
    o = o || {};
    var monthlyHours = num(o.monthlyHours) || MONTHLY_HOURS_40;
    var dailyHours = num(o.dailyHours) || 8;
    var hourly;
    if (o.mode === "hourly") hourly = num(o.hourlyWage);
    else hourly = num(o.monthlyPay) / monthlyHours;
    var daily = hourly * dailyHours;
    return {
      mode: o.mode === "hourly" ? "hourly" : "monthly",
      monthlyHours: monthlyHours,
      dailyHours: dailyHours,
      hourly: hourly,
      daily: daily,
      belowMinimum: hourly > 0 && hourly < MIN_HOURLY_2026,
      minHourly: MIN_HOURLY_2026,
      minDaily: MIN_HOURLY_2026 * 8
    };
  }

  /* ② 미사용 연차수당 = 미사용 일수 × 1일 통상임금 */
  function leavePay(o) {
    o = o || {};
    var w = wage(o);
    var days = num(o.unusedDays);
    if (days < 0) days = 0;
    var total = w.daily * days;
    return {
      days: days,
      hourly: w.hourly,
      daily: w.daily,
      total: total,
      belowMinimum: w.belowMinimum,
      capped: days > 40
    };
  }

  /* ③ 연차 발생일수 (입사일 기준 = 법정 산정)
   * 반환: 근속연수, 이번 연차연도 발생일수, 다음 발생일, 사용기한(그 다음날 소멸), 안내문 */
  function entitlement(o) {
    o = o || {};
    var hire = toDate(o.hireDate);
    var ref = toDate(o.refDate) || toDate("2026-12-15");
    if (!hire || hire.getTime() > ref.getTime()) {
      return { ok: false, reason: "hire" };
    }
    var tDays = diffDays(hire, ref);
    var years = fullYears(hire, ref);
    var months = fullMonths(hire, ref);
    var days, basis, nextAccrual, useDeadline, note;

    if (tDays < 365) {
      days = Math.min(months, FIRST_YEAR_CAP);
      basis = "1년 미만 — 1개월 개근 시 1일(최대 11일)";
      nextAccrual = addYears(hire, 1);
      useDeadline = addDays(addYears(hire, 1), -1);
      note = "1년 미만 기간의 연차는 입사일로부터 1년이 되는 날 전까지 사용해야 하고, 남은 일수는 1년이 지난 다음 날 수당으로 청구할 수 있습니다.";
    } else {
      days = years >= 3 ? Math.min(LEAVE_CAP, 15 + Math.floor((years - 1) / 2)) : 15;
      basis = years >= 3
        ? "1년 이상 15일 + 최초 1년 초과 매 2년마다 1일 가산(최대 25일)"
        : "1년 이상 80% 이상 출근 시 15일";
      nextAccrual = addYears(hire, years + 1);
      useDeadline = addDays(addYears(hire, years + 1), -1);
      note = "입사일 기준으로는 매년 입사 기념일에 다음 연도 연차가 발생하고, 그날부터 1년간 사용할 수 있습니다.";
    }
    return {
      ok: true,
      hireDate: fmt(hire),
      refDate: fmt(ref),
      tenureDays: tDays,
      years: years,
      months: months,
      days: days,
      basis: basis,
      nextAccrual: fmt(nextAccrual),
      useDeadline: fmt(useDeadline),
      isFirstYear: tDays < 365,
      capped: days === LEAVE_CAP,
      note: note
    };
  }

  /* ④ 회계연도(1/1~12/31) 기준 연차 — 법정이 아니라 취업규칙·약정 방식
   * year: 회계연도, hireDate: 입사일, refDate: 오늘
   * prorated: 입사 1년차(중도 입사)는 재직일수/365 비례 */
  function fiscalYear(o) {
    o = o || {};
    var hire = toDate(o.hireDate);
    var ref = toDate(o.refDate) || toDate("2026-12-15");
    var year = num(o.year) || ref.getUTCFullYear();
    if (!hire) return { ok: false, reason: "hire" };
    var yStart = new Date(Date.UTC(year, 0, 1));
    var yEnd = new Date(Date.UTC(year, 11, 31));
    if (hire.getTime() > yEnd.getTime()) return { ok: false, reason: "future" };

    var years = fullYears(hire, ref);
    var fullDays = years >= 3 ? Math.min(LEAVE_CAP, 15 + Math.floor((years - 1) / 2)) : 15;
    var prorated = false;
    var days = fullDays;
    if (hire.getTime() > yStart.getTime()) {
      // 회계연도 중도 입사: 재직일수(입사일~12/31, 양끝 포함) 비례
      var worked = diffDays(hire, yEnd) + 1;
      days = Math.round(fullDays * worked / 365 * 10) / 10;
      prorated = true;
    }
    var dday = diffDays(ref, yEnd);
    return {
      ok: true,
      year: year,
      days: days,
      fullDays: fullDays,
      prorated: prorated,
      workedDays: prorated ? diffDays(hire, yEnd) + 1 : diffDays(yStart, yEnd) + 1,
      usedDays: num(o.usedDays),
      remaining: Math.max(0, Math.round((days - num(o.usedDays)) * 10) / 10),
      ddayToYearEnd: dday,
      yearEnd: fmt(yEnd),
      note: prorated
        ? "회계연도 중도 입사자는 재직일수에 비례해 부여하는 방식이 일반적입니다(취업규칙·근로계약에 따름)."
        : "회계연도 기준은 1월 1일~12월 31일을 연차 산정 기간으로 삼는 취업규칙·약정 방식입니다."
    };
  }

  /* ⑤ 연차수당 청구 가능 기간 — 휴가청구권 소멸 다음 날 발생, 3년 시효 */
  function claimWindow(o) {
    o = o || {};
    var accrual = toDate(o.accrualDate); // 수당 청구권 발생일(= 연차 사용기한 다음 날)
    var ref = toDate(o.refDate) || toDate("2026-12-15");
    if (!accrual) return { ok: false, reason: "accrual" };
    var deadline = addYears(accrual, 3);
    var left = diffDays(ref, deadline);
    return {
      ok: true,
      accrualDate: fmt(accrual),
      deadline: fmt(deadline),
      daysLeft: left,
      expired: left < 0
    };
  }

  /* ⑥ 연차 사용 촉진(제61조) 3단계 일정 — 1년 이상 근로자 */
  function promotion(o) {
    o = o || {};
    var deadline = toDate(o.useDeadline); // 연차 사용기한(소멸일)
    if (!deadline) return { ok: false, reason: "deadline" };
    var first = addMonths(deadline, -6); // 기한 6개월 전을 기준으로 10일 이내 서면 촉구
    var firstEnd = addDays(first, 10);
    var second = addMonths(deadline, -2); // 기한 2개월 전까지 사용 시기 서면 통보
    return {
      ok: true,
      firstCue: fmt(first),
      firstCueEnd: fmt(firstEnd),
      secondNotice: fmt(second),
      deadline: fmt(deadline),
      passedFirst: diffDays(first, toDate(o.refDate) || toDate("2026-12-15")) > 0
    };
  }

  global.ALCALC = {
    MIN_HOURLY_2026: MIN_HOURLY_2026,
    MONTHLY_HOURS_40: MONTHLY_HOURS_40,
    LEAVE_CAP: LEAVE_CAP,
    num: num,
    won: won,
    toDate: toDate,
    fmt: fmt,
    addDays: addDays,
    addMonths: addMonths,
    addYears: addYears,
    diffDays: diffDays,
    fullMonths: fullMonths,
    fullYears: fullYears,
    wage: wage,
    leavePay: leavePay,
    entitlement: entitlement,
    fiscalYear: fiscalYear,
    claimWindow: claimWindow,
    promotion: promotion
  };
})(typeof window !== "undefined" ? window : globalThis);
