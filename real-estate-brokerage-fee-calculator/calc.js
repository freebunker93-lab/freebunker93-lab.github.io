/* 2026 부동산 중개보수(복비) 계산기 — core + UI (웹도구 36호)
 * 근거: 공인중개사법 [시행 2026.8.28.] [법률 제21409호, 2026.2.27. 일부개정] 제32조·제33조
 *       공인중개사법 시행규칙 [시행 2026.8.28.] [국토교통부령 제1611호, 2026.8.11. 일부개정] 제20조·별표 1·별표 2
 *       서울특별시 주택 중개보수 등에 관한 조례 [시행 2022.12.30.] [조례 제8585호] 별표 1
 *       부가가치세법 시행령 [시행 2026.4.1.] [대통령령 제36133호] 제109조①·제111조②
 *       국토교통부 2026.4.1. 법령해석(간이과세자 부가세 별도 수령 기준)
 */
(function () {
  "use strict";

  // [하한, 상한(미만), 상한요율, 한도액(null=없음)]
  var HOUSE_SALE = [
    [0, 50000000, 0.006, 250000],
    [50000000, 200000000, 0.005, 800000],
    [200000000, 900000000, 0.004, null],
    [900000000, 1200000000, 0.005, null],
    [1200000000, 1500000000, 0.006, null],
    [1500000000, null, 0.007, null]
  ];
  var HOUSE_LEASE = [
    [0, 50000000, 0.005, 200000],
    [50000000, 100000000, 0.004, 300000],
    [100000000, 600000000, 0.003, null],
    [600000000, 1200000000, 0.004, null],
    [1200000000, 1500000000, 0.005, null],
    [1500000000, null, 0.006, null]
  ];
  var SALE_LABELS = ["5천만원 미만", "5천만원 이상 2억원 미만", "2억원 이상 9억원 미만",
    "9억원 이상 12억원 미만", "12억원 이상 15억원 미만", "15억원 이상"];
  var LEASE_LABELS = ["5천만원 미만", "5천만원 이상 1억원 미만", "1억원 이상 6억원 미만",
    "6억원 이상 12억원 미만", "12억원 이상 15억원 미만", "15억원 이상"];

  var TYPES = {
    house_sale: { label: "주택 매매·교환 (시행규칙 별표 1)", isLease: false, kind: "house_sale" },
    house_lease: { label: "주택 임대차 등 (시행규칙 별표 1)", isLease: true, kind: "house_lease" },
    officetel_sale: { label: "주거용 오피스텔 매매·교환 (별표 2 · 0.5%)", isLease: false, kind: "officetel_sale" },
    officetel_lease: { label: "주거용 오피스텔 임대차 등 (별표 2 · 0.4%)", isLease: true, kind: "officetel_lease" },
    nonresidential: { label: "상가·토지·비주거용 오피스텔 등 (거래금액의 0.9% 이내 협의)", isLease: false, kind: "nonresidential" }
  };
  var VATS = {
    general: { label: "일반과세자 (부가가치세 10% 별도)", rate: 0.10 },
    simple: { label: "간이과세자 (납부세액 상당 4% — 공급대가 × 부가가치율 40% × 10%)", rate: 0.04 },
    none: { label: "부가가치세 미적용·별도 표기 없음 (0%)", rate: 0.0 }
  };

  var PRESETS = {
    p1: { type: "house_sale", dealAmount: 850000000, vatType: "general" },
    p2: { type: "house_sale", dealAmount: 1250000000, vatType: "general" },
    p3: { type: "house_lease", deposit: 500000000, monthlyRent: 0, vatType: "general" },
    p4: { type: "house_lease", deposit: 100000000, monthlyRent: 1000000, vatType: "general" },
    p5: { type: "house_lease", deposit: 5000000, monthlyRent: 400000, vatType: "general" },
    p6: { type: "officetel_sale", dealAmount: 250000000, vatType: "general" },
    p7: { type: "nonresidential", dealAmount: 500000000, vatType: "general" },
    p8: { type: "house_sale", dealAmount: 850000000, vatType: "simple" },
    p9: { type: "house_sale", dealAmount: 190000000, vatType: "general" }
  };

  function floorWon(x) {
    return Math.floor((x || 0) + 1e-7);
  }
  function parseRate(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var s = String(v).trim().replace(/%/g, "").replace(/,/g, "");
    if (s === "") return null;
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }
  function findBracket(amount, table) {
    for (var i = 0; i < table.length; i++) {
      var lo = table[i][0], hi = table[i][1];
      if (amount >= lo && (hi === null || amount < hi)) return [i, table[i][2], table[i][3]];
    }
    var last = table.length - 1;
    return [last, table[last][2], table[last][3]];
  }
  function round4(x) { return Math.round((x || 0) * 10000) / 10000; }

  function compute(inp) {
    inp = inp || {};
    var t = inp.type || "house_sale";
    if (!TYPES.hasOwnProperty(t)) t = "house_sale";
    var meta = TYPES[t];
    var kind = meta.kind;
    var isLease = meta.isLease;

    var deal = parseInt(inp.dealAmount || 0, 10) || 0;
    var deposit = parseInt(inp.deposit || 0, 10) || 0;
    var rent = parseInt(inp.monthlyRent || 0, 10) || 0;

    var vatType = inp.vatType || "general";
    if (!VATS.hasOwnProperty(vatType)) vatType = "general";
    var vatRate = VATS[vatType].rate;

    var lease100 = 0, lease70 = 0, used70 = false, leaseFactor = 0, amount;
    if (isLease) {
      lease100 = deposit + rent * 100;
      lease70 = deposit + rent * 70;
      if (rent > 0 && lease100 < 50000000) {
        amount = lease70; used70 = true; leaseFactor = 70;
      } else if (rent > 0) {
        amount = lease100; leaseFactor = 100;
      } else {
        amount = deposit; leaseFactor = 0;
      }
    } else {
      amount = deal;
    }

    var out = {
      valid: amount > 0,
      type: t,
      typeLabel: meta.label,
      isLease: isLease,
      vatType: vatType,
      vatLabel: VATS[vatType].label,
      vatRatePct: round4(vatRate * 100),
      dealAmount: deal,
      deposit: deposit,
      monthlyRent: rent,
      lease100: lease100,
      lease70: lease70,
      used70: used70,
      leaseFactor: leaseFactor,
      amount: amount,
      capRate: 0,
      capRatePct: 0,
      capLimit: 0,
      capRaw: 0,
      capFee: 0,
      limitApplied: false,
      bracketIndex: -1,
      bracketLabel: "",
      highlight: "",
      agreedInputPct: null,
      agreedRatePct: 0,
      rateClamped: false,
      feeOne: 0,
      savedVsCap: 0,
      vatOne: 0,
      totalOne: 0,
      bothFee: 0,
      bothVat: 0,
      bothTotal: 0,
      capVatOne: 0,
      capTotalOne: 0,
      capBothTotal: 0
    };
    if (amount <= 0) return out;

    var idx, rate, limit, bracketLabel, highlight, bracketIndex;
    if (kind === "house_sale") {
      var bs = findBracket(amount, HOUSE_SALE);
      idx = bs[0]; rate = bs[1]; limit = bs[2];
      bracketLabel = SALE_LABELS[idx]; highlight = "sale" + idx; bracketIndex = idx;
    } else if (kind === "house_lease") {
      var bl = findBracket(amount, HOUSE_LEASE);
      idx = bl[0]; rate = bl[1]; limit = bl[2];
      bracketLabel = LEASE_LABELS[idx]; highlight = "lease" + idx; bracketIndex = idx;
    } else if (kind === "officetel_sale") {
      rate = 0.005; limit = null; bracketLabel = "주거용 오피스텔 매매·교환 — 상한요율 0.5%";
      highlight = "ot-sale"; bracketIndex = 90;
    } else if (kind === "officetel_lease") {
      rate = 0.004; limit = null; bracketLabel = "주거용 오피스텔 임대차 등 — 상한요율 0.4%";
      highlight = "ot-lease"; bracketIndex = 91;
    } else {
      rate = 0.009; limit = null; bracketLabel = "주택 외 — 거래금액의 0.9% 이내 협의";
      highlight = "nonres"; bracketIndex = 92;
    }

    var limitVal = limit ? parseInt(limit, 10) : 0;
    var capRaw = floorWon(amount * rate);
    var limitApplied = !!(limitVal > 0 && capRaw > limitVal);
    var capFee = limitVal > 0 ? Math.min(capRaw, limitVal) : capRaw;

    var capRatePct = round4(rate * 100);
    var agreedIn = parseRate(inp.agreedRatePct);
    var agreedEcho, agreedPct;
    if (agreedIn === null || agreedIn < 0) {
      agreedPct = capRatePct; agreedEcho = null;
    } else {
      agreedEcho = agreedIn; agreedPct = agreedIn;
    }
    var clamped = agreedPct > capRatePct;
    if (clamped) agreedPct = capRatePct;
    var feeRaw = floorWon(amount * agreedPct / 100);
    var feeOne = limitVal > 0 ? Math.min(feeRaw, limitVal) : feeRaw;
    var saved = capFee - feeOne;

    var vatOne = floorWon(feeOne * vatRate);
    var totalOne = feeOne + vatOne;
    var capVatOne = floorWon(capFee * vatRate);
    var capTotalOne = capFee + capVatOne;

    out.capRate = rate;
    out.capRatePct = capRatePct;
    out.capLimit = limitVal;
    out.capRaw = capRaw;
    out.capFee = capFee;
    out.limitApplied = limitApplied;
    out.bracketIndex = bracketIndex;
    out.bracketLabel = bracketLabel;
    out.highlight = highlight;
    out.agreedInputPct = agreedEcho;
    out.agreedRatePct = round4(agreedPct);
    out.rateClamped = clamped;
    out.feeOne = feeOne;
    out.savedVsCap = saved;
    out.vatOne = vatOne;
    out.totalOne = totalOne;
    out.bothFee = feeOne * 2;
    out.bothVat = vatOne * 2;
    out.bothTotal = totalOne * 2;
    out.capVatOne = capVatOne;
    out.capTotalOne = capTotalOne;
    out.capBothTotal = capTotalOne * 2;
    return out;
  }

  function vatCompare(inp) {
    var res = {};
    ["general", "simple", "none"].forEach(function (key) {
      var x = {};
      for (var k in (inp || {})) { if (Object.prototype.hasOwnProperty.call(inp, k)) x[k] = inp[k]; }
      x.vatType = key;
      var c = compute(x);
      res[key] = {
        vatType: key, vatRatePct: c.vatRatePct, feeOne: c.feeOne, vatOne: c.vatOne,
        totalOne: c.totalOne, bothFee: c.bothFee, bothVat: c.bothVat, bothTotal: c.bothTotal
      };
    });
    return res;
  }

  // ── UI ────────────────────────────────────────────────────────────
  function fmt(n) { return (n || 0).toLocaleString("ko-KR"); }
  function won(n) { return fmt(n) + "원"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function parseMoney(v) {
    var d = String(v || "").replace(/[^0-9]/g, "");
    return d ? parseInt(d, 10) : 0;
  }
  function moneyInput(el, val) {
    el.value = (val || 0).toLocaleString("ko-KR");
  }
  function readMoney(el) { return parseMoney(el.value); }

  var el = {};
  function $(id) { return document.getElementById(id); }

  function currentInput() {
    var t = el.type.value;
    return {
      type: t,
      dealAmount: readMoney(el.dealAmount),
      deposit: readMoney(el.deposit),
      monthlyRent: readMoney(el.rent),
      vatType: el.vat.value,
      agreedRatePct: el.agreed.value.trim() === "" ? null : el.agreed.value.trim()
    };
  }

  function highlightRow(hl) {
    var rows = document.querySelectorAll("#rateTables tr[data-hl]");
    for (var i = 0; i < rows.length; i++) {
      var on = rows[i].getAttribute("data-hl") === hl;
      if (on) rows[i].classList.add("on"); else rows[i].classList.remove("on");
    }
  }

  function render() {
    var inp = currentInput();
    var c = compute(inp);
    var isLease = c.isLease;
    var payA = isLease ? "임대인" : "매도인";
    var payB = isLease ? "임차인" : "매수인";

    if (el.type.value !== "house_lease" && el.type.value !== "officetel_lease") {
      el.saleRow.hidden = false; el.leaseRow.hidden = true; el.leaseRow2.hidden = true;
      el.labelA.textContent = "매도인 부담 (교환은 각 당사자)";
      el.labelB.textContent = "매수인 부담 (교환은 각 당사자)";
      el.labelC.textContent = "쌍방 합계 (각자 같은 보수 가정)";
      el.dealLabel.textContent = c.type === "nonresidential" ? "거래금액" : "매매가격(거래금액)";
    } else {
      el.saleRow.hidden = true; el.leaseRow.hidden = false; el.leaseRow2.hidden = false;
      el.dealLabel.textContent = "거래금액";
      el.labelA.textContent = payA + " 부담";
      el.labelB.textContent = payB + " 부담";
      el.labelC.textContent = "쌍방 합계 (각자 같은 보수 가정)";
    }

    if (!c.valid) {
      el.resCap.textContent = isLease ? "임대인·임차인 일방 부담 중개보수 + 부가세" : "매도인·매수인 일방 부담 중개보수 + 부가세";
      el.resBig.textContent = "—";
      el.resSub.textContent = "거래금액(임대차는 보증금·월세)을 입력하세요.";
      el.miniAmount.textContent = "—"; el.miniRate.textContent = "—";
      el.miniCap.textContent = "—"; el.miniBoth.textContent = "—";
      el.partA_total.textContent = "—"; el.partB_total.textContent = "—"; el.partC_total.textContent = "—";
      el.partA_sub.textContent = ""; el.partB_sub.textContent = ""; el.partC_sub.textContent = "";
      el.msg.innerHTML = "거래금액(임대차는 보증금·월차임)을 입력하면 상한요율과 중개보수를 계산합니다.";
      el.detailBody.innerHTML = "";
      highlightRow("");
      renderVatCompare(c);
      return;
    }

    var capWord = c.type === "nonresidential" ? "상한(0.9% 협의 상한)" : "상한";
    el.resCap.textContent = "일방(" + payA + " 또는 " + payB + ") 부담 중개보수 + 부가세";
    el.resBig.textContent = won(c.totalOne);
    el.resSub.innerHTML = "중개보수 <strong>" + won(c.feeOne) + "</strong> + 부가세 " + won(c.vatOne) +
      " (" + c.vatRatePct + "%) · 쌍방 합계 <strong>" + won(c.bothTotal) + "</strong>" +
      (c.savedVsCap > 0 ? " · 상한 대비 " + won(c.savedVsCap) + " 절감" : "");

    el.miniAmount.textContent = won(c.amount);
    el.miniRate.textContent = c.capRatePct + "%" + (c.capLimit > 0 ? " · 한도 " + fmt(c.capLimit) + "원" : "");
    el.miniCap.textContent = won(c.capFee) + (c.limitApplied ? " (한도액 적용)" : "");
    el.miniBoth.textContent = won(c.bothTotal);

    el.partA_total.textContent = won(c.totalOne);
    el.partB_total.textContent = won(c.totalOne);
    el.partC_total.textContent = won(c.bothTotal);
    el.partA_sub.textContent = "보수 " + won(c.feeOne) + " + 부가세 " + won(c.vatOne);
    el.partB_sub.textContent = "보수 " + won(c.feeOne) + " + 부가세 " + won(c.vatOne);
    el.partC_sub.textContent = "보수 " + won(c.bothFee) + " + 부가세 " + won(c.bothVat);

    // 메시지
    var msgs = [];
    if (isLease) {
      if (c.monthlyRent > 0 && c.used70) {
        msgs.push("월세 거래금액: 보증금 + 월차임×100 = " + won(c.lease100) + "이 5천만원 미만이어서, 보증금 + 월차임×70 = <strong>" + won(c.amount) + "</strong>으로 다시 산정했습니다(시행규칙 제20조⑤1 단서).");
      } else if (c.monthlyRent > 0) {
        msgs.push("월세 거래금액 = 보증금 + 월차임×100 = <strong>" + won(c.amount) + "</strong> (합산액이 5천만원 이상이라 100배 적용).");
      } else {
        msgs.push("전세는 보증금 " + won(c.amount) + "이 거래금액입니다.");
      }
    }
    if (c.limitApplied) {
      msgs.push("상한요율 " + c.capRatePct + "%를 곱한 " + won(c.capRaw) + "이 한도액 " + won(c.capLimit) + "을 넘어 <strong>한도액 " + won(c.capLimit) + "</strong>을 상한으로 계산했습니다.");
    }
    if (c.rateClamped) {
      msgs.push("입력한 협의 요율(" + c.agreedInputPct + "%)이 상한요율 " + c.capRatePct + "%를 넘어 상한요율로 계산했습니다.");
    } else if (c.agreedInputPct !== null) {
      msgs.push("상한 " + won(c.capFee) + " 대비 " + won(c.savedVsCap) + " 낮은 협의 보수입니다(상한의 " + (c.capRatePct ? (c.agreedRatePct / c.capRatePct * 100).toFixed(1) : "0") + "%).");
    }
    if (c.vatType === "general") {
      msgs.push("일반과세자는 중개보수에 부가가치세 10%를 별도로 받을 수 있고 세금계산서를 발급합니다.");
    } else if (c.vatType === "simple") {
      msgs.push("간이과세자는 납부세액 상당액(공급대가 × 부가가치율 40% × 10% ≈ 공급대가의 4%)을 적용했습니다. 직전 연도 공급대가 4,800만원 이상이면 세금계산서 발급의무, 미만·신규면 영수증만 발급합니다.");
    } else {
      msgs.push("부가가치세 별도 약정·표기가 없으면 보수만 청구합니다. '부가세 별도'라고만 약정하고 금액을 정하지 않았다면 대법원 2023다290485 판결상 납부세액 상당액(간이 4% 등)이 기준입니다.");
    }
    msgs.push("법정 한도는 " + payA + "·" + payB + " <strong>각각</strong>에 대한 한도입니다. 쌍방이 각각 부담하면 합계는 2배(" + won(c.bothFee) + ")입니다.");
    el.msg.innerHTML = msgs.join("<br>");

    // 상세 내역
    var rows = [];
    rows.push(["물건 유형", esc(c.typeLabel)]);
    rows.push(["거래금액 산정", isLease
      ? (c.monthlyRent > 0 ? ("보증금 " + won(c.deposit) + " + 월차임 " + won(c.monthlyRent) + " × " + c.leaseFactor + " = <strong>" + won(c.amount) + "</strong>") : ("전세 보증금 <strong>" + won(c.deposit) + "</strong>"))
      : ("거래금액 <strong>" + won(c.amount) + "</strong>")]);
    rows.push(["적용 상한요율", c.capRatePct + "% · " + esc(c.bracketLabel)]);
    rows.push(["한도액", c.capLimit > 0 ? (won(c.capLimit) + (c.limitApplied ? " (적용)" : " (미적용)")) : "없음"]);
    rows.push(["상한 중개보수 (일방)", "<strong>" + won(c.capFee) + "</strong>" + (c.limitApplied ? " (한도액 적용)" : " (거래금액 × " + c.capRatePct + "%)")]);
    rows.push(["적용 협의 요율", c.agreedRatePct + "%" + (c.agreedInputPct === null || c.rateClamped ? " (상한요율)" : " (상한 이내 협의)")]);
    rows.push(["일방 중개보수", "<strong>" + won(c.feeOne) + "</strong>"]);
    rows.push(["상한 대비 절감", won(c.savedVsCap)]);
    rows.push(["부가세 유형", esc(c.vatLabel)]);
    rows.push(["부가세 (일방, " + c.vatRatePct + "%)", won(c.vatOne)]);
    rows.push(["<strong>일방 부담 합계 (" + payA + " 또는 " + payB + ")</strong>", "<strong>" + won(c.totalOne) + "</strong>"]);
    rows.push(["쌍방 중개보수 합계", won(c.bothFee)]);
    rows.push(["쌍방 부가세 합계", won(c.bothVat)]);
    rows.push(["<strong>쌍방 총액 합계</strong>", "<strong>" + won(c.bothTotal) + "</strong>"]);

    var html = "";
    rows.forEach(function (r) {
      html += '<tr><th>' + r[0] + '</th><td class="num">' + r[1] + '</td></tr>';
    });
    el.detailBody.innerHTML = html;

    highlightRow(c.highlight);
    renderVatCompare(c);
  }

  function renderVatCompare(c) {
    if (!c.valid) {
      ["general", "simple", "none"].forEach(function (k) {
        $("vat-" + k + "-total").textContent = "—";
        $("vat-" + k + "-sub").textContent = "거래금액을 입력하세요.";
      });
      $("vatCompareMsg").textContent = "";
      return;
    }
    var fees = c.feeOne;
    var rates = { general: 0.10, simple: 0.04, none: 0.0 };
    ["general", "simple", "none"].forEach(function (k) {
      var v = floorWon(fees * rates[k]);
      $("vat-" + k + "-total").textContent = won(fees + v);
      $("vat-" + k + "-sub").innerHTML = "보수 " + won(fees) + " + 부가세 " + won(v) + " · 쌍방 합계 " + won((fees + v) * 2);
    });
    var gT = c.feeOne + floorWon(c.feeOne * 0.10);
    var sT = c.feeOne + floorWon(c.feeOne * 0.04);
    var nT = c.feeOne;
    $("vatCompareMsg").innerHTML = "같은 보수 " + won(c.feeOne) + " 기준 — 일반과세자 " + won(gT) + " · 간이과세자 " + won(sT) +
      " · 부가세 미적용 " + won(nT) + ". 일반과세자 10%와 간이과세자 4%의 차이는 일방 " + won(gT - sT) + "원입니다." +
      " 상한 중개보수 " + won(c.capFee) + " 기준 쌍방 총액은 일반과세자 " + won(c.capBothTotal) + "입니다.";
  }

  function applyPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    el.type.value = p.type;
    el.vat.value = p.vatType || "general";
    el.dealAmount.value = (p.dealAmount || 0).toLocaleString("ko-KR");
    el.deposit.value = (p.deposit || 0).toLocaleString("ko-KR");
    el.rent.value = (p.monthlyRent || 0).toLocaleString("ko-KR");
    el.agreed.value = "";
    render();
  }

  function csvText() {
    var c = compute(currentInput());
    var lines = [
      ["항목", "값"],
      ["기준일", "2026-12-24"],
      ["물건 유형", c.typeLabel],
      ["거래금액(산정)", String(c.amount)],
      ["월세 환산 배수", String(c.leaseFactor || "")],
      ["적용 상한요율(%)", String(c.capRatePct)],
      ["한도액(원)", String(c.capLimit || "")],
      ["상한 중개보수(일방,원)", String(c.capFee)],
      ["협의 요율(%)", String(c.agreedRatePct)],
      ["일방 중개보수(원)", String(c.feeOne)],
      ["부가세 유형", c.vatType],
      ["부가세율(%)", String(c.vatRatePct)],
      ["부가세(일방,원)", String(c.vatOne)],
      ["일방 부담 합계(원)", String(c.totalOne)],
      ["쌍방 중개보수 합계(원)", String(c.bothFee)],
      ["쌍방 부가세 합계(원)", String(c.bothVat)],
      ["쌍방 총액 합계(원)", String(c.bothTotal)],
      ["근거", "공인중개사법 시행규칙 제20조·별표 1·별표 2 (국토교통부령 제1611호, 2026.8.28. 시행)"],
      ["안내", "참고용 계산 — 실제 중개보수는 법정 상한 이내에서 중개의뢰인과 개업공인중개사가 협의하여 결정"]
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
    a.download = "brokerage-fee-2026-12-24.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function init() {
    el.type = $("ptype");
    el.dealAmount = $("dealAmount");
    el.deposit = $("deposit");
    el.rent = $("monthlyRent");
    el.vat = $("vatType");
    el.agreed = $("agreedRate");
    el.saleRow = $("saleRow");
    el.leaseRow = $("leaseRow");
    el.leaseRow2 = $("leaseRow2");
    el.dealLabel = $("dealLabel");
    el.resCap = $("resCap");
    el.resBig = $("resBig");
    el.resSub = $("resSub");
    el.miniAmount = $("miniAmount");
    el.miniRate = $("miniRate");
    el.miniCap = $("miniCap");
    el.miniBoth = $("miniBoth");
    el.msg = $("resMsg");
    el.detailBody = $("detailBody");
    el.labelA = $("payA"); el.labelB = $("payB"); el.labelC = $("payC");
    el.partA_total = $("partA_total"); el.partB_total = $("partB_total"); el.partC_total = $("partC_total");
    el.partA_sub = $("partA_sub"); el.partB_sub = $("partB_sub"); el.partC_sub = $("partC_sub");

    // 금액 입력 포맷
    [el.dealAmount, el.deposit, el.rent].forEach(function (box) {
      box.addEventListener("input", function () {
        var pos = box.selectionStart;
        var raw = box.value.replace(/[^0-9]/g, "");
        var digitsBefore = box.value.slice(0, pos).replace(/[^0-9]/g, "").length;
        box.value = raw ? parseInt(raw, 10).toLocaleString("ko-KR") : "";
        // 커서를 숫자 개수 기준으로 복원
        var idx = 0, seen = 0;
        while (idx < box.value.length && seen < digitsBefore) {
          if (/[0-9]/.test(box.value[idx])) seen++;
          idx++;
        }
        try { box.setSelectionRange(idx, idx); } catch (e) { /* noop */ }
        render();
      });
    });
    el.type.addEventListener("change", function () {
      // 유형 전환 시 해당 입력으로 포커스
      if (el.type.value === "house_lease" || el.type.value === "officetel_lease") {
        if (readMoney(el.deposit) === 0 && readMoney(el.rent) === 0 && readMoney(el.dealAmount) > 0) {
          el.deposit.value = el.dealAmount.value; el.dealAmount.value = "0";
        }
      } else {
        if (readMoney(el.dealAmount) === 0 && readMoney(el.deposit) > 0) {
          el.dealAmount.value = el.deposit.value; el.deposit.value = "0"; el.rent.value = "0";
        }
      }
      el.agreed.value = "";
      render();
    });
    el.vat.addEventListener("change", render);
    el.agreed.addEventListener("input", render);

    var presetBtns = document.querySelectorAll("[data-preset]");
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener("click", function () {
        applyPreset(this.getAttribute("data-preset"));
      });
    }
    var rateBtns = document.querySelectorAll("[data-rate]");
    for (var j = 0; j < rateBtns.length; j++) {
      rateBtns[j].addEventListener("click", function () {
        var mode = this.getAttribute("data-rate");
        var c = compute(currentInput());
        if (!c.valid) { el.agreed.value = ""; render(); return; }
        if (mode === "cap") { el.agreed.value = ""; }
        else {
          var pct = Math.round(c.capRatePct * parseInt(mode, 10)) / 100;
          el.agreed.value = String(pct);
        }
        render();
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

  window.BFC = {
    compute: compute,
    vatCompare: vatCompare,
    PRESETS: PRESETS,
    HOUSE_SALE: HOUSE_SALE,
    HOUSE_LEASE: HOUSE_LEASE,
    csvText: function (inp) {
      if (inp) {
        // 임시 입력으로 CSV 텍스트 생성
        var saved = { type: el.type.value, dealAmount: el.dealAmount.value, deposit: el.deposit.value, monthlyRent: el.rent.value, vatType: el.vat.value, agreedRate: el.agreed.value };
        el.type.value = inp.type || "house_sale";
        el.dealAmount.value = String(inp.dealAmount || 0);
        el.deposit.value = String(inp.deposit || 0);
        el.rent.value = String(inp.monthlyRent || 0);
        el.vat.value = inp.vatType || "general";
        el.agreed.value = inp.agreedRatePct === undefined || inp.agreedRatePct === null ? "" : String(inp.agreedRatePct);
        var text = csvText();
        el.type.value = saved.type; el.dealAmount.value = saved.dealAmount; el.deposit.value = saved.deposit;
        el.rent.value = saved.monthlyRent; el.vat.value = saved.vatType; el.agreed.value = saved.agreedRate;
        return text;
      }
      return csvText();
    }
  };
})();
