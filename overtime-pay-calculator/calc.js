/* 2026~2027 연장·야간·휴일근로수당(초과근무수당) 계산기 — 계산 엔진 + UI (웹도구 40호)
   근거: 근로기준법 [시행 2026. 12. 10.] [법률 제21784호] 제2조·제11조·제50조·제53조·제54조·제55조·제56조·제57조·제107조·제110조,
         근로기준법 시행령 [시행 2026. 12. 8.] [대통령령 제36906호] 제6조(통상임금)·제7조 별표 1·제7조의2,
         대법원 2024. 12. 19. 선고 2023다302838 전원합의체(통상임금 고정성 폐기),
         대법원 2018. 6. 21. 선고 2011다112391 전원합의체(휴일·연장 가산 중복 부정),
         고용노동부고시 제2025-47호(2026년 최저임금 10,320원·월 2,156,880원),
         고용노동부고시 제2026-60호(2027년 최저임금 10,700원·월 2,236,300원).
   기준일 2026-12-25. 참고용 모의 계산 — 법률·노무 자문 아님. */
(function () {
  "use strict";

  var MIN_WAGE = {
    2026: { hourly: 10320, monthly: 2156880, daily: 82560 },
    2027: { hourly: 10700, monthly: 2236300, daily: 85600 }
  };
  var WEEKS_PER_MONTH = 365 / 12 / 7;
  var WEEKLY_EXT_LIMIT = 12;
  var MONTH_HOURS_209 = 209;
  var DEFAULT_REPEAT_DAYS = 20;

  var RATES_PLUS = {
    extDay: 1.5,
    extNight: 2.0,
    nightOnly: 1.5,
    hol1Day: 1.5,
    hol1Night: 2.0,
    hol2Day: 2.0,
    hol2Night: 2.5
  };
  var RATES_UNDER = { extDay: 1.0, extNight: 1.0, nightOnly: 1.0, hol1Day: 1.0, hol1Night: 1.0, hol2Day: 1.0, hol2Night: 1.0 };
  var CATS = ["extDay", "extNight", "nightOnly", "hol1Day", "hol1Night", "hol2Day", "hol2Night"];
  var CAT_LABELS = {
    extDay: "평일 연장 (주간)",
    extNight: "평일 연장 + 야간",
    nightOnly: "야간근로만 (연장·휴일 아님)",
    hol1Day: "휴일 8시간 이내 (주간)",
    hol1Night: "휴일 8시간 이내 + 야간",
    hol2Day: "휴일 8시간 초과 (주간)",
    hol2Night: "휴일 8시간 초과 + 야간"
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
  function parseHoursNum(v, dflt, lo, hi) {
    if (v === null || v === undefined || v === "") return dflt;
    var x = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, "").trim());
    if (isNaN(x)) return dflt;
    if (x < lo) x = lo;
    if (x > hi) x = hi;
    return x;
  }
  function hm(h, m) {
    var hh = parseIntOr(h, 0, 0, 200);
    var mm = parseIntOr(m, 0, 0, 999);
    return hh * 60 + mm;
  }
  function comma(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[^0-9]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function won(n) {
    var v = Math.round(n || 0);
    return v.toLocaleString("ko-KR") + "원";
  }
  function won2(x) {
    var v = Math.round((x || 0) * 100) / 100;
    var hasFrac = Math.abs(v - Math.round(v)) > 0.004;
    return v.toLocaleString("ko-KR", { minimumFractionDigits: hasFrac ? 2 : 0, maximumFractionDigits: hasFrac ? 2 : 0 }) + "원";
  }
  function fmtHours(min) {
    min = Math.max(0, Math.round(min || 0));
    var h = Math.floor(min / 60), m = min % 60;
    if (m === 0) return h + "시간";
    return h + "시간 " + m + "분";
  }
  function rateText(r) {
    return (Math.round(r * 10) / 10).toFixed(1) + "배";
  }

  /* ── 핵심 계산 (model.py와 1:1 대응) ─────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var size = inp.size;
    if (size !== "five_plus" && size !== "under_five") size = "five_plus";
    var payType = inp.payType;
    if (payType !== "hourly" && payType !== "daily" && payType !== "monthly") payType = "monthly";
    var year = parseIntOr(inp.year, 2026, 2026, 2027);
    if (year !== 2026 && year !== 2027) year = 2026;
    var mode = inp.mode;
    if (mode !== "day" && mode !== "month") mode = "month";
    var repeatDays = parseIntOr(inp.repeatDays, DEFAULT_REPEAT_DAYS, 1, 31);

    var dailyHours = parseHoursNum(inp.dailyHours, 8.0, 1.0, 24.0);
    var monthlyHours = parseHoursNum(inp.monthlyHours, MONTH_HOURS_209, 1.0, 400.0);
    var hourly;
    if (payType === "hourly") hourly = parseMoney(inp.hourly);
    else if (payType === "daily") hourly = parseMoney(inp.dailyWage) / dailyHours;
    else hourly = parseMoney(inp.monthlyWage) / monthlyHours;

    var extMin = hm(inp.extH, inp.extM);
    var extNightRaw = hm(inp.extNH, inp.extNM);
    var hol1Min = hm(inp.hol1H, inp.hol1M);
    var hol1NightRaw = hm(inp.hol1NH, inp.hol1NM);
    var hol2Min = hm(inp.hol2H, inp.hol2M);
    var hol2NightRaw = hm(inp.hol2NH, inp.hol2NM);
    var nightOnlyMin = hm(inp.nightH, inp.nightM);

    var extNightMin = Math.min(extNightRaw, extMin);
    var hol1NightMin = Math.min(hol1NightRaw, hol1Min);
    var hol2NightMin = Math.min(hol2NightRaw, hol2Min);
    var nightClamped = (extNightRaw > extMin) || (hol1NightRaw > hol1Min) || (hol2NightRaw > hol2Min);

    var unitMin = {
      extDay: extMin - extNightMin,
      extNight: extNightMin,
      nightOnly: nightOnlyMin,
      hol1Day: hol1Min - hol1NightMin,
      hol1Night: hol1NightMin,
      hol2Day: hol2Min - hol2NightMin,
      hol2Night: hol2NightMin
    };
    var rates = size === "five_plus" ? RATES_PLUS : RATES_UNDER;
    var mult = mode === "day" ? repeatDays : 1;

    var out = {
      size: size, payType: payType, year: year, mode: mode,
      repeatDays: repeatDays, multiplier: mult,
      hourly: hourly, dailyHours: dailyHours, monthlyHours: monthlyHours,
      nightClamped: nightClamped,
      extMin: extMin, extNightMin: extNightMin,
      hol1Min: hol1Min, hol1NightMin: hol1NightMin,
      hol2Min: hol2Min, hol2NightMin: hol2NightMin,
      nightOnlyMin: nightOnlyMin,
      totalUnitMin: extMin + hol1Min + hol2Min + nightOnlyMin
    };

    var unitBase = 0, unitPrem = 0, monthBase = 0, monthPrem = 0, monthTotalMin = 0;
    for (var i = 0; i < CATS.length; i++) {
      var c = CATS[i];
      var mins = unitMin[c];
      var moMin = mins * mult;
      var hoursU = mins / 60.0;
      var rate = rates[c];
      var baseU = mins > 0 ? Math.floor(hoursU * hourly + 1e-7) : 0;
      var premU = mins > 0 ? Math.floor(hoursU * hourly * (rate - 1.0) + 1e-7) : 0;
      var bM = baseU * mult, pM = premU * mult;
      out[c + "Min"] = moMin;
      out[c + "Rate"] = rate;
      out[c + "Base"] = bM;
      out[c + "Prem"] = pM;
      out[c + "Total"] = bM + pM;
      unitBase += baseU; unitPrem += premU;
      monthBase += bM; monthPrem += pM;
      monthTotalMin += moMin;
    }
    out.unitBase = unitBase;
    out.unitPremium = unitPrem;
    out.unitTotal = unitBase + unitPrem;
    out.monthBase = monthBase;
    out.monthPremium = monthPrem;
    out.monthTotal = monthBase + monthPrem;
    out.mTotalMin = monthTotalMin;
    out.premiumSharePct = out.monthTotal > 0 ? Math.round(monthPrem / out.monthTotal * 1000) / 10 : 0;

    var mw = MIN_WAGE[year];
    out.minHourly = mw.hourly;
    out.minMonthly = mw.monthly;
    out.minDaily = mw.daily;
    var gap = hourly - mw.hourly;
    out.minGapHourly = Math.round(gap * 100) / 100;
    out.minGapPct = Math.round(gap / mw.hourly * 10000) / 100;
    out.minMet = hourly + 1e-9 >= mw.hourly;
    out.minShortMonthly = out.minMet ? 0 : Math.round((mw.hourly - hourly) * MONTH_HOURS_209);

    var monthExtMin = (extMin + hol1Min + hol2Min) * mult;
    var weeklyExt = monthExtMin / 60.0 / WEEKS_PER_MONTH;
    out.weeklyExtHours = Math.round(weeklyExt * 100) / 100;
    out.weeklyLimit = WEEKLY_EXT_LIMIT;
    out.weeklyLimitApplicable = size === "five_plus";
    out.weeklyOver = size === "five_plus" && weeklyExt > WEEKLY_EXT_LIMIT + 1e-9;

    return out;
  }

  window.OTP = {
    compute: compute,
    parseMoney: parseMoney,
    MIN_WAGE: MIN_WAGE,
    RATES_PLUS: RATES_PLUS
  };

  /* ── UI ─────────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }

  var DEFAULTS = {
    size: "five_plus", payType: "monthly",
    hourly: "14,354", dailyWage: "90,000", dailyHours: "8",
    monthlyWage: "3,000,000", monthlyHours: "209",
    year: "2026", mode: "day", repeatDays: "20",
    extH: "0", extM: "0", extNH: "0", extNM: "0",
    hol1H: "0", hol1M: "0", hol1NH: "0", hol1NM: "0",
    hol2H: "0", hol2M: "0", hol2NH: "0", hol2NM: "0",
    nightH: "0", nightM: "0"
  };

  var PRESETS = {
    p1: { size: "five_plus", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "day", repeatDays: "20", extH: "2", extM: "0", extNH: "0", extNM: "0" },
    p2: { size: "five_plus", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "day", repeatDays: "4", hol1H: "8", hol1M: "0" },
    p3: { size: "five_plus", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "day", repeatDays: "1", hol1H: "8", hol1M: "0", hol1NH: "6", hol1NM: "0",
          hol2H: "2", hol2M: "0", hol2NH: "2", hol2NM: "0" },
    p4: { size: "five_plus", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "day", repeatDays: "20", extH: "3", extM: "0", extNH: "2", extNM: "0" },
    p5: { size: "five_plus", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "month", repeatDays: "20", extH: "12", extM: "0", extNH: "0", extNM: "0",
          nightH: "40", nightM: "0" },
    p6: { size: "under_five", payType: "monthly", monthlyWage: "3,000,000", monthlyHours: "209", year: "2026",
          mode: "day", repeatDays: "20", extH: "2", extM: "0", extNH: "0", extNM: "0" },
    p7: { size: "five_plus", payType: "monthly", monthlyWage: "2,100,000", monthlyHours: "209", year: "2027",
          mode: "day", repeatDays: "20", extH: "2", extM: "0", extNH: "0", extNM: "0" },
    p8: { size: "five_plus", payType: "daily", dailyWage: "90,000", dailyHours: "8", year: "2026",
          mode: "day", repeatDays: "1", hol1H: "8", hol1M: "0" }
  };
  var DEFAULT_PRESET = "p1";
  var TEXT_IDS = ["payType", "year", "hourly", "dailyWage", "dailyHours", "monthlyWage", "monthlyHours",
    "mode", "repeatDays", "extH", "extM", "extNH", "extNM", "hol1H", "hol1M", "hol1NH", "hol1NM",
    "hol2H", "hol2M", "hol2NH", "hol2NM", "nightH", "nightM"];

  function readState() {
    var sizeEl = document.querySelector('input[name="size"]:checked');
    var st = { size: sizeEl ? sizeEl.value : "five_plus" };
    for (var i = 0; i < TEXT_IDS.length; i++) {
      var id = TEXT_IDS[i];
      var el = $(id);
      st[id] = el ? el.value : "";
    }
    return st;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    var st = {};
    var k;
    for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) st[k] = DEFAULTS[k];
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k)) st[k] = p[k];
    var radios = document.querySelectorAll('input[name="size"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === st.size);
    for (var j = 0; j < TEXT_IDS.length; j++) {
      var id = TEXT_IDS[j];
      var el = $(id);
      if (el) el.value = st[id];
    }
    syncVisibility();
    render();
  }

  function syncVisibility() {
    var pt = $("payType").value;
    $("hourlyWrap").hidden = pt !== "hourly";
    $("dailyWrap").hidden = pt !== "daily";
    $("dailyHoursWrap").hidden = pt !== "daily";
    $("monthlyWageWrap").hidden = pt !== "monthly";
    $("monthlyHoursWrap").hidden = pt !== "monthly";
    $("repeatWrap").hidden = $("mode").value !== "day";
  }

  var lastResult = null;
  var lastState = null;

  function render() {
    var st = readState();
    var r = compute(st);
    lastResult = r; lastState = st;
    var fivePlus = r.size === "five_plus";
    var sizeLabel = fivePlus ? "상시 5인 이상" : "상시 5인 미만 (가산 미적용)";

    /* 결과 히어로 */
    setText("resBig", won(r.monthTotal));
    if (r.mode === "day") {
      setText("resCap", "월 예상 초과근무수당 합계 (세전 · 1일 " + won(r.unitTotal) + " × " + r.repeatDays + "일)");
    } else {
      setText("resCap", "월 예상 초과근무수당 합계 (세전 · 월 합산 입력)");
    }
    setText("resSub",
      "통상시급 " + won2(r.hourly) + " · " + sizeLabel +
      " · 기본임금 " + won(r.monthBase) + " + 가산수당 " + won(r.monthPremium) +
      " · 월 총 초과근무 " + fmtHours(r.mTotalMin));

    setText("miniHourly", won2(r.hourly));
    setText("miniShare", r.premiumSharePct.toFixed(1) + "%");
    setText("miniHours", fmtHours(r.mTotalMin));
    setText("miniMin", r.minMet ? "충족 (" + r.year + ")" : "미달 (" + r.year + ")");

    /* 경고·안내 메시지 */
    var msgs = [];
    var bad = false;
    if (!fivePlus) {
      msgs.push("<strong>상시 5명 미만 사업장</strong> — 근로기준법 제56조 가산수당이 적용되지 않아 모든 초과근무를 1.0배(기본 임금)로 계산했습니다. 약정·취업규칙·단체협약에 가산 규정이 있으면 그 약정이 우선합니다. 최저임금·휴게·주휴일은 그대로 적용됩니다.");
    }
    if (r.nightClamped) {
      msgs.push("‘그중 야간’ 시간이 해당 근로시간보다 길어 해당 근로시간으로 조정해 계산했습니다.");
    }
    if (r.mTotalMin === 0) {
      msgs.push("초과근무 시간을 입력하면 수당이 계산됩니다. (현재 모든 초과근무 시간이 0입니다)");
    }
    if (r.minMet) {
      msgs.push("<strong>" + r.year + "년 최저임금 충족</strong> — 최저임금 " + comma(r.minHourly) + "원/시간 대비 통상시급 " + won2(r.hourly) + " (" + (r.minGapHourly >= 0 ? "+" : "") + comma(Math.round(r.minGapHourly)) + "원, +" + r.minGapPct.toFixed(2) + "%).");
    } else {
      bad = true;
      msgs.push("<strong>⚠ " + r.year + "년 최저임금 미달</strong> — 최저임금 " + comma(r.minHourly) + "원/시간보다 " + won2(Math.abs(r.minGapHourly)) + " 부족(" + r.minGapPct.toFixed(2) + "%). 월 환산 부족액(209시간 기준) 약 " + won(r.minShortMonthly) + ". 최저임금법 제6조에 따라 차액을 청구할 수 있습니다.");
    }
    if (r.weeklyLimitApplicable) {
      if (r.weeklyOver) {
        bad = true;
        msgs.push("<strong>⚠ 주 52시간 초과 위험</strong> — 주 평균 연장근로(휴일 포함) " + r.weeklyExtHours.toFixed(2) + "시간 &gt; 한도 12시간(근로기준법 제53조 제1항). 1주 총 근로 52시간(40+12)을 넘습니다.");
      } else {
        msgs.push("주 평균 연장근로(휴일 포함) " + r.weeklyExtHours.toFixed(2) + "시간 ≤ 한도 12시간 — 주 52시간 이내입니다.");
      }
    }
    var box = $("resMsg");
    box.className = "warn" + (bad ? " warn-bad" : "");
    box.innerHTML = "<ul><li>" + msgs.join("</li><li>") + "</li></ul>";

    /* 가산수당 비중 막대 */
    var share = r.monthTotal > 0 ? (r.monthPremium / r.monthTotal * 100) : 0;
    var basePct = 100 - share;
    $("barBase").style.width = basePct.toFixed(2) + "%";
    $("barPrem").style.width = share.toFixed(2) + "%";
    setText("legBase", won(r.monthBase) + " (" + basePct.toFixed(1) + "%)");
    setText("legPrem", won(r.monthPremium) + " (" + share.toFixed(1) + "%)");

    /* 항목별 표 */
    var rows = [];
    for (var i = 0; i < CATS.length; i++) {
      var c = CATS[i];
      rows.push("<tr><th>" + CAT_LABELS[c] + "</th>" +
        "<td class=\"num\">" + fmtHours(r[c + "Min"]) + "</td>" +
        "<td class=\"num\">" + rateText(r[c + "Rate"]) + "</td>" +
        "<td class=\"num\">" + won(r[c + "Base"]) + "</td>" +
        "<td class=\"num\">" + won(r[c + "Prem"]) + "</td>" +
        "<td class=\"num\">" + won(r[c + "Total"]) + "</td></tr>");
    }
    if (r.mode === "day") {
      rows.push("<tr class=\"total-row\"><th>1일 기준 합계 (× " + r.repeatDays + "일 전)</th>" +
        "<td class=\"num\">" + fmtHours(r.totalUnitMin) + "</td><td class=\"num\">—</td>" +
        "<td class=\"num\">" + won(r.unitBase) + "</td><td class=\"num\">" + won(r.unitPremium) + "</td><td class=\"num\">" + won(r.unitTotal) + "</td></tr>");
    }
    rows.push("<tr class=\"total-row\"><th>월 합계</th>" +
      "<td class=\"num\">" + fmtHours(r.mTotalMin) + "</td><td class=\"num\">—</td>" +
      "<td class=\"num\">" + won(r.monthBase) + "</td><td class=\"num\">" + won(r.monthPremium) + "</td><td class=\"num\">" + won(r.monthTotal) + "</td></tr>");
    $("detailBody").innerHTML = rows.join("");
  }

  function csvRows() {
    var r = lastResult, st = lastState;
    if (!r) return [];
    var lines = [];
    lines.push(["구분", "값"]);
    lines.push(["기준일", "2026-12-25"]);
    lines.push(["사업장 규모", r.size === "five_plus" ? "상시 5인 이상" : "상시 5인 미만"]);
    lines.push(["급여 입력 방식", r.payType]);
    if (r.payType === "monthly") lines.push(["월 통상임금(원)", parseMoney(st.monthlyWage)]);
    if (r.payType === "daily") lines.push(["일급(원)", parseMoney(st.dailyWage)], ["1일 소정근로시간", r.dailyHours]);
    if (r.payType === "hourly") lines.push(["시급(원)", parseMoney(st.hourly)]);
    lines.push(["통상시급(원)", (Math.round(r.hourly * 100) / 100)]);
    lines.push(["입력 모드", r.mode === "day" ? "일 단위" : "월 합산"]);
    if (r.mode === "day") lines.push(["한 달 반복일수", r.repeatDays]);
    lines.push([]);
    lines.push(["구분", "월 근로시간(분)", "배율", "기본임금(원)", "가산수당(원)", "합계(원)"]);
    for (var i = 0; i < CATS.length; i++) {
      var c = CATS[i];
      lines.push([CAT_LABELS[c], r[c + "Min"], r[c + "Rate"], r[c + "Base"], r[c + "Prem"], r[c + "Total"]]);
    }
    lines.push(["월 합계", r.mTotalMin, "", r.monthBase, r.monthPremium, r.monthTotal]);
    lines.push([]);
    lines.push(["최저임금 연도", r.year]);
    lines.push(["최저임금 시간급(원)", r.minHourly]);
    lines.push(["최저임금 충족 여부", r.minMet ? "충족" : "미달"]);
    lines.push(["최저임금 대비(원/시간)", r.minGapHourly]);
    lines.push(["최저임금 대비(%)", r.minGapPct]);
    lines.push(["월 환산 부족액(원, 209시간)", r.minShortMonthly]);
    lines.push(["주 평균 연장(휴일 포함) 시간", r.weeklyExtHours]);
    lines.push(["주 52시간 초과 여부", r.weeklyOver ? "초과" : (r.weeklyLimitApplicable ? "이내" : "해당 없음(5인 미만)")]);
    lines.push([]);
    lines.push(["안내", "참고용 모의 계산(세전 법정수당). 4대보험료·근로소득세 공제 후 실수령액은 별도. 법률·노무 자문 아님."]);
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
    a.download = "overtime-pay-calc-" + (lastResult ? lastResult.year : "2026") + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function formatMoneyInput(el) {
    el.addEventListener("input", function () {
      var v = comma(el.value);
      el.value = v;
      render();
    });
  }

  function init() {
    var presets = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });

    var moneyIds = ["hourly", "dailyWage", "monthlyWage"];
    for (var m = 0; m < moneyIds.length; m++) formatMoneyInput($(moneyIds[m]));

    var numIds = ["dailyHours", "monthlyHours", "repeatDays", "extH", "extM", "extNH", "extNM",
      "hol1H", "hol1M", "hol1NH", "hol1NM", "hol2H", "hol2M", "hol2NH", "hol2NM", "nightH", "nightM"];
    for (var n = 0; n < numIds.length; n++) {
      var el = $(numIds[n]);
      if (el) el.addEventListener("input", render);
    }
    ["payType", "mode", "year"].forEach(function (id) {
      $(id).addEventListener("change", function () { syncVisibility(); render(); });
    });
    var radios = document.querySelectorAll('input[name="size"]');
    for (var k = 0; k < radios.length; k++) radios[k].addEventListener("change", render);

    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);

    syncVisibility();
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
