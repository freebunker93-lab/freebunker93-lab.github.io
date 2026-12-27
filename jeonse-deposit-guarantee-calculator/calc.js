/* 2026~2027 전세보증금 반환보증(HUG·HF·SGI) 가입 가능 여부 & 보증료 계산기 — 계산 엔진 + UI (웹도구 45호)
   근거(기준일 2026-12-28):
   - HUG 주택도시보증공사 「전세반환보증(구 전세보증금반환보증)」 상품개요
     (보증한도 = 주택가격 × 전세가율 90% − 선순위채권 등, 선순위채권 ≤ 주택가격 60%·단독·다중·다가구 80%,
      보증료율 24칸표 0.097~0.211%(2025-03-31 신청분부터), 부채비율 = (선순위채권+전세보증금)/(주택가격×90%),
      사회배려계층 할인 60%/40%(중복불가), 전자계약 3%, 선순위채권이 주택가액의 50% 초과 시 10% 할증,
      2026-09-09 제도개선 공지 → 2026-10-30 신청분부터 상품명 전세반환보증·전액보증·사전한도심사·미성년 임대인 연대보증,
      2026-10-01 신청분부터 보증3사 미반환 임대인 보증금지)
   - HF 한국주택금융공사 「일반전세지킴보증」 상품안내 — LTV 70% 이하 0.04% · 70~80% 0.11% · 80~90% 0.18%,
     우대 0.01~0.03%p(최저 0.02%), 보증금 수도권 7억/그 외 5억, 주택가격 12억 이하,
     보증한도 = 주택가격×90% − 선순위채권총액, 선순위채권 제한(단독·다가구 총액 80%·근저당 60%, 그 외 60%)
   - SGI 서울보증 「전세금보장신용보험」 상품안내(준법감시인 확인필 제2026-0071호, 유효기간 2026.1.16~2027.1.15):
     개인용 아파트 0.229% · 기타주택 0.260%, 아파트 외 임차보증금 10억원 이내, LTV 50% 이하 −30% · 50~60% −20% ·
     60~80% 0% · 80~90% +20% · 90~100% +30%, 신규 가입 LTV 90% 이하,
     주택가격(아파트 시세·공시 130%, 오피스텔 시세 70%, 연립·다세대 시세 80%·공시 130%)
   - 국토교통부·지자체 「전세보증금반환보증 보증료 지원 사업」: 전세보증금 3억원 이하·무주택,
     연소득 청년 5천만원·청년 외 6천만원·신혼부부 7천5백만원 이하, 최대 40만원(청년·신혼부부 전액, 그 외 90%)
   참고용 모의 계산 — 실제 가입 심사·보증료는 각 보증기관/은행 심사 결과입니다. */
