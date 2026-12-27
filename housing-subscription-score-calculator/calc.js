/* 2026~2027 주택청약 가점·특별공급 자격 계산기 — 계산 엔진 + UI (웹도구 46호)
   근거(기준일 2026-12-28):
   - 「주택공급에 관한 규칙」 [시행 2026. 11. 24.] [국토교통부령 제1635호, 2026. 11. 24., 일부개정]
     · 별표 1 가점제 적용기준(개정 2026.11.24): 무주택기간 32점(1년 미만 2점 ~ 15년 이상 32점),
       부양가족수 35점(0명 5점 ~ 6명 이상 35점), 주택청약종합저축 가입기간 17점(6개월 미만 1점 ~ 15년 이상 17점),
       배우자 통장 50% 합산 최대 3점·합산 17점 상한(제46조 노부모부양 특별공급은 제외)
     · 제2조·별표 1: 무주택기간은 30세가 되는 날(30세 전 혼인 시 혼인신고일)부터, 주택 처분 시 처분 후 무주택자가 된 날부터.
       부양가족은 같은 세대별 주민등록표 등재 + 같이 거주(2026.11.24 시행), 직계존속 3년 이상·세대주·같이 거주·주택 미소유,
       30세 이상 미혼 직계비속 1년 이상(2027.11.25 모집공고부터 3년 이상)·같이 거주, 해외체류 90일 초과 제외(2027.11.25~)
     · 제27조 국민주택 일반공급: 1순위 경쟁 시 3년 이상 무주택세대구성원 중 저축총액 순(40㎡ 이하 납입횟수 순) — 가점제 없음
     · 제28조 민영주택 일반공급: 85㎡ 이하 60㎡ 이하 가점 40% / 60~85㎡ 70%(수도권 공공택지구·투기과열·청약과열), 그 밖 40% 이하 공고,
       85㎡ 초과 추첨(투기과열 80%·청약과열 50%·수도권 공공택지 80% 이하·공공건설임대 100% 가점), 추첨 75% 무주택 우선
     · 제35조의3 신생아 특별공급(전문개정 2026.6.15): 국민 15%·민영 10%, 2세 미만 자녀, 소득 국민 130%·민영 160%,
       우선 50%(국민 100%·민영 130%)·일반 20%(국민 130%·민영 160%)·나머지 추첨, 혼인기간 무관
     · 제40조 다자녀가구 특별공급: 미성년 자녀 2명 이상, 10%(최대 15%), 제18조 사업주체 85㎡ 이하 120% 소득,
       민영 소득기준 없음, 청약통장 6개월 + (민영 예치금·국민 6회 납입)
     · 제41조 신혼부부 특별공급(2026.6.15 개정): 혼인 7년 이내, 민영 15%·국민 20%, 소득 140%(맞벌이 160%),
       우선 50%(100%·맞벌이 120%)·일반 20%(140%·맞벌이 160%)·나머지 추첨
     · 제43조 생애최초 특별공급(2026.6.15 개정): 국민 20%·민영 17%(공공택지 외 7%), 1순위, 5년 이상 소득세,
       소득 국민 130%·민영 160%, 단독세대주 등 60㎡ 이하, 국민주택 저축액 600만원 이상, 추첨
     · 제46조 노부모 부양자 특별공급(2026.11.24 개정): 65세 이상 직계존속 3년 이상 계속 부양(같은 등본 + 같이 거주), 3%, 1순위, 세대주,
       민영 경쟁 시 가점제(배우자 통장 합산 제외)·국민주택은 제27조 제2항 순차
     · 별표 2 민영주택 청약 예치기준금액(개정 2023.5.10): 85㎡ 이하 특별시·부산 300 / 그 밖의 광역시 250 / 그 밖의 지역 200만원,
       102㎡ 이하 600/400/300, 135㎡ 이하 1,000/700/400, 모든 면적 1,500/1,000/500
     · 제54조 재당첨 제한 / 제55조 특별공급 1회 제한 / 제55조의3 2024.6.19 이후 출생 자녀 1회 추가 특례
     · 제10조⑥ 미성년 가입기간 5년 한도(2023.12.31 이전 최대 2년 + 2024.1.1 이후 합산 5년, 2024.7.1 시행)
   - 국토교통부령 제1592호(2026.6.15) · 제1635호(2026.11.24) 개정문
   - 청약홈(applyhome.co.kr) 청약가점 계산 안내 · APT청약안내 특별공급(2026년 적용 = 2025년도 도시근로자 가구원수별 월평균소득):
     3인 이하 100% 7,533,763원 · 4인 8,802,202원 · 5인 9,326,985원 · 6인 9,906,263원 · 7인 10,485,541원 · 8인 11,064,819원
   참고용 모의 계산 — 실제 가점·자격은 입주자모집공고일 기준 사업주체 심사 결과입니다. */
