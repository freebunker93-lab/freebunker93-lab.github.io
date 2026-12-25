/* 2026~2027 종합소득세 계산기 (사업·프리랜서·N잡러 · 단순/기준경비율 & 지방소득세) — 계산 엔진 + UI (웹도구 42호)
   근거: 소득세법 [시행 2026. 7. 1.] [법률 제21221호, 2025. 12. 23., 일부개정] 제47조·제50조·제51조·제51조의3·제55조·제56조의2·
         제59조의2·제59조의3·제59조의4·제70조·제70조의2, 법률 제21548호(2026. 4. 21.), 소득세법 시행령 제143조·제208조,
         조세특례제한법 제86조의3, 국세청 고시 제2026-14호(2025년 귀속 경비율), 지방세법 제92조·제95조·제103조의13.
   기준일 2026-12-26. 참고용 모의 계산 — 세무 자문 아님. */
(function () {
  "use strict";

  var INDUSTRIES = [
    ["940926", "서비스 / 소프트웨어프리랜서", 64.4, 50.2, 20.9],
    ["940909", "서비스 / 컴퓨터프로그래머", 64.1, 49.7, 17.4],
    ["940925", "서비스 / 방과후강사", 69.3, 57.0, 19.3],
    ["940920", "서비스 / 학습지 방문강사", 75.0, 65.0, 31.5],
    ["921505", "영상 / 미디어콘텐츠창작", 71.2, null, 15.8],
    ["724000", "서비스 / 온라인정보제공업", 76.0, null, 20.9],
    ["722000", "서비스 / 응용 소프트웨어 개발 및 공급", 75.2, null, 24.7],
    ["749910", "서비스 / 시각디자인", 78.8, null, 19.1],
    ["749902", "서비스 / 번역 및 통역", 77.5, null, 26.3],
    ["743002", "서비스 / 광고대행", 79.3, null, 27.6],
    ["525101", "소매 / 전자상거래업", 86.0, null, 11.4],
    ["525104", "소매 / SNS마켓", 86.0, null, 10.4],
    ["552101", "음식 / 한식일반", 89.7, null, 9.7],
    ["552303", "음식 / 커피숍", 87.5, null, 15.1],
    ["930203", "서비스 / 일반미용", 82.4, null, 22.0],
    ["809005", "서비스 / 일반교과학원", 80.0, null, 21.5],
    ["702001", "부동산 / 부동산중개업", 78.2, null, 23.4]
  ];

  var BRACKETS = [
    { upper: 14000000, rate: 0.06, prog: 0 },
    { upper: 50000000, rate: 0.15, prog: 1260000 },
    { upper: 88000000, rate: 0.24, prog: 5760000 },
    { upper: 150000000, rate: 0.35, prog: 15440000 },
    { upper: 300000000, rate: 0.38, prog: 19940000 },
    { upper: 500000000, rate: 0.40, prog: 25940000 },
    { upper: 1000000000, rate: 0.42, prog: 35940000 },
    { upper: Infinity, rate: 0.45, prog: 65940000 }
  ];
  var BASIC_PER_PERSON = 1500000, SENIOR_CREDIT = 1000000, DISABLED_CREDIT = 2000000;
  var FEMALE_HEAD_CREDIT = 500000, SINGLE_PARENT_CREDIT = 1000000;
  var YELLOW_CAP = [[40000000, 6000000], [60000000, 5000000], [100000000, 4000000], [Infinity, 2000000]];
  var STANDARD_WORK = 130000, STANDARD_FAITHFUL = 120000, STANDARD_OTHER = 70000;
  var BOOK_RATE = 0.20, BOOK_CAP = 1000000;
  var PENSION_SAVINGS_CAP = 6000000, PENSION_TOTAL_CAP = 9000000;
  var PENSION_LOW_RATE = 0.15, PENSION_HIGH_RATE = 0.12, PENSION_LOW_INCOME = 45000000;
  var LOCAL_RATE = 0.10, WITHHOLD_RATE = 0.03, LABOR_CAP = 20000000, INHUMAN_LIMIT = 40000000;
  var PALETTE = ["#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8", "#7c3aed", "#9333ea", "#dc2626"];
  var DEADLINES = {
    "2026": "신고기한: 2027년 5월 1일~5월 31일(월) · 성실신고확인 대상자 2027년 6월 30일(수)까지 · 개인지방소득세 같은 기한",
    "2027": "신고기한: 2028년 5월 1일~5월 31일(수) · 성실신고확인 대상자 2028년 6월 30일(금)까지 · 개인지방소득세 같은 기한"
  };
  var ELIG_LIMITS = {
    ga: { book: 300000000, simple: 60000000, label: "가군(농림어업·도소매 등)" },
    na: { book: 150000000, simple: 36000000, label: "나군(제조·음식점·정보통신 등)" },
    da: { book: 75000000, simple: 24000000, label: "다군(부동산임대·서비스·교육 등)" }
  };

  function parseMoney(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return Math.max(0, Math.round(v));
    var s = String(v).replace(/[^0-9]/g, "");
    return s ? parseInt(s, 10) : 0;
  }
  function parseIntOr(v, dflt, lo, hi) {
    if (v === null || v === undefined || v === "") return dflt;
    var x = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, "").trim());
    if (isNaN(x)) return dflt;
    x = Math.trunc(x);
    if (x < lo) x = lo;
    if (x > hi) x = hi;
    return x;
  }
  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "") return dflt;
    var x = parseFloat(String(v).replace(/,/g, "").trim());
    return isNaN(x) ? dflt : x;
  }
  function roundHalfUp(x) { return Math.floor(x + 0.5 + 1e-9); }
  function comma(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[^0-9-]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function won(n) { return Math.round(n || 0).toLocaleString("ko-KR") + "원"; }
  function wonAbs(n) { return Math.abs(Math.round(n || 0)).toLocaleString("ko-KR") + "원"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function industryByCode(code) {
    for (var i = 0; i < INDUSTRIES.length; i++) if (INDUSTRIES[i][0] === code) return INDUSTRIES[i];
    return INDUSTRIES[0];
  }
  function laborDeduction(salary) {
    if (salary <= 0) return 0;
    var d;
    if (salary <= 5000000) d = salary * 0.70;
    else if (salary <= 15000000) d = 3500000 + (salary - 5000000) * 0.40;
    else if (salary <= 45000000) d = 7500000 + (salary - 15000000) * 0.15;
    else if (salary <= 100000000) d = 12000000 + (salary - 45000000) * 0.05;
    else d = 14750000 + (salary - 100000000) * 0.02;
    d = Math.min(d, LABOR_CAP, salary);
    return roundHalfUp(d);
  }
  function yellowLimit(bizIncome) {
    for (var i = 0; i < YELLOW_CAP.length; i++) if (bizIncome <= YELLOW_CAP[i][0]) return YELLOW_CAP[i][1];
    return 2000000;
  }
  function bracketTax(taxable) {
    if (taxable <= 0) return { tax: 0, rate: 0, rows: [] };
    var rows = [], total = 0, prev = 0, rateAt = 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      var b = BRACKETS[i];
      if (taxable <= prev) break;
      var amount = Math.min(taxable, b.upper) - prev;
      total += amount * b.rate;
      rows.push({ lower: prev, upper: (b.upper === Infinity ? null : b.upper), rate: b.rate, amount: amount, tax: roundHalfUp(amount * b.rate), idx: i });
      rateAt = b.rate;
      prev = b.upper;
      if (b.upper === Infinity) break;
    }
    return { tax: roundHalfUp(total), rate: rateAt, rows: rows };
  }

  /* ── 핵심 계산 (model.py 와 1:1 대응) ─────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var mode = inp.mode; if (mode !== "direct" && mode !== "simple" && mode !== "basis") mode = "direct";
    var code = inp.industry || "940926";
    var ind = industryByCode(code);

    var income = Math.max(0, parseMoney(inp.income));
    var directExpense = Math.max(0, parseMoney(inp.expense));
    var major = Math.max(0, parseMoney(inp.major));
    var doubleBook = !!inp.doubleBook;
    var salary = Math.max(0, parseMoney(inp.salary));
    var spouse = !!inp.spouse;
    var dependents = parseIntOr(inp.dependents, 0, 0, 10);
    var senior = parseIntOr(inp.senior, 0, 0, 10);
    var disabled = parseIntOr(inp.disabled, 0, 0, 10);
    var singleParent = !!inp.singleParent;
    var femaleHead = !!inp.femaleHead;
    var pension = Math.max(0, parseMoney(inp.pension));
    var yellow = Math.max(0, parseMoney(inp.yellow));
    var faithful = !!inp.faithful;
    var bookkeeping = !!inp.bookkeeping;
    var childCount = parseIntOr(inp.childCount, 0, 0, 10);
    var pensionSavings = Math.max(0, parseMoney(inp.pensionSavings));
    var irp = Math.max(0, parseMoney(inp.irp));
    var auto3 = !!inp.auto3;
    var withholdingIn = Math.max(0, parseMoney(inp.withholding));
    var laborPrepaid = Math.max(0, parseMoney(inp.laborPrepaid));
    var interim = Math.max(0, parseMoney(inp.interim));

    var bizExpense, bizIncome;
    if (mode === "direct") {
      bizExpense = Math.min(income, directExpense);
      bizIncome = Math.max(0, income - directExpense);
    } else if (mode === "simple") {
      var sb = parseNum(inp.simpleBasic, ind[2]) / 100.0;
      var sePct = (ind[3] !== null ? ind[3] : null);
      var exPct = inp.simpleExcess;
      var exRate;
      if (code.indexOf("940") === 0) {
        exRate = (exPct === null || exPct === undefined || String(exPct).trim() === "" ? (ind[3] !== null ? ind[3] : ind[2]) : parseNum(exPct, ind[2])) / 100.0;
        var e = Math.min(income, INHUMAN_LIMIT) * sb + Math.max(0, income - INHUMAN_LIMIT) * exRate;
        bizExpense = Math.min(income, roundHalfUp(e));
      } else {
        bizExpense = Math.min(income, roundHalfUp(income * sb));
      }
      bizIncome = Math.max(0, income - bizExpense);
    } else {
      var basisPct = parseNum(inp.basisRate, ind[4]);
      var effRate = basisPct / 100.0 * (doubleBook ? 0.5 : 1.0);
      var ratePart = roundHalfUp(income * effRate);
      bizExpense = Math.min(income, major + ratePart);
      bizIncome = Math.max(0, income - bizExpense);
    }

    var laborDed = laborDeduction(salary);
    var laborIncome = Math.max(0, salary - laborDed);
    var hasLabor = salary > 0;
    var totalIncome = bizIncome + laborIncome;

    var basicCount = 1 + (spouse ? 1 : 0) + dependents;
    var basicDed = basicCount * BASIC_PER_PERSON;
    var seniorDed = senior * SENIOR_CREDIT;
    var disabledDed = disabled * DISABLED_CREDIT;
    var femaleDed = femaleHead ? FEMALE_HEAD_CREDIT : 0;
    var singleDed = singleParent ? SINGLE_PARENT_CREDIT : 0;
    var extraDed = seniorDed + disabledDed + femaleDed + singleDed;
    var personalDed = basicDed + extraDed;
    var pensionDed = pension;
    var yellowCap = yellowLimit(bizIncome);
    var yellowDed = Math.min(yellow, yellowCap, bizIncome + laborIncome);
    var dedUncapped = personalDed + pensionDed + yellowDed;
    var totalDeduction = Math.min(totalIncome, dedUncapped);
    var taxable = Math.max(0, totalIncome - totalDeduction);

    var bt = bracketTax(taxable);
    var calcTax = bt.tax;
    var marginalRate = taxable > 0 ? bt.rate : 0;

    var childCredit;
    if (childCount === 0) childCredit = 0;
    else if (childCount === 1) childCredit = 250000;
    else if (childCount === 2) childCredit = 550000;
    else childCredit = 550000 + (childCount - 2) * 400000;

    var psCapped = Math.min(pensionSavings, PENSION_SAVINGS_CAP);
    var pensionBase = Math.min(psCapped + irp, PENSION_TOTAL_CAP);
    var pensionRate = totalIncome <= PENSION_LOW_INCOME ? PENSION_LOW_RATE : PENSION_HIGH_RATE;
    var pensionCredit = totalIncome > 0 ? roundHalfUp(pensionBase * pensionRate) : 0;

    var bookCredit = 0;
    if (bookkeeping && totalIncome > 0 && calcTax > 0) {
      bookCredit = Math.min(roundHalfUp(calcTax * (bizIncome / totalIncome) * BOOK_RATE), BOOK_CAP);
    }

    var standardCredit, standardKind;
    if (hasLabor) { standardCredit = STANDARD_WORK; standardKind = "work"; }
    else if (faithful) { standardCredit = STANDARD_FAITHFUL; standardKind = "faithful"; }
    else { standardCredit = STANDARD_OTHER; standardKind = "other"; }
    if (totalIncome <= 0) standardCredit = 0;

    var remain = calcTax;
    var childApplied = Math.min(remain, childCredit); remain -= childApplied;
    var pensionApplied = Math.min(remain, pensionCredit); remain -= pensionApplied;
    var bookApplied = Math.min(remain, bookCredit); remain -= bookApplied;
    var standardApplied = Math.min(remain, standardCredit); remain -= standardApplied;
    var creditsApplied = childApplied + pensionApplied + bookApplied + standardApplied;

    var finalTax = Math.max(0, calcTax - creditsApplied);
    var localFinal = roundHalfUp(finalTax * LOCAL_RATE);
    var localCalc = roundHalfUp(calcTax * LOCAL_RATE);

    var withholding = auto3 ? roundHalfUp(income * WITHHOLD_RATE) : withholdingIn;
    var prepaidTax = withholding + laborPrepaid + interim;
    var prepaidLocal = roundHalfUp(prepaidTax * LOCAL_RATE);
    var netTax = finalTax - prepaidTax;
    var netLocal = localFinal - prepaidLocal;
    var netTotal = netTax + netLocal;

    var effectiveRate = totalIncome > 0 ? Math.round((finalTax + localFinal) / totalIncome * 10000) / 100 : 0;
    var burdenRate = (income + salary) > 0 ? Math.round((finalTax + localFinal) / (income + salary) * 10000) / 100 : 0;

    return {
      mode: mode, industry: ind, income: income,
      bizExpense: bizExpense, bizIncome: bizIncome, major: major, doubleBook: doubleBook,
      salary: salary, laborDed: laborDed, laborIncome: laborIncome, hasLabor: hasLabor,
      totalIncome: totalIncome, basicCount: basicCount, basicDed: basicDed, extraDed: extraDed,
      personalDed: personalDed, pensionDed: pensionDed, yellowCap: yellowCap, yellowDed: yellowDed,
      dedUncapped: dedUncapped, totalDeduction: totalDeduction, taxable: taxable,
      calcTax: calcTax, marginalRate: marginalRate, bracketRows: bt.rows,
      childCredit: childCredit, childApplied: childApplied,
      pensionBase: pensionBase, pensionRate: pensionRate, pensionCredit: pensionCredit, pensionApplied: pensionApplied,
      bookCredit: bookCredit, bookApplied: bookApplied,
      standardCredit: standardCredit, standardKind: standardKind, standardApplied: standardApplied,
      creditsApplied: creditsApplied, finalTax: finalTax, localCalc: localCalc, localFinal: localFinal,
      withholding: withholding, laborPrepaid: laborPrepaid, interim: interim,
      prepaidTax: prepaidTax, prepaidLocal: prepaidLocal,
      netTax: netTax, netLocal: netLocal, netTotal: netTotal,
      effectiveRate: effectiveRate, burdenRate: burdenRate,
      childCount: childCount, dependents: dependents, senior: senior, disabled: disabled,
      pension: pension, yellow: yellow,
      pensionSavings: pensionSavings, irp: irp, bookkeeping: bookkeeping, faithful: faithful,
      auto3: auto3, singleParent: singleParent, femaleHead: femaleHead, spouse: spouse,
      year: parseIntOr(inp.year, 2026, 2026, 2027)
    };
  }

  window.CIT = { compute: compute, parseMoney: parseMoney, INDUSTRIES: INDUSTRIES, BRACKETS: BRACKETS };

  /* ── UI ─────────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function val(id) { var el = $(id); return el ? el.value : ""; }
  function chk(id) { var el = $(id); return !!(el && el.checked); }

  var MONEY_IDS = ["income", "expense", "major", "salary", "pension", "yellow", "pensionSavings", "irp", "withholding", "laborPrepaid", "interim"];
  var NUM_IDS = ["dependents", "senior", "disabled", "childCount", "simpleBasic", "simpleExcess", "basisRate"];
  var CHK_IDS = ["spouse", "doubleBook", "femaleHead", "singleParent", "faithful", "bookkeeping", "auto3"];

  var DEFAULTS = {
    year: "2026", mode: "simple", industry: "940926", income: "50,000,000", expense: "0", major: "0",
    simpleBasic: "64.4", simpleExcess: "50.2", basisRate: "20.9", salary: "0",
    dependents: "0", senior: "0", disabled: "0", childCount: "0",
    pension: "0", yellow: "0", pensionSavings: "0", irp: "0",
    withholding: "0", laborPrepaid: "0", interim: "0",
    spouse: false, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: true
  };
  var PRESETS = {
    p1: { year: "2026", mode: "simple", industry: "940926", income: "50,000,000", expense: "0", major: "0", simpleBasic: "64.4", simpleExcess: "50.2", basisRate: "20.9", salary: "0", dependents: "0", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: false, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: true },
    p2: { year: "2026", mode: "simple", industry: "921505", income: "30,000,000", expense: "0", major: "0", simpleBasic: "71.2", simpleExcess: "", basisRate: "15.8", salary: "0", dependents: "0", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: false, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: false },
    p3: { year: "2026", mode: "basis", industry: "525101", income: "120,000,000", expense: "0", major: "82,000,000", simpleBasic: "86.0", simpleExcess: "", basisRate: "11.4", salary: "0", dependents: "1", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: true, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: false },
    p4: { year: "2026", mode: "direct", industry: "940926", income: "15,000,000", expense: "4,000,000", major: "0", simpleBasic: "64.4", simpleExcess: "50.2", basisRate: "20.9", salary: "50,000,000", dependents: "0", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "2,400,000", interim: "0", spouse: false, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: true },
    p5: { year: "2026", mode: "simple", industry: "552101", income: "150,000,000", expense: "0", major: "0", simpleBasic: "89.7", simpleExcess: "", basisRate: "9.7", salary: "0", dependents: "0", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: true, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: false },
    p6: { year: "2026", mode: "direct", industry: "940926", income: "60,000,000", expense: "20,000,000", major: "0", simpleBasic: "64.4", simpleExcess: "50.2", basisRate: "20.9", salary: "0", dependents: "0", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: false, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: true, auto3: false },
    p7: { year: "2026", mode: "basis", industry: "525101", income: "500,000,000", expense: "0", major: "350,000,000", simpleBasic: "86.0", simpleExcess: "", basisRate: "11.4", salary: "0", dependents: "2", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "0", pensionSavings: "0", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: true, doubleBook: true, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: false },
    p8: { year: "2026", mode: "simple", industry: "940926", income: "70,000,000", expense: "0", major: "0", simpleBasic: "64.4", simpleExcess: "50.2", basisRate: "20.9", salary: "0", dependents: "1", senior: "0", disabled: "0", childCount: "0", pension: "0", yellow: "3,000,000", pensionSavings: "6,000,000", irp: "0", withholding: "0", laborPrepaid: "0", interim: "0", spouse: true, doubleBook: false, femaleHead: false, singleParent: false, faithful: false, bookkeeping: false, auto3: true }
  };
  var DEFAULT_PRESET = "p1";

  function syncIndustryFields(code) {
    var ind = industryByCode(code);
    $("simpleBasic").value = ind[2];
    $("simpleExcess").value = (ind[3] === null ? "" : ind[3]);
    $("basisRate").value = ind[4];
    setText("industryHint", ind[0] + " " + ind[1] + " — 단순경비율 " + ind[2] + "%" +
      (ind[3] !== null ? " (4천만원 초과분 " + ind[3] + "%)" : "") + " · 기준경비율 " + ind[4] + "% (국세청 고시 제2026-14호, 2025년 귀속)");
  }

  function togglePanels() {
    var mode = val("mode");
    $("panelDirect").hidden = (mode !== "direct");
    $("panelSimple").hidden = (mode !== "simple");
    $("panelBasis").hidden = (mode !== "basis");
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    var st = {}, k;
    for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) st[k] = DEFAULTS[k];
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k)) st[k] = p[k];
    $("year").value = st.year; $("mode").value = st.mode; $("industry").value = st.industry;
    for (var i = 0; i < MONEY_IDS.length; i++) if ($(MONEY_IDS[i])) $(MONEY_IDS[i]).value = st[MONEY_IDS[i]];
    for (var j = 0; j < NUM_IDS.length; j++) if ($(NUM_IDS[j])) $(NUM_IDS[j]).value = st[NUM_IDS[j]];
    for (var c = 0; c < CHK_IDS.length; c++) if ($(CHK_IDS[c])) $(CHK_IDS[c]).checked = !!st[CHK_IDS[c]];
    togglePanels();
    syncIndustryFields(st.industry);
    if (st.simpleExcess === "") $("simpleExcess").value = "";
    if (st.industry === "940926" && st.simpleBasic === "64.4") $("simpleBasic").value = "64.4";
    render();
  }

  function readState() {
    var st = {
      year: val("year"), mode: val("mode"), industry: val("industry"),
      simpleBasic: val("simpleBasic"), simpleExcess: val("simpleExcess"), basisRate: val("basisRate")
    };
    for (var i = 0; i < MONEY_IDS.length; i++) st[MONEY_IDS[i]] = val(MONEY_IDS[i]);
    for (var j = 0; j < NUM_IDS.length; j++) if (st[NUM_IDS[j]] === undefined) st[NUM_IDS[j]] = val(NUM_IDS[j]);
    for (var c = 0; c < CHK_IDS.length; c++) st[CHK_IDS[c]] = chk(CHK_IDS[c]);
    return st;
  }

  var lastResult = null, lastState = null;

  function row(label, amountText, note, cls) {
    return '<tr class="' + (cls || "") + '"><th>' + label + '</th><td class="num">' + amountText + '</td><td class="step-note">' + (note || "") + '</td></tr>';
  }

  function renderFlow(r, st) {
    var html = [];
    var modeNote;
    if (r.mode === "direct") modeNote = "직접 입력 필요경비 " + won(r.bizExpense) + (parseMoney(st.expense) > r.income ? " (수입금액 한도)" : "");
    else if (r.mode === "simple") modeNote = "단순경비율 " + r.industry[2] + "%" + (r.industry[0].indexOf("940") === 0 ? " (기본율, 4천만원 초과분 " + (parseNum(st.simpleExcess, r.industry[3]) || r.industry[2]) + "%)" : "") + " → 수입 × (1 − 경비율)";
    else modeNote = "주요경비 " + won(r.major) + " + 수입 × 기준경비율 " + (r.doubleBook ? "의 1/2" : "") + " = " + won(r.bizExpense);
    html.push(row("사업 수입금액", won(r.income), r.industry[0] + " " + esc(r.industry[1]), ""));
    html.push(row("(−) 필요경비", won(r.bizExpense), modeNote, ""));
    html.push(row("= 사업소득금액", won(r.bizIncome), "수입금액 − 필요경비", "base-row"));
    if (r.hasLabor) html.push(row("(+) 근로소득금액", won(r.laborIncome), "총급여 " + won(r.salary) + " − 근로소득공제 " + won(r.laborDed) + " (제47조)", ""));
    html.push(row("= 종합소득금액", won(r.totalIncome), "사업소득금액" + (r.hasLabor ? " + 근로소득금액" : ""), "base-row"));
    html.push(row("(−) 기본공제", won(r.basicDed), r.basicCount + "명 × 150만원 (본인" + (r.spouse ? "·배우자" : "") + (r.dependents > 0 ? "·부양가족 " + r.dependents + "명" : "") + ")", ""));
    if (r.extraDed > 0) html.push(row("(−) 추가공제", won(r.extraDed), "경로우대 " + r.senior + "명·장애인 " + r.disabled + "명" + (r.femaleHead ? "·부녀자" : "") + (r.singleParent ? "·한부모" : "") + " (제51조)", ""));
    if (r.pensionDed > 0) html.push(row("(−) 연금보험료공제(국민연금)", won(r.pensionDed), "본인 부담 납부액 전액 (제51조의3)", ""));
    if (r.yellowDed > 0) html.push(row("(−) 노란우산공제", won(r.yellowDed), "납입 " + won(r.yellow) + " · 한도 " + won(r.yellowCap) + " (사업소득금액 기준, 조특법 제86조의3)", ""));
    html.push(row("(−) 소득공제 합계", won(r.totalDeduction), r.dedUncapped > r.totalIncome ? "종합소득금액 한도 적용 (공제액 " + won(r.dedUncapped) + ")" : "인적공제 + 연금보험료 + 노란우산", ""));
    html.push(row("= 과세표준", won(r.taxable), "종합소득금액 − 소득공제", "base-row"));
    html.push(row("(×) 세율 → 산출세액", won(r.calcTax), r.taxable > 0 ? "한계세율 " + Math.round(r.marginalRate * 1000) / 10 + "% · 8단계 누진세율 (제55조)" : "과세표준 0원", ""));
    if (r.childCredit > 0) html.push(row("(−) 자녀세액공제", won(r.childApplied), "자녀 " + r.childCount + "명 기준 " + won(r.childCredit) + " (제59조의2)", ""));
    if (r.pensionCredit > 0) html.push(row("(−) 연금계좌세액공제", won(r.pensionApplied), "공제대상 납입 " + won(r.pensionBase) + " × " + Math.round(r.pensionRate * 100) + "% (제59조의3)", ""));
    if (r.bookCredit > 0) html.push(row("(−) 기장세액공제", won(r.bookApplied), "산출세액 × 사업소득금액/종합소득금액 × 20% = " + won(r.bookCredit) + " (한도 100만원, 제56조의2)", ""));
    if (r.standardCredit > 0) html.push(row("(−) 표준세액공제", won(r.standardApplied), r.standardKind === "work" ? "근로소득자 13만원 (제59조의4⑨)" : (r.standardKind === "faithful" ? "성실사업자 12만원 (제59조의4⑨)" : "사업소득자 7만원 (제59조의4⑨)"), ""));
    html.push(row("(−) 세액공제 합계", won(r.creditsApplied), "산출세액 한도 적용", ""));
    html.push(row("= 결정세액 (소득세)", won(r.finalTax), "산출세액 − 세액공제", "base-row"));
    html.push(row("(+) 개인지방소득세 (10%)", won(r.localFinal), "결정세액 × 10% (지방세법 제92조·제95조)", ""));
    html.push(row("= 총 결정세액 (소득세 + 지방소득세)", won(r.finalTax + r.localFinal), "실효세율 " + r.effectiveRate + "% (÷ 종합소득금액) · 총수입 대비 " + r.burdenRate + "%", "total-row"));
    html.push(row("(−) 기납부 소득세", won(r.prepaidTax), "원천징수 " + won(r.withholding) + (r.auto3 ? " (수입 × 3%)" : "") + " + 근로 기납부 " + won(r.laborPrepaid) + " + 중간예납 " + won(r.interim), ""));
    html.push(row("(−) 기납부 지방소득세", won(r.prepaidLocal), "기납부 소득세 × 10% (원천징수 0.3% 포함)", ""));
    var netLabel = r.netTotal < 0 ? "납부할 세액 / 환급 예상액 → 환급" : "납부할 세액 / 환급 예상액 → 납부";
    var netText = r.netTotal < 0 ? "−" + wonAbs(r.netTotal) : won(r.netTotal);
    html.push(row(netLabel, netText, "소득세 " + (r.netTax < 0 ? "환급 " + wonAbs(r.netTax) : "납부 " + won(r.netTax)) + " + 지방소득세 " + (r.netLocal < 0 ? "환급 " + wonAbs(r.netLocal) : "납부 " + won(r.netLocal)), "total-row"));
    $("flowBody").innerHTML = html.join("");
  }

  function renderBrackets(r) {
    var bar = $("bracketBar"), legend = $("bracketLegend"), body = $("bracketBody");
    if (r.taxable <= 0) {
      bar.innerHTML = '<div class="seg" style="width:100%;background:#e5e7eb"></div>';
      legend.innerHTML = "<span>과세표준 0원 — 과세 구간 없음</span>";
      body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#6b7280">과세표준이 0원이므로 산출세액이 없습니다.</td></tr>';
      setText("bracketNote", "※ 과세표준이 0원이면 산출세액은 0원입니다.");
      return;
    }
    var segs = [], legs = [];
    for (var i = 0; i < r.bracketRows.length; i++) {
      var b = r.bracketRows[i];
      var w = b.amount / r.taxable * 100;
      var color = PALETTE[b.idx % PALETTE.length];
      segs.push('<div class="seg" style="width:' + w.toFixed(3) + '%;background:' + color + '" title="' + esc(won(b.amount)) + '"></div>');
      var rangeTxt = b.upper === null ? (won(b.lower) + " 초과") : (b.lower === 0 ? (won(b.upper) + " 이하") : (won(b.lower) + " 초과 ~ " + won(b.upper) + " 이하"));
      legs.push('<span><i style="background:' + color + '"></i>' + rangeTxt + " " + Math.round(b.rate * 100) + "% · " + won(b.amount) + "</span>");
    }
    bar.innerHTML = segs.join("");
    legend.innerHTML = legs.join("");
    var rows = [];
    for (var j = 0; j < r.bracketRows.length; j++) {
      var q = r.bracketRows[j];
      var range2 = q.upper === null ? (won(q.lower) + " 초과") : (q.lower === 0 ? (won(q.upper) + " 이하") : (won(q.lower) + " 초과 ~ " + won(q.upper) + " 이하"));
      rows.push('<tr class="' + (j === r.bracketRows.length - 1 ? "base-row" : "") + '"><th>' + (q.idx + 1) + '구간</th><td class="num">' + range2 + '</td><td class="num">' + Math.round(q.rate * 100) + '%</td><td class="num">' + won(q.amount) + '</td><td class="num">' + won(q.tax) + '</td></tr>');
    }
    rows.push('<tr class="total-row"><th>합계</th><td class="num">과세표준 ' + won(r.taxable) + '</td><td class="num">—</td><td class="num">' + won(r.taxable) + '</td><td class="num">' + won(r.calcTax) + ' (산출세액)</td></tr>');
    body.innerHTML = rows.join("");
    var last = r.bracketRows[r.bracketRows.length - 1];
    var prog = BRACKETS[last.idx].prog;
    setText("bracketNote", "※ 구간별 세액의 합계가 산출세액 " + won(r.calcTax) + "입니다. 누진공제 방식으로도 같습니다: 과세표준 " + won(r.taxable) + " × " + Math.round(last.rate * 100) + "% − 누진공제 " + won(prog) + " = " + won(r.calcTax) + " · 한계세율 " + Math.round(last.rate * 100) + "% · 실효세율 " + r.effectiveRate + "%");
  }

  function render() {
    var st = readState();
    var r = compute(st);
    lastResult = r; lastState = st;
    if (r.auto3) { $("withholding").value = comma(r.withholding); }
    $("withholding").readOnly = !!r.auto3;

    var hero = $("resHero");
    if (r.netTotal < 0) {
      hero.className = "result-hero refund";
      setText("resCap", "환급 예상액 (종합소득세 + 개인지방소득세)");
      setText("resBig", wonAbs(r.netTotal) + " 환급");
    } else {
      hero.className = "result-hero";
      setText("resCap", "최종 납부할 세액 (종합소득세 + 개인지방소득세)");
      setText("resBig", won(r.netTotal));
    }
    setText("resSub", "소득세 " + (r.netTax < 0 ? "환급 " : "납부 ") + wonAbs(r.netTax) + " + 개인지방소득세 " + (r.netLocal < 0 ? "환급 " : "납부 ") + wonAbs(r.netLocal) +
      " · 결정세액(소득세) " + won(r.finalTax) + " · 지방소득세 " + won(r.localFinal) + " · 실효세율 " + r.effectiveRate + "%" +
      (r.taxable > 0 ? " · 한계세율 " + Math.round(r.marginalRate * 1000) / 10 + "%" : "") + " · 기납부세액 " + won(r.prepaidTax + r.prepaidLocal));
    setText("miniIncome", won(r.totalIncome));
    setText("miniTaxable", won(r.taxable));
    setText("miniCalc", won(r.calcTax));
    setText("miniFinal", won(r.finalTax));

    var msgs = [], bad = false;
    if (r.totalIncome <= 0) {
      bad = true;
      msgs.push("<strong>종합소득금액이 0원입니다</strong> — 수입금액과 필요경비(또는 근로소득 총급여)를 확인하세요. 소득금액이 없으면 납부할 세액도 없습니다.");
    }
    if (r.mode === "simple" && r.industry[0].indexOf("940") === 0 && r.income > INHUMAN_LIMIT) {
      msgs.push("<strong>인적용역 단순경비율</strong> — 수입금액 4,000만원 이하 부분에 기본율 " + r.industry[2] + "%, 초과분 " + won(r.income - INHUMAN_LIMIT) + "에는 초과율 " + (parseNum(st.simpleExcess, r.industry[3]) || r.industry[2]) + "%를 적용했습니다(고시 제2026-14호 제4조).");
    }
    if (r.mode === "simple" && r.industry[0].indexOf("940") !== 0) {
      msgs.push("선택한 업종(" + r.industry[0] + ")은 단순경비율 " + r.industry[2] + "%만 적용합니다(초과율 없음).");
    }
    if (r.mode === "basis" && r.doubleBook) {
      msgs.push("<strong>복식부기의무자 — 기준경비율 1/2 적용</strong>: 기준경비율 " + parseNum(st.basisRate, r.industry[4]) + "%의 절반(" + (parseNum(st.basisRate, r.industry[4]) / 2) + "%)만 곱했습니다(시행령 제143조 제3항 제1호 다목). 복식부기의무자가 추계신고하면 무기장·무신고 가산세 대상이 될 수 있습니다.");
    }
    if (r.mode === "basis" && !r.doubleBook) {
      msgs.push("기준경비율은 직전연도 수입금액이 단순경비율 기준 이상인 사업자·복식부기의무자가 적용합니다. 필요경비에는 증빙이 있는 주요경비(매입비용·임차료·종업원 급여·퇴직급여)를 포함하세요.");
    }
    if (r.mode === "direct" && parseMoney(st.expense) > r.income) {
      msgs.push("필요경비가 수입금액보다 커서 사업소득금액을 0원으로 계산했습니다(수입금액 한도). 결손금 이월공제는 반영하지 않았습니다.");
    }
    if (r.hasLabor) {
      msgs.push("<strong>N잡러(근로소득 합산)</strong> — 근로소득금액 " + won(r.laborIncome) + "(총급여 " + won(r.salary) + " − 근로소득공제 " + won(r.laborDed) + ")을 합산했습니다. 근로소득은 연말정산 기납부세액으로 차감하며, 근로소득세액공제·특별소득공제·의료비·교육비 세액공제는 반영하지 않았습니다.");
    }
    if (r.yellow > 0) {
      msgs.push("노란우산공제 — 납입 " + won(r.yellow) + " · 한도 " + won(r.yellowCap) + "(사업소득금액 " + won(r.bizIncome) + " 기준) → 공제 " + won(r.yellowDed) + " (2025년 납입분부터 600/500/400/200만원).");
    }
    if (r.pensionSavings > PENSION_SAVINGS_CAP || r.irp > 0 || r.pensionSavings > 0) {
      msgs.push("연금계좌세액공제 — 공제대상 납입 " + won(r.pensionBase) + "(연금저축 600만원·합산 900만원 한도) × " + Math.round(r.pensionRate * 100) + "%(종합소득금액 " + (r.totalIncome <= PENSION_LOW_INCOME ? "4,500만원 이하 15%" : "4,500만원 초과 12%") + ") = " + won(r.pensionCredit) + ".");
    }
    if (r.childCount > 0) {
      msgs.push("자녀세액공제 " + won(r.childCredit) + " — 자녀 " + r.childCount + "명 기준(제59조의2). 대상 연령은 2026년 귀속 9세 이상·2027년 귀속 10세 이상이며 출산·입양 추가공제는 반영하지 않았습니다.");
    }
    if (r.bookkeeping) {
      msgs.push("기장세액공제 — 간편장부대상자가 복식부기로 기장·신고하는 경우에만 적용됩니다(제56조의2). 산출세액의 사업소득 비율분 × 20%, 한도 100만원 → " + won(r.bookCredit) + " (다른 세액공제와 중복 가능).");
    }
    if (r.faithful && r.hasLabor) {
      msgs.push("근로소득이 있으면 표준세액공제는 근로소득자 기준 13만원이 적용됩니다(성실사업자 12만원 대신).");
    }
    if (r.auto3 && r.income > 0) {
      msgs.push("3.3% 원천징수 — 소득세 " + won(r.withholding) + "(수입 × 3%) + 개인지방소득세 " + won(roundHalfUp(r.withholding * 0.10)) + "(0.3%)를 기납부세액으로 뺐습니다.");
    }
    if (r.taxable > 0) {
      msgs.push("한계세율 " + Math.round(r.marginalRate * 1000) / 10 + "% · 실효세율(소득세+지방소득세 ÷ 종합소득금액) " + r.effectiveRate + "% · 총수입 대비 " + r.burdenRate + "%.");
    }
    msgs.push("표준세액공제는 특별세액공제(의료비·교육비·기부금·보장성보험료)를 신청하지 않을 때 적용됩니다. 조세특례제한법상 감면·농어촌특별세·가산세·금융소득종합과세는 반영하지 않았습니다.");
    var box = $("resMsg");
    box.className = "warn" + (bad ? " warn-bad" : "");
    box.innerHTML = "<ul><li>" + msgs.join("</li><li>") + "</li></ul>";

    renderFlow(r, st);
    renderBrackets(r);
    setText("deadlineLabel", DEADLINES[String(r.year)] || DEADLINES["2026"]);
  }

  /* ── 적용 경비율 판정 도우미 ─────────────────────────────────────── */
  function renderElig() {
    var group = val("eligGroup"), inc = parseMoney(val("eligIncome"));
    var isNew = chk("eligNew"), isPro = chk("eligPro");
    var lim = ELIG_LIMITS[group] || ELIG_LIMITS.ga;
    var book, simple, hint;
    if (isPro) {
      book = "복식부기의무자"; simple = "기준경비율 대상 (단순경비율 배제)";
      hint = "전문직사업자(변호사·세무사·회계사·의사·건축사·감정평가사 등)는 수입금액·신규 개업 여부와 관계없이 복식부기의무자이고 단순경비율 적용에서 배제됩니다(시행령 제208조 제5항 단서·제143조 제7항).";
    } else if (isNew) {
      book = "간편장부대상자"; simple = "단순경비율 대상";
      hint = "해당 과세기간 신규사업자는 간편장부대상자·단순경비율 대상입니다(시행령 제208조 제5항 제1호·제143조 제4항 제1호). 단순경비율은 인적용역(940***)이면 4,000만원 초과분에 초과율을 적용합니다.";
    } else {
      book = inc >= lim.book ? "복식부기의무자" : "간편장부대상자";
      simple = inc >= lim.simple ? "기준경비율 대상" : "단순경비율 대상";
      hint = lim.label + " 기준: 간편장부 < " + won(lim.book) + ", 복식부기 ≥ " + won(lim.book) + " · 단순경비율 < " + won(lim.simple) + ", 기준경비율 ≥ " + won(lim.simple) + " (직전연도 수입금액 기준). 2026년 수입금액이 복식부기의무자 기준 이상이면 2027년 귀속부터 기준경비율 대상입니다.";
    }
    setText("eligBook", book);
    setText("eligSimple", simple);
    setText("eligHint", "※ " + hint);
  }

  /* ── CSV·인쇄 ────────────────────────────────────────────────────── */
  function csvRows() {
    var r = lastResult;
    if (!r) return [];
    var lines = [];
    lines.push(["구분", "값"]);
    lines.push(["기준일", "2026-12-26"]);
    lines.push(["귀속연도", r.year]);
    lines.push(["계산 모드", r.mode]);
    lines.push(["업종", r.industry[0] + " " + r.industry[1]]);
    lines.push(["사업 수입금액(원)", r.income]);
    lines.push(["필요경비(원)", r.bizExpense]);
    lines.push(["사업소득금액(원)", r.bizIncome]);
    lines.push(["근로소득 총급여(원)", r.salary]);
    lines.push(["근로소득공제(원)", r.laborDed]);
    lines.push(["근로소득금액(원)", r.laborIncome]);
    lines.push(["종합소득금액(원)", r.totalIncome]);
    lines.push(["기본공제(원)", r.basicDed]);
    lines.push(["추가공제(원)", r.extraDed]);
    lines.push(["연금보험료공제(원)", r.pensionDed]);
    lines.push(["노란우산공제(원)", r.yellowDed]);
    lines.push(["소득공제 합계(원)", r.totalDeduction]);
    lines.push(["과세표준(원)", r.taxable]);
    lines.push(["산출세액(원)", r.calcTax]);
    lines.push(["한계세율(%)", Math.round(r.marginalRate * 1000) / 10]);
    lines.push(["자녀세액공제(원)", r.childApplied]);
    lines.push(["연금계좌세액공제(원)", r.pensionApplied]);
    lines.push(["기장세액공제(원)", r.bookApplied]);
    lines.push(["표준세액공제(원)", r.standardApplied]);
    lines.push(["세액공제 합계(원)", r.creditsApplied]);
    lines.push(["결정세액 소득세(원)", r.finalTax]);
    lines.push(["개인지방소득세(원)", r.localFinal]);
    lines.push(["총 결정세액(원)", r.finalTax + r.localFinal]);
    lines.push(["기납부 소득세(원)", r.prepaidTax]);
    lines.push(["기납부 지방소득세(원)", r.prepaidLocal]);
    lines.push(["납부할 세액 또는 환급액(원)", r.netTotal]);
    lines.push(["실효세율(%)", r.effectiveRate]);
    lines.push([]);
    lines.push(["구간", "하한(원)", "상한(원)", "세율(%)", "해당 금액(원)", "세액(원)"]);
    for (var i = 0; i < r.bracketRows.length; i++) {
      var b = r.bracketRows[i];
      lines.push([(b.idx + 1) + "구간", b.lower, (b.upper === null ? "" : b.upper), Math.round(b.rate * 100), b.amount, b.tax]);
    }
    lines.push(["합계", "", "", "", r.taxable, r.calcTax]);
    lines.push([]);
    lines.push(["안내", "참고용 모의 계산. 특별세액공제·특별소득공제·근로소득세액공제·조특법 감면·농어촌특별세·가산세·지방세 세액공제 미반영. 2026년 귀속 경비율은 2025년 귀속 고시 기준. 법률·세무 자문 아님."]);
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
    a.download = "comprehensive-income-tax-" + (lastResult ? lastResult.year : "2026") + ".csv";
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

    for (var m = 0; m < MONEY_IDS.length; m++) {
      (function (el) {
        if (!el) return;
        el.addEventListener("input", function () {
          if (el.id === "withholding" && chk("auto3")) { return; }
          el.value = comma(el.value);
          render();
        });
      })($(MONEY_IDS[m]));
    }
    for (var n = 0; n < NUM_IDS.length; n++) {
      (function (el) { if (el) el.addEventListener("input", render); })($(NUM_IDS[n]));
    }
    for (var c = 0; c < CHK_IDS.length; c++) {
      (function (el) { if (el) el.addEventListener("change", render); })($(CHK_IDS[c]));
    }
    $("mode").addEventListener("change", function () { togglePanels(); render(); });
    $("year").addEventListener("change", render);
    $("industry").addEventListener("change", function () {
      syncIndustryFields($("industry").value);
      render();
    });

    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);

    $("eligGroup").addEventListener("change", renderElig);
    $("eligIncome").addEventListener("input", function () { $("eligIncome").value = comma($("eligIncome").value); renderElig(); });
    $("eligNew").addEventListener("change", renderElig);
    $("eligPro").addEventListener("change", renderElig);

    togglePanels();
    syncIndustryFields($("industry").value);
    render();
    renderElig();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
