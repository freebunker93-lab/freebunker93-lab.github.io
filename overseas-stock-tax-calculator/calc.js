/*!
 * 2026~2027 해외주식 양도소득세 & 250만 원 기본공제·손익통산 계산기 (웹도구 49호)
 * 순수 JS 엔진(OSTC) + UI. 외부 요청·라이브러리 0.
 *
 * 1차 출처 기준일: 2026-12-30 (KST)
 *  - 소득세법 [시행 2026. 1. 1.] [법률 제21221호, 2025. 12. 23.]
 *      · 제94조①3호다목 외국법인 발행·외국 시장 상장 주식등 = 양도소득
 *      · 제103조①2호 국내·국외 주식 양도소득 합산 연 250만원 기본공제 1회(주식 소득별)
 *      · 제104조①12호 국외주식 세율: 중소기업 주식등 10% / 그 밖의 주식등 20% (3억 초과 25% 구간 없음)
 *      · 제105조① 제94조①3호다목(국외주식)은 예정신고 제외 → 제110조① 확정신고 5.1~5.31
 *      · 제118조②·제118조의4·제118조의6 국외주식 양도소득 계산·필요경비·외국납부세액공제 준용
 *      · 제50조①2·3호 기본공제 부양가족 소득금액 합계 100만원 이하
 *  - 소득세법 시행령 제162조⑤ 취득시기 불분명 → 선입선출법 (국제세원-229 이동평균법 허용)
 *  - 지방세법 제103조의3①12호 국외주식 개인지방소득세 20/1000 = 2% (국세의 10%)
 *  - 국세청 「2026년 신고안내 해외주식과 세금(개인투자자용)」(2026.5): 결제일 환율, 선입선출·이동평균,
 *      국내·국외 주식 손익통산, 국내·국외 합산 250만원, 20% 세율(중소내국법인 해외상장 10%)
 *  - 국세청 보도자료(2026.5.4): 무신고 가산세 20%, 납부지연 0.022%/일, 1,000만원 초과 분납
 *  - SEC Investor Bulletin T+1(2024.3.27, 2024.5.28. 시행) · NYSE 2026.12.24 조기폐장·12.25 휴장·2027.1.1 휴장
 *  - SEC Section 31 수수료 $20.60/백만(2026.4.4.~, FY2026) · FINRA TAF $0.000195/주·최대 $9.79
 *      (2026.10.1.~12.31. 한시 $0.00, 2027.1.1. 재개 — SR-FINRA-2026-021)
 *  - 서울외국환중개 매매기준율 2026-12-30 USD 1,332.80 · JPY 100엔 824.50 · EUR 1,428.81(12-28 고시)
 *  - 국민건강보험법 시행령 제41조① 보수 외 소득 = 이자·배당·사업·근로·연금·기타소득(양도소득 제외)
 */
