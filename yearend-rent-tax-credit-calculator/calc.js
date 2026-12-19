/* 2026 연말정산 월세액 세액공제 & 주택임차차입금 원리금 상환액 비교 계산기
   근거(1차 출처, 확인일 2026-12-19):
     - 조세특례제한법 제95조의2(월세액에 대한 세액공제) [법률 제21467호, 시행 2026. 9. 18. 기준 현행]
       · 제1항: 과세기간 종료일 현재 무주택 세대의 세대주(세대주가 이 항·제87조제2항·소득세법 제52조제4항·제5항의
         공제를 받지 아니하는 경우에는 세대의 구성원)로서 총급여액 8천만원 이하인 근로자(종합소득금액 7천만원 초과자 제외)가
         대통령령으로 정하는 주택을 임차하기 위하여 지급하는 월세액(1천만원 초과분은 없는 것으로 봄)의 15%
         [총급여 5천500만원 이하 근로자(종합소득금액 4천500만원 초과자 제외)는 17%]를 종합소득산출세액에서 공제
       · 제2항(2025. 12. 23. 신설): 세대주의 배우자가 요건을 모두 갖추면 추가 공제(세대주·배우자 월세 합계 1천만원 한도)
     - 조세특례제한법 시행령 제95조(월세 세액공제) [대통령령 제36902호, 시행 2026. 12. 3.]
       · 제1항: 세대의 범위(배우자는 생계를 달리해도 동일 세대) · 제2항: 국민주택규모 또는 기준시가 4억원 이하 주택
         (오피스텔·고시원 포함). 기본공제대상 자녀·손자녀 3명 이상이면 100제곱미터 이하(2026. 2. 27. 개정)
         · 제2항제3호: 임대차계약증서 주소지와 주민등록표 등본 주소지가 같을 것
         · 제2항제4호: 거주자 또는 거주자의 기본공제대상자가 임대차계약을 체결할 것
       · 제3항: 월세액 = (계약기간 중 월세 합계 ÷ 계약기간 일수) × 해당 과세기간 임차일수
     - 소득세법 제52조 제4항(주택임차차입금 원리금 상환액 특별소득공제) [법률 제21221호, 시행 2026. 1. 1.]
       · 무주택 세대주(세대주가 이 항·제5항·조특법 제87조제2항 공제를 받지 않는 경우 세대의 구성원)로서
         국민주택규모 주택(주거용 오피스텔 포함)을 임차하기 위하여 주택임차자금 차입금의 원리금 상환액의 40%를
         근로소득금액에서 공제. 다만 조특법 제87조제2항 공제금액과 합계액이 연 400만원 초과 시 초과분은 없는 것으로 봄
     - 조세특례제한법 제87조 제2항(주택청약종합저축 등 소득공제)
       · 총급여 7천만원 이하, 무주택 세대의 세대주 또는 세대주의 배우자가 주택청약종합저축 납입액(연 300만원 납입한도)의 40%
       · 제5항: 제2항 + 소득세법 제52조 제4항 공제 합계액 연 400만원 한도
     - 조세특례제한법 제126조의2(신용카드 등 사용금액 소득공제)
       · 총급여 25% 초과분부터 신용카드 15% · 현금영수증·체크카드 30%, 기본한도 300만원(총급여 7천만원 초과 250만원)
       · 월세액 세액공제를 적용받은 월세액은 신용카드 등 사용금액에서 제외
     - 국세청 「원천징수의무자를 위한 2026년 연말정산 신고안내」 107~109쪽(주택임차차입금),
       121~122쪽(주택청약종합저축), 130~134쪽(신용카드 등), 202~204쪽(월세액 세액공제)
     - 국세청 「연말정산 종합 안내 — 월세액 세액공제 / 주택임차차입금 원리금 상환액 소득공제」
     - 국세청 보도참고자료(2026. 12. 16.) — 2026년 귀속 달라지는 점(배우자 추가 공제 · 3자녀 이상 100㎡)
*/
(function () {
  'use strict';

  var RENT_LIMIT = 10000000;       // 월세액 연 1,000만원 한도 (조특법 §95의2① 단서)
  var RATE_LOW = 0.17;             // 총급여 5,500만원 이하(종합소득금액 4,500만원 이하)
  var RATE_BASE = 0.15;            // 총급여 8,000만원 이하(종합소득금액 7,000만원 이하)
  var GROSS_LIMIT = 80000000;      // 총급여 8,000만원
  var INCOME_LIMIT = 70000000;     // 종합소득금액 7,000만원
  var LOW_GROSS = 55000000;        // 17% 구간 총급여 5,500만원
  var LOW_INCOME = 45000000;       // 17% 구간 종합소득금액 4,500만원
  var LOAN_RATE = 0.40;            // 주택임차차입금 원리금 상환액 40%
  var LOAN_COMBINED_LIMIT = 4000000; // 주택임차차입금 + 주택마련저축 합계 연 400만원
  var SAVINGS_RATE = 0.40;         // 주택청약종합저축 40%
  var SAVINGS_LIMIT = 3000000;     // 주택청약종합저축 연 300만원 납입한도
  var SAVINGS_GROSS_LIMIT = 70000000; // 주택청약종합저축 총급여 7,000만원 이하
  var PERSON_LOAN_GROSS_LIMIT = 50000000; // 대부업 외 거주자 차입: 총급여 5,000만원 이하
  var LOCAL_RATE = 0.10;           // 지방소득세 10%
  var CARD_THRESHOLD = 0.25;       // 신용카드 등 최저사용금액 = 총급여 25%
  var CARD_CREDIT_RATE = 0.15;     // 신용카드 15%
  var CARD_DEBIT_RATE = 0.30;      // 현금영수증·체크카드 30%
  var CARD_GROSS_CUT = 70000000;   // 기본한도 300만원 / 7,000만원 초과 250만원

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

  /* ── 근로소득공제 (소득세법 제47조) — 근로소득금액·한계세율 추정용 ───── */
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

  /* ── ① 월세액 세액공제 (조세특례제한법 제95조의2) ─────────────────────── */
  function computeRentCredit(inp) {
    var gross = Math.max(0, inp.gross || 0);
    var otherIncome = Math.max(0, inp.otherIncome || 0);
    var earnedIncome = Math.max(0, gross - earnedIncomeDeduction(gross));
    var totalIncome = earnedIncome + otherIncome;

    var household = inp.household || 'head';
    var area = inp.area || 'a85';
    var price = inp.price || 'le4';
    var registered = inp.registered || 'yes';
    var contract = inp.contract || 'self';
    var rent = Math.max(0, inp.rent || 0);

    var hhOk = household === 'head' || household === 'member';
    var hhNote = household === 'head'
      ? '무주택 세대의 세대주 — 과세기간 종료일(12/31) 현재 무주택이어야 하며, 배우자가 생계를 달리해도 같은 세대로 봅니다.'
      : household === 'member'
        ? '세대원 — 세대주가 월세액 세액공제·주택임차차입금·장기주택저당차입금·주택마련저축 공제를 받지 않는 경우 공제 가능합니다.'
        : household === 'member_no'
          ? '세대원 — 세대주가 이미 주택 관련 공제를 받고 있어 이 세대원은 공제받을 수 없습니다(세대주와 다른 시·군·구에 사는 배우자는 2026년부터 각자 공제 가능).'
          : '과세기간 종료일(12/31) 현재 주택을 소유한 세대(본인·배우자·같은 주소 생계 가족 포함)는 공제 대상이 아닙니다.';

    var incomeOk = gross > 0 && gross <= GROSS_LIMIT && totalIncome <= INCOME_LIMIT;
    var incomeNote = '총급여 ' + won(gross) + ' (기준 8,000만원 이하) · 추정 종합소득금액 ' + won(totalIncome)
      + ' (기준 7,000만원 이하, 근로소득금액 + 근로 외 종합소득)';

    var areaOk = area !== 'over';
    var priceOk = price === 'le4';
    var houseOk = areaOk || priceOk;
    var houseNote = areaOk && priceOk
      ? '면적 기준(국민주택규모 이하)과 기준시가 4억원 이하를 모두 충족합니다. 주거용 오피스텔·고시원도 포함됩니다.'
      : areaOk
        ? '면적 기준(국민주택규모 이하)을 충족합니다. 기준시가가 4억원을 넘어도 면적만 맞으면 공제 대상입니다.'
        : priceOk
          ? '기준시가 4억원 이하를 충족합니다. 면적이 국민주택규모를 넘어도 기준시가가 4억원 이하면 공제 대상입니다.'
          : '면적이 국민주택규모(85㎡ 이하, 수도권 외 도시지역 아닌 읍·면 100㎡ 이하, 기본공제대상 자녀·손자녀 3명 이상이면 100㎡ 이하)를 넘고 기준시가도 4억원을 초과해 공제 대상 주택이 아닙니다.';

    var regOk = registered === 'yes';
    var regNote = regOk
      ? '임대차계약증서 주소지와 주민등록표 등본 주소지가 같습니다.'
      : '임대차계약증서 주소지와 주민등록표 등본 주소지가 달라 공제받을 수 없습니다. 실제 거주·전입해야 합니다.';

    var contractOk = contract === 'self' || contract === 'family';
    var contractNote = contract === 'self'
      ? '본인 명의로 임대차계약을 체결했습니다.'
      : contract === 'family'
        ? '본인의 기본공제대상자(배우자·자녀 등) 명의 계약 — 2017년부터 공제 가능합니다.'
        : '본인 또는 본인의 기본공제대상자 명의로 체결한 계약이 아니어서 공제 대상이 아닙니다.';

    var checks = [
      { key: 'household', label: '무주택 세대주 또는 세대원', ok: hhOk, note: hhNote },
      { key: 'income', label: '총급여 8,000만원 이하 · 종합소득금액 7,000만원 이하', ok: incomeOk, note: incomeNote },
      { key: 'house', label: '공제대상 주택 (국민주택규모 이하 또는 기준시가 4억원 이하)', ok: houseOk, note: houseNote },
      { key: 'registered', label: '임대차계약증서 주소지 = 주민등록표 등본 주소지', ok: regOk, note: regNote },
      { key: 'contract', label: '본인 또는 기본공제대상자 명의의 임대차계약', ok: contractOk, note: contractNote }
    ];
    var failReasons = [];
    checks.forEach(function (c) { if (!c.ok) failReasons.push(c.label); });

    var qualified = hhOk && incomeOk && houseOk && regOk && contractOk;
    var lowRate = gross <= LOW_GROSS && totalIncome <= LOW_INCOME;
    var rate = qualified ? (lowRate ? RATE_LOW : RATE_BASE) : 0;
    var rentCapped = Math.min(rent, RENT_LIMIT);
    var excess = Math.max(0, rent - RENT_LIMIT);
    var credit = qualified ? floorWon(rentCapped * rate) : 0;
    var local = floorWon(credit * LOCAL_RATE);
    var totalSaving = credit + local;
    var effective = rent > 0 ? totalSaving / rent : 0;

    var rateReason = '';
    if (qualified) {
      if (lowRate) rateReason = '총급여 5,500만원 이하 · 종합소득금액 4,500만원 이하 → 17%';
      else if (gross <= LOW_GROSS) rateReason = '총급여는 5,500만원 이하이지만 종합소득금액이 4,500만원을 넘어 15% 적용';
      else rateReason = '총급여 5,500만원 초과 ~ 8,000만원 이하 → 15%';
    }

    return {
      gross: gross, otherIncome: otherIncome, earnedIncome: earnedIncome, totalIncome: totalIncome,
      household: household, area: area, price: price, registered: registered, contract: contract,
      rent: rent, rentCapped: rentCapped, excess: excess,
      qualified: qualified, eligible: qualified && rent > 0,
      lowRate: lowRate, rate: rate, rateReason: rateReason,
      credit: credit, local: local, totalSaving: totalSaving, effective: effective,
      checks: checks, failReasons: failReasons,
      marginalRate: marginalRate(earnedIncome)
    };
  }

  /* ── ② 주택임차차입금 원리금 상환액 + 주택청약종합저축 소득공제 ─────── */
  function computeLoan(inp) {
    var gross = Math.max(0, inp.gross || 0);
    var repay = Math.max(0, inp.repay || 0);
    var savings = Math.max(0, inp.savings || 0);

    var householdOK = inp.loanHousehold !== 'no';
    var houseOK = inp.loanHouse !== 'no';
    var req = inp.loanReq || 'bank';
    var personIncomeOK = req !== 'person' || gross <= PERSON_LOAN_GROSS_LIMIT;
    var reqOK = req !== 'no' && personIncomeOK;

    var loanEligible = householdOK && houseOK && reqOK && repay > 0;
    var savingsEligible = householdOK && gross > 0 && gross <= SAVINGS_GROSS_LIMIT && savings > 0;

    var loanRaw = loanEligible ? floorWon(repay * LOAN_RATE) : 0;
    var savingsCapped = Math.min(savings, SAVINGS_LIMIT);
    var savingsRaw = savingsEligible ? floorWon(savingsCapped * SAVINGS_RATE) : 0;
    var sumRaw = loanRaw + savingsRaw;
    var total = Math.min(sumRaw, LOAN_COMBINED_LIMIT);
    var cut = sumRaw - total;

    var earnedIncome = Math.max(0, gross - earnedIncomeDeduction(gross));
    var mrate = marginalRate(earnedIncome);
    var tax = floorWon(total * mrate);
    var local = floorWon(tax * LOCAL_RATE);
    var saving = tax + local;

    var loanFailReasons = [];
    if (!householdOK) loanFailReasons.push('무주택 세대주(또는 세대주가 공제를 받지 않는 세대원)가 아닙니다');
    if (!houseOK) loanFailReasons.push('국민주택규모 주택(주거용 오피스텔 포함)이 아닙니다');
    if (req === 'no') loanFailReasons.push('차입금 요건(대출기관·차입 시기·임대인 계좌 입금 등)을 충족하지 못했습니다');
    if (req === 'person' && !personIncomeOK) loanFailReasons.push('거주자 차입은 총급여 5,000만원 이하만 공제 가능합니다');

    var checks = [
      {
        key: 'loanHousehold', label: '무주택 세대의 세대주(또는 세대원)', ok: householdOK,
        note: '세대주가 이 공제·장기주택저당차입금·주택마련저축 공제를 받지 않으면 근로소득이 있는 세대원도 가능합니다. 과세기간 종료일(12/31) 기준.'
      },
      {
        key: 'loanHouse', label: '국민주택규모 주택 (주거용 오피스텔 포함)', ok: houseOK,
        note: '85㎡ 이하(수도권 외 도시지역 아닌 읍·면 100㎡ 이하). 월세 세액공제와 달리 기준시가 4억원 이하 대안은 없습니다.'
      },
      {
        key: 'loanReq', label: '차입금 요건', ok: reqOK,
        note: req === 'bank'
          ? '대출기관 차입 — 입주일·전입일 중 빠른 날부터 전후 3개월 이내, 대출기관에서 임대인 계좌로 직접 입금.'
          : req === 'person'
            ? '대부업 외 거주자 차입 — 총급여 5,000만원 이하, 입주일·전입일 중 빠른 날부터 전후 1개월 이내, 시중 금리보다 낮은 이자율.'
            : '차입금 요건을 충족하지 못했습니다.'
      },
      {
        key: 'savings', label: '주택청약종합저축 (연 300만원 납입한도)', ok: savingsEligible || savings === 0,
        note: savings === 0
          ? '납입액이 없으면 청약저축 공제는 0원입니다.'
          : savingsEligible
            ? '총급여 7,000만원 이하 · 무주택 세대의 세대주 또는 배우자 — 납입액 ' + won(savingsCapped) + ' × 40%.'
            : '총급여가 7,000만원을 넘거나 무주택 세대주·배우자가 아니면 청약저축 소득공제는 받을 수 없습니다.'
      }
    ];

    return {
      gross: gross, repay: repay, savings: savings, savingsCapped: savingsCapped,
      householdOK: householdOK, houseOK: houseOK, req: req, reqOK: reqOK,
      loanEligible: loanEligible, savingsEligible: savingsEligible,
      loanRaw: loanRaw, savingsRaw: savingsRaw, sumRaw: sumRaw,
      total: total, cut: cut, saving: saving, tax: tax, local: local,
      marginalRate: mrate, checks: checks, loanFailReasons: loanFailReasons
    };
  }

  /* ── 신용카드 등 사용금액 소득공제 (조특법 §126의2, 전통시장 등 없음 단순 모델) ── */
  function computeCardDeduction(inp) {
    var gross = Math.max(0, inp.gross || 0);
    var credit = Math.max(0, inp.credit || 0);
    var debit = Math.max(0, inp.debit || 0);
    var lowLimit = floorWon(gross * CARD_THRESHOLD);
    var totalUse = credit + debit;
    var p1 = floorWon(credit * CARD_CREDIT_RATE);
    var p2 = floorWon(debit * CARD_DEBIT_RATE);
    var parts = p1 + p2;
    var sub = 0;
    var subMode = 'none';
    if (totalUse === 0) {
      subMode = 'none';
    } else if (totalUse <= lowLimit) {
      subMode = 'below';
    } else if (lowLimit <= credit) {
      subMode = 'ga';
      sub = floorWon(lowLimit * CARD_CREDIT_RATE);
    } else {
      subMode = 'na';
      sub = floorWon(credit * CARD_CREDIT_RATE) + floorWon((lowLimit - credit) * CARD_DEBIT_RATE);
    }
    var raw = totalUse > lowLimit ? Math.max(0, parts - sub) : 0;
    var baseLimit = gross > CARD_GROSS_CUT ? 2500000 : 3000000;
    var deduction = Math.min(raw, baseLimit);
    return {
      gross: gross, credit: credit, debit: debit, lowLimit: lowLimit, totalUse: totalUse,
      p1: p1, p2: p2, parts: parts, sub: sub, subMode: subMode, raw: raw,
      baseLimit: baseLimit, deduction: deduction
    };
  }

  /* ── ③ 월세 세액공제 vs 월세 현금영수증 소득공제 비교 ─────────────────── */
  function compare(inp) {
    var rc = computeRentCredit(inp);
    var gross = rc.gross;
    var cardCredit = Math.max(0, inp.cardCredit || 0);
    var cardDebit = Math.max(0, inp.cardDebit || 0);
    var rent = rc.rent;
    var mrate = rc.marginalRate;

    function savingOf(ded) {
      var t = floorWon(ded * mrate);
      var l = floorWon(t * LOCAL_RATE);
      return { tax: t, local: l, total: t + l };
    }

    // A안: 월세 세액공제 — 월세는 신용카드 등 사용금액에서 빠진다
    var cardA = computeCardDeduction({ gross: gross, credit: cardCredit, debit: cardDebit });
    var saveCardA = savingOf(cardA.deduction);
    var creditSaving = { tax: rc.credit, local: rc.local, total: rc.totalSaving };
    var totalA = saveCardA.total + creditSaving.total;

    // B안: 월세 현금영수증(30%) — 월세를 현금영수증·체크카드 30% 항목에 합산
    var cardB = computeCardDeduction({ gross: gross, credit: cardCredit, debit: cardDebit + rent });
    var saveCardB = savingOf(cardB.deduction);
    var totalB = saveCardB.total;

    var diff = totalA - totalB;
    var winner = diff > 0 ? 'credit' : (diff < 0 ? 'cash' : 'tie');

    return {
      rc: rc, marginalRate: mrate, cardCredit: cardCredit, cardDebit: cardDebit, rent: rent,
      cardA: cardA, saveCardA: saveCardA, creditSaving: creditSaving, totalA: totalA,
      cardB: cardB, saveCardB: saveCardB, totalB: totalB,
      cardDelta: cardB.deduction - cardA.deduction,
      cashExtraSaving: saveCardB.total - saveCardA.total,
      diff: diff, winner: winner
    };
  }

  /* 월세 100만원당 비교표 (한계세율 구간별) */
  function bracketTable() {
    var unit = 1000000;
    return BRACKETS.map(function (b) {
      var c17 = floorWon(unit * RATE_LOW);
      var c17t = c17 + floorWon(c17 * LOCAL_RATE);
      var c15 = floorWon(unit * RATE_BASE);
      var c15t = c15 + floorWon(c15 * LOCAL_RATE);
      var cashTax = floorWon(unit * CARD_DEBIT_RATE * b.rate);
      var cash = cashTax + floorWon(cashTax * LOCAL_RATE);
      return {
        rate: b.rate, label: b.label,
        credit17: c17t, credit15: c15t, cash: cash,
        best: c17t > cash ? 'credit' : 'cash'
      };
    });
  }

  /* ── 화면 렌더 ─────────────────────────────────────────────────────── */
  function el(id) { return document.getElementById(id); }

  function num(id) {
    var e = el(id);
    if (!e) return 0;
    var raw = String(e.value || '').replace(/[^0-9]/g, '');
    if (raw === '') return 0;
    var n = parseInt(raw, 10);
    return isNaN(n) ? 0 : n;
  }

  function sel(id, dflt) {
    var e = el(id);
    return e ? e.value : dflt;
  }

  function readAll() {
    return {
      gross: num('gross'), otherIncome: num('otherIncome'), rent: num('rent'),
      household: sel('household', 'head'), area: sel('area', 'a85'), price: sel('price', 'le4'),
      registered: sel('registered', 'yes'), contract: sel('contract', 'self'),
      repay: num('repay'), savings: num('savings'),
      loanHousehold: sel('loanHousehold', 'yes'), loanHouse: sel('loanHouse', 'yes'), loanReq: sel('loanReq', 'bank'),
      cardCredit: num('cardCredit'), cardDebit: num('cardDebit')
    };
  }

  function renderChecks(ulId, checks) {
    var ul = el(ulId);
    if (!ul) return;
    var html = '';
    checks.forEach(function (c) {
      html += '<li class="check-item' + (c.ok ? '' : ' fail') + '">'
        + '<span class="mark" aria-hidden="true">' + (c.ok ? '✓' : '✕') + '</span>'
        + '<div><b>' + c.label + '</b><span class="note">' + c.note + '</span></div>'
        + '<span class="state">' + (c.ok ? '충족' : '미충족') + '</span></li>';
    });
    ul.innerHTML = html;
  }

  function renderRent(inp) {
    var r = computeRentCredit(inp);

    if (el('totalIncomeOut')) el('totalIncomeOut').textContent = won(r.totalIncome);
    if (el('earnedIncomeOut')) el('earnedIncomeOut').textContent = won(r.earnedIncome);

    renderChecks('checkList', r.checks);
    var okCount = r.checks.filter(function (c) { return c.ok; }).length;
    if (el('checkScore')) {
      el('checkScore').textContent = okCount + '/' + r.checks.length + ' 충족';
    }
    if (el('checkSummary')) {
      el('checkSummary').textContent = okCount === r.checks.length
        ? '5가지 자격 요건을 모두 충족했습니다. 아래에서 공제액을 확인하세요.'
        : '아래 5가지 요건 중 ' + (r.checks.length - okCount) + '가지가 충족되지 않아 세액공제 대상이 아닙니다.';
      el('checkSummary').className = 'limit-detail ' + (okCount === r.checks.length ? 'ok' : 'warn');
    }

    el('bigCredit').textContent = won(r.credit);
    var sub;
    if (!r.qualified) {
      sub = '입력한 요건 중 충족되지 않은 항목이 있어 월세액 세액공제는 0원입니다.';
    } else if (r.rent === 0) {
      sub = '월세액을 입력하면 바로 계산됩니다.';
    } else {
      sub = '공제대상 월세 ' + won(r.rentCapped) + ' × ' + Math.round(r.rate * 100) + '% · 지방소득세 10% 포함 절세 '
        + won(r.totalSaving) + (r.excess > 0 ? ' · 연 1,000만원 초과분 ' + won(r.excess) + ' 제외' : '');
    }
    el('bigCreditSub').textContent = sub;

    el('miniRateCell').textContent = r.qualified ? Math.round(r.rate * 100) + '%' : '대상 아님';
    el('miniRentCap').textContent = won(r.qualified ? r.rentCapped : 0);
    el('miniTotalSaving').textContent = won(r.totalSaving);
    el('miniEffective').textContent = r.rent > 0 && r.qualified ? (r.effective * 100).toFixed(2) + '%' : '—';

    var verdict = el('verdictRent');
    if (!r.qualified) {
      verdict.className = 'verdict warn';
      verdict.innerHTML = '<strong>월세액 세액공제 대상이 아닙니다.</strong> '
        + (r.failReasons.length ? '미충족 항목: ' + r.failReasons.join(' · ') + '. ' : '')
        + '다만 월세액 세액공제를 받지 못하는 근로자는 월세 현금영수증(30%)을 신용카드 등 사용금액 소득공제로 돌릴 수 있으니 아래 ③ 비교를 확인하세요.';
    } else if (r.rent === 0) {
      verdict.className = 'verdict';
      verdict.innerHTML = '<strong>월세액을 입력하세요.</strong> 지급한 월세액이 연 1,000만원을 넘으면 초과분은 없는 것으로 보고 계산합니다.';
    } else {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>월세액 세액공제 대상입니다 — ' + Math.round(r.rate * 100) + '% 적용.</strong> ' + r.rateReason
        + '. 공제대상 월세 ' + won(r.rentCapped) + ' × ' + Math.round(r.rate * 100) + '% = 세액공제 ' + won(r.credit)
        + ' (+ 지방소득세 ' + won(r.local) + ' = ' + won(r.totalSaving) + ' 절세).'
        + (r.excess > 0 ? ' 월세가 한도를 넘어 ' + won(r.excess) + '은 공제되지 않습니다.' : '');
    }

    var rows = [
      ['총급여액 (근로소득)', won(r.gross), '연말정산 원천징수영수증의 총급여액'],
      ['근로소득금액 (총급여 − 근로소득공제)', won(r.earnedIncome), '소득세법 제47조 근로소득공제 반영'],
      ['근로소득 외 종합소득금액', won(r.otherIncome), '사업·임대·이자·배당 등 합산 소득'],
      ['추정 종합소득금액', won(r.totalIncome), '기준 7,000만원 이하 (17% 구간은 4,500만원 이하)'],
      ['적용 공제율', r.qualified ? Math.round(r.rate * 100) + '%' : '대상 아님', r.rateReason || '자격 요건 미충족'],
      ['연간 월세액', won(r.rent), '임대차계약서·계좌이체 내역으로 확인'],
      ['공제대상 월세액', won(r.qualified ? r.rentCapped : 0), '연 1,000만원 한도 (초과분은 없는 것으로 봄)'],
      ['한도 초과 월세액', won(r.excess), '공제 대상에서 제외'],
      ['세액공제액', won(r.credit), '종합소득산출세액에서 직접 차감'],
      ['지방소득세 상당액 (10%)', won(r.local), '소득세 감소에 따른 지방소득세 감소'],
      ['합계 절세액', won(r.totalSaving), '세액공제 + 지방소득세']
    ];
    var html = '';
    rows.forEach(function (row, i) {
      var cls = i === rows.length - 1 ? ' class="total-row"' : '';
      html += '<tr' + cls + '><td>' + row[0] + '</td><td class="num">' + row[1] + '</td><td class="muted">' + row[2] + '</td></tr>';
    });
    el('detailBody').innerHTML = html;
  }

  function renderLoan(inp) {
    var l = computeLoan(inp);

    renderChecks('loanCheckList', l.checks);

    el('bigLoan').textContent = won(l.total);
    el('bigLoanSub').textContent = l.total > 0
      ? '소득공제 ' + won(l.total) + ' · 추정 한계세율 ' + Math.round(l.marginalRate * 100) + '% 기준 예상 절세 '
        + won(l.saving) + ' (지방소득세 포함)'
      : '원리금 상환액 또는 청약저축 납입액을 입력하면 바로 계산됩니다.';

    el('miniLoanRaw').textContent = won(l.loanRaw);
    el('miniSavingsRaw').textContent = won(l.savingsRaw);
    el('miniLoanTotal').textContent = won(l.total);
    el('miniLoanSaving').textContent = won(l.saving);

    var verdict = el('verdictLoan');
    if (l.total === 0) {
      verdict.className = 'verdict warn';
      verdict.innerHTML = '<strong>소득공제 0원.</strong> '
        + (l.repay === 0 && l.savings === 0
          ? '연간 원리금 상환액 또는 주택청약종합저축 납입액을 입력하세요.'
          : (l.loanFailReasons.length ? '원리금 상환액 공제 불가 사유: ' + l.loanFailReasons.join(' · ') + '.' : '공제 요건을 충족하는 금액이 없습니다.'));
    } else {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>합계 소득공제 ' + won(l.total) + '.</strong> 원리금 상환액의 40%(' + won(l.loanRaw)
        + ') + 주택청약종합저축 40%(' + won(l.savingsRaw) + ')에서 연 400만원 한도를 적용한 금액입니다.'
        + (l.cut > 0 ? ' 한도를 넘는 ' + won(l.cut) + '은 공제되지 않습니다.' : '');
    }

    var rows = [
      ['연간 주택임차차입금 원리금 상환액', won(l.repay), '전세금·월세보증금 대출의 원금 + 이자 상환액'],
      ['× 40% (소득세법 §52④)', won(l.loanRaw), l.loanEligible ? '공제 대상' : '요건 미충족 또는 상환액 0'],
      ['주택청약종합저축 연간 납입액', won(l.savings), '연 300만원 납입한도'],
      ['납입한도 적용액', won(l.savingsCapped), 'min(납입액, 300만원)'],
      ['× 40% (조특법 §87②)', won(l.savingsRaw), l.savingsEligible ? '총급여 7,000만원 이하 · 무주택 세대주·배우자' : '총급여 초과 또는 비납입·비대상'],
      ['합계 (한도 적용 전)', won(l.sumRaw), '원리금 상환액 공제 + 청약저축 공제'],
      ['연 400만원 한도 적용', won(l.total), '초과분 ' + won(l.cut) + ' 제외'],
      ['예상 절세 (한계세율 ' + Math.round(l.marginalRate * 100) + '%·지방세 포함)', won(l.saving), '소득공제 → 과세표준 감소']
    ];
    var html = '';
    rows.forEach(function (row, i) {
      var cls = i === rows.length - 1 ? ' class="total-row"' : '';
      html += '<tr' + cls + '><td>' + row[0] + '</td><td class="num">' + row[1] + '</td><td class="muted">' + row[2] + '</td></tr>';
    });
    el('loanDetailBody').innerHTML = html;
  }

  function renderCompare(inp) {
    var c = compare(inp);
    var rc = c.rc;

    el('vsA').textContent = won(c.totalA);
    el('vsB').textContent = won(c.totalB);
    el('vsANote').innerHTML = '월세 제외 카드 소득공제 절세 <strong>' + won(c.saveCardA.total) + '</strong> + 월세 세액공제 절세 <strong>'
      + won(c.creditSaving.total) + '</strong>';
    el('vsBNote').innerHTML = '카드 소득공제 절세 <strong>' + won(c.saveCardB.total) + '</strong> (월세 ' + won(c.rent) + '을 현금영수증 30%에 합산)';

    var cardA = el('vsCardA'), cardB = el('vsCardB');
    if (cardA) cardA.classList.toggle('win', c.winner === 'credit');
    if (cardB) cardB.classList.toggle('win', c.winner === 'cash');
    if (el('vsBadgeA')) el('vsBadgeA').hidden = c.winner !== 'credit';
    if (el('vsBadgeB')) el('vsBadgeB').hidden = c.winner !== 'cash';

    var verdict = el('verdictCompare');
    if (c.winner === 'tie') {
      verdict.className = 'verdict';
      verdict.innerHTML = '<strong>두 방법의 절세액이 같습니다 (' + won(c.totalA) + ').</strong> 월세액 세액공제 대상이라면 세액공제를 받은 월세는 현금영수증 소득공제에 넣을 수 없으므로 둘 중 하나만 선택해야 합니다.';
    } else if (c.winner === 'credit') {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>월세 세액공제가 ' + won(c.diff) + ' 더 유리합니다.</strong> 세액공제를 받은 월세는 현금영수증을 통한 신용카드 등 사용금액 소득공제를 적용받을 수 없어 둘 중 하나만 고를 수 있습니다.';
    } else {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>월세 현금영수증 소득공제가 ' + won(-c.diff) + ' 더 유리합니다.</strong> '
        + (!rc.qualified ? '현재 입력 기준으로 월세액 세액공제 대상이 아니기 때문입니다(미충족: ' + (rc.failReasons.join(' · ') || '월세액 0') + '). ' : '')
        + '임대인이 현금영수증 발급에 응하지 않으면 이 방법은 쓸 수 없습니다.';
    }

    var rows = [
      ['신용카드 사용액 (월세 제외)', won(c.cardCredit), won(c.cardCredit)],
      ['체크·현금영수증 사용액 (월세 제외)', won(c.cardDebit), won(c.cardDebit) + ' + 월세 ' + won(c.rent)],
      ['최저사용금액 (총급여 25%)', won(c.cardA.lowLimit), won(c.cardB.lowLimit)],
      ['신용카드 등 사용금액 소득공제', won(c.cardA.deduction), won(c.cardB.deduction) + (c.cardDelta > 0 ? ' (+' + won(c.cardDelta) + ')' : '')],
      ['카드 소득공제 절세 (한계세율 ' + Math.round(c.marginalRate * 100) + '%)', won(c.saveCardA.total), won(c.saveCardB.total)],
      ['월세 세액공제 (' + (rc.qualified ? Math.round(rc.rate * 100) + '%' : '대상 아님') + ')', won(c.creditSaving.total), '0원'],
      ['합계 절세액', won(c.totalA), won(c.totalB)]
    ];
    var html = '';
    rows.forEach(function (row, i) {
      var cls = i === rows.length - 1 ? ' class="total-row"' : '';
      html += '<tr' + cls + '><td>' + row[0] + '</td><td class="num">' + row[1] + '</td><td class="num">' + row[2] + '</td></tr>';
    });
    el('vsBody').innerHTML = html;

    var bt = bracketTable();
    var bhtml = '';
    bt.forEach(function (b) {
      bhtml += '<tr><td>' + Math.round(b.rate * 100) + '%</td><td class="num">' + b.label
        + '</td><td class="num">' + won(b.credit17) + '</td><td class="num">' + won(b.credit15)
        + '</td><td class="num">' + won(b.cash) + '</td><td class="num"><strong>세액공제</strong></td></tr>';
    });
    el('bracketBody').innerHTML = bhtml;
    el('bracketNote').textContent = '월세 100만원당 절세액입니다. 세액공제는 17%(지방소득세 포함 18.7%)·15%(16.5%)가 월세액에 바로 적용되고, '
      + '현금영수증 소득공제는 30% × 본인의 한계세율 × 1.1로 계산됩니다. 최고 한계세율 45%에서도 14.85%로 세액공제(15%·17%)보다 작아, '
      + '세액공제 대상이라면 세액공제가 항상 유리합니다(단, 카드 소득공제 한도를 이미 채워 추가 공제가 0이면 차이는 더 커집니다).';
  }

  function render() {
    var inp = readAll();
    renderRent(inp);
    renderLoan(inp);
    renderCompare(inp);
  }

  function bindMoneyInputs() {
    var inputs = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('blur', function () {
        if (inp.value.trim() === '') { inp.value = '0'; render(); return; }
        inp.value = comma(inp.value);
        render();
      });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos !== null) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) { }
        }
        render();
      });
    });
    ['household', 'area', 'price', 'registered', 'contract', 'loanHousehold', 'loanHouse', 'loanReq'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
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
    var reset = el('resetBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        var moneyInputs = document.querySelectorAll('input.money-input');
        Array.prototype.forEach.call(moneyInputs, function (inp) {
          inp.value = inp.getAttribute('data-default') || '0';
        });
        ['household', 'area', 'price', 'registered', 'contract', 'loanHousehold', 'loanHouse', 'loanReq'].forEach(function (id) {
          var e = el(id);
          if (e) e.selectedIndex = 0;
        });
        render();
      });
    }
  }

  function init() {
    bindMoneyInputs();
    bindChips();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__rentCreditCalc = {
    computeRentCredit: computeRentCredit,
    computeLoan: computeLoan,
    computeCardDeduction: computeCardDeduction,
    compare: compare,
    bracketTable: bracketTable,
    earnedIncomeDeduction: earnedIncomeDeduction,
    marginalRate: marginalRate,
    BRACKETS: BRACKETS,
    CONST: {
      RENT_LIMIT: RENT_LIMIT, RATE_LOW: RATE_LOW, RATE_BASE: RATE_BASE,
      GROSS_LIMIT: GROSS_LIMIT, INCOME_LIMIT: INCOME_LIMIT,
      LOW_GROSS: LOW_GROSS, LOW_INCOME: LOW_INCOME,
      LOAN_RATE: LOAN_RATE, LOAN_COMBINED_LIMIT: LOAN_COMBINED_LIMIT,
      SAVINGS_RATE: SAVINGS_RATE, SAVINGS_LIMIT: SAVINGS_LIMIT,
      SAVINGS_GROSS_LIMIT: SAVINGS_GROSS_LIMIT, PERSON_LOAN_GROSS_LIMIT: PERSON_LOAN_GROSS_LIMIT
    }
  };
})();
