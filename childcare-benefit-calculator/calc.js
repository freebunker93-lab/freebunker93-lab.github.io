/*!
 * 2026~2027 부모급여·아동수당·가정양육수당·보육료·유아학비 지원금 계산기 (웹도구 48호)
 * 순수 JS 엔진(CBC) + UI. 외부 요청·라이브러리 0.
 *
 * 1차 출처 기준일: 2026-12-30 (KST)
 *  - 아동수당법 [시행 2027. 1. 21.] [법률 제22101호, 2026. 10. 20. 일부개정]
 *      · 제4조① 아동수당 월 10만원(13세 미만) · ⑤ 2세 미만 추가(부모급여 0세 월 100만원·1세 월 50만원)
 *      · 제4조⑥ 비수도권·인구감소지역 월 2만원 범위 추가 · ⑦ 인구감소지역 지역사랑상품권 지급 시 월 1만원 상당 추가
 *      · 제10조② 출생일 포함 60일 이내 신청 시 출생월부터 소급
 *      · 부칙 제2조(법률 제21489호, 2026. 3. 20.) 연도별 연령: 2026년 9세 · 2027년 10세 · 2028년 11세 · 2029년 12세 · 2030년 13세 미만
 *  - 아동수당법 시행령 [시행 2026. 12. 3.] [대통령령 제36878호]
 *      · 제2조② 인구감소지역 1만원(보건복지부장관 고시 특별지역 2만원) · 인구감소지역 외 비수도권 5천원
 *      · 제9조① 아동수당 매월 25일 지급(토요일·공휴일이면 그 전날)
 *      · 제10조의3(2026. 9. 9. 신설) 첫만남이용권 첫째 200만원·둘째 이후 300만원, 사용기한 출생일부터 2년
 *  - 2026년도 부모급여 사업안내(보건복지부): 0세 월 100만원·1세 월 50만원
 *      · 어린이집 이용: 0세반 보육료 584,000원 + 차액 416,000원 / 1세는 차액 없음
 *      · 지급일: 부모급여(현금) 매월 25일 · 차액은 익월 20일까지
 *      · 종일제 아이돌봄: 시간당 12,790원(최대 200시간 지원)
 *  - 2026년도 보육사업안내(교육부·보건복지부): 0세반 584,000 · 1세반 515,000 · 2세반 426,000 · 3~5세반 280,000원/월
 *      · 2026.3.1.~2027.2.28. 3~5세 5만원 추가지원(유아학비·보육료)
 *  - 2026학년도 유아학비 지원계획(교육부): 국공립 10만+방과후 5만+추가 5만 / 사립 28만+방과후 7만+추가 5만
 *      · 4~5세 무상교육(2026.3~): 사립 유아교육비 월 11만원 · 국공립 방과후 과정비 월 2만원
 *  - 가정양육수당: 24~86개월 미만, 일반 월 10만원 · 농어촌 15.6/12.9/10만원 · 장애아동 20/10만원, 매월 25일
 *  - 2027년 달라지는 점(확정/예정 구분)
 *      · 확정: 아동수당 10세 미만(2017년생 이후) · 2027.1.21.부터 아동수당·첫만남이용권 신청 없이 자동 지급(시행 이후 출생아)
 *      · 예산 확정·고시 전: 0~2세 보육료 6% 인상 · 유아 무상교육·보육 3세반까지 확대 · 어린이집 3~5세 추가지원 월 7만원
 *      · 미확정(국회 계류): 아동기본수당·아이맞이지원금 개편안(의안 2224172, 2026-12-29 본회의 미상정) — 본 계산에 미반영
 */
