/*!
 * 2026~2027 주택연금 예상 월지급금 & 총수령액 비교 계산기 (웹도구 50호)
 * 순수 JS 엔진(HPC) + UI. 외부 요청·라이브러리 0. 서버 호출 없음.
 *
 * 1차 출처 기준일: 2026-12-31 (KST) / 월지급금 일람표 기준: 2026-06-01 신청접수분
 *  - 한국주택금융공사 「월수령액 및 인출한도 일람표('26.6월)」 (2026.6.1. 신청접수분부터, 종신지급방식 정액형, 부부 중 연소자 기준)
 *      · 일반주택 55~90세(1세 단위) × 2·3·4·5·6·7·9·12억 원(1세 일람표 값) + 55~90세(5세 단위) × 1~12억 원 전체
 *      · 주거목적 오피스텔 55~90세(5세 단위) × 1~12억 원
 *      · 우대형 55~90세(5세 단위) × 1억·2억 원
 *  - 금융위원회·한국주택금융공사 「'26년도 주택연금 개선방안」(2026-02-05) 및 보도자료
 *      · 2026.3.1. 신규신청: 계리모형 재설계로 월지급금 인상(평균 72세·4억 129.7만→133.8만, +3.13%)
 *      · 2026.3.1. 신규신청: 초기보증료 주택가격의 1.5%→1.0%, 연보증료 대출잔액의 0.75%→0.95%, 초기보증료 환급기간 3년→5년
 *      · 2026.6.1. 신규신청: 우대형(기초연금 수급권자 부부 중 1인 + 부부합산 1주택 + 시가 2.5억 미만) 중 시가 1.8억 미만 우대 폭 확대
 *      · 2026.6.1.: 실거주 의무 예외(입원·자녀 봉양·노인주거복지시설 입주 등), 세대이음 주택연금
 *  - 한국주택금융공사 「주택연금 설명서 및 체크리스트(저당권방식)」 [서식2] (개정 2026.5.18., 시행 2026.6.1.)
 *      · 지급방식 7종(종신지급·종신혼합·확정기간혼합·대출상환·대출상환우대·우대지급·우대혼합), 지급유형 3종(정액형·초기증액형·정기증가형)
 *      · 초기증액형: 증액기간 후 월지급금이 70%로 감소, 정기증가형: 매 3년마다 4.5%씩 증가
 *      · 초기보증료 주택가격의 1.0%(고가·고령 시 1.0% 미만 가능), 연보증료 보증잔액의 연 0.95%(대출상환·대출상환우대는 1.0%)
 *      · 주택가격이 12억 원을 초과하면 12억 원으로 보고 지급금액 결정
 *      · 지급방식별 인출한도: 종신혼합·확정기간혼합 대출한도 50%(재건축 등 분담금 70%), 대출상환 50% 초과 90% 이하, 확정기간 의무설정인출한도 5%
 *      · 확정기간혼합 지급기간 대상연령: 10년형 65~74세, 15년형 60~74세, 20년형 55~68세, 25년형 55~63세, 30년형 55~57세
 *  - 「한국주택금융공사법」 [시행 2026.1.2.] [법률 제21065호]
 *      · 제2조 제8호의2(주택담보노후연금보증, 배우자 포함 연령 이상) · 제9조④⑤(보증기준, 연 1회 이상 재산정)
 *      · 제43조의2(설명의무) · 제43조의8(초기보증료·보증료) · 제43조의11②(고가주택 기준가액을 담보주택 가격으로)
 *  - 「한국주택금융공사법 시행령」 제3조의2(주택담보노후연금보증의 대상 등: 부부 중 1인 만 55세 이상 등),
 *      제28조의9(대상주택 가격: 12억 원, 시행 2026-10-01), 제28조의7(보증료율 상한)
 *  - 법제처 「찾기 쉬운 생활법령 주택연금」(2026-12-15 기준): 보유주택수 판정(공시가격 합산 12억 이하 등),
 *      가입비용(초기 1.0%·연 0.95%·대출상환 1.0%), 우대형 요건
 *  - 대출한도 상한 6억 원(2023.10.12.~, 공사 안내: 100세까지 월지급금의 현재가치, 최대 6억 원)
 *
 * 계산 모델(공사 산정식은 비공개 — 참고용 추정):
 *  - 일람표에 있는 칸(1세×8구간, 5세×12구간)은 공사 공개 값 그대로, 그 외 가격은 같은 나이 행의
 *    공개 값으로 가격 비례(원점 통과 최소제곱 기울기) + 상한(연령별 최고값)으로 보간.
 *  - 지급유형 전환(초기증액형·정기증가형)과 지급방식 전환(혼합·확정기간·대출상환·우대)은
 *    연 5.5% 할인·100세 만기 가정의 현재가치 중립 모형. 5.5%는 2026-12-15 공사 예상연금 조회 예시
 *    (70세·3억: 초기증액형 10년 1,075,750원·정기증가형 795,960원, 70세·5억: 초기증액형 3년 2,030,000원)에
 *    맞춘 보정값이며 공사 공식 산식이 아님.
 */
