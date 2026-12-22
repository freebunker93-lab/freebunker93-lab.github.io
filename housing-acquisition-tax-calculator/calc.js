/* 2026 아파트·주택 취득세 & 생애최초 감면·지방교육세·농특세 계산기 — 계산 로직
   근거(1차 출처, 확인일 2026-12-22):
     - 지방세법 [시행 2026. 7. 1.] [법률 제21308호, 2025. 12. 31., 일부개정]
       · 제11조 제1항 제8호(주택 유상거래 세율): 6억원 이하 1천분의 10,
         6억원 초과 9억원 이하 = (취득당시가액 × 2 / 3억원 − 3) × 1/100
         (소수점 이하 다섯째자리에서 반올림하여 소수점 넷째자리까지), 9억원 초과 1천분의 30
       · 제13조의2(법인의 주택 취득 등 중과):
         법인 = 4% + 중과기준세율 2% × 400% = 12%
         1세대 2주택(조정대상지역, 일시적 2주택 제외) 또는 1세대 3주택(조정대상지역 외) = 4% + 2% × 200% = 8%
         1세대 3주택 이상(조정대상지역) 또는 1세대 4주택 이상(조정대상지역 외) = 4% + 2% × 400% = 12%
       · 제13조의3(주택 수 판단): 신탁주택(위탁자), 조합원입주권, 주택분양권, 주택으로 과세하는 오피스텔 가산
       · 제6조 제19호: 중과기준세율 = 1천분의 20(2%)
       · 제151조 제1항 제1호(지방교육세):
         - 주택 유상거래(제11조 제1항 제8호): 해당 세율 × 50%를 적용해 산출한 금액의 20% (= 취득세율 × 10%)
         - 제13조의2 중과: (제11조 제1항 제7호나목 4% − 중과기준세율 2%) × 20% = 0.4%
         - 지방세감면법령에서 취득세를 감면하는 경우(다목): 감면율을 정하는 경우에는 그 감면율로 지방교육세도 감면
       · 제20조(신고납부): 취득일부터 60일 이내(상속 6개월)
     - 지방세특례제한법 [시행 2026. 6. 2.] [법률 제21738호, 2026. 6. 2., 타법개정]
       · 제36조의3(생애최초 주택 구입에 대한 취득세 감면):
         본인·배우자 무주택(국민), 본인 거주 목적, 취득당시가액 12억원 이하 주택,
         유상거래(부담부증여 제외), 미성년자 제외, 2028년 12월 31일까지
         (이 경우 제13조의2의 세율을 적용하지 아니함 → 제11조 제1항 제8호 세율 1~3%로 산출)
         제1호(300만원 한도): ① 전용 60㎡ 이하 + 3억원(수도권 6억원) 이하 공동주택(아파트 제외)
           ② 전용 60㎡ 이하 + 3억원(수도권 6억원) 이하 도시형 생활주택
           ③ 3억원(수도권 6억원) 이하 다가구주택 중 호수별 전용면적 기재·60㎡ 이하 호수
           ④ 인구감소지역 주택
         제2호(200만원 한도): 그 밖의 주택
         산출세액이 한도 이하 → 면제, 초과 → 한도만큼 공제
         제2항: 2인 이상 공동 취득 시 총 감면액도 300만원/200만원 한도
         제4항: 취득일부터 3년 이내 매각·증여(배우자 지분 제외)·다른 용도(임대 포함) 사용 시 추징
       · 제177조의2 제1항: 면제 시 감면율 85% 제한. 다만 제1호 가목(산출세액 200만원 이하)과
         제2호(제36조의3 제1항 제1호)는 제외 → 생애최초 면제는 100% 면제
     - 농어촌특별세법 [시행 2026. 5. 12.] [법률 제21611호, 2026. 5. 12., 일부개정]
       · 제4조 제11호·제9호, 시행령 제4조 제5항: 국민주택규모(주택법 제2조 제6호: 85㎡ 이하,
         수도권 외 도시지역 아닌 읍·면 지역은 100㎡ 이하) 서민주택은 비과세(감면세액에 대한 농특세도 비과세)
       · 제5조 제1항 제6호: 표준세율을 2%로 적용해 산출한 취득세액 × 10%
         → 일반세율 0.2%, 8% 중과 0.6%(2%+4%), 12% 중과 1.0%(2%+8%)
       · 제5조 제1항 제1호: 감면받은 취득세의 감면세액 × 20%
         → 85㎡(읍·면 100㎡) 초과 주택에서 생애최초 감면 시 추가 부과
     - 주택법 제2조 제6호(국민주택규모: 85㎡ 이하, 수도권 외 도시지역 아닌 읍·면 100㎡ 이하)
     - 공인중개사법 시행규칙 별표 1(주택 중개보수 상한요율, 2021. 10. 19. 신설) — 매매·교환
       상한요율과 한도액(지자체 조례로 다를 수 있고, 상한 이내 협의 결정)
*/
(function () {
  'use strict';

  /* ── 2026년 기준 상수 ─────────────────────────────────────────── */
  var LOW_LIMIT = 600000000;          // 제11조 ① 8호 가목: 6억원 이하 1%
  var HIGH_LIMIT = 900000000;         // 제11조 ① 8호 나·다목: 9억원 경계
  var RATE_LOW = 0.01;                // 6억원 이하 1%
  var RATE_HIGH = 0.03;               // 9억원 초과 3%
  var MID_STD_RATE = 0.04;            // 제11조 ① 7호 나목: 농지 외 4%
  var HEAVY_BASE = 0.02;              // 제6조 19호: 중과기준세율 2%
  var HEAVY_8 = 0.08;                 // 제13조의2: 4% + 2% × 200%
  var HEAVY_12 = 0.12;                // 제13조의2: 4% + 2% × 400%
  var EDU_STD_FACTOR = 0.5 * 0.2;     // 제151조 ① 1호: 세율 × 50% × 20% = 세율 × 10%
  var EDU_HEAVY_RATE = 0.004;         // 제151조 ① 1호 나목: (4% − 2%) × 20% = 0.4%
  var RURAL_BASE_RATE = 0.02;         // 농특세법 제5조 ① 6호: 표준세율을 2%로 적용
  var RURAL_TAX_RATE = 0.10;          // 농특세법 제5조 ① 6호: 10%
  var RURAL_REDUCTION_RATE = 0.20;    // 농특세법 제5조 ① 1호: 감면세액 × 20%
  var RURAL_AREA_LIMIT = 85;          // 서민주택 비과세: 85㎡ 이하(주택법 제2조 6호)
  var RURAL_AREA_LIMIT_EUPMYEON = 100; // 수도권 외 도시지역 아닌 읍·면: 100㎡ 이하
  var FIRST_PRICE_CAP = 1200000000;   // 제36조의3 ①: 취득당시가액 12억원 이하
  var FIRST_LIMIT_CAT1 = 3000000;     // 제36조의3 ① 1호: 300만원
  var FIRST_LIMIT_CAT2 = 2000000;     // 제36조의3 ① 2호: 200만원
  var FIRST_SMALL_AREA = 60;          // 제36조의3 ① 1호 가~다목: 전용면적 60㎡ 이하
  var FIRST_SMALL_PRICE_NONCAP = 300000000; // 제36조의3 ① 1호: 3억원(수도권 6억원) 이하
  var FIRST_SMALL_PRICE_CAP = 600000000;
  var FIRST_END_DATE = '2028-12-31';  // 제36조의3 ①: 2028년 12월 31일까지
  var CLOCK_DAYS = 60;                // 지방세법 제20조: 취득일부터 60일 이내 신고·납부
  var BROKERAGE_TIERS = [
    { under: 50000000, rate: 0.006, cap: 250000, label: '5천만원 미만' },
    { under: 200000000, rate: 0.005, cap: 800000, label: '5천만원 이상 2억원 미만' },
    { under: 900000000, rate: 0.004, cap: null, label: '2억원 이상 9억원 미만' },
    { under: 1200000000, rate: 0.005, cap: null, label: '9억원 이상 12억원 미만' },
    { under: 1500000000, rate: 0.006, cap: null, label: '12억원 이상 15억원 미만' },
    { under: Infinity, rate: 0.007, cap: null, label: '15억원 이상' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }
  function clampInt(n, lo, hi) { n = Math.floor(Number(n) || 0); return Math.min(hi, Math.max(lo, n)); }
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
  function pct(r) { return (Math.round((r || 0) * 10000) / 100).toFixed(2) + '%'; }
  function pct4(r) { return (Math.round((r || 0) * 1000000) / 10000).toFixed(4) + '%'; }

  /* ── 제11조 제1항 제8호 표준세율 ──────────────────────────────── */
  function standardRate(price) {
    price = Math.max(0, Number(price) || 0);
    if (price <= LOW_LIMIT) {
      return { rate: RATE_LOW, pct: 1, band: '6억원 이하 1%', formula: '취득당시가액 × 1%' };
    }
    if (price <= HIGH_LIMIT) {
      var rawPct = price * 2 / 300000000 - 3;           // 1% ~ 3% (단위: %)
      var pct4v = Math.round(rawPct * 10000) / 10000;  // 소수 다섯째자리 반올림 → 넷째자리
      return {
        rate: pct4v / 100,
        pct: pct4v,
        band: '6억원 초과 9억원 이하 연동세율',
        formula: '(취득당시가액 × 2 ÷ 3억원 − 3) × 1/100 = ' + pct4v + '%'
      };
    }
    return { rate: RATE_HIGH, pct: 3, band: '9억원 초과 3%', formula: '취득당시가액 × 3%' };
  }

  /* ── 주택 유형 정규화 ─────────────────────────────────────────── */
  function normalizeType(t) {
    if (t === 'condo' || t === 'urban' || t === 'multi' || t === 'other') return t;
    return 'apartment';
  }
  function normalizeRegion(r) {
    if (r === 'noncapital_city' || r === 'noncapital_eupmyeon') return r;
    return 'capital';
  }
  var TYPE_LABEL = {
    apartment: '아파트',
    condo: '공동주택(아파트 외 — 연립·다세대)',
    urban: '도시형 생활주택',
    multi: '다가구주택(호수별 전용면적 기재)',
    other: '단독주택·그 외 주택'
  };
  var REGION_LABEL = {
    capital: '수도권(서울·인천·경기)',
    noncapital_city: '비수도권 도시지역',
    noncapital_eupmyeon: '비수도권 읍·면 지역(도시지역 아님)'
  };
  var COUNT_LABEL = { 1: '1주택', 2: '2주택', 3: '3주택', 4: '4주택 이상' };

  /* ── 중개보수 상한(매매·교환) ──────────────────────────────────── */
  function brokerageInfo(price) {
    price = Math.max(0, Number(price) || 0);
    for (var i = 0; i < BROKERAGE_TIERS.length; i++) {
      var t = BROKERAGE_TIERS[i];
      if (price < t.under) {
        var raw = floorWon(price * t.rate);
        var capped = t.cap != null && raw > t.cap;
        var amount = capped ? t.cap : raw;
        return {
          rate: t.rate, ratePct: Math.round(t.rate * 1000) / 10, cap: t.cap,
          amount: amount, capped: capped, tier: t.label
        };
      }
    }
    return { rate: 0.007, ratePct: 0.7, cap: null, amount: floorWon(price * 0.007), capped: false, tier: '15억원 이상' };
  }

  /* ── 취득세 계산 ──────────────────────────────────────────────── */
  function compute(i) {
    i = i || {};
    var price = Math.max(0, Number(i.price) || 0);
    var area = Math.max(0, Number(i.area) || 0);
    var region = normalizeRegion(i.region);
    var type = normalizeType(i.housingType);
    var count = clampInt(i.householdCount, 1, 4);
    var adjusted = !!i.adjusted;
    var corporate = !!i.corporate;
    var temporary = !!i.temporary;
    var populationDecline = !!i.populationDecline;
    var firstTimeReq = !!i.firstTime;

    // 생애최초 감면 대상 여부(요건 체크 + 취득당시가액 12억원 이하 + 법인 아님)
    var firstTimeEligible = firstTimeReq && !corporate && price > 0 && price <= FIRST_PRICE_CAP;
    var firstTimeOverCap = firstTimeReq && !corporate && price > FIRST_PRICE_CAP;

    // ── 적용 세율: 제13조의2 중과 판정 ──
    var heavyRate = 0;
    var heavyKind = 'none';
    if (corporate) {
      heavyRate = HEAVY_12;
      heavyKind = 'corporate';
    } else if (firstTimeEligible) {
      // 제36조의3 ①: 생애최초 감면 시 제13조의2 세율을 적용하지 않음
      heavyRate = 0;
      heavyKind = 'first_time_override';
    } else if (count === 2 && adjusted) {
      if (temporary) { heavyRate = 0; heavyKind = 'temporary_2'; }
      else { heavyRate = HEAVY_8; heavyKind = 'adjusted_2'; }
    } else if (count === 3) {
      if (adjusted) { heavyRate = HEAVY_12; heavyKind = 'adjusted_3'; }
      else { heavyRate = HEAVY_8; heavyKind = 'nonadjusted_3'; }
    } else if (count >= 4) {
      heavyRate = HEAVY_12; heavyKind = 'four_plus';
    }

    var std = standardRate(price);
    var appliedRate = heavyRate > 0 ? heavyRate : std.rate;
    var appliedPct = heavyRate > 0 ? Math.round(heavyRate * 1000) / 10 : std.pct;
    var rateLabel;
    if (heavyKind === 'corporate') rateLabel = '중과 12% — 법인·법인 아닌 단체 (제13조의2 ① 1호)';
    else if (heavyKind === 'adjusted_2') rateLabel = '중과 8% — 조정대상지역 1세대 2주택 (제13조의2 ① 2호)';
    else if (heavyKind === 'adjusted_3') rateLabel = '중과 12% — 조정대상지역 1세대 3주택 이상 (제13조의2 ① 3호)';
    else if (heavyKind === 'nonadjusted_3') rateLabel = '중과 8% — 조정대상지역 외 1세대 3주택 (제13조의2 ① 2호)';
    else if (heavyKind === 'four_plus') rateLabel = '중과 12% — 조정대상지역 외 1세대 4주택 이상 (제13조의2 ① 3호)';
    else if (heavyKind === 'temporary_2') rateLabel = '표준세율 ' + std.pct + '% — 일시적 2주택 중과 제외 (제13조의2 ① 2호 단서, 시행령 제28조의5)';
    else if (heavyKind === 'first_time_override') rateLabel = '표준세율 ' + std.pct + '% — 생애최초 감면 시 제13조의2 미적용 (제36조의3 ①)';
    else if (std.pct === 1) rateLabel = '표준세율 1% — 6억원 이하 (제11조 ① 8호 가목)';
    else if (std.pct === 3) rateLabel = '표준세율 3% — 9억원 초과 (제11조 ① 8호 다목)';
    else rateLabel = '표준세율 ' + std.pct + '% — 6억원 초과 9억원 이하 연동세율 (제11조 ① 8호 나목)';

    // 취득세 산출세액(감면 전)
    var taxBefore = floorWon(price * appliedRate);

    // ── 생애최초 감면 (제36조의3) ──
    var firstCat = 0;         // 0 = 해당 없음, 1 = 300만원 한도, 2 = 200만원 한도
    var firstReason = '';
    if (firstTimeEligible) {
      var smallPriceCap = (region === 'capital') ? FIRST_SMALL_PRICE_CAP : FIRST_SMALL_PRICE_NONCAP;
      var isSmallType = (type === 'condo' || type === 'urban' || type === 'multi');
      if (populationDecline) {
        firstCat = 1;
        firstReason = '제1호 라목 — 인구감소지역 주택 (300만원 한도)';
      } else if (isSmallType && area <= FIRST_SMALL_AREA && price <= smallPriceCap) {
        firstCat = 1;
        firstReason = '제1호 ' + (type === 'condo' ? '가목 — 전용 60㎡ 이하·' + (region === 'capital' ? '수도권 6억원' : '3억원') + ' 이하 공동주택(아파트 제외)'
          : (type === 'urban' ? '나목 — 전용 60㎡ 이하·' + (region === 'capital' ? '수도권 6억원' : '3억원') + ' 이하 도시형 생활주택'
            : '다목 — ' + (region === 'capital' ? '수도권 6억원' : '3억원') + ' 이하 다가구주택의 60㎡ 이하 호수')) + ' (300만원 한도)';
      } else {
        firstCat = 2;
        firstReason = '제2호 — 그 밖의 주택 (200만원 한도)';
      }
    }
    var firstLimit = firstCat === 1 ? FIRST_LIMIT_CAT1 : (firstCat === 2 ? FIRST_LIMIT_CAT2 : 0);
    var reduction = 0;
    var exempt = false;
    if (firstCat > 0) {
      if (taxBefore <= firstLimit) { reduction = taxBefore; exempt = true; }
      else { reduction = firstLimit; exempt = false; }
    }
    var taxAfter = Math.max(0, taxBefore - reduction);

    // ── 지방교육세 (제151조 ① 1호) ──
    var eduBefore;
    if (heavyRate > 0) eduBefore = floorWon(price * EDU_HEAVY_RATE);
    else eduBefore = floorWon(price * appliedRate * EDU_STD_FACTOR);
    var eduReduced = (exempt && firstCat > 0);   // 전액 면제 → 지방교육세도 0
    var edu = eduReduced ? 0 : eduBefore;

    // ── 농어촌특별세 (농특세법 제4조·제5조) ──
    var areaLimit = (region === 'noncapital_eupmyeon') ? RURAL_AREA_LIMIT_EUPMYEON : RURAL_AREA_LIMIT;
    var ruralSubject = area > areaLimit;
    var ruralStdRate = RURAL_BASE_RATE;
    if (heavyRate > 0) ruralStdRate = RURAL_BASE_RATE + (heavyRate - MID_STD_RATE); // 8% → 6%, 12% → 10%
    var ruralBaseTax = floorWon(price * ruralStdRate);
    var ruralBasic = ruralSubject ? floorWon(ruralBaseTax * RURAL_TAX_RATE) : 0;
    var ruralOnReduction = (ruralSubject && reduction > 0) ? floorWon(reduction * RURAL_REDUCTION_RATE) : 0;
    var rural = ruralBasic + ruralOnReduction;

    var total = taxAfter + edu + rural;
    var totalBefore = taxBefore + eduBefore + ruralBasic;
    var savings = totalBefore - total;
    var effectiveRate = price > 0 ? total / price : 0;
    var broker = brokerageInfo(price);

    var warnings = [];
    if (firstTimeOverCap) warnings.push('생애최초 감면은 취득당시가액 12억원 이하 주택만 대상입니다(제36조의3 ①). 12억원을 넘어 감면은 적용하지 않았습니다.');
    if (firstTimeReq && !firstTimeOverCap && price > 0 && count > 1) warnings.push('생애최초 감면은 본인·배우자가 주택을 소유한 사실이 없는 경우에만 적용됩니다(제36조의3 ①·③). 주택 수를 2주택 이상으로 고른 경우에도 감면 요건이 맞는지 확인하세요.');
    if (corporate && firstTimeReq) warnings.push('법인은 생애최초 감면 대상이 아닙니다(제36조의3 ① 본문 "본인(대한민국 국민으로 한정한다)"). 법인 중과 12%를 적용했습니다.');
    if (count >= 2 && !corporate && !temporary && !(count === 2 && !adjusted) && !firstTimeEligible) warnings.push('다주택 중과세율이 적용되었습니다(제13조의2 ①). 주택 수에는 조합원입주권·주택분양권·주택으로 과세하는 오피스텔·신탁주택(위탁자)도 가산됩니다(제13조의3).');
    if (heavyKind === 'temporary_2') warnings.push('일시적 2주택은 3년(종전·신규 모두 조정대상지역이면 2년) 이내 종전 주택을 처분하는 조건에서 중과를 제외합니다(시행령 제28조의5). 기한을 넘기면 중과됩니다.');
    if (firstCat > 0 && !exempt) warnings.push('생애최초 감면은 일부만 공제(한도 ' + won(firstLimit) + ')되었습니다. 이 경우 지방교육세는 지방세법 제151조 제1항 제1호 다목 1)의 "감면율" 규정이 정액 공제에는 적용되지 않는다는 보수적 해석으로 감면 전 산출세액 기준으로 계산했습니다 — 관할 시·군·구에서 실제 감면 범위를 확인하세요.');
    if (firstCat > 0 && exempt) warnings.push('생애최초 감면으로 취득세 산출세액(' + won(taxBefore) + ')이 한도(' + won(firstLimit) + ') 이하라 전액 면제되고, 지방교육세도 함께 0원입니다.');
    if (firstCat > 0) warnings.push('생애최초 감면을 받은 뒤 취득일부터 3년 이내에 매각·증여(배우자 지분 제외)하거나 임대 등 다른 용도로 사용하면 감면세액을 추징합니다(제36조의3 ④).');
    if (ruralSubject && reduction > 0) warnings.push('전용면적이 ' + areaLimit + '㎡를 넘어 서민주택 비과세에서 제외됩니다. 기본 농어촌특별세 ' + won(ruralBasic) + '에 감면세액의 20%(' + won(ruralOnReduction) + ')가 더해집니다(농특세법 제5조 ① 1호).');
    if (!ruralSubject && price > 0) warnings.push('전용면적 ' + area + '㎡는 ' + (region === 'noncapital_eupmyeon' ? '비수도권 읍·면 ' : '') + areaLimit + '㎡ 이하(국민주택규모)라 농어촌특별세가 비과세입니다(농특세법 제4조 제11호).');

    return {
      price: price, area: area, region: region, regionLabel: REGION_LABEL[region],
      housingType: type, housingTypeLabel: TYPE_LABEL[type],
      householdCount: count, countLabel: COUNT_LABEL[count],
      adjusted: adjusted, corporate: corporate, temporary: temporary,
      populationDecline: populationDecline, firstTime: firstTimeReq,
      firstTimeEligible: firstTimeEligible, firstTimeOverCap: firstTimeOverCap,
      stdRate: std.rate, stdPct: std.pct, stdBand: std.band, stdFormula: std.formula,
      heavyRate: heavyRate, heavyKind: heavyKind,
      appliedRate: appliedRate, appliedPct: appliedPct, rateLabel: rateLabel,
      taxBefore: taxBefore, firstCat: firstCat, firstReason: firstReason, firstLimit: firstLimit,
      reduction: reduction, exempt: exempt, taxAfter: taxAfter,
      eduBefore: eduBefore, eduReduced: eduReduced, edu: edu,
      areaLimit: areaLimit, ruralSubject: ruralSubject, ruralStdRate: ruralStdRate,
      ruralBaseTax: ruralBaseTax, ruralBasic: ruralBasic, ruralOnReduction: ruralOnReduction,
      rural: rural, total: total, totalBefore: totalBefore, savings: savings,
      effectiveRate: effectiveRate, brokerage: broker,
      brokerLabel: broker.tier + ' · 상한요율 ' + broker.ratePct + '%',
      warnings: warnings
    };
  }

  /* ── 화면 표시용 헬퍼 ─────────────────────────────────────────── */
  function fmtRatePct(v) {
    var r = Math.round((v || 0) * 10000) / 10000; // 이미 % 단위인 값을 소수 넷째자리까지
    return String(r);
  }

  var PRESETS = {
    'p-default': {
      price: '500000000', area: '84', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-first': {
      price: '500000000', area: '84', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: true
    },
    'p-first-condo': {
      price: '500000000', area: '59', region: 'capital', housingType: 'condo',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: true
    },
    'p-first-pop': {
      price: '400000000', area: '84', region: 'noncapital_city', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: true, temporary: false, firstTime: true
    },
    'p-first-big': {
      price: '1200000000', area: '101', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: true
    },
    'p-mid': {
      price: '700000000', area: '84', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-over9': {
      price: '1000000000', area: '84', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-heavy8': {
      price: '800000000', area: '101', region: 'capital', housingType: 'apartment',
      householdCount: '2', adjusted: 'yes', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-heavy12': {
      price: '800000000', area: '101', region: 'capital', housingType: 'apartment',
      householdCount: '3', adjusted: 'yes', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-temp2': {
      price: '800000000', area: '84', region: 'capital', housingType: 'apartment',
      householdCount: '2', adjusted: 'yes', corporate: 'no',
      populationDecline: false, temporary: true, firstTime: false
    },
    'p-corp': {
      price: '800000000', area: '101', region: 'capital', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'yes',
      populationDecline: false, temporary: false, firstTime: false
    },
    'p-eupmyeon100': {
      price: '700000000', area: '100', region: 'noncapital_eupmyeon', housingType: 'apartment',
      householdCount: '1', adjusted: 'no', corporate: 'no',
      populationDecline: false, temporary: false, firstTime: false
    }
  };
  var DEFAULT_PRESET = 'p-default';

  function readInputs() {
    return {
      price: num((el('price') || {}).value),
      area: num((el('area') || {}).value),
      region: (el('region') || {}).value || 'capital',
      housingType: (el('housingType') || {}).value || 'apartment',
      householdCount: num((el('householdCount') || {}).value) || 1,
      adjusted: ((el('adjusted') || {}).value || 'no') === 'yes',
      corporate: ((el('corporate') || {}).value || 'no') === 'yes',
      populationDecline: !!((el('populationDecline') || {}).checked),
      temporary: !!((el('temporary') || {}).checked),
      firstTime: !!((el('firstTime') || {}).checked)
    };
  }

  var lastResult = null;

  function buildChartSvg(r) {
    var parts = [
      { key: '취득세(감면 후)', val: r.taxAfter, color: '#2563eb' },
      { key: '지방교육세', val: r.edu, color: '#0ea5a4' },
      { key: '농어촌특별세', val: r.rural, color: '#f59e0b' }
    ];
    var total = r.total;
    var W = 640, H = 28, x = 0;
    var rects = '';
    if (total <= 0) {
      rects = '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="6" fill="#e5e7eb"></rect>';
    } else {
      parts.forEach(function (p) {
        if (p.val <= 0) return;
        var w = p.val / total * W;
        rects += '<rect x="' + (Math.round(x * 100) / 100) + '" y="0" width="' + (Math.round(w * 100) / 100) + '" height="' + H + '" fill="' + p.color + '"></rect>';
        x += w;
      });
    }
    var legend = parts.map(function (p) {
      var share = total > 0 ? (p.val / total * 100) : 0;
      return '<span class="lg-item"><i style="background:' + p.color + '"></i>' + p.key + ' ' + won(p.val)
        + ' <b>(' + (Math.round(share * 10) / 10) + '%)</b></span>';
    }).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="28" role="img" aria-label="취득세·지방교육세·농어촌특별세 구성비 막대" preserveAspectRatio="none">'
      + rects + '</svg><div class="lg">' + legend + '</div>';
  }

  function renderMain() {
    if (!el('price')) return;
    var inp = readInputs();
    var r = compute(inp);
    lastResult = r;

    el('resBig').textContent = won(r.total);
    el('resCap').textContent = '예상 총 납부 세액 (취득세 감면 후 + 지방교육세 + 농어촌특별세)';
    el('resSub').textContent = '취득세 ' + won(r.taxAfter) + (r.reduction > 0 ? ' (감면 전 ' + won(r.taxBefore) + ' − 감면 ' + won(r.reduction) + ')' : '')
      + ' + 지방교육세 ' + won(r.edu) + ' + 농어촌특별세 ' + won(r.rural)
      + ' · 실효세율 ' + pct(r.effectiveRate);

    el('miniRate').textContent = fmtRatePct(r.appliedPct) + '%' + (r.heavyRate > 0 ? ' (중과)' : ' (표준)');
    el('miniTax').textContent = won(r.taxAfter);
    el('miniEduRural').textContent = won(r.edu + r.rural);
    el('miniSaving').textContent = r.reduction > 0 ? '−' + won(r.reduction) + (r.exempt ? ' (전액 면제)' : '') : '해당 없음';

    var hero = el('resHero');
    hero.className = 'result-hero' + (r.total === 0 ? ' win-region' : '');

    var firstNote;
    if (r.firstCat > 0) {
      firstNote = r.firstReason + ' · 산출세액 ' + won(r.taxBefore) + ' → ' + (r.exempt ? '면제' : '공제 ' + won(r.reduction))
        + (r.reduction > r.taxBefore ? '' : '');
    } else if (r.firstTimeOverCap) {
      firstNote = '생애최초 감면 기준 초과(취득당시가액 12억원 초과) → 감면 없음';
    } else if (r.firstTime) {
      firstNote = '해당 없음';
    } else {
      firstNote = '생애최초 감면 미신청 — 해당 없음';
    }

    var eduNote = r.eduReduced
      ? '취득세 전액 면제(감면율 100%) → 지방교육세도 0원 (제151조 ① 1호 다목 1)'
      : (r.heavyRate > 0
        ? '(4% − 중과기준세율 2%) × 20% = 0.4% (제151조 ① 1호 나목)'
        : (r.exempt ? '' : '취득세율 ' + fmtRatePct(r.appliedPct) + '% × 50% × 20% = ' + fmtRatePct(r.appliedPct * 0.1) + '%'
          + (r.reduction > 0 ? ' — 생애최초 정액 공제 시에는 감면 전 산출세액 기준(보수적 계산)' : '')));

    var ruralNote;
    if (!r.ruralSubject) {
      ruralNote = '전용면적 ' + r.area + '㎡ ≤ ' + r.areaLimit + '㎡ → 서민주택 비과세 (농특세법 제4조 제11호)';
    } else {
      ruralNote = '전용면적 ' + r.area + '㎡ > ' + r.areaLimit + '㎡ → ' + (Math.round(r.ruralStdRate * 1000) / 10) + '% × 10% = ' + won(r.ruralBasic);
      if (r.ruralOnReduction > 0) ruralNote += ' + 감면세액 ' + won(r.reduction) + ' × 20% = ' + won(r.ruralOnReduction);
    }

    var rows = [
      ['취득가액 (취득당시가액)', '매매가액 등 사실상 취득가격 — 지방세법 제10조의3', won(r.price)],
      ['적용 취득세율', r.rateLabel, fmtRatePct(r.appliedPct) + '%'],
      ['취득세 산출세액 (감면 전)', '취득당시가액 × ' + fmtRatePct(r.appliedPct) + '% (원 미만 절사)', won(r.taxBefore)],
      ['(−) 생애최초 주택 구입 취득세 감면 (제36조의3)', firstNote, r.reduction > 0 ? '−' + won(r.reduction) : '0원'],
      ['<strong>취득세 (감면 후)</strong>', r.reduction > 0 ? '산출세액 − 감면세액' : '감면 없음', '<strong>' + won(r.taxAfter) + '</strong>'],
      ['(+) 지방교육세 (제151조)', eduNote, won(r.edu)],
      ['(+) 농어촌특별세 (농특세법 제4조·제5조)', ruralNote, won(r.rural)],
      ['<strong>총 납부 세액 (예상)</strong>', '취득세(감면 후) + 지방교육세 + 농어촌특별세', '<strong>' + won(r.total) + '</strong>'],
      ['실효세율', '총 납부 세액 ÷ 취득가액 ' + won(r.price), pct(r.effectiveRate)],
      ['참고 — 중개보수 상한 (매매·교환)', r.brokerLabel + (r.brokerage.capped ? ' · 한도액 적용' : '') + ' · 세금 아님(별도)', won(r.brokerage.amount)],
      ['참고 — 감면 없을 때 세액', '생애최초 감면 미적용 기준 (취득세 ' + won(r.taxBefore) + ' + 지방교육세 ' + won(r.eduBefore) + ' + 농특세 ' + won(r.ruralBasic) + ')', won(r.totalBefore)],
      ['참고 — 감면·면제 세액', r.reduction > 0 ? (r.exempt ? '취득세 면제 + 지방교육세 면제' : '취득세 공제') : '해당 없음', r.reduction > 0 ? '−' + won(r.savings) : '0원']
    ];
    el('detailBody').innerHTML = rows.map(function (row) {
      return '<tr><th>' + row[0] + '</th><td>' + row[1] + '</td><td class="num">' + row[2] + '</td></tr>';
    }).join('');

    el('chartBox').innerHTML = buildChartSvg(r);

    var msg = el('resMsg');
    var notes = [];
    var level = (r.reduction > 0 || r.total === 0) ? 'ok' : 'pay';
    if (r.total === 0) {
      notes.push('취득세·지방교육세·농어촌특별세 합계가 0원입니다.');
    } else {
      notes.push('예상 총 납부 세액은 ' + won(r.total) + ' (취득세 ' + won(r.taxAfter) + ' + 지방교육세 ' + won(r.edu) + ' + 농특세 ' + won(r.rural) + '), 취득가액 기준 실효세율 ' + pct(r.effectiveRate) + '입니다.');
    }
    if (r.reduction > 0) notes.push('생애최초 감면으로 ' + won(r.reduction) + '을 줄였습니다' + (r.exempt ? ' (전액 면제).' : ' (한도 ' + won(r.firstLimit) + ' 공제).'));
    r.warnings.forEach(function (w) { notes.push(w); });
    notes.push('취득세는 취득일(잔금일과 등기일 중 빠른 날)부터 60일 이내에 신고·납부해야 합니다(지방세법 제20조). 이 계산기는 조례에 따른 세율 조정(제14조), 감면·비과세 특례(인구감소지역 외 지자체 조례, 미분양주택 등)와 중과 예외(시행령 제28조의2~제28조의6) 일부를 반영하지 않았습니다.');
    msg.innerHTML = '<strong>' + (level === 'ok' ? '✔ ' : 'ℹ ') + '예상 총 납부 세액 ' + won(r.total) + '</strong><br />'
      + notes.map(function (t) { return '· ' + t; }).join('<br />');
    msg.className = 'warn' + (level === 'ok' ? ' elig-ok' : '');
  }

  /* ── 값 설정·바인딩 ──────────────────────────────────────────────── */
  function setValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (!e) return;
      if (e.type === 'checkbox') e.checked = !!obj[id];
      else if (e.classList && e.classList.contains('money-input')) e.value = comma(obj[id]);
      else e.value = obj[id];
    });
    renderMain();
  }

  function bindControls() {
    ['region', 'housingType', 'householdCount', 'adjusted', 'corporate',
      'area', 'populationDecline', 'temporary', 'firstTime'].forEach(function (id) {
      var e = el(id);
      if (e) { e.addEventListener('input', renderMain); e.addEventListener('change', renderMain); }
    });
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
        renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-fill]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        renderMain();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () {
        var p = PRESETS[b.getAttribute('data-preset')];
        if (p) setValues(p);
      });
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { setValues(PRESETS[DEFAULT_PRESET]); });
    var pb = el('printBtn');
    if (pb) pb.addEventListener('click', function () { window.print(); });
    var cb = el('csvBtn');
    if (cb) cb.addEventListener('click', function () { downloadCsv(); });
  }

  function csvEscape(v) {
    var s = String(v == null ? '' : v).replace(/<\/*strong>/g, '');
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildCsv(r) {
    var lines = [];
    lines.push(['항목', '값', '내역'].map(csvEscape).join(','));
    lines.push(['기준일', '2026-12-22', '지방세법·지방세특례제한법·농어촌특별세법 기준 참고용'].map(csvEscape).join(','));
    lines.push(['취득가액(취득당시가액)', r.price, r.regionLabel + ' · ' + r.housingTypeLabel + ' · 전용 ' + r.area + '㎡'].map(csvEscape).join(','));
    lines.push(['취득 후 세대 주택 수', r.countLabel, (r.adjusted ? '조정대상지역' : '조정대상지역 외') + (r.corporate ? ' · 법인' : '')].map(csvEscape).join(','));
    lines.push(['적용 취득세율', fmtRatePct(r.appliedPct) + '%', r.rateLabel].map(csvEscape).join(','));
    lines.push(['취득세 산출세액(감면 전)', r.taxBefore, ''].map(csvEscape).join(','));
    lines.push(['생애최초 감면', r.reduction, r.firstCat > 0 ? r.firstReason + (r.exempt ? ' (면제)' : ' (공제)') : ''].map(csvEscape).join(','));
    lines.push(['취득세(감면 후)', r.taxAfter, ''].map(csvEscape).join(','));
    lines.push(['지방교육세', r.edu, r.eduReduced ? '취득세 전액 면제로 0원' : ''].map(csvEscape).join(','));
    lines.push(['농어촌특별세', r.rural, r.ruralSubject ? ('기본 ' + r.ruralBasic + (r.ruralOnReduction > 0 ? ' + 감면분 ' + r.ruralOnReduction : '')) : '서민주택 비과세'].map(csvEscape).join(','));
    lines.push(['총 납부 세액(예상)', r.total, ''].map(csvEscape).join(','));
    lines.push(['실효세율', pct(r.effectiveRate), ''].map(csvEscape).join(','));
    lines.push(['중개보수 상한 참고(매매·교환)', r.brokerage.amount, r.brokerLabel + (r.brokerage.capped ? ' · 한도액 적용' : '')].map(csvEscape).join(','));
    lines.push(['참고 — 감면 없을 때 세액', r.totalBefore, ''].map(csvEscape).join(','));
    lines.push(['참고 — 감면·면제 세액', r.savings, ''].map(csvEscape).join(','));
    lines.push(['면책', '참고용 모의 계산 · 세무·법률 자문 아님', '실제 세액은 위택스·관할 시·군·구에서 확인'].map(csvEscape).join(','));
    return lines.join('\r\n') + '\r\n';
  }

  function downloadCsv() {
    var r = lastResult || compute(readInputs());
    var csv = buildCsv(r);
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'housing-acquisition-tax-2026.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function init() {
    if (!el('price')) return;
    bindControls();
    setValues(PRESETS[DEFAULT_PRESET]);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__housingAcqTaxCalc = {
    compute: compute,
    standardRate: standardRate,
    brokerageInfo: brokerageInfo,
    buildCsv: buildCsv,
    buildChartSvg: buildChartSvg,
    floorWon: floorWon,
    won: won,
    comma: comma,
    pct: pct,
    PRESETS: PRESETS,
    DEFAULT_PRESET: DEFAULT_PRESET,
    CONST: {
      LOW_LIMIT: LOW_LIMIT, HIGH_LIMIT: HIGH_LIMIT, RATE_LOW: RATE_LOW, RATE_HIGH: RATE_HIGH,
      MID_STD_RATE: MID_STD_RATE, HEAVY_BASE: HEAVY_BASE, HEAVY_8: HEAVY_8, HEAVY_12: HEAVY_12,
      EDU_STD_FACTOR: EDU_STD_FACTOR, EDU_HEAVY_RATE: EDU_HEAVY_RATE,
      RURAL_BASE_RATE: RURAL_BASE_RATE, RURAL_TAX_RATE: RURAL_TAX_RATE, RURAL_REDUCTION_RATE: RURAL_REDUCTION_RATE,
      RURAL_AREA_LIMIT: RURAL_AREA_LIMIT, RURAL_AREA_LIMIT_EUPMYEON: RURAL_AREA_LIMIT_EUPMYEON,
      FIRST_PRICE_CAP: FIRST_PRICE_CAP, FIRST_LIMIT_CAT1: FIRST_LIMIT_CAT1, FIRST_LIMIT_CAT2: FIRST_LIMIT_CAT2,
      FIRST_SMALL_AREA: FIRST_SMALL_AREA, FIRST_SMALL_PRICE_NONCAP: FIRST_SMALL_PRICE_NONCAP,
      FIRST_SMALL_PRICE_CAP: FIRST_SMALL_PRICE_CAP, FIRST_END_DATE: FIRST_END_DATE, CLOCK_DAYS: CLOCK_DAYS
    }
  };
})();
