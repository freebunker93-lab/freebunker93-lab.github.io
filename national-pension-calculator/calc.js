/* 2026~2027 국민연금 예상 수령액 · 조기/연기연금 손익분기점 계산기 — 계산 엔진 + UI (웹도구 41호)
   근거: 국민연금법 [시행 2026. 10. 20.] [법률 제22096호, 2026. 10. 20., 일부개정]
         제51조(기본연금액 1천분의 1천290), 제61조(노령연금 수급권자), 제62조(지급의 연기에 따른 가산 — 월 6/1000),
         제63조(노령연금액 · 10년 50% + 1년마다 50/1000 · 조기 55~59세 70~94%), 제88조(연금보험료율),
         법률 제20903호(2025. 4. 2. 공포, 2026. 1. 1. 시행 — 보험료율 9%→13%, 소득대체율 43%·계수 1.29, 부칙 제4조 특례),
         법률 제22096호(2026. 10. 20. — 군복무 크레딧 상한 폐지·둘째 15개월, 2027. 1. 1. 시행),
         2026년 A값 3,193,511원(2026. 1. 9. 심의위원회), 기준소득월액 상·하한 410,000~6,590,000원(고시 제2026-31호).
   기준일 2026-12-25. 참고용 모의 계산 — 법률·세무 자문 아님. */
