/* 2026 퇴직소득세 계산 코어
 * 근거: 소득세법 제48조(퇴직소득공제)·제55조(세율), 소득세법 시행령, 지방세법 제92조, 국고금 관리법 제47조
 * 모든 값은 브라우저 안에서만 계산됩니다(전송·수집 없음).
 * 기준: 2023.1.1. 이후 퇴직분.
 */
(function (global) {
  "use strict";

  // 기본세율 (소득세법 제55조①, 국세청 세율표)
  var BRACKETS = [
    { limit: 14000000, rate: 0.06, prog: 0 },
    { limit: 50000000, rate: 0.15, prog: 1260000 },
    { limit: 88000000, rate: 0.24, prog: 5760000 },
    { limit: 150000000, rate: 0.35, prog: 15440000 },
    { limit: 300000000, rate: 0.38, prog: 19940000 },
    { limit: 500000000, rate: 0.40, prog: 25940000 },
    { limit: 1000000000, rate: 0.42, prog: 35940000 },
    { limit: Infinity, rate: 0.45, prog: 65940000 }
  ];

  var IRP_STEPS = [
    { key: "y10", label: "연금 실제 수령연차 10년 이하", ratio: 0.7, cut: "30%" },
    { key: "y20", label: "10년 초과 20년 이하", ratio: 0.6, cut: "40%" },
    { key: "over20", label: "20년 초과", ratio: 0.5, cut: "50%" }
  ];

  // 근속연수공제 (소득세법 제48조①1, 2023.1.1. 이후 퇴직분)
  function yearsDeduction(y) {
    if (y <= 5) return 1000000 * y;
    if (y <= 10) return 5000000 + 2000000 * (y - 5);
    if (y <= 20) return 15000000 + 2500000 * (y - 10);
    return 40000000 + 3000000 * (y - 20);
  }

  // 환산급여공제 (소득세법 제48조①2)
  function convDeduction(cv) {
    if (cv <= 8000000) return cv;
    if (cv <= 70000000) return 8000000 + (cv - 8000000) * 0.6;
    if (cv <= 100000000) return 45200000 + (cv - 70000000) * 0.55;
    if (cv <= 300000000) return 61700000 + (cv - 100000000) * 0.45;
    return 151700000 + (cv - 300000000) * 0.35;
  }

  function bracketOf(base) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i].limit) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  // 10원 미만 절사 (국고금 관리법 제47조①)
  function floor10(n) {
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n / 10) * 10;
  }

  function parseDate(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var t = Date.UTC(y, mo - 1, d);
    var chk = new Date(t);
    if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d, t: t };
  }

  function daysBetween(a, b) {
    return Math.round((b.t - a.t) / 86400000);
  }

  function anniversary(a, years) {
    var y = a.y + years;
    var d = a.d;
    // 2월 29일 입사 후 평년: 2월 28일을 기념일로 본다
    if (a.m === 2 && d === 29 && !isLeap(y)) d = 28;
    return Date.UTC(y, a.m - 1, d);
  }

  function isLeap(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  /* 근속연수: 만 근속연수 + 남는 기간이 1년 미만이라도 1년으로 본다(소득세법 제48조①) */
  function serviceYears(joinStr, leaveStr) {
    var a = parseDate(joinStr), b = parseDate(leaveStr);
    if (!a || !b) return null;
    var days = daysBetween(a, b);
    if (days <= 0) return { error: "재직기간이 없습니다", days: days };
    var full = b.y - a.y;
    if (anniversary(a, full) > b.t) full -= 1;
    if (full < 0) full = 0;
    var hasRest = anniversary(a, full) < b.t;
    var years = full + (hasRest ? 1 : 0);
    if (years < 1) years = 1;
    return { years: years, fullYears: full, days: days, hasRest: hasRest };
  }

  /* 퇴직소득세 계산
   * pay: 퇴직급여(세전, 원) / nonTax: 비과세 소득 / join, leave: 'YYYY-MM-DD'
   */
  function compute(opts) {
    opts = opts || {};
    var out = { ok: false, reason: "" };
    var sv = serviceYears(opts.join, opts.leave);
    if (!sv) { out.reason = "date"; return out; }
    if (sv.error) { out.reason = "period"; return out; }
    var pay = Number(opts.pay);
    var nonTax = Number(opts.nonTax || 0);
    if (!isFinite(pay) || pay <= 0) { out.reason = "pay"; return out; }
    if (!isFinite(nonTax) || nonTax < 0) nonTax = 0;
    if (nonTax >= pay) { out.reason = "nonTax"; return out; }

    var years = sv.years;
    var income = pay - nonTax;                       // 퇴직소득금액
    var yDed = Math.min(yearsDeduction(years), income); // 제48조②
    var afterY = income - yDed;
    var cvRaw = afterY * 12 / years;                  // 환산급여
    var cv = Math.floor(cvRaw);
    var cDed = Math.floor(convDeduction(cv));         // 환산급여공제
    var base = Math.max(0, cv - cDed);                // 과세표준
    var br = bracketOf(base);
    var convTax = Math.max(0, base * br.rate - br.prog); // 환산산출세액
    var taxRaw = convTax / 12 * years;
    var tax = floor10(taxRaw);                        // 퇴직소득세
    var local = floor10(tax * 0.1);                   // 지방소득세
    var total = tax + local;

    out.ok = true;
    out.years = years;
    out.fullYears = sv.fullYears;
    out.days = sv.days;
    out.pay = pay;
    out.nonTax = nonTax;
    out.income = income;
    out.yearsDed = yDed;
    out.afterYearsDed = afterY;
    out.cv = cv;
    out.cvDed = cDed;
    out.base = base;
    out.rate = br.rate;
    out.prog = br.prog;
    out.convTax = convTax;
    out.tax = tax;
    out.local = local;
    out.total = total;
    out.net = pay - total;
    out.effRate = pay > 0 ? total / pay : 0;
    out.irp = IRP_STEPS.map(function (s) {
      var due = floor10(total * s.ratio);
      return { key: s.key, label: s.label, ratio: s.ratio, cut: s.cut, due: due, saving: total - due };
    });
    return out;
  }

  global.RETAX = {
    BRACKETS: BRACKETS,
    IRP_STEPS: IRP_STEPS,
    yearsDeduction: yearsDeduction,
    convDeduction: convDeduction,
    floor10: floor10,
    serviceYears: serviceYears,
    compute: compute
  };
})(typeof window !== "undefined" ? window : this);