(function (root) {
  'use strict';

  var CONST = {
    VERSION: '1.0.0',
    BASE_DATE: '2026-12-30',
    REF_MONTH: '2026-12',
    MIN_BIRTH: '2017-01-01',
    MAX_BIRTH: '2026-12-31',
    TIMELINE_MONTHS: 108, // 만 0세~만 8세 (0~107개월)
    PARENT_BENEFIT: [1000000, 500000], // 만 0세, 만 1세
    DAYCARE_FEE: [584000, 515000, 426000, 280000, 280000, 280000], // 0~5세반
    DAYCARE_EXTRA: 50000, // 2026.3~2027.2 3~5세 5만원 추가지원
    DAYCARE_EXTRA_FROM: '2026-03',
    DAYCARE_EXTRA_TO: '2027-02',
    DAYCARE_24H: [876000, 772500, 639000, 420000, 420000, 420000],
    KG_BASE: { public: 100000, private: 280000 },
    KG_AFTER: { public: 50000, private: 70000 },
    KG_EXTRA: 50000,
    KG_FREE: { public: 20000, private: 110000 }, // 4~5세 무상교육 (2026.3~)
    KG_FREE_FROM: '2026-03',
    CHILD_ALLOWANCE: 100000,
    REGION_ADDON: { metro: 0, nonmetro: 5000, dis1: 10000, dis2: 20000 },
    VOUCHER_ADDON: 10000,
    FIRST_MEET: { before2024: 2000000, first: 2000000, secondPlus: 3000000 },
    FIRST_MEET_FROM: '2022-01-01',
    FIRST_MEET_RANK_FROM: '2024-01-01',
    AGE_LIMIT: { 2026: 9, 2027: 10, 2028: 11, 2029: 12 } // 그 외 13세
  };

  var HOME_TABLE = {
    general: [[24, 35, 100000], [36, 85, 100000]],
    rural: [[24, 35, 156000], [36, 47, 129000], [48, 85, 100000]],
    disability: [[24, 35, 200000], [36, 85, 100000]]
  };

  var LABELS = {
    parent_cash: '부모급여(현금)',
    parent_daycare: '부모급여(보육료 바우처)',
    parent_care_diff: '부모급여 차액(현금)',
    parent_nolbom: '부모급여(종일제 아이돌봄 바우처)',
    daycare_fee: '보육료(어린이집)',
    daycare_extra: '3~5세 추가지원(5만원)',
    kg_tuition: '유아학비',
    kg_after: '방과후 과정비',
    kg_extra: '3~5세 추가지원(5만원)',
    kg_free: '4~5세 무상교육',
    home_allowance: '가정양육수당',
    child_allowance: '아동수당',
    region_addon: '아동수당 지역 추가지원',
    voucher_addon: '지역사랑상품권 추가(월 1만원)',
    first_meet: '첫만남이용권'
  };

  var SOURCE_ORDER = [
    'parent_cash', 'parent_care_diff', 'parent_daycare', 'parent_nolbom',
    'home_allowance', 'daycare_fee', 'daycare_extra', 'kg_tuition', 'kg_after', 'kg_extra', 'kg_free',
    'child_allowance', 'region_addon', 'voucher_addon', 'first_meet'
  ];

  var CASH_KEYS = {
    parent_cash: 1, parent_care_diff: 1, home_allowance: 1, child_allowance: 1, region_addon: 1
  };

  var CARE_LABELS = {
    home: '가정양육', daycare: '어린이집', kindergarten: '유치원', nolbom: '종일제 아이돌봄'
  };
  var REGION_LABELS = {
    metro: '수도권', nonmetro: '비수도권', dis1: '인구감소지역 우대', dis2: '인구감소지역 특별'
  };

  // ───────────── 날짜 유틸 ─────────────
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseYMD(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }
  function parseYM(s) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2];
    if (mo < 1 || mo > 12) return null;
    return { y: y, m: mo };
  }
  function ymIndex(ym) { return ym.y * 12 + (ym.m - 1); }
  function ymFromIndex(i) { return { y: Math.floor(i / 12), m: (i % 12) + 1 }; }
  function ymStr(ym) { return ym.y + '-' + pad2(ym.m); }
  function addMonths(ym, n) { return ymFromIndex(ymIndex(ym) + n); }
  function dateToDays(p) { return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000); }
  function addDays(p, n) {
    var dt = new Date(Date.UTC(p.y, p.m - 1, p.d) + n * 86400000);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }
  function dateStr(p) { return p.y + '-' + pad2(p.m) + '-' + pad2(p.d); }
  function inYmRange(ym, fromStr, toStr) {
    var s = ymStr(ym);
    return s >= fromStr && s <= toStr;
  }

  // ───────────── 규칙 함수 ─────────────
  function homeAllowance(type, m) {
    var rows = HOME_TABLE[type] || HOME_TABLE.general;
    for (var i = 0; i < rows.length; i++) {
      if (m >= rows[i][0] && m <= rows[i][1]) return rows[i][2];
    }
    return 0;
  }

  function childAllowanceEligible(birthYear, m, calYear) {
    // 부칙 제2조(법률 제21489호): 2017년생은 2026~2029년 나이 도래와 관계없이 지급
    if (birthYear === 2017 && calYear >= 2026 && calYear <= 2029) return true;
    var limit = CONST.AGE_LIMIT[calYear] || 13;
    return m < limit * 12; // 만 limit세 미만 (생일 도래 달의 전달까지)
  }

  function firstMeetAmount(birthStr, rank) {
    if (birthStr < CONST.FIRST_MEET_FROM) return 0;
    if (birthStr < CONST.FIRST_MEET_RANK_FROM) return CONST.FIRST_MEET.before2024;
    return rank <= 1 ? CONST.FIRST_MEET.first : CONST.FIRST_MEET.secondPlus;
  }

  function normalizeInput(raw) {
    raw = raw || {};
    var o = {};
    o.birth = String(raw.birth || '').trim();
    o.care = (raw.care === 'daycare' || raw.care === 'kindergarten' || raw.care === 'nolbom') ? raw.care : 'home';
    o.kgType = raw.kgType === 'private' ? 'private' : 'public';
    o.afterSchool = raw.afterSchool !== false && raw.afterSchool !== 'false' && raw.afterSchool !== '0';
    o.freeEdu = raw.freeEdu !== false && raw.freeEdu !== 'false' && raw.freeEdu !== '0';
    o.parenting = (raw.parenting === 'rural' || raw.parenting === 'disability') ? raw.parenting : 'general';
    o.rank = Math.max(1, Math.min(3, parseInt(raw.rank, 10) || 1));
    o.region = CONST.REGION_ADDON.hasOwnProperty(raw.region) ? raw.region : 'metro';
    o.voucher = raw.voucher === true || raw.voucher === 'true' || raw.voucher === '1';
    o.includeFirstMeet = !(raw.includeFirstMeet === false || raw.includeFirstMeet === 'false' || raw.includeFirstMeet === '0');
    o.refMonth = parseYM(raw.refMonth) ? String(raw.refMonth) : CONST.REF_MONTH;
    o.applyDate = parseYMD(raw.applyDate) ? String(raw.applyDate) : CONST.BASE_DATE;
    return o;
  }

  // ───────────── 엔진: 자녀 1명 ─────────────
  function computeChild(raw) {
    var inp = normalizeInput(raw);
    var bp = parseYMD(inp.birth);
    var refYm = parseYM(inp.refMonth);
    if (!bp) {
      return { ok: false, error: '생년월일을 올바르게 입력하세요 (예: 2026-11-15).', input: inp };
    }
    if (inp.birth < CONST.MIN_BIRTH) {
      return { ok: false, error: '2017년 1월 1일 이후 출생아 기준으로 계산합니다 (아동수당 연령 확대 이후).', input: inp };
    }
    if (inp.birth > CONST.MAX_BIRTH) {
      return { ok: false, error: '2027년 이후 출생아는 아동기본수당 개편(안)이 국회 계류 중이어서 현행 제도로 계산하지 않습니다.', input: inp };
    }

    var birthYm = { y: bp.y, m: bp.m };
    var birthIdx = ymIndex(birthYm);
    var firstMeetAmt = inp.includeFirstMeet ? firstMeetAmount(inp.birth, inp.rank) : 0;

    var months = [];
    var bySource = {};
    var years = [];
    var a;
    for (a = 0; a < 9; a++) years.push({ age: a, cash: 0, voucher: 0, total: 0, cumCash: 0, cumVoucher: 0, cumTotal: 0 });

    for (var m = 0; m < CONST.TIMELINE_MONTHS; m++) {
      var ym = addMonths(birthYm, m);
      var ay = ym.m >= 3 ? ym.y : ym.y - 1; // 학년도 시작 연도(3월 기준)
      var banRaw = ay - bp.y - 1;           // 0 = 0세반, 1 = 1세반 ... 5 = 5세반
      var ban = Math.max(0, Math.min(5, banRaw));
      var overBan = banRaw > 5;             // 초등학교 취학(6세반 이상)
      var underBan = banRaw < 0;            // 학년도 이전 출생(0세반으로 간주)
      var items = [];
      var cash = 0, voucher = 0;

      function addItem(key, type, amount) {
        if (!amount || amount <= 0) return;
        items.push({ key: key, label: LABELS[key], type: type, amount: amount });
        if (type === 'cash') cash += amount; else voucher += amount;
      }

      // ① 이용 형태별 지원 (부모급여 · 양육수당 · 보육료 · 유아학비 · 평일돌봄)
      if (inp.care === 'home') {
        if (m < 12) addItem('parent_cash', 'cash', CONST.PARENT_BENEFIT[0]);
        else if (m < 24) addItem('parent_cash', 'cash', CONST.PARENT_BENEFIT[1]);
        else if (m <= 85) addItem('home_allowance', 'cash', homeAllowance(inp.parenting, m));
      } else if (inp.care === 'daycare') {
        var fee = overBan ? 0 : CONST.DAYCARE_FEE[ban];
        if (m < 24) {
          if (fee > 0) addItem('parent_daycare', 'voucher', fee);
          var pg = m < 12 ? CONST.PARENT_BENEFIT[0] : CONST.PARENT_BENEFIT[1];
          var diffAmt = Math.max(0, pg - fee);
          addItem('parent_care_diff', 'cash', diffAmt);
        } else if (!overBan && fee > 0) {
          addItem('daycare_fee', 'voucher', fee);
          if (ban >= 3 && inYmRange(ym, CONST.DAYCARE_EXTRA_FROM, CONST.DAYCARE_EXTRA_TO)) {
            addItem('daycare_extra', 'voucher', CONST.DAYCARE_EXTRA);
          }
        }
      } else if (inp.care === 'kindergarten') {
        if (banRaw >= 3 && banRaw <= 5) {
          var isPub = inp.kgType === 'public';
          addItem('kg_tuition', 'voucher', isPub ? CONST.KG_BASE.public : CONST.KG_BASE.private);
          if (inp.afterSchool) addItem('kg_after', 'voucher', isPub ? CONST.KG_AFTER.public : CONST.KG_AFTER.private);
          if (inYmRange(ym, CONST.DAYCARE_EXTRA_FROM, CONST.DAYCARE_EXTRA_TO)) addItem('kg_extra', 'voucher', CONST.KG_EXTRA);
          if (inp.freeEdu && banRaw >= 4 && ymStr(ym) >= CONST.KG_FREE_FROM) {
            var freeAmt = isPub ? (inp.afterSchool ? CONST.KG_FREE.public : 0) : CONST.KG_FREE.private;
            addItem('kg_free', 'voucher', freeAmt);
          }
        }
      } else if (inp.care === 'nolbom') {
        if (m < 12) addItem('parent_nolbom', 'voucher', CONST.PARENT_BENEFIT[0]);
        else if (m < 24) addItem('parent_nolbom', 'voucher', CONST.PARENT_BENEFIT[1]);
      }

      // ② 아동수당 (이용 형태와 무관)
      if (childAllowanceEligible(bp.y, m, ym.y)) {
        addItem('child_allowance', 'cash', CONST.CHILD_ALLOWANCE);
        var regionAmt = CONST.REGION_ADDON[inp.region] || 0;
        if (regionAmt > 0) addItem('region_addon', 'cash', regionAmt);
        if (inp.voucher && (inp.region === 'dis1' || inp.region === 'dis2')) {
          addItem('voucher_addon', 'voucher', CONST.VOUCHER_ADDON);
        }
      }

      // ③ 첫만남이용권 (출생월 일시 지급, 바우처)
      if (m === 0 && firstMeetAmt > 0) addItem('first_meet', 'voucher', firstMeetAmt);

      var rec = {
        m: m,
        ym: ymStr(ym),
        age: Math.floor(m / 12),
        ban: underBan ? 0 : (overBan ? null : banRaw),
        banName: overBan ? null : (Math.max(0, banRaw)) + '세반',
        cash: cash,
        voucher: voucher,
        total: cash + voucher,
        items: items
      };
      months.push(rec);

      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!bySource[it.key]) bySource[it.key] = { key: it.key, label: LABELS[it.key], type: it.type, amount: 0, months: 0 };
        bySource[it.key].amount += it.amount;
        bySource[it.key].months += 1;
      }

      var yr = years[rec.age];
      yr.cash += cash;
      yr.voucher += voucher;
      yr.total += cash + voucher;
    }

    // 누적 합계
    var totals = { cash: 0, voucher: 0, total: 0, first12: { cash: 0, voucher: 0, total: 0 }, first24: { cash: 0, voucher: 0, total: 0 }, first36: { cash: 0, voucher: 0, total: 0 } };
    var cumC = 0, cumV = 0;
    for (var k = 0; k < months.length; k++) {
      var mo = months[k];
      totals.cash += mo.cash;
      totals.voucher += mo.voucher;
      totals.total += mo.total;
      if (mo.m < 12) { totals.first12.cash += mo.cash; totals.first12.voucher += mo.voucher; totals.first12.total += mo.total; }
      if (mo.m < 24) { totals.first24.cash += mo.cash; totals.first24.voucher += mo.voucher; totals.first24.total += mo.total; }
      if (mo.m < 36) { totals.first36.cash += mo.cash; totals.first36.voucher += mo.voucher; totals.first36.total += mo.total; }
      cumC += mo.cash; cumV += mo.voucher;
      var yy = years[mo.age];
      yy.cumCash = cumC; yy.cumVoucher = cumV; yy.cumTotal = cumC + cumV;
    }
    totals.bySource = SOURCE_ORDER.filter(function (key) { return bySource[key]; }).map(function (key) { return bySource[key]; });

    // 기준월(현재월) 수령 내역
    var refIdx = ymIndex(refYm);
    var mRef = refIdx - birthIdx;
    var current = null;
    var cumToRef = null;
    if (mRef >= 0 && mRef < CONST.TIMELINE_MONTHS) {
      current = months[mRef];
      var cc = 0, cv = 0;
      for (var q = 0; q <= mRef; q++) { cc += months[q].cash; cv += months[q].voucher; }
      cumToRef = { cash: cc, voucher: cv, total: cc + cv, months: mRef + 1 };
    }

    // 신청 기한(출생일 포함 60일 소급) 체크
    var ap = parseYMD(inp.applyDate);
    var d60 = addDays(bp, 59); // 출생일 포함 60일째 되는 날
    var daysIncl = dateToDays(ap) - dateToDays(bp) + 1;
    var within = dateToDays(ap) >= dateToDays(bp) && daysIncl <= 60;
    var deadline = {
      birth: inp.birth,
      d60: dateStr(d60),
      applyDate: dateStr(ap),
      daysIncl: daysIncl,
      daysLeft: 60 - daysIncl,
      within: within,
      status: daysIncl < 1 ? 'before' : (within ? 'within' : 'late'),
      retroFrom: within ? inp.birth.slice(0, 7) : inp.applyDate.slice(0, 7)
    };

    // 부모급여·보육료 차액 계산 내역 (만 0세 · 만 1세)
    function diffRowAt(m) {
      var r = months[m];
      var fee = 0, diff = 0;
      for (var i = 0; i < r.items.length; i++) {
        if (r.items[i].key === 'parent_daycare') fee = r.items[i].amount;
        if (r.items[i].key === 'parent_care_diff') diff = r.items[i].amount;
      }
      return {
        m: m, age: Math.floor(m / 12), ym: r.ym, ban: r.ban, banName: r.banName,
        pgAmt: CONST.PARENT_BENEFIT[Math.floor(m / 12)], fee: fee, diff: diff
      };
    }
    var diff = { care: inp.care, kgType: inp.kgType, rows: [diffRowAt(0), diffRowAt(12)] };

    // 구간(동일 월 수령액이 이어지는 기간) 요약
    var segs = [];
    var cur = null;
    for (var s = 0; s < months.length; s++) {
      var rr = months[s];
      var sig = rr.items.map(function (x) { return x.key + ':' + x.amount; }).join('|');
      if (cur && cur.sig === sig) {
        cur.to = rr.m; cur.toYm = rr.ym; cur.span += 1;
      } else {
        cur = { sig: sig, from: rr.m, to: rr.m, fromYm: rr.ym, toYm: rr.ym, span: 1, cash: rr.cash, voucher: rr.voucher, total: rr.total, items: rr.items };
        segs.push(cur);
      }
    }

    return {
      ok: true,
      error: null,
      input: inp,
      birth: inp.birth,
      care: inp.care,
      careLabel: CARE_LABELS[inp.care],
      rank: inp.rank,
      region: inp.region,
      regionLabel: REGION_LABELS[inp.region],
      voucherFlag: inp.voucher,
      firstMeetAmount: firstMeetAmt,
      months: months,
      years: years,
      segments: segs,
      totals: totals,
      current: current,
      mRef: mRef,
      cumToRef: cumToRef,
      deadline: deadline,
      diff: diff,
      timelineMonths: CONST.TIMELINE_MONTHS
    };
  }

  function familySum(children) {
    var out = { cash: 0, voucher: 0, total: 0, first24: { cash: 0, voucher: 0, total: 0 } };
    for (var i = 0; i < children.length; i++) {
      var c = children[i];
      if (!c || !c.ok) continue;
      out.cash += c.totals.cash;
      out.voucher += c.totals.voucher;
      out.total += c.totals.total;
      out.first24.cash += c.totals.first24.cash;
      out.first24.voucher += c.totals.first24.voucher;
      out.first24.total += c.totals.first24.total;
    }
    return out;
  }

  function computeFamily(children, global) {
    global = global || {};
    var results = [], errors = [];
    for (var i = 0; i < children.length; i++) {
      var raw = {};
      for (var key in children[i]) raw[key] = children[i][key];
      raw.region = global.region || raw.region || 'metro';
      raw.voucher = global.voucher === undefined ? raw.voucher : global.voucher;
      raw.refMonth = global.refMonth || raw.refMonth;
      raw.applyDate = global.applyDate || raw.applyDate;
      var r = computeChild(raw);
      results.push(r);
      if (!r.ok) errors.push({ index: i, error: r.error });
    }
    return { ok: errors.length === 0, children: results, errors: errors, totals: familySum(results) };
  }

  var API = {
    CONST: CONST,
    LABELS: LABELS,
    SOURCE_ORDER: SOURCE_ORDER,
    CARE_LABELS: CARE_LABELS,
    REGION_LABELS: REGION_LABELS,
    normalizeInput: normalizeInput,
    computeChild: computeChild,
    computeFamily: computeFamily,
    homeAllowance: homeAllowance,
    childAllowanceEligible: childAllowanceEligible
  };
  root.CBC = API;

  // 노드 등 비브라우저 환경에서 모듈로 쓸 경우
  if (typeof module !== 'undefined' && module.exports) module.exports = API;

  // ───────────── UI (브라우저에서만) ─────────────
  if (typeof document === 'undefined') return;

  var state = {
    children: [{ birth: '2026-11-15', rank: 1, care: 'home', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
    region: 'metro',
    voucher: false,
    refMonth: '2026-12',
    applyDate: '2026-12-30'
  };

  var PRESETS = {
    p1: {
      label: '0세 가정양육 첫째',
      children: [{ birth: '2026-11-15', rank: 1, care: 'home', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'metro', voucher: false
    },
    p2: {
      label: '0세 어린이집',
      children: [{ birth: '2026-03-01', rank: 1, care: 'daycare', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'metro', voucher: false
    },
    p3: {
      label: '1세 어린이집 둘째',
      children: [{ birth: '2025-11-20', rank: 2, care: 'daycare', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'metro', voucher: false
    },
    p4: {
      label: '2세 가정양육',
      children: [{ birth: '2024-11-10', rank: 1, care: 'home', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'metro', voucher: false
    },
    p5: {
      label: '4세 사립유치원 (방과후·무상교육)',
      children: [{ birth: '2021-05-10', rank: 1, care: 'kindergarten', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'metro', voucher: false
    },
    p6: {
      label: '다자녀 2명 (5세 사립유치원 + 1세 어린이집)',
      children: [
        { birth: '2020-09-01', rank: 1, care: 'kindergarten', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' },
        { birth: '2025-08-10', rank: 2, care: 'daycare', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }
      ],
      region: 'metro', voucher: false
    },
    p7: {
      label: '인구감소 우대지역 · 3세 어린이집',
      children: [{ birth: '2022-05-15', rank: 1, care: 'daycare', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'dis1', voucher: false
    },
    p8: {
      label: '0세 종일제 아이돌봄 · 둘째 · 비수도권',
      children: [{ birth: '2026-08-01', rank: 2, care: 'nolbom', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' }],
      region: 'nonmetro', voucher: false
    }
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  function man(n) {
    var v = n / 10000;
    var s = (Math.round(v * 10) / 10);
    if (Math.abs(s - Math.round(s)) < 1e-9) return fmt(Math.round(s)) + '만';
    return s.toFixed(1) + '만';
  }
  function wonMan(n) { return man(n) + '원'; }
  function ageLabel(m) { return '만 ' + Math.floor(m / 12) + '세'; }
  function mLabel(m) { return m + '개월'; }

  // ───────────── 입력 UI ─────────────
  function childCardHtml(idx, ch) {
    var careOpts = ['home', 'daycare', 'kindergarten', 'nolbom'].map(function (k) {
      return '<option value="' + k + '"' + (ch.care === k ? ' selected' : '') + '>' + CARE_LABELS[k] + '</option>';
    }).join('');
    var rankOpts = [[1, '첫째 (첫만남이용권 200만원)'], [2, '둘째 (첫만남이용권 300만원)'], [3, '셋째 이상 (첫만남이용권 300만원)']].map(function (r) {
      return '<option value="' + r[0] + '"' + (ch.rank === r[0] ? ' selected' : '') + '>' + r[1] + '</option>';
    }).join('');
    var parentingOpts = [['general', '일반 가정양육수당 — 월 10만원'], ['rural', '농어촌 양육수당 — 24~35개월 15.6만 · 36~47개월 12.9만 · 48~ 10만원'], ['disability', '장애아동 양육수당 — 24~35개월 20만 · 36~ 10만원']].map(function (r) {
      return '<option value="' + r[0] + '"' + (ch.parenting === r[0] ? ' selected' : '') + '>' + r[1] + '</option>';
    }).join('');
    var isKg = ch.care === 'kindergarten';
    var isDc = ch.care === 'daycare';
    var isHome = ch.care === 'home';
    var isNo = ch.care === 'nolbom';
    return '' +
      '<div class="child-card" data-idx="' + idx + '" id="child' + idx + '">' +
      '  <div class="child-head"><strong>자녀 ' + (idx + 1) + '</strong>' +
      (idx > 0 ? '<button type="button" class="chip ghost btn-remove" data-idx="' + idx + '">이 자녀 삭제</button>' : '') +
      '</div>' +
      '  <div class="grid2">' +
      '    <div class="field">' +
      '      <label class="lbl" for="c' + idx + '_birth">출생일</label>' +
      '      <input id="c' + idx + '_birth" data-idx="' + idx + '" data-field="birth" type="date" min="2017-01-01" max="2026-12-31" value="' + esc(ch.birth) + '" />' +
      '      <div class="hint">2017-01-01 ~ 2026-12-31 출생아(현행 제도). 2027년 출생아는 개편(안) 확정 후 반영됩니다.</div>' +
      '    </div>' +
      '    <div class="field">' +
      '      <label class="lbl" for="c' + idx + '_rank">출생 순위</label>' +
      '      <select id="c' + idx + '_rank" data-idx="' + idx + '" data-field="rank">' + rankOpts + '</select>' +
      '      <div class="hint">첫만남이용권: 첫째 200만원 · 둘째 이상 300만원(2024.1.1. 이후 출생아).</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="grid2">' +
      '    <div class="field">' +
      '      <label class="lbl" for="c' + idx + '_care">이용 형태</label>' +
      '      <select id="c' + idx + '_care" data-idx="' + idx + '" data-field="care">' + careOpts + '</select>' +
      '      <div class="hint">한 달에 주로 이용하는 곳 하나를 고르세요(보육료·유아학비·양육수당·부모급여는 중복 불가).</div>' +
      '    </div>' +
      '    <div class="field" id="c' + idx + '_parentingWrap"' + (isHome ? '' : ' hidden') + '>' +
      '      <label class="lbl" for="c' + idx + '_parenting">가정양육수당 유형</label>' +
      '      <select id="c' + idx + '_parenting" data-idx="' + idx + '" data-field="parenting">' + parentingOpts + '</select>' +
      '      <div class="hint">24~86개월 미만 가정양육 시. 농어촌·장애아동은 자격 확인이 필요합니다.</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="kg-wrap" id="c' + idx + '_kgWrap"' + (isKg ? '' : ' hidden') + '>' +
      '    <div class="grid2">' +
      '      <div class="field">' +
      '        <label class="lbl" for="c' + idx + '_kgType">유치원 유형</label>' +
      '        <select id="c' + idx + '_kgType" data-idx="' + idx + '" data-field="kgType">' +
      '          <option value="public"' + (ch.kgType !== 'private' ? ' selected' : '') + '>국공립 유치원 — 유아학비 10만 + 방과후 5만</option>' +
      '          <option value="private"' + (ch.kgType === 'private' ? ' selected' : '') + '>사립 유치원 — 유아학비 28만 + 방과후 7만</option>' +
      '        </select>' +
      '      </div>' +
      '      <div class="field">' +
      '        <label class="lbl">유치원 지원 옵션</label>' +
      '        <div class="check-row"><input type="checkbox" id="c' + idx + '_after" data-idx="' + idx + '" data-field="afterSchool"' + (ch.afterSchool ? ' checked' : '') + ' /><label for="c' + idx + '_after">방과후 과정 이용 (국공립 5만 · 사립 7만원)</label></div>' +
      '        <div class="check-row"><input type="checkbox" id="c' + idx + '_free" data-idx="' + idx + '" data-field="freeEdu"' + (ch.freeEdu ? ' checked' : '') + ' /><label for="c' + idx + '_free">4~5세 무상교육 반영 (2026.3~ · 사립 11만 · 국공립 방과후 2만원)</label></div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="note-mini" id="c' + idx + '_careNote">' + careNoteText(ch.care) + '</div>' +
      '</div>';
  }

  function careNoteText(care) {
    if (care === 'daycare') return '어린이집: 만 0세는 부모급여(보육료 58.4만 바우처 + 현금 차액 41.6만), 만 1세는 보육료(51.5만·차액 없음), 만 2세부터 보육료(2세반 42.6만 / 3~5세반 28만 + 2026.3~2027.2 5만 추가).';
    if (care === 'kindergarten') return '유치원: 만 3~5세 유아학비(국공립 10만·사립 28만) + 방과후 과정비(5만·7만) + 2026.3~2027.2 3~5세 5만원 추가지원 + 4~5세 무상교육(사립 11만·국공립 방과후 2만).';
    if (care === 'nolbom') return '종일제 아이돌봄: 만 0~23개월 부모급여가 종일제 아이돌봄 바우처(시간당 12,790원·최대 200시간)로 지급됩니다. 24개월 이후에는 가정양육수당·보육료가 없습니다.';
    return '가정양육: 만 0세 월 100만원 · 만 1세 월 50만원 부모급여(현금) → 24개월부터 가정양육수당(일반 월 10만원, 86개월 미만).';
  }

  function renderChildList() {
    var box = $('childList');
    box.innerHTML = state.children.map(function (ch, i) { return childCardHtml(i, ch); }).join('');
    $('addChildBtn').disabled = state.children.length >= 4;
    $('addChildBtn').textContent = state.children.length >= 4 ? '자녀 최대 4명' : '+ 자녀 추가 (' + state.children.length + '/4)';
  }

  function childInputFromState(ch) {
    return {
      birth: ch.birth, rank: ch.rank, care: ch.care, kgType: ch.kgType,
      afterSchool: ch.afterSchool, freeEdu: ch.freeEdu, parenting: ch.parenting,
      region: state.region, voucher: state.voucher, refMonth: state.refMonth, applyDate: state.applyDate
    };
  }

  function computeAll() {
    var fam = computeFamily(state.children.map(childInputFromState), {
      region: state.region, voucher: state.voucher, refMonth: state.refMonth, applyDate: state.applyDate
    });
    return fam;
  }

  // ───────────── 렌더: 결과 ─────────────
  function sourceNames(items) {
    return items.map(function (it) { return it.label; }).join(' · ');
  }

  function render() {
    var fam = computeAll();
    var first = fam.children[0];
    var warn = $('warnBox');
    if (fam.errors.length) {
      warn.hidden = false;
      warn.innerHTML = '<strong>입력을 확인하세요</strong>' + fam.errors.map(function (e) {
        return '<div>자녀 ' + (e.index + 1) + ': ' + esc(e.error) + '</div>';
      }).join('');
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }

    // ── 히어로 (자녀 전체 합계) ──
    if (fam.ok && fam.children.length) {
      $('resBig').textContent = won(fam.totals.total);
      $('resSub').textContent = '자녀 ' + fam.children.length + '명 · 출생~만 8세(108개월) 합계 · 현금 ' + won(fam.totals.cash) + ' + 바우처·보육료 ' + won(fam.totals.voucher);
      $('resCash').textContent = won(fam.totals.cash);
      $('resVoucher').textContent = won(fam.totals.voucher);
      $('resFirst24').textContent = won(fam.totals.first24.total);
      $('resHero').hidden = false;
    } else {
      $('resBig').textContent = '-';
      $('resSub').textContent = '입력 오류를 고치면 결과가 표시됩니다.';
      $('resCash').textContent = '-';
      $('resVoucher').textContent = '-';
      $('resFirst24').textContent = '-';
    }

    if (!first || !first.ok) {
      $('currentBody').innerHTML = '';
      $('currentTitle').textContent = '기준월 수령 내역';
      $('segBody').innerHTML = '';
      $('timelineChart').innerHTML = '';
      $('yearBody').innerHTML = '';
      $('diffBody').innerHTML = '';
      $('deadlineBig').textContent = '-';
      $('deadlineSub').textContent = '-';
      $('deadlineVerdict').innerHTML = '';
      $('childSummaryBody').innerHTML = '';
      $('sourceBody').innerHTML = '';
      return;
    }

    // ── 기준월 수령 내역 (자녀별) ──
    var curHtml = '';
    var curTitle = '기준월(' + state.refMonth + ') 수령 내역';
    fam.children.forEach(function (res, i) {
      if (!res.ok) return;
      var tag = fam.children.length > 1 ? '<tr class="group-row"><th colspan="4">자녀 ' + (i + 1) + ' · ' + esc(res.birth) + ' (' + esc(res.careLabel) + ')</th></tr>' : '';
      if (!res.current) {
        curHtml += tag + '<tr><td colspan="4" class="muted-cell">기준월이 이 아이의 계산 구간(출생~만 8세) 밖입니다.</td></tr>';
        return;
      }
      curHtml += tag;
      res.current.items.forEach(function (it) {
        curHtml += '<tr><td>' + esc(it.label) + '</td><td>' + (it.type === 'cash' ? '현금' : '바우처·보육료') + '</td><td class="num">' + won(it.amount) + '</td><td class="per">' + (it.key === 'first_meet' ? '출생월 1회' : '월') + '</td></tr>';
      });
      curHtml += '<tr class="total-row"><td colspan="2">' + esc(ageLabel(res.current.m)) + ' (' + res.current.m + '개월) 합계</td><td class="num">' + won(res.current.total) + '</td><td class="per">현금 ' + won(res.current.cash) + ' / 바우처 ' + won(res.current.voucher) + '</td></tr>';
    });
    $('currentTitle').textContent = curTitle;
    $('currentBody').innerHTML = curHtml || '<tr><td colspan="4" class="muted-cell">표시할 내역이 없습니다.</td></tr>';

    // ── 구간별 월 수령 요약 (자녀 1) ──
    var segHtml = '';
    first.segments.forEach(function (sg) {
      var period = (sg.from === sg.to) ? (sg.fromYm + ' (' + sg.from + '개월)') : (sg.fromYm + ' ~ ' + sg.toYm + ' · ' + sg.from + '~' + sg.to + '개월(' + sg.span + '개월)');
      segHtml += '<tr><td>' + esc(period) + '</td><td class="seg-items">' + esc(sourceNames(sg.items) || '-') + '</td><td class="num">' + (sg.cash ? won(sg.cash) : '-') + '</td><td class="num">' + (sg.voucher ? won(sg.voucher) : '-') + '</td><td class="num">' + won(sg.total) + '</td></tr>';
    });
    $('segBody').innerHTML = segHtml;

    // ── 차트 ──
    $('timelineChart').innerHTML = buildChart(first);
    $('chartCap').textContent = '자녀 1(' + first.birth + ') · 만 0세~만 8세 연차별 현금·바우처 누적 (2026년 확정 단가 기준)';

    // ── 연차별 표 ──
    var yHtml = '';
    first.years.forEach(function (y) {
      yHtml += '<tr>' +
        '<td>' + y.age + '세 <span class="muted-cell">(' + (y.age * 12) + '~' + (y.age * 12 + 11) + '개월)</span></td>' +
        '<td class="num">' + (y.cash ? won(y.cash) : '-') + '</td>' +
        '<td class="num">' + (y.voucher ? won(y.voucher) : '-') + '</td>' +
        '<td class="num"><strong>' + won(y.total) + '</strong></td>' +
        '<td class="num">' + won(y.cumTotal) + '</td>' +
        '</tr>';
    });
    yHtml += '<tr class="total-row"><td>합계 (만 0~8세)</td><td class="num">' + won(first.totals.cash) + '</td><td class="num">' + won(first.totals.voucher) + '</td><td class="num">' + won(first.totals.total) + '</td><td class="num">—</td></tr>';
    $('yearBody').innerHTML = yHtml;

    // ── 부모급여·보육료 차액 내역 ──
    var dHtml = '';
    if (first.care === 'daycare') {
      first.diff.rows.forEach(function (r) {
        var diffTxt = r.ban === null ? '—' : won(r.diff);
        dHtml += '<tr>' +
          '<td>만 ' + r.age + '세 <span class="muted-cell">(' + (r.age === 0 ? '0~11개월' : '12~23개월') + ')</span></td>' +
          '<td class="num">' + won(r.pgAmt) + '</td>' +
          '<td>' + esc(r.banName || '—') + ' · <span class="num-inline">보육료 ' + won(r.fee) + '</span></td>' +
          '<td class="num"><strong>' + diffTxt + '</strong></td>' +
          '<td class="per">' + (r.diff > 0 ? '익월 20일' : '없음') + '</td>' +
          '</tr>';
      });
      var r0 = first.diff.rows[0], r1 = first.diff.rows[1];
      $('diffNote').textContent = '현금 차액 = max(부모급여 − 기본보육료, 0). 만 0세: ' + won(r0.pgAmt) + ' − ' + won(r0.fee) + ' = ' + won(r0.diff) + ' (' + (r0.diff > 0 ? '익월 20일 지급' : '차액 없음') + '). 만 1세: 보육료 ' + won(r1.fee) + '원(' + (r1.banName || '-') + ')이 부모급여 ' + won(r1.pgAmt) + '원보다 ' + (r1.fee >= r1.pgAmt ? '크거나 같아 현금 차액이 없고 보육료 전액이 바우처로 지원됩니다.' : '작아서 현금 차액 ' + won(r1.diff) + '원이 지급됩니다.') + ' 반 편성은 출생연도·3월 학년도 기준이라 만 1세가 0세반(584,000원)일 수 있고, 이때도 차액은 0원입니다.';
    } else if (first.care === 'home') {
      dHtml += '<tr><td>만 0세 <span class="muted-cell">(0~11개월)</span></td><td class="num">' + won(1000000) + '</td><td>가정양육 — 보육료 차감 없음</td><td class="num"><strong>' + won(1000000) + '</strong></td><td class="per">매월 25일</td></tr>';
      dHtml += '<tr><td>만 1세 <span class="muted-cell">(12~23개월)</span></td><td class="num">' + won(500000) + '</td><td>가정양육 — 보육료 차감 없음</td><td class="num"><strong>' + won(500000) + '</strong></td><td class="per">매월 25일</td></tr>';
      $('diffNote').textContent = '가정양육이면 부모급여 전액이 현금으로 매월 25일에 입금됩니다. 어린이집·종일제 아이돌봄으로 바꾸면 15일 이전 신청은 그 달부터, 16일 이후는 다음 달 1일부터 변경됩니다.';
    } else if (first.care === 'kindergarten') {
      dHtml += '<tr><td>만 0~2세</td><td class="num">—</td><td colspan="3">유치원은 만 3세부터 — 부모급여·보육료 해당 없음</td></tr>';
      dHtml += '<tr><td>만 3~5세</td><td class="num">—</td><td colspan="3">유아학비(국공립 10만·사립 28만) + 방과후 + 추가지원 + 4~5세 무상교육</td></tr>';
      $('diffNote').textContent = '유치원 재원 중에는 부모급여·보육료·가정양육수당을 받지 않고 유아학비·방과후 과정비를 지원받습니다(누리과정 3년 한도).';
    } else {
      dHtml += '<tr><td>만 0세 <span class="muted-cell">(0~11개월)</span></td><td class="num">' + won(1000000) + '</td><td>종일제 아이돌봄 바우처 (시간당 12,790원 · 최대 200시간)</td><td class="num"><strong>현금 0원</strong></td><td class="per">—</td></tr>';
      dHtml += '<tr><td>만 1세 <span class="muted-cell">(12~23개월)</span></td><td class="num">' + won(500000) + '</td><td>종일제 아이돌봄 바우처 (시간당 12,790원 · 최대 200시간)</td><td class="num"><strong>현금 0원</strong></td><td class="per">—</td></tr>';
      $('diffNote').textContent = '종일제 아이돌봄을 이용하면 부모급여가 돌봄 바우처로 지급됩니다. 실제 돌봄 이용금액이 부모급여보다 작으면 차액을 현금으로 받습니다. 24개월 이후 종일제 아이돌봄만 이용하면 가정양육수당·보육료는 없습니다.';
    }
    $('diffBody').innerHTML = dHtml;

    // ── 신청 기한 ──
    var dl = first.deadline;
    if (dl.status === 'within') {
      $('deadlineBig').textContent = 'D-' + dl.daysLeft;
      $('deadlineSub').textContent = '출생일 포함 60일 이내 — 출생월(' + dl.retroFrom + ')부터 소급 지급 가능';
    } else if (dl.status === 'late') {
      $('deadlineBig').textContent = '기한 경과 +' + (dl.daysIncl - 60) + '일';
      $('deadlineSub').textContent = '60일(출생일 포함) 경과 — 소급 불가, 신청월(' + dl.retroFrom + ')부터 지급';
    } else {
      $('deadlineBig').textContent = '신청일이 출생일보다 앞섬';
      $('deadlineSub').textContent = '출생일 이후에 신청하는 경우를 계산합니다';
    }
    var verdict = [];
    if (dl.status === 'within') {
      verdict.push('<span class="ok">✓ 60일 이내 — 출생월부터 소급</span>');
    } else if (dl.status === 'late') {
      verdict.push('<span class="no">✗ 60일 경과 — 소급 불가(신청월부터)</span>');
    } else {
      verdict.push('<span class="maybe">? 신청일을 다시 확인하세요</span>');
    }
    verdict.push('<span class="maybe">마감일(출생일 포함 60일째): ' + dl.d60 + '</span>');
    verdict.push('<span class="maybe">신청일 경과: ' + dl.daysIncl + '일</span>');
    $('deadlineVerdict').innerHTML = verdict.join('');

    var dlRows = '';
    fam.children.forEach(function (res, i) {
      if (!res.ok) return;
      var d = res.deadline;
      var st = d.status === 'within' ? '<span class="ok-txt">소급 가능 (출생월 ' + d.retroFrom + '부터)</span>'
        : d.status === 'late' ? '<span class="no-txt">소급 불가 (신청월 ' + d.retroFrom + '부터)</span>'
        : '신청일 확인 필요';
      dlRows += '<tr><td>자녀 ' + (i + 1) + '</td><td>' + esc(d.birth) + '</td><td>' + esc(d.d60) + '</td><td class="num">' + d.daysIncl + '일</td><td>' + st + '</td></tr>';
    });
    $('deadlineBody').innerHTML = dlRows;

    // ── 자녀별 요약 ──
    var csHtml = '';
    fam.children.forEach(function (res, i) {
      if (!res.ok) {
        csHtml += '<tr><td>자녀 ' + (i + 1) + '</td><td colspan="4">입력 오류</td></tr>';
        return;
      }
      var curTxt = res.current ? won(res.current.total) : '—';
      csHtml += '<tr><td><strong>자녀 ' + (i + 1) + '</strong><span class="muted-cell"> · ' + esc(res.careLabel) + (res.care === 'kindergarten' ? (res.input.kgType === 'private' ? ' · 사립' : ' · 국공립') : '') + '</span></td>' +
        '<td>' + esc(res.birth) + '</td>' +
        '<td class="num">' + curTxt + '</td>' +
        '<td class="num">' + won(res.totals.first24.total) + '</td>' +
        '<td class="num"><strong>' + won(res.totals.total) + '</strong></td></tr>';
    });
    csHtml += '<tr class="total-row"><td colspan="2">합계 (' + fam.children.length + '명)</td><td class="num">—</td><td class="num">' + won(fam.totals.first24.total) + '</td><td class="num">' + won(fam.totals.total) + '</td></tr>';
    $('childSummaryBody').innerHTML = csHtml;

    // ── 지원 항목별 합계 (자녀 1) ──
    var sHtml = '';
    first.totals.bySource.forEach(function (s) {
      sHtml += '<tr><td>' + esc(s.label) + '</td><td>' + (s.type === 'cash' ? '현금' : '바우처·보육료') + '</td><td class="num">' + s.months + '개월</td><td class="num">' + won(s.amount) + '</td></tr>';
    });
    sHtml += '<tr class="total-row"><td colspan="3">합계</td><td class="num">' + won(first.totals.total) + '</td></tr>';
    $('sourceBody').innerHTML = sHtml;
  }

  // ───────────── SVG 차트: 연차별 누적 ─────────────
  function niceScale(v, ticks) {
    if (!(v > 0)) return { max: ticks, step: 1 };
    var raw = v / ticks;
    var pow = Math.pow(10, Math.floor(Math.log10(raw)));
    var mult = [1, 2, 2.5, 5, 10];
    var step = pow * 10;
    for (var i = 0; i < mult.length; i++) {
      if (mult[i] * pow >= raw - 1e-9) { step = mult[i] * pow; break; }
    }
    return { max: step * ticks, step: step };
  }
  function axisLabel(v) {
    if (v >= 100000000) {
      var e = Math.round(v / 10000000) / 10;
      return e + '억';
    }
    if (v >= 10000) return fmt(Math.round(v / 10000)) + '만';
    return fmt(v);
  }

  function buildChart(res) {
    var years = res.years;
    var maxAnnual = 0;
    for (var i = 0; i < years.length; i++) maxAnnual = Math.max(maxAnnual, years[i].total);
    if (maxAnnual <= 0) {
      return '<div class="chart-empty">표시할 지원금이 없습니다. 입력값을 확인하세요.</div>';
    }
    var ticks = 4;
    var ls = niceScale(maxAnnual, ticks);
    var rs = niceScale(years[8].cumTotal || 1, ticks);
    var yMax = ls.max;
    var cumMax = rs.max;

    var W = 720, H = 392;
    var L = 62, R = 68, T = 28, B = 86;
    var PW = W - L - R, PH = H - T - B;
    var n = years.length;
    var slot = PW / n;
    var barW = Math.min(40, slot * 0.58);
    var yBase = T + PH;
    var svg = [];
    svg.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="만 0세부터 만 8세까지 연차별 지원금 막대와 누적 합계 선 그래프" preserveAspectRatio="xMidYMid meet">');
    svg.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff"/>');

    // 수평 그리드 + 좌축(연 지원금) / 우축(누적)
    for (var g = 0; g <= ticks; g++) {
      var val = yMax * g / ticks;
      var yy = yBase - (PH * g / ticks);
      svg.push('<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1" />');
      svg.push('<text x="' + (L - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#5b6474">' + axisLabel(val) + '</text>');
      var cumVal = cumMax * g / ticks;
      svg.push('<text x="' + (W - R + 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="start" font-size="10.5" fill="#b45309">' + axisLabel(cumVal) + '</text>');
    }
    svg.push('<text x="' + (L - 6) + '" y="' + (T - 10) + '" text-anchor="end" font-size="10" fill="#5b6474">연 지원금</text>');
    svg.push('<text x="' + (W - R + 6) + '" y="' + (T - 10) + '" text-anchor="start" font-size="10" fill="#b45309">누적</text>');

    // 막대 (현금 + 바우처 스택) + 누적 선
    var pts = [];
    for (var k = 0; k < n; k++) {
      var yr = years[k];
      var cx = L + slot * k + slot / 2;
      var hCash = yr.cash / yMax * PH;
      var hVou = yr.voucher / yMax * PH;
      if (hCash > 0) {
        svg.push('<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + (yBase - hCash).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + hCash.toFixed(1) + '" fill="#2563eb" rx="2" />');
      }
      if (hVou > 0) {
        svg.push('<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + (yBase - hCash - hVou).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + hVou.toFixed(1) + '" fill="#0d9488" rx="2" />');
      }
      if (yr.total > 0) {
        var ty = yBase - hCash - hVou - 5;
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1f2937">' + man(yr.total) + '</text>');
      }
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (yBase + 17) + '" text-anchor="middle" font-size="11.5" fill="#374151">' + k + '세</text>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (yBase + 31) + '" text-anchor="middle" font-size="9.5" fill="#9ca3af">' + (k * 12) + '~' + (k * 12 + 11) + '개월</text>');
      var py = yBase - (yr.cumTotal / cumMax) * PH;
      pts.push(cx.toFixed(1) + ',' + py.toFixed(1));
    }
    svg.push('<polyline points="' + pts.join(' ') + '" fill="none" stroke="#d97706" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />');
    for (var p = 0; p < n; p++) {
      var yr2 = years[p];
      var cx2 = L + slot * p + slot / 2;
      var py2 = yBase - (yr2.cumTotal / cumMax) * PH;
      svg.push('<circle cx="' + cx2.toFixed(1) + '" cy="' + py2.toFixed(1) + '" r="3.2" fill="#fff" stroke="#d97706" stroke-width="2" />');
    }
    // 마지막 누적 라벨 (선 위쪽, 플롯 안으로 클램프)
    var lastX = L + slot * (n - 1) + slot / 2;
    var lastY = yBase - (years[n - 1].cumTotal / cumMax) * PH;
    var labY = Math.max(T + 14, lastY - 13);
    svg.push('<text x="' + (W - R - 4).toFixed(1) + '" y="' + labY.toFixed(1) + '" text-anchor="end" font-size="11" font-weight="800" fill="#b45309">누적 ' + man(years[n - 1].cumTotal) + '원</text>');

    // 기준선
    svg.push('<line x1="' + L + '" y1="' + yBase + '" x2="' + (W - R) + '" y2="' + yBase + '" stroke="#9ca3af" stroke-width="1" />');

    // 범례 (하단)
    var lx = L, ly = H - 12;
    svg.push('<rect x="' + lx + '" y="' + (ly - 9) + '" width="11" height="11" fill="#2563eb" rx="2" /><text x="' + (lx + 15) + '" y="' + ly + '" font-size="11" fill="#374151">현금(부모급여·아동수당·양육수당)</text>');
    svg.push('<rect x="' + (lx + 246) + '" y="' + (ly - 9) + '" width="11" height="11" fill="#0d9488" rx="2" /><text x="' + (lx + 261) + '" y="' + ly + '" font-size="11" fill="#374151">바우처·보육료·유아학비</text>');
    svg.push('<line x1="' + (lx + 438) + '" y1="' + (ly - 4) + '" x2="' + (lx + 462) + '" y2="' + (ly - 4) + '" stroke="#d97706" stroke-width="2.4" /><circle cx="' + (lx + 450) + '" cy="' + (ly - 4) + '" r="3.2" fill="#fff" stroke="#d97706" stroke-width="2" /><text x="' + (lx + 468) + '" y="' + ly + '" font-size="11" fill="#374151">누적 수령액</text>');

    svg.push('</svg>');
    return svg.join('');
  }

  // ───────────── 프리셋 ─────────────
  function applyPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    state.children = p.children.map(function (c) {
      return { birth: c.birth, rank: c.rank, care: c.care, kgType: c.kgType, afterSchool: c.afterSchool, freeEdu: c.freeEdu, parenting: c.parenting };
    });
    state.region = p.region;
    state.voucher = p.voucher;
    syncGlobalInputs();
    renderChildList();
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-preset') === key);
    });
    render();
  }

  function syncGlobalInputs() {
    $('regionSel').value = state.region;
    $('voucherChk').checked = state.voucher;
    $('refMonth').value = state.refMonth;
    $('applyDate').value = state.applyDate;
    updateRegionHint();
  }

  function updateRegionHint() {
    var dis = state.region === 'dis1' || state.region === 'dis2';
    var wrap = $('voucherWrap');
    if (!dis) {
      $('voucherChk').checked = false;
      state.voucher = false;
      wrap.classList.remove('disabled');
      $('voucherHint').textContent = '인구감소지역(우대·특별)을 고를 때만 선택할 수 있습니다(아동수당법 제4조⑦ — 월 1만원 상당 추가).';
      $('voucherChk').disabled = true;
    } else {
      $('voucherChk').disabled = false;
      $('voucherHint').textContent = '인구감소지역에서 아동수당을 지역사랑상품권으로 받으면 월 1만원 상당이 추가됩니다(최대 월 3만원).';
    }
  }

  // ───────────── 이벤트 ─────────────
  function bind() {
    // 프리셋 버튼
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });

    $('addChildBtn').addEventListener('click', function () {
      if (state.children.length >= 4) return;
      state.children.push({ birth: '2026-11-15', rank: 2, care: 'home', kgType: 'private', afterSchool: true, freeEdu: true, parenting: 'general' });
      renderChildList();
      render();
    });

    $('resetBtn').addEventListener('click', function () { applyPreset('p1'); });

    $('childList').addEventListener('input', onChildField);
    $('childList').addEventListener('change', onChildField);
    $('childList').addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.classList || !t.classList.contains('btn-remove')) return;
      var rIdx = parseInt(t.getAttribute('data-idx'), 10);
      if (rIdx > 0 && rIdx < state.children.length && state.children.length > 1) {
        state.children.splice(rIdx, 1);
        renderChildList();
        render();
      }
    });

    function onChildField(e) {
      var t = e.target;
      var idx = t.getAttribute('data-idx');
      var field = t.getAttribute('data-field');
      if (idx === null || !field) return;
      idx = parseInt(idx, 10);
      var ch = state.children[idx];
      if (!ch) return;
      if (t.type === 'checkbox') ch[field] = t.checked;
      else if (field === 'rank') ch[field] = parseInt(t.value, 10) || 1;
      else ch[field] = t.value;

      if (field === 'care') {
        var card = $('child' + idx);
        if (card) {
          var kgWrap = $('c' + idx + '_kgWrap');
          var pw = $('c' + idx + '_parentingWrap');
          if (kgWrap) kgWrap.hidden = ch.care !== 'kindergarten';
          if (pw) pw.hidden = ch.care !== 'home';
          var note = $('c' + idx + '_careNote');
          if (note) note.textContent = careNoteText(ch.care);
        }
      }
      render();
    }

    $('regionSel').addEventListener('change', function () {
      state.region = this.value;
      updateRegionHint();
      render();
    });
    $('voucherChk').addEventListener('change', function () {
      state.voucher = this.checked;
      render();
    });
    $('refMonth').addEventListener('change', function () {
      if (parseYM(this.value)) state.refMonth = this.value;
      render();
    });
    $('applyDate').addEventListener('change', function () {
      if (parseYMD(this.value)) state.applyDate = this.value;
      render();
    });
  }

  function init() {
    renderChildList();
    syncGlobalInputs();
    bind();
    applyPreset('p1');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : this);
