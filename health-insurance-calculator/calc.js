/* 2026 건강보험료 계산기 — 지역가입자 vs 퇴직 후 임의계속가입 보험료 & 피부양자 탈락 요건 판정
   근거(1차 출처, 확인일 2026-12-21):
     - 국민건강보험공단 「2026년도 보험료율 인상 안내」(2025-12-04)
       · 직장가입자 건강보험료율 7.19%(2025년 7.09%, 전년대비 1.48% 인상)
       · 지역가입자 재산보험료부과점수당 금액 211.5원(2025년 208.4원)
       · 장기요양보험료율 0.9448%(2025년 0.9182%)
       · 장기요양보험료 = 건강보험료 × 0.9448% ÷ 7.19% (≈ 13.14%)
     - 국민건강보험공단 「2026년 달라지는 건강보험·장기요양보험 제도 리플릿」(2026-02-04)
       · 지역 재산보험료부과점수당금액 211.5원 / 상한 4,591,740원, 하한 20,160원
     - 「월별 건강보험료액의 상한과 하한에 관한 고시」(보건복지부고시 제2025-222호, 2025-12-24, 시행 2026-01-01)
       · 제2조: 직장가입자 보수월액보험료 상한 9,183,480원 / 직장 소득월액보험료·지역가입자 월별 보험료액 상한 4,591,740원
       · 제3조: 직장가입자 보수월액보험료·지역가입자 월별 보험료액 하한 20,160원
     - 「보험료 경감고시」(보건복지부고시 제2025-221호, 2025-12-24, 시행 2026-01-01)
       · 제9조: 임의계속가입자의 보수월액보험료 100분의 50 경감
       · 제2조②: 경감적용 후 보험료가 2,000원 미만이면 2,000원
     - 국민건강보험공단 「지역가입자 부과체계」·「재산등급별 점수(시행령 제42조제1항 관련 [별표 4])」
       · 건강보험료 = (소득월액 × 7.19%) + (재산보험료부과점수 × 211.5원)
       · 소득월액 28만원 이하 세대: 소득월액 최저보험료(하한 20,160원) + 재산보험료
       · 재산 기본공제 1억원(2024.2.13. 시행령 별표 4 개정, 2024년 2월분부터)
       · 자동차 부과 폐지(2024.2.13. 시행령 별표 4 제4호 삭제, 2024년 2월분부터)
       · 재산세 과세표준(해당 연도 6월 1일 기준) − 1억원 → 60개 등급 점수표
       · 무주택 세대 임차 평가액 = {보증금 + (월세 × 40)} × 30%
     - 국민건강보험공단 「임의계속가입자 가입안내」·국민건강보험법 제110조·시행령 제77조·시행규칙 제62조
       · 대상: 사용관계가 끝난 날 이전 18개월 동안 직장가입자 자격 통산 1년(365일) 이상
       · 신청기한: 지역가입자가 된 이후 최초 고지받은 지역보험료의 납부기한에서 2개월이 지나기 이전
       · 보험료: 퇴직 월 포함 보수월액보험료 산정 최근 12개월간 보수월액 평균 × 7.19% + 보수 외 소득월액보험료
         (전액 본인 부담, 제110조 제5항 → 고시 제9조로 보수월액보험료 50% 경감)
       · 기간: 사용관계가 끝난 날의 다음 날부터 기산 36개월이 되는 날을 넘지 않는 범위
       · 직장가입자와 동일하게 피부양자 등재 가능
     - 국민건강보험법 시행규칙 제2조·별표 1(부양요건, 2018.3.6.)·별표 1의2(소득·재산요건, 2025.4.23.)
       · 소득: 영 제41조① 각 호 소득 합계 연 2,000만원 이하
       · 사업소득: 없을 것. 단 사업자등록이 없는 경우(주택임대소득 제외)·
         장애인·국가유공자·보훈보상대상 상이자는 연 500만원 이하이면 없는 것으로 봄
       · 기혼자: 부부 모두 소득요건 충족
       · 재산: 재산세 과세표준 합 5.4억원 이하, 또는 5.4억원 초과 9억원 이하이면서 연 소득 1,000만원 이하
       · 형제자매: 재산세 과표 1.8억원 이하 + 만 30세 미만·65세 이상·장애인·국가유공·보훈상이자 + 미혼
     - 국민건강보험법 시행규칙 제44조(소득 산정방법): 사업·기타·이자·배당 100%, 근로·연금 50%,
       분리과세 금융소득 연 1,000만원 이하 미합산
     - 노인장기요양보험법 제9조①(2026.5.26. 개정): 장기요양보험료율 비율은 소수점 이하 다섯째자리에서 반올림(13.14%)
     - 4대사회보험 정보연계센터 「4대사회보험료 모의계산」 2026년 기준: 원 단위 절사·10원 미만 절사 예시
*/
(function () {
  'use strict';

  /* ── 2026년 기준 상수 ─────────────────────────────────────────── */
  var RATE = 0.0719;               // 건강보험료율 7.19%
  var LTC_RATE = 0.009448;         // 장기요양보험료율 0.9448%
  var LTC_RATIO = 0.1314;          // 0.9448 ÷ 7.19 = 0.1314047… → 소수점 이하 다섯째자리 반올림 13.14%
  var POINT_VALUE = 211.5;         // 재산보험료부과점수당 금액
  var PROPERTY_DEDUCTION = 100000000; // 재산 기본공제 1억원
  var LOWER_BOUND = 20160;         // 지역가입자·직장 보수월액보험료 하한
  var UPPER_BOUND_REGION = 4591740; // 지역가입자 월별 보험료액 상한
  var UPPER_BOUND_SALARY = 9183480; // 직장가입자 보수월액보험료 상한
  var MIN_INCOME_MONTHLY = 280000; // 소득월액 28만원 이하 → 하한
  var FINANCIAL_EXEMPT = 10000000; // 분리과세 금융소득 1,000만원 이하 미합산

  // 의존 요건
  var DEP_INCOME_LIMIT = 20000000;     // 합산소득 2,000만원
  var DEP_BIZ_LIMIT = 5000000;         // 사업소득 500만원(예외)
  var DEP_PROPERTY_LIMIT = 540000000;  // 재산세 과표 5.4억
  var DEP_PROPERTY_HIGH = 900000000;   // 5.4억 초과 ~ 9억 이하 (소득 1,000만원 이하)
  var DEP_PROPERTY_INCOME = 10000000;  // 1,000만원
  var DEP_SIBLING_PROPERTY = 180000000; // 형제자매 1.8억

  // 재산등급별 점수 (국민건강보험법 시행령 제42조제1항 관련 [별표 4]) — 1억원 공제 후 재산금액(만원)
  var PROPERTY_GRADES = [
    [450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195],
    [4050, 219], [4500, 244], [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386],
    [9570, 412], [10700, 439], [11900, 465], [13300, 490], [14800, 516], [16400, 535], [18300, 559],
    [20400, 586], [22700, 611], [25300, 637], [28100, 659], [31300, 681], [34900, 706], [38800, 731],
    [43200, 757], [48100, 785], [53600, 812], [59700, 841], [66500, 881], [74000, 921], [82400, 961],
    [91800, 1001], [103000, 1041], [114000, 1091], [127000, 1141], [142000, 1191], [158000, 1241],
    [176000, 1291], [196000, 1341], [218000, 1391], [242000, 1451], [270000, 1511], [300000, 1571],
    [330000, 1641], [363000, 1711], [399300, 1781], [439230, 1851], [483153, 1921], [531468, 1991],
    [584615, 2061], [643077, 2131], [707385, 2201], [778124, 2271], [Infinity, 2341]
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }
  function floor10(n) { return Math.floor(((n || 0) + 1e-7) / 10) * 10; }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function comma(v) {
    return String(v == null ? '' : v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function toInt(v, dflt) {
    var n = parseInt(String(v == null ? '' : v).replace(/[^0-9-]/g, ''), 10);
    return isNaN(n) ? (dflt || 0) : n;
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  /* ── 재산등급별 점수 ───────────────────────────────────────────── */
  function propertyPoints(afterDeductionWon) {
    if (!(afterDeductionWon > 0)) return { grade: 0, points: 0 };
    var man = afterDeductionWon / 10000; // 만원
    for (var i = 0; i < PROPERTY_GRADES.length; i++) {
      if (man <= PROPERTY_GRADES[i][0]) return { grade: i + 1, points: PROPERTY_GRADES[i][1] };
    }
    return { grade: 60, points: 2341 };
  }

  /* ── 지역가입자 보험료 (소득분 + 재산분) ────────────────────────── */
  function computeRegion(inp) {
    inp = inp || {};
    var biz = Math.max(0, inp.biz || 0);
    var other = Math.max(0, inp.other || 0);
    var interest = Math.max(0, inp.interest || 0);
    var work = Math.max(0, inp.work || 0);
    var pension = Math.max(0, inp.pension || 0);

    // 시행규칙 제44조: 사업·기타 전액, 이자·배당은 분리과세 1,000만원 초과 시 합산, 근로·연금 50%
    var interestReflect = interest > FINANCIAL_EXEMPT ? interest : 0;
    var workPensionReflect = floorWon((work + pension) * 0.5);
    var reflectAnnual = biz + other + interestReflect + workPensionReflect;

    var incomeMonthly = reflectAnnual / 12;
    var incomePart;
    if (incomeMonthly <= MIN_INCOME_MONTHLY) {
      incomePart = LOWER_BOUND;
    } else {
      incomePart = Math.max(LOWER_BOUND, floorWon(incomeMonthly * RATE));
    }

    var deposit = Math.max(0, inp.deposit || 0);
    var monthlyRent = Math.max(0, inp.monthlyRent || 0);
    var rentEval = (deposit > 0 || monthlyRent > 0) ? floorWon((deposit + monthlyRent * 40) * 0.30) : 0;
    var propertyInput = Math.max(0, inp.property || 0);
    var propertyTotal = propertyInput + rentEval;
    var propertyAfter = Math.max(0, propertyTotal - PROPERTY_DEDUCTION);
    var pts = propertyPoints(propertyAfter);
    var propertyPart = floorWon(pts.points * POINT_VALUE);

    var rawHealth = incomePart + propertyPart;
    var health = clamp(floor10(rawHealth), LOWER_BOUND, UPPER_BOUND_REGION);
    var ltc = floor10(health * LTC_RATIO);
    var total = health + ltc;

    return {
      biz: biz, other: other, interest: interest, work: work, pension: pension,
      interestReflect: interestReflect, workPensionReflect: workPensionReflect,
      reflectAnnual: reflectAnnual, incomeMonthly: incomeMonthly,
      incomePart: incomePart,
      deposit: deposit, monthlyRent: monthlyRent, rentEval: rentEval,
      propertyInput: propertyInput, propertyTotal: propertyTotal,
      propertyAfter: propertyAfter, grade: pts.grade, points: pts.points, propertyPart: propertyPart,
      rawHealth: rawHealth, health: health, ltc: ltc, total: total,
      cappedLow: rawHealth < LOWER_BOUND, cappedHigh: rawHealth > UPPER_BOUND_REGION
    };
  }

  /* ── 임의계속가입자 보험료 ───────────────────────────────────────── */
  function computeVoluntary(inp) {
    inp = inp || {};
    var avgPay = Math.max(0, inp.avgPay || 0);
    var fullRaw = floorWon(avgPay * RATE);
    var fullHealth = clamp(fullRaw, LOWER_BOUND, UPPER_BOUND_SALARY);
    // 보험료 경감고시 제9조: 보수월액보험료의 100분의 50 경감
    var reducedHealth = Math.max(2000, floorWon(fullHealth * 0.5));
    // 경감 대상은 보수월액보험료만 — 보수 외 소득월액보험료는 경감 없음
    var extra = Math.max(0, inp.extraNonSalary || 0);
    var health = reducedHealth + extra;
    var ltc = floor10(health * LTC_RATIO);
    var total = health + ltc;

    // 재직 중 근로자 본인부담(보수월액보험료의 50%) — 경감 후 임의계속 보험료와 같은 금액
    var inServiceHealth = reducedHealth;
    var inServiceLtc = floor10(inServiceHealth * LTC_RATIO);
    var inServiceTotal = inServiceHealth + inServiceLtc;

    return {
      avgPay: avgPay, fullRaw: fullRaw, fullHealth: fullHealth, reducedHealth: reducedHealth,
      extraNonSalary: extra, health: health, ltc: ltc, total: total,
      inServiceHealth: inServiceHealth, inServiceLtc: inServiceLtc, inServiceTotal: inServiceTotal,
      cappedLow: fullRaw < LOWER_BOUND, cappedHigh: fullRaw > UPPER_BOUND_SALARY
    };
  }

  /* ── 날짜 도우미 ───────────────────────────────────────────────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseDate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }

  function fmtDate(d) {
    if (!d) return '';
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function addMonthsDate(d, months) {
    if (!d) return null;
    var y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
    var total = y * 12 + m + months;
    var ny = Math.floor(total / 12), nm = total % 12;
    var lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
    return new Date(Date.UTC(ny, nm, Math.min(day, lastDay)));
  }

  // 신청기한 = 최초 지역보험료 납부기한 + 2개월
  function volDeadline(dueDateStr) {
    var d = parseDate(dueDateStr);
    if (!d) return null;
    return fmtDate(addMonthsDate(d, 2));
  }

  // 최대 유지 종료일 = 퇴직일 + 36개월 (사용관계가 끝난 다음 날부터 기산하여 36개월이 되는 날)
  function volEndDate(retireDateStr) {
    var d = parseDate(retireDateStr);
    if (!d) return null;
    return fmtDate(addMonthsDate(d, 36));
  }

  function daysBetween(fromStr, toStr) {
    var a = parseDate(fromStr), b = parseDate(toStr);
    if (!a || !b) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  /* ── 피부양자 자격 판정 ──────────────────────────────────────────── */
  function judgeDependent(inp) {
    inp = inp || {};
    var relation = inp.relation || 'parent';
    var cohabit = inp.cohabit === 'yes';
    var marital = inp.marital || 'single';
    var age = inp.age == null ? 60 : inp.age;
    var special = !!inp.special;
    var bizReg = !!inp.bizReg;
    var rental = !!inp.rental;
    var supportOk = !!inp.supportOk;

    var work = Math.max(0, inp.work || 0);
    var biz = Math.max(0, inp.biz || 0);
    var interest = Math.max(0, inp.interest || 0);
    var pension = Math.max(0, inp.pension || 0);
    var other = Math.max(0, inp.other || 0);
    var spouseIncome = Math.max(0, inp.spouseIncome || 0);
    var property = Math.max(0, inp.property || 0);
    var incomeTotal = work + biz + interest + pension + other;

    var checks = [];

    // 1) 부양요건 (시행규칙 별표 1)
    var support = { key: 'support', label: '부양요건', pass: true, detail: '', standard: '별표 1 (관계·동거별 기준)' };
    if (relation === 'spouse') {
      support.pass = true;
      support.detail = '배우자 — 동거·비동거 모두 부양 인정';
    } else if (relation === 'parent') {
      if (cohabit) {
        support.pass = true;
        support.detail = '직계존속(부모·조부모·배우자 부모) — 동거 시 부양 인정';
      } else if (supportOk) {
        support.pass = true;
        support.detail = '비동거 직계존속 — 동거 중인 형제자매가 없거나 보수·소득이 없어 부양 인정';
      } else {
        support.pass = null;
        support.detail = '비동거 직계존속 — 부모와 동거하고 있는 형제자매가 없거나 있어도 보수·소득이 없어야 합니다(확인 필요)';
      }
    } else if (relation === 'child') {
      if (cohabit) {
        support.pass = true;
        support.detail = '직계비속(자녀) — 동거 시 부양 인정';
      } else if (marital === 'married') {
        support.pass = false;
        support.detail = '비동거 직계비속은 미혼(이혼·사별 포함)인 경우만 부양 인정 — 기혼 자녀는 부양요건 불충족';
      } else {
        support.pass = true;
        support.detail = '비동거 직계비속 — 미혼(이혼·사별 포함)으로 부양 인정';
      }
    } else if (relation === 'childInLaw') {
      if (cohabit) {
        support.pass = true;
        support.detail = '직계비속의 배우자(며느리·사위) — 동거 시 부양 인정';
      } else {
        support.pass = false;
        support.detail = '직계비속의 배우자(며느리·사위)는 비동거 시 부양 불인정';
      }
    } else if (relation === 'sibling') {
      var ageOk = (age < 30) || (age >= 65) || special;
      if (!ageOk) {
        support.pass = false;
        support.detail = '형제·자매는 만 30세 미만, 만 65세 이상, 장애인 또는 국가유공·보훈보상 상이자만 피부양자 가능';
      } else if (marital === 'married') {
        support.pass = false;
        support.detail = '형제·자매는 미혼(이혼·사별 포함)이어야 함';
      } else if (supportOk) {
        support.pass = true;
        support.detail = cohabit
          ? '동거 형제·자매 — 부모가 없거나 있어도 보수·소득이 없어 부양 인정'
          : '비동거 형제·자매 — 부모 및 직장가입자 외 다른 형제·자매가 없거나 보수·소득이 없어 부양 인정';
      } else {
        support.pass = null;
        support.detail = cohabit
          ? '동거 형제·자매 — 부모가 없거나 있어도 보수·소득이 없어야 합니다(확인 필요)'
          : '비동거 형제·자매 — 부모와 동거 중인 형제·자매가 없거나 보수·소득이 없어야 합니다(확인 필요)';
      }
    }
    checks.push(support);

    // 2) 합산소득 2,000만원 이하
    var incomePass = incomeTotal <= DEP_INCOME_LIMIT;
    checks.push({
      key: 'income', label: '합산소득 2,000만원 이하', pass: incomePass,
      standard: '연 2,000만원 이하 (별표 1의2 제1호 가목)',
      detail: '합산소득 ' + won(incomeTotal) + ' · ' + (incomePass
        ? '기준까지 ' + won(DEP_INCOME_LIMIT - incomeTotal) + ' 여유'
        : '기준 초과 ' + won(incomeTotal - DEP_INCOME_LIMIT))
    });

    // 3) 사업소득 요건
    var bizCheck;
    if (biz <= 0) {
      bizCheck = { pass: true, detail: '사업소득 없음' };
    } else if (rental) {
      bizCheck = { pass: false, detail: '주택임대소득이 있으면 사업자등록 여부와 관계없이 사업소득 요건 미충족' };
    } else if (special) {
      bizCheck = biz <= DEP_BIZ_LIMIT
        ? { pass: true, detail: '장애인·국가유공자·보훈보상 상이자 — 사업소득 ' + won(biz) + '(연 500만원 이하 인정)' }
        : { pass: false, detail: '장애인·국가유공자·보훈보상 상이자도 사업소득이 연 500만원을 초과하면 미충족(' + won(biz) + ')' };
    } else if (bizReg) {
      bizCheck = { pass: false, detail: '사업자등록이 있으면 사업소득이 없어야 함 — 사업소득 ' + won(biz) + '(등록 0원 초과 탈락)' };
    } else {
      bizCheck = biz <= DEP_BIZ_LIMIT
        ? { pass: true, detail: '사업자등록 없음 — 사업소득 ' + won(biz) + '(연 500만원 이하 인정)' }
        : { pass: false, detail: '사업자등록은 없으나 사업소득이 연 500만원을 초과(' + won(biz) + ')' };
    }
    checks.push({
      key: 'biz', label: '사업소득 요건', pass: bizCheck.pass,
      standard: '사업소득 없음 · 예외(미등록·장애인·상이자) 연 500만원 이하 (별표 1의2 제1호 나목)',
      detail: bizCheck.detail
    });

    // 4) 기혼자 부부 소득요건
    if (marital === 'married') {
      var highTierMarried = (property > DEP_PROPERTY_LIMIT && property <= DEP_PROPERTY_HIGH);
      var spousePass = spouseIncome <= DEP_INCOME_LIMIT && !(highTierMarried && spouseIncome > DEP_PROPERTY_INCOME);
      checks.push({
        key: 'spouse', label: '기혼자 부부 소득요건', pass: spousePass,
        standard: '부부 모두 소득요건 충족 (별표 1의2 제1호 라목)',
        detail: '배우자 합산소득 ' + won(spouseIncome) + (spousePass
          ? ' · 2,000만원 이하 충족' + (highTierMarried ? ' (재산 5.4억 초과 구간: 배우자도 1,000만원 이하 필요)' : '')
          : ' · 기준 초과(부부 모두 자격 상실)')
      });
    } else {
      checks.push({
        key: 'spouse', label: '기혼자 부부 소득요건', pass: true,
        standard: '기혼인 경우 부부 모두 소득요건 충족 (별표 1의2 제1호 라목)',
        detail: '해당 없음 — 미혼·이혼·사별'
      });
    }

    // 5) 재산요건
    var propCheck;
    if (relation === 'sibling') {
      propCheck = property <= DEP_SIBLING_PROPERTY
        ? { pass: true, detail: '재산세 과표 ' + won(property) + ' — 형제·자매 기준 1억 8천만원 이하 충족' }
        : { pass: false, detail: '재산세 과표 ' + won(property) + ' — 형제·자매 기준 1억 8천만원 초과' };
    } else if (property <= DEP_PROPERTY_LIMIT) {
      propCheck = { pass: true, detail: '재산세 과표 ' + won(property) + ' — 5억 4천만원 이하 충족 (기준까지 ' + won(DEP_PROPERTY_LIMIT - property) + ' 여유)' };
    } else if (property <= DEP_PROPERTY_HIGH) {
      var propIncomePass = incomeTotal <= DEP_PROPERTY_INCOME && !(marital === 'married' && spouseIncome > DEP_PROPERTY_INCOME);
      propCheck = propIncomePass
        ? { pass: true, detail: '재산세 과표 ' + won(property) + ' — 5.4억 초과 9억 이하 구간, 소득 1,000만원 이하 충족' }
        : { pass: false, detail: '재산세 과표 ' + won(property) + ' — 5.4억 초과 9억 이하 구간은 연 소득 1,000만원 이하여야 함(현재 ' + won(incomeTotal) + ')' };
    } else {
      propCheck = { pass: false, detail: '재산세 과표 ' + won(property) + ' — 9억원 초과로 소득과 관계없이 재산요건 미충족' };
    }
    checks.push({
      key: 'property', label: '재산요건', pass: propCheck.pass,
      standard: relation === 'sibling' ? '재산세 과표 1.8억원 이하 (별표 1의2 제2호 나목)' : '재산세 과표 5.4억원 이하, 또는 5.4억 초과 9억 이하 + 소득 1,000만원 이하 (별표 1의2 제2호 가목)',
      detail: propCheck.detail
    });

    var anyFail = checks.some(function (c) { return c.pass === false; });
    var anyNull = checks.some(function (c) { return c.pass === null; });
    var status = anyFail ? 'fail' : (anyNull ? 'check' : 'ok');

    return {
      status: status, checks: checks, incomeTotal: incomeTotal, spouseIncome: spouseIncome, property: property,
      incomeHeadroom: DEP_INCOME_LIMIT - incomeTotal,
      propertyHeadroom: DEP_PROPERTY_LIMIT - property,
      bizHeadroom: DEP_BIZ_LIMIT - biz
    };
  }

  /* ── DOM 렌더링 ─────────────────────────────────────────────────── */
  function el(id) { return document.getElementById(id); }

  function numVal(id) {
    var e = el(id);
    if (!e) return 0;
    return Math.max(0, toInt(e.value, 0));
  }
  function val(id) { var e = el(id); return e ? e.value : ''; }
  function chk(id) { var e = el(id); return !!(e && e.checked); }

  function readMainInputs() {
    return {
      avgPay: numVal('avgPay'),
      monthsInsured: numVal('monthsInsured'),
      dueDate: val('dueDate'),
      retireDate: val('retireDate'),
      biz: numVal('bizIncome'),
      other: numVal('otherIncome'),
      interest: numVal('interestIncome'),
      work: numVal('workIncome'),
      pension: numVal('pensionIncome'),
      property: numVal('propertyTax'),
      deposit: numVal('deposit'),
      monthlyRent: numVal('monthlyRent'),
      extraNonSalary: numVal('extraNonSalary')
    };
  }

  function renderMain() {
    var inp = readMainInputs();
    var region = computeRegion(inp);
    var vol = computeVoluntary(inp);
    var diff = region.total - vol.total; // >0 → 임의계속이 저렴
    var months = inp.monthsInsured;
    var eligOk = months >= 12;

    // 히어로
    var hero = el('cmpHero');
    if (hero) {
      if (diff > 0) {
        hero.className = 'result-hero win-vol';
        el('heroCap').textContent = '퇴직 후 월 보험료 비교 — 임의계속가입이 더 유리';
        el('heroBig').textContent = '임의계속가입이 월 ' + won(diff) + ' 저렴';
        el('heroSub').textContent = '지역가입자 월 ' + won(region.total) + ' vs 임의계속가입자 월 ' + won(vol.total) + ' — 36개월이면 ' + won(diff * 36) + ' 차이입니다. 단, 임의계속가입은 퇴직 전 18개월 중 직장가입자 통산 1년 이상 등 요건과 신청기한을 확인하세요.';
      } else if (diff < 0) {
        hero.className = 'result-hero win-region';
        el('heroCap').textContent = '퇴직 후 월 보험료 비교 — 지역가입자가 더 유리';
        el('heroBig').textContent = '지역가입자가 월 ' + won(-diff) + ' 저렴';
        el('heroSub').textContent = '지역가입자 월 ' + won(region.total) + ' vs 임의계속가입자 월 ' + won(vol.total) + ' — 이 경우에는 임의계속가입을 신청하지 않고 지역가입자로 남는 편이 유리합니다.';
      } else {
        hero.className = 'result-hero';
        el('heroCap').textContent = '퇴직 후 월 보험료 비교';
        el('heroBig').textContent = '지역가입자와 임의계속가입이 같은 금액';
        el('heroSub').textContent = '두 제도의 월 보험료가 ' + won(region.total) + '으로 같습니다.';
      }
    }
    if (el('miniRegion')) el('miniRegion').textContent = won(region.total);
    if (el('miniVol')) el('miniVol').textContent = won(vol.total);
    if (el('miniDiff')) el('miniDiff').textContent = (diff > 0 ? '+' : '') + won(diff);
    if (el('mini36')) el('mini36').textContent = (diff > 0 ? '+' : '') + won(diff * 36);

    // 비교 표
    var tb = el('cmpTableBody');
    if (tb) {
      tb.innerHTML =
        '<tr><th>구분</th><th class="num">지역가입자</th><th class="num">임의계속가입자</th><th class="num">재직 중 본인부담(참고)</th></tr>' +
        '<tr><td>기준</td><td class="muted">소득월액 × 7.19% + 재산점수 × 211.5원</td><td class="muted">평균 보수월액 × 7.19% × 50% 경감</td><td class="muted">보수월액 × 7.19% × 50%</td></tr>' +
        '<tr><td>소득분·보수월액보험료</td><td class="num">' + won(region.incomePart) + '</td><td class="num">' + won(vol.reducedHealth) + '</td><td class="num">' + won(vol.inServiceHealth) + '</td></tr>' +
        '<tr><td>재산분</td><td class="num">' + won(region.propertyPart) + '</td><td class="num">—</td><td class="num">—</td></tr>' +
        '<tr><td>건강보험료</td><td class="num">' + won(region.health) + '</td><td class="num">' + won(vol.health) + '</td><td class="num">' + won(vol.inServiceHealth) + '</td></tr>' +
        '<tr><td>장기요양보험료 (13.14%)</td><td class="num">' + won(region.ltc) + '</td><td class="num">' + won(vol.ltc) + '</td><td class="num">' + won(vol.inServiceLtc) + '</td></tr>' +
        '<tr class="total-row"><td>월 합계</td><td class="num">' + won(region.total) + '</td><td class="num">' + won(vol.total) + '</td><td class="num">' + won(vol.inServiceTotal) + '</td></tr>' +
        '<tr><td>36개월 누적</td><td class="num">' + won(region.total * 36) + '</td><td class="num">' + won(vol.total * 36) + '</td><td class="num">' + won(vol.inServiceTotal * 36) + '</td></tr>';
    }

    // 지역가입자 상세
    var rb = el('regionDetailBody');
    if (rb) {
      rb.innerHTML =
        '<tr><td>반영 소득 (연)</td><td class="num">' + won(region.reflectAnnual) + '</td><td class="muted">사업 ' + won(region.biz) + ' + 기타 ' + won(region.other) + ' + 이자·배당 ' + won(region.interestReflect) + (region.interest > 0 && region.interestReflect === 0 ? ' (1,000만원 이하 미합산)' : '') + ' + (근로+연금)×50% ' + won(region.workPensionReflect) + '</td></tr>' +
        '<tr><td>소득월액</td><td class="num">' + won(region.incomeMonthly) + '</td><td class="muted">연 소득 ÷ 12 · 28만원 이하면 하한 20,160원</td></tr>' +
        '<tr><td>① 소득분</td><td class="num">' + won(region.incomePart) + '</td><td class="muted">' + (region.incomeMonthly <= MIN_INCOME_MONTHLY ? '소득월액 28만원 이하 → 하한 20,160원' : '소득월액 × 7.19% (원 미만 버림)') + '</td></tr>' +
        '<tr><td>재산 평가액 (임차 포함)</td><td class="num">' + won(region.propertyTotal) + '</td><td class="muted">과세표준 ' + won(region.propertyInput) + ' + 전월세 평가 ' + won(region.rentEval) + '</td></tr>' +
        '<tr><td>재산 (1억원 공제 후)</td><td class="num">' + won(region.propertyAfter) + '</td><td class="muted">기본공제 1억원</td></tr>' +
        '<tr><td>재산등급 · 점수</td><td class="num">' + (region.grade ? region.grade + '등급 · ' + region.points + '점' : '0점') + '</td><td class="muted">시행령 별표 4 (60등급)</td></tr>' +
        '<tr><td>② 재산분</td><td class="num">' + won(region.propertyPart) + '</td><td class="muted">' + region.points + '점 × 211.5원 (원 미만 버림)</td></tr>' +
        '<tr><td>건강보험료 (①+②)</td><td class="num">' + won(region.health) + '</td><td class="muted">' + (region.cappedLow ? '하한 20,160원 적용' : region.cappedHigh ? '상한 4,591,740원 적용' : '10원 미만 버림') + '</td></tr>' +
        '<tr><td>장기요양보험료</td><td class="num">' + won(region.ltc) + '</td><td class="muted">건강보험료 × 0.9448 ÷ 7.19 (13.14%)</td></tr>' +
        '<tr class="total-row"><td>월 합계</td><td class="num">' + won(region.total) + '</td><td class="muted">건강보험료 + 장기요양보험료</td></tr>';
    }

    // 임의계속가입자 상세
    var vb = el('volDetailBody');
    if (vb) {
      vb.innerHTML =
        '<tr><td>퇴직 전 최근 12개월 평균 보수월액</td><td class="num">' + won(vol.avgPay) + '</td><td class="muted">퇴직 월 포함, 보수월액보험료가 산정된 최근 12개월 평균</td></tr>' +
        '<tr><td>보수월액보험료 전액 (경감 전)</td><td class="num">' + won(vol.fullHealth) + '</td><td class="muted">보수월액 × 7.19% · 상한 9,183,480원 / 하한 20,160원</td></tr>' +
        '<tr><td>보험료 경감 (50%)</td><td class="num">−' + won(vol.fullHealth - vol.reducedHealth) + '</td><td class="muted">보험료 경감고시 제9조 — 보수월액보험료의 100분의 50</td></tr>' +
        '<tr><td>경감 후 보수월액보험료</td><td class="num">' + won(vol.reducedHealth) + '</td><td class="muted">재직 중 근로자 본인부담과 같은 금액</td></tr>' +
        '<tr><td>보수 외 소득월액보험료</td><td class="num">' + won(vol.extraNonSalary) + '</td><td class="muted">연 2,000만원 초과 보수 외 소득이 있으면 별도 부과(경감 없음) — 직접 입력</td></tr>' +
        '<tr><td>건강보험료</td><td class="num">' + won(vol.health) + '</td><td class="muted">경감 후 보수월액보험료 + 보수 외 소득월액보험료</td></tr>' +
        '<tr><td>장기요양보험료</td><td class="num">' + won(vol.ltc) + '</td><td class="muted">건강보험료 × 0.9448 ÷ 7.19 (13.14%)</td></tr>' +
        '<tr class="total-row"><td>월 합계</td><td class="num">' + won(vol.total) + '</td><td class="muted">36개월 최대 ' + won(vol.total * 36) + '</td></tr>';
    }

    // 자격·기한 안내
    var box = el('eligBox');
    if (box) {
      var items = [];
      items.push('<li><strong>대상요건:</strong> ' + (eligOk
        ? '퇴직 전 18개월 동안 직장가입자 자격 통산 ' + months + '개월 — <strong>1년(12개월) 이상 충족</strong>'
        : '퇴직 전 18개월 동안 직장가입자 자격 통산 ' + months + '개월 — <strong>1년(12개월) 미만으로 대상 아님</strong>') + '</li>');
      var dl = volDeadline(inp.dueDate);
      if (dl) {
        items.push('<li><strong>신청기한:</strong> 최초 지역보험료 납부기한(' + inp.dueDate + ')에서 2개월 — <strong>' + dl + '까지</strong> (그날이 지나기 이전까지 신청) · 신청 후 최초 임의계속보험료를 그 납부기한부터 2개월이 지난 날까지 내지 않으면 자격 상실</li>');
      } else {
        items.push('<li><strong>신청기한:</strong> 지역가입자가 된 이후 최초로 고지받은 지역보험료의 <strong>납부기한에서 2개월이 지나기 이전</strong>까지 — 위에서 납부기한을 넣으면 마감일을 계산합니다.</li>');
      }
      var end = volEndDate(inp.retireDate);
      if (end) {
        items.push('<li><strong>최대 유지기간:</strong> 퇴직일의 다음 날부터 기산해 36개월이 되는 날까지 — <strong>' + end + '까지</strong>(퇴직일 ' + inp.retireDate + ' 기준)</li>');
      } else {
        items.push('<li><strong>최대 유지기간:</strong> 사용관계가 끝난 날의 다음 날부터 기산해 <strong>36개월</strong>이 되는 날을 넘지 않는 범위 — 퇴직일을 넣으면 만료 예정일을 계산합니다.</li>');
      }
      items.push('<li><strong>참고:</strong> 임의계속가입자는 직장가입자와 동일하게 피부양자 등재가 가능합니다. 다른 사업장에 취업하거나 소득·재산 변동으로 자격이 바뀌면 임의계속 자격도 그 전날까지 유지됩니다.</li>');
      box.innerHTML = '<ul>' + items.join('') + '</ul>';
    }
  }

  /* ── 피부양자 판정 ─────────────────────────────────────────────── */
  function readDepInputs() {
    return {
      relation: val('relation') || 'parent',
      cohabit: val('cohabit') || 'no',
      marital: val('marital') || 'single',
      age: toInt(val('age'), 60),
      special: chk('special'),
      bizReg: chk('bizReg'),
      rental: chk('rentalIncome'),
      work: numVal('depWork'),
      biz: numVal('depBiz'),
      interest: numVal('depInterest'),
      pension: numVal('depPension'),
      other: numVal('depOther'),
      spouseIncome: numVal('depSpouse'),
      property: numVal('depProperty'),
      supportOk: chk('supportOk')
    };
  }

  function renderDep() {
    var inp = readDepInputs();
    var r = judgeDependent(inp);
    var hero = el('depHero');
    var cap = el('depHeroCap'), big = el('depHeroBig'), sub = el('depHeroSub');
    if (hero && big) {
      if (r.status === 'ok') {
        hero.className = 'result-hero dep-ok';
        if (cap) cap.textContent = '피부양자 자격 판정 — 요건 충족';
        big.textContent = '피부양자 자격 유지 가능';
        if (sub) sub.textContent = '소득·재산·사업소득·부양요건을 모두 충족합니다. 실제 자격은 공단의 소득·재산 자료 반영(매년 11월)과 확인으로 확정됩니다.';
      } else if (r.status === 'fail') {
        hero.className = 'result-hero dep-fail';
        if (cap) cap.textContent = '피부양자 자격 판정 — 탈락 요건 해당';
        var fails = r.checks.filter(function (c) { return c.pass === false; }).map(function (c) { return c.label; });
        big.textContent = '피부양자 탈락 — ' + fails.join(' · ');
        if (sub) sub.textContent = '탈락하면 지역가입자로 전환되어 소득과 재산을 기준으로 지역보험료가 부과됩니다. 위 ① 계산기로 예상 지역보험료를 확인해 보세요.';
      } else {
        hero.className = 'result-hero dep-check';
        if (cap) cap.textContent = '피부양자 자격 판정 — 확인 필요';
        big.textContent = '소득·재산은 충족 — 부양요건만 확인 필요';
        if (sub) sub.textContent = '아래 부양요건(동거·형제자매 등)을 확인하지 않은 항목이 있습니다. 체크박스를 확인해 주세요.';
      }
    }

    var tb = el('depChecksBody');
    if (tb) {
      tb.innerHTML =
        '<tr><th>요건</th><th>기준</th><th>내 값 · 판정</th></tr>' +
        r.checks.map(function (c) {
          var badge = c.pass === true ? '<span class="chip-mini ok">충족</span>'
            : c.pass === false ? '<span class="chip-mini no">미충족</span>'
              : '<span class="chip-mini chk">확인 필요</span>';
          return '<tr><td><strong>' + c.label + '</strong></td><td class="muted">' + c.standard + '</td><td>' + badge + ' ' + c.detail + '</td></tr>';
        }).join('');
    }

    var hr = el('depHeadroom');
    if (hr) {
      var lines = [];
      lines.push('<li>합산소득 2,000만원 기준: ' + (r.incomeHeadroom >= 0 ? '여유 <strong>' + won(r.incomeHeadroom) + '</strong>' : '초과 <strong>' + won(-r.incomeHeadroom) + '</strong>') + ' (현재 ' + won(r.incomeTotal) + ')</li>');
      lines.push('<li>재산세 과표 5.4억원 기준(형제·자매 1.8억원): ' + (r.propertyHeadroom >= 0 ? '여유 <strong>' + won(r.propertyHeadroom) + '</strong>' : '초과 <strong>' + won(-r.propertyHeadroom) + '</strong>') + ' (현재 ' + won(r.property) + ')</li>');
      lines.push('<li>사업소득 500만원 기준(미등록·장애인·상이자 예외): ' + (r.bizHeadroom >= 0 ? '여유 <strong>' + won(r.bizHeadroom) + '</strong>' : '초과 <strong>' + won(-r.bizHeadroom) + '</strong>') + '</li>');
      hr.innerHTML = lines.join('');
    }

    // 기혼자일 때 배우자 소득 입력 표시
    var spouseWrap = el('spouseIncomeWrap');
    if (spouseWrap) spouseWrap.hidden = !(inp.marital === 'married');
  }

  /* ── 프리셋 ─────────────────────────────────────────────────────── */
  var MAIN_PRESETS = {
    'retire-free': {
      avgPay: '3,500,000', monthsInsured: '18', dueDate: '', retireDate: '',
      bizIncome: '0', otherIncome: '0', interestIncome: '0', workIncome: '0', pensionIncome: '0',
      propertyTax: '0', deposit: '0', monthlyRent: '0', extraNonSalary: '0'
    },
    'retire-biz': {
      avgPay: '4,000,000', monthsInsured: '18', dueDate: '', retireDate: '',
      bizIncome: '30,000,000', otherIncome: '0', interestIncome: '0', workIncome: '0', pensionIncome: '0',
      propertyTax: '300,000,000', deposit: '0', monthlyRent: '0', extraNonSalary: '0'
    },
    'retire-asset': {
      avgPay: '5,000,000', monthsInsured: '18', dueDate: '', retireDate: '',
      bizIncome: '0', otherIncome: '0', interestIncome: '0', workIncome: '0', pensionIncome: '9,600,000',
      propertyTax: '600,000,000', deposit: '0', monthlyRent: '0', extraNonSalary: '0'
    },
    'retire-rent': {
      avgPay: '2,800,000', monthsInsured: '10', dueDate: '2027-01-10', retireDate: '2026-12-31',
      bizIncome: '0', otherIncome: '0', interestIncome: '0', workIncome: '0', pensionIncome: '0',
      propertyTax: '0', deposit: '200,000,000', monthlyRent: '1,000,000', extraNonSalary: '0'
    }
  };

  var DEP_PRESETS = {
    'dep-parent-ok': {
      relation: 'parent', cohabit: 'no', marital: 'married', age: '68', special: false,
      bizReg: false, rentalIncome: false,
      depWork: '0', depBiz: '0', depInterest: '0', depPension: '15,000,000', depOther: '0',
      depSpouse: '600,000', depProperty: '300,000,000', supportOk: true
    },
    'dep-parent-asset6': {
      relation: 'parent', cohabit: 'no', marital: 'married', age: '68', special: false,
      bizReg: false, rentalIncome: false,
      depWork: '0', depBiz: '0', depInterest: '0', depPension: '12,000,000', depOther: '0',
      depSpouse: '600,000', depProperty: '600,000,000', supportOk: true
    },
    'dep-biz-noreg': {
      relation: 'parent', cohabit: 'yes', marital: 'married', age: '64', special: false,
      bizReg: false, rentalIncome: false,
      depWork: '0', depBiz: '6,000,000', depInterest: '0', depPension: '0', depOther: '0',
      depSpouse: '0', depProperty: '200,000,000', supportOk: true
    },
    'dep-biz-reg': {
      relation: 'parent', cohabit: 'yes', marital: 'married', age: '58', special: false,
      bizReg: true, rentalIncome: false,
      depWork: '0', depBiz: '3,000,000', depInterest: '0', depPension: '0', depOther: '0',
      depSpouse: '0', depProperty: '200,000,000', supportOk: true
    },
    'dep-sibling': {
      relation: 'sibling', cohabit: 'yes', marital: 'single', age: '70', special: false,
      bizReg: false, rentalIncome: false,
      depWork: '0', depBiz: '0', depInterest: '0', depPension: '0', depOther: '0',
      depSpouse: '0', depProperty: '150,000,000', supportOk: true
    }
  };

  function setMainValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (e) e.value = obj[id];
    });
    renderMain();
  }

  function setDepValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!obj[id];
      else e.value = obj[id];
    });
    renderDep();
  }

  /* ── 바인딩 ─────────────────────────────────────────────────────── */
  function bindMoneyInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('input.money-input'), function (inp) {
      inp.addEventListener('blur', function () { inp.value = comma(inp.value); });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos != null && after !== before) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
        }
        if (inp.id && inp.id.indexOf('dep') === 0) renderDep(); else if (inp.id !== 'depSpouse') renderMain();
      });
    });
  }

  function bindControls() {
    ['monthsInsured', 'dueDate', 'retireDate'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderMain); e.addEventListener('change', renderMain); }
    });
    ['relation', 'cohabit', 'marital', 'age', 'special', 'bizReg', 'rentalIncome', 'supportOk', 'depSpouse'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderDep); e.addEventListener('change', renderDep); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        if (target.id && target.id.indexOf('dep') === 0) renderDep(); else renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () {
        var p = MAIN_PRESETS[b.getAttribute('data-preset')];
        if (p) setMainValues(p);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset-dep]'), function (b) {
      b.addEventListener('click', function () {
        var p = DEP_PRESETS[b.getAttribute('data-preset-dep')];
        if (p) setDepValues(p);
      });
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { setMainValues(MAIN_PRESETS['retire-biz']); });
    var rbd = el('resetDepBtn');
    if (rbd) rbd.addEventListener('click', function () { setDepValues(DEP_PRESETS['dep-parent-ok']); });
  }

  function init() {
    if (!el('avgPay')) return;
    bindMoneyInputs();
    bindControls();
    setMainValues(MAIN_PRESETS['retire-biz']);
    setDepValues(DEP_PRESETS['dep-parent-ok']);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__healthInsuranceCalc = {
    computeRegion: computeRegion,
    computeVoluntary: computeVoluntary,
    propertyPoints: propertyPoints,
    judgeDependent: judgeDependent,
    volDeadline: volDeadline,
    volEndDate: volEndDate,
    daysBetween: daysBetween,
    won: won,
    comma: comma,
    PRESETS: { main: MAIN_PRESETS, dep: DEP_PRESETS },
    CONST: {
      RATE: RATE, LTC_RATE: LTC_RATE, LTC_RATIO: LTC_RATIO, POINT_VALUE: POINT_VALUE,
      PROPERTY_DEDUCTION: PROPERTY_DEDUCTION, LOWER_BOUND: LOWER_BOUND,
      UPPER_BOUND_REGION: UPPER_BOUND_REGION, UPPER_BOUND_SALARY: UPPER_BOUND_SALARY,
      MIN_INCOME_MONTHLY: MIN_INCOME_MONTHLY, FINANCIAL_EXEMPT: FINANCIAL_EXEMPT,
      DEP_INCOME_LIMIT: DEP_INCOME_LIMIT, DEP_BIZ_LIMIT: DEP_BIZ_LIMIT,
      DEP_PROPERTY_LIMIT: DEP_PROPERTY_LIMIT, DEP_PROPERTY_HIGH: DEP_PROPERTY_HIGH,
      DEP_PROPERTY_INCOME: DEP_PROPERTY_INCOME, DEP_SIBLING_PROPERTY: DEP_SIBLING_PROPERTY,
      PROPERTY_GRADES: PROPERTY_GRADES
    }
  };
})();
