/* 2026 부가세·간이과세 계산기 — 계산 코어
   기준일 2026-12-15 · 부가가치세법(법률 제21065호, 시행 2026.1.2)·시행령(대통령령 제36133호, 시행 2026.4.1)
   모든 값은 브라우저 안에서만 계산되며 서버로 전송하지 않습니다. */
(function (global) {
  "use strict";

  var RULES = {
    vatRate: 0.10,                 // 부가가치세율 10% (법 제30조)
    simpleThreshold: 104000000,    // 간이과세 기준금액 1억 400만원 미만 (법 제61조①, 령 제109조①)
    simpleThresholdRent: 48000000, // 부동산임대업·과세유흥장소 4,800만원 미만
    exemptionThreshold: 48000000,  // 간이과세자 납부의무 면제 4,800만원 미만 (법 제69조①)
    purchaseCreditRate: 0.005,     // 간이과세자 매입세액 = 수취 공급대가 × 0.5% (법 제63조③1)
    cardCreditRate: 0.013,         // 신용카드매출전표등 발행세액공제 1.3% (2026.12.31까지, 법 제46조①3)
    cardCreditCap: 10000000,       // 연간 한도 1,000만원 (2026.12.31까지)
    cardCreditSalesLimit: 1000000000, // 직전 연도 공급가액 10억원 초과 개인사업자 제외 (령 제88조③)
    industries: [
      { key: "retail", label: "소매업 · 음식점업 · 재생용 재료수집 및 판매업", rate: 0.15 },
      { key: "manufacture", label: "제조업 · 농업 · 임업 및 어업 · 소화물 전문 운송업", rate: 0.20 },
      { key: "lodging", label: "숙박업", rate: 0.25 },
      { key: "build", label: "건설업 · 운수 및 창고업(소화물 전문 운송업 제외) · 정보통신업", rate: 0.30 },
      { key: "finance", label: "금융·보험 관련, 전문·과학 및 기술, 사업시설관리·임대, 부동산 관련 서비스업·부동산임대업", rate: 0.40 },
      { key: "etc", label: "그 밖의 서비스업", rate: 0.30 }
    ]
  };

  function num(v) {
    if (typeof v === "number") return isFinite(v) ? v : 0;
    if (!v) return 0;
    var n = Number(String(v).replace(/[^0-9.-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  function industryRate(key) {
    for (var i = 0; i < RULES.industries.length; i++) {
      if (RULES.industries[i].key === key) return RULES.industries[i].rate;
    }
    return 0.30;
  }

  // ① 일반과세자: 납부(환급)세액 = 매출세액 − 매입세액 − 신용카드 공제 − 예정고지 기납부세액
  function general(o) {
    o = o || {};
    var salesSupply = num(o.salesSupply);         // 과세 매출 공급가액
    var purchasesSupply = num(o.purchasesSupply); // 매입 공급가액 (세금계산서 수취)
    var cardSales = num(o.cardSales);             // 카드·현금영수증 결제받은 금액 (부가세 포함)
    var prevPaid = num(o.prevPaid);               // 예정고지로 이미 낸 세액
    var zeroRate = num(o.zeroRate);               // 영세율 매출 (참고)
    var exempt = num(o.exempt);                   // 면세 매출 (참고)
    var cardEligible = o.cardEligible !== false;  // 소비자 상대 업종·직전 공급가액 10억 이하

    var outputTax = Math.round(salesSupply * RULES.vatRate);
    var inputTax = Math.round(purchasesSupply * RULES.vatRate);
    var cardRaw = cardEligible ? Math.min(Math.round(cardSales * RULES.cardCreditRate), RULES.cardCreditCap) : 0;
    var beforeCard = outputTax - inputTax;
    var cardCredit = Math.max(0, Math.min(cardRaw, beforeCard > 0 ? beforeCard : 0));
    var net = outputTax - inputTax - cardCredit - prevPaid;
    return {
      outputTax: outputTax,
      inputTax: inputTax,
      cardRaw: cardRaw,
      cardCredit: cardCredit,
      cardCapped: cardRaw > cardCredit,
      beforeCard: beforeCard,
      prevPaid: prevPaid,
      net: net,
      payable: net > 0 ? net : 0,
      refundable: net < 0 ? -net : 0,
      zeroRate: zeroRate,
      exempt: exempt
    };
  }

  // ② 간이과세자: 납부세액 = (공급대가 × 업종 부가가치율 × 10%) − (수취 공급대가 × 0.5%) − 카드 공제 − 예정부과 기납부
  function simple(o) {
    o = o || {};
    var supplyTotal = num(o.supplyTotal);           // 연간 공급대가 (부가세 포함 매출)
    var rate = typeof o.industryRate === "number" ? o.industryRate : industryRate(o.industry);
    var purchaseIncluded = num(o.purchaseIncluded); // 세금계산서·카드매출전표 등 수취 공급대가
    var cardSales = num(o.cardSales);               // 카드·현금영수증 결제받은 금액 (부가세 포함)
    var prevAssessed = num(o.prevAssessed);         // 7월 예정부과로 이미 낸 세액
    var receiptIssuer = o.receiptIssuer !== false;  // 영수증 발급 대상(직전 공급대가 4,800만원 미만 등)
    var exemptCheck = num(o.annualSupplyForExemption);

    var outputTax = Math.round(supplyTotal * rate * RULES.vatRate);
    var inputTax = Math.round(purchaseIncluded * RULES.purchaseCreditRate);
    var cardRaw = receiptIssuer ? Math.min(Math.round(cardSales * RULES.cardCreditRate), RULES.cardCreditCap) : 0;
    var beforeCard = outputTax - inputTax;
    var cardCredit = Math.max(0, Math.min(cardRaw, beforeCard > 0 ? beforeCard : 0));
    var afterCredit = outputTax - inputTax - cardCredit - prevAssessed;
    var duty = afterCredit > 0 ? afterCredit : 0;
    var supplyForExemption = exemptCheck > 0 ? exemptCheck : supplyTotal;
    var exempted = supplyForExemption < RULES.exemptionThreshold;
    return {
      industryRate: rate,
      outputTax: outputTax,
      inputTax: inputTax,
      cardRaw: cardRaw,
      cardCredit: cardCredit,
      cardCapped: cardRaw > cardCredit,
      prevAssessed: prevAssessed,
      beforeCredit: afterCredit,
      duty: exempted ? 0 : duty,
      dutyBeforeExemption: duty,
      exempted: exempted,
      supplyForExemption: supplyForExemption,
      // 부가세 포함 매출에 대한 실효 부담률
      effectiveRate: supplyTotal > 0 ? (exempted ? 0 : duty) / supplyTotal : 0,
      isSimpleEligible: supplyTotal < RULES.simpleThreshold
    };
  }

  // ③ 공급대가 ↔ 공급가액
  function reverse(included) {
    var total = num(included);
    var supply = Math.round(total / (1 + RULES.vatRate)); // 공급대가 × 100/110
    return { total: total, supply: supply, tax: total - supply };
  }

  function addVat(supply) {
    var s = num(supply);
    var tax = Math.round(s * RULES.vatRate);
    return { supply: s, tax: tax, total: s + tax };
  }

  // ④ 일반과세자 vs 간이과세자 세부담 비교 (연간, 납부세액 기준)
  function compare(o) {
    o = o || {};
    var supplyTotal = num(o.supplyTotal);      // 연간 매출 공급대가 (부가세 포함)
    var purchaseIncluded = num(o.purchaseIncluded); // 연간 매입 공급대가 (부가세 포함)
    var rate = typeof o.industryRate === "number" ? o.industryRate : industryRate(o.industry);
    var generalSalesSupply = Math.round(supplyTotal / (1 + RULES.vatRate));
    var generalPurchaseSupply = Math.round(purchaseIncluded / (1 + RULES.vatRate));
    var gOutput = Math.round(generalSalesSupply * RULES.vatRate);
    var gInput = Math.round(generalPurchaseSupply * RULES.vatRate);
    var gNet = gOutput - gInput;
    var sOutput = Math.round(supplyTotal * rate * RULES.vatRate);
    var sInput = Math.round(purchaseIncluded * RULES.purchaseCreditRate);
    var sNet = sOutput - sInput;
    var sExempt = supplyTotal < RULES.exemptionThreshold;
    return {
      generalSalesSupply: generalSalesSupply,
      generalPurchaseSupply: generalPurchaseSupply,
      generalOutput: gOutput,
      generalInput: gInput,
      generalNet: gNet,
      simpleOutput: sOutput,
      simpleInput: sInput,
      simpleNet: sNet,
      simpleExempt: sExempt,
      simpleDuty: sExempt ? 0 : (sNet > 0 ? sNet : 0),
      diff: gNet - (sExempt ? 0 : Math.max(0, sNet)),
      cheaper: (sExempt ? 0 : Math.max(0, sNet)) < gNet ? "simple" : (gNet < (sExempt ? 0 : Math.max(0, sNet)) ? "general" : "same"),
      simpleEligible: supplyTotal < RULES.simpleThreshold
    };
  }

  global.VATCALC = {
    RULES: RULES,
    num: num,
    industryRate: industryRate,
    general: general,
    simple: simple,
    reverse: reverse,
    addVat: addVat,
    compare: compare
  };
})(window);
