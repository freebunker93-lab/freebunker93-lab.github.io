/* 2026 실업급여(구직급여) 수급자격 & 모의계산기 — 계산 로직
   근거(1차 출처, 확인일 2026-12-21):
     - 고용보험법 [시행 2026. 11. 27.] [법률 제21699호]
       · 제40조(구직급여의 수급 요건): 이직일 이전 18개월간 피보험단위기간 180일 이상,
         근로의사·능력 및 적극적 재취업활동, 이직사유가 제58조 수급자격 제한사유에 해당하지 않을 것
       · 제45조(급여의 기초가 되는 임금일액): 마지막 이직 당시 평균임금(제1항) → 통상임금보다 적으면 통상임금(제2항)
         → 최저기초일액(이직일 당시 최저임금 × 이직 전 1일 소정근로시간)보다 낮으면 최저기초일액(제4항)
         → 시행령 제68조 금액(113,500원, 2026.1.1. 이후 이직자) 초과 시 상한(제5항)
       · 제46조(구직급여일액): 기초일액 × 60%(제1항 제1호), 제45조 제4항의 경우 기초일액 × 80%(최저구직급여일액,
         제1항 제2호), 제1호 금액이 최저구직급여일액보다 낮으면 최저구직급여일액(제2항)
       · 제48조(수급기간): 이직일 다음 날부터 12개월
       · 제49조(대기기간): 실업 신고일부터 7일(건설일용근로자 예외)
       · 제50조·별표 1(소정급여일수): 50세 미만 120~240일 / 50세 이상 및 장애인 120~270일
       · 제58조(이직 사유에 따른 수급자격의 제한): 중대한 귀책사유 해고, 자기 사정으로 이직(전직·자영업 등)
       · 제64조(조기재취업수당): 안정된 직업 재취직·영리 목적 사업 영위 + 대통령령 기준
       · 제41조(피보험단위기간): 보수 지급의 기초가 된 날(근로일 + 유급휴일 등)
     - 고용보험법 시행령 [시행 2026. 9. 18.] [대통령령 제36588호]
       · 제68조(급여기초 임금일액의 상한액): 113,500원 (2025.12.23. 개정 → 2026.1.1. 이후 이직자 적용)
       · 제84조(조기재취업 수당의 지급기준): 실업 신고일부터 14일 지난 후, 재취업 전날 기준 소정급여일수 1/2 이상 남김,
         12개월 이상 계속 고용(또는 사업 영위, 이직일 당시 65세 이상은 6개월 이상 인정) / 제외 사유 가~마목
       · 제85조(금액): 구직급여일액 × 미지급일수 × 1/2
       · 제86조(청구): 재취직·사업 시작일부터 12개월 이후 제출(이직일 당시 65세 이상은 즉시)
     - 고용보험법 시행규칙 [시행 2026. 9. 18.] [고용노동부령 제479호]
       · 제91조의2(이직 전 1일 소정근로시간 산정), 제101조 제2항·별표 2(정당한 이직사유, 2024.7.1. 개정)
     - 고용노동부고시 제2025-47호(2026년 적용 최저임금): 시간급 10,320원(월 2,156,880원, 209시간)
     - 고용노동부고시 제2024-50호(2025년 적용 최저임금): 시간급 10,030원(경과조치 비교용)
     - 고용노동부고시 제2026-71호(2026.11.1. 시행): 조기재취업수당 지급제외 임금액 월 3,000,000원
       (2026.11.1. 이후 구직급여 수급자격 인정 신청자부터 적용, 유효기간 2029.10.31.)
       · 그 전(2024.1.1.~2026.10.31. 신청자)은 고용노동부고시 제2024-60호 월 5,740,000원
     - 고용노동부 「고용보험 안내」(2026년 2월 기준): '26년 구직급여 1일 상한액 68,100원,
       하한액 66,048원(1일 평균 소정근로시간 8시간 기준), 소정급여일수 표
     - 고용노동부 1350 상담(2026. 9. 16. / 2026. 7. 10. / 2026. 1. 28.)
       · '26.1.1. 이후 이직자 상한 68,100원(기초일액 113,500원), 하한: 1H 8,256 ~ 8H 66,048원
       · '25.12.31. 이전 이직자 상한 66,000원(기초일액 110,000원), 하한: 1H 8,024 ~ 8H 64,192원
     - 고용노동부고시 제2026-60호(2027년 적용 최저임금): 시간급 10,700원 → 2027년 하한(8시간) 68,480원 예정,
       2027년 상한액은 기준일 현재 미고시
     - 「고용보험 안내」·고용24: 지급은 실업인정일(1~4주 범위)에 실업인정 후 지급, 월 4주(28일) 단위 산정
*/
(function () {
  'use strict';

  /* ── 2026년 기준 상수 ─────────────────────────────────────────── */
  var MIN_WAGE_2026 = 10320;        // 2026년 최저임금 시간급(고시 제2025-47호)
  var MIN_WAGE_2025 = 10030;        // 2025년 최저임금 시간급(고시 제2024-50호, 경과조치 비교)
  var CAP_BASE_2026 = 113500;       // 급여기초임금일액 상한(시행령 제68조, 2026.1.1. 이후 이직자)
  var CAP_DAY_2026 = 68100;         // 1일 구직급여 상한 = 113,500 × 60%
  var CAP_BASE_2025 = 110000;       // 종전 급여기초임금일액 상한(2025.12.31. 이전 이직자)
  var CAP_DAY_2025 = 66000;         // 종전 1일 구직급여 상한 = 110,000 × 60%
  var PAY_RATE = 0.6;               // 구직급여일액 = 기초일액 × 60% (법 제46조 제1항 제1호)
  var MIN_RATE = 0.8;               // 최저구직급여일액 = 최저기초일액 × 80% (법 제46조 제1항 제2호)
  var WAITING_DAYS = 7;             // 대기기간 7일 (법 제49조)
  var BENEFIT_PERIOD_MONTHS = 12;   // 수급기간 12개월 (법 제48조)
  var INSURED_DAYS_REQ = 180;       // 기준기간(18개월) 내 피보험단위기간 180일 이상 (법 제40조 제1항 제1호)
  var BASE_PERIOD_MONTHS = 18;

  // 조기재취업수당 (법 제64조·시행령 제84~86조)
  var EARLY_DAYS_AFTER_REPORT = 14; // 실업 신고일부터 14일이 지난 후 재취업
  var EARLY_MONTHS_REQUIRED = 12;   // 12개월 이상 계속 고용(또는 사업 영위)
  var EARLY_AGE65_MONTHS = 6;       // 이직일 당시 65세 이상: 6개월 이상 계속 고용 인정
  var EARLY_WAGE_LIMIT_2026_11 = 3000000;  // 고시 제2026-71호 (2026.11.1. 이후 수급자격 인정 신청자)
  var EARLY_WAGE_LIMIT_2024 = 5740000;     // 고시 제2024-60호 (2024.1.1.~2026.10.31. 신청자)

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }
  function clamp(n, lo, hi) { n = Number(n); if (isNaN(n)) n = lo; return Math.min(hi, Math.max(lo, n)); }
  function comma(v) {
    var s = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
    var neg = s.charAt(0) === '-';
    s = s.replace(/-/g, '');
    var parts = s.split('.');
    var head = parts[0].replace(/^0+(?=\d)/, '');
    if (head === '') head = '0';
    var out = head.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (parts.length > 1) out += '.' + parts[1].slice(0, 2);
    return (neg ? '-' : '') + out;
  }
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function won(n) { return comma(Math.round(n || 0)) + '원'; }
  function el(id) { return document.getElementById(id); }

  /* ── 소정급여일수 (고용보험법 제50조·별표 1) ──────────────────────── */
  function getBenefitDays(insuredMonths, age, disabled) {
    var m = Math.max(0, Number(insuredMonths) || 0);
    var senior = (Number(age) || 0) >= 50 || !!disabled;
    if (m < 12) return 120;
    if (m < 36) return senior ? 180 : 150;
    if (m < 60) return senior ? 210 : 180;
    if (m < 120) return senior ? 240 : 210;
    return senior ? 270 : 240;
  }

  function benefitBandLabel(insuredMonths, age, disabled) {
    var m = Math.max(0, Number(insuredMonths) || 0);
    var senior = (Number(age) || 0) >= 50 || !!disabled;
    if (m < 12) return '1년 미만';
    if (m < 36) return '1년 이상 3년 미만';
    if (m < 60) return '3년 이상 5년 미만';
    if (m < 120) return '5년 이상 10년 미만';
    return '10년 이상';
  }

  /* ── 구직급여 계산 (고용보험법 제45조·제46조, 시행령 제68조) ──────── */
  function computeBenefit(i) {
    var regime = i.regime === 'y2025' ? 'y2025' : 'y2026';
    var minWage = regime === 'y2025' ? MIN_WAGE_2025 : MIN_WAGE_2026;
    var capBase = regime === 'y2025' ? CAP_BASE_2025 : CAP_BASE_2026;
    var capDay = regime === 'y2025' ? CAP_DAY_2025 : CAP_DAY_2026;
    var hours = clamp(i.hours == null ? 8 : i.hours, 1, 8);
    var days = clamp(i.days3m == null ? 91 : i.days3m, 1, 366);
    var pay = Math.max(0, Number(i.pay3m) || 0);
    var bonus = Math.max(0, Number(i.bonus3m) || 0);
    var leave = Math.max(0, Number(i.leavePay3m) || 0);
    var wageTotal = pay + bonus + leave;
    var avgRaw = wageTotal / days;

    var minBase = minWage * hours;           // 최저기초일액 = 최저임금 × 1일 소정근로시간
    var base = avgRaw;
    var raisedByMin = false;
    var cappedByMax = false;
    if (base < minBase) { base = minBase; raisedByMin = true; }
    if (base > capBase) { base = capBase; cappedByMax = true; }

    var p60 = floorWon(base * PAY_RATE);     // 기초일액 × 60%
    var minBenefit = floorWon(minBase * MIN_RATE); // 최저구직급여일액 = 최저기초일액 × 80%
    var dayAmount = p60;
    var floorApplied = false;
    if (p60 < minBenefit) { dayAmount = minBenefit; floorApplied = true; }

    var insuredMonths = Math.max(0, Number(i.insuredMonths) || 0);
    var age = Math.max(0, Number(i.age) || 0);
    var disabled = !!i.disabled;
    var senior = age >= 50 || disabled;
    var benefitDays = getBenefitDays(insuredMonths, age, disabled);
    var total = dayAmount * benefitDays;
    var monthly28 = dayAmount * 28;
    var monthly30 = dayAmount * 30;

    return {
      regime: regime, minWage: minWage, capBase: capBase, capDay: capDay,
      hours: hours, days: days, pay: pay, bonus: bonus, leave: leave, wageTotal: wageTotal,
      avgRaw: avgRaw, minBase: minBase, base: base, raisedByMin: raisedByMin, cappedByMax: cappedByMax,
      p60: p60, minBenefit: minBenefit, dayAmount: dayAmount, floorApplied: floorApplied,
      benefitDays: benefitDays, total: total, monthly28: monthly28, monthly30: monthly30,
      senior: senior, insuredMonths: insuredMonths, age: age, disabled: disabled,
      band: benefitBandLabel(insuredMonths, age, disabled)
    };
  }

  /* ── 수급자격 예비 판정 (고용보험법 제40조·제58조, 시행규칙 별표 2) ── */
  function judgeEligibility(i) {
    var insured180 = !!i.insured180;
    var reason = i.reason === 'justified' || i.reason === 'voluntary' ? i.reason : 'involuntary';
    var rows = [];
    rows.push({
      no: '①', label: '피보험단위기간 180일 이상',
      basis: '이직일 이전 18개월간 보수 지급의 기초가 된 날 합산 180일 이상 (고용보험법 제40조 제1항 제1호·제41조)',
      status: insured180 ? '충족' : '미충족', tone: insured180 ? 'ok' : 'no'
    });
    if (reason === 'involuntary') {
      rows.push({
        no: '②', label: '이직사유 (수급자격 제한 여부)',
        basis: '비자발적 이직(권고사직·정리해고·계약만료·폐업 등) — 제58조 제한사유에 해당하지 않음',
        status: '충족(비자발적)', tone: 'ok'
      });
    } else if (reason === 'justified') {
      rows.push({
        no: '②', label: '이직사유 (수급자격 제한 여부)',
        basis: '자발적이지만 시행규칙 별표 2 정당한 이직사유 해당 주장 — 고용센터가 증빙으로 판정',
        status: '심사 필요(정당한 이직사유)', tone: 'chk'
      });
    } else {
      rows.push({
        no: '②', label: '이직사유 (수급자격 제한 여부)',
        basis: '자기 사정으로 이직 — 전직·자영업 등은 원칙적으로 수급자격 제한 (고용보험법 제58조 제2호)',
        status: '미충족(자발적 — 원칙 제한)', tone: 'no'
      });
    }
    rows.push({
      no: '③', label: '근로 의사·능력 및 적극적 재취업활동',
      basis: '실업 상태 + 실업인정일마다 재취업활동 신고 (고용보험법 제40조 제1항 제2호·제4호) — 이 계산기는 충족을 전제로 함',
      status: '전제', tone: 'chk'
    });
    rows.push({
      no: '④', label: '대기기간·수급기간',
      basis: '실업 신고일부터 7일 대기(제49조) · 이직일 다음 날부터 12개월 내 지급(제48조 제1항)',
      status: '참고', tone: 'chk'
    });

    var level, title, sub;
    if (!insured180) {
      level = 'fail';
      title = '수급 어려움 — 피보험단위기간 180일 미만';
      sub = '이직일 이전 18개월간 피보험단위기간(보수 지급 기초일수)이 180일 이상이어야 수급자격이 인정됩니다. 재직일수가 아니라 근로일과 유급휴일을 합산한 일수이며, 주 5일 근무·토요일 무급 사업장은 약 7개월 이상 재직해야 180일에 도달합니다.';
    } else if (reason === 'voluntary') {
      level = 'fail';
      title = '수급 제한 가능성 높음 — 자발적 이직';
      sub = '자기 사정으로 이직하면 원칙적으로 수급자격이 제한됩니다(고용보험법 제58조 제2호). 다만 시행규칙 별표 2의 정당한 이직사유(임금체불, 최저임금 미달, 근로조건의 현저한 저하, 직장 내 괴롭힘·성희롱, 통근 왕복 3시간 이상, 질병·부상, 간호, 육아, 정년·계약기간 만료 등)에 해당하면 수급자격이 제한되지 않으니, 위 이직사유를 "정당한 이직사유"로 바꾸어 다시 확인하세요. 인정 여부는 고용센터가 증빙을 보고 판정합니다.';
    } else if (reason === 'justified') {
      level = 'check';
      title = '수급 가능성 있음 — 정당한 이직사유 인정 심사 필요';
      sub = '자발적 이직이라도 고용보험법 시행규칙 별표 2의 정당한 이직사유에 해당하면 수급자격이 제한되지 않습니다. 이직 전 1년 이내 2개월 이상의 임금체불·근로조건 저하 등은 기간 요건이 있으므로, 이직확인서·임금명세서·진단서 등 증빙을 준비해 관할 고용센터에서 최종 확인하세요.';
    } else {
      level = 'ok';
      title = '수급 가능성 높음 — 예비 판정';
      sub = '피보험단위기간 180일 이상이고 이직사유가 비자발적이면 수급자격 요건을 대체로 충족합니다. 실제 지급액은 이직확인서상 임금·이직사유와 관할 고용센터의 심사에 따라 확정되며, 실업인정일마다 적극적 재취업활동(구직활동)을 신고해야 합니다.';
    }
    return { level: level, title: title, sub: sub, rows: rows, insured180: insured180, reason: reason };
  }

  /* ── 조기재취업수당 시뮬레이션 (고용보험법 제64조·시행령 제84~86조) ── */
  function computeEarly(i, b) {
    var used = clamp(i.usedDays == null ? 0 : i.usedDays, 0, b.benefitDays);
    var remaining = b.benefitDays - used;
    var halfNeeded = Math.ceil(b.benefitDays / 2);
    var halfOk = remaining >= halfNeeded;
    var type = i.earlyType === 'self' ? 'self' : 'employ';
    var period = i.applyPeriod === 'p2024' ? 'p2024' : (i.applyPeriod === 'p2023' ? 'p2023' : 'p2026-11');
    var limit = null;
    if (type === 'employ') {
      if (period === 'p2026-11') limit = EARLY_WAGE_LIMIT_2026_11;
      else if (period === 'p2024') limit = EARLY_WAGE_LIMIT_2024;
    }
    var reWage = Math.max(0, Number(i.reWage) || 0);
    var wageOk = (limit === null) || (reWage < limit);
    var phase14 = !!i.phase14;
    var months12 = !!i.months12;
    var noExcl = !!i.noExcl;
    var eligible = phase14 && months12 && noExcl && halfOk && wageOk;
    var amount = eligible ? floorWon(b.dayAmount * remaining / 2) : 0;
    var received = b.dayAmount * used;
    var combined = received + amount;
    var reasons = [
      { label: '실업 신고일부터 14일이 지난 후 재취업(사업 시작)', ok: phase14, note: '시행령 제84조 제1항' },
      { label: '재취업한 날의 전날 기준 소정급여일수 1/2 이상 남음', ok: halfOk, note: '남은 ' + remaining + '일 / 기준 ' + halfNeeded + '일 이상' },
      { label: '12개월 이상 계속 고용(또는 계속 사업 영위) — 이직일 당시 65세 이상은 6개월 이상 인정', ok: months12, note: '시행령 제84조 제1항 제1호·제2호' },
      { label: type === 'self' ? '자영업 시작: 임금 기준 적용 없음' : (limit === null ? '수급자격 인정 신청 시점: 임금 기준 없음' : '재취업 월평균 급여 ' + won(limit) + ' 미만'), ok: wageOk, note: type === 'self' ? '고시 임금액은 근로자 재취업에만 적용' : (period === 'p2026-11' ? '고용노동부고시 제2026-71호 (2026.11.1. 이후 신청자)' : (period === 'p2024' ? '고용노동부고시 제2024-60호 (2024.1.1.~2026.10.31. 신청자)' : '2023.12.31. 이전 신청자 — 임금액 제외 기준 없음')) },
      { label: '제외 사유 없음 — 최후 이직 사업주·관련 사업주 재고용, 실업 신고일 이전 채용 약속, 공무원 채용, 승선근무예비역·전문연구요원·산업기능요원, 재취업 전 2년 내 조기재취업수당 수령, 외국인 근로자', ok: noExcl, note: '시행령 제84조 제1항 제1호 각 목 · 법 제64조 제1항·제2항' }
    ];
    return {
      used: used, remaining: remaining, halfNeeded: halfNeeded, halfOk: halfOk,
      type: type, period: period, limit: limit, reWage: reWage, wageOk: wageOk,
      phase14: phase14, months12: months12, noExcl: noExcl,
      eligible: eligible, amount: amount, received: received, combined: combined, reasons: reasons
    };
  }

  /* ── 화면 렌더링 ─────────────────────────────────────────────────── */
  var MAIN_PRESETS = {
    'p-floor': {
      pay3m: '9,000,000', bonus3m: '0', leavePay3m: '0', days3m: '91', dailyHours: '8',
      age: '52', disabled: false, insuredYears: '7', insuredMonthsInYear: '0',
      insured180: 'yes', reason: 'involuntary', regime: 'y2026'
    },
    'p-cap': {
      pay3m: '10,500,000', bonus3m: '0', leavePay3m: '0', days3m: '91', dailyHours: '8',
      age: '45', disabled: false, insuredYears: '2', insuredMonthsInYear: '6',
      insured180: 'yes', reason: 'involuntary', regime: 'y2026'
    },
    'p-part': {
      pay3m: '3,600,000', bonus3m: '0', leavePay3m: '0', days3m: '91', dailyHours: '5',
      age: '35', disabled: false, insuredYears: '1', insuredMonthsInYear: '6',
      insured180: 'yes', reason: 'involuntary', regime: 'y2026'
    },
    'p-senior': {
      pay3m: '18,000,000', bonus3m: '3,000,000', leavePay3m: '1,000,000', days3m: '91', dailyHours: '8',
      age: '58', disabled: false, insuredYears: '12', insuredMonthsInYear: '0',
      insured180: 'yes', reason: 'involuntary', regime: 'y2026'
    },
    'p-justified': {
      pay3m: '8,400,000', bonus3m: '0', leavePay3m: '0', days3m: '91', dailyHours: '8',
      age: '48', disabled: false, insuredYears: '4', insuredMonthsInYear: '0',
      insured180: 'yes', reason: 'justified', regime: 'y2026'
    }
  };

  function readInputs() {
    var years = Math.max(0, Number((el('insuredYears') || {}).value) || 0);
    var mm = Math.max(0, Number((el('insuredMonthsInYear') || {}).value) || 0);
    if (mm > 11) mm = 11;
    return {
      pay3m: num((el('pay3m') || {}).value),
      bonus3m: num((el('bonus3m') || {}).value),
      leavePay3m: num((el('leavePay3m') || {}).value),
      days3m: Number((el('days3m') || {}).value) || 91,
      hours: Number((el('dailyHours') || {}).value) || 8,
      age: Number((el('age') || {}).value) || 0,
      disabled: !!((el('disabled') || {}).checked),
      insuredMonths: years * 12 + mm,
      insuredYears: years, insuredMonthsInYear: mm,
      insured180: ((el('insured180') || {}).value || 'yes') === 'yes',
      reason: (el('reason') || {}).value || 'involuntary',
      regime: (el('regime') || {}).value || 'y2026'
    };
  }

  function readEarlyInputs() {
    return {
      usedDays: Number((el('usedDays') || {}).value) || 0,
      earlyType: (el('earlyType') || {}).value || 'employ',
      reWage: num((el('reWage') || {}).value),
      applyPeriod: (el('applyPeriod') || {}).value || 'p2026-11',
      phase14: !!((el('early14') || {}).checked),
      months12: !!((el('early12m') || {}).checked),
      noExcl: !!((el('earlyNoExcl') || {}).checked)
    };
  }

  function badge(status, tone) {
    return '<span class="chip-mini ' + (tone === 'ok' ? 'ok' : tone === 'no' ? 'no' : 'chk') + '">' + status + '</span>';
  }

  var lastBenefit = null, lastElig = null;

  function renderBenefit() {
    if (!el('pay3m')) return;
    var inp = readInputs();
    var b = computeBenefit(inp);
    var e = judgeEligibility(inp);
    lastBenefit = b; lastElig = e;

    var hero = el('resHero');
    hero.className = 'result-hero' + (e.level === 'fail' ? ' res-fail' : (e.level === 'check' ? ' res-check' : ''));
    el('resCap').textContent = '예상 총 구직급여 (소정급여일수 기준)';
    el('resBig').textContent = won(b.total);
    el('resSub').textContent = '1일 구직급여 ' + won(b.dayAmount) + ' × ' + b.benefitDays + '일 · 월 예상 입금 28일 ' + won(b.monthly28) + ' / 30일 ' + won(b.monthly30) + ' · 수급기간 이직일 다음 날부터 12개월';
    el('miniDay').textContent = won(b.dayAmount);
    el('miniDays').textContent = b.benefitDays + '일';
    el('miniTotal').textContent = won(b.total);
    el('miniMonthly').textContent = won(b.monthly28);

    var regimeNote = b.regime === 'y2025'
      ? '2025년 기준(경과조치) — 최저임금 10,030원 · 기초일액 상한 110,000원 · 1일 상한 66,000원'
      : '2026년 기준 — 최저임금 10,320원 · 기초일액 상한 113,500원 · 1일 상한 68,100원';
    var baseNote = b.cappedByMax ? '상한 적용' : (b.raisedByMin ? '최저기초일액 적용' : '평균임금 그대로');
    var dayNote = b.floorApplied ? '하한(최저구직급여일액) 적용' : (b.cappedByMax ? '상한 적용' : '기초일액 × 60%');
    var rows = [
      ['퇴직 전 3개월 임금총액', '급여 ' + won(b.pay) + (b.bonus ? ' + 상여 ' + won(b.bonus) : '') + (b.leave ? ' + 연차수당 ' + won(b.leave) : '') + ' · 3개월 ' + b.days + '일', won(b.wageTotal)],
      ['1일 평균임금', '임금총액 ' + won(b.wageTotal) + ' ÷ ' + b.days + '일', b.avgRaw < 100 ? won(b.avgRaw).replace('원', '') + '원 미만' : comma(Math.floor(b.avgRaw + 1e-7)) + '원' + ' <span class="muted">(' + b.avgRaw.toFixed(2) + '원)</span>'],
      ['최저기초일액', '최저임금 ' + comma(b.minWage) + '원 × 1일 소정근로시간 ' + b.hours + '시간', won(b.minBase)],
      ['급여기초임금일액', (b.raisedByMin ? '평균임금이 최저기초일액보다 낮아 최저기초일액 적용' : (b.cappedByMax ? '상한 ' + comma(b.capBase) + '원 초과 → 상한 적용' : '평균임금 그대로')) + ' (상한 ' + comma(b.capBase) + '원)', won(b.base) + ' <span class="muted">' + baseNote + '</span>'],
      ['1일 구직급여일액 (구직급여일액)', '기초일액 × 60% = ' + won(b.p60) + ' vs 최저구직급여일액(최저기초일액 × 80%) ' + won(b.minBenefit), won(b.dayAmount) + ' <span class="muted">' + dayNote + '</span>'],
      ['소정급여일수', '만 ' + b.age + '세' + (b.disabled ? ' · 장애인' : '') + ' · 피보험기간 ' + b.insuredMonths + '개월(' + b.band + ') → ' + (b.senior ? '50세 이상·장애인 기준' : '50세 미만 기준'), b.benefitDays + '일'],
      ['예상 총 구직급여', won(b.dayAmount) + ' × ' + b.benefitDays + '일', '<strong>' + won(b.total) + '</strong>'],
      ['월 예상 입금액 (28일·4주)', won(b.dayAmount) + ' × 28일', won(b.monthly28)],
      ['월 예상 입금액 (30일)', won(b.dayAmount) + ' × 30일', won(b.monthly30)],
      ['대기기간', '실업 신고일부터 7일 (미지급 · 건설일용근로자 예외)', '7일'],
      ['수급기간', '이직일 다음 날부터 12개월', '12개월']
    ];
    el('benefitTableBody').innerHTML = rows.map(function (r) {
      return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td><td class="num">' + r[2] + '</td></tr>';
    }).join('') + '<tr class="total-row"><th>' + regimeNote + '</th><td>최저기초일액 ' + won(b.minBase) + ' · 최저구직급여일액 ' + won(b.minBenefit) + '</td><td class="num">1일 ' + won(b.dayAmount) + '</td></tr>';

    el('eligTableBody').innerHTML = e.rows.map(function (r) {
      return '<tr><th>' + r.no + ' ' + r.label + '</th><td>' + r.basis + '</td><td class="num">' + badge(r.status, r.tone) + '</td></tr>';
    }).join('');
    var box = el('eligBox');
    box.innerHTML = '<strong>' + (e.level === 'ok' ? '✔ ' : e.level === 'check' ? '⚠ ' : '✘ ') + '수급자격 예비 판정: ' + e.title + '</strong><br />' + e.sub;
    box.className = 'warn' + (e.level === 'ok' ? ' elig-ok' : e.level === 'check' ? ' elig-check' : ' elig-fail');

    renderEarly();
  }

  function renderEarly() {
    if (!el('earlyHero') || !lastBenefit) return;
    var b = lastBenefit;
    var ei = readEarlyInputs();
    var c = computeEarly(ei, b);

    el('earlyHero').className = 'result-hero' + (c.eligible ? ' win-region' : ' res-fail');
    el('earlyCap').textContent = '조기재취업수당 시뮬레이션 (고용보험법 제64조 · 시행령 제84~85조)';
    if (c.eligible) {
      el('earlyBig').textContent = '예상 조기재취업수당 ' + won(c.amount);
      el('earlySub').textContent = '남은 소정급여일수 ' + c.remaining + '일의 1/2인 ' + comma(c.remaining / 2) + '일분 × 1일 구직급여 ' + won(b.dayAmount) + ' = ' + won(c.amount) + ' · 재취업(사업 시작)일부터 12개월이 지난 뒤 청구(이직일 당시 65세 이상은 즉시 청구 가능)';
    } else {
      var fails = c.reasons.filter(function (r) { return !r.ok; }).map(function (r) { return r.label; });
      el('earlyBig').textContent = '조기재취업수당 요건 미충족';
      el('earlySub').textContent = '충족하지 못한 요건: ' + fails.join(' / ');
    }
    el('miniEarlyRemain').textContent = c.remaining + '일';
    el('miniEarlyHalf').textContent = c.halfNeeded + '일 이상';
    el('miniEarlyAmount').textContent = won(c.amount);
    el('miniEarlyTotal').textContent = won(c.combined);

    el('earlyTableBody').innerHTML = c.reasons.map(function (r) {
      return '<tr><th>' + r.label + '</th><td>' + r.note + '</td><td class="num">' + badge(r.ok ? '충족' : '미충족', r.ok ? 'ok' : 'no') + '</td></tr>';
    }).join('') + '<tr class="total-row"><th>예상 조기재취업수당</th><td>구직급여일액 ' + won(b.dayAmount) + ' × 미지급 ' + c.remaining + '일 × 1/2</td><td class="num">' + won(c.amount) + '</td></tr>';

    var note = el('earlyNote');
    if (note) {
      var basis = c.type === 'self'
        ? '자영업 시작: 고시 임금액(지급 제외) 기준이 적용되지 않습니다.'
        : (c.period === 'p2026-11'
          ? '2026.11.1. 이후 구직급여 수급자격 인정 신청자: 월평균 300만원 이상 급여 사업장 취업 시 지급 제외(고용노동부고시 제2026-71호).'
          : (c.period === 'p2024'
            ? '2024.1.1.~2026.10.31. 수급자격 인정 신청자: 월평균 574만원 이상 급여 사업장 취업 시 지급 제외(고용노동부고시 제2024-60호).'
            : '2023.12.31. 이전 수급자격 인정 신청자: 임금액에 따른 지급 제외 기준이 없습니다. 다른 요건은 신청 당시 규정을 따르므로 고용센터에 확인하세요.'));
      note.textContent = basis + ' 이미 받은 구직급여 ' + won(c.received) + ' + 조기재취업수당 ' + won(c.amount) + ' = ' + won(c.combined) + '. 청구는 원칙적으로 재취직·사업 시작일부터 12개월이 지난 뒤에 하며, 이직일 당시 65세 이상(65세 전부터 피보험자격 유지)은 6개월 이상 계속 고용 인정 시 바로 청구할 수 있습니다(시행령 제86조 제2항).';
    }
  }

  /* ── 값 설정·바인딩 ──────────────────────────────────────────────── */
  function setMainValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!obj[id];
      else e.value = obj[id];
    });
    var rd = el('retireDate'); if (rd) rd.value = '';
    if (el('days3mHint')) el('days3mHint').textContent = '퇴직일 입력 시 자동 계산됩니다(예: 3월 31일 퇴직 → 90일).';
    renderBenefit();
  }

  function computeDaysFromRetire(str) {
    if (!str || String(str).indexOf('-') < 0) return null;
    var p = String(str).split('-');
    if (p.length !== 3) return null;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (!y || !m || !d) return null;
    var retire = new Date(y, m - 1, d);
    if (isNaN(retire.getTime())) return null;
    // 퇴직일 이전 3개월: 같은 날짜의 3개월 전 날부터 퇴직일 전날까지
    var sm = m - 1 - 3, sy = y;
    while (sm < 0) { sm += 12; sy -= 1; }
    var last = new Date(sy, sm + 1, 0).getDate();
    var sd = Math.min(d, last);
    var start = new Date(sy, sm, sd);
    var diff = Math.round((retire - start) / 86400000);
    if (diff < 1 || diff > 366) return null;
    return diff;
  }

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
        if (inp.id === 'reWage') renderEarly(); else renderBenefit();
      });
    });
  }

  function bindControls() {
    ['days3m', 'dailyHours', 'age', 'disabled', 'insuredYears', 'insuredMonthsInYear', 'insured180', 'reason', 'regime'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderBenefit); e.addEventListener('change', renderBenefit); }
    });
    var rd = el('retireDate');
    if (rd) rd.addEventListener('change', function () {
      var d = computeDaysFromRetire(rd.value);
      if (d) {
        el('days3m').value = d;
        if (el('days3mHint')) el('days3mHint').textContent = '퇴직일 기준 자동 계산: ' + d + '일 (직접 수정할 수 있습니다).';
      }
      renderBenefit();
    });
    ['usedDays', 'earlyType', 'applyPeriod', 'early14', 'early12m', 'earlyNoExcl'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderEarly); e.addEventListener('change', renderEarly); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        if (target.id === 'reWage') renderEarly(); else renderBenefit();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () {
        var p = MAIN_PRESETS[b.getAttribute('data-preset')];
        if (p) setMainValues(p);
      });
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { setMainValues(MAIN_PRESETS['p-floor']); });
    var rb2 = el('resetEarlyBtn');
    if (rb2) rb2.addEventListener('click', function () {
      el('usedDays').value = 60;
      el('earlyType').value = 'employ';
      el('reWage').value = '2,500,000';
      el('applyPeriod').value = 'p2026-11';
      el('early14').checked = true;
      el('early12m').checked = true;
      el('earlyNoExcl').checked = true;
      renderEarly();
    });
  }

  function init() {
    if (!el('pay3m')) return;
    bindMoneyInputs();
    bindControls();
    setMainValues(MAIN_PRESETS['p-floor']);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__unemploymentCalc = {
    computeBenefit: computeBenefit,
    judgeEligibility: judgeEligibility,
    computeEarly: computeEarly,
    getBenefitDays: getBenefitDays,
    computeDaysFromRetire: computeDaysFromRetire,
    floorWon: floorWon,
    won: won,
    comma: comma,
    PRESETS: MAIN_PRESETS,
    CONST: {
      MIN_WAGE_2026: MIN_WAGE_2026, MIN_WAGE_2025: MIN_WAGE_2025,
      CAP_BASE_2026: CAP_BASE_2026, CAP_DAY_2026: CAP_DAY_2026,
      CAP_BASE_2025: CAP_BASE_2025, CAP_DAY_2025: CAP_DAY_2025,
      PAY_RATE: PAY_RATE, MIN_RATE: MIN_RATE, WAITING_DAYS: WAITING_DAYS,
      BENEFIT_PERIOD_MONTHS: BENEFIT_PERIOD_MONTHS, INSURED_DAYS_REQ: INSURED_DAYS_REQ,
      BASE_PERIOD_MONTHS: BASE_PERIOD_MONTHS,
      EARLY_DAYS_AFTER_REPORT: EARLY_DAYS_AFTER_REPORT, EARLY_MONTHS_REQUIRED: EARLY_MONTHS_REQUIRED,
      EARLY_AGE65_MONTHS: EARLY_AGE65_MONTHS,
      EARLY_WAGE_LIMIT_2026_11: EARLY_WAGE_LIMIT_2026_11, EARLY_WAGE_LIMIT_2024: EARLY_WAGE_LIMIT_2024
    }
  };
})();
