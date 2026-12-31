/*!
 * 2026~2027 기준 중위소득 & 기초생활보장(생계·의료·주거·교육급여) 수급자격·예상 급여 계산기 (웹도구 53호)
 * 순수 JS 엔진(BLB) + UI. 외부 요청·라이브러리 0. 서버 호출 없음. 100% 브라우저 로컬 계산.
 *
 * 기준일 2027-01-01 (KST). 2026·2027 모두 확정 고시로 계산합니다.
 *  - 2027: 보건복지부고시 제2026-157호(기준 중위소득·생계·의료급여, 시행 2027-01-01)
 *          국토교통부고시 제2026-455호(주거급여 선정기준·기준임대료·수선유지급여, 시행 2027-01-01)
 *          교육부고시 제2026-21호(교육급여 선정기준 2027-01-01 · 교육활동지원비 2027-03-01 시행)
 *  - 2026: 보건복지부고시 제2025-135호 · 국토교통부고시 제2025-506호 · 2026학년도 교육급여 운영방안
 *  - 소득인정액: 국민기초생활 보장법 제6조의3 · 시행령 제5조의2·제5조의4
 *      근로·사업소득 30% 공제(생계·주거·교육급여 수급(권)자 기준) + 추가공제(청년 60만·노인 등 20만 먼저 공제 후 30%)
 *      재산 소득환산율(월): 주거용 1.04% · 일반 4.17% · 금융 6.26% · 자동차 100%(완화 4.17%)
 *      기본재산액/주거용재산 한도: 서울 9,900만/1억 7,200만 · 경기 8,000만/1억 5,100만 ·
 *          광역·세종·창원 7,700만/1억 4,600만 · 그 외 5,300만/1억 1,200만
 *      주택 임차보증금은 계약서 보증금 × 0.95(원 미만 버림)를 주거용재산으로 봄(2026 사업안내 p.140)
 *      금융재산 생활준비금 500만 원 공제(장기금융저축 공제는 미반영) · 부채는 주거용→일반→금융 순 차감
 *  - 주거급여 임차급여(「주거급여 실시에 관한 고시」 제7조):
 *      실제임차료 = 월차임 + 보증금 × 4% ÷ 12 (보증금 월환산액은 10원 미만 버림)
 *      기준임대료와 실제임차료 중 낮은 금액 − 자기부담분[(소득인정액 − 생계급여 선정기준) × 30%, 10원 미만 버림]
 *      10원 단위 올림, 1만 원 미만 → 1만 원 · 실제임차료가 기준임대료의 5배 초과 → 1만 원
 *  - 수선유지급여(자가): 경 590만·중 1,095만·대 1,601만(주기 3·5·7년), 지원율 100%/90%/80%
 *  - 생계급여액 = 생계급여 선정기준(기준 중위소득 32%) − 소득인정액
 *  - 의료급여는 현금 급여가 아닌 의료비 지원(본인부담 경감)이라 금액 합계에 넣지 않습니다.
 *    또한 의료급여 수급(권)자에게는 근로·사업소득 30% 공제가 적용되지 않아 이 계산기의 소득인정액과
 *    실제 의료급여 판정이 달라질 수 있습니다.
 *
 * 참고용 모의 계산입니다. 실제 수급자격·지급액은 주소지 읍·면·동 행정복지센터(또는 복지로) 심사로 확정됩니다.
 */
