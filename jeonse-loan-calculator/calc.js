/*!
 * 2026~2027 전세자금대출 한도·이자 & 보증료(HF·HUG·SGI) 비교 계산기 (웹도구 51호)
 * 순수 JS 엔진(JLC) + UI. 외부 요청·라이브러리 0. 서버 호출 없음.
 *
 * 기준일 2026-12-31 (KST) — 1차 출처는 index.html 「근거 자료」 표 참고.
 *  - HF 일반전세자금보증: 보증과목별(4억, 1주택 수도권·규제 1.8억·그 외 2억) / 소요자금별(보증금×80%) /
 *      상환능력별(연간인정소득 − 연간부채상환 − 기존 보증잔액, 인정소득 = 소득×4.0·3.5·무소득 4,500만) 중 최소,
 *      수도권·규제지역은 ×8/9. 보증비율 90%(수도권·규제 80%·1주택 2027년 70/80%). 기준보증료율 6구간 0.06~0.20%,
 *      우대 반영 최소 0.02%.
 *  - HUG 전세금안심대출보증(전세안심보증): min(보증금×80%[신혼·청년 90%], 반환보증금액×80%, 수도권 4억·그 외 3.2억
 *      [신혼·청년 4.5억·3.6억], 1주택 2억, 이자 ≤ 인정소득 40%) → 보증비율 80/90%(1주택 2027년 70/80%).
 *      보증료 = 전세보증금반환보증료(24칸 표 0.097~0.211%, 사회배려 60%/40%, 전자계약 3%, 선순위 50% 초과 10% 할증)
 *      + 전세자금대출특약보증료 0.031%(보증기간 = 계약기간 + 1개월).
 *  - SGI 서울보증(은행 공시, KB국민은행 기준): 최대 5억, min(보증금×80%, 시세×80% − 선순위채권, 1주택 3억/수도권·규제 2억,
 *      본인 소득 40%), 보험료 은행 부담(고객 0원) + 질권설정 통지비 3만원.
 *  - 2027.1.1.부터 1주택자 보증비율 수도권·규제 70%·그 외 80%, 투기적 비거주 1주택자 보증 원칙 금지(금융위 2026.8.13).
 *  - 정책금융 4종(버팀목·청년전용·신혼부부전용·신생아 특례) 자가진단 — 주택도시기금 2026.10.19·11.26 고시 기준.
 *  - 월 이자 = 만기일시상환 가정(대출금 × 금리 ÷ 12). 전세대출 vs 월세 전환 = 전월세 전환율(상한: 기준금리 3.25%+2%=5.25%).
 *
 * 참고용 모의 계산입니다. 실제 한도·금리·보증료는 은행·보증기관 심사와 신청 시점 기준에 따릅니다.
 */
