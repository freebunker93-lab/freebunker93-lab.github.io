/* 2026~2027 중도상환수수료 & 대출 갈아타기(대환) 손익분기 계산기 — 계산 엔진 + UI (웹도구 47호)
   근거(기준일 2026-12-29):
   - 「금융소비자 보호에 관한 법률」 [시행 2026. 1. 2.] [법률 제21065호] 제20조①4호나목:
     대출계약이 성립한 날부터 3년 이내에 상환하는 경우 등 예외가 아니면 중도상환수수료 부과 금지(불공정영업행위)
   - 「금융소비자 보호에 관한 감독규정」 제14조⑥9호(금융위원회 고시 제2024-36호, 2024.7.12 개정, 2025.1.13 시행):
     자금운용 차질 기회비용·대출 관련 행정·모집비용 등 실비용 內에서만 부과, 그 외 가산은 불공정영업행위 금지
   - 금융위원회 보도자료 2025.1.9(2025.1.13 신규 대출 시행, 은행권 평균 요율 하락표), 2025.10.22(상호금융업 감독규정 개정)
     및 「2026년 새해부터 달라지는 금융제도」(2025.12.30) — 상호금융권 2026.1.1 시행, 새마을금고 감독기준(행안부 고시 제2025-64호)
   - 전국은행연합회 소비자포털 「대출관련 중도상환수수료율」 비교공시(기준연도 2026, 가계) 및 계산방법:
     중도상환수수료 = 중도상환금액 × 중도상환수수료율 × 대출잔여일수 ÷ 대출기간
     (적용기간이 대출기간보다 짧으면 적용기간을 대출기간으로 봄)
   - 「인지세법」 [시행 2026. 1. 2.] [법률 제21065호] 제3조①2호(금융·보험기관 금전소비대차 증서: 1호 세액 준용),
     제6조8호(5천만원 이하 비과세): 5천만원 초과~1억원 이하 7만원 / 1억원 초과~10억원 이하 15만원 / 10억원 초과 35만원
     — 은행 표준약관(대출거래약정서 제3조)상 은행과 차주 50%씩 부담
   - 공정거래위원회 표준약관 제10045호 근저당권 설정 계약서 제8조:
     국민주택채권 매입비·근저당 말소등기 비용은 차주, 설정등기(등록면허세·지방교육세·등기신청수수료·법무사수수료)는 은행 부담
   - 「지방세법」 제28조①1호다목2) 저당권 설정 0.2%(최저 6,000원)·마목 그 밖의 등기(말소) 건당 6,000원, 제151조 지방교육세 20%
   - 「주택도시기금법」 제8조·시행령 제8조 별표: 저당권 설정금액(2천만원 이상)의 10/1,000(1%, 상한 10억원) 국민주택채권 매입
   - 금융위원회 대환대출 인프라 보도자료(2024.1.8·1.16·6.3, 2026.3.17): 신용대출 2023.5.31 / 아파트 주담대 2024.1.9 /
     전세대출 2024.1.31 / 개인사업자 신용대출 2026.3.18, 주담대 6개월·전세 3개월 경과, DSR 은행 40%·2금융 50%
   참고용 모의 계산 — 실제 수수료·금리·자격은 약정서와 금융회사 심사 결과에 따릅니다. */
