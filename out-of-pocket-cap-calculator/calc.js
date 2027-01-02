/* 2026~2027 국민건강보험 본인부담상한제 소득분위별 상한액·환급금 계산기 (웹도구 56호)
 * 100% 브라우저 로컬 계산 · 외부 요청 0 · 저장은 localStorage만.
 * 1차 출처(2027-01-02 확인): 국민건강보험공단 「본인부담상한제」 안내(진료연도별 상한액 2023~2026 확정),
 * 보건복지부 필수의료총괄과-9(2026-01-02) 「2026년도 본인부담상한액 변경 안내」, 국민건강보험법 제44조·시행령 제19조·별표 3.
 * 2027년 진료분 상한액은 2027-01-02 기준 미확정·발표 대기이므로 추정값을 넣지 않는다.
 */
(function (root) {
  'use strict';

  var VERSION = '1.0.0';
  var ASOF = '2027-01-02';
  var STORAGE_KEY = 'oop_cap_state_v1';

  var BANDS = [
    { idx: 0, label: '1분위', range: '하위 10%', deciles: [1] },
    { idx: 1, label: '2~3분위', range: '10~30%', deciles: [2, 3] },
    { idx: 2, label: '4~5분위', range: '30~50%', deciles: [4, 5] },
    { idx: 3, label: '6~7분위', range: '50~70%', deciles: [6, 7] },
    { idx: 4, label: '8분위', range: '70~80%', deciles: [8] },
    { idx: 5, label: '9분위', range: '80~90%', deciles: [9] },
    { idx: 6, label: '10분위', range: '상위 10%', deciles: [10] }
  ];
  var DECILE_TO_BAND = { 1: 0, 2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 3, 8: 4, 9: 5, 10: 6 };
  var BAND_REP_DECILE = [1, 2, 4, 6, 8, 9, 10];

  var DATA = {
    y2026: {
      label: '2026년 진료분 (확정)',
      short: '2026년',
      cpi: '2025년 전국소비자물가변동률 2.1% 반영',
      general: [900000, 1120000, 1730000, 3260000, 4460000, 5360000, 8430000],
      nursing: [1430000, 1810000, 2450000, 4040000, 5800000, 6980000, 10960000],
      maxPrepaid: 8430000,
      maxPost: 10960000,
      settle: '2027년 8월경 개인별 상한액 확정·안내 후 지급',
      prev: 'y2025',
      next: null
    },
    y2025: {
      label: '2025년 진료분 (확정)',
      short: '2025년',
      cpi: '2024년 전국소비자물가변동률 2.3% 반영',
      general: [890000, 1100000, 1700000, 3200000, 4370000, 5250000, 8260000],
      nursing: [1410000, 1780000, 2400000, 3960000, 5690000, 6840000, 10740000],
      maxPrepaid: 8260000,
      maxPost: 10740000,
      settle: '2026-08-31 안내문 발송 시작 · 2026-09-02 지급동의계좌 자동지급 시작',
      prev: 'y2024',
      next: 'y2026'
    },
    y2024: {
      label: '2024년 진료분 (확정)',
      short: '2024년',
      cpi: '시행령 별표 3 개정 고정 금액표',
      general: [870000, 1080000, 1670000, 3130000, 4280000, 5140000, 8080000],
      nursing: [1380000, 1740000, 2350000, 3880000, 5570000, 6690000, 10500000],
      maxPrepaid: 8080000,
      maxPost: 10500000,
      settle: '2025년 8월경 확정·지급',
      prev: null,
      next: 'y2025'
    }
  };

  var PREMIUM_BOUNDS = {
    y2025: {
      regional: [13850, 19780, 34520, 93970, 135360, 217540],
      employee: [57790, 86290, 114100, 163860, 206620, 282570]
    },
    y2024: {
      regional: [13850, 19780, 31030, 89500, 134440, 209970],
      employee: [57070, 80510, 110680, 159250, 200730, 273380]
    }
  };
  var ESTIMATE_BOUNDS_YEAR = { y2026: 'y2025', y2025: 'y2025', y2024: 'y2024' };

  var BASE_STATE = {
    basis: 'y2026', decile: 6, insured: 'employee', monthlyPremium: 120000,
    general: 5000000, nursing: 0, prepaid: 0
  };

  var PRESETS = {
    p1: { basis: 'y2026', decile: 6, insured: 'employee', monthlyPremium: 120000, general: 5000000, nursing: 0, prepaid: 0 },
    p2: { basis: 'y2026', decile: 1, insured: 'regional', monthlyPremium: 12000, general: 9000000, nursing: 0, prepaid: 570000 },
    p3: { basis: 'y2026', decile: 4, insured: 'employee', monthlyPremium: 95000, general: 2000000, nursing: 3000000, prepaid: 0 },
    p4: { basis: 'y2026', decile: 10, insured: 'employee', monthlyPremium: 300000, general: 10000000, nursing: 0, prepaid: 1570000 },
    p5: { basis: 'y2026', decile: 8, insured: 'employee', monthlyPremium: 180000, general: 4500000, nursing: 6000000, prepaid: 0 },
    p6: { basis: 'y2026', decile: 2, insured: 'regional', monthlyPremium: 17000, general: 1500000, nursing: 0, prepaid: 0 },
    p7: { basis: 'y2026', decile: 9, insured: 'employee', monthlyPremium: 250000, general: 2000000, nursing: 0, prepaid: 0 },
    p8: { basis: 'y2025', decile: 5, insured: 'regional', monthlyPremium: 25000, general: 3000000, nursing: 0, prepaid: 0 }
  };

  var WARN_TEXT = {
    prepaidOverIncurred: '사전급여 기적용액이 연간 발생 본인부담금보다 큽니다. 사전급여액은 발생 본인부담금 한도까지만 반영했습니다.',
    nursingWithPrepaid: '요양병원 120일 초과 입원과 사전급여가 함께 있는 경우: 사전급여는 최고상한액 843만 원(2026) 기준으로 먼저 지급되고, 이후 개인별 상한액이 1,096만 원으로 변동되면 차액을 공단이 환수할 수 있습니다(공단 안내).',
    monthlyEarlyPay: '산정 대상 본인부담금이 최고상한액 1,096만 원(2026, 요양병원 120일 초과 포함)을 넘습니다. 기준보험료 결정 전이라도 공단이 확인하면 매월 초과액을 나누어 지급할 수 있습니다.',
    checkPrepaid: '연간 발생 본인부담금이 사전급여 최고상한액 843만 원(2026)을 넘습니다. 같은 요양기관에서 낸 금액이 최고상한액을 넘었다면 사전급여로 이미 공단이 부담한 부분이 있으니 "사전급여 기적용액"에 입력하세요(요양병원은 사전급여 제외).',
    noRefund: '산정 대상 본인부담금이 적용 상한액 이하이므로 예상 사후환급금이 0원입니다.'
  };

  function num(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return d;
    return n;
  }
  function iint(v, lo, hi, def) {
    var n = num(v, def);
    if (n < 0) n = 0;
    n = Math.floor(n);
    if (n < lo) n = lo;
    if (n > hi) n = hi;
    return n;
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function fmtWon(n) { return fmtNum(n) + '원'; }
  function fmtMan(n) {
    var v = Math.round(Number(n || 0) / 10000);
    return fmtNum(v) + '만';
  }
  function fmtSignedWon(n) { return (n > 0 ? '+' : '') + fmtWon(n); }

  function normalizeState(state) {
    var s = {};
    var k;
    for (k in BASE_STATE) s[k] = BASE_STATE[k];
    if (state && typeof state === 'object') {
      for (k in BASE_STATE) {
        if (state[k] !== undefined && state[k] !== null) s[k] = state[k];
      }
    }
    if (!DATA[s.basis]) s.basis = 'y2026';
    if (s.insured !== 'employee' && s.insured !== 'regional') s.insured = 'employee';
    s.decile = iint(s.decile, 1, 10, 6);
    s.monthlyPremium = iint(s.monthlyPremium, 0, 1000000000, 0);
    s.general = iint(s.general, 0, 100000000000, 0);
    s.nursing = iint(s.nursing, 0, 100000000000, 0);
    s.prepaid = iint(s.prepaid, 0, 100000000000, 0);
    return s;
  }

  function estimateBand(insured, monthlyPremium, basis) {
    if (insured !== 'employee' && insured !== 'regional') insured = 'employee';
    if (!DATA[basis]) basis = 'y2026';
    var p = Math.max(0, Math.floor(num(monthlyPremium, 0)));
    var yearUsed = ESTIMATE_BOUNDS_YEAR[basis] || 'y2025';
    var bounds = PREMIUM_BOUNDS[yearUsed][insured];
    var band = 6;
    for (var i = 0; i < bounds.length; i++) {
      if (p <= bounds[i]) { band = i; break; }
    }
    return {
      bandIndex: band,
      decile: BAND_REP_DECILE[band],
      bandLabel: BANDS[band].label,
      yearUsed: yearUsed,
      exact: yearUsed === basis,
      premium: p,
      insured: insured,
      bounds: bounds
    };
  }

  function compute(state) {
    var s = normalizeState(state);
    var basis = s.basis;
    var d = DATA[basis];
    var decile = s.decile;
    var band = DECILE_TO_BAND[decile];
    var general = s.general, nursing = s.nursing, prepaid = s.prepaid;

    var capGeneral = d.general[band];
    var capNursing = d.nursing[band];
    var isNursing = nursing > 0;
    var cap = isNursing ? capNursing : capGeneral;

    var incurred = general + nursing;
    var prepaidApplied = Math.min(prepaid, incurred);
    var base = incurred - prepaidApplied;

    var finalBurden = Math.min(base, cap);
    var refund = base - finalBurden;
    var publicBudget = prepaidApplied + refund;

    var capDiff = capNursing - capGeneral;
    var refundIfGeneral = Math.max(0, base - capGeneral);
    var refundDiff = refund - refundIfGeneral;

    var maxPrepaid = d.maxPrepaid;
    var maxPost = d.maxPost;

    var warnings = [];
    if (prepaid > incurred) warnings.push('prepaidOverIncurred');
    if (isNursing && prepaidApplied > 0) warnings.push('nursingWithPrepaid');
    if (base > maxPost) warnings.push('monthlyEarlyPay');
    if (incurred > maxPrepaid && prepaidApplied === 0) warnings.push('checkPrepaid');
    if (base > 0 && refund === 0) warnings.push('noRefund');

    return {
      version: VERSION,
      asof: ASOF,
      basis: basis,
      basisLabel: d.label,
      settle: d.settle,
      decile: decile,
      decileLabel: decile + '분위',
      bandIndex: band,
      bandLabel: BANDS[band].label,
      bandRange: BANDS[band].range,
      general: general,
      nursing: nursing,
      prepaid: prepaid,
      prepaidApplied: prepaidApplied,
      incurred: incurred,
      eligibleBase: base,
      isNursing: isNursing,
      generalCap: capGeneral,
      nursingCap: capNursing,
      capApplied: cap,
      finalBurden: finalBurden,
      refund: refund,
      publicBudget: publicBudget,
      paidAtCounter: base,
      capDiff: capDiff,
      refundIfGeneral: refundIfGeneral,
      refundDiff: refundDiff,
      maxPrepaid: maxPrepaid,
      maxPost: maxPost,
      exceedsMaxPost: base > maxPost,
      exceedsMaxPrepaid: incurred > maxPrepaid,
      warnings: warnings,
      insured: s.insured,
      monthlyPremium: s.monthlyPremium
    };
  }

  function csvCell(v) {
    return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
  }

  function buildCsv(r, s) {
    var st = normalizeState(s || r);
    var head = ['기준연도', '기준일', '소득분위', '상한 구간', '적용 상한액(원)', '일반 상한액(원)', '요양병원 120일 초과 상한액(원)',
      '요양병원 120일 초과 입원 여부', '일반 의료기관 본인부담금(원)', '요양병원 본인부담금(원)', '연간 발생 본인부담금(원)',
      '사전급여 기적용액(원)', '상한제 산정 대상 본인부담금(원)', '예상 사후환급금(원)', '최종 본인부담액(원)',
      '공단 총부담(사전+사후)(원)', '일반 상한만 적용 시 환급금(원)', '120일 초과 상한 적용 환급 증감(원)',
      '사전급여 최고상한액(원)', '사후환급 최고상한액(원)', '가입자 유형', '월 건강보험료(원)', '비고'];
    var insuredLabel = st.insured === 'regional' ? '지역가입자(세대 전액)' : '직장가입자(본인 부담)';
    var row = [r.basisLabel, ASOF, r.decileLabel, r.bandLabel, r.capApplied, r.generalCap, r.nursingCap,
      r.isNursing ? '예' : '아니오', r.general, r.nursing, r.incurred,
      r.prepaidApplied, r.eligibleBase, r.refund, r.finalBurden,
      r.publicBudget, r.refundIfGeneral, r.refundDiff,
      r.maxPrepaid, r.maxPost, insuredLabel, st.monthlyPremium,
      r.warnings.join(' | ')];
    var lines = [head.map(csvCell).join(',')];
    lines.push(row.map(csvCell).join(','));
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  }

  function summaryText(r) {
    var L = [];
    L.push('[' + r.basisLabel + ' 본인부담상한제 예상 환급금] 기준일 ' + ASOF);
    L.push('소득분위: ' + r.decileLabel + ' → ' + r.bandLabel + ' 구간 (' + r.bandRange + ')');
    L.push('적용 상한액: ' + fmtWon(r.capApplied) + (r.isNursing ? ' (요양병원 120일 초과 입원)' : ' (일반)') +
      ' · 일반 ' + fmtWon(r.generalCap) + ' / 요양병원 120일 초과 ' + fmtWon(r.nursingCap));
    L.push('일반 의료기관 본인부담금: ' + fmtWon(r.general));
    L.push('요양병원 본인부담금(120일 초과): ' + fmtWon(r.nursing));
    L.push('연간 발생 본인부담금: ' + fmtWon(r.incurred) + ' − 사전급여 기적용액 ' + fmtWon(r.prepaidApplied) + ' = 산정 대상 ' + fmtWon(r.eligibleBase));
    L.push('예상 사후환급금: ' + fmtWon(r.refund));
    L.push('최종 본인부담액: ' + fmtWon(r.finalBurden) + ' · 공단 총부담(사전+사후): ' + fmtWon(r.publicBudget));
    L.push('일반 상한만 적용 시 환급금 ' + fmtWon(r.refundIfGeneral) + ' 대비 ' + fmtSignedWon(r.refundDiff) + '원');
    L.push('지급 시기: ' + r.settle);
    L.push('※ 참고용 모의 계산 — 개인별 분위·환급액은 국민건강보험공단(1577-1000) 확정값이 우선합니다.');
    return L.join('\n');
  }

  /* ---------------- SVG 차트 3종 ---------------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function svgText(x, y, txt, opt) {
    opt = opt || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (opt.size || 11) + '"' +
      (opt.weight ? ' font-weight="' + opt.weight + '"' : '') +
      ' fill="' + (opt.fill || '#374151') + '"' +
      (opt.anchor ? ' text-anchor="' + opt.anchor + '"' : '') + '>' + esc(txt) + '</text>';
  }
  function niceCeil(v) {
    if (v <= 0) return 1000000;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var f = v / p;
    var nf = f <= 1 ? 1 : f <= 1.2 ? 1.2 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10;
    return nf * p;
  }

  function renderChartDecile(r) {
    var W = 760, H = 330;
    var x0 = 58, x1 = W - 14, yTop = 44, yBot = 258;
    var d = DATA[r.basis];
    var maxV = niceCeil(Math.max.apply(null, d.nursing));
    var plotW = x1 - x0, plotH = yBot - yTop;
    var gW = plotW / 7;
    var out = [];
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="소득분위별 본인부담상한액 비교 막대 차트">');
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff"/>');
    out.push(svgText(14, 20, r.basisLabel + ' 소득분위별 본인부담상한액 (원)', { size: 13, weight: 800, fill: '#1e3a8a' }));
    out.push('<rect x="470" y="9" width="11" height="11" rx="2" fill="#2563eb"/>' + svgText(486, 19, '일반(그 밖의 경우)', { size: 10.5 }));
    out.push('<rect x="600" y="9" width="11" height="11" rx="2" fill="#f59e0b"/>' + svgText(616, 19, '요양병원 120일 초과 입원', { size: 10.5 }));
    // y grid
    for (var gi = 0; gi <= 4; gi++) {
      var gv = maxV * gi / 4;
      var gy = yBot - gv / maxV * plotH;
      out.push('<line x1="' + x0 + '" y1="' + gy.toFixed(1) + '" x2="' + x1 + '" y2="' + gy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>');
      out.push(svgText(x0 - 6, (gy + 3).toFixed(1), fmtMan(gv), { size: 9.5, anchor: 'end', fill: '#6b7280' }));
    }
    // bars
    for (var b = 0; b < 7; b++) {
      var gx = x0 + gW * b;
      var mine = (b === r.bandIndex);
      if (mine) {
        out.push('<rect x="' + (gx + 2).toFixed(1) + '" y="' + (yTop - 8) + '" width="' + (gW - 4).toFixed(1) + '" height="' + (plotH + 8) + '" fill="#eff6ff" stroke="#93c5fd" stroke-dasharray="4 3" rx="4"/>');
      }
      var bw = Math.min(24, gW / 3);
      var gv2 = d.general[b], nv = d.nursing[b];
      var gh = gv2 / maxV * plotH, nh = nv / maxV * plotH;
      var gxg = gx + gW / 2 - bw - 3;
      var nxn = gx + gW / 2 + 3;
      out.push('<rect x="' + gxg.toFixed(1) + '" y="' + (yBot - gh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + gh.toFixed(1) + '" fill="' + (mine ? '#1d4ed8' : '#2563eb') + '" rx="2"/>');
      out.push('<rect x="' + nxn.toFixed(1) + '" y="' + (yBot - nh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + nh.toFixed(1) + '" fill="' + (mine ? '#d97706' : '#f59e0b') + '" rx="2"/>');
      out.push(svgText((gxg + bw / 2).toFixed(1), (yBot - gh - 3).toFixed(1), fmtMan(gv2), { size: 8.5, anchor: 'middle', fill: '#1e3a8a', weight: mine ? 800 : 400 }));
      out.push(svgText((nxn + bw / 2).toFixed(1), (yBot - nh - 3).toFixed(1), fmtMan(nv), { size: 8.5, anchor: 'middle', fill: '#92400e', weight: mine ? 800 : 400 }));
      out.push(svgText((gx + gW / 2).toFixed(1), yBot + 16, BANDS[b].label, { size: 10.5, anchor: 'middle', weight: mine ? 800 : 400, fill: mine ? '#1d4ed8' : '#374151' }));
      out.push(svgText((gx + gW / 2).toFixed(1), yBot + 29, BANDS[b].range, { size: 8.5, anchor: 'middle', fill: '#6b7280' }));
      if (mine) out.push(svgText((gx + gW / 2).toFixed(1), yBot + 42, '▲ 내 구간', { size: 9.5, anchor: 'middle', weight: 800, fill: '#1d4ed8' }));
    }
    out.push('<line x1="' + x0 + '" y1="' + yBot + '" x2="' + x1 + '" y2="' + yBot + '" stroke="#9ca3af" stroke-width="1.2"/>');
    out.push(svgText(14, H - 8, '단위: 만 원 · 출처: 국민건강보험공단 「본인부담상한제」 진료연도별 상한액(확정) · 2027년 상한액은 미확정·발표 대기', { size: 9, fill: '#6b7280' }));
    out.push('</svg>');
    return out.join('');
  }

  function renderChartBreak(r) {
    var W = 760, H = 232;
    var x0 = 150, x1 = W - 30;
    var plotW = x1 - x0;
    var out = [];
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="내 연간 지출과 상한액, 환급금 구성 차트">');
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff"/>');
    out.push(svgText(14, 20, '내 연간 본인부담 vs 적용 상한액 vs 예상 환급금 구성', { size: 13, weight: 800, fill: '#1e3a8a' }));
    var total = Math.max(r.incurred, r.capApplied, 1);
    var maxV = niceCeil(total);
    // row 1: 연간 발생 본인부담금 (사전급여 + 최종 본인부담 + 환급)
    var y1 = 52, bh = 42;
    out.push(svgText(x0 - 10, y1 + 17, '연간 발생', { size: 10.5, anchor: 'end', fill: '#374151', weight: 700 }));
    out.push(svgText(x0 - 10, y1 + 31, '본인부담금', { size: 10.5, anchor: 'end', fill: '#374151', weight: 700 }));
    out.push('<rect x="' + x0 + '" y="' + y1 + '" width="' + plotW + '" height="' + bh + '" fill="#f3f4f6" rx="4"/>');
    var segs = [
      { v: r.prepaidApplied, c: '#9ca3af', n: '사전급여(공단)' },
      { v: r.finalBurden, c: '#1d4ed8', n: '최종 본인부담' },
      { v: r.refund, c: '#10b981', n: '예상 환급금' }
    ];
    var cx = x0;
    for (var i = 0; i < segs.length; i++) {
      var sw = segs[i].v / maxV * plotW;
      if (sw > 0.4) {
        out.push('<rect x="' + cx.toFixed(1) + '" y="' + y1 + '" width="' + Math.max(sw - 1, 0.6).toFixed(1) + '" height="' + bh + '" fill="' + segs[i].c + '"/>');
        var inner = fmtWon(segs[i].v);
        if (sw > 92) {
          out.push(svgText((cx + sw / 2).toFixed(1), y1 + 25, inner, { size: 11, anchor: 'middle', fill: '#ffffff', weight: 800 }));
        }
      }
      cx += sw;
    }
    // row 2: 적용 상한액
    var y2 = 114, bh2 = 30;
    var cw = r.capApplied / maxV * plotW;
    out.push(svgText(x0 - 10, y2 + 12, '적용 상한액', { size: 10.5, anchor: 'end', fill: '#92400e', weight: 700 }));
    out.push(svgText(x0 - 10, y2 + 25, '(' + r.bandLabel + ')', { size: 9, anchor: 'end', fill: '#6b7280' }));
    out.push('<rect x="' + x0 + '" y="' + y2 + '" width="' + plotW + '" height="' + bh2 + '" fill="#f3f4f6" rx="4"/>');
    out.push('<rect x="' + x0 + '" y="' + y2 + '" width="' + Math.max(cw, 1).toFixed(1) + '" height="' + bh2 + '" fill="#f59e0b" rx="3"/>');
    out.push(svgText((x0 + Math.max(cw, 1) + 6).toFixed(1), y2 + 20, fmtWon(r.capApplied), { size: 11, weight: 800, fill: '#92400e' }));
    // cap line on row 1
    var capX = x0 + cw;
    out.push('<line x1="' + capX.toFixed(1) + '" y1="' + (y1 - 10) + '" x2="' + capX.toFixed(1) + '" y2="' + (y2 + bh2 + 6) + '" stroke="#b45309" stroke-width="1.5" stroke-dasharray="5 4"/>');
    out.push(svgText(Math.min(capX + 4, x1 - 2), y1 - 12, '상한선', { size: 9.5, fill: '#92400e', weight: 800, anchor: capX > x1 - 60 ? 'end' : 'start' }));
    // legend / summary
    var ly = 180;
    out.push('<rect x="14" y="' + (ly - 9) + '" width="11" height="11" rx="2" fill="#9ca3af"/>' + svgText(30, ly, '사전급여 ' + fmtWon(r.prepaidApplied), { size: 10 }));
    out.push('<rect x="170" y="' + (ly - 9) + '" width="11" height="11" rx="2" fill="#1d4ed8"/>' + svgText(186, ly, '최종 본인부담 ' + fmtWon(r.finalBurden), { size: 10 }));
    out.push('<rect x="330" y="' + (ly - 9) + '" width="11" height="11" rx="2" fill="#10b981"/>' + svgText(346, ly, '예상 환급금 ' + fmtWon(r.refund), { size: 10 }));
    out.push('<rect x="486" y="' + (ly - 9) + '" width="11" height="11" rx="2" fill="#f59e0b"/>' + svgText(502, ly, '적용 상한액 ' + fmtWon(r.capApplied), { size: 10 }));
    out.push(svgText(14, ly + 24, r.eligibleBase > r.capApplied ? ('산정 대상 ' + fmtWon(r.eligibleBase) + ' − 상한액 ' + fmtWon(r.capApplied) + ' = 예상 환급금 ' + fmtWon(r.refund)) : ('산정 대상 ' + fmtWon(r.eligibleBase) + ' ≤ 상한액 ' + fmtWon(r.capApplied) + ' → 예상 환급금 0원'), { size: 10.5, fill: '#374151', weight: 700 }));
    out.push(svgText(14, H - 8, '사전급여 기적용액은 연간 발생 본인부담금에서 공단이 이미 부담한 부분입니다.', { size: 9, fill: '#6b7280' }));
    out.push('</svg>');
    return out.join('');
  }

  function renderChartNursing(r) {
    var W = 760, H = 366;
    var baseY = 262, colW = 120, gap = 170;
    var centerX = W / 2;
    var leftX = centerX - gap / 2 - colW;
    var rightX = centerX + gap / 2;
    var topY = 88;
    var plotH = baseY - topY;
    var maxV = niceCeil(Math.max(r.eligibleBase, r.generalCap, r.nursingCap, 1));
    var out = [];
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="일반 상한과 요양병원 120일 초과 상한 비교 차트">');
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff"/>');
    out.push(svgText(14, 20, '일반 상한 vs 요양병원 120일 초과 상한 — 환급금 비교', { size: 13, weight: 800, fill: '#1e3a8a' }));
    out.push(svgText(14, 38, r.isNursing ? '현재 조건: 요양병원 120일 초과 입원 → 오른쪽(높은 상한) 적용 중' : '현재 조건: 일반 상한 적용 중 (요양병원 120일 초과 입원 아님)', { size: 10.5, fill: r.isNursing ? '#b45309' : '#374151', weight: 700 }));

    function col(x, capV, burden, refund, title, fillTop, highlighted) {
      var hb = burden / maxV * plotH;
      var hr = refund / maxV * plotH;
      var yb = baseY - hb;
      var yr = yb - hr;
      var segs = '';
      if (highlighted) segs += '<rect x="' + (x - 8) + '" y="' + (topY - 14) + '" width="' + (colW + 16) + '" height="' + (plotH + 18) + '" fill="#fffbeb" stroke="#fcd34d" rx="6"/>';
      if (hb > 0.5) segs += '<rect x="' + x + '" y="' + yb.toFixed(1) + '" width="' + colW + '" height="' + hb.toFixed(1) + '" fill="' + fillTop + '" rx="2"/>';
      if (hr > 0.5) segs += '<rect x="' + x + '" y="' + yr.toFixed(1) + '" width="' + colW + '" height="' + hr.toFixed(1) + '" fill="#10b981" rx="2"/>';
      segs += svgText(x + colW / 2, (yr - 8).toFixed(1), '환급 ' + fmtWon(refund), { size: 11, anchor: 'middle', weight: 800, fill: '#047857' });
      if (hb > 22) segs += svgText(x + colW / 2, (yb + hb / 2 + 4).toFixed(1), '본인부담 ' + fmtWon(burden), { size: 10, anchor: 'middle', fill: '#ffffff', weight: 800 });
      else segs += svgText(x + colW + 6, (yb + 12).toFixed(1), '본인부담 ' + fmtWon(burden), { size: 9.5, fill: '#1e3a8a' });
      segs += svgText(x + colW / 2, baseY + 20, title, { size: 11, anchor: 'middle', weight: 800, fill: highlighted ? '#92400e' : '#374151' });
      segs += svgText(x + colW / 2, baseY + 36, '상한액 ' + fmtWon(capV), { size: 10, anchor: 'middle', fill: '#6b7280' });
      return segs;
    }
    var burdenGeneral = Math.min(r.eligibleBase, r.generalCap);
    out.push(col(leftX, r.generalCap, burdenGeneral, r.refundIfGeneral, '일반 상한 적용 시', '#2563eb', !r.isNursing));
    out.push(col(rightX, r.nursingCap, r.finalBurden, r.refund, '요양병원 120일 초과 상한 적용 시', '#d97706', r.isNursing));
    // gap label (between the two columns, above the stack tops)
    out.push('<line x1="' + (leftX + colW + 8) + '" y1="' + (topY + 16) + '" x2="' + (rightX - 8) + '" y2="' + (topY + 16) + '" stroke="#9ca3af" stroke-width="1" stroke-dasharray="3 3"/>');
    out.push(svgText(centerX, topY + 10, '상한 차이 +' + fmtWon(r.capDiff), { size: 10, anchor: 'middle', fill: '#4b5563', weight: 700 }));
    out.push(svgText(14, H - 38, '요양병원 120일 초과 상한이 일반 상한보다 ' + fmtWon(r.capDiff) + ' 높아, 같은 지출이면 환급금은 ' + fmtSignedWon(r.refundDiff) + '원 달라집니다.', { size: 10.5, fill: '#374151' }));
    out.push(svgText(14, H - 18, '초과 입원 적용 시 최종 본인부담 ' + fmtWon(r.finalBurden) + ' · 일반 적용 시 최종 본인부담 ' + fmtWon(burdenGeneral) + ' (산정 대상 ' + fmtWon(r.eligibleBase) + ')', { size: 9.5, fill: '#6b7280' }));
    out.push('</svg>');
    return out.join('');
  }

  /* ---------------- UI ---------------- */
  function $(id) { return document.getElementById(id); }
  function setTxt(id, v) { var e = $(id); if (e) e.textContent = v; }
  function setHtml(id, v) { var e = $(id); if (e) e.innerHTML = v; }
  function row(cells) {
    return '<tr>' + cells.map(function (c) { return '<td' + (c && c.cls ? ' class="' + c.cls + '"' : '') + '>' + (c && c.html !== undefined ? c.html : c) + '</td>'; }).join('') + '</tr>';
  }
  function rowLabel(cells) {
    return '<tr>' + cells.map(function (c, i) {
      if (i === 0) return '<td class="rk">' + c + '</td>';
      return '<td class="rv">' + c + '</td>';
    }).join('') + '</tr>';
  }

  var state = normalizeState(BASE_STATE);
  var lastResult = null;

  function readInputs() {
    state.basis = $('basis') ? $('basis').value : state.basis;
    state.decile = iint($('decile') ? $('decile').value : state.decile, 1, 10, 6);
    state.insured = $('insured') ? $('insured').value : state.insured;
    state.monthlyPremium = iint($('monthlyPremium') ? $('monthlyPremium').value : state.monthlyPremium, 0, 1000000000, 0);
    state.general = iint($('general') ? $('general').value : state.general, 0, 100000000000, 0);
    state.nursing = iint($('nursing') ? $('nursing').value : state.nursing, 0, 100000000000, 0);
    state.prepaid = iint($('prepaid') ? $('prepaid').value : state.prepaid, 0, 100000000000, 0);
    return state;
  }

  function writeInputs(s) {
    if ($('basis')) $('basis').value = s.basis;
    if ($('decile')) $('decile').value = String(s.decile);
    if ($('insured')) $('insured').value = s.insured;
    if ($('monthlyPremium')) $('monthlyPremium').value = s.monthlyPremium;
    if ($('general')) $('general').value = s.general;
    if ($('nursing')) $('nursing').value = s.nursing;
    if ($('prepaid')) $('prepaid').value = s.prepaid;
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function loadState() {
    try {
      var t = localStorage.getItem(STORAGE_KEY);
      if (t) return normalizeState(JSON.parse(t));
    } catch (e) {}
    return null;
  }

  function updateDecileOptions() {
    var sel = $('decile');
    if (!sel) return;
    var d = DATA[state.basis];
    for (var i = 0; i < sel.options.length; i++) {
      var dv = i + 1;
      var band = DECILE_TO_BAND[dv];
      sel.options[i].textContent = dv + '분위 (' + BANDS[band].label + ' · ' + BANDS[band].range + ') — ' +
        d.short + ' 일반 ' + fmtWon(d.general[band]) + ' / 요양병원 120일 초과 ' + fmtWon(d.nursing[band]);
    }
  }

  function render() {
    var r = compute(state);
    lastResult = r;
    var d = DATA[r.basis];

    setTxt('resCap', '예상 사후환급금 · ' + r.basisLabel);
    setTxt('resBig', fmtWon(r.refund));
    setTxt('resBadge', r.refund > 0 ? ('환급 대상 — ' + r.bandLabel + ' 상한 ' + fmtWon(r.capApplied) + ' 초과') :
      (r.eligibleBase > 0 ? '환급 없음 — 적용 상한액 이하' : '입력된 본인부담금 없음'));
    setTxt('resSub', '산정 대상 본인부담금 ' + fmtWon(r.eligibleBase) + ' · 적용 상한액 ' + fmtWon(r.capApplied) +
      (r.isNursing ? ' (요양병원 120일 초과)' : ' (일반)') + ' · 최종 본인부담 ' + fmtWon(r.finalBurden) + ' · ' + d.settle);
    setHtml('resMini', [
      { k: '산정 대상 본인부담금', v: fmtWon(r.eligibleBase) },
      { k: '적용 상한액', v: fmtWon(r.capApplied) },
      { k: '최종 본인부담액', v: fmtWon(r.finalBurden) },
      { k: '공단 총부담(사전+사후)', v: fmtWon(r.publicBudget) }
    ].map(function (it) { return '<div><div class="k">' + it.k + '</div><div class="v">' + it.v + '</div></div>'; }).join(''));

    setHtml('statRow', [
      { k: '연간 발생 본인부담금', v: fmtWon(r.incurred) + ' (일반 ' + fmtWon(r.general) + ' + 요양병원 ' + fmtWon(r.nursing) + ')' },
      { k: '사전급여 기적용액 (공단 선지급)', v: fmtWon(r.prepaidApplied) },
      { k: '일반 상한 대비 120일 초과 상한', v: '+' + fmtWon(r.capDiff) + ' (내 구간 ' + r.bandLabel + ')' },
      { k: '일반 상한만 적용 시 환급금', v: fmtWon(r.refundIfGeneral) + ' → 차이 ' + fmtSignedWon(r.refundDiff) + '원' }
    ].map(function (it) { return '<div class="stat"><div class="k">' + it.k + '</div><div class="v sm">' + it.v + '</div></div>'; }).join(''));

    var wb = $('warnBox'), wl = $('warnList');
    if (r.warnings.length) {
      wb.hidden = false;
      wl.innerHTML = r.warnings.map(function (k) { return '<li>' + WARN_TEXT[k] + '</li>'; }).join('');
    } else {
      wb.hidden = true;
      wl.innerHTML = '';
    }

    // 상세 표
    var detail = [
      ['계산 기준', r.basisLabel + ' · ' + d.cpi + ' · 기준일 ' + ASOF],
      ['소득분위', r.decileLabel + ' → ' + r.bandLabel + ' 구간 (' + r.bandRange + ')'],
      ['적용 상한액', fmtWon(r.capApplied) + (r.isNursing ? ' — 요양병원 120일 초과 입원 상한' : ' — 일반(그 밖의 경우) 상한') +
        ' (일반 ' + fmtWon(r.generalCap) + ' / 요양병원 120일 초과 ' + fmtWon(r.nursingCap) + ')'],
      ['일반 의료기관 연간 본인부담금', fmtWon(r.general) + ' (비급여·선별급여 등 제외 금액)'],
      ['요양병원 입원 본인부담금 (120일 초과)', fmtWon(r.nursing) + (r.isNursing ? ' — 같은 해 요양병원 입원일수 120일 초과' : ' — 120일 초과 입원 아님(일반 상한 적용)')],
      ['연간 발생 본인부담금 합계', fmtWon(r.incurred) + ' (일반 ' + fmtWon(r.general) + ' + 요양병원 ' + fmtWon(r.nursing) + ')'],
      ['사전급여 기적용액 (공단이 이미 부담)', r.prepaidApplied > 0 ? '−' + fmtWon(r.prepaidApplied) : '0원'],
      ['상한제 산정 대상 본인부담금', fmtWon(r.eligibleBase)],
      ['예상 사후환급금', 'max(0, ' + fmtWon(r.eligibleBase) + ' − ' + fmtWon(r.capApplied) + ') = ' + fmtWon(r.refund)],
      ['최종 본인부담액', fmtWon(r.finalBurden) + ' (산정 대상 − 예상 환급금)'],
      ['공단 총부담 (사전급여 + 사후환급)', fmtWon(r.publicBudget) + ' (사전 ' + fmtWon(r.prepaidApplied) + ' + 사후 ' + fmtWon(r.refund) + ')'],
      ['120일 초과 상한 비교', '일반 상한만 적용 시 환급 ' + fmtWon(r.refundIfGeneral) + ' → 현재 적용 ' + fmtWon(r.refund) + ' (' + fmtSignedWon(r.refundDiff) + '원), 상한 차이 +' + fmtWon(r.capDiff)],
      ['예상 지급 시기', d.settle],
      ['실손보험·연말정산', '실손보험은 상한제 환급금을 보상하지 않음 · 의료비 세액공제에서 환급금 차감(지출 연도의 수정신고·경정청구)']
    ];
    setHtml('detailBody', detail.map(function (x) { return rowLabel(x); }).join(''));

    // 분위별 표
    var rows = [];
    for (var b = 0; b < 7; b++) {
      var mine = b === r.bandIndex;
      var mark = mine ? ' <strong style="color:#1d4ed8">← 내 구간</strong>' : '';
      rows.push('<tr' + (mine ? ' style="background:#eff6ff"' : '') + '><td><strong>' + BANDS[b].label + '</strong> (' + BANDS[b].range + ')' + mark + '</td>' +
        '<td class="num">' + fmtWon(d.general[b]) + '</td><td class="num">' + fmtWon(d.nursing[b]) + '</td>' +
        '<td class="num">' + fmtWon(DATA.y2025.general[b]) + '</td></tr>');
    }
    setHtml('decileBody', rows.join(''));

    // 보험료 추정 결과 (현재 입력 기준 안내)
    renderEstimate();

    // 차트
    setHtml('chartDecile', renderChartDecile(r));
    setHtml('chartBreak', renderChartBreak(r));
    setHtml('chartNursing', renderChartNursing(r));

    // 프리셋 active 표시
    var btns = document.querySelectorAll('.btn-preset');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
  }

  function renderEstimate(msg) {
    var el = $('estResult');
    if (!el) return;
    var e = estimateBand(state.insured, state.monthlyPremium, state.basis);
    var d = DATA[state.basis];
    var insLabel = state.insured === 'regional' ? '지역가입자(세대 보험료)' : '직장가입자·피부양자(본인 부담 보험료)';
    var yearName = PRETTY_YEAR[e.yearUsed];
    var txt = '월 ' + fmtWon(state.monthlyPremium) + ' (' + insLabel + ') → ' + yearName + ' 기준보험료 구간 ' +
      e.bandLabel + ' → ' + e.decile + '분위로 선택하면 ' + d.short + ' 일반 상한 ' + fmtWon(d.general[e.bandIndex]) +
      ' / 요양병원 120일 초과 ' + fmtWon(d.nursing[e.bandIndex]) + '입니다. ';
    if (!e.exact) {
      txt += '※ ' + d.short + ' 진료분 기준보험료 구간은 아직 고시 전이라, 가장 최근 공표된 ' + yearName +
        ' 구간(고시 ' + (e.yearUsed === 'y2025' ? '제2026-126호' : '제2025-90호') + ')으로 추정한 참고값입니다.';
    } else {
      txt += '※ ' + yearName + ' 진료분 기준보험료 구간(고시 ' + (e.yearUsed === 'y2025' ? '제2026-126호' : '제2025-90호') + ')에 해당합니다.';
    }
    if (msg) txt = msg + ' ' + txt;
    el.textContent = txt;
  }
  var PRETTY_YEAR = { y2025: '2025년 진료분', y2024: '2024년 진료분', y2026: '2026년 진료분' };

  function applyEstimate() {
    state.insured = $('insured') ? $('insured').value : state.insured;
    state.monthlyPremium = iint($('monthlyPremium') ? $('monthlyPremium').value : 0, 0, 1000000000, 0);
    var e = estimateBand(state.insured, state.monthlyPremium, state.basis);
    state.decile = e.decile;
    if ($('decile')) $('decile').value = String(e.decile);
    render();
    saveState();
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    state = normalizeState(p);
    writeInputs(state);
    updateDecileOptions();
    render();
    saveState();
  }

  function csvDownload() {
    if (!lastResult) return;
    var csv = buildCsv(lastResult, state);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '본인부담상한제_환급금_' + lastResult.basis + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function fallbackCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  function copySummary() {
    if (!lastResult) return;
    var txt = summaryText(lastResult);
    var msg = $('copyMsg');
    function done(ok) {
      if (msg) {
        msg.textContent = ok ? '결과 요약을 복사했습니다.' : '복사에 실패했습니다. 결과 표를 직접 선택해 복사하세요.';
        setTimeout(function () { msg.textContent = ''; }, 2600);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { fallbackCopy(txt); done(true); });
    } else {
      fallbackCopy(txt);
      done(true);
    }
  }

  function init() {
    var saved = loadState();
    state = saved || normalizeState(BASE_STATE);
    writeInputs(state);
    updateDecileOptions();

    var tool = $('calcTool');
    if (tool) {
      tool.addEventListener('input', function (ev) {
        if (ev.target && ev.target.id && ev.target.id !== 'insured' && ev.target.id !== 'monthlyPremium') {
          readInputs(); render(); saveState();
        } else {
          readInputs(); renderEstimate(); saveState();
        }
      });
      tool.addEventListener('change', function () {
        readInputs(); updateDecileOptions(); render(); saveState();
      });
    }
    var estBtn = $('estBtn');
    if (estBtn) estBtn.addEventListener('click', applyEstimate);

    var chips = document.querySelectorAll('.qchip');
    for (var i = 0; i < chips.length; i++) {
      (function (b) {
        b.addEventListener('click', function () {
          var t = $(b.getAttribute('data-target'));
          var v = b.getAttribute('data-val');
          if (t) { t.value = v === 'cap' ? String(DATA[state.basis].general[DECILE_TO_BAND[state.decile]]) : v; }
          readInputs(); render(); saveState();
        });
      })(chips[i]);
    }
    var presets = document.querySelectorAll('.btn-preset');
    for (var j = 0; j < presets.length; j++) {
      (function (b) {
        b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
      })(presets[j]);
    }
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { try { localStorage.removeItem(STORAGE_KEY); } catch (e) {} applyPreset('p1'); });
    if ($('csvBtn')) $('csvBtn').addEventListener('click', csvDownload);
    if ($('copyBtn')) $('copyBtn').addEventListener('click', copySummary);
    if ($('printBtn')) $('printBtn').addEventListener('click', function () { window.print(); });

    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.OOP = {
    VERSION: VERSION,
    ASOF: ASOF,
    BANDS: BANDS,
    DECILE_TO_BAND: DECILE_TO_BAND,
    DATA: DATA,
    PREMIUM_BOUNDS: PREMIUM_BOUNDS,
    BASE_STATE: BASE_STATE,
    PRESETS: PRESETS,
    WARN_TEXT: WARN_TEXT,
    normalizeState: normalizeState,
    estimateBand: estimateBand,
    compute: compute,
    buildCsv: buildCsv,
    summaryText: summaryText
  };
})(typeof window !== 'undefined' ? window : this);
