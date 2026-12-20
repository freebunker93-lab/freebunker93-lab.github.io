/* 2026 연말정산 표준세액공제 13만원 vs 특별소득·세액공제 유리 판정 계산기
   근거(1차 출처, 확인일 2026-12-20):
     - 소득세법 제59조의4 제9항(표준세액공제) [시행 2026. 1. 1.] [법률 제21221호, 2025. 12. 23., 일부개정]
       · ⑨1호: 근로소득이 있는 거주자로서 제6항(제1항~제4항 특별세액공제 신청), 제52조 제8항(특별소득공제 신청) 및
         「조세특례제한법」 제95조의2 제3항(월세액 세액공제 신청)에 따른 소득공제나 세액공제 신청을 하지 아니한 경우
         연 13만원.
       · ⑨2호: 종합소득이 있는 거주자(근로소득이 있는 자는 제외)로서 조특법 제122조의3 세액공제 신청을 하지 아니한 경우
         성실사업자 연 12만원, 그 외 연 7만원.
       · ⑩ 제1항부터 제9항까지의 규정에 따른 공제를 "특별세액공제"라 한다.
       · ① 보장성보험료 12%(장애인전용 15%), 각 연 100만원 한도
       · ② 의료비 15%(미숙아·선천성이상아 20%, 난임 30%), 일반 의료비는 총급여 3% 초과분·연 700만원 한도,
         본인·6세 이하·65세 이상·장애인 등은 한도 없음(2·3·4호는 3% 미달분 차감)
       · ③ 교육비 15%, 취학전·초·중·고 1명당 연 300만원, 대학생 1명당 연 900만원, 본인·장애인 특수교육비 한도 없음
       · ④ 기부금(특례·일반·종교단체) 15%, 1천만원 초과분 30%
       · ⑥ 제1항부터 제4항까지의 규정에 따른 공제는 해당 거주자가 대통령령으로 정하는 바에 따라 신청한 경우에 적용
     - 소득세법 제52조(특별소득공제) [시행 2026. 7. 1.] [법률 제21221호]
       · ① 건강보험료·고용보험료·노인장기요양보험료(근로자 부담분) 전액
       · ④ 주택임차차입금 원리금 상환액 40%, 조특법 제87조②(주택청약종합저축 40%·연 300만원 납입한도)와 합산 연 400만원 한도
       · ⑤·⑥ 장기주택저당차입금 이자상환액: 15년 이상 800만원(원칙) / 15년 이상 고정금리+비거치식 2,000만원 /
         15년 이상 고정금리 또는 비거치식 1,800만원 / 10년 이상 고정금리 또는 비거치식 600만원.
         제4항·조특법 제87조② 공제금액과 합산해 이 한도를 적용.
       · ⑧ 제1항·제4항·제5항 공제는 신청한 경우에 적용, 공제액이 합산과세되는 종합소득금액을 초과하면 초과분은 없는 것으로 함
       · ⑩ 제1항·제4항·제5항·제8항 공제를 "특별소득공제"라 한다
     - 소득세법 제51조의3(연금보험료공제) — 국민연금 등 공적연금 보험료는 표준세액공제와 무관(중복 가능)
     - 소득세법 제61조(세액감면액 및 세액공제액의 산출세액 초과 시 적용방법)
       · ① 제59조의4①~③ 및 조특법 제95조의2(월세) 세액공제는 산출세액 한도
       · ② 자녀·연금계좌·제59조의4(표준세액공제 포함)·조특법 제58조(고향사랑)·제76조(정치자금)·제88조의4⑬(우리사주)
         세액공제는 공제기준산출세액 한도
     - 소득세법 제47조(근로소득공제), 제50조(기본공제 1명당 150만원), 제55조(세율) [시행 2026. 7. 1.]
     - 조세특례제한법 제87조 제2항·제5항(주택청약종합저축 등 소득공제) [시행 2026. 9. 18.]
     - 조세특례제한법 제95조의2(월세액 세액공제) [시행 2026. 9. 18. 기준 현행]
       · 총급여 8,000만원 이하(종합소득금액 7,000만원 초과자 제외) 15%,
         총급여 5,500만원 이하(종합소득금액 4,500만원 초과자 제외) 17%, 월세액 연 1,000만원 한도
       · 2026년 신설: 세대주의 배우자 추가 공제, 기본공제대상 자녀·손자녀 3명 이상이면 100㎡ 이하
     - 국세청 「2026년 귀속 연말정산 종합 안내」·「원천징수의무자를 위한 2026년 연말정산 신고안내」
       (보험료 169~172쪽, 의료비·교육비 173~181쪽, 기부금 187~199쪽, 주택자금 107~122쪽, 월세 202~204쪽)
     - 국세청 국세상담센터 Q&A 「표준세액공제」 — 특별소득공제·특별세액공제·월세 세액공제를 신청하지 않은
       근로자에게 연 13만원, 하나라도 신청하면 중복 적용 불가, 유리한 쪽을 적용.
       고향사랑기부금(조특법 §58)·정치자금기부금(§76)·우리사주조합기부금(§88의4⑬) 세액공제는 표준세액공제와 중복 가능.
*/
(function () {
  'use strict';

  var STANDARD_CREDIT = 130000;   // 소득세법 §59의4⑨1호
  var STANDARD_BUSINESS = 120000; // §59의4⑨2호 가목 성실사업자
  var STANDARD_OTHER = 70000;     // §59의4⑨2호 나목
  var BASIC_PER_HEAD = 1500000;   // 기본공제 1명당 150만원 (§50①1호)
  var LOCAL_RATE = 0.10;          // 개인지방소득세 = 소득세액의 10%
  var INS_CAP = 1000000;          // 보장성보험료·장애인전용 각 연 100만원 한도
  var MEDICAL_CAP = 7000000;      // 그 외 부양가족 의료비 연 700만원 한도
  var EDU_LIMIT = 3000000;        // 취학전·초·중·고 1명당 연 300만원
  var COLLEGE_LIMIT = 9000000;    // 대학생 1명당 연 900만원
  var DONATION_KNEE = 10000000;   // 기부금 1천만원 초과분 30%
  var RENT_LIMIT = 10000000;      // 월세액 연 1,000만원 한도
  var SAVINGS_PAY_LIMIT = 3000000; // 주택청약종합저축 연 300만원 납입한도
  var SAVINGS_GROSS_LIMIT = 70000000; // 주택청약종합저축 총급여 7,000만원 이하
  var RENT_SAVINGS_LIMIT = 4000000;   // 임차차입금 + 청약저축 합산 연 400만원
  var MORTGAGE_LIMITS = {
    none: 0,
    both15: 20000000,   // 15년 이상 + 고정금리 + 비거치식 분할상환 (§52⑥1호)
    one15: 18000000,    // 15년 이상 + 고정금리 또는 비거치식 (§52⑥2호)
    base15: 8000000,    // 15년 이상 + 기타 (§52⑤ 단서 원칙)
    one10: 6000000      // 10년 이상 + 고정금리 또는 비거치식 (§52⑥3호)
  };

  // 종합소득세율 (소득세법 제55조①, 2026년)
  var TAX_BRACKETS = [
    { limit: 14000000, rate: 0.06, sub: 0, label: '1,400만원 이하' },
    { limit: 50000000, rate: 0.15, sub: 1260000, label: '1,400만원 초과 ~ 5,000만원' },
    { limit: 88000000, rate: 0.24, sub: 5760000, label: '5,000만원 초과 ~ 8,800만원' },
    { limit: 150000000, rate: 0.35, sub: 15440000, label: '8,800만원 초과 ~ 1.5억원' },
    { limit: 300000000, rate: 0.38, sub: 19940000, label: '1.5억원 초과 ~ 3억원' },
    { limit: 500000000, rate: 0.40, sub: 25940000, label: '3억원 초과 ~ 5억원' },
    { limit: 1000000000, rate: 0.42, sub: 35940000, label: '5억원 초과 ~ 10억원' },
    { limit: Infinity, rate: 0.45, sub: 65940000, label: '10억원 초과' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function comma(v) {
    return String(v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function toInt(v, dflt) {
    var n = parseInt(String(v == null ? '' : v).replace(/[^0-9-]/g, ''), 10);
    return isNaN(n) ? (dflt || 0) : n;
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  /* ── 근로소득공제 (소득세법 제47조) ─────────────────────────────── */
  function earnedIncomeDeduction(gross) {
    if (gross <= 0) return 0;
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(floorWon(d), 20000000);
  }

  /* ── 종합소득 산출세액 (소득세법 제55조) ─────────────────────────── */
  function incomeTaxFor(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxBase <= TAX_BRACKETS[i].limit) {
        return Math.max(0, floorWon(taxBase * TAX_BRACKETS[i].rate - TAX_BRACKETS[i].sub));
      }
    }
    return 0;
  }

  function bracketOf(taxBase) {
    var b = TAX_BRACKETS[0];
    if (taxBase <= 0) return { rate: TAX_BRACKETS[0].rate, label: '과세표준 없음', index: 0 };
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxBase <= TAX_BRACKETS[i].limit) { b = TAX_BRACKETS[i]; return { rate: b.rate, label: b.label, index: i }; }
    }
    return { rate: 0.45, label: '10억원 초과', index: 7 };
  }

  /* ── ② 특별소득공제 ─────────────────────────────────────────────── */
  function specialIncomeDeduction(inp, gross, earnedIncome) {
    var health = Math.max(0, toInt(inp.health, 0));
    var ltc = Math.max(0, toInt(inp.ltc, 0));
    var emp = Math.max(0, toInt(inp.emp, 0));
    var insurance = health + ltc + emp;

    // 주택청약종합저축 (조특법 §87②): 40%, 납입액 연 300만원 한도, 총급여 7,000만원 이하
    var savingsIn = Math.max(0, toInt(inp.savings, 0));
    var savingsEligible = inp.savingsEligible !== 'no';
    var savingsGrossOk = gross > 0 && gross <= SAVINGS_GROSS_LIMIT;
    var savingsPay = Math.min(savingsIn, SAVINGS_PAY_LIMIT);
    var savingsItem = (savingsEligible && savingsGrossOk) ? floorWon(savingsPay * 0.40) : 0;
    var savingsOverPay = Math.max(0, savingsIn - SAVINGS_PAY_LIMIT);

    // 주택임차차입금 원리금 상환액 (소득세법 §52④): 40%
    var rentLoanIn = Math.max(0, toInt(inp.rentLoan, 0));
    var rentLoanEligible = inp.rentLoanEligible !== 'no';
    var rentLoanItem = rentLoanEligible ? floorWon(rentLoanIn * 0.40) : 0;

    // 청약 + 임차 합산 연 400만원 한도 (조특법 §87⑤ — 청약 먼저 공제)
    var savingsApplied = Math.min(savingsItem, RENT_SAVINGS_LIMIT);
    var rentLoanApplied = Math.min(rentLoanItem, Math.max(0, RENT_SAVINGS_LIMIT - savingsApplied));
    var rentSavingsTotal = savingsApplied + rentLoanApplied;
    var rentSavingsRaw = savingsItem + rentLoanItem;
    var rentSavingsOver = rentSavingsRaw - rentSavingsTotal;

    // 장기주택저당차입금 이자상환액 (소득세법 §52⑤·⑥)
    var mortgageIn = Math.max(0, toInt(inp.mortgageInterest, 0));
    var mortgageEligible = inp.mortgageEligible !== 'no';
    var mType = inp.mortgageType && MORTGAGE_LIMITS.hasOwnProperty(inp.mortgageType) ? inp.mortgageType : 'none';
    var mortgageLimit = MORTGAGE_LIMITS[mType];
    var mortgageAvailable = Math.max(0, mortgageLimit - rentSavingsTotal);
    var mortgageItem = (mortgageEligible && mortgageLimit > 0) ? Math.min(mortgageIn, mortgageAvailable) : 0;
    var mortgageOver = (mortgageEligible && mortgageLimit > 0) ? Math.max(0, Math.min(mortgageIn, mortgageLimit) - mortgageItem) : 0;

    var raw = insurance + rentSavingsTotal + mortgageItem;
    var cappedByIncome = raw > earnedIncome;
    var applied = Math.min(raw, earnedIncome);

    return {
      health: health, ltc: ltc, emp: emp, insurance: insurance,
      savingsIn: savingsIn, savingsPay: savingsPay, savingsOverPay: savingsOverPay,
      savingsEligible: savingsEligible, savingsGrossOk: savingsGrossOk, savingsItem: savingsItem, savingsApplied: savingsApplied,
      rentLoanIn: rentLoanIn, rentLoanEligible: rentLoanEligible, rentLoanItem: rentLoanItem, rentLoanApplied: rentLoanApplied,
      rentSavingsRaw: rentSavingsRaw, rentSavingsTotal: rentSavingsTotal, rentSavingsOver: rentSavingsOver,
      mortgageIn: mortgageIn, mortgageEligible: mortgageEligible, mortgageType: mType, mortgageLimit: mortgageLimit,
      mortgageAvailable: mortgageAvailable, mortgageItem: mortgageItem, mortgageOver: mortgageOver,
      raw: raw, applied: applied, cappedByIncome: cappedByIncome
    };
  }

  /* ── ③ 특별세액공제 + 월세액 세액공제 ─────────────────────────────── */
  function specialTaxCredits(inp, gross) {
    // 보장성보험료 12% / 장애인전용 15%, 각 연 100만원 한도
    var lifeIn = Math.max(0, toInt(inp.lifeIns, 0));
    var lifeCap = Math.min(lifeIn, INS_CAP);
    var lifeCredit = floorWon(lifeCap * 0.12);
    var disIn = Math.max(0, toInt(inp.disabledIns, 0));
    var disCap = Math.min(disIn, INS_CAP);
    var disCredit = floorWon(disCap * 0.15);

    // 의료비: 총급여 3% 문턱을 일반 → 본인등 → 미숙아 → 난임 순서로 차감
    var threshold = Math.round(gross * 0.03);
    var general = Math.max(0, toInt(inp.mGeneral, 0));
    var selfGroup = Math.max(0, toInt(inp.mSelfGroup, 0));
    var preterm = Math.max(0, toInt(inp.mPreterm, 0));
    var infertility = Math.max(0, toInt(inp.mInfertility, 0));

    var rem = Math.max(0, threshold - general);
    var dGeneral = Math.min(Math.max(0, general - threshold), MEDICAL_CAP);
    var generalLimited = Math.max(0, general - threshold) > MEDICAL_CAP;
    var dSelf = Math.max(0, selfGroup - rem);
    rem = Math.max(0, rem - selfGroup);
    var dPreterm = Math.max(0, preterm - rem);
    rem = Math.max(0, rem - preterm);
    var dInfertility = Math.max(0, infertility - rem);

    var medCreditGeneral = floorWon(dGeneral * 0.15);
    var medCreditSelf = floorWon(dSelf * 0.15);
    var medCreditPreterm = floorWon(dPreterm * 0.20);
    var medCreditInfertility = floorWon(dInfertility * 0.30);
    var medicalCredit = medCreditGeneral + medCreditSelf + medCreditPreterm + medCreditInfertility;
    var medicalInputTotal = general + selfGroup + preterm + infertility;
    var medicalDeductibleTotal = dGeneral + dSelf + dPreterm + dInfertility;

    // 교육비 15%
    var eSelf = Math.max(0, toInt(inp.eSelf, 0));
    var ePreN = clamp(toInt(inp.ePreschoolN, 0), 0, 10);
    var ePre = Math.max(0, toInt(inp.ePreschool, 0));
    var ePreApplied = Math.min(ePre, EDU_LIMIT * ePreN);
    var eSchN = clamp(toInt(inp.eSchoolN, 0), 0, 10);
    var eSch = Math.max(0, toInt(inp.eSchool, 0));
    var eSchApplied = Math.min(eSch, EDU_LIMIT * eSchN);
    var eColN = clamp(toInt(inp.eCollegeN, 0), 0, 10);
    var eCol = Math.max(0, toInt(inp.eCollege, 0));
    var eColApplied = Math.min(eCol, COLLEGE_LIMIT * eColN);
    var eDis = Math.max(0, toInt(inp.eDisabled, 0));
    var eduAppliedTotal = eSelf + ePreApplied + eSchApplied + eColApplied + eDis;
    var eduInputTotal = eSelf + ePre + eSch + eCol + eDis;
    var eduCredit = floorWon(eduAppliedTotal * 0.15);
    var eduLimited = (ePre > ePreApplied) || (eSch > eSchApplied) || (eCol > eColApplied);

    // 기부금 (특례·일반·종교단체): 15%, 1천만원 초과분 30%
    var donationIn = Math.max(0, toInt(inp.donation, 0));
    var donationLow = Math.min(donationIn, DONATION_KNEE);
    var donationHigh = Math.max(0, donationIn - DONATION_KNEE);
    var donationCredit = floorWon(donationLow * 0.15 + donationHigh * 0.30);

    // 월세액 세액공제 (조특법 §95의2): 17%(총급여 5,500만 이하) / 15%(~8,000만), 월세 연 1,000만원 한도
    var rentIn = Math.max(0, toInt(inp.monthlyRent, 0));
    var rentEligible = inp.rentEligible === 'yes';
    var rentGrossOk = gross > 0 && gross <= 80000000;
    var rentCapped = Math.min(rentIn, RENT_LIMIT);
    var rentOver = Math.max(0, rentIn - RENT_LIMIT);
    var rentRate = gross > 0 && gross <= 55000000 ? 0.17 : 0.15;
    var rentCredit = (rentEligible && rentGrossOk) ? floorWon(rentCapped * rentRate) : 0;

    return {
      lifeIn: lifeIn, lifeCap: lifeCap, lifeCredit: lifeCredit,
      disIn: disIn, disCap: disCap, disCredit: disCredit,
      threshold: threshold,
      mGeneral: general, mSelfGroup: selfGroup, mPreterm: preterm, mInfertility: infertility,
      medicalInputTotal: medicalInputTotal, medicalDeductibleTotal: medicalDeductibleTotal,
      dGeneral: dGeneral, dSelf: dSelf, dPreterm: dPreterm, dInfertility: dInfertility,
      medicalCreditGeneral: medCreditGeneral, medicalCreditSelf: medCreditSelf,
      medicalCreditPreterm: medCreditPreterm, medicalCreditInfertility: medCreditInfertility,
      medicalCredit: medicalCredit, generalLimited: generalLimited,
      eSelf: eSelf, ePre: ePre, ePreN: ePreN, ePreApplied: ePreApplied,
      eSch: eSch, eSchN: eSchN, eSchApplied: eSchApplied,
      eCol: eCol, eColN: eColN, eColApplied: eColApplied, eDis: eDis,
      eduInputTotal: eduInputTotal, eduAppliedTotal: eduAppliedTotal, eduCredit: eduCredit, eduLimited: eduLimited,
      donationIn: donationIn, donationLow: donationLow, donationHigh: donationHigh, donationCredit: donationCredit,
      rentIn: rentIn, rentEligible: rentEligible, rentGrossOk: rentGrossOk, rentCapped: rentCapped,
      rentOver: rentOver, rentRate: rentRate, rentCredit: rentCredit
    };
  }

  /* ── 전체 계산 ──────────────────────────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var gross = Math.max(0, toInt(inp.gross, 0));
    var heads = clamp(toInt(inp.basicHeads, 1), 1, 10);
    var pension = Math.max(0, toInt(inp.pension, 0));
    var otherDed = Math.max(0, toInt(inp.otherDeduction, 0));
    var manualBase = toInt(inp.taxBaseManual, 0);

    var earnedDed = earnedIncomeDeduction(gross);
    var earnedIncome = Math.max(0, gross - earnedDed);
    var basicDed = heads * BASIC_PER_HEAD;
    var taxBaseEst = Math.max(0, earnedIncome - basicDed - pension - otherDed);
    var taxBaseBefore = manualBase > 0 ? manualBase : taxBaseEst;
    var taxBaseSource = manualBase > 0 ? 'manual' : 'auto';
    var taxBefore = incomeTaxFor(taxBaseBefore);
    var bracket = bracketOf(taxBaseBefore);

    var inc = specialIncomeDeduction(inp, gross, earnedIncome);
    var cred = specialTaxCredits(inp, gross);

    // 항목별 공제 안: 특별소득공제 후 과세표준·산출세액
    var taxBaseAfter = Math.max(0, taxBaseBefore - inc.applied);
    var taxAfter = incomeTaxFor(taxBaseAfter);
    var deductionApplied = taxBaseBefore - taxBaseAfter;          // 실제 반영된 특별소득공제
    var deductionSaving = taxBefore - taxAfter;

    // 세액공제 한도 (소득세법 §61①: 제59조의4①~③ + 조특법 §95의2 → 산출세액 한도)
    // ① 그룹(보장성보험·의료비·교육비·월세) → ② 그룹(기부금) 순서로 남은 산출세액 한도 적용
    var nonRentRaw = cred.lifeCredit + cred.disCredit + cred.medicalCredit + cred.eduCredit;
    var appliedNonRent = Math.min(nonRentRaw, taxAfter);
    var remCredit = taxAfter - appliedNonRent;
    var appliedRent = Math.min(cred.rentCredit, remCredit);
    remCredit -= appliedRent;
    var group1Raw = nonRentRaw + cred.rentCredit;
    var group1Applied = appliedNonRent + appliedRent;
    // §61②: 기부금(제59조의4④)은 남은 산출세액 한도 — 표준세액공제와는 택일이므로 항목별 안에서만 계상
    var group2Raw = cred.donationCredit;
    var group2Applied = Math.min(group2Raw, remCredit);
    var creditsRaw = group1Raw + group2Raw;
    var creditsApplied = group1Applied + group2Applied;
    var creditsCapped = creditsRaw > creditsApplied;

    var savingB = deductionSaving + creditsApplied;
    var savingBLocal = floorWon(savingB * LOCAL_RATE);
    var savingBTotal = savingB + savingBLocal;

    // 표준세액공제 안: 13만원(산출세액 한도)
    var standardCredit = Math.min(STANDARD_CREDIT, taxBefore);
    var standardCapped = taxBefore < STANDARD_CREDIT;
    var savingA = standardCredit;
    var savingALocal = floorWon(savingA * LOCAL_RATE);
    var savingATotal = savingA + savingALocal;

    var diff = savingBTotal - savingATotal;
    var diffTaxOnly = savingB - savingA;
    var winner = diff > 0 ? 'item' : (diff < 0 ? 'standard' : 'tie');
    var gapTotal = Math.abs(diff);
    var needExtraCredit = winner === 'standard' ? Math.ceil(gapTotal / (1 + LOCAL_RATE)) : 0;
    var needExtraIncomeDeduction = (winner === 'standard' && bracket.rate > 0) ? Math.ceil(needExtraCredit / bracket.rate) : 0;

    return {
      gross: gross, heads: heads, pension: pension, otherDed: otherDed,
      earnedDed: earnedDed, earnedIncome: earnedIncome, basicDed: basicDed,
      taxBaseEst: taxBaseEst, taxBaseBefore: taxBaseBefore, taxBaseSource: taxBaseSource,
      taxBefore: taxBefore, bracket: bracket,
      inc: inc, cred: cred,
      taxBaseAfter: taxBaseAfter, taxAfter: taxAfter,
      deductionApplied: deductionApplied, deductionSaving: deductionSaving,
      nonRentRaw: nonRentRaw, appliedNonRent: appliedNonRent, appliedRent: appliedRent,
      group1Raw: group1Raw, group1Applied: group1Applied, group2Raw: group2Raw, group2Applied: group2Applied,
      creditsRaw: creditsRaw, creditsApplied: creditsApplied, creditsCapped: creditsCapped,
      savingA: savingA, savingALocal: savingALocal, savingATotal: savingATotal, standardCapped: standardCapped,
      savingB: savingB, savingBLocal: savingBLocal, savingBTotal: savingBTotal,
      diff: diff, diffTaxOnly: diffTaxOnly, winner: winner, gapTotal: gapTotal,
      needExtraCredit: needExtraCredit, needExtraIncomeDeduction: needExtraIncomeDeduction
    };
  }

  /* ── 화면 출력 ──────────────────────────────────────────────────── */
  var el = function (id) { return document.getElementById(id); };
  function setText(id, text) { var e = el(id); if (e) e.textContent = text; }
  function setHTML(id, html) { var e = el(id); if (e) e.innerHTML = html; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function readAll() {
    var ids = ['gross', 'basicHeads', 'pension', 'otherDeduction', 'taxBaseManual',
      'health', 'ltc', 'emp', 'savings', 'savingsEligible', 'rentLoan', 'rentLoanEligible',
      'mortgageInterest', 'mortgageEligible', 'mortgageType',
      'lifeIns', 'disabledIns', 'mGeneral', 'mSelfGroup', 'mPreterm', 'mInfertility',
      'eSelf', 'ePreschool', 'ePreschoolN', 'eSchool', 'eSchoolN', 'eCollege', 'eCollegeN', 'eDisabled',
      'donation', 'monthlyRent', 'rentEligible'];
    var inp = {};
    ids.forEach(function (id) { var e = el(id); if (e) inp[id] = e.value; });
    return inp;
  }

  function pct(r) { return Math.round(r * 100) + '%'; }

  function render() {
    if (!el('gross')) return;
    var inp = readAll();
    var r = compute(inp);

    // ── 결과 히어로 ──
    if (r.winner === 'item') {
      setText('bigVerdict', '항목별 공제가 유리합니다');
      setText('bigSub', '표준세액공제 대신 특별소득·세액공제(월세 포함)를 신청하면 지방소득세까지 합해 '
        + won(r.gapTotal) + ' 더 절세됩니다. (' + won(r.savingATotal) + ' → ' + won(r.savingBTotal) + ')');
      el('bigVerdict').className = 'big win-item';
    } else if (r.winner === 'standard') {
      setText('bigVerdict', '표준세액공제가 유리합니다');
      setText('bigSub', '항목별 공제를 포기하고 표준세액공제 13만원을 받는 편이 지방소득세까지 합해 '
        + won(r.gapTotal) + ' 더 절세됩니다. (' + won(r.savingBTotal) + ' → ' + won(r.savingATotal) + ')');
      el('bigVerdict').className = 'big win-standard';
    } else {
      setText('bigVerdict', '두 방식의 절세액이 같습니다');
      setText('bigSub', '표준세액공제와 항목별 공제의 절세액이 모두 ' + won(r.savingATotal) + '으로 같습니다.');
      el('bigVerdict').className = 'big win-tie';
    }
    setText('miniA', won(r.savingATotal));
    setText('miniB', won(r.savingBTotal));
    setText('miniDiff', (r.diff > 0 ? '+' : '') + won(r.diff));
    setText('miniRate', pct(r.bracket.rate) + ' 구간');
    setText('estimateInfo', r.taxBaseSource === 'manual'
      ? '과세표준 직접 입력(' + won(r.taxBaseBefore) + ') 사용 중 · 산출세액 ' + won(r.taxBefore) + ' (한계세율 ' + pct(r.bracket.rate) + ' 구간)'
      : '추정 과세표준 ' + won(r.taxBaseBefore) + ' → 산출세액 ' + won(r.taxBefore) + ' (한계세율 ' + pct(r.bracket.rate) + ' 구간, ' + r.bracket.label + ')');

    // ── 판정 문구 ──
    var v = el('verdictTop');
    if (v) {
      var lines = [];
      if (r.taxBefore <= 0) {
        lines.push('<strong>산출세액이 0원으로 추정되어 두 방식 모두 절세 효과가 0원입니다.</strong> 총급여·과세표준을 확인하거나 과세표준을 직접 입력하세요.');
      } else if (r.winner === 'item') {
        lines.push('<strong>항목별 공제를 신청하세요 — 표준세액공제보다 ' + won(r.gapTotal) + ' 더 유리합니다.</strong> '
          + '특별소득공제 ' + won(r.inc.applied) + '으로 소득세 ' + won(r.deductionSaving) + '이 줄고, '
          + '특별세액·월세 세액공제 ' + won(r.creditsApplied) + '만큼 소득세가 더 줄어듭니다(지방소득세 10% 별도). '
          + '항목을 하나라도 신청하면 표준세액공제 13만원은 통째로 받을 수 없으므로, 합계가 13만원을 넘는지 이 계산기로 확인하세요.');
      } else if (r.winner === 'standard') {
        lines.push('<strong>표준세액공제 13만원을 받는 편이 ' + won(r.gapTotal) + ' 더 유리합니다.</strong> '
          + '항목별 공제(특별소득공제 절세 ' + won(r.deductionSaving) + ' + 세액공제 ' + won(r.creditsApplied)
          + ')이 표준세액공제 13만원보다 작습니다. 특별소득공제·특별세액공제·월세액 세액공제를 신청하지 않으면 표준세액공제가 적용됩니다.');
        if (r.needExtraCredit > 0) {
          lines.push('표준세액공제를 포기하고 항목별로 가려면 <strong>세액공제를 ' + won(r.needExtraCredit) + ' 더</strong>'
            + (r.bracket.rate > 0 && r.needExtraIncomeDeduction > 0
              ? ' 또는 한계세율 ' + pct(r.bracket.rate) + ' 기준 <strong>특별소득공제 ' + won(r.needExtraIncomeDeduction) + '을 더</strong>'
              : '')
            + ' 챙겨야 유리해집니다.');
        }
      } else {
        lines.push('<strong>두 방식의 절세액이 같습니다.</strong> 표준세액공제 ' + won(r.savingATotal) + '과 항목별 공제 ' + won(r.savingBTotal) + '이 같습니다.');
      }
      if (r.standardCapped) lines.push('산출세액(' + won(r.taxBefore) + ')이 13만원보다 작아 표준세액공제는 산출세액 한도(' + won(r.savingA) + ')까지만 적용됩니다.');
      if (r.creditsCapped) lines.push('항목별 세액공제 합계 ' + won(r.creditsRaw) + '원이 산출세액 한도를 넘어 ' + won(r.creditsApplied) + '만 반영했습니다(소득세법 제61조).');
      if (r.inc.cappedByIncome) lines.push('특별소득공제가 종합소득금액을 넘어 ' + won(r.inc.applied) + '까지만 반영했습니다(소득세법 제52조 제8항).');
      v.innerHTML = lines.join(' ');
      v.className = 'verdict ' + (r.winner === 'item' ? 'ok' : (r.winner === 'standard' ? 'warn' : ''));
    }

    // ── 두 안 비교 표 ──
    var tb = el('detailBody');
    if (tb) {
      var rows = [];
      function row(label, a, b, note) {
        rows.push('<tr><th>' + label + '</th><td class="num">' + a + '</td><td class="num">' + b + '</td><td class="muted">' + note + '</td></tr>');
      }
      row('특별소득공제', '0원', won(r.deductionApplied), '건강·장기요양·고용보험료 + 주택자금(청약·임차차입·장기주택저당)');
      row('과세표준', won(r.taxBaseBefore), won(r.taxBaseAfter), '특별소득공제만 반영한 추정 과세표준');
      row('산출세액', won(r.taxBefore), won(r.taxAfter), '소득세법 제55조 세율');
      row('특별세액공제 (보장성·의료·교육)', '0원', won(r.appliedNonRent), '제59조의4①~③ — 산출세액 한도 적용');
      row('기부금 세액공제 (특례·일반·종교)', '0원', won(r.group2Applied), '제59조의4④ — 15% / 1천만원 초과분 30%');
      row('월세액 세액공제', '0원', won(r.appliedRent), '조특법 제95조의2 — 신청하면 표준세액공제 불가');
      row('표준세액공제', won(r.savingA), '0원', '산출세액 한도 · 항목별 공제를 하나라도 신청하면 받을 수 없음');
      row('세액공제 반영 합계', won(r.savingA), won(r.creditsApplied), r.creditsCapped ? '산출세액 한도 적용' : '산출세액 한도 이내');
      rows.push('<tr class="total-row"><th>소득세 절감</th><td class="num">' + won(r.savingA) + '</td><td class="num">' + won(r.savingB) + '</td><td class="muted">산출세액 감소분</td></tr>');
      rows.push('<tr class="total-row"><th>지방소득세 10% 포함 절세</th><td class="num">' + won(r.savingATotal) + '</td><td class="num">' + won(r.savingBTotal) + '</td><td class="muted">' + (r.diff > 0 ? '항목별 +' : (r.diff < 0 ? '표준 +' : '동일 ')) + won(Math.abs(r.diff)) + '</td></tr>');
      tb.innerHTML = rows.join('');
    }

    // ── 항목별 공제 명세 ──
    var ib = el('itemBody');
    if (ib) {
      var ir = [];
      function irow(label, input, applied, credit, note) {
        ir.push('<tr><th>' + label + '</th><td class="num">' + input + '</td><td class="num">' + applied + '</td><td class="num">' + credit + '</td><td class="muted">' + note + '</td></tr>');
      }
      irow('건강보험료', won(r.inc.health), won(r.inc.health), '—', '근로자 부담분 전액 소득공제 (제52조①)');
      irow('노인장기요양보험료', won(r.inc.ltc), won(r.inc.ltc), '—', '근로자 부담분 전액 소득공제 (제52조①)');
      irow('고용보험료', won(r.inc.emp), won(r.inc.emp), '—', '근로자 부담분 전액 소득공제 (제52조①)');
      irow('주택청약종합저축', won(r.inc.savingsIn), won(r.inc.savingsApplied), '—',
        (!r.inc.savingsEligible ? '요건 미충족 선택' : (!r.inc.savingsGrossOk ? '총급여 7,000만원 초과로 제외' : '납입액 40% · 납입한도 300만원 → 최대 120만원')));
      irow('주택임차차입금 원리금', won(r.inc.rentLoanIn), won(r.inc.rentLoanApplied), '—',
        (!r.inc.rentLoanEligible ? '요건 미충족 선택' : '상환액 40% · 청약과 합산 400만원 한도'));
      irow('장기주택저당차입금 이자', won(r.inc.mortgageIn), won(r.inc.mortgageItem), '—',
        r.inc.mortgageType === 'none' ? '대출 유형 없음'
          : (!r.inc.mortgageEligible ? '요건 미충족 선택' : '한도 ' + won(r.inc.mortgageLimit) + ' − 청약·임차 ' + won(r.inc.rentSavingsTotal) + ' = ' + won(r.inc.mortgageAvailable)));
      ir.push('<tr class="total-row"><th>특별소득공제 합계</th><td class="num">—</td><td class="num">' + won(r.inc.applied) + '</td><td class="num">—</td><td class="muted">한계세율 ' + pct(r.bracket.rate) + ' 적용 시 소득세 ' + won(r.deductionSaving) + ' 절감'
        + (r.inc.rentSavingsOver > 0 ? ' · 400만원 한도 초과 ' + won(r.inc.rentSavingsOver) + ' 제외' : '') + '</td></tr>');
      irow('보장성보험료', won(r.cred.lifeIn), won(r.cred.lifeCap), won(r.cred.lifeCredit), '12% · 연 100만원 한도');
      irow('장애인전용보장성보험료', won(r.cred.disIn), won(r.cred.disCap), won(r.cred.disCredit), '15% · 연 100만원 한도');
      irow('의료비 (그 외 부양가족)', won(r.cred.mGeneral), won(r.cred.dGeneral), won(r.cred.medicalCreditGeneral),
        '총급여 3%(' + won(r.cred.threshold) + ') 초과분 · 15% · 연 700만원 한도' + (r.cred.generalLimited ? ' (한도 적용)' : ''));
      irow('의료비 (본인·6세 이하·65세 이상·장애인)', won(r.cred.mSelfGroup), won(r.cred.dSelf), won(r.cred.medicalCreditSelf), '한도 없음 · 15% · 남은 3% 문턱 차감');
      irow('의료비 (미숙아·선천성이상아)', won(r.cred.mPreterm), won(r.cred.dPreterm), won(r.cred.medicalCreditPreterm), '20% · 남은 3% 문턱 차감');
      irow('의료비 (난임시술비)', won(r.cred.mInfertility), won(r.cred.dInfertility), won(r.cred.medicalCreditInfertility), '30% · 남은 3% 문턱 차감');
      irow('교육비', won(r.cred.eduInputTotal), won(r.cred.eduAppliedTotal), won(r.cred.eduCredit),
        '15% · 취학전·초중고 1명당 300만원 · 대학생 1명당 900만원' + (r.cred.eduLimited ? ' (1명당 한도 적용)' : ''));
      irow('기부금 (특례·일반·종교단체)', won(r.cred.donationIn), won(r.cred.donationLow + r.cred.donationHigh), won(r.cred.donationCredit), '15% · 1천만원 초과분 30% · 한도 적용 후 금액 입력');
      irow('월세액 세액공제', won(r.cred.rentIn), won(r.cred.rentCapped), won(r.cred.rentCredit),
        (r.cred.rentEligible ? (r.cred.rentGrossOk ? pct(r.cred.rentRate) + ' · 연 1,000만원 한도' : '총급여 8,000만원 초과로 제외') : '요건 미충족 선택'));
      ir.push('<tr class="total-row"><th>세액공제 합계 (반영)</th><td class="num">—</td><td class="num">—</td><td class="num">' + won(r.creditsApplied) + '</td><td class="muted">'
        + (r.creditsCapped ? '산출세액 한도 초과분 ' + won(r.creditsRaw - r.creditsApplied) + ' 소멸' : '산출세액 한도 이내') + '</td></tr>');
      ib.innerHTML = ir.join('');
    }
  }

  /* ── 프리셋 ─────────────────────────────────────────────────────── */
  var PRESETS = {
    office: {
      gross: '50,000,000', basicHeads: '1', pension: '2,375,000', otherDeduction: '0', taxBaseManual: '',
      health: '1,797,500', ltc: '236,192', emp: '450,000', savings: '0', savingsEligible: 'yes',
      rentLoan: '0', rentLoanEligible: 'yes', mortgageInterest: '0', mortgageEligible: 'yes', mortgageType: 'none',
      lifeIns: '500,000', disabledIns: '0', mGeneral: '2,000,000', mSelfGroup: '0', mPreterm: '0', mInfertility: '0',
      eSelf: '0', ePreschool: '0', ePreschoolN: '0', eSchool: '0', eSchoolN: '0', eCollege: '0', eCollegeN: '0', eDisabled: '0',
      donation: '0', monthlyRent: '0', rentEligible: 'no'
    },
    fresh: {
      gross: '25,000,000', basicHeads: '1', pension: '1,187,500', otherDeduction: '0', taxBaseManual: '',
      health: '898,750', ltc: '118,096', emp: '225,000', savings: '0', savingsEligible: 'yes',
      rentLoan: '0', rentLoanEligible: 'yes', mortgageInterest: '0', mortgageEligible: 'yes', mortgageType: 'none',
      lifeIns: '300,000', disabledIns: '0', mGeneral: '0', mSelfGroup: '0', mPreterm: '0', mInfertility: '0',
      eSelf: '0', ePreschool: '0', ePreschoolN: '0', eSchool: '0', eSchoolN: '0', eCollege: '0', eCollegeN: '0', eDisabled: '0',
      donation: '0', monthlyRent: '0', rentEligible: 'no'
    },
    high: {
      gross: '68,000,000', basicHeads: '2', pension: '3,230,000', otherDeduction: '0', taxBaseManual: '',
      health: '2,444,600', ltc: '321,220', emp: '612,000', savings: '3,000,000', savingsEligible: 'yes',
      rentLoan: '0', rentLoanEligible: 'yes', mortgageInterest: '12,000,000', mortgageEligible: 'yes', mortgageType: 'both15',
      lifeIns: '1,000,000', disabledIns: '0', mGeneral: '3,000,000', mSelfGroup: '0', mPreterm: '0', mInfertility: '0',
      eSelf: '0', ePreschool: '0', ePreschoolN: '0', eSchool: '3,000,000', eSchoolN: '1', eCollege: '0', eCollegeN: '0', eDisabled: '0',
      donation: '1,000,000', monthlyRent: '0', rentEligible: 'no'
    },
    renter: {
      gross: '40,000,000', basicHeads: '1', pension: '1,900,000', otherDeduction: '0', taxBaseManual: '',
      health: '1,438,000', ltc: '188,953', emp: '360,000', savings: '0', savingsEligible: 'yes',
      rentLoan: '0', rentLoanEligible: 'yes', mortgageInterest: '0', mortgageEligible: 'yes', mortgageType: 'none',
      lifeIns: '0', disabledIns: '0', mGeneral: '0', mSelfGroup: '0', mPreterm: '0', mInfertility: '0',
      eSelf: '0', ePreschool: '0', ePreschoolN: '0', eSchool: '0', eSchoolN: '0', eCollege: '0', eCollegeN: '0', eDisabled: '0',
      donation: '0', monthlyRent: '8,000,000', rentEligible: 'yes'
    }
  };

  function setValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (e) e.value = obj[id];
    });
    render();
  }
  function applyPreset(name) {
    var p = PRESETS[name] || PRESETS.office;
    setValues(p);
  }

  function bindMoneyInputs() {
    var inputs = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('blur', function () { inp.value = comma(inp.value); render(); });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos != null && after !== before) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
        }
        render();
      });
    });
  }

  function bindChips() {
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        render();
      });
    });
  }

  function bindControls() {
    var selectIds = ['basicHeads', 'savingsEligible', 'rentLoanEligible', 'mortgageEligible', 'mortgageType',
      'ePreschoolN', 'eSchoolN', 'eCollegeN', 'rentEligible'];
    selectIds.forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { applyPreset('office'); });
  }

  function init() {
    if (!el('gross')) return;
    bindMoneyInputs();
    bindChips();
    bindControls();
    applyPreset('office');
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__yearendStandardCalc = {
    compute: compute,
    earnedIncomeDeduction: earnedIncomeDeduction,
    incomeTaxFor: incomeTaxFor,
    bracketOf: bracketOf,
    specialIncomeDeduction: specialIncomeDeduction,
    specialTaxCredits: specialTaxCredits,
    won: won,
    PRESETS: PRESETS,
    CONST: {
      STANDARD_CREDIT: STANDARD_CREDIT, STANDARD_BUSINESS: STANDARD_BUSINESS, STANDARD_OTHER: STANDARD_OTHER,
      BASIC_PER_HEAD: BASIC_PER_HEAD, LOCAL_RATE: LOCAL_RATE, INS_CAP: INS_CAP, MEDICAL_CAP: MEDICAL_CAP,
      EDU_LIMIT: EDU_LIMIT, COLLEGE_LIMIT: COLLEGE_LIMIT, DONATION_KNEE: DONATION_KNEE, RENT_LIMIT: RENT_LIMIT,
      SAVINGS_PAY_LIMIT: SAVINGS_PAY_LIMIT, SAVINGS_GROSS_LIMIT: SAVINGS_GROSS_LIMIT,
      RENT_SAVINGS_LIMIT: RENT_SAVINGS_LIMIT, MORTGAGE_LIMITS: MORTGAGE_LIMITS, TAX_BRACKETS: TAX_BRACKETS
    }
  };
})();
