/* 2026 연금저축·IRP 세액공제 계산 코어
   기준일 2026-12-16 (2026년 귀속).
   근거: 소득세법 [시행 2026.7.1., 법률 제21221호]
         제59조의3(연금계좌세액공제) ① 공제율 12%·15%, 연금저축 600만 원·합산 900만 원 한도,
           ①1호 과세이연 퇴직소득 제외, ①2호 계좌 간 이전액 제외,
           ③ ISA 만기 전환금액의 납입액 포함, ④ 전환금액의 10% 또는 300만 원 추가 인정
         제61조②③(세액공제가 산출세액을 초과할 때의 처리)
         제21조①21호·제129조(연금외수령 기타소득세 16.5%),
         시행령 제40조의2(연금계좌 납입한도 연 1,800만 원·연금수령 요건),
         시행령 제118조의3(한도 초과납입금의 다음 연도 전환 특례).
   브라우저 안에서만 계산하며 어떤 값도 전송하지 않는다. */
(function (global) {
  'use strict';

  var RULES = {
    pensionSavingsCap: 6000000,   // 제59조의3① 단서 앞 문장
    totalCap: 9000000,            // 제59조의3① 단서 뒤 문장 (연금저축 600만 이내 + 퇴직연금)
    isaExtraRate: 0.10,           // 제59조의3④
    isaExtraCap: 3000000,         // 제59조의3④
    payLimit: 18000000,           // 시행령 제40조의2②1호
    rateHigh: 0.15,               // 총급여 5,500만 원(종합소득금액 4,500만 원) 이하
    rateLow: 0.12,                // 초과
    salaryThreshold: 55000000,
    incomeThreshold: 45000000,
    localRate: 0.10,              // 개인지방소득세 = 소득세액의 10%
    deadline: '2026-12-31'        // 2026년 귀속 납입 마감
  };

  function numOr0(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
    if (s === '' || s === '-' || s === '.') return 0;
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function rateFor(incomeType, incomeAmount) {
    var isWork = incomeType !== 'other';
    var threshold = isWork ? RULES.salaryThreshold : RULES.incomeThreshold;
    var high = incomeAmount <= threshold && incomeAmount > 0;
    return {
      isWork: isWork,
      threshold: threshold,
      rate: high ? RULES.rateHigh : RULES.rateLow,
      high: high
    };
  }

  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }

  function daysUntil(fromISO, toISO) {
    var a = parseDate(fromISO), b = parseDate(toISO);
    if (!a || !b) return null;
    return Math.round((b - a) / 86400000);
  }

  /* o = {
       incomeType: 'work' | 'other',
       incomeAmount: 총급여액 또는 종합소득금액,
       pensionSavings: 연금저축계좌 본인 납입액(연간),
       retirement: 퇴직연금계좌(DC·IRP) 본인 추가납입액,
       isaTransfer: ISA 만기 후 연금계좌로 옮긴 금액,
       isaUsedLastYear: 직전 과세기간에 적용받은 ISA 추가 한도,
       taxBase: 종합소득산출세액(모르면 null),
       today: 기준일(YYYY-MM-DD)
     } */
  function compute(o) {
    o = o || {};
    var incomeType = o.incomeType === 'other' ? 'other' : 'work';
    var incomeAmount = Math.max(0, numOr0(o.incomeAmount));
    var P = Math.max(0, numOr0(o.pensionSavings));
    var R = Math.max(0, numOr0(o.retirement));
    var T = Math.max(0, numOr0(o.isaTransfer));
    var used = Math.max(0, numOr0(o.isaUsedLastYear));
    var taxBase = o.taxBase === null || o.taxBase === undefined || String(o.taxBase).replace(/[^0-9.]/g, '') === ''
      ? null
      : Math.max(0, numOr0(o.taxBase));

    var r = rateFor(incomeType, incomeAmount);

    // ① 연금저축분은 600만 원에서 먼저 자른다
    var pensionAccepted = Math.min(P, RULES.pensionSavingsCap);

    // ② ISA 전환 추가 인정분: 전환금액의 10%와 (300만 원 − 직전 연도 적용액) 중 작은 금액
    var isaRoom = Math.max(0, RULES.isaExtraCap - Math.min(used, RULES.isaExtraCap));
    var isaExtra = T > 0 ? Math.min(T * RULES.isaExtraRate, isaRoom) : 0;

    // ③ 합산 한도: 900만 원 + ISA 추가 인정분
    var cap = RULES.totalCap + isaExtra;
    var contributed = pensionAccepted + R + T;          // 공제 대상 납입액(연금저축 컷 적용)
    var accepted = Math.min(contributed, cap);

    // ④ 세액공제액 — 부동소수 오차를 피하려고 정수 백분율로 계산한다
    var pct = r.high ? 15 : 12;
    var creditCalc = Math.floor(accepted * pct / 100);
    var localCalc = Math.floor(creditCalc * 10 / 100);

    // ⑤ 산출세액 한도(제61조②③): 여러 세액공제 합계가 산출세액을 넘으면 연금계좌세액공제가 먼저 깎인다
    var credit = creditCalc;
    var local = localCalc;
    var limited = false;
    if (taxBase !== null && creditCalc > taxBase) {
      credit = taxBase;
      local = Math.floor(credit * 10 / 100);
      limited = true;
    }

    var totalPaid = P + R + T;
    var overflow = Math.max(0, totalPaid - accepted);
    var pensionOverflow = Math.max(0, P - RULES.pensionSavingsCap);
    var headroom = Math.max(0, cap - accepted);
    var additionalCredit = Math.floor(headroom * pct / 100);
    var additionalTotal = additionalCredit + Math.floor(additionalCredit * 10 / 100);

    // 남은 한도를 채우려면 어디에 넣어야 하는가
    var pensionRoom = Math.max(0, RULES.pensionSavingsCap - P);
    var fillPension = Math.min(headroom, pensionRoom);
    var fillRetirement = headroom - fillPension;

    var daysLeft = daysUntil(o.today || '2026-12-16', RULES.deadline);

    return {
      ok: incomeAmount > 0,
      incomeType: incomeType,
      incomeAmount: incomeAmount,
      threshold: r.threshold,
      rate: r.rate,
      ratePct: pct,
      ratePercent: Math.round(r.rate * 1000) / 10,
      highRate: r.high,
      pensionSavings: P,
      retirement: R,
      isaTransfer: T,
      isaUsedLastYear: used,
      pensionAccepted: pensionAccepted,
      isaExtra: isaExtra,
      isaRoom: isaRoom,
      cap: cap,
      contributed: contributed,
      accepted: accepted,
      creditCalc: creditCalc,
      credit: credit,
      local: local,
      totalBenefit: credit + local,
      totalPaid: totalPaid,
      effectiveRate: totalPaid > 0 ? (credit + local) / totalPaid : 0,
      overflow: overflow,
      pensionOverflow: pensionOverflow,
      headroom: headroom,
      additionalCredit: additionalCredit,
      additionalTotal: additionalTotal,
      fillPension: fillPension,
      fillRetirement: fillRetirement,
      taxBase: taxBase,
      creditLimited: limited,
      daysLeft: daysLeft,
      deadline: RULES.deadline,
      payLimit: RULES.payLimit,
      overPayLimit: totalPaid > RULES.payLimit
    };
  }

  // 화면용 안내 문구 목록(우선순위 순)
  function notes(res) {
    var out = [];
    if (!res.ok) {
      out.push({ type: 'warn', title: '소득금액을 입력해 주세요', text: '총급여액(근로소득만 있는 경우) 또는 종합소득금액을 입력하면 공제율 15%·12%를 판정해 계산합니다.' });
      return out;
    }
    if (res.pensionOverflow > 0) {
      out.push({
        type: 'warn',
        title: '연금저축 600만 원 초과분 ' + Math.round(res.pensionOverflow).toLocaleString('ko-KR') + '원은 올해 공제되지 않습니다',
        text: '연금저축계좌는 600만 원까지만 인정됩니다(소득세법 제59조의3① 단서). 한도를 넘겨 낸 금액은 금융회사에 신청하면 다음 연도 납입액으로 넘겨 그해 한도 안에서 공제받을 수 있습니다(같은 법 시행령 제118조의3). 300만 원을 더 채우려면 연금저축이 아니라 IRP·DC 계좌에 넣어야 합니다.'
      });
    }
    if (res.creditLimited) {
      out.push({
        type: 'warn',
        title: '산출세액이 ' + Math.round(res.taxBase).toLocaleString('ko-KR') + '원이라 공제가 그만큼만 반영됩니다',
        text: '세액공제는 이미 계산된 산출세액에서 빼는 방식이라, 다른 감면·세액공제를 포함한 합계가 산출세액을 넘으면 넘는 만큼은 사라집니다(소득세법 제61조②③). 낼 세금이 그보다 적다면 한도를 다 채워도 환급액이 늘지 않습니다.'
      });
    }
    if (res.headroom > 0) {
      var where = res.fillPension > 0
        ? '연금저축 ' + Math.round(res.fillPension).toLocaleString('ko-KR') + '원' + (res.fillRetirement > 0 ? ' + IRP·DC ' + Math.round(res.fillRetirement).toLocaleString('ko-KR') + '원' : '')
        : 'IRP·DC ' + Math.round(res.fillRetirement).toLocaleString('ko-KR') + '원';
      out.push({
        type: 'info',
        title: '남은 한도 ' + Math.round(res.headroom).toLocaleString('ko-KR') + '원',
        text: where + '을 12월 31일까지 더 넣으면 소득세·지방소득세를 합쳐 ' + Math.round(res.additionalTotal).toLocaleString('ko-KR') + '원 더 줄일 수 있습니다(공제율 ' + res.ratePercent + '% 기준, 산출세액이 남아 있을 때).'
      });
    } else {
      out.push({
        type: 'ok',
        title: '올해 공제 한도를 모두 채웠습니다',
        text: '더 넣어도 2026년 귀속 세액공제는 늘지 않습니다. 한도를 넘긴 돈도 계좌 안에서 과세가 미뤄지는 효과는 남습니다.'
      });
    }
    if (res.isaTransfer > 0) {
      out.push({
        type: 'info',
        title: 'ISA 전환금액 ' + Math.round(res.isaTransfer).toLocaleString('ko-KR') + '원 — 추가 인정 ' + Math.round(res.isaExtra).toLocaleString('ko-KR') + '원',
        text: 'ISA 만기일부터 60일 안에 연금계좌로 옮긴 금액만 전환금액으로 봅니다(소득세법 제59조의3③, 시행령 제40조의2). 추가 인정은 전환금액의 10%와 300만 원 중 작은 금액이고, 직전 과세기간에 이미 적용받은 금액이 있으면 300만 원에서 빼고 계산합니다(같은 조 ④).'
      });
    }
    if (res.overPayLimit) {
      out.push({
        type: 'info',
        title: '연금계좌 납입한도(연 1,800만 원)를 넘었습니다',
        text: '연금저축과 퇴직연금을 합쳐 연 1,800만 원까지만 납입할 수 있습니다(소득세법 시행령 제40조의2②1호). ISA 전환금액은 이 한도와 별도입니다.'
      });
    }
    if (!res.highRate) {
      out.push({
        type: 'info',
        title: '공제율 12% 구간입니다',
        text: '근로소득만 있으면 총급여 ' + Math.round(RULES.salaryThreshold).toLocaleString('ko-KR') + '원 초과, 다른 종합소득이 있으면 종합소득금액 ' + Math.round(RULES.incomeThreshold).toLocaleString('ko-KR') + '원 초과일 때 12%가 적용됩니다. 연말 상여·사업소득으로 총급여가 올라 구간이 바뀌면 공제액도 12% 기준으로 줄어듭니다.'
      });
    }
    return out;
  }

  global.PENSIONTAX = {
    RULES: RULES,
    compute: compute,
    notes: notes,
    rateFor: rateFor,
    daysUntil: daysUntil
  };
})(typeof window !== 'undefined' ? window : this);
