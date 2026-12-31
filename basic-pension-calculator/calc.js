/*!
 * 2026~2027 기초연금 수급자격 · 소득인정액 · 예상 월지급액 계산기 (웹도구 52호)
 * 순수 JS 엔진(BPC) + UI. 외부 요청·라이브러리 0. 서버 호출 없음. 100% 브라우저 로컬 계산.
 *
 * 기준일 2027-01-01 (KST). 최신 확정 기준은 2026년(보건복지부고시 제2026-156호, 시행 2026-7-30).
 *  - 선정기준액(2026): 단독 2,470,000원 / 부부 3,952,000원(단독의 160%, 시행령 제4조②)
 *  - 기준연금액(2026): 349,700원 · 부가연금액 174,850원(50%) · 최저연금액 34,970원(10%)
 *  - 소득평가액 = 0.7 × (상시근로소득 − 116만원) + 기타소득(사업·재산[이자 월 4만 공제]·공적이전[국민연금 등]·무료임차)
 *  - 재산의 월 소득환산액 = max(0, max(0, 일반재산 − 기본재산액) + max(0, 금융재산 − 2,000만) − 부채) × 4% ÷ 12 + P
 *      기본재산액: 대도시 135,000,000 · 중소도시 85,000,000 · 농어촌 72,500,000
 *      P = 고급자동차(차량가액 4,000만 이상, 차령 10년 미만 등) + 회원권 가액 (월 100% 소득환산)
 *      무료임차소득 = 자녀 소유 주택 시가표준액(6억 이상) × 지분율 × 0.78% ÷ 12
 *  - 기초연금액: 국민연금 급여액등 ≤ 기준연금액 150% → 기준연금액.
 *      150% 초과~200% 이하 → MAX(A급여액 산식 (기준 − 2/3×A) + 부가연금액 , 250%×기준 − 국민연금 급여액등)
 *      200% 초과 → A급여액 산식. (부가연금액~기준연금액 범위, 10원 미만 절사)
 *  - 감액: 부부2인 수급 각 20%(2027.4 개정안 시 하위 45% 이하 10% 가정) → 소득역전방지 감액
 *      단독·부부1인: MIN(기초연금액, MAX(기준연금액×10%, 선정기준액 − 소득인정액))
 *      부부2인: 부부감액 후 합산액을 상한으로 MAX(기준연금액×20%, 선정기준액 − 소득인정액)을 비례 배분(1인 최저 기준연금액×10%)
 *  - 2027: 예산(12/2 의결)은 1~3월 349,700원 유지·하위 45% 1~3월 물가분 월 9,090원 소급.
 *      4월~ 3구간 차등(하위 30% 380,000 / 30~45% 약 358,790 / 45~70% 349,700)·부부감액 10% 개정안은
 *      2027-01-01 05:00 기준 국회 본회의 미의결(계류). 2027 선정기준액·기준연금액 고시도 확인되지 않아
 *      모든 2027 시나리오는 2026 선정기준액을 사용하고 '미확정'으로 표시한다. 추측값을 확정으로 쓰지 않는다.
 *
 * 참고용 모의 계산입니다. 실제 수급자격·지급액은 주소지 읍·면·동 행정복지센터 또는 국민연금공단(1355) 심사로 확정됩니다.
 */