(function () {
  "use strict";

  var A_VALUE = { 2026: 3193511, 2027: 3302090 };
  var COEF = 1.29;
  var SALARY_MIN = 410000;
  var SALARY_MAX = 6590000;
  var CONTRIB_RATE = { 2026: 9.5, 2027: 10.0, 2028: 10.5, 2029: 11.0, 2030: 11.5, 2031: 12.0, 2032: 12.5, 2033: 13.0 };
  var SCEN_IDS = ["e5", "e4", "e3", "e2", "e1", "n0", "l1", "l2", "l3", "l4", "l5"];
  var SCEN_LABEL = {
    e5: "조기 5년", e4: "조기 4년", e3: "조기 3년", e2: "조기 2년", e1: "조기 1년",
    n0: "정상", l1: "연기 1년", l2: "연기 2년", l3: "연기 3년", l4: "연기 4년", l5: "연기 5년"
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
  function roundHalfUp(x) { return Math.floor(x + 0.5 + 1e-9); }
  function comma(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[^0-9-]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function won(n) { return Math.round(n || 0).toLocaleString("ko-KR") + "원"; }
  function wonSigned(n) {
    var v = Math.round(n || 0);
    if (v === 0) return "0원";
    return (v > 0 ? "+" : "−") + Math.abs(v).toLocaleString("ko-KR") + "원";
  }
  function normalAge(birthYear) {
    if (birthYear <= 1952) return 60;
    if (birthYear <= 1956) return 61;
    if (birthYear <= 1960) return 62;
    if (birthYear <= 1964) return 63;
    if (birthYear <= 1968) return 64;
    return 65;
  }

  /* ── 핵심 계산 (model.py와 1:1 대응) ─────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var birthYear = parseIntOr(inp.birthYear, 1980, 1940, 2010);
    var years = parseIntOr(inp.years, 25, 0, 45);
    var months = parseIntOr(inp.months, 0, 0, 11);
    var year = parseIntOr(inp.year, 2026, 2026, 2027);
    if (year !== 2026 && year !== 2027) year = 2026;
    var compareAge = parseIntOr(inp.compareAge, 85, 55, 100);
    var scenario = inp.scenario;
    if (SCEN_IDS.indexOf(scenario) < 0) scenario = "n0";

    var bRaw = parseMoney(inp.B);
    var bVal, bClamped = false, bDir = "";
    if (bRaw <= 0) { bVal = 3500000; }
    else {
      bVal = bRaw;
      if (bVal < SALARY_MIN) { bVal = SALARY_MIN; bClamped = true; bDir = "low"; }
      else if (bVal > SALARY_MAX) { bVal = SALARY_MAX; bClamped = true; bDir = "high"; }
    }

    var aRaw = parseMoney(inp.A);
    var aDefault = A_VALUE[year];
    var aVal, aCustom = false;
    if (aRaw <= 0) { aVal = aDefault; }
    else {
      aVal = aRaw;
      if (aVal < 1000000) aVal = 1000000;
      if (aVal > 10000000) aVal = 10000000;
      aCustom = aVal !== aDefault;
    }

    var totalMonths = years * 12 + months;
    var eligible = totalMonths >= 120;
    var n = Math.max(0, totalMonths - 240);
    var factor = 1.0 + 0.05 * n / 12.0;

    var basicAnnual = 0.0, payRate = 0.0;
    if (eligible) {
      basicAnnual = COEF * (aVal + bVal) * factor;
      if (totalMonths >= 240) payRate = 1.0;
      else payRate = 0.5 + 0.05 * (totalMonths - 120) / 12.0;
    }
    var exactNormal = basicAnnual * payRate / 12.0;
    var normalMonthly = eligible ? roundHalfUp(exactNormal) : 0;
    var normalAnnual = normalMonthly * 12;

    var nAge = normalAge(birthYear);
    var earlyMinAge = nAge - 5;
    var lateMaxAge = nAge + 5;

    var scenarios = [];
    var bestId = null, bestCum = -1;
    for (var i = 0; i < SCEN_IDS.length; i++) {
      var sid = SCEN_IDS[i];
      var k, kind, startAge, ratio;
      if (sid.charAt(0) === "e") {
        k = parseInt(sid.charAt(1), 10); kind = "early";
        startAge = nAge - k; ratio = (100 - 6 * k) / 100.0;
      } else if (sid.charAt(0) === "l") {
        k = parseInt(sid.charAt(1), 10); kind = "late";
        startAge = nAge + k; ratio = (1000 + 72 * k) / 1000.0;
      } else {
        k = 0; kind = "normal"; startAge = nAge; ratio = 1.0;
      }
      var monthly = eligible ? roundHalfUp(exactNormal * ratio) : 0;
      var diff = monthly - normalMonthly;
      var pct = Math.round((ratio - 1.0) * 1000.0) / 10.0;

      var beAge = null, beText;
      if (kind === "normal" || monthly === normalMonthly) {
        beAge = null; beText = kind === "normal" ? "기준" : "—";
      } else {
        var be = (monthly * startAge - normalMonthly * nAge) / (monthly - normalMonthly);
        var beR = Math.round(be * 10.0) / 10.0;
        if (beR < 0 || beR > 100) { beAge = null; beText = "100세 초과"; }
        else { beAge = beR; beText = beR.toFixed(1) + "세"; }
      }
      var cum = monthly * 12 * Math.max(0, compareAge - startAge);
      if (cum > bestCum) { bestCum = cum; bestId = cum > 0 ? sid : null; }

      scenarios.push({
        id: sid, kind: kind, k: k, label: SCEN_LABEL[sid],
        startAge: startAge, ratio: ratio, pct: pct,
        monthly: monthly, annual: monthly * 12,
        diff: diff, cum: cum, beAge: beAge, beText: beText
      });
    }
    if (bestCum <= 0) bestId = null;

    var contribBase = bVal;
    var contribRate = CONTRIB_RATE[year];
    var contribTotal = roundHalfUp(contribBase * contribRate / 100.0);
    var contribEmployee = roundHalfUp(contribBase * contribRate / 200.0);
    var contribEmployer = contribTotal - contribEmployee;
    var contribLocal = contribTotal;
    var schedule = [];
    for (var y = 2026; y <= 2033; y++) {
      var r = CONTRIB_RATE[y];
      var tot = roundHalfUp(contribBase * r / 100.0);
      var emp = roundHalfUp(contribBase * r / 200.0);
      schedule.push({ year: y, rate: r, employeeRate: Math.round(r / 2.0 * 1000) / 1000, total: tot, employee: emp, employer: tot - emp, local: tot });
    }

    return {
      birthYear: birthYear, years: years, months: months, totalMonths: totalMonths,
      eligible: eligible, n: n, factor: factor,
      A: aVal, A_default: aDefault, aCustom: aCustom,
      B: bVal, bClamped: bClamped, bDir: bDir,
      year: year, compareAge: compareAge, scenario: scenario,
      normalAge: nAge, earlyMinAge: earlyMinAge, lateMaxAge: lateMaxAge,
      basicAnnual: basicAnnual, payRate: payRate,
      normalMonthly: normalMonthly, normalAnnual: normalAnnual,
      exactNormal: exactNormal,
      bestId: bestId, bestCum: bestCum > 0 ? bestCum : 0,
      contribBase: contribBase, contribRate: contribRate,
      contribTotal: contribTotal, contribEmployee: contribEmployee,
      contribEmployer: contribEmployer, contribLocal: contribLocal,
      schedule: schedule, scenarios: scenarios
    };
  }

  window.NPC = { compute: compute, parseMoney: parseMoney, A_VALUE: A_VALUE, CONTRIB_RATE: CONTRIB_RATE };

  /* ── UI ─────────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  var DEFAULTS = {
    birthYear: "1980", years: "25", months: "0", B: "3,500,000", year: "2026", A: "3,193,511",
    compareAge: "85", scenario: "n0"
  };
  var PRESETS = {
    p1: { birthYear: "1980", years: "25", months: "0", B: "3,500,000", year: "2026", A: "3,193,511", compareAge: "85", scenario: "n0" },
    p2: { birthYear: "1969", years: "20", months: "0", B: "3,193,511", year: "2026", A: "3,193,511", compareAge: "85", scenario: "n0" },
    p3: { birthYear: "1975", years: "30", months: "0", B: "4,500,000", year: "2027", A: "3,302,090", compareAge: "85", scenario: "n0" },
    p4: { birthYear: "1988", years: "40", months: "0", B: "3,193,511", year: "2026", A: "3,193,511", compareAge: "85", scenario: "e5" },
    p5: { birthYear: "1962", years: "15", months: "0", B: "2,500,000", year: "2026", A: "3,193,511", compareAge: "80", scenario: "n0" },
    p6: { birthYear: "1995", years: "10", months: "0", B: "6,590,000", year: "2026", A: "3,193,511", compareAge: "85", scenario: "n0" },
    p7: { birthYear: "1990", years: "8", months: "0", B: "3,000,000", year: "2026", A: "3,193,511", compareAge: "85", scenario: "n0" },
    p8: { birthYear: "1980", years: "20", months: "0", B: "300,000", year: "2027", A: "3,302,090", compareAge: "85", scenario: "l5" }
  };
  var DEFAULT_PRESET = "p1";
  var TEXT_IDS = ["birthYear", "years", "months", "B", "year", "A", "compareAge", "scenario"];

  function readState() {
    var st = {};
    for (var i = 0; i < TEXT_IDS.length; i++) {
      var el = $(TEXT_IDS[i]);
      st[TEXT_IDS[i]] = el ? el.value : "";
    }
    return st;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    var st = {}, k;
    for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) st[k] = DEFAULTS[k];
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k)) st[k] = p[k];
    for (var j = 0; j < TEXT_IDS.length; j++) {
      var el = $(TEXT_IDS[j]);
      if (el) el.value = st[TEXT_IDS[j]];
    }
    render();
  }

  var lastResult = null, lastState = null;

  function scenById(r, id) {
    for (var i = 0; i < r.scenarios.length; i++) if (r.scenarios[i].id === id) return r.scenarios[i];
    return r.scenarios[5];
  }

  function renderBars(r) {
    var maxM = 1;
    for (var i = 0; i < r.scenarios.length; i++) if (r.scenarios[i].monthly > maxM) maxM = r.scenarios[i].monthly;
    var html = [];
    for (var j = 0; j < r.scenarios.length; j++) {
      var s = r.scenarios[j];
      var w = Math.max(0, s.monthly / maxM * 100);
      var pctTxt = s.kind === "normal" ? "100%" : (s.pct > 0 ? "+" : "−") + Math.abs(s.pct) + "%";
      html.push('<div class="bar-row ' + (s.id === r.scenario ? "sel" : "") + '" data-scen="' + s.id + '">' +
        '<span class="bl">' + s.label + '</span>' +
        '<div class="bt"><div class="bf ' + s.kind + '" style="width:' + w.toFixed(2) + '%"></div></div>' +
        '<span class="bv">' + won(s.monthly) + '<small>' + pctTxt + '</small></span></div>');
    }
    $("barsBox").innerHTML = html.join("");
  }

  function renderTable(r) {
    setText("cumHead", "만 " + r.compareAge + "세까지 누적");
    var html = [];
    for (var i = 0; i < r.scenarios.length; i++) {
      var s = r.scenarios[i];
      var pctTxt = s.kind === "normal" ? "100%" : (s.pct > 0 ? "+" : "−") + Math.abs(s.pct) + "%";
      var cls = [];
      if (s.id === r.scenario) cls.push("sel-row");
      if (s.id === "n0") cls.push("base-row");
      var star = (s.id === r.bestId) ? ' <span class="star" title="비교 나이까지 누적 최대">★</span>' : "";
      html.push('<tr class="' + cls.join(" ") + '" data-scen="' + s.id + '">' +
        '<th>' + s.label + '</th>' +
        '<td class="num">만 ' + s.startAge + '세</td>' +
        '<td class="num">' + pctTxt + '</td>' +
        '<td class="num">' + won(s.monthly) + '</td>' +
        '<td class="num">' + wonSigned(s.diff) + '</td>' +
        '<td class="num">' + won(s.cum) + star + '</td>' +
        '<td class="num">' + s.beText + '</td></tr>');
    }
    $("scenBody").innerHTML = html.join("");
  }

  function renderLineChart(r) {
    var svg = $("lineChart");
    if (!svg) return;
    var W = 720, H = 300, padL = 54, padR = 32, padT = 18, padB = 30;
    var xMin = r.earlyMinAge, xMax = 100;
    var yMax = 1;
    for (var i = 0; i < r.scenarios.length; i++) {
      var s = r.scenarios[i];
      var v = s.monthly * 12 * Math.max(0, 100 - s.startAge);
      if (v > yMax) yMax = v;
    }
    yMax = Math.ceil(yMax / 5e7) * 5e7;
    if (yMax <= 0) yMax = 1;
    function X(age) { return padL + (age - xMin) / (xMax - xMin) * (W - padL - padR); }
    function Y(val) { return padT + (1 - val / yMax) * (H - padT - padB); }
    function fmtEok(v) {
      var e = v / 1e8;
      return (Math.round(e * 10) / 10).toFixed(1).replace(/\.0$/, "") + "억";
    }
    var parts = [];
    // 가로 그리드 5개
    for (var g = 0; g <= 4; g++) {
      var val = yMax * g / 4, y = Y(val);
      parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>');
      parts.push('<text x="' + (padL - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#6b7280">' + fmtEok(val) + '</text>');
    }
    // x 눈금 5년 간격
    var firstTick = Math.ceil(xMin / 5) * 5;
    for (var a = firstTick; a <= xMax; a += 5) {
      var x = X(a);
      parts.push('<line x1="' + x.toFixed(1) + '" y1="' + (H - padB) + '" x2="' + x.toFixed(1) + '" y2="' + (H - padB + 4) + '" stroke="#9ca3af" stroke-width="1"/>');
      parts.push('<text x="' + x.toFixed(1) + '" y="' + (H - padB + 17) + '" text-anchor="' + (a === xMax ? "end" : "middle") + '" font-size="11" fill="#6b7280">' + a + '세</text>');
    }
    parts.push('<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="#9ca3af" stroke-width="1"/>');

    function seriesPath(s) {
      var pts = [];
      if (s.startAge <= xMin) pts.push([xMin, s.monthly * 12 * (xMin - s.startAge)]);
      else pts.push([s.startAge, 0]);
      pts.push([xMax, s.monthly * 12 * (xMax - s.startAge)]);
      var d = "";
      for (var p = 0; p < pts.length; p++) {
        d += (p === 0 ? "M" : " L") + X(pts[p][0]).toFixed(1) + " " + Y(pts[p][1]).toFixed(1);
      }
      return d;
    }
    var mainIds = ["n0", "e5", "l5"];
    var colors = { n0: "#2563eb", e5: "#f59e0b", l5: "#10b981" };
    // 선택 시나리오가 3개에 없으면 먼저 그린다
    if (mainIds.indexOf(r.scenario) < 0) {
      var ss = scenById(r, r.scenario);
      parts.push('<path d="' + seriesPath(ss) + '" fill="none" stroke="#7c3aed" stroke-width="3" stroke-linejoin="round"/>');
    }
    for (var m = 0; m < mainIds.length; m++) {
      var ms = scenById(r, mainIds[m]);
      var w = (r.scenario === mainIds[m]) ? 4 : 2.4;
      parts.push('<path d="' + seriesPath(ms) + '" fill="none" stroke="' + colors[mainIds[m]] + '" stroke-width="' + w + '" stroke-linejoin="round"' + (r.scenario === mainIds[m] ? ' stroke-dasharray="7 3"' : '') + '/>');
    }
    // 손익분기 표시 (선택 시나리오 vs 정상)
    var sel = scenById(r, r.scenario);
    if (r.scenario !== "n0" && sel.beAge !== null && r.eligible) {
      var bx = X(sel.beAge);
      parts.push('<line x1="' + bx.toFixed(1) + '" y1="' + padT + '" x2="' + bx.toFixed(1) + '" y2="' + (H - padB) + '" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4 4"/>');
      var bv = sel.monthly * 12 * (sel.beAge - sel.startAge);
      parts.push('<circle cx="' + bx.toFixed(1) + '" cy="' + Y(bv).toFixed(1) + '" r="4.5" fill="#dc2626"/>');
      var labelX = Math.min(W - padR - 6, Math.max(padL + 6, bx + 6));
      var anchor = bx > W - 120 ? "end" : "start";
      if (anchor === "end") labelX = bx - 6;
      parts.push('<text x="' + labelX.toFixed(1) + '" y="' + (padT + 12) + '" text-anchor="' + anchor + '" font-size="12" font-weight="700" fill="#dc2626">손익분기 ' + sel.beText + '</text>');
    }
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.innerHTML = parts.join("");
    svg.setAttribute("aria-label", "나이별 누적 수령액 꺾은선 그래프 — 조기 5년, 정상, 연기 5년, 강조 " + sel.label);
    var leg = '<span><i style="background:#2563eb"></i>정상 (만 ' + r.normalAge + '세~)' + (r.scenario === "n0" ? " · 강조" : "") + '</span>' +
      '<span><i style="background:#f59e0b"></i>조기 5년 (만 ' + (r.normalAge - 5) + '세~)' + (r.scenario === "e5" ? " · 강조" : "") + '</span>' +
      '<span><i style="background:#10b981"></i>연기 5년 (만 ' + (r.normalAge + 5) + '세~)' + (r.scenario === "l5" ? " · 강조" : "") + '</span>';
    if (mainIds.indexOf(r.scenario) < 0) leg += '<span><i style="background:#7c3aed"></i>강조: ' + sel.label + '</span>';
    $("lineLegend").innerHTML = leg;
  }

  function render() {
    var st = readState();
    var r = compute(st);
    lastResult = r; lastState = st;
    var n = scenById(r, "n0"), e5 = scenById(r, "e5"), l5 = scenById(r, "l5");
    var sel = scenById(r, r.scenario);

    /* 결과 히어로 */
    if (r.eligible) {
      setText("resCap", "만 " + r.normalAge + "세부터 평생 받는 예상 월 연금액 (세전 · 부양가족연금 제외)");
      setText("resBig", won(r.normalMonthly));
      setText("resSub", "기본연금액(연) " + won(r.basicAnnual) + " × 지급률 " + Math.round(r.payRate * 1000) / 10 + "% ÷ 12" +
        " · A값 " + won(r.A) + " · B값 " + won(r.B) + " · 가입기간 " + r.years + "년 " + r.months + "개월" +
        (r.n > 0 ? " (20년 초과 " + r.n + "개월 ×1.05/년)" : ""));
    } else {
      setText("resCap", "가입기간 10년(120개월) 미만 — 노령연금 수급권이 없어 예상 연금액이 0원입니다");
      setText("resBig", "0원");
      setText("resSub", "국민연금법 제61조 제1항: 가입기간 10년 이상이어야 노령연금을 받을 수 있습니다. 현재 입력 " + r.totalMonths + "개월.");
    }
    setText("miniBasic", r.eligible ? won(r.basicAnnual) : "—");
    setText("miniAge", "만 " + r.normalAge + "세");
    setText("miniEarly", r.eligible ? won(e5.monthly) : "—");
    setText("miniLate", r.eligible ? won(l5.monthly) : "—");

    /* 경고·안내 메시지 */
    var msgs = [];
    var bad = false;
    if (!r.eligible) {
      bad = true;
      msgs.push("<strong>가입기간 10년 미만</strong> — 국민연금법 제61조 제1항에 따라 노령연금 수급권이 없습니다(현재 " + r.totalMonths + "개월). 수급권이 없으면 반환일시금 대상이 될 수 있고, 추납·임의계속가입 등으로 가입기간을 늘리는 방법을 국민연금공단(1355)에서 확인하세요.");
    }
    if (r.bClamped) {
      msgs.push("평균 소득월액(B값)이 기준소득월액 " + (r.bDir === "low" ? "하한 410,000원" : "상한 6,590,000원") + "을 벗어나 " + (r.bDir === "low" ? "하한" : "상한") + "으로 조정해 계산했습니다(2026.7~2027.6 고시 제2026-31호).");
    }
    if (r.year === 2027) {
      msgs.push("<strong>2027년 기준 — A값은 아직 고시 전</strong>입니다. 2026년 A값 3,193,511원에 최근 상승률 3.4%를 적용한 가정치 <strong>3,302,090원</strong>을 기본값으로 두었습니다(수정 가능). 2027년 A값은 2027년 1월 국민연금심의위원회에서 확정·고시됩니다.");
    }
    if (r.aCustom) {
      msgs.push("A값을 직접 입력했습니다 — " + won(r.A) + " (기준연도 " + r.year + "년 기본값 " + won(r.A_default) + ").");
    }
    if (r.eligible) {
      msgs.push("월 수령액 " + won(sel.monthly) + " (" + (sel.id === "n0" ? "정상 수령" : sel.label + " · " + ((sel.pct > 0 ? "+" : "−") + Math.abs(sel.pct) + "%")) + ") · 정상 대비 " + wonSigned(sel.diff) +
        (sel.beAge !== null ? " · 손익분기 " + sel.beText : (sel.id === "n0" ? "" : " · " + sel.beText)) +
        " · 만 " + r.compareAge + "세까지 누적 " + won(sel.cum) + (r.bestId ? " (최대: " + scenById(r, r.bestId).label + ")" : ""));
      if (r.totalMonths < 240) {
        msgs.push("가입기간 20년 미만 — 제63조 제1항에 따라 기본연금액의 지급률(" + Math.round(r.payRate * 1000) / 10 + "%)이 적용됩니다(10년 50%, 1년마다 +5%p → 20년 100%).");
      }
    }
    msgs.push("입력한 가입기간 전체를 <strong>2026년 이후 가입분</strong>(소득대체율 43% · 계수 1.29)으로 가정했습니다. 2025년까지의 가입기간에는 연도별 계수(2008년 1.5 → 2025년 1.245)가 적용됩니다.");
    msgs.push("조기노령연금은 소득이 있는 업무에 종사하지 않을 때(월평균소득금액이 A값 이하) 청구할 수 있고, 받는 중 소득이 생기면 지급이 정지됩니다.");
    var box = $("resMsg");
    box.className = "warn" + (bad ? " warn-bad" : "");
    box.innerHTML = "<ul><li>" + msgs.join("</li><li>") + "</li></ul>";

    renderBars(r);
    renderTable(r);
    renderLineChart(r);

    /* 보험료 카드·표 */
    setText("contribRateLabel", r.year + "년 보험료율 " + r.contribRate.toFixed(1) + "%");
    setText("contribBaseLabel", "기준소득월액 " + won(r.contribBase) + " 기준");
    setText("contribTotal", won(r.contribTotal));
    setText("contribEmployee", won(r.contribEmployee));
    setText("contribEmployer", won(r.contribEmployer));
    setText("contribLocal", won(r.contribLocal));
    setText("contribSplitNote", "사업장가입자: 근로자 " + won(r.contribEmployee) + " + 사업주 " + won(r.contribEmployer) + " (각 " + (r.contribRate / 2).toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + "%)");
    var sh = [];
    for (var i = 0; i < r.schedule.length; i++) {
      var q = r.schedule[i];
      sh.push('<tr class="' + (q.year === r.year ? "base-row" : "") + '"><th>' + q.year + '년</th>' +
        '<td class="num">' + q.rate.toFixed(1) + '%</td>' +
        '<td class="num">' + won(q.total) + '</td>' +
        '<td class="num">' + won(q.employee) + '</td>' +
        '<td class="num">' + won(q.employer) + '</td>' +
        '<td class="num">' + won(q.local) + '</td></tr>');
    }
    $("schedBody").innerHTML = sh.join("");
  }

  function csvRows() {
    var r = lastResult, st = lastState;
    if (!r) return [];
    var lines = [];
    lines.push(["구분", "값"]);
    lines.push(["기준일", "2026-12-25"]);
    lines.push(["출생연도", r.birthYear]);
    lines.push(["노령연금 수급개시연령", r.normalAge]);
    lines.push(["조기 수령 최소 연령", r.earlyMinAge]);
    lines.push(["연기 최대 연령", r.lateMaxAge]);
    lines.push(["가입기간(개월)", r.totalMonths]);
    lines.push(["기준연도", r.year]);
    lines.push(["A값(원)", r.A]);
    lines.push(["B값(평균 소득월액, 원)", r.B]);
    lines.push(["기본연금액(연, 원)", Math.round(r.basicAnnual)]);
    lines.push(["지급률(%)", Math.round(r.payRate * 1000) / 10]);
    lines.push(["정상 수령 월 연금액(원)", r.normalMonthly]);
    lines.push(["비교 나이", r.compareAge]);
    lines.push(["강조 시나리오", scenById(r, r.scenario).label]);
    lines.push([]);
    lines.push(["구분", "수령 시작 나이", "지급률(%)", "월 수령액(원)", "정상 대비(원)", "누적 수령액(원, " + r.compareAge + "세까지)", "손익분기 나이"]);
    for (var i = 0; i < r.scenarios.length; i++) {
      var s = r.scenarios[i];
      lines.push([s.label, s.startAge, Math.round(s.ratio * 1000) / 10, s.monthly, s.diff, s.cum, s.beText]);
    }
    lines.push([]);
    lines.push(["기준소득월액(원)", r.contribBase]);
    lines.push(["보험료율(%)", r.contribRate]);
    lines.push(["사업장 총 보험료(원)", r.contribTotal]);
    lines.push(["사업장 근로자 본인(원)", r.contribEmployee]);
    lines.push(["사업장 사업주(원)", r.contribEmployer]);
    lines.push(["지역가입자 전액(원)", r.contribLocal]);
    lines.push([]);
    lines.push(["연도", "보험료율(%)", "사업장 총(원)", "근로자 본인(원)", "사업주(원)", "지역 전액(원)"]);
    for (var j = 0; j < r.schedule.length; j++) {
      var q = r.schedule[j];
      lines.push([q.year, q.rate, q.total, q.employee, q.employer, q.local]);
    }
    lines.push([]);
    lines.push(["안내", "참고용 모의 계산(세전, 부양가족연금 제외). A값 변동·물가상승률·재평가·소득활동 감액·세금·건강보험료 미반영. 법률·세무 자문 아님."]);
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
    a.download = "national-pension-calc-" + (lastResult ? lastResult.year : "2026") + ".csv";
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

    var moneyIds = ["B", "A"];
    for (var m = 0; m < moneyIds.length; m++) {
      (function (el) {
        el.addEventListener("input", function () {
          el.value = comma(el.value);
          render();
        });
      })($(moneyIds[m]));
    }
    var numIds = ["birthYear", "years", "months", "compareAge"];
    for (var n = 0; n < numIds.length; n++) {
      (function (el) { el.addEventListener("input", render); })($(numIds[n]));
    }
    $("year").addEventListener("change", function () {
      var y = $("year").value === "2027" ? "2027" : "2026";
      $("A").value = comma(A_VALUE[y]);
      render();
    });
    $("scenario").addEventListener("change", render);

    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