(function (global) {
  "use strict";

  var STANDARD_DATE = "2026-12-29";

  // 2026년 공시(가계) 참고 요율 — 전국은행연합회 소비자포털 「대출관련 중도상환수수료율」 비교공시(기준연도 2026)
  // mortgage = 부동산·동산 담보(주택담보), guarantee = 보증서·기타 담보(전세자금 등), credit = 신용대출
  var BANK_RATES = {
    kb: { name: "KB국민은행", mortgage: { fixed: 0.75, variable: 0.55 }, guarantee: { fixed: 0.96, variable: 0.54 }, credit: { fixed: 0.18, variable: 0.11 } },
    shinhan: { name: "신한은행", mortgage: { fixed: 0.59, variable: 0.69 }, guarantee: { fixed: 0.85, variable: 0.43 }, credit: { fixed: 0.17, variable: 0.13 } },
    woori: { name: "우리은행", mortgage: { fixed: 0.71, variable: 0.95 }, guarantee: { fixed: 0.76, variable: 0.35 }, credit: { fixed: 0.03, variable: 0.03 } },
    hana: { name: "하나은행", mortgage: { fixed: 0.65, variable: 0.78 }, guarantee: { fixed: 0.59, variable: 0.59 }, credit: { fixed: 0.20, variable: 0.05 } },
    nh: { name: "NH농협은행", mortgage: { fixed: 0.63, variable: 0.93 }, guarantee: { fixed: 0.93, variable: 0.52 }, credit: { fixed: 0.01, variable: 0.01 } },
    kakao: { name: "카카오뱅크", mortgage: { fixed: 0.00, variable: 0.00 }, guarantee: { fixed: 0.00, variable: 0.00 }, credit: { fixed: 0.00, variable: 0.00 } },
    kbank: { name: "케이뱅크", mortgage: { fixed: 0.00, variable: 0.58 }, guarantee: { fixed: 0.00, variable: 0.00 }, credit: { fixed: 0.00, variable: 0.00 } },
    ibk: { name: "IBK기업은행", mortgage: { fixed: 0.74, variable: 0.61 }, guarantee: { fixed: 0.70, variable: 0.57 }, credit: { fixed: 0.02, variable: 0.02 } }
  };

  var LOAN_TYPES = ["mortgage", "jeonse", "credit", "other"];
  var REPAY_TYPES = ["annuity", "equalPrincipal", "bullet"];
  var LOAN_LABELS = { mortgage: "주택담보대출(부동산 담보)", jeonse: "전세자금대출(보증서 담보)", credit: "신용대출", other: "기타 대출" };
  var RATE_LABELS = { fixed: "고정금리", variable: "변동금리" };
  var REPAY_LABELS = { annuity: "원리금균등", equalPrincipal: "원금균등", bullet: "만기일시" };

  // ── 날짜 유틸(UTC epoch day) ──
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
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function parseDate(s) {
    if (s === null || s === undefined) return null;
    s = String(s).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = parseInt(s.slice(0, 4), 10), m = parseInt(s.slice(5, 7), 10), d = parseInt(s.slice(8, 10), 10);
    if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
    return epochDay(y, m, d);
  }
  function addMonthsDay(day, k) {
    var p = ymd(day);
    var total = p[0] * 12 + (p[1] - 1) + k;
    var y = Math.floor(total / 12), m = (total % 12) + 1;
    var d = Math.min(p[2], daysInMonth(y, m));
    return epochDay(y, m, d);
  }
  function addYearsDay(day, k) { return addMonthsDay(day, k * 12); }
  function monthsBetweenFloor(a, b) {
    if (b <= a) return 0;
    var pa = ymd(a), pb = ymd(b);
    var m = (pb[0] - pa[0]) * 12 + (pb[1] - pa[1]);
    if (pb[2] < pa[2]) m -= 1;
    return Math.max(0, m);
  }
  function monthsBetweenRound(a, b) {
    if (b <= a) return 0;
    var whole = monthsBetweenFloor(a, b);
    var anchor = addMonthsDay(a, whole);
    var extra = (b - anchor) / 30.4375;
    return Math.max(0, Math.round(whole + extra));
  }

  // ── 숫자 파싱 ──
  function parseMoneyVal(v) {
    if (typeof v === "number") return isFinite(v) ? v : 0;
    var s = String(v === null || v === undefined ? "" : v).replace(/[^0-9\-]/g, "");
    if (s === "" || s === "-") return 0;
    var x = parseInt(s, 10);
    return isNaN(x) ? 0 : x;
  }
  function parseNumVal(v, dflt) {
    if (typeof v === "number") return isFinite(v) ? v : dflt;
    var s = String(v === null || v === undefined ? "" : v).replace(/[^0-9.\-]/g, "");
    if (s === "" || s === "-" || s === ".") return dflt;
    var x = parseFloat(s);
    return isFinite(x) ? x : dflt;
  }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  // ── 인지세(인지세법 제3조①2호·제6조8호) ──
  function injiTax(amount) {
    if (amount <= 50000000) return 0;
    if (amount <= 100000000) return 70000;
    if (amount <= 1000000000) return 150000;
    return 350000;
  }
  function injiBand(amount) {
    if (amount <= 50000000) return "5천만원 이하 — 비과세";
    if (amount <= 100000000) return "5천만원 초과~1억원 이하 — 7만원";
    if (amount <= 1000000000) return "1억원 초과~10억원 이하 — 15만원";
    return "10억원 초과 — 35만원";
  }

  // ── 상환 스케줄 ──
  function buildSchedule(P, annualRatePct, n, repay) {
    var rows = [], bal = P, cumInt = 0;
    if (!(n > 0) || !(P > 0)) return rows;
    var r = annualRatePct / 100 / 12;
    var i, int, prin, pay;
    if (repay === "annuity") {
      var pmt = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
      for (i = 1; i <= n; i++) {
        int = bal * r;
        prin = pmt - int;
        if (i === n) prin = bal;
        pay = int + prin;
        bal = bal - prin;
        if (Math.abs(bal) < 0.005) bal = 0;
        cumInt += int;
        rows.push({ month: i, interest: int, principal: prin, payment: pay, balance: bal, cumInterest: cumInt });
      }
    } else if (repay === "equalPrincipal") {
      var p0 = P / n;
      for (i = 1; i <= n; i++) {
        int = bal * r;
        prin = (i === n) ? bal : p0;
        pay = int + prin;
        bal = bal - prin;
        if (Math.abs(bal) < 0.005) bal = 0;
        cumInt += int;
        rows.push({ month: i, interest: int, principal: prin, payment: pay, balance: bal, cumInterest: cumInt });
      }
    } else { // bullet: 만기일시
      for (i = 1; i <= n; i++) {
        int = bal * r;
        prin = (i === n) ? bal : 0;
        pay = int + prin;
        bal = (i === n) ? 0 : bal;
        cumInt += int;
        rows.push({ month: i, interest: int, principal: prin, payment: pay, balance: bal, cumInterest: cumInt });
      }
    }
    return rows;
  }

  // ── 정규화 ──
  function normalize(inp) {
    inp = inp || {};
    var loanType = LOAN_TYPES.indexOf(inp.loanType) >= 0 ? inp.loanType : "mortgage";
    var rateType = inp.rateType === "variable" ? "variable" : "fixed";
    var oldRepay = REPAY_TYPES.indexOf(inp.oldRepay) >= 0 ? inp.oldRepay : "annuity";
    var newRepay = REPAY_TYPES.indexOf(inp.newRepay) >= 0 ? inp.newRepay : "annuity";
    var feeYears = parseNumVal(inp.feeYears, 3);
    feeYears = clamp(Math.round(feeYears), 0, 3);
    return {
      loanType: loanType,
      rateType: rateType,
      balance: Math.max(0, Math.round(parseMoneyVal(inp.balance))),
      oldRate: Math.max(0, parseNumVal(inp.oldRate, 0)),
      oldGuarantee: Math.max(0, parseNumVal(inp.oldGuarantee, 0)),
      startDay: parseDate(inp.startDate),
      maturityDay: parseDate(inp.maturityDate),
      refiDay: parseDate(inp.refinanceDate),
      feeRate: Math.max(0, parseNumVal(inp.feeRate, 0)),
      feeYears: feeYears,
      oldRepay: oldRepay,
      newRate: Math.max(0, parseNumVal(inp.newRate, 0)),
      newGuarantee: Math.max(0, parseNumVal(inp.newGuarantee, 0)),
      newTermYears: Math.max(0.5, parseNumVal(inp.newTermYears, 30)),
      newRepay: newRepay,
      applyInji: inp.applyInji === false ? false : true,
      cancelFee: Math.max(0, Math.round(parseMoneyVal(inp.cancelFee))),
      bondCost: Math.max(0, Math.round(parseMoneyVal(inp.bondCost))),
      otherCost: Math.max(0, Math.round(parseMoneyVal(inp.otherCost))),
      collateralOk: inp.collateralOk === false ? false : true,
      ineligiblePolicy: inp.ineligiblePolicy === true,
      delinquent: inp.delinquent === true,
      bank: inp.bank || "direct",
      startDate: inp.startDate, maturityDate: inp.maturityDate, refinanceDate: inp.refinanceDate
    };
  }

  function bankFeeRate(bank, loanType, rateType) {
    var b = BANK_RATES[bank];
    if (!b) return null;
    var grp = loanType === "mortgage" ? "mortgage" : (loanType === "jeonse" || loanType === "other" ? "guarantee" : "credit");
    var v = b[grp] && b[grp][rateType];
    return (v === null || v === undefined) ? null : v;
  }

  // ── 본 계산 ──
  function compute(inp) {
    var n = normalize(inp);
    var errors = [];
    if (n.balance <= 0) errors.push("대출 잔액(대환 금액)을 입력하세요.");
    if (n.startDay === null) errors.push("최초 대출 실행일을 입력하세요.");
    if (n.maturityDay === null) errors.push("대출 만기일을 입력하세요.");
    if (n.refiDay === null) errors.push("대환(중도상환) 예정일을 입력하세요.");
    if (errors.length === 0) {
      if (n.refiDay < n.startDay) errors.push("대환 예정일이 최초 대출 실행일보다 앞섭니다.");
      if (n.maturityDay <= n.refiDay) errors.push("만기일이 대환 예정일보다 앞이거나 같습니다 — 이미 만기가 지난 대출은 이 계산기의 잔여기간 비교 대상이 아닙니다.");
      if (n.refiDay > epochDay(2100, 12, 31)) errors.push("대환 예정일이 너무 멉니다.");
    }
    if (errors.length > 0) return { valid: false, errors: errors };

    var oldEff = n.oldRate + n.oldGuarantee;
    var newEff = n.newRate + n.newGuarantee;

    var oldMonths = Math.max(1, monthsBetweenRound(n.refiDay, n.maturityDay));
    var newMonths = Math.max(1, Math.round(n.newTermYears * 12));
    var horizon = Math.min(oldMonths, newMonths);

    // 중도상환수수료: 부과기간(최대 3년, 대출기간보다 짧으면 대출기간) 기준 일할 계산
    var feeEndDay = addYearsDay(n.startDay, n.feeYears);
    if (feeEndDay > n.maturityDay) feeEndDay = n.maturityDay;
    var periodDays = Math.max(0, feeEndDay - n.startDay);
    var elapsedDays = Math.max(0, n.refiDay - n.startDay);
    var remainingDays = Math.max(0, feeEndDay - n.refiDay);
    var feeExempt = n.feeYears <= 0 || remainingDays <= 0 || periodDays <= 0;
    var fee = feeExempt ? 0 : Math.round(n.balance * (n.feeRate / 100) * remainingDays / periodDays);

    function feeAt(day) {
      if (n.feeYears <= 0 || periodDays <= 0) return 0;
      var rem = feeEndDay - day;
      if (rem <= 0 || day < n.startDay) return 0;
      return Math.round(n.balance * (n.feeRate / 100) * rem / periodDays);
    }

    var injiTotal = injiTax(n.balance);
    var injiBorrower = Math.round(injiTotal / 2);
    var inji = n.applyInji ? injiBorrower : 0;
    var totalCost = fee + inji + n.cancelFee + n.bondCost + n.otherCost;

    var oldSched = buildSchedule(n.balance, oldEff, oldMonths, n.oldRepay);
    var newSched = buildSchedule(n.balance, newEff, newMonths, n.newRepay);

    var oldInterestH = oldSched[horizon - 1].cumInterest;
    var newInterestH = newSched[horizon - 1].cumInterest;
    var interestSavedH = oldInterestH - newInterestH;
    var oldTotalInterest = oldSched[oldMonths - 1].cumInterest;
    var newTotalInterest = newSched[newMonths - 1].cumInterest;
    var netSavingH = interestSavedH - totalCost;

    // 누적 이자 절감(t개월) − 대환비용
    var cum = [], cumNet = [];
    var t;
    for (t = 1; t <= horizon; t++) {
      var c = oldSched[t - 1].cumInterest - newSched[t - 1].cumInterest;
      cum.push(c);
      cumNet.push(c - totalCost);
    }

    var breakEven = null, status;
    if (interestSavedH <= 0) {
      status = "none";
    } else if (totalCost <= 0) {
      status = "zero";
      breakEven = 0;
    } else {
      for (t = 1; t <= horizon; t++) {
        if (cum[t - 1] >= totalCost) { breakEven = t; break; }
      }
      status = breakEven !== null ? "ok" : "beyond";
    }

    // 시점별 중도상환수수료(대환 연기 시) — 이미 수수료 0원(면제)이면 지금·종료 시점만 표시
    var feeTimeline = [];
    var keyDays = [0, 3, 6, 12];
    var labels = ["지금 대환", "3개월 후", "6개월 후", "12개월 후"];
    for (var k = 0; k < keyDays.length; k++) {
      if (k > 0 && fee === 0) continue;
      var d = addMonthsDay(n.refiDay, keyDays[k]);
      if (d >= n.maturityDay) continue;
      if (k > 0 && d >= feeEndDay) continue;
      feeTimeline.push({
        label: labels[k],
        date: isoOf(d),
        elapsedDays: d - n.startDay,
        remainingDays: Math.max(0, feeEndDay - d),
        fee: feeAt(d)
      });
    }
    feeTimeline.push({
      label: "부과기간 종료(면제)",
      date: isoOf(feeEndDay),
      elapsedDays: feeEndDay - n.startDay,
      remainingDays: 0,
      fee: 0
    });

    // 대환대출 인프라 자격 예비 체크
    var elapsedMonths = monthsBetweenRound(n.startDay, n.refiDay);
    var elig = [];
    if (n.ineligiblePolicy) {
      elig.push({ label: "정책금융·중도금 집단대출·지자체 협약 대출 아님", status: "no", note: "대환대출 인프라 이용 불가 — 은행 자체 대환 상품만 비교하세요(디딤돌·버팀목·보금자리론 등)." });
    } else {
      elig.push({ label: "정책금융·중도금 집단대출·지자체 협약 대출 아님", status: "ok", note: "디딤돌·버팀목·보금자리론, 잔금·중도금 집단대출, 지자체 협약 대출은 인프라 이용 불가." });
    }
    if (n.delinquent) {
      elig.push({ label: "연체·법적 분쟁 상태 아님", status: "no", note: "연체·압류·거래정지·법적 분쟁 상태 대출은 갈아타기 불가." });
    } else {
      elig.push({ label: "연체·법적 분쟁 상태 아님", status: "ok", note: "연체·법적 분쟁 상태면 신규 대출 심사가 불가합니다." });
    }
    if (n.loanType === "credit") {
      var creditOk = elapsedMonths >= 6 || n.feeRate > 0;
      elig.push({
        label: "신용대출 갈아타기 대상(2023.5.31 개시) · 실행 6개월 경과",
        status: creditOk ? "ok" : "no",
        note: creditOk
          ? (elapsedMonths >= 6 ? "실행 후 " + elapsedMonths + "개월 경과 — 기간 요건 충족." : "6개월 미만이지만 중도상환수수료가 있는 신용대출은 6개월 전에도 갈아타기 가능.")
          : "실행 후 " + elapsedMonths + "개월 — 6개월 경과 후 이용 가능(중도상환수수료가 있는 신용대출은 예외)."
      });
      elig.push({ label: "대출 10억원 이하", status: n.balance <= 1000000000 ? "ok" : "no", note: "신용대출 갈아타기는 10억원 이하 개인 신용대출이 대상(한도는 기존 잔액 이내, 증액 불가)." });
    } else if (n.loanType === "mortgage") {
      elig.push({ label: "아파트·시세 조회 주거용 오피스텔·빌라 담보(2024.9.30 확대)", status: n.collateralOk ? "ok" : "warn", note: n.collateralOk ? "시세 조회가 가능한 아파트는 2024.1.9, 주거용 오피스텔·빌라는 2024.9.30부터." : "담보 유형이 인프라 대상이 아니면 은행 자체 대환 비교만 가능합니다." });
      elig.push({ label: "기존 대출 실행 6개월 경과", status: elapsedMonths >= 6 ? "ok" : "no", note: "실행 후 " + elapsedMonths + "개월 경과 — 6개월 경과 후부터 갈아타기 가능." });
      elig.push({ label: "대출 10억원 이하", status: n.balance <= 1000000000 ? "ok" : "no", note: "아파트 주담대 갈아타기는 10억원 이하·시세 조회 가능 담보 대상(신규 한도는 기존 잔액 이내, 만기는 기존 만기까지)." });
    } else if (n.loanType === "jeonse") {
      elig.push({ label: "보증부 전세자금대출(HF·HUG·SGI)(2024.1.31 개시)", status: "ok", note: "기존 보증기관과 같은 보증기관의 보증부 대출로만 갈아탈 수 있습니다." });
      elig.push({ label: "기존 대출 실행 3개월 경과 · 임대차 종료 6개월 전까지", status: elapsedMonths >= 3 ? "ok" : "no", note: elapsedMonths >= 3 ? "실행 후 " + elapsedMonths + "개월 경과 — 임대차 만료일·갱신 여부(만기 2개월 전~15일 전 신청)를 공고·약정서로 확인하세요." : "실행 후 " + elapsedMonths + "개월 — 3개월 경과 후부터 가능." });
    } else {
      elig.push({ label: "기타 대출 — 대환대출 인프라 대상 아님", status: "info", note: "인프라 대상은 신용대출·아파트 주담대·보증부 전세대출·개인사업자 신용대출(2026.3.18~)입니다. 은행 자체 대환 비교로 진행하세요." });
    }
    elig.push({ label: "차주 단위 DSR 한도(은행 40% · 2금융 50%) 이내", status: "info", note: "DSR 규제비율을 초과하면 대환을 위한 신규 대출이 불가합니다 — 스트레스 DSR 계산기로 한도를 먼저 확인하세요." });

    var infraStatus = "ok";
    for (var e = 0; e < elig.length; e++) {
      if (elig[e].status === "no") { infraStatus = "no"; break; }
      if (elig[e].status === "warn" && infraStatus !== "no") infraStatus = "warn";
    }
    if (n.loanType === "other") infraStatus = "info";

    return {
      valid: true,
      errors: [],
      inputs: n,
      oldEff: oldEff,
      newEff: newEff,
      rateGap: oldEff - newEff,
      elapsedDays: elapsedDays,
      elapsedMonths: elapsedMonths,
      periodDays: periodDays,
      remainingDays: remainingDays,
      feeEndDate: isoOf(feeEndDay),
      feeExempt: feeExempt,
      fee: fee,
      feeRate: n.feeRate,
      feeYears: n.feeYears,
      inji: { total: injiTotal, borrower: injiBorrower, applied: inji, band: injiBand(n.balance), appliedFlag: n.applyInji },
      cancelFee: n.cancelFee,
      bondCost: n.bondCost,
      otherCost: n.otherCost,
      totalCost: totalCost,
      oldMonths: oldMonths,
      newMonths: newMonths,
      horizon: horizon,
      old: {
        effRate: oldEff, months: oldMonths, repay: n.oldRepay,
        firstPayment: oldSched[0].payment, lastPayment: oldSched[oldMonths - 1].payment,
        interestH: oldInterestH, totalInterest: oldTotalInterest,
        totalPayment: n.balance + oldTotalInterest
      },
      new: {
        effRate: newEff, months: newMonths, repay: n.newRepay,
        firstPayment: newSched[0].payment, lastPayment: newSched[newMonths - 1].payment,
        interestH: newInterestH, totalInterest: newTotalInterest,
        totalPayment: n.balance + newTotalInterest
      },
      interestSavedH: interestSavedH,
      netSavingH: netSavingH,
      monthlySavingFirst: oldSched[0].payment - newSched[0].payment,
      breakEven: breakEven,
      status: status,
      cum: cum,
      cumNet: cumNet,
      feeTimeline: feeTimeline,
      eligibility: elig,
      infraStatus: infraStatus,
      warnings: buildWarnings(n, oldEff, newEff, status, feeExempt, horizon, oldMonths, newMonths)
    };
  }

  function buildWarnings(n, oldEff, newEff, status, feeExempt, horizon, oldMonths, newMonths) {
    var w = [];
    if (newEff > oldEff + 1e-9) w.push("신규 실질금리(" + newEff.toFixed(2) + "%)가 기존(" + oldEff.toFixed(2) + "%)보다 높습니다 — 금리를 올리는 대환은 비용만 늘어납니다.");
    if (feeExempt) w.push("중도상환수수료 부과기간이 지났거나 면제 상품입니다 — 이번 대환에는 중도상환수수료가 0원입니다.");
    if (!feeExempt && n.feeRate === 0) w.push("중도상환수수료율이 0%로 입력되어 수수료 0원입니다(카카오뱅크 등 0% 공시 상품 확인).");
    if (status === "none") w.push("같은 " + monthsLabel(horizon) + " 비교기간 동안 이자 절감이 없어 손익분기가 없습니다.");
    if (status === "beyond") w.push("비교기간(" + monthsLabel(horizon) + ") 내에 대환비용을 회수하지 못합니다 — 신규 기간·금리·부대비용을 다시 확인하세요.");
    if (n.loanType === "jeonse") w.push("전세대출은 기존 보증기관(HF·HUG·SGI)과 같은 보증기관으로만 갈아탈 수 있고, 한도는 기존 잔액 이내(보증금 증액 시 예외)입니다.");
    if (n.feeYears > 0 && !feeExempt) w.push("대환하면 신규 대출의 중도상환수수료 부과기간(" + n.feeYears + "년)이 새로 시작됩니다 — 다시 갈아탈 계획이면 이 점을 함께 보세요.");
    if (newMonths !== oldMonths) w.push("기존 잔여기간(" + monthsLabel(oldMonths) + ")과 신규 기간(" + monthsLabel(newMonths) + ")이 다릅니다 — 이자 비교는 짧은 쪽 " + monthsLabel(horizon) + " 동일 기간 기준입니다.");
    return w;
  }

  // ── 포맷 ──
  function fmt(n) { return Math.round(n || 0).toLocaleString("ko-KR"); }
  function won(n) { return fmt(n) + "원"; }
  function pct(x, d) { return (Math.round((x || 0) * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d) + "%"; }
  function wonShort(n) {
    n = Math.round(n || 0);
    var sign = n < 0 ? "-" : "";
    var a = Math.abs(n);
    if (a >= 100000000) {
      var eok = Math.floor(a / 100000000);
      var man = Math.round((a % 100000000) / 10000);
      if (man === 10000) { eok += 1; man = 0; }
      return sign + eok + "억" + (man > 0 ? " " + man.toLocaleString("ko-KR") + "만" : "") + "원";
    }
    if (a >= 10000) return sign + Math.round(a / 10000).toLocaleString("ko-KR") + "만원";
    return sign + a.toLocaleString("ko-KR") + "원";
  }
  function monthsLabel(m) {
    if (m === null || m === undefined) return "—";
    var y = Math.floor(m / 12), mm = m % 12;
    if (y <= 0) return mm + "개월";
    return y + "년" + (mm > 0 ? " " + mm + "개월" : "");
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  // ── 프리셋(기준일 2026-12-29) ──
  var PRESETS = {
    p1: {
      name: "주담대 고정→변동 · 2년차 · KB 0.75%",
      loanType: "mortgage", rateType: "fixed", bank: "kb",
      balance: "300000000", oldRate: "4.5", oldGuarantee: "0",
      startDate: "2024-12-29", maturityDate: "2054-12-29", refinanceDate: "2026-12-29",
      feeRate: "0.75", feeYears: "3", oldRepay: "annuity",
      newRate: "3.7", newGuarantee: "0", newTermYears: "28", newRepay: "annuity",
      applyInji: true, cancelFee: "150000", bondCost: "360000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p2: {
      name: "주담대 1년차 · 신한 변동 0.69%",
      loanType: "mortgage", rateType: "variable", bank: "shinhan",
      balance: "400000000", oldRate: "4.8", oldGuarantee: "0",
      startDate: "2025-12-29", maturityDate: "2055-12-29", refinanceDate: "2026-12-29",
      feeRate: "0.69", feeYears: "3", oldRepay: "annuity",
      newRate: "3.9", newGuarantee: "0", newTermYears: "29", newRepay: "annuity",
      applyInji: true, cancelFee: "150000", bondCost: "480000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p3: {
      name: "주담대 2.5년차 · 우리 변동 0.95%",
      loanType: "mortgage", rateType: "variable", bank: "woori",
      balance: "250000000", oldRate: "4.4", oldGuarantee: "0",
      startDate: "2024-06-29", maturityDate: "2054-06-29", refinanceDate: "2026-12-29",
      feeRate: "0.95", feeYears: "3", oldRepay: "equalPrincipal",
      newRate: "3.6", newGuarantee: "0", newTermYears: "27.5", newRepay: "equalPrincipal",
      applyInji: true, cancelFee: "140000", bondCost: "300000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p4: {
      name: "주담대 3년 경과 — 수수료 0원 · 하나 0.65%",
      loanType: "mortgage", rateType: "fixed", bank: "hana",
      balance: "200000000", oldRate: "4.6", oldGuarantee: "0",
      startDate: "2023-06-29", maturityDate: "2053-06-29", refinanceDate: "2026-12-29",
      feeRate: "0.65", feeYears: "3", oldRepay: "annuity",
      newRate: "3.7", newGuarantee: "0", newTermYears: "26.5", newRepay: "annuity",
      applyInji: true, cancelFee: "120000", bondCost: "240000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p5: {
      name: "신용대출 1년차 · KB 변동 0.11%",
      loanType: "credit", rateType: "variable", bank: "kb",
      balance: "50000000", oldRate: "7.5", oldGuarantee: "0",
      startDate: "2025-12-29", maturityDate: "2027-12-29", refinanceDate: "2026-12-29",
      feeRate: "0.11", feeYears: "3", oldRepay: "annuity",
      newRate: "5.2", newGuarantee: "0", newTermYears: "1", newRepay: "annuity",
      applyInji: true, cancelFee: "0", bondCost: "0", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p6: {
      name: "전세대출 만기일시 · 신한 변동 0.43% + 보증료 0.05%",
      loanType: "jeonse", rateType: "variable", bank: "shinhan",
      balance: "200000000", oldRate: "3.9", oldGuarantee: "0.05",
      startDate: "2026-01-29", maturityDate: "2028-01-29", refinanceDate: "2026-12-29",
      feeRate: "0.43", feeYears: "3", oldRepay: "bullet",
      newRate: "3.2", newGuarantee: "0.05", newTermYears: "2", newRepay: "bullet",
      applyInji: true, cancelFee: "0", bondCost: "0", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p7: {
      name: "5억 주담대 고정→고정 · NH 0.63% (윤년 1,096일)",
      loanType: "mortgage", rateType: "fixed", bank: "nh",
      balance: "500000000", oldRate: "5.0", oldGuarantee: "0",
      startDate: "2025-06-29", maturityDate: "2055-06-29", refinanceDate: "2026-12-29",
      feeRate: "0.63", feeYears: "3", oldRepay: "annuity",
      newRate: "3.8", newGuarantee: "0", newTermYears: "28.5", newRepay: "annuity",
      applyInji: true, cancelFee: "160000", bondCost: "600000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    },
    p8: {
      name: "금리 0.15%p 소폭 인하 — 손익분기 4년+ · 신한 고정 0.59%",
      loanType: "mortgage", rateType: "fixed", bank: "shinhan",
      balance: "200000000", oldRate: "4.15", oldGuarantee: "0",
      startDate: "2025-12-29", maturityDate: "2055-12-29", refinanceDate: "2026-12-29",
      feeRate: "0.59", feeYears: "3", oldRepay: "annuity",
      newRate: "4.0", newGuarantee: "0", newTermYears: "29", newRepay: "annuity",
      applyInji: true, cancelFee: "120000", bondCost: "240000", otherCost: "0",
      collateralOk: true, ineligiblePolicy: false, delinquent: false
    }
  };

  // ── DOM ──
  function $(id) { return document.getElementById(id); }
  function readVal(id) { var el = $(id); return el ? el.value : ""; }
  function readChk(id) { var el = $(id); return !!(el && el.checked); }

  var INPUT_IDS = ["loanType", "rateType", "balance", "oldRate", "oldGuarantee", "startDate", "maturityDate",
    "refinanceDate", "bankSelect", "feeRate", "feeYears", "oldRepay", "newRate", "newGuarantee",
    "newTermYears", "newRepay", "applyInji", "cancelFee", "bondCost", "otherCost", "collateralOk",
    "ineligiblePolicy", "delinquent"];

  function currentInput() {
    return {
      loanType: readVal("loanType"),
      rateType: readVal("rateType"),
      balance: readVal("balance"),
      oldRate: readVal("oldRate"),
      oldGuarantee: readVal("oldGuarantee"),
      startDate: readVal("startDate"),
      maturityDate: readVal("maturityDate"),
      refinanceDate: readVal("refinanceDate"),
      bank: readVal("bankSelect") || "direct",
      feeRate: readVal("feeRate"),
      feeYears: readVal("feeYears"),
      oldRepay: readVal("oldRepay"),
      newRate: readVal("newRate"),
      newGuarantee: readVal("newGuarantee"),
      newTermYears: readVal("newTermYears"),
      newRepay: readVal("newRepay"),
      applyInji: readChk("applyInji"),
      cancelFee: readVal("cancelFee"),
      bondCost: readVal("bondCost"),
      otherCost: readVal("otherCost"),
      collateralOk: readChk("collateralOk"),
      ineligiblePolicy: readChk("ineligiblePolicy"),
      delinquent: readChk("delinquent")
    };
  }

  function setVal(id, v) {
    var el = $(id);
    if (!el) return;
    if (el.type === "checkbox") el.checked = !!v;
    else el.value = v;
  }

  function applyPreset(key) {
    var p = PRESETS[key] || PRESETS.p1;
    setVal("loanType", p.loanType);
    setVal("rateType", p.rateType);
    setVal("bankSelect", p.bank);
    setVal("balance", p.balance);
    setVal("oldRate", p.oldRate);
    setVal("oldGuarantee", p.oldGuarantee);
    setVal("startDate", p.startDate);
    setVal("maturityDate", p.maturityDate);
    setVal("refinanceDate", p.refinanceDate);
    setVal("feeRate", p.feeRate);
    setVal("feeYears", p.feeYears);
    setVal("oldRepay", p.oldRepay);
    setVal("newRate", p.newRate);
    setVal("newGuarantee", p.newGuarantee);
    setVal("newTermYears", p.newTermYears);
    setVal("newRepay", p.newRepay);
    setVal("applyInji", p.applyInji);
    setVal("cancelFee", p.cancelFee);
    setVal("bondCost", p.bondCost);
    setVal("otherCost", p.otherCost);
    setVal("collateralOk", p.collateralOk);
    setVal("ineligiblePolicy", p.ineligiblePolicy);
    setVal("delinquent", p.delinquent);
    render();
  }

  function syncBankRate() {
    var bank = readVal("bankSelect");
    if (!bank || bank === "direct") return;
    var r = bankFeeRate(bank, readVal("loanType"), readVal("rateType"));
    if (r === null) {
      var msg = $("bankHint");
      if (msg) msg.textContent = "이 은행·상품 구분은 2026년 공시값이 없습니다 — 약정서 요율을 직접 입력하세요.";
      return;
    }
    setVal("feeRate", String(r));
    var el = $("bankHint");
    if (el) el.textContent = BANK_RATES[bank].name + " 2026년 공시(가계) " + LOAN_LABELS[readVal("loanType")].replace(/\(.*\)/, "") + "·" + RATE_LABELS[readVal("rateType")] + " " + r.toFixed(2) + "% 적용 — 실제로는 약정서 요율이 우선합니다.";
    render();
  }

  // ── 렌더 ──
  function render() {
    var c = compute(currentInput());
    var hero = $("resHero");
    if (!c.valid) {
      $("resBig").textContent = "입력 확인";
      $("resSub").textContent = c.errors.join(" ");
      $("resCap").textContent = "계산 대기";
      ["miniFee", "miniCost", "miniSaved", "miniNet"].forEach(function (id) { if ($(id)) $(id).textContent = "—"; });
      $("resMsg").innerHTML = "<strong>입력 오류</strong><ul><li>" + c.errors.map(esc).join("</li><li>") + "</li></ul>";
      $("badgeRow").innerHTML = "";
      $("breakEvenChart").innerHTML = "";
      $("costBars").innerHTML = "";
      $("compareTable").innerHTML = "";
      $("feeTimeline").innerHTML = "";
      $("eligBox").innerHTML = "";
      $("formulaNote").textContent = "";
      return;
    }

    var st = c.status;
    var beText;
    if (st === "zero") beText = "비용 0원 — 즉시 이득";
    else if (st === "ok") beText = "손익분기 " + c.breakEven + "개월 (" + monthsLabel(c.breakEven) + ")";
    else if (st === "none") beText = "이자 절감 없음 — 손익분기 없음";
    else beText = c.horizon + "개월 내 회수 불가";

    $("resCap").textContent = "대환 손익분기 — 같은 " + monthsLabel(c.horizon) + " 비교 · 대환비용 " + wonShort(c.totalCost);
    if (st === "ok" || st === "zero") {
      $("resBig").textContent = "손익분기 " + (st === "zero" ? "0개월" : c.breakEven + "개월");
      $("resSub").innerHTML = "대환비용 <strong>" + won(c.totalCost) + "</strong> → "
        + monthsLabel(c.breakEven) + " 지나면 회수 · 같은 기간 순절감 <strong>" + (c.netSavingH >= 0 ? "+" : "") + won(c.netSavingH) + "</strong><br>"
        + "기존 실질금리 " + pct(c.oldEff, 2) + " → 신규 " + pct(c.newEff, 2) + " (" + (c.rateGap >= 0 ? "−" : "+") + Math.abs(c.rateGap).toFixed(2) + "%p) · 월 상환액 " + (c.monthlySavingFirst >= 0 ? "감소 " : "증가 ") + won(Math.abs(c.monthlySavingFirst));
    } else if (st === "none") {
      $("resBig").textContent = "손익분기 없음";
      $("resSub").innerHTML = "기존 실질금리 " + pct(c.oldEff, 2) + " → 신규 " + pct(c.newEff, 2) + " — 같은 " + c.horizon + "개월 동안 이자 절감이 없습니다. 금리 조건을 다시 확인하세요.";
    } else {
      $("resBig").textContent = c.horizon + "개월 내 회수 불가";
      $("resSub").innerHTML = "비교기간 이자 절감 <strong>" + won(c.interestSavedH) + "</strong> < 대환비용 <strong>" + won(c.totalCost) + "</strong> — 순절감 " + won(c.netSavingH) + ". 신규 금리·기간·부대비용을 다시 확인하세요.";
    }

    $("miniFee").textContent = wonShort(c.fee) + (c.feeExempt ? " (면제)" : "");
    $("miniCost").textContent = wonShort(c.totalCost);
    $("miniSaved").textContent = wonShort(c.interestSavedH);
    $("miniNet").textContent = (c.netSavingH >= 0 ? "+" : "") + wonShort(c.netSavingH);

    // 배지
    var badges = [];
    badges.push('<span class="pill ' + (st === "ok" || st === "zero" ? "ok" : (st === "none" ? "bad" : "warn")) + '">' + esc(beText) + "</span>");
    badges.push('<span class="pill ' + (c.rateGap > 0 ? "ok" : "warn") + '">금리차 ' + (c.rateGap >= 0 ? "−" : "+") + Math.abs(c.rateGap).toFixed(2) + "%p</span>");
    badges.push('<span class="pill ' + (c.feeExempt ? "ok" : "warn") + '">중도상환수수료 ' + (c.feeExempt ? "0원(면제)" : wonShort(c.fee)) + "</span>");
    badges.push('<span class="pill ' + (c.remainingDays > 0 ? "" : "ok") + '">' + (c.feeExempt ? "부과기간 종료" : "잔여부과일 " + c.remainingDays + "일") + "</span>");
    var infraTxt = { ok: "대환 인프라 예비 충족", warn: "인프라 조건 확인", no: "인프라 이용 불가 항목", info: "인프라 대상 외" }[c.infraStatus];
    badges.push('<span class="pill ' + (c.infraStatus === "ok" ? "ok" : (c.infraStatus === "no" ? "bad" : "warn")) + '">' + infraTxt + "</span>");
    $("badgeRow").innerHTML = badges.join("");

    // 메시지
    var msgs = c.warnings.slice();
    if (c.inji.appliedFlag && c.inji.borrower > 0) msgs.push("인지세: " + c.inji.band + " 세액 " + won(c.inji.total) + " 중 차주 50% = " + won(c.inji.borrower) + "을 부대비용에 반영했습니다.");
    if (c.feeExempt) msgs.push("중도상환수수료 계산: " + c.feeYears + "년 부과기간 기준 종료일 " + c.feeEndDate + " — 대환 예정일이 이미 지났거나 면제 조건입니다.");
    else msgs.push("중도상환수수료 = " + won(c.inputs.balance) + " × " + pct(c.feeRate, 2) + " × " + c.remainingDays + "일 ÷ " + c.periodDays + "일 = " + won(c.fee) + " (은행연합회 공시 산식).");
    $("resMsg").innerHTML = "<strong>계산 메모</strong><ul>" + msgs.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>";

    // 차트
    $("breakEvenChart").innerHTML = breakEvenSvg(c);

    // 비용 구성 막대
    var items = [
      { k: "중도상환수수료", v: c.fee, color: "#dc2626" },
      { k: "인지세 (차주 50%)", v: c.inji.applied, color: "#f59e0b" },
      { k: "근저당 말소등기 비", v: c.cancelFee, color: "#0ea5e9" },
      { k: "국민주택채권 할인", v: c.bondCost, color: "#8b5cf6" },
      { k: "기타 부대비용", v: c.otherCost, color: "#64748b" }
    ];
    var maxV = Math.max.apply(null, items.map(function (it) { return it.v; }).concat([1]));
    var cb = items.map(function (it) {
      var w = Math.round(it.v / maxV * 100);
      return '<div class="score-row"><div class="sr-label">' + esc(it.k) + "<span>" + pct(c.totalCost > 0 ? it.v / c.totalCost * 100 : 0, 1) + " 비중</span></div>"
        + '<div class="sr-track"><div class="sr-bar" style="width:' + (it.v > 0 ? Math.max(w, 2) : 0) + '%;background:' + it.color + '"></div></div>'
        + '<div class="sr-val">' + won(it.v) + "</div></div>";
    }).join("") + '<div class="score-row"><div class="sr-label"><strong>대환비용 합계</strong></div><div class="sr-track"><div class="sr-bar" style="width:100%;background:#1e3a8a"></div></div><div class="sr-val"><strong>' + won(c.totalCost) + "</strong></div></div>";
    $("costBars").innerHTML = cb;

    // 비교 표
    var rows = [
      ["적용 금리(보증료 포함 실질)", pct(c.oldEff, 2) + (c.inputs.oldGuarantee > 0 ? " (보증료 " + pct(c.inputs.oldGuarantee, 2) + ")" : ""), pct(c.newEff, 2) + (c.inputs.newGuarantee > 0 ? " (보증료 " + pct(c.inputs.newGuarantee, 2) + ")" : ""), (c.rateGap >= 0 ? "−" : "+") + Math.abs(c.rateGap).toFixed(2) + "%p"],
      ["상환 방식", REPAY_LABELS[c.inputs.oldRepay], REPAY_LABELS[c.inputs.newRepay], c.inputs.oldRepay === c.inputs.newRepay ? "동일" : "변경"],
      ["기간", "잔여 " + monthsLabel(c.oldMonths), "신규 " + monthsLabel(c.newMonths), "비교 " + monthsLabel(c.horizon)],
      ["월 상환액 (첫 달)", won(c.old.firstPayment), won(c.new.firstPayment), (c.monthlySavingFirst >= 0 ? "−" : "+") + won(Math.abs(c.monthlySavingFirst))],
      ["월 상환액 (마지막 달)", won(c.old.lastPayment), won(c.new.lastPayment), (c.old.lastPayment - c.new.lastPayment >= 0 ? "−" : "+") + won(Math.abs(c.old.lastPayment - c.new.lastPayment))],
      ["같은 " + monthsLabel(c.horizon) + " 이자", won(c.old.interestH), won(c.new.interestH), (c.interestSavedH >= 0 ? "−" : "+") + won(Math.abs(c.interestSavedH))],
      ["전체 기간 총이자 (각 만기까지)", won(c.old.totalInterest), won(c.new.totalInterest), (c.old.totalInterest - c.new.totalInterest >= 0 ? "−" : "+") + won(Math.abs(c.old.totalInterest - c.new.totalInterest))],
      ["전체 기간 총상환액 (원금+이자)", won(c.old.totalPayment), won(c.new.totalPayment), (c.old.totalPayment - c.new.totalPayment >= 0 ? "−" : "+") + won(Math.abs(c.old.totalPayment - c.new.totalPayment))]
    ];
    var tHtml = '<div class="table-scroll"><table class="rate-table detail"><thead><tr><th>항목</th><th class="num">기존 대출 유지</th><th class="num">대환(신규 대출)</th><th class="num">차이 (유지−대환)</th></tr></thead><tbody>'
      + rows.map(function (r) { return "<tr><td>" + esc(r[0]) + '</td><td class="num">' + esc(r[1]) + '</td><td class="num">' + esc(r[2]) + '</td><td class="num">' + esc(r[3]) + "</td></tr>"; }).join("")
      + '<tr class="total-row"><td>대환비용 합계 (1회)</td><td class="num">0원</td><td class="num">' + won(c.totalCost) + '</td><td class="num">+' + won(c.totalCost) + "</td></tr>"
      + '<tr class="total-row"><td>같은 기간 순절감액 (이자 절감 − 대환비용)</td><td class="num">—</td><td class="num">' + (c.netSavingH >= 0 ? "+" : "") + won(c.netSavingH) + '</td><td class="num">' + (c.netSavingH >= 0 ? "+" : "") + won(c.netSavingH) + "</td></tr>"
      + "</tbody></table></div>";
    $("compareTable").innerHTML = tHtml;

    // 부대비용·수수료 명세
    var fees = [
      ["중도상환수수료", c.feeExempt ? "0원 (부과기간 경과·면제)" : won(c.fee), c.feeExempt ? "부과기간 종료일 " + c.feeEndDate : won(c.inputs.balance) + " × " + pct(c.feeRate, 2) + " × " + c.remainingDays + "/" + c.periodDays + "일"],
      ["인지세 (차주 부담 50%)", c.inji.appliedFlag ? won(c.inji.applied) : "0원 (반영 안 함)", c.inji.appliedFlag ? c.inji.band + " → 세액 " + won(c.inji.total) + "의 50%" : "직접 확인"],
      ["근저당 말소등기 비", won(c.cancelFee), "표준약관상 말소등기는 차주 부담(등록면허세 6,000원+지방교육세 1,200원+법무사 보수 등)"],
      ["국민주택채권 매입·할인 부담", won(c.bondCost), "설정금액(2천만원 이상)의 1% 매입 후 즉시 할인 — 실제 할인율은 매입일 고객부담금 조회"],
      ["기타 부대비용", won(c.otherCost), "감정평가·보증료 정산·이전 비용 등 직접 입력"],
      ["대환비용 합계", won(c.totalCost), c.totalCost > 0 && c.interestSavedH > 0 ? "이자 절감 " + won(c.interestSavedH) + "로 회수 " + (c.breakEven !== null ? c.breakEven + "개월" : "불가") : "—"]
    ];
    $("costTable").innerHTML = '<div class="table-scroll"><table class="rate-table detail"><thead><tr><th>항목</th><th class="num">금액</th><th>산출 근거</th></tr></thead><tbody>'
      + fees.map(function (r, i) { return "<tr" + (i === fees.length - 1 ? ' class="total-row"' : "") + "><td>" + esc(r[0]) + '</td><td class="num">' + esc(r[1]) + "</td><td class=\"note\">" + esc(r[2]) + "</td></tr>"; }).join("")
      + "</tbody></table></div>";

    // 시점별 수수료 타임라인
    var fth = '<div class="table-scroll"><table class="rate-table detail"><thead><tr><th>시점</th><th>날짜</th><th class="num">경과일</th><th class="num">잔여 부과일</th><th class="num">예상 중도상환수수료</th></tr></thead><tbody>'
      + c.feeTimeline.map(function (r, i) {
        return "<tr" + (i === 0 ? ' class="total-row"' : "") + "><td>" + esc(r.label) + "</td><td>" + esc(r.date) + '</td><td class="num">' + r.elapsedDays.toLocaleString("ko-KR") + '</td><td class="num">' + r.remainingDays.toLocaleString("ko-KR") + '</td><td class="num">' + (r.fee === 0 ? "0원" : won(r.fee)) + "</td></tr>";
      }).join("")
      + "</tbody></table></div>";
    $("feeTimeline").innerHTML = fth;

    // 인프라 자격 예비 체크
    var mark = { ok: "✔", no: "✖", warn: "△", info: "ℹ" };
    var cls = { ok: "ok", no: "bad", warn: "unk", info: "" };
    $("eligBox").innerHTML = '<ul class="chk-list">' + c.eligibility.map(function (it) {
      return '<li class="' + cls[it.status] + '"><span class="mk">' + mark[it.status] + "</span> <strong>" + esc(it.label) + "</strong> — " + esc(it.note) + "</li>";
    }).join("") + "</ul>";

    $("formulaNote").textContent = "계산식: 중도상환수수료 = 중도상환금액 × 수수료율 × 대출잔여일수 ÷ 대출기간(부과기간이 더 짧으면 부과기간). 대환비용 = 수수료 + 인지세 차주분 + 말소등기 + 국민주택채권 + 기타. 손익분기 = 누적 이자 절감이 대환비용 이상이 되는 첫 달. 참고용 모의 계산이며 약정서·금융회사 안내가 우선합니다.";
  }

  // ── 손익분기 SVG 차트 ──
  function breakEvenSvg(c) {
    var W = 660, Hh = 320, ml = 78, mr = 22, mt = 20, mb = 44;
    var pw = W - ml - mr, ph = Hh - mt - mb;
    var Hn = c.horizon;
    var vals = c.cumNet;
    var yLo = Math.min(-c.totalCost, 0), yHi = Math.max(0, Math.max.apply(null, vals.concat([0])));
    if (yHi - yLo < 1) yHi = yLo + 1;
    var pad = (yHi - yLo) * 0.08;
    yLo -= pad; yHi += pad;
    function xOf(m) { return ml + (Hn === 0 ? 0 : (m / Hn) * pw); }
    function yOf(v) { return mt + (1 - (v - yLo) / (yHi - yLo)) * ph; }

    var pts = [];
    pts.push(xOf(0).toFixed(1) + "," + yOf(-c.totalCost).toFixed(1));
    for (var i = 0; i < Hn; i++) pts.push(xOf(i + 1).toFixed(1) + "," + yOf(vals[i]).toFixed(1));
    var line = pts.join(" ");

    // 0선 기준 영역: 곡선 아래 ~ 0선까지 (light fill)
    var area = "M " + xOf(0).toFixed(1) + " " + yOf(0).toFixed(1) + " L " + pts.join(" L ") + " L " + xOf(Hn).toFixed(1) + " " + yOf(0).toFixed(1) + " Z";

    var y0 = yOf(0);
    var grid = "";
    for (var g = 0; g <= 4; g++) {
      var gv = yLo + (yHi - yLo) * g / 4;
      var gy = yOf(gv);
      grid += '<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="#e5e7eb" stroke-width="1"/>';
      grid += '<text x="' + (ml - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#6b7280">' + wonShort(gv) + "</text>";
    }
    var xt = "";
    var tickCount = 6;
    for (var k = 0; k <= tickCount; k++) {
      var m = Math.round(Hn * k / tickCount);
      var xx = xOf(m);
      xt += '<line x1="' + xx.toFixed(1) + '" y1="' + (Hh - mb) + '" x2="' + xx.toFixed(1) + '" y2="' + (Hh - mb + 5) + '" stroke="#9ca3af"/>';
      xt += '<text x="' + xx.toFixed(1) + '" y="' + (Hh - mb + 19) + '" text-anchor="middle" font-size="11" fill="#6b7280">' + (m === 0 ? "0" : monthsLabel(m)) + "</text>";
    }
    // 비용선(시작점)
    var costY = yOf(-c.totalCost);
    var costLine = '<line x1="' + ml + '" y1="' + costY.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + costY.toFixed(1) + '" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="5 4"/>'
      + '<text x="' + (W - mr - 2) + '" y="' + (costY - 5).toFixed(1) + '" text-anchor="end" font-size="11" fill="#b45309">대환비용 −' + wonShort(c.totalCost) + "</text>";

    var beMark = "";
    if (c.breakEven !== null && c.breakEven >= 0) {
      var bx = xOf(c.breakEven), by = yOf(0);
      beMark = '<line x1="' + bx.toFixed(1) + '" y1="' + by.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + (Hh - mb) + '" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4 3"/>'
        + '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="5" fill="#2563eb"/>'
        + '<text x="' + Math.min(bx + 10, W - mr - 130).toFixed(1) + '" y="' + (by + 20 > Hh - mb - 4 ? by - 10 : by + 20).toFixed(1) + '" font-size="12" font-weight="700" fill="#1d4ed8" style="paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round">손익분기 ' + c.breakEven + "개월</text>";
    }

    var lastY = yOf(vals[Hn - 1]);
    var endLabel = '<text x="' + (W - mr) + '" y="' + (lastY < mt + 14 ? lastY + 16 : lastY - 6).toFixed(1) + '" text-anchor="end" font-size="11.5" font-weight="700" fill="' + (vals[Hn - 1] >= 0 ? "#047857" : "#b91c1c") + '">' + (vals[Hn - 1] >= 0 ? "+" : "") + wonShort(vals[Hn - 1]) + "</text>";

    return '<svg viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="누적 순절감액 손익분기 차트" style="width:100%;height:auto;display:block">'
      + grid
      + '<line x1="' + ml + '" y1="' + y0.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + y0.toFixed(1) + '" stroke="#374151" stroke-width="1.4"/>'
      + costLine
      + '<path d="' + area + '" fill="rgba(37,99,235,0.10)"/>'
      + '<polyline points="' + line + '" fill="none" stroke="#2563eb" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>'
      + beMark + endLabel + xt
      + '<text x="' + ml + '" y="14" font-size="11" fill="#6b7280">누적 순절감액 = 누적 이자 절감 − 대환비용 (원)</text>'
      + "</svg>";
  }

  // ── CSV / 복사 ──
  function csvText() {
    var c = compute(currentInput());
    if (!c.valid) return "";
    function row(a) { return a.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(","); }
    var out = [];
    out.push(row(["중도상환수수료·대출 갈아타기 손익분기 계산 결과"]));
    out.push(row(["기준일", STANDARD_DATE, "참고용 모의 계산 — 실제 수수료·자격은 약정서와 금융회사 심사 결과에 따릅니다."]));
    out.push([]);
    out.push(row(["구분", "항목", "값"]));
    out.push(row(["기존 대출", "유형", LOAN_LABELS[c.inputs.loanType]]));
    out.push(row(["기존 대출", "금리 유형", RATE_LABELS[c.inputs.rateType]]));
    out.push(row(["기존 대출", "잔액(대환금액)", c.inputs.balance]));
    out.push(row(["기존 대출", "금리(%)", c.inputs.oldRate]));
    out.push(row(["기존 대출", "보증료(%)", c.inputs.oldGuarantee]));
    out.push(row(["기존 대출", "실행일", c.inputs.startDate]));
    out.push(row(["기존 대출", "만기일", c.inputs.maturityDate]));
    out.push(row(["기존 대출", "상환 방식", REPAY_LABELS[c.inputs.oldRepay]]));
    out.push(row(["대환", "대환 예정일", c.inputs.refinanceDate]));
    out.push(row(["대환", "중도상환수수료율(%)", c.inputs.feeRate]));
    out.push(row(["대환", "부과기간(년)", c.inputs.feeYears]));
    out.push(row(["신규 대출", "금리(%)", c.inputs.newRate]));
    out.push(row(["신규 대출", "보증료(%)", c.inputs.newGuarantee]));
    out.push(row(["신규 대출", "기간(개월)", c.newMonths]));
    out.push(row(["신규 대출", "상환 방식", REPAY_LABELS[c.inputs.newRepay]]));
    out.push([]);
    out.push(row(["결과", "항목", "값"]));
    out.push(row(["결과", "중도상환수수료", c.fee]));
    out.push(row(["결과", "인지세(차주 50%)", c.inji.applied]));
    out.push(row(["결과", "근저당 말소등기 비", c.cancelFee]));
    out.push(row(["결과", "국민주택채권 할인", c.bondCost]));
    out.push(row(["결과", "기타 부대비용", c.otherCost]));
    out.push(row(["결과", "대환비용 합계", c.totalCost]));
    out.push(row(["결과", "비교기간(개월)", c.horizon]));
    out.push(row(["결과", "기존 이자(비교기간)", Math.round(c.old.interestH)]));
    out.push(row(["결과", "신규 이자(비교기간)", Math.round(c.new.interestH)]));
    out.push(row(["결과", "이자 절감(비교기간)", Math.round(c.interestSavedH)]));
    out.push(row(["결과", "순절감액(비교기간)", Math.round(c.netSavingH)]));
    out.push(row(["결과", "손익분기(개월)", c.breakEven === null ? "회수 불가" : (c.status === "zero" ? 0 : c.breakEven)]));
    out.push(row(["결과", "판정", c.status === "ok" ? "회수 가능" : (c.status === "zero" ? "비용 0원" : (c.status === "none" ? "이자 절감 없음" : "비교기간 내 회수 불가"))]));
    out.push([]);
    out.push(row(["시점별 중도상환수수료", "시점", "날짜", "경과일", "잔여 부과일", "수수료"]));
    c.feeTimeline.forEach(function (r) { out.push(row(["시점별", r.label, r.date, r.elapsedDays, r.remainingDays, r.fee])); });
    out.push([]);
    out.push(row(["참고: 금융소비자 보호에 관한 법률 제20조①4호나목 — 대출일부터 3년 이내 상환 시에만 중도상환수수료 부과 가능. 은행연합회 공시 산식·인지세법 제3조·제6조·표준약관 반영."]));
    return "\ufeff" + out.map(function (r) { return Array.isArray(r) ? r.join(",") : r; }).join("\r\n");
  }

  function downloadCsv() {
    var txt = csvText();
    if (!txt) return;
    var blob = new Blob([txt], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    var d = new Date();
    var stamp = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    a.href = URL.createObjectURL(blob);
    a.download = "중도상환수수료-대환-손익분기-" + stamp + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function resultText() {
    var c = compute(currentInput());
    if (!c.valid) return "";
    var st = c.status;
    var be = st === "ok" ? ("손익분기 " + c.breakEven + "개월") : (st === "zero" ? "비용 0원 — 즉시 이득" : (st === "none" ? "이자 절감 없음" : c.horizon + "개월 내 회수 불가"));
    var lines = [];
    lines.push("[2026~2027 중도상환수수료·대환 손익분기 계산]");
    lines.push("• " + be);
    lines.push("• 기존 실질금리 " + pct(c.oldEff, 2) + " → 신규 " + pct(c.newEff, 2) + " (금리차 " + (c.rateGap >= 0 ? "−" : "+") + Math.abs(c.rateGap).toFixed(2) + "%p)");
    lines.push("• 중도상환수수료 " + won(c.fee) + (c.feeExempt ? " (면제)" : " — " + c.remainingDays + "일/" + c.periodDays + "일"));
    lines.push("• 대환비용 합계 " + won(c.totalCost) + " (인지세 차주분 " + won(c.inji.applied) + " · 말소등기 " + won(c.cancelFee) + " · 국민주택채권 " + won(c.bondCost) + " · 기타 " + won(c.otherCost) + ")");
    lines.push("• 같은 " + monthsLabel(c.horizon) + " 이자 절감 " + won(c.interestSavedH) + " → 순절감 " + (c.netSavingH >= 0 ? "+" : "") + won(c.netSavingH));
    lines.push("• 월 상환액 " + won(c.old.firstPayment) + " → " + won(c.new.firstPayment));
    lines.push("참고용 모의 계산 — 기준일 " + STANDARD_DATE + " · 실제 수수료·자격은 약정서와 금융회사 심사 결과에 따릅니다.");
    return lines.join("\n");
  }

  function copyResult() {
    var txt = resultText();
    var msg = $("copyMsg");
    if (!txt) return;
    function show(t) { if (msg) { msg.textContent = t; setTimeout(function () { if (msg.textContent === t) msg.textContent = ""; }, 2500); } }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { show("복사됨"); }, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); show("복사됨"); } catch (e) { show("복사 실패"); }
      document.body.removeChild(ta);
    }
  }

  function init() {
    var presets = document.querySelectorAll(".btn-preset");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function () { applyPreset(this.getAttribute("data-preset")); });
    }
    if ($("resetBtn")) $("resetBtn").addEventListener("click", function () { applyPreset("p1"); });
    for (var n2 = 0; n2 < INPUT_IDS.length; n2++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        var ev = (el.tagName === "SELECT" || el.type === "checkbox" || el.type === "date") ? "change" : "input";
        el.addEventListener(ev, function () {
          if (id === "bankSelect") syncBankRate();
          else if ((id === "loanType" || id === "rateType") && readVal("bankSelect") !== "direct") syncBankRate();
          else render();
        });
        if (ev === "input") el.addEventListener("change", function () { render(); });
      })(INPUT_IDS[n2]);
    }
    if ($("printBtn")) $("printBtn").addEventListener("click", function () { window.print(); });
    if ($("csvBtn")) $("csvBtn").addEventListener("click", downloadCsv);
    if ($("copyBtn")) $("copyBtn").addEventListener("click", copyResult);
    applyPreset("p1");
  }

  global.LRFC = {
    compute: compute,
    BANK_RATES: BANK_RATES,
    PRESETS: PRESETS,
    injiTax: injiTax,
    buildSchedule: buildSchedule,
    monthsBetweenRound: monthsBetweenRound,
    addMonthsDay: addMonthsDay,
    parseDate: parseDate,
    isoOf: isoOf
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
