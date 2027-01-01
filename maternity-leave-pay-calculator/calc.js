/*!
 * 2026~2027 출산전후휴가·배우자 출산휴가·유산·사산휴가 급여 계산기 (웹도구 54호)
 * 순수 JS 엔진(MLP) + UI. 외부 요청·라이브러리 0. 서버 호출 없음. 100% 브라우저 로컬 계산.
 *
 * 기준일 2027-01-01 (KST). 2026·2027 모두 확정 고시로 계산합니다.
 *  - 2027 상한: 고용노동부고시 제2026-118호(2026-12-30, 시행 2027-01-01, 유효 2027-12-31)
 *      90일 6,750,000 / 미숙아 100일 7,500,000 / 다태아 120일 9,000,000 /
 *      배우자 20일 1,722,400 / 배우자 유산·사산 최초 3일 258,360(1일 86,120) / 난임 최초 4일 344,480
 *  - 2026 상한: 고용노동부고시 제2026-78호(2026-11-25, 시행 2026-11-27~12-31)
 *      90일 6,600,000 / 미숙아 100일 7,333,330 / 다태아 120일 8,800,000 /
 *      배우자 20일 1,684,210 / 배우자 유산·사산 3일 252,630(1일 84,210) / 난임 최초 4일 336,840
 *  - 최저임금(하한, 고용보험법 시행령 제101조 제2호): 2027 시간급 10,700원·월 2,236,300원(209h, 고시 제2026-60호) /
 *      2026 시간급 10,320원·월 2,156,880원(209h, 고시 제2025-47호)
 *  - 근로기준법 제74조: 출산전후휴가 90일(미숙아 100일, 다태아 120일), 최초 60일(다태아 75일) 유급
 *  - 근로기준법 시행령 제43조: 유산·사산휴가 15주 이내 10일·16~21주 30일·22~27주 60일·28주 이상 90일(2025-02-23 개정)
 *  - 근로기준법 시행규칙 제12조의2: 미숙아 = 임신 37주 미만 또는 출생 시 2,500g 미만 + 생후 24시간 내 NICU 입원
 *  - 남녀고용평등법 제18조의2: 배우자 출산전후휴가 20일 유급·출산예정일 50일 전~출산일부터 120일·3회 분할
 *      제18조의3: 난임치료휴가 연 6일·최초 4일 유급(2026-11-27 시행)
 *      제18조의4: 배우자 유산·사산휴가 5일 범위·최초 3일 유급·유산·사산일부터 20일 이내 청구(2026-09-18 시행)
 *  - 고용보험법 제75조·제76조: 180일 이상, 휴가 시작 후 1개월 ~ 종료 후 12개월 이내 신청.
 *      우선지원대상기업 = 출산전후/유산·사산 전 기간, 배우자 출산전후·난임 최초 4일·배우자 유산·사산 최초 3일.
 *      비우선(대규모) = 출산전후/유산·사산 중 60일(다태아 75일) 초과 일수(30일 한도, 미숙아 40일, 다태아 45일).
 *
 * 참고용 모의 계산이며 실제 지급 여부·금액은 고용24(work24.go.kr) 신청 및 관할 고용센터(1350) 심사로 확정됩니다.
 */
