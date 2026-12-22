/* 2026 종합부동산세(종부세) & 1세대 1주택·고령자·장기보유 세액공제 계산기 — core + UI
 * 근거: 종합부동산세법 [시행 2026.1.1.] [법률 제21224호] 제8조·제9조·제10조·제16조, 시행령 [시행 2026.12.3.] [대통령령 제36878호] 제2조의4·제4조의3·제5조·제16조,
 *       지방세법 [시행 2026.7.1.] [법률 제21308호] 제110조·제111조·제111조의2·제112조·제151조, 시행령 제109조·제109조의2, 농어촌특별세법 제5조,
 *       2026.12.22. 공포 법률 제22153호(2027.1.1. 시행) — 2027년 미리보기.
 */
(function () {
  "use strict";

  var D = 100000000;

  var BRACKETS_2026_LOW = [
    [3 * D, 0.005, 0],
    [6 * D, 0.007, 600000],
    [12 * D, 0.010, 2400000],
    [25 * D, 0.013, 6000000],
    [50 * D, 0.015, 11000000],
    [94 * D, 0.020, 36000000],
    [Infinity, 0.027, 101800000]
  ];
  var BRACKETS_2026_HIGH = [
    [3 * D, 0.005, 0],
    [6 * D, 0.007, 600000],
    [12 * D, 0.010, 2400000],
    [25 * D, 0.020, 14400000],
    [50 * D, 0.030, 39400000],
    [94 * D, 0.040, 89400000],
    [Infinity, 0.050, 183400000]
  ];
  var BRACKETS_2027_LOW = [
    [3 * D, 0.005, 0],
    [6 * D, 0.007, 600000],
    [12 * D, 0.013, 4200000],
    [25 * D, 0.015, 6600000],
    [50 * D, 0.020, 19100000],
    [94 * D, 0.027, 54100000],
    [Infinity, 0.035, 129300000]
  ];
  var BRACKETS_2028 = [
    [3 * D, 0.005, 0],
    [6 * D, 0.007, 600000],
    [12 * D, 0.013, 4200000],
    [25 * D, 0.020, 12600000],
    [50 * D, 0.030, 37600000],
    [94 * D, 0.040, 87600000],
    [Infinity, 0.050, 181600000]
  ];
  var PROP_BRACKETS = [
    [60000000, 0.001, 0],
    [150000000, 0.0015, 30000],
    [300000000, 0.0025, 180000],
    [Infinity, 0.004, 630000]
  ];
  var PROP_BRACKETS_ONE = [
    [60000000, 0.0005, 0],
    [150000000, 0.001, 30000],
    [300000000, 0.002, 180000],
    [Infinity, 0.0035, 630000]
  ];
  var DEDUCTION = { one: 12 * D, two: 9 * D, three: 9 * D };
  var PSV_TAX = 0.60;
  var CREDIT_CAP_RATE = 80;
  var FARM_TAX_RATE = 0.20;
  var CAP_RATE = 1.5;

  var LABELS = ["3억원 이하", "3억원 초과 6억원 이하", "6억원 초과 12억원 이하", "12억원 초과 25억원 이하",
    "25억원 초과 50억원 이하", "50억원 초과 94억원 이하", "94억원 초과"];

  function floorWon(x) {
    return Math.floor((x || 0) + 1e-7);
  }
  function bracketTax(base, brackets) {
    if (base <= 0) return 0;
    for (var i = 0; i < brackets.length; i++) {
      var b = brackets[i];
      if (base <= b[0]) return floorWon(base * b[1] - b[2]);
    }
    return 0;
  }
  function bracketRate(base, brackets) {
    if (base <= 0) return { rate: 0, label: "" };
    for (var i = 0; i < brackets.length; i++) {
      if (base <= brackets[i][0]) return { rate: brackets[i][1], label: LABELS[i] };
    }
    return { rate: 0, label: "" };
  }
  function standardPropTax(taxBase) { return bracketTax(taxBase, PROP_BRACKETS); }
  function specialPropTax(taxBase) { return bracketTax(taxBase, PROP_BRACKETS_ONE); }
  function propPsvRate(houseType, totalPrice) {
    if (houseType === "one") {
      if (totalPrice <= 3 * D) return 43;
      if (totalPrice <= 6 * D) return 44;
      return 45;
    }
    return 60;
  }

  function compute(inp) {
    inp = inp || {};
    var houseType = inp.houseType || "one";
    var prices = (inp.prices || []).map(function (p) { return parseInt(p || 0, 10); }).filter(function (p) { return p > 0; });
    var ageRate = parseInt(inp.ageRate || 0, 10);
    var holdRate = parseInt(inp.holdRate || 0, 10);
    var propActual = parseInt(inp.propTaxActual || 0, 10);
    var prevTotal = parseInt(inp.prevTotal || 0, 10);

    var totalPrice = prices.reduce(function (a, b) { return a + b; }, 0);
    var deduction = DEDUCTION.hasOwnProperty(houseType) ? DEDUCTION[houseType] : 9 * D;
    var isOne = houseType === "one";
    if (isOne && prices.length > 1) prices = [totalPrice];

    var taxable = totalPrice > deduction;
    var base = taxable ? floorWon((totalPrice - deduction) * PSV_TAX) : 0;

    var brackets = (houseType === "three") ? BRACKETS_2026_HIGH : BRACKETS_2026_LOW;
    var computed = bracketTax(base, brackets);
    var br = bracketRate(base, brackets);

    var psvProp = propPsvRate(houseType, totalPrice);
    var propEst = 0, denom = 0;
    for (var i = 0; i < prices.length; i++) {
      var p = prices[i];
      var propBase = floorWon(p * psvProp / 100.0);
      denom += standardPropTax(propBase);
      if (isOne && p <= 9 * D) propEst += specialPropTax(propBase);
      else propEst += standardPropTax(propBase);
    }
    var propUsed = propActual > 0 ? propActual : propEst;
    var estimatedProp = propActual <= 0;

    var num = 0, propCredit = 0;
    if (base > 0 && denom > 0) {
      num = floorWon(base * psvProp / 100.0 * 0.004);
      propCredit = floorWon(propUsed * num / denom);
      if (propCredit > propUsed) propCredit = propUsed;
      if (propCredit > computed) propCredit = computed;
    }
    var afterProp = Math.max(0, computed - propCredit);

    var creditRate = 0, creditCapped = false, creditAmount = 0;
    if (isOne) {
      var rawRate = ageRate + holdRate;
      creditRate = Math.min(rawRate, CREDIT_CAP_RATE);
      creditCapped = rawRate > CREDIT_CAP_RATE;
      creditAmount = floorWon(afterProp * creditRate / 100.0);
    }
    var beforeCap = Math.max(0, afterProp - creditAmount);

    var capApplied = false, capAmount = 0, capExcess = 0;
    if (prevTotal > 0 && beforeCap > 0) {
      capAmount = floorWon(prevTotal * CAP_RATE);
      var over = propUsed + beforeCap - capAmount;
      if (over > 0) {
        capExcess = Math.min(over, beforeCap);
        capApplied = true;
      }
    }
    var tax = beforeCap - capExcess;
    var farmTax = floorWon(tax * FARM_TAX_RATE);
    var totalTax = tax + farmTax;

    var urban = floorWon(prices.reduce(function (a, p) { return a + floorWon(p * psvProp / 100.0); }, 0) * 0.0014);
    var edu = floorWon(propUsed * 0.20);
    var propTotalDisplay = propUsed + urban + edu;

    var instAvail = 0, instFirst = tax;
    if (tax > 2500000) {
      if (tax <= 5000000) instAvail = tax - 2500000;
      else instAvail = floorWon(tax * 0.5);
      instFirst = tax - instAvail;
    }

    return {
      totalPrice: totalPrice,
      deduction: deduction,
      taxable: taxable,
      base: base,
      rate: br.rate,
      bracketLabel: br.label,
      computed: computed,
      psvProp: psvProp,
      propEst: propEst,
      propUsed: propUsed,
      estimatedProp: estimatedProp,
      num: num,
      denom: denom,
      propCredit: propCredit,
      afterProp: afterProp,
      ageRate: isOne ? ageRate : 0,
      holdRate: isOne ? holdRate : 0,
      creditRate: creditRate,
      creditCapped: creditCapped,
      creditAmount: creditAmount,
      beforeCap: beforeCap,
      capApplied: capApplied,
      capAmount: capAmount,
      capExcess: capExcess,
      tax: tax,
      farmTax: farmTax,
      totalTax: totalTax,
      urban: urban,
      edu: edu,
      propTotalDisplay: propTotalDisplay,
      instAvail: instAvail,
      instFirst: instFirst
    };
  }

  function scenario(inp) {
    inp = inp || {};
    var price = parseInt(inp.price || 1800000000, 10);
    var ageRate = parseInt(inp.ageRate || 0, 10);
    var holdRate = parseInt(inp.holdRate || 0, 10);
    var a = compute({ houseType: "one", prices: [price], ageRate: ageRate, holdRate: holdRate });
    var half = Math.floor(price / 2);
    var bEach = compute({ houseType: "two", prices: [half], ageRate: 0, holdRate: 0 });
    var b = {
      tax: bEach.tax * 2, farmTax: bEach.farmTax * 2, totalTax: bEach.totalTax * 2,
      base: bEach.base, eachHalf: half
    };
    var c = { tax: a.tax, farmTax: a.farmTax, totalTax: a.totalTax, base: a.base };
    var winner, diff;
    if (a.totalTax < b.totalTax) { winner = "A"; diff = b.totalTax - a.totalTax; }
    else if (b.totalTax < a.totalTax) { winner = "B"; diff = a.totalTax - b.totalTax; }
    else { winner = "TIE"; diff = 0; }
    return {
      a: { tax: a.tax, farmTax: a.farmTax, totalTax: a.totalTax, base: a.base },
      b: b, c: c, winner: winner, diff: diff
    };
  }

  var RES_RATE = { 0: 0, 20: 20, 40: 40, 50: 50 };
  var HOLD_2027_RATE = { 0: 0, 10: 10, 20: 20, 25: 25 };
  var HOLD_2026_RATE = { 0: 0, 10: 20, 20: 40, 25: 50 };

  function compute27(inp) {
    inp = inp || {};
    var typ = inp.type || "one_res";
    var houses = inp.houses || "2";
    var price = parseInt(inp.price || 0, 10);
    var resPrice = parseInt(inp.resPrice || 0, 10);
    var ageRate = parseInt(inp.ageRate || 0, 10);
    var resYears = parseInt(inp.resYears || 0, 10);
    var holdYears = parseInt(inp.holdYears || 0, 10);

    var isOne = (typ === "one_res" || typ === "one_nonres");
    var threshold = isOne ? 14 * D : 9 * D;
    var deduction;
    if (isOne) deduction = (typ === "one_res") ? 14 * D : 12 * D;
    else {
      var rp = Math.min(resPrice, price);
      deduction = 4 * D + floorWon(5 * D * (price > 0 ? rp / price : 0));
    }
    var taxable = price > threshold;
    var base = (taxable && price > deduction) ? floorWon((price - deduction) * 0.70) : 0;

    var brackets;
    if (isOne) brackets = BRACKETS_2027_LOW;
    else if (houses === "3") brackets = BRACKETS_2028;
    else brackets = BRACKETS_2027_LOW;
    var computed = bracketTax(base, brackets);

    var psvProp = isOne ? 45 : 60;
    var propCredit = 0;
    if (base > 0) {
      propCredit = Math.min(floorWon(base * psvProp / 100.0 * 0.004), computed);
    }
    var afterProp = Math.max(0, computed - propCredit);

    var creditRate = 0, creditAmount = 0;
    if (isOne) {
      var longRate = Math.max(RES_RATE[resYears] || 0, HOLD_2027_RATE[holdYears] || 0);
      creditRate = Math.min(ageRate + longRate, CREDIT_CAP_RATE);
      creditAmount = Math.min(floorWon(afterProp * creditRate / 100.0), 8000000);
    }
    var tax = Math.max(0, afterProp - creditAmount);
    var farm = floorWon(tax * FARM_TAX_RATE);

    var c26;
    if (isOne) {
      c26 = compute({ houseType: "one", prices: [price], ageRate: ageRate, holdRate: HOLD_2026_RATE[holdYears] || 0 });
    } else {
      c26 = compute({ houseType: houses === "3" ? "three" : "two", prices: [price], ageRate: 0, holdRate: 0 });
    }

    return {
      threshold: threshold, deduction: deduction, taxable: taxable, base: base,
      computed: computed, propCredit: propCredit, afterProp: afterProp,
      creditRate: creditRate, creditAmount: creditAmount,
      tax: tax, farmTax: farm, totalTax: tax + farm,
      tax2026: c26.tax, farm2026: c26.farmTax, total2026: c26.totalTax,
      base2026: c26.base, computed2026: c26.computed
    };
  }

  /* ───────────────────────────── UI ───────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function num(v) { var n = parseInt(String(v || "").replace(/[^0-9]/g, ""), 10); return isNaN(n) ? 0 : n; }
  function fmt(n) { return Math.round(n || 0).toLocaleString("ko-KR"); }
  function won(n) { return fmt(n) + "원"; }
  function pct(r) { return (Math.round(r * 1000) / 10) + "%"; }
  function mkg(n) { // 금액 축약 표기
    if (n === 0) return "0원";
    if (n >= D) { var eok = Math.floor(n / D); var man = Math.floor((n - eok * D) / 10000); return eok + "억" + (man > 0 ? " " + fmt(man) + "만" : "") + "원"; }
    if (n >= 10000) return fmt(Math.floor(n / 10000)) + "만원";
    return won(n);
  }

  var PRESETS = {
    p1: { houseType: "one", prices: [2000000000, 0, 0, 0, 0], ageRate: 30, holdRate: 40, propTaxActual: 0, prevTotal: 0 },
    p2: { houseType: "one", prices: [2000000000, 0, 0, 0, 0], ageRate: 0, holdRate: 0, propTaxActual: 0, prevTotal: 0 },
    p3: { houseType: "one", prices: [2000000000, 0, 0, 0, 0], ageRate: 40, holdRate: 50, propTaxActual: 0, prevTotal: 0 },
    p4: { houseType: "three", prices: [1000000000, 800000000, 700000000, 0, 0], ageRate: 0, holdRate: 0, propTaxActual: 0, prevTotal: 0 },
    p5: { houseType: "one", prices: [2000000000, 0, 0, 0, 0], ageRate: 30, holdRate: 40, propTaxActual: 0, prevTotal: 2300000 },
    p6: { houseType: "one", prices: [2000000000, 0, 0, 0, 0], ageRate: 0, holdRate: 0, propTaxActual: 2500000, prevTotal: 0 }
  };
  var SC_PRESETS = {
    s1: { price: 1800000000, ageRate: 40, holdRate: 50 },
    s2: { price: 2000000000, ageRate: 40, holdRate: 50 },
    s3: { price: 2000000000, ageRate: 0, holdRate: 0 },
    s4: { price: 2600000000, ageRate: 30, holdRate: 40 }
  };
  var Y_PRESETS = {
    y1: { type: "one_res", houses: "2", price: 2000000000, resPrice: 0, ageRate: 40, resYears: 40, holdYears: 20 },
    y2: { type: "one_nonres", houses: "2", price: 2000000000, resPrice: 0, ageRate: 40, resYears: 0, holdYears: 25 },
    y3: { type: "other", houses: "3", price: 2500000000, resPrice: 1200000000, ageRate: 0, resYears: 0, holdYears: 0 }
  };

  function readMain() {
    var ht = $("houseType").value;
    var prices = [num($("price1").value), num($("price2").value), num($("price3").value), num($("price4").value), num($("price5").value)];
    if (ht === "one") prices = [prices[0]];
    else if (ht === "two") prices = [prices[0], prices[1]];
    return {
      houseType: ht,
      prices: prices,
      ageRate: parseInt($("age").value, 10),
      holdRate: parseInt($("hold").value, 10),
      propTaxActual: num($("propActual").value),
      prevTotal: num($("prevTotal").value)
    };
  }

  function applyPreset(p) {
    $("houseType").value = p.houseType;
    for (var i = 1; i <= 5; i++) $("price" + i).value = fmt(p.prices[i - 1] || 0);
    $("age").value = String(p.ageRate);
    $("hold").value = String(p.holdRate);
    $("propActual").value = fmt(p.propTaxActual || 0);
    $("prevTotal").value = fmt(p.prevTotal || 0);
    syncRows();
    renderMain();
  }

  function syncRows() {
    var ht = $("houseType").value;
    var visible = ht === "one" ? 1 : (ht === "two" ? 2 : 5);
    for (var i = 1; i <= 5; i++) {
      var row = $("houseRow" + i);
      if (row) row.hidden = i > visible;
    }
    var dis = ht !== "one";
    $("age").disabled = dis;
    $("hold").disabled = dis;
    var noteEl = $("ageHoldNote");
    if (noteEl) noteEl.textContent = dis ? "고령자·장기보유 세액공제는 1세대 1주택자만 받을 수 있습니다." : "과세기준일(6월 1일) 현재 만 나이와 보유기간으로 고릅니다.";
  }

  function renderMain() {
    var r = compute(readMain());
    var isOne = $("houseType").value === "one";

    $("resBig").textContent = won(r.totalTax);
    if (!r.taxable) {
      $("resCap").textContent = "종합부동산세 과세대상 아님 (납부할 세액 0원)";
      $("resSub").textContent = "공시가격 합계 " + mkg(r.totalPrice) + " ≤ 기본공제 " + mkg(r.deduction) + " — 종부세·농어촌특별세가 부과되지 않습니다.";
    } else {
      $("resCap").textContent = "2026년 귀속 종합부동산세 + 농어촌특별세";
      $("resSub").textContent = "종합부동산세 " + won(r.tax) + " + 농어촌특별세 " + won(r.farmTax) +
        " · 2026. 12. 1.~12. 15. 납부 (과세기준일 2026. 6. 1.)";
    }
    $("miniBase").textContent = won(r.base);
    $("miniType").textContent = (r.bracketLabel || "—") + (r.rate ? " · " + pct(r.rate) : "");
    $("miniProp").textContent = won(r.propCredit);
    $("miniCredit").textContent = r.creditRate ? (r.creditRate + "% · " + won(r.creditAmount)) : "0원";

    var msgs = [];
    if (!r.taxable) {
      msgs.push("공시가격 합계 " + mkg(r.totalPrice) + "원이 " + (isOne ? "1세대 1주택 기본공제 12억원" : "기본공제 9억원") + " 이하라 종합부동산세 과세대상이 아닙니다(종합부동산세법 제8조 제1항). 다만 재산세는 별도로 부과됩니다.");
    } else {
      if (isOne) msgs.push("1세대 1주택자: 기본공제 12억원 · 고령자·장기보유 세액공제(합산 80% 한도) · 재산세 공정시장가액비율 45%(공시 6억 초과)를 적용했습니다.");
      if ($("houseType").value === "three") msgs.push("3주택 이상 보유: 과세표준 12억원 초과 구간부터 2.0%·3.0%·4.0%·5.0%의 중과 세율표(제9조 제1항 제2호)를 적용했습니다.");
      if (r.creditCapped) msgs.push("고령자 공제율 + 장기보유 공제율 합계가 80%를 넘어 80% 한도로 계산했습니다(제9조 제5항).");
      if (isOne && r.creditRate === 0) msgs.push("만 60세 미만이고 보유 5년 미만이면 고령자·장기보유 세액공제는 0원입니다.");
      if (r.capApplied) msgs.push("세부담 상한 적용: 올해 (재산세 " + won(r.propUsed) + " + 종부세 " + won(r.beforeCap) + ")이 직전 연도 총세액의 150%(" + won(r.capAmount) + ")를 " + won(r.capExcess) + " 초과해 그만큼을 줄였습니다(법 제10조).");
      if (r.instAvail > 0) msgs.push("분납: 종부세가 250만원을 넘어 " + won(r.instAvail) + "원을 납부기한(12.15.) 후 6개월 이내(2027. 6. 15.까지)에 나눠 낼 수 있습니다. 납부기한 내 " + won(r.instFirst) + "원. 농어촌특별세도 같은 비율로 분납할 수 있습니다.");
      if (r.estimatedProp) msgs.push("재산세는 공시가격과 2026년 공정시장가액비율(" + r.psvProp + "%)·표준세율로 추정한 본세 " + won(r.propEst) + "로 계산했습니다. 실제 고지서의 재산세(본세)를 넣으면 더 정확합니다.");
      else msgs.push("입력한 재산세(본세) " + won(r.propUsed) + "를 기준으로 재산세 중복분 공제를 계산했습니다. 도시지역분·지방교육세는 입력에서 제외합니다.");
      msgs.push("참고: 같은 해 주택 재산세(본세 " + won(r.propUsed) + " + 도시지역분 " + won(r.urban) + " + 지방교육세 " + won(r.edu) + ")는 약 " + won(r.propTotalDisplay) + "입니다(도시지역·조례·과세표준상한에 따라 달라짐).");
    }
    var msgEl = $("resMsg");
    msgEl.textContent = msgs.join(" ");
    msgEl.className = "warn" + (!r.taxable ? " elig-ok" : "");

    // 구성비 막대
    var cb = $("chartBox");
    if (r.totalTax <= 0) {
      cb.innerHTML = "<p style='margin:0;font-size:13.5px;color:#374151'>납부할 세금이 0원입니다. " + (r.taxable ? "세부담 상한 등으로 종부세가 0원이 되었습니다." : "종부세 과세대상이 아닙니다.") + "</p>";
    } else {
      var w = Math.max(0, Math.min(100, r.tax / r.totalTax * 100));
      cb.innerHTML =
        "<div style='font-size:13px;font-weight:700;color:#374151;margin-bottom:6px'>세금 구성비 — 합계 " + won(r.totalTax) + "</div>" +
        "<div style='display:flex;height:22px;border-radius:7px;overflow:hidden;background:#e5e7eb'>" +
        "<div style='width:" + w.toFixed(2) + "%;background:#2563eb'></div>" +
        "<div style='width:" + (100 - w).toFixed(2) + "%;background:#f59e0b'></div></div>" +
        "<div class='lg'><span class='lg-item'><i style='background:#2563eb'></i>종합부동산세 " + won(r.tax) + " (" + w.toFixed(1) + "%)</span>" +
        "<span class='lg-item'><i style='background:#f59e0b'></i>농어촌특별세 " + won(r.farmTax) + " (" + (100 - w).toFixed(1) + "%)</span></div>";
    }

    // 상세 내역
    var rows = [];
    function row(k, v, cls) { rows.push("<tr" + (cls ? " class='" + cls + "'" : "") + "><th>" + k + "</th><td class='num'>" + v + "</td></tr>"); }
    row("① 공시가격 합계", won(r.totalPrice));
    row("② 기본공제 (" + (isOne ? "1세대 1주택 12억원" : "9억원") + ")", "− " + won(r.deduction));
    row("③ 공제 후 금액 (①−②)", won(Math.max(0, r.totalPrice - r.deduction)));
    row("④ 공정시장가액비율", "60%");
    row("⑤ 과세표준 (③×60%)", won(r.base));
    row("⑥ 적용 세율 구간", r.rate ? r.bracketLabel + " · " + pct(r.rate) : "—");
    row("⑦ 산출세액 (과세표준×세율−누진공제)", won(r.computed));
    row("⑧ 재산세 중복분 공제", "− " + won(r.propCredit) + (r.estimatedProp ? " (재산세 추정 " + won(r.propUsed) + " 기준)" : " (입력 재산세 " + won(r.propUsed) + " 기준)"));
    row("⑨ 재산세 공제 후 세액 (⑦−⑧)", won(r.afterProp));
    row("⑩ 1세대 1주택 세액공제 (고령 " + r.ageRate + "% + 장기보유 " + r.holdRate + "% → " + r.creditRate + "%)", "− " + won(r.creditAmount));
    row("⑪ 세부담 상한 전 종부세 (⑨−⑩)", won(r.beforeCap));
    row("⑫ 세부담 상한 초과액 (전년 총세액×150% = " + won(r.capAmount) + ")", "− " + won(r.capExcess));
    row("⑬ 종합부동산세 결정세액 (⑪−⑫)", won(r.tax), "total-row");
    row("⑭ 농어촌특별세 (⑬×20%)", won(r.farmTax));
    row("⑮ 납부할 세액 합계 (⑬+⑭)", won(r.totalTax), "total-row");
    if (r.instAvail > 0) {
      row("분납 가능액 (납부기한 후 6개월 이내)", won(r.instAvail));
      row("납부기한 내 납부액 (2026. 12. 15.까지)", won(r.instFirst));
    }
    $("detailBody").innerHTML = rows.join("");
    window.__CET_LAST = r;
  }

  function renderScenario() {
    var inp = {
      price: num($("scPrice").value),
      ageRate: parseInt($("scAge").value, 10),
      holdRate: parseInt($("scHold").value, 10)
    };
    var s = scenario(inp);
    $("scA_total").textContent = won(s.a.totalTax);
    $("scA_sub").textContent = "과세표준 " + won(s.a.base) + " · 종부세 " + won(s.a.tax) + " + 농특세 " + won(s.a.farmTax);
    $("scB_total").textContent = won(s.b.totalTax);
    $("scB_sub").textContent = "1인당 공시 " + mkg(s.b.eachHalf) + " · 과세표준 " + won(s.b.base) + " × 2명 · 세액공제 없음";
    $("scC_total").textContent = won(s.c.totalTax);
    $("scC_sub").textContent = "공동명의 1주택 특례 신청 시 1세대 1주택으로 계산 → 단독명의와 동일 (2026년, 제10조의2)";
    var w = $("scWinner");
    if (s.winner === "TIE") w.textContent = "두 방식의 세금이 같습니다.";
    else if (s.winner === "A") w.textContent = "단독명의(1세대 1주택)가 " + won(s.diff) + " 유리합니다.";
    else w.textContent = "부부 공동명의(각자 과세)가 " + won(s.diff) + " 유리합니다.";
    w.className = "warn " + (s.winner === "TIE" ? "" : "elig-ok");
    window.__CET_SC_LAST = s;
  }

  function renderPreview() {
    var typ = $("y27Type").value;
    var inp = {
      type: typ,
      houses: $("y27Houses").value,
      price: num($("y27Price").value),
      resPrice: num($("y27ResPrice").value),
      ageRate: parseInt($("y27Age").value, 10),
      resYears: parseInt($("y27ResYears").value, 10),
      holdYears: parseInt($("y27HoldYears").value, 10)
    };
    var r = compute27(inp);
    $("y27Big").textContent = won(r.totalTax);
    $("y27Cap").textContent = "2027년 귀속 종합부동산세 + 농어촌특별세 (개정법 미리보기 · 공정시장가액비율 70% 가정)";
    $("y27Sub").textContent = r.taxable
      ? "종부세 " + won(r.tax) + " + 농특세 " + won(r.farmTax) + " · 2026년 현행 " + won(r.total2026) + " → " + (r.totalTax > r.total2026 ? "+" : "−") + won(Math.abs(r.totalTax - r.total2026))
      : "공시가격 합계가 납세의무 기준(" + mkg(r.threshold) + ") 이하로 2027년에는 종부세 과세대상이 아닙니다. (2026년 현행 " + won(r.total2026) + ")";
    var rows = [];
    function row(k, v, cls) { rows.push("<tr" + (cls ? " class='" + cls + "'" : "") + "><th>" + k + "</th><td class='num'>" + v + "</td></tr>"); }
    row("납세의무 기준 (제7조① 개정)", mkg(r.threshold) + " 초과 (" + (r.taxable ? "과세대상" : "과세대상 아님") + ")");
    row("기본공제 (제8조① 개정)", won(r.deduction));
    row("과세표준 (×70% 가정)", won(r.base));
    row("산출세액 (2027년 세율표)", won(r.computed));
    row("재산세 중복분 공제 (가정)", "− " + won(r.propCredit));
    row("1세대 1주택 세액공제 (" + r.creditRate + "% · 800만원 한도)", "− " + won(r.creditAmount));
    row("종합부동산세", won(r.tax), "total-row");
    row("농어촌특별세 (20%)", won(r.farmTax));
    row("2027년 합계", won(r.totalTax), "total-row");
    row("2026년 현행 합계 (같은 조건)", won(r.total2026) + " (과세표준 " + mkg(r.base2026) + " · 산출 " + mkg(r.computed2026) + ")");
    $("y27Detail").innerHTML = rows.join("");
    window.__CET_Y27_LAST = r;
  }

  function downloadCsv() {
    var r = window.__CET_LAST || compute(readMain());
    var lines = ["항목,값"];
    lines.push("계산기,2026 종합부동산세(종부세) 계산기");
    lines.push("기준일,2026-12-23");
    lines.push("과세기준일,2026-06-01");
    lines.push("납부기한,2026-12-01~2026-12-15");
    lines.push("주택 유형," + ({ one: "1세대 1주택", two: "2주택 이하 일반", three: "3주택 이상" })[$("houseType").value]);
    lines.push("공시가격 합계," + r.totalPrice);
    lines.push("기본공제," + r.deduction);
    lines.push("과세표준," + r.base);
    lines.push("적용세율," + (Math.round(r.rate * 10000) / 100) + "%");
    lines.push("산출세액," + r.computed);
    lines.push("재산세 공제," + r.propCredit);
    lines.push("세액공제율(%)," + r.creditRate);
    lines.push("세액공제," + r.creditAmount);
    lines.push("세부담상한초과액," + r.capExcess);
    lines.push("종합부동산세," + r.tax);
    lines.push("농어촌특별세," + r.farmTax);
    lines.push("합계," + r.totalTax);
    lines.push("분납가능액," + r.instAvail);
    lines.push("참고 재산세 추정(본세)," + r.propUsed);
    var csv = "\uFEFF" + lines.join("\r\n") + "\r\n";
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "2026-jongbuse-tax-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function moneyFormatOnInput(el) {
    el.addEventListener("input", function () {
      var raw = num(el.value);
      el.value = raw ? fmt(raw) : "0";
      if (el.id.indexOf("price") === 0 || el.id === "propActual" || el.id === "prevTotal") renderMain();
      else if (el.id === "scPrice") renderScenario();
      else if (el.id === "y27Price" || el.id === "y27ResPrice") renderPreview();
    });
  }

  function init() {
    if (!$("houseType")) return;
    ["price1", "price2", "price3", "price4", "price5", "propActual", "prevTotal", "scPrice", "y27Price", "y27ResPrice"].forEach(function (id) {
      if ($(id)) moneyFormatOnInput($(id));
    });
    $("houseType").addEventListener("change", function () { syncRows(); renderMain(); });
    ["age", "hold"].forEach(function (id) { $(id).addEventListener("change", renderMain); });
    document.querySelectorAll("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () { applyPreset(PRESETS[b.getAttribute("data-preset")]); });
    });
    if ($("resetBtn")) $("resetBtn").addEventListener("click", function () { applyPreset(PRESETS.p1); });
    if ($("printBtn")) $("printBtn").addEventListener("click", function () { window.print(); });
    if ($("csvBtn")) $("csvBtn").addEventListener("click", downloadCsv);

    // 시나리오
    ["scAge", "scHold"].forEach(function (id) { if ($(id)) $(id).addEventListener("change", renderScenario); });
    document.querySelectorAll("[data-spreset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = SC_PRESETS[b.getAttribute("data-spreset")];
        $("scPrice").value = fmt(p.price); $("scAge").value = String(p.ageRate); $("scHold").value = String(p.holdRate);
        renderScenario();
      });
    });
    // 2027 미리보기
    ["y27Type", "y27Houses", "y27Age", "y27ResYears", "y27HoldYears"].forEach(function (id) {
      if ($(id)) $(id).addEventListener("change", function () { syncPreview(); renderPreview(); });
    });
    document.querySelectorAll("[data-ypreset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = Y_PRESETS[b.getAttribute("data-ypreset")];
        $("y27Type").value = p.type; $("y27Houses").value = p.houses;
        $("y27Price").value = fmt(p.price); $("y27ResPrice").value = fmt(p.resPrice);
        $("y27Age").value = String(p.ageRate); $("y27ResYears").value = String(p.resYears); $("y27HoldYears").value = String(p.holdYears);
        syncPreview(); renderPreview();
      });
    });

    applyPreset(PRESETS.p1);
    renderScenario();
    syncPreview(); renderPreview();
  }

  function syncPreview() {
    var typ = $("y27Type").value;
    var isOne = typ !== "other";
    $("y27Houses").disabled = isOne;
    $("y27ResPrice").disabled = isOne;
    $("y27Age").disabled = !isOne && false; // 연령 공제는 1세대 1주택만
    $("y27Age").disabled = !isOne;
    $("y27ResYears").disabled = !isOne;
    $("y27HoldYears").disabled = false; // 2026 비교(보유기간)에도 사용
    var rp = $("y27ResRow"); if (rp) rp.style.opacity = isOne ? ".5" : "1";
    var hr = $("y27HouseRow"); if (hr) hr.style.opacity = isOne ? ".5" : "1";
  }

  window.CET = {
    compute: compute, scenario: scenario, compute27: compute27,
    standardPropTax: standardPropTax, specialPropTax: specialPropTax,
    bracketTax: bracketTax, propPsvRate: propPsvRate,
    PRESETS: PRESETS, SC_PRESETS: SC_PRESETS, Y_PRESETS: Y_PRESETS
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
