/* 2026 스트레스 DSR(3단계) 주담대·신용대출 한도 계산기 — core + UI (웹도구 38호)
 * 근거(2026-12-24 기준):
 *   금융위원회 보도자료 「3단계 스트레스 DSR 시행방안 확정·발표」(2025.5.20)
 *   금융위원회 보도자료 「주택시장 안정화 대책 관련 긴급 가계부채 점검회의」(2025.10.15) — 수도권·규제지역 주담대 ST금리 하한 3.0%
 *   금융위원회 「2025년 11월중 가계대출 동향 및 가계부채 점검회의」(2025.12.10) — 2026년 상반기 지방 주담대 2단계
 *   금융위원회 공고 제2025-389호·제2025-954호·제2026-362호·제2026-848호 — 3단계 스트레스 DSR 행정지도
 *   은행연합회 「26년 하반기 스트레스 DSR 운영방안」(2026.6.30) — 지방 주담대 2단계(’26.7.1~12.31)
 *   은행업감독규정 [별표 6] (DSR 40%) · 은행업감독업무시행세칙 [별표 18] 표 3(부채산정방식)
 *   상호저축은행업감독규정 [별표 5] (DSR 50%)
 */
(function () {
  "use strict";

  var EOK = 100000000;
  var CODE = "stress-dsr";

  // 스트레스 금리 하한(2026년 하반기~현행 기준, %p)
  var BASE_RATE = { metro: 3.0, local: 1.5, other: 1.5 };
  // 기본 적용비율(3단계 100%, 지방 주담대 2단계 50%)
  var BASIC_RATIO = { metro: 1.0, local: 0.5, other: 1.0 };
  // 대출유형별 적용비율 (주담대): [변동형, 5년미만, 30%미만, 30~50%, 50~70%, 70%이상]
  var RATIO_MIXED_3 = [1.0, 1.0, 0.8, 0.6, 0.4, 0];
  var RATIO_PERIODIC_3 = [1.0, 1.0, 0.4, 0.3, 0.2, 0];
  var RATIO_MIXED_2 = [1.0, 1.0, 0.6, 0.4, 0.2, 0];
  var RATIO_PERIODIC_2 = [1.0, 1.0, 0.3, 0.2, 0.1, 0];
  // 신용대출·기타대출
  var RATIO_CREDIT = { variable: 1.0, fixed3to5: 0.6, fixed5plus: 0 };

  var BUCKET_LABELS = [
    "변동형 — 100%",
    "고정금리 기간·금리변동주기 5년 미만 — 100%",
    "만기 대비 비중 30% 미만",
    "만기 대비 비중 30~50%",
    "만기 대비 비중 50~70%",
    "만기 대비 비중 70% 이상 — 스트레스 금리 미적용"
  ];

  var PRESETS = {
    p1: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "variable", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p2: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "local", loanType: "mortgage", rateType: "variable", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p3: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "mixed", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p4: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "mixed", fixedYears: 10, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p5: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "periodic", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p6: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "mixed", fixedYears: 21, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "bank" },
    p7: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "variable", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "annuity", sector: "nonbank" },
    p8: { income: 80000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "credit", rateType: "variable", fixedYears: 5, termYears: 5, contractRate: 6.5, repay: "annuity", sector: "bank" },
    p9: { income: 80000000, exMortgage: 9000000, exCredit: 3000000, exOther: 1200000, exCreditBalance: 40000000, region: "metro", loanType: "mortgage", rateType: "variable", fixedYears: 5, termYears: 30, contractRate: 4.8, repay: "equalPrincipal", sector: "bank" },
    p10: { income: 60000000, exMortgage: 0, exCredit: 0, exOther: 0, exCreditBalance: 0, region: "metro", loanType: "mortgage", rateType: "variable", fixedYears: 5, termYears: 30, contractRate: 4.5, repay: "bullet", sector: "bank" }
  };

  function parseMoney(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return Math.floor(v);
    var d = String(v).replace(/[^0-9]/g, "");
    return d ? parseInt(d, 10) : 0;
  }
  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "") return dflt;
    var n = parseFloat(String(v).replace(/,/g, ""));
    return isFinite(n) ? n : dflt;
  }
  function round4(x) { return Math.round(x * 10000) / 10000; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function round1(x) { return Math.round(x * 10) / 10; }
  function round0(x) { return Math.round(x); }
  function downMan(x) { return Math.floor((x + 1e-6) / 10000) * 10000; }

  function norm(inp) {
    inp = inp || {};
    var loanType = inp.loanType || "mortgage";
    var rateType = inp.rateType || (loanType === "mortgage" ? "variable" : "variable");
    if (loanType === "mortgage") {
      if (["variable", "mixed", "periodic"].indexOf(rateType) < 0) rateType = "variable";
    } else {
      if (["variable", "fixed3to5", "fixed5plus"].indexOf(rateType) < 0) rateType = "variable";
    }
    return {
      income: parseMoney(inp.income),
      exMortgage: parseMoney(inp.exMortgage),
      exCredit: parseMoney(inp.exCredit),
      exOther: parseMoney(inp.exOther),
      exCreditBalance: parseMoney(inp.exCreditBalance),
      region: inp.region === "local" ? "local" : "metro",
      loanType: ["mortgage", "credit", "other"].indexOf(loanType) >= 0 ? loanType : "mortgage",
      rateType: rateType,
      fixedYears: parseNum(inp.fixedYears, 5),
      termYears: parseNum(inp.termYears, 30),
      contractRate: parseNum(inp.contractRate, 4.5),
      repay: ["annuity", "equalPrincipal", "bullet"].indexOf(inp.repay) >= 0 ? inp.repay : "annuity",
      sector: inp.sector === "nonbank" ? "nonbank" : "bank"
    };
  }

  // 주담대 금리유형 버킷: 0=변동형, 1=5년미만, 2=30%미만, 3=30~50%, 4=50~70%, 5=70%이상
  function bucketIndex(rateType, fixedYears, termYears) {
    if (rateType === "variable") return 0;
    if (!(termYears > 0)) return 0;
    if (fixedYears < 5) return 1;
    var w = fixedYears / termYears;
    if (w < 0.30) return 2;
    if (w < 0.50) return 3;
    if (w < 0.70) return 4;
    return 5;
  }

  // 대출유형별 적용비율 (0~1)
  function typeRatioOf(loanType, region, rateType, fixedYears, termYears) {
    if (loanType === "mortgage") {
      var b = bucketIndex(rateType, fixedYears, termYears);
      var tbl = region === "local"
        ? (rateType === "periodic" ? RATIO_PERIODIC_2 : RATIO_MIXED_2)
        : (rateType === "periodic" ? RATIO_PERIODIC_3 : RATIO_MIXED_3);
      if (rateType === "variable") return 1.0;
      return tbl[b];
    }
    return RATIO_CREDIT[rateType] !== undefined ? RATIO_CREDIT[rateType] : 1.0;
  }

  // ── 상환 계산 ────────────────────────────────────────────────
  function annuityMonthly(P, ratePct, years) {
    var i = ratePct / 100 / 12, n = Math.round(years * 12);
    if (n <= 0) return 0;
    if (i === 0) return P / n;
    return P * i / (1 - Math.pow(1 + i, -n));
  }
  function annuityAnnual(P, ratePct, years) {
    return annuityMonthly(P, ratePct, years) * 12;
  }
  function equalPrincipalYear1(P, ratePct, years) {
    var r = ratePct / 100, n = Math.round(years * 12);
    if (n <= 0) return 0;
    var pm = P / n, interest = 0;
    for (var m = 0; m < 12; m++) {
      var bal = P - pm * m;
      interest += bal * r / 12;
    }
    return pm * 12 + interest;
  }
  // DSR 산정 연간 원리금 (은행업감독업무시행세칙 별표18 표3 반영)
  function dsrAnnual(P, ratePct, years, repay, loanType) {
    var r = ratePct / 100;
    if (loanType === "mortgage") {
      if (repay === "annuity") return annuityAnnual(P, ratePct, years);
      if (repay === "equalPrincipal") return equalPrincipalYear1(P, ratePct, years);
      var d = Math.min(years, 10); // 원금 일시상환: 대출총액 ÷ 대출기간(최대 10년) + 이자
      return P / d + P * r;
    }
    if (loanType === "credit") {
      var cd = repay === "bullet" ? 5 : Math.min(Math.max(years, 5), 10); // 분할상환 외 5년 / 분할상환 약정만기 5~10년
      return P / cd + P * r;
    }
    // 기타대출: 향후 1년간 실제 상환액
    if (repay === "annuity") return annuityAnnual(P, ratePct, years);
    if (repay === "equalPrincipal") return equalPrincipalYear1(P, ratePct, years);
    return P * r;
  }
  // 월 상환액(표시용): 원리금균등=월 납입액, 원금균등=1회차, 만기일시=월 이자
  function monthlyPay(P, ratePct, years, repay) {
    var r = ratePct / 100, n = Math.round(years * 12);
    if (n <= 0) return 0;
    if (repay === "annuity") return annuityMonthly(P, ratePct, years);
    if (repay === "equalPrincipal") return P / n + P * r / 12;
    return P * r / 12;
  }
  // 연간 원리금 여력 → 최대 원금 역산
  function invertLimit(capacity, ratePct, years, repay, loanType) {
    if (!(capacity > 0)) return 0;
    var r = ratePct / 100;
    if (loanType === "credit") {
      var cd = repay === "bullet" ? 5 : Math.min(Math.max(years, 5), 10);
      return capacity / (1 / cd + r);
    }
    if (loanType === "mortgage") {
      if (repay === "annuity") {
        var i = ratePct / 100 / 12, n = Math.round(years * 12);
        if (n <= 0) return 0;
        if (i === 0) return capacity / 12 * n;
        return (capacity / 12) * (1 - Math.pow(1 + i, -n)) / i;
      }
      if (repay === "equalPrincipal") {
        var n2 = Math.round(years * 12);
        if (n2 <= 0) return 0;
        return capacity / (1 / years + r * (1 - 5.5 / n2));
      }
      var d = Math.min(years, 10);
      return capacity / (1 / d + r);
    }
    // 기타대출
    if (repay === "annuity") {
      var i3 = ratePct / 100 / 12, n3 = Math.round(years * 12);
      if (n3 <= 0) return 0;
      if (i3 === 0) return capacity / 12 * n3;
      return (capacity / 12) * (1 - Math.pow(1 + i3, -n3)) / i3;
    }
    if (repay === "equalPrincipal") {
      var n4 = Math.round(years * 12);
      if (n4 <= 0) return 0;
      return capacity / (1 / years + r * (1 - 5.5 / n4));
    }
    return r > 0 ? capacity / r : 0; // 향후 1년 이자만 반영
  }

  function compute(inp) {
    var n = norm(inp);
    var existingAnnual = n.exMortgage + n.exCredit + n.exOther;
    var limitRatePct = n.sector === "nonbank" ? 50 : 40;
    var capacity = Math.floor(n.income * limitRatePct / 100) - existingAnnual;

    var out = {
      valid: n.income > 0 && n.termYears > 0 && n.termYears <= 60 && n.contractRate >= 0 && n.contractRate <= 30,
      income: n.income,
      existingAnnual: existingAnnual,
      limitRatePct: limitRatePct,
      capacity: capacity > 0 ? capacity : 0,
      capacityRaw: capacity,
      stressApplies: false,
      baseStressRate: 0,
      basicRatioPct: 0,
      typeRatioPct: 0,
      addRate: 0,
      examRate: 0,
      bucketIndex: 0,
      bucketLabel: "",
      thresholdMet: false,
      thresholdRequired: n.loanType === "credit",
      limit: 0,
      limitNoStress: 0,
      reduction: 0,
      reductionPct: 0,
      monthlyActual: 0,
      monthlyStress: 0,
      dsrAnnualStress: 0,
      dsrAtLimit: 0,
      monthlyLabel: "월 상환액"
    };
    if (!out.valid) return out;

    // 스트레스 금리 기준·기본 적용비율·유형별 적용비율
    var base, basic, ratio;
    if (n.loanType === "mortgage") {
      base = n.region === "local" ? BASE_RATE.local : BASE_RATE.metro;
      basic = n.region === "local" ? BASIC_RATIO.local : BASIC_RATIO.metro;
      ratio = typeRatioOf("mortgage", n.region, n.rateType, n.fixedYears, n.termYears);
      out.bucketIndex = bucketIndex(n.rateType, n.fixedYears, n.termYears);
      out.bucketLabel = n.rateType === "variable" ? BUCKET_LABELS[0] : BUCKET_LABELS[out.bucketIndex] + (n.rateType === "periodic" ? " (주기형)" : " (혼합형)");
    } else {
      base = BASE_RATE.other;
      basic = BASIC_RATIO.other;
      ratio = typeRatioOf(n.loanType, n.region, n.rateType, n.fixedYears, n.termYears);
      out.bucketIndex = 0;
      out.bucketLabel = n.rateType === "variable" ? "변동형·그 외 — 100%" : (n.rateType === "fixed3to5" ? "만기 3~5년 고정금리 — 60%" : "만기 5년 이상 고정금리 — 0%");
    }
    out.baseStressRate = base;
    out.basicRatioPct = Math.round(basic * 100);
    out.typeRatioPct = Math.round(ratio * 100);
    var addRate = round4(base * basic * ratio);

    // 단순 DSR(스트레스 미적용) 한도
    var limitNoStressRaw = invertLimit(capacity, n.contractRate, n.termYears, n.repay, n.loanType);
    var limitNoStress = downMan(limitNoStressRaw);

    var applies;
    if (n.loanType === "credit") {
      // 신용대출은 신용대출 총 잔액(기존 + 신청 한도)이 1억원을 초과할 때만 스트레스 금리 부과
      out.thresholdMet = (n.exCreditBalance + limitNoStress) > EOK;
      applies = out.thresholdMet && ratio > 0;
    } else {
      applies = ratio > 0;
    }
    out.stressApplies = applies;
    addRate = applies ? addRate : 0;
    out.addRate = addRate;
    out.examRate = round4(n.contractRate + addRate);

    var limitRaw = invertLimit(capacity, out.examRate, n.termYears, n.repay, n.loanType);
    var limit = downMan(limitRaw);
    out.limitNoStress = limitNoStress;
    out.limit = limit;
    out.reduction = limitNoStress > limit ? limitNoStress - limit : 0;
    out.reductionPct = limitNoStress > 0 ? round1(out.reduction / limitNoStress * 100) : 0;

    if (limit > 0) {
      out.monthlyActual = round0(monthlyPay(limit, n.contractRate, n.termYears, n.repay));
      out.monthlyStress = round0(monthlyPay(limit, out.examRate, n.termYears, n.repay));
      out.dsrAnnualStress = round0(dsrAnnual(limit, out.examRate, n.termYears, n.repay, n.loanType));
      out.dsrAtLimit = round2((existingAnnual + dsrAnnual(limit, out.examRate, n.termYears, n.repay, n.loanType)) / n.income * 100);
    }
    out.monthlyLabel = n.repay === "annuity" ? "월 상환액" : (n.repay === "equalPrincipal" ? "1회차 월 상환액" : "월 이자");
    return out;
  }

  // 같은 조건에서 지역·금리유형별 주담대 한도 비교 (참고용 6행)
  function compare(inp) {
    var n = norm(inp);
    var rows = [
      { key: "m_metro_var", label: "수도권·규제지역 주담대 · 변동형", region: "metro", rateType: "variable", fixedYears: 5 },
      { key: "m_metro_mix5", label: "수도권·규제지역 주담대 · 혼합형(고정 5년)", region: "metro", rateType: "mixed", fixedYears: 5 },
      { key: "m_metro_mix10", label: "수도권·규제지역 주담대 · 혼합형(고정 10년)", region: "metro", rateType: "mixed", fixedYears: 10 },
      { key: "m_metro_per5", label: "수도권·규제지역 주담대 · 주기형(변동주기 5년)", region: "metro", rateType: "periodic", fixedYears: 5 },
      { key: "m_local_var", label: "지방(규제지역 外) 주담대 · 변동형", region: "local", rateType: "variable", fixedYears: 5 },
      { key: "m_local_mix5", label: "지방(규제지역 外) 주담대 · 혼합형(고정 5년)", region: "local", rateType: "mixed", fixedYears: 5 }
    ];
    var res = [];
    for (var k = 0; k < rows.length; k++) {
      var r = rows[k];
      var c = compute({
        income: n.income, exMortgage: n.exMortgage, exCredit: n.exCredit, exOther: n.exOther,
        exCreditBalance: n.exCreditBalance, region: r.region, loanType: "mortgage", rateType: r.rateType,
        fixedYears: r.fixedYears, termYears: n.termYears, contractRate: n.contractRate,
        repay: n.repay, sector: n.sector
      });
      res.push({
        key: r.key, label: r.label, addRate: c.addRate, examRate: c.examRate,
        typeRatioPct: c.typeRatioPct, limit: c.limit, reduction: c.reduction, reductionPct: c.reductionPct
      });
    }
    return { valid: n.income > 0 && n.termYears > 0, rows: res, limitNoStress: res.length ? compute({
      income: n.income, exMortgage: n.exMortgage, exCredit: n.exCredit, exOther: n.exOther,
      exCreditBalance: n.exCreditBalance, region: n.region, loanType: "mortgage", rateType: "variable",
      fixedYears: 5, termYears: n.termYears, contractRate: n.contractRate, repay: n.repay, sector: n.sector
    }).limitNoStress : 0 };
  }

  // ── UI ────────────────────────────────────────────────────────
  function fmt(n) { return (n || 0).toLocaleString("ko-KR"); }
  function won(n) { return fmt(n) + "원"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function pct(x, d) {
    var v = d === 0 ? String(x) : Number(x).toFixed(d);
    return v + "%";
  }
  function rateStr(x) {
    var v = Math.round(x * 100) / 100;
    return (v % 1 === 0 ? v.toFixed(1) : String(v)) + "%";
  }
  function manwon(n) {
    // 원 → "1억 2,345만원" 형태 요약 (표시용)
    if (!n) return "0원";
    var eok = Math.floor(n / EOK);
    var man = Math.floor((n % EOK) / 10000);
    var s = "";
    if (eok > 0) s += fmt(eok) + "억 ";
    if (man > 0 || eok === 0) s += fmt(man) + "만";
    return s.trim() + "원";
  }

  var el = {};
  function $(id) { return document.getElementById(id); }

  function currentInput() {
    return {
      income: parseMoney(el.income.value),
      exMortgage: parseMoney(el.exMortgage.value),
      exCredit: parseMoney(el.exCredit.value),
      exOther: parseMoney(el.exOther.value),
      exCreditBalance: parseMoney(el.exCreditBalance.value),
      region: el.region.value,
      loanType: el.loanType.value,
      rateType: el.rateType.value,
      fixedYears: parseNum(el.fixedYears.value, 5),
      termYears: parseNum(el.termYears.value, 30),
      contractRate: parseNum(el.contractRate.value, 4.5),
      repay: el.repay.value,
      sector: el.sector.value
    };
  }

  function syncFields() {
    var lt = el.loanType.value;
    var isMort = lt === "mortgage";
    // 금리유형 옵션 구성
    var opts = isMort
      ? [["variable", "변동형 (금리 변동)"], ["mixed", "혼합형 (일정 기간 고정 후 변동)"], ["periodic", "주기형 (일정 주기마다 금리 변동)"]]
      : [["variable", "변동형·그 외 (만기 3년 미만 고정 포함)"], ["fixed3to5", "만기 3~5년 고정금리"], ["fixed5plus", "만기 5년 이상 고정금리"]];
    var cur = el.rateType.value;
    var html = "";
    var ok = false;
    for (var i = 0; i < opts.length; i++) {
      html += '<option value="' + opts[i][0] + '">' + opts[i][1] + "</option>";
      if (opts[i][0] === cur) ok = true;
    }
    el.rateType.innerHTML = html;
    el.rateType.value = ok ? cur : opts[0][0];

    var showFixed = isMort && (el.rateType.value === "mixed" || el.rateType.value === "periodic");
    if (el.fixedWrap) el.fixedWrap.hidden = !showFixed;
    if (el.regionWrap) el.regionWrap.hidden = !isMort;
    if (el.creditWrap) el.creditWrap.hidden = lt !== "credit";
  }

  var LABELS = {
    region: { metro: "수도권·규제지역", local: "지방(규제지역 外)" },
    loanType: { mortgage: "주택담보대출", credit: "신용대출", other: "기타대출" },
    rateType: {
      variable: "변동형", mixed: "혼합형", periodic: "주기형",
      fixed3to5: "만기 3~5년 고정금리", fixed5plus: "만기 5년 이상 고정금리"
    },
    repay: { annuity: "원리금균등", equalPrincipal: "원금균등", bullet: "만기일시" },
    sector: { bank: "은행(1금융권) 40%", nonbank: "2금융권 50%" }
  };

  function render() {
    syncFields();
    var inp = currentInput();
    var c = compute(inp);
    var cmp = compare(inp);

    if (!c.valid) {
      el.resCap.textContent = "추가로 가능한 최대 대출 한도 (DSR 한도 추정)";
      el.resBig.textContent = "—";
      el.resSub.textContent = "연소득을 입력하면 스트레스 DSR 3단계 기준 최대 대출 한도를 계산합니다.";
      el.miniAdd.textContent = "—"; el.miniExam.textContent = "—";
      el.miniStress.textContent = "—"; el.miniActual.textContent = "—";
      el.partA_total.textContent = "—"; el.partB_total.textContent = "—"; el.partC_total.textContent = "—";
      el.partA_sub.textContent = ""; el.partB_sub.textContent = ""; el.partC_sub.textContent = "";
      el.msg.innerHTML = "연소득(세전)을 입력하면 스트레스 가산금리, DSR 심사 금리, 스트레스 반영 월 상환액, 최대 대출 한도, 단순 DSR 대비 한도 감소액을 계산합니다.";
      el.detailBody.innerHTML = "";
      el.cmpBody.innerHTML = "";
      el.barNoStress.style.width = "0%"; el.barStress.style.width = "0%";
      el.barNoLabel.textContent = "—"; el.barStressLabel.textContent = "—";
      el.cmpMsg.textContent = "";
      highlightAll(c);
      return;
    }

    el.resCap.textContent = "추가로 가능한 최대 대출 한도 (스트레스 DSR 3단계 · " + LABELS.sector[inp.sector] + " 기준)";
    el.resBig.textContent = won(c.limit);
    el.resSub.innerHTML = "DSR 심사 금리 <strong>" + rateStr(c.examRate) + "</strong> (약정 " + rateStr(inp.contractRate) + " + 스트레스 <strong>" + rateStr(c.addRate) + "</strong>) · " +
      "연간 원리금 여력 " + won(c.capacity) + " (연소득 × " + c.limitRatePct + "% − 기존 원리금 " + won(c.existingAnnual) + ")" +
      (c.limit > 0 ? " · DSR " + pct(c.dsrAtLimit, 2) : "");

    el.miniAdd.textContent = rateStr(c.addRate);
    el.miniExam.textContent = rateStr(c.examRate);
    el.miniStress.textContent = won(c.monthlyStress);
    el.miniActual.textContent = won(c.monthlyActual);

    el.partALabel.textContent = c.monthlyLabel;
    el.partBLabel.textContent = c.monthlyLabel;
    el.partA_total.textContent = won(c.monthlyActual);
    el.partA_sub.textContent = LABELS.repay[inp.repay] + " · 약정금리 " + rateStr(inp.contractRate) + " 기준 " + c.monthlyLabel + " (최대 한도 기준)";
    el.partB_total.textContent = won(c.monthlyStress);
    el.partB_sub.textContent = "DSR 심사 금리 " + rateStr(c.examRate) + " 기준 " + c.monthlyLabel + " (같은 방법)";
    el.partC_total.textContent = won(c.reduction);
    el.partC_sub.textContent = "단순 DSR 한도 " + won(c.limitNoStress) + " → 스트레스 DSR " + won(c.limit) + " (" + pct(c.reductionPct, 1) + " 감소)";

    // 메시지
    var msgs = [];
    if (c.capacityRaw <= 0) {
      msgs.push("연소득의 DSR 한도(" + c.limitRatePct + "%)로 기존 대출 연간 원리금 " + won(c.existingAnnual) + "을 감당하지 못해 <strong>추가 대출 여력이 없습니다</strong>. 기존 대출을 줄이거나 소득·금융권을 바꿔 보세요.");
    } else {
      if (inp.loanType === "mortgage") {
        if (inp.region === "local") {
          msgs.push("지방(서울·경기·인천 외, 규제지역 外) 주택담보대출은 3단계 적용이 유예되어 <strong>2단계 스트레스 DSR</strong>(스트레스 금리 1.5% × 기본 적용비율 50%)이 적용됩니다. 유예 기간은 2025.7.1부터 6개월씩 연장되어 <strong>2027년 6월 30일까지</strong>입니다(금융위 2026.12.10, 공고 제2026-848호 2026.12.18).");
        } else {
          msgs.push("수도권·규제지역 주택담보대출(오피스텔 담보대출 포함)은 <strong>3단계 스트레스 DSR</strong>이 적용되고, 스트레스 금리 하한은 2025.10.16부터 <strong>3.0%</strong>입니다(10.15 주택시장 안정화 대책).");
        }
        if (inp.rateType === "mixed" || inp.rateType === "periodic") {
          msgs.push("금리유형 <strong>" + LABELS.rateType[inp.rateType] + " · 고정기간(주기) " + inp.fixedYears + "년 / 만기 " + inp.termYears + "년</strong> → 대출유형별 적용비율 <strong>" + c.typeRatioPct + "%</strong> (기본×유형 = " + c.basicRatioPct + "% × " + c.typeRatioPct + "%).");
        }
        if (c.typeRatioPct === 0) {
          msgs.push("고정금리 기간(또는 금리변동주기)이 만기의 70% 이상이면 <strong>스트레스 금리가 적용되지 않습니다</strong>(완전 고정형에 가까운 상품). 순수 고정금리 대출로 취급이 확대되도록 한 3단계 제도의 유인입니다.");
        }
      } else if (inp.loanType === "credit") {
        if (c.thresholdMet) {
          msgs.push("차주의 <strong>신용대출 총 잔액(기존 " + won(inp.exCreditBalance) + " + 신규 한도 " + won(c.limitNoStress) + " = " + won(inp.exCreditBalance + c.limitNoStress) + ")</strong>이 1억원을 초과해 신용대출에도 스트레스 금리 1.5%가 부과됩니다.");
        } else {
          msgs.push("차주의 <strong>신용대출 총 잔액(기존 " + won(inp.exCreditBalance) + " + 신규 한도 " + won(c.limitNoStress) + " = " + won(inp.exCreditBalance + c.limitNoStress) + ")</strong>이 1억원 이하라 신용대출에는 <strong>스트레스 금리가 부과되지 않습니다</strong>. (신용대출은 총 잔액 1억원 초과 시에만 스트레스 DSR 적용)");
        }
        msgs.push("신용대출의 DSR 부채는 시행세칙 별표18 표3에 따라 원금 = 대출총액 ÷ 산정만기(분할상환은 약정만기 5~10년, 그 외 5년) + 이자(연 심사금리 기준)로 반영합니다.");
      } else {
        msgs.push("기타대출(카드론·할부·기타 가계대출)은 신용대출 방식을 준용해 스트레스 금리 1.5% × 100%가 적용되며, 1억원 잔액 기준은 적용되지 않습니다. DSR 부채는 향후 1년간 실제 상환액으로 반영합니다.");
      }
      if (inp.repay === "bullet") {
        if (inp.loanType === "mortgage") {
          msgs.push("만기일시 상환은 실제로는 이자만 내지만, DSR 산정 시 시행세칙 별표18 표3에 따라 <strong>대출총액 ÷ 대출기간(최대 10년)</strong>으로 원금을 나눠 반영합니다. 그래서 같은 조건의 원리금균등보다 한도가 크게 작아집니다.");
        } else if (inp.loanType === "credit") {
          msgs.push("신용대출 분할상환 외(만기일시 등)는 DSR 산정 시 <strong>대출총액 ÷ 5년</strong>으로 원금을 나눠 반영합니다(시행세칙 별표18 표3).");
        } else {
          msgs.push("기타대출은 향후 1년간 실제 상환액 기준이므로 만기일시는 이자만 반영됩니다.");
        }
      }
      msgs.push("최대 대출 한도는 DSR만 반영한 <strong>추정 상한</strong>입니다. 실제로는 <strong>LTV(담보인정비율)·주택가격별 주담대 한도(수도권·규제지역 시가 15억 이하 6억원 / 15~25억 4억원 / 25억 초과 2억원)·신용평가·기존 대출의 실제 DSR 반영액</strong>에 따라 더 작을 수 있습니다.");
    }
    el.msg.innerHTML = msgs.join("<br>");

    // 단순 DSR vs 스트레스 DSR 비교 카드 + 막대
    el.cmpNoTotal.textContent = won(c.limitNoStress);
    el.cmpNoSub.innerHTML = "스트레스 금리 미적용(단순 DSR) · 약정금리 " + rateStr(inp.contractRate) + " 기준";
    el.cmpStTotal.textContent = won(c.limit);
    el.cmpStSub.innerHTML = "스트레스 DSR 적용 · 심사금리 " + rateStr(c.examRate) + " · 가산 <strong>" + rateStr(c.addRate) + "</strong>";
    el.cmpDiffTotal.textContent = won(c.reduction);
    el.cmpDiffSub.innerHTML = "단순 DSR 대비 한도 감소 (" + pct(c.reductionPct, 1) + ") · 스트레스 금리 " + rateStr(c.addRate) + "만큼 줄어든 효과";
    var maxL = Math.max(c.limitNoStress, c.limit, 1);
    el.barNoStress.style.width = Math.round(c.limitNoStress / maxL * 100) + "%";
    el.barStress.style.width = Math.round(c.limit / maxL * 100) + "%";
    el.barNoLabel.textContent = "단순 DSR 한도 " + won(c.limitNoStress);
    el.barStressLabel.textContent = "스트레스 DSR 한도 " + won(c.limit);

    // 상세 내역
    var rows = [];
    rows.push(["연소득 (세전)", won(c.income)]);
    rows.push(["기존 대출 연간 원리금", won(c.existingAnnual) + " (주담대 " + won(inp.exMortgage) + " + 신용대출 " + won(inp.exCredit) + " + 기타 " + won(inp.exOther) + ")"]);
    rows.push(["DSR 한도 비율", c.limitRatePct + "% · " + LABELS.sector[inp.sector]]);
    rows.push(["연간 원리금 여력", "<strong>" + won(c.capacity) + "</strong> = 연소득 × " + c.limitRatePct + "% − 기존 원리금 " + won(c.existingAnnual)]);
    rows.push(["신규 대출 조건", esc(LABELS.loanType[inp.loanType]) + (inp.loanType === "mortgage" ? " · " + esc(LABELS.region[inp.region]) : "") +
      " · " + esc(LABELS.rateType[inp.rateType]) + (inp.loanType === "mortgage" && inp.rateType !== "variable" ? "(" + inp.fixedYears + "년)" : "") +
      " · 만기 " + inp.termYears + "년 · 약정금리 " + rateStr(inp.contractRate) + " · " + esc(LABELS.repay[inp.repay])]);
    rows.push(["스트레스 금리 기준 (2026년 하반기~현행)", rateStr(c.baseStressRate) + " — " + (inp.loanType === "mortgage" ? (inp.region === "local" ? "지방 주담대 스트레스 금리" : "수도권·규제지역 주담대 하한(10.15 대책)") : "그 밖의 대출(신용·기타)")]);
    rows.push(["기본 적용비율", c.basicRatioPct + "% — " + (inp.loanType === "mortgage" && inp.region === "local" ? "2단계 유예(지방 주담대, 2027.6.30까지)" : "3단계")]);
    rows.push(["대출유형별 적용비율", c.typeRatioPct + "% — " + esc(c.bucketLabel)]);
    rows.push(["<strong>적용 스트레스 가산금리</strong>", "<strong>" + rateStr(c.addRate) + "</strong> = " + rateStr(c.baseStressRate) + " × " + c.basicRatioPct + "% × " + c.typeRatioPct + "%" + (c.stressApplies ? "" : " (스트레스 금리 미적용)")]);
    rows.push(["<strong>DSR 심사 금리</strong>", "<strong>" + rateStr(c.examRate) + "</strong> = 약정금리 " + rateStr(inp.contractRate) + " + 스트레스 " + rateStr(c.addRate)]);
    rows.push(["최대 대출 한도 (스트레스 DSR)", "<strong>" + won(c.limit) + "</strong> (" + manwon(c.limit) + ")"]);
    rows.push(["단순 DSR 한도 (스트레스 미적용)", won(c.limitNoStress) + " (" + manwon(c.limitNoStress) + ")"]);
    rows.push(["한도 감소액", won(c.reduction) + " (" + pct(c.reductionPct, 1) + ")"]);
    rows.push(["실제 약정 " + c.monthlyLabel, won(c.monthlyActual) + " (약정금리 " + rateStr(inp.contractRate) + ") — 최대 한도 기준"]);
    rows.push(["스트레스 DSR 반영 " + c.monthlyLabel, won(c.monthlyStress) + " (심사금리 " + rateStr(c.examRate) + ") — 최대 한도 기준"]);
    rows.push(["DSR 산정 연간 원리금 (신규)", won(c.dsrAnnualStress) + " — 시행세칙 표3 부채산정방식 반영"]);
    rows.push(["DSR (최대 한도 기준)", pct(c.dsrAtLimit, 2) + " (한도 " + c.limitRatePct + "% 이내)"]);
    var html = "";
    rows.forEach(function (r) {
      html += '<tr><th>' + r[0] + '</th><td class="num">' + r[1] + "</td></tr>";
    });
    el.detailBody.innerHTML = html;

    // 지역·유형별 비교표
    var tb = "";
    for (var k = 0; k < cmp.rows.length; k++) {
      var rr = cmp.rows[k];
      tb += "<tr" + (rr.key === "m_metro_var" && inp.loanType === "mortgage" && inp.region === "metro" && inp.rateType === "variable" ? ' class="on"' : "") + ">" +
        "<td>" + esc(rr.label) + "</td>" +
        '<td class="num">' + rateStr(rr.addRate) + "</td>" +
        '<td class="num">' + rateStr(rr.examRate) + "</td>" +
        '<td class="num">' + won(rr.limit) + "</td>" +
        '<td class="num">' + won(rr.reduction) + " (" + pct(rr.reductionPct, 1) + ")</td></tr>";
    }
    el.cmpBody.innerHTML = tb;
    el.cmpLimitNote.textContent = "같은 조건에서 스트레스 금리를 적용하지 않은 단순 DSR 한도는 " + won(cmp.limitNoStress) + "입니다. (약정금리 " + rateStr(inp.contractRate) + " · 만기 " + inp.termYears + "년 · " + LABELS.repay[inp.repay] + " · " + LABELS.sector[inp.sector] + ")";

    el.cmpMsg.innerHTML = "같은 소득·기존 대출·약정금리(" + rateStr(inp.contractRate) + "%)·만기 " + inp.termYears + "년·" + LABELS.repay[inp.repay] + " 기준의 주담대 비교입니다. " +
      (inp.loanType === "mortgage" ? "현재 선택한 조건의 스트레스 가산금리는 <strong>" + rateStr(c.addRate) + "</strong>입니다." : "신용대출·기타대출은 위 주담대 비교와 별도로 유형별 적용비율(변동형 100%·3~5년 고정 60%·5년 이상 고정 0%)을 적용합니다.");
    highlightAll(c);
  }

  function highlightAll(c) {
    // 스트레스 기준표 하이라이트
    var inp = currentInput();
    var hl = inp.loanType === "mortgage" ? (inp.region === "local" ? "local" : "metro") : "other";
    highlightRows("#rateTable tr[data-hl]", hl);
    // 유형별 비율표 하이라이트 (주담대: 버킷 b0~b5)
    var th = "";
    if (inp.loanType === "mortgage") th = "b" + bucketIndexOf(inp);
    highlightRows("#typeTable tr[data-hl]", th);
    var ch = inp.loanType === "mortgage" ? "" : inp.rateType;
    highlightRows("#creditTable tr[data-hl]", ch);
  }
  function bucketIndexOf(inp) {
    if (inp.rateType === "variable") return 0;
    if (inp.fixedYears < 5) return 1;
    var w = inp.fixedYears / (inp.termYears || 1);
    if (w < 0.30) return 2;
    if (w < 0.50) return 3;
    if (w < 0.70) return 4;
    return 5;
  }
  function highlightRows(selector, hl) {
    var rows = document.querySelectorAll(selector);
    for (var i = 0; i < rows.length; i++) {
      if (hl && rows[i].getAttribute("data-hl") === hl) rows[i].classList.add("on");
      else rows[i].classList.remove("on");
    }
  }

  function applyPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    el.income.value = (p.income || 0).toLocaleString("ko-KR");
    el.exMortgage.value = p.exMortgage ? p.exMortgage.toLocaleString("ko-KR") : "";
    el.exCredit.value = p.exCredit ? p.exCredit.toLocaleString("ko-KR") : "";
    el.exOther.value = p.exOther ? p.exOther.toLocaleString("ko-KR") : "";
    el.exCreditBalance.value = p.exCreditBalance ? p.exCreditBalance.toLocaleString("ko-KR") : "";
    el.region.value = p.region;
    el.loanType.value = p.loanType;
    el.rateType.value = p.rateType;
    el.fixedYears.value = p.fixedYears;
    el.termYears.value = p.termYears;
    el.contractRate.value = p.contractRate;
    el.repay.value = p.repay;
    el.sector.value = p.sector;
    syncFields();
    render();
  }

  function csvText() {
    var inp = currentInput();
    var c = compute(inp);
    var lines = [
      ["항목", "값"],
      ["기준일", "2026-12-24"],
      ["연소득(세전,원)", String(c.income)],
      ["기존 주택담보대출 연간 원리금(원)", String(inp.exMortgage)],
      ["기존 신용대출 연간 원리금(원)", String(inp.exCredit)],
      ["기존 기타대출 연간 원리금(원)", String(inp.exOther)],
      ["기존 신용대출 총 잔액(원)", String(inp.exCreditBalance)],
      ["지역", LABELS.region[inp.region]],
      ["대출 유형", LABELS.loanType[inp.loanType]],
      ["금리 유형", LABELS.rateType[inp.rateType]],
      ["고정금리 기간·금리변동주기(년)", String(inp.fixedYears)],
      ["만기(년)", String(inp.termYears)],
      ["약정 금리(%)", String(inp.contractRate)],
      ["상환 방식", LABELS.repay[inp.repay]],
      ["금융권", LABELS.sector[inp.sector]],
      ["DSR 한도(%)", String(c.limitRatePct)],
      ["연간 원리금 여력(원)", String(c.capacity)],
      ["스트레스 금리 기준(%)", String(c.baseStressRate)],
      ["기본 적용비율(%)", String(c.basicRatioPct)],
      ["대출유형별 적용비율(%)", String(c.typeRatioPct)],
      ["적용 스트레스 가산금리(%p)", String(c.addRate)],
      ["DSR 심사 금리(%)", String(c.examRate)],
      ["최대 대출 한도_스트레스 DSR(원)", String(c.limit)],
      ["최대 대출 한도_단순 DSR(원)", String(c.limitNoStress)],
      ["한도 감소액(원)", String(c.reduction)],
      ["한도 감소율(%)", String(c.reductionPct)],
      ["실제 약정 월 상환액_최대한도(원)", String(c.monthlyActual)],
      ["스트레스 반영 월 상환액_최대한도(원)", String(c.monthlyStress)],
      ["DSR 산정 연간 원리금_신규(원)", String(c.dsrAnnualStress)],
      ["DSR_최대한도(%)", String(c.dsrAtLimit)],
      ["근거", "금융위원회 3단계 스트레스 DSR 행정지도(공고 제2025-389호·제2025-954호·제2026-362호·제2026-848호), 보도자료(2025.5.20/2025.10.15/2025.12.10), 은행연합회 2026년 하반기 운영방안, 은행업감독규정 별표6·은행업감독업무시행세칙 별표18 표3, 상호저축은행업감독규정 별표5"],
      ["안내", "참고용 모의 계산 — 실제 대출 한도는 LTV·주택가격별 한도·신용평가·금융회사 심사에 따라 달라질 수 있음"]
    ];
    return "\ufeff" + lines.map(function (r) {
      return r.map(function (v) {
        var s = String(v);
        if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
        return s;
      }).join(",");
    }).join("\r\n") + "\r\n";
  }

  function downloadCsv() {
    var blob = new Blob([csvText()], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "stress-dsr-2026-12-24.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function moneyFormat(box) {
    box.addEventListener("input", function () {
      var pos = box.selectionStart;
      var raw = box.value.replace(/[^0-9]/g, "");
      var digitsBefore = box.value.slice(0, pos).replace(/[^0-9]/g, "").length;
      box.value = raw ? parseInt(raw, 10).toLocaleString("ko-KR") : "";
      var idx = 0, seen = 0;
      while (idx < box.value.length && seen < digitsBefore) {
        if (/[0-9]/.test(box.value[idx])) seen++;
        idx++;
      }
      try { box.setSelectionRange(idx, idx); } catch (e) { /* noop */ }
      render();
    });
  }

  function init() {
    el.income = $("income");
    el.exMortgage = $("exMortgage");
    el.exCredit = $("exCredit");
    el.exOther = $("exOther");
    el.exCreditBalance = $("exCreditBalance");
    el.region = $("region");
    el.loanType = $("loanType");
    el.rateType = $("rateType");
    el.fixedYears = $("fixedYears");
    el.termYears = $("termYears");
    el.contractRate = $("contractRate");
    el.repay = $("repay");
    el.sector = $("sector");
    el.fixedWrap = $("fixedWrap");
    el.regionWrap = $("regionWrap");
    el.creditWrap = $("creditWrap");
    el.resCap = $("resCap");
    el.resBig = $("resBig");
    el.resSub = $("resSub");
    el.miniAdd = $("miniAdd");
    el.miniExam = $("miniExam");
    el.miniStress = $("miniStress");
    el.miniActual = $("miniActual");
    el.msg = $("resMsg");
    el.detailBody = $("detailBody");
    el.partA_total = $("partA_total"); el.partB_total = $("partB_total"); el.partC_total = $("partC_total");
    el.partA_sub = $("partA_sub"); el.partB_sub = $("partB_sub"); el.partC_sub = $("partC_sub");
    el.partALabel = $("partALabel"); el.partBLabel = $("partBLabel");
    el.cmpNoTotal = $("cmpNoTotal"); el.cmpNoSub = $("cmpNoSub");
    el.cmpStTotal = $("cmpStTotal"); el.cmpStSub = $("cmpStSub");
    el.cmpDiffTotal = $("cmpDiffTotal"); el.cmpDiffSub = $("cmpDiffSub");
    el.barNoStress = $("barNoStress"); el.barStress = $("barStress");
    el.barNoLabel = $("barNoLabel"); el.barStressLabel = $("barStressLabel");
    el.cmpBody = $("cmpBody");
    el.cmpMsg = $("cmpMsg");
    el.cmpLimitNote = $("cmpLimitNote");

    moneyFormat(el.income);
    moneyFormat(el.exMortgage);
    moneyFormat(el.exCredit);
    moneyFormat(el.exOther);
    moneyFormat(el.exCreditBalance);
    ["region", "loanType", "rateType", "repay", "sector"].forEach(function (id) {
      el[id].addEventListener("change", render);
    });
    ["fixedYears", "termYears", "contractRate"].forEach(function (id) {
      el[id].addEventListener("input", render);
      el[id].addEventListener("change", render);
    });

    var presetBtns = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener("click", function () {
        applyPreset(this.getAttribute("data-preset"));
      });
    }
    var resetBtn = $("resetBtn");
    if (resetBtn) resetBtn.addEventListener("click", function () { applyPreset("p1"); });
    var printBtn = $("printBtn");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
    var csvBtn = $("csvBtn");
    if (csvBtn) csvBtn.addEventListener("click", downloadCsv);

    applyPreset("p1");
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  window.SDSR = {
    compute: compute,
    compare: compare,
    PRESETS: PRESETS,
    csvText: function () { return csvText(); },
    manwon: manwon,
    rateStr: rateStr
  };
})();
