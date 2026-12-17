/* 2026년 귀속(2027년 신청) 근로장려금·자녀장려금 모의계산기
 * 근거: 조세특례제한법 제100조의3(신청자격)·제100조의5(근로장려금 산정)·제100조의7(결정·환급)
 *       제100조의28~제100조의31(자녀장려금), 같은 법 시행령 별표 11·별표 11의2(산정표)
 * 기준일: 2026-12-17
 */
(function () {
  'use strict';

  var D = window.EITC_DATA;
  var FLOOR_EXCLUDE = 15000;   /* 1만5천원 미만이면 없는 것으로 결정 (제100조의7③) */
  var FLOOR_INCREASE = 100000; /* 점증구간 10만원 보장 */
  var FLOOR_DECREASE = 30000;  /* 점감구간 3만원 보장 */
  var CHILD_FLOOR = 30000;     /* 자녀장려금 3만원 보장 (제100조의31②) */
  var PROP_LIMIT = 240000000;  /* 재산 2억4천만원 미만 */
  var PROP_HALF = 170000000;   /* 1억7천만원 이상이면 50% */
  var LATE_RATE = 0.95;        /* 기한 후 신청 95% */
  var CHILD_LIMIT = 70000000;  /* 자녀장려금 총소득 7,000만원 미만 */

  var RULES = {
    single:      { label: '단독가구',   limit: 22000000, max: 1650000, rise: 4000000, flat: 9000000,  col: 2 },
    singleEarner:{ label: '홑벌이가구', limit: 32000000, max: 2850000, rise: 7000000, flat: 14000000, col: 3 },
    dual:        { label: '맞벌이가구', limit: 44000000, max: 3300000, rise: 8000000, flat: 17000000, col: 4 }
  };

  /* 업종별 조정률 (국세청 근로·자녀장려금 안내, 사업소득 = 총수입금액 × 조정률) */
  var BIZ_RATES = [
    { v: 20, label: '도매업 (20%)' },
    { v: 25, label: '농·임업 및 어업, 소매업 (25%)' },
    { v: 30, label: '광업, 자동차 및 부품 판매업, 그 밖의 업종 (30%)' },
    { v: 40, label: '제조업, 음식점업(고급·유흥주점 제외), 부동산매매업 (40%)' },
    { v: 45, label: '전기·가스·증기·수도사업, 건설업 (45%)' },
    { v: 55, label: '숙박업, 운수업, 출판·영상·방송통신업 등 (55%)' },
    { v: 60, label: '상품중개업, 컴퓨터·정보서비스업, 금융·보험 관련 (60%)' },
    { v: 70, label: '금융업, 예술·스포츠·여가, 수리·기타 개인서비스업 (70%)' },
    { v: 75, label: '부동산·전문·과학·기술, 교육, 보건·사회복지 서비스업 (75%)' },
    { v: 90, label: '부동산 임대업, 인적용역(프리랜서), 개인 가사서비스 (90%)' }
  ];

  /* ---------- 산정표 조회 (표는 [이상, 미만, 단독, 홑벌이, 맞벌이]) ---------- */
  function lookup(table, x, col) {
    if (!isFinite(x) || x < table[0][0]) return 0;
    var lo = 0, hi = table.length - 1, idx = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (table[mid][0] <= x) { idx = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    if (idx < 0) return 0;
    var row = table[idx];
    if (x >= row[1]) return 0;          /* 표 범위 밖 = 대상 아님 */
    var v = row[col];
    return (v === null || v === undefined) ? 0 : v;
  }

  /* ---------- 계산 본체 ---------- */
  function compute(input) {
    var type = RULES[input.type] ? input.type : 'single';
    var rule = RULES[type];
    var wage = num(input.wage);
    var spouseWage = type === 'single' ? 0 : num(input.spouseWage);
    var bizIncome = num(input.bizIncome);
    var bizRate = num(input.bizRate);
    var religion = num(input.religion);
    var other = num(input.other);
    var children = Math.max(0, Math.min(5, Math.round(num(input.children))));
    var property = num(input.property);
    var late = !!input.late;

    /* 총급여액 등 = 근로소득(총급여) + 사업소득(수입금액×조정률) + 종교인소득 */
    var bizAdjusted = Math.floor(bizIncome * bizRate / 100);
    var geup = wage + spouseWage + bizAdjusted + religion;
    /* 총소득 = 총급여액 등 + 기타소득(필요경비 차감 후) + 이자·배당·연금소득 */
    var totalIncome = geup + other;

    var propertyOk = property < PROP_LIMIT;
    var incomeOk = totalIncome < rule.limit;

    /* 구간 판정 */
    var section;
    if (geup >= rule.limit) section = 'none';
    else if (geup < rule.rise) section = 'increase';
    else if (geup < rule.flat) section = 'flat';
    else section = 'decrease';

    /* 근로장려금 */
    var eitcBase = propertyOk ? lookup(D.eitc, geup, rule.col) : 0;
    if (!incomeOk) eitcBase = 0;
    var eitcProp = property >= PROP_HALF ? Math.round(eitcBase * 0.5) : eitcBase;
    var eitcLate = late ? Math.round(eitcProp * LATE_RATE) : eitcProp;
    var eitcFinal = eitcLate;
    var eitcFloor = '';
    if (eitcLate > 0 && eitcLate < FLOOR_EXCLUDE) {
      eitcFinal = 0; eitcFloor = '1만5천원 미만이라 지급 없음';
    } else if (section === 'increase' && eitcLate >= FLOOR_EXCLUDE && eitcLate < FLOOR_INCREASE) {
      eitcFinal = FLOOR_INCREASE; eitcFloor = '점증구간 최소 10만원 보장 적용';
    } else if (section === 'decrease' && eitcLate >= FLOOR_EXCLUDE && eitcLate < FLOOR_DECREASE) {
      eitcFinal = FLOOR_DECREASE; eitcFloor = '점감구간 최소 3만원 보장 적용';
    }

    /* 자녀장려금 (부양자녀 1명당 금액 × 자녀 수) */
    var childSection = '';
    var childPer = 0;
    var childEligible = children > 0 && type !== 'single' && propertyOk && totalIncome < CHILD_LIMIT;
    if (childEligible) {
      childPer = lookup(D.child, geup, type === 'dual' ? 3 : 2);
      if (type === 'dual' && geup < 6000000) childPer = 0; /* 맞벌이 300만원 미만 칸은 해당없음 */
      childSection = childPer >= 1000000 ? 'full' : 'decrease';
    }
    var childBase = childPer * children;
    var childProp = property >= PROP_HALF ? Math.round(childBase * 0.5) : childBase;
    var childLate = late ? Math.round(childProp * LATE_RATE) : childProp;
    var childFinal = childLate;
    if (childLate > 0 && childLate < CHILD_FLOOR) childFinal = CHILD_FLOOR;

    /* 소득 100만원 증가 시 근로장려금 변화 (참고 정보) */
    var eitcNow = lookup(D.eitc, geup, rule.col);
    var eitcNext = lookup(D.eitc, geup + 1000000, rule.col);
    var delta = (geup + 1000000 >= rule.limit) ? -eitcNow : (eitcNext - eitcNow);

    return {
      type: type, label: rule.label, rule: rule,
      wage: wage, spouseWage: spouseWage, bizIncome: bizIncome, bizRate: bizRate,
      bizAdjusted: bizAdjusted, religion: religion, other: other,
      geup: geup, totalIncome: totalIncome,
      children: children, property: property, late: late,
      propertyOk: propertyOk, incomeOk: incomeOk,
      childEligible: childEligible, childIncomeOk: totalIncome < CHILD_LIMIT,
      section: section, childSection: childSection,
      eitcBase: eitcBase, eitcProp: eitcProp, eitcLate: eitcLate, eitcFinal: eitcFinal, eitcFloor: eitcFloor,
      childPer: childPer, childBase: childBase, childProp: childProp, childLate: childLate, childFinal: childFinal,
      total: eitcFinal + childFinal,
      delta: delta,
      over: Math.max(0, totalIncome - rule.limit)
    };
  }

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function man(n) {
    var v = n / 10000;
    var s = (Math.round(v * 10) / 10).toString();
    return s.replace(/\.0$/, '') + '만원';
  }

  var SECTION_TEXT = {
    increase: '점증구간 — 소득이 늘수록 장려금도 늘어납니다',
    flat: '평탄구간 — 최대 금액을 그대로 받습니다',
    decrease: '점감구간 — 소득이 늘수록 장려금이 줄어듭니다',
    none: '총급여액 등이 소득 기준을 넘어 대상이 아닙니다'
  };

  /* ---------- 화면 ---------- */
  var el = {};
  function $(id) { return document.getElementById(id); }

  function readInputs() {
    return {
      type: el.type.value,
      wage: el.wage.value,
      spouseWage: el.spouseWage.value,
      bizIncome: el.bizIncome.value,
      bizRate: el.bizRate.value,
      religion: 0,
      other: el.other.value,
      children: el.children.value,
      property: el.property.value,
      late: el.late.value === 'late',
      excluded: Array.prototype.some.call(document.querySelectorAll('.ex-chk'), function (c) { return c.checked; })
    };
  }

  function render() {
    var inp = readInputs();
    var r = compute(inp);

    /* 가구 유형에 따라 배우자 소득 칸 표시 */
    var spouseWrap = $('spouseWrap');
    if (inp.type === 'single') { spouseWrap.hidden = true; }
    else { spouseWrap.hidden = false; }

    /* 결과 히어로 */
    $('big').textContent = won(r.total);
    $('bigCap').textContent = r.late ? '2026년 귀속 근로장려금 + 자녀장려금 (기한 후 신청 95%)' : '2026년 귀속 근로장려금 + 자녀장려금 (정기 신청)';
    $('bigSub').textContent = '근로장려금 ' + won(r.eitcFinal) + ' + 자녀장려금 ' + won(r.childFinal) + ' · ' + r.label;
    $('miniEitc').textContent = won(r.eitcFinal);
    $('miniChild').textContent = won(r.childFinal);
    $('miniGeup').textContent = won(r.geup);

    /* 진단 */
    var v = [];
    v.push('<span class="' + (r.incomeOk ? 'ok' : 'no') + '">소득요건 ' + (r.incomeOk ? '충족' : '초과 ' + won(r.over)) + ' · 기준 ' + man(r.rule.limit) + ' 미만</span>');
    v.push('<span class="' + (r.propertyOk ? 'ok' : 'no') + '">재산요건 ' + (r.propertyOk ? '충족' : '초과') + ' · 기준 2억4천만원 미만</span>');
    v.push('<span class="' + (r.property >= PROP_HALF && r.propertyOk ? 'maybe' : 'ok') + '">' + (r.property >= PROP_HALF && r.propertyOk ? '재산 1억7천만원 이상 — 산정액 50%' : '재산 감액 없음') + '</span>');
    if (r.children > 0 && r.type !== 'single') {
      v.push('<span class="' + (r.childIncomeOk ? 'ok' : 'no') + '">자녀장려금 소득요건 ' + (r.childIncomeOk ? '충족' : '초과') + ' · 기준 7,000만원 미만</span>');
    }
    $('verdict').innerHTML = v.join('');

    /* 경고 */
    var warns = [];
    if (inp.excluded) {
      warns.push('<strong>신청 제외 대상에 체크되어 있습니다</strong>2025.12.31. 기준 국적 없음, 다른 거주자의 부양자녀, 전문직 사업자(배우자 포함), 월 평균 근로소득 500만원 이상 상용근로자(근로장려금만) 중 하나에 해당하면 신청할 수 없습니다. 아래 금액은 참고용입니다.');
    }
    if (r.type === 'singleEarner' && num(inp.spouseWage) >= 3000000) {
      warns.push('<strong>가구 유형을 다시 확인하세요</strong>배우자의 총급여액 등이 300만원 이상이면 맞벌이가구입니다. 홑벌이가구는 배우자의 총급여액 등이 300만원 미만일 때입니다.');
    }
    if (r.type === 'dual' && (num(inp.wage) < 3000000 || num(inp.spouseWage) < 3000000)) {
      warns.push('<strong>맞벌이가구 요건</strong>맞벌이가구는 신청인과 배우자의 총급여액 등이 각각 300만원 이상이어야 합니다. 한쪽이 300만원 미만이면 홑벌이가구로 계산됩니다.');
    }
    if (!r.propertyOk) {
      warns.push('<strong>재산요건 초과</strong>가구원 재산 합계가 2억4천만원 이상이면 근로장려금·자녀장려금을 신청할 수 없습니다(부채는 차감하지 않음).');
    }
    if (r.type === 'single' && r.children > 0) {
      warns.push('<strong>단독가구에는 부양자녀가 없습니다</strong>부양자녀가 있으면 홑벌이가구이므로, 자녀장려금을 보려면 가구 유형을 홑벌이로 바꾸세요.');
    }
    $('warnbox').hidden = warns.length === 0;
    $('warnbox').innerHTML = warns.join('<br /><br />');

    /* 계산 내역 표 */
    var rows = [];
    rows.push(['총급여액 등 (근로 + 사업소득 조정 + 종교)', won(r.geup), '장려금 금액을 정하는 기준']);
    if (r.bizAdjusted > 0) rows.push(['└ 사업소득 반영액', won(r.bizAdjusted), '수입 ' + won(r.bizIncome) + ' × ' + r.bizRate + '%']);
    if (r.other > 0) rows.push(['└ 기타·이자·배당·연금 합계', won(r.other), '자격 판정에만 반영']);
    rows.push(['총소득 (자격 판정 기준)', won(r.totalIncome), '기준 ' + man(r.rule.limit) + ' 미만']);
    rows.push(['근로장려금 산정표 금액', won(r.eitcBase), SECTION_TEXT[r.section]]);
    if (r.eitcProp !== r.eitcBase) rows.push(['재산 1억7천만원 이상 감액 (−50%)', '−' + won(r.eitcBase - r.eitcProp), '']);
    if (r.eitcLate !== r.eitcProp) rows.push(['기한 후 신청 감액 (−5%)', '−' + won(r.eitcProp - r.eitcLate), '']);
    if (r.eitcFloor) rows.push(['최소지급 규칙', won(r.eitcFinal), r.eitcFloor]);
    rows.push(['<strong>근로장려금 결정액</strong>', '<strong>' + won(r.eitcFinal) + '</strong>', '']);

    if (r.children > 0) {
      if (!r.childEligible) {
        rows.push(['자녀장려금', '0원', r.type === 'single' ? '단독가구는 대상 아님' : (!r.childIncomeOk ? '총소득 7,000만원 이상' : '재산요건 초과')]);
      } else {
        rows.push(['자녀장려금 1명당', won(r.childPer), (r.childSection === 'full' ? '최대 100만원 구간' : '점감 구간') + ' · 자녀 ' + r.children + '명']);
        rows.push(['자녀장려금 산정액', won(r.childBase), won(r.childPer) + ' × ' + r.children + '명']);
        if (r.childProp !== r.childBase) rows.push(['재산 감액 (−50%)', '−' + won(r.childBase - r.childProp), '']);
        if (r.childLate !== r.childProp) rows.push(['기한 후 신청 감액 (−5%)', '−' + won(r.childProp - r.childLate), '']);
        if (r.childFinal !== r.childLate) rows.push(['최소 3만원 보장', won(r.childFinal), '감액 후 3만원 미만']);
        rows.push(['<strong>자녀장려금 결정액</strong>', '<strong>' + won(r.childFinal) + '</strong>', '']);
      }
    }
    rows.push(['<strong>합계</strong>', '<strong>' + won(r.total) + '</strong>', '']);

    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var cls = (rows[i][0].indexOf('<strong>') === 0) ? ' class="total-row"' : '';
      html += '<tr' + cls + '><td>' + rows[i][0] + '</td><td class="num">' + rows[i][1] + '</td><td class="per">' + rows[i][2] + '</td></tr>';
    }
    $('detailBody').innerHTML = html;

    /* 참고 문장 */
    var notes = [];
    notes.push(SECTION_TEXT[r.section]);
    if (r.section === 'increase') notes.push('최대 ' + won(r.rule.max) + '까지 ' + won(r.rule.max - r.eitcBase) + ' 남았습니다.');
    if (r.section === 'decrease') notes.push('소득 기준 ' + man(r.rule.limit) + '까지 ' + won(Math.max(0, r.rule.limit - r.geup)) + ' 남았습니다.');
    if (r.delta !== 0) notes.push('총급여액 등이 100만원 늘면 근로장려금은 약 ' + won(Math.abs(r.delta)) + (r.delta < 0 ? ' 줄어듭니다(산정표 기준).' : ' 늘어납니다(산정표 기준).'));
    if (r.children > 0 && r.childEligible) notes.push('자녀장려금은 부양자녀 1명당 금액에 자녀 수를 곱해 계산합니다.');
    $('note').innerHTML = notes.join(' ');
  }

  function bindMoney(input) {
    input.addEventListener('input', function () {
      var v = input.value.replace(/[^0-9]/g, '');
      if (v === '') { input.value = ''; render(); return; }
      input.value = Number(v).toLocaleString('ko-KR');
      render();
    });
    input.addEventListener('blur', function () {
      if (input.value === '') { input.value = '0'; render(); }
    });
  }

  function init() {
    el.type = $('houseType');
    el.wage = $('wage');
    el.spouseWage = $('spouseWage');
    el.bizIncome = $('bizIncome');
    el.bizRate = $('bizRate');
    el.other = $('other');
    el.children = $('children');
    el.property = $('property');
    el.late = $('late');

    var rateSel = $('bizRate');
    for (var i = 0; i < BIZ_RATES.length; i++) {
      var o = document.createElement('option');
      o.value = String(BIZ_RATES[i].v);
      o.textContent = BIZ_RATES[i].label;
      if (BIZ_RATES[i].v === 90) o.selected = true;
      rateSel.appendChild(o);
    }

    [el.wage, el.spouseWage, el.bizIncome, el.other, el.property].forEach(bindMoney);

    [el.type, el.children, el.late, rateSel].forEach(function (n) {
      n.addEventListener('change', render);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.ex-chk'), function (c) {
      c.addEventListener('change', render);
    });

    /* 빠른 입력 칩 */
    Array.prototype.forEach.call(document.querySelectorAll('[data-wage]'), function (b) {
      b.addEventListener('click', function () {
        el.wage.value = Number(b.getAttribute('data-wage')).toLocaleString('ko-KR');
        render();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-prop]'), function (b) {
      b.addEventListener('click', function () {
        el.property.value = Number(b.getAttribute('data-prop')).toLocaleString('ko-KR');
        render();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-kids]'), function (b) {
      b.addEventListener('click', function () {
        el.children.value = b.getAttribute('data-kids');
        render();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-type]'), function (b) {
      b.addEventListener('click', function () {
        el.type.value = b.getAttribute('data-type');
        render();
      });
    });

    render();
  }

  window.EITC = { compute: compute, lookup: lookup, RULES: RULES, won: won, BIZ_RATES: BIZ_RATES };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