(function (global) {
  "use strict";

  var CAP_METRO = 700000000;
  var CAP_NONMETRO = 500000000;
  var HUG_ADR = 0.90;
  var HF_PRICE_CAP = 1200000000;
  var SGI_CAP_OTHER = 1000000000;
  var HF_FAVOR_MIN = 0.02;

  var HUG_RATES = {
    upto1: { apt: [0.097, 0.117, 0.137], other: [0.111, 0.142, 0.172] },
    "1to2": { apt: [0.102, 0.124, 0.146], other: [0.117, 0.151, 0.184] },
    "2to5": { apt: [0.107, 0.131, 0.154], other: [0.124, 0.161, 0.197] },
    over5: { apt: [0.113, 0.138, 0.164], other: [0.132, 0.172, 0.211] }
  };

  var DISCOUNTS = {
    none: { hug: 0.0, hf: 0.0 },
    low_income: { hug: 0.60, hf: 0.03 },
    youth: { hug: 0.0, hf: 0.02 },
    newlywed: { hug: 0.40, hf: 0.02 },
    children1: { hug: 0.0, hf: 0.01 },
    children2: { hug: 0.0, hf: 0.02 },
    children3: { hug: 0.40, hf: 0.03 },
    single_parent: { hug: 0.60, hf: 0.02 },
    disabled: { hug: 0.40, hf: 0.02 }
  };

  var DISCOUNT_LABELS = {
    none: "해당 없음",
    low_income: "저소득 가구 (HUG 연소득 5천만원 이하 · HF 연소득 2,500만원 이하)",
    youth: "청년 (HUG 전용 할인 없음 · HF 청년 전세자금보증 이용 0.02%p)",
    newlywed: "신혼부부 (HUG 40% · HF 0.02%p)",
    children1: "자녀양육 1자녀 (HF 0.01%p)",
    children2: "자녀양육 2자녀 (HF 0.02%p)",
    children3: "다자녀 3자녀 이상 (HUG 40% · HF 0.03%p)",
    single_parent: "한부모·1인 고령가구 (HUG 60% · HF 0.02%p)",
    disabled: "장애인·국가유공자·의사상자·다문화·노인부양 (HUG 40% · HF 0.02%p)"
  };

  var HOUSING_TYPES = ["apt", "villa", "house", "officetel", "other"];
  var REGIONS = ["metro", "nonmetro"];
  var INST_ORDER = ["hug", "hf", "sgi"];
  var INST_NAMES = { hug: "HUG 전세반환보증", hf: "HF 일반전세지킴보증", sgi: "SGI 전세금보장신용보험" };
  var INST_SHORT = { hug: "HUG", hf: "HF", sgi: "SGI" };
  var HOUSING_LABELS = { apt: "아파트", villa: "연립·다세대(빌라)", house: "단독·다가구·다중", officetel: "주거용 오피스텔", other: "기타 주거용" };
  var REGION_LABELS = { metro: "수도권(서울·경기·인천)", nonmetro: "수도권 외" };

  function truthy(v) {
    if (v === true || v === 1 || v === "1") return true;
    if (typeof v === "string") {
      var s = v.trim().toLowerCase();
      if (s === "true" || s === "on" || s === "yes" || s === "y") return true;
    }
    return false;
  }

  function parseNum(v, dflt) {
    if (v === null || v === undefined || v === "" || v === false) return dflt;
    var s = String(v).replace(/,/g, "").trim();
    if (s === "") return dflt;
    var x = Number(s);
    if (!isFinite(x)) return dflt;
    return x;
  }

  function floorWon(x) { return Math.floor(x + 1e-9); }
  function roundHalfUp(x) { return Math.floor(x + 0.5 + 1e-9); }
  function r2(x) { return Math.floor(x * 100 + 0.5 + 1e-9) / 100; }
  function r6(x) { return Math.floor(x * 1000000 + 0.5 + 1e-9) / 1000000; }

  function wonText(n) { return roundHalfUp(n).toLocaleString("ko-KR") + "원"; }

  function limitMsg(maxDep) {
    if (maxDep <= 0) return "보증한도가 0원이에요 — 선순위채권(근저당·다른 세입자 보증금)을 먼저 낮춰야 해요.";
    return "보증금을 " + wonText(maxDep) + " 이하로 낮춰야 해요.";
  }

  function priceOf(htype, market, official) {
    var m = market > 0 ? market : null;
    var o = official > 0 ? official : null;
    var out = {};
    if (htype === "apt" || htype === "officetel" || htype === "other") {
      if (m !== null) out.hug = { value: m, basis: "시세 기준 (KB시세·부동산테크 등)" };
      else if (o !== null) out.hug = { value: roundHalfUp(o * 1.40), basis: "공시가격 × 140%" };
      else out.hug = { value: null, basis: "" };
    } else if (htype === "villa") {
      if (o !== null) out.hug = { value: roundHalfUp(o * 1.40), basis: "공시가격 × 140%" };
      else if (m !== null) out.hug = { value: m, basis: "안심전세 앱 시세 하한가 등" };
      else out.hug = { value: null, basis: "" };
    } else {
      if (o !== null) out.hug = { value: roundHalfUp(o * 1.40), basis: "개별단독주택 공시가격 × 140%" };
      else if (m !== null) out.hug = { value: m, basis: "1년 이내 매매가" };
      else out.hug = { value: null, basis: "" };
    }

    if (htype === "apt" || htype === "villa" || htype === "officetel" || htype === "other") {
      if (m !== null) out.hf = { value: m, basis: "시세 기준 (KB·부동산테크 등)" };
      else if (o !== null) out.hf = { value: roundHalfUp(o * 1.40), basis: "공시가격 × 140%" };
      else out.hf = { value: null, basis: "" };
    } else {
      if (o !== null) out.hf = { value: roundHalfUp(o * 1.40), basis: "개별단독주택 공시가격 × 140%" };
      else if (m !== null) out.hf = { value: m, basis: "1년 이내 매매가" };
      else out.hf = { value: null, basis: "" };
    }

    if (htype === "apt") {
      if (m !== null) out.sgi = { value: m, basis: "시세(실거래가·인터넷 평균시세 중 낮은 값)" };
      else if (o !== null) out.sgi = { value: roundHalfUp(o * 1.30), basis: "공시가격 × 130%" };
      else out.sgi = { value: null, basis: "" };
    } else if (htype === "officetel") {
      if (m !== null) out.sgi = { value: roundHalfUp(m * 0.70), basis: "시세 × 70%" };
      else out.sgi = { value: null, basis: "" };
    } else if (htype === "villa") {
      if (m !== null) out.sgi = { value: roundHalfUp(m * 0.80), basis: "시세 × 80%" };
      else if (o !== null) out.sgi = { value: roundHalfUp(o * 1.30), basis: "공시가격 × 130%" };
      else out.sgi = { value: null, basis: "" };
    } else if (htype === "house") {
      if (m !== null) out.sgi = { value: m, basis: "1년 이내 매매가" };
      else if (o !== null) out.sgi = { value: roundHalfUp(o * 1.30), basis: "공시가격 × 130%" };
      else out.sgi = { value: null, basis: "" };
    } else {
      if (m !== null) out.sgi = { value: m, basis: "시세" };
      else if (o !== null) out.sgi = { value: roundHalfUp(o * 1.30), basis: "공시가격 × 130%" };
      else out.sgi = { value: null, basis: "" };
    }
    return out;
  }

  function compute(raw) {
    raw = raw || {};
    var htype = HOUSING_TYPES.indexOf(raw.housingType) >= 0 ? raw.housingType : "apt";
    var region = REGIONS.indexOf(raw.region) >= 0 ? raw.region : "metro";
    var regionCap = region === "metro" ? CAP_METRO : CAP_NONMETRO;

    var deposit = Math.max(0, roundHalfUp(parseNum(raw.deposit, 0)));
    var market = Math.max(0, roundHalfUp(parseNum(raw.marketPrice, 0)));
    var official = Math.max(0, roundHalfUp(parseNum(raw.officialPrice, 0)));
    var senior = Math.max(0, roundHalfUp(parseNum(raw.senior, 0)));
    var seniorOther = Math.max(0, roundHalfUp(parseNum(raw.seniorOther, 0)));
    var seniorTotal = senior + seniorOther;
    var years = Math.max(0, Math.trunc(parseNum(raw.periodYears, 2)));
    if (years > 50) years = 50;
    var months = Math.max(0, Math.trunc(parseNum(raw.periodMonths, 0)));
    if (months > 600) months = 600;
    var days = years * 365 + roundHalfUp(months * 365 / 12);
    if (days <= 0) days = 730;
    var dkey = Object.prototype.hasOwnProperty.call(DISCOUNTS, raw.discountType) ? raw.discountType : "none";
    var eContract = truthy(raw.eContract);
    var localSupport = Math.max(0, roundHalfUp(parseNum(raw.localSupport, 0)));
    var disc = DISCOUNTS[dkey];

    var prices = priceOf(htype, market, official);
    var noInput = deposit <= 0;
    var inst = {};

    // ── HUG 전세반환보증 ──
    var hp = prices.hug.value, hbasis = prices.hug.basis;
    var h = { key: "hug", name: INST_NAMES.hug, status: "na", statusLabel: "판정 불가",
      reasons: [], cautions: [], price: hp, priceBasis: hbasis, adrValue: null,
      maxDeposit: null, gap: 0, seniorGap: 0, ratio: null, debtRatio: null, seniorRatio: null,
      rateBase: null, rateEff: null, surcharge: 1.0, socialPct: Math.round(disc.hug * 100),
      eContractPct: eContract ? 3 : 0, feeBefore: 0, fee: 0, netFee: 0, bandLabel: "", ratioBandLabel: "" };
    if (hp === null) {
      h.reasons.push("시세 또는 공시가격을 입력하면 HUG 가입 가능 여부를 판정할 수 있어요.");
    } else if (noInput) {
      h.reasons.push("전세보증금을 입력하세요.");
    } else {
      var adr = hp * HUG_ADR;
      var limitByAdr = Math.max(0, adr - seniorTotal);
      var maxDep = Math.min(regionCap, limitByAdr);
      h.adrValue = floorWon(adr);
      h.maxDeposit = floorWon(maxDep);
      h.debtRatio = r2((seniorTotal + deposit) / adr * 100);
      h.ratio = h.debtRatio;
      h.seniorRatio = r2(senior / hp * 100);
      var fails = [];
      if (deposit > regionCap) fails.push("지역 한도(수도권 7억·그 외 5억) 초과 — 보증금을 " + wonText(regionCap) + " 이하로 낮춰야 해요.");
      var hSeniorMax = hp * 0.60;
      var hTotalMax = hp * (htype === "house" ? 0.80 : 0.60);
      if (senior > hSeniorMax) {
        fails.push("선순위채권(근저당 등)이 주택가격의 60%를 초과해요 — " + wonText(hSeniorMax) + " 이하로 낮춰야 해요.");
        h.seniorGap = floorWon(senior - hSeniorMax);
      }
      if (htype === "house" && seniorTotal > hTotalMax) {
        fails.push("선순위채권과 다른 세입자 선순위 보증금 합계가 주택가격의 80%를 초과해요 — 합계 " + wonText(hTotalMax) + " 이하로 낮춰야 해요.");
        if (h.seniorGap === 0) h.seniorGap = floorWon(seniorTotal - hTotalMax);
      }
      if (htype !== "house" && seniorOther > 0 && seniorTotal > hTotalMax) {
        fails.push("선순위채권 합계(다른 세입자 보증금 포함)가 주택가격의 60%를 초과해요 — 합계 " + wonText(hTotalMax) + " 이하로 낮춰야 해요.");
        if (h.seniorGap === 0) h.seniorGap = floorWon(seniorTotal - hTotalMax);
      }
      if (deposit > limitByAdr) fails.push("보증한도(주택가격×90% − 선순위채권 = " + wonText(limitByAdr) + ") 초과 — " + limitMsg(maxDep));
      var bkey, blab;
      if (deposit <= 100000000) { bkey = "upto1"; blab = "1억원 이하"; }
      else if (deposit <= 200000000) { bkey = "1to2"; blab = "1억원 초과~2억원 이하"; }
      else if (deposit <= 500000000) { bkey = "2to5"; blab = "2억원 초과~5억원 이하"; }
      else { bkey = "over5"; blab = "5억원 초과"; }
      var tkey = htype === "apt" ? "apt" : "other";
      var dr = h.debtRatio;
      var ridx, rlab;
      if (dr <= 70) { ridx = 0; rlab = "부채비율 70% 이하"; }
      else if (dr <= 80) { ridx = 1; rlab = "부채비율 80% 이하"; }
      else { ridx = 2; rlab = "부채비율 80% 초과"; }
      var rateBase = HUG_RATES[bkey][tkey][ridx];
      var surcharge = senior > adr * 0.50 ? 1.10 : 1.0;
      var rateEff = rateBase * surcharge * (1.0 - disc.hug) * (eContract ? 0.97 : 1.0);
      h.rateBase = rateBase;
      h.rateEff = r6(rateEff);
      h.surcharge = surcharge;
      h.bandLabel = blab + " · " + (tkey === "apt" ? "아파트" : "아파트 외(기타)");
      h.ratioBandLabel = rlab;
      h.feeBefore = floorWon(deposit * (rateBase * surcharge) / 100 * days / 365);
      h.fee = floorWon(deposit * rateEff / 100 * days / 365);
      h.netFee = floorWon(Math.max(0, h.fee - localSupport));
      if (htype === "apt" || htype === "officetel") h.cautions.push("HUG 모바일(원스탑) 안내에는 아파트·오피스텔 보증신청 일시 제한(임대인 법인 예외) 문구가 표시돼 있어요 — 위탁은행 영업점은 모든 주택유형 가입 가능(2026-12-28 확인).");
      if (htype === "house") h.cautions.push("단독·다중·다가구는 타전세계약체결내역 확인서를 내지 않으면 해당 구간 최고요율이 적용되고, 다른 세입자 선순위 보증금(최우선변제금 포함) 합계가 주택가격의 80% 이내여야 해요.");
      if (htype === "other") h.cautions.push("기타 주거용 주택은 HUG 보증대상 여부(공관·가정어린이집·근린생활시설 등 제외)를 먼저 확인하세요.");
      if (surcharge > 1.0) h.cautions.push("선순위채권이 주택가액(주택가격×90%)의 50%를 넘어 보증료에 10% 할증이 붙었어요.");
      if (fails.length) {
        h.status = "over"; h.statusLabel = "초과"; h.reasons = fails;
        h.gap = floorWon(Math.max(0, deposit - maxDep));
      } else if (h.cautions.length) {
        h.status = "warn"; h.statusLabel = "주의";
      } else {
        h.status = "ok"; h.statusLabel = "적격";
      }
    }
    inst.hug = h;

    // ── HF 일반전세지킴보증 ──
    var fp = prices.hf.value, fbasis = prices.hf.basis;
    var f = { key: "hf", name: INST_NAMES.hf, status: "na", statusLabel: "판정 불가",
      reasons: [], cautions: [], price: fp, priceBasis: fbasis, adrValue: null,
      maxDeposit: null, gap: 0, seniorGap: 0, ratio: null, debtRatio: null, seniorRatio: null,
      rateBase: null, rateEff: null, surcharge: 1.0, socialPct: 0, favorPct: r2(disc.hf), eContractPct: 0,
      feeBefore: 0, fee: 0, netFee: 0, bandLabel: "", ratioBandLabel: "" };
    if (fp === null) {
      f.reasons.push("시세 또는 공시가격을 입력하면 HF 가입 가능 여부를 판정할 수 있어요.");
    } else if (noInput) {
      f.reasons.push("전세보증금을 입력하세요.");
    } else {
      var fadr = fp * HUG_ADR;
      var flimit = Math.max(0, fadr - seniorTotal);
      var fmax = Math.min(regionCap, flimit);
      f.adrValue = floorWon(fadr);
      f.maxDeposit = floorWon(fmax);
      var ltv = r2((seniorTotal + deposit) / fp * 100);
      f.ratio = ltv; f.debtRatio = ltv;
      f.seniorRatio = r2(seniorTotal / fp * 100);
      var ffails = [];
      if (deposit > regionCap) ffails.push("지역 한도(수도권 7억·그 외 5억) 초과 — 보증금을 " + wonText(regionCap) + " 이하로 낮춰야 해요.");
      if (fp > HF_PRICE_CAP) ffails.push("HF는 인정 주택가격이 12억원 이하만 가입 가능해요 — 현재 " + wonText(fp) + ".");
      var fTotalMax = fadr * (htype === "house" ? 0.80 : 0.60);
      var fMortMax = fadr * 0.60;
      if (htype === "house") {
        if (seniorTotal > fTotalMax) {
          ffails.push("선순위채권 총액이 주택가액(주택가격×90%)의 80%를 초과해요 — 총액 " + wonText(fTotalMax) + " 이하로 낮춰야 해요.");
          f.seniorGap = floorWon(seniorTotal - fTotalMax);
        }
        if (senior > fMortMax) {
          ffails.push("선순위근저당이 주택가액의 60%를 초과해요 — 근저당 " + wonText(fMortMax) + " 이하로 낮춰야 해요.");
          if (f.seniorGap === 0) f.seniorGap = floorWon(senior - fMortMax);
        }
      } else if (seniorTotal > fTotalMax) {
        ffails.push("선순위채권 총액이 주택가액(주택가격×90%)의 60%를 초과해요 — 총액 " + wonText(fTotalMax) + " 이하로 낮춰야 해요.");
        f.seniorGap = floorWon(seniorTotal - fTotalMax);
      }
      if (ltv > 90) ffails.push("LTV(담보인정비율) " + ltv.toFixed(2) + "% > 90% — 보증한도(주택가격×90% − 선순위채권 = " + wonText(flimit) + ") 초과, " + limitMsg(fmax));
      var frate, fblab;
      if (ltv <= 70) { frate = 0.04; fblab = "LTV 70% 이하"; }
      else if (ltv <= 80) { frate = 0.11; fblab = "LTV 70% 초과~80% 이하"; }
      else { frate = 0.18; fblab = "LTV 80% 초과~90% 이하"; }
      var feff = Math.max(HF_FAVOR_MIN, frate - disc.hf);
      f.rateBase = frate; f.rateEff = r6(feff);
      f.bandLabel = fblab; f.ratioBandLabel = "LTV " + ltv.toFixed(2) + "%";
      f.feeBefore = floorWon(deposit * frate / 100 * days / 365);
      f.fee = floorWon(deposit * feff / 100 * days / 365);
      f.netFee = floorWon(Math.max(0, f.fee - localSupport));
      f.cautions.push("HF 전세지킴보증은 HF 전세자금보증(전세대출)을 이용 중이거나 동시에 신청하는 세대주만 가입할 수 있어요 — 전세대출이 없으면 가입 불가.");
      if (htype === "house") f.cautions.push("단독·다가구는 선순위채권 총액이 주택가액의 80% 이내이면서 선순위근저당이 주택가액의 60% 이내여야 해요.");
      if (htype === "other") f.cautions.push("기타 주거용 주택은 HF 보증대상 여부를 취급은행에서 먼저 확인하세요.");
      if (disc.hf > 0) f.cautions.push("HF 우대요율은 취급은행 확인이 필요하고, 우대 후 요율이 0.02%보다 낮아지면 최저 0.02%가 적용돼요.");
      if (ffails.length) {
        f.status = "over"; f.statusLabel = "초과"; f.reasons = ffails;
        f.gap = floorWon(Math.max(0, deposit - fmax));
      } else {
        f.status = "warn"; f.statusLabel = "주의";
      }
    }
    inst.hf = f;

    // ── SGI 전세금보장신용보험 ──
    var sp = prices.sgi.value, sbasis = prices.sgi.basis;
    var s = { key: "sgi", name: INST_NAMES.sgi, status: "na", statusLabel: "판정 불가",
      reasons: [], cautions: [], price: sp, priceBasis: sbasis, adrValue: null,
      maxDeposit: null, gap: 0, seniorGap: 0, ratio: null, debtRatio: null, seniorRatio: null,
      rateBase: null, rateEff: null, surcharge: 1.0, adjPct: 0, socialPct: 0, eContractPct: 0,
      feeBefore: 0, fee: 0, netFee: 0, bandLabel: "", ratioBandLabel: "" };
    if (sp === null) {
      if (htype === "officetel") s.reasons.push("SGI는 오피스텔에 인터넷 시세의 70%를 적용해요 — 시세를 입력하면 판정할 수 있어요.");
      else s.reasons.push("시세 또는 공시가격을 입력하면 SGI 가입 가능 여부를 판정할 수 있어요.");
    } else if (noInput) {
      s.reasons.push("전세보증금을 입력하세요.");
    } else {
      var sadr = sp * HUG_ADR;
      var slimit = Math.max(0, sadr - seniorTotal);
      var scap = htype === "apt" ? null : SGI_CAP_OTHER;
      var smax = scap === null ? slimit : Math.min(scap, slimit);
      s.adrValue = floorWon(sadr);
      s.maxDeposit = floorWon(smax);
      var sltv = r2((seniorTotal + deposit) / sp * 100);
      s.ratio = sltv; s.debtRatio = sltv;
      s.seniorRatio = r2(seniorTotal / sp * 100);
      var sfails = [];
      if (scap !== null && deposit > scap) sfails.push("아파트 외 주택은 보험가입금액 10억원 초과 불가 — 보증금을 10억원 이하로 낮춰야 해요.");
      if (sltv > 90) sfails.push("LTV " + sltv.toFixed(2) + "% > 90% — SGI 신규 가입은 LTV 90% 이하만 가능해요. " + limitMsg(smax));
      var sbase = htype === "apt" ? 0.229 : 0.260;
      var sadj;
      if (sltv <= 50) sadj = -30;
      else if (sltv <= 60) sadj = -20;
      else if (sltv <= 80) sadj = 0;
      else if (sltv <= 90) sadj = 20;
      else sadj = 30;
      var seff = sbase * (1.0 + sadj / 100.0);
      s.rateBase = sbase; s.rateEff = r6(seff); s.adjPct = sadj;
      s.bandLabel = htype === "apt" ? "아파트(개인)" : "기타주택(개인)";
      s.ratioBandLabel = "LTV " + sltv.toFixed(2) + "% → " + (sadj < 0 ? ("할인 " + (-sadj) + "%") : (sadj > 0 ? ("할증 " + sadj + "%") : "기본요율"));
      s.feeBefore = floorWon(deposit * sbase / 100 * days / 365);
      s.fee = floorWon(deposit * seff / 100 * days / 365);
      s.netFee = floorWon(Math.max(0, s.fee - localSupport));
      if (htype === "officetel") s.cautions.push("SGI 오피스텔은 인터넷 시세의 70%만 주택가격으로 인정해요.");
      if (htype === "villa") s.cautions.push("SGI 연립·다세대는 실거래가 평균의 80%(또는 공시가격 130%)를 주택가격으로 인정해요.");
      if (htype === "apt") s.cautions.push("SGI 아파트는 실거래가와 인터넷 평균시세 중 낮은 값, 공시가격 130% 순으로 주택가격을 정해요.");
      s.cautions.push("임대인이 법인·미성년자, 건축물대장 위반건축물(아파트 제외), 다른 세대 전입(일부 예외) 등은 가입이 제한될 수 있어요(지점 확인).");
      if (htype === "other") s.cautions.push("기타 주택은 SGI 보증대상 여부를 지점에서 확인하세요.");
      if (sfails.length) {
        s.status = "over"; s.statusLabel = "초과"; s.reasons = sfails;
        s.gap = floorWon(Math.max(0, deposit - smax));
      } else if (htype === "other") {
        s.status = "warn"; s.statusLabel = "주의";
      } else {
        s.status = "ok"; s.statusLabel = "적격";
      }
    }
    inst.sgi = s;

    // ── 비교·요약 ──
    var eligible = [];
    for (var i = 0; i < INST_ORDER.length; i++) {
      var k = INST_ORDER[i];
      if (inst[k].status === "ok" || inst[k].status === "warn") eligible.push(k);
    }
    var cheapest = null, cheapestFee = null, cheapestNet = null, cheapestNetKey = null, maxSaving = 0;
    if (eligible.length) {
      var best = null;
      for (var a = 0; a < eligible.length; a++) {
        var ka = eligible[a];
        if (best === null || inst[ka].fee < inst[best].fee) best = ka;
      }
      cheapest = best; cheapestFee = inst[best].fee;
      var bestn = null;
      for (var b = 0; b < eligible.length; b++) {
        var kb = eligible[b];
        if (bestn === null || inst[kb].netFee < inst[bestn].netFee) bestn = kb;
      }
      cheapestNetKey = bestn; cheapestNet = inst[bestn].netFee;
      var fees = [];
      for (var c = 0; c < eligible.length; c++) fees.push(inst[eligible[c]].fee);
      maxSaving = Math.max.apply(null, fees) - Math.min.apply(null, fees);
    }
    var counts = { ok: 0, warn: 0, over: 0, na: 0 };
    for (var d = 0; d < INST_ORDER.length; d++) counts[inst[INST_ORDER[d]].status] += 1;

    var cap126 = null;
    if (official > 0 && (htype === "villa" || htype === "house")) cap126 = roundHalfUp(official * 1.40 * 0.90);
    var supportHint = deposit > 0 && deposit <= 300000000;

    return {
      housingType: htype, region: region, regionCap: regionCap,
      deposit: deposit, marketPrice: market, officialPrice: official,
      senior: senior, seniorOther: seniorOther, seniorTotal: seniorTotal,
      periodYears: years, periodMonths: months, days: days,
      discountType: dkey, eContract: eContract, localSupport: localSupport,
      inst: inst, order: INST_ORDER.slice(), eligibleCount: eligible.length,
      cheapest: cheapest, cheapestFee: cheapestFee, cheapestNetKey: cheapestNetKey,
      cheapestNet: cheapestNet, maxSaving: maxSaving, counts: counts,
      cap126: cap126, supportHint: supportHint, noInput: noInput
    };
  }

  // ══════════════════════════════════════════════════════════════════
  // UI
  // ══════════════════════════════════════════════════════════════════
  var DEFAULT_PRESET = "p1";

  function $(id) { return document.getElementById(id); }
  function won(x) { return roundHalfUp(x).toLocaleString("ko-KR") + "원"; }
  function eok(x) {
    var v = Number(x);
    var e = v / 100000000;
    var s = (Math.round(e * 100) / 100).toString();
    return s + "억";
  }
  function rateStr(x) {
    if (x === null || x === undefined) return "—";
    return String(Number(Number(x).toFixed(6))) + "%";
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var lastResult = null;

  function readInputs() {
    return {
      housingType: $("housingType").value,
      region: $("region").value,
      deposit: $("deposit").value,
      marketPrice: $("marketPrice").value,
      officialPrice: $("officialPrice").value,
      senior: $("senior").value,
      seniorOther: $("seniorOther").value,
      periodYears: $("periodYears").value,
      periodMonths: $("periodMonths").value,
      discountType: $("discountType").value,
      eContract: $("eContract").checked,
      localSupport: $("localSupport").value
    };
  }

  var PRESET_VALUES = {
    p1: { housingType: "apt", region: "metro", deposit: "400000000", marketPrice: "620000000", officialPrice: "460000000", senior: "0", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "none", eContract: false, localSupport: "0" },
    p2: { housingType: "officetel", region: "nonmetro", deposit: "200000000", marketPrice: "260000000", officialPrice: "170000000", senior: "20000000", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "none", eContract: false, localSupport: "0" },
    p3: { housingType: "villa", region: "metro", deposit: "250000000", marketPrice: "260000000", officialPrice: "210000000", senior: "0", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "newlywed", eContract: false, localSupport: "0" },
    p4: { housingType: "villa", region: "metro", deposit: "150000000", marketPrice: "170000000", officialPrice: "125000000", senior: "0", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "youth", eContract: false, localSupport: "0" },
    p5: { housingType: "apt", region: "metro", deposit: "900000000", marketPrice: "1200000000", officialPrice: "900000000", senior: "0", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "none", eContract: false, localSupport: "0" },
    p6: { housingType: "apt", region: "nonmetro", deposit: "500000000", marketPrice: "680000000", officialPrice: "520000000", senior: "0", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "none", eContract: false, localSupport: "0" },
    p7: { housingType: "villa", region: "metro", deposit: "200000000", marketPrice: "250000000", officialPrice: "190000000", senior: "180000000", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "none", eContract: false, localSupport: "0" },
    p8: { housingType: "apt", region: "metro", deposit: "550000000", marketPrice: "800000000", officialPrice: "600000000", senior: "100000000", seniorOther: "0", periodYears: "2", periodMonths: "0", discountType: "children3", eContract: true, localSupport: "0" }
  };

  function applyPreset(key) {
    var v = PRESET_VALUES[key] || PRESET_VALUES[DEFAULT_PRESET];
    $("housingType").value = v.housingType;
    $("region").value = v.region;
    $("deposit").value = v.deposit;
    $("marketPrice").value = v.marketPrice;
    $("officialPrice").value = v.officialPrice;
    $("senior").value = v.senior;
    $("seniorOther").value = v.seniorOther;
    $("periodYears").value = v.periodYears;
    $("periodMonths").value = v.periodMonths;
    $("discountType").value = v.discountType;
    $("eContract").checked = !!v.eContract;
    $("localSupport").value = v.localSupport;
    render();
  }

  function statusClass(st) {
    if (st === "ok") return "ok";
    if (st === "warn") return "warn";
    if (st === "over") return "over";
    return "na";
  }

  function instCardHtml(r, k) {
    var i = r.inst[k];
    var isBest = r.cheapest === k;
    var feeHtml;
    if (i.status === "over" || i.status === "na") {
      feeHtml = '<div class="ic-fee muted">' + (i.status === "over" ? "가입 불가" : "판정 불가") + "</div>";
    } else {
      feeHtml = '<div class="ic-fee">' + won(i.fee) + (isBest ? ' <span class="best-tag">최저</span>' : "") + "</div>";
    }
    var rows = [];
    rows.push('<div class="ic-kv"><span>인정 주택가격</span><strong>' + (i.price !== null ? won(i.price) : "—") + "</strong></div>");
    if (i.priceBasis) rows.push('<div class="ic-basis">' + esc(i.priceBasis) + "</div>");
    rows.push('<div class="ic-kv"><span>보증한도</span><strong>' + (i.maxDeposit !== null ? won(i.maxDeposit) : "—") + "</strong></div>");
    if (i.ratio !== null) {
      rows.push('<div class="ic-kv"><span>' + (k === "hug" ? "부채비율" : "LTV") + '</span><strong>' + i.ratio.toFixed(2) + "%</strong></div>");
    }
    if (i.rateBase !== null) {
      rows.push('<div class="ic-kv"><span>적용 요율</span><strong>' + rateStr(i.rateBase) + (i.rateEff !== i.rateBase ? " → " + rateStr(i.rateEff) : "") + "</strong></div>");
      rows.push('<div class="ic-basis">' + esc(i.bandLabel + " · " + i.ratioBandLabel) + "</div>");
    }
    if (i.status === "ok" || i.status === "warn") {
      if (i.feeBefore !== i.fee) rows.push('<div class="ic-kv"><span>할인 전 보증료</span><strong>' + won(i.feeBefore) + "</strong></div>");
      if (r.localSupport > 0) rows.push('<div class="ic-kv"><span>지원금 반영 실부담</span><strong>' + won(i.netFee) + "</strong></div>");
    }
    var reasonHtml = "";
    if (i.reasons.length) {
      reasonHtml += '<ul class="ic-reasons">' + i.reasons.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
    }
    var cautionHtml = "";
    if (i.cautions.length && i.status !== "na") {
      cautionHtml += '<ul class="ic-cautions">' + i.cautions.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
    }
    return '<div class="inst-card ' + statusClass(i.status) + (isBest ? " best" : "") + '" id="inst-' + k + '">' +
      '<div class="ic-head"><span class="ic-name">' + esc(i.name) + '</span><span class="pill ' + statusClass(i.status) + '">' + esc(i.statusLabel) + "</span></div>" +
      feeHtml +
      '<div class="ic-grid">' + rows.join("") + "</div>" +
      reasonHtml + cautionHtml +
      "</div>";
  }

  function render() {
    var r = compute(readInputs());
    lastResult = r;
    var elig = [];
    for (var q = 0; q < r.order.length; q++) if (r.inst[r.order[q]].status === "ok" || r.inst[r.order[q]].status === "warn") elig.push(r.order[q]);

    // 히어로
    var hero = $("resHero");
    if (r.noInput && (r.inst.hug.price === null || r.noInput)) {
      $("resCap").textContent = "전세보증금을 입력하면 3사 가입 가능 여부와 보증료를 비교합니다";
      $("resBig").textContent = "—";
      $("resSub").textContent = "주택 유형·지역·전세보증금·시세(또는 공시가격)를 입력하세요. 프리셋 8종으로 바로 볼 수도 있어요.";
      hero.className = "result-hero";
    } else if (!elig.length) {
      $("resCap").textContent = "3사 가입 가능 여부";
      $("resBig").textContent = "가입 가능한 기관 없음";
      $("resSub").textContent = "보증금·선순위채권을 낮추면 적격이 되는 금액을 아래 카드의 ‘초과 사유’에서 확인하세요.";
      hero.className = "result-hero bad";
    } else {
      var best = r.cheapest;
      $("resCap").textContent = "3사 중 최저 보증료 (할인 후)";
      $("resBig").textContent = won(r.cheapestFee);
      var sub = r.inst[best].name + " · " + (best === "hug" ? ("부채비율 " + r.inst.hug.ratio.toFixed(2) + "%") : ("LTV " + r.inst[best].ratio.toFixed(2) + "%")) +
        " · 연 " + rateStr(r.inst[best].rateEff) + " · " + r.days + "일";
      if (r.localSupport > 0) sub += " · 지원금 반영 " + won(r.cheapestNet);
      sub += " / 적격 " + r.counts.ok + " · 주의 " + r.counts.warn + " · 초과 " + r.counts.over;
      $("resSub").textContent = sub;
      hero.className = "result-hero good";
    }
    $("miniHug").textContent = r.inst.hug.status === "over" || r.inst.hug.status === "na" ? (r.inst.hug.statusLabel) : (won(r.inst.hug.fee));
    $("miniHf").textContent = r.inst.hf.status === "over" || r.inst.hf.status === "na" ? (r.inst.hf.statusLabel) : (won(r.inst.hf.fee));
    $("miniSgi").textContent = r.inst.sgi.status === "over" || r.inst.sgi.status === "na" ? (r.inst.sgi.statusLabel) : (won(r.inst.sgi.fee));
    $("miniSmallHug").textContent = "HUG · " + r.inst.hug.statusLabel;
    $("miniSmallHf").textContent = "HF · " + r.inst.hf.statusLabel;
    $("miniSmallSgi").textContent = "SGI · " + r.inst.sgi.statusLabel;
    $("miniCap126").textContent = r.cap126 !== null ? won(r.cap126) : (r.days + "일");
    $("miniCapLabel").textContent = r.cap126 !== null ? "공시가 126% 상한 (공시×140%×90%)" : "총 보증기간";

    // 배지
    var b1 = $("badgeHugRatio"), b2 = $("badgeHfLtv"), b3 = $("badgeSgiLtv"), b4 = $("badgeSenior"), b5 = $("badgeCap126");
    b1.textContent = "HUG 부채비율 " + (r.inst.hug.debtRatio !== null ? r.inst.hug.debtRatio.toFixed(2) + "%" : "—");
    b1.className = "pill " + (r.inst.hug.status === "over" ? "bad" : (r.inst.hug.debtRatio !== null && r.inst.hug.debtRatio > 80 ? "warn" : ""));
    b2.textContent = "HF LTV " + (r.inst.hf.ratio !== null ? r.inst.hf.ratio.toFixed(2) + "%" : "—");
    b2.className = "pill " + (r.inst.hf.ratio !== null && r.inst.hf.ratio > 90 ? "bad" : (r.inst.hf.ratio !== null && r.inst.hf.ratio > 80 ? "warn" : ""));
    b3.textContent = "SGI LTV " + (r.inst.sgi.ratio !== null ? r.inst.sgi.ratio.toFixed(2) + "%" : "—");
    b3.className = "pill " + (r.inst.sgi.ratio !== null && r.inst.sgi.ratio > 90 ? "bad" : (r.inst.sgi.ratio !== null && r.inst.sgi.ratio > 80 ? "warn" : ""));
    b4.textContent = "선순위채권 " + (r.inst.hug.price ? ((r.seniorTotal / r.inst.hug.price) * 100).toFixed(1) + "% (HUG 주택가격 대비)" : "—");
    b4.className = "pill " + (r.inst.hug.price && r.seniorTotal > r.inst.hug.price * 0.6 ? "bad" : (r.inst.hug.price && r.seniorTotal > r.inst.hug.price * 0.5 ? "warn" : ""));
    b5.textContent = r.cap126 !== null ? ("공시가 126% 상한 " + won(r.cap126)) : ("총 보증기간 " + r.days + "일");
    b5.className = "pill";

    // 메시지
    var msgs = [];
    if (elig.length) {
      if (elig.length > 1) {
        msgs.push("<strong>최저 보증료:</strong> " + esc(r.inst[r.cheapest].name) + " " + won(r.cheapestFee) + " (가장 비싼 적격 기관보다 " + won(r.maxSaving) + " 절약)");
      } else {
        msgs.push("<strong>가입 가능 기관 1곳:</strong> " + esc(r.inst[r.cheapest].name) + " " + won(r.cheapestFee));
      }
      var worst = null;
      for (var w = 0; w < elig.length; w++) if (worst === null || r.inst[elig[w]].fee > r.inst[worst].fee) worst = elig[w];
      if (worst !== r.cheapest) msgs.push("<strong>최고:</strong> " + esc(r.inst[worst].name) + " " + won(r.inst[worst].fee) + " — 같은 조건에서 " + won(r.maxSaving) + " 차이");
      if (r.inst.hf.status !== "over" && r.inst.hf.status !== "na") msgs.push("<strong>HF 주의:</strong> HF 전세자금보증(전세대출)을 이용 중이거나 동시 신청하는 세대주만 가입 가능합니다.");
      if (r.cap126 !== null) msgs.push("<strong>공시가 126% 룰:</strong> 공시가격 " + won(r.officialPrice) + " × 140% × 90% = " + won(r.cap126) + " — 선순위채권이 없을 때 HUG 비아파트 보증금 상한입니다.");
      if (r.supportHint) msgs.push("<strong>보증료 지원사업:</strong> 전세보증금 3억원 이하·무주택이면 국토교통부·지자체 보증료 지원 대상일 수 있어요 — 연소득 기준(청년 5천만원·청년 외 6천만원·신혼부부 7천5백만원) 충족 시 최대 40만원(청년·신혼부부 전액, 그 외 90%). ‘지자체 보증료 지원금’에 반영해 보세요.");
    } else if (!r.noInput) {
      msgs.push("<strong>3사 모두 가입 불가:</strong> 각 기관 카드의 초과 사유와 ‘보증금을 낮추면 적격이 되는 금액’을 확인하세요.");
    }
    if (r.inst.hug.status === "warn") msgs.push("<strong>HUG 확인:</strong> HUG 모바일(원스탑) 안내에 아파트·오피스텔 보증신청 일시 제한(임대인 법인 예외) 문구가 표시돼 있어요 — 영업점(위탁은행)은 모든 주택유형 가입 가능(2026-12-28 확인).");
    $("resMsg").innerHTML = msgs.length ? "<ul>" + msgs.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>" : "<span>값을 입력하면 비교 결과가 표시됩니다.</span>";

    // 3사 카드
    $("instCards").innerHTML = instCardHtml(r, "hug") + instCardHtml(r, "hf") + instCardHtml(r, "sgi");

    // 보증료 막대
    var maxFee = 0;
    for (var m1 = 0; m1 < r.order.length; m1++) {
      var kk = r.order[m1];
      if (r.inst[kk].status === "ok" || r.inst[kk].status === "warn") maxFee = Math.max(maxFee, r.inst[kk].fee);
    }
    var bars = [];
    var colors = { hug: "#2563eb", hf: "#059669", sgi: "#d97706" };
    for (var m2 = 0; m2 < r.order.length; m2++) {
      var k2 = r.order[m2];
      var ins = r.inst[k2];
      var isOk = ins.status === "ok" || ins.status === "warn";
      var wPct = (isOk && maxFee > 0) ? Math.max(2, Math.round(ins.fee / maxFee * 100)) : 0;
      var bHtml;
      if (isOk) {
        bHtml = '<div class="fee-row' + (r.cheapest === k2 ? " best" : "") + '">' +
          '<div class="fr-label">' + INST_SHORT[k2] + '<span class="fr-sub">' + ins.statusLabel + '</span></div>' +
          '<div class="fr-track"><div class="fr-bar" style="width:' + wPct + '%;background:' + colors[k2] + '"></div></div>' +
          '<div class="fr-val">' + won(ins.fee) + (r.cheapest === k2 ? ' <span class="best-tag">최저</span>' : "") + "</div>" +
          "</div>" +
          '<div class="fr-detail">할인 전 ' + won(ins.feeBefore) + (ins.feeBefore !== ins.fee ? " → 할인 후 " + won(ins.fee) + " (−" + won(ins.feeBefore - ins.fee) + ")" : "") + " · 연 " + rateStr(ins.rateEff) + (r.localSupport > 0 ? " · 지원금 반영 " + won(ins.netFee) : "") + "</div>";
      } else {
        bHtml = '<div class="fee-row over"><div class="fr-label">' + INST_SHORT[k2] + '<span class="fr-sub">' + ins.statusLabel + '</span></div>' +
          '<div class="fr-track"><div class="fr-bar" style="width:0%"></div></div>' +
          '<div class="fr-val muted">' + (ins.status === "over" ? "가입 불가" : "판정 불가") + "</div></div>";
      }
      bars.push(bHtml);
    }
    $("feeBars").innerHTML = bars.join("");

    // 비교 표
    var rows = [];
    for (var t = 0; t < r.order.length; t++) {
      var kt = r.order[t];
      var it = r.inst[kt];
      var stBadge = '<span class="pill ' + statusClass(it.status) + '">' + esc(it.statusLabel) + "</span>";
      var gapTxt = "";
      if (it.status === "over" && it.gap > 0) gapTxt = "보증금 " + won(it.gap) + " 초과 · " + (it.maxDeposit !== null ? won(it.maxDeposit) + " 이하" : "—");
      else if (it.status === "over" && it.seniorGap > 0) gapTxt = "선순위 " + won(it.seniorGap) + " 초과";
      else if (it.status === "over") gapTxt = "선순위채권 초과";
      rows.push("<tr" + (r.cheapest === kt ? ' class="base-row"' : "") + ">" +
        "<td><strong>" + esc(it.name) + "</strong><br>" + stBadge + "</td>" +
        "<td class=\"num\">" + (it.price !== null ? won(it.price) : "—") + '<div class="step-note">' + esc(it.priceBasis) + "</div></td>" +
        "<td class=\"num\">" + (it.maxDeposit !== null ? won(it.maxDeposit) : "—") + (gapTxt ? '<div class="step-note">' + esc(gapTxt) + "</div>" : "") + "</td>" +
        "<td class=\"num\">" + (it.ratio !== null ? it.ratio.toFixed(2) + "%" : "—") + '<div class="step-note">' + (kt === "hug" ? "부채비율" : "LTV") + "</div></td>" +
        "<td class=\"num\">" + (it.rateBase !== null ? rateStr(it.rateBase) + (it.rateEff !== null && it.rateEff !== it.rateBase ? " → " + rateStr(it.rateEff) : "") : "—") + "</td>" +
        "<td class=\"num\"><strong>" + ((it.status === "ok" || it.status === "warn") ? won(it.fee) : "—") + "</strong>" + ((it.status === "ok" || it.status === "warn") && it.feeBefore !== it.fee ? '<div class="step-note">할인 전 ' + won(it.feeBefore) + "</div>" : "") + "</td>" +
        "<td class=\"num\">" + ((it.status === "ok" || it.status === "warn") && r.localSupport > 0 ? won(it.netFee) : "—") + "</td>" +
        "</tr>");
    }
    $("compareBody").innerHTML = rows.join("");
  }

  function resultSummary(r) {
    var lines = [];
    lines.push("2026~2027 전세보증금 반환보증(HUG·HF·SGI) 가입 가능 여부 & 보증료 계산 결과 (기준일 2026-12-28)");
    lines.push("주택: " + HOUSING_LABELS[r.housingType] + " / " + REGION_LABELS[r.region] + " / 전세보증금 " + won(r.deposit) + " / 선순위채권 " + won(r.seniorTotal) + " / " + r.days + "일");
    lines.push("시세 " + (r.marketPrice > 0 ? won(r.marketPrice) : "—") + " · 공시가격 " + (r.officialPrice > 0 ? won(r.officialPrice) : "—") + " · 할인 " + DISCOUNT_LABELS[r.discountType] + (r.eContract ? " · 전자계약" : ""));
    for (var i = 0; i < r.order.length; i++) {
      var k = r.order[i], x = r.inst[k];
      var txt = "- " + x.name + ": " + x.statusLabel;
      if (x.status === "ok" || x.status === "warn") txt += " · 보증료 " + won(x.fee) + " (할인 전 " + won(x.feeBefore) + ") · 연 " + rateStr(x.rateEff);
      if (x.reasons.length) txt += " · " + x.reasons.join(" ");
      lines.push(txt);
    }
    if (r.cheapest) lines.push("최저: " + r.inst[r.cheapest].name + " " + won(r.cheapestFee) + " (적격 " + r.counts.ok + "·주의 " + r.counts.warn + "·초과 " + r.counts.over + ")");
    else lines.push("가입 가능한 기관 없음");
    lines.push("참고용 모의 계산입니다. 실제 가입 심사·보증료는 각 보증기관/은행 심사 결과에 따릅니다.");
    return lines.join("\n");
  }

  function copyResult() {
    var text = resultSummary(lastResult);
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
    var out = [];
    out.push(csvRow(["2026~2027 전세보증금 반환보증(HUG·HF·SGI) 가입 가능 여부 & 보증료 계산 결과 (기준일 2026-12-28)"]));
    out.push(csvRow(["항목", "값", "비고"]));
    out.push(csvRow(["주택 유형", HOUSING_LABELS[r.housingType], ""]));
    out.push(csvRow(["지역", REGION_LABELS[r.region], "보증금 한도 " + r.regionCap]));
    out.push(csvRow(["전세보증금(원)", r.deposit, ""]));
    out.push(csvRow(["시세(원)", r.marketPrice, ""]));
    out.push(csvRow(["공시가격(원)", r.officialPrice, ""]));
    out.push(csvRow(["선순위채권(원)", r.senior, "근저당 등"]));
    out.push(csvRow(["다른 세입자 선순위 보증금(원)", r.seniorOther, ""]));
    out.push(csvRow(["보증기간(일)", r.days, r.periodYears + "년 " + r.periodMonths + "개월"]));
    out.push(csvRow(["할인 유형", DISCOUNT_LABELS[r.discountType], ""]));
    out.push(csvRow(["전자계약 할인", r.eContract ? "적용(HUG 3%)" : "미적용", ""]));
    out.push(csvRow(["지자체 보증료 지원금(원)", r.localSupport, ""]));
    out.push(csvRow(["공시가 126% 상한(원)", r.cap126 !== null ? r.cap126 : "", "공시가격×140%×90%"]));
    out.push("");
    out.push(csvRow(["기관", "가입 가능 여부", "인정 주택가격(원)", "보증한도(원)", "비율(%)", "기준 요율(%)", "적용 요율(%)", "할인 전 보증료(원)", "보증료(원)", "지원금 반영(원)", "초과 사유"]));
    for (var i = 0; i < r.order.length; i++) {
      var k = r.order[i], x = r.inst[k];
      out.push(csvRow([x.name, x.statusLabel, x.price !== null ? x.price : "", x.maxDeposit !== null ? x.maxDeposit : "", x.ratio !== null ? x.ratio : "", x.rateBase !== null ? x.rateBase : "", x.rateEff !== null ? x.rateEff : "", x.feeBefore, x.fee, x.netFee, x.reasons.join(" | ")]));
    }
    out.push("");
    out.push(csvRow(["최저 보증료 기관", r.cheapest ? r.inst[r.cheapest].name : "없음", r.cheapestFee !== null ? r.cheapestFee : ""]));
    out.push(csvRow(["참고용 모의 계산 — 실제 가입 심사·보증료는 각 보증기관/은행 심사 결과에 따릅니다."]));
    var blob = new Blob(["\uFEFF" + out.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    a.href = URL.createObjectURL(blob);
    a.download = "전세보증금-반환보증-계산결과-" + stamp + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function init() {
    var presets = document.querySelectorAll(".btn-preset");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    $("resetBtn").addEventListener("click", function () { applyPreset(DEFAULT_PRESET); });
    var ids = ["housingType", "region", "deposit", "marketPrice", "officialPrice", "senior", "seniorOther", "periodYears", "periodMonths", "discountType", "eContract", "localSupport"];
    for (var n = 0; n < ids.length; n++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", function () { render(); });
        el.addEventListener("change", function () { render(); });
      })(ids[n]);
    }
    $("printBtn").addEventListener("click", function () { window.print(); });
    $("csvBtn").addEventListener("click", downloadCsv);
    $("copyBtn").addEventListener("click", copyResult);
    applyPreset(DEFAULT_PRESET);
  }

  global.JGC = { compute: compute, DISCOUNTS: DISCOUNTS, DISCOUNT_LABELS: DISCOUNT_LABELS, HUG_RATES: HUG_RATES };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
