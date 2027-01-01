/*!
 * 2026~2027 노인장기요양보험 등급별 월 한도액·본인부담금·보험료 계산기 (웹도구 55호)
 * 순수 JS 엔진(LTC) + UI. 외부 요청·라이브러리 0. 서버 호출 없음. 100% 브라우저 로컬 계산.
 *
 * 기준일 2027-01-01 (KST). 2026·2027 모두 확정 고시·시행령으로 계산합니다.
 *  - 2027: 보건복지부고시 제2026-310호(2026-12-31 발령, 2027-01-01 시행)
 *          노인장기요양보험법 시행령 제4조 100만분의 9,994 · 대통령령 제37003호(2026-12-29, 시행 2027-01-01)
 *  - 2026: 보건복지부고시 제2025-247호(2025-12-30, 시행 2026-01-01) · 제2026-189호(2026-10-01 시행)
 *          시행령 제4조 100만분의 9,448 · 대통령령 제35987호(2025-12-30, 시행 2026-01-01)
 *  - 본인부담: 재가 15% · 시설 20%(시행령 제15조의8), 40% 감경 → 재가 9%·시설 12%, 60% 감경 → 재가 6%·시설 8%,
 *              의료급여법 제3조제1항제1호 수급자(기초생활수급자) 0%(법 제40조제2항 · 감경 고시 제2021-283호).
 *  - 보험료: 법 제9조(경감·면제 공제 후 건강보험료액 × 장기요양보험료율 ÷ 건강보험료율, 소수점 이하 다섯째자리 반올림)
 *            건강보험료율 7.19%(2026·2027 동일, 국민건강보험법 시행령 제44조),
 *            직장가입자 보수월액보험료 가입자·사용자 각 50%(국민건강보험법 제76조 준용), 지역가입자 세대 전액.
 *  - 시설: 노인요양시설 / 노인요양공동생활가정 (2027년부터 요양보호사 2.1:1 배치 구분 폐지)
 *  - 복지용구 연 한도 160만 원(고시 제2026-13호 제3조, 2027 변경 없음)
 *  - 비급여(식사재료비·간식비·상급침실료·이·미용비 등)는 전액 본인부담(기초수급자 포함).
 *
 * 참고용 모의 계산입니다. 실제 부담액은 국민건강보험공단(1577-1000)·장기요양기관 계약·청구로 확정됩니다.
 */