(function (root) {
  'use strict';

  var CONST = {
    VERSION: '1.0.0',
    BASE_DATE: '2026-12-30',
    EXEMPTION: 2500000,        // 양도소득 기본공제 (주식 소득별 연 250만원, 국내·국외 합산 1회)
    NATIONAL_RATE: 20,          // 국외주식 그 밖의 주식등 20% (소득세법 제104조①12호 나목)
    LOCAL_OF_NATIONAL: 10,      // 개인지방소득세 = 국세의 10% → 과세표준의 2%
    MAX_ROWS: 20,
    FILING_FROM: '2027-05-01',
    FILING_TO: '2027-05-31',    // 2026년 귀속 확정신고 (2027-05-31 월요일)
    PENALTY_NOFILE: 0.20,       // 무신고 가산세 20%
    PENALTY_LATE_DAILY: 0.00022, // 납부지연 1일 0.022%
    SEC_FEE_PER_MILLION: 20.60, // USD, 2026-04-04~
    TAF_PER_SHARE: 0.000195,    // USD/주, 2026
    TAF_MAX: 9.79,
    TAF_PAUSED_FROM: '2026-10-01',
    TAF_PAUSED_TO: '2026-12-31',
    FX_PRESET: { USD: 1332.80, JPY: 8.245, EUR: 1428.81, KRW: 1 },
    CUR_LABEL: { USD: 'USD', JPY: 'JPY', EUR: 'EUR', KRW: 'KRW' },
    CUR_UNIT: { USD: '원/$', JPY: '원/¥', EUR: '원/€', KRW: '원' }
  };

  var PRESETS = {
    p1: {
      label: '미국 빅테크 단타 이익',
      otherIncome: 0,
      rows: [
        { name: '엔비디아(NVDA)', cur: 'USD', buyPrice: 100, buyQty: 100, buyFx: 1350, sellPrice: 150, sellQty: 100, sellFx: 1380, buyFee: 1, sellFee: 1.5 }
      ]
    },
    p2: {
      label: '손익통산 — 이익 2종 + 손실 1종',
      otherIncome: 0,
      rows: [
        { name: '테슬라(TSLA)', cur: 'USD', buyPrice: 200, buyQty: 50, buyFx: 1300, sellPrice: 260, sellQty: 50, sellFx: 1300, buyFee: 0, sellFee: 0 },
        { name: '애플(AAPL)', cur: 'USD', buyPrice: 150, buyQty: 50, buyFx: 1300, sellPrice: 210, sellQty: 50, sellFx: 1300, buyFee: 0, sellFee: 0 },
        { name: '보잉(BA)', cur: 'USD', buyPrice: 200, buyQty: 50, buyFx: 1300, sellPrice: 154, sellQty: 50, sellFx: 1300, buyFee: 0, sellFee: 0 }
      ]
    },
    p3: {
      label: '250만 원 비과세 딱 맞음',
      otherIncome: 0,
      rows: [
        { name: '원화 예시종목', cur: 'KRW', buyPrice: 10000, buyQty: 1000, buyFx: 1, sellPrice: 12500, sellQty: 1000, sellFx: 1, buyFee: 0, sellFee: 0 }
      ]
    },
    p4: {
      label: '큰 손실 — 이월 안 됨',
      otherIncome: 0,
      rows: [
        { name: '성장주 예시', cur: 'USD', buyPrice: 200, buyQty: 100, buyFx: 1350, sellPrice: 170, sellQty: 100, sellFx: 1400, buyFee: 0, sellFee: 0 }
      ]
    },
    p5: {
      label: '달러 손실 · 원화 이익(환율 상승)',
      otherIncome: 0,
      rows: [
        { name: '환율효과 예시', cur: 'USD', buyPrice: 100, buyQty: 100, buyFx: 1200, sellPrice: 90, sellQty: 100, sellFx: 1400, buyFee: 0, sellFee: 0 }
      ]
    },
    p6: {
      label: '부분 매도 + 매수 수수료 안분',
      otherIncome: 0,
      rows: [
        { name: '부분매도 예시', cur: 'USD', buyPrice: 100, buyQty: 150, buyFx: 1350, sellPrice: 130, sellQty: 60, sellFx: 1350, buyFee: 3, sellFee: 2 }
      ]
    },
    p7: {
      label: '연말 매도 2종목 (12/29 체결)',
      otherIncome: 0,
      rows: [
        { name: '마이크로소프트(MSFT)', cur: 'USD', buyPrice: 400, buyQty: 20, buyFx: 1330, sellPrice: 450, sellQty: 20, sellFx: 1332.8, buyFee: 0, sellFee: 0 },
        { name: '아마존(AMZN)', cur: 'USD', buyPrice: 200, buyQty: 40, buyFx: 1330, sellPrice: 230, sellQty: 40, sellFx: 1332.8, buyFee: 0, sellFee: 0 }
      ]
    },
    p8: {
      label: '다통화 3종목 (USD·JPY·EUR)',
      otherIncome: 0,
      rows: [
        { name: '엔비디아(NVDA)', cur: 'USD', buyPrice: 100, buyQty: 50, buyFx: 1330, sellPrice: 120, sellQty: 50, sellFx: 1332.8, buyFee: 0, sellFee: 0 },
        { name: '토요타(7203.T)', cur: 'JPY', buyPrice: 2500, buyQty: 200, buyFx: 8.0, sellPrice: 3000, sellQty: 200, sellFx: 8.245, buyFee: 0, sellFee: 0 },
        { name: 'SAP(DE)', cur: 'EUR', buyPrice: 150, buyQty: 40, buyFx: 1400, sellPrice: 160, sellQty: 40, sellFx: 1428.81, buyFee: 0, sellFee: 0 }
      ]
    }
  };

  var STORAGE_KEY = 'ostc49:v1';

  // ───────────── 유틸 ─────────────
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var s = String(v).replace(/,/g, '').trim();
    if (s === '') return 0;
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }
  function isKRW(cur) { return cur === 'KRW'; }
  function roundHalfUp(x) { return x >= 0 ? Math.floor(x + 0.5) : -Math.floor(-x + 0.5); }
  function normCur(c) { return (c === 'KRW' || c === 'JPY' || c === 'EUR' || c === 'USD') ? c : 'USD'; }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }

  // ───────────── 핵심 엔진 ─────────────
  function calcRow(raw, idx) {
    var r = raw || {};
    var cur = normCur(r.cur);
    var buyPrice = num(r.buyPrice), buyQty = num(r.buyQty), buyFx = isKRW(cur) ? 1 : num(r.buyFx);
    var sellPrice = num(r.sellPrice), sellQty = num(r.sellQty), sellFx = isKRW(cur) ? 1 : num(r.sellFx);
    var buyFee = num(r.buyFee), sellFee = num(r.sellFee);
    var name = String(r.name || '').trim();
    var allZero = !name && buyPrice <= 0 && buyQty <= 0 && sellPrice <= 0 && sellQty <= 0 && buyFee <= 0 && sellFee <= 0;
    var out = {
      index: idx, name: name || ('종목 ' + (idx + 1)), cur: cur,
      buyPrice: buyPrice, buyQty: buyQty, buyFx: buyFx,
      sellPrice: sellPrice, sellQty: sellQty, sellFx: sellFx,
      buyFee: buyFee, sellFee: sellFee,
      empty: allZero, valid: false, error: '',
      proceedsKRW: 0, costKRW: 0, buyFeeKRW: 0, sellFeeKRW: 0, feeKRW: 0, gainKRW: 0
    };
    if (allZero) return out;

    // 환율 미입력(0)이면 오류로 표시
    var missingFx = (!isKRW(cur) && (buyFx <= 0 || sellFx <= 0));
    if (missingFx) { out.error = '환율(원/' + cur + ')이 0입니다. 결제일 환율을 입력하세요.'; return out; }
    if (buyQty <= 0 || sellQty <= 0) { out.error = '매수수량과 매도수량은 0보다 커야 합니다.'; return out; }
    if (buyPrice <= 0 || sellPrice <= 0) { out.error = '매수단가와 매도단가는 0보다 커야 합니다.'; return out; }
    if (sellQty > buyQty) { out.error = '매도수량(' + sellQty + ')이 매수수량(' + buyQty + ')보다 많습니다.'; return out; }

    out.valid = true;
    out.proceedsKRW = Math.floor(sellPrice * sellQty * sellFx + 0.5);
    out.costKRW = Math.floor(buyPrice * sellQty * buyFx + 0.5);
    out.buyFeeKRW = Math.floor(buyFee * (sellQty / buyQty) * buyFx + 0.5);
    out.sellFeeKRW = Math.floor(sellFee * sellFx + 0.5);
    out.feeKRW = out.buyFeeKRW + out.sellFeeKRW;
    out.gainKRW = out.proceedsKRW - out.costKRW - out.feeKRW;
    return out;
  }

  // pool(국내외 주식 양도소득금액 합계)에 대한 세액. 원 단위 버림.
  function taxOnPool(pool) {
    var base = Math.max(0, Math.round(pool - CONST.EXEMPTION));
    var national = Math.floor(base * CONST.NATIONAL_RATE / 100);
    var local = Math.floor(national * CONST.LOCAL_OF_NATIONAL / 100);
    return { base: base, national: national, local: local, total: national + local };
  }

  function computeHarvest(pool, loss) {
    var L = Math.max(0, num(loss));
    var before = taxOnPool(pool).total;
    var after = taxOnPool(pool - L).total;
    var lossNeeded = Math.max(0, Math.round(pool - CONST.EXEMPTION));
    return {
      loss: L,
      before: before,
      after: after,
      saving: before - after,
      lossNeeded: lossNeeded,
      unusedLoss: Math.max(0, L - lossNeeded),
      negativePool: Math.max(0, -(pool - L))
    };
  }

  function computeSplit(gainRaw, pctRaw, retRaw) {
    var G = Math.max(0, num(gainRaw));
    var pct = Math.min(100, Math.max(0, num(pctRaw)));
    var ret = Math.min(100, Math.max(-100, num(retRaw)));
    var one = taxOnPool(G);
    var y1 = roundHalfUp(G * pct / 100);
    var rem = G - y1;
    var y2 = Math.max(0, roundHalfUp(rem * (100 + ret) / 100));
    var t1 = taxOnPool(y1);
    var t2 = taxOnPool(y2);
    var splitTotal = t1.total + t2.total;
    return {
      gain: G, pct: pct, ret: ret,
      oneShot: one.total, oneShotNational: one.national, oneShotLocal: one.local,
      y1Gain: y1, y2Gain: y2, y1Tax: t1.total, y2Tax: t2.total, y1Base: t1.base, y2Base: t2.base,
      splitTotal: splitTotal,
      saving: one.total - splitTotal,
      afterOne: G - one.total,
      afterSplit: (y1 + y2) - splitTotal
    };
  }

  function computeAll(input) {
    var inp = input || {};
    var rawRows = Array.isArray(inp.rows) ? inp.rows.slice(0, CONST.MAX_ROWS) : [];
    var rows = [];
    var errors = [];
    var totals = { proceeds: 0, cost: 0, fees: 0, gain: 0, gainSum: 0, lossSum: 0 };
    var validCount = 0;
    for (var i = 0; i < rawRows.length; i++) {
      var r = calcRow(rawRows[i], i);
      rows.push(r);
      if (r.empty) continue;
      if (!r.valid) { errors.push({ index: i, msg: r.error }); continue; }
      validCount++;
      totals.proceeds += r.proceedsKRW;
      totals.cost += r.costKRW;
      totals.fees += r.feeKRW;
      totals.gain += r.gainKRW;
      if (r.gainKRW > 0) totals.gainSum += r.gainKRW; else totals.lossSum += r.gainKRW;
    }
    var otherIncome = Math.round(num(inp.otherIncome));
    var pool = totals.gain + otherIncome;
    var t = taxOnPool(pool);
    var deduction = Math.min(Math.max(pool, 0), CONST.EXEMPTION);
    var harvestLoss = Math.max(0, num(inp.harvest));
    var harvest = computeHarvest(pool, harvestLoss);
    var splitIn = inp.split || {};
    var split = computeSplit(splitIn.gain, splitIn.pct === undefined ? 50 : splitIn.pct, splitIn.ret === undefined ? 0 : splitIn.ret);

    return {
      ok: validCount > 0 || otherIncome !== 0,
      validCount: validCount,
      rowCount: rows.length,
      rows: rows,
      errors: errors,
      otherIncome: otherIncome,
      totals: totals,
      pool: pool,
      deduction: deduction,
      taxableBase: t.base,
      nationalTax: t.national,
      localTax: t.local,
      totalTax: t.total,
      afterTax: pool - t.total,
      effectiveRate: pool > 0 ? t.total / pool : 0,
      taxFreeRoom: Math.max(0, CONST.EXEMPTION - pool),
      lossNeeded: Math.max(0, pool - CONST.EXEMPTION),
      harvest: harvest,
      split: split
    };
  }

  // ───────────── CSV · 요약 텍스트 ─────────────
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  var CSV_HEADER = ['종목명', '통화', '매수단가', '매수수량', '매수환율', '매도단가', '매도수량', '매도환율',
    '매수수수료(통화)', '매도수수료(통화)', '양도가액(원)', '취득가액(원)', '필요경비(원)', '양도차익(원)', '비고'];

  function buildCsv(input) {
    var res = computeAll(input);
    var lines = [];
    lines.push(CSV_HEADER.map(csvCell).join(','));
    res.rows.forEach(function (r) {
      var raw = (input.rows || [])[r.index] || {};
      lines.push([
        r.name, r.cur, raw.buyPrice != null ? raw.buyPrice : '', raw.buyQty != null ? raw.buyQty : '',
        isKRW(r.cur) ? 1 : (raw.buyFx != null ? raw.buyFx : ''),
        raw.sellPrice != null ? raw.sellPrice : '', raw.sellQty != null ? raw.sellQty : '',
        isKRW(r.cur) ? 1 : (raw.sellFx != null ? raw.sellFx : ''),
        raw.buyFee != null ? raw.buyFee : '', raw.sellFee != null ? raw.sellFee : '',
        r.valid ? r.proceedsKRW : '', r.valid ? r.costKRW : '', r.valid ? r.feeKRW : '', r.valid ? r.gainKRW : '',
        r.empty ? '빈 행' : (r.valid ? '계산됨' : r.error)
      ].map(csvCell).join(','));
    });
    lines.push('');
    lines.push('항목,금액(원)');
    lines.push('총 양도가액,' + res.totals.proceeds);
    lines.push('총 취득가액,' + res.totals.cost);
    lines.push('총 필요경비,' + res.totals.fees);
    lines.push('국내 과세대상 주식 양도손익(선택),' + res.otherIncome);
    lines.push('손익통산 금액,' + res.pool);
    lines.push('양도소득 기본공제,' + res.deduction);
    lines.push('과세표준,' + res.taxableBase);
    lines.push('국세(20%),' + res.nationalTax);
    lines.push('지방소득세(국세의 10%),' + res.localTax);
    lines.push('합계 세액,' + res.totalTax);
    lines.push('세후 손익,' + res.afterTax);
    lines.push('기준일,' + CONST.BASE_DATE);
    lines.push('비고,참고용 모의 계산(세무·투자 자문 아님)');
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  }

  function fmtKRW(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function summaryText(input) {
    var r = computeAll(input);
    return [
      '[2026년 귀속 해외주식 양도소득세 예상 — ' + CONST.BASE_DATE + ' 기준]',
      '· 양도가액: ' + fmtKRW(r.totals.proceeds) + '원',
      '· 취득가액: ' + fmtKRW(r.totals.cost) + '원',
      '· 필요경비: ' + fmtKRW(r.totals.fees) + '원',
      '· 국내 과세대상 주식 양도손익(선택): ' + fmtKRW(r.otherIncome) + '원',
      '· 손익통산 금액: ' + fmtKRW(r.pool) + '원',
      '· 양도소득 기본공제: ' + fmtKRW(r.deduction) + '원 (연 250만 원, 국내·국외 합산 1회)',
      '· 과세표준: ' + fmtKRW(r.taxableBase) + '원',
      '· 국세(20%): ' + fmtKRW(r.nationalTax) + '원',
      '· 지방소득세(국세의 10%): ' + fmtKRW(r.localTax) + '원',
      '· 합계 세액(22%): ' + fmtKRW(r.totalTax) + '원',
      '· 세후 손익: ' + fmtKRW(r.afterTax) + '원',
      '· 250만 원 한도로 세금 0원 추가 실현 가능 수익: ' + fmtKRW(r.taxFreeRoom) + '원',
      '※ 참고용 모의 계산이며 세무·투자 자문이 아닙니다. 신고기간 2027.5.1.~5.31. (결제일 기준 귀속).'
    ].join('\n');
  }

  // ───────────── UI ─────────────
  var state = { preset: 'p1', otherIncome: 0, rows: [], harvest: 0, split: { gain: 0, pct: 50, ret: 0 } };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function won(n) { var v = Math.round(n); return v < 0 ? '−' + fmt(-v) + '원' : fmt(v) + '원'; }
  function wonShort(n) {
    var v = Math.abs(n);
    if (v >= 100000000) return (Math.round(n / 1000000) / 100) + '억';
    if (v >= 10000) {
      var m = n / 10000;
      var r = Math.round(m * 10) / 10;
      return (Math.abs(r - Math.round(r)) < 1e-9 ? fmt(Math.round(r)) : r.toFixed(1)) + '만';
    }
    return fmt(n) + '원';
  }
  function fmtRate(r) { return (Math.round(r * 1000) / 10).toFixed(1) + '%'; }

  function defaultStateFromPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    var s = { preset: key in PRESETS ? key : 'p1', otherIncome: p.otherIncome || 0, rows: deepCopy(p.rows), harvest: 0, split: { gain: 0, pct: 50, ret: 0 } };
    var pre = computeAll(s);
    s.split.gain = Math.max(0, pre.pool);
    return s;
  }

  function loadState() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.rows) || !s.rows.length) return null;
      s.rows = s.rows.slice(0, CONST.MAX_ROWS);
      s.otherIncome = num(s.otherIncome);
      s.harvest = Math.max(0, num(s.harvest));
      s.split = s.split || { gain: 0, pct: 50, ret: 0 };
      s.split.gain = Math.max(0, num(s.split.gain));
      s.split.pct = Math.min(100, Math.max(0, num(s.split.pct)));
      s.split.ret = num(s.split.ret);
      if (!(s.preset in PRESETS)) s.preset = '';
      return s;
    } catch (e) { return null; }
  }
  function saveState() {
    try { if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function rowCardHtml(row, idx, total) {
    var cur = normCur(row.cur);
    var unit = CONST.CUR_UNIT[cur];
    var opts = ['USD', 'KRW', 'JPY', 'EUR'].map(function (c) {
      return '<option value="' + c + '"' + (cur === c ? ' selected' : '') + '>' + c + (c === 'USD' ? ' — 미국 달러' : c === 'JPY' ? ' — 일본 엔' : c === 'EUR' ? ' — 유로' : ' — 원화(환율 1)') + '</option>';
    }).join('');
    var dis = isKRW(cur) ? ' disabled' : '';
    var buyFx = isKRW(cur) ? 1 : (row.buyFx == null ? '' : row.buyFx);
    var sellFx = isKRW(cur) ? 1 : (row.sellFx == null ? '' : row.sellFx);
    return '' +
      '<div class="trade-card" data-idx="' + idx + '" id="row' + idx + '">' +
      '  <div class="trade-head"><strong>종목 ' + (idx + 1) + '</strong>' +
      (total > 1 ? '<button type="button" class="chip ghost btn-remove" data-remove="' + idx + '">이 종목 삭제</button>' : '') +
      '</div>' +
      '  <div class="grid2">' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_name">종목명</label>' +
      '      <input id="r' + idx + '_name" data-idx="' + idx + '" data-field="name" type="text" value="' + esc(row.name == null ? '' : row.name) + '" placeholder="예: 엔비디아(NVDA)" /></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_cur">통화</label>' +
      '      <select id="r' + idx + '_cur" data-idx="' + idx + '" data-field="cur">' + opts + '</select>' +
      '      <div class="hint">원화(KRW)는 환율 1로 자동 적용됩니다.</div></div>' +
      '  </div>' +
      '  <div class="grid3">' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_buyPrice">매수 단가 (' + cur + ')</label>' +
      '      <input id="r' + idx + '_buyPrice" data-idx="' + idx + '" data-field="buyPrice" type="number" step="0.0001" min="0" value="' + esc(row.buyPrice == null ? '' : row.buyPrice) + '" /></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_buyQty">매수 수량 (주)</label>' +
      '      <input id="r' + idx + '_buyQty" data-idx="' + idx + '" data-field="buyQty" type="number" step="1" min="0" value="' + esc(row.buyQty == null ? '' : row.buyQty) + '" /></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_buyFx">매수 환율 (' + unit + ')</label>' +
      '      <input id="r' + idx + '_buyFx" data-idx="' + idx + '" data-field="buyFx" type="number" step="0.001" min="0" value="' + esc(buyFx) + '"' + dis + ' />' +
      '      <div class="hint">취득 <strong>결제일</strong> 매매기준율' + (isKRW(cur) ? ' (원화는 1)' : '') + '</div></div>' +
      '  </div>' +
      '  <div class="grid3">' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_sellPrice">매도 단가 (' + cur + ')</label>' +
      '      <input id="r' + idx + '_sellPrice" data-idx="' + idx + '" data-field="sellPrice" type="number" step="0.0001" min="0" value="' + esc(row.sellPrice == null ? '' : row.sellPrice) + '" /></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_sellQty">매도 수량 (주)</label>' +
      '      <input id="r' + idx + '_sellQty" data-idx="' + idx + '" data-field="sellQty" type="number" step="1" min="0" value="' + esc(row.sellQty == null ? '' : row.sellQty) + '" /></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_sellFx">매도 환율 (' + unit + ')</label>' +
      '      <input id="r' + idx + '_sellFx" data-idx="' + idx + '" data-field="sellFx" type="number" step="0.001" min="0" value="' + esc(sellFx) + '"' + dis + ' />' +
      '      <div class="hint">양도(매도) <strong>결제일</strong> 매매기준율' + (isKRW(cur) ? ' (원화는 1)' : '') + '</div></div>' +
      '  </div>' +
      '  <div class="grid2">' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_buyFee">매수 수수료 (' + cur + ')</label>' +
      '      <input id="r' + idx + '_buyFee" data-idx="' + idx + '" data-field="buyFee" type="number" step="0.01" min="0" value="' + esc(row.buyFee == null ? '' : row.buyFee) + '" />' +
      '      <div class="hint">매수 수량 전체에 대해 낸 수수료·제비용 합계(매도 수량 비율만큼 취득가액 산입)</div></div>' +
      '    <div class="field"><label class="lbl" for="r' + idx + '_sellFee">매도 수수료 (' + cur + ')</label>' +
      '      <input id="r' + idx + '_sellFee" data-idx="' + idx + '" data-field="sellFee" type="number" step="0.01" min="0" value="' + esc(row.sellFee == null ? '' : row.sellFee) + '" />' +
      '      <div class="hint">증권사 수수료 + SEC·TAF 등 제비용 합계</div></div>' +
      '  </div>' +
      '</div>';
  }

  function renderRowList() {
    var box = $('rowList');
    box.innerHTML = state.rows.map(function (r, i) { return rowCardHtml(r, i, state.rows.length); }).join('');
    var n = state.rows.length;
    $('addRowBtn').disabled = n >= CONST.MAX_ROWS;
    $('addRowBtn').textContent = n >= CONST.MAX_ROWS ? '최대 20행' : '+ 종목 추가 (' + n + '/' + CONST.MAX_ROWS + ')';
  }

  function syncGlobalInputs() {
    $('otherIncome').value = state.otherIncome;
    $('harvestLoss').value = state.harvest;
    $('splitGain').value = state.split.gain;
    $('splitPct').value = state.split.pct;
    $('splitRet').value = state.split.ret;
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-preset') === state.preset);
    });
  }

  function renderHero(res) {
    if (!res.ok) {
      $('resBig').textContent = '0원';
      $('resSub').textContent = '종목을 입력하면 예상 세액이 표시됩니다.';
      $('resNational').textContent = '-';
      $('resLocal').textContent = '-';
      $('resAfterTax').textContent = '-';
      $('resHero').classList.remove('alt');
      return;
    }
    $('resBig').textContent = won(res.totalTax);
    var sub = res.taxableBase > 0
      ? '과세표준 ' + won(res.taxableBase) + ' × 22% · 손익통산 ' + won(res.pool) + ' − 기본공제 ' + won(res.deduction)
      : (res.pool > 0
        ? '손익통산 ' + won(res.pool) + ' ≤ 기본공제 250만 원 — 낼 세금이 없습니다 (비과세 구간)'
        : '손익통산 ' + won(res.pool) + ' — 손실·비과세 구간, 낼 세금이 없습니다');
    $('resSub').textContent = sub;
    $('resNational').textContent = won(res.nationalTax);
    $('resLocal').textContent = won(res.localTax);
    $('resAfterTax').textContent = won(res.afterTax);
    $('resHero').classList.toggle('alt', res.totalTax === 0);
  }

  function renderRowTable(res) {
    var html = '';
    res.rows.forEach(function (r) {
      if (r.empty) return;
      if (!r.valid) {
        html += '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.cur) + '</td><td class="num">-</td><td class="num">-</td><td class="num">-</td><td class="num">-</td><td class="muted-cell">' + esc(r.error) + '</td></tr>';
        return;
      }
      var cls = r.gainKRW < 0 ? 'no-txt' : (r.gainKRW > 0 ? 'ok-txt' : '');
      var note = r.gainKRW < 0 ? '손실(통산)' : '이익';
      html += '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.cur) + '</td>' +
        '<td class="num">' + won(r.proceedsKRW) + '</td>' +
        '<td class="num">' + won(r.costKRW) + '</td>' +
        '<td class="num">' + won(r.feeKRW) + '</td>' +
        '<td class="num ' + cls + '">' + (r.gainKRW > 0 ? '+' : '') + won(r.gainKRW) + '</td>' +
        '<td class="muted-cell">' + note + '</td></tr>';
    });
    if (!html) {
      html = '<tr><td colspan="7" class="muted-cell">입력된 종목이 없습니다.</td></tr>';
    } else {
      html += '<tr class="total-row"><td colspan="2">합계 (' + res.validCount + '종목)</td>' +
        '<td class="num">' + won(res.totals.proceeds) + '</td>' +
        '<td class="num">' + won(res.totals.cost) + '</td>' +
        '<td class="num">' + won(res.totals.fees) + '</td>' +
        '<td class="num">' + (res.totals.gain > 0 ? '+' : '') + won(res.totals.gain) + '</td>' +
        '<td class="muted-cell">' + (res.totals.gain < 0 ? '순손실' : '통산 전') + '</td></tr>';
    }
    $('rowBody').innerHTML = html;
  }

  function renderSummary(res) {
    var rows = [
      ['총 양도가액 (매도 결제일 환율)', res.totals.proceeds],
      ['총 취득가액 (매수 결제일 환율)', res.totals.cost],
      ['총 필요경비 (매매수수료·SEC·TAF 등)', res.totals.fees],
      ['이익 종목 합계', res.totals.gainSum],
      ['손실 종목 합계', res.totals.lossSum],
      ['국내 과세대상 주식 양도손익 (선택)', res.otherIncome],
      ['손익통산 금액 (양도소득금액)', res.pool],
      ['양도소득 기본공제 (연 250만 원, 1회)', -res.deduction],
      ['양도소득 과세표준', res.taxableBase],
      ['국세 (과세표준 × 20%)', res.nationalTax],
      ['개인지방소득세 (국세 × 10% = 과세표준 × 2%)', res.localTax],
      ['합계 세액 (과세표준 × 22%)', res.totalTax],
      ['세후 손익 (손익통산 − 합계 세액)', res.afterTax]
    ];
    var html = '';
    rows.forEach(function (r, i) {
      var isTotal = (i === 11);
      html += '<tr' + (isTotal ? ' class="total-row"' : '') + '><td>' + esc(r[0]) + '</td><td class="num">' + (r[1] < 0 && i === 7 ? '−' : '') + won(Math.abs(r[1])) + '</td></tr>';
    });
    html += '<tr><td>실효세율 (손익통산 금액 대비)</td><td class="num">' + fmtRate(res.effectiveRate) + '</td></tr>';
    $('summaryBody').innerHTML = html;
  }

  function renderHarvest(res) {
    $('roomBig').textContent = won(res.taxFreeRoom);
    $('lossNeededBig').textContent = won(res.lossNeeded);
    $('usedDeduction').textContent = won(res.deduction);
    $('netPool').textContent = won(res.pool);
    var h = res.harvest;
    $('harvestSaving').textContent = won(h.saving);
    $('harvestAfter').textContent = won(h.after);
    $('harvestUnused').textContent = won(h.unusedLoss);
    var note;
    if (res.pool <= 0) {
      note = '현재 손익통산 금액이 0원 이하(순손실)입니다. 손실은 다음 해로 이월되지 않으므로, 올해 안에 이익 종목을 팔아 손실과 상계하는 것이 유리합니다. 세금 0원 한도는 ' + won(res.taxFreeRoom) + '(손실 ' + won(-res.pool) + ' + 기본공제 250만 원)입니다.';
    } else if (h.loss <= 0) {
      note = '추가로 실현할 평가손실을 입력하면 예상 절세액을 계산합니다. 세금을 0원으로 만드는 데 필요한 손실은 ' + won(res.lossNeeded) + '입니다.';
    } else if (h.saving > 0) {
      note = '평가손실 ' + won(h.loss) + '을(를) 올해 안에 실현하면 세금이 ' + won(h.before) + ' → ' + won(h.after) + '으로 ' + won(h.saving) + ' 줄어듭니다.' + (h.unusedLoss > 0 ? ' 다만 ' + won(h.unusedLoss) + '은(는) 세금이 이미 0원 아래로 내려가 절세 효과가 없습니다(손실 이월 불가).' : '');
    } else {
      note = '입력한 손실 ' + won(h.loss) + '은(는) 올해 세액을 줄이지 못합니다. 이미 비과세 구간(손익통산 250만 원 이하)이라 절세 효과가 없으며, 손실을 실현해도 다음 해로 이월되지 않습니다.';
    }
    $('harvestNote').textContent = note;
    $('harvestAfter').classList.toggle('ok-txt', h.after === 0);
  }

  function niceMax(v) {
    if (v <= 0) return 1000000;
    var exp = Math.floor(Math.log(v) / Math.LN10);
    var f = v / Math.pow(10, exp);
    var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * Math.pow(10, exp);
  }

  function buildSplitChart(sp) {
    var mob = (typeof root.innerWidth === 'number' && root.innerWidth > 0 && root.innerWidth < 620);
    var W = mob ? 420 : 720, H = mob ? 320 : 330;
    var L = mob ? 50 : 70, R = mob ? 10 : 24, T = 46, B = mob ? 86 : 76;
    var fsVal = mob ? 11.5 : 13, fsL1 = mob ? 11 : 12.5, fsL2 = mob ? 9.8 : 11, fsAxis = mob ? 10 : 11.5;
    var maxV = niceMax(Math.max(sp.oneShot, sp.y1Tax, sp.y2Tax, 1));
    var bars = [
      { label1: '1년 일시 매도', label2: '(올해 전액)', value: sp.oneShot, color: '#dc2626' },
      { label1: '2년 분할 · 1년차', label2: '올해 ' + fmt(sp.pct) + '%', value: sp.y1Tax, color: '#2563eb' },
      { label1: '2년 분할 · 2년차', label2: '내년 ' + fmt(100 - sp.pct) + '% (' + (sp.ret > 0 ? '+' : '') + sp.ret + '%)', value: sp.y2Tax, color: '#059669' }
    ];
    var innerW = W - L - R, plotH = H - T - B, baseY = T + plotH;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="1년 일시 매도와 2년 분할 매도 예상 세금 비교 막대 차트" xmlns="http://www.w3.org/2000/svg">';
    svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    for (var g = 0; g <= 4; g++) {
      var val = maxV * g / 4;
      var y = baseY - (plotH * g / 4);
      svg += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="' + (g === 0 ? '#94a3b8' : '#e5e7eb') + '" stroke-width="' + (g === 0 ? 1.5 : 1) + '"/>';
      svg += '<text x="' + (L - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="' + fsAxis + '" fill="#6b7280">' + wonShort(val) + '</text>';
    }
    var slotW = innerW / 3;
    var barW = Math.min(110, slotW * (mob ? 0.62 : 0.56));
    bars.forEach(function (b, i) {
      var cx = L + slotW * (i + 0.5);
      var h = maxV > 0 ? (b.value / maxV) * plotH : 0;
      if (h < 0) h = 0;
      if (b.value > 0 && h < 3) h = 3;
      var x = cx - barW / 2;
      var y = baseY - h;
      svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="6" fill="' + b.color + '" opacity="0.9"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (y - 9).toFixed(1) + '" text-anchor="middle" font-size="' + fsVal + '" font-weight="800" fill="#111827">' + (b.value > 0 ? won(b.value) : '0원') + '</text>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (baseY + 20) + '" text-anchor="middle" font-size="' + fsL1 + '" font-weight="700" fill="#374151">' + esc(b.label1) + '</text>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (baseY + 36) + '" text-anchor="middle" font-size="' + fsL2 + '" fill="#6b7280">' + esc(b.label2) + '</text>';
    });
    svg += '<text x="' + (W - R) + '" y="' + (H - 12) + '" text-anchor="end" font-size="' + fsAxis + '" fill="#6b7280">' + (sp.saving > 0 ? '분할 매도 절세 ' + won(sp.saving) : (sp.saving < 0 ? '분할 시 ' + won(-sp.saving) + ' 더 부담' : '분할 절세 0원')) + '</text>';
    svg += '</svg>';
    return svg;
  }

  function renderSplit(res) {
    var sp = res.split;
    $('splitOne').textContent = won(sp.oneShot);
    $('splitTwo').textContent = won(sp.splitTotal);
    $('splitSaving').textContent = won(sp.saving);
    $('splitChart').innerHTML = buildSplitChart(sp);
    $('splitCap').textContent = '총 양도차익 ' + won(sp.gain) + ' · 올해 ' + fmt(sp.pct) + '% / 내년 ' + fmt(100 - sp.pct) + '% · 내년 주가 변동률 ' + (sp.ret > 0 ? '+' : '') + sp.ret + '% 가정. 1년차 손익통산 금액 ' + won(sp.y1Gain) + ', 2년차 ' + won(sp.y2Gain) + '. 각 연도에 250만 원 공제가 새로 적용되고 다른 양도소득은 없다고 가정합니다.';
    var rows = [
      ['1년 일시 매도', won(Math.max(0, sp.gain - CONST.EXEMPTION)), won(sp.oneShot)],
      ['2년 분할 1년차 (' + fmt(sp.pct) + '%)', won(sp.y1Base), won(sp.y1Tax)],
      ['2년 분할 2년차 (' + fmt(100 - sp.pct) + '%, ' + (sp.ret > 0 ? '+' : '') + sp.ret + '%)', won(sp.y2Base), won(sp.y2Tax)]
    ];
    var html = '';
    rows.forEach(function (r) {
      html += '<tr><td>' + esc(r[0]) + '</td><td class="num">' + r[1] + '</td><td class="num">' + r[2] + '</td></tr>';
    });
    html += '<tr class="total-row"><td>합계 세액 — 1년 일시 ' + won(sp.oneShot) + ' vs 2년 분할 ' + won(sp.splitTotal) + '</td><td class="num">-</td><td class="num">' + (sp.saving >= 0 ? '절세 ' : '추가 ') + won(Math.abs(sp.saving)) + '</td></tr>';
    $('splitBody').innerHTML = html;
  }

  function render() {
    var res = computeAll(state);
    var warn = $('warnBox');
    if (res.errors.length) {
      warn.hidden = false;
      warn.innerHTML = '<strong>입력을 확인하세요</strong>' + res.errors.map(function (e) {
        return '<div>종목 ' + (e.index + 1) + ': ' + esc(e.msg) + '</div>';
      }).join('');
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }
    renderHero(res);
    renderRowTable(res);
    renderSummary(res);
    renderHarvest(res);
    renderSplit(res);
  }

  function applyPreset(key) {
    state = defaultStateFromPreset(key);
    renderRowList();
    syncGlobalInputs();
    render();
    saveState();
  }

  function addRow() {
    if (state.rows.length >= CONST.MAX_ROWS) return;
    state.rows.push({ name: '', cur: 'USD', buyPrice: '', buyQty: '', buyFx: CONST.FX_PRESET.USD, sellPrice: '', sellQty: '', sellFx: CONST.FX_PRESET.USD, buyFee: 0, sellFee: 0 });
    state.preset = '';
    renderRowList();
    syncGlobalInputs();
    render();
    saveState();
  }

  function removeRow(idx) {
    if (state.rows.length <= 1) return;
    state.rows.splice(idx, 1);
    state.preset = '';
    renderRowList();
    syncGlobalInputs();
    render();
    saveState();
  }

  function downloadCsv() {
    var csv = buildCsv(state);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '해외주식-양도소득세-2026.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyResult() {
    var text = summaryText(state);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('copyBtn', '복사됨 ✓'); }, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      flash('copyBtn', '복사됨 ✓');
    } catch (e) { flash('copyBtn', '복사 실패'); }
  }
  function flash(id, msg) {
    var b = $(id); if (!b) return;
    var orig = b.getAttribute('data-label') || b.textContent;
    b.setAttribute('data-label', orig);
    b.textContent = msg;
    setTimeout(function () { b.textContent = orig; }, 1600);
  }

  function bind() {
    // 프리셋
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    $('addRowBtn').addEventListener('click', addRow);
    $('resetBtn').addEventListener('click', function () { applyPreset('p1'); });

    // 종목 카드 (이벤트 위임)
    var box = $('rowList');
    function onRowChange(e) {
      var t = e.target;
      var idx = t.getAttribute('data-idx');
      var field = t.getAttribute('data-field');
      if (idx === null || !field) return;
      idx = Number(idx);
      if (!state.rows[idx]) return;
      if (field === 'cur') {
        var nc = normCur(t.value);
        state.rows[idx].cur = nc;
        if (nc === 'KRW') { state.rows[idx].buyFx = 1; state.rows[idx].sellFx = 1; }
        else {
          if (num(state.rows[idx].buyFx) === 1 || num(state.rows[idx].buyFx) === 0) state.rows[idx].buyFx = CONST.FX_PRESET[nc];
          if (num(state.rows[idx].sellFx) === 1 || num(state.rows[idx].sellFx) === 0) state.rows[idx].sellFx = CONST.FX_PRESET[nc];
        }
        state.preset = '';
        renderRowList();
      } else {
        state.rows[idx][field] = t.value;
        if (field !== 'name') state.preset = '';
      }
      syncGlobalInputs();
      render();
      saveState();
    }
    box.addEventListener('input', onRowChange);
    box.addEventListener('change', onRowChange);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.btn-remove');
      if (b) removeRow(Number(b.getAttribute('data-remove')));
    });

    // 글로벌 입력
    $('otherIncome').addEventListener('input', function () {
      state.otherIncome = num($('otherIncome').value);
      state.preset = '';
      syncGlobalInputs(); render(); saveState();
    });
    // 환율 프리셋 일괄 적용
    document.querySelectorAll('.btn-fx').forEach(function (b) {
      b.addEventListener('click', function () {
        var cur = b.getAttribute('data-fx');
        var v = CONST.FX_PRESET[cur];
        if (!v) return;
        var changed = 0;
        state.rows.forEach(function (r) {
          if (normCur(r.cur) === cur) { r.buyFx = v; r.sellFx = v; changed++; }
        });
        renderRowList(); render(); saveState();
        flashFx(cur, changed);
      });
    });

    // 손실상계
    $('harvestLoss').addEventListener('input', function () {
      state.harvest = Math.max(0, num($('harvestLoss').value));
      render(); saveState();
    });
    document.querySelectorAll('.btn-harvest').forEach(function (b) {
      b.addEventListener('click', function () {
        var add = num(b.getAttribute('data-harvest'));
        var cur = Math.max(0, num(state.harvest));
        state.harvest = b.getAttribute('data-harvest') === '0' ? 0 : cur + add;
        $('harvestLoss').value = state.harvest;
        render(); saveState();
      });
    });

    // 분할 매도
    ['splitGain', 'splitPct', 'splitRet'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        var v = num($(id).value);
        if (id === 'splitGain') state.split.gain = Math.max(0, v);
        if (id === 'splitPct') state.split.pct = Math.min(100, Math.max(0, v));
        if (id === 'splitRet') state.split.ret = Math.min(100, Math.max(-100, v));
        render(); saveState();
      });
    });
    $('loadPoolBtn').addEventListener('click', function () {
      var res = computeAll(state);
      state.split.gain = Math.max(0, res.pool);
      $('splitGain').value = state.split.gain;
      render(); saveState();
    });

    $('csvBtn').addEventListener('click', downloadCsv);
    $('copyBtn').addEventListener('click', copyResult);
    $('printBtn').addEventListener('click', function () { root.print(); });
    var _rz = null;
    root.addEventListener('resize', function () {
      clearTimeout(_rz);
      _rz = setTimeout(function () { renderSplit(computeAll(state)); }, 150);
    });
  }

  function flashFx(cur, n) {
    var el = $('fxNote');
    if (!el) return;
    var orig = el.getAttribute('data-orig') || el.textContent;
    el.setAttribute('data-orig', orig);
    el.textContent = cur + ' 종목 ' + n + '행에 ' + CONST.FX_PRESET[cur] + '원을 적용했습니다. 실제 결제일 기준환율로 확인하세요.';
    setTimeout(function () { el.textContent = orig; }, 2600);
  }

  function init() {
    var loaded = loadState();
    state = loaded || defaultStateFromPreset('p1');
    renderRowList();
    syncGlobalInputs();
    bind();
    render();
    saveState();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.OSTC = {
    CONST: CONST,
    PRESETS: PRESETS,
    calcRow: calcRow,
    taxOnPool: taxOnPool,
    computeHarvest: computeHarvest,
    computeSplit: computeSplit,
    computeAll: computeAll,
    buildCsv: buildCsv,
    summaryText: summaryText,
    defaultStateFromPreset: defaultStateFromPreset,
    _state: function () { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
