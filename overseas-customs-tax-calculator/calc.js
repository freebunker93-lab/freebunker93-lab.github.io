/* 2026~2027 해외직구 관부가세 계산기 (목록통관 $150/$200 · 품목별 관세·부가세·주세·개별소비세·FTA 비교) — 계산 엔진 + UI (웹도구 44호)
   근거: 관세법 [시행 2026. 10. 2.] [법률 제21490호] 제94조·제18조·제30조·제50조·제241조,
         관세법 시행규칙 [시행 2026. 7. 31.] [재정경제부령 제42호] 제45조②1호·제4조의3,
         FTA 관세특례법 시행령 제35조·시행규칙 제29조(한미 FTA 제7.7조 200달러),
         특송물품 수입통관 사무처리에 관한 고시 [관세청고시 제2025-69호] 별표 1,
         수입통관 사무처리에 관한 고시 [관세청고시 제2025-66호] 제67조·별표 11·제68조,
         부가가치세법 [시행 2026. 1. 2.] [법률 제21065호] 제29조②·제27조·제30조,
         개별소비세법 [시행 2026. 4. 24.] 제1조②·제8조, 교육세법 [시행 2026. 1. 1.] [법률 제21210호] 제5조,
         주세법 [시행 2025. 1. 1.] 제7조·제8조, 국고금 관리법 [시행 2026. 1. 2.] [법률 제21065호] 제47조,
         관세법 시행령 제37조(징수 최저한 1만원).
   기준일 2026-12-27 · 관세청 주간 과세환율 2026-12-27~2027-01-02. 참고용 모의 계산 — 세무·법률 자문 아님. */
