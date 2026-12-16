/* 2026 육아휴직 급여·부모함께육아휴직제(6+6) 계산기
 * 근거: 고용보험법 시행령 제95조(육아휴직 급여) / 제95조의3(부모 함께 특례)
 *       고용보험법 제70조(신청 기한), 남녀고용평등법 제19조·제19조의4
 * 기준일: 2026-12-17 (계산은 방문일 기준 D-day로 갱신)
 */
(function () {
  'use strict';

  var FLOOR = 700000;
  var MAX_MONTHS = 18;

  /* ---------- 날짜 유틸 ---------- */
  function parseDate(v) {
    if (!v) return null;
    var p = String(v).split('-');
    if (p.length !== 3) return null;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (!y || !m || !d) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function fmt(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addMonths(d, n) {
    var y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate();
    var dim = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(day, dim));
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }
  function diffDays(a, b) {
    var A = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var B = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((B - A) / 86400000);
  }
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  /* ---------- 숫자·표시 유틸 ---------- */
  function num(el) {
    if (!el) return 0;
    var v = String(el.value || '').replace(/[^0-9.]/g, '');
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }
  function won(n) {
    if (n === null || !isFinite(n)) return '-';
    return Math.floor(n).toLocaleString('ko-KR') + '원';
  }
  function manwon(n) {
    var m = Math.floor(n / 10000);
    return m.toLocaleString('ko-KR') + '만원';
  }
  function $(id) { return document.getElementById(id); }
  function setText(id, t) { var el = $(id); if (el) el.textContent = t; }
  function showWarn(id, msg) {
    var el = $(id);
    if (!el) return;
    if (!msg) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<strong>확인 필요</strong>' + msg;
  }

  /* ---------- 급여 규칙 ---------- */
  // 일반·한부모 상한: 1~3개월 / 4~6개월 / 7개월 이후
  function generalRule(month, single) {
    if (month <= 3) return { rate: 1, cap: single ? 3000000 : 2500000, label: '100% · 상한 ' + (single ? '300만' : '250만') };
    if (month <= 6) return { rate: 1, cap: 2000000, label: '100% · 상한 200만' };
    return { rate: 0.8, cap: 1600000, label: '80% · 상한 160만' };
  }
  // 부모함께육아휴직제: 부모가 각각 n개월 사용한 경우의 월차별 상한
  var TOGETHER_CAPS = [2500000, 2500000, 3000000, 3500000, 4000000, 4500000];
  function togetherRule(month, n) {
    if (month <= n) {
      var cap = TOGETHER_CAPS[month - 1];
      return { rate: 1, cap: cap, label: '100% · 6+6 상한 ' + manwon(cap) };
    }
    return generalRule(month, false);
  }

  function monthlyAmount(wage, rule) {
    var base = wage * rule.rate;
    if (base > rule.cap) return rule.cap;
    if (base < FLOOR) return FLOOR;
    return base;
  }

  // [start, end] 구간을 월차 단위로 나눠 지급액 계산 (1개월 미만은 일할)
  function buildSchedule(wage, start, end, ruleFor) {
    var rows = [];
    if (!wage || !start || !end) return rows;
    if (diffDays(start, end) < 0) return rows;
    for (var i = 0; i < MAX_MONTHS; i++) {
      var pStart = addMonths(start, i);
      if (diffDays(pStart, end) < 0) break;
      var pEnd = addDays(addMonths(start, i + 1), -1);
      var segStart = i === 0 ? start : pStart;
      var segEnd = diffDays(end, pEnd) > 0 ? end : pEnd;
      var fullDays = diffDays(pStart, pEnd) + 1;
      var usedDays = diffDays(segStart, segEnd) + 1;
      var rule = ruleFor(i + 1);
      var monthly = monthlyAmount(wage, rule);
      var pay = Math.floor(monthly * usedDays / fullDays);
      rows.push({
        month: i + 1,
        from: segStart,
        to: segEnd,
        days: usedDays,
        fullDays: fullDays,
        partial: usedDays < fullDays,
        rate: rule.rate,
        cap: rule.cap,
        label: rule.label,
        monthly: monthly,
        pay: pay
      });
    }
    return rows;
  }

  /* ---------- ① 내 육아휴직 급여 ---------- */
  function wageInput() {
    var mode = $('lPayMode').value;
    if (mode === 'hourly') {
      var h = num($('lHourly'));
      var mh = num($('lMonthHours2')) || 209;
      return Math.floor(h * mh);
    }
    return Math.floor(num($('lMonthly')));
  }

  function renderL() {
    var wage = wageInput();
    var single = $('lMode').value === 'single';
    var start = parseDate($('lStart').value);
    var end = parseDate($('lEnd').value);
    var warn = '';

    if (!start || !end) warn = ' 시작일과 종료일을 모두 입력하세요.';
    else if (diffDays(start, end) < 0) warn = ' 시작일이 종료일보다 늦습니다. 기간을 다시 확인하세요.';
    else {
      var total = diffDays(start, end) + 1;
      if (total < 30) warn = ' 휴직 기간이 ' + total + '일입니다. 육아휴직 급여는 30일(단기 육아휴직은 7일) 이상 부여받아야 지급 대상입니다(고용보험법 제70조①).';
      else if (diffDays(end, addDays(addMonths(start, 18), -1)) < 0) warn = ' 휴직 기간이 18개월을 넘습니다. 급여 지급 대상 기간은 원칙 12개월, 부모 각 3개월 이상 사용 등은 18개월입니다.';
    }
    if (!wage) warn = (warn || '') + ' 월 통상임금(또는 통상시급)을 입력하세요.';
    showWarn('lWarn', warn);

    var rows = buildSchedule(wage, start, end, function (m) { return generalRule(m, single); });

    if (!rows.length) {
      setText('lBig', '-');
      setText('lSub', '기간과 통상임금을 입력하면 월차별 금액이 계산됩니다.');
      setText('lMini1', '-'); setText('lMini2', '-'); setText('lMini3', '-');
      setText('lTotal', '-');
      $('lBody').innerHTML = '';
      setText('lNote', '');
      renderF();
      return;
    }

    var sum = rows.reduce(function (a, r) { return a + r.pay; }, 0);
    var days = diffDays(start, end) + 1;
    setText('lBig', won(sum));
    setText('lSub', '휴직 ' + days + '일 · ' + rows.length + '개월 구간 · 월평균 ' + won(sum / rows.length));

    function monthPay(m) {
      var r = rows.filter(function (x) { return x.month === m; })[0];
      return r ? won(r.pay) : '-';
    }
    setText('lMini1', monthPay(1));
    setText('lMini2', monthPay(4));
    setText('lMini3', monthPay(7));

    var html = '';
    rows.forEach(function (r) {
      var basis = r.label + (r.partial ? ' · ' + r.days + '/' + r.fullDays + '일 일할' : '');
      var pad = function (n) { return String(n).padStart(2, '0'); };
      var short = (r.from.getFullYear() !== r.to.getFullYear())
        ? fmt(r.from) + '~' + fmt(r.to)
        : pad(r.from.getMonth() + 1) + '.' + pad(r.from.getDate()) + '~' + pad(r.to.getMonth() + 1) + '.' + pad(r.to.getDate());
      html += '<tr>' +
        '<td>' + r.month + '개월차<span class="period-m">' + short + '</span></td>' +
        '<td class="per">' + basis + '</td>' +
        '<td class="num">' + won(r.pay) + '</td>' +
        '</tr>';
    });
    $('lBody').innerHTML = html;
    setText('lTotal', won(sum));

    var first = rows[0];
    var floorHit = rows.some(function (r) { return r.monthly === FLOOR; });
    setText('lNote',
      '1개월차 기준 월 ' + won(first.pay) + '. 지급액은 ' + (single ? '한부모 기준' : '일반 기준') +
      ' 통상임금 ' + won(wage) + '에 ' + first.label.replace(' · ', '(') + ')를 적용한 값입니다.' +
      (floorHit ? ' 통상임금이 낮아 하한 70만원이 적용된 달이 있습니다.' : '') +
      ' 원 미만은 버림으로 표시했습니다.');
    renderF();
  }

  /* ---------- ② 부모함께육아휴직제(6+6) ---------- */
  function renderE() {
    var mine = Math.floor(num($('eMine')));
    var spouse = Math.floor(num($('eSpouse')));
    var n = parseInt($('eTogether').value, 10) || 6;
    var childOk = $('eChild').value === 'yes';

    var warn = '';
    if (!mine || !spouse) warn = ' 본인과 배우자의 월 통상임금을 모두 입력하세요.';
    if (!childOk) warn = (warn || '') + ' 자녀가 휴직 개시 시점에 생후 18개월을 넘으면 부모함께육아휴직제가 적용되지 않아 일반 규칙으로 계산했습니다.';

    var mineRule = childOk ? function (m) { return togetherRule(m, n); } : function (m) { return generalRule(m, false); };
    var spRule = childOk ? function (m) { return togetherRule(m, n); } : function (m) { return generalRule(m, false); };
    var genRule = function (m) { return generalRule(m, false); };

    var sMine = [], sSpouse = [], sGen = [];
    for (var m = 1; m <= 6; m++) {
      sMine.push(mine ? monthlyAmount(mine, mineRule(m)) : 0);
      sSpouse.push(spouse ? monthlyAmount(spouse, spRule(m)) : 0);
      sGen.push(mine ? monthlyAmount(mine, genRule(m)) : 0);
    }
    var sum = function (arr) { return arr.reduce(function (a, b) { return a + b; }, 0); };
    var tMine = sum(sMine), tSpouse = sum(sSpouse), tGen = sum(sGen);
    var gain = tMine - tGen;

    showWarn('eWarn', warn);

    if (!mine && !spouse) {
      setText('eBig', '-'); setText('eNote', '통상임금을 입력하면 부모 합산 금액이 계산됩니다.');
      setText('eMiniMine', '-'); setText('eMiniSpouse', '-'); setText('eMiniGain', '-');
      setText('eSumMine', '-'); setText('eSumSpouse', '-'); setText('eSumGeneral', '-');
      $('eBody').innerHTML = '';
      return;
    }

    setText('eBig', won(tMine + tSpouse));
    setText('eNote', childOk
      ? '부모가 각각 ' + n + '개월 사용 기준 · 첫 6개월 상한 ' + TOGETHER_CAPS.slice(0, n).map(function (v) { return Math.round(v / 10000); }).join('·') + '만원'
      : '6+6 요건 미충족 · 일반 규칙(250만·200만 상한) 적용');
    setText('eMiniMine', won(tMine));
    setText('eMiniSpouse', won(tSpouse));
    setText('eMiniGain', gain > 0 ? '+' + won(gain) : won(0));

    var html = '';
    for (var i = 0; i < 6; i++) {
      html += '<tr>' +
        '<td>' + (i + 1) + '개월차</td>' +
        '<td class="num">' + (mine ? won(sMine[i]) : '-') + '</td>' +
        '<td class="num">' + (spouse ? won(sSpouse[i]) : '-') + '</td>' +
        '<td class="num col-gen">' + (mine ? won(sGen[i]) : '-') + '</td>' +
        '</tr>';
    }
    $('eBody').innerHTML = html;
    setText('eSumMine', mine ? won(tMine) : '-');
    setText('eSumSpouse', spouse ? won(tSpouse) : '-');
    setText('eSumGeneral', mine ? won(tGen) : '-');
  }

  /* ---------- ③ 신청 기한·요건 ---------- */
  function renderF() {
    var start = parseDate($('lStart').value);
    var end = parseDate($('lEnd').value);
    var insured = $('fInsured').checked;
    var parent3m = $('fParent3m').checked;
    var ref = today();
    setText('fToday', fmt(ref) + ' 기준');

    if (!start || !end || diffDays(start, end) < 0) {
      setText('fPeriod', '①에서 기간을 먼저 입력하세요');
      setText('fBig', '-'); setText('fSub', '-');
      ['fMini1', 'fMini2', 'fMini3'].forEach(function (id) { setText(id, '-'); });
      ['fRow1', 'fRow2', 'fRow3', 'fRow4'].forEach(function (id) { setText(id, '-'); });
      $('fVerdict').innerHTML = '';
      showWarn('fWarn', '');
      return;
    }

    var days = diffDays(start, end) + 1;
    var applyFrom = addMonths(start, 1);
    var deadline = addMonths(end, 12);
    var left = diffDays(ref, deadline);
    var limit = parent3m ? 18 : 12;
    var overLimit = diffDays(addDays(addMonths(start, limit), -1), end) > 0;

    setText('fPeriod', fmt(start) + ' ~ ' + fmt(end) + ' (' + days + '일)');
    setText('fMini1', fmt(applyFrom));
    setText('fMini2', fmt(deadline));
    setText('fMini3', days + '일');

    if (left > 0) {
      setText('fBig', 'D-' + left);
      setText('fSub', '신청 마감 ' + fmt(deadline) + ' · 남은 ' + left + '일');
    } else if (left === 0) {
      setText('fBig', 'D-DAY');
      setText('fSub', '오늘이 신청 마감일입니다 (' + fmt(deadline) + ')');
    } else {
      setText('fBig', '기한 경과 ' + Math.abs(left) + '일');
      setText('fSub', '신청 마감 ' + fmt(deadline) + ' — 지났다면 고용센터에 사유를 먼저 문의하세요');
    }

    var ok30 = days >= 30;
    var beforeStart = diffDays(ref, applyFrom) > 0;
    var afterDeadline = left < 0;

    setText('fRow1', ok30 ? '충족 (' + days + '일)' : '미달 (' + days + '일)');
    setText('fRow2', insured ? '충족' : '미확인 · 180일 미만이면 지급 대상 아님');
    setText('fRow3', overLimit
      ? limit + '개월 초과 · ' + (parent3m ? '18개월 한도 확인' : '6개월 연장 요건 확인 필요')
      : limit + '개월 이내 (' + days + '일)');
    setText('fRow4', afterDeadline ? '기한 경과' : (beforeStart ? '신청 기간 전 (' + fmt(applyFrom) + '부터)' : '신청 가능'));

    var v = [];
    v.push(ok30 ? { c: 'ok', t: '휴직 30일 이상' } : { c: 'no', t: '휴직 30일 미만' });
    v.push(insured ? { c: 'ok', t: '피보험단위기간 180일' } : { c: 'no', t: '피보험단위기간 확인 필요' });
    v.push(overLimit ? { c: 'maybe', t: '기간 한도 초과' } : { c: 'ok', t: '기간 한도 이내' });
    v.push(afterDeadline ? { c: 'no', t: '신청 기한 경과' } : (beforeStart ? { c: 'maybe', t: '신청 기간 전' } : { c: 'ok', t: '지금 신청 가능' }));
    $('fVerdict').innerHTML = v.map(function (x) { return '<span class="' + x.c + '">' + x.t + '</span>'; }).join('');

    var warn = '';
    if (!ok30) warn = ' 휴직 기간이 30일 미만이면 육아휴직 급여 지급 대상이 아닙니다(단기 육아휴직은 7일).';
    if (overLimit) warn = (warn || '') + ' 입력한 기간이 ' + limit + '개월을 넘습니다. 부모 각 3개월 이상 사용·한부모·장애아동이면 6개월 연장이 가능하니 ②의 요건을 확인하세요.';
    if (afterDeadline) warn = (warn || '') + ' 신청 기한(종료일 이후 12개월)이 지났습니다. 부득이한 사유가 있으면 사유가 끝난 후 30일 이내 신청이 가능한지 고용센터에 문의하세요.';
    showWarn('fWarn', warn);
  }

  /* ---------- 이벤트 ---------- */
  function syncPayMode() {
    var hourly = $('lPayMode').value === 'hourly';
    $('lMonthlyWrap').hidden = hourly;
    $('lHourlyWrap').hidden = !hourly;
  }

  function bind() {
    ['lMonthly', 'lHourly', 'lMonthHours', 'lMonthHours2'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () { renderL(); });
      el.addEventListener('change', function () { renderL(); });
      if (id === 'lMonthly' || id === 'lHourly') {
        el.addEventListener('blur', function () {
          var n = num(el);
          if (n) el.value = Math.round(n).toLocaleString('ko-KR');
        });
      }
    });
    ['lStart', 'lEnd', 'lMode', 'lPayMode', 'eMine', 'eSpouse', 'eTogether', 'eChild', 'fInsured', 'fParent3m'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () { renderAll(); });
      el.addEventListener('change', function () { renderAll(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lpay]'), function (b) {
      b.addEventListener('click', function () {
        $('lPayMode').value = 'monthly'; syncPayMode();
        $('lMonthly').value = Number(b.getAttribute('data-lpay')).toLocaleString('ko-KR');
        renderAll();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lmonths]'), function (b) {
      b.addEventListener('click', function () {
        var s = parseDate($('lStart').value);
        if (!s) return;
        var n = parseInt(b.getAttribute('data-lmonths'), 10);
        $('lEnd').value = fmt(addDays(addMonths(s, n), -1));
        renderAll();
      });
    });
  }

  function renderAll() {
    syncPayMode();
    renderL();   // renderL이 renderF까지 호출
    renderE();
    renderF();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bind(); renderAll(); });
  } else {
    bind(); renderAll();
  }
})();