(function (global) {
  "use strict";

  var INCOME_BASE = { 1: 7533763, 2: 7533763, 3: 7533763, 4: 8802202, 5: 9326985, 6: 9906263, 7: 10485541, 8: 11064819 };
  var DEPOSIT_TABLE = {
    special: { "85": 300, "102": 600, "135": 1000, "all": 1500 },
    metro_city: { "85": 250, "102": 400, "135": 700, "all": 1000 },
    local: { "85": 200, "102": 300, "135": 400, "all": 500 }
  };
  var REGIONS = ["seoul", "incheon", "gyeonggi", "busan", "other_metro", "local"];
  var REG_TYPES = ["normal", "overheated", "heated", "shrinking"];
  var AREA_TYPES = ["le60", "60to85", "over85"];
  var HOUSING_KINDS = ["private", "public"];
  var METRO_REGIONS = ["seoul", "incheon", "gyeonggi"];
  var DEPOSIT_TIER = { seoul: "special", busan: "special", incheon: "metro_city", other_metro: "metro_city", gyeonggi: "local", local: "local" };
  var SPECIAL_ORDER = ["newborn", "multi", "newlywed", "first", "parents"];
  var MINOR_CUT = null;

  // ── 날짜 유틸: epoch day(UTC 기준 일수) 정수로 계산 ──
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function epochDay(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  function ymd(day) {
    var dt = new Date(day * 86400000);
    return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
  }
  function isoOf(day) {
    if (day === null || day === undefined) return "";
    var p = ymd(day);
    return p[0] + "-" + pad2(p[1]) + "-" + pad2(p[2]);
  }
  function parseDate(s) {
    if (s === null || s === undefined) return null;
    s = String(s).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = parseInt(s.slice(0, 4), 10), m = parseInt(s.slice(5, 7), 10), d = parseInt(s.slice(8, 10), 10);
    if (m < 1 || m > 12 || d < 1) return null;
    var dim = daysInMonth(y, m);
    if (d > dim) return null;
    return epochDay(y, m, d);
  }
  function daysInMonth(y, m) {
    var d = new Date(Date.UTC(y, m, 0));
    return d.getUTCDate();
  }
  function addMonths(day, k) {
    var p = ymd(day);
    var idx = p[0] * 12 + (p[1] - 1) + k;
    var ny = Math.floor(idx / 12), nm = ((idx % 12) + 12) % 12 + 1;
    var nd = Math.min(p[2], daysInMonth(ny, nm));
    return epochDay(ny, nm, nd);
  }
  function addYears(day, k) { return addMonths(day, 12 * k); }
  function addDays(day, k) { return day + k; }
  function daysBetween(a, b) { return b - a; }
  function ymdDiff(start, end) {
    var sp = ymd(start), ep = ymd(end);
    var y = ep[0] - sp[0], m = ep[1] - sp[1], d = ep[2] - sp[2];
    if (d < 0) {
      m -= 1;
      var py = ep[0], pm = ep[1] - 1;
      if (pm < 1) { pm = 12; py -= 1; }
      d += daysInMonth(py, pm);
    }
    if (m < 0) { y -= 1; m += 12; }
    return [y, m, d];
  }
  function completedYears(start, end) {
    if (end < start) return -1;
    var y = ymdDiff(start, end)[0];
    while (addYears(start, y + 1) <= end) y++;
    while (y > 0 && addYears(start, y) > end) y--;
    return y;
  }
  function completedMonths(start, end) {
    if (end < start) return -1;
    var dd = ymdDiff(start, end);
    var n = dd[0] * 12 + dd[1];
    while (addMonths(start, n + 1) <= end) n++;
    while (n > 0 && addMonths(start, n) > end) n--;
    return n;
  }

  function truthy(v) {
    if (v === true || v === 1) return true;
    if (typeof v === "string") {
      var s = v.trim().toLowerCase();
      return s === "1" || s === "true" || s === "on" || s === "yes" || s === "y";
    }
    return false;
  }
  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "" || v === false) return dflt;
    var s = String(v).replace(/,/g, "").trim();
    if (s === "") return dflt;
    var n = Number(s);
    if (!isFinite(n)) return dflt;
    return Math.floor(n);
  }
  function parseSelect(v, allowed, dflt) {
    var s = (v === null || v === undefined) ? "" : String(v).trim();
    return allowed.indexOf(s) >= 0 ? s : dflt;
  }

  function homelessScoreOf(n) {
    if (n < 0) return 0;
    if (n >= 15) return 32;
    return 2 * (n + 1);
  }
  function familyScoreOf(total) {
    var t = Math.max(0, Math.floor(total));
    return Math.min(35, 5 + 5 * t);
  }
  function accountScoreOf(effectiveJoin, announce) {
    if (effectiveJoin === null || effectiveJoin > announce) return 0;
    if (announce < addMonths(effectiveJoin, 6)) return 1;
    if (announce < addYears(effectiveJoin, 1)) return 2;
    var n = completedYears(effectiveJoin, announce);
    return Math.min(17, n + 2);
  }
  function spouseScoreOf(spouseJoin, announce) {
    if (spouseJoin === null || spouseJoin > announce) return 0;
    if (announce < addYears(spouseJoin, 1)) return 1;
    if (announce < addYears(spouseJoin, 2)) return 2;
    return 3;
  }
  function minorAdjusted(join, birth, announce) {
    if (join === null || birth === null || join >= announce) return [join, 0];
    var nineteenth = addYears(birth, 19);
    if (join >= nineteenth) return [join, 0];
    var minorEnd = Math.min(nineteenth, announce);
    if (minorEnd <= join) return [join, 0];
    var minorDays = daysBetween(join, minorEnd);
    var preEnd = Math.min(minorEnd, MINOR_CUT);
    var preDays = join < MINOR_CUT ? Math.max(0, daysBetween(join, preEnd)) : 0;
    var preCap = daysBetween(join, addYears(join, 2));
    var preRec = Math.min(preDays, preCap);
    var postStart = Math.max(join, MINOR_CUT);
    var postDays = minorEnd > MINOR_CUT ? Math.max(0, daysBetween(postStart, minorEnd)) : 0;
    var rec = preRec + postDays;
    var cap5 = daysBetween(join, addYears(join, 5));
    rec = Math.min(rec, cap5);
    var cutDays = minorDays - rec;
    return [addDays(join, cutDays), cutDays];
  }
  function check(key, label, ok) { return { key: key, label: label, ok: ok }; }
  function statusOf(checks) {
    var i;
    for (i = 0; i < checks.length; i++) if (checks[i].ok === false) return "no";
    for (i = 0; i < checks.length; i++) if (checks[i].ok === null) return "maybe";
    return "ok";
  }

  MINOR_CUT = epochDay(2024, 1, 1);

  // ─────────────────────────── 엔진 ───────────────────────────
  function compute(raw) {
    raw = raw || {};
    var announce = parseDate(raw.announceDate);
    if (announce === null) announce = parseDate("2026-12-28");
    var birth = parseDate(raw.birthDate);
    var out = { ok: birth !== null, announceDate: isoOf(announce), birthDate: isoOf(birth) };

    var married = String(raw.marital === undefined ? "single" : raw.marital) === "married";
    var marriage = married ? parseDate(raw.marriageDate) : null;
    var isHead = truthy(raw.isHead);
    var everOwned = truthy(raw.everOwned);
    var disposal = everOwned ? parseDate(raw.disposalDate) : null;
    var depCount = Math.max(0, Math.min(6, parseNum(raw.depCount, 0)));
    var descCount = Math.max(0, Math.min(6, parseNum(raw.descCount, 0)));

    out.married = married;
    out.marriageDate = isoOf(marriage);
    out.isHead = isHead;

    // ── 연령·무주택 ──
    var age = 0, thirty = null;
    if (birth !== null) {
      age = completedYears(birth, announce);
      thirty = addYears(birth, 30);
    }
    out.ageYears = age;
    out.thirtyDate = isoOf(thirty);

    var marriedBefore30 = !!(married && marriage !== null && thirty !== null && marriage < thirty);
    var baseDate = marriedBefore30 ? marriage : thirty;
    out.homelessBaseDate = isoOf(baseDate);

    var ownerNow = !!(everOwned && (disposal === null || disposal > announce));
    var start = null;
    if (everOwned) {
      if (disposal === null || disposal > announce) start = null;
      else start = (baseDate !== null && baseDate > disposal) ? baseDate : disposal;
    } else {
      start = baseDate;
    }

    var hState;
    if (ownerNow) hState = "owner";
    else if (!married && thirty !== null && announce < thirty) hState = "under30single";
    else if (start === null || start > announce) hState = "future";
    else hState = "ok";

    out.homelessNow = !ownerNow;
    out.homelessStart = (start !== null && hState === "ok") ? isoOf(start) : "";
    out.homelessState = hState;

    var hy = 0, hm = 0, hd = 0, hn = -1, hScore = 0;
    if (hState === "ok") {
      var hd3 = ymdDiff(start, announce);
      hy = hd3[0]; hm = hd3[1]; hd = hd3[2];
      hn = completedYears(start, announce);
      hScore = homelessScoreOf(hn);
    }
    out.homelessYears = hy;
    out.homelessMonths = hm;
    out.homelessDays = hd;
    out.homelessScore = hScore;
    out.homelessMax = 32;
    out.homelessLabel = hState === "ok" ? (hy + "년 " + hm + "개월") : "";

    // ── 부양가족 ──
    var spouseCount = married ? 1 : 0;
    var familyTotal = spouseCount + depCount + descCount;
    out.spouseCount = spouseCount;
    out.depCount = depCount;
    out.descCount = descCount;
    out.familyTotal = familyTotal;
    out.familyScore = familyScoreOf(familyTotal);
    out.familyMax = 35;

    // ── 청약통장 ──
    var hasAccountRaw = raw.hasAccount;
    var hasAccount = (hasAccountRaw === undefined) ? true : truthy(hasAccountRaw);
    var join = hasAccount ? parseDate(raw.accountJoinDate) : null;
    var paid = parseNum(raw.paidCount, 0);
    var savings = Math.max(0, parseNum(raw.savings, 0));
    var noWin = (raw.noWin5y === undefined) ? true : truthy(raw.noWin5y);
    out.hasAccount = hasAccount;
    out.accountJoinDate = isoOf(join);
    out.paidCount = paid;
    out.savingsWon = savings;
    out.noWin5y = noWin;

    var eff = null, cutDays = 0, accY = 0, accM = 0, ownScore = 0;
    if (hasAccount && join !== null && join <= announce) {
      var ma = minorAdjusted(join, birth, announce);
      eff = ma[0]; cutDays = ma[1];
      var ad = ymdDiff(eff, announce);
      accY = ad[0]; accM = ad[1];
      ownScore = accountScoreOf(eff, announce);
    }
    out.accountEffectiveJoin = isoOf(eff);
    out.accountMinorCutDays = cutDays;
    out.accountYears = accY;
    out.accountMonths = accM;
    out.accountScore = ownScore;
    out.accountMax = 17;

    var spouseAcc = !!(married && truthy(raw.spouseAccount));
    var spJoin = spouseAcc ? parseDate(raw.spouseJoinDate) : null;
    var spY = 0, spM = 0, spScore = 0;
    if (spouseAcc && spJoin !== null && spJoin <= announce) {
      var sd = ymdDiff(spJoin, announce);
      spY = sd[0]; spM = sd[1];
      spScore = spouseScoreOf(spJoin, announce);
    } else {
      spouseAcc = false; spJoin = null;
    }
    out.spouseAccountUsed = spouseAcc;
    out.spouseJoinDate = isoOf(spJoin);
    out.spouseYears = spY;
    out.spouseMonths = spM;
    out.spouseScore = spScore;
    out.spouseScoreMax = 3;

    var rawTotalAcc = ownScore + spScore;
    var accTotal = Math.min(17, rawTotalAcc);
    out.accountTotalScore = accTotal;
    out.accountCapped = rawTotalAcc > 17;

    var total = hScore + out.familyScore + accTotal;
    out.totalScore = total;
    out.totalMax = 84;

    var grade;
    if (total >= 70) grade = "최상위권";
    else if (total >= 60) grade = "상위권";
    else if (total >= 50) grade = "중상위권";
    else if (total >= 40) grade = "중위권";
    else if (total >= 30) grade = "중하위권";
    else grade = "하위권";
    out.gradeText = grade;

    // ── 다음 1점 상승까지 ──
    var nextList = [];
    if (hasAccount && eff !== null && eff <= announce) {
      var nxt = null, newOwn = ownScore;
      if (announce < addMonths(eff, 6)) { nxt = addMonths(eff, 6); newOwn = 2; }
      else if (announce < addYears(eff, 1)) { nxt = addYears(eff, 1); newOwn = 3; }
      else {
        var ny = completedYears(eff, announce);
        if (ny < 15) { nxt = addYears(eff, ny + 1); newOwn = Math.min(17, ny + 3); }
      }
      if (nxt !== null) {
        var newTotalAcc = Math.min(17, newOwn + spScore);
        var delta = newTotalAcc - accTotal;
        if (delta > 0) nextList.push({ item: "account", label: "청약통장 가입기간", date: isoOf(nxt), daysLeft: daysBetween(announce, nxt), delta: delta, newTotal: total + delta });
      }
    }
    if (hState === "ok" && hn < 15) {
      var nxtH = addYears(start, hn + 1);
      var newH = homelessScoreOf(hn + 1);
      var deltaH = newH - hScore;
      if (deltaH > 0) nextList.push({ item: "homeless", label: "무주택기간", date: isoOf(nxtH), daysLeft: daysBetween(announce, nxtH), delta: deltaH, newTotal: total + deltaH });
    }
    nextList.sort(function (a, b) { return a.daysLeft - b.daysLeft || (a.item < b.item ? -1 : (a.item > b.item ? 1 : 0)); });
    out.nextPointList = nextList;
    out.nextPoint = nextList.length ? nextList[0] : null;

    // ── 지역·면적·예치금 ──
    var region = parseSelect(raw.region, REGIONS, "seoul");
    var regType = parseSelect(raw.regType, REG_TYPES, "normal");
    var areaType = parseSelect(raw.areaType, AREA_TYPES, "60to85");
    var housingKind = parseSelect(raw.housingKind, HOUSING_KINDS, "private");
    var publicDistrict = truthy(raw.publicDistrict);
    var isMetro = METRO_REGIONS.indexOf(region) >= 0;
    var tier = DEPOSIT_TIER[region];
    var depositMan = (areaType === "le60" || areaType === "60to85") ? DEPOSIT_TABLE[tier]["85"] : null;
    var savingsOk = depositMan === null ? null : (savings >= depositMan * 10000);

    out.region = region;
    out.regType = regType;
    out.areaType = areaType;
    out.housingKind = housingKind;
    out.publicDistrict = publicDistrict;
    out.isMetro = isMetro;
    out.depositTier = tier;
    out.depositRequiredMan = depositMan;
    out.savingsOk = savingsOk;

    // ── 1순위 요건 ──
    var reqMonths, reqPaid, needHead, needNowin, reqReason;
    if (regType === "overheated" || regType === "heated") {
      reqMonths = 24; reqPaid = 24; needHead = true; needNowin = true; reqReason = "투기과열지구·청약과열지역";
    } else if (regType === "shrinking") {
      reqMonths = 1; reqPaid = 0; needHead = false; needNowin = false; reqReason = "위축지역";
    } else if (isMetro) {
      reqMonths = 12; reqPaid = 12; needHead = false; needNowin = false; reqReason = "수도권";
    } else {
      reqMonths = 6; reqPaid = 6; needHead = false; needNowin = false; reqReason = "수도권 외";
    }

    var periodOk = false, rawMonths = -1;
    if (hasAccount && join !== null && join <= announce) {
      periodOk = announce >= addMonths(join, reqMonths);
      rawMonths = completedMonths(join, announce);
    }
    var paidOk = !!(hasAccount && paid >= reqPaid);
    var headOk = needHead ? isHead : true;
    var nowinOk = needNowin ? noWin : true;

    var periodLabel = "가입기간 " + reqMonths + "개월 이상" + ((reqMonths !== 12 || !isMetro) ? ("(" + reqReason + ")") : "(수도권)");
    var paidLabel;
    if (reqPaid === 0) paidLabel = "월납입 횟수 요건 없음(위축지역)";
    else paidLabel = "월납입 " + reqPaid + "회 이상" + ((reqPaid !== 12 && reqPaid !== 6) ? ("(" + reqReason + ")") : "");
    var depositLabel = depositMan !== null ? ("예치기준금액 " + depositMan + "만원 이상")
      : "예치기준금액: 전용 85㎡ 초과 — 별표 2 표 확인(102㎡ 600/400/300만원 등)";

    var baseChecks = [
      check("period", periodLabel, periodOk),
      check("paid", paidLabel, paidOk),
      check("head", "세대주", headOk),
      check("nowin", "과거 5년 이내 다른 주택 당첨 이력 없음", nowinOk)
    ];
    var privChecks = baseChecks.concat([check("deposit", depositLabel, savingsOk)]);
    var pubChecks = baseChecks.slice();
    var privEligible = periodOk && paidOk && headOk && nowinOk && (savingsOk !== false);
    var pubEligible = periodOk && paidOk && headOk && nowinOk;
    out.oneRankPrivate = { eligible: privEligible, checks: privChecks, complete: !!(privEligible && savingsOk !== false) };
    out.oneRankPublic = { eligible: pubEligible, checks: pubChecks, complete: pubEligible };
    out.requiredMonths = reqMonths;
    out.requiredPaid = reqPaid;
    out.accountRawMonths = rawMonths;

    // ── 가점제 비율 (민영주택 일반공급) ──
    var regulated = (regType === "overheated" || regType === "heated");
    var pd = !!(publicDistrict && isMetro);
    var gRate, gUpto;
    if (areaType === "le60") {
      if (regulated || pd) { gRate = 40; gUpto = false; } else { gRate = 40; gUpto = true; }
    } else if (areaType === "60to85") {
      if (regulated || pd) { gRate = 70; gUpto = false; } else { gRate = 40; gUpto = true; }
    } else {
      if (regType === "overheated") { gRate = 80; gUpto = false; }
      else if (regType === "heated") { gRate = 50; gUpto = false; }
      else if (pd) { gRate = 80; gUpto = true; }
      else { gRate = 0; gUpto = false; }
    }
    var gText;
    if (gRate === 0) gText = "가점제 없음 · 추첨 100%";
    else if (gUpto) gText = "가점제 " + gRate + "% 이하 · 추첨제 " + (100 - gRate) + "% 이상 (시·군·구 공고)";
    else gText = "가점제 " + gRate + "% · 추첨제 " + (100 - gRate) + "%";

    out.gadjeomRate = gRate;
    out.gadjeomUpto = gUpto;
    out.gadjeomText = gText;
    out.publicGeneralText = "국민주택 일반공급은 84점 가점제가 아니라 1순위 경쟁 시 3년 이상 무주택세대구성원 중 저축총액이 많은 자 순(40㎡ 이하 주택은 납입횟수 순)으로 선정합니다.";
    out.chutcheomNote = "추첨제 물량은 투기과열지구·청약과열지역·수도권·광역시에서 추첨 대상자가 많으면 75%를 무주택세대구성원에게 우선 공급하고, 나머지는 무주택+1주택 소유자를 대상으로 공급합니다.";

    // ── 소득 기준 ──
    var hh = Math.max(1, Math.min(8, parseNum(raw.householdSize, 1)));
    var income = Math.max(0, parseNum(raw.monthlyIncome, 0));
    var dual = truthy(raw.dualIncome);
    var baseIncome = INCOME_BASE[hh];
    var incomeKnown = income > 0;
    var ratio10 = incomeKnown ? Math.floor((income * 1000) / baseIncome) : 0;
    out.householdSize = hh;
    out.monthlyIncome = income;
    out.dualIncome = dual;
    out.incomeBase = baseIncome;
    out.incomeKnown = incomeKnown;
    out.incomeRatio10 = ratio10;

    function pctOk(limit) {
      if (!incomeKnown) return null;
      return ratio10 <= limit * 10;
    }

    // ── 특별공급 5종 예비 체크 ──
    var newborn2 = truthy(raw.newborn2);
    var minorChildren = Math.max(0, Math.min(6, parseNum(raw.minorChildren, 0)));
    var firstTime = truthy(raw.firstTime);
    var tax5 = truthy(raw.taxPaid5y);
    var parentSupport = truthy(raw.parentSupport);

    var rank = housingKind === "public" ? out.oneRankPublic : out.oneRankPrivate;
    var rankOk = !!rank.eligible;
    var isSingle = (!married) && descCount === 0;
    var special = {};

    // ① 신생아
    var nbLimit = housingKind === "public" ? 130 : 160;
    var nbChecks = [
      check("rank", "1순위 충족", rankOk),
      check("homeless", "무주택세대구성원", out.homelessNow),
      check("child", "만 2세 미만 자녀(태아·입양 포함)", newborn2),
      check("income", "세대 월평균소득 " + nbLimit + "% 이하", pctOk(nbLimit))
    ];
    if (housingKind === "private") nbChecks.push(check("area", "민영 신생아 특별공급은 전용 85㎡ 이하", areaType !== "over85"));
    special.newborn = {
      status: statusOf(nbChecks), checks: nbChecks,
      quota: "국민주택 15% · 민영주택 10%",
      notes: ["2026.6.15 전면개정 — 민영주택에도 신생아 특별공급 신설(혼인기간 무관).", "2세가 되는 날을 포함한 2세 미만 자녀(태아·입양 포함) 기준입니다."],
      priority: housingKind === "public" ? "우선 50%: 소득 100% 이하 · 일반 20%: 130% 이하 · 나머지 추첨"
        : "우선 50%: 소득 130% 이하 · 일반 20%: 160% 이하 · 나머지 추첨"
    };

    // ② 다자녀
    var depChk;
    if (housingKind === "private") {
      depChk = check("deposit", depositMan !== null ? ("민영 예치기준금액 " + depositMan + "만원 이상")
        : "예치기준금액: 전용 85㎡ 초과 — 별표 2 표 확인", savingsOk);
    } else {
      depChk = check("deposit", "국민주택 월납입 6회 이상", paid >= 6);
    }
    var multiChecks = [
      check("child", "미성년 자녀 2명 이상(태아·입양 포함)", minorChildren >= 2),
      check("homeless", "무주택세대구성원", out.homelessNow),
      check("account", "청약통장 가입 6개월 이상", !!(hasAccount && join !== null && join <= announce && announce >= addMonths(join, 6))),
      depChk
    ];
    if (housingKind === "public" && areaType !== "over85") multiChecks.push(check("income", "공공 85㎡ 이하 세대 월평균소득 120% 이하", pctOk(120)));
    else if (housingKind === "private") multiChecks.push(check("income", "민영주택은 소득 기준 없음", true));
    special.multi = {
      status: statusOf(multiChecks), checks: multiChecks,
      quota: "건설량의 10% (입주자모집 승인권자 인정 시 15%)",
      notes: ["청약통장 1순위가 아니어도 됩니다 — 가입 6개월 + 민영 예치금(국민주택 6회 납입).",
        "민영주택은 소득 기준이 없고, 국가·지방자치단체·LH·지방공사 등이 공급하는 85㎡ 이하 주택만 소득 120% 이하입니다."],
      priority: "경쟁 시 배점표(미성년·영유아 자녀수, 무주택기간, 거주기간, 통장 가입기간 등) 순"
    };

    // ③ 신혼부부
    var within7 = false;
    if (married && marriage !== null && marriage <= announce) within7 = announce <= addYears(marriage, 7);
    var nwLimit = dual ? 160 : 140;
    var nwChecks = [
      check("marriage", "혼인기간 7년 이내(혼인신고일 기준)", within7),
      check("homeless", "무주택세대구성원", out.homelessNow),
      check("rank", "1순위 충족", rankOk),
      check("income", "세대 월평균소득 " + nwLimit + "% 이하" + (dual ? "(맞벌이)" : "(외벌이)"), pctOk(nwLimit))
    ];
    if (housingKind === "private") nwChecks.push(check("area", "민영 신혼부부 특별공급은 전용 85㎡ 이하", areaType !== "over85"));
    var nwNotes = ["2026.6.15 개정 — 국민주택 20%·민영 15%, 우선공급 50%·일반공급 20%·나머지 추첨.",
      "1순위: 혼인기간 중 자녀를 출산(임신·입양 포함)한 경우 / 2순위: 그 외."];
    if (dual) nwNotes.push("맞벌이는 부부 중 1인 소득이 우선공급 100%·일반공급 140% 이하여야 합니다(운용지침, 공고문 확인).");
    special.newlywed = {
      status: statusOf(nwChecks), checks: nwChecks,
      quota: "민영 15% · 국민 20%", notes: nwNotes,
      priority: "우선 50%(100%·맞벌이 120%) · 일반 20%(140%·맞벌이 160%) · 나머지 추첨 / 1순위=혼인 중 출산 자녀, 2순위=그 외"
    };

    // ④ 생애최초
    var ftLimit = housingKind === "public" ? 130 : 160;
    var ftChecks = [
      check("first", "생애 최초(세대원 모두 과거 주택 소유 사실 없음)", firstTime),
      check("rank", "1순위 무주택세대구성원", !!(out.homelessNow && rankOk)),
      check("tax5", "근로·자영업자 5년 이상 소득세 납부", tax5),
      check("income", "세대 월평균소득 " + ftLimit + "% 이하", pctOk(ftLimit)),
      check("single60", "단독세대주는 전용 60㎡ 이하만 신청 가능", (!isSingle) || areaType === "le60")
    ];
    if (housingKind === "private") ftChecks.push(check("area", "민영 생애최초 특별공급은 전용 85㎡ 이하", areaType !== "over85"));
    else ftChecks.push(check("savings", "국민주택: 통장 저축액 600만원 이상", savings >= 6000000));
    special.first = {
      status: statusOf(ftChecks), checks: ftChecks,
      quota: "국민 20% · 민영 17%(공공택지 외 7%)",
      notes: ["2026.6.15 개정 — 신생아 우선공급 폐지, 국민주택 우선공급 70%·일반 20%로 확대.",
        "단독세대주와 세대원은 전용 60㎡ 이하 주택만 신청할 수 있습니다."],
      priority: "추첨 / 국민: 우선 70%·일반 20%(2026.6.15 개정) · 민영: 우선 50%(130%)·일반 20%(160%)·나머지 추첨"
    };

    // ⑤ 노부모부양
    var prChecks = [
      check("parent", "65세 이상 직계존속 3년 이상 부양(같은 등본 + 같이 거주)", parentSupport),
      check("head", "세대주", isHead),
      check("homeless", "무주택세대구성원", out.homelessNow),
      check("rank", "1순위 충족", rankOk)
    ];
    special.parents = {
      status: statusOf(prChecks), checks: prChecks,
      quota: "건설량의 3%",
      notes: ["2026.11.24 개정 — 같은 주민등록표 등재에 더해 ‘같이 거주’ 요건이 즉시 시행됩니다.",
        "민영주택 가점제는 배우자 통장 가입기간 합산(최대 3점)이 제외됩니다."],
      priority: "민영: 가점제(배우자 통장 가입기간 합산 제외) · 국민: 1순위 중 3년 이상 무주택 저축총액 순"
    };

    out.special = special;
    out.specialOrder = SPECIAL_ORDER.slice();
    out.newborn2 = newborn2;
    out.minorChildren = minorChildren;
    out.firstTime = firstTime;
    out.taxPaid5y = tax5;
    out.parentSupport = parentSupport;
    out.interest = String(raw.interest || "none");
    return out;
  }

  // ══════════════════════════════════════════════════════════════════
  // UI
  // ══════════════════════════════════════════════════════════════════
  var DEFAULT_PRESET = "p1";
  var PRESET_VALUES = {
  "p1": {
    "announceDate": "2026-12-28",
    "birthDate": "1994-06-20",
    "marital": "single",
    "marriageDate": "",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "0",
    "descCount": "0",
    "hasAccount": true,
    "accountJoinDate": "2014-03-10",
    "paidCount": "152",
    "savings": "3000000",
    "noWin5y": true,
    "spouseAccount": false,
    "spouseJoinDate": "",
    "region": "seoul",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "60to85",
    "housingKind": "private",
    "householdSize": "1",
    "monthlyIncome": "4000000",
    "dualIncome": false,
    "newborn2": false,
    "minorChildren": "0",
    "firstTime": true,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "first"
  },
  "p2": {
    "announceDate": "2026-12-28",
    "birthDate": "1991-02-10",
    "marital": "married",
    "marriageDate": "2023-05-20",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "0",
    "descCount": "1",
    "hasAccount": true,
    "accountJoinDate": "2015-04-01",
    "paidCount": "140",
    "savings": "3200000",
    "noWin5y": true,
    "spouseAccount": true,
    "spouseJoinDate": "2018-09-10",
    "region": "gyeonggi_incheon",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "60to85",
    "housingKind": "private",
    "householdSize": "3",
    "monthlyIncome": "8000000",
    "dualIncome": true,
    "newborn2": true,
    "minorChildren": "1",
    "firstTime": true,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "newlywed"
  },
  "p3": {
    "announceDate": "2026-12-28",
    "birthDate": "1988-04-05",
    "marital": "married",
    "marriageDate": "2014-06-14",
    "isHead": true,
    "everOwned": true,
    "disposalDate": "2016-11-30",
    "depCount": "1",
    "descCount": "2",
    "hasAccount": true,
    "accountJoinDate": "2009-08-20",
    "paidCount": "208",
    "savings": "5000000",
    "noWin5y": true,
    "spouseAccount": true,
    "spouseJoinDate": "2011-02-01",
    "region": "seoul",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "60to85",
    "housingKind": "private",
    "householdSize": "4",
    "monthlyIncome": "9500000",
    "dualIncome": false,
    "newborn2": false,
    "minorChildren": "2",
    "firstTime": false,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "multi"
  },
  "p4": {
    "announceDate": "2026-12-28",
    "birthDate": "1985-09-12",
    "marital": "married",
    "marriageDate": "2010-03-27",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "0",
    "descCount": "3",
    "hasAccount": true,
    "accountJoinDate": "2008-05-06",
    "paidCount": "224",
    "savings": "4000000",
    "noWin5y": true,
    "spouseAccount": false,
    "spouseJoinDate": "",
    "region": "other_metro",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "over85",
    "housingKind": "private",
    "householdSize": "5",
    "monthlyIncome": "7800000",
    "dualIncome": false,
    "newborn2": false,
    "minorChildren": "3",
    "firstTime": false,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "multi"
  },
  "p5": {
    "announceDate": "2026-12-28",
    "birthDate": "1980-01-25",
    "marital": "married",
    "marriageDate": "2004-05-15",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "2",
    "descCount": "3",
    "hasAccount": true,
    "accountJoinDate": "2005-03-02",
    "paidCount": "252",
    "savings": "6000000",
    "noWin5y": true,
    "spouseAccount": true,
    "spouseJoinDate": "2006-07-07",
    "region": "seoul",
    "regType": "overheated",
    "publicDistrict": false,
    "areaType": "60to85",
    "housingKind": "private",
    "householdSize": "6",
    "monthlyIncome": "12000000",
    "dualIncome": true,
    "newborn2": false,
    "minorChildren": "3",
    "firstTime": false,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "multi"
  },
  "p6": {
    "announceDate": "2026-12-28",
    "birthDate": "1993-11-08",
    "marital": "married",
    "marriageDate": "2021-10-02",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "0",
    "descCount": "0",
    "hasAccount": true,
    "accountJoinDate": "2016-02-15",
    "paidCount": "130",
    "savings": "3100000",
    "noWin5y": true,
    "spouseAccount": true,
    "spouseJoinDate": "2019-06-01",
    "region": "gyeonggi_incheon",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "le60",
    "housingKind": "private",
    "householdSize": "2",
    "monthlyIncome": "9500000",
    "dualIncome": true,
    "newborn2": false,
    "minorChildren": "0",
    "firstTime": true,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "first"
  },
  "p7": {
    "announceDate": "2026-12-28",
    "birthDate": "1983-07-19",
    "marital": "married",
    "marriageDate": "2009-11-21",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "2",
    "descCount": "1",
    "hasAccount": true,
    "accountJoinDate": "2007-01-15",
    "paidCount": "238",
    "savings": "3000000",
    "noWin5y": true,
    "spouseAccount": false,
    "spouseJoinDate": "",
    "region": "busan",
    "regType": "normal",
    "publicDistrict": false,
    "areaType": "60to85",
    "housingKind": "private",
    "householdSize": "4",
    "monthlyIncome": "6500000",
    "dualIncome": false,
    "newborn2": false,
    "minorChildren": "1",
    "firstTime": false,
    "taxPaid5y": true,
    "parentSupport": true,
    "interest": "parents"
  },
  "p8": {
    "announceDate": "2026-12-28",
    "birthDate": "1995-12-01",
    "marital": "single",
    "marriageDate": "",
    "isHead": true,
    "everOwned": false,
    "disposalDate": "",
    "depCount": "0",
    "descCount": "0",
    "hasAccount": true,
    "accountJoinDate": "2017-05-10",
    "paidCount": "115",
    "savings": "3000000",
    "noWin5y": true,
    "spouseAccount": false,
    "spouseJoinDate": "",
    "region": "seoul",
    "regType": "overheated",
    "publicDistrict": false,
    "areaType": "le60",
    "housingKind": "private",
    "householdSize": "1",
    "monthlyIncome": "4200000",
    "dualIncome": false,
    "newborn2": false,
    "minorChildren": "0",
    "firstTime": true,
    "taxPaid5y": true,
    "parentSupport": false,
    "interest": "none"
  }
};

  var REGION_LABELS = { seoul: "서울특별시", incheon: "인천광역시", gyeonggi: "경기도", busan: "부산광역시", other_metro: "그 밖의 광역시(대구·대전·광주·울산)", local: "그 밖의 지역" };
  var REG_LABELS = { normal: "일반 (규제지역 아님)", overheated: "투기과열지구", heated: "청약과열지구(조정대상지역)", shrinking: "위축지역" };
  var AREA_LABELS = { le60: "전용 60㎡ 이하", "60to85": "전용 60㎡ 초과~85㎡ 이하", over85: "전용 85㎡ 초과" };
  var KIND_LABELS = { private: "민영주택", public: "국민주택" };
  var SPECIAL_LABELS = { newborn: "신생아 특별공급", multi: "다자녀가구 특별공급", newlywed: "신혼부부 특별공급", first: "생애최초 특별공급", parents: "노부모부양 특별공급" };
  var STATUS_LABEL = { ok: "예비 적격", maybe: "확인 필요", no: "요건 미충족" };
  var INPUT_IDS = ["announceDate", "birthDate", "marital", "marriageDate", "isHead", "everOwned", "disposalDate",
    "depCount", "descCount", "hasAccount", "accountJoinDate", "paidCount", "savings", "noWin5y",
    "spouseAccount", "spouseJoinDate", "region", "regType", "publicDistrict", "areaType", "housingKind",
    "householdSize", "monthlyIncome", "dualIncome", "newborn2", "minorChildren", "firstTime", "taxPaid5y", "parentSupport", "interest"];
  var lastResult = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function wonText(n) { return Number(n).toLocaleString("ko-KR") + "원"; }
  function pct10Text(r10) { return (Math.floor(r10 / 10)) + "." + (r10 % 10) + "%"; }

  function readInputs() {
    var v = {};
    for (var i = 0; i < INPUT_IDS.length; i++) {
      var id = INPUT_IDS[i];
      var el = $(id);
      if (!el) continue;
      v[id] = (el.type === "checkbox") ? el.checked : el.value;
    }
    return v;
  }

  function applyPreset(key) {
    var v = PRESET_VALUES[key] || PRESET_VALUES[DEFAULT_PRESET];
    for (var i = 0; i < INPUT_IDS.length; i++) {
      var id = INPUT_IDS[i];
      var el = $(id);
      if (!el) continue;
      var val = v[id];
      if (el.type === "checkbox") el.checked = !!val;
      else el.value = (val === undefined || val === null) ? "" : val;
    }
    render();
  }

  function pillClass(ok) {
    if (ok === true) return "ok";
    if (ok === false) return "bad";
    return "unk";
  }
  function mark(ok) { return ok === true ? "✓" : (ok === false ? "✗" : "?"); }

  function checksHtml(checks) {
    var s = '<ul class="chk-list">';
    for (var i = 0; i < checks.length; i++) {
      var c = checks[i];
      s += '<li class="' + pillClass(c.ok) + '"><span class="mk">' + mark(c.ok) + "</span> " + esc(c.label) + "</li>";
    }
    return s + "</ul>";
  }

  function show(id, on) { var el = $(id); if (el) el.style.display = on ? "" : "none"; }

  function render() {
    var raw = readInputs();
    var r = compute(raw);
    lastResult = r;
    show("marriageWrap", r.married);
    show("disposalWrap", truthy(raw.everOwned));
    show("spouseWrap", r.married);
    show("dualWrap", r.married);
    show("publicDistrictWrap", r.isMetro);

    // ── 히어로 ──
    var hero = $("resHero");
    hero.className = "result-hero";
    if (!r.ok) {
      $("resCap").textContent = "생년월일을 입력하면 청약 가점을 계산합니다";
      $("resBig").textContent = "—점 / 84점";
      $("resSub").textContent = "생년월일·혼인 여부·무주택기간·부양가족수·청약통장 가입기간을 입력하세요. 프리셋 8종으로 바로 볼 수도 있어요.";
    } else {
      $("resCap").textContent = "청약 가점 (84점 만점) — 민영주택 일반공급 가점제 기준";
      $("resBig").textContent = r.totalScore + "점 / 84점";
      var sub = r.gradeText + " · 무주택 " + r.homelessScore + "/32 + 부양가족 " + r.familyScore + "/35 + 통장 " + r.accountTotalScore + "/17";
      if (r.housingKind === "public") sub += " · 국민주택 일반공급은 가점제 대신 1순위 저축총액 순입니다";
      $("resSub").textContent = sub;
    }
    $("miniHomeless").textContent = r.homelessScore + "점";
    $("miniHomelessK").textContent = "무주택기간 (32점 만점)";
    $("miniFamily").textContent = r.familyScore + "점";
    $("miniFamilyK").textContent = "부양가족수 (35점 만점)";
    $("miniAccount").textContent = r.accountTotalScore + "점";
    $("miniAccountK").textContent = "청약통장 (17점 만점)";
    $("miniSpouse").textContent = (r.spouseScore > 0 ? "+" : "") + r.spouseScore + "점";
    $("miniSpouseK").textContent = "배우자 통장 합산 (최대 3점)";

    // ── 배지 ──
    var b;
    b = $("badgeRankPriv");
    b.textContent = "민영 1순위 " + (r.oneRankPrivate.eligible ? "충족" : "미충족");
    b.className = "pill " + (r.oneRankPrivate.eligible ? "ok" : "bad");
    b = $("badgeRankPub");
    b.textContent = "국민 1순위 " + (r.oneRankPublic.eligible ? "충족" : "미충족");
    b.className = "pill " + (r.oneRankPublic.eligible ? "ok" : "bad");
    b = $("badgeGadjeom");
    b.textContent = "민영 " + r.gadjeomText;
    b.className = "pill " + (r.gadjeomRate >= 70 ? "ok" : (r.gadjeomRate > 0 ? "" : "warn"));
    b = $("badgeHomeless");
    if (r.homelessState === "ok") { b.textContent = "무주택 " + r.homelessLabel; b.className = "pill ok"; }
    else if (r.homelessState === "under30single") { b.textContent = "무주택 0점 (만 30세 미만 미혼)"; b.className = "pill warn"; }
    else if (r.homelessState === "owner") { b.textContent = "무주택 아님 (주택 소유)"; b.className = "pill bad"; }
    else { b.textContent = "무주택기간 시작 전"; b.className = "pill warn"; }
    b = $("badgeIncome");
    if (r.incomeKnown) { b.textContent = "소득 " + pct10Text(r.incomeRatio10) + " (기준 100% " + wonText(r.incomeBase) + ")"; b.className = "pill"; }
    else { b.textContent = "세대 소득 미입력"; b.className = "pill na"; }

    // ── 경고·안내 ──
    var msgs = [];
    if (!r.ok) msgs.push("생년월일을 입력하세요.");
    if (r.homelessState === "owner") msgs.push("주택을 소유 중이거나 처분일이 없어 현재 무주택세대구성원 요건을 충족하지 않습니다(무주택기간 0점).");
    if (r.homelessState === "under30single") msgs.push("만 30세 미만 미혼 무주택은 0점입니다 — 만 30세가 되는 날(" + r.thirtyDate + ")부터 기산합니다.");
    if (r.homelessState === "future") msgs.push("주택 처분일이 입주자모집공고일 이후라 아직 무주택기간이 시작되지 않았습니다.");
    if (r.homelessState === "ok" && !r.married && r.homelessStart === r.thirtyDate) msgs.push("미혼이므로 만 30세가 되는 날(" + r.thirtyDate + ")부터 무주택기간을 기산합니다.");
    if (r.accountMinorCutDays > 0) msgs.push("미성년 가입기간 한도(최대 5년, 2023.12.31 이전 최대 2년) 적용으로 " + r.accountMinorCutDays + "일을 차감하고 계산했습니다.");
    if (r.accountCapped) msgs.push("본인·배우자 청약통장 가입기간 합산 점수가 17점 상한에 걸렸습니다(" + (r.accountScore + r.spouseScore) + " → 17).");
    if (!r.hasAccount) msgs.push("청약통장 미보유로 통장 가입기간 0점·1순위 미충족입니다.");
    if (r.hasAccount && r.accountJoinDate && r.accountJoinDate > r.announceDate) msgs.push("청약통장 가입일이 입주자모집공고일 이후입니다.");
    if (r.ok && !r.oneRankPrivate.eligible && r.housingKind === "private") {
      var fails = [];
      for (var i = 0; i < r.oneRankPrivate.checks.length; i++) if (r.oneRankPrivate.checks[i].ok === false) fails.push(r.oneRankPrivate.checks[i].label);
      if (fails.length) msgs.push("민영 1순위 미충족 사유: " + fails.join(" · "));
    }
    if (r.oneRankPrivate.eligible && r.savingsOk === false) {
      msgs.push("예치기준금액이 부족합니다 — " + r.depositRequiredMan + "만원 필요, 현재 " + wonText(r.savingsWon) + ".");
    }
    if (r.housingKind === "public") msgs.push(r.publicGeneralText + " 이 화면의 84점 가점은 참고용(민영주택 일반공급·민영 노부모부양 특별공급 기준)입니다.");
    msgs.push("2026.11.24 개정(국토교통부령 제1635호)부터 부양가족은 같은 주민등록표 등재 + ‘같이 거주’해야 인정되며, 부모·30세 이상 자녀를 부양가족에 넣어 가점으로 당첨되면 건강보험자격득실확인서를 추가 제출합니다. 30세 이상 자녀 3년 기준과 해외체류 90일 초과 제외는 2027.11.25 모집공고부터 적용됩니다.");
    $("resMsg").innerHTML = "<ul>" + msgs.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";

    // ── 항목별 점수 게이지 ──
    var bars = [];
    var items = [
      { label: "무주택기간", sub: r.homelessState === "ok" ? r.homelessLabel : (r.homelessState === "under30single" ? "만 30세 미만 미혼" : (r.homelessState === "owner" ? "주택 소유" : "시작 전")), score: r.homelessScore, max: 32, color: "#2563eb" },
      { label: "부양가족수", sub: "배우자 " + r.spouseCount + " + 직계존속 " + r.depCount + " + 직계비속 " + r.descCount + " = " + r.familyTotal + "명", score: r.familyScore, max: 35, color: "#059669" },
      { label: "청약통장", sub: "본인 " + r.accountScore + " + 배우자 " + r.spouseScore + " (합산 상한 17)", score: r.accountTotalScore, max: 17, color: "#d97706" }
    ];
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var pct = Math.round(it.score / it.max * 1000) / 10;
      bars.push('<div class="score-row" data-item="' + j + '">' +
        '<div class="sr-label"><strong>' + esc(it.label) + '</strong><span>' + esc(it.sub) + '</span></div>' +
        '<div class="sr-track"><div class="sr-bar" style="width:' + pct + '%;background:' + it.color + '"></div></div>' +
        '<div class="sr-val">' + it.score + " / " + it.max + '점 <span>(' + pct + '%)</span></div>' +
        '</div>');
    }
    $("scoreBars").innerHTML = bars.join("");

    // ── 배우자 통장 합산 내역 ──
    var sp;
    if (!r.married) {
      sp = '<p class="note-mini">배우자 없음(미혼) — 배우자 통장 합산 0점.</p>';
    } else if (!r.spouseAccountUsed) {
      sp = '<p class="note-mini">배우자 청약통장 없음(또는 공고일 기준 유효 통장 아님) — 합산 0점. 배우자 통장이 있으면 가입기간의 50%를 최대 3점까지 합산합니다.</p>';
    } else {
      var rawSum = r.accountScore + r.spouseScore;
      sp = '<table class="detail mini-table"><thead><tr><th>구분</th><th>가입기간</th><th>50% 환산</th><th style="text-align:right">점수</th></tr></thead><tbody>' +
        '<tr><td>본인</td><td>' + r.accountYears + "년 " + r.accountMonths + "개월</td><td>—</td><td class=\"num\">" + r.accountScore + "점</td></tr>" +
        '<tr><td>배우자</td><td>' + r.spouseYears + "년 " + r.spouseMonths + "개월</td><td>1년 미만 1점 · 1~2년 2점 · 2년 이상 3점</td><td class=\"num\">+" + r.spouseScore + "점</td></tr>" +
        '<tr class="total-row"><td>합산</td><td colspan="2">' + r.accountScore + " + " + r.spouseScore + " = " + rawSum + "점" + (r.accountCapped ? " → 17점 상한 적용" : " (17점 이내)") + '</td><td class="num">' + r.accountTotalScore + "점</td></tr>" +
        '</tbody></table><p class="note-mini">※ 배우자 통장은 입주자모집공고일 기준 가입·유효하고 당첨 이력이 없는 통장이어야 하며, 청약홈에서 배우자 기준 ‘청약통장 가입확인용 순위확인서’로 확인합니다. 노부모부양 특별공급은 배우자 통장 합산이 제외됩니다.</p>';
    }
    $("spouseBox").innerHTML = sp;

    // ── 다음 1점 상승까지 ──
    var np;
    if (!r.nextPointList.length) {
      np = '<p class="note-mini">현재 입력 기준으로 예정된 1점 상승이 없습니다(무주택 32점·통장 17점 만점 또는 상한 등). 부양가족은 1명 추가될 때마다 +5점입니다.</p>';
    } else {
      var rows = [];
      for (var k = 0; k < r.nextPointList.length; k++) {
        var n = r.nextPointList[k];
        rows.push('<li><strong>' + esc(n.label) + '</strong> — ' + n.date + '에 +' + n.delta + '점 (D-' + n.daysLeft + '일) → ' + n.newTotal + '점</li>');
      }
      np = '<p class="np-lead">가장 가까운 상승: <strong>' + esc(r.nextPoint.label) + '</strong> · ' + r.nextPoint.date + ' (D-' + r.nextPoint.daysLeft + '일) · +' + r.nextPoint.delta + '점 → ' + r.nextPoint.newTotal + '점</p><ul>' + rows.join("") + '</ul>';
    }
    $("nextPointBox").innerHTML = np;

    // ── 1순위 · 가점제 비율 안내 ──
    var rankHtml = '<div class="grid2">' +
      '<div><h4>민영주택 1순위 자격 — ' + esc(REGION_LABELS[r.region]) + " · " + esc(REG_LABELS[r.regType]) + '</h4>' + checksHtml(r.oneRankPrivate.checks) +
      '<p class="note-mini">1순위 요건: 수도권 1년·12회, 수도권 외 6개월·6회, 투기과열·청약과열 2년·24회+세대주+5년 내 당첨 없음, 위축지역 1개월. 시·도지사는 청약과열 우려 시 수도권 24개월·24회, 수도권 외 12개월·12회까지 연장 공고할 수 있습니다.</p></div>' +
      '<div><h4>국민주택 1순위 자격 — ' + esc(REGION_LABELS[r.region]) + " · " + esc(REG_LABELS[r.regType]) + '</h4>' + checksHtml(r.oneRankPublic.checks) +
      '<p class="note-mini">국민주택은 예치기준금액 요건이 없습니다. ' + esc(r.publicGeneralText) + '</p></div></div>' +
      '<div class="warn" style="margin-top:14px"><strong>민영주택 일반공급 가점제 비율 — ' + esc(AREA_LABELS[r.areaType]) + ' · ' + esc(KIND_LABELS[r.housingKind]) + '</strong>' +
      '<ul><li><strong>' + esc(r.gadjeomText) + '</strong> (수도권 공공택지구·투기과열지구·청약과열지역 ' + (r.housingKind === "public" ? "기준" : "적용") + ')</li>' +
      '<li>60㎡ 이하: 40% 가점 / 60㎡ 초과~85㎡ 이하: 70% 가점 / 85㎡ 초과: 추첨 100%(투기과열 80%·청약과열 50%·수도권 공공택지 80% 이하·공공건설임대 100% 가점) — 그 밖의 지역은 85㎡ 이하 40% 이하에서 시·군·구가 공고합니다.</li>' +
      '<li>' + esc(r.chutcheomNote) + '</li>' +
      '<li>가점제 대상 제외: 입주자모집공고일 현재 1호·1세대 주택 소유 세대원, 과거 2년 이내 가점제 당첨 세대원(추첨제로는 신청 가능). 동점 시 주택청약종합저축 가입기간이 긴 자 우선(예비입주자는 추첨).</li></ul></div>';
    $("rankBox").innerHTML = rankHtml;

    // ── 특별공급 5종 ──
    var sc = [];
    for (var m = 0; m < r.specialOrder.length; m++) {
      var t = r.specialOrder[m];
      var spx = r.special[t];
      var focus = (r.interest === t) ? " focus" : "";
      var notes = "";
      if (spx.notes && spx.notes.length) notes = spx.notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
      sc.push('<div class="sp-card ' + spx.status + focus + '" data-type="' + t + '">' +
        '<div class="sp-head"><strong>' + esc(SPECIAL_LABELS[t]) + '</strong><span class="pill ' + (spx.status === "ok" ? "ok" : (spx.status === "maybe" ? "warn" : "bad")) + '">' + STATUS_LABEL[spx.status] + '</span></div>' +
        '<div class="sp-quota">물량: ' + esc(spx.quota) + '</div>' +
        checksHtml(spx.checks) +
        '<div class="sp-priority"><strong>선정방식</strong> ' + esc(spx.priority) + '</div>' +
        (notes ? '<ul class="sp-notes">' + notes + '</ul>' : "") +
        '</div>');
    }
    $("specialGrid").innerHTML = sc.join("");

    $("formulaNote").textContent = "계산식: 무주택기간 = 입주자모집공고일 − 기산일(만 30세가 되는 날 또는 30세 전 혼인신고일 중 빠른 날, 주택 처분 시 처분 후 무주택자가 된 날과 비교해 늦은 날) → 1년 미만 2점, 1년마다 +2점, 15년 이상 32점 · 부양가족수 = 본인 제외 (배우자 + 직계존속 + 미혼 직계비속) 0명 5점, 1명마다 +5점, 6명 이상 35점 · 청약통장 = 가입 6개월 미만 1점, 6개월~1년 2점, 1년 이상 n년+2점, 15년 이상 17점 + 배우자 통장 50% 환산 최대 3점(합산 17점 상한).";
  }

  function summaryText(r) {
    if (!r) return "";
    var lines = [];
    lines.push("2026~2027 주택청약 가점·특별공급 자격 계산 결과 (기준일 " + r.announceDate + ")");
    lines.push("청약 가점: " + r.totalScore + "점 / 84점 (" + r.gradeText + ") — 무주택 " + r.homelessScore + "/32 · 부양가족 " + r.familyScore + "/35 · 청약통장 " + r.accountTotalScore + "/17");
    lines.push("무주택: " + (r.homelessState === "ok" ? (r.homelessLabel + " (기산일 " + r.homelessStart + ")") : r.homelessState) + " · 부양가족 " + r.familyTotal + "명(배우자 " + r.spouseCount + " + 직계존속 " + r.depCount + " + 직계비속 " + r.descCount + ") · 통장 본인 " + r.accountYears + "년 " + r.accountMonths + "개월(" + r.accountScore + "점) + 배우자 " + r.spouseScore + "점");
    lines.push("지역·면적: " + REGION_LABELS[r.region] + " / " + REG_LABELS[r.regType] + " / " + AREA_LABELS[r.areaType] + " / " + KIND_LABELS[r.housingKind]);
    lines.push("민영 1순위: " + (r.oneRankPrivate.eligible ? "충족" : "미충족") + " · 국민 1순위: " + (r.oneRankPublic.eligible ? "충족" : "미충족") + " · " + r.gadjeomText);
    lines.push("세대 소득: " + (r.incomeKnown ? pct10Text(r.incomeRatio10) + " (기준 100% " + wonText(r.incomeBase) + ")" : "미입력"));
    for (var i = 0; i < r.specialOrder.length; i++) {
      var t = r.specialOrder[i], s = r.special[t];
      lines.push("- " + SPECIAL_LABELS[t] + ": " + STATUS_LABEL[s.status]);
    }
    if (r.nextPoint) lines.push("다음 1점 상승: " + r.nextPoint.label + " · " + r.nextPoint.date + " (D-" + r.nextPoint.daysLeft + ") +" + r.nextPoint.delta + "점 → " + r.nextPoint.newTotal + "점");
    lines.push("참고용 모의 계산입니다. 실제 가점·자격은 입주자모집공고문과 사업주체 심사 결과에 따릅니다.");
    return lines.join("\n");
  }

  function copyResult() {
    var text = summaryText(lastResult);
    var done = function () { $("copyMsg").textContent = "복사됨"; setTimeout(function () { $("copyMsg").textContent = ""; }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function csvCell(v) { var s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csvRow(arr) { return arr.map(csvCell).join(","); }

  function downloadCsv() {
    var r = lastResult;
    if (!r) return;
    var out = [];
    out.push(csvRow(["2026~2027 주택청약 가점·특별공급 자격 계산 결과 (기준일 " + r.announceDate + ")"]));
    out.push(csvRow(["항목", "값", "비고"]));
    out.push(csvRow(["입주자모집공고일", r.announceDate, ""]));
    out.push(csvRow(["생년월일", r.birthDate, "만 " + r.ageYears + "세"]));
    out.push(csvRow(["혼인 여부", r.married ? "혼인" : "미혼", r.marriageDate ? ("혼인신고일 " + r.marriageDate) : ""]));
    out.push(csvRow(["무주택기간", r.homelessState === "ok" ? r.homelessLabel : r.homelessState, r.homelessStart ? ("기산일 " + r.homelessStart) : ""]));
    out.push(csvRow(["무주택기간 점수", r.homelessScore, "32점 만점"]));
    out.push(csvRow(["부양가족수", r.familyTotal, "배우자 " + r.spouseCount + " + 직계존속 " + r.depCount + " + 직계비속 " + r.descCount]));
    out.push(csvRow(["부양가족 점수", r.familyScore, "35점 만점"]));
    out.push(csvRow(["청약통장 본인", r.accountYears + "년 " + r.accountMonths + "개월", "유효 가입일 " + r.accountEffectiveJoin + (r.accountMinorCutDays > 0 ? (" / 미성년 " + r.accountMinorCutDays + "일 차감") : "")]));
    out.push(csvRow(["청약통장 본인 점수", r.accountScore, "17점 만점"]));
    out.push(csvRow(["배우자 통장 합산 점수", r.spouseScore, "최대 3점"]));
    out.push(csvRow(["청약통장 합산 점수", r.accountTotalScore, r.accountCapped ? "17점 상한 적용" : ""]));
    out.push(csvRow(["총점", r.totalScore, "84점 만점 · " + r.gradeText]));
    out.push("");
    out.push(csvRow(["지역", REGION_LABELS[r.region], ""]));
    out.push(csvRow(["규제 구분", REG_LABELS[r.regType], ""]));
    out.push(csvRow(["전용면적", AREA_LABELS[r.areaType], ""]));
    out.push(csvRow(["주택 유형", KIND_LABELS[r.housingKind], ""]));
    out.push(csvRow(["민영 1순위", r.oneRankPrivate.eligible ? "충족" : "미충족", r.oneRankPrivate.checks.map(function (c) { return (c.ok === true ? "O " : (c.ok === false ? "X " : "? ")) + c.label; }).join(" | ")]));
    out.push(csvRow(["국민 1순위", r.oneRankPublic.eligible ? "충족" : "미충족", r.oneRankPublic.checks.map(function (c) { return (c.ok === true ? "O " : (c.ok === false ? "X " : "? ")) + c.label; }).join(" | ")]));
    out.push(csvRow(["민영 가점제 비율", r.gadjeomText, ""]));
    out.push(csvRow(["세대 월평균소득", r.incomeKnown ? pct10Text(r.incomeRatio10) : "미입력", "기준 100% " + r.incomeBase + "원"]));
    if (r.nextPoint) out.push(csvRow(["다음 1점 상승", r.nextPoint.label + " " + r.nextPoint.date + " (+" + r.nextPoint.delta + "점)", "D-" + r.nextPoint.daysLeft + "일 → " + r.nextPoint.newTotal + "점"]));
    out.push("");
    out.push(csvRow(["특별공급 유형", "예비 판정", "물량", "충족/미충족/확인"]));
    for (var i = 0; i < r.specialOrder.length; i++) {
      var t = r.specialOrder[i], s = r.special[t];
      out.push(csvRow([SPECIAL_LABELS[t], STATUS_LABEL[s.status], s.quota, s.checks.map(function (c) { return (c.ok === true ? "O " : (c.ok === false ? "X " : "? ")) + c.label; }).join(" | ")]));
    }
    out.push("");
    out.push(csvRow(["참고용 모의 계산 — 실제 가점·자격은 입주자모집공고문과 사업주체 심사 결과에 따릅니다."]));
    var blob = new Blob(["\uFEFF" + out.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    a.href = URL.createObjectURL(blob);
    a.download = "주택청약-가점-계산결과-" + stamp + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function init() {
    var presets = document.querySelectorAll(".btn-preset");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });
    for (var n = 0; n < INPUT_IDS.length; n++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", function () { render(); });
        el.addEventListener("change", function () { render(); });
      })(INPUT_IDS[n]);
    }
    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);
    $("copyBtn").addEventListener("click", copyResult);
    applyPreset(DEFAULT_PRESET);
  }

  global.HSC = { compute: compute, INCOME_BASE: INCOME_BASE, DEPOSIT_TABLE: DEPOSIT_TABLE };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
