/* 2026 중도퇴사자 연말정산 계산 코어
   기준일 2026-12-16.
   근거:
     소득세법 제134조②(퇴직자 퇴직하는 달 근로소득 지급 시 원천징수),
     제137조(근로소득세액의 연말정산·환급·미제출 시 본인 기본공제와 표준세액공제만·10만원 초과 분납),
     제138조(재취직자 합산 연말정산), 제140조(공제신고서),
     제143조①(중도퇴직자 원천징수영수증 교부), 제47조(근로소득공제), 제50조(기본공제),
     제55조(기본세율), 제59조(근로소득세액공제), 제59조의2(자녀세액공제),
     제59조의3(연금계좌세액공제), 제59조의4⑨(표준세액공제 13만원), 제73조(확정신고 예외),
     조세특례제한법 제95조의2(월세액 세액공제).
   브라우저 안에서만 계산하며 어떤 값도 전송하지 않는다. */
(function (global) {
  'use strict';

  var BASIC_PER_PERSON = 1500000;   // 제50조① 1명당 연 150만원
  var STD_CREDIT = 130000;          // 제59조의4⑨1호 연 13만원
  var INSTALLMENT_THRESHOLD = 100000; // 제137조④ 추가 납부세액 10만원 초과 → 2~4월 3회 분납
  var PENSION_PERSONAL_CAP = 6000000; // 제59조의3 연금저축계좌 연 600만원
  var PENSION_TOTAL_CAP = 9000000;    // 연금저축+퇴직연금(IRP) 합계 연 900만원
  var RENT_CAP = 10000000;            // 조특법 제95조의2 월세액 연 1,000만원 한도
  var RENT_GROSS_LIMIT = 80000000;    // 총급여 8천만원 이하
  var NP_RATE = 0.0475;               // 2026년 국민연금 근로자 부담률(추정용)
  var NP_BASE_MIN = 410000;
  var NP_BASE_MAX = 6590000;

  var TAX_TABLE = [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ];

  function numOr0(v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function floor10(v) { return Math.floor(v / 10) * 10; }
  function f10(v) { return Math.floor(v / 10) * 10; }
  function f1000(v) { return Math.floor(v / 1000) * 1000; }

  // 제47조① 근로소득공제 (총급여 기준, 한도 2,000만원)
  function earnedIncomeDeduction(s) {
    var d;
    if (s <= 5000000) d = 0.7 * s;
    else if (s <= 15000000) d = 3500000 + 0.4 * (s - 5000000);
    else if (s <= 45000000) d = 7500000 + 0.15 * (s - 15000000);
    else if (s <= 100000000) d = 12000000 + 0.05 * (s - 45000000);
    else d = 14750000 + 0.02 * (s - 100000000);
    return Math.min(d, 20000000, s);
  }

  // 제55조 기본세율
  function incomeTax(base) {
    if (base <= 0) return 0;
    for (var i = 0; i < TAX_TABLE.length; i++) {
      if (base <= TAX_TABLE[i][0]) return Math.max(0, base * TAX_TABLE[i][1] - TAX_TABLE[i][2]);
    }
    return 0;
  }
  function marginalRate(base) {
    for (var i = 0; i < TAX_TABLE.length; i++) {
      if (base <= TAX_TABLE[i][0]) return TAX_TABLE[i][1];
    }
    return 0.45;
  }

  // 제59조 근로소득세액공제 (산출세액 기준, 총급여 한도)
  function workTaxCredit(tax, gross) {
    if (tax <= 0) return 0;
    var raw = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.30;
    var cap;
    if (gross <= 33000000) cap = 740000;
    else if (gross <= 70000000) cap = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    else if (gross <= 120000000) cap = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    else cap = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    return Math.min(raw, cap);
  }

  // 제59조의2 자녀세액공제 (기본공제대상 자녀)
  function childTaxCredit(kids) {
    if (kids <= 0) return 0;
    if (kids === 1) return 250000;
    if (kids === 2) return 550000;
    return 550000 + (kids - 2) * 400000;
  }

  // 제59조의3 연금계좌세액공제 (연금저축+IRP 합산 900만원, 15%/12%)
  function pensionCredit(amount, gross) {
    var base = Math.min(Math.max(0, numOr0(amount)), PENSION_TOTAL_CAP);
    var rate = gross <= 55000000 ? 0.15 : 0.12;
    return { base: base, rate: rate, amount: Math.floor(base * rate) };
  }

  // 조세특례제한법 제95조의2 월세액 세액공제 (총급여 8천만원 이하, 연 1,000만원 한도, 17%/15%)
  function rentCredit(rentYear, gross) {
    if (gross > RENT_GROSS_LIMIT) return { base: 0, rate: 0, amount: 0 };
    var base = Math.min(Math.max(0, numOr0(rentYear)), RENT_CAP);
    var rate = gross <= 55000000 ? 0.17 : 0.15;
    return { base: base, rate: rate, amount: Math.floor(base * rate) };
  }

  // 국민연금보험료 소득공제 추정: 월 급여 기준(기준소득월액 상한 659만·하한 41만), 근로자 4.75%
  function estimateNationalPension(gross, months) {
    if (gross <= 0 || months <= 0) return 0;
    var monthly = gross / months;
    var base = Math.min(Math.max(f1000(monthly), NP_BASE_MIN), NP_BASE_MAX);
    var m = f10(base * NP_RATE);
    return m * months;
  }

  // 근로소득 간이세액표 산식 재현(월 원천징수 추정용 — 참고값)
  function withholdingSpecialDed(fam, s) {
    var b, r1, r3, r4;
    if (fam <= 1) { b = 3100000; r1 = 0.04; r3 = 0.015; r4 = 0.005; }
    else if (fam === 2) { b = 3600000; r1 = 0.04; r3 = 0.02; r4 = 0.01; }
    else { b = 5000000; r1 = 0.07; r3 = 0.05; r4 = 0.03; }
    var v;
    if (s <= 30000000) v = b + r1 * s;
    else if (s <= 45000000) v = b + r1 * s - 0.05 * (s - 30000000);
    else if (s <= 70000000) v = b + r3 * s;
    else v = b + r4 * s;
    if (fam >= 3) v += 0.04 * Math.max(0, s - 40000000);
    return v;
  }
  function withholdingCreditLimit(s) {
    if (s <= 55000000) return 660000;
    if (s <= 70000000) return Math.max(630000, 660000 - (s - 55000000) / 2);
    return Math.max(500000, 630000 - (s - 70000000) / 2);
  }
  function monthlyWithholding(taxableMonthly, fam) {
    if (taxableMonthly <= 0) return 0;
    var lo = Math.floor(taxableMonthly / 10000) * 10;
    var mid = (lo + lo + 10) * 500;
    var s = 12 * mid;
    var ed = earnedIncomeDeduction(s);
    var base = f1000(mid);
    var pen = 0.045 * 12 * Math.min(base, 4490000);
    var ti = Math.max(0, s - ed - 1500000 * fam - pen - withholdingSpecialDed(fam, s));
    var calc = incomeTax(ti);
    var raw = 0.55 * Math.min(calc, 500000) + 0.30 * Math.max(0, calc - 500000);
    var a = Math.max(0, calc - Math.min(raw, withholdingCreditLimit(s))) / 12;
    var a10 = f10(a);
    return a10 < 1000 ? 0 : a10;
  }
  function withholdingChildCredit(kids) {
    if (kids <= 0) return 0;
    if (kids === 1) return 20830;
    return 45830 + (kids - 2) * 33330;
  }

  function estimatePaid(gross, months, fam, kids) {
    if (gross <= 0 || months <= 0) return 0;
    var m = gross / months;
    var wh = Math.max(0, monthlyWithholding(m, fam) - withholdingChildCredit(kids));
    return wh * months;
  }

  /* inp: {
       myGross, myMonths, myPaid,           // 전 근무지(퇴직한 회사)
       reemp, newGross, newMonths, newPaid, // 재취업한 현 근무지
       fam, kids, pension, rent, extraCredit,
       submitted                            // 소득·세액 공제신고서 제출 여부
     } */
  function compute(inp) {
    var myGross = Math.max(0, numOr0(inp.myGross));
    var reemp = !!inp.reemp;
    var newGross = reemp ? Math.max(0, numOr0(inp.newGross)) : 0;
    var myMonths = Math.min(12, Math.max(1, Math.round(numOr0(inp.myMonths) || 12)));
    var newMonths = reemp ? Math.min(12, Math.max(1, Math.round(numOr0(inp.newMonths) || 1))) : 0;
    var gross = myGross + newGross;
    if (gross <= 0) return null;

    var fam = Math.min(10, Math.max(1, Math.round(numOr0(inp.fam) || 1)));
    var kids = Math.max(0, Math.round(numOr0(inp.kids)));
    var submitted = inp.submitted !== false;

    var earnedDed = Math.round(earnedIncomeDeduction(gross));
    var laborIncome = Math.max(0, gross - earnedDed);

    // 종합소득공제
    var basic = submitted ? BASIC_PER_PERSON * fam : BASIC_PER_PERSON; // 미제출: 본인분만
    var np = submitted
      ? estimateNationalPension(myGross, myMonths) + (reemp ? estimateNationalPension(newGross, newMonths) : 0)
      : 0;
    var otherDed = submitted ? Math.max(0, numOr0(inp.otherDed)) : 0; // 신용카드 등 그 밖의 소득공제(직접 입력)
    var totalIncomeDed = basic + np + otherDed;
    var taxBase = Math.max(0, laborIncome - totalIncomeDed);

    var tax = Math.floor(incomeTax(taxBase));

    // 세액공제
    var wc = submitted ? workTaxCredit(tax, gross) : workTaxCredit(tax, gross); // 근로소득세액공제는 신고서 없이도 적용
    var child = submitted ? childTaxCredit(kids) : 0;
    var pen = submitted ? pensionCredit(inp.pension, gross) : { base: 0, rate: 0, amount: 0 };
    var rent = submitted ? rentCredit(inp.rent, gross) : { base: 0, rate: 0, amount: 0 };
    var extra = submitted ? Math.max(0, numOr0(inp.extraCredit)) : 0;
    // 표준세액공제(제59조의4⑨1호): 특별세액공제·월세액 세액공제를 신청하지 않은 근로자에게 연 13만원.
    // 공제신고서를 내지 않은 경우에도 본인 기본공제와 함께 적용된다(제137조③).
    var hasSpecial = submitted && (rent.amount > 0 || extra > 0);
    var stdApplied = hasSpecial ? 0 : STD_CREDIT;

    var left = tax;
    function take(v) { var a = Math.max(0, Math.min(v, left)); left -= a; return a; }
    var applied = {
      work: take(wc),
      child: take(child),
      pension: take(pen.amount),
      rent: take(rent.amount),
      extra: take(extra),
      std: take(stdApplied)
    };
    var creditSum = applied.work + applied.child + applied.pension + applied.rent + applied.extra + applied.std;
    var national = Math.max(0, tax - creditSum);
    var local = floor10(national * 0.1);
    var decision = national + local;

    // 기납부세액: 입력값 우선, 없으면 간이세액표 산식으로 추정
    var myPaidGiven = numOr0(inp.myPaid) > 0;
    var newPaidGiven = reemp && numOr0(inp.newPaid) > 0;
    var paidMy = myPaidGiven ? Math.round(numOr0(inp.myPaid)) : estimatePaid(myGross, myMonths, fam, kids);
    var paidNew = reemp ? (newPaidGiven ? Math.round(numOr0(inp.newPaid)) : estimatePaid(newGross, newMonths, fam, kids)) : 0;
    var paidNational = paidMy + paidNew;
    var paidLocal = floor10(paidNational * 0.1);
    var paid = paidNational + paidLocal;

    var diff = paid - decision;                 // > 0 환급, < 0 추가 납부
    var refund = Math.max(0, diff);
    var additional = Math.max(0, -diff);
    var additionalNational = Math.max(0, national - paidNational); // 분납 판단은 소득세(국세) 기준
    var refundNational = Math.max(0, paidNational - national);

    var eligible = additionalNational > INSTALLMENT_THRESHOLD;
    var installment = {
      eligible: eligible,
      allowed: eligible && reemp,
      threshold: INSTALLMENT_THRESHOLD,
      months: 3,
      monthly: eligible ? Math.ceil(additionalNational / 3 / 10) * 10 : 0
    };

    // 공제신고서를 내지 않았을 때와 비교(제출 시 기준)
    var noSub = null;
    if (submitted) {
      var s2 = {};
      for (var k in inp) { if (Object.prototype.hasOwnProperty.call(inp, k)) s2[k] = inp[k]; }
      s2.submitted = false;
      var alt = compute(s2);
      if (alt) noSub = { decision: alt.decision, additional: alt.additional, refund: alt.refund };
    }

    return {
      gross: gross, myGross: myGross, newGross: newGross,
      reemp: reemp, myMonths: myMonths, newMonths: newMonths,
      earnedDed: earnedDed, laborIncome: laborIncome,
      basic: basic, np: Math.round(np), otherDed: otherDed, totalIncomeDed: totalIncomeDed,
      taxBase: taxBase, tax: tax, taxRate: marginalRate(taxBase),
      credit: applied, creditSum: creditSum, creditRaw: { work: wc, child: child, pension: pen.amount, rent: rent.amount, extra: extra, std: stdApplied },
      pension: pen, rent: rent,
      national: national, local: local, decision: decision,
      paidNational: paidNational, paidLocal: paidLocal, paid: paid,
      paidEstimated: !(myPaidGiven && (!reemp || newPaidGiven)),
      paidMy: paidMy, paidNew: paidNew,
      diff: diff, refund: refund, additional: additional,
      additionalNational: additionalNational, refundNational: refundNational,
      installment: installment,
      submitted: submitted, noSub: noSub
    };
  }

  global.MIDYEARTAX = {
    compute: compute,
    earnedIncomeDeduction: earnedIncomeDeduction,
    incomeTax: incomeTax,
    workTaxCredit: workTaxCredit,
    childTaxCredit: childTaxCredit,
    pensionCredit: pensionCredit,
    rentCredit: rentCredit,
    estimateNationalPension: estimateNationalPension,
    estimatePaid: estimatePaid,
    monthlyWithholding: monthlyWithholding,
    constants: {
      BASIC_PER_PERSON: BASIC_PER_PERSON, STD_CREDIT: STD_CREDIT,
      INSTALLMENT_THRESHOLD: INSTALLMENT_THRESHOLD, NP_RATE: NP_RATE
    }
  };
})(typeof window !== 'undefined' ? window : this);