(function (root) {
  'use strict';

  var BASE_DATE = '2027-01-01';
  var DATA_ASOF = '2027-01-01';

  var DATA = {
    y2026: {
      label: '2026년 기준', short: '2026',
      notice: '고용노동부고시 제2026-78호 (2026-11-25, 시행 2026-11-27~2026-12-31)',
      minHour: 10320, minMonth: 2156880,
      cap90: 6600000, cap100: 7333330, cap120: 8800000,
      capSpouse: 1684210, capLoss: 252630, capInf: 336840,
      capMonth: 2200000, dayCap246: 84210
    },
    y2027: {
      label: '2027년 기준', short: '2027',
      notice: '고용노동부고시 제2026-118호 (2026-12-30, 시행 2027-01-01, 유효 2027-12-31)',
      minHour: 10700, minMonth: 2236300,
      cap90: 6750000, cap100: 7500000, cap120: 9000000,
      capSpouse: 1722400, capLoss: 258360, capInf: 344480,
      capMonth: 2250000, dayCap246: 86120
    }
  };

  var TYPES = {
    single: { name: '단태아 출산전후휴가', short: '단태아 90일' },
    preterm: { name: '미숙아 출산전후휴가', short: '미숙아 100일' },
    multiple: { name: '다태아 출산전후휴가', short: '다태아 120일' },
    spouse: { name: '배우자 출산전후휴가', short: '배우자 20일' },
    miscarriage: { name: '유산·사산휴가', short: '유산·사산' },
    spouseLoss: { name: '배우자 유산·사산휴가', short: '배우자 유산·사산' },
    infertility: { name: '난임치료휴가', short: '난임치료' }
  };

  var PREGWEEKS = {
    w15: { days: 10, name: '임신 15주 이내' },
    w21: { days: 30, name: '임신 16~21주' },
    w27: { days: 60, name: '임신 22~27주' },
    w28: { days: 90, name: '임신 28주 이상' }
  };

  var COMPANY = {
    priority: { name: '우선지원대상기업' },
    large: { name: '우선지원대상기업이 아닌 기업(대규모기업 등)' }
  };

  var TYPE_NOTES = {
    single: '단태아 출산전후휴가 90일 · 출산 후 45일 이상 배정 · 최초 60일 유급(근로기준법 제74조) · 2027년 고용보험 상한 90일 675만 원',
    preterm: '미숙아 출산전후휴가 100일 · 최초 60일 유급 · 2027년 고용보험 상한 100일 750만 원 (임신 37주 미만 또는 출생 시 2,500g 미만 + 생후 24시간 내 NICU 입원)',
    multiple: '다태아 출산전후휴가 120일 · 출산 후 60일 이상 배정 · 최초 75일 유급 · 2027년 고용보험 상한 120일 900만 원',
    spouse: '배우자 출산전후휴가 20일 유급(2025-02-23~) · 출산예정일 50일 전 ~ 출산일부터 120일 · 3회 분할 · 고용보험 급여는 우선지원대상기업만(2027년 20일 상한 1,722,400원)',
    miscarriage: '유산·사산휴가 10·30·60·90일(임신 주수별) · 최초 60일 유급 · 고용보험 상한 2027년 90일 675만 원을 일수로 일할',
    spouseLoss: '배우자 유산·사산휴가 5일 범위 · 최초 3일 유급 · 유산·사산일부터 20일 이내 청구 · 고용보험은 우선지원대상기업만 최초 3일(2027년 258,360원)',
    infertility: '난임치료휴가 연 6일 이내 · 최초 4일 유급(2026-11-27~) · 고용보험은 우선지원대상기업만 최초 4일(2027년 344,480원)'
  };

  var BASE_STATE = {
    basis: 'y2027', leaveType: 'single', company: 'priority', wage: 3000000,
    pregWeeks: 'w21', spouseDays: 20, lossDays: 5, infDays: 6
  };

  var PRESETS = {
    p1: { basis: 'y2027', leaveType: 'single', company: 'priority', wage: 3000000 },
    p2: { basis: 'y2027', leaveType: 'single', company: 'priority', wage: 2000000 },
    p3: { basis: 'y2027', leaveType: 'multiple', company: 'priority', wage: 4000000 },
    p4: { basis: 'y2027', leaveType: 'preterm', company: 'large', wage: 3500000 },
    p5: { basis: 'y2027', leaveType: 'spouse', company: 'priority', wage: 3000000, spouseDays: 20 },
    p6: { basis: 'y2027', leaveType: 'spouse', company: 'large', wage: 3000000, spouseDays: 20 },
    p7: { basis: 'y2027', leaveType: 'miscarriage', company: 'priority', wage: 3000000, pregWeeks: 'w21' },
    p8: { basis: 'y2027', leaveType: 'infertility', company: 'priority', wage: 3000000, infDays: 6 }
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
  function fl(x) { return Math.floor(x + 1e-9); }

  /* ---------- 엔진 ---------- */
  function compute(s) {
    s = s || {};
    var basis = DATA[s.basis] ? s.basis : 'y2027';
    var D = DATA[basis];
    var lt = TYPES.hasOwnProperty(s.leaveType) ? s.leaveType : 'single';
    var company = s.company === 'large' ? 'large' : 'priority';
    var priority = company === 'priority';
    var wage = Math.round(num(s.wage, 0));

    var preg = PREGWEEKS.hasOwnProperty(s.pregWeeks) ? s.pregWeeks : 'w21';
    var spouseDays = iint(s.spouseDays, 1, 20, 20);
    var lossDays = iint(s.lossDays, 1, 5, 5);
    var infDays = iint(s.infDays, 1, 6, 6);

    var T, E, totalRef, capTotal, insDays, typeLabel;
    if (lt === 'single') {
      T = 90; E = 60; totalRef = 90; capTotal = D.cap90; insDays = priority ? T : T - E; typeLabel = TYPES[lt].name;
    } else if (lt === 'preterm') {
      T = 100; E = 60; totalRef = 100; capTotal = D.cap100; insDays = priority ? T : T - E; typeLabel = TYPES[lt].name;
    } else if (lt === 'multiple') {
      T = 120; E = 75; totalRef = 120; capTotal = D.cap120; insDays = priority ? T : T - E; typeLabel = TYPES[lt].name;
    } else if (lt === 'miscarriage') {
      T = PREGWEEKS[preg].days; E = Math.min(T, 60); totalRef = 90; capTotal = D.cap90;
      insDays = priority ? T : Math.max(0, T - 60); typeLabel = TYPES[lt].name + ' (' + PREGWEEKS[preg].name + ')';
    } else if (lt === 'spouse') {
      T = spouseDays; E = T; totalRef = 20; capTotal = D.capSpouse; insDays = priority ? T : 0;
      typeLabel = TYPES[lt].name + ' (' + T + '일)';
    } else if (lt === 'spouseLoss') {
      T = lossDays; E = Math.min(T, 3); totalRef = 3; capTotal = D.capLoss; insDays = priority ? E : 0;
      typeLabel = TYPES[lt].name + ' (' + T + '일)';
    } else {
      T = infDays; E = Math.min(T, 4); totalRef = 4; capTotal = D.capInf; insDays = priority ? E : 0;
      typeLabel = TYPES[lt].name + ' (' + T + '일)';
    }

    var floorMonth = D.minMonth;
    var capMonthEquiv = capTotal * 30 / totalRef;
    var wEff = wage > 0 ? Math.max(wage, floorMonth) : 0;
    var floorApplied = wage > 0 && wage < floorMonth;
    var capApplied = wage > 0 && wEff > capMonthEquiv + 1e-9;

    var benefit = 0, capForIns = 0;
    if (wage <= 0 || insDays <= 0) {
      capForIns = wage <= 0 ? 0 : fl(capTotal * insDays / totalRef);
      benefit = 0;
    } else {
      capForIns = fl(capTotal * insDays / totalRef);
      benefit = fl(Math.min(wEff * insDays / 30, capTotal * insDays / totalRef));
    }

    var employer = 0;
    if (wage <= 0) employer = 0;
    else if (priority) {
      var liab = wage * E / 30;
      var attr = insDays > 0 ? benefit * Math.min(E, insDays) / insDays : 0;
      employer = Math.max(0, fl(liab - attr));
    } else {
      employer = fl(wage * E / 30);
    }

    var totalReceived = employer + benefit;
    var normalWage = wage > 0 ? fl(wage * T / 30) : 0;
    var shortfall = Math.max(0, normalWage - totalReceived);
    var replacement = normalWage > 0 ? totalReceived / normalWage : 0;

    var covered = priority ? Math.max(E, insDays) : (E + insDays);
    var unpaidDays = Math.max(0, T - covered);

    var segs = [];
    if (lt === 'single' || lt === 'preterm' || lt === 'multiple' || lt === 'miscarriage') {
      var aDays = E, bDays = T - E;
      var aIns = priority ? fl(benefit * aDays / T) : 0;
      var bIns = benefit - aIns;
      var aName, bName;
      if (lt === 'miscarriage') {
        aName = '최초 ' + aDays + '일 (근로기준법 유급기간)';
        bName = '이후 ' + bDays + '일 (고용보험 급여기간)';
      } else if (lt === 'multiple') {
        aName = '최초 ' + aDays + '일 (근로기준법 유급기간 · 다태아 75일)';
        bName = '이후 ' + bDays + '일 (고용보험 급여기간 · 최대 45일)';
      } else if (lt === 'preterm') {
        aName = '최초 ' + aDays + '일 (근로기준법 유급기간)';
        bName = '이후 ' + bDays + '일 (고용보험 급여기간 · 미숙아 최대 40일)';
      } else {
        aName = '최초 ' + aDays + '일 (근로기준법 유급기간)';
        bName = '이후 ' + bDays + '일 (고용보험 급여기간 · 최대 30일)';
      }
      segs.push({ key: 'A', name: aName, days: aDays, employer: employer, insurance: aIns, unpaid: 0 });
      if (bDays > 0) segs.push({ key: 'B', name: bName, days: bDays, employer: 0, insurance: bIns, unpaid: 0 });
    } else if (lt === 'spouse') {
      segs.push({ key: 'A', name: '배우자 출산전후휴가 ' + T + '일 (전액 유급)', days: T, employer: employer, insurance: benefit, unpaid: 0 });
    } else {
      var paid = E, unpaid = T - E;
      segs.push({ key: 'A', name: '최초 ' + paid + '일 (유급 · ' + (lt === 'spouseLoss' ? '배우자 유산·사산휴가' : '난임치료휴가') + ')', days: paid, employer: employer, insurance: benefit, unpaid: 0 });
      if (unpaid > 0) segs.push({ key: 'B', name: '무급 ' + unpaid + '일 (법정 유급기간 이후)', days: unpaid, employer: 0, insurance: 0, unpaid: unpaid });
    }

    var warnings = [];
    if (wage <= 0) warnings.push('월 통상임금을 입력하면 예상 급여가 계산됩니다.');
    if (floorApplied) warnings.push('입력한 월 통상임금(' + fmtNum(wage) + '원)이 ' + D.short + '년 최저임금 월 환산액(' + fmtNum(floorMonth) + '원)보다 낮아 하한액을 적용했습니다. 시간급 통상임금이 시간급 최저임금보다 낮으면 최저임금을 통상임금으로 보아 계산합니다(고용보험법 시행령 제101조 제2호).');
    if (capApplied) {
      warnings.push('월 통상임금이 이 유형의 상한(30일 기준 ' + fmtNum(Math.round(capMonthEquiv)) + '원)을 넘어 상한액이 적용됩니다. 법정 유급기간(최초 60일·다태아 75일)에는 사업주가 통상임금과 고용보험 급여의 차액을 지급하지만, 그 이후 고용보험 지급기간에는 상한을 넘는 차액을 사업주가 지급할 의무가 없습니다.');
      if (basis === 'y2027' && (lt === 'single' || lt === 'preterm' || lt === 'multiple')) {
        warnings.push('2027년 6월부터 근로장려금 또는 자녀장려금을 받는 가구는 무급기간(단태아 30일·미숙아 40일·다태아 45일)에 상한 없이 통상임금 100%를 추가 지원받을 예정입니다(2027년 예산 반영·시행 예정, 대상 확인 기준과 신청 방법은 미공고 — 고용24 공지 확인).');
      }
    }
    if (lt === 'preterm') warnings.push('미숙아 100일은 임신 37주 미만 또는 출생 시 체중 2,500그램 미만이면서 출생 후 24시간 이내 신생아중환자실(NICU)에 입원한 경우에만 해당합니다(근로기준법 시행규칙 제12조의2). 출산전후휴가 종료예정일 7일 전까지 미숙아 출산 사실을 증명할 수 있는 서류를 사업주에게 제출해야 합니다.');
    if (lt === 'multiple') warnings.push('다태아 출산전후휴가는 120일이며 최초 75일이 법정 유급기간입니다. 우선지원대상기업이 아닌 사업장은 고용보험이 휴가기간 중 75일을 초과한 일수(최대 45일)만 지급합니다.');
    if (lt === 'spouse') {
      warnings.push('배우자 출산전후휴가는 출산예정일 50일 전부터 사용할 수 있고, 배우자가 출산한 날부터 120일이 지나면 사용할 수 없습니다. 3회에 한정하여 나누어 사용할 수 있으며, 사용한 휴가기간은 유급입니다(남녀고용평등법 제18조의2).');
      if (!priority) warnings.push('배우자 출산전후휴가 급여(고용보험)는 우선지원대상기업 소속 근로자만 받을 수 있습니다. 우선지원대상기업이 아닌 사업장은 고용보험 급여 없이 사업주가 유급 20일분을 전액 부담합니다.');
    }
    if (lt === 'miscarriage') {
      warnings.push('유산·사산휴가는 임신기간에 따라 15주 이내 10일 · 16~21주 30일 · 22~27주 60일 · 28주 이상 90일입니다(근로기준법 시행령 제43조, 2025-02-23 개정). 신청 시 유산·사산 사실과 임신기간이 적힌 의료기관 진단서가 필요합니다.');
      if (preg === 'w15') warnings.push('임신 15주 이내 유산·사산은 2025년 2월 23일 개정으로 10일로 통합되었습니다(종전 11주 이내 5일·12~15주 10일).');
      if (!priority && T <= 60) warnings.push('유산·사산휴가가 60일 이하이면 우선지원대상기업이 아닌 사업장은 고용보험 지급기간이 없어 사업주가 통상임금 전액을 유급으로 지급합니다(상한 미적용).');
    }
    if (lt === 'spouseLoss') {
      warnings.push('배우자 유산·사산휴가는 5일 범위에서 최초 3일만 유급이며, 배우자가 유산·사산한 날부터 20일 이내에 청구해야 합니다(남녀고용평등법 제18조의4, 2026-09-18 시행). 인공 임신중절 수술에 따른 유산(모자보건법 제14조제1항에 해당하는 경우 제외)에는 적용되지 않습니다.');
      if (basis === 'y2026') warnings.push('배우자 유산·사산휴가는 2026년 9월 18일 시행된 신설 제도입니다. 시행일 이후 유산·사산한 경우부터 적용됩니다.');
    }
    if (lt === 'infertility') {
      warnings.push('난임치료휴가는 연간 6일 이내이며 최초 4일만 유급입니다. 고용보험 급여는 우선지원대상기업 근로자의 최초 4일분만 지급합니다(2026-11-27 시행 개정 남녀고용평등법 제18조의3·고용보험법 제76조).');
      if (basis === 'y2026') warnings.push('2026년 11월 27일 전에 사용한 난임치료휴가는 종전 법령·고시(제2026-67호)에 따라 최초 2일만 유급·지원되었습니다. 이 계산기의 2026년 기준은 2026-11-27 이후 사용분(최초 4일) 기준입니다.');
    }

    return {
      basis: basis, basisLabel: D.label, basisNotice: D.notice,
      leaveType: lt, leaveName: typeLabel,
      company: company, companyName: COMPANY[company].name, priority: priority,
      totalDays: T, paidDays: E, insDays: insDays, unpaidDays: unpaidDays, pregWeeks: preg,
      totalRef: totalRef, capTotal: capTotal, capForIns: capForIns, capMonthEquiv: capMonthEquiv, capMonth: D.capMonth,
      minHour: D.minHour, minMonth: floorMonth,
      wage: wage, wEff: wEff, floorApplied: floorApplied, capApplied: capApplied,
      employer: employer, insurance: benefit, totalReceived: totalReceived,
      normalWage: normalWage, shortfall: shortfall, replacement: replacement,
      segments: segs, warnings: warnings
    };
  }

  /* ---------- 포맷 ---------- */
  function fmtWon(n) { return Math.round(num(n)).toLocaleString('ko-KR') + '원'; }
  function fmtNum(n) { return Math.round(num(n)).toLocaleString('ko-KR'); }
  function fmtPct(x) { return (Math.round(x * 1000) / 10) + '%'; }
  function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function fmtMan(n) {
    var v = n / 10000;
    var s = (Math.round(v * 10) / 10);
    return s.toLocaleString('ko-KR') + '만';
  }

  /* ---------- CSV / 요약 ---------- */
  function csvRows(r, s, alt) {
    var head = ['기준연도', '휴가유형', '기업규모', '휴가일수', '법정 유급일수', '고용보험 지급일수', '무급일수',
      '월 통상임금', '적용 통상임금(하한 반영)', '최저임금 시간급', '월 하한액(최저임금×209h)', '상한액(지급기간 기준 환산)', '상한액(30일 기준)',
      '상한 적용', '하한 적용', '사업주 지급액', '고용보험 지급액', '총 수령액', '휴가기간 통상임금(100%)', '부족분', '통상임금 대비 보전율(%)',
      '우선지원대상기업 총액', '비우선기업 총액', '비우선기업 사업주', '비우선기업 고용보험'];
    var rp = r.priority ? r : alt, rl = r.priority ? alt : r;
    var row = [r.basisLabel, r.leaveName, r.companyName, String(r.totalDays), String(r.paidDays), String(r.insDays), String(r.unpaidDays),
      String(r.wage), String(r.wEff), String(r.minHour), String(r.minMonth), String(r.capForIns), String(Math.round(r.capMonthEquiv)),
      r.capApplied ? '예' : '아니오', r.floorApplied ? '예' : '아니오',
      String(r.employer), String(r.insurance), String(r.totalReceived), String(r.normalWage), String(r.shortfall),
      String(Math.round(r.replacement * 1000) / 10),
      String(rp.totalReceived), String(rl.totalReceived), String(rl.employer), String(rl.insurance)];
    return { head: head, row: row };
  }
  function buildCsv(r, s, alt) {
    var c = csvRows(r, s, alt);
    var q = function (x) { var t = String(x); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    return '\uFEFF' + c.head.map(q).join(',') + '\r\n' + c.row.map(q).join(',') + '\r\n';
  }
  function summaryText(r, s, alt) {
    var L = [];
    L.push('출산전후·배우자 출산휴가·유산·사산휴가 급여 모의계산 (기준일 ' + BASE_DATE + ' · ' + r.basisLabel + ')');
    L.push('· 상한 고시: ' + r.basisNotice);
    L.push('· 휴가 유형: ' + r.leaveName + ' · ' + r.totalDays + '일 (' + r.companyName + ')');
    L.push('· 월 통상임금: ' + fmtWon(r.wage) + (r.floorApplied ? ' → 하한 적용 ' + fmtWon(r.wEff) : '') + (r.capApplied ? ' · 상한 적용' : ''));
    L.push('· 법정 유급일수 ' + r.paidDays + '일 · 고용보험 지급일수 ' + r.insDays + '일 · 무급 ' + r.unpaidDays + '일');
    r.segments.forEach(function (g) {
      L.push('  - ' + g.name + ' (' + g.days + '일): 사업주 ' + fmtWon(g.employer) + ' + 고용보험 ' + fmtWon(g.insurance));
    });
    L.push('· 사업주 지급: ' + fmtWon(r.employer));
    L.push('· 고용보험 지급: ' + fmtWon(r.insurance) + ' (상한 ' + fmtWon(r.capForIns) + ')');
    L.push('· 총 수령액: ' + fmtWon(r.totalReceived) + ' / 휴가 기간 통상임금 100% ' + fmtWon(r.normalWage) + ' → 보전율 ' + fmtPct(r.replacement) + (r.shortfall > 0 ? ' · 부족 ' + fmtWon(r.shortfall) : ''));
    if (alt) {
      L.push('· 같은 조건 비교: 우선지원대상기업 ' + fmtWon(r.priority ? r.totalReceived : alt.totalReceived) + ' / 비우선기업 ' + fmtWon(r.priority ? alt.totalReceived : r.totalReceived));
    }
    L.push('※ 참고용 모의 계산이며 실제 지급 여부·금액은 고용24(work24.go.kr) 신청 및 관할 고용센터(1350) 심사로 확정됩니다.');
    return L.join('\n');
  }

  /* ---------- UI ---------- */
  var state = null;
  var lastResult = null, lastAlt = null;
  var $ = function (id) { return document.getElementById(id); };
  function ext(o) { var t = {}, k; for (k in BASE_STATE) t[k] = BASE_STATE[k]; for (k in o) if (o[k] !== undefined) t[k] = o[k]; return t; }
  function val(id) { var e = $(id); return e ? e.value : ''; }
  function parseWon(v) {
    var t = String(v == null ? '' : v).replace(/[^0-9.]/g, '');
    var f = parseFloat(t);
    return isFinite(f) ? f : 0;
  }

  function readInputs() {
    var s = state || ext({});
    s.basis = val('basis') || 'y2027';
    s.leaveType = val('leaveType') || 'single';
    s.company = val('company') || 'priority';
    s.wage = parseWon(val('wage'));
    s.pregWeeks = val('pregWeeks') || 'w21';
    s.spouseDays = iint(val('spouseDays'), 1, 20, 20);
    s.lossDays = iint(val('lossDays'), 1, 5, 5);
    s.infDays = iint(val('infDays'), 1, 6, 6);
    state = s;
    return s;
  }
  function writeInputs(s) {
    if ($('basis')) $('basis').value = s.basis;
    if ($('leaveType')) $('leaveType').value = s.leaveType;
    if ($('company')) $('company').value = s.company;
    if ($('wage')) $('wage').value = s.wage ? Number(s.wage).toLocaleString('ko-KR') : '';
    if ($('pregWeeks')) $('pregWeeks').value = s.pregWeeks;
    if ($('spouseDays')) $('spouseDays').value = String(s.spouseDays);
    if ($('lossDays')) $('lossDays').value = String(s.lossDays);
    if ($('infDays')) $('infDays').value = String(s.infDays);
    toggleType();
  }
  function toggleType() {
    var t = val('leaveType') || 'single';
    if ($('pregBox')) $('pregBox').hidden = t !== 'miscarriage';
    if ($('spouseDaysBox')) $('spouseDaysBox').hidden = t !== 'spouse';
    if ($('lossDaysBox')) $('lossDaysBox').hidden = t !== 'spouseLoss';
    if ($('infDaysBox')) $('infDaysBox').hidden = t !== 'infertility';
    if ($('typeNote')) $('typeNote').textContent = TYPE_NOTES[t] || '';
  }
  function withCompany(s, c) {
    var t = {}, k;
    for (k in s) t[k] = s[k];
    t.company = c;
    return t;
  }

  var COL_EMP = '#6d28d9', COL_INS = '#2563eb', COL_GAP = '#e5e7eb';

  /* ① 기간별 지급 주체 막대 (타임라인) */
  function renderChartPayer(r) {
    var el = $('chartPayer'); if (!el) return;
    var W = 640, x0 = 8, barW = W - 16, yTop = 30, h = 32;
    var T = r.totalDays || 1;
    var svg = '';
    svg += '<text x="' + x0 + '" y="18" font-size="12" font-weight="800" fill="#111827">' + esc(r.leaveName) + ' · ' + r.totalDays + '일 지급 구조</text>';
    svg += '<rect x="' + x0 + '" y="' + yTop + '" width="' + barW + '" height="' + h + '" rx="6" fill="#f1f5f9"/>';
    var cum = 0;
    r.segments.forEach(function (g, i) {
      var sw = barW * g.days / T;
      var sx = x0 + barW * cum / T;
      var normalSeg = r.wage > 0 ? r.wage * g.days / 30 : 0;
      svg += '<rect x="' + sx.toFixed(2) + '" y="' + yTop + '" width="' + Math.max(sw, 0.6).toFixed(2) + '" height="' + h + '" fill="' + COL_GAP + '"/>';
      if (normalSeg > 0) {
        var empW = sw * Math.min(1, g.employer / normalSeg);
        var insW = sw * Math.min(Math.max(0, 1 - empW / sw), g.insurance / normalSeg);
        if (empW > 0) svg += '<rect x="' + sx.toFixed(2) + '" y="' + yTop + '" width="' + Math.max(empW, 1).toFixed(2) + '" height="' + h + '" fill="' + COL_EMP + '"/>';
        if (insW > 0) svg += '<rect x="' + (sx + empW).toFixed(2) + '" y="' + yTop + '" width="' + Math.max(insW, 1).toFixed(2) + '" height="' + h + '" fill="' + COL_INS + '"/>';
        if (empW > 54) svg += '<text x="' + (sx + empW / 2).toFixed(1) + '" y="' + (yTop + 21) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">사업주</text>';
        if (insW > 66) svg += '<text x="' + (sx + empW + insW / 2).toFixed(1) + '" y="' + (yTop + 21) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">고용보험</text>';
      }
      if (i > 0) svg += '<line x1="' + sx.toFixed(2) + '" y1="' + yTop + '" x2="' + sx.toFixed(2) + '" y2="' + (yTop + h) + '" stroke="#fff" stroke-width="2"/>';
      // 구간 라벨(막대 아래)
      var shortName = g.key === 'A' ? (r.leaveType === 'spouse' ? '유급 ' + g.days + '일' : (g.days <= 60 ? '최초 ' + g.days + '일' : g.days + '일')) : (g.unpaid > 0 ? '무급 ' + g.days + '일' : '이후 ' + g.days + '일');
      var labX = sx + sw / 2;
      var anchor = 'middle';
      if (sw < 70) { anchor = (i === 0 ? 'start' : 'end'); labX = i === 0 ? sx : sx + sw; }
      svg += '<text x="' + labX.toFixed(1) + '" y="' + (yTop + h + 16) + '" text-anchor="' + anchor + '" font-size="11.5" font-weight="700" fill="#374151">' + esc(shortName) + '</text>';
      if (g.unpaid > 0) svg += '<text x="' + (sx + sw / 2).toFixed(1) + '" y="' + (yTop + 21) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="#6b7280">무급</text>';
      cum += g.days;
    });

    var legend = '<div class="lg-grid">';
    r.segments.forEach(function (g) {
      var normalSeg = r.wage > 0 ? r.wage * g.days / 30 : 0;
      var gap = Math.max(0, Math.round(normalSeg) - g.employer - g.insurance);
      legend += '<div class="lg-row2"><span class="lg-name">' + esc(g.name) + '</span><strong>사업주 ' + fmtWon(g.employer) + '</strong><strong>고용보험 ' + fmtWon(g.insurance) + '</strong><em>' + (gap > 0 ? '부족 ' + fmtWon(gap) : '100% 충족') + '</em></div>';
    });
    legend += '</div>';
    var keys = '<div class="lg-grid">' +
      '<div class="lg-row"><span class="dot" style="background:' + COL_EMP + '"></span><span class="lg-name">사업주 지급 (임금·차액)</span><strong>' + fmtWon(r.employer) + '</strong><em>' + (r.normalWage > 0 ? fmtPct(r.employer / r.normalWage) : '-') + '</em></div>' +
      '<div class="lg-row"><span class="dot" style="background:' + COL_INS + '"></span><span class="lg-name">고용보험 지급 (출산전후휴가 급여등)</span><strong>' + fmtWon(r.insurance) + '</strong><em>' + (r.normalWage > 0 ? fmtPct(r.insurance / r.normalWage) : '-') + '</em></div>' +
      '<div class="lg-row"><span class="dot" style="background:' + COL_GAP + ';border:1px solid #cbd5e1"></span><span class="lg-name">통상임금 대비 부족(미지급)</span><strong>' + fmtWon(r.shortfall) + '</strong><em>' + (r.normalWage > 0 ? fmtPct(r.shortfall / r.normalWage) : '-') + '</em></div>' +
      '</div>';
    el.innerHTML = '<h3>① 기간별 지급 주체 막대</h3><svg viewBox="0 0 ' + W + ' 86" role="img" aria-label="기간별 지급 주체 막대">' + svg + '</svg>' + keys + legend +
      '<p class="note-mini" style="margin:4px 0 0">막대 길이는 휴가 일수, 색 비율은 그 기간 통상임금(100%) 대비 사업주·고용보험 지급 비율입니다. 회색은 통상임금에 못 미치는 금액(상한 초과·무급)입니다.</p>';
  }

  /* ② 통상임금 대비 보전율 */
  function renderChartRate(r) {
    var el = $('chartRate'); if (!el) return;
    var W = 640, x0 = 8, barW = W - 16, y = 46, h = 28;
    if (r.wage <= 0 || r.normalWage <= 0) {
      el.innerHTML = '<h3>② 통상임금 대비 보전율</h3><p class="note-mini" style="margin:6px 0 0">월 통상임금을 입력하면 휴가 기간 통상임금과의 보전율을 보여 줍니다.</p>';
      return;
    }
    var normal = r.normalWage;
    var maxV = Math.max(normal, r.totalReceived) * 1.06;
    var px = function (v) { return barW * Math.min(v, maxV) / maxV; };
    var empW = px(r.employer), insW = px(r.insurance), markerX = x0 + px(normal);
    var gapW = Math.max(0, markerX - (x0 + empW + insW));
    var svg = '';
    svg += '<text x="' + x0 + '" y="18" font-size="13" font-weight="800" fill="#111827">통상임금 대비 보전율 ' + fmtPct(r.replacement) + '</text>';
    svg += '<text x="' + (W - x0) + '" y="18" text-anchor="end" font-size="11.5" fill="#374151">휴가 기간 통상임금(100%) ' + fmtWon(normal) + '</text>';
    svg += '<rect x="' + x0 + '" y="' + y + '" width="' + barW + '" height="' + h + '" rx="6" fill="#f1f5f9"/>';
    svg += '<rect x="' + x0 + '" y="' + y + '" width="' + Math.max(empW, r.employer > 0 ? 1 : 0).toFixed(2) + '" height="' + h + '" rx="4" fill="' + COL_EMP + '"/>';
    svg += '<rect x="' + (x0 + empW).toFixed(2) + '" y="' + y + '" width="' + Math.max(insW, r.insurance > 0 ? 1 : 0).toFixed(2) + '" height="' + h + '" fill="' + COL_INS + '"/>';
    if (gapW > 0.5) svg += '<rect x="' + (x0 + empW + insW).toFixed(2) + '" y="' + y + '" width="' + gapW.toFixed(2) + '" height="' + h + '" fill="' + COL_GAP + '"/>';
    svg += '<line x1="' + markerX.toFixed(1) + '" y1="' + (y - 8) + '" x2="' + markerX.toFixed(1) + '" y2="' + (y + h + 6) + '" stroke="#111827" stroke-width="1.5" stroke-dasharray="4 3"/>';
    svg += '<text x="' + markerX.toFixed(1) + '" y="' + (y + h + 20) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#111827">100%</text>';
    var over = r.totalReceived > normal;
    svg += '<text x="' + x0 + '" y="' + (y + h + 20) + '" font-size="12" font-weight="800" fill="' + (over ? '#047857' : (r.shortfall > 0 ? '#b45309' : '#047857')) + '">총 수령 ' + fmtWon(r.totalReceived) + (over ? ' (통상임금보다 ' + fmtWon(r.totalReceived - normal) + ' 많음)' : (r.shortfall > 0 ? ' · 부족 ' + fmtWon(r.shortfall) : ' · 100% 보전')) + '</text>';
    el.innerHTML = '<h3>② 통상임금 대비 보전율</h3><svg viewBox="0 0 ' + W + ' 100" role="img" aria-label="통상임금 대비 보전율">' + svg + '</svg>' +
      '<p class="note-mini" style="margin:4px 0 0">휴가 기간 동안 받았을 통상임금(월 통상임금 × ' + r.totalDays + '일 ÷ 30)을 100%로 두고, 사업주 지급액과 고용보험 급여의 합이 얼마인지 보여 줍니다. 세전·공제 전 기준입니다.</p>';
  }

  /* ③ 2026 → 2027 상한액 비교 (고정 데이터) */
  function renderChartCapYear(r) {
    var el = $('chartCapYear'); if (!el) return;
    var items = [
      { k: '단태아 90일', a: 6600000, b: 6750000, aT: '660만', bT: '675만' },
      { k: '미숙아 100일', a: 7333330, b: 7500000, aT: '733.3만', bT: '750만' },
      { k: '다태아 120일', a: 8800000, b: 9000000, aT: '880만', bT: '900만' }
    ];
    var W = 640, labelW = 96, barX = labelW + 4, barMax = 350, rowH = 46, y0 = 20;
    var mx = 9000000;
    var svg = '';
    items.forEach(function (it, i) {
      var yy = y0 + i * rowH;
      svg += '<text x="0" y="' + (yy + 22) + '" font-size="12" font-weight="700" fill="#374151">' + esc(it.k) + '</text>';
      var wa = barMax * it.a / mx, wb = barMax * it.b / mx;
      svg += '<rect x="' + barX + '" y="' + yy + '" width="' + wa.toFixed(1) + '" height="13" rx="4" fill="#cbd5e1"/>';
      svg += '<text x="' + (barX + wa + 6).toFixed(1) + '" y="' + (yy + 11) + '" font-size="10.5" fill="#64748b">2026 ' + it.aT + '</text>';
      svg += '<rect x="' + barX + '" y="' + (yy + 16) + '" width="' + wb.toFixed(1) + '" height="13" rx="4" fill="#2563eb"/>';
      svg += '<text x="' + (barX + wb + 6).toFixed(1) + '" y="' + (yy + 27) + '" font-size="10.5" font-weight="700" fill="#1d4ed8">2027 ' + it.bT + '</text>';
    });
    var H = y0 + items.length * rowH + 4;
    el.innerHTML = '<h3>③ 고용보험 상한액 2026 → 2027 비교 (90일·100일·120일 기준)</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="2026년과 2027년 출산전후휴가 급여 상한액 비교">' + svg + '</svg>' +
      '<div class="lg-grid">' +
      '<div class="lg-row2"><span class="lg-name">배우자 출산전후휴가 20일</span><strong>2026 ' + fmtWon(1684210) + '</strong><strong>2027 ' + fmtWon(1722400) + '</strong><em>+38,190원</em></div>' +
      '<div class="lg-row2"><span class="lg-name">난임치료휴가 최초 4일분</span><strong>2026 ' + fmtWon(336840) + '</strong><strong>2027 ' + fmtWon(344480) + '</strong><em>+7,640원</em></div>' +
      '<div class="lg-row2"><span class="lg-name">배우자 유산·사산휴가 최초 3일분</span><strong>2026 ' + fmtWon(252630) + '</strong><strong>2027 ' + fmtWon(258360) + '</strong><em>+5,730원</em></div>' +
      '</div><p class="note-mini" style="margin:4px 0 0">2026년: 고용노동부고시 제2026-78호(2026-11-27~12-31) · 2027년: 고용노동부고시 제2026-118호(2027-01-01~12-31). 지급기간이 표의 일수보다 짧으면 일수로 계산합니다.</p>';
  }

  function renderSeg(r) {
    var tb = $('segBody'); if (!tb) return;
    var html = '';
    r.segments.forEach(function (g) {
      var basisTxt, note;
      if (r.leaveType === 'spouse') {
        basisTxt = '유급 ' + g.days + '일 · 통상임금 100% (' + fmtWon(r.wage) + ' 기준)' + (r.capApplied ? ' · 고용보험 상한 ' + fmtWon(r.capForIns) + ' 적용' : '');
        note = r.priority ? '고용보험 급여 한도에서 사업주 지급 책임 면제 — 차액은 사업주 부담' : '우선지원대상기업이 아니어서 고용보험 급여 없음 — 사업주가 유급 전액 부담';
      } else if (g.unpaid > 0) {
        basisTxt = '통상임금 지급 없음 (법정 유급기간 이후)';
        note = '근로기준법 유급기간(최초 ' + r.paidDays + '일)을 넘은 일수 — 무급';
      } else if (g.key === 'A') {
        basisTxt = '법정 유급기간 · 통상임금 100% (' + fmtWon(r.wage) + ' 기준)' + (r.capApplied ? ' · 고용보험 상한 ' + fmtWon(r.capForIns) + ' 적용' : '') + (r.floorApplied ? ' · 하한액 적용' : '');
        if (r.leaveType === 'spouseLoss') note = r.priority ? '최초 3일 유급 — 고용보험 상한 ' + fmtWon(r.capTotal) + '(3일분), 차액은 사업주' : '우선지원대상기업이 아니어서 고용보험 급여 없음 — 사업주 유급';
        else if (r.leaveType === 'infertility') note = r.priority ? '최초 4일 유급 — 고용보험 상한 ' + fmtWon(r.capTotal) + '(4일분), 차액은 사업주' : '우선지원대상기업이 아니어서 고용보험 급여 없음 — 사업주 유급';
        else note = r.priority ? '사업주는 통상임금과 고용보험 급여의 차액을 지급' : '사업주가 통상임금 전액을 유급으로 지급(고용보험 급여 없음)';
      } else {
        basisTxt = '고용보험 급여 — 상한 ' + fmtWon(r.capForIns) + ' (' + fmtWon(r.capTotal) + ' × ' + r.insDays + '/' + r.totalRef + ')' + (r.floorApplied ? ' · 하한액 적용' : '');
        note = '법정 유급기간 이후 — 사업주 지급 의무 없음(고용보험 급여만)';
      }
      html += '<tr><th>' + esc(g.name) + '</th><td class="num">' + g.days + '일</td><td>' + esc(basisTxt) + '</td>' +
        '<td class="num">' + fmtWon(g.employer) + '</td><td class="num">' + fmtWon(g.insurance) + '</td><td>' + esc(note) + '</td></tr>';
    });
    html += '<tr class="sum-row"><th><strong>합계</strong></th><td class="num"><strong>' + r.totalDays + '일</strong></td>' +
      '<td>유급 ' + r.paidDays + '일 · 고용보험 지급 ' + r.insDays + '일 · 무급 ' + r.unpaidDays + '일 · 통상임금 100% ' + fmtWon(r.normalWage) + '</td>' +
      '<td class="num"><strong>' + fmtWon(r.employer) + '</strong></td><td class="num"><strong>' + fmtWon(r.insurance) + '</strong></td>' +
      '<td><strong>총 수령 ' + fmtWon(r.totalReceived) + ' · 보전율 ' + fmtPct(r.replacement) + '</strong></td></tr>';
    tb.innerHTML = html;
  }

  function renderCompare(r, rP, rL) {
    var tb = $('compBody'); if (!tb) return;
    var rows = [
      { key: 'priority', label: '우선지원대상기업', cur: r.company === 'priority' },
      { key: 'large', label: '우선지원대상기업이 아닌 기업(대규모기업 등)', cur: r.company === 'large' }
    ];
    var html = '';
    rows.forEach(function (row) {
      var x = row.key === 'priority' ? rP : rL;
      html += '<tr' + (row.cur ? ' class="cur-row"' : '') + '><th>' + esc(row.label) + (row.cur ? ' <span class="tag-cur">내 조건</span>' : '') + '</th>' +
        '<td class="num">' + fmtWon(x.totalReceived) + '</td><td class="num">' + fmtWon(x.employer) + '</td><td class="num">' + fmtWon(x.insurance) + '</td>' +
        '<td class="num">' + (x.normalWage > 0 ? fmtPct(x.replacement) : '-') + '</td><td>' + esc(x.leaveName) + ' · ' + x.totalDays + '일</td></tr>';
    });
    html += '<tr><th>참고: 휴가 기간 통상임금 100%</th><td class="num">' + fmtWon(r.normalWage) + '</td><td class="num">—</td><td class="num">—</td><td class="num">100%</td><td>월 통상임금 ' + fmtWon(r.wage) + ' × ' + r.totalDays + '일 ÷ 30</td></tr>';
    tb.innerHTML = html;
  }

  function render() {
    var s = state || readInputs();
    var r = compute(s);
    var alt = compute(withCompany(s, r.company === 'priority' ? 'large' : 'priority'));
    var rP = r.company === 'priority' ? r : alt;
    var rL = r.company === 'priority' ? alt : r;

    var bn = $('basisNote');
    if (bn) bn.innerHTML = '<strong>' + esc(r.basisLabel) + '</strong> · ' + esc(r.basisNotice);

    var big = $('resBig'), badge = $('resBadge'), sub = $('resSub');
    big.textContent = r.wage > 0 ? fmtWon(r.totalReceived) : '—';
    var tags = [];
    if (r.floorApplied) tags.push('하한액 적용');
    if (r.capApplied) tags.push('상한액 적용');
    if (r.unpaidDays > 0) tags.push('무급 ' + r.unpaidDays + '일 포함');
    if (r.wage > 0) badge.textContent = '통상임금 대비 보전율 ' + fmtPct(r.replacement) + (tags.length ? ' · ' + tags.join(' · ') : '');
    else badge.textContent = '월 통상임금을 입력하세요';
    sub.textContent = r.leaveName + ' · ' + r.totalDays + '일 · ' + r.companyName + ' — 사업주 ' + fmtWon(r.employer) + ' + 고용보험 ' + fmtWon(r.insurance) + ' · ' + r.basisLabel;

    if ($('resEmp')) $('resEmp').textContent = fmtWon(r.employer);
    if ($('resIns')) $('resIns').textContent = fmtWon(r.insurance);
    if ($('resRate')) $('resRate').textContent = r.wage > 0 ? fmtPct(r.replacement) : '—';
    if ($('resGap')) $('resGap').textContent = r.wage > 0 ? fmtWon(r.shortfall) : '—';
    if ($('statWage')) $('statWage').textContent = fmtWon(r.wEff) + (r.floorApplied ? ' (하한 적용)' : '');
    if ($('statCap')) $('statCap').textContent = fmtWon(Math.round(r.capMonthEquiv)) + ' /30일';
    if ($('statFloor')) $('statFloor').textContent = fmtWon(r.minMonth) + ' (시급 ' + fmtNum(r.minHour) + '원)';
    if ($('statNormal')) $('statNormal').textContent = fmtWon(r.normalWage);

    var wl = $('warnList');
    if (wl) {
      if ($('warnBox')) $('warnBox').hidden = r.warnings.length === 0;
      wl.innerHTML = r.warnings.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    }

    renderSeg(r);
    renderCompare(r, rP, rL);
    renderChartPayer(r);
    renderChartRate(r);
    renderChartCapYear(r);

    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', isPresetMatch(b.getAttribute('data-preset'), s));
    });
    document.querySelectorAll('.btn-wage').forEach(function (b) {
      b.classList.toggle('active', Number(b.getAttribute('data-wage')) === Number(s.wage));
    });
    lastResult = r; lastAlt = alt;
  }

  function isPresetMatch(key, s) {
    var p = PRESETS[key]; if (!p) return false;
    var full = ext(p);
    var keys = Object.keys(BASE_STATE);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var a = full[k], b = s[k];
      if (typeof a === 'number' || typeof b === 'number') { if (Number(a) !== Number(b)) return false; }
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
  function saveState() { try { localStorage.setItem('mlp_state_v1', JSON.stringify(state)); } catch (e) {} }
  function loadState() {
    try { var t = localStorage.getItem('mlp_state_v1'); if (t) { var o = JSON.parse(t); return ext(o); } } catch (e) {}
    return null;
  }
  function csvDownload() {
    if (!lastResult) return;
    var csv = buildCsv(lastResult, state, lastAlt);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'maternity-leave-pay-' + BASE_DATE.replace(/-/g, '') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function copySummary() {
    if (!lastResult) return;
    var txt = summaryText(lastResult, state, lastAlt);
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
      tool.addEventListener('input', function () { readInputs(); toggleType(); render(); saveState(); });
      tool.addEventListener('change', function () { readInputs(); toggleType(); render(); saveState(); });
    }
    var wageEl = $('wage');
    if (wageEl) wageEl.addEventListener('blur', function () {
      var n = parseWon(wageEl.value);
      wageEl.value = n ? Math.round(n).toLocaleString('ko-KR') : '';
      readInputs(); render(); saveState();
    });
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); saveState(); });
    });
    document.querySelectorAll('.btn-wage').forEach(function (b) {
      b.addEventListener('click', function () {
        $('wage').value = Number(b.getAttribute('data-wage')).toLocaleString('ko-KR');
        readInputs(); render(); saveState();
      });
    });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem('mlp_state_v1'); } catch (e) {} applyPreset('p1'); });
    if ($('csvBtn')) $('csvBtn').addEventListener('click', csvDownload);
    if ($('copyBtn')) $('copyBtn').addEventListener('click', copySummary);
    if ($('printBtn')) $('printBtn').addEventListener('click', function () { window.print(); });
    toggleType();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.MLP = {
    VERSION: '1.0.0', BASE_DATE: BASE_DATE, DATA_ASOF: DATA_ASOF, DATA: DATA, TYPES: TYPES, PREGWEEKS: PREGWEEKS,
    COMPANY: COMPANY, compute: compute, buildCsv: buildCsv, summaryText: summaryText,
    fmtWon: fmtWon, fmtNum: fmtNum, fmtPct: fmtPct, PRESETS: PRESETS, BASE_STATE: BASE_STATE
  };
})(typeof window !== 'undefined' ? window : this);
