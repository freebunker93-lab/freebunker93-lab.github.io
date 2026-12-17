/* 2026~2027 동절기 에너지바우처·난방비 지원 대상 진단 — 계산 코어
   기준: 한국에너지공단 에너지바우처 포털(energyv.or.kr) / 복지로 / 국민행복카드 / 한국광해광업공단
   확인일 2026-12-18. 모든 판정은 참고용이며 실제 선정은 시·군·구가 행복이음으로 확인합니다. */
(function () {
  'use strict';

  var AMOUNT = { 1: 295200, 2: 407500, 3: 532700, 4: 701300 };
  var SUMMER = { 1: 40700, 2: 58800, 3: 75800, 4: 102000 };
  var COAL_COUPON = 576000;

  var APPLY_START = new Date(2026, 5, 15);   // 2026-06-15 신규 신청 시작
  var APPLY_END = new Date(2026, 11, 31);    // 2026-12-31 신규 신청 마감
  var WINTER_START = new Date(2026, 9, 1);   // 2026-10-01 동절기(가상카드) 시작
  var REAL_START = new Date(2026, 9, 3);     // 2026-10-03 동절기(실물카드) 시작
  var USE_END = new Date(2027, 4, 31);       // 2027-05-31 동절기 사용 종료

  var SOURCES = {
    gas:      { label: '도시가스', virtual: true,  real: true,  bill: '월 도시가스 요금' },
    district: { label: '지역난방', virtual: true,  real: false, bill: '월 지역난방 요금' },
    elec:     { label: '전기',     virtual: true,  real: true,  bill: '월 전기요금' },
    oil:      { label: '등유',     virtual: false, real: true,  bill: '월 등유 구입비' },
    lpg:      { label: 'LPG',      virtual: false, real: true,  bill: '월 LPG 구입비' },
    coal:     { label: '연탄',     virtual: false, real: true,  bill: '월 연탄 구입비' }
  };

  var ALREADY_LABEL = {
    none: '없음',
    emergency: '긴급복지 동절기 연료비(2026.10~2027.3)',
    coal_coupon: '2026년 연탄쿠폰(광해광업공단)',
    coal_switch: '2026년 연탄전환 에너지바우처'
  };

  function won(v) {
    return String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function dayDiff(from, to) {
    var a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    var b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round((b - a) / 86400000);
  }

  function monthsLeft(now) {
    var days = dayDiff(now, USE_END);
    if (days <= 0) return 0;
    return Math.round((days / 30.44) * 10) / 10;
  }

  function membersOf(n) {
    var m = Math.floor(Number(n) || 1);
    if (m < 1) m = 1;
    if (m > 4) m = 4;
    return m;
  }

  function sourceInfo(key) {
    return SOURCES[key] || SOURCES.gas;
  }

  /* 진단: 소득기준 + 세대원특성 + 세대원수 + 중복 + 보장시설 */
  function evaluate(input) {
    var s = input || {};
    var members = membersOf(s.members);
    var income = s.income || 'none';
    var traits = Array.isArray(s.traits) ? s.traits : [];
    var already = s.already || 'none';
    var facility = !!s.facility;
    var source = sourceInfo(s.source);
    var hasIncome = income !== 'none';
    var hasTrait = traits.length > 0;
    var duplicated = already !== 'none';

    var status, reasons = [], warnings = [], amount = 0, summerAmount = SUMMER[members];

    if (facility) {
      status = 'facility';
      reasons.push('세대원 모두가 「국민기초생활 보장법」 제32조 보장시설에서 급여를 받는 경우는 지원 대상에서 빠집니다.');
    } else if (duplicated) {
      status = 'duplicate';
      reasons.push(ALREADY_LABEL[already] + '을 받은 세대는 동절기 에너지바우처와 중복 지원이 되지 않습니다.');
      warnings.push('이미 받은 지원을 유지하려면 그대로 두고, 에너지바우처로 바꾸려면 읍·면·동 행정복지센터에서 먼저 상담하세요. 2026년 6월 27일부터 다른 동절기 이용권으로의 변경은 마감됐습니다.');
    } else if (!hasIncome) {
      status = 'no-income';
      reasons.push('에너지바우처 소득기준은 생계·의료·주거·교육급여 수급자입니다. 수급자가 아니면(차상위·일반 가구) 이 사업의 대상이 아닙니다.');
      warnings.push('차상위계층·65세 이상·장애인·한부모가구이면서 가정난방용 연탄보일러를 쓴다면 연탄쿠폰(가구당 576,000원) 대상일 수 있습니다. 다만 2026년 연탄쿠폰 접수는 8월에 마감되어, 다음 연도 공고를 확인해야 합니다.');
    } else if (!hasTrait) {
      status = 'no-trait';
      reasons.push('소득기준은 맞지만, 세대원 특성 기준(노인·영유아·장애인·임산부·중증질환자·한부모·소년소녀가정·다자녀)에 해당하는 사람이 없습니다.');
      warnings.push('두 기준을 모두 충족해야 지원됩니다. 세대원 특성은 주민등록표 등본상 세대원으로 판단하므로, 따로 사는 가족은 같은 등본에 있어야 인정됩니다.');
    } else {
      status = 'eligible';
      amount = AMOUNT[members];
      reasons.push('소득기준(급여 수급)과 세대원 특성 기준을 모두 충족합니다.');
    }

    if (status === 'eligible' && !source.virtual && !source.real) {
      warnings.push('선택한 난방 에너지원은 두 방식 모두 지원되지 않습니다.');
    }
    if (status === 'eligible' && source.real === false) {
      warnings.push('지역난방은 요금차감(가상카드)으로만 지원됩니다. 국민행복카드(실물카드)로는 지역난방 요금을 결제할 수 없습니다.');
    }
    if (status === 'eligible' && source.virtual === false) {
      warnings.push(source.label + '은 요금 고지서가 없어 국민행복카드(실물카드)로 직접 결제해야 합니다.');
    }

    var coalNote = null;
    if (s.source === 'coal') {
      if (status === 'eligible') {
        coalNote = '가정난방용 연탄을 쓰는 세대는 연탄쿠폰(가구당 576,000원)과 동절기 에너지바우처 중 하나만 받을 수 있습니다. 2026년 연탄쿠폰 접수는 8월에 마감됐으므로 지금 신청할 수 있는 것은 에너지바우처(국민행복카드)입니다.';
      } else if (status === 'no-income') {
        coalNote = '가정난방용 연탄보일러를 쓰는 차상위계층·65세 이상·장애인·한부모·소년소녀가정은 연탄쿠폰 대상일 수 있습니다. 2026년 접수(7월 13일~8월 초)는 이미 끝났으니 다음 연도 공고를 읍·면·동에서 확인하세요. 연탄난로만 쓰는 가구는 제외됩니다.';
      }
    }

    return {
      status: status,
      amount: amount,
      summerAmount: summerAmount,
      members: members,
      source: s.source || 'gas',
      sourceLabel: source.label,
      virtual: source.virtual,
      real: source.real,
      reasons: reasons,
      warnings: warnings,
      coalNote: coalNote,
      already: already,
      alreadyLabel: ALREADY_LABEL[already] || ALREADY_LABEL.none,
      hasIncome: hasIncome,
      hasTrait: hasTrait,
      traitCount: traits.length,
      facility: facility
    };
  }

  /* 신청 마감·사용 종료 안내 */
  function deadlineInfo(now) {
    var today = now || new Date();
    var dApply = dayDiff(today, APPLY_END);
    var dUse = dayDiff(today, USE_END);
    var state;
    if (dApply < 0) state = 'closed';
    else if (dApply === 0) state = 'today';
    else state = 'open';
    return {
      applyEnd: '2026-12-31',
      useEnd: '2027-05-31',
      daysToApply: dApply,
      daysToUseEnd: dUse,
      state: state,
      monthsLeft: monthsLeft(today)
    };
  }

  /* 바우처로 난방비를 얼마나 덜 수 있는지 */
  function usagePlan(input) {
    var s = input || {};
    var amount = Math.max(0, Number(s.amount) || 0);
    var used = Math.max(0, Number(s.used) || 0);
    var bill = Math.max(0, Number(s.bill) || 0);
    var left = Math.max(0, amount - used);
    var months = Number(s.months);
    if (!(months > 0)) months = monthsLeft(new Date());
    var monthsCovered = bill > 0 ? left / bill : 0;
    var total = bill * months;
    var coverage = total > 0 ? Math.min(100, (left / total) * 100) : 0;
    var monthlyRelief = months > 0 ? left / months : 0;
    return {
      amount: amount,
      used: used,
      left: left,
      bill: bill,
      months: months,
      monthsCovered: Math.round(monthsCovered * 10) / 10,
      coverage: Math.round(coverage * 10) / 10,
      monthlyRelief: Math.round(monthlyRelief)
    };
  }

  window.EVC = {
    AMOUNT: AMOUNT,
    SUMMER: SUMMER,
    COAL_COUPON: COAL_COUPON,
    SOURCES: SOURCES,
    ALREADY_LABEL: ALREADY_LABEL,
    won: won,
    dayDiff: dayDiff,
    monthsLeft: monthsLeft,
    membersOf: membersOf,
    sourceInfo: sourceInfo,
    evaluate: evaluate,
    deadlineInfo: deadlineInfo,
    usagePlan: usagePlan,
    dates: {
      applyStart: APPLY_START,
      applyEnd: APPLY_END,
      winterStart: WINTER_START,
      realStart: REAL_START,
      useEnd: USE_END
    }
  };
})();