(function (root) {
  'use strict';

  var WON = 1;
  var EOK = 100000000;

  var CONST = {
    VERSION: '1.0.0',
    BASE_DATE: '2026-12-31',
    TABLE_DATE: '2026-06-01',
    AGE_MIN: 55,
    AGE_TABLE_MAX: 90,
    AGE_CAP: 100,
    ELIG_PRICE_CAP: 12 * EOK,
    LOAN_CAP: 6 * EOK,
    INITIAL_FEE_RATE: 0.010,
    ANNUAL_FEE_RATE: 0.0095,
    ANNUAL_FEE_RATE_REPAY: 0.0100,
    REFUND_YEARS: 5,
    TYPE_DISCOUNT: 0.055,
    EARLY_DROP: 0.7,
    EARLY_YEARS: [3, 5, 7, 10],
    STEP_RATE: 0.045,
    STEP_EVERY: 3,
    FIXED_YEARS: [10, 15, 20, 25, 30],
    FIXED_AGE_RANGE: { 10: [65, 74], 15: [60, 74], 20: [55, 68], 25: [55, 63], 30: [55, 57] },
    PREF_HOME_CAP: 250000000,
    PREF_EXPANDED_CAP: 180000000,
    DEFAULT_LOAN_RATE: 0.040,
    DEFAULT_GROWTH: 0.0,
    PRICE_ANCHORS: [2 * EOK, 3 * EOK, 4 * EOK, 5 * EOK, 6 * EOK, 7 * EOK, 9 * EOK, 12 * EOK],
    PRICE_5: [1 * EOK, 2 * EOK, 3 * EOK, 4 * EOK, 5 * EOK, 6 * EOK, 7 * EOK, 8 * EOK, 9 * EOK, 10 * EOK, 11 * EOK, 12 * EOK],
    AGE_5: [55, 60, 65, 70, 75, 80, 85, 90]
  };

  /* ───────────────────────── 공식 일람표 (2026-06-01 신청접수분) ───────────────────────── */

  // 일반주택 · 종신지급방식 정액형 · 부부 중 연소자 · 원/월
  // 1세 단위 일람표 — 가격 구간 [2,3,4,5,6,7,9,12]억 원 (55세~90세)
  var GENERAL_1 = [
    [312000, 468000, 624000, 780000, 936000, 1092000, 1404000, 1872000], // 55
    [333000, 500000, 666000, 833000, 1000000, 1166000, 1500000, 2000000], // 56
    [352000, 529000, 705000, 882000, 1058000, 1234000, 1587000, 2116000], // 57
    [373000, 560000, 747000, 933000, 1120000, 1307000, 1681000, 2241000], // 58
    [398000, 598000, 797000, 997000, 1196000, 1396000, 1795000, 2393000], // 59
    [421000, 632000, 842000, 1053000, 1264000, 1475000, 1896000, 2528000], // 60
    [436000, 655000, 873000, 1092000, 1310000, 1529000, 1966000, 2621000], // 61
    [452000, 679000, 905000, 1131000, 1358000, 1584000, 2037000, 2716000], // 62
    [470000, 705000, 940000, 1175000, 1410000, 1645000, 2115000, 2820000], // 63
    [487000, 731000, 975000, 1219000, 1463000, 1707000, 2194000, 2926000], // 64
    [505000, 758000, 1011000, 1264000, 1517000, 1770000, 2276000, 3035000], // 65
    [525000, 788000, 1051000, 1314000, 1577000, 1840000, 2366000, 3155000], // 66
    [546000, 819000, 1092000, 1365000, 1639000, 1912000, 2458000, 3278000], // 67
    [568000, 852000, 1137000, 1421000, 1705000, 1990000, 2558000, 3338000], // 68
    [591000, 887000, 1183000, 1479000, 1775000, 2071000, 2662000, 3375000], // 69
    [615000, 923000, 1231000, 1539000, 1847000, 2155000, 2770000, 3414000], // 70
    [641000, 962000, 1283000, 1604000, 1925000, 2246000, 2888000, 3456000], // 71
    [669000, 1003000, 1338000, 1672000, 2007000, 2341000, 3010000, 3503000], // 72
    [698000, 1048000, 1397000, 1746000, 2096000, 2445000, 3144000, 3553000], // 73
    [729000, 1094000, 1459000, 1824000, 2189000, 2554000, 3284000, 3607000], // 74
    [762000, 1143000, 1525000, 1906000, 2287000, 2669000, 3431000, 3666000], // 75
    [797000, 1195000, 1594000, 1993000, 2391000, 2790000, 3587000, 3731000], // 76
    [835000, 1252000, 1670000, 2087000, 2505000, 2923000, 3758000, 3802000], // 77
    [875000, 1313000, 1751000, 2188000, 2626000, 3064000, 3879000, 3879000], // 78
    [918000, 1378000, 1837000, 2296000, 2756000, 3215000, 3965000, 3965000], // 79
    [966000, 1449000, 1932000, 2416000, 2899000, 3382000, 4060000, 4060000], // 80
    [1016000, 1524000, 2033000, 2541000, 3049000, 3558000, 4166000, 4166000], // 81
    [1071000, 1606000, 2142000, 2677000, 3213000, 3748000, 4284000, 4284000], // 82
    [1132000, 1698000, 2264000, 2830000, 3396000, 3962000, 4416000, 4416000], // 83
    [1197000, 1796000, 2395000, 2994000, 3593000, 4191000, 4565000, 4565000], // 84
    [1270000, 1905000, 2540000, 3176000, 3811000, 4446000, 4734000, 4734000], // 85
    [1351000, 2027000, 2703000, 3379000, 4055000, 4731000, 4927000, 4927000], // 86
    [1442000, 2163000, 2884000, 3605000, 4326000, 5047000, 5150000, 5150000], // 87
    [1539000, 2309000, 3079000, 3849000, 4618000, 5388000, 5408000, 5408000], // 88
    [1644000, 2467000, 3289000, 4112000, 4934000, 5711000, 5711000, 5711000], // 89
    [1764000, 2647000, 3529000, 4412000, 5294000, 6072000, 6072000, 6072000]  // 90
  ];

  // 일반주택 · 5세 단위 × 1~12억 원 전체 (55,60,...,90세) — 공사 웹 예시표와 전 칸 대조 확인
  var GENERAL_5 = [
    [156000, 312000, 468000, 624000, 780000, 936000, 1092000, 1248000, 1404000, 1560000, 1716000, 1872000], // 55
    [210000, 421000, 632000, 842000, 1053000, 1264000, 1475000, 1685000, 1896000, 2107000, 2318000, 2528000], // 60
    [252000, 505000, 758000, 1011000, 1264000, 1517000, 1770000, 2023000, 2276000, 2529000, 2782000, 3035000], // 65
    [307000, 615000, 923000, 1231000, 1539000, 1847000, 2155000, 2462000, 2770000, 3078000, 3386000, 3414000], // 70
    [381000, 762000, 1143000, 1525000, 1906000, 2287000, 2669000, 3050000, 3431000, 3666000, 3666000, 3666000], // 75
    [483000, 966000, 1449000, 1932000, 2416000, 2899000, 3382000, 3865000, 4060000, 4060000, 4060000, 4060000], // 80
    [635000, 1270000, 1905000, 2540000, 3176000, 3811000, 4446000, 4734000, 4734000, 4734000, 4734000, 4734000], // 85
    [882000, 1764000, 2647000, 3529000, 4412000, 5294000, 6072000, 6072000, 6072000, 6072000, 6072000, 6072000]  // 90
  ];

  // 주거목적 오피스텔 · 5세 단위 × 1~12억 원
  var OFFICE_5 = [
    [112000, 225000, 338000, 451000, 564000, 677000, 790000, 903000, 1016000, 1128000, 1241000, 1354000], // 55
    [158000, 316000, 475000, 633000, 792000, 950000, 1109000, 1267000, 1426000, 1584000, 1742000, 1901000], // 60
    [197000, 394000, 591000, 788000, 985000, 1183000, 1380000, 1577000, 1774000, 1971000, 2169000, 2366000], // 65
    [248000, 497000, 746000, 994000, 1243000, 1492000, 1741000, 1989000, 2238000, 2487000, 2735000, 2984000], // 70
    [319000, 638000, 957000, 1276000, 1596000, 1915000, 2234000, 2553000, 2872000, 3192000, 3511000, 3655000], // 75
    [418000, 836000, 1254000, 1672000, 2090000, 2508000, 2926000, 3344000, 3762000, 4052000, 4052000, 4052000], // 80
    [568000, 1137000, 1706000, 2275000, 2844000, 3413000, 3982000, 4551000, 4727000, 4727000, 4727000, 4727000], // 85
    [813000, 1627000, 2441000, 3255000, 4069000, 4883000, 5697000, 6066000, 6066000, 6066000, 6066000, 6066000]  // 90
  ];

  // 우대형 주택연금(우대지급방식 정액형) · 5세 단위 × [1억, 2억] — 2026-06-01 신청접수분(1.8억 미만 우대 확대 반영)
  var PREF_5 = [
    [182000, 348000], // 55
    [248000, 473000], // 60
    [297000, 568000], // 65
    [363000, 694000], // 70
    [455000, 869000], // 75
    [590000, 1120000], // 80
    [791000, 1502000], // 85
    [1013000, 2027000] // 90
  ];

  /* ───────────────────────── 유틸 ───────────────────────── */

  function clamp(v, lo, hi) { return Math.min(Math.max(v, lo), hi); }
  function roundK(v) { return Math.round(v / 1000) * 1000; }
  function floorK(v) { return Math.floor(v / 1000) * 1000; }
  function annuity(n, r) {
    if (n <= 0) return 0;
    if (r === 0) return n;
    return (1 - Math.pow(1 + r, -n)) / r;
  }
  var rowModelCache = {};

  // 한 나이 행(가격 anchors·값)에서 가격 비례 기울기(원/원)와 상한(최고 월지급금)을 추정
  function fitRow(vals, anchors) {
    var i, cap = 0;
    for (i = 0; i < vals.length; i++) cap = Math.max(cap, vals[i]);
    var num = 0, den = 0;
    for (i = 0; i < vals.length; i++) { num += vals[i] * anchors[i]; den += anchors[i] * anchors[i]; }
    var rateAll = num / den;
    var last = vals[vals.length - 1];
    var isCapped = last < rateAll * anchors[anchors.length - 1] - 500;
    var rate = rateAll;
    if (isCapped) {
      num = 0; den = 0;
      for (i = 0; i < vals.length; i++) {
        if (vals[i] < cap) { num += vals[i] * anchors[i]; den += anchors[i] * anchors[i]; }
      }
      rate = den > 0 ? num / den : rateAll;
    }
    return { rate: rate, cap: cap, capped: isCapped };
  }

  function generalRowModel(age) {
    if (!rowModelCache[age]) rowModelCache[age] = fitRow(GENERAL_1[age - 55], CONST.PRICE_ANCHORS);
    return rowModelCache[age];
  }

  /* ───────────────────────── 월지급금 조회 ───────────────────────── */

  function markCapMode(out, age, P) {
    var mod = generalRowModel(age);
    if (mod.capped && P >= mod.cap / mod.rate - 1) out.mode = 'cap';
  }

  // 일반주택: age(만 나이), price(원). 55~90세 1세 단위 일람표 기준
  function lookupGeneral(age, price) {
    var a = Math.round(age);
    var out = { ok: true, monthly: 0, exact: false, mode: 'exact', ageUsed: a, cappedPrice: false, over90: false, under55: false };
    if (a < CONST.AGE_MIN) { out.ok = false; out.under55 = true; out.ageUsed = CONST.AGE_MIN; return out; }
    if (a > CONST.AGE_TABLE_MAX) { out.over90 = true; a = CONST.AGE_TABLE_MAX; }
    out.ageUsed = a;
    var P = Number(price);
    if (!(P > 0)) { out.ok = false; return out; }
    if (P > CONST.ELIG_PRICE_CAP) { out.cappedPrice = true; P = CONST.ELIG_PRICE_CAP; }
    var vals = GENERAL_1[a - 55];
    var anchors = CONST.PRICE_ANCHORS;
    var i;
    for (i = 0; i < anchors.length; i++) {
      if (P === anchors[i]) { out.monthly = vals[i]; out.exact = true; out.mode = 'exact'; markCapMode(out, a, P); return out; }
    }
    // 5세 단위 나이의 1억 원 단위 가격은 공사 5세 × 12억 표 값을 그대로 사용(전 칸 1:1)
    if ((a - 55) % 5 === 0) {
      var k5 = (a - 55) / 5;
      for (i = 0; i < CONST.PRICE_5.length; i++) {
        if (P === CONST.PRICE_5[i]) { out.monthly = GENERAL_5[k5][i]; out.exact = true; out.mode = 'exact'; markCapMode(out, a, P); return out; }
      }
    }
    if (P <= 2 * EOK) {
      // 1억 원 칸 = 2억 원 값의 1/2 (천원 미만 버림) — 공사 1억 원 칸 8개 연령 전부 일치
      out.monthly = floorK(vals[0] * P / (2 * EOK));
      out.mode = 'small';
      return out;
    }
    var mod = generalRowModel(a);
    if (mod.capped && P >= mod.cap / mod.rate) {
      out.monthly = mod.cap; out.mode = 'cap';
      return out;
    }
    var m = roundK(mod.rate * P);
    if (mod.capped && m > mod.cap) { m = mod.cap; out.mode = 'cap'; }
    else out.mode = 'interp';
    out.monthly = m;
    return out;
  }

  // 주거목적 오피스텔: 5세 단위 × 1~12억 표 → 5세 사이는 선형 보간, 가격은 1억 칸 사이 선형 보간
  function officeRowLookup(k, price) {
    var ages = CONST.AGE_5, prices = CONST.PRICE_5;
    var vals = OFFICE_5[k];
    var P = clamp(Number(price) || 0, 0, 12 * EOK);
    var i;
    var maxV = vals[vals.length - 1];
    // 공식 칸(1억 단위)은 그대로
    for (i = 0; i < prices.length; i++) {
      if (P === prices[i]) {
        // 12억 초과 상한 외에는 표 값 그대로
        return { monthly: vals[i], exact: true };
      }
    }
    for (i = 0; i < prices.length - 1; i++) {
      if (P > prices[i] && P < prices[i + 1]) {
        var t = (P - prices[i]) / (prices[i + 1] - prices[i]);
        return { monthly: roundK(vals[i] + (vals[i + 1] - vals[i]) * t), exact: false };
      }
    }
    if (P > 12 * EOK) return { monthly: maxV, exact: true };
    return { monthly: floorK(vals[0] * P / prices[0]), exact: false };
  }

  function lookupOffice(age, price) {
    var a = Math.round(age);
    var out = { ok: true, monthly: 0, exact: false, mode: 'interp', ageUsed: a, cappedPrice: false, over90: false, under55: false };
    if (a < CONST.AGE_MIN) { out.ok = false; out.under55 = true; out.ageUsed = CONST.AGE_MIN; return out; }
    if (a > CONST.AGE_TABLE_MAX) { out.over90 = true; a = CONST.AGE_TABLE_MAX; }
    out.ageUsed = a;
    var P0 = Number(price);
    if (!(P0 > 0)) { out.ok = false; return out; }
    if (P0 > CONST.ELIG_PRICE_CAP) { out.cappedPrice = true; }
    var P = Math.min(P0, 12 * EOK);
    var idx = (a - 55) / 5;
    var lo = Math.floor(idx), hi = Math.min(lo + 1, 7);
    var rl = officeRowLookup(lo, P);
    if (lo === hi || a === 55 + lo * 5) {
      out.monthly = rl.monthly; out.exact = rl.exact && ((a - 55) % 5 === 0); out.mode = out.exact ? 'exact' : 'interp';
      return out;
    }
    var rh = officeRowLookup(hi, P);
    var w = (a - (55 + lo * 5)) / 5;
    out.monthly = roundK(rl.monthly + (rh.monthly - rl.monthly) * w);
    out.exact = false; out.mode = 'interpAge';
    return out;
  }

  function prefRowLookup(k, price) {
    var v1 = PREF_5[k][0], v2 = PREF_5[k][1];
    var P = Number(price) || 0;
    if (P <= EOK) return { monthly: floorK(v1 * P / EOK), outside: false };
    if (P <= 2 * EOK) return { monthly: roundK(v1 + (v2 - v1) * (P - EOK) / EOK), outside: false };
    return { monthly: v2, outside: true };
  }

  // 우대형(우대지급방식 정액형): 시가 2.5억 미만 1주택 · 기초연금 수급권자. 표 공개 범위는 1억·2억 칸(5세 단위)
  function lookupPref(age, price) {
    var a = Math.round(age);
    var out = { ok: true, monthly: 0, exact: false, ageUsed: a, outsideTable: false };
    if (a < CONST.AGE_MIN) { out.ok = false; return out; }
    if (a > CONST.AGE_TABLE_MAX) a = CONST.AGE_TABLE_MAX;
    out.ageUsed = a;
    var P0 = Number(price);
    if (!(P0 > 0)) { out.ok = false; return out; }
    var P = Math.min(P0, CONST.PREF_HOME_CAP);
    var idx = (a - 55) / 5;
    var lo = Math.floor(idx), hi = Math.min(lo + 1, 7);
    var rl = prefRowLookup(lo, P), rh = prefRowLookup(hi, P);
    out.outsideTable = rl.outside || rh.outside;
    if (lo === hi || a === 55 + lo * 5) {
      out.monthly = rl.monthly; out.exact = (P === EOK || P === 2 * EOK);
      return out;
    }
    var w = (a - (55 + lo * 5)) / 5;
    out.monthly = roundK(rl.monthly + (rh.monthly - rl.monthly) * w);
    return out;
  }

  function lookupMonthly(houseType, pref, age, price) {
    if (pref) return lookupPref(age, price);
    return houseType === 'office' ? lookupOffice(age, price) : lookupGeneral(age, price);
  }

  /* ───────────────────────── 지급유형(model) ───────────────────────── */

  function typeFactor(type, N, earlyYears) {
    if (type !== 'early' && type !== 'step') return 1;
    var r = CONST.TYPE_DISCOUNT;
    var pv = 0, y;
    if (type === 'early') {
      for (y = 1; y <= N; y++) pv += (y <= earlyYears ? 1 : CONST.EARLY_DROP) * Math.pow(1 + r, -y);
    } else {
      for (y = 1; y <= N; y++) pv += Math.pow(1 + CONST.STEP_RATE, Math.floor((y - 1) / CONST.STEP_EVERY)) * Math.pow(1 + r, -y);
    }
    return pv > 0 ? annuity(N, r) / pv : 1;
  }

  function monthlyForYear(type, initial, year, earlyYears) {
    if (type === 'early') return year <= earlyYears ? initial : Math.round(initial * CONST.EARLY_DROP);
    if (type === 'step') return Math.round(initial * Math.pow(1 + CONST.STEP_RATE, Math.floor((year - 1) / CONST.STEP_EVERY)));
    return initial;
  }

  var METHOD_LABELS = {
    lifelong: '종신지급방식',
    lifeMixed: '종신혼합방식',
    fixedMixed: '확정기간혼합방식',
    repay: '대출상환방식',
    repayPref: '대출상환우대방식',
    pref: '우대지급방식',
    prefMixed: '우대혼합방식'
  };

  /* ───────────────────────── 핵심 계산 ───────────────────────── */

  function normState(s) {
    s = s || {};
    var age = Math.round(Number(s.age)) || 70;
    var spouseAge = Math.round(Number(s.spouseAge)) || 0;
    var price = Math.max(0, Math.round(Number(s.price) || 0));
    var officialPrice = Math.max(0, Math.round(Number(s.officialPrice) || 0));
    return {
      age: clamp(age, 19, 110),
      spouseAge: spouseAge > 0 ? clamp(spouseAge, 19, 110) : 0,
      houseType: s.houseType === 'office' ? 'office' : 'general',
      price: price,
      officialPrice: officialPrice,
      houseCount: (s.houseCount === 'twoUnder' || s.houseCount === 'twoOver') ? s.houseCount : 'one',
      reside: (s.reside === 'exception' || s.reside === 'no') ? s.reside : 'yes',
      nationality: s.nationality === 'no' ? 'no' : 'yes',
      basicPension: s.basicPension === 'yes' ? 'yes' : 'no',
      method: METHOD_LABELS[s.method] ? s.method : 'lifelong',
      type: (s.type === 'early' || s.type === 'step') ? s.type : 'level',
      earlyYears: CONST.EARLY_YEARS.indexOf(Number(s.earlyYears)) >= 0 ? Number(s.earlyYears) : 10,
      fixedYears: CONST.FIXED_YEARS.indexOf(Number(s.fixedYears)) >= 0 ? Number(s.fixedYears) : 10,
      drawRate: clamp(Number(s.drawRate) || 0, 0, 90),
      loanRate: clamp(Number(s.loanRate) === 0 ? 0 : (Number(s.loanRate) || CONST.DEFAULT_LOAN_RATE), 0, 0.15),
      growth: clamp(Number(s.growth) || 0, -0.1, 0.15)
    };
  }

  function youngerAge(s) {
    if (s.spouseAge > 0) return Math.min(s.age, s.spouseAge);
    return s.age;
  }
  function olderAge(s) {
    if (s.spouseAge > 0) return Math.max(s.age, s.spouseAge);
    return s.age;
  }

  function evaluateEligibility(s) {
    var y = youngerAge(s), o = olderAge(s);
    var items = [];
    items.push({
      key: 'age', label: '부부 중 1인 만 55세 이상', ok: o >= 55,
      note: o >= 55 ? ('월지급금은 부부 중 연소자 ' + y + '세 기준으로 산정' + (y < 55 ? ' — 연소자가 55세 미만이면 표 값은 55세 기준' : '')) : '만 55세 미만은 가입할 수 없습니다'
    });
    items.push({
      key: 'nationality', label: '부부 중 1명이 대한민국 국민', ok: s.nationality === 'yes',
      note: s.nationality === 'yes' ? '' : '부부 중 1명이 국민이어야 합니다'
    });
    var officialOk = s.officialPrice > 0 && s.officialPrice <= CONST.ELIG_PRICE_CAP;
    items.push({
      key: 'price', label: '부부 합산 공시가격 등 12억 원 이하', ok: officialOk,
      note: officialOk ? ('입력한 공시가격 ' + fmtEok(s.officialPrice) + ' — 가입 판정용 가격(월지급금은 시세 기준)')
        : (s.officialPrice > CONST.ELIG_PRICE_CAP ? '공시가격 합계 12억 원 초과 — 원칙적으로 가입 불가(2주택 처분 조건 예외 확인)' : '공시가격을 입력하세요')
    });
    var houseOk = true, houseCond = s.houseCount === 'twoOver';
    items.push({
      key: 'houses', label: '부부 기준 보유주택 수·합산가격', ok: houseOk,
      note: s.houseCount === 'one' ? '1주택' : (s.houseCount === 'twoUnder' ? '다주택이지만 공시가격 합산 12억 원 이하 → 거주 1주택으로 가입 가능' : '2주택 합산 12억 원 초과 → 최초 대출 실행일부터 3년 이내 비거주 1주택 처분 조건부 가입 가능(미이행 시 지급 정지)')
    });
    var resideOk = s.reside !== 'no';
    items.push({
      key: 'reside', label: '담보주택 실거주(주민등록 전입)', ok: resideOk,
      note: s.reside === 'yes' ? '가입자 또는 배우자가 실거주' : (s.reside === 'exception' ? '2026.6.1.부터 부부 합산 1주택자는 입원·요양, 자녀 봉양, 노인주거복지시설 입주 등 불가피한 사유 시 실거주 예외(이 경우 전체 임대도 허용)' : '실거주 원칙 — 예외 사유(입원·요양·자녀 봉양·노인주거복지시설)에 해당하면 2026.6.1.부터 가입 가능')
    });
    var conds = [];
    if (houseCond) conds.push('3년 이내 비거주 1주택 처분');
    if (s.reside === 'exception') conds.push('실거주 예외 사유 증빙');
    var failCount = items.filter(function (x) { return !x.ok; }).length;
    var verdict = failCount === 0 ? (conds.length ? 'cond' : 'ok') : 'fail';

    // 우대형 자격 (기초연금 수급권자 부부 중 1인(65세 이상) + 부부 합산 1주택 + 시가 2.5억 미만)
    var prefReasons = [];
    var pensionOk = s.basicPension === 'yes' && o >= 65;
    if (!(s.basicPension === 'yes')) prefReasons.push('부부 중 1인이 기초연금 수급권자가 아님');
    else if (o < 65) prefReasons.push('기초연금 수급권자는 65세 이상 — 부부 중 연장자 ' + o + '세');
    if (s.houseCount !== 'one') prefReasons.push('부부 합산 1주택이 아님');
    var priceOk = s.price > 0 && s.price < CONST.PREF_HOME_CAP;
    if (!priceOk) prefReasons.push('시가 2억 5천만 원 미만 1주택이 아님(현재 시가 ' + fmtEok(s.price) + ')');
    var prefEligible = prefReasons.length === 0;
    var band = 'none';
    if (prefEligible) band = s.price < CONST.PREF_EXPANDED_CAP ? 'expand' : 'base';

    return {
      items: items, verdict: verdict, conditions: conds,
      ageYounger: y, ageOlder: o,
      pref: { eligible: prefEligible, reasons: prefReasons, band: band, pensionOk: pensionOk, priceOk: priceOk }
    };
  }

  function fmtEok(v) {
    var eok = v / EOK;
    return (Math.round(eok * 100) / 100).toLocaleString('ko-KR') + '억 원';
  }

  function methodMonthly(method, base, prefBase, age, s) {
    var a = clamp(age, CONST.AGE_MIN, CONST.AGE_TABLE_MAX);
    var N = Math.max(1, CONST.AGE_CAP - age);
    var R = CONST.TYPE_DISCOUNT;
    var u = clamp(s.drawRate / 100, 0, 1);
    var loanLimit = Math.min(CONST.LOAN_CAP, base * 12 * annuity(N, R));
    var res = { method: method, monthly: base, drawLimit: 0, payYears: N, annualFeeRate: CONST.ANNUAL_FEE_RATE, note: '', allowed: true };
    if (method === 'lifelong') {
      res.monthly = base; res.drawLimit = 0; res.note = '인출한도 없이 평생 매월 지급';
    } else if (method === 'lifeMixed') {
      u = Math.min(u, 0.5);
      res.monthly = base * (1 - u); res.drawLimit = loanLimit * u;
      res.note = '인출한도(대출한도의 50% 이내, 재건축 등 분담금은 70%) 안에서 수시 인출 — 한도를 다 쓴다고 가정한 근사치';
    } else if (method === 'fixedMixed') {
      u = Math.min(u, 0.5);
      var n = s.fixedYears;
      var range = CONST.FIXED_AGE_RANGE[n];
      var okAge = age >= range[0] && age <= range[1];
      res.allowed = okAge;
      res.monthly = base * annuity(N, R) / annuity(Math.min(n, N), R) * (1 - u);
      res.drawLimit = loanLimit * u; res.payYears = Math.min(n, N);
      res.note = (okAge ? (n + '년형(대상 연소자 ' + range[0] + '~' + range[1] + '세) — ' + n + '년 동안만 지급, 대출한도의 5%는 의무설정인출한도(지급 종료 후 관리비·의료비용)')
        : (n + '년형은 연소자 ' + range[0] + '~' + range[1] + '세만 선택 가능 — 현재 나이(' + age + '세)는 선택 불가'));
    } else if (method === 'repay' || method === 'repayPref') {
      var uMin = 0.5, uMax = 0.9;
      if (u <= uMin) u = 0.6;
      u = clamp(u, uMin + 0.01, uMax);
      res.monthly = base * (1 - u); res.drawLimit = loanLimit * u;
      res.annualFeeRate = CONST.ANNUAL_FEE_RATE_REPAY;
      res.note = '인출한도(대출한도의 50% 초과 90% 이하)로 기존 주택담보대출 상환 — 최초 실행일에 50% 초과 인출 필수, 연보증료 1.0%';
    } else if (method === 'pref') {
      res.monthly = prefBase || base; res.drawLimit = 0;
      res.note = prefBase ? '우대지급방식(정액형) — 우대형 일람표(1억·2억 칸) 기준' : '우대형 자격 미충족 — 일반형 금액으로 표시';
      if (!prefBase) res.allowed = false;
    } else if (method === 'prefMixed') {
      u = Math.min(u, 0.5);
      res.monthly = (prefBase || base) * (1 - u); res.drawLimit = loanLimit * u;
      res.note = '우대혼합방식 — 우대지급방식 대출한도의 50%(분담금 70%) 안에서 수시 인출';
      if (!prefBase) res.allowed = false;
    }
    res.monthly = Math.round(res.monthly);
    res.drawLimit = Math.round(res.drawLimit);
    res.loanLimit = Math.round(loanLimit);
    res.effectiveDrawRate = u * 100;
    return res;
  }

  function simulate(s, monthlyInitial, type, s2) {
    var startAge = youngerAge(s);
    var N = Math.max(1, CONST.AGE_CAP - startAge);
    var payYears = s2.payYears;
    var feeRate = s2.feeRate;
    var rL = s.loanRate;
    var g = s.growth;
    var price = Math.min(s.price, CONST.ELIG_PRICE_CAP);
    var initialFee = Math.round(s.price * CONST.INITIAL_FEE_RATE);
    var bal = initialFee;
    var cum = 0;
    var rows = [];
    var crossoverAge = null;
    var y, k;
    for (y = 1; y <= N; y++) {
      var monthly = y <= payYears ? monthlyForYear(type, monthlyInitial, y, s.earlyYears) : 0;
      var annual = 0;
      for (k = 0; k < 12; k++) {
        var fee = bal * feeRate / 12;
        bal = bal + fee + monthly;
        bal = bal * (1 + rL / 12);
        cum += monthly; annual += monthly;
      }
      var house = price * Math.pow(1 + g, y);
      if (crossoverAge === null && bal > house) crossoverAge = startAge + y;
      rows.push({
        year: y, age: startAge + y, monthly: monthly, annual: annual,
        cum: Math.round(cum), balance: Math.round(bal), houseValue: Math.round(house),
        equity: Math.round(Math.max(0, house - bal)), shortfall: Math.round(Math.max(0, bal - house))
      });
    }
    return { rows: rows, initialFee: initialFee, crossoverAge: crossoverAge, startAge: startAge, years: N };
  }

  function buildComparison(s, base, prefBase, elig) {
    var y = youngerAge(s);
    var methods = ['lifelong', 'lifeMixed', 'fixedMixed', 'repay', 'pref'];
    var eff = s.drawRate > 0 ? s.drawRate : null;
    var methodRows = methods.map(function (m) {
      var dr = eff;
      if (m === 'lifeMixed' || m === 'fixedMixed' || m === 'prefMixed') dr = dr === null ? 50 : Math.min(dr, 50);
      if (m === 'repay' || m === 'repayPref') dr = dr === null ? 60 : Math.max(dr, 51);
      var ss = { drawRate: (m === 'lifelong' || m === 'pref') ? 0 : dr, fixedYears: s.fixedYears };
      var mm = methodMonthly(m, base, prefBase, y, ss);
      return { method: m, label: METHOD_LABELS[m], monthly: mm.monthly, drawLimit: mm.drawLimit, payYears: mm.payYears, annualFeeRate: mm.annualFeeRate, note: mm.note, allowed: mm.allowed };
    });
    // 지급유형 3종 (종신지급방식 기준)
    var typeRows = ['level', 'early', 'step'].map(function (t) {
      var f = typeFactor(t, Math.max(1, CONST.AGE_CAP - y), s.earlyYears);
      var monthly = Math.round(base * f);
      var after = t === 'early' ? Math.round(monthly * CONST.EARLY_DROP) : null;
      return { type: t, label: t === 'level' ? '정액형' : (t === 'early' ? '초기증액형(' + s.earlyYears + '년)' : '정기증가형'), factor: f, monthly: monthly, afterEarly: after };
    });
    return { methods: methodRows, types: typeRows };
  }

  function computeAll(input) {
    var s = normState(input);
    var elig = evaluateEligibility(s);
    var y = youngerAge(s);
    var lookupAge = clamp(y, CONST.AGE_MIN, CONST.AGE_TABLE_MAX);

    var gen = lookupGeneral(y, s.price);
    var off = lookupOffice(y, s.price);
    var prefL = lookupPref(y, s.price);
    var baseLookup = s.houseType === 'office' ? off : gen;
    var base = baseLookup.monthly;

    var prefEligible = elig.pref.eligible;
    var prefBase = prefEligible ? prefL.monthly : 0;

    // 선택한 지급방식·지급유형
    var useMethod = s.method;
    var mres = methodMonthly(useMethod, base, prefBase, y, s);
    var typeForMethod = (useMethod === 'lifelong' || useMethod === 'lifeMixed') ? s.type : 'level';
    var f = typeFactor(typeForMethod, Math.max(1, CONST.AGE_CAP - y), s.earlyYears);
    var monthlyInitial = Math.round(mres.monthly * f);
    var sim = simulate(s, monthlyInitial, typeForMethod, { payYears: mres.payYears, feeRate: mres.annualFeeRate });

    var comparison = buildComparison(s, base, prefBase, elig);

    var warnings = [];
    if (elig.verdict === 'fail') warnings.push('가입 요건 미충족 항목이 있습니다 — 아래 ⑤ 자가진단을 확인하세요.');
    if (elig.verdict === 'cond') warnings.push('조건부 가입 가능 — ' + elig.conditions.join(' · '));
    if (s.price > CONST.ELIG_PRICE_CAP) warnings.push('시세가 12억 원을 초과 — 월지급금은 12억 원 기준으로 산정했습니다(가입 가능 여부는 공시가격 12억 이하 기준).');
    if (y < CONST.AGE_MIN) warnings.push('연소자 나이가 만 55세 미만 — 월지급금은 55세 기준으로 표시한 참고값입니다.');
    if (y > CONST.AGE_TABLE_MAX) warnings.push('연소자 나이가 90세 초과 — 공사 일람표 공개 범위(90세)까지이므로 90세 값으로 표시했습니다(실제 금액은 더 높을 수 있음).');
    if (baseLookup.mode === 'interp' || baseLookup.mode === 'small' || baseLookup.mode === 'interpAge') warnings.push('입력한 가격·나이는 공사 일람표 칸 사이 값 — 같은 행의 공개 값으로 선형 보간한 참고치입니다.');
    if (baseLookup.mode === 'cap') warnings.push('일람표 상한 구간 — 대출한도 6억 원 상한에 닿아 집값이 더 높아도 월지급금이 늘지 않습니다.');
    if (useMethod === 'fixedMixed' && !mres.allowed) warnings.push(METHOD_LABELS[useMethod] + ' ' + s.fixedYears + '년형 선택 불가 나이 — 금액은 참고용입니다.');
    if ((useMethod === 'pref' || useMethod === 'prefMixed' || useMethod === 'repayPref') && !prefEligible) warnings.push('우대형 자격 미충족 — 일반형 기준으로 계산했습니다.');
    if (prefEligible && prefL.outsideTable) warnings.push('우대형 일람표 공개 범위(1억·2억 원 칸) 밖 가격 — 2억 원 칸 값으로 보수적으로 표시했습니다.');

    return {
      ok: true,
      state: s,
      youngerAge: y, olderAge: olderAge(s),
      lookupAge: lookupAge,
      base: base,
      baseLookup: baseLookup,
      generalMonthly: gen.monthly,
      officeMonthly: off.monthly,
      prefMonthly: prefL.monthly,
      prefEligible: prefEligible,
      prefLookup: prefL,
      method: useMethod, methodLabel: METHOD_LABELS[useMethod],
      methodRes: mres,
      type: typeForMethod,
      typeFactor: f,
      monthly: monthlyInitial,
      monthlyAfterEarly: typeForMethod === 'early' ? Math.round(monthlyInitial * CONST.EARLY_DROP) : null,
      annual: monthlyInitial * 12,
      loanLimit: mres.loanLimit,
      drawLimit: mres.drawLimit,
      annualFeeRate: mres.annualFeeRate,
      initialFee: sim.initialFee,
      comparison: comparison,
      eligibility: elig,
      sim: sim,
      warnings: warnings
    };
  }

  /* ───────────────────────── 프리셋 ───────────────────────── */

  function presetState(key) {
    var base = {
      age: 70, spouseAge: 0, houseType: 'general', price: 400000000, officialPrice: 240000000,
      houseCount: 'one', reside: 'yes', nationality: 'yes', basicPension: 'no',
      method: 'lifelong', type: 'level', earlyYears: 10, fixedYears: 10, drawRate: 0,
      loanRate: 0.04, growth: 0
    };
    var P = PRESETS[key];
    if (!P) return base;
    var out = {}, k;
    for (k in base) out[k] = base[k];
    for (k in P.v) out[k] = P.v[k];
    return out;
  }

  var PRESETS = {
    p1: { label: '70세 · 4억 · 종신 정액형', v: { age: 70, price: 400000000, officialPrice: 240000000 } },
    p2: { label: '65세+62세 부부 · 6억', v: { age: 65, spouseAge: 62, price: 600000000, officialPrice: 420000000 } },
    p3: { label: '75세 · 9억 · 6억 한도 근접', v: { age: 75, price: 900000000, officialPrice: 600000000 } },
    p4: { label: '60세+58세 부부 · 12억', v: { age: 60, spouseAge: 58, price: 1200000000, officialPrice: 850000000 } },
    p5: { label: '80세 · 10억 · 상한 도달', v: { age: 80, price: 1000000000, officialPrice: 650000000 } },
    p6: { label: '77세 · 시가 1.3억 · 기초연금 우대형', v: { age: 77, price: 130000000, officialPrice: 90000000, basicPension: 'yes', method: 'pref' } },
    p7: { label: '68세 · 5억 · 초기증액형(10년)', v: { age: 68, price: 500000000, officialPrice: 320000000, type: 'early', earlyYears: 10 } },
    p8: { label: '72세 · 3.5억 오피스텔 · 종신혼합 30%', v: { age: 72, houseType: 'office', price: 350000000, officialPrice: 210000000, method: 'lifeMixed', drawRate: 30 } }
  };

  /* ───────────────────────── 포맷·CSV·요약 ───────────────────────── */

  function fmtWon(n) {
    n = Math.round(Number(n) || 0);
    var s = Math.abs(n).toLocaleString('ko-KR');
    return (n < 0 ? '−' : '') + s + '원';
  }
  function fmtEokShort(n) {
    var v = (Number(n) || 0) / EOK;
    return (Math.round(v * 100) / 100).toLocaleString('ko-KR') + '억';
  }

  function buildCsv(res) {
    var L = [];
    L.push('구분,나이,월지급금(원),연간수령액(원),누적수령액(원),추정총보증잔액(원),주택가치가정(원),정산잔여(원),부족분(HF보증)(원)');
    res.sim.rows.forEach(function (r) {
      L.push(['수령', r.age, r.monthly, r.annual, r.cum, r.balance, r.houseValue, r.equity, r.shortfall].join(','));
    });
    L.push('');
    L.push('지급방식,월지급금(원),인출한도(원),지급기간(년),연보증료율,비고');
    res.comparison.methods.forEach(function (m) {
      L.push([m.label, m.monthly, m.drawLimit, m.payYears, m.annualFeeRate, '"' + String(m.note).replace(/"/g, "'") + '"'].join(','));
    });
    L.push('');
    L.push('지급유형,조정계수,초기월지급금(원),증액기간후월지급금(원)');
    res.comparison.types.forEach(function (t) {
      L.push([t.label, Math.round(t.factor * 10000) / 10000, t.monthly, t.afterEarly === null ? '' : t.afterEarly].join(','));
    });
    L.push('');
    L.push('기준일,' + CONST.BASE_DATE + ',일람표,' + CONST.TABLE_DATE + ' 신청접수분,일반주택/종신지급 정액형 공사 공개값±보간');
    return '\ufeff' + L.join('\r\n');
  }

  function summaryText(res) {
    var s = res.state;
    var L = [];
    L.push('[2026~2027 주택연금 예상 월지급금]');
    L.push('연소자 ' + res.youngerAge + '세 · ' + (s.houseType === 'office' ? '주거목적 오피스텔' : '일반주택') + ' · 시세 ' + fmtWon(s.price) + (s.price > CONST.ELIG_PRICE_CAP ? ' (12억 기준)' : ''));
    L.push(res.methodLabel + ' / ' + (res.type === 'level' ? '정액형' : (res.type === 'early' ? '초기증액형(' + s.earlyYears + '년)' : '정기증가형')));
    L.push('예상 월지급금: ' + fmtWon(res.monthly) + (res.monthlyAfterEarly ? ' → ' + s.earlyYears + '년 후 ' + fmtWon(res.monthlyAfterEarly) : ''));
    L.push('연간 수령액: ' + fmtWon(res.annual));
    L.push('초기보증료(1.0% 추정): ' + fmtWon(res.initialFee) + ' · 연보증료 ' + (res.annualFeeRate * 100).toFixed(2) + '%');
    L.push('추정 대출한도(100세 현재가치, 상한 6억): ' + fmtWon(res.loanLimit) + (res.drawLimit ? ' · 인출한도 ' + fmtWon(res.drawLimit) : ''));
    L.push('100세 누적 수령액(추정): ' + fmtWon(res.sim.rows[res.sim.rows.length - 1].cum) + ' · 추정 보증잔액 ' + fmtWon(res.sim.rows[res.sim.rows.length - 1].balance));
    L.push('가입 판정: ' + (res.eligibility.verdict === 'ok' ? '가입 가능' : res.eligibility.verdict === 'cond' ? '조건부 가능' : '요건 미충족') + ' · 우대형: ' + (res.prefEligible ? '해당' : '미해당'));
    L.push('※ 참고용 모의 계산 — 한국주택금융공사 공식 조회(1688-8114)가 우선합니다.');
    return L.join('\n');
  }

  /* ───────────────────────── UI ───────────────────────── */

  var state = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function saveState() {
    try { localStorage.setItem('hpc_state_v1', JSON.stringify(state)); } catch (e) {}
  }
  function loadState() {
    try {
      var raw = localStorage.getItem('hpc_state_v1');
      if (!raw) return null;
      var o = JSON.parse(raw);
      return o && typeof o === 'object' ? normState(o) : null;
    } catch (e) { return null; }
  }

  function svgTypeChart(res) {
    var startAge = res.sim.startAge;
    var N = res.sim.years;
    var series = [
      { name: '정액형', color: '#1d4ed8', type: 'level' },
      { name: '초기증액형(' + res.state.earlyYears + '년)', color: '#ea580c', type: 'early' },
      { name: '정기증가형', color: '#059669', type: 'step' }
    ];
    var W = 720, H = 290, L = 62, R = 16, T = 26, B = 34;
    var data = series.map(function (sr) {
      var f = typeFactor(sr.type, N, res.state.earlyYears);
      var init = Math.round(res.base * f);
      var pts = [];
      for (var y = 1; y <= N; y++) pts.push({ age: startAge + y, v: monthlyForYear(sr.type, init, y, res.state.earlyYears) });
      return { name: sr.name, color: sr.color, pts: pts };
    });
    var maxV = 0;
    data.forEach(function (d) { d.pts.forEach(function (p) { maxV = Math.max(maxV, p.v); }); });
    if (maxV <= 0) maxV = 1;
    var step = niceStep(maxV);
    var top = Math.ceil(maxV / step) * step;
    function X(i) { return L + (W - L - R) * (N <= 1 ? 0 : i / (N - 1)); }
    function Y(v) { return T + (H - T - B) * (1 - v / top); }
    var s = '';
    s += '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="지급유형별 월지급금 추이">';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    for (var g = 0; g <= top + 1; g += step) {
      var yy = Y(g);
      s += '<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>';
      s += '<text x="' + (L - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#6b7280">' + (g >= 10000 ? Math.round(g / 10000) + '만' : g) + '</text>';
    }
    var tickEvery = N > 30 ? 10 : (N > 15 ? 5 : 3);
    for (var i = 0; i < N; i++) {
      var age = startAge + 1 + i;
      if (age % tickEvery === 0 || i === N - 1) {
        s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#6b7280">' + age + '세</text>';
      }
    }
    data.forEach(function (d) {
      var path = '';
      d.pts.forEach(function (p, j) { path += (j === 0 ? 'M' : 'L') + X(j).toFixed(1) + ' ' + Y(p.v).toFixed(1) + ' '; });
      s += '<path d="' + path + '" fill="none" stroke="' + d.color + '" stroke-width="2.4"/>';
    });
    // 범례
    var lx = L + 4;
    data.forEach(function (d) {
      s += '<rect x="' + lx + '" y="8" width="12" height="4" rx="2" fill="' + d.color + '"/>';
      s += '<text x="' + (lx + 16) + '" y="14" font-size="11.5" fill="#374151">' + esc(d.name) + '</text>';
      lx += 34 + d.name.length * 11;
    });
    s += '</svg>';
    return s;
  }

  function svgSimChart(res) {
    var rows = res.sim.rows;
    var N = rows.length;
    var W = 720, H = 300, L = 66, R = 16, T = 26, B = 34;
    var maxV = 0;
    rows.forEach(function (r) { maxV = Math.max(maxV, r.cum, r.balance, r.houseValue); });
    if (maxV <= 0) maxV = 1;
    var step = niceStep(maxV);
    var top = Math.ceil(maxV / step) * step;
    function X(i) { return L + (W - L - R) * (N <= 1 ? 0 : i / (N - 1)); }
    function Y(v) { return T + (H - T - B) * (1 - v / top); }
    var s = '';
    s += '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="누적 수령액과 추정 총보증잔액">';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    for (var g = 0; g <= top + 1; g += step) {
      var yy = Y(g);
      s += '<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>';
      s += '<text x="' + (L - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#6b7280">' + fmtAxis(g) + '</text>';
    }
    var tickEvery = N > 30 ? 10 : (N > 15 ? 5 : 3);
    for (var i = 0; i < N; i++) {
      var age = rows[i].age;
      if (age % tickEvery === 0 || i === N - 1) {
        s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#6b7280">' + age + '세</text>';
      }
    }
    // 누적 수령액 (면적)
    var pCum = '', pBal = '', pHouse = '';
    rows.forEach(function (r, j) {
      pCum += (j === 0 ? 'M' : 'L') + X(j).toFixed(1) + ' ' + Y(r.cum).toFixed(1) + ' ';
      pBal += (j === 0 ? 'M' : 'L') + X(j).toFixed(1) + ' ' + Y(r.balance).toFixed(1) + ' ';
      pHouse += (j === 0 ? 'M' : 'L') + X(j).toFixed(1) + ' ' + Y(r.houseValue).toFixed(1) + ' ';
    });
    var baseY = Y(0);
    var area = pCum + 'L' + X(N - 1).toFixed(1) + ' ' + baseY.toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + baseY.toFixed(1) + ' Z';
    s += '<path d="' + area + '" fill="#dbeafe" opacity="0.75"/>';
    s += '<path d="' + pHouse + '" fill="none" stroke="#059669" stroke-width="2.2" stroke-dasharray="6 4"/>';
    s += '<path d="' + pCum + '" fill="none" stroke="#1d4ed8" stroke-width="2.6"/>';
    s += '<path d="' + pBal + '" fill="none" stroke="#dc2626" stroke-width="2.6"/>';
    if (res.sim.crossoverAge) {
      var ci = res.sim.crossoverAge - rows[0].age;
      if (ci >= 0 && ci < N) {
        var cx = X(ci), cy = Y(rows[ci].balance);
        s += '<line x1="' + cx.toFixed(1) + '" y1="' + T + '" x2="' + cx.toFixed(1) + '" y2="' + (H - B) + '" stroke="#dc2626" stroke-width="1" stroke-dasharray="3 3"/>';
        s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4" fill="#dc2626"/>';
        s += '<text x="' + (cx + 6).toFixed(1) + '" y="' + (T + 12) + '" font-size="11" fill="#b91c1c">보증잔액 &gt; 주택가치 ' + res.sim.crossoverAge + '세</text>';
      }
    }
    var legend = [
      { c: '#1d4ed8', t: '누적 수령액' },
      { c: '#dc2626', t: '추정 총보증잔액(원금+이자+보증료)' },
      { c: '#059669', t: '주택가치(상승률 ' + (res.state.growth * 100).toFixed(1) + '% 가정)' }
    ];
    var lx = L + 4;
    legend.forEach(function (it) {
      s += '<rect x="' + lx + '" y="8" width="12" height="4" rx="2" fill="' + it.c + '"/>';
      s += '<text x="' + (lx + 16) + '" y="14" font-size="11.5" fill="#374151">' + esc(it.t) + '</text>';
      lx += 40 + it.t.length * 9.5;
    });
    s += '</svg>';
    return s;
  }

  function niceStep(maxV) {
    var raw = maxV / 4;
    var pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var n = raw / pow;
    var m = n <= 1 ? 1 : (n <= 2 ? 2 : (n <= 2.5 ? 2.5 : (n <= 5 ? 5 : 10)));
    return m * pow;
  }
  function fmtAxis(v) {
    if (v >= 100000000) return (Math.round(v / 10000000) / 10) + '억';
    if (v >= 10000) return Math.round(v / 10000) + '만';
    return String(v);
  }

  function svgMethodChart(res) {
    var items = res.comparison.methods.slice();
    var maxV = 0;
    items.forEach(function (m) { maxV = Math.max(maxV, m.monthly); });
    if (maxV <= 0) maxV = 1;
    var W = 720, rowH = 34, T = 8, L = 196, R = 90;
    var H = T + items.length * rowH + 12;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="지급방식별 월지급금 비교">';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>';
    items.forEach(function (m, i) {
      var y = T + i * rowH;
      var w = Math.max(2, (W - L - R) * m.monthly / maxV);
      var col = m.method === res.method ? '#1d4ed8' : (m.allowed === false ? '#cbd5e1' : '#93c5fd');
      s += '<text x="' + (L - 8) + '" y="' + (y + 21) + '" text-anchor="end" font-size="12.5" fill="#374151">' + esc(m.label) + '</text>';
      s += '<rect x="' + L + '" y="' + (y + 6) + '" width="' + w.toFixed(1) + '" height="20" rx="5" fill="' + col + '"/>';
      s += '<text x="' + (L + w + 6).toFixed(1) + '" y="' + (y + 21) + '" font-size="12" font-weight="700" fill="#111827">' + fmtWon(m.monthly) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  function render() {
    var res = computeAll(state);
    var s = res.state;
    var y = res.youngerAge;

    // 결과 히어로
    $('resBig').textContent = fmtWon(res.monthly);
    var badge = res.baseLookup.mode === 'cap' ? '일람표 상한(6억 대출한도) 도달' : (res.baseLookup.exact ? '공사 일람표 값 그대로' : '일람표 칸 사이 보간값');
    $('resBadge').textContent = badge;
    $('resBadge').className = 'pill ' + (res.baseLookup.exact ? 'ok' : 'pre');
    $('resSub').innerHTML = '연소자 ' + y + '세 · ' + (s.houseType === 'office' ? '주거목적 오피스텔' : '일반주택') + ' · 시세 ' + fmtWon(s.price) + (s.price > CONST.ELIG_PRICE_CAP ? '(12억 기준)' : '')
      + ' · ' + res.methodLabel + ' / ' + (res.type === 'level' ? '정액형' : (res.type === 'early' ? '초기증액형(' + s.earlyYears + '년)' : '정기증가형'))
      + (res.monthlyAfterEarly ? ' → ' + s.earlyYears + '년 후 ' + fmtWon(res.monthlyAfterEarly) : '');
    $('resAnnual').textContent = fmtWon(res.annual);
    $('resFee').textContent = fmtWon(res.initialFee);
    $('resLimit').textContent = fmtWon(res.loanLimit);
    $('resDraw').textContent = res.drawLimit > 0 ? fmtWon(res.drawLimit) : '없음';
    $('resFeeRate').textContent = (res.annualFeeRate * 100).toFixed(2) + '%';
    var lastRowHero = res.sim.rows[res.sim.rows.length - 1];
    if ($('resCum')) $('resCum').textContent = fmtWon(lastRowHero.cum);
    if ($('resBal')) $('resBal').textContent = fmtWon(lastRowHero.balance);

    // 경고
    var wb = $('warnBox');
    if (res.warnings.length) { wb.hidden = false; wb.innerHTML = '<strong>확인해 주세요</strong>' + res.warnings.map(esc).join('<br>'); }
    else { wb.hidden = true; wb.innerHTML = ''; }

    // 지급방식 비교
    var mb = '';
    res.comparison.methods.forEach(function (m) {
      var cur = m.method === res.method ? ' class="total-row"' : '';
      mb += '<tr' + cur + '><td><strong>' + esc(m.label) + '</strong>' + (m.allowed === false ? (m.method === 'fixedMixed' ? ' <span class="no-txt">(나이 제한)</span>' : ' <span class="no-txt">(우대형 자격 미충족)</span>') : '') + '</td>'
        + '<td class="num">' + fmtWon(m.monthly) + '</td>'
        + '<td class="num">' + (m.drawLimit > 0 ? fmtWon(m.drawLimit) : '—') + '</td>'
        + '<td class="num">' + (m.payYears >= (100 - y) ? '평생' : m.payYears + '년') + '</td>'
        + '<td class="num">' + (m.annualFeeRate * 100).toFixed(2) + '%</td>'
        + '<td class="per">' + esc(m.note) + '</td></tr>';
    });
    $('methodBody').innerHTML = mb;
    $('methodChart').innerHTML = svgMethodChart(res);

    // 지급유형 비교
    var tb = '';
    res.comparison.types.forEach(function (t) {
      var cur = t.type === res.type ? ' class="total-row"' : '';
      tb += '<tr' + cur + '><td><strong>' + esc(t.label) + '</strong></td>'
        + '<td class="num">' + (Math.round(t.factor * 1000) / 1000).toFixed(3) + '배</td>'
        + '<td class="num">' + fmtWon(t.monthly) + '</td>'
        + '<td class="num">' + (t.afterEarly === null ? '—' : fmtWon(t.afterEarly)) + '</td>'
        + '<td class="per">' + (t.type === 'level' ? '매월 같은 금액' : (t.type === 'early' ? '처음 ' + s.earlyYears + '년 증액 후 초기 월지급금의 70%로 감소' : '매 3년마다 4.5%씩 증가')) + '</td></tr>';
    });
    $('typeBody').innerHTML = tb;
    $('typeChart').innerHTML = svgTypeChart(res);

    // 누적 수령액 표 (매년)
    var sb = '';
    res.sim.rows.forEach(function (r) {
      var milestone = (r.year === 1 || r.age % 5 === 0 || r.year === res.sim.years);
      sb += '<tr' + (milestone ? ' class="total-row"' : '') + '><td>' + r.age + '세</td><td class="num">' + r.year + '년차</td>'
        + '<td class="num">' + fmtWon(r.monthly) + '</td><td class="num">' + fmtWon(r.annual) + '</td>'
        + '<td class="num">' + fmtWon(r.cum) + '</td><td class="num">' + fmtWon(r.balance) + '</td>'
        + '<td class="num">' + fmtWon(r.houseValue) + '</td>'
        + '<td class="num">' + (r.shortfall > 0 ? '<span class="no-txt">+' + fmtWon(r.shortfall) + '</span>' : fmtWon(r.equity)) + '</td></tr>';
    });
    $('simBody').innerHTML = sb;
    $('simChart').innerHTML = svgSimChart(res);
    var last = res.sim.rows[res.sim.rows.length - 1];
    $('simCap').textContent = '초기보증료 ' + fmtWon(res.initialFee) + '(주택가격 1.0% 가정)을 첫 지급일에 원금에 가산, 연보증료 ' + (res.annualFeeRate * 100).toFixed(2) + '%를 보증잔액에 매월 일할 가산, 대출금리 연 ' + (s.loanRate * 100).toFixed(1) + '% · 주택가격 상승률 연 ' + (s.growth * 100).toFixed(1) + '% 가정. 100세(' + last.age + '세) 추정 보증잔액 ' + fmtWon(last.balance) + ', 누적 수령액 ' + fmtWon(last.cum) + '.'
      + (res.sim.crossoverAge ? ' 보증잔액이 주택가치를 넘는 시점: ' + res.sim.crossoverAge + '세(비소구로 초과분은 공사가 부담).' : ' 보증잔액이 주택가치를 넘지 않음 — 처분 시 잔여액이 상속인에게.');

    // 자가진단
    var eh = '';
    res.eligibility.items.forEach(function (it) {
      eh += '<li class="' + (it.ok ? 'ok' : 'no') + '"><span class="mark">' + (it.ok ? '✔' : '✘') + '</span><div><strong>' + esc(it.label) + '</strong>' + (it.note ? '<span>' + esc(it.note) + '</span>' : '') + '</div></li>';
    });
    $('eligList').innerHTML = eh;
    var vd = res.eligibility.verdict;
    $('eligVerdict').textContent = vd === 'ok' ? '가입 요건 충족 (가입 가능)' : vd === 'cond' ? '조건부 가입 가능' : '요건 미충족 (가입 불가)';
    $('eligVerdict').className = 'pill ' + (vd === 'ok' ? 'ok' : (vd === 'cond' ? 'pre' : 'no'));
    var pr = res.eligibility.pref;
    $('prefResult').innerHTML = pr.eligible
      ? '<strong>우대형 자격 해당' + (pr.band === 'expand' ? ' — 시가 1억 8천만 원 미만: 우대 폭 확대 적용(2026.6.1.)' : ' — 시가 1억 8천만~2억 5천만 원: 기본 우대 적용') + '</strong>'
        + '<span>조건: 부부 중 1인 기초연금 수급권자(65세 이상) + 부부 합산 1주택 + 시가 2억 5천만 원 미만. 우대지급방식 월지급금은 일반형 대비 약 ' + (res.prefMonthly > 0 ? (Math.round((res.prefMonthly / Math.max(1, res.generalMonthly) - 1) * 1000) / 10) : 0) + '% 높습니다(보간 추정).</span>'
      : '<strong>우대형 자격 미해당</strong><span>' + esc(pr.reasons.join(' · ')) + '</span>';
    $('prefResult').className = pr.eligible ? 'info-box' : 'disclaimer-box';
    $('prefCompare').innerHTML = '<tr><td>일반형 (종신지급·정액형)</td><td class="num">' + fmtWon(res.generalMonthly) + '</td><td class="per">공사 일람표(일반주택)</td></tr>'
      + '<tr class="' + (pr.eligible ? 'total-row' : '') + '"><td>우대형 (우대지급·정액형)</td><td class="num">' + (pr.eligible ? fmtWon(res.prefMonthly) : '자격 미충족') + '</td><td class="per">일람표 우대형 1억·2억 원 칸 보간(공사 예시 77세·1.3억 654,000원 대비 우대 폭 확인용 참고치)</td></tr>'
      + '<tr><td>차이 (월)</td><td class="num">' + (pr.eligible ? fmtWon(res.prefMonthly - res.generalMonthly) : '—') + '</td><td class="per">' + (pr.eligible ? '연 ' + fmtWon((res.prefMonthly - res.generalMonthly) * 12) + ' 차이' : '') + '</td></tr>';

    // 정산 요약 (처분 시)
    var settle = '';
    [1, 5, 10, 15, 20, 25, 30].forEach(function (yr) {
      if (yr > res.sim.rows.length) return;
      var r = res.sim.rows[yr - 1];
      settle += '<tr><td>' + yr + '년차 (' + r.age + '세)</td><td class="num">' + fmtWon(r.cum) + '</td><td class="num">' + fmtWon(r.balance) + '</td><td class="num">' + fmtWon(r.houseValue) + '</td>'
        + '<td class="num">' + (r.shortfall > 0 ? '<span class="no-txt">부족 ' + fmtWon(r.shortfall) + ' (공사 부담)</span>' : '잔여 ' + fmtWon(r.equity)) + '</td></tr>';
    });
    $('settleBody').innerHTML = settle;

    // 입력 동기화
    syncInputs(s, res);
  }

  function syncInputs(s, res) {
    var set = function (id, v) { var el = $(id); if (el && document.activeElement !== el) el.value = v; };
    set('ageInput', s.age);
    set('spouseInput', s.spouseAge || '');
    set('priceInput', s.price);
    set('officialInput', s.officialPrice);
    set('drawRate', s.drawRate);
    set('earlyYears', s.earlyYears);
    set('fixedYears', s.fixedYears);
    set('loanRate', s.loanRate * 100);
    set('growth', s.growth * 100);
    var sel = $('houseType'); if (sel) sel.value = s.houseType;
    sel = $('houseCount'); if (sel) sel.value = s.houseCount;
    sel = $('resideSel'); if (sel) sel.value = s.reside;
    sel = $('natSel'); if (sel) sel.value = s.nationality;
    sel = $('pensionSel'); if (sel) sel.value = s.basicPension;
    document.querySelectorAll('.btn-method').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-method') === s.method);
    });
    document.querySelectorAll('.btn-type').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-type') === s.type);
    });
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', false);
    });
    var dr = $('drawRateWrap'); if (dr) dr.hidden = !(s.method === 'lifeMixed' || s.method === 'fixedMixed' || s.method === 'repay' || s.method === 'repayPref' || s.method === 'prefMixed');
    var eyw = $('earlyYearsWrap'); if (eyw) eyw.hidden = !(s.type === 'early' && (s.method === 'lifelong' || s.method === 'lifeMixed'));
    var fyw = $('fixedYearsWrap'); if (fyw) fyw.hidden = (s.method !== 'fixedMixed');
    var drNote = $('drawRateNote'); if (drNote) drNote.textContent = s.method === 'repay' || s.method === 'repayPref' ? '대출상환방식은 대출한도의 50% 초과 90% 이하에서만 인출합니다.' : '종신혼합·확정기간혼합·우대혼합은 대출한도의 50%(재건축 등 분담금 70%) 이내.';
    var rateNote = $('ageNote');
    if (rateNote) rateNote.textContent = res.baseLookup.exact ? '공사 일람표의 정확한 칸입니다.' : '일람표 칸 사이 값(보간 참고치) 또는 상한 구간입니다.';
  }

  function readInputs() {
    state.age = Number($('ageInput').value) || 0;
    state.spouseAge = Number($('spouseInput').value) || 0;
    state.houseType = $('houseType').value;
    state.price = Math.round(Number(String($('priceInput').value).replace(/[^0-9]/g, '')) || 0);
    state.officialPrice = Math.round(Number(String($('officialInput').value).replace(/[^0-9]/g, '')) || 0);
    state.houseCount = $('houseCount').value;
    state.reside = $('resideSel').value;
    state.nationality = $('natSel').value;
    state.basicPension = $('pensionSel').value;
    state.drawRate = Number($('drawRate').value) || 0;
    state.earlyYears = Number($('earlyYears').value) || 10;
    state.fixedYears = Number($('fixedYears').value) || 10;
    state.loanRate = (Number($('loanRate').value) || 4) / 100;
    state.growth = (Number($('growth').value) || 0) / 100;
    state = normState(state);
  }

  function applyPreset(key) {
    state = presetState(key);
    saveState();
    render();
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-preset') === key);
    });
  }

  function csvDownload() {
    var res = computeAll(state);
    var blob = new Blob([buildCsv(res)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'housing-pension-' + res.youngerAge + '세-' + Math.round(res.state.price / 100000000) + '억.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function copyResult() {
    var res = computeAll(state);
    var text = summaryText(res);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('복사되었습니다.'); }, function () { flash('복사에 실패했습니다.'); });
    } else { flash('이 브라우저에서는 자동 복사를 지원하지 않습니다.'); }
  }
  function flash(msg) {
    var el = $('copyMsg'); if (!el) return;
    el.textContent = msg;
    setTimeout(function () { el.textContent = ''; }, 2200);
  }

  function bind() {
    ['ageInput', 'spouseInput', 'houseType', 'priceInput', 'officialInput', 'houseCount', 'resideSel', 'natSel', 'pensionSel', 'drawRate', 'earlyYears', 'fixedYears', 'loanRate', 'growth'].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () { readInputs(); saveState(); render(); });
      el.addEventListener('change', function () { readInputs(); saveState(); render(); });
    });
    document.querySelectorAll('.btn-method').forEach(function (b) {
      b.addEventListener('click', function () { state.method = b.getAttribute('data-method'); readInputs(); saveState(); render(); });
    });
    document.querySelectorAll('.btn-type').forEach(function (b) {
      b.addEventListener('click', function () { state.type = b.getAttribute('data-type'); readInputs(); saveState(); render(); });
    });
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    var r = $('resetBtn'); if (r) r.addEventListener('click', function () { applyPreset('p1'); });
    var c = $('csvBtn'); if (c) c.addEventListener('click', csvDownload);
    var cp = $('copyBtn'); if (cp) cp.addEventListener('click', copyResult);
    var pr = $('printBtn'); if (pr) pr.addEventListener('click', function () { window.print(); });
  }

  function init() {
    state = loadState() || presetState('p1');
    document.querySelectorAll('.btn-preset').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-preset') === 'p1');
    });
    bind();
    render();
  }

  if (typeof document !== 'undefined' && document.getElementById && document.getElementById('resBig')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.HPC = {
    CONST: CONST,
    GENERAL_1: GENERAL_1, GENERAL_5: GENERAL_5, OFFICE_5: OFFICE_5, PREF_5: PREF_5,
    PRESETS: PRESETS, METHOD_LABELS: METHOD_LABELS,
    fitRow: fitRow, generalRowModel: generalRowModel,
    lookupGeneral: lookupGeneral, lookupOffice: lookupOffice, lookupPref: lookupPref, lookupMonthly: lookupMonthly,
    typeFactor: typeFactor, monthlyForYear: monthlyForYear, annuity: annuity,
    methodMonthly: methodMonthly, simulate: simulate, computeAll: computeAll,
    evaluateEligibility: evaluateEligibility, normState: normState, presetState: presetState,
    buildCsv: buildCsv, summaryText: summaryText, fmtWon: fmtWon,
    applyPreset: applyPreset
  };
})(typeof window !== 'undefined' ? window : globalThis);