(function (root) {
  'use strict';

  var VERSION = '1.0.0';
  var BASE_DATE = '2027-01-01';
  var DATA_ASOF = '2026-12-31';

  var GRADE_ORDER = ['g1', 'g2', 'g3', 'g4', 'g5', 'cog'];
  var GRADE_NAME = { g1: '1등급', g2: '2등급', g3: '3등급', g4: '4등급', g5: '5등급', cog: '인지지원등급' };
  var GRADE_SHORT = { g1: '1등급', g2: '2등급', g3: '3등급', g4: '4등급', g5: '5등급', cog: '인지지원' };

  var COPAY = {
    general: { name: '일반 (감경 없음)', short: '일반', homeBp: 1500, facBp: 2000, rateText: '재가 15% · 시설 20%' },
    r40: { name: '40% 감경 (본인부담률 60%)', short: '40% 감경', homeBp: 900, facBp: 1200, rateText: '재가 9% · 시설 12%' },
    r60: { name: '60% 감경 (본인부담률 40%)', short: '60% 감경', homeBp: 600, facBp: 800, rateText: '재가 6% · 시설 8%' },
    basic: { name: '기초생활수급자 (의료급여법 제3조제1항제1호 · 0%)', short: '기초수급 0%', homeBp: 0, facBp: 0, rateText: '재가·시설 0%' }
  };

  var DATA = {
    y2027: {
      label: '2027년 기준', short: '2027',
      notice: '보건복지부고시 제2026-310호(2026-12-31 발령, 2027-01-01 시행) · 노인장기요양보험법 시행령 대통령령 제37003호(2026-12-29, 시행 2027-01-01)',
      limit: { g1: 2891400, g2: 2682300, g3: 1586300, g4: 1462000, g5: 1254900, cog: 700200 },
      facility: {
        nh: { std: { g1: 96380, g2: 89410, g35: 84440 }, low: { g1: 96380, g2: 89410, g35: 84440 } },
        gh: { std: { g1: 77260, g2: 71690, g35: 66080 }, low: { g1: 77260, g2: 71690, g35: 66080 } }
      },
      visit: [18110, 26280, 35420, 45080, 52560, 59190, 65940, 72740],
      daycare: {
        g1: [43300, 58040, 72190, 79530, 85280], g2: [40090, 53760, 66870, 73670, 79000],
        g3: [37000, 49630, 61750, 68070, 72990], g4: [35320, 47930, 60060, 66350, 71290],
        g5: [33640, 46230, 58350, 64660, 69610], cog: [33640, 46230, 58350, 58350, 58350]
      },
      shortStay: { g1: 76700, g2: 71030, g3: 65610, g4: 63880, g5: 62140 },
      equipment: 1600000, familyCare: 249590,
      ltcRatePct: 0.9994, healthRatePct: 7.19, ratioPct: 13.90, ratioBp: 1390, healthRateBp: 719
    },
    y2026: {
      label: '2026년 기준', short: '2026',
      notice: '보건복지부고시 제2025-247호(2025-12-30, 시행 2026-01-01) · 제2026-189호(시행 2026-10-01) · 노인장기요양보험법 시행령 대통령령 제35987호(2025-12-30, 시행 2026-01-01)',
      limit: { g1: 2512900, g2: 2331200, g3: 1528200, g4: 1409700, g5: 1208900, cog: 676320 },
      facility: {
        nh: { std: { g1: 93070, g2: 86340, g35: 81540 }, low: { g1: 88520, g2: 82120, g35: 77540 } },
        gh: { std: { g1: 74590, g2: 69210, g35: 63800 }, low: { g1: 74590, g2: 69210, g35: 63800 } }
      },
      visit: [17450, 25320, 34120, 43430, 50640, 57020, 63530, 70080],
      daycare: {
        g1: [41820, 56060, 69730, 76820, 82370], g2: [38720, 51930, 64590, 71160, 76310],
        g3: [35740, 47940, 59640, 65750, 70500], g4: [34120, 46300, 58010, 64090, 68860],
        g5: [32490, 44650, 56360, 62460, 67240], cog: [32490, 44650, 56360, 56360, 56360]
      },
      shortStay: { g1: 74060, g2: 68580, g3: 63350, g4: 61680, g5: 60000 },
      equipment: 1600000,
      ltcRatePct: 0.9448, healthRatePct: 7.19, ratioPct: 13.14, ratioBp: 1314, healthRateBp: 719
    }
  };

  var BASE_STATE = {
    mode: 'home', basis: 'y2027', grade: 'g1', copay: 'general', homeUse: 2891400,
    facType: 'nh', staff: 'std', facDays: 30, facExtra: 0,
    insured: 'employee', premInput: 'health', healthPremium: 50000, monthlyIncome: 3000000
  };

  var PRESETS = {
    p1: { mode: 'home', basis: 'y2027', grade: 'g1', copay: 'general', homeUse: 2891400 },
    p2: { mode: 'home', basis: 'y2026', grade: 'g1', copay: 'general', homeUse: 2512900 },
    p3: { mode: 'home', basis: 'y2027', grade: 'g3', copay: 'r60', homeUse: 1586300 },
    p4: { mode: 'home', basis: 'y2027', grade: 'g5', copay: 'r40', homeUse: 1000000 },
    p5: { mode: 'home', basis: 'y2027', grade: 'g2', copay: 'general', homeUse: 3000000 },
    p6: { mode: 'facility', basis: 'y2027', grade: 'g1', copay: 'general', facType: 'nh', staff: 'std', facDays: 30, facExtra: 0 },
    p7: { mode: 'facility', basis: 'y2027', grade: 'g2', copay: 'r60', facType: 'gh', staff: 'std', facDays: 30, facExtra: 8000 },
    p8: { mode: 'premium', basis: 'y2027', insured: 'employee', premInput: 'health', healthPremium: 50000, monthlyIncome: 3000000 }
  };

  var WARN_TEXT = {
    '한도초과': function (r) { return '월 이용 급여비용이 월 한도액을 ' + fmtWon(r.home.over) + ' 초과했습니다. 초과분은 전액 본인부담입니다.'; },
    basicCopayZero: '기초생활수급자(의료급여법 제3조제1항제1호)는 급여비용 본인부담이 0%입니다. 다만 월 한도액 초과분과 식사재료비 등 비급여는 전액 본인부담입니다.',
    cogHomeRestriction: '인지지원등급은 일반 방문요양을 이용할 수 없고, 주·야간보호(치매전담실 포함)·단기보호·종일방문요양·복지용구만 이용할 수 있습니다.',
    home2027Info: '2027년부터 1·2등급 재가급여 월 한도액이 15.1% 인상되어 시설급여 월 최대 이용료(요양원 30일 수가)의 100% 수준이 되었습니다.',
    homeUseZero: '월 이용 급여비용이 0원입니다. 이용 금액을 입력하세요.',
    reductionCheck: '감경(40%·60%) 대상은 건강보험료 순위와 재산 기준으로 공단이 결정합니다(감경 고시 제2조). 실제 통지된 감경 결과를 골라 주세요.',
    cogNoFacility: '인지지원등급은 시설급여 대상이 아닙니다(재가급여만 가능).',
    facGrade345Exception: '3~5등급은 등급판정위원회에서 시설급여가 필요하다고 인정받은 경우에만 시설급여를 이용할 수 있습니다(고시 제2조제2항 단서).',
    staffTierAbolished2027: '2027년부터는 요양보호사 2.1:1 배치 기준에 따른 수가 구분이 폐지되어 단일 수가가 적용됩니다.',
    staffLow2026Note: '2026년에는 요양보호사를 입소자 2.1명당 1명 미만 배치한 시설에 더 낮은 수가가 적용됩니다(고시 제44조제1항제2호).',
    extraNotIncluded: '식사재료비·간식비·상급침실료·이·미용비 등 비급여는 위 급여비용에 포함되지 않습니다. 시설마다 다르므로 기관에 확인하고, "1일 비급여"에 입력하면 총 본인 지출에 더해집니다.',
    basicExtraPay: '기초생활수급자도 비급여(식비·상급침실료 등)는 전액 본인부담입니다.',
    daysZero: '이용일수가 0일이면 급여비용이 0원입니다.',
    facility2027Info: '2027년 시설 1일 수가는 2026년 대비 올랐고(요양원 1등급 93,070→96,380원, +3.56%), 요양보호사 2.1:1 배치 기준에 따른 수가 구분은 폐지되었습니다.',
    premiumZero: '월 건강보험료를 입력하세요(0원이면 보험료도 0원).',
    incomeZero: '월 소득(보수월액)을 입력하세요.',
    regionalPropertyNotIncluded: '지역가입자 건강보험료는 소득분 + 재산보험료(부과점수 × 211.5원)입니다. 이 추정은 소득분만 반영하므로 실제 고지액보다 작을 수 있습니다.',
    employeeExtraIncomeNotIncluded: '직장가입자의 보수 외 소득(연 2,000만 원 초과) 월액보험료와 보험료 상·하한은 반영하지 않았습니다.',
    employeeHealthInputLabel: '직장가입자의 "월 건강보험료"는 급여명세서의 건강보험료 본인 부담분(보수월액 × 7.19% × 50%)입니다. 총 건강보험료는 입력값의 2배로 계산합니다.',
    employeeSplitNote: '직장가입자 보수월액보험료의 장기요양보험료는 가입자와 사업주가 각 50%씩 부담합니다(국민건강보험법 제76조 준용).',
    disabilityDiscountNote: '장애인·희귀난치성질환자의 장기요양보험료 30% 경감(시행령 제5조)과 건강보험료 경감·면제는 반영하지 않았습니다. 경감 후 금액으로 입력하세요.',
    premium2027Info: '2027년 장기요양보험료율은 소득 대비 0.9994%(건강보험료 대비 13.90%)로 2026년(0.9448%·13.14%)보다 5.78% 올랐습니다. 가입자 세대당 월평균 보험료는 19,029원 → 20,129원(+1,100원)입니다.'
  };

  /* ---------- 수치 유틸 (model.py와 동일: 정수 연산 half-up) ---------- */
  function num(v, d) {
    if (v === null || v === undefined || v === '') return d === undefined ? 0 : d;
    var f = Number(v);
    if (!isFinite(f) || f < 0) return d === undefined ? 0 : d;
    return f;
  }
  function iint(v, lo, hi, def) {
    var x;
    if (v === null || v === undefined || v === '') x = def || 0;
    else { var f = Number(v); if (!isFinite(f)) x = def || 0; else x = f >= 0 ? Math.floor(f + 0.5) : Math.ceil(f - 0.5); }
    if (lo !== null && lo !== undefined && x < lo) x = lo;
    if (hi !== null && hi !== undefined && x > hi) x = hi;
    return x;
  }
  function applyRate(amount, bp) { return Math.floor((amount * bp + 5000) / 10000); }
  function halfUp(x) { return Math.floor((x + 1) / 2); }
  function pct1(numr, den) {
    if (!den || den <= 0) return 0;
    var sign = 1, n = numr;
    if (n < 0) { sign = -1; n = -n; }
    var v = Math.floor((2 * n * 1000 + den) / (2 * den));
    return sign * v / 10;
  }
  function effPct4(ltcTotal, income) {
    if (!income || income <= 0) return 0;
    return Math.floor((2 * ltcTotal * 1000000 + income) / (2 * income)) / 10000;
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function fmtWon(n) { return fmtNum(n) + '원'; }
  function fmtPct(x, d) { d = (d === undefined) ? 1 : d; return Number(x || 0).toFixed(d) + '%'; }
  function fmtRatePct(bp) { var v = bp / 100; return (v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)) + '%'; }
  function signedWon(n) { return (n > 0 ? '+' : '') + fmtWon(n); }
  function signedPct(x, d) { d = (d === undefined) ? 1 : d; return (x > 0 ? '+' : '') + Number(x || 0).toFixed(d) + '%'; }

  function ext(o) {
    var s = {}, k;
    for (k in BASE_STATE) s[k] = BASE_STATE[k];
    if (o) for (k in BASE_STATE) if (o[k] !== undefined && o[k] !== null) s[k] = o[k];
    return s;
  }

  function norm(s) {
    s = s || {};
    return {
      mode: (s.mode === 'facility' || s.mode === 'premium') ? s.mode : 'home',
      basis: s.basis === 'y2026' ? 'y2026' : 'y2027',
      grade: GRADE_NAME[s.grade] ? s.grade : 'g1',
      copay: COPAY[s.copay] ? s.copay : 'general',
      homeUse: iint(s.homeUse, 0, 100000000, 0),
      facType: s.facType === 'gh' ? 'gh' : 'nh',
      staff: s.staff === 'low' ? 'low' : 'std',
      facDays: iint(s.facDays, 0, 31, 0),
      facExtra: iint(s.facExtra, 0, 1000000, 0),
      insured: s.insured === 'regional' ? 'regional' : 'employee',
      premInput: s.premInput === 'income' ? 'income' : 'health',
      healthPremium: iint(s.healthPremium, 0, 10000000, 0),
      monthlyIncome: iint(s.monthlyIncome, 0, 1000000000, 0)
    };
  }

  function facRate(d, facType, staff, gg) {
    var f = d.facility[facType];
    if (staff === 'low' && f.low) return f.low[gg];
    return f.std[gg];
  }

  function premiumBlock(st, basis) {
    var d = DATA[basis], rb = d.ratioBp, hb = d.healthRateBp;
    var insured = st.insured, H, healthTotal, ltcTotal, selfAmt, employer, healthSelf, income;
    if (st.premInput === 'health') {
      H = st.healthPremium;
      if (insured === 'employee') {
        healthTotal = H * 2;
        ltcTotal = applyRate(healthTotal, rb);
        selfAmt = halfUp(ltcTotal);
        employer = ltcTotal - selfAmt;
        healthSelf = H;
      } else {
        healthTotal = H;
        ltcTotal = applyRate(healthTotal, rb);
        selfAmt = ltcTotal; employer = 0; healthSelf = H;
      }
      income = 0;
    } else {
      var W = st.monthlyIncome;
      healthTotal = applyRate(W, hb);
      ltcTotal = applyRate(healthTotal, rb);
      if (insured === 'employee') {
        healthSelf = halfUp(healthTotal);
        selfAmt = halfUp(ltcTotal);
        employer = ltcTotal - selfAmt;
      } else {
        healthSelf = healthTotal; selfAmt = ltcTotal; employer = 0;
      }
      H = healthSelf; income = W;
    }
    return {
      healthTotal: healthTotal, healthSelf: healthSelf, ltcTotal: ltcTotal, self: selfAmt, employer: employer,
      annualSelf: selfAmt * 12, ratioPct: d.ratioPct, ltcRatePct: d.ltcRatePct, healthRatePct: d.healthRatePct,
      healthInputEq: H, income: income
    };
  }

  /* ---------- 엔진 ---------- */
  function compute(state) {
    var st = norm(state);
    var basis = st.basis, other = basis === 'y2027' ? 'y2026' : 'y2027';
    var d = DATA[basis], o = DATA[other], mode = st.mode, warnings = [];
    var res = {
      version: VERSION, baseDate: BASE_DATE, mode: mode, basis: basis, otherBasis: other,
      grade: st.grade, gradeName: GRADE_NAME[st.grade], copay: st.copay, copayName: COPAY[st.copay].short,
      warnings: warnings
    };

    if (mode === 'home') {
      var grade = st.grade, cp = COPAY[st.copay], bp = cp.homeBp;
      var cap = d.limit[grade], capO = o.limit[grade], use = st.homeUse;
      var covered = Math.min(use, cap), over = use - covered, remain = cap - covered;
      var copayCov = applyRate(covered, bp), copay = copayCov + over, publicAmt = covered - copayCov;
      var fullCopay = applyRate(cap, bp), fullPublic = cap - fullCopay;
      var obp = COPAY[st.copay].homeBp;
      var oCovered = Math.min(use, capO), oOver = use - oCovered, oCopayCov = applyRate(oCovered, obp);
      var oCopay = oCopayCov + oOver, oPublic = oCovered - oCopayCov, oFullCopay = applyRate(capO, obp);
      var visit180 = d.visit[5], oVisit180 = o.visit[5];
      var maxVisits = visit180 ? Math.floor(cap / visit180) : 0;
      var oMaxVisits = oVisit180 ? Math.floor(capO / oVisit180) : 0;
      var capDiff = cap - capO, capPct = pct1(capDiff, capO);
      var fullDiff = fullCopay - oFullCopay, fullPct = oFullCopay ? pct1(fullDiff, oFullCopay) : 0;
      res.home = {
        cap: cap, capOther: capO, capDiff: capDiff, capPct: capPct, use: use, covered: covered, over: over,
        remain: remain, usagePct: pct1(use, cap), rateBp: bp, ratePct: bp / 100, copay: copay, copayCovered: copayCov,
        publicAmt: publicAmt, totalSelf: copay, fullCopay: fullCopay, fullPublic: fullPublic,
        fullCopayOther: oFullCopay,
        fullDiff: fullDiff, fullPct: fullPct, copayOther: oCopay, copayDiff: copay - oCopay,
        publicOther: oPublic, overOther: oOver, visit180: visit180, maxVisits: maxVisits,
        maxVisitsOther: oMaxVisits, maxVisitsDiff: maxVisits - oMaxVisits,
        visitRates: d.visit.slice(), visitRatesOther: o.visit.slice()
      };
      res.compare = [
        { key: 'cap', label: '재가급여 월 한도액', cur: cap, other: capO, diff: capDiff, pct: capPct },
        { key: 'fullCopay', label: '한도 전액 이용 시 본인부담', cur: fullCopay, other: oFullCopay, diff: fullDiff, pct: fullPct },
        { key: 'maxVisits', label: '3시간 방문요양 최대 횟수(월)', cur: maxVisits, other: oMaxVisits, diff: maxVisits - oMaxVisits, pct: pct1(maxVisits - oMaxVisits, oMaxVisits) }
      ];
      if (over > 0) warnings.push('한도초과');
      if (st.copay === 'basic') warnings.push('basicCopayZero');
      if (grade === 'cog') warnings.push('cogHomeRestriction');
      if (basis === 'y2027') warnings.push('home2027Info');
      if (use === 0) warnings.push('homeUseZero');
      if (bp === 900 || bp === 600) warnings.push('reductionCheck');
    } else if (mode === 'facility') {
      var fgrade = st.grade, fcp = COPAY[st.copay], fbp = fcp.facBp, days = st.facDays, extra = st.facExtra;
      res.facType = st.facType; res.staff = st.staff; res.days = days; res.extraPerDay = extra;
      var valid = fgrade !== 'cog', gg, rate1, rate1O;
      if (!valid) { gg = 'g1'; rate1 = 0; rate1O = 0; }
      else {
        gg = fgrade === 'g1' ? 'g1' : (fgrade === 'g2' ? 'g2' : 'g35');
        rate1 = facRate(d, st.facType, st.staff, gg);
        rate1O = facRate(o, st.facType, st.staff, gg);
      }
      var benefit = rate1 * days, benefitO = rate1O * days;
      var copayB = applyRate(benefit, fbp), copayBO = applyRate(benefitO, fbp);
      var pubAmt = benefit - copayB, pubO = benefitO - copayBO;
      var extraM = valid ? extra * days : 0;
      var totalSelf = copayB + extraM, totalSelfO = copayBO + extraM;
      var totalCost = benefit + extraM, totalCostO = benefitO + extraM;
      var rateDiff = rate1 - rate1O, ratePct = rate1O ? pct1(rateDiff, rate1O) : 0;
      var costDiff = benefit - benefitO, costPct = benefitO ? pct1(costDiff, benefitO) : 0;
      var selfDiff = totalSelf - totalSelfO, selfPct = totalSelfO ? pct1(selfDiff, totalSelfO) : 0;
      res.fac = {
        gradeGroup: gg, valid: valid, rate1: rate1, rate1Other: rate1O, rate1Diff: rateDiff, rate1Pct: ratePct,
        days: days, extraPerDay: extra, benefitCost: benefit, benefitCostOther: benefitO, rateBp: fbp, ratePct: fbp / 100,
        copayBenefit: copayB, copayBenefitOther: copayBO, publicAmt: pubAmt, publicAmtOther: pubO,
        extraMonthly: extraM, totalSelf: totalSelf, totalSelfOther: totalSelfO, totalCost: totalCost,
        totalCostOther: totalCostO, dailyCopay: applyRate(rate1, fbp), costDiff: costDiff, costPct: costPct,
        selfDiff: selfDiff, selfPct: selfPct, dailyCopayOther: applyRate(rate1O, fbp)
      };
      res.compare = [
        { key: 'rate1', label: '1일 수가', cur: rate1, other: rate1O, diff: rateDiff, pct: ratePct },
        { key: 'benefitCost', label: '월 급여비용(' + days + '일)', cur: benefit, other: benefitO, diff: costDiff, pct: costPct },
        { key: 'totalSelf', label: '월 총 본인 지출(급여+비급여)', cur: totalSelf, other: totalSelfO, diff: selfDiff, pct: selfPct }
      ];
      if (!valid) warnings.push('cogNoFacility');
      if (valid && (fgrade === 'g3' || fgrade === 'g4' || fgrade === 'g5')) warnings.push('facGrade345Exception');
      if (basis === 'y2027' && st.staff === 'low') warnings.push('staffTierAbolished2027');
      if (basis === 'y2026' && st.staff === 'low') warnings.push('staffLow2026Note');
      if (extra === 0) warnings.push('extraNotIncluded');
      if (st.copay === 'basic' && extra > 0) warnings.push('basicExtraPay');
      if (days === 0) warnings.push('daysZero');
      if (valid && days > 0) warnings.push('facility2027Info');
      if (st.copay === 'basic') warnings.push('basicCopayZero');
    } else {
      var cur = premiumBlock(st, basis), oth = premiumBlock(st, other);
      var diffMonth = cur.self - oth.self, diffYear = diffMonth * 12;
      var diffPct = oth.self ? pct1(diffMonth, oth.self) : 0;
      res.prem = {
        insured: st.insured, premInput: st.premInput, healthPremiumInput: st.healthPremium, monthlyIncome: st.monthlyIncome,
        healthTotal: cur.healthTotal, healthSelf: cur.healthSelf, ltcTotal: cur.ltcTotal, self: cur.self,
        employer: cur.employer, annualSelf: cur.annualSelf, ratioPct: cur.ratioPct, ltcRatePct: cur.ltcRatePct,
        healthRatePct: cur.healthRatePct, ltcTotalOther: oth.ltcTotal, selfOther: oth.self, employerOther: oth.employer,
        annualSelfOther: oth.annualSelf, diffMonth: diffMonth, diffYear: diffYear, diffPct: diffPct,
        income: cur.income, effectivePct: effPct4(cur.ltcTotal, cur.income), healthInputEq: cur.healthInputEq,
        ratioPctOther: oth.ratioPct, ltcRatePctOther: oth.ltcRatePct
      };
      res.compare = [
        { key: 'self', label: '월 장기요양보험료(본인 부담)', cur: cur.self, other: oth.self, diff: diffMonth, pct: diffPct },
        { key: 'annualSelf', label: '연간 본인 부담', cur: cur.annualSelf, other: oth.annualSelf, diff: diffYear, pct: diffPct },
        { key: 'ratioPct', label: '건강보험료 대비 비율(%)', cur: Math.round(cur.ratioPct * 100), other: Math.round(oth.ratioPct * 100), diff: Math.round((cur.ratioPct - oth.ratioPct) * 100), pct: 0 }
      ];
      if (st.premInput === 'health' && st.healthPremium === 0) warnings.push('premiumZero');
      if (st.premInput === 'income' && st.monthlyIncome === 0) warnings.push('incomeZero');
      if (st.premInput === 'income' && st.insured === 'regional') warnings.push('regionalPropertyNotIncluded');
      if (st.premInput === 'income' && st.insured === 'employee') warnings.push('employeeExtraIncomeNotIncluded');
      if (st.premInput === 'health' && st.insured === 'employee') warnings.push('employeeHealthInputLabel');
      if (st.insured === 'employee') warnings.push('employeeSplitNote');
      warnings.push('disabilityDiscountNote');
      warnings.push('premium2027Info');
    }
    return res;
  }

  /* ---------- CSV ---------- */
  function csvCell(v) { return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"'; }
  function buildCsv(r, s) {
    var st = norm(s);
    var head = ['구분', '기준연도', '계산모드', '등급', '본인부담구분', '재가_월한도액', '재가_이용급여비용', '재가_한도초과액',
      '재가_공단부담', '재가_본인부담', '시설유형', '시설_1일수가', '시설_이용일수', '시설_월급여비용', '시설_급여본인부담',
      '시설_월비급여', '시설_월총본인지출', '건강보험료_환산', '장기요양보험료_월총액', '장기요양보험료_월본인부담',
      '장기요양보험료_월사업주부담', '연간본인부담', '비고'];
    var modeName = r.mode === 'home' ? '재가급여' : (r.mode === 'facility' ? '시설급여' : '장기요양보험료');
    var row = ['웹도구55호_노인장기요양보험', DATA[r.basis].short, modeName, r.gradeName, r.copayName];
    if (r.mode === 'home') {
      row.push(r.home.cap, r.home.use, r.home.over, r.home.publicAmt, r.home.copay, '', '', '', '', '', '', '', '', '', '', '', r.warnings.join(' '));
    } else if (r.mode === 'facility') {
      row.push('', '', '', '', '', st.facType === 'gh' ? '노인요양공동생활가정' : '노인요양시설', r.fac.rate1, r.fac.days,
        r.fac.benefitCost, r.fac.copayBenefit, r.fac.extraMonthly, r.fac.totalSelf, '', '', '', '', '', r.warnings.join(' '));
    } else {
      var p = r.prem;
      row.push('', '', '', '', '', '', '', '', '', '', '', '', p.healthTotal, p.ltcTotal, p.self, p.employer, p.annualSelf, r.warnings.join(' '));
    }
    var lines = [head.map(csvCell).join(',')];
    lines.push(row.map(csvCell).join(','));
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function summaryText(r) {
    var L = [];
    L.push('[2026~2027 노인장기요양보험 계산기 · ' + DATA[r.basis].label + ']');
    if (r.mode === 'home') {
      var h = r.home;
      L.push(r.gradeName + ' · ' + r.copayName + ' (재가 본인부담률 ' + fmtRatePct(h.rateBp) + ')');
      L.push('재가급여 월 한도액: ' + fmtWon(h.cap));
      L.push('월 이용 급여비용: ' + fmtWon(h.use) + ' (한도 내 ' + fmtWon(h.covered) + ' / 초과 ' + fmtWon(h.over) + ')');
      L.push('공단부담: ' + fmtWon(h.publicAmt));
      L.push('월 본인부담 합계: ' + fmtWon(h.copay) + ' (급여 본인부담 ' + fmtWon(h.copayCovered) + ' + 한도 초과 ' + fmtWon(h.over) + ')');
      L.push('한도 전액 이용 시 본인부담: ' + fmtWon(h.fullCopay) + ' · 3시간 방문요양 최대 ' + h.maxVisits + '회/월');
      L.push('2026년 대비 월 한도: ' + signedWon(h.capDiff) + ' (' + signedPct(h.capPct) + ')');
    } else if (r.mode === 'facility') {
      var f = r.fac;
      L.push((r.facType === 'gh' ? '노인요양공동생활가정' : '노인요양시설') + ' · ' + r.gradeName + ' · ' + r.copayName + ' (시설 본인부담률 ' + fmtRatePct(f.rateBp) + ')');
      if (!f.valid) L.push('인지지원등급은 시설급여 대상이 아닙니다.');
      L.push('1일 수가: ' + fmtWon(f.rate1) + ' · ' + f.days + '일 월 급여비용: ' + fmtWon(f.benefitCost));
      L.push('급여 본인부담: ' + fmtWon(f.copayBenefit) + ' · 공단부담: ' + fmtWon(f.publicAmt));
      L.push('월 비급여(식대·간식비 등): ' + fmtWon(f.extraMonthly));
      L.push('월 총 본인 지출: ' + fmtWon(f.totalSelf));
      L.push('2026년 대비 1일 수가: ' + signedWon(f.rate1Diff) + ' (' + signedPct(f.rate1Pct) + ')');
    } else {
      var p = r.prem;
      L.push(DATA[r.basis].label + ' · ' + (p.insured === 'employee' ? '직장가입자' : '지역가입자') +
        ' · ' + (p.premInput === 'income' ? '소득으로 추정' : '건강보험료 직접 입력'));
      if (p.premInput === 'income') L.push('월 소득(보수월액): ' + fmtWon(p.monthlyIncome) + ' → 건강보험료 환산 ' + fmtWon(p.healthTotal));
      L.push('장기요양보험료율: 소득 대비 ' + p.ltcRatePct + '% · 건강보험료 대비 ' + p.ratioPct + '%');
      L.push('월 장기요양보험료 총액: ' + fmtWon(p.ltcTotal) + ' (본인 ' + fmtWon(p.self) + ' + 사업주 ' + fmtWon(p.employer) + ')');
      L.push('연간 본인 부담: ' + fmtWon(p.annualSelf));
      L.push('2026년 대비 월 본인 부담: ' + signedWon(p.diffMonth) + ' (' + signedPct(p.diffPct) + ')');
    }
    L.push('※ 참고용 모의 계산 · 실제 금액은 국민건강보험공단(1577-1000)·장기요양기관 확인');
    return L.join('\n');
  }

  /* ---------- SVG 차트 ---------- */
  function svgText(x, y, txt, opt) {
    opt = opt || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (opt.size || 11) + '" fill="' + (opt.fill || '#475569') +
      '" text-anchor="' + (opt.anchor || 'middle') + '" font-weight="' + (opt.weight || 500) + '">' + txt + '</text>';
  }
  function niceMax(v) {
    if (v <= 0) return 100;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var m = v / p;
    var step = m <= 1 ? 1 : (m <= 2 ? 2 : (m <= 5 ? 5 : 10));
    return step * p;
  }
  function renderChartLimit(r) {
    var el = document.getElementById('chartLimit'); if (!el) return;
    var W = 720, H = 320, left = 64, right = 16, top = 34, bottom = 64;
    var pw = W - left - right, ph = H - top - bottom;
    var d27 = DATA.y2027.limit, d26 = DATA.y2026.limit;
    var max = niceMax(2891400);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="등급별 재가급여 월 한도액 2026년 vs 2027년 막대그래프">';
    s += svgText(16, 20, '등급별 재가급여 월 한도액 — 2026년 vs 2027년 (원)', { anchor: 'start', size: 13, weight: 800, fill: '#1e3a8a' });
    for (var g = 0; g <= 4; g++) {
      var gv = max * g / 4, gy = top + ph - (gv / max) * ph;
      s += '<line x1="' + left + '" y1="' + gy + '" x2="' + (left + pw) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-width="1"/>';
      s += svgText(left - 8, gy + 4, (gv / 10000).toLocaleString('ko-KR') + '만', { anchor: 'end', size: 10, fill: '#64748b' });
    }
    var gw = pw / 6;
    for (var i = 0; i < GRADE_ORDER.length; i++) {
      var k = GRADE_ORDER[i];
      var v27 = d27[k], v26 = d26[k];
      var x0 = left + i * gw, bw = Math.min(30, gw * 0.3);
      var h27 = (v27 / max) * ph, h26 = (v26 / max) * ph;
      var sel = (r.mode === 'home' && r.grade === k);
      var x27 = x0 + gw / 2 - bw - 3, x26 = x0 + gw / 2 + 3;
      s += '<rect x="' + x27 + '" y="' + (top + ph - h27) + '" width="' + bw + '" height="' + h27 + '" rx="4" fill="' + (sel ? '#1d4ed8' : '#3b82f6') + '"/>';
      s += '<rect x="' + x26 + '" y="' + (top + ph - h26) + '" width="' + bw + '" height="' + h26 + '" rx="4" fill="' + (sel ? '#94a3b8' : '#cbd5e1') + '"/>';
      s += svgText(x27 + bw / 2, top + ph - h27 - 5, (v27 / 10000).toFixed(1), { size: 9.5, fill: '#1d4ed8', weight: 700 });
      s += svgText(x26 + bw / 2, top + ph - h26 - 5, (v26 / 10000).toFixed(1), { size: 9.5, fill: '#64748b' });
      s += svgText(x0 + gw / 2, top + ph + 18, GRADE_SHORT[k], { size: 11, fill: sel ? '#1d4ed8' : '#334155', weight: sel ? 800 : 600 });
      s += svgText(x0 + gw / 2, top + ph + 34, signedPct(pct1(v27 - v26, v26)), { size: 10, fill: '#059669', weight: 700 });
    }
    s += '<rect x="' + (left + 4) + '" y="' + (H - 16) + '" width="10" height="10" rx="2" fill="#3b82f6"/>' + svgText(left + 18, H - 7, '2027년', { anchor: 'start', size: 10.5 });
    s += '<rect x="' + (left + 70) + '" y="' + (H - 16) + '" width="10" height="10" rx="2" fill="#cbd5e1"/>' + svgText(left + 84, H - 7, '2026년 (단위: 만 원)', { anchor: 'start', size: 10.5 });
    s += '</svg>';
    el.innerHTML = s;
  }
  function renderChartBreak(r) {
    var el = document.getElementById('chartBreak'); if (!el) return;
    var W = 720, H = 170, left = 16, bw = 688, y = 58, bh = 34;
    var parts = [], title = '내 월 부담 구성';
    if (r.mode === 'home') {
      parts = [
        { n: '공단부담', v: r.home.publicAmt, c: '#10b981' },
        { n: '급여 본인부담', v: r.home.copayCovered, c: '#2563eb' },
        { n: '한도 초과(전액 본인)', v: r.home.over, c: '#ef4444' }
      ];
      title = '월 이용 급여비용 ' + fmtWon(r.home.use) + ' 구성';
    } else if (r.mode === 'facility') {
      parts = [
        { n: '공단부담', v: r.fac.publicAmt, c: '#10b981' },
        { n: '급여 본인부담', v: r.fac.copayBenefit, c: '#2563eb' },
        { n: '비급여(전액 본인)', v: r.fac.extraMonthly, c: '#f59e0b' }
      ];
      title = '월 총 비용 ' + fmtWon(r.fac.totalCost) + ' 구성';
    } else {
      parts = [
        { n: '본인 부담', v: r.prem.self, c: '#2563eb' },
        { n: '사업주 부담(직장)', v: r.prem.employer, c: '#0ea5e9' }
      ];
      title = '월 장기요양보험료 ' + fmtWon(r.prem.ltcTotal) + ' 구성';
    }
    var total = 0, i;
    for (i = 0; i < parts.length; i++) total += parts[i].v;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="내 월 부담 구성 누적 막대">';
    s += svgText(left, 24, title, { anchor: 'start', size: 13, weight: 800, fill: '#1e3a8a' });
    s += '<rect x="' + left + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="8" fill="#eef2f7"/>';
    if (total > 0) {
      var x = left;
      for (i = 0; i < parts.length; i++) {
        var pv = parts[i].v; if (pv <= 0) continue;
        var w = bw * pv / total;
        s += '<rect x="' + x + '" y="' + y + '" width="' + Math.max(w, 0.5) + '" height="' + bh + '" fill="' + parts[i].c + '"/>';
        if (w > 74) s += svgText(x + w / 2, y + bh / 2 + 4, fmtPct(pv / total * 100, 1), { fill: '#ffffff', weight: 800, size: 11 });
        x += w;
      }
    } else {
      s += svgText(left + bw / 2, y + bh / 2 + 4, '금액을 입력하면 구성이 표시됩니다', { fill: '#64748b', size: 12 });
    }
    var cols = parts.length, colW = (W - 2 * left) / cols;
    for (i = 0; i < parts.length; i++) {
      var lx2 = left + i * colW, ly2 = 122;
      s += '<rect x="' + lx2 + '" y="' + (ly2 - 9) + '" width="11" height="11" rx="2" fill="' + parts[i].c + '"/>';
      s += svgText(lx2 + 16, ly2 + 1, parts[i].n, { anchor: 'start', size: 10.5, fill: '#334155', weight: 700 });
      s += svgText(lx2 + 16, ly2 + 19, fmtWon(parts[i].v), { anchor: 'start', size: 11.5, fill: '#111827', weight: 800 });
    }
    s += '</svg>';
    el.innerHTML = s;
  }
  function renderChartYear(r) {
    var el = document.getElementById('chartYear'); if (!el) return;
    var W = 720, H = 200, left = 70, right = 30, top = 40, bottom = 48;
    var pw = W - left - right, ph = H - top - bottom, base = top + ph;
    var v26, v27, label, unitNote = '';
    if (r.mode === 'home') {
      v26 = r.basis === 'y2026' ? r.home.fullCopay : r.home.fullCopayOther;
      v27 = r.basis === 'y2027' ? r.home.fullCopay : r.home.fullCopayOther;
      label = '한도 전액 이용 시 본인부담 (' + r.gradeName + ' · ' + r.copayName + ')';
    } else if (r.mode === 'facility') {
      v26 = r.basis === 'y2026' ? r.fac.rate1 : r.fac.rate1Other;
      v27 = r.basis === 'y2027' ? r.fac.rate1 : r.fac.rate1Other;
      label = '1일 수가 (' + (r.facType === 'gh' ? '공동생활가정' : '요양원') + ' · ' + r.gradeName + ')';
    } else {
      v26 = r.basis === 'y2026' ? r.prem.self : r.prem.selfOther;
      v27 = r.basis === 'y2027' ? r.prem.self : r.prem.selfOther;
      label = '월 장기요양보험료 본인 부담 (' + (r.prem.insured === 'employee' ? '직장' : '지역') + ')';
    }
    var max = niceMax(Math.max(v26, v27, 1));
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="2026년 vs 2027년 비교 막대">';
    s += svgText(16, 20, label + ' — 2026년 vs 2027년', { anchor: 'start', size: 13, weight: 800, fill: '#1e3a8a' });
    for (var g = 0; g <= 2; g++) {
      var gv = max * g / 2, gy = base - (gv / max) * ph;
      s += '<line x1="' + left + '" y1="' + gy + '" x2="' + (left + pw) + '" y2="' + gy + '" stroke="#e2e8f0"/>';
      s += svgText(left - 8, gy + 4, fmtNum(gv), { anchor: 'end', size: 10, fill: '#64748b' });
    }
    var bw = Math.min(110, pw * 0.22);
    var cx1 = left + pw * 0.3, cx2 = left + pw * 0.7;
    var h26 = Math.max(2, (v26 / max) * ph), h27 = Math.max(2, (v27 / max) * ph);
    s += '<rect x="' + (cx1 - bw / 2) + '" y="' + (base - h26) + '" width="' + bw + '" height="' + h26 + '" rx="6" fill="#cbd5e1"/>';
    s += svgText(cx1, base - h26 - 8, fmtWon(v26), { size: 12, weight: 800, fill: '#475569' });
    s += svgText(cx1, base + 20, '2026년', { size: 12, weight: 700, fill: '#475569' });
    s += '<rect x="' + (cx2 - bw / 2) + '" y="' + (base - h27) + '" width="' + bw + '" height="' + h27 + '" rx="6" fill="#2563eb"/>';
    s += svgText(cx2, base - h27 - 8, fmtWon(v27), { size: 12, weight: 800, fill: '#1d4ed8' });
    s += svgText(cx2, base + 20, '2027년', { size: 12, weight: 700, fill: '#1d4ed8' });
    var diff = v27 - v26;
    s += svgText(W - 20, 20, '증감 ' + signedWon(diff) + (v26 > 0 ? ' (' + signedPct(pct1(diff, v26)) + ')' : ''), { anchor: 'end', size: 11.5, weight: 800, fill: diff >= 0 ? '#b91c1c' : '#059669' });
    s += svgText(16, H - 6, unitNote || '단위: 원 · 2026년은 2026년 고시·시행령, 2027년은 2027년 고시·시행령 기준', { anchor: 'start', size: 10, fill: '#64748b' });
    s += '</svg>';
    el.innerHTML = s;
  }

  /* ---------- 결과 렌더 ---------- */
  function setTxt(id, v) { var e = document.getElementById(id); if (e) e.textContent = v; }
  function setHtml(id, v) { var e = document.getElementById(id); if (e) e.innerHTML = v; }

  function render() {
    var r = compute(state);
    lastResult = r;
    var mode = r.mode;
    var d = DATA[r.basis];

    // 상세 패널 토글
    ['detailHome', 'detailFacility', 'detailPremium'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) e.hidden = (id !== (mode === 'home' ? 'detailHome' : (mode === 'facility' ? 'detailFacility' : 'detailPremium')));
    });

    setTxt('resCap', mode === 'home' ? '월 예상 본인부담 (급여 본인부담 + 한도 초과)' : (mode === 'facility' ? '월 총 본인 지출 (급여 본인부담 + 비급여)' : '월 장기요양보험료 본인 부담'));

    if (mode === 'home') {
      var h = r.home;
      setTxt('resBig', fmtWon(h.copay));
      setTxt('resBadge', r.gradeName + ' · ' + r.copayName + ' · 재가 본인부담률 ' + fmtRatePct(h.rateBp));
      setTxt('resSub', '월 한도액 ' + fmtWon(h.cap) + ' · 공단부담 ' + fmtWon(h.publicAmt) + ' · 한도 초과 ' + fmtWon(h.over) + ' · 잔여 한도 ' + fmtWon(h.remain));
      setHtml('resMini', miniHtml([
        ['월 한도액', fmtWon(h.cap)], ['공단부담', fmtWon(h.publicAmt)],
        ['본인부담 (급여)', fmtWon(h.copayCovered)], ['한도 초과 (전액 본인)', fmtWon(h.over)]
      ]));
      setHtml('statRow', statHtml([
        ['재가급여 월 한도액 (' + d.short + ')', fmtWon(h.cap)],
        ['한도 소진율', fmtPct(h.usagePct, 1)],
        ['한도 전액 이용 시 본인부담', fmtWon(h.fullCopay)],
        ['3시간 방문요양 최대 횟수', h.maxVisits + '회/월 (' + fmtWon(h.visit180) + '×' + h.maxVisits + ')']
      ]));
      setHtml('homeBody', [
        row(['적용 기준', d.label + ' — ' + d.notice]),
        row(['등급 · 본인부담 구분', r.gradeName + ' · ' + COPAY[r.copay].name]),
        row(['재가급여 월 한도액 (복지용구 제외)', fmtWon(h.cap)]),
        row(['월 이용 급여비용 (입력)', fmtWon(h.use)]),
        row(['한도 내 사용액', fmtWon(h.covered)]),
        row(['한도 초과액 (전액 본인부담)', fmtWon(h.over)]),
        row(['공단부담 = 한도 내 사용액 − 본인부담', fmtWon(h.publicAmt)]),
        row(['본인부담 = 한도 내 사용액 × ' + fmtRatePct(h.rateBp) + ' (원 단위 반올림)', fmtWon(h.copayCovered)]),
        row(['월 본인부담 합계 (급여 본인부담 + 한도 초과)', fmtWon(h.copay)]),
        row(['잔여 한도', fmtWon(h.remain)]),
        row(['3시간(180분) 방문요양 1회 ' + fmtWon(h.visit180) + ' 기준 월 최대 횟수', h.maxVisits + '회 (2026년 ' + h.maxVisitsOther + '회)']),
        row(['2026년 → 2027년 월 한도액', fmtWon(h.capOther) + ' → ' + fmtWon(h.cap) + ' (' + signedWon(h.capDiff) + ', ' + signedPct(h.capPct) + ')'])
      ].join(''));
      // 등급별 한도 전액 이용 시 본인부담 표
      var html = '';
      GRADE_ORDER.forEach(function (k) {
        var c = d.limit[k], cur = (r.grade === k);
        html += '<tr' + (cur ? ' style="background:#eff6ff;font-weight:700"' : '') + '><td>' + GRADE_NAME[k] + '</td><td class="num">' + fmtWon(c) + '</td>' +
          '<td class="num">' + fmtWon(applyRate(c, 1500)) + '</td><td class="num">' + fmtWon(applyRate(c, 900)) + '</td>' +
          '<td class="num">' + fmtWon(applyRate(c, 600)) + '</td><td class="num">' + fmtWon(0) + '</td></tr>';
      });
      setHtml('copayBody', html);
    } else if (mode === 'facility') {
      var f = r.fac;
      setTxt('resBig', fmtWon(f.totalSelf));
      setTxt('resBadge', (r.facType === 'gh' ? '노인요양공동생활가정' : '노인요양시설') + ' · ' + r.gradeName + ' · ' + r.copayName + ' · 시설 본인부담률 ' + fmtRatePct(f.rateBp));
      if (!f.valid) {
        setTxt('resSub', '인지지원등급은 시설급여 대상이 아닙니다(재가급여만 가능).');
      } else {
        setTxt('resSub', '월 급여비용 ' + fmtWon(f.benefitCost) + ' · 급여 본인부담 ' + fmtWon(f.copayBenefit) + ' · 공단부담 ' + fmtWon(f.publicAmt) + ' · 비급여 ' + fmtWon(f.extraMonthly));
      }
      setHtml('resMini', miniHtml([
        ['1일 수가', fmtWon(f.rate1)], ['월 급여비용 (' + f.days + '일)', fmtWon(f.benefitCost)],
        ['급여 본인부담', fmtWon(f.copayBenefit)], ['월 비급여 (식대·간식비 등)', fmtWon(f.extraMonthly)]
      ]));
      setHtml('statRow', statHtml([
        ['1일 수가 (' + d.short + ')', fmtWon(f.rate1)],
        ['1일 본인부담 (' + fmtRatePct(f.rateBp) + ')', fmtWon(f.dailyCopay)],
        ['월 총 본인 지출', fmtWon(f.totalSelf)],
        ['2026년 대비 1일 수가', signedWon(f.rate1Diff) + ' (' + signedPct(f.rate1Pct) + ')']
      ]));
      setHtml('facBody', [
        row(['적용 기준', d.label + ' — ' + d.notice]),
        row(['시설 유형 · 등급 · 본인부담 구분', (r.facType === 'gh' ? '노인요양공동생활가정' : '노인요양시설') + ' · ' + r.gradeName + ' · ' + COPAY[r.copay].name]),
        row(['1일 급여비용(수가)', fmtWon(f.rate1) + (r.basis === 'y2026' && r.staff === 'low' && r.facType === 'nh' ? ' (요양보호사 2.1:1 미만)' : '')]),
        row(['이용일수', f.days + '일']),
        row(['월 급여비용 = 1일 수가 × 이용일수', fmtWon(f.benefitCost)]),
        row(['급여 본인부담 = 월 급여비용 × ' + fmtRatePct(f.rateBp) + ' (원 단위 반올림)', fmtWon(f.copayBenefit)]),
        row(['공단부담', fmtWon(f.publicAmt)]),
        row(['월 비급여 (1일 ' + fmtWon(f.extraPerDay) + ' × ' + f.days + '일 · 전액 본인부담)', fmtWon(f.extraMonthly)]),
        row(['월 총 본인 지출 = 급여 본인부담 + 비급여', fmtWon(f.totalSelf)]),
        row(['월 총 비용 = 급여비용 + 비급여', fmtWon(f.totalCost)]),
        row(['2026년 → 2027년 1일 수가', fmtWon(f.rate1Other) + ' → ' + fmtWon(f.rate1) + ' (' + signedWon(f.rate1Diff) + ', ' + signedPct(f.rate1Pct) + ')'])
      ].join(''));
      // 시설·등급별 1일 수가 표 (현재 기준연도)
      var fh = '';
      [['nh', '노인요양시설'], ['gh', '노인요양공동생활가정']].forEach(function (t) {
        [['g1', '1등급'], ['g2', '2등급'], ['g35', '3~5등급(예외 인정)']].forEach(function (gg) {
          var rr = DATA[r.basis].facility[t[0]].std[gg[0]];
          var rr26 = DATA.y2026.facility[t[0]].std[gg[0]];
          var rr27 = DATA.y2027.facility[t[0]].std[gg[0]];
          fh += '<tr><td>' + t[1] + '</td><td>' + gg[1] + '</td><td class="num">' + fmtWon(rr26) + '</td><td class="num">' + fmtWon(rr27) + '</td>' +
            '<td class="num">' + fmtWon(applyRate(rr27, 2000)) + ' → ' + fmtWon(applyRate(rr27 * 30, 2000)) + '</td>' +
            '<td class="num">' + fmtWon(applyRate(rr27 * 30, 800)) + '</td></tr>';
        });
      });
      setHtml('facRateBody', fh);
    } else {
      var p = r.prem;
      setTxt('resBig', fmtWon(p.self));
      setTxt('resBadge', d.label + ' · ' + (p.insured === 'employee' ? '직장가입자' : '지역가입자') + ' · ' + (p.premInput === 'income' ? '소득으로 추정' : '건강보험료 직접 입력'));
      setTxt('resSub', '장기요양보험료 월 총액 ' + fmtWon(p.ltcTotal) + ' (본인 ' + fmtWon(p.self) + ' + 사업주 ' + fmtWon(p.employer) + ') · 2026년 ' + fmtWon(p.selfOther) + ' 대비 ' + signedWon(p.diffMonth));
      var hLabel = p.premInput === 'income' ? '건강보험료 (환산)' : (p.insured === 'employee' ? '총 건강보험료 (입력×2)' : '건강보험료 (입력)');
      setHtml('resMini', miniHtml([
        [hLabel, fmtWon(p.healthTotal)], ['장기요양보험료율 (건보료 대비)', p.ratioPct.toFixed(2) + '%'],
        ['월 장기요양보험료 총액', fmtWon(p.ltcTotal)], ['월 본인 부담', fmtWon(p.self)]
      ]));
      setHtml('statRow', statHtml([
        ['소득 대비 장기요양보험료율', p.ltcRatePct + '%'],
        ['건강보험료 대비 비율', p.ratioPct.toFixed(2) + '% (2026년 ' + p.ratioPctOther.toFixed(2) + '%)'],
        ['월 본인 부담', fmtWon(p.self)],
        ['연간 본인 부담', fmtWon(p.annualSelf)]
      ]));
      var pb = [
        row(['적용 기준', d.label + ' — ' + d.notice]),
        row(['가입자 유형', p.insured === 'employee' ? '직장가입자 (보수월액보험료 · 본인·사업주 각 50%)' : '지역가입자 (세대 전원 연대 부담)']),
        row(['입력 방식', p.premInput === 'income' ? (p.insured === 'employee' ? '월 보수월액 → 건강보험료 7.19%로 환산' : '월 소득 → 건강보험료 소득분 7.19%로 환산(재산분 미반영)') : '월 건강보험료 직접 입력'])
      ];
      if (p.premInput === 'income') {
        pb.push(row(['월 소득(보수월액)', fmtWon(p.monthlyIncome)]));
        pb.push(row(['건강보험료 환산 = 소득 × 7.19%' + (p.insured === 'employee' ? ' (총액, 본인 부담분 ' + fmtWon(p.healthSelf) + ')' : ' (소득분)'), fmtWon(p.healthTotal)]));
      } else {
        if (p.insured === 'employee') {
          pb.push(row(['월 건강보험료 (급여명세서 본인 부담분, 입력값)', fmtWon(p.healthPremiumInput)]));
          pb.push(row(['총 건강보험료 (본인 부담분 × 2 = 본인 + 사업주)', fmtWon(p.healthTotal)]));
        } else {
          pb.push(row(['월 건강보험료 (세대 고지액 전액, 입력값)', fmtWon(p.healthPremiumInput)]));
        }
      }
      pb.push(row(['건강보험료 대비 장기요양보험료율 = ' + p.ltcRatePct + '% ÷ 7.19% (소수점 다섯째자리 반올림)', p.ratioPct.toFixed(2) + '%']));
      pb.push(row(['월 장기요양보험료 총액 = 건강보험료 × ' + p.ratioPct.toFixed(2) + '%', fmtWon(p.ltcTotal)]));
      pb.push(row(['본인 부담' + (p.insured === 'employee' ? ' (50%)' : ' (세대 전액)'), fmtWon(p.self)]));
      pb.push(row(['사업주 부담' + (p.insured === 'employee' ? ' (50%)' : ' (해당 없음)'), fmtWon(p.employer)]));
      pb.push(row(['연간 본인 부담 = 월 × 12', fmtWon(p.annualSelf)]));
      if (p.premInput === 'income') pb.push(row(['소득 대비 실효 비율 = 월 총액 ÷ 소득', p.effectivePct.toFixed(4) + '%']));
      pb.push(row(['2026년 대비 월 본인 부담', fmtWon(p.selfOther) + ' → ' + fmtWon(p.self) + ' (' + signedWon(p.diffMonth) + ', ' + signedPct(p.diffPct) + ')']));
      setHtml('premBody', pb.join(''));
      // 건강보험료 구간별 표 (직장 본인분 / 지역 전액 공통: 입력 건보료 → 장기요양보험료 본인 부담)
      var ph = '';
      [50000, 100000, 150000, 200000, 300000].forEach(function (H) {
        var v27 = p.insured === 'employee' ? halfUp(applyRate(H * 2, 1390)) : applyRate(H, 1390);
        var v26 = p.insured === 'employee' ? halfUp(applyRate(H * 2, 1314)) : applyRate(H, 1314);
        ph += '<tr' + (H === p.healthInputEq ? ' style="background:#eff6ff;font-weight:700"' : '') + '><td class="num">' + fmtWon(H) + '</td><td class="num">' + fmtWon(v26) + '</td><td class="num">' + fmtWon(v27) + '</td><td class="num">' + signedWon(v27 - v26) + ' (' + signedPct(pct1(v27 - v26, v26), 1) + ')</td><td class="num">' + fmtWon(v27 * 12) + '</td></tr>';
      });
      setHtml('premRateBody', ph);
    }

    // 2026 vs 2027 비교 표
    var ch = '';
    r.compare.forEach(function (c) {
      var isRatio = (c.key === 'ratioPct');
      var curTxt = isRatio ? (c.cur / 100).toFixed(2) + '%' : (c.key === 'maxVisits' ? c.cur + '회' : fmtWon(c.cur));
      var othTxt = isRatio ? (c.other / 100).toFixed(2) + '%' : (c.key === 'maxVisits' ? c.other + '회' : fmtWon(c.other));
      var diffTxt = isRatio ? (c.diff > 0 ? '+' : '') + (c.diff / 100).toFixed(2) + '%p' : (c.key === 'maxVisits' ? signedNum(c.diff) + '회' : signedWon(c.diff));
      var pctTxt = isRatio ? '—' : signedPct(c.pct);
      ch += '<tr><td>' + c.label + '</td><td class="num">' + othTxt + '</td><td class="num"><strong>' + curTxt + '</strong></td><td class="num">' + diffTxt + '</td><td class="num">' + pctTxt + '</td></tr>';
    });
    setHtml('yearBody', ch);

    // 경고
    var wl = r.warnings.map(function (w) { var t = WARN_TEXT[w]; return typeof t === 'function' ? t(r) : t; }).filter(Boolean);
    var wb = document.getElementById('warnBox'), wu = document.getElementById('warnList');
    if (wb && wu) {
      if (wl.length) { wu.innerHTML = wl.map(function (t) { return '<li>' + t + '</li>'; }).join(''); wb.hidden = false; }
      else { wb.hidden = true; wu.innerHTML = ''; }
    }

    renderChartLimit(r); renderChartBreak(r); renderChartYear(r);
    var bn = document.getElementById('basisNote');
    if (bn) bn.textContent = d.label + ' — ' + d.notice;
  }

  function signedNum(n) { return (n > 0 ? '+' : '') + fmtNum(n); }
  function row(cells) {
    return '<tr><td class="rk">' + cells[0] + '</td><td class="rv">' + cells[1] + '</td></tr>';
  }
  function miniHtml(items) {
    return items.map(function (it) { return '<div><div class="k">' + it[0] + '</div><div class="v">' + it[1] + '</div></div>'; }).join('');
  }
  function statHtml(items) {
    return items.map(function (it) { return '<div class="stat"><div class="k">' + it[0] + '</div><div class="v">' + it[1] + '</div></div>'; }).join('');
  }

  /* ---------- 입력/상태 ---------- */
  var state = ext(BASE_STATE);
  var lastResult = null;

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    var s = ext(state);
    var activeMode = document.querySelector('.mode-btn.active');
    if (activeMode) s.mode = activeMode.getAttribute('data-mode');
    if ($('basis')) s.basis = $('basis').value;
    if ($('grade')) s.grade = $('grade').value;
    if ($('copay')) s.copay = $('copay').value;
    if ($('homeUse')) s.homeUse = $('homeUse').value;
    if ($('facType')) s.facType = $('facType').value;
    if ($('staff')) s.staff = $('staff').value;
    if ($('facDays')) s.facDays = $('facDays').value;
    if ($('facExtra')) s.facExtra = $('facExtra').value;
    if ($('insured')) s.insured = $('insured').value;
    if ($('premInput')) s.premInput = $('premInput').value;
    if ($('healthPremium')) s.healthPremium = $('healthPremium').value;
    if ($('monthlyIncome')) s.monthlyIncome = $('monthlyIncome').value;
    state = s;
  }

  function writeInputs(s) {
    s = ext(s);
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === s.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('basis')) $('basis').value = s.basis;
    if ($('grade')) $('grade').value = s.grade;
    if ($('copay')) $('copay').value = s.copay;
    if ($('homeUse')) $('homeUse').value = s.homeUse;
    if ($('facType')) $('facType').value = s.facType;
    if ($('staff')) $('staff').value = s.staff;
    if ($('facDays')) $('facDays').value = s.facDays;
    if ($('facExtra')) $('facExtra').value = s.facExtra;
    if ($('insured')) $('insured').value = s.insured;
    if ($('premInput')) $('premInput').value = s.premInput;
    if ($('healthPremium')) $('healthPremium').value = s.healthPremium;
    if ($('monthlyIncome')) $('monthlyIncome').value = s.monthlyIncome;
    toggleFields();
  }

  function toggleFields() {
    var mode = state.mode, basis = state.basis;
    if ($('homeInputs')) $('homeInputs').hidden = (mode !== 'home');
    if ($('facInputs')) $('facInputs').hidden = (mode !== 'facility');
    if ($('premInputs')) $('premInputs').hidden = (mode !== 'premium');
    if ($('gradeField')) $('gradeField').hidden = (mode === 'premium');
    if ($('copayField')) $('copayField').hidden = (mode === 'premium');
    if ($('staffField')) $('staffField').hidden = !(mode === 'facility' && basis === 'y2026');
    if ($('healthField')) $('healthField').hidden = !(mode === 'premium' && state.premInput === 'health');
    if ($('incomeField')) $('incomeField').hidden = !(mode === 'premium' && state.premInput === 'income');
    var emp = state.insured === 'employee';
    if ($('healthLbl')) $('healthLbl').textContent = emp ? '월 건강보험료 — 급여명세서 본인 부담분 (원)' : '월 건강보험료 — 세대 고지액 전액 (원)';
    if ($('incomeLbl')) $('incomeLbl').textContent = emp ? '월 보수월액 (세전 급여, 원)' : '월 소득 (연 소득 ÷ 12, 원)';
    if ($('empNote')) $('empNote').textContent = emp
      ? '직장가입자: 장기요양보험료를 가입자와 사업주가 각 50%씩 부담합니다. 입력한 본인 부담 건강보험료 × 2(총액) × 13.90%로 총 장기요양보험료를 구하고 절반을 본인 부담으로 표시합니다.'
      : '지역가입자: 세대가 장기요양보험료 전액을 부담합니다. 소득으로 추정할 때는 재산보험료부과점수(점당 211.5원)를 반영하지 않습니다.';
    if ($('gradeLbl')) $('gradeLbl').textContent = (mode === 'facility') ? '장기요양등급 (시설급여)' : '장기요양등급';
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    state = ext(p);
    writeInputs(state);
    render();
  }
  function saveState() { try { localStorage.setItem('ltc_state_v1', JSON.stringify(state)); } catch (e) {} }
  function loadState() { try { var t = localStorage.getItem('ltc_state_v1'); if (t) return ext(JSON.parse(t)); } catch (e) {} return null; }

  function csvDownload() {
    if (!lastResult) return;
    var csv = buildCsv(lastResult, state);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'long-term-care-' + BASE_DATE.replace(/-/g, '') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); setTxt('copyMsg', '복사되었습니다.'); } catch (e) { setTxt('copyMsg', '복사 실패'); }
    document.body.removeChild(ta); setTimeout(function () { setTxt('copyMsg', ''); }, 2500);
  }
  function copySummary() {
    if (!lastResult) return;
    var txt = summaryText(lastResult);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { setTxt('copyMsg', '복사되었습니다.'); setTimeout(function () { setTxt('copyMsg', ''); }, 2500); }, function () { fallbackCopy(txt); });
    } else fallbackCopy(txt);
  }

  function init() {
    var saved = loadState();
    state = saved || ext(BASE_STATE);
    writeInputs(state);
    var tool = $('calcTool');
    if (tool) {
      tool.addEventListener('input', function () { readInputs(); toggleFields(); render(); saveState(); });
      tool.addEventListener('change', function () { readInputs(); toggleFields(); render(); saveState(); });
    }
    var capEl = $('resCap');
    if (capEl) capEl.setAttribute('data-default', '월 예상 본인부담 · 결과');
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        readInputs();
        state.mode = b.getAttribute('data-mode');
        writeInputs(state); render(); saveState();
      });
    });
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); saveState(); });
    });
    document.querySelectorAll('.qchip').forEach(function (b) {
      b.addEventListener('click', function () {
        readInputs();
        var target = b.getAttribute('data-target'), val = b.getAttribute('data-val');
        if (b.getAttribute('data-fill') === 'cap') val = DATA[state.basis].limit[state.grade];
        var el = $(target); if (el) { el.value = val; readInputs(); toggleFields(); render(); saveState(); }
      });
    });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem('ltc_state_v1'); } catch (e) {} applyPreset('p1'); saveState(); });
    if ($('csvBtn')) $('csvBtn').addEventListener('click', csvDownload);
    if ($('copyBtn')) $('copyBtn').addEventListener('click', copySummary);
    if ($('printBtn')) $('printBtn').addEventListener('click', function () { window.print(); });
    toggleFields();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.LTC = {
    VERSION: VERSION, BASE_DATE: BASE_DATE, DATA_ASOF: DATA_ASOF, DATA: DATA, GRADE_ORDER: GRADE_ORDER,
    GRADE_NAME: GRADE_NAME, COPAY: COPAY, PRESETS: PRESETS, BASE_STATE: BASE_STATE, WARN_TEXT: WARN_TEXT,
    compute: compute, buildCsv: buildCsv, summaryText: summaryText, norm: norm,
    applyRate: applyRate, halfUp: halfUp, pct1: pct1, fmtWon: fmtWon, fmtNum: fmtNum, fmtPct: fmtPct
  };
})(typeof window !== 'undefined' ? window : this);
