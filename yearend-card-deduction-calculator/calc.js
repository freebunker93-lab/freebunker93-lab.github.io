/* 2026 연말정산 신용카드·체크카드·현금영수증 소득공제 & 연말 소비 황금비율 계산기
   근거(1차 출처):
     - 조세특례제한법 제126조의2(신용카드 등 사용금액에 대한 소득공제) [법률 제21467호, 시행 2026. 9. 18.]
       · 제1항: 2028. 12. 31.까지 사용분, 총급여액의 100분의 25(최저사용금액) 초과분부터 공제, 국외 사용분 제외
       · 제2항: 신용카드 15%(제5호) · 직불·선불·현금영수증 30%(제4호) · 문화체육 30%(제3호, 총급여 7천만원 이하)
                · 전통시장 40%(제1호) · 대중교통 40%(제2호), 제6호 가·나·다목의 최저사용금액 차감
                · 제7호(소비증가분 10%)는 "2024년 과세연도 한정" → 2026년 귀속에는 적용 없음
       · 제10항: 한도 연 250만원(총급여 7천만원 이하 300만원), 자녀등 1명 350만·2명 이상 400만원
                (총급여 7천만원 초과는 275만·300만원) [개정 2025. 12. 23.]
       · 제11항: 한도 초과액과 ①전통시장·대중교통(+총급여 7천만원 이하 문화체육) 공제액 합계
                (연 200만원, 7천만원 이하 300만원) ②제2항제7호 금액(연 100만원, 2024년 한정) 중 작은 금액 추가
     - 조세특례제한법 시행령 제121조의2 제18항: '자녀등' = 20세 이하 직계비속(입양자·위탁아동 포함,
       장애인은 나이 제한 없음)으로 소득금액 합계 100만원(근로소득만 있으면 총급여 500만원) 이하이고
       다른 거주자의 기본공제를 받지 않는 사람 [2026. 2. 27. 신설]
     - 국세청 「연말정산 종합 안내 — 신용카드 등 소득공제」 공제대상금액 ①~⑦ 산식·문화체육 범위
     - 국세청 「2025년 귀속 연말정산 세액계산 및 지급명세서 제출 방법 안내」 카드 소득공제 계산사례
       (총급여 6,800만원·사용액 4,300만원 → 공제가능 635만원, 기본 300만 + 추가 300만 = 600만원)
*/
(function () {
  'use strict';

  var RATE_CREDIT = 0.15;       // 신용카드사용분 15%
  var RATE_DEBIT = 0.30;        // 직불·선불·현금영수증 30%
  var RATE_CULTURE = 0.30;      // 문화체육사용분 30% (총급여 7천만원 이하만 별도)
  var RATE_MARKET = 0.40;       // 전통시장 40%
  var RATE_TRANSIT = 0.40;      // 대중교통 40%
  var THRESHOLD = 0.25;         // 최저사용금액 = 총급여액의 25%
  var GROSS_CUT = 70000000;     // 총급여 7천만원 기준

  var BRACKETS = [
    { rate: 0.06, label: '1,400만원 이하' },
    { rate: 0.15, label: '1,400만원 초과 ~ 5,000만원' },
    { rate: 0.24, label: '5,000만원 초과 ~ 8,800만원' },
    { rate: 0.35, label: '8,800만원 초과 ~ 1.5억원' },
    { rate: 0.38, label: '1.5억원 초과 ~ 3억원' },
    { rate: 0.40, label: '3억원 초과 ~ 5억원' },
    { rate: 0.42, label: '5억원 초과 ~ 10억원' },
    { rate: 0.45, label: '10억원 초과' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function manwon(n) {
    var v = Math.round((n || 0) / 10000);
    return v.toLocaleString('ko-KR') + '만원';
  }

  function el(id) { return document.getElementById(id); }

  function num(id) {
    var e = el(id);
    if (!e) return 0;
    var raw = String(e.value || '').replace(/[^0-9]/g, '');
    if (raw === '') return 0;
    var n = parseInt(raw, 10);
    return isNaN(n) ? 0 : n;
  }

  function comma(v) {
    return String(v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ── 근로소득공제 (소득세법 제47조) — 한계세율 추정용 ───────────────── */
  function earnedIncomeDeduction(gross) {
    if (gross <= 0) return 0;
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(floorWon(d), 20000000);
  }

  /* ── 기본 공제한도 (제126조의2 제10항) ─────────────────────────────── */
  function baseLimit(gross, children) {
    var over = gross > GROSS_CUT;
    var n = children >= 2 ? 2 : (children === 1 ? 1 : 0);
    if (!over) {
      if (n === 0) return 3000000;
      if (n === 1) return 3500000;
      return 4000000;
    }
    if (n === 0) return 2500000;
    if (n === 1) return 2750000;
    return 3000000;
  }

  /* ── 추가공제 한도 (제11항 제1호) ─────────────────────────────────── */
  function extraCap(gross) {
    return gross > GROSS_CUT ? 2000000 : 3000000;
  }

  /* ── 핵심 계산 ─────────────────────────────────────────────────────── */
  function compute(inp) {
    var gross = inp.gross || 0;
    var credit = inp.credit || 0;
    var debit = inp.debit || 0;
    var market = inp.market || 0;
    var transit = inp.transit || 0;
    var culture = inp.culture || 0;
    var children = inp.children || 0;

    var overCut = gross > GROSS_CUT;
    var lowLimit = floorWon(gross * THRESHOLD);

    // 총급여 7천만원 초과자는 문화체육 30% 구분이 없어 결제수단(15%·30%)으로 흡수된다.
    var cultureApplied = overCut ? 0 : culture;
    var cultureToCredit = overCut && inp.cultureBy === 'credit' ? culture : 0;
    var cultureToDebit = overCut && inp.cultureBy !== 'credit' ? culture : 0;

    var creditBase = credit + cultureToCredit;
    var debitBase = debit + cultureToDebit;

    var totalUse = credit + debit + market + transit + culture;

    var p1 = floorWon(creditBase * RATE_CREDIT);
    var p2 = floorWon(debitBase * RATE_DEBIT);
    var p3 = floorWon(cultureApplied * RATE_CULTURE);
    var p4 = floorWon(market * RATE_MARKET);
    var p5 = floorWon(transit * RATE_TRANSIT);
    var sumParts = p1 + p2 + p3 + p4 + p5;

    // 제2항제6호 — 최저사용금액 차감 (가목/나목/다목)
    var subMode = 'none';
    var subAmt = 0;
    var belowThreshold = totalUse <= lowLimit && totalUse > 0;
    if (totalUse === 0) {
      subMode = 'none'; subAmt = 0;
    } else if (totalUse <= lowLimit) {
      subMode = 'below'; subAmt = 0;
    } else if (lowLimit <= creditBase) {
      subMode = 'ga'; subAmt = floorWon(lowLimit * RATE_CREDIT);
    } else if (lowLimit <= creditBase + debitBase + cultureApplied) {
      subMode = 'na';
      subAmt = floorWon(creditBase * RATE_CREDIT) + floorWon((lowLimit - creditBase) * RATE_DEBIT);
    } else {
      subMode = 'da';
      var rest = lowLimit - creditBase - debitBase - cultureApplied;
      subAmt = floorWon(creditBase * RATE_CREDIT)
        + floorWon((debitBase + cultureApplied) * RATE_DEBIT)
        + floorWon(rest * RATE_MARKET);
    }

    var rawDeduction = totalUse > lowLimit ? Math.max(0, sumParts - subAmt) : 0;

    var limitBase = baseLimit(gross, children);
    var capExtra = extraCap(gross);
    var baseDeduction = Math.min(rawDeduction, limitBase);
    var excess = Math.max(0, rawDeduction - limitBase);
    var extraEligible = p4 + p5 + (overCut ? 0 : p3);
    var extraDeduction = Math.min(excess, extraEligible, capExtra);
    var totalDeduction = baseDeduction + extraDeduction;

    var earnedIncome = Math.max(0, gross - earnedIncomeDeduction(gross));

    var brackets = BRACKETS.map(function (b) {
      var incomeTax = floorWon(totalDeduction * b.rate);
      var local = floorWon(incomeTax * 0.10);
      return {
        rate: b.rate, label: b.label,
        incomeTax: incomeTax, local: local, total: incomeTax + local
      };
    });

    var estRate = 0.06;
    for (var i = 0; i < BRACKETS.length; i++) {
      var floorVal = [0, 14000000, 50000000, 88000000, 150000000, 300000000, 500000000, 1000000000][i];
      if (earnedIncome > floorVal) estRate = BRACKETS[i].rate;
    }
    var estIdx = 0;
    for (var j = 0; j < BRACKETS.length; j++) { if (BRACKETS[j].rate === estRate) estIdx = j; }
    var estSaving = brackets[estIdx];

    return {
      gross: gross, children: children > 1 ? 2 : children,
      lowLimit: lowLimit, totalUse: totalUse,
      credit: credit, debit: debit, market: market, transit: transit, culture: culture,
      overCut: overCut,
      cultureApplied: cultureApplied,
      creditBase: creditBase, debitBase: debitBase,
      p1: p1, p2: p2, p3: p3, p4: p4, p5: p5, sumParts: sumParts,
      subMode: subMode, subAmt: subAmt, belowThreshold: belowThreshold,
      rawDeduction: rawDeduction,
      baseLimit: limitBase, baseDeduction: baseDeduction,
      excess: excess, extraEligible: extraEligible, extraCap: capExtra, extraDeduction: extraDeduction,
      totalDeduction: totalDeduction,
      earnedIncome: earnedIncome,
      brackets: brackets, estRate: estRate, estSaving: estSaving
    };
  }

  /* ── 시뮬레이션: 남은 기간 100만원을 어디에 쓸까 ───────────────────── */
  function simulate(r) {
    var CH = [
      { key: 'credit', label: '신용카드', rate: RATE_CREDIT },
      { key: 'debit', label: '체크카드·현금영수증', rate: RATE_DEBIT },
      { key: 'market', label: '전통시장', rate: RATE_MARKET },
      { key: 'transit', label: '대중교통', rate: RATE_TRANSIT }
    ];
    var amount = 1000000;
    var base = r.totalDeduction;
    return CH.map(function (c) {
      var inp = {
        gross: r.gross, credit: r.credit, debit: r.debit, market: r.market,
        transit: r.transit, culture: r.culture, children: r.children,
        cultureBy: r._cultureBy || 'debit'
      };
      inp[c.key] = (inp[c.key] || 0) + amount;
      var after = compute(inp);
      var delta = after.totalDeduction - base;
      var incomeTax = floorWon(delta * r.estRate);
      return {
        key: c.key, label: c.label, rate: c.rate, amount: amount,
        delta: delta, saving: incomeTax + floorWon(incomeTax * 0.10),
        afterTotal: after.totalDeduction
      };
    });
  }

  /* ── 화면 렌더 ─────────────────────────────────────────────────────── */
  function modeText(mode) {
    if (mode === 'ga') return '가목 · 최저사용금액 ≦ 신용카드사용분 → 최저사용금액 × 15%';
    if (mode === 'na') return '나목 · 신용카드사용분 < 최저사용금액 ≦ 신용 + 직불등 + 문화체육 → 부족분 × 30%';
    if (mode === 'da') return '다목 · 신용 + 직불등 + 문화체육 < 최저사용금액 → 넘는 부족분 × 40%';
    if (mode === 'below') return '최저사용금액 미달 → 공제 0원';
    return '사용액이 없습니다';
  }

  function render() {
    var inp = readInputs();
    var r = compute(inp);
    r._cultureBy = inp.cultureBy;

    el('lowLimit').textContent = won(r.lowLimit);
    el('useTotal').textContent = won(r.totalUse);

    var gap = Math.max(0, r.lowLimit - r.totalUse);
    var lowNote = gap > 0
      ? '총급여 25%까지 ' + won(gap) + ' 부족 — 이 상태로는 카드 소득공제 0원'
      : '총급여 25% 문턱 통과 (초과 ' + won(r.totalUse - r.lowLimit) + ')';
    el('lowLimitNote').textContent = lowNote;
    el('lowLimitNote').className = 'limit-detail ' + (gap > 0 ? 'warn' : 'ok');

    el('limitBase').textContent = won(r.baseLimit);
    el('limitBaseNote').textContent = r.gross > GROSS_CUT
      ? '총급여 7천만원 초과 · 자녀등 ' + (r.children === 2 ? '2명 이상' : r.children === 1 ? '1명' : '없음')
      : '총급여 7천만원 이하 · 자녀등 ' + (r.children === 2 ? '2명 이상' : r.children === 1 ? '1명' : '없음');
    el('extraCap').textContent = won(r.extraCap);
    if (el('estRateCell')) el('estRateCell').textContent = Math.round(r.estRate * 100) + '%';

    el('bigDeduction').textContent = won(r.totalDeduction);
    el('bigSub').textContent = r.totalDeduction > 0
      ? '소득공제 ' + won(r.totalDeduction) + ' · 추정 한계세율 ' + Math.round(r.estRate * 100) + '% 기준 예상 절세 '
        + won(r.estSaving.total) + ' (지방소득세 포함)'
      : (r.totalUse === 0 ? '카드 사용액을 입력하면 바로 계산됩니다.'
        : '최저사용금액(총급여 25%)을 넘지 못해 소득공제가 0원입니다.');

    el('miniBase').textContent = won(r.baseDeduction);
    el('miniExtra').textContent = won(r.extraDeduction);
    el('miniEligible').textContent = won(r.rawDeduction);
    el('miniSaving').textContent = won(r.estSaving.total);

    // 상세 표
    var rows = [
      ['신용카드사용분 × 15%', r.creditBase, '15%', r.p1, r.overCut ? '총급여 7천만원 초과 — 문화체육 사용분 포함' : ''],
      ['체크카드·현금영수증(직불·선불) × 30%', r.debitBase, '30%', r.p2, r.overCut ? '문화체육 사용분 포함' : ''],
      ['문화체육(도서·공연·박물관·미술관·영화관·수영장·체력단련장) × 30%', r.cultureApplied, '30%', r.p3,
        r.overCut ? '총급여 7천만원 초과 — 별도 30% 구분 없음' : '총급여 7천만원 이하만'],
      ['전통시장 × 40%', r.market, '40%', r.p4, '추가공제 대상'],
      ['대중교통 × 40%', r.transit, '40%', r.p5, '추가공제 대상(택시 제외)']
    ];
    var html = '';
    rows.forEach(function (row) {
      html += '<tr><td>' + row[0] + '</td><td class="num">' + won(row[1]) + '</td><td class="num">' + row[2]
        + '</td><td class="num">' + won(row[3]) + '</td><td class="muted">' + row[4] + '</td></tr>';
    });
    html += '<tr class="total-row"><td>①~⑤ 합계</td><td class="num">' + won(r.totalUse) + '</td><td class="num">—</td><td class="num">'
      + won(r.sumParts) + '</td><td class="muted">공제율을 곱한 금액의 합</td></tr>';
    html += '<tr><td>⑥ 최저사용금액 차감</td><td class="num">' + won(r.lowLimit) + '</td><td class="num">—</td><td class="num">−'
      + won(r.subAmt) + '</td><td class="muted">' + modeText(r.subMode) + '</td></tr>';
    html += '<tr class="total-row"><td>공제대상금액 (①~⑤ − ⑥)</td><td class="num">—</td><td class="num">—</td><td class="num">'
      + won(r.rawDeduction) + '</td><td class="muted">한도 적용 전</td></tr>';
    html += '<tr><td>기본한도 적용</td><td class="num">—</td><td class="num">—</td><td class="num">' + won(r.baseDeduction)
      + '</td><td class="muted">한도 ' + won(r.baseLimit) + ' (제10항)</td></tr>';
    html += '<tr><td>추가공제 (한도 초과분)</td><td class="num">—</td><td class="num">—</td><td class="num">' + won(r.extraDeduction)
      + '</td><td class="muted">min(초과 ' + won(r.excess) + ', 전통시장·대중교통 등 ' + won(r.extraEligible) + ', 한도 ' + won(r.extraCap) + ')</td></tr>';
    html += '<tr class="total-row"><td><strong>최종 소득공제액</strong></td><td class="num">—</td><td class="num">—</td><td class="num"><strong>'
      + won(r.totalDeduction) + '</strong></td><td class="muted">근로소득금액에서 공제</td></tr>';
    el('detailBody').innerHTML = html;

    // 진단 배지
    var verdict = el('verdict');
    if (r.totalUse === 0) {
      verdict.className = 'verdict';
      verdict.innerHTML = '<strong>카드 사용액을 입력하세요.</strong> 연간 사용액이 총급여의 25%를 넘어야 소득공제가 시작됩니다.';
    } else if (r.belowThreshold) {
      var gapV = Math.max(0, r.lowLimit - r.totalUse);
      verdict.className = 'verdict warn';
      verdict.innerHTML = gapV > 0
        ? '<strong>아직 문턱 전입니다.</strong> ' + won(gapV)
          + '을 더 쓰면 문턱을 넘고, 그때부터 초과분에 공제율이 적용됩니다. 문턱을 못 넘으면 공제는 0원입니다.'
        : '<strong>정확히 문턱과 같은 금액입니다.</strong> 최저사용금액을 <strong>초과</strong>해야 공제가 시작되므로 지금은 0원입니다. 1원이라도 더 쓰면 그 초과분부터 공제율이 적용됩니다.';
    } else if (r.rawDeduction < r.baseLimit) {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>기본한도가 남아 있습니다.</strong> 공제대상금액 ' + won(r.rawDeduction) + ' / 기본한도 '
        + won(r.baseLimit) + ' — 한도까지 ' + won(r.baseLimit - r.rawDeduction)
        + ' 여유가 있어 남은 기간 체크카드·현금영수증(30%)으로 채우면 공제가 늘어납니다.';
    } else {
      verdict.className = 'verdict ok';
      verdict.innerHTML = '<strong>기본한도를 모두 채웠습니다.</strong> 추가로는 전통시장·대중교통'
        + (r.overCut ? '' : '·문화체육') + ' 공제액 안에서 ' + won(Math.max(0, r.extraCap - r.extraDeduction))
        + '까지 더 받을 수 있습니다.';
    }

    // 한계세율 구간별 절세액
    var bhtml = '';
    r.brackets.forEach(function (b) {
      var mine = Math.abs(b.rate - r.estRate) < 1e-9;
      bhtml += '<tr' + (mine ? ' class="total-row"' : '') + '><td>' + Math.round(b.rate * 100) + '%'
        + (mine ? ' <span class="chip-mini">내 구간 추정</span>' : '') + '</td><td class="num">' + b.label
        + '</td><td class="num">' + won(b.incomeTax) + '</td><td class="num">' + won(b.local)
        + '</td><td class="num"><strong>' + won(b.total) + '</strong></td></tr>';
    });
    el('bracketBody').innerHTML = bhtml;
    el('bracketNote').textContent = '총급여에서 근로소득공제를 뺀 근로소득금액 ' + won(r.earnedIncome)
      + ' 기준으로 가장 높은 구간(최대 ' + Math.round(r.estRate * 100) + '%)을 표시했습니다. '
      + '실제 한계세율은 인적공제·연금보험료공제 등 다른 소득공제를 뺀 과세표준으로 정해지므로 이보다 낮을 수 있습니다.';

    // 시뮬레이션
    var sim = simulate(r);
    var shtml = '';
    var best = 0;
    sim.forEach(function (s, idx) { if (s.delta > sim[best].delta) best = idx; });
    var bestDelta = sim[best].delta;
    var bestLabels = [];
    sim.forEach(function (s) { if (s.delta === bestDelta && bestDelta > 0) bestLabels.push(s.label); });
    sim.forEach(function (s) {
      shtml += '<tr><td>' + s.label + ' <span class="muted">(' + Math.round(s.rate * 100) + '%)</span></td>'
        + '<td class="num">' + won(s.amount) + '</td><td class="num">+' + won(s.delta) + '</td><td class="num">'
        + '+' + won(s.saving) + '</td><td class="num">' + won(s.afterTotal)
        + (s.delta === bestDelta && bestDelta > 0 ? ' <span class="chip-mini">가장 유리</span>' : '') + '</td></tr>';
    });
    el('simBody').innerHTML = shtml;

    // 황금비율 안내
    var g = [];
    if (r.totalUse === 0) {
      g.push('<li>카드 사용액을 입력하면 <strong>남은 연말 소비를 어디에 써야 하는지</strong> 바로 안내해 드립니다.</li>');
    } else {
      if (r.belowThreshold) {
        var gapT = r.lowLimit - r.totalUse;
        g.push('<li><strong>1단계 — 문턱 채우기.</strong> ' + (gapT > 0
          ? '총급여 25%인 ' + won(r.lowLimit) + '까지 ' + won(gapT) + ' 남았습니다. '
          : '사용액이 최저사용금액과 정확히 같습니다(초과분 0원). ')
          + '문턱을 넘기 전까지는 어떤 결제수단으로 써도 소득공제가 0원입니다. '
          + '남은 금액은 <strong>체크카드·현금영수증</strong>으로 채우면 문턱을 넘는 순간부터 30%가 적용됩니다.</li>');
      }
      if (r.rawDeduction < r.baseLimit) {
        var needDebit = Math.ceil((r.baseLimit - r.rawDeduction) / RATE_DEBIT);
        var needCredit = Math.ceil((r.baseLimit - r.rawDeduction) / RATE_CREDIT);
        g.push('<li><strong>2단계 — 기본한도 채우기.</strong> 기본한도 ' + won(r.baseLimit) + ' 중 ' + won(r.baseLimit - r.rawDeduction)
          + '이 비어 있습니다. 체크카드·현금영수증(30%)으로 약 ' + won(needDebit) + ', 신용카드(15%)로는 약 ' + won(needCredit)
          + '을 더 써야 이 한도를 다 채웁니다. 같은 지출이면 <strong>체크카드·현금영수증이 절반의 사용액으로 같은 공제</strong>를 만듭니다.</li>');
      } else {
        g.push('<li><strong>2단계 — 기본한도 소진.</strong> 기본한도 ' + won(r.baseLimit) + '을 이미 다 채웠습니다. '
          + '일반 신용카드·체크카드로 더 써도 공제는 늘지 않습니다.</li>');
        var extraRoom = Math.max(0, r.extraCap - r.extraDeduction);
        if (extraRoom > 0) {
          g.push('<li><strong>3단계 — 추가공제 여지.</strong> 전통시장·대중교통' + (r.overCut ? '' : '·문화체육')
            + '으로 최대 ' + won(Math.floor(extraRoom / RATE_MARKET)) + '을 더 쓰면 추가공제 ' + won(extraRoom)
            + '이 늘어납니다(연 ' + won(r.extraCap) + ' 한도).</li>');
        } else {
          g.push('<li><strong>3단계 — 한도 전부 소진.</strong> 추가공제 한도(' + won(r.extraCap) + ')까지 다 채워 '
            + '2026년 카드 소득공제는 최대치입니다. 남은 지출은 세액공제 항목(연금저축·의료비·교육비 등)으로 돌리는 편이 유리합니다.</li>');
        }
      }
      var bestS = sim[best];
      if (bestS.delta > 0) {
        g.push('<li><strong>지금 100만원을 더 쓴다면</strong> — ' + bestLabels.join('·') + '이 가장 유리합니다(공제 +' + won(bestS.delta)
          + ', 추정 절세 +' + won(bestS.saving) + '). 다만 실제 소비를 늘리는 것이 목적이 아니라, <strong>이미 쓸 돈의 결제수단만 바꾸는 것</strong>이 절세의 핵심입니다.</li>');
      } else {
        g.push('<li><strong>지금 100만원을 더 써도</strong> 카드 소득공제는 늘지 않습니다(한도 소진). 소비를 늘리지 마세요.</li>');
      }
      g.push('<li><strong>12월 31일 결제분까지</strong> 2026년 사용액에 들어갑니다. 취소·환불되면 사용액에서 빠지므로 연초에 정산되는 건도 확인하세요.</li>');
    }
    el('goldenList').innerHTML = g.join('');
  }

  function readInputs() {
    var cultureBy = el('cultureBy') ? el('cultureBy').value : 'debit';
    var children = el('children') ? parseInt(el('children').value, 10) : 0;
    if (isNaN(children)) children = 0;
    return {
      gross: num('gross'), credit: num('credit'), debit: num('debit'),
      market: num('market'), transit: num('transit'), culture: num('culture'),
      children: children, cultureBy: cultureBy
    };
  }

  function bindMoneyInputs() {
    var inputs = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('blur', function () {
        if (inp.value.trim() === '') { inp.value = '0'; render(); return; }
        inp.value = comma(inp.value);
        render();
      });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos !== null) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) { }
        }
        render();
      });
    });
    ['children', 'cultureBy'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
    });
  }

  function bindChips() {
    var chips = document.querySelectorAll('.chip[data-fill]');
    Array.prototype.forEach.call(chips, function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        render();
      });
    });
    var reset = el('resetBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        var moneyInputs = document.querySelectorAll('input.money-input');
        Array.prototype.forEach.call(moneyInputs, function (inp) {
          inp.value = inp.getAttribute('data-default') || '0';
        });
        if (el('children')) el('children').value = '0';
        if (el('cultureBy')) el('cultureBy').value = 'debit';
        render();
      });
    }
  }

  function init() {
    bindMoneyInputs();
    bindChips();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__cardCalc = {
    compute: compute, readInputs: readInputs, simulate: simulate,
    baseLimit: baseLimit, extraCap: extraCap, earnedIncomeDeduction: earnedIncomeDeduction,
    BRACKETS: BRACKETS
  };
})();