(function (global) {
  "use strict";

  var FX = { USD: 1338.48, EUR: 1430.5, JPY: 8.2757, GBP: 1709.75, CNY: 199.46 };
  var FX_DATE = "2026-12-27 ~ 2027-01-02";
  var BASE_RATE_USD = 150;
  var US_RATE_USD = 200;
  var VAT_RATE = 10;
  var ICT_THRESHOLD = 2000000;
  var ICT_RATE = 20;
  var ICT_EDU = 30;
  var MIN_COLLECTION = 10000;

  var ITEM_ORDER = ["apparel", "shoes", "bag", "computer", "appliance", "cosmetics", "perfume",
    "supplement", "watch", "toy", "book", "wine", "whisky"];

  var ITEMS = {
    apparel: { label: "의류 (티셔츠·바지·니트·아우터)", rate: 13, excluded: false, vat: true, ict: null, qtyLimit: null },
    shoes: { label: "신발·운동화·구두", rate: 13, excluded: false, vat: true, ict: null, qtyLimit: null },
    bag: { label: "가방·지갑 (핸드백·백팩·서류가방)", rate: 8, excluded: false, vat: true, ict: "bag", qtyLimit: null },
    computer: { label: "노트북·태블릿·컴퓨터 주변기기", rate: 0, excluded: false, vat: true, ict: null, qtyLimit: null },
    appliance: { label: "가전제품 (TV·청소기·주방가전)", rate: 8, excluded: false, vat: true, ict: null, qtyLimit: null },
    cosmetics: { label: "일반 화장품 (스킨케어·색조)", rate: 6.5, excluded: false, vat: true, ict: null, qtyLimit: null },
    perfume: { label: "향수", rate: 6.5, excluded: false, vat: true, ict: null, qtyLimit: 60 },
    supplement: { label: "건강기능식품·영양제 (비타민 등)", rate: 8, excluded: true, vat: true, ict: null, qtyLimit: 6 },
    watch: { label: "손목시계", rate: 8, excluded: false, vat: true, ict: "watch", qtyLimit: null },
    toy: { label: "완구·레고·피규어", rate: 8, excluded: false, vat: true, ict: null, qtyLimit: null },
    book: { label: "도서 (종이책)", rate: 0, excluded: false, vat: false, ict: null, qtyLimit: null },
    wine: { label: "와인 (과실주, 2204)", rate: 15, excluded: true, vat: true, ict: null, qtyLimit: "liquor", liquorTax: 30, liquorEdu: 10 },
    whisky: { label: "위스키 (증류주류, 2208.30)", rate: 20, excluded: true, vat: true, ict: null, qtyLimit: "liquor", liquorTax: 72, liquorEdu: 30 },
    custom: { label: "직접 입력 (관세율 직접 입력)", rate: 8, excluded: false, vat: true, ict: null, qtyLimit: null }
  };

  function truthy(v) {
    if (v === true || v === 1 || v === "1") return true;
    if (typeof v === "string") {
      var s = v.trim().toLowerCase();
      if (s === "true" || s === "on" || s === "yes" || s === "y") return true;
    }
    return false;
  }
  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "" || v === false) return dflt;
    var s = String(v).replace(/,/g, "").trim();
    if (s === "") return dflt;
    var x = parseFloat(s);
    if (isNaN(x) || !isFinite(x)) return dflt;
    return x;
  }
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function floorWon(x) { return Math.floor(x + 1e-9); }
  function floor10(x) { return Math.floor((x + 1e-9) / 10) * 10; }
  function round2(x) { return Math.floor(x * 100 + 0.5) / 100; }
  function round4(x) { return Math.floor(x * 10000 + 0.5) / 10000; }

  function compute(raw) {
    raw = raw || {};
    var dispatch = raw.dispatch === "us" ? "us" : "other";
    var scenario = raw.scenario === "fta" ? "fta" : "general";
    var itemKey = (raw.item && ITEMS.hasOwnProperty(raw.item)) ? raw.item : "apparel";
    var item = ITEMS[itemKey];
    var currency = (raw.currency && FX.hasOwnProperty(raw.currency)) ? raw.currency : (raw.currency === "custom" ? "custom" : "USD");
    var usdFx = FX.USD;
    var fx = currency === "custom" ? parseNum(raw.fx, usdFx) : parseNum(raw.fx, FX[currency]);
    if (!(fx > 0)) fx = FX.hasOwnProperty(currency) ? FX[currency] : usdFx;
    fx = round4(fx);

    var qty = Math.trunc(parseNum(raw.qty, 1));
    if (qty < 1) qty = 1;
    if (qty > 999) qty = 999;
    var perfumeMl = clamp(parseNum(raw.perfumeMl, 50), 0, 5000);
    var liquorL = clamp(parseNum(raw.liquorL, 0.75), 0, 100);

    var itemPrice = Math.max(0, round2(parseNum(raw.itemPrice, 0)));
    var salesTax = Math.max(0, round2(parseNum(raw.salesTax, 0)));
    var domesticShip = Math.max(0, round2(parseNum(raw.domesticShip, 0)));
    var intlShip = Math.max(0, round2(parseNum(raw.intlShip, 0)));

    var listExcluded;
    if (raw.listExcluded !== undefined && raw.listExcluded !== null) listExcluded = truthy(raw.listExcluded);
    else listExcluded = !!item.excluded;

    // 물품가격(발송국 내 세금·내륙운임 포함, 국제운송비 제외)
    var goodsForeign = round2(itemPrice + salesTax + domesticShip);
    var goodsKRW = floorWon(goodsForeign * fx);
    var goodsUSD = goodsKRW / usdFx;

    // 면세 한도
    var thresholdUSD, thresholdReason;
    if (dispatch === "us" && !listExcluded) { thresholdUSD = US_RATE_USD; thresholdReason = "us200"; }
    else if (dispatch === "us" && listExcluded) { thresholdUSD = BASE_RATE_USD; thresholdReason = "us_excluded150"; }
    else { thresholdUSD = BASE_RATE_USD; thresholdReason = "base150"; }
    var thresholdKRW = thresholdUSD * usdFx;
    var marginKRW = thresholdKRW - goodsKRW;
    var valueTest = goodsKRW <= thresholdKRW + 1e-6;

    // 자가사용 수량·용량 기준 (별표 11)
    var qtyLimit = item.qtyLimit;
    var qtyTest = true, qtyLimitKind = null;
    if (qtyLimit === "liquor") {
      qtyTest = (qty <= 1) && (liquorL <= 1.0 + 1e-9);
      qtyLimitKind = "liquor";
    } else if (qtyLimit !== null && qtyLimit !== undefined) {
      if (itemKey === "perfume" || qtyLimit === 60) {
        qtyTest = perfumeMl <= 60 + 1e-9;
        qtyLimitKind = "perfume";
      } else {
        qtyTest = qty <= qtyLimit;
        qtyLimitKind = "qty";
      }
    }

    // 합산과세
    var combineActive = truthy(raw.combineActive);
    var combineExtraUSD = Math.max(0, round2(parseNum(raw.combineExtraUSD, 0)));
    var combineTotalUSD = goodsUSD + combineExtraUSD;
    var combineExceeded = combineActive && ((goodsKRW + combineExtraUSD * usdFx) > thresholdKRW + 1e-6);

    var exempt = valueTest && qtyTest && !combineExceeded;

    // 과세가격
    var useDeemed = truthy(raw.useDeemedFreight);
    var deemedKRW = Math.trunc(Math.max(0, parseNum(raw.deemedFreight, 15000)));
    var actualFreightKRW = floorWon(intlShip * fx);
    var intlKRW = useDeemed ? deemedKRW : actualFreightKRW;
    var taxableValue = goodsKRW + intlKRW;
    var purchaseTotal = goodsKRW + actualFreightKRW;

    // 세율
    var dutyRate;
    if (scenario === "fta") dutyRate = clamp(parseNum(raw.ftaRate, 0), 0, 100);
    else if (itemKey === "custom") dutyRate = clamp(parseNum(raw.customDutyRate, 8), 0, 100);
    else dutyRate = item.rate;

    var vatRate, liquorTaxRate, liquorEduRate, ictThreshold, hasIct;
    if (itemKey === "custom") {
      vatRate = clamp(parseNum(raw.customVatRate, 10), 0, 100);
      liquorTaxRate = clamp(parseNum(raw.customLiquorTax, 0), 0, 100);
      liquorEduRate = clamp(parseNum(raw.customLiquorEdu, 0), 0, 100);
      ictThreshold = Math.max(0, parseNum(raw.customIctThreshold, 0));
      hasIct = ictThreshold > 0;
    } else {
      vatRate = item.vat ? VAT_RATE : 0;
      liquorTaxRate = item.liquorTax || 0;
      liquorEduRate = item.liquorEdu || 0;
      ictThreshold = item.ict ? ICT_THRESHOLD : 0;
      hasIct = !!item.ict;
    }

    // 관세
    var duty = exempt ? 0 : floor10(taxableValue * dutyRate / 100);

    // 개별소비세·교육세 (고급가방·고급시계)
    var ict = 0, eduIct = 0, ictBase = 0;
    if (!exempt && hasIct) {
      ictBase = taxableValue + duty - Math.trunc(ictThreshold) * qty;
      if (ictBase > 0) {
        ict = floor10(ictBase * ICT_RATE / 100);
        eduIct = floor10(ict * ICT_EDU / 100);
      } else {
        ictBase = 0;
      }
    }

    // 주세·교육세 (주류)
    var liquorTax = 0, liquorEdu = 0;
    if (liquorTaxRate > 0) {
      liquorTax = floor10((taxableValue + duty) * liquorTaxRate / 100);
      liquorEdu = floor10(liquorTax * liquorEduRate / 100);
    }

    // 부가가치세
    var vatBase = taxableValue + duty + ict + eduIct + liquorTax + liquorEdu;
    var vat = (exempt || vatRate <= 0) ? 0 : floor10(vatBase * vatRate / 100);

    var totalTax = duty + ict + eduIct + liquorTax + liquorEdu + vat;
    var grandTotal = purchaseTotal + totalTax;
    var effectiveRate = purchaseTotal > 0 ? round2(totalTax / purchaseTotal * 100) : 0;

    // 경고 코드
    var warnings = [];
    if (dispatch === "us" && listExcluded) warnings.push("us_excluded_150");
    if (!qtyTest) warnings.push("qty_exceeded");
    if (combineExceeded) warnings.push("combine_exceeded");
    if (ict > 0) warnings.push("ict_applied");
    if (scenario === "fta" && !exempt) warnings.push("fta_applied");
    if (scenario === "fta" && goodsUSD > 1000 + 1e-9) warnings.push("fta_cert_needed");
    if (exempt && (liquorTax > 0 || liquorEdu > 0)) warnings.push("liquor_tax_on_exempt");
    if (!exempt && vatRate <= 0) warnings.push("vat_exempt_item");
    if (useDeemed && deemedKRW > actualFreightKRW) warnings.push("deemed_freight");
    if (totalTax > 0 && totalTax < MIN_COLLECTION) warnings.push("min_collection");
    if (exempt && totalTax === 0) warnings.push("no_tax");
    if (!exempt && duty === 0 && !hasIct && liquorTax === 0) warnings.push("zero_duty");
    if (goodsUSD > 2000 + 1e-9) warnings.push("general_import_2000");

    // 품목별 비교 (관세+부가세, 수량·용량 기준 미적용)
    var compare = [];
    for (var i = 0; i < ITEM_ORDER.length; i++) {
      var k = ITEM_ORDER[i];
      var it = ITEMS[k];
      var thr = (dispatch === "us" && !it.excluded) ? US_RATE_USD : BASE_RATE_USD;
      var ex = thr === thresholdUSD ? valueTest : (goodsKRW <= thr * usdFx + 1e-6);
      var d = ex ? 0 : floor10(taxableValue * it.rate / 100);
      var v = (ex || !it.vat) ? 0 : floor10((taxableValue + d) * VAT_RATE / 100);
      compare.push({ key: k, rate: it.rate, thresholdUSD: thr, exempt: ex, duty: d, vat: v, total: d + v, grand: purchaseTotal + d + v });
    }

    // FTA 비교 (관세+부가세만)
    var ftaRate = clamp(parseNum(raw.ftaRate, 0), 0, 100);
    var dutyFta = exempt ? 0 : floor10(taxableValue * ftaRate / 100);
    var vatFta = (exempt || vatRate <= 0) ? 0 : floor10((taxableValue + dutyFta) * vatRate / 100);
    var totalNowSimple = duty + vat;
    var totalFtaSimple = dutyFta + vatFta;
    var ftaCompare = {
      applicable: dispatch === "us" && !exempt,
      rate: ftaRate, dutyFta: dutyFta, vatFta: vatFta, totalFta: totalFtaSimple,
      totalNow: totalNowSimple, saving: totalNowSimple - totalFtaSimple
    };

    return {
      dispatch: dispatch, scenario: scenario, item: itemKey, currency: currency,
      fx: fx, qty: qty, perfumeMl: perfumeMl, liquorL: liquorL,
      itemPrice: itemPrice, salesTax: salesTax, domesticShip: domesticShip, intlShip: intlShip,
      goodsForeign: goodsForeign, goodsKRW: goodsKRW, goodsUSD: round2(goodsUSD),
      thresholdUSD: thresholdUSD, thresholdReason: thresholdReason, thresholdKRW: floorWon(thresholdKRW),
      marginKRW: floorWon(marginKRW), valueTest: valueTest, qtyTest: qtyTest, qtyLimitKind: qtyLimitKind,
      listExcluded: listExcluded, combineActive: combineActive, combineExtraUSD: combineExtraUSD,
      combineTotalUSD: round2(combineTotalUSD), combineExceeded: combineExceeded,
      exempt: exempt, useDeemedFreight: useDeemed, deemedFreight: deemedKRW,
      actualFreightKRW: actualFreightKRW, intlKRW: intlKRW, taxableValue: taxableValue,
      dutyRate: round4(dutyRate), duty: duty, hasIct: hasIct, ictThreshold: Math.trunc(ictThreshold),
      ictBase: ictBase, ict: ict, eduIct: eduIct,
      liquorTaxRate: round4(liquorTaxRate), liquorTax: liquorTax,
      liquorEduRate: round4(liquorEduRate), liquorEdu: liquorEdu,
      vatRate: round4(vatRate), vatBase: vatBase, vat: vat,
      totalTax: totalTax, purchaseTotal: purchaseTotal, grandTotal: grandTotal,
      effectiveRate: effectiveRate, warnings: warnings, compare: compare, ftaCompare: ftaCompare
    };
  }

  global.OCT = { compute: compute, ITEMS: ITEMS, ITEM_ORDER: ITEM_ORDER, FX: FX, FX_DATE: FX_DATE, truthy: truthy, round2: round2 };

  if (typeof document === "undefined") return;

  // ───────────────────────── UI ─────────────────────────
  function $(id) { return document.getElementById(id); }
  function won(x) { return Math.round(x).toLocaleString("ko-KR") + "원"; }
  function num(x) { return Number(x).toLocaleString("ko-KR"); }
  function pct(x) { return String(x) + "%"; }
  function curSym(c) { return { USD: "$", EUR: "€", JPY: "¥", GBP: "£", CNY: "¥" }[c] || ""; }

  var PRESETS = {
    p1: { dispatch: "us", scenario: "general", item: "apparel", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "120", salesTax: "0", domesticShip: "0", intlShip: "0", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p2: { dispatch: "us", scenario: "general", item: "shoes", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "230", salesTax: "0", domesticShip: "0", intlShip: "20", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p3: { dispatch: "other", scenario: "general", item: "bag", currency: "EUR", fx: "1430.5", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "160", salesTax: "0", domesticShip: "0", intlShip: "12", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p4: { dispatch: "us", scenario: "general", item: "supplement", currency: "USD", fx: "1338.48", qty: "8", perfumeMl: "50", liquorL: "0.75", itemPrice: "140", salesTax: "0", domesticShip: "0", intlShip: "0", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: true },
    p5: { dispatch: "us", scenario: "general", item: "perfume", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "100", liquorL: "0.75", itemPrice: "90", salesTax: "0", domesticShip: "0", intlShip: "0", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p6: { dispatch: "us", scenario: "fta", item: "apparel", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "300", salesTax: "0", domesticShip: "0", intlShip: "20", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p7: { dispatch: "other", scenario: "general", item: "bag", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "1800", salesTax: "0", domesticShip: "0", intlShip: "60", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: false },
    p8: { dispatch: "us", scenario: "general", item: "whisky", currency: "USD", fx: "1338.48", qty: "1", perfumeMl: "50", liquorL: "0.75", itemPrice: "150", salesTax: "0", domesticShip: "0", intlShip: "0", useDeemedFreight: false, deemedFreight: "15000", customDutyRate: "8", customVatRate: "10", customLiquorTax: "0", customLiquorEdu: "0", customIctThreshold: "0", ftaRate: "0", combineActive: false, combineExtraUSD: "0", listExcluded: true }
  };
  var DEFAULT_PRESET = "p2";
  var TEXT_IDS = ["itemPrice", "salesTax", "domesticShip", "intlShip", "fx", "deemedFreight", "qty", "perfumeMl", "liquorL", "customDutyRate", "customVatRate", "customLiquorTax", "customLiquorEdu", "customIctThreshold", "ftaRate", "combineExtraUSD"];

  function readInputs() {
    return {
      dispatch: $("dispatch").value,
      scenario: $("scenario").value,
      item: $("item").value,
      currency: $("currency").value,
      fx: $("fx").value,
      qty: $("qty").value,
      perfumeMl: $("perfumeMl").value,
      liquorL: $("liquorL").value,
      itemPrice: $("itemPrice").value,
      salesTax: $("salesTax").value,
      domesticShip: $("domesticShip").value,
      intlShip: $("intlShip").value,
      useDeemedFreight: $("useDeemedFreight").checked,
      deemedFreight: $("deemedFreight").value,
      customDutyRate: $("customDutyRate").value,
      customVatRate: $("customVatRate").value,
      customLiquorTax: $("customLiquorTax").value,
      customLiquorEdu: $("customLiquorEdu").value,
      customIctThreshold: $("customIctThreshold").value,
      ftaRate: $("ftaRate").value,
      combineActive: $("combineActive").checked,
      combineExtraUSD: $("combineExtraUSD").value,
      listExcluded: $("listExcluded").checked
    };
  }

  function syncVisibility() {
    var item = $("item").value;
    var scenario = $("scenario").value;
    var cur = $("currency").value;
    var isCustom = item === "custom";
    var isPerfume = item === "perfume";
    var isLiquor = item === "wine" || item === "whisky" || (isCustom && (parseNum($("customLiquorTax").value, 0) > 0 || parseNum($("customLiquorEdu").value, 0) > 0));
    $("customFields").hidden = !isCustom;
    $("ftaField").hidden = scenario !== "fta";
    $("perfumeField").hidden = !isPerfume;
    $("liquorField").hidden = !(item === "wine" || item === "whisky");
    $("deemedField").hidden = !$("useDeemedFreight").checked;
    $("combineField").hidden = !$("combineActive").checked;
    $("qtyHint").textContent = isPerfume ? "향수는 1개당 용량(mL)이 60mL 이하여야 자가사용 면세 대상입니다."
      : (item === "supplement" ? "건강기능식품·의약품은 총 6병까지 자가사용 면세 범위입니다."
        : ((item === "wine" || item === "whisky") ? "주류는 1병(1L 이하)만 자가사용 면세 범위입니다." : "개별소비세 기준가격(1개당 200만원)은 개당 가격으로 판정합니다."));
    $("fxUnit").textContent = cur === "JPY" ? "원 / 1엔" : (cur === "custom" ? "원 / 1단위" : "원 / 1" + cur);
    $("fxNote").textContent = cur === "JPY" ? "관세청 고시는 100엔 = 827.57원(2026-12-27~2027-01-02). 1엔 기준으로 입력하세요." : "관세청 주간 고시 과세환율(" + FX_DATE + " 적용)을 기본값으로 넣었습니다. 통관 주에 따라 달라지니 직접 바꿀 수 있습니다.";
  }

  function applyPreset(key) {
    var pr = PRESETS[key] || PRESETS[DEFAULT_PRESET];
    $("dispatch").value = pr.dispatch;
    $("scenario").value = pr.scenario;
    $("item").value = pr.item;
    $("currency").value = pr.currency;
    $("useDeemedFreight").checked = !!pr.useDeemedFreight;
    $("combineActive").checked = !!pr.combineActive;
    $("listExcluded").checked = !!pr.listExcluded;
    for (var i = 0; i < TEXT_IDS.length; i++) {
      var id = TEXT_IDS[i];
      if (pr[id] !== undefined) $(id).value = pr[id];
    }
    syncVisibility();
    render();
  }

  var lastResult = null;

  function render() {
    syncVisibility();
    var r = compute(readInputs());
    lastResult = r;
    var itemLabel = ITEMS[r.item].label;

    // ── 결과 히어로 ──
    var hero = $("resHero");
    if (r.exempt && r.totalTax === 0) {
      hero.className = "result-hero good";
      $("resCap").textContent = "면세 (" + (r.thresholdReason === "us200" ? "미국 발송 목록통관 $200 이하" : "$150 이하") + ") — 관세·부가세 0원";
      $("resBig").textContent = "낼 세금 0원";
      $("resSub").textContent = "물품가격 $" + num(r.goodsUSD) + " ≤ 면세 한도 $" + r.thresholdUSD + " (" + num(r.thresholdKRW) + "원) · 여유 " + won(Math.max(0, r.marginKRW)) + " · 실질 구매 총액 " + won(r.grandTotal);
    } else if (r.exempt) {
      hero.className = "result-hero good";
      $("resCap").textContent = "관세·부가세는 면세 — 주세·교육세만 부과";
      $("resBig").textContent = won(r.totalTax);
      $("resSub").textContent = "물품가격 $" + num(r.goodsUSD) + " ≤ 면세 한도 $" + r.thresholdUSD + " · " + itemLabel + " 자가사용 기준 충족 → 관세·부가세 0원, 주세 " + won(r.liquorTax) + " + 교육세 " + won(r.liquorEdu) + " 부과";
    } else {
      hero.className = "result-hero";
      $("resCap").textContent = "예상 납부 세액 (관세·부가세 등) — 실질 구매 총액 " + won(r.grandTotal);
      $("resBig").textContent = won(r.totalTax);
      $("resSub").textContent = "과세가격 " + won(r.taxableValue) + " × 관세 " + pct(r.dutyRate) + " = " + won(r.duty) +
        " · 부가세 " + won(r.vat) + (r.ict > 0 ? " · 개별소비세 " + won(r.ict) + " + 교육세 " + won(r.eduIct) : "") +
        (r.liquorTax > 0 ? " · 주세 " + won(r.liquorTax) + " + 교육세 " + won(r.liquorEdu) : "") +
        " · 실효세율 " + r.effectiveRate + "%";
    }
    $("miniGoods").textContent = "$" + num(r.goodsUSD) + " (" + won(r.goodsKRW) + ")";
    $("miniTaxable").textContent = won(r.taxableValue);
    $("miniDuty").textContent = won(r.duty);
    $("miniVat").textContent = won(r.vat);

    // ── 배지 ──
    var bT = $("badgeThreshold");
    if (r.exempt) {
      bT.className = "pill ok";
      bT.textContent = "면세 한도 이내 — $" + num(r.goodsUSD) + " / $" + r.thresholdUSD + (r.totalTax > 0 ? " (관세·부가세 면세, 주세·교육세만)" : "");
    } else if (r.combineExceeded && r.valueTest && r.qtyTest) {
      bT.className = "pill bad";
      bT.textContent = "합산과세 대상 — 합산 $" + num(r.combineTotalUSD) + " / $" + r.thresholdUSD;
    } else if (r.valueTest) {
      bT.className = "pill warn";
      bT.textContent = "가격은 한도 이내지만 자가사용 기준 초과 → 과세";
    } else {
      bT.className = "pill bad";
      bT.textContent = "면세 한도 초과 — $" + num(r.goodsUSD) + " / $" + r.thresholdUSD;
    }

    var bC = $("badgeClearance");
    var clearance;
    if (r.listExcluded) clearance = "목록통관 배제 품목 → 수입신고(간이수입신고·일반통관)";
    else if (r.exempt && r.thresholdReason === "us200") clearance = "목록통관 (미국 발송 $200 이하)";
    else if (r.exempt) clearance = "목록통관 ($150 이하)";
    else if (r.goodsUSD > 2000) clearance = "$2,000 초과 → 일반수입신고";
    else clearance = "간이수입신고 ($150/$200 초과 ~ $2,000 이하)";
    bC.textContent = clearance;
    bC.className = "pill " + (r.listExcluded || r.goodsUSD > 2000 ? "warn" : "");

    var bR = $("badgeRate");
    bR.textContent = "적용 관세율 " + pct(r.dutyRate) + (r.scenario === "fta" ? " (한미 FTA 협정세율)" : "") + " · 과세환율 " + num(r.fx) + "원/" + r.currency;

    var bM = $("badgeMin");
    if (r.totalTax > 0 && r.totalTax < MIN_COLLECTION) { bM.textContent = "세액 1만원 미만 — 징수 최저한(관세법 시행령 제37조)"; bM.className = "pill warn"; }
    else if (r.totalTax >= MIN_COLLECTION) { bM.textContent = "10원 미만 절사 적용"; bM.className = "pill"; }
    else { bM.textContent = "낼 세금 없음"; bM.className = "pill ok"; }

    // ── 안내문 ──
    var msg = [];
    var w = r.warnings;
    if (w.indexOf("us_excluded_150") >= 0) msg.push("<li><strong>발송국이 미국이어도 $200이 아니라 $150 기준입니다.</strong> " + itemLabel + "은(는) 목록통관 배제 품목(식품·의약품·한약재·검역대상 농림축수산물·건강기능식품·식품류·주류·담배류·기능성화장품 등)이라서, 미국 발송 특례($200)가 적용되지 않습니다(특송물품 고시 별표 1, 수입통관 고시 별표 11).</li>");
    if (w.indexOf("qty_exceeded") >= 0) {
      if (r.qtyLimitKind === "perfume") msg.push("<li><strong>향수 60mL 초과</strong> — 1개당 용량이 " + r.perfumeMl + "mL로 자가사용 인정기준(60mL)을 넘어 면세 대상에서 제외됩니다(별표 11). 관세 " + pct(r.dutyRate) + "·부가세 10%가 전체 과세가격에 붙습니다.</li>");
      else if (r.qtyLimitKind === "liquor") msg.push("<li><strong>주류 수량 기준 초과</strong> — 자가사용 면세는 1병·1L 이하만 가능합니다(입력: " + r.qty + "병, 1병 " + r.liquorL + "L). 초과 시 관세·부가세가 전체 과세가격에 붙습니다.</li>");
      else msg.push("<li><strong>건강기능식품·의약품 6병 초과</strong> — 자가사용 면세 범위는 총 6병입니다(입력: " + r.qty + "병). 넘으면 남은 병만이 아니라 전체 과세가격에 대해 과세되고, 요건확인(수입식품등 수입신고) 대상이 됩니다.</li>");
    }
    if (w.indexOf("combine_exceeded") >= 0) msg.push("<li><strong>합산과세 대상</strong> — 같은 날 같은 해외공급자에서 구매한 다른 주문 $" + num(r.combineExtraUSD) + "과 합산한 물품가격 $" + num(r.combineTotalUSD) + "이 면세 한도 $" + r.thresholdUSD + "를 넘습니다. 같은 날짜·같은 공급자의 분할 구매이거나 하나의 B/L·AWB로 반입된 분할 건이면 합산과세로 면세가 배제됩니다(수입통관 고시 제68조). 성인 입항일이 같아도 구매처가 다르거나 다른 날 구매했다면 2022.11.17 개정으로 합산과세에서 제외됩니다.</li>");
    if (w.indexOf("ict_applied") >= 0) msg.push("<li><strong>고급가방·고급시계 개별소비세</strong> — 1개당 (과세가격+관세)가 기준가격 " + num(r.ictThreshold) + "원을 넘어, 초과분 " + won(r.ictBase) + "에 개별소비세 20%(" + won(r.ict) + ") + 교육세 30%(" + won(r.eduIct) + ")가 붙고, 이 금액에도 부가세 10%가 붙습니다(개별소비세법 제1조②·제8조, 교육세법 제5조①).</li>");
    if (w.indexOf("fta_applied") >= 0) msg.push("<li><strong>한미 FTA 협정세율 " + pct(r.ftaCompare.rate) + " 적용</strong> — 관세만 깎입니다. 부가가치세 10%는 그대로입니다. 미국 원산지(원산지결정기준 충족) 물품이어야 하고, 수입신고 수리 전 협정관세 적용신청과 원산지증빙이 필요합니다. 한미 FTA는 관세가치 미화 1,000달러 이하 수입 시 원산지증명서 제출을 면제합니다(구매영수증 등으로 원산지 확인).</li>");
    if (w.indexOf("fta_cert_needed") >= 0) msg.push("<li><strong>FTA 원산지증명서 확인</strong> — 물품가격이 $" + num(r.goodsUSD) + "으로 $1,000을 넘어 원산지증명서 제출 대상입니다. 원산지증명서가 없으면 협정세율을 받을 수 없습니다(관세법 제232조).</li>");
    if (w.indexOf("liquor_tax_on_exempt") >= 0) msg.push("<li><strong>주류는 관세·부가세가 면세여도 주세·교육세는 과세</strong> — 1병·1L 이하·$150 이하라 관세·부가세는 0원이지만, 주세 " + pct(r.liquorTaxRate) + " = " + won(r.liquorTax) + "(과세가격+관세 기준), 교육세 " + pct(r.liquorEduRate) + " = " + won(r.liquorEdu) + "는 냅니다. 주류는 가격과 관계없이 일반수입신고 대상입니다(주세법 제8조, 교육세법 제5조①).</li>");
    if (w.indexOf("vat_exempt_item") >= 0) msg.push("<li><strong>부가가치세 면제 품목</strong> — 도서·신문·잡지(부가가치세법 제27조 제2호)나 부가세율 0%로 입력한 품목은 부가세가 0원입니다.</li>");
    if (w.indexOf("deemed_freight") >= 0) msg.push("<li><strong>과세운임(간이운임) 가산</strong> — 무료배송이거나 운임을 확인할 수 없으면 세관이 선편소포우편물요금표·탁송품 과세운임표에 따른 운임을 가산합니다(관세법 시행규칙 제4조의3). 과세운임 " + won(r.deemedFreight) + "을 과세가격에 넣었습니다.</li>");
    if (w.indexOf("min_collection") >= 0) msg.push("<li><strong>세액 1만원 미만</strong> — 관세법 시행령 제37조에 따라 세관장이 징수하지 않을 수 있습니다(기준: 1만원).</li>");
    if (w.indexOf("zero_duty") >= 0 && !(r.scenario === "fta")) msg.push("<li><strong>관세율 0%</strong> — 관세는 0원이고 부가가치세 10%만 붙습니다(관세법 제50조에 따라 기본세율보다 낮은 협정세율·WTO 양허세율이 우선 적용).</li>");
    if (w.indexOf("general_import_2000") >= 0) msg.push("<li><strong>물품가격 $2,000 초과</strong> — 간이수입신고 대상에서 빠져 일반수입신고를 해야 합니다(특송물품 고시 제9조).</li>");
    if (w.indexOf("no_tax") >= 0) msg.push("<li>면세 한도 $" + r.thresholdUSD + "(" + num(r.thresholdKRW) + "원) 안이라 <strong>관세·부가세가 모두 0원</strong>입니다. 남은 여유 " + won(Math.max(0, r.marginKRW)) + " — 합산과세·수량 기준을 넘지 않게 주의하세요.</li>");
    if (r.exempt && r.totalTax === 0 && !(w.indexOf("no_tax") >= 0)) msg.push("<li>면세 한도 이내로 관세·부가세가 0원입니다.</li>");
    if (r.totalTax > 0) msg.push("<li>세액은 각 세목 10원 미만을 절사했습니다(국고금 관리법 제47조 제1항). 실제 통관 환율·품목분류(HS)·세관 심사에 따라 달라질 수 있습니다.</li>");
    $("resMsg").innerHTML = "<ul>" + msg.join("") + "</ul>";
    $("resMsg").className = "warn" + (r.exempt && r.totalTax === 0 ? "" : (r.warnings.indexOf("combine_exceeded") >= 0 || r.warnings.indexOf("qty_exceeded") >= 0 || r.warnings.indexOf("us_excluded_150") >= 0 ? " warn-bad" : ""));

    // ── 계산 흐름 표 ──
    var rows = [];
    rows.push(["<strong>물품가격</strong> (상품가 + 현지 판매세 + 현지 배송비)", won(r.goodsKRW), "$" + num(r.goodsForeign) + " × " + num(r.fx) + "원 = " + num(Math.floor(r.goodsForeign * r.fx * 100 + 0.5) / 100) + "원 → 1원 미만 절사"]);
    rows.push(["면세 한도 비교 (물품가격 기준)", "$" + num(r.goodsUSD) + " / $" + r.thresholdUSD, (r.thresholdReason === "us200" ? "미국 발송 · 목록통관 배제 아님 → $200" : (r.thresholdReason === "us_excluded150" ? "미국 발송이지만 목록통관 배제 품목 → $150 (자동 전환)" : "미국 외 발송 → $150")) + " · " + (r.valueTest ? "이내" : "초과 " + won(Math.max(0, -r.marginKRW)))]);
    rows.push(["국제 배송비·보험료" + (r.useDeemedFreight ? " (과세운임 대체)" : ""), won(r.intlKRW), r.useDeemedFreight ? "무료배송·운임 미상 → 과세운임 " + num(r.deemedFreight) + "원 가산(시행규칙 제4조의3)" : (r.currency) + " " + num(r.intlShip) + " × " + num(r.fx) + "원 (과세가격에 가산)"]);
    rows.push(["<strong>과세가격</strong> (물품가격 + 국제 배송비·보험료)", won(r.taxableValue), "관세법 제30조 · 관세법 제18조 과세환율"]);
    rows.push(["관세", won(r.duty), r.exempt ? "면세 (관세법 제94조·시행규칙 제45조②)" : "과세가격 × " + pct(r.dutyRate) + " = " + num(r.taxableValue * r.dutyRate / 100) + "원 → 10원 미만 절사"]);
    if (r.hasIct) rows.push(["개별소비세 + 교육세", won(r.ict + r.eduIct), r.ict > 0 ? "(" + num(r.taxableValue) + " + " + num(r.duty) + " − " + num(r.ictThreshold) + "×" + r.qty + ") = " + won(r.ictBase) + " × 20% = " + won(r.ict) + " · 교육세 = 개소세 × 30% = " + won(r.eduIct) : "1개당 기준가격 " + num(r.ictThreshold) + "원 이하 → 0원"]);
    if (r.liquorTaxRate > 0) rows.push(["주세 + 교육세", won(r.liquorTax + r.liquorEdu), "(과세가격 + 관세) × " + pct(r.liquorTaxRate) + " = " + won(r.liquorTax) + " · 교육세 = 주세 × " + pct(r.liquorEduRate) + " = " + won(r.liquorEdu) + (r.exempt ? " · 관세 0원 기준" : "")]);
    rows.push(["부가가치세", won(r.vat), r.exempt ? "면세 (부가가치세법 제27조 제6호 — 관세 면제 소액물품)" : (r.vatRate <= 0 ? "면제 (부가가치세법 제27조 제2호 도서 등)" : "(" + num(r.taxableValue) + (r.duty ? " + " + num(r.duty) : "") + (r.ict ? " + " + num(r.ict + r.eduIct) : "") + (r.liquorTax ? " + " + num(r.liquorTax + r.liquorEdu) : "") + ") × " + pct(r.vatRate) + " = " + won(r.vat))]);
    rows.push(["<strong>총 예상 납부세액</strong>", "<strong>" + won(r.totalTax) + "</strong>", "관세 + 개별소비세·교육세 + 주세·교육세 + 부가가치세 (세목별 10원 미만 절사)"]);
    rows.push(["<strong>실질 구매 총액</strong>", "<strong>" + won(r.grandTotal) + "</strong>", "물품가격 " + num(r.goodsKRW) + " + 국제 배송비 " + num(r.actualFreightKRW) + " + 세액 " + num(r.totalTax) + " (과세환율 환산, 카드사 환율·수수료 별도)"]);
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var cls = rows[i][0].indexOf("총 예상") >= 0 || rows[i][0].indexOf("실질 구매") >= 0 ? ' class="total-row"' : (rows[i][0].indexOf("과세가격") >= 0 ? ' class="base-row"' : '');
      html += "<tr" + cls + "><th>" + rows[i][0] + "</th><td class=\"num\">" + rows[i][1] + "</td><td class=\"note\">" + rows[i][2] + "</td></tr>";
    }
    $("flowBody").innerHTML = html;

    // ── 스택 막대 ──
    var segs = [
      { k: "물품가", v: r.goodsKRW, c: "#1d4ed8" },
      { k: "배송비", v: r.actualFreightKRW, c: "#0ea5e9" },
      { k: "관세", v: r.duty, c: "#f59e0b" },
      { k: "주세·개소세(+교육세)", v: r.ict + r.eduIct + r.liquorTax + r.liquorEdu, c: "#dc2626" },
      { k: "부가세", v: r.vat, c: "#10b981" }
    ];
    var total = 0, si;
    for (si = 0; si < segs.length; si++) total += segs[si].v;
    var bar = "", leg = "";
    for (si = 0; si < segs.length; si++) {
      if (segs[si].v <= 0) continue;
      var share = total > 0 ? segs[si].v / total * 100 : 0;
      bar += "<div class=\"seg\" style=\"width:" + share.toFixed(2) + "%;background:" + segs[si].c + "\" title=\"" + segs[si].k + " " + num(segs[si].v) + "원\">" + (share >= 12 ? segs[si].k + " " + Math.round(share) + "%" : "") + "</div>";
      leg += "<span><i style=\"background:" + segs[si].c + "\"></i>" + segs[si].k + " " + won(segs[si].v) + " (" + share.toFixed(1) + "%)</span>";
    }
    $("stackBar").innerHTML = bar;
    $("stackLegend").innerHTML = leg;
    $("taxDuty").textContent = won(r.duty);
    $("taxIct").textContent = won(r.ict + r.eduIct);
    $("taxLiquor").textContent = won(r.liquorTax + r.liquorEdu);
    $("taxVat").textContent = won(r.vat);
    $("taxTotal").textContent = won(r.totalTax) + " (" + r.effectiveRate + "%)";

    // ── FTA 비교 ──
    var fc = r.ftaCompare;
    if (r.dispatch === "us" && !r.exempt) {
      $("ftaBox").hidden = false;
      $("ftaLine").textContent = "같은 과세가격(" + won(r.taxableValue) + ")에 한미 FTA 협정세율 " + pct(fc.rate) + "을 적용하면 (미국 원산지·원산지증빙 충족 시):";
      $("ftaNow").textContent = "관세 " + won(r.duty) + " + 부가세 " + won(r.vat) + " = " + won(fc.totalNow);
      $("ftaAfter").textContent = "관세 " + won(fc.dutyFta) + " + 부가세 " + won(fc.vatFta) + " = " + won(fc.totalFta);
      $("ftaSave").textContent = (fc.saving > 0 ? "절감 " + won(fc.saving) : "절감액 없음") + (r.goodsUSD > 1000 ? " · $1,000 초과 → 원산지증명서 필요" : " · $1,000 이하 → 원산지증명서 제출 면제(구매영수증 등 확인)");
    } else { $("ftaBox").hidden = true; }

    // ── 품목별 세율 비교 표 ──
    var ch = "";
    for (var ci = 0; ci < r.compare.length; ci++) {
      var c = r.compare[ci];
      var sel = c.key === r.item;
      ch += "<tr" + (sel ? ' class="base-row"' : '') + "><th>" + ITEMS[c.key].label + (sel ? " <span class=\"badge\">선택</span>" : "") + "</th><td class=\"num\">" + pct(c.rate) + "</td><td class=\"num\">$" + c.thresholdUSD + "</td><td class=\"num\">" + (c.exempt ? "면세" : won(c.duty)) + "</td><td class=\"num\">" + (c.exempt ? "면세" : (ITEMS[c.key].vat ? won(c.vat) : "면제")) + "</td><td class=\"num\"><strong>" + won(c.total) + "</strong></td><td class=\"num\">" + won(c.grand) + "</td></tr>";
    }
    $("compareBody").innerHTML = ch;
    $("compareCap").textContent = "현재 입력: 물품가격 $" + num(r.goodsUSD) + " · 과세가격 " + won(r.taxableValue) + " · 과세환율 " + num(r.fx) + "원 · 발송국 " + (r.dispatch === "us" ? "미국" : "미국 외") + " · 수량·용량 기준과 주세·개별소비세는 제외한 관세+부가세 비교입니다.";
    $("compareCapture").textContent = "수량·용량 기준과 주세·개별소비세는 제외한 관세+부가세 비교입니다.";
  }

  function resultSummary(r) {
    var lines = [];
    lines.push("2026~2027 해외직구 관부가세 계산 결과 (기준일 2026-12-27)");
    lines.push("품목: " + ITEMS[r.item].label + " / 발송국: " + (r.dispatch === "us" ? "미국" : "미국 외") + " / 시나리오: " + (r.scenario === "fta" ? "한미 FTA 협정세율" : "일반"));
    lines.push("물품가격: $" + num(r.goodsUSD) + " (" + num(r.goodsKRW) + "원) / 면세 한도: $" + r.thresholdUSD + " (" + num(r.thresholdKRW) + "원) → " + (r.valueTest ? "이내" : "초과"));
    lines.push("과세가격: " + num(r.taxableValue) + "원 / 관세율: " + r.dutyRate + "% / 관세: " + num(r.duty) + "원");
    if (r.ict > 0) lines.push("개별소비세: " + num(r.ict) + "원 / 교육세: " + num(r.eduIct) + "원");
    if (r.liquorTax > 0) lines.push("주세: " + num(r.liquorTax) + "원 / 교육세: " + num(r.liquorEdu) + "원");
    lines.push("부가가치세: " + num(r.vat) + "원");
    lines.push("총 예상 납부세액: " + num(r.totalTax) + "원 / 실질 구매 총액: " + num(r.grandTotal) + "원");
    lines.push(r.exempt ? (r.totalTax === 0 ? "판정: 면세" : "판정: 관세·부가세 면세, 주세·교육세만 부과") : "판정: 과세");
    lines.push("참고용 모의 계산이며 세무·법률 자문이 아닙니다. 실제 세액은 통관 환율·품목분류(HS)·세관 심사에 따라 달라집니다.");
    return lines.join("\n");
  }

  function copyResult() {
    var text = resultSummary(lastResult);
    var done = function () { $("copyMsg").textContent = "복사됨"; setTimeout(function () { $("copyMsg").textContent = ""; }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function csvCell(v) { var s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csvRow(arr) { return arr.map(csvCell).join(","); }

  function downloadCsv() {
    var r = lastResult;
    var out = [];
    out.push(csvRow(["2026~2027 해외직구 관부가세 계산 결과 (기준일 2026-12-27)"]));
    out.push(csvRow(["항목", "값", "비고"]));
    out.push(csvRow(["품목", ITEMS[r.item].label, ""]));
    out.push(csvRow(["발송국", r.dispatch === "us" ? "미국" : "미국 외", ""]));
    out.push(csvRow(["시나리오", r.scenario === "fta" ? "한미 FTA 협정세율" : "일반", ""]));
    out.push(csvRow(["통화", r.currency, "과세환율 " + r.fx + "원"]));
    out.push(csvRow(["상품가(외화)", r.itemPrice, ""]));
    out.push(csvRow(["현지 판매세(외화)", r.salesTax, ""]));
    out.push(csvRow(["현지 배송비(외화)", r.domesticShip, ""]));
    out.push(csvRow(["물품가격(외화)", r.goodsForeign, "물품가 + 현지세금 + 현지배송비"]));
    out.push(csvRow(["물품가격(원)", r.goodsKRW, ""]));
    out.push(csvRow(["물품가격(USD 환산)", r.goodsUSD, ""]));
    out.push(csvRow(["면세 한도(USD)", r.thresholdUSD, r.thresholdReason]));
    out.push(csvRow(["면세 한도(원)", r.thresholdKRW, ""]));
    out.push(csvRow(["면세 한도 여유(원)", r.marginKRW, "음수 = 초과"]));
    out.push(csvRow(["국제 배송비(외화)", r.intlShip, r.useDeemedFreight ? "과세운임 " + r.deemedFreight + "원으로 대체" : ""]));
    out.push(csvRow(["과세가격(원)", r.taxableValue, ""]));
    out.push(csvRow(["관세율(%)", r.dutyRate, ""]));
    out.push(csvRow(["관세(원)", r.duty, ""]));
    out.push(csvRow(["개별소비세(원)", r.ict, ""]));
    out.push(csvRow(["개별소비세 교육세(원)", r.eduIct, ""]));
    out.push(csvRow(["주세(원)", r.liquorTax, ""]));
    out.push(csvRow(["주세 교육세(원)", r.liquorEdu, ""]));
    out.push(csvRow(["부가가치세(원)", r.vat, "세율 " + r.vatRate + "%"]));
    out.push(csvRow(["총 예상 납부세액(원)", r.totalTax, ""]));
    out.push(csvRow(["실질 구매 총액(원)", r.grandTotal, ""]));
    out.push(csvRow(["실효세율(%)", r.effectiveRate, ""]));
    out.push(csvRow(["판정", r.exempt ? (r.totalTax === 0 ? "면세" : "관세·부가세 면세(주세·교육세 과세)") : "과세", r.warnings.join("|")]));
    out.push("");
    out.push(csvRow(["품목별 세율 비교 (관세+부가세, 주세·개소세·수량 기준 제외)"]));
    out.push(csvRow(["품목", "관세율(%)", "면세한도(USD)", "면세여부", "관세(원)", "부가세(원)", "세액 합계(원)", "실질 구매 총액(원)"]));
    for (var i = 0; i < r.compare.length; i++) {
      var c = r.compare[i];
      out.push(csvRow([ITEMS[c.key].label, c.rate, c.thresholdUSD, c.exempt ? "면세" : "과세", c.duty, c.vat, c.total, c.grand]));
    }
    out.push("");
    out.push(csvRow(["참고용 모의 계산 — 세무·법률 자문 아님. 실제 세액은 통관 환율·품목분류(HS)·세관 심사에 따라 달라집니다."]));
    var blob = new Blob(["\uFEFF" + out.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    a.href = URL.createObjectURL(blob);
    a.download = "해외직구-관부가세-계산결과-" + stamp + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function init() {
    var presets = document.querySelectorAll(".btn-preset");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });

    var numericIds = ["itemPrice", "salesTax", "domesticShip", "intlShip", "deemedFreight", "qty", "perfumeMl", "liquorL", "customDutyRate", "customVatRate", "customLiquorTax", "customLiquorEdu", "customIctThreshold", "ftaRate", "combineExtraUSD"];
    for (var n = 0; n < numericIds.length; n++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", function () { render(); });
        el.addEventListener("change", function () { render(); });
      })(numericIds[n]);
    }
    $("fx").addEventListener("input", function () { render(); });
    $("currency").addEventListener("change", function () {
      var cur = $("currency").value;
      if (cur === "custom") { $("fx").value = String(FX.USD); }
      else { $("fx").value = String(FX[cur]); }
      syncVisibility();
      render();
    });
    $("item").addEventListener("change", function () {
      var it = ITEMS[$("item").value];
      $("listExcluded").checked = !!it.excluded;
      if (it.qtyLimit === "liquor") { $("qty").value = "1"; }
      syncVisibility();
      render();
    });
    $("dispatch").addEventListener("change", function () { render(); });
    $("scenario").addEventListener("change", function () { render(); });
    $("listExcluded").addEventListener("change", function () { render(); });
    $("useDeemedFreight").addEventListener("change", function () { syncVisibility(); render(); });
    $("combineActive").addEventListener("change", function () { syncVisibility(); render(); });
    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);
    $("copyBtn").addEventListener("click", copyResult);

    applyPreset(DEFAULT_PRESET);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(typeof window !== "undefined" ? window : globalThis);
