/* 2026~2027 예금·적금 이자 계산기 (단리/복리 · 세전/세후 15.4% · 비과세종합저축 · 세금우대 비교) — 계산 엔진 + UI (웹도구 43호)
   근거: 소득세법 [시행 2026. 7. 1.] [법률 제21221호] 제129조①1호 라목·제14조③6호·제86조, 지방세법 [시행 2026. 7. 1.] [법률 제21308호] 제103조의13①,
         조세특례제한법 [시행 2026. 9. 18.] [법률 제21467호] 제88조의2①·제89조·제89조의3·제88조의5②, 시행령 [시행 2026. 12. 3.] 제82조의2·제82조의5·제83조의3,
         농어촌특별세법 [시행 2026. 5. 12.] [법률 제21611호] 제4조·제5조④, 예금자보호법 시행령 [시행 2025. 9. 1.] [대통령령 제35687호] 제18조⑦,
         국고금 관리법 [시행 2026. 1. 2.] [법률 제21065호] 제47조①.
   기준일 2026-12-27. 참고용 모의 계산 — 금융·세무 자문 아님. */
(function () {
  "use strict";

  var RURAL_BASE_RATE = 0.14;
  var HIGH_INCOME_LIMIT = 20000000;
  var DEPOSIT_PROTECTION_LIMIT = 100000000;
  var TAXFREE_LIMIT = 50000000;
  var MUTUAL_LIMIT = 30000000;
  var TAXPREF_LIMIT = 10000000;
  var GOAL_UPPER = 1e13;
  var GRID_PERIODS = [6, 12, 24, 36];

  var TAX_TYPES = {
    general: { income: 0.14, local: true, rural: false, combined: 15.4 },
    taxfree: { income: 0.0, local: false, rural: false, combined: 0.0 },
    mutual2026: { income: 0.05, local: false, rural: true, combined: 5.9 },
    mutual2027: { income: 0.09, local: false, rural: true, combined: 9.5 },
    mutualLow: { income: 0.0, local: false, rural: true, combined: 1.4 },
    taxpref: { income: 0.09, local: false, rural: true, combined: 9.5 },
    custom: null
  };
  var TAX_LABELS = {
    general: "일반과세 15.4% (소득세 14% + 지방소득세 1.4%)",
    taxfree: "비과세종합저축 0% (조특법 제88조의2)",
    mutual2026: "조합등예탁금 2026년 가입 5.9% (소득세 5% + 농어촌특별세 0.9%)",
    mutual2027: "조합등예탁금 2027년 이후 가입 9.5% (소득세 9% + 농어촌특별세 0.5%)",
    mutualLow: "조합등예탁금 소득기준 충족(2026~2028 가입) 1.4% (소득세 0 + 농어촌특별세 1.4%)",
    taxpref: "세금우대종합저축(2014.12.31 이전 가입분) 9.5% (소득세 9% + 농어촌특별세 0.5%)",
    custom: "직접 입력 세율"
  };
  var TAX_SHORT = {
    general: "일반과세 15.4%",
    taxfree: "비과세종합저축 0%",
    mutual2026: "조합등예탁금 5.9% (2026년 가입)",
    mutual2027: "조합등예탁금 9.5% (2027년 이후 가입)",
    mutualLow: "조합등예탁금 1.4% (소득기준 충족)",
    taxpref: "세금우대 9.5% (2014.12.31 이전 가입분)",
    custom: "직접 입력 세율"
  };
  var COMPOUND_LABELS = { simple: "단리", annual: "연복리", quarterly: "분기복리", monthly: "월복리" };
  var MODE_LABELS = { deposit: "정기예금(거치식)", installment: "정기적금(적립식)", compare: "예금·적금 비교" };

  function parseMoney(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return Math.max(0, Math.round(v));
    var s = String(v).replace(/[^0-9]/g, "");
    return s ? parseInt(s, 10) : 0;
  }
  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "") return dflt;
    var x = parseFloat(String(v).replace(/,/g, "").trim());
    if (isNaN(x) || !isFinite(x)) return dflt;
    return x;
  }
  function parseMonths(v) {
    var x = Math.trunc(parseNum(v, 12));
    if (x < 1) x = 1;
    if (x > 60) x = 60;
    return x;
  }
  function parseRate(v) {
    var x = parseNum(v, 3.5);
    if (x < 0) x = 0;
    if (x > 20) x = 20;
    return x;
  }
  function parseCustom(v) {
    var x = parseNum(v, 15.4);
    if (x < 0) x = 0;
    if (x > 50) x = 50;
    return x;
  }
  function floorWon(x) { return Math.floor(x + 1e-9); }
  function floor10(x) { return Math.floor((x + 1e-9) / 10) * 10; }
  function round2(x) { return Math.floor(x * 100 + 0.5) / 100; }
  function normCompound(compound, kind) {
    if (kind === "deposit") {
      if (compound !== "simple" && compound !== "annual" && compound !== "quarterly" && compound !== "monthly") return "simple";
      return compound;
    }
    return compound === "simple" ? "simple" : "monthly";
  }
  function normTax(t) { return TAX_TYPES.hasOwnProperty(t) ? t : "general"; }
  function productLimit(taxType) {
    if (taxType === "taxfree") return TAXFREE_LIMIT;
    if (taxType === "mutual2026" || taxType === "mutual2027" || taxType === "mutualLow") return MUTUAL_LIMIT;
    if (taxType === "taxpref") return TAXPREF_LIMIT;
    return null;
  }

  function rawInterest(kind, principal, monthly, months, rate, compound) {
    var r = rate / 100;
    if (months <= 0 || r <= 0) return 0;
    if (kind === "deposit") {
      if (principal <= 0) return 0;
      if (compound === "simple") return principal * r * months / 12;
      if (compound === "annual") return principal * (Math.pow(1 + r, months / 12) - 1);
      if (compound === "quarterly") return principal * (Math.pow(1 + r / 4, months / 3) - 1);
      return principal * (Math.pow(1 + r / 12, months) - 1);
    }
    if (monthly <= 0) return 0;
    if (compound === "simple") return monthly * (r / 12) * months * (months + 1) / 2;
    var i = r / 12;
    return monthly * (1 + i) * (Math.pow(1 + i, months) - 1) / i - monthly * months;
  }

  function taxes(interest, taxType, customRate) {
    if (taxType === "custom") {
      var rate = customRate / 100;
      var incC = floor10(interest * rate);
      return {
        incomeTax: incC, localTax: 0, ruralTax: 0, totalTax: incC,
        incomeRate: round2(rate * 100), localRate: 0, ruralRate: 0,
        combined: round2(rate * 100), custom: true
      };
    }
    var t = TAX_TYPES[taxType];
    var inc = floor10(interest * t.income);
    var loc = t.local ? floor10(inc * 0.10) : 0;
    var rur = t.rural ? floor10((interest * RURAL_BASE_RATE - interest * t.income) * 0.10) : 0;
    var total = inc + loc + rur;
    var incomeRate = round2(t.income * 100);
    var localRate = t.local ? round2(incomeRate * 0.10) : 0;
    var ruralRate = t.rural ? round2((14.0 - incomeRate) * 0.10) : 0;
    return {
      incomeTax: inc, localTax: loc, ruralTax: rur, totalTax: total,
      incomeRate: incomeRate, localRate: localRate, ruralRate: ruralRate,
      combined: round2(incomeRate + localRate + ruralRate), custom: false
    };
  }

  function product(kind, principal, monthly, months, rate, compound, taxType, customRate) {
    var comp = normCompound(compound, kind);
    var totalPrincipal = kind === "deposit" ? principal : monthly * months;
    var interest = floorWon(rawInterest(kind, principal, monthly, months, rate, comp));
    var tx = taxes(interest, taxType, customRate);
    var afterTaxInterest = interest - tx.totalTax;
    var maturityBefore = totalPrincipal + interest;
    var maturityAfter = totalPrincipal + afterTaxInterest;
    var annualInterest = months > 0 ? floorWon(interest * 12 / months) : 0;
    var afterRate = totalPrincipal > 0 ? round2(afterTaxInterest / totalPrincipal * (12 / months) * 100) : 0;
    var preRate = totalPrincipal > 0 ? round2(interest / totalPrincipal * (12 / months) * 100) : 0;
    return {
      kind: kind, compound: comp, totalPrincipal: totalPrincipal,
      interest: interest, incomeTax: tx.incomeTax, localTax: tx.localTax,
      ruralTax: tx.ruralTax, totalTax: tx.totalTax,
      afterTaxInterest: afterTaxInterest, maturityBeforeTax: maturityBefore,
      maturityAfterTax: maturityAfter, annualInterest: annualInterest,
      afterTaxAnnualRate: afterRate, preTaxAnnualRate: preRate,
      taxFree: tx.totalTax === 0, roundTripRate: tx.combined
    };
  }

  function schedule(kind, principal, monthly, months, rate, compound) {
    var r = rate / 100;
    var comp = normCompound(compound, kind);
    var rows = [];
    for (var k = 1; k <= months; k++) {
      var acc, prin;
      if (kind === "deposit") {
        if (r <= 0 || principal <= 0) acc = 0;
        else if (comp === "simple") acc = floorWon(principal * r * k / 12);
        else if (comp === "annual") acc = floorWon(principal * (Math.pow(1 + r, k / 12) - 1));
        else if (comp === "quarterly") acc = floorWon(principal * (Math.pow(1 + r / 4, k / 3) - 1));
        else acc = floorWon(principal * (Math.pow(1 + r / 12, k) - 1));
        prin = principal;
      } else {
        prin = monthly * k;
        if (r <= 0 || monthly <= 0) acc = 0;
        else if (comp === "simple") acc = floorWon(monthly * (r / 12) * k * (k + 1) / 2);
        else {
          var i = r / 12;
          acc = floorWon(monthly * (1 + i) * (Math.pow(1 + i, k) - 1) / i - monthly * k);
        }
      }
      rows.push({ month: k, principal: prin, interest: acc, balance: prin + acc });
    }
    return rows;
  }

  function goalNeed(kind, months, rate, compound, taxType, customRate, goal) {
    if (goal <= 0) return 0;
    var comp = normCompound(compound, kind);
    function mat(x) {
      if (kind === "deposit") return product("deposit", x, 0, months, rate, comp, taxType, customRate).maturityAfterTax;
      return product("installment", 0, x, months, rate, comp, taxType, customRate).maturityAfterTax;
    }
    if (mat(GOAL_UPPER) < goal) return null;
    var lo = 0, hi = GOAL_UPPER;
    while (lo < hi) {
      var mid = Math.floor((lo + hi) / 2);
      if (mat(mid) >= goal) hi = mid; else lo = mid + 1;
    }
    return lo;
  }

  /* ── 핵심 계산 (model.py 와 1:1 대응) ─────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var mode = inp.mode ? String(inp.mode) : "deposit";
    if (mode !== "deposit" && mode !== "installment" && mode !== "compare") mode = "deposit";
    var months = parseMonths(inp.months !== undefined ? inp.months : 12);
    var rate = parseRate(inp.rate !== undefined ? inp.rate : 3.5);
    var compound = inp.compound ? String(inp.compound) : "simple";
    var taxType = normTax(inp.taxType ? String(inp.taxType) : "general");
    var customRate = parseCustom(inp.customRate !== undefined ? inp.customRate : 15.4);
    var principal = parseMoney(inp.principal !== undefined ? inp.principal : 0);
    var monthly = parseMoney(inp.monthly !== undefined ? inp.monthly : 0);
    var otherBalance = parseMoney(inp.otherBalance !== undefined ? inp.otherBalance : 0);
    var goal = parseMoney(inp.goal !== undefined ? inp.goal : 0);

    var dep = product("deposit", principal, 0, months, rate, compound, taxType, customRate);
    var ins = product("installment", 0, monthly, months, rate, compound, taxType, customRate);
    dep.schedule = schedule("deposit", principal, 0, months, rate, compound);
    ins.schedule = schedule("installment", 0, monthly, months, rate, compound);

    var scenRates = [Math.max(0, round2(rate - 1.0)), round2(rate), Math.min(20, round2(rate + 1.0))];
    var gridDeposit = [], gridInstallment = [], rateRowsDeposit = [], rateRowsInstallment = [];
    for (var p = 0; p < GRID_PERIODS.length; p++) {
      var per = GRID_PERIODS[p];
      var rowD = [], rowI = [];
      for (var s = 0; s < 3; s++) {
        var sr = scenRates[s];
        var d = product("deposit", principal, 0, per, sr, compound, taxType, customRate);
        var ii = product("installment", 0, monthly, per, sr, compound, taxType, customRate);
        rowD.push({ rate: sr, maturityAfterTax: d.maturityAfterTax, afterTaxInterest: d.afterTaxInterest, totalTax: d.totalTax });
        rowI.push({ rate: sr, maturityAfterTax: ii.maturityAfterTax, afterTaxInterest: ii.afterTaxInterest, totalTax: ii.totalTax });
      }
      gridDeposit.push({ months: per, cells: rowD });
      gridInstallment.push({ months: per, cells: rowI });
    }
    for (var q = 0; q < 3; q++) {
      var qr = scenRates[q];
      var dd = product("deposit", principal, 0, months, qr, compound, taxType, customRate);
      var dn = product("installment", 0, monthly, months, qr, compound, taxType, customRate);
      rateRowsDeposit.push({ rate: qr, interest: dd.interest, totalTax: dd.totalTax, afterTaxInterest: dd.afterTaxInterest, maturityAfterTax: dd.maturityAfterTax });
      rateRowsInstallment.push({ rate: qr, interest: dn.interest, totalTax: dn.totalTax, afterTaxInterest: dn.afterTaxInterest, maturityAfterTax: dn.maturityAfterTax });
    }

    var goalDep = goalNeed("deposit", months, rate, compound, taxType, customRate, goal);
    var goalIns = goalNeed("installment", months, rate, compound, taxType, customRate, goal);

    var depProtectTotal = dep.maturityBeforeTax + otherBalance;
    var insProtectTotal = ins.maturityBeforeTax + otherBalance;
    var lim = productLimit(taxType);

    return {
      mode: mode, months: months, rate: rate, compound: compound,
      taxType: taxType, customRate: customRate,
      principal: principal, monthly: monthly, otherBalance: otherBalance, goal: goal,
      taxLabel: TAX_LABELS[taxType], compoundLabel: COMPOUND_LABELS[compound], modeLabel: MODE_LABELS[mode],
      deposit: dep, installment: ins,
      gridDeposit: gridDeposit, gridInstallment: gridInstallment,
      gridRates: scenRates, gridPeriods: GRID_PERIODS,
      rateRowsDeposit: rateRowsDeposit, rateRowsInstallment: rateRowsInstallment,
      goalDeposit: goalDep, goalInstallment: goalIns,
      protectDeposit: {
        total: depProtectTotal, over: depProtectTotal > DEPOSIT_PROTECTION_LIMIT,
        excess: Math.max(0, depProtectTotal - DEPOSIT_PROTECTION_LIMIT),
        headroom: Math.max(0, DEPOSIT_PROTECTION_LIMIT - depProtectTotal)
      },
      protectInstallment: {
        total: insProtectTotal, over: insProtectTotal > DEPOSIT_PROTECTION_LIMIT,
        excess: Math.max(0, insProtectTotal - DEPOSIT_PROTECTION_LIMIT),
        headroom: Math.max(0, DEPOSIT_PROTECTION_LIMIT - insProtectTotal)
      },
      limitDeposit: { limit: lim, over: (lim !== null && dep.totalPrincipal > lim) },
      limitInstallment: { limit: lim, over: (lim !== null && ins.totalPrincipal > lim) }
    };
  }

  window.DSI = {
    compute: compute, parseMoney: parseMoney, TAX_TYPES: TAX_TYPES,
    TAX_LABELS: TAX_LABELS, COMPOUND_LABELS: COMPOUND_LABELS, MODE_LABELS: MODE_LABELS
  };

  /* ── UI ─────────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function val(id) { var el = $(id); return el ? el.value : ""; }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function won(n) { return Math.round(n || 0).toLocaleString("ko-KR") + "원"; }
  function wonAbs(n) { return Math.abs(Math.round(n || 0)).toLocaleString("ko-KR") + "원"; }
  function comma(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[^0-9]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function pct(x) { return String(Math.round(x * 100) / 100); }

  var MONEY_IDS = ["principal", "monthly", "otherBalance", "goal"];
  var NUM_IDS = ["months", "rate", "customRate"];

  var DEFAULTS = {
    mode: "installment", months: "12", rate: "3.5", compound: "simple", taxType: "general",
    customRate: "15.4", principal: "0", monthly: "500000", otherBalance: "0", goal: "10000000"
  };
  var PRESETS = {
    p1: { mode: "installment", months: "12", rate: "3.5", compound: "simple", taxType: "general", customRate: "15.4", principal: "0", monthly: "500000", otherBalance: "0", goal: "10000000" },
    p2: { mode: "installment", months: "24", rate: "3.8", compound: "simple", taxType: "general", customRate: "15.4", principal: "0", monthly: "1000000", otherBalance: "0", goal: "30000000" },
    p3: { mode: "deposit", months: "12", rate: "3.2", compound: "simple", taxType: "general", customRate: "15.4", principal: "100000000", monthly: "0", otherBalance: "0", goal: "100000000" },
    p4: { mode: "deposit", months: "24", rate: "3.4", compound: "annual", taxType: "taxfree", customRate: "15.4", principal: "50000000", monthly: "0", otherBalance: "0", goal: "50000000" },
    p5: { mode: "deposit", months: "12", rate: "3.6", compound: "simple", taxType: "mutual2026", customRate: "15.4", principal: "30000000", monthly: "0", otherBalance: "0", goal: "30000000" },
    p6: { mode: "deposit", months: "24", rate: "3.7", compound: "simple", taxType: "mutualLow", customRate: "15.4", principal: "30000000", monthly: "0", otherBalance: "0", goal: "30000000" },
    p7: { mode: "installment", months: "24", rate: "3.5", compound: "simple", taxType: "general", customRate: "15.4", principal: "0", monthly: "400000", otherBalance: "0", goal: "10000000" },
    p8: { mode: "compare", months: "12", rate: "3.5", compound: "simple", taxType: "general", customRate: "15.4", principal: "6000000", monthly: "500000", otherBalance: "0", goal: "10000000" }
  };
  var DEFAULT_PRESET = "p1";

  function setModeTabs(mode) {
    var tabs = document.querySelectorAll(".mode-tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute("aria-pressed", tabs[i].getAttribute("data-mode") === mode ? "true" : "false");
    }
    $("mode").value = mode;
  }

  function togglePanels() {
    var mode = val("mode");
    var isDep = mode === "deposit" || mode === "compare";
    var isIns = mode === "installment" || mode === "compare";
    $("principalField").hidden = !isDep;
    $("monthlyField").hidden = !isIns;
    $("customRateField").hidden = val("taxType") !== "custom";
    $("gridDepositWrap").hidden = !isDep;
    $("gridInstallmentWrap").hidden = !isIns;
    $("schedDepositWrap").hidden = !isDep;
    $("schedInstallmentWrap").hidden = !isIns;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    var st = {}, k;
    for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) st[k] = DEFAULTS[k];
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k)) st[k] = p[k];
    setModeTabs(st.mode);
    $("months").value = st.months; $("rate").value = st.rate; $("compound").value = st.compound;
    $("taxType").value = st.taxType; $("customRate").value = st.customRate;
    for (var i = 0; i < MONEY_IDS.length; i++) $(MONEY_IDS[i]).value = comma(st[MONEY_IDS[i]]);
    togglePanels();
    render();
  }

  function readState() {
    var st = { mode: val("mode"), months: val("months"), rate: val("rate"), compound: val("compound"), taxType: val("taxType"), customRate: val("customRate") };
    for (var i = 0; i < MONEY_IDS.length; i++) st[MONEY_IDS[i]] = val(MONEY_IDS[i]);
    return st;
  }

  var lastResult = null, lastState = null;

  function row(label, amountText, note, cls) {
    return '<tr class="' + (cls || "") + '"><th>' + label + '</th><td class="num">' + amountText + '</td><td class="step-note">' + (note || "") + '</td></tr>';
  }

  function interestNote(kind, p, r) {
    if (kind === "deposit") {
      if (p.compound === "simple") return "원금 × " + pct(r.rate) + "% × " + r.months + " ÷ 12 (단리)";
      if (p.compound === "annual") return "원금 × ((1 + " + pct(r.rate) + "%)^(" + r.months + " ÷ 12) − 1) — 연복리";
      if (p.compound === "quarterly") return "원금 × ((1 + " + pct(r.rate) + "% ÷ 4)^(" + r.months + " ÷ 3) − 1) — 분기복리";
      return "원금 × ((1 + " + pct(r.rate) + "% ÷ 12)^" + r.months + " − 1) — 월복리";
    }
    if (p.compound === "simple") return "월 " + won(r.monthly) + " × " + pct(r.rate) + "% ÷ 12 × " + r.months + " × " + (r.months + 1) + " ÷ 2 (단리 · 월초 납입)";
    return "월 " + won(r.monthly) + " × (1 + i) × ((1 + i)^" + r.months + " − 1) ÷ i − 월 " + won(r.monthly) + " × " + r.months + " (i = " + pct(r.rate) + "% ÷ 12, 월복리)";
  }

  function flowRows(kind, p, r) {
    var html = [];
    var label = kind === "deposit" ? "정기예금" : "정기적금";
    var taxText = r.taxType === "custom" ? ("직접 입력 세율 " + pct(r.customRate) + "%") : r.taxLabel;
    if (r.mode === "compare") {
      html.push('<tr class="total-row"><td colspan="3">▶ ' + label + (kind === "deposit" ? " — 원금 " + won(p.totalPrincipal) : " — 월 " + won(r.monthly) + " × " + r.months + "개월 = " + won(p.totalPrincipal)) + '</td></tr>');
    }
    if (kind === "deposit") {
      html.push(row("① 원금 (예치 금액)", won(p.totalPrincipal), r.months + "개월 · 연 " + pct(r.rate) + "% · " + COMPOUND_LABELS[p.compound] + " · " + taxText, ""));
    } else {
      html.push(row("① 총 납입 원금", won(p.totalPrincipal), "월 " + won(r.monthly) + " × " + r.months + "개월 · 연 " + pct(r.rate) + "% · " + COMPOUND_LABELS[p.compound] + " · " + taxText, ""));
    }
    html.push(row("② 세전 이자", won(p.interest), interestNote(kind, p, r), ""));
    html.push(row("(−) 소득세", won(p.incomeTax), "이자 × " + pct(p.rates.income) + "%" + (p.rates.custom ? " (직접 입력 세율)" : " (소득세법 제129조)"), ""));
    html.push(row("(−) 지방소득세", won(p.localTax), "소득세 × 10% (지방세법 제103조의13)" + (p.localTax === 0 ? " — 비과세·분리과세 또는 소득세 0원" : ""), ""));
    html.push(row("(−) 농어촌특별세", won(p.ruralTax), "(이자 × 14% − 소득세) × 10% (농어촌특별세법 제5조)" + (p.ruralTax === 0 ? " — 해당 없음" : ""), ""));
    var effTax = p.interest > 0 ? Math.round(p.totalTax / p.interest * 10000) / 100 : 0;
    html.push(row("(−) 세금 합계", won(p.totalTax), "합계 세율 " + pct(p.roundTripRate) + "% · 이자 대비 실효세율 " + pct(effTax) + "%", ""));
    html.push(row("= 세후 이자", won(p.afterTaxInterest), "세전 이자 " + won(p.interest) + " − 세금 " + won(p.totalTax), "base-row"));
    html.push(row("= 세후 만기 수령액", won(p.maturityAfterTax), "원금(총 납입) " + won(p.totalPrincipal) + " + 세후 이자 " + won(p.afterTaxInterest), "total-row"));
    html.push(row("세후 연 수익률", pct(p.afterTaxAnnualRate) + "%", "세후 이자 ÷ 원금(총 납입) × 12 ÷ " + r.months + " (세전 " + pct(p.preTaxAnnualRate) + "%)", ""));
    html.push(row("연환산 세전 이자 (금융소득 판정)", won(p.annualInterest), "이자 × 12 ÷ " + r.months + " — 2,000만원 초과 시 금융소득종합과세(소득세법 제14조③6호)", ""));
    return html.join("");
  }

  function enrich(p, tx) {
    p.rates = { income: tx.incomeRate, local: tx.localRate, rural: tx.ruralRate, custom: !!tx.custom };
    return p;
  }

  function renderFlow(r) {
    var dep = enrich(r.deposit, r.taxType === "custom" ? { incomeRate: r.customRate, localRate: 0, ruralRate: 0, custom: true } : rateInfo(r.taxType));
    var ins = enrich(r.installment, r.taxType === "custom" ? { incomeRate: r.customRate, localRate: 0, ruralRate: 0, custom: true } : rateInfo(r.taxType));
    var html = "";
    if (r.mode === "deposit") html = flowRows("deposit", dep, r);
    else if (r.mode === "installment") html = flowRows("installment", ins, r);
    else html = flowRows("deposit", dep, r) + flowRows("installment", ins, r);
    $("flowBody").innerHTML = html;
  }

  function rateInfo(taxType) {
    if (taxType === "custom") return { incomeRate: 0, localRate: 0, ruralRate: 0 };
    var t = TAX_TYPES[taxType];
    var incomeRate = round2(t.income * 100);
    return {
      incomeRate: incomeRate,
      localRate: t.local ? round2(incomeRate * 0.1) : 0,
      ruralRate: t.rural ? round2((14 - incomeRate) * 0.1) : 0
    };
  }

  function stackSegs(p) {
    var total = p.maturityBeforeTax;
    if (total <= 0) return '<div class="seg" style="width:100%;background:#e5e7eb"></div>';
    var w1 = p.totalPrincipal / total * 100, w2 = p.afterTaxInterest / total * 100, w3 = p.totalTax / total * 100;
    function seg(w, color, text) {
      if (w <= 0) return "";
      var label = w >= 12 ? esc(text) : "";
      return '<div class="seg" style="width:' + w.toFixed(3) + '%;background:' + color + '" title="' + esc(text) + '">' + label + '</div>';
    }
    return seg(w1, "#1d4ed8", "원금 " + pct(w1) + "%") + seg(w2, "#059669", "세후 이자 " + pct(w2) + "%") + seg(w3, "#f59e0b", "세금 " + pct(w3) + "%");
  }

  function renderStack(r) {
    var bar = $("stackBar"), legend = $("stackLegend");
    var dep = r.deposit, ins = r.installment;
    function leg(p, tag) {
      var total = p.maturityBeforeTax;
      var f = function (x) { return total > 0 ? pct(Math.round(x / total * 10000) / 100) + "%" : "0%"; };
      return '<span><i style="background:#1d4ed8"></i>' + tag + '원금 ' + won(p.totalPrincipal) + ' (' + f(p.totalPrincipal) + ')</span>' +
        '<span><i style="background:#059669"></i>세후 이자 ' + won(p.afterTaxInterest) + ' (' + f(p.afterTaxInterest) + ')</span>' +
        '<span><i style="background:#f59e0b"></i>세금 ' + won(p.totalTax) + ' (' + f(p.totalTax) + ')</span>';
    }
    if (r.mode === "compare") {
      bar.className = "stack-wrap";
      bar.style.display = "block";
      bar.style.height = "auto";
      bar.innerHTML = '<div class="stack-bar" style="margin-top:0">' + stackSegs(dep) + '</div><div class="note-mini" style="margin:-4px 0 8px">▲ 정기예금 (원금 ' + won(dep.totalPrincipal) + ')</div>' +
        '<div class="stack-bar">' + stackSegs(ins) + '</div><div class="note-mini" style="margin:4px 0 0">▲ 정기적금 (총 납입 ' + won(ins.totalPrincipal) + ')</div>';
      legend.innerHTML = leg(dep, "예금 — ") + leg(ins, "적금 — ");
    } else {
      var p = r.mode === "deposit" ? dep : ins;
      bar.className = "stack-bar";
      bar.style.display = "flex";
      bar.style.height = "";
      bar.innerHTML = stackSegs(p);
      legend.innerHTML = leg(p, "");
    }
    var tp = r.mode === "installment" ? ins : dep;
    if (r.mode === "compare") {
      setText("taxIncome", "예금 " + won(dep.incomeTax) + " · 적금 " + won(ins.incomeTax));
      setText("taxLocal", "예금 " + won(dep.localTax) + " · 적금 " + won(ins.localTax));
      setText("taxRural", "예금 " + won(dep.ruralTax) + " · 적금 " + won(ins.ruralTax));
      setText("taxTotal", "예금 " + won(dep.totalTax) + " · 적금 " + won(ins.totalTax));
    } else {
      setText("taxIncome", won(tp.incomeTax));
      setText("taxLocal", won(tp.localTax));
      setText("taxRural", won(tp.ruralTax));
      var eff = tp.interest > 0 ? Math.round(tp.totalTax / tp.interest * 10000) / 100 : 0;
      setText("taxTotal", won(tp.totalTax) + " (" + pct(eff) + "%)");
    }
  }

  function renderGoal(r) {
    setText("goalLine", "");
    var line = $("goalLine");
    var compLabel = r.compound;
    var taxShort = r.taxType === "custom" ? "직접 입력 " + pct(r.customRate) + "%" : TAX_SHORT[r.taxType];
    line.innerHTML = "목표 세후 수령액 <strong>" + won(r.goal) + "</strong> · 현재 조건: " + r.months + "개월 · 연 " + pct(r.rate) + "% · " + COMPOUND_LABELS[compLabel] + " · " + esc(taxShort) +
      (r.goal <= 0 ? " — 목표 금액을 입력하세요." : "");
    var dep = r.deposit, ins = r.installment;
    if (r.goal <= 0) {
      setText("goalNeedDeposit", "—"); setText("goalNeedInstallment", "—");
      setText("goalSubDeposit", "목표 금액을 입력하면 필요 원금을 계산합니다.");
      setText("goalSubInstallment", "목표 금액을 입력하면 필요 월 납입액을 계산합니다.");
      return;
    }
    if (r.goalDeposit === null) { setText("goalNeedDeposit", "계산 불가"); setText("goalSubDeposit", "상한 초과"); }
    else {
      setText("goalNeedDeposit", won(r.goalDeposit));
      if (dep.maturityAfterTax >= r.goal) setText("goalSubDeposit", "현재 예치 원금 " + won(r.principal) + "으로 목표 충족 (" + won(dep.maturityAfterTax) + " · 여유 " + won(dep.maturityAfterTax - r.goal) + ")");
      else setText("goalSubDeposit", "현재 예치 원금 " + won(r.principal) + " → " + won(r.goal - dep.maturityAfterTax) + " 부족 (원금 " + won(Math.max(0, r.goalDeposit - r.principal)) + " 더 필요)");
    }
    if (r.goalInstallment === null) { setText("goalNeedInstallment", "계산 불가"); setText("goalSubInstallment", "상한 초과"); }
    else {
      setText("goalNeedInstallment", won(r.goalInstallment) + " / 월");
      if (ins.maturityAfterTax >= r.goal) setText("goalSubInstallment", "현재 월 " + won(r.monthly) + "으로 목표 충족 (" + won(ins.maturityAfterTax) + " · 여유 " + won(ins.maturityAfterTax - r.goal) + ")");
      else setText("goalSubInstallment", "현재 월 " + won(r.monthly) + " → " + won(r.goal - ins.maturityAfterTax) + " 부족 (월 " + won(Math.max(0, r.goalInstallment - r.monthly)) + " 더 필요)");
    }
  }

  function renderRateTable(r) {
    var rows = [];
    setText("ratePeriodTxt", String(r.months));
    function add(label, x, isCur) {
      rows.push('<tr class="' + (isCur ? "base-row" : "") + '"><th>' + label + '</th><td class="num">' + pct(x.rate) + '%' + (isCur ? " (현재)" : "") + '</td><td class="num">' + won(x.interest) + '</td><td class="num">' + won(x.totalTax) + '</td><td class="num">' + won(x.afterTaxInterest) + '</td><td class="num">' + won(x.maturityAfterTax) + '</td></tr>');
    }
    if (r.mode === "deposit") {
      for (var i = 0; i < 3; i++) add("정기예금", r.rateRowsDeposit[i], i === 1);
    } else if (r.mode === "installment") {
      for (var j = 0; j < 3; j++) add("정기적금", r.rateRowsInstallment[j], j === 1);
    } else {
      for (var k = 0; k < 3; k++) {
        add("정기예금", r.rateRowsDeposit[k], k === 1);
        add("정기적금", r.rateRowsInstallment[k], k === 1);
      }
    }
    $("rateBody").innerHTML = rows.join("");
  }

  function renderGrid(r) {
    var sr = r.gridRates;
    function head(id, idx, cur) {
      var lbl = "금리 " + pct(sr[idx]) + "%" + (idx === 0 ? " (−1%p)" : (idx === 2 ? " (+1%p)" : " (현재)"));
      setText(id, lbl);
    }
    head("gridDepositH1", 0); head("gridDepositH2", 1); head("gridDepositH3", 2);
    head("gridInstallmentH1", 0); head("gridInstallmentH2", 1); head("gridInstallmentH3", 2);
    setText("gridPeriodsTxt", GRID_PERIODS.join("·"));
    var depLabel = COMPOUND_LABELS[normCompound(r.compound, "deposit")];
    var insLabel = COMPOUND_LABELS[normCompound(r.compound, "installment")];
    var taxShort = r.taxType === "custom" ? "직접 입력 " + pct(r.customRate) + "%" : TAX_SHORT[r.taxType];
    setText("gridDepositCap", "정기예금 — 원금 " + won(r.principal) + " · " + depLabel + " · " + taxShort + " (▶ 현재 기간)");
    setText("gridInstallmentCap", "정기적금 — 월 " + won(r.monthly) + " × 기간 · " + insLabel + " · " + taxShort + " (▶ 현재 기간)");
    function build(grid) {
      return grid.map(function (g) {
        var cls = g.months === r.months ? "base-row" : "";
        var cells = g.cells.map(function (c) { return '<td class="num">' + won(c.maturityAfterTax) + '</td>'; }).join("");
        return '<tr class="' + cls + '"><th>' + g.months + '개월</th>' + cells + '</tr>';
      }).join("");
    }
    $("gridDepositBody").innerHTML = build(r.gridDeposit);
    $("gridInstallmentBody").innerHTML = build(r.gridInstallment);
  }

  function renderSched(r) {
    setText("schedHint", "(" + r.months + "개월 · 세전 기준)");
    var depLabel = COMPOUND_LABELS[normCompound(r.compound, "deposit")];
    var insLabel = COMPOUND_LABELS[normCompound(r.compound, "installment")];
    setText("schedDepositCap", "정기예금 — 원금 " + won(r.principal) + " · " + r.months + "개월 · " + depLabel);
    setText("schedInstallmentCap", "정기적금 — 월 " + won(r.monthly) + " × " + r.months + "개월 · " + insLabel);
    function build(rows) {
      return rows.map(function (x) {
        return '<tr><td>' + x.month + '개월</td><td class="num">' + won(x.principal) + '</td><td class="num">' + won(x.interest) + '</td><td class="num">' + won(x.balance) + '</td></tr>';
      }).join("");
    }
    $("schedDepositBody").innerHTML = build(r.deposit.schedule);
    $("schedInstallmentBody").innerHTML = build(r.installment.schedule);
  }

  function shortTax(r) {
    if (r.taxType === "custom") return "직접 입력 " + pct(r.customRate) + "%";
    return TAX_SHORT[r.taxType];
  }

  function render() {
    var st = readState();
    var r = compute(st);
    lastResult = r; lastState = st;
    togglePanels();

    var dep = r.deposit, ins = r.installment;
    var hero = $("resHero");
    hero.className = "result-hero";
    if (r.mode === "deposit") {
      setText("resCap", "세후 만기 수령액 (정기예금 · 세금 차감 후)");
      setText("resBig", won(dep.maturityAfterTax));
      setText("resSub", "원금 " + won(dep.totalPrincipal) + " + 세후 이자 " + won(dep.afterTaxInterest) + " · 세전 이자 " + won(dep.interest) + " · 세금 " + won(dep.totalTax) + " (" + shortTax(r) + ") · 세후 연 수익률 " + pct(dep.afterTaxAnnualRate) + "%");
      setText("miniK1", "예치 원금"); setText("miniPrincipal", won(dep.totalPrincipal));
      setText("miniK2", "세전 이자"); setText("miniInterest", won(dep.interest));
      setText("miniK3", "세금 합계"); setText("miniTax", won(dep.totalTax));
      setText("miniK4", "세후 이자"); setText("miniAfterTax", won(dep.afterTaxInterest));
      if (dep.totalTax === 0 && dep.interest > 0) hero.className = "result-hero good";
    } else if (r.mode === "installment") {
      setText("resCap", "세후 만기 수령액 (정기적금 · 세금 차감 후)");
      setText("resBig", won(ins.maturityAfterTax));
      setText("resSub", "총 납입 " + won(ins.totalPrincipal) + " + 세후 이자 " + won(ins.afterTaxInterest) + " · 세전 이자 " + won(ins.interest) + " · 세금 " + won(ins.totalTax) + " (" + shortTax(r) + ") · 세후 연 수익률 " + pct(ins.afterTaxAnnualRate) + "%");
      setText("miniK1", "납입 원금 합계"); setText("miniPrincipal", won(ins.totalPrincipal));
      setText("miniK2", "세전 이자"); setText("miniInterest", won(ins.interest));
      setText("miniK3", "세금 합계"); setText("miniTax", won(ins.totalTax));
      setText("miniK4", "세후 이자"); setText("miniAfterTax", won(ins.afterTaxInterest));
      if (ins.totalTax === 0 && ins.interest > 0) hero.className = "result-hero good";
    } else {
      var diff = dep.maturityAfterTax - ins.maturityAfterTax;
      setText("resCap", "예금 vs 적금 — 세후 만기 수령액 차이 (같은 기간·금리·과세)");
      if (diff > 0) setText("resBig", "정기예금이 +" + won(diff) + " 유리");
      else if (diff < 0) setText("resBig", "정기적금이 +" + won(-diff) + " 유리");
      else setText("resBig", "두 상품 세후 수령액이 같습니다");
      setText("resSub", "정기예금 세후 수령 " + won(dep.maturityAfterTax) + " (원금 " + won(dep.totalPrincipal) + " · 세후 이자 " + won(dep.afterTaxInterest) + ") · 정기적금 세후 수령 " + won(ins.maturityAfterTax) + " (총 납입 " + won(ins.totalPrincipal) + " · 세후 이자 " + won(ins.afterTaxInterest) + ") · " + shortTax(r));
      setText("miniK1", "예금 세후 이자"); setText("miniPrincipal", won(dep.afterTaxInterest));
      setText("miniK2", "적금 세후 이자"); setText("miniInterest", won(ins.afterTaxInterest));
      setText("miniK3", "예금 세금"); setText("miniTax", won(dep.totalTax));
      setText("miniK4", "적금 세금"); setText("miniAfterTax", won(ins.totalTax));
    }

    // ── 배지 ──
    var bTax = $("badgeTax"), bProt = $("badgeProtect"), bHigh = $("badgeHighIncome"), bYield = $("badgeYield");
    bTax.textContent = "세율: " + shortTax(r);
    bTax.className = "pill" + (r.taxType === "taxfree" || r.taxType === "mutualLow" || (r.taxType === "custom" && r.customRate === 0) ? " ok" : "");
    var protOver, protTotal, protExcess;
    if (r.mode === "deposit") { protOver = r.protectDeposit.over; protTotal = r.protectDeposit.total; protExcess = r.protectDeposit.excess; }
    else if (r.mode === "installment") { protOver = r.protectInstallment.over; protTotal = r.protectInstallment.total; protExcess = r.protectInstallment.excess; }
    else {
      protOver = r.protectDeposit.over || r.protectInstallment.over;
      protTotal = Math.max(r.protectDeposit.total, r.protectInstallment.total);
      protExcess = Math.max(r.protectDeposit.excess, r.protectInstallment.excess);
    }
    bProt.textContent = protOver ? "⚠ 예금자보호 한도 초과 (+" + won(protExcess) + ")" : "✓ 예금자보호 한도 이내 (1억원)";
    bProt.className = "pill " + (protOver ? "bad" : "ok");
    var annMax;
    if (r.mode === "deposit") annMax = dep.annualInterest;
    else if (r.mode === "installment") annMax = ins.annualInterest;
    else annMax = Math.max(dep.annualInterest, ins.annualInterest);
    bHigh.textContent = annMax > HIGH_INCOME_LIMIT ? "⚠ 금융소득종합과세 대상 (연환산 " + won(annMax) + ")" : "금융소득 2,000만원 이하 — 분리과세";
    bHigh.className = "pill " + (annMax > HIGH_INCOME_LIMIT ? "bad" : "ok");
    bYield.textContent = "세후 연 수익률 " + (r.mode === "compare" ? "예금 " + pct(dep.afterTaxAnnualRate) + "% · 적금 " + pct(ins.afterTaxAnnualRate) + "%" : pct((r.mode === "deposit" ? dep : ins).afterTaxAnnualRate) + "%");
    bYield.className = "pill";

    // ── 메시지 ──
    var msgs = [], bad = false;
    var active = r.mode === "installment" ? ins : dep;
    if (r.mode === "installment" && r.monthly <= 0) { bad = true; msgs.push("<strong>월 납입액이 0원입니다</strong> — 정기적금 월 납입액을 입력하세요."); }
    if (r.mode === "deposit" && r.principal <= 0) { bad = true; msgs.push("<strong>원금이 0원입니다</strong> — 정기예금 원금을 입력하세요."); }
    if (r.mode === "compare") {
      if (dep.totalPrincipal <= 0 && ins.totalPrincipal <= 0) { bad = true; msgs.push("<strong>예금 원금과 적금 월 납입액이 모두 0원입니다</strong> — 비교할 금액을 입력하세요."); }
      else if (dep.totalPrincipal !== ins.totalPrincipal) {
        msgs.push("<strong>비교 금액이 다릅니다</strong> — 정기예금 원금 " + won(dep.totalPrincipal) + "원과 정기적금 총 납입 원금 " + won(ins.totalPrincipal) + "원이 다릅니다. 같은 금액으로 공정하게 비교하려면 예금 원금을 <strong>" + won(ins.totalPrincipal) + "</strong>로 맞춰 보세요.");
      }
    }
    if (r.taxType === "general") {
      msgs.push("일반과세 15.4% — 소득세 14%(소득세법 제129조) + 지방소득세 1.4%(지방세법 제103조의13). 이자 " + won(active.interest) + "원에 세금 " + won(active.totalTax) + "원(소득세 " + won(active.incomeTax) + " + 지방소득세 " + won(active.localTax) + ").");
    } else if (r.taxType === "taxfree") {
      msgs.push("<strong>비과세종합저축 0%</strong> — 이자·배당 소득세 0%, 지방소득세·농어촌특별세도 0원입니다. 1인당 원금 5,000만원 한도(전 금융기관 합산, 세금우대 잔액 차감), 2028.12.31.까지 가입분이 대상이며 대상은 65세 이상 기초연금 수급자·장애인·독립유공자·국가유공 상이자·기초생활수급자·고엽제후유의증환자·5·18민주화운동부상자 7가지입니다(조특법 제88조의2).");
      var overD = r.limitDeposit.over && r.mode !== "installment", overI = r.limitInstallment.over && r.mode !== "deposit";
      if (overD || overI) {
        var overAmt = Math.max(r.mode === "deposit" ? r.principal - TAXFREE_LIMIT : 0, r.mode === "installment" ? ins.totalPrincipal - TAXFREE_LIMIT : 0, r.mode === "compare" ? Math.max(r.principal - TAXFREE_LIMIT, ins.totalPrincipal - TAXFREE_LIMIT) : 0);
        bad = true;
        msgs.push("<strong>비과세종합저축 한도 초과</strong> — 원금이 1인당 한도 5,000만원을 " + won(overAmt) + " 초과했습니다. 초과분 이자는 비과세가 적용되지 않습니다(조특법 제88조의2①).");
      }
    } else if (r.taxType === "mutual2026") {
      msgs.push("<strong>조합등예탁금 2026년 가입 5.9%</strong> — 소득세 5%(" + won(active.incomeTax) + ") + 농어촌특별세 0.9%(" + won(active.ruralTax) + "), 지방소득세 없음·종합과세 제외. 1인당 3,000만원 한도(모든 조합 합산). 세율은 가입한 해 기준이며 2027.1.1. 이후 가입분은 9.5%입니다(조특법 제89조의3①1호, 2025.12.23. 개정).");
      if (active === dep && r.limitDeposit.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 예치 원금이 1인당 한도 3,000만원을 " + won(r.principal - MUTUAL_LIMIT) + " 초과했습니다."); }
      if (active === ins && r.limitInstallment.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 총 납입 원금이 1인당 한도 3,000만원을 " + won(ins.totalPrincipal - MUTUAL_LIMIT) + " 초과했습니다."); }
    } else if (r.taxType === "mutual2027") {
      msgs.push("<strong>조합등예탁금 2027년 이후 가입 9.5%</strong> — 소득세 9%(" + won(active.incomeTax) + ") + 농어촌특별세 0.5%(" + won(active.ruralTax) + "), 지방소득세 없음·종합과세 제외. 1인당 3,000만원 한도. 2025년까지 가입분은 비과세(농특세 1.4%), 2026년 가입분은 5.9%입니다(조특법 제89조의3①2호).");
      if (active === dep && r.limitDeposit.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 예치 원금이 1인당 한도 3,000만원을 " + won(r.principal - MUTUAL_LIMIT) + " 초과했습니다."); }
      if (active === ins && r.limitInstallment.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 총 납입 원금이 1인당 한도 3,000만원을 " + won(ins.totalPrincipal - MUTUAL_LIMIT) + " 초과했습니다."); }
    } else if (r.taxType === "mutualLow") {
      msgs.push("<strong>조합등예탁금 소득기준 충족 1.4%</strong> — 소득세 0원 + 농어촌특별세 1.4%(" + won(active.ruralTax) + "). 대상: 농협·수협·산림조합 조합원 또는 직전 과세기간 총급여 7,000만원 이하·종합소득금액 6,000만원 이하, 2026~2028년 가입분(조특법 제89조의3②·제88조의5②1호). 소득확인증명서를 조합에 제출해야 하며 2029년 가입 5.9%, 2030년 이후 9.5%로 오릅니다.");
      if (active === dep && r.limitDeposit.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 예치 원금이 1인당 한도 3,000만원을 " + won(r.principal - MUTUAL_LIMIT) + " 초과했습니다."); }
      if (active === ins && r.limitInstallment.over) { bad = true; msgs.push("<strong>조합등예탁금 한도 초과</strong> — 총 납입 원금이 1인당 한도 3,000만원을 " + won(ins.totalPrincipal - MUTUAL_LIMIT) + " 초과했습니다."); }
    } else if (r.taxType === "taxpref") {
      msgs.push("<strong>세금우대종합저축 9.5%</strong> — 2014.12.31. 이전 가입분만 해당(신규 가입 불가). 소득세 9%(" + won(active.incomeTax) + ") + 농어촌특별세 0.5%(" + won(active.ruralTax) + "), 지방소득세 없음. 1인당 1,000만원(비과세 대상자는 3,000만원) 한도, 1년 내 해지 시 추징(조특법 제89조).");
    } else {
      msgs.push("<strong>직접 입력 세율 " + pct(r.customRate) + "%</strong> — 이자 × " + pct(r.customRate) + "%만 반영했습니다(지방소득세·농어촌특별세는 별도로 더하지 않음).");
    }
    // 예금자보호
    var protTotal2, protExcess2, protOver2;
    if (r.mode === "compare") {
      var use = dep.maturityBeforeTax >= ins.maturityBeforeTax ? r.protectDeposit : r.protectInstallment;
      protOver2 = use.over; protTotal2 = use.total; protExcess2 = use.excess;
    } else if (r.mode === "deposit") { protTotal2 = r.protectDeposit.total; protOver2 = r.protectDeposit.over; protExcess2 = r.protectDeposit.excess; }
    else { protTotal2 = r.protectInstallment.total; protOver2 = r.protectInstallment.over; protExcess2 = r.protectInstallment.excess; }
    if (protOver2) {
      bad = true;
      msgs.push("<strong>예금자보호 한도 초과</strong> — 같은 금융회사 예금 합계(세전) " + won(protTotal2) + "원이 2025.9.1. 시행 한도 1억원을 " + won(protExcess2) + " 초과합니다. 초과분은 예금보험공사 보호 대상이 아닙니다(예금자보호법 시행령 제18조⑦).");
    } else {
      msgs.push("예금자보호 한도 이내 — 같은 금융회사 예금 합계(세전) " + won(protTotal2) + "원, 한도 1억원까지 남은 금액 " + won(DEPOSIT_PROTECTION_LIMIT - protTotal2) + "원(2025.9.1. 시행, 예금자보호법 시행령 제18조⑦). 퇴직연금(DC·IRP)·연금저축·보험은 별도 한도입니다.");
    }
    // 금융소득 2,000만원
    if (annMax > HIGH_INCOME_LIMIT) {
      msgs.push("<strong>금융소득종합과세 주의</strong> — 연환산 세전 이자 " + won(annMax) + "원이 연 2,000만원을 초과합니다. 다른 이자·배당과 합산해 종합과세되므로 <a href=\"/financial-income-tax-calculator/\">금융소득종합과세 계산기</a>로 추가세액을 확인하세요(소득세법 제14조③6호).");
    } else {
      msgs.push("연환산 세전 이자 " + won(annMax) + "원 — 금융소득 2,000만원 이하로 원천징수 분리과세로 종결됩니다(비과세·분리과세 소득은 합산 제외).");
    }
    // 복리 효과
    if (r.compound !== "simple") {
      var simpleDep = product("deposit", r.principal, 0, r.months, r.rate, "simple", r.taxType, r.customRate);
      var simpleIns = product("installment", 0, r.monthly, r.months, r.rate, "simple", r.taxType, r.customRate);
      if (r.mode === "deposit") msgs.push("<strong>복리 효과</strong> — " + COMPOUND_LABELS[dep.compound] + " 세전 이자 " + won(dep.interest) + "원 vs 같은 조건 단리 " + won(simpleDep.interest) + "원 (+" + won(Math.max(0, dep.interest - simpleDep.interest)) + ").");
      if (r.mode === "installment") msgs.push("<strong>복리 효과</strong> — 월복리 세전 이자 " + won(ins.interest) + "원 vs 같은 조건 단리 " + won(simpleIns.interest) + "원 (+" + won(Math.max(0, ins.interest - simpleIns.interest)) + ")." + (normCompound(r.compound, "installment") === "monthly" && (r.compound === "annual" || r.compound === "quarterly") ? " 적립식은 단리·월복리만 지원하므로 월복리로 계산했습니다." : ""));
      if (r.mode === "compare") msgs.push("<strong>복리 효과</strong> — 예금 " + COMPOUND_LABELS[dep.compound] + " 이자 " + won(dep.interest) + "원(단리 " + won(simpleDep.interest) + ") · 적금 " + COMPOUND_LABELS[ins.compound] + " 이자 " + won(ins.interest) + "원(단리 " + won(simpleIns.interest) + ").");
    }
    if (r.rate <= 0) msgs.push("연 이자율이 0%로 입력되어 이자가 0원으로 계산되었습니다.");
    if (r.taxType === "taxfree") msgs.push("비과세종합저축은 만기 전 계약기간이 끝나면 그 이후 발생 이자는 과세됩니다(시행령 제82조의2⑤).");
    msgs.push("세전 이자 " + won(active.interest) + "원 − 세금 " + won(active.totalTax) + "원(소득세 " + won(active.incomeTax) + " + 지방소득세 " + won(active.localTax) + " + 농어촌특별세 " + won(active.ruralTax) + ") = 세후 이자 " + won(active.afterTaxInterest) + "원. 이자 원 단위·세액 10원 미만 절사(국고금 관리법 제47조①).");

    var box = $("resMsg");
    box.className = "warn" + (bad ? " warn-bad" : "");
    box.innerHTML = "<ul><li>" + msgs.join("</li><li>") + "</li></ul>";

    renderFlow(r);
    renderStack(r);
    renderGoal(r);
    renderRateTable(r);
    renderGrid(r);
    renderSched(r);
  }

  /* ── CSV · 복사 · 인쇄 ───────────────────────────────────────────── */
  function csvRows() {
    var r = lastResult;
    if (!r) return [];
    var lines = [];
    lines.push(["구분", "값"]);
    lines.push(["기준일", "2026-12-27"]);
    lines.push(["상품 유형", MODE_LABELS[r.mode]]);
    lines.push(["기간(개월)", r.months]);
    lines.push(["연 이자율(%)", r.rate]);
    lines.push(["계산 방식", COMPOUND_LABELS[r.compound]]);
    lines.push(["과세 유형", shortTax(r)]);
    lines.push(["목표 세후 수령액(원)", r.goal]);
    lines.push([]);
    function block(kind, p, r) {
      var label = kind === "deposit" ? "정기예금" : "정기적금";
      lines.push(["[" + label + "]", ""]);
      lines.push(["총 원금(원)", p.totalPrincipal]);
      lines.push(["세전 이자(원)", p.interest]);
      lines.push(["소득세(원)", p.incomeTax]);
      lines.push(["지방소득세(원)", p.localTax]);
      lines.push(["농어촌특별세(원)", p.ruralTax]);
      lines.push(["세금 합계(원)", p.totalTax]);
      lines.push(["세후 이자(원)", p.afterTaxInterest]);
      lines.push(["세전 만기 금액(원)", p.maturityBeforeTax]);
      lines.push(["세후 만기 수령액(원)", p.maturityAfterTax]);
      lines.push(["세후 연 수익률(%)", p.afterTaxAnnualRate]);
      lines.push(["연환산 세전 이자(원)", p.annualInterest]);
      lines.push(["예금자보호 합산 총액(원)", p.maturityBeforeTax + r.otherBalance]);
      lines.push([]);
    }
    if (r.mode === "deposit") block("deposit", r.deposit, r);
    else if (r.mode === "installment") block("installment", r.installment, r);
    else { block("deposit", r.deposit, r); block("installment", r.installment, r); }
    lines.push(["[목표 역산]", ""]);
    lines.push(["정기예금 필요 예치 원금(원)", r.goalDeposit === null ? "" : r.goalDeposit]);
    lines.push(["정기적금 필요 월 납입액(원)", r.goalInstallment === null ? "" : r.goalInstallment]);
    lines.push([]);
    lines.push(["[금리별 비교 — 현재 기간 " + r.months + "개월]", ""]);
    lines.push(["구분", "금리(%)", "세전 이자(원)", "세금(원)", "세후 이자(원)", "세후 만기 수령액(원)"]);
    var i;
    if (r.mode !== "installment") for (i = 0; i < 3; i++) { var x = r.rateRowsDeposit[i]; lines.push(["정기예금", x.rate, x.interest, x.totalTax, x.afterTaxInterest, x.maturityAfterTax]); }
    if (r.mode !== "deposit") for (i = 0; i < 3; i++) { var y = r.rateRowsInstallment[i]; lines.push(["정기적금", y.rate, y.interest, y.totalTax, y.afterTaxInterest, y.maturityAfterTax]); }
    lines.push([]);
    lines.push(["[만기별·금리별 비교 — 세후 만기 수령액(원)]", ""]);
    lines.push(["기간(개월)", "금리 " + r.gridRates[0] + "%", "금리 " + r.gridRates[1] + "%(현재)", "금리 " + r.gridRates[2] + "%"]);
    if (r.mode !== "installment") for (i = 0; i < r.gridDeposit.length; i++) { var gd = r.gridDeposit[i]; lines.push(["예금 " + gd.months + "개월", gd.cells[0].maturityAfterTax, gd.cells[1].maturityAfterTax, gd.cells[2].maturityAfterTax]); }
    if (r.mode !== "deposit") for (i = 0; i < r.gridInstallment.length; i++) { var gi = r.gridInstallment[i]; lines.push(["적금 " + gi.months + "개월", gi.cells[0].maturityAfterTax, gi.cells[1].maturityAfterTax, gi.cells[2].maturityAfterTax]); }
    lines.push([]);
    if (r.mode !== "installment") {
      lines.push(["[월별 추이 — 정기예금]", ""]);
      lines.push(["월", "원금 누계(원)", "세전 이자 누계(원)", "세전 잔액(원)"]);
      for (i = 0; i < r.deposit.schedule.length; i++) { var sd = r.deposit.schedule[i]; lines.push([sd.month, sd.principal, sd.interest, sd.balance]); }
      lines.push([]);
    }
    if (r.mode !== "deposit") {
      lines.push(["[월별 추이 — 정기적금]", ""]);
      lines.push(["월", "납입 원금 누계(원)", "세전 이자 누계(원)", "세전 잔액(원)"]);
      for (i = 0; i < r.installment.schedule.length; i++) { var si = r.installment.schedule[i]; lines.push([si.month, si.principal, si.interest, si.balance]); }
      lines.push([]);
    }
    lines.push(["안내", "참고용 모의 계산. 은행별 우대금리·중도해지 이율·별도 세제 상품·금융소득종합과세 추가세액·건강보험 영향 미반영. 세전 이자 원 단위 절사, 세액 10원 미만 절사(국고금 관리법 제47조①). 금융·세무 자문 아님. 기준일 2026-12-27."]);
    return lines;
  }

  function downloadCsv() {
    var lines = csvRows();
    var text = lines.map(function (l) {
      return l.map(function (c) {
        var s = String(c === null || c === undefined ? "" : c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\r\n");
    var blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "deposit-savings-" + (lastResult ? lastResult.mode + "-" + lastResult.months + "m" : "calc") + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function summaryText() {
    var r = lastResult;
    if (!r) return "";
    var out = ["[2026~2027 예금·적금 이자 계산 결과 — 기준일 2026-12-27]"];
    out.push("상품 유형: " + MODE_LABELS[r.mode] + " · " + r.months + "개월 · 연 " + pct(r.rate) + "% · " + COMPOUND_LABELS[r.compound] + " · " + shortTax(r));
    function line(kind, p) {
      var lb = kind === "deposit" ? "정기예금" : "정기적금";
      out.push(lb + ": 원금 " + won(p.totalPrincipal) + " | 세전 이자 " + won(p.interest) + " | 세금 " + won(p.totalTax) + " (소득세 " + won(p.incomeTax) + "·지방소득세 " + won(p.localTax) + "·농어촌특별세 " + won(p.ruralTax) + ") | 세후 이자 " + won(p.afterTaxInterest) + " | 세후 만기 수령액 " + won(p.maturityAfterTax));
    }
    if (r.mode === "deposit") line("deposit", r.deposit);
    else if (r.mode === "installment") line("installment", r.installment);
    else { line("deposit", r.deposit); line("installment", r.installment); }
    if (r.goal > 0) out.push("목표 " + won(r.goal) + " 역산: 정기예금 필요 원금 " + (r.goalDeposit === null ? "-" : won(r.goalDeposit)) + " / 정기적금 필요 월 납입액 " + (r.goalInstallment === null ? "-" : won(r.goalInstallment)));
    out.push("예금자보호 한도 1억원 · 금융소득종합과세 기준 2,000만원 · 참고용 모의 계산(금융·세무 자문 아님).");
    return out.join("\n");
  }

  function copyResult() {
    var text = summaryText();
    var msg = $("copyMsg");
    function done() { msg.textContent = "복사됨 ✓"; setTimeout(function () { msg.textContent = ""; }, 2500); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { msg.textContent = "복사 실패 — 직접 선택해 복사하세요"; }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  function init() {
    var presets = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });

    var tabs = document.querySelectorAll(".mode-tab");
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function () {
        var mode = this.getAttribute("data-mode");
        setModeTabs(mode);
        var st = readState();
        if (mode === "deposit" && parseMoney(st.principal) === 0) $("principal").value = comma("10000000");
        if (mode === "installment" && parseMoney(st.monthly) === 0) $("monthly").value = comma("500000");
        if (mode === "compare") {
          if (parseMoney(val("principal")) === 0) $("principal").value = comma("6000000");
          if (parseMoney(val("monthly")) === 0) $("monthly").value = comma("500000");
        }
        render();
      });
    }

    for (var m = 0; m < MONEY_IDS.length; m++) {
      (function (el) {
        if (!el) return;
        el.addEventListener("input", function () { el.value = comma(el.value); render(); });
      })($(MONEY_IDS[m]));
    }
    for (var n = 0; n < NUM_IDS.length; n++) {
      (function (el) { if (el) el.addEventListener("input", render); })($(NUM_IDS[n]));
    }
    $("compound").addEventListener("change", render);
    $("taxType").addEventListener("change", render);

    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);
    $("copyBtn").addEventListener("click", copyResult);

    applyPreset(DEFAULT_PRESET);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
