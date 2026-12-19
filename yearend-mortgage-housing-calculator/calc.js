/* 2026 연말정산 주택담보대출 이자상환액 & 주택청약종합저축 소득공제 계산기
   근거(1차 출처, 확인일 2026-12-20):
     - 소득세법 제52조 제4항·제5항·제6항 [법률 제21221호, 시행 2026. 7. 1.]
       · 제4항: 과세기간 종료일 현재 무주택 세대의 세대주(세대주가 이 항·제5항·조특법 §87② 공제를
         받지 않는 경우 세대의 구성원)인 근로소득자가 국민주택규모 주택(주거용 오피스텔 포함)을
         임차하기 위해 차입한 주택임차자금 차입금의 원리금 상환액의 40%를 근로소득금액에서 공제.
         다만 조특법 §87② 공제금액과 합계액이 연 400만원 초과 시 초과분은 없는 것으로 함.
       · 제5항: 근로소득이 있는 거주자로서 주택을 소유하지 않거나 1주택을 보유한 세대의 세대주
         (세대주가 이 항·제4항·조특법 §87② 공제를 받지 않는 경우 세대의 구성원 중 근로소득이 있는 자)가
         취득 당시 기준시가 6억원 이하인 주택(오피스텔 제외)을 취득하기 위하여 저당권을 설정하고
         금융회사등·주택도시기금으로부터 차입한 장기주택저당차입금의 이자상환액을 근로소득금액에서
         공제. 다만 이 공제금액 + 제4항 + 조특법 §87② 공제금액 합계액이 연 800만원(상환기간 15년 이상인
         장기주택저당차입금에 적용) 초과 시 초과분은 없는 것으로 함.
         제2호: 세대 구성원이 보유한 주택을 포함해 과세기간 종료일 현재 2주택 이상이면 적용하지 않음.
         제3호: 세대주는 실제 거주 여부와 관계없이, 세대주가 아닌 거주자는 실제 거주하는 경우만 적용.
       · 제6항: 제5항 단서에도 불구하고 연 800만원 대신 해당 한도 적용
         1호: 상환기간 15년 이상 + 고정금리 + 비거치식 분할상환 → 2,000만원
         2호: 상환기간 15년 이상 + 고정금리 또는 비거치식 분할상환 → 1,800만원
         3호: 상환기간 10년 이상 + 고정금리 또는 비거치식 분할상환 → 600만원
         (상환기간 15년 이상 + 고정금리·비거치식 모두 아님 → 제5항 단서 800만원:
          국세청 2026년 연말정산 신고안내 114쪽, 서면-2025-원천-0344)
     - 조세특례제한법 제87조 제2항·제4항·제5항 [법률 제21467호, 시행 2026. 9. 18.]
       · 제2항: 근로소득이 있는 거주자(일용근로자 제외)로서 해당 과세기간 총급여액 7천만원 이하이며
         해당 과세기간 중 주택을 소유하지 않은 세대의 세대주 또는 세대주의 배우자가 2028년 12월 31일까지
         주택청약종합저축에 납입한 금액(연 300만원 납입한도)의 40%를 근로소득금액에서 공제.
         주택 당첨 등 대통령령이 정하는 사유 외의 중도해지 시 해당 과세기간 납입액은 공제하지 않음.
       · 제4항: 무주택 확인서를 소득공제 적용 과세기간의 다음 연도 2월 말까지 저축 취급기관에 제출.
       · 제5항: 제2항 + 소득세법 §52④ 공제 합계액이 연 400만원 초과 시 초과분 공제 불가,
         제2항 + 소득세법 §52④~⑥ 공제 합계액이 연 800만원(장기주택저당차입금이 §52⑥ 각 호에
         해당하면 각각의 공제한도액) 초과 시 초과분 공제 불가. 세대주등 해당 여부는 과세기간 종료일 기준.
       · 부칙(법률 제20617호, 2024. 12. 31.) 제12조: 세대주의 배우자 포함 규정은 2025. 1. 1. 이후
         납입분부터 적용.
     - 소득세법 시행령 제112조 제4항·제8항·제9항 [대통령령 제36878호, 시행 2026. 12. 3.]
       · 제8항: 장기주택저당차입금 = 주택소유권이전등기·보존등기일부터 3월 이내 차입 + 채무자가
         해당 저당권이 설정된 주택의 소유자일 것
       · 제9항: 고정금리 = 차입금의 70% 이상 금액 이자 상환기간 동안 고정금리(5년 이상 기간 단위 변경 포함),
         비거치식 분할상환 = 거치기간 1년 이내 + 매년 (차입금의 70% / 상환기간 연수) × (해당 과세기간
         차입금 상환월수 / 12) 이상 상환
     - 국세청 「원천징수의무자를 위한 2026년 연말정산 신고안내」(2026. 12.)
       7쪽(한도 요약), 104쪽(특별소득공제·그 밖의 소득공제 요약), 107~109쪽(주택임차차입금),
       109~115쪽(장기주택저당차입금·공제한도·서류), 121~122쪽(주택청약종합저축),
       12쪽(과다공제 유형)
     - 국세청 연말정산 종합 안내(장기주택저당차입금 이자상환액 소득공제·주택마련저축 소득공제)
     - 국세청 보도참고자료(2025. 1. 20.) — 비거치식 분할상환 기준금액 산식(상환월수/12 명확화)
*/
(function () {
  'use strict';

  var LOAN_RATE = 0.40;                // 주택임차차입금 원리금 상환액 공제율 (소득세법 §52④)
  var RENT_SAVINGS_LIMIT = 4000000;    // 임차차입금 + 청약저축 합계 연 400만원 (소득세법 §52④ 단서, 조특법 §87⑤)
  var SAVINGS_RATE = 0.40;             // 주택청약종합저축 공제율 (조특법 §87②)
  var SAVINGS_PAY_LIMIT = 3000000;     // 청약저축 연 300만원 납입한도
  var SAVINGS_GROSS_LIMIT = 70000000;  // 청약저축 총급여 7,000만원 이하
  var PERSON_LOAN_GROSS_LIMIT = 50000000; // 거주자 차입 시 총급여 5,000만원 이하
  var LOCAL_RATE = 0.10;               // 지방소득세 10%

  // 장기주택저당차입금 공제한도 (소득세법 §52⑤ 단서·§52⑥, 2024.1.1. 이후 지급 이자부터)
  var LIMIT_15_BOTH = 20000000;        // 15년 이상 + 고정금리 + 비거치식
  var LIMIT_15_ONE = 18000000;         // 15년 이상 + 고정금리 또는 비거치식
  var LIMIT_15_BASE = 8000000;         // 15년 이상 + 기타 (§52⑤ 단서 원칙 한도)
  var LIMIT_10_ONE = 6000000;          // 10년 이상 + 고정금리 또는 비거치식 (§52⑥ 3호)
  var LIMIT_10_NEITHER_CONSERVATIVE = 8000000; // 조문 공백 → 조특법 §87⑤ 800만원 보수 적용

  // 2011.12.31. 이전 차입 종전 한도 (국세청 2026년 신고안내 114쪽)
  var OLD_UNDER15 = 6000000;
  var OLD_15_29 = 10000000;
  var OLD_30 = 15000000;

  // 차입(취득) 시기별 공제대상 주택 기준시가 (국세청 2026년 신고안내 110쪽, 2013년 이전은 종합안내 연혁)
  var PRICE_LIMIT = {
    since2024: 600000000,
    y2019_2023: 500000000,
    y2014_2018: 400000000,
    before2014: 300000000
  };
  var PRICE_LABEL = {
    since2024: '6억원 이하 (2024.1.1. 이후 취득)',
    y2019_2023: '5억원 이하 (2019.1.1.~2023.12.31. 차입·취득)',
    y2014_2018: '4억원 이하 (2014.1.1.~2018.12.31. 차입)',
    before2014: '3억원 이하 + 국민주택규모 (2013.12.31. 이전 차입)'
  };

  var BRACKETS = [
    { rate: 0.06, label: '1,400만원 이하' },
    { rate: 0.15, label: '1,400만원 초과 ~ 5,000만원' },
    { rate: 0.24, label: '5,000만원 초과 ~ 8,800만원' },
    { rate: 0.35, label: '8,800만원 초과 ~ 1.5억원' },
    { rate: 0.38, label: '1.5억원 초과 ~ 3억원' },
    { rate: 0.40, label: '3억원 초과 ~ 5억원' },
    { rate: 0.42, label: '5억원 초과 ~ 10억원' },
    { rate: 0.45, label: '10억원 초과' }
  ];
  var BRACKET_FLOORS = [0, 14000000, 50000000, 88000000, 150000000, 300000000, 500000000, 1000000000];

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

  function marginalRate(earnedIncome) {
    var rate = 0.06;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (earnedIncome > BRACKET_FLOORS[i]) rate = BRACKETS[i].rate;
    }
    return rate;
  }

  /* ── 장기주택저당차입금 공제한도 (소득세법 §52⑤ 단서·§52⑥) ────────── */
  function loanLimitFor(term, fixed, nonDeferred) {
    if (term === 'ge15') {
      if (fixed && nonDeferred) return LIMIT_15_BOTH;
      if (fixed || nonDeferred) return LIMIT_15_ONE;
      return LIMIT_15_BASE;
    }
    if (term === '10to15') {
      if (fixed || nonDeferred) return LIMIT_10_ONE;
      return LIMIT_10_NEITHER_CONSERVATIVE;
    }
    return 0; // 10년 미만: 장기주택저당차입금 공제 대상 아님
  }

  function oldLoanLimitFor(oldTerm, fixed, nonDeferred) {
    if (oldTerm === 'under15') return OLD_UNDER15;
    if (oldTerm === '15to29') {
      if (fixed && nonDeferred) return LIMIT_15_BOTH;
      if (fixed || nonDeferred) return LIMIT_15_ONE;
      return OLD_15_29;
    }
    // ge30
    if (fixed && nonDeferred) return LIMIT_15_BOTH;
    if (fixed || nonDeferred) return LIMIT_15_ONE;
    return OLD_30;
  }

  function limitTierLabel(term, fixed, nonDeferred) {
    if (term === 'ge15') {
      if (fixed && nonDeferred) return '상환기간 15년 이상 · 고정금리 + 비거치식 분할상환 → 연 2,000만원 (소득세법 제52조 제6항 제1호)';
      if (fixed || nonDeferred) return '상환기간 15년 이상 · 고정금리 또는 비거치식 분할상환 → 연 1,800만원 (소득세법 제52조 제6항 제2호)';
      return '상환기간 15년 이상 · 기타(고정금리·비거치식 모두 아님) → 연 800만원 (소득세법 제52조 제5항 단서)';
    }
    if (term === '10to15') {
      if (fixed || nonDeferred) return '상환기간 10년 이상 15년 미만 · 고정금리 또는 비거치식 분할상환 → 연 600만원 (소득세법 제52조 제6항 제3호)';
      return '상환기간 10년 이상 15년 미만 · 고정금리·비거치식 모두 아님 → 조문상 별도 한도 없음(조세특례제한법 제87조 제5항 800만원을 보수적으로 적용 — 국세청·세무 확인 필요)';
    }
    return '상환기간 10년 미만 → 장기주택저당차입금 공제 대상이 아닙니다';
  }

  function oldLimitTierLabel(oldTerm, fixed, nonDeferred) {
    if (oldTerm === 'under15') return '2011.12.31. 이전 차입 · 상환기간 15년 미만 → 종전 한도 연 600만원';
    if (oldTerm === '15to29') {
      if (fixed && nonDeferred) return '2011.12.31. 이전 차입 · 15년 이상 30년 미만 · 고정금리 + 비거치식 → 연 2,000만원';
      if (fixed || nonDeferred) return '2011.12.31. 이전 차입 · 15년 이상 30년 미만 · 고정금리 또는 비거치식 → 연 1,800만원';
      return '2011.12.31. 이전 차입 · 상환기간 15년 이상 30년 미만 → 종전 한도 연 1,000만원';
    }
    if (fixed && nonDeferred) return '2011.12.31. 이전 차입 · 상환기간 30년 이상 · 고정금리 + 비거치식 → 연 2,000만원';
    if (fixed || nonDeferred) return '2011.12.31. 이전 차입 · 상환기간 30년 이상 · 고정금리 또는 비거치식 → 연 1,800만원';
    return '2011.12.31. 이전 차입 · 상환기간 30년 이상 → 종전 한도 연 1,500만원';
  }

  /* ── 전체 계산 ─────────────────────────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var gross = Math.max(0, toInt(inp.gross, 0));
    var earnedIncome = Math.max(0, gross - earnedIncomeDeduction(gross));
    var mrate = marginalRate(earnedIncome);

    var houseCount = inp.houseCount || 'one';           // none | one | two
    var role = inp.role || 'head';                       // head | member_ok | member_no
    var reside = inp.reside === 'yes';
    var acquired = inp.acquired || 'since2024';          // since2024 | y2019_2023 | y2014_2018 | before2014
    var basePrice = Math.max(0, toInt(inp.basePrice, 0));
    var houseType = inp.houseType || 'house';            // house | officetel
    var nationalSize = inp.nationalSize !== 'no';
    var ownedDuringYear = inp.ownedDuringYear === 'yes';
    var savingsOwner = inp.savingsOwner || 'head';       // head | spouse | other

    var priceLimit = PRICE_LIMIT[acquired] || PRICE_LIMIT.since2024;
    var priceLabel = PRICE_LABEL[acquired] || PRICE_LABEL.since2024;

    // ① 공통 자격
    var houseCountOk = houseCount !== 'two';
    var loanRoleOk = role === 'head' || (role === 'member_ok' && reside);
    var rentRoleOk = role === 'head' || role === 'member_ok';
    var priceOk = basePrice > 0 && basePrice <= priceLimit;
    var nationalOk = acquired !== 'before2014' || nationalSize;
    var houseTypeOk = houseType === 'house';
    var noHousehold = houseCount === 'none';
    var savingsNoHouse = houseCount === 'none' && !ownedDuringYear;
    var savingsGrossOk = gross > 0 && gross <= SAVINGS_GROSS_LIMIT;
    var savingsRoleOk = savingsOwner === 'head' || savingsOwner === 'spouse';

    var priceNote = '취득 당시 기준시가 ' + won(basePrice) + ' — 이 시기 기준 ' + priceLabel + '.'
      + (acquired === 'before2014' ? (nationalSize ? ' 국민주택규모 요건도 충족합니다.' : ' 2013.12.31. 이전 차입분은 국민주택규모(전용 85㎡ 이하) 주택이어야 합니다.') : '')
      + (priceOk ? '' : (basePrice <= 0 ? ' 기준시가를 입력하세요.' : ' 기준시가가 ' + priceLabel.split(' ')[0] + '을 넘어 공제 대상 주택이 아닙니다.'));

    var checks = [
      {
        key: 'houseCount', applicable: true, label: '과세기간 종료일(12/31) 현재 무주택 또는 1주택', ok: houseCountOk,
        note: houseCount === 'two'
          ? '세대 구성원이 보유한 주택을 포함해 2주택 이상이면 장기주택저당차입금 이자상환액 공제를 받을 수 없습니다(소득세법 제52조 제5항 제2호). 과세기간 중 일시적으로 2주택이었다가 연말에 1주택이면 공제 대상입니다.'
          : '과세기간 종료일(12/31) 현재 ' + (houseCount === 'none' ? '무주택' : '1주택') + ' 세대 — 장기주택저당차입금 공제 대상 주택 수 요건을 충족합니다. 세대원 명의 주택도 합산합니다.'
      },
      {
        key: 'role', applicable: true, label: '세대주(또는 세대주가 공제를 받지 않는 세대원 · 실제 거주)', ok: loanRoleOk,
        note: role === 'head'
          ? '세대주는 실제 거주 여부와 관계없이 적용됩니다(소득세법 제52조 제5항 제3호).'
          : role === 'member_ok'
            ? (reside ? '세대주가 공제를 받지 않는 세대원으로서 해당 주택에 실제 거주 — 공제 가능합니다.' : '세대원은 해당 주택에 실제 거주하는 경우에만 공제받을 수 있습니다(제52조 제5항 제3호).')
            : '세대주가 이미 주택자금 공제를 받고 있어 이 세대원은 공제받을 수 없습니다.'
      },
      {
        key: 'price', applicable: true, label: '취득 당시 기준시가 ' + priceLabel.split(' ')[0] + (acquired === 'before2014' ? ' + 국민주택규모' : '') + ' 이하', ok: priceOk && nationalOk,
        note: priceNote + ' 주거용 오피스텔은 기준시가와 관계없이 장기주택저당차입금 공제 대상이 아닙니다.'
      },
      {
        key: 'houseType', applicable: true, label: '주택(아파트·단독·연립·다세대 등, 주거용 오피스텔 제외)', ok: houseTypeOk,
        note: houseType === 'house'
          ? '장기주택저당차입금 공제는 주택만 대상이고 주거용 오피스텔은 제외됩니다(국세청 신고안내 109쪽). 주택임차차입금 공제는 주거용 오피스텔도 포함합니다.'
          : '주거용 오피스텔은 장기주택저당차입금 이자상환액 공제 대상이 아닙니다. 주택임차차입금(전세자금대출) 공제는 주거용 오피스텔도 포함합니다.'
      },
      {
        key: 'noHouse', applicable: noHousehold, label: '주택임차차입금 — 과세기간 종료일 현재 무주택 세대', ok: noHousehold,
        note: noHousehold
          ? '무주택 세대의 세대주(세대주가 공제를 받지 않는 세대원 포함) — 주택임차차입금 원리금 상환액 공제 요건을 충족합니다.'
          : (houseCount === 'two'
            ? '2주택 이상 보유한 세대는 주택임차차입금 원리금 상환액 공제를 받을 수 없습니다(소득세법 제52조 제4항).'
            : '1주택 세대는 주택임차차입금 원리금 상환액 공제(무주택 요건) 대상이 아닙니다.')
      },
      {
        key: 'savingsNoHouse', applicable: noHousehold, label: '주택청약종합저축 — 과세기간 중 계속 무주택 세대', ok: savingsNoHouse,
        note: savingsNoHouse
          ? '과세기간 중 주택을 소유하지 않은 세대 — 청약저축 소득공제의 무주택 요건을 충족합니다.'
          : (ownedDuringYear && houseCount === 'none'
            ? '과세기간 중 주택을 취득·보유한 적이 있으면 그 해 납입액은 공제되지 않습니다(연말 전에 팔았어도 마찬가지).'
            : '주택을 보유한 세대는 주택청약종합저축 소득공제를 받을 수 없습니다.')
      },
      {
        key: 'savingsGross', applicable: noHousehold, label: '주택청약종합저축 — 총급여액 7,000만원 이하', ok: savingsGrossOk,
        note: '총급여 ' + won(gross) + ' — 기준 7,000만원 이하(조세특례제한법 제87조 제2항). 총급여가 7,000만원을 넘으면 그 해 납입분은 공제받을 수 없습니다.'
      },
      {
        key: 'savingsRole', applicable: noHousehold, label: '주택청약종합저축 — 세대주 또는 세대주의 배우자', ok: savingsRoleOk,
        note: savingsOwner === 'spouse'
          ? '세대주의 배우자 — 2025년 1월 1일 이후 납입분부터 본인 명의 통장 납입액을 따로 공제받습니다(조특법 부칙, 법률 제20617호).'
          : savingsOwner === 'head'
            ? '세대주 본인 — 세대주 여부는 과세기간 종료일(12/31) 현재 기준입니다.'
            : '세대주의 배우자가 아닌 세대원(자녀·부모 등)은 청약저축 소득공제를 받을 수 없습니다.'
      }
    ];
    var appCount = checks.filter(function (c) { return c.applicable; }).length;
    var failCount = checks.filter(function (c) { return c.applicable && !c.ok; }).length;

    // ② 장기주택저당차입금
    var interest = Math.max(0, toInt(inp.interest, 0));
    var term = inp.term || 'ge15';                 // ge15 | 10to15 | lt10
    var fixed = inp.fixed === 'yes';
    var nonDeferred = inp.nonDeferred === 'yes';
    var oldLoan = inp.oldLoan === 'yes';
    var oldTerm = inp.oldTerm || '15to29';         // under15 | 15to29 | ge30
    var loanReqOk = inp.loanReq !== 'no';

    var limit = oldLoan ? oldLoanLimitFor(oldTerm, fixed, nonDeferred) : loanLimitFor(term, fixed, nonDeferred);
    var tierLabel = oldLoan ? oldLimitTierLabel(oldTerm, fixed, nonDeferred) : limitTierLabel(term, fixed, nonDeferred);
    var termOk = oldLoan || term !== 'lt10';
    var loanEligible = interest > 0 && houseCountOk && loanRoleOk && priceOk && nationalOk && houseTypeOk && loanReqOk && termOk;
    var loanItem = loanEligible ? Math.min(interest, limit) : 0;
    var loanItemCut = loanEligible ? Math.max(0, interest - limit) : 0;
    var gapNote = (!oldLoan && term === '10to15' && !fixed && !nonDeferred);

    var loanFailReasons = [];
    if (interest <= 0) loanFailReasons.push('연간 이자상환액을 입력하세요');
    if (!houseCountOk) loanFailReasons.push('2주택 이상 보유');
    if (!loanRoleOk) loanFailReasons.push('세대주·세대원 자격 미충족');
    if (!priceOk) loanFailReasons.push('기준시가 초과 또는 미입력');
    if (!nationalOk) loanFailReasons.push('국민주택규모 아님');
    if (!houseTypeOk) loanFailReasons.push('주거용 오피스텔');
    if (!loanReqOk) loanFailReasons.push('차입 요건 미충족');
    if (!termOk) loanFailReasons.push('상환기간 10년 미만');

    // ③ 주택임차차입금
    var repay = Math.max(0, toInt(inp.repay, 0));
    var rentHouse = inp.rentHouse || 'national';   // national | over
    var rentReq = inp.rentReq || 'bank';            // bank | person | no
    var rentHouseOk = rentHouse === 'national';
    var rentReqOk = rentReq === 'bank' || (rentReq === 'person' && gross > 0 && gross <= PERSON_LOAN_GROSS_LIMIT);
    var rentEligible = repay > 0 && noHousehold && rentRoleOk && rentHouseOk && rentReqOk;
    var rentRaw = rentEligible ? floorWon(repay * LOAN_RATE) : 0;
    var rentFailReasons = [];
    if (repay <= 0) rentFailReasons.push('연간 원리금 상환액을 입력하세요');
    if (!noHousehold) rentFailReasons.push('무주택 세대가 아님');
    if (!rentRoleOk) rentFailReasons.push('세대주·세대원 자격 미충족');
    if (!rentHouseOk) rentFailReasons.push('국민주택규모 주택(주거용 오피스텔 포함)이 아님');
    if (!rentReqOk) rentFailReasons.push(rentReq === 'person' ? '거주자 차입은 총급여 5,000만원 이하만 공제' : '차입금 요건 미충족');

    // ④ 주택청약종합저축
    var savings = Math.max(0, toInt(inp.savings, 0));
    var savingsAccountOk = inp.savingsAccount !== 'no';
    var savingsNoCancel = inp.savingsCancel !== 'yes';
    var savingsConfirmOk = inp.savingsConfirm !== 'no';
    var savingsEligible = savings > 0 && savingsGrossOk && savingsNoHouse && savingsRoleOk && savingsAccountOk && savingsNoCancel && savingsConfirmOk;
    var savingsCapped = Math.min(savings, SAVINGS_PAY_LIMIT);
    var savingsRaw = savingsEligible ? floorWon(savingsCapped * SAVINGS_RATE) : 0;
    var savingsFailReasons = [];
    if (savings <= 0) savingsFailReasons.push('연간 납입액을 입력하세요');
    if (!savingsGrossOk) savingsFailReasons.push('총급여 7,000만원 초과');
    if (!savingsNoHouse) savingsFailReasons.push('과세기간 중 주택 보유');
    if (!savingsRoleOk) savingsFailReasons.push('세대주·세대주 배우자가 아님');
    if (!savingsAccountOk) savingsFailReasons.push('본인 명의 통장이 아님');
    if (!savingsNoCancel) savingsFailReasons.push('중도해지');
    if (!savingsConfirmOk) savingsFailReasons.push('무주택 확인서 미제출');

    // ⑤ 종합 한도
    var rentSavingsBefore = rentRaw + savingsRaw;
    var rentSavingsAfter = Math.min(rentSavingsBefore, RENT_SAVINGS_LIMIT);
    var rentSavingsCut = rentSavingsBefore - rentSavingsAfter;
    var overallLimit = loanEligible ? limit : null;
    var sumBeforeOverall = loanItem + rentSavingsAfter;
    var overallCut = (overallLimit != null) ? Math.max(0, sumBeforeOverall - overallLimit) : 0;
    var total = sumBeforeOverall - overallCut;
    // 소득세법 제52조 제8항: 공제액이 합산과세되는 종합소득금액을 초과하면 초과분은 없는 것으로 봄
    var incomeCap = earnedIncome;
    var applied = Math.min(total, incomeCap);
    var incomeCapCut = total - applied;
    var totalCut = loanItemCut + rentSavingsCut + overallCut + incomeCapCut;

    var savingTax = floorWon(applied * mrate);
    var savingLocal = floorWon(savingTax * LOCAL_RATE);
    var savingTotal = savingTax + savingLocal;
    var loanSaving = floorWon(loanItem * mrate);
    var loanSavingTotal = loanSaving + floorWon(loanSaving * LOCAL_RATE);
    var rentSaving = floorWon(rentRaw * mrate);
    var rentSavingTotal = rentSaving + floorWon(rentSaving * LOCAL_RATE);
    var savingsSaving = floorWon(savingsRaw * mrate);
    var savingsSavingTotal = savingsSaving + floorWon(savingsSaving * LOCAL_RATE);

    var brackets = BRACKETS.map(function (b) {
      var t = floorWon(applied * b.rate);
      var l = floorWon(t * LOCAL_RATE);
      return { rate: b.rate, label: b.label, tax: t, local: l, total: t + l };
    });

    return {
      gross: gross, earnedIncome: earnedIncome, marginalRate: mrate,
      houseCount: houseCount, role: role, reside: reside, acquired: acquired, basePrice: basePrice,
      houseType: houseType, nationalSize: nationalSize, ownedDuringYear: ownedDuringYear, savingsOwner: savingsOwner,
      priceLimit: priceLimit, priceLabel: priceLabel,
      checks: checks, appCount: appCount, failCount: failCount,
      interest: interest, term: term, fixed: fixed, nonDeferred: nonDeferred, oldLoan: oldLoan, oldTerm: oldTerm,
      loanReqOk: loanReqOk, limit: limit, tierLabel: tierLabel, gapNote: gapNote,
      loanEligible: loanEligible, loanItem: loanItem, loanItemCut: loanItemCut,
      loanFailReasons: loanFailReasons, loanSaving: loanSaving, loanSavingTotal: loanSavingTotal,
      repay: repay, rentHouseOk: rentHouseOk, rentReq: rentReq, rentReqOk: rentReqOk,
      rentEligible: rentEligible, rentRaw: rentRaw, rentFailReasons: rentFailReasons,
      rentSaving: rentSaving, rentSavingTotal: rentSavingTotal,
      savings: savings, savingsCapped: savingsCapped, savingsAccountOk: savingsAccountOk,
      savingsNoCancel: savingsNoCancel, savingsConfirmOk: savingsConfirmOk,
      savingsEligible: savingsEligible, savingsRaw: savingsRaw, savingsFailReasons: savingsFailReasons,
      savingsSaving: savingsSaving, savingsSavingTotal: savingsSavingTotal,
      rentSavingsBefore: rentSavingsBefore, rentSavingsAfter: rentSavingsAfter, rentSavingsCut: rentSavingsCut,
      overallLimit: overallLimit, sumBeforeOverall: sumBeforeOverall, overallCut: overallCut,
      total: total, incomeCap: incomeCap, applied: applied, incomeCapCut: incomeCapCut, totalCut: totalCut,
      savingTax: savingTax, savingLocal: savingLocal, savingTotal: savingTotal,
      brackets: brackets
    };
  }

  /* ── DOM ───────────────────────────────────────────────────────── */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function readAll() {
    return {
      gross: toInt(el('gross').value, 0),
      houseCount: el('houseCount').value,
      role: el('role').value,
      reside: el('reside').value,
      savingsOwner: el('savingsOwner').value,
      ownedDuringYear: el('ownedDuringYear').value,
      acquired: el('acquired').value,
      basePrice: toInt(el('basePrice').value, 0),
      houseType: el('houseType').value,
      nationalSize: el('nationalSize').value,
      interest: toInt(el('interest').value, 0),
      term: el('term').value,
      fixed: el('fixed').value,
      nonDeferred: el('nonDeferred').value,
      oldLoan: el('oldLoan').value,
      oldTerm: el('oldTerm').value,
      loanReq: el('loanReq').value,
      repay: toInt(el('repay').value, 0),
      rentHouse: el('rentHouse').value,
      rentReq: el('rentReq').value,
      savings: toInt(el('savings').value, 0),
      savingsAccount: el('savingsAccount').value,
      savingsCancel: el('savingsCancel').value,
      savingsConfirm: el('savingsConfirm').value
    };
  }

  function renderChecks(r) {
    var ul = el('checkList');
    if (!ul) return;
    var html = '';
    r.checks.forEach(function (c) {
      var state = !c.applicable ? '대상 아님' : (c.ok ? '충족' : '미충족');
      var mark = !c.applicable ? '–' : (c.ok ? '✓' : '✕');
      var cls = !c.applicable ? ' na' : (c.ok ? '' : ' fail');
      html += '<li class="check-item' + cls + '">'
        + '<span class="mark" aria-hidden="true">' + mark + '</span>'
        + '<div><b>' + esc(c.label) + '</b><span class="note">' + esc(c.note) + '</span></div>'
        + '<span class="state">' + state + '</span></li>';
    });
    ul.innerHTML = html;
    var okCount = r.appCount - r.failCount;
    if (el('checkSummary')) {
      el('checkSummary').textContent = r.failCount === 0
        ? '적용되는 ' + r.appCount + '가지 요건을 모두 충족했습니다. 아래 ②~⑤에서 금액을 확인하세요.' + (r.houseCount === 'none' ? '' : ' 1주택 세대는 주택임차차입금·주택청약종합저축 공제(무주택 요건)가 대상이 아닙니다.')
        : '적용되는 ' + r.appCount + '가지 요건 중 ' + r.failCount + '가지가 충족되지 않았습니다. 미충족 항목에 해당하는 공제는 0원으로 계산됩니다.';
      el('checkSummary').className = 'limit-detail ' + (r.failCount === 0 ? 'ok' : 'warn');
    }
    if (el('checkScore')) el('checkScore').textContent = okCount + '/' + r.appCount + ' 충족';

    var v = el('verdictHouse');
    if (v) {
      var lines = [];
      if (r.failCount === 0) {
        v.className = 'verdict ok';
        lines.push('<strong>장기주택저당차입금(주택담보대출) 이자상환액 공제 대상입니다</strong>');
        lines.push('과세기간 종료일 현재 ' + (r.houseCount === 'none' ? '무주택' : '1주택') + ' · 세대주 · 취득 당시 기준시가 ' + won(r.basePrice) + ' (' + esc(r.priceLabel) + ') — 요건을 모두 충족합니다.');
      } else {
        v.className = 'verdict warn';
        lines.push('<strong>공통 요건 중 ' + r.failCount + '가지가 미충족입니다</strong>');
        var failed = r.checks.filter(function (c) { return c.applicable && !c.ok; }).map(function (c) { return c.label; });
        lines.push('미충족: ' + esc(failed.join(' · ')) + '. 해당 항목은 아래 ②~⑤에서 0원으로 계산됩니다.');
      }
      if (r.houseCount === 'one') lines.push('1주택 세대는 주택임차차입금·주택청약종합저축 공제(무주택 요건)는 받을 수 없고, 장기주택저당차입금 이자상환액 공제만 받을 수 있습니다.');
      if (r.houseCount === 'none') lines.push('무주택 세대는 장기주택저당차입금 공제(무주택 또는 1주택)와 주택임차차입금·주택청약종합저축 공제(무주택)를 요건에 따라 받을 수 있습니다.');
      v.innerHTML = lines.join(' ');
    }
  }

  function renderLoan(r) {
    if (el('bigLoan')) el('bigLoan').textContent = won(r.loanItem);
    if (el('bigLoanSub')) {
      if (r.loanEligible) {
        el('bigLoanSub').textContent = '연간 이자상환액 ' + won(r.interest) + ' · 공제한도 ' + won(r.limit)
          + (r.loanItemCut > 0 ? ' → 한도 초과분 ' + won(r.loanItemCut) + ' 제외' : ' → 한도 이내 전액 공제');
      } else if (r.interest > 0) {
        el('bigLoanSub').textContent = '공제 요건 미충족: ' + r.loanFailReasons.join(' · ');
      } else {
        el('bigLoanSub').textContent = '연간 이자상환액을 입력하면 바로 계산됩니다.';
      }
    }
    if (el('miniLoanLimit')) el('miniLoanLimit').textContent = won(r.limit);
    if (el('miniLoanInterest')) el('miniLoanInterest').textContent = won(r.interest);
    if (el('miniLoanItem')) el('miniLoanItem').textContent = won(r.loanItem);
    if (el('miniLoanSaving')) el('miniLoanSaving').textContent = won(r.loanSavingTotal);
    if (el('loanTierNote')) el('loanTierNote').textContent = r.tierLabel;

    var v = el('verdictLoan');
    if (v) {
      if (r.loanEligible) {
        v.className = 'verdict ok';
        v.innerHTML = '<strong>장기주택저당차입금 이자상환액 소득공제 ' + won(r.loanItem) + '.</strong> '
          + esc(r.tierLabel) + '. 연간 이자상환액 ' + won(r.interest) + '원'
          + (r.loanItemCut > 0 ? ' 중 한도를 넘는 ' + won(r.loanItemCut) + '은 공제되지 않습니다.' : '이 한도 이내여서 전액 공제됩니다.')
          + ' 추정 한계세율 ' + Math.round(r.marginalRate * 100) + '% 기준 예상 절세는 ' + won(r.loanSavingTotal) + '(지방소득세 포함)입니다.'
          + ' 이 금액은 ⑤에서 주택임차차입금·청약저축과 합산한 종합한도(같은 한도)를 다시 적용합니다.';
      } else if (r.interest > 0) {
        v.className = 'verdict warn';
        v.innerHTML = '<strong>장기주택저당차입금 이자상환액 공제 0원.</strong> ' + esc(r.loanFailReasons.join(' · ')) + '.';
      } else {
        v.className = 'verdict';
        v.innerHTML = '<strong>연간 이자상환액을 입력하세요.</strong> 2026년에 실제로 지급한 주택담보대출 이자상환액(원금 제외)을 입력하면 공제한도와 비교해 계산합니다.';
      }
      if (r.gapNote) {
        v.innerHTML += ' <span style="display:block;margin-top:6px">※ 10년 이상 15년 미만이면서 고정금리·비거치식 모두 아닌 대출은 국세청 공제한도 표에 해당 칸이 없습니다. 이 계산기는 조세특례제한법 제87조 제5항의 800만원 종합한도를 보수적으로 적용했으니 과세관청·세무 상담으로 확인하세요.</span>';
      }
    }

    var rows = [
      ['연간 지급 이자상환액', won(r.interest), '2026년에 지급한 주택담보대출 이자(원금 제외)'],
      ['적용 공제한도', won(r.limit), r.tierLabel],
      ['한도 적용 공제액', won(r.loanItem), r.loanEligible ? (r.loanItemCut > 0 ? '한도 초과분 ' + won(r.loanItemCut) + ' 제외' : '한도 이내 전액') : '요건 미충족'],
      ['예상 절세 (한계세율 ' + Math.round(r.marginalRate * 100) + '%·지방세 포함)', won(r.loanSavingTotal), '소득공제 → 과세표준 감소']
    ];
    if (el('loanDetailBody')) {
      var html = '';
      rows.forEach(function (row, i) {
        var cls = i === rows.length - 1 ? ' class="total-row"' : '';
        html += '<tr' + cls + '><td>' + esc(row[0]) + '</td><td class="num">' + row[1] + '</td><td class="muted">' + esc(row[2]) + '</td></tr>';
      });
      el('loanDetailBody').innerHTML = html;
    }
  }

  function renderRent(r) {
    if (el('bigRent')) el('bigRent').textContent = won(r.rentRaw);
    if (el('bigRentSub')) {
      if (r.rentEligible) {
        el('bigRentSub').textContent = '원리금 상환액 ' + won(r.repay) + ' × 40% = ' + won(r.rentRaw) + ' · 청약저축과 합산해 연 400만원 한도(⑤에서 적용)';
      } else if (r.repay > 0) {
        el('bigRentSub').textContent = '공제 요건 미충족: ' + r.rentFailReasons.join(' · ');
      } else {
        el('bigRentSub').textContent = '전세자금대출 원리금 상환액을 입력하면 바로 계산됩니다.';
      }
    }
    if (el('miniRentRepay')) el('miniRentRepay').textContent = won(r.repay);
    if (el('miniRentRaw')) el('miniRentRaw').textContent = won(r.rentRaw);
    if (el('miniRentSaving')) el('miniRentSaving').textContent = won(r.rentSavingTotal);

    var v = el('verdictRent');
    if (v) {
      if (r.rentEligible) {
        v.className = 'verdict ok';
        v.innerHTML = '<strong>주택임차차입금 원리금 상환액의 40% = ' + won(r.rentRaw) + '.</strong> '
          + '무주택 세대주(또는 세대주가 공제를 받지 않는 세대원) · 국민주택규모 주택(주거용 오피스텔 포함) · 차입 요건 충족.'
          + ' 주택청약종합저축 공제금액과 합해 연 400만원을 넘으면 초과분은 공제되지 않고(⑤에서 적용), 장기주택저당차입금 공제를 함께 받으면 그 종합한도도 적용됩니다.';
      } else if (r.repay > 0) {
        v.className = 'verdict warn';
        v.innerHTML = '<strong>주택임차차입금 원리금 상환액 공제 0원.</strong> ' + esc(r.rentFailReasons.join(' · ')) + '.';
      } else {
        v.className = 'verdict';
        v.innerHTML = '<strong>연간 원리금 상환액을 입력하세요.</strong> 전세금·월세보증금 마련을 위한 대출의 2026년 원금 + 이자 상환액을 입력합니다. 무주택 세대주만 받을 수 있습니다.';
      }
    }
  }

  function renderSavings(r) {
    if (el('bigSavings')) el('bigSavings').textContent = won(r.savingsRaw);
    if (el('bigSavingsSub')) {
      if (r.savingsEligible) {
        el('bigSavingsSub').textContent = '납입액 ' + won(r.savingsCapped) + ' (연 300만원 한도) × 40% = ' + won(r.savingsRaw)
          + (r.savings > SAVINGS_PAY_LIMIT ? ' · 한도 초과 납입액 ' + won(r.savings - SAVINGS_PAY_LIMIT) + ' 제외' : '')
          + ' · 최대 연 120만원';
      } else if (r.savings > 0) {
        el('bigSavingsSub').textContent = '공제 요건 미충족: ' + r.savingsFailReasons.join(' · ');
      } else {
        el('bigSavingsSub').textContent = '연간 납입액을 입력하면 바로 계산됩니다.';
      }
    }
    if (el('miniSavingsCapped')) el('miniSavingsCapped').textContent = won(r.savingsCapped);
    if (el('miniSavingsRaw')) el('miniSavingsRaw').textContent = won(r.savingsRaw);
    if (el('miniSavingsSaving')) el('miniSavingsSaving').textContent = won(r.savingsSavingTotal);

    var v = el('verdictSavings');
    if (v) {
      if (r.savingsEligible) {
        v.className = 'verdict ok';
        v.innerHTML = '<strong>주택청약종합저축 소득공제 ' + won(r.savingsRaw) + '.</strong> '
          + '총급여 ' + won(r.gross) + '(7,000만원 이하) · 과세기간 중 무주택 세대의 세대주(또는 세대주의 배우자) · 연 300만원 한도 × 40%.'
          + ' 이 금액은 주택임차차입금 공제와 합산해 연 400만원 한도가 적용됩니다. 적용기한은 2028년 12월 31일 납입분까지입니다.';
      } else if (r.savings > 0) {
        v.className = 'verdict warn';
        v.innerHTML = '<strong>주택청약종합저축 소득공제 0원.</strong> ' + esc(r.savingsFailReasons.join(' · ')) + '.';
      } else {
        v.className = 'verdict';
        v.innerHTML = '<strong>연간 납입액을 입력하세요.</strong> 총급여 7,000만원 이하 무주택 세대의 세대주 또는 세대주의 배우자가 본인 명의 통장에 낸 금액(연 300만원 한도)의 40%, 최대 연 120만원을 공제합니다.';
      }
      v.innerHTML += ' <span style="display:block;margin-top:6px">※ 무주택 확인서를 소득공제 적용 과세기간의 다음 연도 2월 말까지 저축 취급기관에 제출해야 합니다. 가입 후 5년 이내에 해지하면 공제받은 금액의 6%를 추징할 수 있습니다.</span>';
    }
  }

  function renderTotal(r) {
    if (el('bigTotal')) el('bigTotal').textContent = won(r.applied);
    if (el('bigTotalSub')) {
      el('bigTotalSub').textContent = '㉠ 장기주택저당차입금 ' + won(r.loanItem) + ' + ㉡ 주택임차차입금 ' + won(r.rentRaw)
        + ' + ㉢ 주택청약종합저축 ' + won(r.savingsRaw) + ' → 한도 적용 후 ' + won(r.applied)
        + ' · 추정 한계세율 ' + Math.round(r.marginalRate * 100) + '% 기준 절세 ' + won(r.savingTotal) + '(' + '지방소득세 포함)';
    }
    if (el('miniTotalLoan')) el('miniTotalLoan').textContent = won(r.loanItem);
    if (el('miniTotalRent')) el('miniTotalRent').textContent = won(r.rentRaw);
    if (el('miniTotalSavings')) el('miniTotalSavings').textContent = won(r.savingsRaw);
    if (el('miniTotalCut')) el('miniTotalCut').textContent = won(r.totalCut);

    if (el('overallLimitValue')) el('overallLimitValue').textContent = r.overallLimit != null ? won(r.overallLimit) : won(RENT_SAVINGS_LIMIT);
    if (el('overallLimitLabel')) el('overallLimitLabel').textContent = r.overallLimit != null
      ? '종합한도 — 장기주택저당차입금 공제한도 (' + r.tierLabel.split('→')[0].trim() + ')'
      : '㉡+㉢ 한도 — 주택임차차입금 + 주택청약종합저축';
    if (el('overallLimitDetail')) {
      var d = el('overallLimitDetail');
      if (r.overallLimit != null) {
        if (r.overallCut > 0) {
          d.className = 'limit-detail warn';
          d.textContent = '㉠+㉡+㉢ 합계 ' + won(r.sumBeforeOverall) + '이 종합한도 ' + won(r.overallLimit) + '을 넘어 ' + won(r.overallCut) + '은 공제되지 않습니다(소득세법 제52조 제5항 단서, 조세특례제한법 제87조 제5항).';
        } else {
          d.className = 'limit-detail ok';
          d.textContent = '㉠+㉡+㉢ 합계 ' + won(r.sumBeforeOverall) + '이 종합한도 ' + won(r.overallLimit) + ' 이내입니다. 장기주택저당차입금 이자상환액·주택임차차입금 원리금 상환액·주택청약종합저축 공제를 모두 합해 이 한도를 적용합니다.';
        }
      } else {
        if (r.rentSavingsCut > 0) {
          d.className = 'limit-detail warn';
          d.textContent = '㉡+㉢ 합계 ' + won(r.rentSavingsBefore) + '이 연 400만원 한도를 넘어 ' + won(r.rentSavingsCut) + '은 공제되지 않습니다(소득세법 제52조 제4항 단서, 조세특례제한법 제87조 제5항).';
        } else {
          d.className = 'limit-detail ok';
          d.textContent = '장기주택저당차입금 공제가 없어 ㉡+㉢ 합계에 연 400만원 한도만 적용합니다. 한도 이내입니다.';
        }
      }
    }

    var v = el('verdictTotal');
    if (v) {
      if (r.applied > 0) {
        v.className = 'verdict ok';
        v.innerHTML = '<strong>2026년 귀속 주택자금 소득공제 합계 ' + won(r.applied) + '.</strong> '
          + (r.totalCut > 0 ? '한도 초과·종합소득금액 초과로 ' + won(r.totalCut) + '은 공제되지 않았습니다. ' : '모든 금액이 한도 이내로 공제됩니다. ')
          + '과세표준이 ' + won(r.applied) + ' 줄어들어 추정 한계세율 ' + Math.round(r.marginalRate * 100) + '% 기준 소득세 ' + won(r.savingTax)
          + ' + 지방소득세 ' + won(r.savingLocal) + ' = ' + won(r.savingTotal) + ' 절세 효과가 있습니다.'
          + ' 실제 절세액은 다른 공제·세액감면을 적용한 최종 과세표준 구간에 따라 달라집니다.';
      } else {
        v.className = 'verdict warn';
        v.innerHTML = '<strong>주택자금 소득공제 합계 0원.</strong> 위 ①~④의 요건과 금액을 확인하세요. 가장 흔한 원인은 2주택 이상 보유(장기주택저당차입금), 기준시가 초과, 주거용 오피스텔, 유주택자의 청약저축·임차차입금 입력입니다.';
      }
    }

    var rows = [
      ['㉠ 장기주택저당차입금 연간 이자상환액', won(r.interest), '2026년 지급 이자상환액 전액'],
      ['㉠ 적용 공제한도', r.loanEligible ? won(r.limit) : '적용 없음', r.loanEligible ? r.tierLabel.split('→')[0].trim() : '공제 요건 미충족'],
      ['㉠ 한도 적용 공제액', won(r.loanItem), r.loanItemCut > 0 ? '한도 초과분 ' + won(r.loanItemCut) + ' 제외' : 'min(이자상환액, 공제한도)'],
      ['㉡ 주택임차차입금 원리금 상환액 × 40%', won(r.rentRaw), r.rentEligible ? '한도 적용 전 금액' : '요건 미충족 또는 0원'],
      ['㉢ 주택청약종합저축 납입액(한도 ' + won(r.savingsCapped) + ') × 40%', won(r.savingsRaw), r.savingsEligible ? '한도 적용 전 금액' : '요건 미충족 또는 0원'],
      ['㉡+㉢ 합계', won(r.rentSavingsBefore), '연 400만원 한도 (소득세법 §52④ 단서·조특법 §87⑤)'],
      ['㉡+㉢ 한도 초과 차감', won(r.rentSavingsCut), '400만원 초과분 공제 불가'],
      ['㉠+㉡+㉢ 합계 (종합한도 전)', won(r.sumBeforeOverall), '㉠ + 400만원 한도 적용 후 ㉡+㉢'],
      ['종합한도 (장기주택저당차입금 공제한도)', r.overallLimit != null ? won(r.overallLimit) : '적용 없음', r.overallLimit != null ? '장기주택저당차입금·임차차입금·청약저축 합산 한도' : '장기주택저장차입금 공제 없음 → 400만원 한도만 적용'],
      ['종합한도 초과 차감', won(r.overallCut), '초과분 공제 불가'],
      ['한도 적용 소득공제 합계', won(r.total), '위 한도까지 적용한 금액'],
      ['종합소득금액 한도 초과 차감 (소득세법 §52⑧)', won(r.incomeCapCut), '공제액이 합산과세되는 종합소득금액(근로소득금액 ' + won(r.incomeCap) + ')을 초과하면 초과분 공제 불가'],
      ['최종 적용 소득공제', won(r.applied), '세액공제가 아닌 소득공제(과세표준 감소)'],
      ['예상 절세 — 소득세 (한계세율 ' + Math.round(r.marginalRate * 100) + '%)', won(r.savingTax), '소득공제 × 한계세율'],
      ['지방소득세 상당액 (10%)', won(r.savingLocal), '소득세 감소에 따른 지방소득세 감소'],
      ['합계 절세액', won(r.savingTotal), '소득세 + 지방소득세']
    ];
    if (el('totalBody')) {
      var html = '';
      rows.forEach(function (row, i) {
        var cls = i === rows.length - 1 ? ' class="total-row"' : '';
        html += '<tr' + cls + '><td>' + esc(row[0]) + '</td><td class="num">' + row[1] + '</td><td class="muted">' + esc(row[2]) + '</td></tr>';
      });
      el('totalBody').innerHTML = html;
    }

    if (el('bracketBody')) {
      var bh = '';
      r.brackets.forEach(function (b) {
        bh += '<tr><td><strong>' + Math.round(b.rate * 100) + '%</strong></td><td class="muted">' + b.label + '</td><td class="num">' + won(b.tax) + '</td><td class="num">' + won(b.local) + '</td><td class="num">' + won(b.total) + '</td></tr>';
      });
      el('bracketBody').innerHTML = bh;
    }
    if (el('bracketNote')) {
      el('bracketNote').textContent = '최종 소득공제 ' + won(r.applied) + '을 한계세율 구간별로 적용했을 때의 절세 효과입니다(지방소득세 10% 포함). 소득공제는 과세표준을 줄이므로 한계세율이 높을수록 절세액이 커지고, 실제 절세액은 다른 소득공제·세액공제를 반영한 최종 과세표준 구간에서 정해집니다.';
    }
  }

  function render() {
    var inp = readAll();
    var r = compute(inp);
    renderChecks(r);
    renderLoan(r);
    renderRent(r);
    renderSavings(r);
    renderTotal(r);

    var oldBox = el('oldTermBox');
    if (oldBox) oldBox.hidden = inp.oldLoan !== 'yes';
    var termBox = el('termBox');
    if (termBox) termBox.hidden = inp.oldLoan === 'yes';
    var natBox = el('nationalSizeBox');
    if (natBox) natBox.hidden = inp.acquired !== 'before2014';
  }

  function bindMoneyInputs() {
    var inputs = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('blur', function () {
        if (inp.value.trim() === '') { inp.value = inp.getAttribute('data-default') || '0'; }
        inp.value = comma(inp.value);
        render();
      });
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
    var chips = document.querySelectorAll('.chip[data-fill]');
    Array.prototype.forEach.call(chips, function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        render();
      });
    });
  }

  function bindSelects() {
    ['houseCount', 'role', 'reside', 'savingsOwner', 'ownedDuringYear', 'acquired', 'houseType', 'nationalSize',
      'term', 'fixed', 'nonDeferred', 'oldLoan', 'oldTerm', 'loanReq', 'rentHouse', 'rentReq',
      'savingsAccount', 'savingsCancel', 'savingsConfirm'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
    });
  }

  function resetAll() {
    var money = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(money, function (inp) {
      inp.value = inp.getAttribute('data-default') || '0';
    });
    var selDefs = {
      houseCount: 'one', role: 'head', reside: 'yes', savingsOwner: 'head', ownedDuringYear: 'no',
      acquired: 'since2024', houseType: 'house', nationalSize: 'yes', term: 'ge15', fixed: 'yes',
      nonDeferred: 'yes', oldLoan: 'no', oldTerm: '15to29', loanReq: 'ok', rentHouse: 'national',
      rentReq: 'bank', savingsAccount: 'yes', savingsCancel: 'no', savingsConfirm: 'yes'
    };
    Object.keys(selDefs).forEach(function (id) {
      var e = el(id);
      if (e) e.value = selDefs[id];
    });
    render();
  }

  function init() {
    if (!el('gross')) return;
    bindMoneyInputs();
    bindChips();
    bindSelects();
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', resetAll);
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__mortgageHousingCalc = {
    compute: compute,
    earnedIncomeDeduction: earnedIncomeDeduction,
    marginalRate: marginalRate,
    loanLimitFor: loanLimitFor,
    oldLoanLimitFor: oldLoanLimitFor,
    limitTierLabel: limitTierLabel,
    won: won,
    CONST: {
      LOAN_RATE: LOAN_RATE, RENT_SAVINGS_LIMIT: RENT_SAVINGS_LIMIT, SAVINGS_RATE: SAVINGS_RATE,
      SAVINGS_PAY_LIMIT: SAVINGS_PAY_LIMIT, SAVINGS_GROSS_LIMIT: SAVINGS_GROSS_LIMIT,
      PERSON_LOAN_GROSS_LIMIT: PERSON_LOAN_GROSS_LIMIT, LOCAL_RATE: LOCAL_RATE,
      LIMIT_15_BOTH: LIMIT_15_BOTH, LIMIT_15_ONE: LIMIT_15_ONE, LIMIT_15_BASE: LIMIT_15_BASE,
      LIMIT_10_ONE: LIMIT_10_ONE, PRICE_LIMIT: PRICE_LIMIT
    }
  };
})();
