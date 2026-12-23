/* 2026 주택 재산세 계산기 — core + UI (웹도구 37호)
 * 근거: 지방세법 [시행 2026.7.1.] [법률 제21308호, 2025.12.31. 일부개정]
 *        제110조(과세표준) · 제111조(세율) · 제111조의2(1세대 1주택 특례세율) · 제112조(도시지역분)
 *        제114조(과세기준일 6.1.) · 제115조(납기) · 제117조(물납) · 제118조(분할납부)
 *        제118조의2(납부유예) · 제122조(세 부담의 상한) · 제151조(지방교육세 20%)
 *       지방세법 시행령 [시행 2026.12.3.] [대통령령 제36878호]
 *        제109조①(공정시장가액비율) · 제109조의2(과세표준상한 5%) · 제110조의2(1세대 1주택 범위)
 *        제116조(분할납부) · 제118조(세부담상한 계산방법)
 *       지방세법 시행규칙 [별지 제59호의3서식] 주택 재산세 납세고지서 (개정 2025.12.31.)
 *       법률 제19230호 부칙 제15조(기존 주택 세부담상한 2028.12.31.까지 경과 적용)
 */
(function () {
  "use strict";

  var EOK = 100000000;
  var URBAN_RATE_NUM = 14;   // 0.14% = 14/10000
  var EDU_RATE_PCT = 20;     // 재산세액(도시지역분 제외)의 20%
  var SMALL_LIMIT = 200000;  // 제115조①3호 단서 20만원 이하
  var SPECIAL_PRICE_LIMIT = 9 * EOK;

  // [과세표준 상한(포함, null=끝), 구간 시작 금액, 기본세액, 초과분 1만분율]
  var GENERAL = [
    [60000000, 0, 0, 10],
    [150000000, 60000000, 60000, 15],
    [300000000, 150000000, 195000, 25],
    [null, 300000000, 570000, 40]
  ];
  var SPECIAL = [
    [60000000, 0, 0, 5],
    [150000000, 60000000, 30000, 10],
    [300000000, 150000000, 120000, 20],
    [null, 300000000, 420000, 35]
  ];
  var GENERAL_LABELS = [
    "6천만원 이하 · 0.1%",
    "6천만원 초과 ~ 1억5천만원 이하 · 6만원 + 초과분 0.15%",
    "1억5천만원 초과 ~ 3억원 이하 · 19만5,000원 + 초과분 0.25%",
    "3억원 초과 · 57만원 + 초과분 0.4%"
  ];
  var SPECIAL_LABELS = [
    "6천만원 이하 · 0.05%",
    "6천만원 초과 ~ 1억5천만원 이하 · 3만원 + 초과분 0.1%",
    "1억5천만원 초과 ~ 3억원 이하 · 12만원 + 초과분 0.2%",
    "3억원 초과 · 42만원 + 초과분 0.35%"
  ];
  var RATE_PCT = [0.05, 0.1, 0.2, 0.35];
  var GEN_RATE_PCT = [0.1, 0.15, 0.25, 0.4];

  var PRESETS = {
    p1: { oneHouse: true, publicPrice: 600000000, urbanArea: true, prevTax: 0 },
    p2: { oneHouse: true, publicPrice: 300000000, urbanArea: true, prevTax: 0 },
    p3: { oneHouse: false, publicPrice: 1000000000, urbanArea: true, prevTax: 0 },
    p4: { oneHouse: true, publicPrice: 900000000, urbanArea: true, prevTax: 0 },
    p5: { oneHouse: true, publicPrice: 901000000, urbanArea: true, prevTax: 0 },
    p6: { oneHouse: true, publicPrice: 150000000, urbanArea: false, prevTax: 0 },
    p7: { oneHouse: true, publicPrice: 600000000, urbanArea: true, prevTax: 300000 },
    p8: { oneHouse: true, publicPrice: 1200000000, urbanArea: true, prevTax: 0 },
    p9: { oneHouse: false, publicPrice: 400000000, urbanArea: false, prevTax: 0 }
  };

  function truthy(v) {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    var s = String(v === null || v === undefined ? "" : v).trim().toLowerCase();
    return s === "1" || s === "true" || s === "yes" || s === "y" || s === "on" || s === "one" || s === "네" || s === "예";
  }
  function parseMoney(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return Math.floor(v);
    var d = String(v).replace(/[^0-9]/g, "");
    return d ? parseInt(d, 10) : 0;
  }
  function fmvPctFor(one, price) {
    if (one) {
      if (price <= 3 * EOK) return 43;
      if (price <= 6 * EOK) return 44;
      return 45;
    }
    return 60;
  }
  function findBracket(taxable, table) {
    for (var i = 0; i < table.length; i++) {
      if (table[i][0] === null || taxable <= table[i][0]) return i;
    }
    return table.length - 1;
  }
  function icalc(a, b) {
    // a * b / 10000 with integer truncation (a>=0)
    return Math.floor(a * b / 10000);
  }
  function pcalc(a, b) {
    // a * b / 100 with integer truncation (a>=0)
    return Math.floor(a * b / 100);
  }
  function capRatioPct(price) {
    if (price <= 3 * EOK) return 105;
    if (price <= 6 * EOK) return 110;
    return 130;
  }

  function compute(inp) {
    inp = inp || {};
    var one = truthy(inp.oneHouse);
    var price = parseMoney(inp.publicPrice);
    var urbanOn = truthy(inp.urbanArea);
    var prevTax = parseMoney(inp.prevTax);

    var out = {
      valid: price > 0,
      oneHouse: one,
      publicPrice: price,
      urbanArea: urbanOn,
      prevTax: prevTax,
      fmvPct: 0,
      fmvGroup: one ? "special" : "general",
      taxable: 0,
      specialEligible: false,
      rateKind: "일반",
      bracketIndex: -1,
      bracketLabel: "",
      highlight: "",
      fmvHighlight: "",
      ratePct: 0,
      calcTax: 0,
      capPct: 0,
      capAmount: 0,
      capApplied: false,
      capReduction: 0,
      tax: 0,
      urbanTax: 0,
      eduTax: 0,
      total: 0,
      smallBase: 0,
      lumpSum: false,
      july: 0,
      sep: 0
    };
    if (price <= 0) return out;

    var fmvPct = fmvPctFor(one, price);
    var taxable = Math.floor(price * fmvPct / 100);
    var specialEligible = !!(one && price <= SPECIAL_PRICE_LIMIT);
    var table = specialEligible ? SPECIAL : GENERAL;
    var labels = specialEligible ? SPECIAL_LABELS : GENERAL_LABELS;
    var prefix = specialEligible ? "sp" : "gen";
    var idx = findBracket(taxable, table);
    var calcTax = table[idx][2] + icalc(taxable - table[idx][1], table[idx][3]);
    var ratePct = (specialEligible ? RATE_PCT : GEN_RATE_PCT)[idx];

    var capPct = capRatioPct(price);
    var capAmount = 0;
    var capApplied = false;
    if (prevTax > 0) {
      capAmount = pcalc(prevTax, capPct);
      capApplied = calcTax > capAmount;
    }
    var tax = capApplied ? capAmount : calcTax;
    var reduction = capApplied ? calcTax - tax : 0;

    var urbanTax = urbanOn ? icalc(taxable, URBAN_RATE_NUM) : 0;
    var eduTax = pcalc(tax, EDU_RATE_PCT);
    var total = tax + urbanTax + eduTax;
    var smallBase = tax + urbanTax;
    var lump = smallBase <= SMALL_LIMIT;
    var july, sep;
    if (lump) { july = total; sep = 0; }
    else { july = Math.floor(total / 2); sep = total - july; }

    var fmvHl = one ? (fmvPct === 43 ? "sp43" : fmvPct === 44 ? "sp44" : "sp45") : "gen60";

    out.fmvPct = fmvPct;
    out.taxable = taxable;
    out.specialEligible = specialEligible;
    out.rateKind = specialEligible ? "특례" : "일반";
    out.bracketIndex = idx;
    out.bracketLabel = labels[idx];
    out.highlight = prefix + idx;
    out.fmvHighlight = fmvHl;
    out.ratePct = ratePct;
    out.calcTax = calcTax;
    out.capPct = capPct;
    out.capAmount = capAmount;
    out.capApplied = capApplied;
    out.capReduction = reduction;
    out.tax = tax;
    out.urbanTax = urbanTax;
    out.eduTax = eduTax;
    out.total = total;
    out.smallBase = smallBase;
    out.lumpSum = lump;
    out.july = july;
    out.sep = sep;
    return out;
  }

  function compare(inp) {
    inp = inp || {};
    var price = parseMoney(inp.publicPrice);
    var urbanOn = truthy(inp.urbanArea);
    var g = compute({ oneHouse: false, publicPrice: price, urbanArea: urbanOn, prevTax: 0 });
    var s = compute({ oneHouse: true, publicPrice: price, urbanArea: urbanOn, prevTax: 0 });
    return {
      valid: price > 0,
      general: {
        fmvPct: g.fmvPct, taxable: g.taxable, rateKind: "일반", highlight: g.highlight,
        calcTax: g.calcTax, tax: g.tax, urbanTax: g.urbanTax, eduTax: g.eduTax, total: g.total,
        bracketLabel: g.bracketLabel
      },
      special: {
        fmvPct: s.fmvPct, taxable: s.taxable, rateKind: s.rateKind, highlight: s.highlight,
        specialEligible: s.specialEligible, calcTax: s.calcTax, tax: s.tax, urbanTax: s.urbanTax,
        eduTax: s.eduTax, total: s.total, bracketLabel: s.bracketLabel
      },
      diffTax: g.tax - s.tax,
      diffTotal: g.total - s.total
    };
  }

  // ── UI ────────────────────────────────────────────────────────────
  function fmt(n) { return (n || 0).toLocaleString("ko-KR"); }
  function won(n) { return fmt(n) + "원"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  var el = {};
  function $(id) { return document.getElementById(id); }

  function currentInput() {
    return {
      oneHouse: el.oneHouse.value === "yes",
      publicPrice: parseMoney(el.publicPrice.value),
      urbanArea: el.urbanArea.value === "yes",
      prevTax: parseMoney(el.prevTax.value)
    };
  }

  function highlightRows(selector, hl) {
    var rows = document.querySelectorAll(selector);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute("data-hl") === hl) rows[i].classList.add("on");
      else rows[i].classList.remove("on");
    }
  }

  function fmvLabel(one, price) {
    if (!one) return "일반 60%";
    if (price <= 3 * EOK) return "1세대 1주택 43% (공시가격 3억원 이하)";
    if (price <= 6 * EOK) return "1세대 1주택 44% (3억원 초과 6억원 이하)";
    return "1세대 1주택 45% (6억원 초과)";
  }
  function ownerLabel(c) {
    if (!c.oneHouse) return "그 외 (다주택·법인 등)";
    if (c.specialEligible) return "1세대 1주택 · 공시가격 9억원 이하 (특례세율)";
    return "1세대 1주택 · 공시가격 9억원 초과 (일반세율 + 공정시장가액 45%)";
  }

  function render() {
    var inp = currentInput();
    var c = compute(inp);

    if (!c.valid) {
      el.resCap.textContent = "연간 주택 재산세 합계 (재산세 본세 + 도시지역분 + 지방교육세)";
      el.resBig.textContent = "—";
      el.resSub.textContent = "주택 공시가격을 입력하세요.";
      el.miniTaxable.textContent = "—"; el.miniFmv.textContent = "—";
      el.miniRate.textContent = "—"; el.miniSchedule.textContent = "—";
      el.partA_total.textContent = "—"; el.partB_total.textContent = "—"; el.partC_total.textContent = "—";
      el.partA_sub.textContent = ""; el.partB_sub.textContent = ""; el.partC_sub.textContent = "";
      el.schJuly.textContent = "—"; el.schSep.textContent = "—"; el.schTotal.textContent = "—";
      el.schSepNote.textContent = ""; el.schJulyNote.textContent = "";
      el.msg.innerHTML = "주택 공시가격(주택공시가격)을 입력하면 과세표준·세율·도시지역분·지방교육세와 7월·9월 고지 예상액을 계산합니다.";
      el.detailBody.innerHTML = "";
      highlightRows("#rateTables tr[data-hl]", "");
      highlightRows("#fmvTable tr[data-hl]", "");
      renderCompare(c);
      return;
    }

    el.resCap.textContent = "연간 주택 재산세 합계 (재산세 본세 + 도시지역분 + 지방교육세)";
    el.resBig.textContent = won(c.total);
    el.resSub.innerHTML = "재산세 본세 <strong>" + won(c.tax) + "</strong>" +
      (c.capApplied ? " (세부담상한 경감 " + won(c.capReduction) + " 반영)" : "") +
      " + 도시지역분 " + won(c.urbanTax) + " + 지방교육세 " + won(c.eduTax) +
      " · 7월 " + won(c.july) + " / 9월 " + won(c.sep);

    el.miniTaxable.textContent = won(c.taxable) + " (공시가격 × " + c.fmvPct + "%)";
    el.miniFmv.textContent = c.fmvPct + "%";
    el.miniRate.textContent = c.rateKind + " · " + c.ratePct + "%";
    el.miniSchedule.textContent = c.lumpSum ? "7월 일괄" : "7월·9월 50%씩";

    el.partA_total.textContent = won(c.tax);
    el.partA_sub.textContent = (c.rateKind === "특례" ? "특례세율 " : "일반세율 ") + c.ratePct + "% · 산출 " + won(c.calcTax) +
      (c.capApplied ? " → 상한 적용" : "");
    el.partB_total.textContent = won(c.urbanTax);
    el.partB_sub.textContent = c.urbanArea ? "과세표준 × 0.14%" : "도시지역분 미부과";
    el.partC_total.textContent = won(c.eduTax);
    el.partC_sub.textContent = "재산세 본세 × 20%";

    el.schJuly.textContent = won(c.july);
    el.schSep.textContent = c.lumpSum ? "없음 (7월 일괄)" : won(c.sep);
    el.schTotal.textContent = won(c.total);
    el.schJulyNote.textContent = "납기 7.16 ~ 7.31" + (c.lumpSum ? " · 20만원 이하 일괄(조례)" : " · 1/2");
    el.schSepNote.textContent = c.lumpSum ? "7월 일괄 시 9월 고지 없음" : "납기 9.16 ~ 9.30 · 1/2";

    // 메시지
    var msgs = [];
    if (!c.oneHouse) {
      msgs.push("그 외 주택(다주택·법인 등): 공정시장가액비율 <strong>60%</strong> + 일반세율(0.1~0.4%)을 적용했습니다.");
    } else if (c.specialEligible) {
      msgs.push("1세대 1주택(공시가격 9억원 이하): 공정시장가액비율 <strong>" + c.fmvPct + "%</strong>와 특례세율(0.05~0.35%)을 적용했습니다. 특례는 2026년 12월 28일까지 성립한 납세의무에 한해 유효합니다.");
    } else {
      msgs.push("1세대 1주택이지만 공시가격이 <strong>9억원을 초과</strong>해 세율은 일반세율(0.1~0.4%)을 적용합니다. 공정시장가액비율만 1세대 1주택 특례(45%)가 적용됩니다.");
    }
    if (c.prevTax > 0) {
      if (c.capApplied) {
        msgs.push("산출세액 " + won(c.calcTax) + "이 세부담상한 상한액 <strong>" + won(c.capAmount) + "</strong>(전년도 " + won(c.prevTax) + " × " + c.capPct + "%)을 넘어 상한액으로 경감했습니다(경감 " + won(c.capReduction) + ").");
      } else {
        msgs.push("세부담상한 상한액 " + won(c.capAmount) + "(전년도 " + won(c.prevTax) + " × " + c.capPct + "%) 이하이므로 상한이 작동하지 않았습니다.");
      }
      msgs.push("세부담상한(공시가격 3억원 이하 105% / 3~6억원 110% / 6억원 초과 130%)은 2024년 1월 1일 전에 재산세가 과세된 개인 소유 주택에 2028년 12월 31일까지 경과 적용됩니다(법률 제19230호 부칙 제15조). 법인 소유 주택은 150%가 적용됩니다.");
    } else {
      msgs.push("전년도 재산세(본세)를 입력하면 세부담상한(105% / 110% / 130%)과 비교해 경감 여부를 계산합니다.");
    }
    if (c.urbanArea) {
      msgs.push("도시지역분(과세표준 × 0.14%)을 포함했습니다. 지자체 조례로 0.23% 이내에서 달리 정할 수 있고, 도시지역 밖이면 부과되지 않습니다.");
    } else {
      msgs.push("도시지역분은 부과하지 않았습니다(도시지역 외·비과세 지역 등).");
    }
    if (c.lumpSum) {
      msgs.push("재산세액(본세+도시지역분) " + won(c.smallBase) + "이 <strong>20만원 이하</strong>라 지방세법 제115조 제1항 제3호 단서에 따라 조례로 정하는 바에 따라 <strong>7월 일괄 고지</strong> 대상입니다. 서울시는 조례로 도시지역분 포함 10만원 이하인 주택을 7월에 전액 부과합니다.");
    } else {
      msgs.push("연간 합계 " + won(c.total) + "을 7월(16~31일)과 9월(16~30일)에 50%씩 나눠 고지하는 것을 가정했습니다(원 단위 차이로 ±1원 다를 수 있음). 지방교육세·지역자원시설세를 뺀 재산세액(본세+도시지역분)이 20만원 이하이면 조례로 7월 일괄 가능합니다.");
    }
    el.msg.innerHTML = msgs.join("<br>");

    // 상세 내역
    var rows = [];
    rows.push(["보유 유형", esc(ownerLabel(c))]);
    rows.push(["주택 공시가격 (시가표준액)", "<strong>" + won(c.publicPrice) + "</strong>"]);
    rows.push(["공정시장가액비율", c.fmvPct + "% · " + esc(fmvLabel(c.oneHouse, c.publicPrice))]);
    rows.push(["과세표준", "<strong>" + won(c.taxable) + "</strong> (공시가격 × " + c.fmvPct + "%)"]);
    rows.push(["적용 세율 구간", c.rateKind + "세율 · " + esc(c.bracketLabel)]);
    rows.push(["산출세액 (재산세 본세)", won(c.calcTax)]);
    if (c.prevTax > 0) {
      rows.push(["세부담상한", "공시가격 구간 상한율 " + c.capPct + "% · 상한액 " + won(c.capAmount) + (c.capApplied ? " (적용 · 경감 " + won(c.capReduction) + ")" : " (미적용)")]);
    } else {
      rows.push(["세부담상한", "전년도 재산세 미입력 (상한 미반영)"]);
    }
    rows.push(["<strong>재산세 본세 (징수)</strong>", "<strong>" + won(c.tax) + "</strong>"]);
    rows.push(["재산세 도시지역분 (과세표준 × 0.14%)", c.urbanArea ? won(c.urbanTax) : "미부과"]);
    rows.push(["지방교육세 (재산세 본세 × 20%)", won(c.eduTax)]);
    rows.push(["<strong>연간 합계</strong>", "<strong>" + won(c.total) + "</strong>"]);
    rows.push(["재산세액 (본세 + 도시지역분)", won(c.smallBase) + (c.lumpSum ? " · 20만원 이하 (7월 일괄 대상)" : " · 20만원 초과")]);
    rows.push(["7월 고지 예상 (7.16 ~ 7.31)", "<strong>" + won(c.july) + "</strong>" + (c.lumpSum ? " (일괄)" : "")]);
    rows.push(["9월 고지 예상 (9.16 ~ 9.30)", c.lumpSum ? "없음 (7월 일괄)" : won(c.sep)]);

    var html = "";
    rows.forEach(function (r) {
      html += '<tr><th>' + r[0] + '</th><td class="num">' + r[1] + '</td></tr>';
    });
    el.detailBody.innerHTML = html;

    highlightRows("#rateTables tr[data-hl]", c.highlight);
    highlightRows("#fmvTable tr[data-hl]", c.fmvHighlight);
    renderCompare(c);
  }

  function renderCompare(c) {
    if (!c.valid) {
      ["cmpGeneral_total", "cmpSpecial_total", "cmpDiff_total"].forEach(function (id) { $(id).textContent = "—"; });
      ["cmpGeneral_sub", "cmpSpecial_sub", "cmpDiff_sub"].forEach(function (id) { $(id).textContent = "공시가격을 입력하세요."; });
      $("cmpMsg").textContent = "";
      return;
    }
    var cmp = compare(currentInput());
    var g = cmp.general, s = cmp.special;
    $("cmpGeneral_total").textContent = won(g.total);
    $("cmpGeneral_sub").innerHTML = "본세 " + won(g.tax) + " + 도시지역분 " + won(g.urbanTax) + " + 지방교육세 " + won(g.eduTax) +
      "<br>과세표준 " + won(g.taxable) + " (공정시장가액 60%) · 일반세율";
    $("cmpSpecial_total").textContent = won(s.total);
    $("cmpSpecial_sub").innerHTML = "본세 " + won(s.tax) + " + 도시지역분 " + won(s.urbanTax) + " + 지방교육세 " + won(s.eduTax) +
      "<br>과세표준 " + won(s.taxable) + " (공정시장가액 " + s.fmvPct + "%) · " +
      (s.specialEligible ? "특례세율" : "일반세율(공시가격 9억원 초과)");
    $("cmpDiff_total").textContent = won(cmp.diffTotal);
    $("cmpDiff_sub").textContent = "재산세 본세 차이 " + won(cmp.diffTax) + " · 연간 합계 차이 " + won(cmp.diffTotal);

    var msg;
    if (cmp.diffTotal >= 0) {
      msg = "같은 공시가격 " + won(c.publicPrice) + "에서 1세대 1주택(공시가격 9억원 이하 특례) 적용 시 연간 <strong>" + won(cmp.diffTotal) + "</strong>(본세 " + won(cmp.diffTax) + ") 적습니다.";
    } else {
      msg = "같은 공시가격 " + won(c.publicPrice) + "에서 1세대 1주택 적용 시 연간 <strong>" + won(-cmp.diffTotal) + "</strong> 더 많습니다(공시가격 9억원 초과로 일반세율 적용).";
    }
    if (c.publicPrice > SPECIAL_PRICE_LIMIT) {
      msg += " 공시가격이 9억원을 초과하면 특례세율은 적용되지 않고 공정시장가액비율 45%만 적용됩니다.";
    }
    if (c.prevTax > 0) msg += " 비교 카드에는 세부담상한을 반영하지 않았습니다.";
    $("cmpMsg").innerHTML = msg;
  }

  function applyPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    el.oneHouse.value = p.oneHouse ? "yes" : "no";
    el.urbanArea.value = p.urbanArea ? "yes" : "no";
    el.publicPrice.value = (p.publicPrice || 0).toLocaleString("ko-KR");
    el.prevTax.value = p.prevTax ? p.prevTax.toLocaleString("ko-KR") : "";
    render();
  }

  function csvText() {
    var c = compute(currentInput());
    var cmp = compare(currentInput());
    var lines = [
      ["항목", "값"],
      ["기준일", "2026-12-24"],
      ["보유 유형", ownerLabel(c)],
      ["주택 공시가격(원)", String(c.publicPrice)],
      ["공정시장가액비율(%)", String(c.fmvPct)],
      ["과세표준(원)", String(c.taxable)],
      ["적용 세율", c.rateKind + " " + c.ratePct + "%"],
      ["산출세액(재산세 본세,원)", String(c.calcTax)],
      ["전년도 재산세 본세(원)", String(c.prevTax)],
      ["세부담상한율(%)", c.prevTax > 0 ? String(c.capPct) : ""],
      ["세부담상한 상한액(원)", c.prevTax > 0 ? String(c.capAmount) : ""],
      ["세부담상한 적용", c.capApplied ? "Y" : "N"],
      ["세부담상한 경감액(원)", String(c.capReduction)],
      ["재산세 본세(원)", String(c.tax)],
      ["재산세 도시지역분(원)", String(c.urbanTax)],
      ["지방교육세(원)", String(c.eduTax)],
      ["연간 합계(원)", String(c.total)],
      ["7월 고지 예상(원)", String(c.july)],
      ["9월 고지 예상(원)", String(c.sep)],
      ["7월 일괄 여부", c.lumpSum ? "Y(20만원 이하, 조례 확인)" : "N"],
      ["일반 대비 절감액_연간(원)", String(cmp.valid ? cmp.diffTotal : 0)],
      ["근거", "지방세법(법률 제21308호, 2026.7.1. 시행) 제110조·제111조·제111조의2·제112조·제115조·제151조, 시행령(대통령령 제36364호, 2026.6.1. 시행) 제109조"],
      ["안내", "참고용 모의 계산 — 실제 고지액은 지자체 조례·감면·과세표준상한·지역자원시설세에 따라 달라질 수 있음"]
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
    a.download = "housing-property-tax-2026-12-24.csv";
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
    el.oneHouse = $("oneHouse");
    el.publicPrice = $("publicPrice");
    el.urbanArea = $("urbanArea");
    el.prevTax = $("prevTax");
    el.resCap = $("resCap");
    el.resBig = $("resBig");
    el.resSub = $("resSub");
    el.miniTaxable = $("miniTaxable");
    el.miniFmv = $("miniFmv");
    el.miniRate = $("miniRate");
    el.miniSchedule = $("miniSchedule");
    el.msg = $("resMsg");
    el.detailBody = $("detailBody");
    el.partA_total = $("partA_total"); el.partB_total = $("partB_total"); el.partC_total = $("partC_total");
    el.partA_sub = $("partA_sub"); el.partB_sub = $("partB_sub"); el.partC_sub = $("partC_sub");
    el.schJuly = $("schJuly"); el.schSep = $("schSep"); el.schTotal = $("schTotal");
    el.schJulyNote = $("schJulyNote"); el.schSepNote = $("schSepNote");

    moneyFormat(el.publicPrice);
    moneyFormat(el.prevTax);
    el.oneHouse.addEventListener("change", render);
    el.urbanArea.addEventListener("change", render);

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

  window.HPT = {
    compute: compute,
    compare: compare,
    PRESETS: PRESETS,
    GENERAL: GENERAL,
    SPECIAL: SPECIAL,
    csvText: function () { return csvText(); }
  };
})();
