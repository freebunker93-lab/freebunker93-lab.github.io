/* 2026 금융소득종합과세 계산기 — 계산 엔진 + UI (웹도구 39호)
   근거: 소득세법 제14조·제17조·제47조·제55조·제56조·제57조·제62조·제129조, 지방세법 제93조·제103조의13,
         국민건강보험법 제69조·제71조·제73조, 시행령 제41조·제44조, 시행규칙 제44조·별표 1의2,
         보건복지부고시 제2025-222호, 2026년 보험료율 7.19%·장기요양 0.9448%(13.14%), 한·미 조세조약 제12조.
   기준일 2026-12-25. 참고용 모의 계산 — 세무·법률 자문 아님. */
(function () {
  "use strict";

  var THRESHOLD = 20000000;
  var WITHHOLD_RATE = 0.14;
  var LOCAL_RATE = 0.10;
  var GROSSUP_RATE = 0.10; // 2026.12.31. 이전 지급분 (2027.1.1. 이후 지급분 11%)

  var BRACKETS = [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ];
  var BRACKET_LABELS = ["1,400만원 이하", "1,400만원 초과~5,000만원 이하", "5,000만원 초과~8,800만원 이하",
    "8,800만원 초과~1억 5,000만원 이하", "1억 5,000만원 초과~3억원 이하",
    "3억원 초과~5억원 이하", "5억원 초과~10억원 이하", "10억원 초과"];

  var H_RATE = 0.0719;
  var H_LTC_RATIO = 0.1314;
  var H_LOWER = 20160;
  var H_UPPER = 4591740;
  var H_FINANCIAL_EXEMPT = 10000000;
  var H_OUT_OF_PAY_LIMIT = 20000000;
  var H_MIN_INCOME_MONTHLY = 280000;
  var DEP_INCOME_LIMIT = 20000000;
  var DEP_PROPERTY_LIMIT = 540000000;
  var DEP_PROPERTY_HIGH = 900000000;
  var DEP_HIGH_INCOME_LIMIT = 10000000;
  var BASIC_DEDUCTION_PER_PERSON = 1500000;

  function parseMoney(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return Math.max(0, Math.round(v));
    var s = String(v).replace(/[^0-9]/g, "");
    return s ? parseInt(s, 10) : 0;
  }
  function parseRate(v, dflt) {
    if (v === null || v === undefined || v === "") return dflt;
    var x = parseFloat(String(v).replace(/,/g, ""));
    if (isNaN(x)) return dflt;
    if (x < 0) return 0;
    if (x > 40) return 40;
    return x;
  }
  function floorWon(x) { return Math.floor((x || 0) + 1e-7); }
  function floor10(x) { return Math.floor(((x || 0) + 1e-7) / 10) * 10; }
  function won(n) {
    var v = Math.round(n || 0);
    return v.toLocaleString("ko-KR") + "원";
  }
  function comma(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[^0-9]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function pct(x) {
    var s = (Math.round(x * 100) / 100).toString();
    return s + "%";
  }

  function basicTax(base) {
    base = Math.floor(base || 0);
    if (base <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i][0]) {
        return Math.max(0, Math.floor(base * BRACKETS[i][1] + 1e-6) - BRACKETS[i][2]);
      }
    }
    return 0;
  }
  function bracketIndex(base) {
    base = Math.max(0, Math.floor(base || 0));
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i][0]) return i;
    }
    return BRACKETS.length - 1;
  }
  function salaryDeduction(gross) {
    var g = Math.max(0, Math.floor(gross || 0));
    var d;
    if (g <= 5000000) d = g * 0.70;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.40;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    d = Math.min(d, 20000000, g);
    return Math.floor(d + 1e-6);
  }
  function salaryToIncome(gross) {
    var g = Math.max(0, Math.floor(gross || 0));
    return g - salaryDeduction(g);
  }

  /* ── 핵심 계산 (model.py와 1:1 대응) ─────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var insurance = inp.insurance;
    if (insurance !== "dependent" && insurance !== "employee" && insurance !== "regional") insurance = "employee";
    var kind = inp.healthOtherKind;
    if (kind !== "full" && kind !== "half") kind = "full";

    var interest = parseMoney(inp.interest);
    var divGU = parseMoney(inp.divGU);
    var divNoGU = parseMoney(inp.divNoGU);
    var foreign = parseMoney(inp.foreign);
    var foreignRate = parseRate(inp.foreignRate, 15);
    var other = parseMoney(inp.other);
    var deduct = parseMoney(inp.deduct);
    var propertyTaxBase = parseMoney(inp.propertyTaxBase);
    var healthOtherRaw = inp.healthOther === null || inp.healthOther === undefined ? null : parseMoney(inp.healthOther);
    var healthOther = healthOtherRaw === null ? other : healthOtherRaw;

    var fDom = interest + divGU + divNoGU;
    var fTotal = fDom + foreign;
    var over = fTotal > THRESHOLD;
    var taxable = over || foreign > 0;

    var remaining = Math.max(0, THRESHOLD - (interest + foreign + divNoGU));
    var guExcess = over ? Math.max(0, divGU - remaining) : 0;
    var grossUp = over ? Math.floor(guExcess * GROSSUP_RATE + 1e-6) : 0;
    var fGross = fTotal + grossUp;

    var otherBase = Math.max(0, other - deduct);
    var taxOther = basicTax(otherBase);

    var taxA = 0, taxB = 0, method = "none", sTax = 0;
    if (taxable) {
      taxB = floorWon(fTotal * WITHHOLD_RATE) + taxOther;
      if (over) {
        var baseA = Math.max(0, (fGross - THRESHOLD) + other - deduct);
        taxA = basicTax(baseA) + floorWon(THRESHOLD * WITHHOLD_RATE);
        if (taxA > taxB) { sTax = taxA; method = "aggregate"; }
        else { sTax = taxB; method = "separate"; }
      } else {
        sTax = taxB;
        method = "separate";
      }
    }

    var dividendCredit = 0;
    if (taxable && grossUp > 0) dividendCredit = Math.min(grossUp, Math.max(0, sTax - taxB));
    var afterCredit = sTax - dividendCredit;

    var foreignTaxPaid = floorWon(foreign * foreignRate / 100.0);
    var totalIncome = fGross + other;
    var creditLimit = 0;
    if (foreign > 0 && totalIncome > 0 && afterCredit > 0) {
      creditLimit = Math.floor(afterCredit * foreign / totalIncome + 1e-6);
    }
    var foreignCredit = foreign > 0 ? Math.min(foreignTaxPaid, creditLimit) : 0;
    var finalIncomeTax = afterCredit - foreignCredit;

    var withholdIncome = floorWon(fDom * WITHHOLD_RATE);
    var withholdLocal = floorWon(withholdIncome * LOCAL_RATE);
    var withholdTotal = withholdIncome + withholdLocal;

    var finIncomeTax, finLocalTax, finBurden, extraTotal, extraIncome, extraLocal;
    if (taxable) {
      finIncomeTax = finalIncomeTax - taxOther;
      if (finIncomeTax < 0) finIncomeTax = 0;
      finLocalTax = floorWon(finIncomeTax * LOCAL_RATE);
      finBurden = finIncomeTax + finLocalTax;
      extraTotal = Math.max(0, finBurden - withholdTotal);
      extraIncome = Math.max(0, finIncomeTax - withholdIncome);
      extraLocal = Math.max(0, extraTotal - extraIncome);
    } else {
      finIncomeTax = withholdIncome;
      finLocalTax = withholdLocal;
      finBurden = withholdTotal;
      extraTotal = 0;
      extraIncome = 0;
      extraLocal = 0;
    }

    var marginalPct, marginalLabel;
    if (!taxable) {
      marginalPct = 14;
      marginalLabel = "분리과세 — 원천징수세율 14%(지방세 포함 15.4%)";
    } else if (method === "aggregate") {
      var bi = bracketIndex(Math.max(0, (fGross - THRESHOLD) + other - deduct));
      marginalPct = BRACKETS[bi][1] * 100;
      marginalLabel = BRACKET_LABELS[bi] + " 구간 · " + (Math.round(BRACKETS[bi][1] * 10000) / 100) + "%";
    } else {
      marginalPct = 14;
      marginalLabel = "비교과세 제2호(분리과세 방식) 적용 — 14%";
    }
    var effectiveRate = fTotal > 0 ? Math.round(finBurden / fTotal * 10000) / 100 : 0;

    var finReflect = fDom > H_FINANCIAL_EXEMPT ? fTotal : foreign;
    var otherReflect = kind === "half" ? floorWon(healthOther * 0.5) : healthOther;

    var hType = insurance;
    var healthApplied = false, depStatus = "—", depReason = "";
    var depIncome = 0, depLimit = DEP_INCOME_LIMIT;
    var outOfPayIncome = 0, healthMonthlyIncome = 0, healthPremium = 0, healthLtc = 0;
    var healthMonthlyTotal = 0, healthAnnualTotal = 0, healthCapped = "";
    var healthExcludedFinancial = fDom <= H_FINANCIAL_EXEMPT;

    if (insurance === "dependent") {
      depIncome = fTotal + healthOther;
      var prop = propertyTaxBase;
      depStatus = "유지";
      depReason = "";
      depLimit = DEP_INCOME_LIMIT;
      if (prop > DEP_PROPERTY_HIGH) {
        depStatus = "탈락";
        depReason = "재산세 과세표준 합계가 9억원을 초과 — 소득과 관계없이 피부양자 탈락";
      } else if (prop > DEP_PROPERTY_LIMIT) {
        depLimit = DEP_HIGH_INCOME_LIMIT;
        if (depIncome > DEP_HIGH_INCOME_LIMIT) {
          depStatus = "탈락";
          depReason = "재산세 과표 5.4억원 초과~9억원 이하 구간은 연 소득 1,000만원 이하여야 하는데 초과";
        }
      } else {
        if (depIncome > DEP_INCOME_LIMIT) {
          depStatus = "탈락";
          depReason = "합산소득이 연 2,000만원을 초과";
        }
      }
      if (depStatus === "유지" && depLimit > 0 && depIncome > depLimit * 0.9) {
        depStatus = "주의";
        depReason = "한도(" + depLimit.toLocaleString("ko-KR") + "원)의 90%를 넘었습니다 — 내년 소득 자료 반영 시 탈락 주의";
      }
      var reflectAnnual = finReflect + otherReflect;
      if (depStatus === "탈락") {
        healthApplied = true;
        outOfPayIncome = reflectAnnual;
        var incM = reflectAnnual / 12.0;
        healthMonthlyIncome = Math.floor(incM + 1e-7);
        if (reflectAnnual > 0) {
          var prem;
          if (incM <= H_MIN_INCOME_MONTHLY) { prem = H_LOWER; healthCapped = "하한"; }
          else {
            prem = Math.max(H_LOWER, floorWon(incM * H_RATE));
            if (prem >= H_UPPER) { prem = H_UPPER; healthCapped = "상한"; }
          }
          var ltc = floor10(prem * H_LTC_RATIO);
          healthPremium = prem; healthLtc = ltc;
          healthMonthlyTotal = prem + ltc;
          healthAnnualTotal = (prem + ltc) * 12;
        }
      }
    } else if (insurance === "employee") {
      outOfPayIncome = finReflect + otherReflect;
      if (outOfPayIncome > H_OUT_OF_PAY_LIMIT) {
        healthApplied = true;
        var incM2 = (outOfPayIncome - H_OUT_OF_PAY_LIMIT) / 12.0;
        healthMonthlyIncome = Math.floor(incM2 + 1e-7);
        var prem2 = floorWon(incM2 * H_RATE);
        if (prem2 >= H_UPPER) { prem2 = H_UPPER; healthCapped = "상한"; }
        if (prem2 < 0) prem2 = 0;
        var ltc2 = floor10(prem2 * H_LTC_RATIO);
        healthPremium = prem2; healthLtc = ltc2;
        healthMonthlyTotal = prem2 + ltc2;
        healthAnnualTotal = (prem2 + ltc2) * 12;
      }
    } else {
      var reflectAnnual3 = finReflect + otherReflect;
      outOfPayIncome = reflectAnnual3;
      if (reflectAnnual3 > 0) {
        healthApplied = true;
        var incM3 = reflectAnnual3 / 12.0;
        healthMonthlyIncome = Math.floor(incM3 + 1e-7);
        var prem3;
        if (incM3 <= H_MIN_INCOME_MONTHLY) { prem3 = H_LOWER; healthCapped = "하한"; }
        else {
          prem3 = Math.max(H_LOWER, floorWon(incM3 * H_RATE));
          if (prem3 >= H_UPPER) { prem3 = H_UPPER; healthCapped = "상한"; }
        }
        var ltc3 = floor10(prem3 * H_LTC_RATIO);
        healthPremium = prem3; healthLtc = ltc3;
        healthMonthlyTotal = prem3 + ltc3;
        healthAnnualTotal = (prem3 + ltc3) * 12;
      }
    }

    return {
      valid: true,
      interest: interest, divGU: divGU, divNoGU: divNoGU, foreign: foreign, foreignRate: foreignRate,
      other: other, deduct: deduct,
      fDom: fDom, fTotal: fTotal, overThreshold: over, taxable: taxable,
      guExcess: guExcess, grossUp: grossUp, fGross: fGross,
      otherBase: otherBase, taxOther: taxOther,
      taxA: taxA, taxB: taxB, taxComputed: sTax, method: method,
      dividendCredit: dividendCredit, afterCredit: afterCredit,
      foreignTaxPaid: foreignTaxPaid, foreignCreditLimit: creditLimit, foreignCredit: foreignCredit,
      finalIncomeTax: finalIncomeTax,
      finIncomeTax: finIncomeTax, finLocalTax: finLocalTax, finBurden: finBurden,
      withholdIncome: withholdIncome, withholdLocal: withholdLocal, withholdTotal: withholdTotal,
      extraIncomeTax: extraIncome, extraLocalTax: extraLocal, extraTotal: extraTotal,
      marginalPct: marginalPct, marginalLabel: marginalLabel, effectiveRate: effectiveRate,
      healthType: hType,
      healthApplied: healthApplied, depStatus: depStatus, depReason: depReason,
      depIncome: depIncome, depLimit: depLimit, propertyTaxBase: propertyTaxBase,
      outOfPayIncome: outOfPayIncome, healthMonthlyIncome: healthMonthlyIncome,
      healthPremium: healthPremium, healthLtc: healthLtc,
      healthMonthlyTotal: healthMonthlyTotal, healthAnnualTotal: healthAnnualTotal,
      healthCapped: healthCapped, finReflect: finReflect, otherReflect: otherReflect,
      healthExcludedFinancial: healthExcludedFinancial
    };
  }

  window.FIT = { compute: compute, salaryDeduction: salaryDeduction, salaryToIncome: salaryToIncome, basicTax: basicTax };

  /* ── UI ─────────────────────────────────────────────────────────── */
  var PRESETS = {
    p1: { interest: 0, divGU: 30000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p2: { interest: 0, divGU: 30000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 50000000, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p3: { interest: 10000000, divGU: 15000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 80000000, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p4: { interest: 50000000, divGU: 0, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 20000000, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p5: { interest: 20000000, divGU: 0, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p6: { interest: 20000001, divGU: 0, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p7: { interest: 0, divGU: 0, divNoGU: 0, foreign: 30000000, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p8: { interest: 15000000, divGU: 10000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p9: { interest: 11000000, divGU: 10000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "dependent", propertyTaxBase: 300000000, healthOtherKind: "full" },
    p10: { interest: 0, divGU: 50000000, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 100000000, deduct: 0, insurance: "employee", propertyTaxBase: 0, healthOtherKind: "full" },
    p11: { interest: 9000000, divGU: 0, divNoGU: 0, foreign: 0, foreignRate: 15, mode: "direct", other: 0, deduct: 0, insurance: "dependent", propertyTaxBase: 600000000, healthOtherKind: "full" }
  };
  var DEFAULT_PRESET = "p2";

  function $(id) { return document.getElementById(id); }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function setHTML(id, html) { var el = $(id); if (el) el.innerHTML = html; }

  function readState() {
    var mode = $("mode").value === "simple" ? "simple" : "direct";
    return {
      mode: mode,
      interest: $("interest").value,
      divGU: $("divGU").value,
      divNoGU: $("divNoGU").value,
      foreign: $("foreign").value,
      foreignRate: $("foreignRate").value,
      other: $("other").value,
      deduct: $("deduct").value,
      grossSalary: $("grossSalary").value,
      familyCount: $("familyCount").value,
      healthOtherKind: $("healthOtherKind").value,
      insurance: $("insurance").value,
      propertyTaxBase: $("propertyTaxBase").value
    };
  }

  function buildInput(st) {
    var inp = {
      interest: st.interest, divGU: st.divGU, divNoGU: st.divNoGU, foreign: st.foreign,
      foreignRate: st.foreignRate, insurance: st.insurance, propertyTaxBase: st.propertyTaxBase,
      healthOtherKind: st.healthOtherKind
    };
    if (st.mode === "simple") {
      var gross = parseMoney(st.grossSalary);
      var fam = Math.max(1, Math.min(20, parseMoney(st.familyCount) || 1));
      inp.other = salaryToIncome(gross);
      inp.deduct = BASIC_DEDUCTION_PER_PERSON * fam;
      if (st.insurance === "employee") {
        inp.healthOther = 0;
        inp.healthOtherKind = "half";
      } else if (st.insurance === "dependent") {
        inp.healthOther = gross;
        inp.healthOtherKind = "full";
      } else {
        inp.healthOther = gross;
        inp.healthOtherKind = "half";
      }
      return { inp: inp, gross: gross, fam: fam };
    }
    inp.other = st.other;
    inp.deduct = st.deduct;
    inp.healthOther = parseMoney(st.other);
    return { inp: inp, gross: 0, fam: 0 };
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    $("mode").value = p.mode;
    $("interest").value = comma(p.interest);
    $("divGU").value = comma(p.divGU);
    $("divNoGU").value = comma(p.divNoGU);
    $("foreign").value = comma(p.foreign);
    $("foreignRate").value = p.foreignRate;
    $("other").value = comma(p.other);
    $("deduct").value = comma(p.deduct);
    $("grossSalary").value = "50,000,000";
    $("familyCount").value = "1";
    $("insurance").value = p.insurance;
    $("propertyTaxBase").value = comma(p.propertyTaxBase);
    $("healthOtherKind").value = p.healthOtherKind;
    syncVisibility();
    render();
  }

  function syncVisibility() {
    var mode = $("mode").value === "simple" ? "simple" : "direct";
    $("directWrap").hidden = mode !== "direct";
    $("simpleWrap").hidden = mode !== "simple";
    $("familyWrap").hidden = mode !== "simple";
    $("propertyWrap").hidden = $("insurance").value !== "dependent";
    $("healthKindWrap").hidden = mode === "simple";
  }

  function render() {
    var st = readState();
    var built = buildInput(st);
    var inp = built.inp;
    var r = compute(inp);

    /* 결과 히어로 */
    var cap, big, sub;
    if (!r.taxable) {
      cap = "금융소득종합과세 대상 아님 — 추가 납부 없음 (분리과세 종결)";
      big = "0원";
      sub = "총 금융소득 " + won(r.fTotal) + " ≤ 기준금액 20,000,000원 · 원천징수세율 14% + 지방소득세 1.4% = " + won(r.withholdTotal) + "로 납세의무 종결";
    } else if (!r.overThreshold) {
      cap = "해외 금융소득이 있어 종합과세 대상 — 추가 납부 예상세액";
      big = won(r.extraTotal);
      sub = "총 금융소득 " + won(r.fTotal) + " (2,000만원 이하) · 해외 금융소득 " + won(r.foreign) + "은 국내 원천징수가 없어 종합과세 대상 · 비교과세 제2호 세액 " + won(r.taxComputed) + " · 외국납부세액공제 " + won(r.foreignCredit);
    } else {
      cap = "금융소득종합과세 추가 납부 예상세액 (소득세 + 지방소득세)";
      big = won(r.extraTotal);
      sub = "총 금융소득 " + won(r.fTotal) + " · 기준금액 초과 " + won(r.fTotal - THRESHOLD) + " · " +
        (r.method === "aggregate" ? "비교과세 제1호(종합과세 방식) 적용" : "비교과세 제2호(분리과세 방식) 적용") +
        " · 한계세율 " + pct(r.marginalPct) + " · 이미 원천징수된 세액 " + won(r.withholdTotal);
    }
    setText("resCap", cap);
    setText("resBig", big);
    setText("resSub", sub);
    setText("miniGross", won(r.fTotal));
    setText("miniBurden", won(r.finBurden));
    setText("miniMethod", r.taxable ? (r.method === "aggregate" ? "제1호 종합과세" : "제2호 분리과세") : "분리과세(원천징수)");
    setText("miniMarginal", pct(r.marginalPct));

    /* 메시지 */
    var msg = "";
    if (!r.taxable) {
      msg = "이자·배당 합계가 기준금액 20,000,000원 이하이고 모두 원천징수된 소득이므로 분리과세로 납세의무가 종결됩니다. 원천징수 세액은 소득세 14% + 지방소득세 1.4% = " + won(r.withholdTotal) + "입니다.";
    } else if (!r.overThreshold) {
      msg = "총 금융소득은 2,000만원 이하이지만 국내에서 원천징수되지 않은 해외 금융소득 " + won(r.foreign) + "이 있어 종합소득세 확정신고 대상입니다. 비교과세 제2호(분리과세 방식) 세액 " + won(r.taxB) + "에서 외국납부세액공제 " + won(r.foreignCredit) + "을 빼면 최종 산출세액 " + won(r.finalIncomeTax) + "입니다.";
    } else {
      msg = "총 금융소득 " + won(r.fTotal) + " > 기준금액 20,000,000원 → 초과분 " + won(r.fTotal - THRESHOLD) + "을 다른 종합소득과 합산합니다. " +
        "비교과세: 제1호(종합과세 방식) " + won(r.taxA) + " vs 제2호(분리과세 방식) " + won(r.taxB) + " → 큰 금액 " + won(r.taxComputed) + " 적용 · " +
        "배당세액공제 " + won(r.dividendCredit) + (r.foreign > 0 ? " · 외국납부세액공제 " + won(r.foreignCredit) : "") +
        " → 최종 산출세액 " + won(r.finalIncomeTax) + " · 이미 원천징수된 세액 " + won(r.withholdTotal) + "을 빼면 추가 납부 " + won(r.extraTotal) + "." +
        (r.extraTotal === 0 ? " 다른 종합소득이 적어 비교과세 하한(14%)에 걸려 추가 납부가 없습니다." : "");
    }
    setText("resMsg", msg);

    /* 카드 3 */
    setText("cardA_total", won(r.withholdTotal));
    setText("cardA_sub", "국내 금융소득 " + won(r.fDom) + " × 15.4% (소득세 14% + 지방소득세 1.4%)" +
      (r.foreign > 0 ? " · 해외 원천징수 " + won(r.foreignTaxPaid) + "(" + pct(r.foreignRate) + ")은 별도" : ""));
    setText("cardB_total", won(r.finBurden));
    setText("cardB_sub", "금융소득 몫 소득세 " + won(r.finIncomeTax) + " + 지방소득세 " + won(r.finLocalTax) + " · 실효세율 " + pct(r.effectiveRate));
    setText("cardC_total", won(r.extraTotal));
    setText("cardC_sub", "소득세 " + won(r.extraIncomeTax) + " + 지방소득세 " + won(r.extraLocalTax) + " · 다음 해 5월 확정신고 납부");
    var cCard = $("cardC");
    if (cCard) { cCard.classList.toggle("sum", r.extraTotal > 0); }

    /* 비교과세 구조 */
    setText("cmpA", r.overThreshold ? won(r.taxA) : "해당 없음");
    setText("cmpA_sub", "기본세율 × (초과분 " + won(Math.max(0, r.fGross - THRESHOLD) + r.other - r.deduct) + ") + 2,000만원 × 14%");
    setText("cmpB", won(r.taxB));
    setText("cmpB_sub", "금융소득 " + won(r.fTotal) + " × 14% + 다른 소득 산출세액 " + won(r.taxOther));
    setText("cmpBig", r.taxable ? won(r.taxComputed) : "—");
    setText("cmpBig_sub", r.taxable ? (r.method === "aggregate" ? "제1호(종합과세 방식) 채택" : "제2호(분리과세 방식) 채택") : "종합과세 대상 아님");
    setText("cmpCredit", won(r.dividendCredit));
    setText("cmpCredit_sub", "배당가산액 " + won(r.grossUp) + " vs (산출세액 − 제2호 세액) " + won(Math.max(0, r.taxComputed - r.taxB)) + " 중 작은 금액");
    setText("cmpForeign", won(r.foreignCredit));
    setText("cmpForeign_sub", "해외 원천징수 " + won(r.foreignTaxPaid) + " vs 한도(산출세액 × 국외소득/종합소득금액) " + won(r.foreignCreditLimit) + " 중 작은 금액");
    setText("cmpFinal", won(r.finalIncomeTax));
    setText("cmpFinal_sub", "산출세액 " + won(r.taxComputed) + " − 배당세액공제 " + won(r.dividendCredit) + " − 외국납부세액공제 " + won(r.foreignCredit));

    /* 계산 내역 */
    var rows = [];
    function row(k, v, cls) { rows.push("<tr" + (cls ? " class=\"" + cls + "\"" : "") + "><th>" + k + "</th><td class=\"num\">" + v + "</td></tr>"); }
    row("국내 이자소득", won(r.interest));
    row("국내 배당소득 (배당가산 대상)", won(r.divGU));
    row("국내 배당소득 (배당가산 비대상)", won(r.divNoGU));
    row("해외 이자·배당소득 (원화 환산 · 해외 원천징수 " + pct(r.foreignRate) + ")", won(r.foreign));
    row("금융소득 합계 (배당가산 전)", won(r.fTotal));
    row("종합과세 판정 (기준금액 20,000,000원)", r.taxable ? (r.overThreshold ? "초과 → 종합과세 대상" : "이하이나 해외 금융소득(원천징수 없음) → 종합과세 대상") : "이하 · 분리과세 종결");
    row("기준금액 초과분", won(Math.max(0, r.fTotal - THRESHOLD)));
    row("배당가산액 (가산대상 배당 초과분 " + won(r.guExcess) + " × 10%)", won(r.grossUp));
    row("종합과세 금융소득금액 (가산 후)", won(r.fGross));
    row("다른 종합소득금액", won(r.other));
    row("종합소득공제", won(r.deduct));
    row("다른 종합소득 과세표준", won(r.otherBase));
    row("다른 종합소득만의 산출세액", won(r.taxOther));
    row("제1호(종합과세 방식) 세액", r.overThreshold ? won(r.taxA) : "해당 없음");
    row("제2호(분리과세 방식) 세액", r.taxable ? won(r.taxB) : "해당 없음");
    row("적용 산출세액 (①·② 중 큰 금액)", r.taxable ? won(r.taxComputed) : "—");
    row("배당세액공제", won(r.dividendCredit));
    row("외국납부세액공제", won(r.foreignCredit));
    row("최종 소득세 산출세액", r.taxable ? won(r.finalIncomeTax) : "—");
    row("금융소득 몫 소득세", won(r.finIncomeTax));
    row("금융소득 몫 지방소득세", won(r.finLocalTax));
    row("금융소득 최종 부담 (소득세+지방소득세)", won(r.finBurden));
    row("이미 원천징수된 세액 (14% + 1.4%)", won(r.withholdTotal));
    row("추가 납부 소득세", won(r.extraIncomeTax));
    row("추가 납부 지방소득세", won(r.extraLocalTax));
    row("추가 납부 합계", won(r.extraTotal), "total-row");
    row("한계세율", pct(r.marginalPct) + " · " + r.marginalLabel);
    row("금융소득 실효세율 (지방세 포함)", pct(r.effectiveRate));
    setHTML("detailBody", rows.join(""));

    /* 기본세율표 현재 구간 강조 */
    var hl = -1;
    if (r.taxable) {
      hl = bracketIndex(r.overThreshold ? Math.max(0, (r.fGross - THRESHOLD) + r.other - r.deduct) : Math.max(0, r.other - r.deduct));
    }
    var trs = document.querySelectorAll("#bracketTable tbody tr");
    for (var i = 0; i < trs.length; i++) {
      trs[i].classList.toggle("on", i === hl);
    }

    /* 건강보험 */
    renderHealth(r, inp, st, built);
  }

  function renderHealth(r, inp, st, built) {
    var cap, big, sub;
    if (r.healthType === "dependent") {
      cap = "피부양자 자격 판정 (국민건강보험법 시행규칙 별표 1의2)";
      big = r.depStatus === "탈락" ? "탈락 주의" : (r.depStatus === "주의" ? "유지 (한도 임박)" : "유지");
      if (r.depStatus === "탈락") {
        sub = r.depReason + " · 탈락 시 지역가입자로 전환되어 소득·재산 기준 보험료가 부과됩니다.";
      } else if (r.depStatus === "주의") {
        sub = r.depReason;
      } else {
        sub = "합산소득 " + won(r.depIncome) + " ≤ 기준 " + won(r.depLimit) + " · 재산세 과표 " + won(r.propertyTaxBase) + (r.propertyTaxBase > DEP_PROPERTY_LIMIT ? " (5.4억 초과~9억 이하 구간: 소득 1,000만원 이하)" : " (5.4억원 이하)");
      }
    } else if (r.healthType === "employee") {
      cap = "직장가입자 보수 외 소득월액보험료 (2026년 7.19% · 전액 본인 부담)";
      big = r.healthApplied ? won(r.healthMonthlyTotal) + " / 월" : "추가 부담 없음";
      if (r.healthApplied) {
        sub = "보수 외 소득 " + won(r.outOfPayIncome) + " − 2,000만원 = " + won(r.outOfPayIncome - H_OUT_OF_PAY_LIMIT) + " ÷ 12 = 소득월액 " + won(r.healthMonthlyIncome) + " × 7.19% → 건강보험료 " + won(r.healthPremium) + " + 장기요양 " + won(r.healthLtc) + " (연 " + won(r.healthAnnualTotal) + ")";
      } else {
        sub = "보수 외 소득 " + won(r.outOfPayIncome) + " ≤ 2,000만원 → 보수 외 소득월액보험료 0원" +
          (r.healthExcludedFinancial ? " (원천징수된 이자·배당 " + won(r.fDom) + "은 1,000만원 이하로 보수 외 소득 합산 제외)" : "");
      }
    } else {
      cap = "지역가입자 소득분 보험료 (2026년 7.19% · 재산분 별도)";
      big = r.healthApplied ? won(r.healthMonthlyTotal) + " / 월" : "소득분 없음";
      if (r.healthApplied) {
        sub = "반영 소득 " + won(r.outOfPayIncome) + " ÷ 12 = 소득월액 " + won(r.healthMonthlyIncome) + " → 건강보험료 " + won(r.healthPremium) + (r.healthCapped ? " (" + r.healthCapped + " 적용)" : "") + " + 장기요양 " + won(r.healthLtc) + " (연 " + won(r.healthAnnualTotal) + "). 재산분은 건강보험료 계산기에서 함께 확인하세요.";
      } else {
        sub = "반영 소득 0원 — 이자·배당이 1,000만원 이하이면 보험료 소득월액에 합산되지 않습니다. 재산분은 별도 부과됩니다.";
      }
    }
    setText("healthCap", cap);
    setText("healthBig", big);
    setText("healthSub", sub);

    var rows = [];
    function hrow(k, v, note) { rows.push("<tr><th>" + k + "</th><td>" + v + "</td><td class=\"hnote\">" + (note || "") + "</td></tr>"); }
    if (r.healthType === "dependent") {
      hrow("합산소득 (이자·배당 + 다른 소득)", won(r.depIncome), "기준 " + won(r.depLimit) + " 이하 (별표 1의2 제1호 가목)");
      hrow("재산세 과세표준 합계", won(r.propertyTaxBase), r.propertyTaxBase > DEP_PROPERTY_HIGH ? "9억 초과 → 무조건 탈락" : (r.propertyTaxBase > DEP_PROPERTY_LIMIT ? "5.4억 초과~9억 이하 → 소득 1,000만원 이하" : "5.4억원 이하 → 충족"));
      hrow("판정", r.depStatus === "—" ? "—" : (r.depStatus === "탈락" ? "탈락" : (r.depStatus === "주의" ? "유지 (한도 임박)" : "유지")), r.depReason || "부양요건(관계·소득·동거 등)은 별도 충족 필요");
      if (r.healthApplied) {
        hrow("탈락 시 지역가입자 소득분 — 반영 소득", won(r.outOfPayIncome), (r.healthExcludedFinancial ? "분리과세 금융소득 1,000만원 이하 → 미합산" : "이자·배당 1,000만원 초과 → 전액 반영") + " · 근로·연금 50%");
        hrow("소득월액", won(r.healthMonthlyIncome), "반영 소득 ÷ 12 (28만원 이하면 하한 20,160원)");
        hrow("월 건강보험료 (소득분)", won(r.healthPremium) + (r.healthCapped ? " (" + r.healthCapped + ")" : ""), "소득월액 × 7.19%");
        hrow("월 장기요양보험료", won(r.healthLtc), "건강보험료 × 13.14% (10원 미만 절사)");
        hrow("월 합계 (소득분)", won(r.healthMonthlyTotal), "연 " + won(r.healthAnnualTotal) + " · 재산분 별도");
      }
    } else if (r.healthType === "employee") {
      hrow("보수 외 소득 (연)", won(r.outOfPayIncome), "이자·배당 " + (r.healthExcludedFinancial ? "1,000만원 이하 → 합산 제외" : "1,000만원 초과 → 전액 반영") + " + 다른 소득 평가액 " + won(r.otherReflect));
      hrow("공제금액", won(H_OUT_OF_PAY_LIMIT), "국민건강보험법 시행령 제41조 제4항");
      hrow("2,000만원 초과 여부", r.healthApplied ? "초과 → 부과" : "이하 → 0원", "");
      hrow("보수 외 소득월액", r.healthApplied ? won(r.healthMonthlyIncome) : "—", "(연간 보수 외 소득 − 2,000만원) ÷ 12");
      hrow("월 건강보험료", won(r.healthPremium), "소득월액 × 7.19% · 상한 4,591,740원" + (r.healthCapped ? " (" + r.healthCapped + ")" : ""));
      hrow("월 장기요양보험료", won(r.healthLtc), "건강보험료 × 13.14% (10원 미만 절사)");
      hrow("월 합계 (전액 본인 부담)", won(r.healthMonthlyTotal), "연 " + won(r.healthAnnualTotal));
    } else {
      hrow("반영 소득 (연)", won(r.outOfPayIncome), "이자·배당 " + (r.healthExcludedFinancial ? "1,000만원 이하 → 제외" : "1,000만원 초과 → 전액") + " + 다른 소득 평가액 " + won(r.otherReflect));
      hrow("소득월액", r.healthApplied ? won(r.healthMonthlyIncome) : "—", "반영 소득 ÷ 12");
      hrow("월 건강보험료 (소득분)", won(r.healthPremium) + (r.healthCapped ? " (" + r.healthCapped + ")" : ""), "소득월액 × 7.19% · 하한 20,160원 · 상한 4,591,740원");
      hrow("월 장기요양보험료", won(r.healthLtc), "건강보험료 × 13.14% (10원 미만 절사)");
      hrow("월 합계 (소득분)", won(r.healthMonthlyTotal), "연 " + won(r.healthAnnualTotal) + " · 재산분은 별도(건강보험료 계산기)");
    }
    setHTML("healthBody", rows.join(""));
  }

  /* CSV */
  function csvRows() {
    var st = readState();
    var built = buildInput(st);
    var r = compute(built.inp);
    var lines = [];
    lines.push(["항목", "값"]);
    lines.push(["총 금융소득(원)", r.fTotal]);
    lines.push(["국내 이자소득(원)", r.interest]);
    lines.push(["국내 배당(가산 대상)(원)", r.divGU]);
    lines.push(["국내 배당(가산 비대상)(원)", r.divNoGU]);
    lines.push(["해외 이자·배당(원)", r.foreign]);
    lines.push(["해외 원천징수세율(%)", r.foreignRate]);
    lines.push(["종합과세 대상", r.taxable ? "Y" : "N"]);
    lines.push(["배당가산액(원)", r.grossUp]);
    lines.push(["제1호 종합과세 방식 세액(원)", r.taxA]);
    lines.push(["제2호 분리과세 방식 세액(원)", r.taxB]);
    lines.push(["적용 산출세액(원)", r.taxComputed]);
    lines.push(["배당세액공제(원)", r.dividendCredit]);
    lines.push(["외국납부세액공제(원)", r.foreignCredit]);
    lines.push(["최종 소득세 산출세액(원)", r.finalIncomeTax]);
    lines.push(["금융소득 최종 부담(소득세+지방세)(원)", r.finBurden]);
    lines.push(["이미 원천징수된 세액(원)", r.withholdTotal]);
    lines.push(["추가 납부 소득세(원)", r.extraIncomeTax]);
    lines.push(["추가 납부 지방소득세(원)", r.extraLocalTax]);
    lines.push(["추가 납부 합계(원)", r.extraTotal]);
    lines.push(["한계세율(%)", r.marginalPct]);
    lines.push(["실효세율(%)", r.effectiveRate]);
    lines.push(["건강보험 가입유형", r.healthType === "dependent" ? "피부양자" : (r.healthType === "employee" ? "직장가입자" : "지역가입자")]);
    if (r.healthType === "dependent") {
      lines.push(["피부양자 판정", r.depStatus]);
      lines.push(["피부양자 합산소득(원)", r.depIncome]);
    }
    lines.push(["건강보험 월 부담(원)", r.healthMonthlyTotal]);
    lines.push(["건강보험 연 부담(원)", r.healthAnnualTotal]);
    lines.push(["기준일", "2026-12-25"]);
    lines.push(["근거", "소득세법 제14조·제17조·제47조·제55조·제56조·제57조·제62조·제129조, 지방세법 제93조·제103조의13, 국민건강보험법 제71조·시행령 제41조·시행규칙 제44조·별표 1의2, 보건복지부고시 제2025-222호"]);
    lines.push(["안내", "참고용 모의 계산 — 세무·법률 자문 아님"]);
    return lines;
  }

  function downloadCsv() {
    var lines = csvRows();
    var text = lines.map(function (l) { return l.map(function (c) { var s = String(c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(","); }).join("\r\n");
    var blob = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "financial-income-tax-2026.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function init() {
    var presets = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });
    var ids = ["interest", "divGU", "divNoGU", "foreign", "other", "deduct", "propertyTaxBase", "grossSalary"];
    ids.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("input", function () {
        var pos = el.selectionStart;
        var before = el.value.length;
        el.value = comma(el.value);
        var after = el.value.length;
        try { el.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
        render();
      });
    });
    ["foreignRate", "familyCount"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("input", render);
    });
    ["mode", "insurance", "healthOtherKind"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("change", function () { syncVisibility(); render(); });
    });
    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);
    applyPreset(DEFAULT_PRESET);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