(function (root) {
  'use strict';

  var BASE_DATE = '2027-01-01';
  var DATA_ASOF = '2026-12-31';

  var GRADE_BASE = { 1: 99000000, 2: 80000000, 3: 77000000, 4: 53000000 };
  var GRADE_CAP = { 1: 172000000, 2: 151000000, 3: 146000000, 4: 112000000 };
  var GRADE_NAME = {
    1: '1급지 서울', 2: '2급지 경기·인천', 3: '3급지 광역·세종·수도권 외 특례시', 4: '4급지 그 외 지역'
  };
  var CAP_NAME = { 1: '1억 7,200만 원', 2: '1억 5,100만 원', 3: '1억 4,600만 원', 4: '1억 1,200만 원' };
  var LIFE_RESERVE_DEDUCT = 5000000;
  var EXTRA_DEDUCT = { none: 0, youth: 600000, senior: 200000 };
  var EXTRA_NAME = { none: '없음', youth: '34세 이하·대학생 (60만 원)', senior: '65세 이상·장애인 등 (20만 원)' };
  var REPAIR = { light: 5900000, medium: 10950000, heavy: 16010000 };
  var REPAIR_CYCLE = { light: 3, medium: 5, heavy: 7 };
  var REPAIR_NAME = { light: '경보수', medium: '중보수', heavy: '대보수' };

  var DATA = {
    y2026: {
      label: '2026년 기준',
      status: '확정 — 보건복지부고시 제2025-135호 · 국토교통부고시 제2025-506호',
      median: [2564238, 4199292, 5359036, 6494738, 7556719, 8555952, 9515150],
      saeng: [820556, 1343773, 1714892, 2078316, 2418150, 2737905, 3044848],
      medical: [1025695, 1679717, 2143614, 2597895, 3022688, 3422381, 3806060],
      housing: [1230834, 2015660, 2572337, 3117474, 3627225, 4106857, 4567272],
      edu: [1282119, 2099646, 2679518, 3247369, 3778360, 4277976, 4757575],
      rent: [
        [369000, 414000, 492000, 571000, 591000, 699000, 699000],
        [300000, 335000, 401000, 463000, 479000, 568000, 568000],
        [247000, 275000, 327000, 381000, 394000, 463000, 463000],
        [212000, 238000, 283000, 329000, 340000, 402000, 402000]
      ],
      eduUnit: [502000, 699000, 860000],
      eduNote: '2026학년도 교육활동지원비 (연 1회 바우처)'
    },
    y2027: {
      label: '2027년 기준',
      status: '확정 — 보건복지부고시 제2026-157호 · 국토교통부고시 제2026-455호 · 교육부고시 제2026-21호',
      median: [2736042, 4480645, 5718091, 6929885, 8063019, 9129201, 10152665],
      saeng: [875533, 1433806, 1829789, 2217563, 2580166, 2921344, 3248853],
      medical: [1094417, 1792258, 2287236, 2771954, 3225208, 3651680, 4061066],
      housing: [1313300, 2150710, 2744684, 3326345, 3870249, 4382016, 4873279],
      edu: [1368021, 2240323, 2859046, 3464943, 4031510, 4564601, 5076333],
      rent: [
        [381000, 431000, 514000, 596000, 618000, 731000, 731000],
        [313000, 352000, 422000, 488000, 505000, 599000, 599000],
        [259000, 291000, 347000, 403000, 418000, 492000, 492000],
        [234000, 265000, 318000, 369000, 382000, 452000, 452000]
      ],
      eduUnit: [513000, 714000, 945000],
      eduNote: '2027년 교육활동지원비 (2027-03-01 시행 · 연 1회 바우처)'
    }
  };

  var BASE_STATE = {
    basis: 'y2027', household: 1, grade: 1, housing: 'rent',
    rent: 0, deposit: 0, ownHome: 0, repair: 'medium',
    c1: 0, c2: 0, c3: 0,
    earned: 0, workExtra: 'none', otherIncome: 0,
    genProp: 0, finProp: 0, debt: 0, carValue: 0, carMode: 'none'
  };

  var PRESETS = {
    p1: { basis: 'y2027', household: 1, grade: 1, housing: 'rent', rent: 400000, deposit: 10000000 },
    p2: { basis: 'y2027', household: 1, grade: 2, housing: 'rent', rent: 500000, deposit: 20000000, earned: 1500000 },
    p3: { basis: 'y2027', household: 3, grade: 1, housing: 'rent', rent: 550000, deposit: 30000000, earned: 1800000, otherIncome: 400000, c1: 1 },
    p4: { basis: 'y2027', household: 4, grade: 2, housing: 'own', ownHome: 150000000, earned: 2500000, c1: 1, c2: 1, repair: 'heavy' },
    p5: { basis: 'y2027', household: 2, grade: 3, housing: 'rent', rent: 300000, deposit: 15000000, earned: 600000, workExtra: 'senior' },
    p6: { basis: 'y2027', household: 1, grade: 1, housing: 'rent', rent: 0, deposit: 200000000, earned: 1000000, finProp: 10000000 },
    p7: { basis: 'y2027', household: 5, grade: 2, housing: 'own', ownHome: 120000000, earned: 2000000, c1: 1, c3: 1, repair: 'heavy' },
    p8: { basis: 'y2027', household: 7, grade: 1, housing: 'rent', rent: 800000, deposit: 20000000, earned: 2000000, carValue: 5000000, carMode: 'eased' }
  };

  /* ---------- 수치 유틸 ---------- */
  function num(v, d) {
    if (v === null || v === undefined || v === '') return d === undefined ? 0 : d;
    var f = Number(v);
    if (!isFinite(f) || f < 0) return 0;
    return f;
  }
  function iint(v, lo, hi, def) {
    var x = Math.round(num(v, def || 0));
    if (lo !== undefined && lo !== null && x < lo) x = lo;
    if (hi !== undefined && hi !== null && x > hi) x = hi;
    return x;
  }
  function floor10(x) { return Math.floor(x / 10 + 1e-9) * 10; }
  function ceil10(x) { return Math.ceil(x / 10 - 1e-9) * 10; }
  function divInt(a, b) { return Math.floor(a / b + 1e-9); } // a, b 정수, a>=0, b>0

  /* ---------- 엔진 ---------- */
  function compute(s) {
    s = s || {};
    var basis = DATA[s.basis] ? s.basis : 'y2027';
    var D = DATA[basis];

    var hh = iint(s.household, 1, 7, 1);
    var grade = iint(s.grade, 1, 4, 1);
    var housing = (s.housing === 'own') ? 'own' : 'rent';

    // 1) 소득평가액
    var earnedRaw = Math.round(num(s.earned, 0));
    var otherRaw = Math.round(num(s.otherIncome, 0));
    var extraKey = EXTRA_DEDUCT.hasOwnProperty(s.workExtra) ? s.workExtra : 'none';
    var extra = EXTRA_DEDUCT[extraKey];
    var earnedEval = divInt(7 * Math.max(0, earnedRaw - extra) + 5, 10);
    var incomeEval = earnedEval + otherRaw;

    // 2) 재산의 월 소득환산액
    var depositFull = 0, hRaw = 0, rentMonth = 0;
    if (housing === 'rent') {
      depositFull = Math.round(num(s.deposit, 0));
      hRaw = divInt(depositFull * 95, 100);  // 주택 임차보증금 × 0.95 (원 미만 버림) — 2026 사업안내 p.140
      rentMonth = Math.round(num(s.rent, 0));
    } else {
      hRaw = Math.round(num(s.ownHome, 0));
    }
    var gRaw = Math.round(num(s.genProp, 0));
    var fRaw = Math.round(num(s.finProp, 0));
    var debt = Math.round(num(s.debt, 0));
    var carVal = Math.round(num(s.carValue, 0));
    var carMode = (s.carMode === 'full' || s.carMode === 'eased' || s.carMode === 'exempt' || s.carMode === 'none') ? s.carMode : 'none';

    var base = GRADE_BASE[grade];
    var cap = GRADE_CAP[grade];

    // 2-1) 주거용재산 한도 초과분 → 일반재산
    var excess = Math.max(0, hRaw - cap);
    var h1 = hRaw - excess;
    var g1 = gRaw + excess;

    // 2-2) 금융재산 생활준비금 500만 원 공제
    var fDed = Math.min(fRaw, LIFE_RESERVE_DEDUCT);
    var f1 = fRaw - fDed;

    // 2-3) 기본재산액 공제 (주거용 → 일반 → 금융)
    var rem = base;
    var bH = Math.min(h1, rem); var h2 = h1 - bH; rem -= bH;
    var bG = Math.min(g1, rem); var g2 = g1 - bG; rem -= bG;
    var bF = Math.min(f1, rem); var f2 = f1 - bF; rem -= bF;
    var baseUsed = base - rem;

    // 2-4) 부채 차감 (주거용 → 일반 → 금융)
    var d = debt;
    var dH = Math.min(h2, d); var h3 = h2 - dH; d -= dH;
    var dG = Math.min(g2, d); var g3 = g2 - dG; d -= dG;
    var dF = Math.min(f2, d); var f3 = f2 - dF; d -= dF;
    var debtUsed = debt - d;
    var debtLeft = d;

    // 2-5) 종류별 월 소득환산 (원 미만 절사)
    var housingM = Math.floor((h3 * 104) / 10000 + 1e-9);
    var generalM = Math.floor((g3 * 417) / 10000 + 1e-9);
    var financialM = Math.floor((f3 * 626) / 10000 + 1e-9);
    var carM = 0;
    if (carVal > 0 && carMode === 'full') carM = carVal;
    else if (carVal > 0 && carMode === 'eased') carM = Math.floor((carVal * 417) / 10000 + 1e-9);
    var propMonthly = housingM + generalM + financialM + carM;

    var recognized = incomeEval + propMonthly;

    var idx = hh - 1;
    var median = D.median[idx];
    var th = { saeng: D.saeng[idx], medical: D.medical[idx], housing: D.housing[idx], edu: D.edu[idx] };
    var elig = {
      saeng: recognized <= th.saeng,
      medical: recognized <= th.medical,
      housing: recognized <= th.housing,
      edu: recognized <= th.edu
    };

    // 3) 생계급여
    var saengAmt = elig.saeng ? Math.max(0, th.saeng - recognized) : 0;

    // 4) 주거급여
    var rentRes = { eligible: elig.housing, standard: 0, depositMonthly: 0, actual: 0, selfPay: 0, amount: 0, capped5x: false, note: '' };
    var repairRes = { eligible: elig.housing, scope: null, cost: 0, rate: 0, amount: 0, cycle: 0, note: '' };
    if (housing === 'rent') {
      var R = D.rent[grade - 1][idx];
      var depM = Math.floor(depositFull / 3000 + 1e-9) * 10; // 보증금 × 4% ÷ 12, 10원 미만 버림
      var actual = rentMonth + depM;
      rentRes.standard = R;
      rentRes.depositMonthly = depM;
      rentRes.actual = actual;
      if (elig.housing && actual > 0) {
        if (actual > 5 * R) {
          rentRes.capped5x = true;
          rentRes.amount = 10000;
          rentRes.note = '실제임차료가 기준임대료의 5배 초과 → 월 1만 원';
        } else {
          var baseAmt = Math.min(R, actual);
          var selfpay = 0;
          if (!elig.saeng) selfpay = floor10((recognized - th.saeng) * 0.3);
          rentRes.selfPay = selfpay;
          var val = ceil10(baseAmt - selfpay);
          if (val < 10000) val = 10000;
          rentRes.amount = val;
          rentRes.note = '기준임대료와 실제임차료 중 낮은 금액 − 자기부담분(생계급여 선정기준 초과분의 30%)';
        }
      } else if (elig.housing && actual <= 0) {
        rentRes.note = '월차임·보증금이 0원이면 실제임차료가 없어 임차급여가 0원으로 계산됩니다.';
      }
    } else {
      var scope = REPAIR.hasOwnProperty(s.repair) ? s.repair : 'medium';
      var cost = REPAIR[scope];
      var rate = 0;
      if (elig.saeng) rate = 1.0;
      else if (elig.medical) rate = 0.9;
      else if (elig.housing) rate = 0.8;
      repairRes = {
        eligible: elig.housing, scope: scope, cost: cost, rate: rate,
        amount: elig.housing ? Math.round(cost * rate) : 0, cycle: REPAIR_CYCLE[scope],
        note: '소득인정액 구간별 지원율: 생계급여 선정기준 이하 100% · 생계 초과~40% 이하 90% · 40% 초과~48% 이하 80%'
      };
    }

    // 5) 교육급여
    var c1 = iint(s.c1, 0, 10, 0), c2 = iint(s.c2, 0, 10, 0), c3 = iint(s.c3, 0, 10, 0);
    var students = c1 + c2 + c3;
    var unit = D.eduUnit;
    var eduAnnual = (elig.edu && students > 0) ? (c1 * unit[0] + c2 * unit[1] + c3 * unit[2]) : 0;
    var eduRes = { eligible: elig.edu, c1: c1, c2: c2, c3: c3, students: students, unit: unit, annual: eduAnnual, monthlyEq: Math.floor(eduAnnual / 12) };

    // 6) 합계
    var rentAmt = (housing === 'rent') ? rentRes.amount : 0;
    var monthlyCash = saengAmt + rentAmt;
    var monthlyTotal = monthlyCash + eduRes.monthlyEq;
    var annualTotal = monthlyCash * 12 + eduAnnual;

    // 7) 경고
    var warnings = [];
    if (housing === 'rent' && (rentMonth + depM) <= 0) warnings.push('임차가구인데 월차임·보증금이 0원입니다. 실제 임차료를 입력해야 임차급여를 계산할 수 있습니다.');
    if (carVal > 0 && carMode === 'none') warnings.push('자동차 가액을 입력했지만 자동차 재산 환산 유형이 선택 안 함입니다. 일반(월 100%)·완화(월 4.17%)·제외 중 하나를 골라 주세요.');
    if (carVal > 0 && carMode === 'full') warnings.push('자동차는 원칙적으로 차량가액의 월 100%가 소득으로 환산됩니다. 배기량 2,000cc 미만이면서 차령 10년 이상 또는 차량가액 500만 원 미만이거나, 자녀 2명 이상을 둔 가구의 2,500cc 미만 7인승 이상 차량이면 완화(월 4.17%)에 해당할 수 있습니다.');
    if (debtLeft > 0 && debtUsed > 0) warnings.push('인정 부채 중 ' + fmtNum(debtLeft) + '원은 차감할 재산이 부족해 반영되지 않았습니다(부채는 주거용→일반→금융 순서로 차감, 자동차가액에서는 차감하지 않음).');
    if (!elig.housing) warnings.push('소득인정액이 주거급여 선정기준(기준 중위소득 48%)을 초과해 4대 급여 모두 대상에서 제외됩니다.');
    else if (!elig.saeng && housing === 'rent' && rentRes.selfPay >= rentRes.standard && rentRes.standard > 0) warnings.push('자기부담분이 기준임대료보다 커서 임차급여 산정금액이 1만 원 하한으로 계산되었습니다.');
    if (housing === 'own' && elig.housing) warnings.push('자가가구의 수선유지급여는 주택 노후도·상태 조사로 보수 범위(경·중·대보수)가 정해지며 한 주기(3·5·7년)에 1회 지원됩니다. 월 합계에는 넣지 않았습니다.');
    if (extraKey === 'youth' && earnedRaw === 0) warnings.push('근로·사업소득이 0원이면 추가공제(60만 원)는 효과가 없습니다.');
    if (housing === 'rent' && depositFull > 0 && grade === 2) warnings.push('2급지 중 인천광역시는 기본재산액이 7,700만 원(광역시 기준)으로 적용됩니다. 이 계산기는 경기 기준 8,000만 원으로 계산합니다.');

    return {
      basis: basis, basisLabel: D.label, basisStatus: D.status, eduNote: D.eduNote,
      household: hh, grade: grade, gradeName: GRADE_NAME[grade], housing: housing,
      median: median, thresholds: th,
      income: { earnedRaw: earnedRaw, extraKey: extraKey, extra: extra, earnedEval: earnedEval, other: otherRaw, total: incomeEval },
      property: {
        base: base, cap: cap, hRaw: hRaw, depositFull: depositFull, excess: excess, h1: h1,
        gRaw: gRaw, g1: g1, fRaw: fRaw, fDed: fDed, f1: f1,
        bH: bH, bG: bG, bF: bF, baseUsed: baseUsed,
        h2: h2, g2: g2, f2: f2, dH: dH, dG: dG, dF: dF, debtUsed: debtUsed, debtLeft: debtLeft,
        h3: h3, g3: g3, f3: f3,
        housingMonthly: housingM, generalMonthly: generalM, financialMonthly: financialM,
        carValue: carVal, carMode: carMode, carMonthly: carM, monthly: propMonthly
      },
      incomeEval: incomeEval, propMonthly: propMonthly, recognized: recognized,
      ratioMedian: median ? recognized / median : 0,
      elig: elig,
      benefits: { saeng: saengAmt, rent: rentRes, repair: repairRes, edu: eduRes },
      monthlyCash: monthlyCash, monthlyTotal: monthlyTotal, annualTotal: annualTotal,
      warnings: warnings
    };
  }

  /* ---------- 포맷 ---------- */
  function fmtWon(n) {
    var v = Math.round(num(n));
    return v.toLocaleString('ko-KR') + '원';
  }
  function fmtNum(n) { return Math.round(num(n)).toLocaleString('ko-KR'); }
  function fmtPct(x) { return (Math.round(x * 1000) / 10) + '%'; }
  function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* ---------- CSV / 요약 ---------- */
  function csvRows(r, s) {
    var head = ['기준', '가구원수', '급지', '주거형태', '근로·사업소득(월)', '소득평가액', '재산·이전소득(월)',
      '주거용재산(산정가액)', '일반재산', '금융재산', '부채', '자동차가액', '재산의 월 소득환산액', '소득인정액',
      '기준 중위소득', '생계급여 선정기준(32%)', '의료급여 선정기준(40%)', '주거급여 선정기준(48%)', '교육급여 선정기준(50%)',
      '생계급여 가능', '의료급여 가능', '주거급여 가능', '교육급여 가능',
      '생계급여(월)', '임차급여(월)', '수선유지급여(1회)', '교육급여(연)', '월 환산 합계', '연간 합계(월×12+교육연)'];
    var yn = function (b) { return b ? '가능' : '불가'; };
    var row = [r.basisLabel, String(r.household), r.gradeName, (r.housing === 'rent' ? '임차' : '자가'),
      String(r.income.earnedRaw), String(r.incomeEval), String(r.income.other),
      String(r.property.hRaw), String(r.property.gRaw), String(r.property.fRaw), String(Math.round(num(s.debt, 0))), String(r.property.carValue),
      String(r.propMonthly), String(r.recognized), String(r.median),
      String(r.thresholds.saeng), String(r.thresholds.medical), String(r.thresholds.housing), String(r.thresholds.edu),
      yn(r.elig.saeng), yn(r.elig.medical), yn(r.elig.housing), yn(r.elig.edu),
      String(r.benefits.saeng), String(r.benefits.rent.amount), String(r.benefits.repair.amount), String(r.benefits.edu.annual),
      String(r.monthlyTotal), String(r.annualTotal)];
    return { head: head, row: row };
  }
  function buildCsv(r, s) {
    var c = csvRows(r, s);
    var q = function (x) { var t = String(x); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    return '\uFEFF' + c.head.map(q).join(',') + '\r\n' + c.row.map(q).join(',') + '\r\n';
  }
  function summaryText(r, s) {
    var L = [];
    L.push('기초생활보장 모의계산 (기준일 ' + BASE_DATE + ' · ' + r.basisLabel + ')');
    L.push('· 기준 상태: ' + r.basisStatus);
    L.push('· 가구: ' + r.household + '인 · ' + r.gradeName + ' · ' + (r.housing === 'rent' ? '임차' : '자가'));
    L.push('· 소득평가액: ' + fmtWon(r.incomeEval) + ' (근로·사업소득 ' + fmtWon(r.income.earnedRaw) + ' → 공제 후 ' + fmtWon(r.income.earnedEval) + ' + 기타 ' + fmtWon(r.income.other) + ')');
    L.push('· 재산의 월 소득환산액: ' + fmtWon(r.propMonthly) + ' (주거용 ' + fmtWon(r.property.housingMonthly) + ' · 일반 ' + fmtWon(r.property.generalMonthly) + ' · 금융 ' + fmtWon(r.property.financialMonthly) + ' · 자동차 ' + fmtWon(r.property.carMonthly) + ')');
    L.push('· 소득인정액: ' + fmtWon(r.recognized) + ' / 기준 중위소득 ' + fmtWon(r.median) + ' (' + fmtPct(r.ratioMedian) + ')');
    L.push('· 선정기준: 생계 ' + fmtWon(r.thresholds.saeng) + ' · 의료 ' + fmtWon(r.thresholds.medical) + ' · 주거 ' + fmtWon(r.thresholds.housing) + ' · 교육 ' + fmtWon(r.thresholds.edu));
    L.push('· 수급 가능성: 생계 ' + (r.elig.saeng ? '가능' : '불가') + ' · 의료 ' + (r.elig.medical ? '가능' : '불가') + ' · 주거 ' + (r.elig.housing ? '가능' : '불가') + ' · 교육 ' + (r.elig.edu ? '가능' : '불가'));
    L.push('· 생계급여: ' + fmtWon(r.benefits.saeng) + '/월');
    if (r.housing === 'rent') {
      L.push('· 주거급여(임차): 기준임대료 ' + fmtWon(r.benefits.rent.standard) + ' · 실제임차료 ' + fmtWon(r.benefits.rent.actual) + ' · 자기부담분 ' + fmtWon(r.benefits.rent.selfPay) + ' → ' + fmtWon(r.benefits.rent.amount) + '/월');
    } else {
      L.push('· 주거급여(자가 수선유지): ' + (r.benefits.repair.scope ? REPAIR_NAME[r.benefits.repair.scope] : '-') + ' ' + fmtWon(r.benefits.repair.cost) + ' × 지원율 ' + Math.round(r.benefits.repair.rate * 100) + '% → 1회 ' + fmtWon(r.benefits.repair.amount) + ' (주기 ' + r.benefits.repair.cycle + '년)');
    }
    L.push('· 교육급여(연 1회): ' + fmtWon(r.benefits.edu.annual) + ' (초 ' + r.benefits.edu.c1 + ' · 중 ' + r.benefits.edu.c2 + ' · 고 ' + r.benefits.edu.c3 + ')');
    L.push('· 월 환산 합계: ' + fmtWon(r.monthlyTotal) + ' · 연간 합계: ' + fmtWon(r.annualTotal));
    L.push('※ 참고용 모의 계산이며 실제 수급자격·지급액은 주소지 읍·면·동 행정복지센터(또는 복지로) 심사로 확정됩니다.');
    return L.join('\n');
  }

  /* ---------- UI ---------- */
  var state = null;
  var lastResult = null;
  var $ = function (id) { return document.getElementById(id); };
  function ext(o) { var t = {}, k; for (k in BASE_STATE) t[k] = BASE_STATE[k]; for (k in o) if (o[k] !== undefined) t[k] = o[k]; return t; }
  function chk(id) { var e = $(id); return e ? !!e.checked : false; }
  function val(id) { var e = $(id); return e ? e.value : ''; }

  function readInputs() {
    var s = state || ext({});
    s.basis = val('basis') || 'y2027';
    s.household = iint(val('household'), 1, 7, 1);
    s.grade = iint(val('grade'), 1, 4, 1);
    s.housing = (val('housing') === 'own') ? 'own' : 'rent';
    s.rent = num(val('rent'));
    s.deposit = num(val('deposit'));
    s.ownHome = num(val('ownHome'));
    s.repair = val('repair') || 'medium';
    s.c1 = iint(val('c1'), 0, 10, 0);
    s.c2 = iint(val('c2'), 0, 10, 0);
    s.c3 = iint(val('c3'), 0, 10, 0);
    s.earned = num(val('earned'));
    s.workExtra = val('workExtra') || 'none';
    s.otherIncome = num(val('otherIncome'));
    s.genProp = num(val('genProp'));
    s.finProp = num(val('finProp'));
    s.debt = num(val('debt'));
    s.carValue = num(val('carValue'));
    s.carMode = val('carMode') || 'none';
    state = s;
    return s;
  }
  function writeInputs(s) {
    if ($('basis')) $('basis').value = s.basis;
    if ($('household')) $('household').value = String(s.household);
    if ($('grade')) $('grade').value = String(s.grade);
    if ($('housing')) $('housing').value = s.housing;
    ['rent', 'deposit', 'ownHome', 'c1', 'c2', 'c3', 'earned', 'otherIncome', 'genProp', 'finProp', 'debt', 'carValue'].forEach(function (k) {
      if ($(k)) $(k).value = s[k];
    });
    if ($('repair')) $('repair').value = s.repair;
    if ($('workExtra')) $('workExtra').value = s.workExtra;
    if ($('carMode')) $('carMode').value = s.carMode;
    toggleHousing();
  }
  function toggleHousing() {
    var own = val('housing') === 'own';
    var rb = $('rentBox'); if (rb) rb.hidden = own;
    var ob = $('ownBox'); if (ob) ob.hidden = !own;
  }

  var PALETTE = ['#2563eb', '#7c3aed', '#0891b2', '#f59e0b', '#10b981', '#ef4444'];

  function compParts(r) {
    return [
      { name: '근로·사업소득 평가액 (공제 후)', v: r.income.earnedEval },
      { name: '재산·이전소득 등 기타', v: r.income.other },
      { name: '주거용재산 환산 (월 1.04%)', v: r.property.housingMonthly },
      { name: '일반재산 환산 (월 4.17%)', v: r.property.generalMonthly },
      { name: '금융재산 환산 (월 6.26%)', v: r.property.financialMonthly },
      { name: '자동차 환산', v: r.property.carMonthly }
    ];
  }

  function renderChartComp(r) {
    var el = $('chartComp'); if (!el) return;
    var parts = compParts(r), total = parts.reduce(function (a, b) { return a + b.v; }, 0);
    var W = 640, H = 46, x = 0, bar = '';
    if (total <= 0) {
      bar = '<rect x="0" y="4" width="' + W + '" height="34" rx="8" fill="#e5e7eb"/><text x="' + (W / 2) + '" y="26" text-anchor="middle" font-size="13" fill="#6b7280">소득인정액 0원 — 소득·재산 환산액 없음</text>';
    } else {
      parts.forEach(function (p, idx) {
        if (p.v <= 0) return;
        var w = W * p.v / total;
        bar += '<rect x="' + x.toFixed(2) + '" y="4" width="' + Math.max(w, 0.8).toFixed(2) + '" height="34" fill="' + PALETTE[idx] + '"' + (idx === 0 ? ' rx="6"' : '') + '/>';
        if (w > 46) bar += '<text x="' + (x + w / 2).toFixed(1) + '" y="26" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">' + Math.round(p.v / total * 100) + '%</text>';
        x += w;
      });
    }
    var legend = '<div class="lg-grid">' + parts.map(function (p, idx) {
      var pct = total > 0 ? (p.v / total * 100) : 0;
      return '<div class="lg-row"><span class="dot" style="background:' + PALETTE[idx] + '"></span><span class="lg-name">' + esc(p.name) + '</span><strong>' + fmtWon(p.v) + '</strong><em>' + (Math.round(pct * 10) / 10) + '%</em></div>';
    }).join('') + '</div>';
    el.innerHTML = '<h3>① 소득인정액 구성 비율</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="소득인정액 구성 막대" preserveAspectRatio="xMidYMid meet">' + bar + '</svg>' + legend;
  }

  function renderChartGauge(r) {
    var el = $('chartGauge'); if (!el) return;
    var W = 640, H = 118, x0 = 10, span = W - 20;
    var ratio = r.ratioMedian;
    var rp = Math.min(1, ratio);
    var mx = x0 + span * rp;
    var bands = [
      { a: 0, b: 0.32, c: '#dcfce7', t: '생계 32%' },
      { a: 0.32, b: 0.40, c: '#dbeafe', t: '의료 40%' },
      { a: 0.40, b: 0.48, c: '#ede9fe', t: '주거 48%' },
      { a: 0.48, b: 0.50, c: '#fef3c7', t: '교육 50%' },
      { a: 0.50, b: 1.0, c: '#f3f4f6', t: '' }
    ];
    var svg = '';
    bands.forEach(function (b) {
      svg += '<rect x="' + (x0 + span * b.a).toFixed(1) + '" y="30" width="' + (span * (b.b - b.a)).toFixed(1) + '" height="26" fill="' + b.c + '"/>';
    });
    // 눈금 라벨을 두 줄로 엇갈리게(48%와 50%가 붙어 있어 겹침 방지)
    [{ p: 0.32, y: 74, dy: 0 }, { p: 0.40, y: 74, dy: 0 }, { p: 0.48, y: 86, dy: 0 }, { p: 0.50, y: 98, dy: 0 }].forEach(function (t) {
      var xx = x0 + span * t.p;
      svg += '<line x1="' + xx.toFixed(1) + '" y1="24" x2="' + xx.toFixed(1) + '" y2="62" stroke="#6b7280" stroke-width="1" stroke-dasharray="3 2"/>';
      svg += '<text x="' + xx.toFixed(1) + '" y="' + t.y + '" text-anchor="' + (t.p === 0.5 ? 'start' : 'middle') + '" font-size="10.5" fill="#4b5563">' + Math.round(t.p * 100) + '%</text>';
    });
    svg += '<text x="' + (x0 + span * 1) + '" y="74" text-anchor="end" font-size="10.5" fill="#4b5563">100%</text>';
    var over = ratio > 1;
    var col = over ? '#dc2626' : (ratio > 0.5 ? '#f59e0b' : '#059669');
    svg += '<polygon points="' + mx.toFixed(1) + ',18 ' + (mx - 7).toFixed(1) + ',6 ' + (mx + 7).toFixed(1) + ',6" fill="' + col + '"/>';
    svg += '<line x1="' + mx.toFixed(1) + '" y1="18" x2="' + mx.toFixed(1) + '" y2="56" stroke="' + col + '" stroke-width="2"/>';
    svg += '<text x="4" y="15" font-size="12" font-weight="700" fill="#111827">기준 중위소득의 ' + fmtPct(ratio) + (over ? ' (100% 초과)' : '') + '</text>';
    svg += '<text x="' + (W - 4) + '" y="15" text-anchor="end" font-size="11.5" fill="#374151">기준 중위소득 ' + fmtWon(r.median) + '</text>';
    svg += '<text x="4" y="112" font-size="12" font-weight="800" fill="' + col + '">소득인정액 ' + fmtWon(r.recognized) + '</text>';
    svg += '<text x="' + (W - 4) + '" y="112" text-anchor="end" font-size="11.5" fill="#374151">' + (ratio > 0.5 ? '교육급여 선정기준(50%) 초과 → 4대 급여 대상 아님' : '교육급여 선정기준(50%) 이하') + '</text>';
    el.innerHTML = '<h3>② 기준 중위소득 대비 내 소득인정액 위치</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="기준 중위소득 대비 소득인정액 위치">' + svg + '</svg>';
  }

  function renderChartBenefit(r) {
    var el = $('chartBenefit'); if (!el) return;
    var rows = [
      { k: '생계급여 32%', th: r.thresholds.saeng, ok: r.elig.saeng },
      { k: '의료급여 40%', th: r.thresholds.medical, ok: r.elig.medical },
      { k: '주거급여 48%', th: r.thresholds.housing, ok: r.elig.housing },
      { k: '교육급여 50%', th: r.thresholds.edu, ok: r.elig.edu }
    ];
    var max = r.thresholds.edu || 1;
    var W = 640, rowH = 36, H = rows.length * rowH + 6;
    var lbW = 104, barW = 330, svg = '';
    rows.forEach(function (row, i) {
      var y = i * rowH + 6;
      var w = Math.min(1, r.recognized / row.th) * barW;
      if (r.recognized / row.th > 1) w = barW;
      svg += '<text x="0" y="' + (y + 17) + '" font-size="12" font-weight="700" fill="#374151">' + esc(row.k) + '</text>';
      svg += '<rect x="' + lbW + '" y="' + y + '" width="' + barW + '" height="22" rx="6" fill="#eef2f7"/>';
      svg += '<rect x="' + lbW + '" y="' + y + '" width="' + Math.max(w, r.recognized > 0 ? 2 : 0).toFixed(1) + '" height="22" rx="6" fill="' + (row.ok ? '#059669' : '#dc2626') + '"/>';
      svg += '<text x="' + (lbW + barW + 8) + '" y="' + (y + 16) + '" font-size="11.5" font-weight="800" fill="' + (row.ok ? '#047857' : '#b91c1c') + '">' + fmtWon(row.th) + ' · ' + (row.ok ? '가능' : '초과') + '</text>';
    });
    el.innerHTML = '<h3>③ 4대 급여 선정기준 대비 내 소득인정액</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="4대 급여 선정기준 대비 소득인정액">' + svg + '</svg><p class="note-mini" style="margin:4px 0 0">막대가 가득 차면 소득인정액이 그 급여의 선정기준에 닿았다는 뜻입니다. 초록 = 선정기준 이하(가능), 빨강 = 초과.</p>';
  }

  function renderBreak(r, s) {
    var tb = $('breakBody'); if (!tb) return;
    var P = r.property, I = r.income;
    var R = [];
    R.push(['근로·사업소득 (월)', fmtWon(I.earnedRaw) + ' → ' + (I.extraKey === 'none' ? '30% 공제' : EXTRA_NAME[I.extraKey] + ' 공제 후 30%') + ' → 0.7 × ' + fmtWon(Math.max(0, I.earnedRaw - I.extra)), fmtWon(I.earnedEval)]);
    R.push(['재산·이전소득 등 기타 (월)', '재산소득(임대·이자·배당)·공적이전(국민연금 등)·기타소득 — 100% 반영', fmtWon(I.other)]);
    R.push(['<strong>소득평가액</strong>', '근로·사업소득 평가액 + 기타소득', '<strong>' + fmtWon(r.incomeEval) + '</strong>']);
    if (r.housing === 'rent') {
      R.push(['주거용재산 (임차보증금)', '계약서 보증금 ' + fmtWon(P.depositFull) + ' × 0.95 = ' + fmtWon(P.hRaw) + ' (원 미만 버림, 사업안내 p.140)', fmtWon(P.hRaw)]);
    } else {
      R.push(['주거용재산 (자가 주택)', '거주 주택 시가표준액 ' + fmtWon(P.hRaw), fmtWon(P.hRaw)]);
    }
    R.push(['주거용재산 한도 (' + r.gradeName + ')', '한도 ' + fmtWon(P.cap) + ' 초과분 ' + fmtWon(P.excess) + '은 일반재산으로 이전', fmtWon(Math.min(P.hRaw, P.cap))]);
    R.push(['일반재산', '일반재산 ' + fmtWon(P.gRaw) + (P.excess > 0 ? ' + 주거용 초과분 ' + fmtWon(P.excess) : '') + ' = ' + fmtWon(P.g1), fmtWon(P.g1)]);
    R.push(['금융재산', '금융재산 ' + fmtWon(P.fRaw) + ' − 생활준비금 ' + fmtWon(P.fDed) + ' = ' + fmtWon(P.f1), fmtWon(P.f1)]);
    R.push(['기본재산액 공제', '지역 기본재산액 ' + fmtWon(P.base) + ' — 주거용 ' + fmtWon(P.bH) + ' · 일반 ' + fmtWon(P.bG) + ' · 금융 ' + fmtWon(P.bF) + ' 순서로 공제 (실제 공제 ' + fmtWon(P.baseUsed) + ')', '−' + fmtWon(P.baseUsed)]);
    R.push(['부채 차감', '부채 ' + fmtWon(Math.round(num(s.debt))) + ' — 주거용 ' + fmtWon(P.dH) + ' · 일반 ' + fmtWon(P.dG) + ' · 금융 ' + fmtWon(P.dF) + ' 순서로 차감 (자동차가액에서는 차감 안 함)', P.debtUsed > 0 ? '−' + fmtWon(P.debtUsed) : '0원']);
    R.push(['주거용재산 환산 (월 1.04%)', fmtWon(P.h3) + ' × 1.04% (원 미만 절사)', fmtWon(P.housingMonthly)]);
    R.push(['일반재산 환산 (월 4.17%)', fmtWon(P.g3) + ' × 4.17% (원 미만 절사)', fmtWon(P.generalMonthly)]);
    R.push(['금융재산 환산 (월 6.26%)', fmtWon(P.f3) + ' × 6.26% (원 미만 절사)', fmtWon(P.financialMonthly)]);
    R.push(['자동차 환산', P.carValue > 0 ? (P.carMode === 'full' ? fmtWon(P.carValue) + ' × 월 100%' : (P.carMode === 'eased' ? fmtWon(P.carValue) + ' × 월 4.17% (완화)' : (P.carMode === 'exempt' ? '재산 산정 제외(생업용·장애인 사용 등)' : '선택 안 함'))) : '해당 없음', fmtWon(P.carMonthly)]);
    R.push(['<strong>재산의 월 소득환산액</strong>', '주거용 + 일반 + 금융 + 자동차', '<strong>' + fmtWon(r.propMonthly) + '</strong>']);
    R.push(['<strong>소득인정액</strong>', '소득평가액 + 재산의 월 소득환산액', '<strong>' + fmtWon(r.recognized) + '</strong>']);
    R.push(['기준 중위소득 (' + r.household + '인)', r.basisLabel + ' — ' + fmtWon(r.median) + '의 ' + fmtPct(r.ratioMedian), '<strong>' + fmtWon(r.median) + '</strong>']);
    tb.innerHTML = R.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + x[1] + '</td><td class="num">' + x[2] + '</td></tr>'; }).join('');

    // 4대 급여 판정·내역
    var eb = $('benefitBody');
    if (eb) {
      var B = [];
      B.push('<tr><th>생계급여 <span class="tag32">중위 32%</span></th><td>선정기준 ' + fmtWon(r.thresholds.saeng) + ' — ' + (r.elig.saeng ? '소득인정액 이하 → 가능' : '소득인정액 초과(+' + fmtWon(r.recognized - r.thresholds.saeng) + ') → 대상 아님') + '</td><td class="num">' + (r.elig.saeng ? fmtWon(r.benefits.saeng) : '0원') + '</td><td>생계급여액 = 선정기준 − 소득인정액 (월)</td></tr>');
      B.push('<tr><th>의료급여 <span class="tag40">중위 40%</span></th><td>선정기준 ' + fmtWon(r.thresholds.medical) + ' — ' + (r.elig.medical ? '소득인정액 이하 → 가능' : '소득인정액 초과(+' + fmtWon(r.recognized - r.thresholds.medical) + ') → 대상 아님') + '</td><td class="num">현금 급여 없음</td><td>의료비 본인부담 경감(1종·2종) — 현금 급여 아님. 근로·사업소득 30% 공제 미적용</td></tr>');
      if (r.housing === 'rent') {
        var rr = r.benefits.rent;
        B.push('<tr><th>주거급여(임차) <span class="tag48">중위 48%</span></th><td>선정기준 ' + fmtWon(r.thresholds.housing) + ' — ' + (rr.eligible ? '가능' : '초과 → 대상 아님') + '<br><span class="mut">기준임대료 ' + fmtWon(rr.standard) + ' · 실제임차료 ' + fmtWon(rr.actual) + ' (월차임 ' + fmtWon(Math.round(num(s.rent))) + ' + 보증금 월환산 ' + fmtWon(rr.depositMonthly) + ') · 자기부담분 ' + fmtWon(rr.selfPay) + '</span></td><td class="num">' + fmtWon(rr.amount) + '</td><td>' + esc(rr.note) + ' (월)</td></tr>');
      } else {
        var rp = r.benefits.repair;
        B.push('<tr><th>주거급여(자가 수선) <span class="tag48">중위 48%</span></th><td>선정기준 ' + fmtWon(r.thresholds.housing) + ' — ' + (rp.eligible ? '가능' : '초과 → 대상 아님') + '<br><span class="mut">' + (rp.scope ? REPAIR_NAME[rp.scope] + ' ' + fmtWon(rp.cost) + ' × 지원율 ' + Math.round(rp.rate * 100) + '% · 주기 ' + rp.cycle + '년' : '') + '</span></td><td class="num">' + fmtWon(rp.amount) + '<br><span class="mut">1회</span></td><td>' + esc(rp.note) + '</td></tr>');
      }
      var e = r.benefits.edu;
      B.push('<tr><th>교육급여 <span class="tag50">중위 50%</span></th><td>선정기준 ' + fmtWon(r.thresholds.edu) + ' — ' + (e.eligible ? '가능' : '초과 → 대상 아님') + '<br><span class="mut">초 ' + e.c1 + '명 × ' + fmtWon(e.unit[0]) + ' · 중 ' + e.c2 + '명 × ' + fmtWon(e.unit[1]) + ' · 고 ' + e.c3 + '명 × ' + fmtWon(e.unit[2]) + ' (' + esc(r.eduNote) + ')</span></td><td class="num">' + fmtWon(e.annual) + '<br><span class="mut">연 1회</span></td><td>교육활동지원비 — 바우처, 연 1회. 고교 교과서대·입학금·수업료는 별도 실비</td></tr>');
      B.push('<tr><th><strong>합계</strong></th><td>생계 + 임차(월) + 교육급여 연간 ÷ 12' + (r.housing === 'own' ? ' · 자가 수선유지급여(1회)는 월 합계에 넣지 않음' : '') + '</td><td class="num"><strong>월 환산 ' + fmtWon(r.monthlyTotal) + '</strong></td><td>연간 합계 ' + fmtWon(r.annualTotal) + '</td></tr>');
      eb.innerHTML = B.join('');
    }
  }

  function render() {
    var s = state || readInputs();
    var r = compute(s);

    var basisNote = $('basisNote');
    if (basisNote) basisNote.innerHTML = '<strong>' + esc(r.basisLabel) + '</strong> · ' + esc(r.basisStatus);

    var big = $('resBig'), badge = $('resBadge'), sub = $('resSub');
    var nElig = (r.elig.saeng ? 1 : 0) + (r.elig.medical ? 1 : 0) + (r.elig.housing ? 1 : 0) + (r.elig.edu ? 1 : 0);
    big.textContent = fmtWon(r.monthlyTotal) + ' /월';
    if (nElig === 4) badge.textContent = '4대 급여 모두 가능 · 기준 중위소득의 ' + fmtPct(r.ratioMedian);
    else if (nElig > 0) badge.textContent = '가능 ' + nElig + '종 · 기준 중위소득의 ' + fmtPct(r.ratioMedian);
    else badge.textContent = '4대 급여 모두 선정기준 초과 — 대상 아님 · 기준 중위소득의 ' + fmtPct(r.ratioMedian);
    sub.textContent = '생계 ' + fmtWon(r.benefits.saeng) + ' + 주거 ' + fmtWon(r.housing === 'rent' ? r.benefits.rent.amount : 0) + ' + 교육 월환산 ' + fmtWon(r.benefits.edu.monthlyEq) + ' · 연간 ' + fmtWon(r.annualTotal) + ' · ' + r.basisLabel;

    if ($('resSaeng')) $('resSaeng').textContent = fmtWon(r.benefits.saeng);
    if ($('resHousing')) $('resHousing').textContent = (r.housing === 'rent' ? fmtWon(r.benefits.rent.amount) : (r.benefits.repair.amount > 0 ? fmtWon(r.benefits.repair.amount) + ' (1회)' : '0원'));
    if ($('resEdu')) $('resEdu').textContent = fmtWon(r.benefits.edu.annual);
    if ($('resAnnual')) $('resAnnual').textContent = fmtWon(r.annualTotal);
    if ($('statIncome')) $('statIncome').textContent = fmtWon(r.incomeEval);
    if ($('statProp')) $('statProp').textContent = fmtWon(r.propMonthly);
    if ($('statRecognized')) $('statRecognized').textContent = fmtWon(r.recognized);
    if ($('statRatio')) $('statRatio').textContent = fmtPct(r.ratioMedian) + ' (' + fmtWon(r.median) + ')';

    var wl = $('warnList'); if (wl) {
      if ($('warnBox')) $('warnBox').hidden = r.warnings.length === 0;
      wl.innerHTML = r.warnings.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    }

    renderBreak(r, s);
    renderChartComp(r);
    renderChartGauge(r);
    renderChartBenefit(r);

    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', isPresetMatch(b.getAttribute('data-preset'), s));
    });
    lastResult = r;
  }

  function isPresetMatch(key, s) {
    var p = PRESETS[key]; if (!p) return false;
    var full = ext(p);
    var keys = Object.keys(BASE_STATE);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var a = full[k], b = s[k];
      if (typeof a === 'number' || typeof b === 'number') { if (num(a) !== num(b)) return false; }
      else if (String(a) !== String(b)) return false;
    }
    return true;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    state = ext(p);
    writeInputs(state);
    render();
  }
  function saveState() { try { localStorage.setItem('blb_state_v1', JSON.stringify(state)); } catch (e) {} }
  function loadState() {
    try { var t = localStorage.getItem('blb_state_v1'); if (t) { var o = JSON.parse(t); return ext(o); } } catch (e) {}
    return null;
  }
  function csvDownload() {
    if (!lastResult) return;
    var csv = buildCsv(lastResult, state);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'basic-livelihood-' + BASE_DATE.replace(/-/g, '') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function copySummary() {
    if (!lastResult) return;
    var txt = summaryText(lastResult, state);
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
    state = saved || ext(PRESETS.p1);
    writeInputs(state);
    var tool = $('calcTool');
    if (tool) {
      tool.addEventListener('input', function () { readInputs(); toggleHousing(); render(); saveState(); });
      tool.addEventListener('change', function () { readInputs(); toggleHousing(); render(); saveState(); });
    }
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); saveState(); });
    });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem('blb_state_v1'); } catch (e) {} applyPreset('p1'); });
    if ($('csvBtn')) $('csvBtn').addEventListener('click', csvDownload);
    if ($('copyBtn')) $('copyBtn').addEventListener('click', copySummary);
    if ($('printBtn')) $('printBtn').addEventListener('click', function () { window.print(); });
    toggleHousing();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.BLB = {
    VERSION: '1.0.0', BASE_DATE: BASE_DATE, DATA_ASOF: DATA_ASOF, DATA: DATA,
    GRADE_BASE: GRADE_BASE, GRADE_CAP: GRADE_CAP, REPAIR: REPAIR, REPAIR_CYCLE: REPAIR_CYCLE,
    compute: compute, buildCsv: buildCsv, summaryText: summaryText,
    fmtWon: fmtWon, fmtNum: fmtNum, fmtPct: fmtPct, PRESETS: PRESETS, BASE_STATE: BASE_STATE
  };
})(typeof window !== 'undefined' ? window : this);