(function (root) {
  'use strict';

  var BASE_DATE = '2026-12-31';
  var MAN = 10000;
  var DEPOSIT_CAP = { cap: 70000, other: 50000 };

  var HF_BASE_RATE = [[10000, 0.06], [20000, 0.08], [30000, 0.10], [40000, 0.12], [50000, 0.14], [Infinity, 0.20]];
  var HF_PREF = { none: 0, gen: 0.10, low: 0.20, c1: 0.05, c2: 0.10, c3: 0.20 };
  var HF_MIN_RATE = 0.02;

  var HUG_FEE_TABLE = {
    apt: [[0.097, 0.117, 0.137], [0.102, 0.124, 0.146], [0.107, 0.131, 0.154], [0.113, 0.138, 0.164]],
    nonapt: [[0.111, 0.142, 0.172], [0.117, 0.151, 0.184], [0.124, 0.161, 0.197], [0.132, 0.172, 0.211]]
  };
  var HUG_SPECIAL_RATE = 0.031;

  var POLICY_RATE = {
    general: [[2.5, 2.6, 2.7], [2.7, 2.8, 2.9], [3.0, 3.1, 3.2], [3.3, 3.4, 3.5]],
    newly: [[1.9, 2.0, 2.1, 2.2], [2.2, 2.3, 2.4, 2.5], [2.6, 2.7, 2.8, 2.9], [3.0, 3.1, 3.2, 3.3]],
    youth: [2.2, 2.5, 2.9, 3.3],
    newborn: [[1.3, 1.4, 1.5, 1.6], [1.6, 1.7, 1.8, 1.9], [1.9, 2.0, 2.1, 2.2], [2.2, 2.3, 2.4, 2.5],
      [2.55, 2.65, 2.75, 2.85], [2.9, 3.0, 3.1, 3.2], [3.25, 3.35, 3.45, 3.55], [3.6, 3.7, 3.8, 3.9],
      [4.0, 4.1, 4.2, 4.3]]
  };

  function round(x) { return Math.round(x); }
  function floorMan(wonVal) { return Math.floor(wonVal / MAN + 1e-9) * MAN; }
  function floorInt(x) { return Math.floor(x + 1e-9); }

  function bandIdx(v, bounds) {
    for (var i = 0; i < bounds.length; i++) { if (v <= bounds[i]) return i; }
    return bounds.length - 1;
  }
  function inji(wonLoan) {
    if (wonLoan <= 50000000) return 0;
    if (wonLoan <= 100000000) return 35000;
    if (wonLoan <= 1000000000) return 75000;
    return 175000;
  }
  function hfRecognized(income) {
    if (income <= 1500) return 4500;
    if (income <= 2000) return income * 3.5;
    return income * 4.0;
  }
  function hfBaseRate(deposit) {
    for (var i = 0; i < HF_BASE_RATE.length; i++) { if (deposit <= HF_BASE_RATE[i][0]) return HF_BASE_RATE[i][1]; }
    return 0.20;
  }
  function hugRate(houseType, deposit, senior, market) {
    var table = houseType === 'apt' ? HUG_FEE_TABLE.apt : HUG_FEE_TABLE.nonapt;
    var hi = bandIdx(deposit, [10000, 20000, 50000]);
    var debt = market > 0 ? (senior + deposit) / (market * 0.9) : 1.0;
    var di = debt <= 0.70 ? 0 : (debt <= 0.80 ? 1 : 2);
    return { rate: table[hi][di], debt: debt };
  }
  function rateGeneral(income, deposit) {
    return POLICY_RATE.general[bandIdx(income, [2000, 4000, 6000, 7500])][bandIdx(deposit, [5000, 10000])];
  }
  function rateNewly(income, deposit) {
    return POLICY_RATE.newly[bandIdx(income, [2000, 4000, 6000, 7500])][bandIdx(deposit, [5000, 10000, 15000])];
  }
  function rateYouth(income) {
    return POLICY_RATE.youth[bandIdx(income, [2000, 4000, 6000, 7500])];
  }
  function rateNewborn(income, deposit, dual) {
    var bounds = dual ? [2000, 4000, 6000, 7500, 10000, 13000, 15000, 17000, 20000] : [2000, 4000, 6000, 7500, 10000, 13000];
    var bi = bandIdx(income, bounds);
    if (bi >= POLICY_RATE.newborn.length) bi = POLICY_RATE.newborn.length - 1;
    return POLICY_RATE.newborn[bi][bandIdx(deposit, [5000, 10000, 15000])];
  }

  /* ══════════════════════════ 엔진 ══════════════════════════ */
  function computeAll(s) {
    var deposit = Math.max(0, Math.round(+s.deposit || 0));
    var market = Math.max(0, Math.round(+s.market || 0));
    var senior = Math.max(0, Math.round(+s.senior || 0));
    var region = s.region === 'other' ? 'other' : 'cap';
    var houseType = s.houseType === 'nonapt' ? 'nonapt' : 'apt';
    var term = +s.term === 1 ? 1 : 2;
    var age = Math.round(+s.age || 0);
    var married7 = !!s.married7;
    var children = Math.round(+s.children || 0);
    var newborn = !!s.newborn;
    var houseCount = String(s.houseCount == null ? '0' : s.houseCount);
    var contract = s.contract === '2026' ? '2026' : '2027';
    var incomeSelf = Math.max(0, Math.round(+s.incomeSelf || 0));
    var incomeSpouse = Math.max(0, Math.round(+s.incomeSpouse || 0));
    var netWorth = Math.max(0, Math.round(+s.netWorth || 0));
    var area = +s.area || 0;
    var debtMonthly = Math.max(0, Math.round(+s.debtMonthly || 0));
    var prevGuarantee = Math.max(0, Math.round(+s.prevGuarantee || 0));
    var bankRate = +s.bankRate || 0;
    var convRate = +s.convRate || 0;
    var wolseAmount = Math.max(0, Math.round(+s.wolseAmount || 0));
    var eContract = !!s.eContract;
    var hfPref = HF_PREF.hasOwnProperty(s.hfPref) ? s.hfPref : 'none';

    var income = incomeSelf + incomeSpouse;
    var days = term * 365;
    var depositWon = deposit * MAN;
    var capRegion = region === 'cap';
    var capDeposit = DEPOSIT_CAP[capRegion ? 'cap' : 'other'];

    var nrBlocked = houseCount === 'nr' && contract === '2027';
    var isOneHouse = houseCount === '1' || houseCount === 'nr';

    var warnings = [];
    if (market > 0 && market < deposit) warnings.push('주택가격(시세)이 전세보증금보다 작습니다. 시세를 다시 확인하세요.');
    if (market > 0 && senior + deposit > market * 0.9) warnings.push('선순위채권 + 전세보증금이 주택가격의 90%를 넘어 보증기관 심사에서 거절될 수 있습니다.');
    if (houseCount === 'nr' && contract === '2027') warnings.push('투기적 비거주 1주택자는 2027.1.1.부터 전세대출 보증이 원칙적으로 제한됩니다(금융위 2026.8.13 대책).');

    /* ── HF 일반전세자금보증 ── */
    var hfReasons = [], hfCautions = [];
    if (deposit > capDeposit) hfReasons.push('임차보증금이 ' + (capRegion ? '수도권·규제지역' : '그 외 지역') + ' ' + fmtNum(capDeposit) + ' 초과(수도권 7억·그 외 5억)');
    if (nrBlocked) hfReasons.push('투기적 비거주 1주택자 — 2027.1.1.부터 전세대출보증 신규취급·만기연장 원칙 금지');
    if (market > 0 && senior + deposit > market * 0.9) hfReasons.push('선순위채권 + 전세보증금 > 주택가격×90%');
    var hfElig = hfReasons.length === 0;

    var hfSubjectCap = !isOneHouse ? 40000 : (capRegion ? 18000 : 20000);
    var hfNeed = deposit * 0.8;
    var hfRecognized = hfRecognizedFn(income);
    var hfAnnualDebt = debtMonthly * 12;
    var hfAbility = Math.max(0, hfRecognized - hfAnnualDebt - prevGuarantee);
    var hfRaw = Math.min(hfSubjectCap, hfNeed, hfAbility);
    if (capRegion) hfRaw = hfRaw * 8 / 9;
    var hfLoan = hfElig ? Math.max(0, floorInt(hfRaw) * MAN) : 0;
    var hfBound = '해당 없음';
    if (hfElig) {
      var hfMin = Math.min(hfSubjectCap, hfNeed, hfAbility);
      if (hfMin === hfSubjectCap) hfBound = '보증과목별 한도';
      else if (hfMin === hfNeed) hfBound = '소요자금별 한도(보증금×80%)';
      else hfBound = '상환능력별 한도';
      if (capRegion) hfBound += ' × 8/9';
    }
    var hfRatio;
    if (!isOneHouse) hfRatio = capRegion ? 0.8 : 0.9;
    else if (contract === '2027') hfRatio = capRegion ? 0.7 : 0.8;
    else hfRatio = capRegion ? 0.8 : 0.9;
    var hfGuar = round(hfLoan * hfRatio);
    var hfBase = hfBaseRate(deposit);
    var hfDisc = HF_PREF[hfPref] || 0;
    var hfFeeRate = Math.max(HF_MIN_RATE, hfBase - hfDisc);
    var hfFee = hfElig ? round(hfGuar * hfFeeRate / 100 * days / 365) : 0;
    var hfInji = hfElig ? inji(hfLoan) : 0;
    var hfMonthly = round(hfLoan * bankRate / 100 / 12);
    var hfAnnualInt = round(hfLoan * bankRate / 100);
    var hfIntTerm = round(hfLoan * bankRate / 100 * term);
    var hfTotal = hfIntTerm + hfFee + hfInji;
    if (hfAbility < Math.min(hfSubjectCap, hfNeed)) hfCautions.push('상환능력별 한도(연간인정소득 − 연간부채상환 − 기존 보증잔액)가 적용되었습니다. 실제 인정소득·부채산정은 공사 심사 기준입니다.');
    if (incomeSpouse > 0) hfCautions.push('HF는 부부합산 소득으로 계산했습니다. KB국민은행 HF 상품 공시는 본인 소득만으로 한도를 산정(배우자 합산 불가)한다고 안내해 은행별 차이가 있을 수 있습니다.');
    hfCautions.push('HF 보증은 대출 상환만 보증합니다. 전세보증금 반환보증은 HF 전세지킴보증 등을 따로 가입해야 합니다.');

    /* ── HUG 전세금안심대출보증 ── */
    var hugReasons = [], hugCautions = [];
    if (deposit > capDeposit) hugReasons.push('임차보증금이 ' + (capRegion ? '수도권·규제지역' : '그 외 지역') + ' ' + fmtNum(capDeposit) + ' 초과');
    if (nrBlocked) hugReasons.push('투기적 비거주 1주택자 — 2027.1.1.부터 전세대출보증 원칙 금지');
    if (market > 0 && senior > market * 0.6) hugReasons.push('선순위채권 > 주택가격×60%');
    if (market > 0 && senior + deposit > market * 0.9) hugReasons.push('선순위채권 + 전세보증금 > 주택가격×90%');
    var hugElig = hugReasons.length === 0;

    var hugYouth = (age >= 19 && age <= 34) && income <= 5000;
    var hugNewly = married7 && income <= 6000;
    var hugSpecial = hugYouth || hugNewly;
    var hugShare = hugSpecial ? 0.9 : 0.8;
    var hugCapBase = hugSpecial ? (capRegion ? 45000 : 36000) : (capRegion ? 40000 : 32000);
    if (isOneHouse) hugCapBase = Math.min(hugCapBase, 20000);
    var hugReturnCap = Math.max(0, market * 0.9 - senior);
    var hugInterestCap = (income > 0 && bankRate > 0) ? (income * 0.4 / (bankRate / 100)) : Infinity;
    var hugRaw = Math.min(deposit * hugShare, hugReturnCap * hugShare, hugCapBase, hugInterestCap);
    var hugLoan = hugElig ? Math.max(0, floorInt(hugRaw) * MAN) : 0;
    var hugBound = '해당 없음';
    if (hugElig) {
      var hugCands = [
        ['소요자금별(보증금×' + (hugSpecial ? 90 : 80) + '%)', deposit * hugShare],
        ['반환보증금액×' + (hugSpecial ? 90 : 80) + '%', hugReturnCap * hugShare],
        ['상품별 한도', hugCapBase],
        ['이자 40% 한도', hugInterestCap]
      ];
      var hugMin = Infinity;
      hugCands.forEach(function (c) { if (c[1] < hugMin) hugMin = c[1]; });
      for (var hi2 = 0; hi2 < hugCands.length; hi2++) { if (hugCands[hi2][1] === hugMin) { hugBound = hugCands[hi2][0]; break; } }
    }
    var hugRatio;
    if (!isOneHouse) hugRatio = capRegion ? 0.8 : 0.9;
    else if (contract === '2027') hugRatio = capRegion ? 0.7 : 0.8;
    else hugRatio = capRegion ? 0.8 : 0.9;
    var hugGuar = round(hugLoan * hugRatio);
    var hugRt = hugRate(houseType, deposit, senior, market > 0 ? market : deposit);
    var hugRateVal = hugRt.rate, hugDebt = hugRt.debt;
    var hugReturnBase = depositWon * hugRateVal / 100 * days / 365;
    var hugDisc = 0;
    if (houseCount === '0' && income <= 5000) hugDisc = 0.60;
    else if (married7 && income <= 6000) hugDisc = 0.40;
    else if (children >= 3) hugDisc = 0.40;
    else if (age >= 65) hugDisc = 0.40;
    var hugSurcharge = (market > 0 && senior > market * 0.9 * 0.5) ? 1.10 : 1.0;
    var hugEcon = eContract ? 0.97 : 1.0;
    var hugReturnFee = hugElig ? round(hugReturnBase * (1 - hugDisc) * hugSurcharge * hugEcon) : 0;
    var hugSpecialFee = hugElig ? round(hugGuar * HUG_SPECIAL_RATE / 100 * (days + 31) / 365) : 0;
    var hugFee = hugReturnFee + hugSpecialFee;
    var hugInji = hugElig ? inji(hugLoan) : 0;
    var hugMonthly = round(hugLoan * bankRate / 100 / 12);
    var hugAnnualInt = round(hugLoan * bankRate / 100);
    var hugIntTerm = round(hugLoan * bankRate / 100 * term);
    var hugTotal = hugIntTerm + hugFee + hugInji;
    if (hugElig && hugInterestCap < Math.min(deposit * hugShare, hugCapBase)) hugCautions.push('연간 인정소득 대비 이자 40% 한도가 적용되었습니다(2025.6.19. 이후 신규보증).');
    if (hugElig && senior > 0) hugCautions.push('HUG는 선순위채권이 주택가격의 60% 이내이고 선순위+보증금이 주택가격×90% 이내여야 합니다.');
    hugCautions.push('HUG는 전세대출보증+전세보증금반환보증을 묶은 상품(분리 불가)으로, 보증금 반환보증료가 함께 든 금액입니다.');

    /* ── SGI 서울보증 전세자금대출보증 (KB 공시 기준) ── */
    var sgiReasons = [], sgiCautions = [];
    if (nrBlocked) sgiReasons.push('투기적 비거주 1주택자 — 2027.1.1.부터 전세대출보증 원칙 금지');
    if (incomeSelf <= 0) sgiReasons.push('본인 소득증빙 없음(본인 소득만으로 한도 산정)');
    var sgiElig = sgiReasons.length === 0;
    var sgiInterestCap = (incomeSelf > 0 && bankRate > 0) ? (incomeSelf * 0.4 / (bankRate / 100)) : 0;
    var sgiHouseCap = 50000;
    if (isOneHouse) sgiHouseCap = capRegion ? 20000 : 30000;
    var sgiSisoCap = Math.max(0, market * 0.8 - senior);
    var sgiRaw = Math.min(50000, deposit * 0.8, sgiSisoCap, sgiHouseCap, sgiInterestCap);
    var sgiLoan = sgiElig ? Math.max(0, floorInt(sgiRaw) * MAN) : 0;
    var sgiBound = '해당 없음';
    if (sgiElig) {
      var sgiCands = [
        ['상품 한도 5억', 50000], ['보증금×80%', deposit * 0.8], ['시세×80% − 선순위채권', sgiSisoCap],
        ['1주택 한도', sgiHouseCap], ['소득 40% 한도(본인)', sgiInterestCap]
      ];
      var sgiMin = Infinity;
      sgiCands.forEach(function (c) { if (c[1] < sgiMin) sgiMin = c[1]; });
      for (var si = 0; si < sgiCands.length; si++) { if (sgiCands[si][1] === sgiMin) { sgiBound = sgiCands[si][0]; break; } }
    }
    var sgiRatio;
    if (!isOneHouse) sgiRatio = capRegion ? 0.8 : 0.9;
    else if (contract === '2027') sgiRatio = capRegion ? 0.7 : 0.8;
    else sgiRatio = capRegion ? 0.8 : 0.9;
    var sgiGuar = round(sgiLoan * sgiRatio);
    var sgiFee = 0;
    var sgiInji = sgiElig ? inji(sgiLoan) : 0;
    var sgiJeonggwon = sgiElig ? 30000 : 0;
    var sgiMonthly = round(sgiLoan * bankRate / 100 / 12);
    var sgiAnnualInt = round(sgiLoan * bankRate / 100);
    var sgiIntTerm = round(sgiLoan * bankRate / 100 * term);
    var sgiTotal = sgiIntTerm + sgiFee + sgiInji + sgiJeonggwon;
    sgiCautions.push('서울보증보험 개인금융신용보험 보험료는 KB국민은행 공시 기준 은행 부담(고객 0원) — 질권설정 통지비 약 3만원은 고객 부담.');
    sgiCautions.push('KCB·NICE 신용평점별 한도와 임대인 질권설정 동의가 필요하고, 단독·다가구는 KB 취급 대상이 아닙니다.');
    sgiCautions.push('SGI 대출보증은 대출 상환만 보증합니다. 전세보증금 반환보증은 별도 가입해야 합니다.');

    var inst = {
      hf: {
        id: 'hf', name: 'HF 일반전세자금보증', short: 'HF',
        eligible: hfElig, reasons: hfReasons, cautions: hfCautions,
        loanCap: hfLoan, guaranteeRatio: hfRatio, guaranteeAmount: hfGuar,
        feeRate: hfFeeRate, baseFeeRate: hfBase, discountPct: hfDisc,
        fee: hfFee, feeReturn: hfFee, feeSpecial: 0,
        incident: hfInji, monthlyInterest: hfMonthly, annualInterest: hfAnnualInt,
        interestTerm: hfIntTerm, total: hfTotal,
        subjectCap: hfSubjectCap, needCap: hfNeed, abilityCap: hfAbility,
        recognizedIncome: hfRecognized, annualDebt: hfAnnualDebt, bound: hfBound
      },
      hug: {
        id: 'hug', name: 'HUG 전세금안심대출보증', short: 'HUG',
        eligible: hugElig, reasons: hugReasons, cautions: hugCautions,
        loanCap: hugLoan, guaranteeRatio: hugRatio, guaranteeAmount: hugGuar,
        feeRate: hugRateVal, baseFeeRate: hugRateVal, discountPct: hugDisc,
        fee: hugFee, feeReturn: hugReturnFee, feeSpecial: hugSpecialFee,
        feesurcharge: hugSurcharge, feeEcon: hugEcon,
        incident: hugInji, monthlyInterest: hugMonthly, annualInterest: hugAnnualInt,
        interestTerm: hugIntTerm, total: hugTotal,
        capBase: hugCapBase, special: hugSpecial ? 1 : 0,
        returnCap: hugReturnCap, debtRatio: hugDebt, bound: hugBound
      },
      sgi: {
        id: 'sgi', name: 'SGI 서울보증 전세자금대출보증', short: 'SGI',
        eligible: sgiElig, reasons: sgiReasons, cautions: sgiCautions,
        loanCap: sgiLoan, guaranteeRatio: sgiRatio, guaranteeAmount: sgiGuar,
        feeRate: 0, baseFeeRate: 0, discountPct: 0,
        fee: 0, feeReturn: 0, feeSpecial: 0,
        incident: sgiInji + sgiJeonggwon, monthlyInterest: sgiMonthly, annualInterest: sgiAnnualInt,
        interestTerm: sgiIntTerm, total: sgiTotal,
        houseCap: sgiHouseCap, sisoCap: sgiSisoCap, bound: sgiBound
      }
    };

    /* 최대 대출가능액 + 그 금액까지 빌려줄 수 있는 기관 중 총비용 최소 기관 */
    var loanMax = Math.max(inst.hf.loanCap, inst.hug.loanCap, inst.sgi.loanCap);
    var best = null, bestTotal = null;
    ['hf', 'hug', 'sgi'].forEach(function (k) {
      var it = inst[k];
      it.reachesMax = !!(it.eligible && it.loanCap > 0 && it.loanCap === loanMax);
      it.shortfall = it.eligible ? Math.max(0, loanMax - it.loanCap) : loanMax;
      if (it.reachesMax && (bestTotal === null || it.total < bestTotal)) { best = k; bestTotal = it.total; }
    });

    /* 금리 민감도 (기준 −1.0%p ~ +1.0%p, 0.25%p 간격) */
    var sens = [];
    for (var i = -4; i <= 4; i++) {
      var r = Math.round((bankRate + i * 0.25) * 1e4) / 1e4;
      var row = { rate: r };
      ['hf', 'hug', 'sgi'].forEach(function (k) {
        var it = inst[k];
        row[k] = (it.eligible && it.loanCap > 0) ? round(it.loanCap * r / 100 / 12) : null;
      });
      sens.push(row);
    }

    /* 월 이자 시나리오 (−0.5 / 기준 / +0.5) — 최적 기관 기준 */
    var scen = null;
    if (best !== null) {
      var bit = inst[best];
      scen = {};
      [['minus', -0.5], ['base', 0], ['plus', 0.5]].forEach(function (pair) {
        var rr = Math.round((bankRate + pair[1]) * 1e4) / 1e4;
        var mi = round(bit.loanCap * rr / 100 / 12);
        var iterm = round(bit.loanCap * rr / 100 * term);
        scen[pair[0]] = { rate: rr, monthly: mi, interestTerm: iterm, total: iterm + bit.fee + bit.incident };
      });
    }

    /* 전세자금대출 vs 월세 전환 */
    var wolse = null;
    var xMan = wolseAmount > 0 ? wolseAmount : Math.floor(loanMax / MAN + 1e-9);
    if (best !== null && xMan > 0) {
      var xWon = xMan * MAN;
      var bit2 = inst[best];
      var rentMonth = round(xWon * convRate / 100 / 12);
      var rentTerm = rentMonth * 12 * term;
      var intLoan = round(xWon * bankRate / 100 * term);
      var feeX = bit2.loanCap > 0 ? round(bit2.fee * (xWon / bit2.loanCap)) : 0;
      var incX = inji(xWon) + (best === 'sgi' ? 30000 : 0);
      var costLoan = intLoan + feeX + incX;
      var diff = rentTerm - costLoan;
      var breakeven = (costLoan / xWon) / term * 100;
      wolse = {
        amount: xWon, best: best, convRate: convRate,
        rentMonthly: rentMonth, rentTerm: rentTerm,
        loanInterest: intLoan, loanFee: feeX, loanIncident: incX,
        loanCost: costLoan, costMonthly: Math.round(costLoan / (term * 12)),
        diff: diff,
        breakeven: Math.round(breakeven * 1e4) / 1e4,
        loanWins: diff > 0
      };
    }

    /* ── 2026~2027 정책금융 자가진단 ── */
    var assetLimit = contract === '2027' ? 37400 : 34500;
    var policy = [];

    /* ① 버팀목 (일반) */
    var p1c = [];
    p1c.push({ label: '만 19세 이상 세대주', ok: age >= 19 });
    p1c.push({ label: '세대원 전원 무주택', ok: houseCount === '0' });
    var p1IncLimit = married7 ? 7500 : (children >= 2 ? 6000 : 5000);
    p1c.push({ label: '부부합산 소득 ' + fmtNum(p1IncLimit) + ' 이하', ok: income <= p1IncLimit });
    p1c.push({ label: '부부합산 순자산 ' + fmtNum(assetLimit) + ' 이하', ok: netWorth <= assetLimit });
    p1c.push({ label: '임차 전용면적 85㎡ 이하', ok: area <= 85 });
    var p1Big = married7 || children >= 2;
    var p1DepCap = p1Big ? (capRegion ? 40000 : 30000) : (capRegion ? 30000 : 20000);
    p1c.push({ label: '임차보증금 ' + fmtNum(p1DepCap) + ' 이하', ok: deposit <= p1DepCap });
    var p1Ok = p1c.every(function (c) { return c.ok; });
    var p1Ratio = p1Big ? 0.8 : 0.7;
    var p1Cap = p1Big ? (capRegion ? 25000 : 16000) : (capRegion ? 12000 : 8000);
    var p1LimitMan = Math.max(0, Math.min(p1Cap, Math.floor(deposit * p1Ratio)));
    var p1Rate = married7 ? rateNewly(income, deposit) : rateGeneral(income, deposit);
    if (!capRegion) p1Rate -= 0.2;
    var p1Limit = p1LimitMan * MAN;
    var p1Monthly = round(p1Limit * p1Rate / 100 / 12);
    policy.push({
      id: 'budget', name: '버팀목 전세자금대출 (일반)', eligible: p1Ok, checks: p1c,
      limit: p1Limit, rate: Math.round(p1Rate * 100) / 100, monthly: p1Monthly,
      depositCap: p1DepCap, ratio: p1Ratio,
      note: '금리 2026.10.19 고시 기본금리(변동). 지방 −0.2%p·우대 최대 0.5%p(수급·차상위·한부모 1.0%p, 다자녀 0.7%p)·최저 1.3% 별도.'
    });

    /* ② 청년전용 버팀목 */
    var p2c = [];
    p2c.push({ label: '만 19~34세(중소·중견기업 재직·병역 이행 최대 39세)', ok: age >= 19 && age <= 34 });
    p2c.push({ label: '세대원 전원 무주택', ok: houseCount === '0' });
    var p2IncLimit = married7 ? 7500 : 5000;
    p2c.push({ label: '부부합산 소득 ' + fmtNum(p2IncLimit) + ' 이하', ok: income <= p2IncLimit });
    p2c.push({ label: '부부합산 순자산 ' + fmtNum(assetLimit) + ' 이하', ok: netWorth <= assetLimit });
    p2c.push({ label: '임차 전용면적 85㎡ 이하(25세 미만 단독 60㎡)', ok: area <= 85 });
    p2c.push({ label: '임차보증금 3억 원 이하(지역 무관)', ok: deposit <= 30000 });
    var p2Ok = p2c.every(function (c) { return c.ok; });
    var p2Cap = age < 25 ? 12000 : 15000;
    var p2LimitMan = Math.max(0, Math.min(p2Cap, Math.floor(deposit * 0.8)));
    var p2Rate = rateYouth(income);
    if (!capRegion) p2Rate -= 0.2;
    var p2Limit = p2LimitMan * MAN;
    var p2Monthly = round(p2Limit * p2Rate / 100 / 12);
    policy.push({
      id: 'youth', name: '청년전용 버팀목 전세자금대출', eligible: p2Ok, checks: p2c,
      limit: p2Limit, rate: Math.round(p2Rate * 100) / 100, monthly: p2Monthly,
      depositCap: 30000, ratio: 0.8,
      note: '만 25세 미만 단독세대주는 한도 1.2억·60㎡ 이하. 금리 2026.10.19 고시 기본금리, 지방 −0.2%p·우대 별도.'
    });

    /* ③ 신혼부부전용 버팀목 */
    var p3c = [];
    p3c.push({ label: '혼인 7년 이내(3개월 내 결혼 예정 포함)', ok: married7 });
    p3c.push({ label: '세대원 전원 무주택', ok: houseCount === '0' });
    var p3IncOk = income <= 7500 || incomeSelf <= 5000;
    p3c.push({ label: '부부합산 소득 7,500 이하(초과 시 신청인 5,000 이하)', ok: p3IncOk });
    p3c.push({ label: '부부합산 순자산 ' + fmtNum(assetLimit) + ' 이하', ok: netWorth <= assetLimit });
    p3c.push({ label: '임차 전용면적 85㎡ 이하', ok: area <= 85 });
    var p3DepCap = capRegion ? 40000 : 30000;
    p3c.push({ label: '임차보증금 ' + fmtNum(p3DepCap) + ' 이하', ok: deposit <= p3DepCap });
    var p3Ok = p3c.every(function (c) { return c.ok; });
    var p3Cap = capRegion ? 25000 : 16000;
    var p3LimitMan = Math.max(0, Math.min(p3Cap, Math.floor(deposit * 0.8)));
    var p3Rate = rateNewly(income, deposit);
    if (income > 7500 && incomeSelf <= 5000) p3Rate += 0.3;
    if (!capRegion) p3Rate -= 0.2;
    var p3Limit = p3LimitMan * MAN;
    var p3Monthly = round(p3Limit * p3Rate / 100 / 12);
    policy.push({
      id: 'newly', name: '신혼부부전용 버팀목 전세자금대출', eligible: p3Ok, checks: p3c,
      limit: p3Limit, rate: Math.round(p3Rate * 100) / 100, monthly: p3Monthly,
      depositCap: p3DepCap, ratio: 0.8,
      note: 'HF 보증 시 한도 2억 2,200만 원(수도권 신혼 2.5억 한도 중 HF 보증분). 금리 2026.10.19 고시 기본금리.'
    });

    /* ④ 신생아 특례 버팀목 */
    var p4c = [];
    p4c.push({ label: '접수일 기준 2년 내 출산·입양(2023.1.1. 이후 출생아)', ok: newborn });
    p4c.push({ label: '세대원 전원 무주택', ok: houseCount === '0' });
    var dual = incomeSelf > 0 && incomeSpouse > 0;
    var p4IncOk = (income <= 13000) || (dual && income <= 20000 && incomeSelf <= 13000 && incomeSpouse <= 13000);
    p4c.push({ label: '소득 1.3억 이하(맞벌이 2억 이하·각자 1.3억 이하)', ok: p4IncOk });
    p4c.push({ label: '부부합산 순자산 ' + fmtNum(assetLimit) + ' 이하', ok: netWorth <= assetLimit });
    p4c.push({ label: '임차 전용면적 85㎡ 이하', ok: area <= 85 });
    var p4DepCap = capRegion ? 50000 : 40000;
    p4c.push({ label: '임차보증금 ' + fmtNum(p4DepCap) + ' 이하', ok: deposit <= p4DepCap });
    var p4Ok = p4c.every(function (c) { return c.ok; });
    var p4LimitMan = Math.max(0, Math.min(24000, Math.floor(deposit * 0.8)));
    var p4Rate = rateNewborn(income, deposit, dual && income > 13000);
    if (!capRegion) p4Rate -= 0.2;
    var p4Limit = p4LimitMan * MAN;
    var p4Monthly = round(p4Limit * p4Rate / 100 / 12);
    policy.push({
      id: 'newborn', name: '신생아 특례 버팀목 전세자금대출', eligible: p4Ok, checks: p4c,
      limit: p4Limit, rate: Math.round(p4Rate * 100) / 100, monthly: p4Monthly,
      depositCap: p4DepCap, ratio: 0.8,
      note: '특례금리 기본 4년, 추가 출산 1명당 4년 연장(최대 12년). 금리 2026.11.26 고시, 지방 −0.2%p·우대 별도.'
    });

    return {
      base: { date: BASE_DATE, deposit: deposit, market: market, senior: senior, region: region, houseType: houseType, term: term, days: days, income: income, houseCount: houseCount, contract: contract, bankRate: bankRate, convRate: convRate },
      loanMax: loanMax, best: best, inst: inst, sens: sens, scen: scen, wolse: wolse, policy: policy, warnings: warnings
    };
  }
  // 이름 충돌 방지: 안쪽 함수 포인터
  function hfRecognizedFn(x) { return hfRecognized(x); }

  /* ══════════════════════════ 포맷 ══════════════════════════ */
  function fmtNum(n) {
    var v = Math.round(+n || 0);
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (v < 0 ? '−' : '') + s;
  }
  function fmtWon(n) { return fmtNum(Math.round(+n || 0)) + '원'; }
  function fmtEok(won) {
    won = Math.round(+won || 0);
    if (won <= 0) return '0원';
    var eok = Math.floor(won / 100000000);
    var man = Math.floor((won % 100000000) / 10000);
    var rest = won % 10000;
    var out = '';
    if (eok > 0) out += fmtNum(eok) + '억 ';
    if (man > 0) out += fmtNum(man) + '만 ';
    if (rest > 0 && eok === 0 && man === 0) out += fmtNum(rest);
    return out.replace(/\s+$/, '') + ' 원';
  }
  function fmtEokShort(won) {
    won = Math.round(+won || 0);
    if (won <= 0) return '0';
    if (won >= 100000000) {
      var eok = won / 100000000;
      return (Math.round(eok * 100) / 100) + '억';
    }
    return fmtNum(Math.round(won / 10000)) + '만';
  }
  function fmtPct(x, d) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    return (+x).toFixed(d === undefined ? 2 : d) + '%';
  }

  function buildCsv(res) {
    var rows = [];
    rows.push('구분,대출한도(원),보증비율(%),보증금액(원),보증료율(%),보증료(원),월이자(원),기간이자(원),부대비용(원),총비용(원)');
    var names = { hf: 'HF 일반전세자금보증', hug: 'HUG 전세금안심대출보증', sgi: 'SGI 서울보증 전세자금대출보증' };
    ['hf', 'hug', 'sgi'].forEach(function (k) {
      var it = res.inst[k];
      rows.push(names[k] + ',' + it.loanCap + ',' + Math.round(it.guaranteeRatio * 100) + ',' + it.guaranteeAmount + ','
        + it.feeRate.toFixed(3) + ',' + it.fee + ',' + it.monthlyInterest + ',' + it.interestTerm + ','
        + it.incident + ',' + it.total);
    });
    if (res.wolse) {
      var w = res.wolse;
      rows.push('월세전환 비교,' + w.amount + ',,,,,,월세월액 ' + w.rentMonthly + '원,월세 총액 ' + w.rentTerm + '원,대출비용 ' + w.loanCost + '원');
    }
    res.policy.forEach(function (p) {
      rows.push(p.name + ',' + p.limit + ',,,,,' + p.monthly + ',"금리 ' + p.rate.toFixed(2) + '%",'
        + (p.eligible ? '자격 충족' : '자격 미달'));
    });
    return rows.join('\n');
  }

  function summaryText(res) {
    var b = res.base;
    var L = [];
    L.push('2026~2027 전세자금대출 비교 (기준일 ' + BASE_DATE + ')');
    L.push('전세보증금 ' + fmtEok(b.deposit * MAN) + ' / 시세 ' + fmtEok(b.market * MAN) + ' / ' + (b.region === 'cap' ? '수도권·규제지역' : '그 외 지역') + ' / ' + b.term + '년 / 금리 ' + b.bankRate + '%');
    ['hf', 'hug', 'sgi'].forEach(function (k) {
      var it = res.inst[k];
      if (!it.eligible) { L.push('· ' + it.name + ': 부적격 — ' + it.reasons.join('; ')); return; }
      L.push('· ' + it.name + ': 한도 ' + fmtEok(it.loanCap) + ' · 보증료 ' + fmtWon(it.fee) + ' · 월 이자 ' + fmtWon(it.monthlyInterest) + ' · 기간 총비용 ' + fmtWon(it.total));
    });
    if (res.wolse) {
      var w = res.wolse;
      L.push('월세 전환 비교: 월세 ' + fmtWon(w.rentMonthly) + ' × ' + (b.term * 12) + '개월 = ' + fmtWon(w.rentTerm) + ' vs 대출 비용 ' + fmtWon(w.loanCost) + ' → ' + (w.loanWins ? '전세대출 유리(' : '월세 전환 유리(') + fmtWon(Math.abs(w.diff)) + ')');
    }
    res.policy.forEach(function (p) {
      L.push('· ' + p.name + ': ' + (p.eligible ? '자격 충족' : '자격 미달') + ' · 한도 ' + fmtEok(p.limit) + ' · 금리 ' + p.rate + '% · 월 이자 ' + fmtWon(p.monthly));
    });
    return L.join('\n');
  }

  /* ══════════════════════════ 프리셋 ══════════════════════════ */
  var BASE_STATE = {
    deposit: 30000, market: 42000, senior: 0,
    region: 'cap', houseType: 'apt', term: 2,
    age: 31, married7: false, children: 0, newborn: false,
    houseCount: '0', contract: '2027',
    incomeSelf: 3500, incomeSpouse: 0, netWorth: 20000, area: 60,
    debtMonthly: 0, prevGuarantee: 0,
    bankRate: 4.9, convRate: 5.25, wolseAmount: 0,
    eContract: false, hfPref: 'none'
  };
  function ext(o) { var r = {}; for (var k in BASE_STATE) r[k] = BASE_STATE[k]; for (var j in o) r[j] = o[j]; return r; }
  var PRESETS = {
    p1: ext({ deposit: 30000, market: 42000, incomeSelf: 4000, age: 35 }),
    p2: ext({ deposit: 20000, market: 26000, incomeSelf: 3000, age: 33, houseType: 'nonapt' }),
    p3: ext({ deposit: 25000, market: 32000, incomeSelf: 4500, age: 40, region: 'other', newborn: true, incomeSpouse: 2000 }),
    p4: ext({ deposit: 40000, market: 50000, incomeSelf: 4000, incomeSpouse: 2000, married7: true, age: 32 }),
    p5: ext({ deposit: 18000, market: 24000, incomeSelf: 3200, age: 28, houseType: 'nonapt' }),
    p6: ext({ deposit: 32000, market: 45000, incomeSelf: 6000, age: 38, houseCount: '1', contract: '2027' }),
    p7: ext({ deposit: 60000, market: 80000, incomeSelf: 8000, age: 42 }),
    p8: ext({ deposit: 75000, market: 100000, incomeSelf: 9000, age: 45 })
  };

  /* ══════════════════════════ UI ══════════════════════════ */
  var state = null;
  var res = null;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var INST_ORDER = ['hf', 'hug', 'sgi'];
  var COLORS = { hf: '#2563eb', hug: '#059669', sgi: '#d97706' };

  function svgBars(res) {
    var W = 760, H = 330;
    var panelW = 350;
    var maxLoan = Math.max(1, res.inst.hf.loanCap, res.inst.hug.loanCap, res.inst.sgi.loanCap);
    var maxFee = Math.max(1, res.inst.hf.fee, res.inst.hug.fee, res.inst.sgi.fee);
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="HF HUG SGI 한도와 보증료 비교 막대 차트" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:inherit">';
    out += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    // panel titles
    out += '<text x="12" y="22" font-size="13" font-weight="700" fill="#111827">전세대출 한도 (최대 ' + esc(fmtEok(res.loanMax)) + ')</text>';
    out += '<text x="392" y="22" font-size="13" font-weight="700" fill="#111827">예상 보증료 (' + res.base.term + '년)</text>';
    var rowH = 86, top0 = 40;
    INST_ORDER.forEach(function (k, i) {
      var it = res.inst[k];
      var y = top0 + i * rowH;
      // left: loan bar
      var lx = 12, lw = 300;
      out += '<text x="' + lx + '" y="' + (y + 14) + '" font-size="12.5" font-weight="700" fill="#374151">' + it.short + '</text>';
      var loanPct = it.eligible ? it.loanCap / maxLoan : 0;
      var loanW = loanPct > 0 ? Math.max(2, lw * loanPct) : 0;
      out += '<rect x="' + lx + '" y="' + (y + 22) + '" width="' + lw + '" height="26" rx="7" fill="#eef2f7"/>';
      if (loanW > 0) out += '<rect x="' + lx + '" y="' + (y + 22) + '" width="' + loanW.toFixed(1) + '" height="26" rx="7" fill="' + COLORS[k] + '"/>';
      if (loanW >= 150) out += '<text x="' + (lx + loanW - 6).toFixed(1) + '" y="' + (y + 40) + '" font-size="12.5" font-weight="800" text-anchor="end" fill="#fff">' + esc(fmtEok(it.loanCap)) + '</text>';
      else out += '<text x="' + (lx + loanW + 6).toFixed(1) + '" y="' + (y + 40) + '" font-size="12.5" font-weight="800" text-anchor="start" fill="#111827">' + (it.eligible ? esc(fmtEok(it.loanCap)) : '부적격') + '</text>';
      if (it.reachesMax && !it.eligible) { /* no-op */ }
      if (it.eligible && it.reachesMax && res.inst[res.best] && res.best === k) out += '<text x="' + lx + '" y="' + (y + 62) + '" font-size="11" font-weight="700" fill="#047857">최저 비용</text>';
      else if (it.eligible && !it.reachesMax) out += '<text x="' + lx + '" y="' + (y + 62) + '" font-size="11" font-weight="700" fill="#b45309">최대 한도보다 ' + esc(fmtEok(it.shortfall)) + ' 부족</text>';
      // right: fee bar
      var rx = 392, rw = 300;
      var feePct = it.eligible ? it.fee / maxFee : 0;
      var feeW = feePct > 0 ? Math.max(2, rw * feePct) : 0;
      out += '<rect x="' + rx + '" y="' + (y + 22) + '" width="' + rw + '" height="26" rx="7" fill="#eef2f7"/>';
      if (feeW > 0) out += '<rect x="' + rx + '" y="' + (y + 22) + '" width="' + feeW.toFixed(1) + '" height="26" rx="7" fill="' + COLORS[k] + '"/>';
      if (feeW >= 120) out += '<text x="' + (rx + feeW - 6).toFixed(1) + '" y="' + (y + 40) + '" font-size="12.5" font-weight="800" text-anchor="end" fill="#fff">' + esc(fmtWon(it.fee)) + '</text>';
      else out += '<text x="' + (rx + feeW + 6).toFixed(1) + '" y="' + (y + 40) + '" font-size="12.5" font-weight="800" text-anchor="start" fill="#111827">' + (it.eligible ? esc(fmtWon(it.fee)) : '—') + '</text>';
      var feeSub = k === 'sgi' ? '보증료율 은행 부담(0%)' : (k === 'hug' ? '반환보증료 ' + fmtWon(it.feeReturn) + ' + 특약 ' + fmtWon(it.feeSpecial) : '보증료율 ' + it.feeRate.toFixed(3) + '%');
      if (it.eligible) out += '<text x="' + rx + '" y="' + (y + 62) + '" font-size="11" fill="#6b7280">' + esc(feeSub) + '</text>';
    });
    out += '<text x="12" y="' + (H - 8) + '" font-size="10.5" fill="#6b7280">HF·HUG는 보증기금액 × 요율 × 기간/365, HUG 보증료는 반환보증료+대출특약보증료(0.031%) 합계. SGI는 은행 부담으로 고객 0원(질권설정 통지비 3만원 별도).</text>';
    out += '</svg>';
    return out;
  }

  function svgSens(res) {
    var W = 760, H = 330, L = 78, R = 20, T = 58, B = 46;
    var sens = res.sens;
    var rates = sens.map(function (r) { return r.rate; });
    var minR = rates[0], maxR = rates[rates.length - 1];
    var maxV = 0;
    sens.forEach(function (row) { ['hf', 'hug', 'sgi'].forEach(function (k) { if (row[k] !== null && row[k] > maxV) maxV = row[k]; }); });
    if (maxV <= 0) maxV = 1;
    var top = maxV * 1.12;
    function X(r) { return L + (W - L - R) * ((r - minR) / (maxR - minR || 1)); }
    function Y(v) { return T + (H - T - B) * (1 - v / top); }
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="금리별 월 이자 민감도 차트" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:inherit">';
    out += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    // y grid (4)
    for (var g = 0; g <= 4; g++) {
      var yv = top * g / 4;
      var yy = Y(yv);
      out += '<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>';
      out += '<text x="' + (L - 6) + '" y="' + (yy + 4).toFixed(1) + '" font-size="10.5" text-anchor="end" fill="#6b7280">' + (g === 0 ? '0' : fmtEokShort(yv)) + '</text>';
    }
    // x labels
    sens.forEach(function (row, i) {
      if (i % 2 === 0) {
        out += '<text x="' + X(row.rate).toFixed(1) + '" y="' + (H - B + 18) + '" font-size="10.5" text-anchor="middle" fill="#6b7280">' + row.rate.toFixed(2) + '%</text>';
      }
    });
    out += '<text x="' + (W / 2) + '" y="' + (H - 6) + '" font-size="11" text-anchor="middle" fill="#374151">은행 전세대출 금리(연 %, 기준 ' + res.base.bankRate + '%)</text>';
    out += '<text x="12" y="18" font-size="12.5" font-weight="700" fill="#111827">금리별 월 이자 (만기일시상환 · 기관별 대출한도 기준)</text>';
    // base line
    var bx = X(res.base.bankRate);
    out += '<line x1="' + bx.toFixed(1) + '" y1="' + T + '" x2="' + bx.toFixed(1) + '" y2="' + (H - B) + '" stroke="#9ca3af" stroke-dasharray="4 3" stroke-width="1.2"/>';
    // lines
    INST_ORDER.forEach(function (k) {
      var pts = [];
      sens.forEach(function (row) { if (row[k] !== null) pts.push([X(row.rate), Y(row[k])]); });
      if (pts.length < 2) return;
      var d = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      out += '<path d="' + d + '" fill="none" stroke="' + COLORS[k] + '" stroke-width="2.4"/>';
      // base marker
      var baseRow = sens[4];
      if (baseRow[k] !== null) out += '<circle cx="' + X(res.base.bankRate).toFixed(1) + '" cy="' + Y(baseRow[k]).toFixed(1) + '" r="4.5" fill="' + COLORS[k] + '" stroke="#fff" stroke-width="1.5"/>';
    });
    // legend
    var lx = L;
    INST_ORDER.forEach(function (k) {
      var it = res.inst[k];
      var lab = it.short + (it.eligible ? ' (' + fmtEokShort(it.loanCap) + ')' : ' (부적격)');
      out += '<rect x="' + lx + '" y="' + (T - 22) + '" width="10" height="10" rx="2" fill="' + COLORS[k] + '"/>';
      out += '<text x="' + (lx + 14) + '" y="' + (T - 13) + '" font-size="10.5" fill="#374151">' + esc(lab) + '</text>';
      lx += 14 + lab.length * 8 + 18;
    });
    out += '</svg>';
    return out;
  }

  function instCardHtml(it, res) {
    var badge = '';
    if (!it.eligible) badge = '<span class="badge2 bad">부적격</span>';
    else if (res.best === it.id) badge = '<span class="badge2 best">최저 비용</span>';
    else if (it.reachesMax) badge = '<span class="badge2 ok">최대 한도</span>';
    else badge = '<span class="badge2 warn">한도 부족</span>';
    var h = '<div class="ic" id="card-' + it.id + '">';
    h += '<div class="ic-top"><strong>' + esc(it.short) + '</strong>' + badge + '</div>';
    h += '<div class="ic-name">' + esc(it.name.replace(it.short + ' ', '')) + '</div>';
    h += '<div class="ic-cap">' + (it.eligible ? esc(fmtEok(it.loanCap)) : '0 원') + '</div>';
    h += '<div class="ic-sub">대출 한도' + (it.eligible ? ' · 한도 기준: ' + esc(it.bound) : '') + '</div>';
    if (it.eligible) {
      h += '<div class="ic-grid">';
      h += '<div class="ic-kv"><span>보증비율 / 보증금액</span><strong>' + Math.round(it.guaranteeRatio * 100) + '% · ' + esc(fmtEok(it.guaranteeAmount)) + '</strong></div>';
      h += '<div class="ic-kv"><span>보증료율</span><strong>' + (it.id === 'sgi' ? '은행 부담 0%' : it.feeRate.toFixed(3) + '%') + '</strong></div>';
      h += '<div class="ic-kv"><span>예상 보증료(' + res.base.term + '년)</span><strong>' + esc(fmtWon(it.fee)) + '</strong></div>';
      h += '<div class="ic-kv"><span>월 이자(' + res.base.bankRate + '%)</span><strong>' + esc(fmtWon(it.monthlyInterest)) + '</strong></div>';
      h += '<div class="ic-kv"><span>기간 이자</span><strong>' + esc(fmtWon(it.interestTerm)) + '</strong></div>';
      h += '<div class="ic-kv"><span>부대비용</span><strong>' + esc(fmtWon(it.incident)) + '</strong></div>';
      h += '</div>';
      h += '<div class="ic-total">총 금융비용(' + res.base.term + '년) <strong>' + esc(fmtWon(it.total)) + '</strong></div>';
      if (it.cautions.length) h += '<ul class="ic-cautions">' + it.cautions.slice(0, 2).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>';
    } else {
      h += '<ul class="ic-reasons">' + it.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    h += '</div>';
    return h;
  }

  function policyHtml(p) {
    var h = '<div class="pol' + (p.eligible ? ' ok' : '') + '">';
    h += '<div class="pol-top"><strong>' + esc(p.name) + '</strong><span class="badge2 ' + (p.eligible ? 'ok' : 'bad') + '">' + (p.eligible ? '자격 충족' : '자격 미달') + '</span></div>';
    h += '<div class="pol-main"><span class="pol-k">예상 한도</span><strong>' + esc(fmtEok(p.limit)) + '</strong></div>';
    h += '<div class="pol-sub">기본금리 <strong>' + p.rate.toFixed(2) + '%</strong> · 월 이자 <strong>' + esc(fmtWon(p.monthly)) + '</strong> · 보증금 상한 ' + esc(fmtEok(p.depositCap * MAN)) + '</div>';
    h += '<ul class="pol-checks">';
    p.checks.forEach(function (c) { h += '<li class="' + (c.ok ? 'y' : 'n') + '"><span class="mark">' + (c.ok ? '✓' : '✗') + '</span>' + esc(c.label) + '</li>'; });
    h += '</ul>';
    h += '<p class="pol-note">' + esc(p.note) + '</p>';
    h += '</div>';
    return h;
  }

  function render() {
    res = computeAll(state);
    var r = res;
    // summary headline
    if (r.best !== null) {
      var bit = r.inst[r.best];
      $('resBig').textContent = fmtEok(r.loanMax);
      $('resBadge').textContent = '최저 비용: ' + bit.short + ' ' + bit.name.replace(bit.short + ' ', '') + ' · 총 ' + fmtWon(bit.total);
      $('resSub').textContent = '전세보증금 ' + fmtEok(r.base.deposit * MAN) + ' · ' + (r.base.region === 'cap' ? '수도권·규제지역' : '그 외 지역') + ' · ' + r.base.term + '년 · 금리 ' + r.base.bankRate + '% · 부부합산 소득 ' + fmtNum(r.base.income) + '만 원';
    } else {
      $('resBig').textContent = '대출 가능 기관 없음';
      $('resBadge').textContent = '입력 조건을 바꿔 보세요';
      $('resSub').textContent = '전세보증금 ' + fmtEok(r.base.deposit * MAN) + ' · ' + (r.base.region === 'cap' ? '수도권·규제지역' : '그 외 지역');
    }
    $('resBestFee').textContent = r.best !== null ? fmtWon(r.inst[r.best].fee) : '—';
    $('resBestMonthly').textContent = r.best !== null ? fmtWon(r.inst[r.best].monthlyInterest) : '—';
    $('resBestTotal').textContent = r.best !== null ? fmtWon(r.inst[r.best].total) : '—';
    $('resBestName').textContent = r.best !== null ? r.inst[r.best].short : '—';

    // cards
    $('cards').innerHTML = INST_ORDER.map(function (k) { return instCardHtml(r.inst[k], r); }).join('');

    // comparison table
    var rows = [];
    function cc(k, fn) { return fn(r.inst[k]); }
    rows.push('<tr><th>항목</th><th>HF 일반전세자금보증</th><th>HUG 전세금안심대출보증</th><th>SGI 서울보증(은행 공시)</th></tr>');
    rows.push('<tr data-row="loan"><th>전세대출 한도</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? esc(fmtEok(it.loanCap)) : '<span class="no">부적격</span>') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="bound"><th>한도를 정한 기준</th>' + INST_ORDER.map(function (k) { return '<td>' + esc(r.inst[k].bound) + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="ratio"><th>보증비율 / 보증금액</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? Math.round(it.guaranteeRatio * 100) + '% / ' + esc(fmtEok(it.guaranteeAmount)) : '—') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="rate"><th>보증료율</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; if (!it.eligible) return '<td>—</td>'; if (k === 'hf') return '<td class="num">' + it.feeRate.toFixed(3) + '%' + (it.discountPct ? ' (기준 ' + it.baseFeeRate.toFixed(2) + '%, 우대 −' + it.discountPct.toFixed(2) + '%p)' : '') + '</td>'; if (k === 'hug') return '<td class="num">' + it.feeRate.toFixed(3) + '% + 특약 0.031%</td>'; return '<td class="num">은행 부담(0%)</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="fee"><th>예상 보증료(' + r.base.term + '년)</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? esc(fmtWon(it.fee)) : '—') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="monthly"><th>월 이자(기준 ' + r.base.bankRate + '%)</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? esc(fmtWon(it.monthlyInterest)) : '—') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="int"><th>기간 이자(' + r.base.term + '년)</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? esc(fmtWon(it.interestTerm)) : '—') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="inc"><th>부대비용(인지세 50% 등)</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num">' + (it.eligible ? esc(fmtWon(it.incident)) : '—') + '</td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="total"><th>총 금융비용(' + r.base.term + '년)</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; return '<td class="num"><strong>' + (it.eligible ? esc(fmtWon(it.total)) : '—') + '</strong></td>'; }).join('') + '</tr>');
    rows.push('<tr data-row="gap"><th>최대 한도와 차이</th>' + INST_ORDER.map(function (k) { var it = r.inst[k]; if (!it.eligible) return '<td>—</td>'; return '<td class="num">' + (it.reachesMax ? '도달' + (r.best === k ? ' · 최저 비용' : '') : esc(fmtEok(it.shortfall)) + ' 부족') + '</td>'; }).join('') + '</tr>');
    $('cmpBody').innerHTML = rows.join('');

    // charts
    $('chartBars').innerHTML = svgBars(r);
    $('chartSens').innerHTML = svgSens(r);

    // scenario table
    if (r.scen) {
      var srows = [];
      [['minus', '기준 −0.5%p'], ['base', '기준'], ['plus', '기준 +0.5%p']].forEach(function (pair) {
        var sc = r.scen[pair[0]];
        srows.push('<tr data-scen="' + pair[0] + '"><th>' + pair[1] + '</th><td class="num">' + sc.rate.toFixed(2) + '%</td><td class="num">' + esc(fmtWon(sc.monthly)) + '</td><td class="num">' + esc(fmtWon(sc.interestTerm)) + '</td><td class="num">' + esc(fmtWon(sc.total)) + '</td></tr>');
      });
      $('scenBody').innerHTML = srows.join('');
      $('scenName').textContent = r.inst[r.best].short + ' · 대출금 ' + fmtEok(r.inst[r.best].loanCap);
    } else {
      $('scenBody').innerHTML = '<tr><td colspan="5">대출 가능한 기관이 없어 시나리오를 계산할 수 없습니다.</td></tr>';
      $('scenName').textContent = '—';
    }

    // wolse
    if (r.wolse) {
      var w = r.wolse;
      $('wlBox').hidden = false;
      $('wlAmount').textContent = fmtEok(w.amount);
      $('wlRent').textContent = fmtWon(w.rentMonthly);
      $('wlRentTerm').textContent = fmtWon(w.rentTerm);
      $('wlLoanCost').textContent = fmtWon(w.loanCost);
      if ($('wlLoanMonthly')) $('wlLoanMonthly').textContent = fmtWon(w.costMonthly);
      $('wlDiff').textContent = fmtWon(Math.abs(w.diff));
      $('wlVerdict').textContent = w.loanWins ? '전세대출이 유리 (' + fmtWon(w.diff) + ' 절약)' : '월세 전환이 유리 (' + fmtWon(-w.diff) + ' 절약)';
      $('wlVerdict').className = 'verdict ' + (w.loanWins ? 'win' : 'lose');
      $('wlBreakeven').textContent = w.breakeven.toFixed(2) + '%';
      $('wlConvRate').textContent = w.convRate.toFixed(2) + '%';
      $('wlDetail').textContent = '대출 이자 ' + fmtWon(w.loanInterest) + ' + 보증료 ' + fmtWon(w.loanFee) + ' + 부대비용 ' + fmtWon(w.loanIncident) + ' = ' + fmtWon(w.loanCost) + ' / 월세 ' + fmtWon(w.rentMonthly) + ' × ' + (r.base.term * 12) + '개월 = ' + fmtWon(w.rentTerm);
    } else {
      $('wlBox').hidden = true;
    }

    // policy cards
    $('policyCards').innerHTML = r.policy.map(policyHtml).join('');

    // warnings
    if (r.warnings.length) { $('warnBox').hidden = false; $('warnList').innerHTML = r.warnings.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join(''); }
    else { $('warnBox').hidden = true; $('warnList').innerHTML = ''; }

    saveState();
  }

  function saveState() {
    try { localStorage.setItem('jlc_state_v1', JSON.stringify(state)); } catch (e) {}
  }
  function loadState() {
    try {
      var raw = localStorage.getItem('jlc_state_v1');
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return null;
      var st = ext(o);
      return st;
    } catch (e) { return null; }
  }

  function numVal(id) { var el = $(id); return el ? Math.round(+el.value || 0) : 0; }
  function readInputs() {
    state = {
      deposit: numVal('deposit'),
      market: numVal('market'),
      senior: numVal('senior'),
      region: $('region').value,
      houseType: $('houseType').value,
      term: +$('term').value,
      age: numVal('age'),
      married7: $('married7').checked,
      children: +$('children').value,
      newborn: $('newborn').checked,
      houseCount: $('houseCount').value,
      contract: $('contract').value,
      incomeSelf: numVal('incomeSelf'),
      incomeSpouse: numVal('incomeSpouse'),
      netWorth: numVal('netWorth'),
      area: +$('area').value || 0,
      debtMonthly: numVal('debtMonthly'),
      prevGuarantee: numVal('prevGuarantee'),
      bankRate: +$('bankRate').value || 0,
      convRate: +$('convRate').value || 0,
      wolseAmount: numVal('wolseAmount'),
      eContract: $('eContract').checked,
      hfPref: $('hfPref').value
    };
  }
  function writeInputs(s) {
    $('deposit').value = s.deposit; $('market').value = s.market; $('senior').value = s.senior;
    $('region').value = s.region; $('houseType').value = s.houseType; $('term').value = String(s.term);
    $('age').value = s.age; $('married7').checked = !!s.married7; $('children').value = String(s.children);
    $('newborn').checked = !!s.newborn; $('houseCount').value = s.houseCount; $('contract').value = s.contract;
    $('incomeSelf').value = s.incomeSelf; $('incomeSpouse').value = s.incomeSpouse; $('netWorth').value = s.netWorth;
    $('area').value = s.area; $('debtMonthly').value = s.debtMonthly; $('prevGuarantee').value = s.prevGuarantee;
    $('bankRate').value = s.bankRate; $('convRate').value = s.convRate; $('wolseAmount').value = s.wolseAmount;
    $('eContract').checked = !!s.eContract; $('hfPref').value = s.hfPref;
  }
  function applyPreset(key) {
    if (!PRESETS[key]) return;
    state = ext(PRESETS[key]);
    writeInputs(state);
    document.querySelectorAll('.btn-preset').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-preset') === key); });
    render();
  }
  function csvDownload() {
    var blob = new Blob(['\ufeff' + buildCsv(res)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jeonse-loan-' + res.base.deposit + 'manwon.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function copySummary() {
    var txt = summaryText(res);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { $('copyMsg').textContent = '복사되었습니다.'; setTimeout(function () { $('copyMsg').textContent = ''; }, 2500); }, function () { fallbackCopy(txt); });
    } else fallbackCopy(txt);
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); $('copyMsg').textContent = '복사되었습니다.'; } catch (e) { $('copyMsg').textContent = '복사 실패'; }
    document.body.removeChild(ta); setTimeout(function () { $('copyMsg').textContent = ''; }, 2500);
  }

  function init() {
    var saved = loadState();
    if (saved) { state = saved; writeInputs(state); } else { state = ext(PRESETS.p1); writeInputs(state); }
    var tool = $('calcTool');
    tool.addEventListener('input', function () { readInputs(); render(); });
    tool.addEventListener('change', function () { readInputs(); render(); });
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem('jlc_state_v1'); } catch (e) {} applyPreset('p1'); });
    $('csvBtn').addEventListener('click', csvDownload);
    $('copyBtn').addEventListener('click', copySummary);
    $('printBtn').addEventListener('click', function () { window.print(); });
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.JLC = {
    VERSION: '1.0.0', BASE_DATE: BASE_DATE,
    computeAll: computeAll, buildCsv: buildCsv, summaryText: summaryText,
    fmtWon: fmtWon, fmtEok: fmtEok, PRESETS: PRESETS, BASE_STATE: BASE_STATE
  };
})(typeof window !== 'undefined' ? window : this);