(function (root) {
  'use strict';

  var BASE_DATE = '2027-01-01';
  var DATA_ASOF = '2026-12-31';

  var REGION_BASE = { metro: 135000000, city: 85000000, rural: 72500000 };
  var REGION_NAME = { metro: '대도시', city: '중소도시', rural: '농어촌' };
  var WORK_DEDUCT = 1160000;
  var INT_DEDUCT = 40000;
  var FIN_DEDUCT = 20000000;
  var FREE_RENT_MIN = 600000000;

  var BASIS = {
    y2026: { standard: 349700, cut: 0.20, min1: 0.10, min2: 0.20, single: 2470000, couple: 3952000,
      label: '2026년 확정 기준', status: '확정 · 보건복지부고시 제2026-156호(시행 2026-07-30)' },
    s30: { standard: 380000, cut: 0.10, min1: 0.10, min2: 0.20, single: 2470000, couple: 3952000,
      label: '2027년 4월~ 개정안 · 하위 30% 가정', status: '국회 계류·미확정 — 정부안 38만 원(고시 전)' },
    s45: { standard: 358790, cut: 0.10, min1: 0.10, min2: 0.20, single: 2470000, couple: 3952000,
      label: '2027년 4월~ 개정안 · 30~45% 가정', status: '국회 계류·미확정 — 2026 물가 2.6% 가정 358,790원' },
    s70: { standard: 349700, cut: 0.20, min1: 0.10, min2: 0.20, single: 2470000, couple: 3952000,
      label: '2027년 4월~ 개정안 · 45~70% 가정', status: '국회 계류·미확정 — 2026년 금액 동결' },
    lawJan: { standard: 358790, cut: 0.20, min1: 0.10, min2: 0.20, single: 2470000, couple: 3952000,
      label: '2027년 1월~ 현행법 물가 반영 가정', status: '고시 전 시나리오 — 2026 물가 2.6% 가정(현행 기초연금법 제5조)' }
  };
  var BASIS_NOTE_2027 = '2027년 선정기준액·기준연금액은 2027-01-01 05:00 기준 고시가 확인되지 않아(법정 기한 2026-12-31) 선정기준액은 2026년 확정값(단독 247만·부부 395.2만)을 적용했습니다.';

  var BASE_STATE = {
    basis: 'y2026', household: 'single', region: 'metro', age: 68, civilSelf: false,
    workSelf: 0, bizSelf: 0, intSelf: 0, npsSelf: 0, otherSelf: 0,
    workSp: 0, bizSp: 0, intSp: 0, npsSp: 0, otherSp: 0,
    aSelf: null, aSp: null,
    freeRentOn: false, freeRentPrice: 0, freeRentShare: 100,
    genProp: 0, finProp: 0, debt: 0, luxCar: 0, membership: 0
  };

  var PRESETS = {
    p1: { basis: 'y2026', household: 'single', region: 'metro', age: 68, workSelf: 0, npsSelf: 0, genProp: 0, finProp: 0 },
    p2: { basis: 'y2026', household: 'single', region: 'metro', age: 68, workSelf: 2000000, npsSelf: 300000 },
    p3: { basis: 'y2026', household: 'single', region: 'metro', age: 68, npsSelf: 600000, aSelf: 300000 },
    p4: { basis: 'y2026', household: 'single', region: 'metro', age: 68, npsSelf: 800000, aSelf: 540000 },
    p5: { basis: 'y2026', household: 'single', region: 'metro', age: 68, genProp: 300000000, finProp: 50000000 },
    p6: { basis: 'y2026', household: 'couple2', region: 'metro', age: 68 },
    p7: { basis: 'y2026', household: 'couple2', region: 'metro', age: 68, finProp: 1130000000 },
    p8: { basis: 'y2026', household: 'single', region: 'metro', age: 68, genProp: 867000000 }
  };

  function num(v, d) {
    if (v === null || v === undefined || v === '') return d === undefined ? 0 : d;
    var f = Number(v);
    if (!isFinite(f) || f < 0) return 0;
    return f;
  }
  function floor10(x) { return Math.floor(x / 10 + 1e-9) * 10; }
  function workEval(work) { return Math.floor(0.7 * Math.max(0, num(work) - WORK_DEDUCT) + 0.5); }
  function freeRentMonthly(price, sharePct) {
    price = num(price);
    var share = num(sharePct, 100); if (share > 100) share = 100;
    if (price < FREE_RENT_MIN) return 0;
    return Math.floor(price * share * 78 / (100 * 10000 * 12));
  }

  function personIncome(s, suf) {
    var work = workEval(s['work' + suf]);
    var biz = Math.round(num(s['biz' + suf]));
    var interest = Math.round(Math.max(0, num(s['int' + suf]) - INT_DEDUCT));
    var nps = Math.round(num(s['nps' + suf]));
    var other = Math.round(num(s['other' + suf]));
    return { work: work, biz: biz, interest: interest, nps: nps, other: other, total: work + biz + interest + nps + other };
  }

  function personPension(nps, a, b) {
    var S = b.standard, add = S / 2;
    nps = num(nps);
    if (nps <= 0) return { amt: floor10(S), how: '무연금자·국민연금 급여 없음 → 기준연금액', aMissing: false };
    if (nps <= S * 1.5 + 1e-9) return { amt: floor10(S), how: '국민연금 급여액등이 기준연금액의 150% 이하 → 기준연금액', aMissing: false };
    var npsCalc = Math.max(0, 2.5 * S - nps);
    if (a === null || a === undefined || a === '') {
      var est = Math.min(Math.max(add, npsCalc), S);
      return { amt: floor10(est), how: 'A급여액 미입력 → 국민연금 급여액등 산식(최소 보장 참고값)', aMissing: true };
    }
    a = num(a);
    var aCalc = Math.min(Math.max(0, S - (2 / 3) * a) + add, S);
    var amt, how;
    if (nps <= S * 2.0 + 1e-9) {
      amt = Math.max(aCalc, npsCalc);
      how = '150% 초과~200% 이하 → MAX(A급여액 산식, 250% − 국민연금 급여액등)';
    } else {
      amt = aCalc;
      how = '200% 초과 → A급여액 산식';
    }
    amt = Math.min(Math.max(amt, add), S);
    return { amt: floor10(amt), how: how, aMissing: false };
  }

  function computeAll(s) {
    s = s || {};
    var basisKey = BASIS[s.basis] ? s.basis : 'y2026';
    var b = BASIS[basisKey];
    var household = s.household || 'single';
    var couple = household === 'couple1' || household === 'couple2';
    var threshold = couple ? b.couple : b.single;
    var S = b.standard;

    var incSelf = personIncome(s, 'Self');
    var incSp = couple ? personIncome(s, 'Sp') : { work: 0, biz: 0, interest: 0, nps: 0, other: 0, total: 0 };
    var incomeEval = incSelf.total + incSp.total;
    var freeRent = s.freeRentOn ? freeRentMonthly(s.freeRentPrice, s.freeRentShare) : 0;

    var baseDed = REGION_BASE[s.region] || REGION_BASE.metro;
    var genProp = num(s.genProp), finProp = num(s.finProp), debt = num(s.debt);
    var genNet = Math.max(0, genProp - baseDed);
    var finNet = Math.max(0, finProp - FIN_DEDUCT);
    var propNet = Math.max(0, genNet + finNet - debt);
    var monthlyBase = Math.floor(propNet / 300 + 1e-9);
    var lux = Math.round(num(s.luxCar)), mem = Math.round(num(s.membership));
    var propEval = monthlyBase + lux + mem;
    var recognized = incomeEval + freeRent + propEval;

    var out = {
      basis: basisKey, basisLabel: b.label, basisStatus: b.status, standard: S, threshold: threshold,
      household: household, income: { self: incSelf, sp: incSp, total: incomeEval, freeRent: freeRent },
      property: { baseDed: baseDed, genNet: genNet, finNet: finNet, debt: debt, net: propNet, monthlyBase: monthlyBase,
        luxCar: lux, membership: mem, monthly: propEval },
      incomeEval: incomeEval, propEval: propEval, recognized: recognized,
      ratio: threshold ? recognized / threshold : 0,
      eligible: true, reason: '', reasonText: '', self: null, sp: null, cuts: { couple: 0, anti: 0 }, total: 0, annual: 0
    };
    var empty = function () { return { baseAmt: 0, how: '', afterCouple: 0, coupleCutAmt: 0, final: 0, antiCut: 0, aMissing: false }; };

    var age = num(s.age, 68);
    if (age < 65) {
      out.eligible = false; out.reason = 'age';
      out.reasonText = '만 65세 미만은 기초연금 수급 대상이 아닙니다(기초연금법 제3조①).';
    } else if (s.civilSelf) {
      out.eligible = false; out.reason = 'civil';
      out.reasonText = '공무원연금·사립학교교직원연금·군인연금·별정우체국연금 수급권자(및 배우자)는 원칙적으로 제외됩니다. 2027년 7월 개정안(국회 계류)이 시행되면 소득 하위 45% 이하 직역연금 수급자·배우자는 받을 수 있게 됩니다.';
    } else if (recognized > threshold) {
      out.eligible = false; out.reason = 'income';
      out.reasonText = '소득인정액이 선정기준액을 초과하여 수급 대상에서 제외됩니다.';
    }
    if (!out.eligible) {
      out.self = empty(); out.sp = empty();
      return out;
    }

    var two = household === 'couple2';
    var pSelf = personPension(incSelf.nps, s.aSelf, b);
    var pSp = two ? personPension(incSp.nps, s.aSp, b) : null;
    var rSelf = { baseAmt: pSelf.amt, how: pSelf.how, aMissing: pSelf.aMissing, afterCouple: 0, coupleCutAmt: 0, final: 0, antiCut: 0 };
    var rSp = pSp ? { baseAmt: pSp.amt, how: pSp.how, aMissing: pSp.aMissing, afterCouple: 0, coupleCutAmt: 0, final: 0, antiCut: 0 }
      : { baseAmt: 0, how: '', aMissing: false, afterCouple: 0, coupleCutAmt: 0, final: 0, antiCut: 0 };

    if (two) {
      var cSelf = floor10(rSelf.baseAmt * (1 - b.cut));
      var cSp = floor10(rSp.baseAmt * (1 - b.cut));
      var coupleCut = (rSelf.baseAmt - cSelf) + (rSp.baseAmt - cSp);
      var sumAfter = cSelf + cSp;
      rSelf.afterCouple = cSelf; rSp.afterCouple = cSp;
      rSelf.coupleCutAmt = rSelf.baseAmt - cSelf; rSp.coupleCutAmt = rSp.baseAmt - cSp;
      if (recognized + sumAfter > threshold) {
        var diff = threshold - recognized;
        var hh = floor10(Math.min(sumAfter, Math.max(S * b.min2, diff)));
        if (sumAfter > 0) {
          var fSelf = floor10(hh * cSelf / sumAfter);
          var fSp = floor10(hh * cSp / sumAfter);
          var floorMin = floor10(S * b.min1);
          if (fSelf < floorMin) fSelf = floorMin;
          if (fSp < floorMin) fSp = floorMin;
          rSelf.final = fSelf; rSp.final = fSp;
          rSelf.antiCut = Math.max(0, cSelf - fSelf); rSp.antiCut = Math.max(0, cSp - fSp);
        }
      } else {
        rSelf.final = cSelf; rSp.final = cSp;
      }
      out.cuts = { couple: coupleCut, anti: rSelf.antiCut + rSp.antiCut };
      out.total = rSelf.final + rSp.final;
    } else {
      var c1 = floor10(rSelf.baseAmt);
      var final1 = c1, anti1 = 0;
      if (recognized + c1 > threshold) {
        var diff1 = threshold - recognized;
        final1 = floor10(Math.min(c1, Math.max(S * b.min1, diff1)));
        anti1 = c1 - final1;
      }
      rSelf.afterCouple = c1; rSelf.final = final1; rSelf.coupleCutAmt = 0; rSelf.antiCut = Math.max(0, anti1);
      out.cuts = { couple: 0, anti: Math.max(0, anti1) };
      out.total = final1;
    }
    out.self = rSelf; out.sp = rSp;
    out.annual = out.total * 12;
    return out;
  }

  /* ---------- 포맷 ---------- */
  function fmtWon(n) {
    var v = Math.round(num(n));
    return v.toLocaleString('ko-KR') + '원';
  }
  function fmtNum(n) { return Math.round(num(n)).toLocaleString('ko-KR'); }
  function fmtMan(n) {
    var v = num(n) / 10000;
    return (Math.round(v * 10) / 10).toLocaleString('ko-KR') + '만 원';
  }
  function fmtEok(n) {
    n = num(n);
    if (n >= 100000000) { var e = Math.floor(n / 100000000); var r = Math.round((n % 100000000) / 1000000); return r ? e + '억 ' + fmtNum(r) + '만 원' : e + '억 원'; }
    return fmtMan(n);
  }

  /* ---------- CSV / 요약 ---------- */
  var HOUSE_NAME = { single: '단독가구', couple1: '부부가구(1인 수급)', couple2: '부부가구(2인 수급)' };
  function csvRows(r, s) {
    var head = ['기준', '가구유형', '지역', '만나이', '소득평가액', '무료임차소득', '일반재산', '금융재산', '부채', '고급자동차·회원권',
      '재산 소득환산액', '소득인정액', '선정기준액', '판정', '기준연금액', '본인 기초연금액(감액 전)', '본인 부부감액', '본인 소득역전방지 감액',
      '본인 월 급여액', '배우자 월 급여액', '합계 월 급여액', '연간 합계'];
    var judge = r.eligible ? '수급 가능성 있음(기준 이하)' : (r.reason === 'income' ? '선정기준액 초과(탈락)' : (r.reason === 'age' ? '만 65세 미만' : '직역연금 수급권자 원칙 제외'));
    var row = [r.basisLabel, HOUSE_NAME[r.household] || r.household, REGION_NAME[s.region] || s.region, fmtNum(s.age),
      String(r.incomeEval), String(r.income.freeRent), String(r.property.genNet), String(r.property.finNet), String(r.property.debt),
      String(r.property.luxCar + r.property.membership), String(r.propEval), String(r.recognized), String(r.threshold), judge,
      String(r.standard), String(r.self.baseAmt), String(r.self.coupleCutAmt), String(r.self.antiCut),
      String(r.self.final), String(r.sp.final), String(r.total), String(r.annual)];
    return { head: head, row: row };
  }
  function buildCsv(r, s) {
    var c = csvRows(r, s);
    var q = function (x) { var t = String(x); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    return '\uFEFF' + c.head.map(q).join(',') + '\r\n' + c.row.map(q).join(',') + '\r\n';
  }
  function summaryText(r, s) {
    var L = [];
    L.push('기초연금 모의계산 (기준일 ' + BASE_DATE + ' · ' + r.basisLabel + ')');
    L.push('· 기준 상태: ' + r.basisStatus);
    L.push('· 가구: ' + (HOUSE_NAME[r.household] || r.household) + ' · 지역: ' + (REGION_NAME[s.region] || s.region) + ' · 만 ' + fmtNum(s.age) + '세');
    L.push('· 소득평가액: ' + fmtWon(r.incomeEval) + (r.income.freeRent ? ' + 무료임차 ' + fmtWon(r.income.freeRent) : ''));
    L.push('· 재산의 월 소득환산액: ' + fmtWon(r.propEval) + ' (일반 ' + fmtWon(r.property.genNet) + ' · 금융 ' + fmtWon(r.property.finNet) + ' · 부채 ' + fmtWon(r.property.debt) + ' · 고급자동차·회원권 ' + fmtWon(r.property.luxCar + r.property.membership) + ')');
    L.push('· 소득인정액: ' + fmtWon(r.recognized) + ' / 선정기준액 ' + fmtWon(r.threshold) + ' (' + (Math.round(r.ratio * 1000) / 10) + '%)');
    if (!r.eligible) { L.push('· 판정: 수급 대상 아님 — ' + r.reasonText); return L.join('\n'); }
    L.push('· 판정: 수급 가능성 있음(선정기준액 이하)');
    L.push('· 본인 기초연금액(감액 전): ' + fmtWon(r.self.baseAmt) + ' — ' + r.self.how);
    if (r.household === 'couple2') {
      L.push('· 부부감액: ' + fmtWon(r.cuts.couple) + ' (각 ' + Math.round((1 - (r.self.baseAmt ? r.self.afterCouple / r.self.baseAmt : 1)) * 100) + '%)');
      L.push('· 배우자 기초연금액(감액 전): ' + fmtWon(r.sp.baseAmt) + ' — ' + r.sp.how);
    }
    L.push('· 소득역전방지 감액: ' + fmtWon(r.cuts.anti));
    L.push('· 예상 월 급여액: 본인 ' + fmtWon(r.self.final) + (r.household === 'couple2' ? ' + 배우자 ' + fmtWon(r.sp.final) + ' = 합계 ' + fmtWon(r.total) : '') + ' · 연간 ' + fmtWon(r.annual));
    L.push('※ 참고용 모의 계산이며 실제 수급자격·지급액은 주소지 읍·면·동 행정복지센터 또는 국민연금공단(1355) 심사로 확정됩니다.');
    return L.join('\n');
  }

  /* ---------- UI ---------- */
  var state = null;
  var $ = function (id) { return document.getElementById(id); };
  function ext(o) { var t = {}, k; for (k in BASE_STATE) t[k] = BASE_STATE[k]; for (k in o) if (o[k] !== undefined) t[k] = o[k]; return t; }
  function chk(id) { var e = $(id); return e ? !!e.checked : false; }
  function val(id) { var e = $(id); return e ? e.value : ''; }

  function readInputs() {
    var s = state || ext({});
    s.basis = val('basis') || 'y2026';
    s.household = val('household') || 'single';
    s.region = val('region') || 'metro';
    s.age = num(val('age'), 68);
    s.civilSelf = chk('civilSelf');
    ['Self', 'Sp'].forEach(function (suf) {
      ['work', 'biz', 'int', 'nps', 'other'].forEach(function (k) { s[k + suf] = num(val(k + suf)); });
    });
    s.aSelf = (val('aSelf') === '' ? null : num(val('aSelf')));
    s.aSp = (val('aSp') === '' ? null : num(val('aSp')));
    s.freeRentOn = chk('freeRentOn');
    s.freeRentPrice = num(val('freeRentPrice'));
    s.freeRentShare = num(val('freeRentShare'), 100);
    if (s.freeRentOn && s.freeRentPrice === 0) { s.freeRentPrice = 600000000; if ($('freeRentPrice')) $('freeRentPrice').value = 600000000; }
    s.genProp = num(val('genProp'));
    s.finProp = num(val('finProp'));
    s.debt = num(val('debt'));
    s.luxCar = num(val('luxCar'));
    s.membership = num(val('membership'));
    state = s;
    return s;
  }
  function writeInputs(s) {
    if ($('basis')) $('basis').value = s.basis;
    if ($('household')) $('household').value = s.household;
    if ($('region')) $('region').value = s.region;
    if ($('age')) $('age').value = s.age;
    if ($('civilSelf')) $('civilSelf').checked = !!s.civilSelf;
    ['Self', 'Sp'].forEach(function (suf) {
      ['work', 'biz', 'int', 'nps', 'other'].forEach(function (k) {
        var e = $(k + suf); if (e) e.value = (s[k + suf] === 0 ? 0 : s[k + suf]);
      });
    });
    if ($('aSelf')) $('aSelf').value = (s.aSelf === null || s.aSelf === undefined ? '' : s.aSelf);
    if ($('aSp')) $('aSp').value = (s.aSp === null || s.aSp === undefined ? '' : s.aSp);
    if ($('freeRentOn')) $('freeRentOn').checked = !!s.freeRentOn;
    if ($('freeRentPrice')) $('freeRentPrice').value = s.freeRentPrice;
    if ($('freeRentShare')) $('freeRentShare').value = s.freeRentShare;
    ['genProp', 'finProp', 'debt', 'luxCar', 'membership'].forEach(function (k) { if ($(k)) $(k).value = s[k]; });
    toggleSpouse();
  }
  function toggleSpouse() {
    var h = $('household') ? $('household').value : 'single';
    var show = h === 'couple1' || h === 'couple2';
    var box = $('spouseBox'); if (box) box.hidden = !show;
    var box2 = $('spouseIncomeBox'); if (box2) box2.hidden = !show;
    var only = $('couple2Note'); if (only) only.hidden = (h !== 'couple2');
    var fr = $('freeRentBox'); if (fr) fr.hidden = !chk('freeRentOn');
  }

  var PALETTE = ['#2563eb', '#7c3aed', '#0891b2', '#f59e0b', '#10b981', '#ef4444', '#6b7280'];
  function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function compParts(r) {
    var i = r.income;
    return [
      { name: '근로소득 평가액', v: i.self.work + i.sp.work },
      { name: '사업·기타소득', v: i.self.biz + i.sp.biz + i.self.other + i.sp.other },
      { name: '국민연금 급여(공적이전)', v: i.self.nps + i.sp.nps },
      { name: '이자·배당(월 4만 공제 후)', v: i.self.interest + i.sp.interest },
      { name: '무료임차소득', v: i.freeRent },
      { name: '재산 환산(일반·금융−부채, 연 4%)', v: r.property.monthlyBase },
      { name: '고급자동차·회원권(월 100%)', v: r.property.luxCar + r.property.membership }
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
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="소득인정액 구성 막대" preserveAspectRatio="xMidYMid meet">' + bar + '</svg>' + legend;
  }

  function renderChartGauge(r) {
    var el = $('chartGauge'); if (!el) return;
    var W = 640, H = 74, ratio = r.threshold ? r.recognized / r.threshold : 0;
    var over = ratio > 1;
    var fillW = Math.min(1, ratio) * W;
    var color = over ? '#dc2626' : (ratio > 0.9 ? '#f59e0b' : '#2563eb');
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="소득인정액과 선정기준액 비교">' +
      '<rect x="0" y="18" width="' + W + '" height="26" rx="8" fill="#e5e7eb"/>' +
      '<rect x="0" y="18" width="' + Math.max(fillW, ratio > 0 ? 3 : 0).toFixed(1) + '" height="26" rx="8" fill="' + color + '"/>' +
      (over ? '<rect x="' + (W - 4) + '" y="6" width="4" height="50" fill="#dc2626"/>' : '<line x1="' + W + '" y1="6" x2="' + W + '" y2="56" stroke="#111827" stroke-width="2"/>') +
      '<text x="4" y="12" font-size="11.5" fill="#374151">소득인정액 ' + fmtWon(r.recognized) + ' (' + (Math.round(ratio * 1000) / 10) + '%)</text>' +
      '<text x="' + (W - 4) + '" y="12" text-anchor="end" font-size="11.5" fill="#374151">선정기준액 ' + fmtWon(r.threshold) + '</text>' +
      '<text x="4" y="66" font-size="12" font-weight="800" fill="' + (over ? '#b91c1c' : '#047857') + '">' + (over ? '기준 초과 +' + fmtWon(r.recognized - r.threshold) + ' → 수급 대상 아님' : '기준 이하 · 여유 ' + fmtWon(r.threshold - r.recognized)) + '</text>' +
      '</svg>';
    el.innerHTML = svg;
  }

  function renderChartPension(r) {
    var el = $('chartPension'); if (!el) return;
    if (!r.eligible) { el.innerHTML = '<p class="note-mini" style="margin:0">수급 대상이 아니어서 급여액 막대를 표시하지 않습니다.</p>'; return; }
    var S = r.standard;
    var rows = [
      { k: '기준연금액', v: S, c: '#2563eb' },
      { k: '기초연금액(국민연금 연계감액 후)', v: r.self.baseAmt, c: '#0891b2' },
      { k: (r.household === 'couple2' ? '부부감액 후(본인)' : '부부감액(해당 없음)'), v: r.self.afterCouple, c: '#7c3aed' },
      { k: '최종 월 급여액(본인' + (r.household === 'couple2' ? ' · 배우자 ' + fmtWon(r.sp.final) + ' · 합계 ' + fmtWon(r.total) : '') + ')', v: r.self.final, c: '#059669' }
    ];
    var labelW = 210, barW = 300, rowH = 30, W = 640, H = rows.length * rowH + 10;
    var max = S || 1, svg = '';
    rows.forEach(function (row, i) {
      var y = i * rowH + 6;
      var w = Math.max(0, Math.min(1, row.v / max)) * barW;
      svg += '<text x="0" y="' + (y + 15) + '" font-size="11.5" fill="#374151">' + esc(row.k) + '</text>' +
        '<rect x="' + labelW + '" y="' + y + '" width="' + barW + '" height="20" rx="6" fill="#eef2f7"/>' +
        '<rect x="' + labelW + '" y="' + y + '" width="' + w.toFixed(1) + '" height="20" rx="6" fill="' + row.c + '"/>' +
        '<text x="' + (labelW + barW + 8) + '" y="' + (y + 15) + '" font-size="12" font-weight="800" fill="#111827">' + fmtWon(row.v) + '</text>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="기준연금액과 최종 급여액 비교">' + svg + '</svg>';
  }

  function renderBreak(r, s) {
    var tb = $('breakBody'); if (!tb) return;
    var R = [];
    var inc = r.income;
    R.push(['소득평가액', '근로 ' + fmtWon(inc.self.work + inc.sp.work) + ' <span class="mut">(0.7×max(0, 상시근로−116만))</span><br>사업 ' + fmtWon(inc.self.biz + inc.sp.biz) + ' · 국민연금 ' + fmtWon(inc.self.nps + inc.sp.nps) + ' · 이자·배당 ' + fmtWon(inc.self.interest + inc.sp.interest) + ' · 기타 ' + fmtWon(inc.self.other + inc.sp.other), fmtWon(r.incomeEval)]);
    R.push(['무료임차소득', (r.income.freeRent > 0 ? '자녀 소유 주택 시가표준액 ' + fmtWon(s.freeRentPrice) + ' × 지분 ' + fmtNum(s.freeRentShare) + '% × 0.78% ÷ 12' : '해당 없음(시가표준액 6억 원 이상 자녀 소유 주택 거주 시 반영)'), fmtWon(r.income.freeRent)]);
    R.push(['일반재산 환산', '일반재산 ' + fmtWon(s.genProp) + ' − 기본재산액 ' + fmtWon(r.property.baseDed) + ' (' + REGION_NAME[s.region] + ') = ' + fmtWon(r.property.genNet), fmtWon(r.property.genNet)]);
    R.push(['금융재산 환산', '금융재산 ' + fmtWon(s.finProp) + ' − 2,000만 원 = ' + fmtWon(r.property.finNet), fmtWon(r.property.finNet)]);
    R.push(['부채 차감', '대출·신용카드 미결제 등 ' + fmtWon(r.property.debt), r.property.debt > 0 ? '−' + fmtWon(r.property.debt) : '0원']);
    R.push(['재산 환산 순액 × 4% ÷ 12', 'max(0, 일반환산 + 금융환산 − 부채) = ' + fmtWon(r.property.net) + ' × 0.04 ÷ 12', fmtWon(r.property.monthlyBase)]);
    R.push(['고급자동차·회원권 (P)', '차량가액 ' + fmtWon(r.property.luxCar) + ' + 회원권 ' + fmtWon(r.property.membership) + ' <span class="mut">(월 100% 소득환산)</span>', fmtWon(r.property.luxCar + r.property.membership)]);
    R.push(['<strong>재산의 월 소득환산액</strong>', '재산 환산 + P', '<strong>' + fmtWon(r.propEval) + '</strong>']);
    R.push(['<strong>소득인정액</strong>', '소득평가액 + 무료임차소득 + 재산의 월 소득환산액', '<strong>' + fmtWon(r.recognized) + '</strong>']);
    R.push(['선정기준액 (' + (r.household === 'single' ? '단독가구' : '부부가구') + ')', '2026년 확정 — 단독 2,470,000원 · 부부 3,952,000원(×160%)', '<strong>' + fmtWon(r.threshold) + '</strong>']);
    tb.innerHTML = R.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + x[1] + '</td><td class="num">' + x[2] + '</td></tr>'; }).join('');

    var pb = $('pensionBody');
    if (pb) {
      var P = [];
      if (!r.eligible) {
        P.push('<tr><td colspan="4" class="no">' + esc(r.reasonText) + '</td></tr>');
      } else {
        P.push('<tr><th>본인</th><td>' + esc(r.self.how) + '</td><td class="num">' + fmtWon(r.self.baseAmt) + '</td><td class="num">' + fmtWon(r.self.final) + '</td></tr>');
        if (r.household === 'couple2') P.push('<tr><th>배우자</th><td>' + esc(r.sp.how) + '</td><td class="num">' + fmtWon(r.sp.baseAmt) + '</td><td class="num">' + fmtWon(r.sp.final) + '</td></tr>');
        P.push('<tr><th>부부감액</th><td>' + (r.household === 'couple2' ? '각 ' + Math.round((1 - (r.self.baseAmt ? r.self.afterCouple / r.self.baseAmt : 1)) * 100) + '% 감액(부부 2인 수급)' : '해당 없음') + '</td><td class="num">' + (r.cuts.couple > 0 ? '−' + fmtWon(r.cuts.couple) : '0원') + '</td><td class="num">—</td></tr>');
        P.push('<tr><th>소득역전방지 감액</th><td>소득인정액 + 기초연금액이 선정기준액 초과 시 초과분 감액(최저연금액 보장)</td><td class="num">' + (r.cuts.anti > 0 ? '−' + fmtWon(r.cuts.anti) : '0원') + '</td><td class="num">—</td></tr>');
        P.push('<tr><th><strong>월 급여액 합계</strong></th><td>' + (r.household === 'couple2' ? '본인 ' + fmtWon(r.self.final) + ' + 배우자 ' + fmtWon(r.sp.final) : '본인 ' + fmtWon(r.self.final)) + '</td><td class="num">—</td><td class="num"><strong>' + fmtWon(r.total) + '</strong></td></tr>');
      }
      pb.innerHTML = P.join('');
    }
  }

  function render() {
    var s = state || readInputs();
    var r = computeAll(s);

    var basisNote = $('basisNote');
    if (basisNote) basisNote.innerHTML = '<strong>' + esc(r.basisLabel) + '</strong> · ' + esc(r.basisStatus) + (r.basis === 'y2026' ? '' : '<br>' + esc(BASIS_NOTE_2027));

    var big = $('resBig'), badge = $('resBadge'), sub = $('resSub');
    if (!r.eligible) {
      big.textContent = '0원';
      badge.textContent = r.reason === 'income' ? '선정기준액 초과 — 수급 대상 아님' : (r.reason === 'age' ? '만 65세 미만 — 대상 아님' : '직역연금 수급권자 — 원칙 제외');
      sub.textContent = r.reasonText;
    } else {
      big.textContent = fmtWon(r.total) + (r.household === 'couple2' ? ' /월 (부부 합계)' : ' /월');
      badge.textContent = '수급 가능성 있음 · 선정기준액의 ' + (Math.round(r.ratio * 1000) / 10) + '%';
      sub.textContent = (r.household === 'couple2' ? '본인 ' + fmtWon(r.self.final) + ' + 배우자 ' + fmtWon(r.sp.final) + ' · ' : '') + '연간 ' + fmtWon(r.annual) + ' · ' + r.basisLabel;
    }
    if ($('resSelf')) $('resSelf').textContent = fmtWon(r.self.final);
    if ($('resSp')) $('resSp').textContent = r.household === 'couple2' ? fmtWon(r.sp.final) : '—';
    if ($('resAnnual')) $('resAnnual').textContent = fmtWon(r.annual);
    if ($('resBase')) $('resBase').textContent = fmtWon(r.standard);
    if ($('statIncome')) $('statIncome').textContent = fmtWon(r.incomeEval);
    if ($('statProp')) $('statProp').textContent = fmtWon(r.propEval);
    if ($('statRecognized')) $('statRecognized').textContent = fmtWon(r.recognized);
    if ($('statThreshold')) $('statThreshold').textContent = fmtWon(r.threshold);
    if ($('statRatio')) $('statRatio').textContent = (Math.round(r.ratio * 1000) / 10) + '%';

    var wl = $('warnList'); if (wl) {
      var w = [];
      if (r.basis !== 'y2026') w.push('선택한 기준(' + r.basisLabel + ')은 국회 계류·고시 전 가정입니다. 2026년 확정 기준은 ' + fmtWon(349700) + '입니다.');
      if (r.eligible && (r.self.aMissing || r.sp.aMissing)) w.push('국민연금 급여액등이 기준연금액의 150%를 넘는데 A급여액을 비워 두었습니다. A급여액(국민연금공단 행복이음 조회)을 넣으면 정확한 기초연금액이 계산됩니다(지금 값은 최소 보장 참고값).');
      if (num(s.luxCar) > 0 && num(s.luxCar) < 40000000) w.push('고급자동차는 차량가액 4,000만 원 이상·차령 10년 미만 등에 해당할 때만 P(월 100% 소득환산)로 반영합니다.');
      if (num(s.luxCar) >= 40000000 && num(s.freeRentOn)) w.push('고급자동차·회원권은 일반재산에서 제외하고 P로 전액 환산합니다.');
      if (r.eligible && r.self.final > 0 && r.self.final < r.standard && r.cuts.anti > 0) w.push('소득인정액과 기초연금액 합계가 선정기준액을 넘어 소득역전방지 감액이 적용되었습니다.');
      if (!r.eligible && r.reason === 'civil') w.push('직역연금 수급권자 예외(퇴직일시금 수령, 5년 경과 등)에 해당하면 받을 수 있으니 국민연금공단(1355)에서 확인하세요.');
      if ($('warnBox')) $('warnBox').hidden = w.length === 0;
      wl.innerHTML = w.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    }

    renderBreak(r, s);
    renderChartComp(r);
    renderChartGauge(r);
    renderChartPension(r);

    var ds = $('dynStatus'); if (ds) ds.textContent = r.basisStatus;

    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', isPresetMatch(b.getAttribute('data-preset'), s));
    });
    lastResult = r;
  }
  var lastResult = null;

  function isPresetMatch(key, s) {
    var p = PRESETS[key]; if (!p) return false;
    var full = ext(p);
    var keys = Object.keys(BASE_STATE);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var a = full[k] === undefined ? BASE_STATE[k] : full[k];
      var b = s[k];
      if (typeof a === 'number' || typeof b === 'number') { if (num(a) !== num(b)) return false; }
      else if (!!a !== !!b) return false;
    }
    return true;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    state = ext(p);
    writeInputs(state);
    render();
  }
  function saveState() { try { localStorage.setItem('bpc_state_v1', JSON.stringify(state)); } catch (e) {} }
  function loadState() {
    try { var t = localStorage.getItem('bpc_state_v1'); if (t) { var o = JSON.parse(t); return ext(o); } } catch (e) {}
    return null;
  }
  function csvDownload() {
    if (!lastResult) return;
    var csv = buildCsv(lastResult, state);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'basic-pension-' + BASE_DATE.replace(/-/g, '') + '.csv';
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
      tool.addEventListener('input', function () { readInputs(); toggleSpouse(); render(); saveState(); });
      tool.addEventListener('change', function () { readInputs(); toggleSpouse(); render(); saveState(); });
    }
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); saveState(); });
    });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem('bpc_state_v1'); } catch (e) {} applyPreset('p1'); });
    if ($('csvBtn')) $('csvBtn').addEventListener('click', csvDownload);
    if ($('copyBtn')) $('copyBtn').addEventListener('click', copySummary);
    if ($('printBtn')) $('printBtn').addEventListener('click', function () { window.print(); });
    toggleSpouse();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.BPC = {
    VERSION: '1.2.0', BASE_DATE: BASE_DATE, DATA_ASOF: DATA_ASOF, BASIS: BASIS, REGION_BASE: REGION_BASE,
    computeAll: computeAll, buildCsv: buildCsv, summaryText: summaryText, fmtWon: fmtWon, fmtMan: fmtMan, fmtEok: fmtEok,
    PRESETS: PRESETS, BASE_STATE: BASE_STATE
  };
})(typeof window !== 'undefined' ? window : this);
