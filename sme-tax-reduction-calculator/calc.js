/* 2026 연말정산 중소기업 취업자 소득세 감면 계산기
   근거(1차 출처, 확인일 2026-12-20):
     - 조세특례제한법 제30조(중소기업 취업자에 대한 소득세 감면)
         [법률 제21467호, 시행 2026. 9. 18.]
       · ① 청년(15~34세)·60세 이상·장애인·경력단절 근로자가 중소기업기본법 §2 중소기업
         (비영리기업 포함)으로서 대통령령으로 정하는 기업에 2012.1.1.(60세 이상·장애인은
         2014.1.1.)부터 2026.12.31.까지 취업하는 경우, 취업일부터 3년(청년은 5년)이 되는 날이
         속하는 달까지 발생한 근로소득에 대해 소득세의 70%(청년 90%) 세액감면. 과세기간별 200만원 한도.
       · 청년 병역 이행 후 1년 이내 복직 시 복직일부터 2년(최초 취업일부터 5년 미경과 시 7년).
       · ② 감면 신청은 원천징수의무자(회사)에게 (퇴직자는 주소지 관세서).
     - 조세특례제한법 제29조의8 제2항(경력단절 근로자 정의) [법률 제21467호]
       · 같은 기업 1년 이상 계속 근로(원천징수 확인) 후 결혼·임신·출산·육아·자녀교육·가족돌봄
         사유로 퇴직, 퇴직일부터 2년 이상 15년 미만 경과, 최대주주·최대출자자(개인사업자 대표)
         또는 특수관계인 아님 (2025.3.14. 신설 — 경력단절 여성 → 경력단절 근로자 확대).
     - 조세특례제한법 시행령 제27조 [대통령령 제36902호, 시행 2026. 12. 3.]
       · ① 감면대상자(청년 나이 계산 — 병역 이행기간 최대 6년 차감),
        ② 제외자(임원·최대주주 등과 그 배우자·친족·일용근로자·국민연금/건강보험 납부 미확인),
        ③ 감면대상 기업 업종 23개(국가·지방자치단체·공공기관·지방공기업 제외),
        ⑤ 감면신청서를 취업일이 속하는 달의 다음 달 말일까지 회사에 제출,
        ⑧ 감면세액 = A × (B / C) × (D / E) × F (과세기간별 200만원 한도)
            A 종합소득산출세액, B 근로소득금액, C 종합소득금액, D 감면대상 중소기업체 총급여,
            E 해당 근로자 총급여액, F 감면율. 근로소득만 있으면 B/C = 1.
        ⑨ 근로소득세액공제액 = A × [1 − (감면세액 ÷ (산출세액 × 근로소득금액 ÷ 종합소득금액))]
            (근로소득만 있으면 A × [1 − 감면세액 ÷ 산출세액]).
     - 소득세법 제47조(근로소득공제), 제50조(기본공제), 제55조(세율), 제59조(근로소득세액공제),
       제59조의4 제9항(표준세액공제 13만원) [법률 제21221호, 시행 2026. 7. 1.]
     - 국세청 「중소기업 취업자 소득세 감면 제도 안내」(2026. 11. 발간, 발간번호 11-1212027-100003-14)
       5~6쪽(제도 연혁 — 취업시기별 감면율·한도), 8쪽(제외 근로자), 9~10쪽(감면대상 업종),
       14~16쪽(감면세액 계산식·계산사례 1·2·연말정산 사례 비교표), 17쪽(신청 절차·서류)
     - 국세청 「2026년 귀속 연말정산 종합 안내」·맞춤형 안내 「중소기업 취업자 소득세 감면」
     - 국세청 보도자료(2026. 12. 16.) — 17.5만 개 중소기업 우편 안내문(12.10.)·
       근로자 34.5만 명 맞춤형 안내(모바일)
*/
(function () {
  'use strict';

  var CONTRACT_END = '2026-12-31';
  var CAP_HIGH = 2000000;   // 2023.1.1.~2026.12.31. 취업분 과세기간별 한도
  var CAP_LOW = 1500000;    // 그 이전 취업분(청년 2018~2022, 60세 이상·장애인 2016~2022, 경력단절여성 2017~2022)
  var BASIC_DEDUCTION = 1500000; // 기본공제 1명당 150만원 (소득세법 §50①1호)
  var STANDARD_CREDIT = 130000;  // 표준세액공제 13만원 (소득세법 §59의4⑨)
  var LOCAL_RATE = 0.10;         // 개인지방소득세 = 소득세액의 10%
  var SOLDIER_MAX = 6;           // 병역 이행기간 차감 최대 6년

  // 종합소득세율 (소득세법 제55조①, 2026년)
  var TAX_BRACKETS = [
    { limit: 14000000, rate: 0.06, sub: 0 },
    { limit: 50000000, rate: 0.15, sub: 1260000 },
    { limit: 88000000, rate: 0.24, sub: 5760000 },
    { limit: 150000000, rate: 0.35, sub: 15440000 },
    { limit: 300000000, rate: 0.38, sub: 19940000 },
    { limit: 500000000, rate: 0.40, sub: 25940000 },
    { limit: 1000000000, rate: 0.42, sub: 35940000 },
    { limit: Infinity, rate: 0.45, sub: 65940000 }
  ];

  var CATEGORIES = {
    youth: { name: '청년', rate: 0.90, years: 5, start: '2012-01-01' },
    senior: { name: '60세 이상', rate: 0.70, years: 3, start: '2014-01-01' },
    disabled: { name: '장애인 등', rate: 0.70, years: 3, start: '2014-01-01' },
    career: { name: '경력단절 근로자', rate: 0.70, years: 3, start: '2025-03-14' },
    career_old: { name: '경력단절 여성(종전)', rate: 0.70, years: 3, start: '2017-01-01' }
  };

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function comma(v) {
    return String(v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function toInt(v, dflt) {
    var n = parseInt(String(v == null ? '' : v).replace(/[^0-9-]/g, ''), 10);
    return isNaN(n) ? (dflt || 0) : n;
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  /* ── 날짜 ─────────────────────────────────────────────────────── */
  function parseYMD(s) {
    if (!s || typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return { y: y, m: mo, d: d, t: dt.getTime() };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function addYears(d, n) {
    var dt = new Date(d.y + n, d.m - 1, d.d);
    return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(), t: dt.getTime() };
  }

  function fullAge(birth, on) {
    var age = on.y - birth.y;
    if (on.m < birth.m || (on.m === birth.m && on.d < birth.d)) age--;
    return age;
  }

  function ymIndex(d) { return d.y * 12 + (d.m - 1); }

  function ymLabel(idx) {
    var y = Math.floor(idx / 12), m = idx % 12 + 1;
    return y + '년 ' + m + '월';
  }

  /* ── 근로소득공제 (소득세법 제47조) ─────────────────────────────── */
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

  /* ── 종합소득 산출세액 (소득세법 제55조) ─────────────────────────── */
  function incomeTaxFor(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxBase <= TAX_BRACKETS[i].limit) {
        return Math.max(0, floorWon(taxBase * TAX_BRACKETS[i].rate - TAX_BRACKETS[i].sub));
      }
    }
    return 0;
  }

  /* ── 근로소득세액공제 (소득세법 제59조) ──────────────────────────── */
  function earnedTaxCreditRaw(calcTax) {
    if (calcTax <= 0) return 0;
    if (calcTax <= 1300000) return calcTax * 0.55;
    return 715000 + (calcTax - 1300000) * 0.30;
  }

  function earnedTaxCreditCap(gross) {
    if (gross <= 33000000) return 740000;
    if (gross <= 70000000) return Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    if (gross <= 120000000) return Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    return Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  }

  function earnedTaxCredit(calcTax, gross) {
    return floorWon(Math.min(earnedTaxCreditRaw(calcTax), earnedTaxCreditCap(gross)));
  }

  /* ── 취업시기별 감면율·한도 (국세청 2026.11 제도 안내 5~6쪽) ───────── */
  function rateCapFor(category, contract) {
    var cat = CATEGORIES[category];
    if (!cat) return { rate: 0, cap: 0, years: 0 };
    var rate = cat.rate;
    var cap;
    if (category === 'youth') {
      // 2023.1.1.~2026.12.31. 90%·200만원 / 2018.1.1.~2022.12.31. 90%·150만원 /
      // 2016.1.1.~2017.12.31. 70%·150만원
      if (contract >= '20230101') cap = CAP_HIGH;
      else if (contract >= '20180101') cap = CAP_LOW;
      else { rate = 0.70; cap = CAP_LOW; }
    } else if (category === 'senior' || category === 'disabled') {
      // 2023.1.1.~2026.12.31. 70%·200만원 / 2016.1.1.~2022.12.31. 70%·150만원
      cap = contract >= '20230101' ? CAP_HIGH : CAP_LOW;
    } else {
      // 경력단절 근로자 2025.3.14.~2026.12.31. 70%·200만원 /
      // 경력단절 여성 2023.1.1.~2025.3.13. 70%·200만원, 2017.1.1.~2022.12.31. 70%·150만원
      cap = contract >= '20230101' ? CAP_HIGH : CAP_LOW;
    }
    return { rate: rate, cap: cap, years: cat.years };
  }

  /* ── 전체 계산 ─────────────────────────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var today = inp.today ? parseYMD(inp.today) : null;

    var contract = parseYMD(inp.contract);
    var birth = parseYMD(inp.birth);
    var quit = parseYMD(inp.quitDate);
    var contractKey = contract ? (contract.y + pad2(contract.m) + pad2(contract.d)) : '';

    var serviceYears = clamp(toInt(inp.serviceYears, 0), 0, SOLDIER_MAX);
    var age = (birth && contract) ? fullAge(birth, contract) : null;
    var adjAge = age == null ? null : age - serviceYears;

    var typeSel = inp.type || 'auto'; // auto | youth | senior | disabled | career | career_old | none

    // 경력단절 요건(조특법 §29의8②)
    var careerYearOk = inp.careerYear === 'yes';
    var careerReasonOk = inp.careerReason === 'yes';
    var careerGapOk = false;
    var gapDays = null;
    if (quit && contract) {
      var two = addYears(quit, 2), fifteen = addYears(quit, 15);
      careerGapOk = contract.t >= two.t && contract.t < fifteen.t;
      gapDays = Math.floor((contract.t - quit.t) / 86400000);
    }
    var careerReqOk = careerYearOk && careerReasonOk && careerGapOk;

    // 유형 확정
    var category = 'none';
    if (typeSel === 'auto') {
      if (age != null) {
        if (age >= 15 && adjAge >= 15 && adjAge <= 34) category = 'youth';
        else if (age >= 60) category = 'senior';
        else if (inp.disabled === 'yes') category = 'disabled';
        else if (careerReqOk && contractKey >= '20250314') category = 'career';
      }
    } else if (typeSel !== 'none') {
      category = CATEGORIES[typeSel] ? typeSel : 'none';
    }

    var cat = category === 'none' ? null : CATEGORIES[category];

    // 나이 요건
    var ageOk = false;
    var ageNote = '';
    if (cat) {
      if (category === 'youth') {
        ageOk = age != null && age >= 15 && adjAge >= 15 && adjAge <= 34;
        ageNote = age == null ? '출생일과 근로계약 체결일을 입력하세요.'
          : '근로계약 체결일 현재 만 ' + age + '세' + (serviceYears > 0 ? ', 병역 ' + serviceYears + '년 차감 → 만 ' + adjAge + '세' : '')
            + (ageOk ? ' — 청년(15~34세) 요건 충족.' : ' — 청년(15~34세) 요건에 해당하지 않습니다.');
      } else if (category === 'senior') {
        ageOk = age != null && age >= 60;
        ageNote = age == null ? '출생일과 근로계약 체결일을 입력하세요.'
          : '근로계약 체결일 현재 만 ' + age + '세' + (ageOk ? ' — 60세 이상 요건 충족.' : ' — 60세 이상 요건에 해당하지 않습니다.');
      } else if (category === 'disabled') {
        ageOk = inp.disabled === 'yes';
        ageNote = ageOk ? '장애인복지법 장애인·국가유공자 상이자·5·18 부상자·고엽제 장애등급 판정자 중 하나에 해당합니다.'
          : '장애인 등에 해당하지 않으면 이 유형으로 감면받을 수 없습니다.';
      } else if (category === 'career') {
        ageOk = inp.careerYear === 'yes' ? true : careerReqOk;
        ageNote = careerReqOk
          ? '경력단절 근로자 요건(같은 기업 1년 이상 + 퇴직 사유 + 2~15년 미만 경과)을 모두 충족했습니다.'
          : '경력단절 근로자 요건을 모두 충족해야 합니다(같은 기업 1년 이상 계속 근로 후 퇴직 · 결혼·임신·출산·육아·자녀교육·가족돌봄 사유 · 퇴직 후 2년 이상 15년 미만).';
      } else if (category === 'career_old') {
        ageOk = inp.careerYear === 'yes' ? true : careerReqOk;
        ageNote = careerReqOk
          ? '2025.3.14. 이전 취업분은 종전 경력단절 여성 요건을 적용합니다(여성 한정).'
          : '경력단절 요건(같은 기업 1년 이상 + 퇴직 사유 + 2~15년 미만 경과)을 모두 충족해야 합니다.';
      }
    }

    var startOk = cat ? contractKey >= cat.start.replace(/-/g, '') : false;
    var endOk = cat ? contractKey !== '' && contractKey <= CONTRACT_END.replace(/-/g, '') : false;

    var smeOk = inp.sme !== 'no';
    var industryOk = inp.industry !== 'excluded' && inp.industry !== 'excluded2025' && inp.industry !== 'public';
    var notExecOk = inp.notExec !== 'no';
    var notDailyOk = inp.notDaily !== 'no';
    var insuredOk = inp.insured !== 'no';

    // 감면 기간 (취업일부터 N년이 되는 날이 속하는 달까지)
    var startYM = null, endYM = null, totalMonths = 0, overlapMonths = 0, endYmLabel = '', periodLabel = '';
    if (cat && contract) {
      startYM = ymIndex(contract);
      var endDate = addYears(contract, cat.years);
      endYM = ymIndex(endDate);
      totalMonths = endYM - startYM + 1;
      var y2026s = 2026 * 12, y2026e = 2026 * 12 + 11;
      overlapMonths = Math.max(0, Math.min(endYM, y2026e) - Math.max(startYM, y2026s) + 1);
      endYmLabel = ymLabel(endYM);
      periodLabel = ymLabel(startYM) + ' ~ ' + ymLabel(endYM);
    }

    var eligiblePerson = !!(cat && ageOk && startOk && endOk && smeOk && industryOk && notExecOk && notDailyOk && insuredOk && (category !== 'career' && category !== 'career_old' || careerReqOk));
    var eligible2026 = eligiblePerson && overlapMonths > 0;
    var rc = cat ? rateCapFor(category, contractKey) : { rate: 0, cap: 0, years: 0 };

    // 소득·세액
    var gross = Math.max(0, toInt(inp.gross, 0));
    var qualified = Math.max(0, toInt(inp.qualifiedPay, 0));
    var qualifiedOver = qualified > gross;
    if (qualifiedOver) qualified = gross;
    var heads = clamp(toInt(inp.basicHeads, 1), 1, 10);
    var pension = Math.max(0, toInt(inp.pension, 0));
    var health = Math.max(0, toInt(inp.health, 0));

    var earnedDed = earnedIncomeDeduction(gross);
    var earnedIncome = Math.max(0, gross - earnedDed);
    var basicDed = heads * BASIC_DEDUCTION;
    var taxBaseEst = Math.max(0, earnedIncome - basicDed - pension - health);
    var autoTax = incomeTaxFor(taxBaseEst);
    var manualTax = toInt(inp.calcTaxManual, 0);
    var calcTax = manualTax > 0 ? manualTax : autoTax;
    var taxSource = manualTax > 0 ? 'manual' : 'auto';

    var ratio = gross > 0 ? Math.min(1, qualified / gross) : 0;
    var reductionRaw = eligible2026 ? floorWon(calcTax * ratio * rc.rate) : 0;
    var reduction = eligible2026 ? Math.min(rc.cap, reductionRaw) : 0;
    var cappedByLimit = reductionRaw > rc.cap;
    var maxPossible = cat ? Math.min(rc.cap, floorWon(calcTax * rc.rate)) : 0;

    var preCredit = earnedTaxCredit(calcTax, gross);
    var postCredit = calcTax > 0 ? floorWon(preCredit * (1 - reduction / calcTax)) : 0;
    if (postCredit > preCredit) postCredit = preCredit;

    // 감면 없음 vs 감면 적용 결정세액 (표준세액공제 13만원 포함)
    var stdNo = Math.min(STANDARD_CREDIT, Math.max(0, calcTax - preCredit));
    var determNo = Math.max(0, calcTax - preCredit - stdNo);
    var remainAfter = Math.max(0, calcTax - reduction - postCredit);
    var stdYes = Math.min(STANDARD_CREDIT, remainAfter);
    var determYes = Math.max(0, remainAfter - stdYes);
    var savingTax = Math.max(0, determNo - determYes);
    var savingLocal = floorWon(savingTax * LOCAL_RATE);
    var savingTotal = savingTax + savingLocal;

    // ── 체크리스트 ────────────────────────────────────────────────
    var checks = [];
    if (!cat) {
      checks.push({
        key: 'category', ok: false, state: '대상 아님',
        label: '감면 대상 유형에 해당하는가',
        note: typeSel === 'auto'
          ? '근로계약 체결일 현재 만 나이(병역 차감) 기준으로 청년(15~34세)·60세 이상·장애인 등·경력단절 근로자 어디에도 해당하지 않습니다. 유형을 직접 고르거나 조건을 확인하세요.'
          : '감면 대상 유형을 "해당 없음"으로 선택했습니다.'
      });
    } else {
      checks.push({
        key: 'age', ok: ageOk, state: ageOk ? '충족' : '미충족',
        label: cat.name + ' 요건 — ' + (category === 'youth' ? '만 15~34세 (병역 최대 6년 차감)' : category === 'senior' ? '만 60세 이상' : category === 'disabled' ? '장애인 등' : '경력단절 근로자 요건'),
        note: ageNote
      });
      if (category === 'career' || category === 'career_old') {
        checks.push({
          key: 'careerYear', ok: careerYearOk, state: careerYearOk ? '충족' : '미충족',
          label: '경력단절 ① 같은 기업에서 1년 이상 계속 근로 후 퇴직',
          note: careerYearOk ? '근로소득세 원천징수 사실로 확인되는 경우에 한정됩니다(조특법 §29의8②1호).' : '같은 기업에서 1년 이상 계속 근무한 뒤 퇴직한 이력이 있어야 합니다.'
        });
        checks.push({
          key: 'careerReason', ok: careerReasonOk, state: careerReasonOk ? '충족' : '미충족',
          label: '경력단절 ② 결혼·임신·출산·육아·자녀교육·가족돌봄 사유로 퇴직',
          note: careerReasonOk ? '시행령이 정한 퇴직 사유에 해당합니다.' : '위 사유 중 하나로 퇴직해야 합니다(증빙 필요).'
        });
        checks.push({
          key: 'careerGap', ok: careerGapOk, state: careerGapOk ? '충족' : '미충족',
          label: '경력단절 ③ 퇴직일부터 2년 이상 15년 미만 경과',
          note: quit && contract
            ? (careerGapOk ? '퇴직일(' + quit.y + '.' + quit.m + '.' + quit.d + ')부터 계약 체결일까지 ' + gapDays + '일 — 요건 충족.'
              : '퇴직일(' + quit.y + '.' + quit.m + '.' + quit.d + ')부터 계약 체결일까지 ' + gapDays + '일 — 2년 이상 15년 미만이어야 합니다.')
            : '퇴직일을 입력하세요.'
        });
      }
      checks.push({
        key: 'window', ok: startOk && endOk, state: (startOk && endOk) ? '충족' : '미충족',
        label: '취업일이 적용기간(' + cat.start.replace(/-/g, '.') + ' ~ 2026.12.31.) 안인가',
        note: !contract ? '근로계약 체결일을 입력하세요.'
          : (startOk && endOk ? '계약 체결일 ' + contract.y + '.' + contract.m + '.' + contract.d + ' — 적용기간 안입니다. 2026.12.31.까지 취업한 경우에 적용됩니다(적용기한 연장 여부는 추후 확인).'
            : (endOk ? '이 유형은 ' + cat.start.replace(/-/g, '.') + ' 이후 취업분부터 적용됩니다.' : '2026.12.31.까지 취업해야 합니다. 계약 체결일이 적용기한을 넘었습니다.'))
      });
      checks.push({
        key: 'sme', ok: smeOk, state: smeOk ? '충족' : '미충족',
        label: '중소기업기본법 제2조에 따른 중소기업(비영리기업 포함)',
        note: smeOk ? '회사가 중소기업기본법상 중소기업이어야 합니다(조특법상 중소기업 기준과 다릅니다). 회사 규모는 회사·세무서에서 확인하세요.' : '대기업·중견기업 등 중소기업이 아니면 감면 대상이 아닙니다.'
      });
      checks.push({
        key: 'industry', ok: industryOk, state: industryOk ? '충족' : '미충족',
        label: '감면대상 업종(주된 사업)을 영위',
        note: inp.industry === 'public' ? '국가·지방자치단체·공공기관·지방공기업은 감면 대상에서 제외됩니다(시행령 §27③ 단서).'
          : inp.industry === 'excluded' ? '보건업(병원·의원)·금융·보험업·법무·회계·세무 서비스업·일반 교육서비스업·유원지·오락·기타 개인서비스업 등은 감면대상 업종이 아닙니다(시행령 §27③).'
            : inp.industry === 'excluded2025' ? '통관업·가상자산 매매·중개업·수의업·부동산 임대업은 2025.2.28. 이후 취업분부터 감면에서 제외됩니다(시행령 §27③).'
              : '시행령 §27③의 감면대상 업종 23개 중 하나를 주된 사업으로 영위해야 합니다(한국표준산업분류 기준).'
      });
      checks.push({
        key: 'notExec', ok: notExecOk, state: notExecOk ? '충족' : '미충족',
        label: '임원·최대주주·최대출자자(개인사업자 대표) 및 배우자·친족이 아님',
        note: notExecOk ? '법인의 임원, 최대주주·최대출자자와 그 배우자·직계존속·직계비속·친족에 해당하지 않습니다.' : '임원, 최대주주·최대출자자(개인사업자 대표)와 그 배우자, 직계존속·비속, 친족은 감면 대상에서 제외됩니다(시행령 §27②1~3호).'
      });
      checks.push({
        key: 'notDaily', ok: notDailyOk, state: notDailyOk ? '충족' : '미충족',
        label: '일용근로자가 아님',
        note: notDailyOk ? '일용근로자에 해당하지 않습니다.' : '일용근로자는 감면 대상에서 제외됩니다(시행령 §27②4호).'
      });
      checks.push({
        key: 'insured', ok: insuredOk, state: insuredOk ? '충족' : '미충족',
        label: '국민연금·건강보험(직장가입자) 납부 확인',
        note: inp.insured === 'except' ? '국민연금·건강보험 가입 대상이 되지 않는 경우에는 납부 확인을 요구하지 않습니다(시행령 §27②5호 단서).'
          : insuredOk ? '국민연금 부담금·기여금 또는 직장가입자 건강보험료 납부 사실이 확인되어야 합니다.'
            : '국민연금·건강보험 납부 사실이 확인되지 않으면 감면 대상에서 제외됩니다(시행령 §27②5호).'
      });
    }
    var totalChecks = checks.length;
    var okChecks = checks.filter(function (c) { return c.ok; }).length;

    // ── 판정 문구 ─────────────────────────────────────────────────
    var failReasons = [];
    checks.forEach(function (c) { if (!c.ok) failReasons.push(c.label); });

    var verdict = '';
    if (eligible2026) {
      verdict = '감면 대상입니다 — ' + cat.name + ' · 소득세 ' + Math.round(rc.rate * 100) + '% 감면 · ' + cat.years + '년 · 과세기간 한도 ' + won(rc.cap)
        + ' · 감면기간 ' + periodLabel + ' (2026년 감면 대상 ' + overlapMonths + '개월)';
    } else if (eligiblePerson && overlapMonths === 0) {
      verdict = '감면 대상자이지만 2026년에는 감면 기간이 끝났거나 아직 시작되지 않았습니다(감면기간 ' + periodLabel + ').';
    } else if (cat) {
      verdict = '감면 대상이 아닙니다 — ' + failReasons.join(' · ');
    } else {
      verdict = '감면 대상이 아닙니다 — 근로계약 체결일 현재 나이(병역 차감)·장애인·경력단절 요건을 확인하세요.';
    }

    return {
      today: today,
      contract: contract, birth: birth, quit: quit, age: age, adjAge: adjAge, serviceYears: serviceYears,
      category: category, catName: cat ? cat.name : '해당 없음', cat: cat,
      eligiblePerson: eligiblePerson, eligible2026: eligible2026, overlapMonths: overlapMonths, totalMonths: totalMonths,
      periodLabel: periodLabel, endYmLabel: endYmLabel,
      checks: checks, okChecks: okChecks, totalChecks: totalChecks, failReasons: failReasons, verdict: verdict,
      rate: rc.rate, cap: rc.cap, years: rc.years,
      gross: gross, qualified: qualified, qualifiedOver: qualifiedOver,
      earnedDed: earnedDed, earnedIncome: earnedIncome, heads: heads, basicDed: basicDed,
      pension: pension, health: health, taxBaseEst: taxBaseEst, autoTax: autoTax,
      manualTax: manualTax, calcTax: calcTax, taxSource: taxSource,
      ratio: ratio, reductionRaw: reductionRaw, reduction: reduction, cappedByLimit: cappedByLimit, maxPossible: maxPossible,
      preCredit: preCredit, preCreditCap: floorWon(earnedTaxCreditCap(gross)), postCredit: postCredit,
      stdNo: stdNo, determNo: determNo, stdYes: stdYes, determYes: determYes,
      savingTax: savingTax, savingLocal: savingLocal, savingTotal: savingTotal
    };
  }

  /* ── UI ──────────────────────────────────────────────────────── */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function readAll() {
    var v = function (id) { var e = el(id); return e ? e.value : ''; };
    return {
      contract: v('contract'), birth: v('birth'), serviceYears: v('serviceYears'), type: v('type'),
      disabled: v('disabled'), careerYear: v('careerYear'), careerReason: v('careerReason'), quitDate: v('quitDate'),
      sme: v('sme'), industry: v('industry'), notExec: v('notExec'), notDaily: v('notDaily'), insured: v('insured'),
      gross: v('gross'), qualifiedPay: v('qualifiedPay'), calcTaxManual: v('calcTaxManual'),
      basicHeads: v('basicHeads'), pension: v('pension'), health: v('health')
    };
  }

  function renderChecks(r) {
    if (el('checkScore')) el('checkScore').textContent = r.okChecks + '/' + r.totalChecks + ' 충족';
    if (el('checkSummary')) {
      el('checkSummary').textContent = r.totalChecks
        ? r.totalChecks + '개 요건 중 ' + r.okChecks + '개를 충족했습니다.'
        : '요건을 확인합니다.';
    }
    var list = el('checkList');
    if (list) {
      var html = '';
      r.checks.forEach(function (c) {
        html += '<li class="check-item' + (c.ok ? '' : ' fail') + '">'
          + '<span class="mark" aria-hidden="true">' + (c.ok ? '✓' : '✕') + '</span>'
          + '<div><b>' + esc(c.label) + '</b><span class="note">' + esc(c.note) + '</span></div>'
          + '<span class="state">' + esc(c.state) + '</span></li>';
      });
      list.innerHTML = html;
    }
    var v = el('verdictPerson');
    if (v) {
      v.className = 'verdict ' + (r.eligible2026 ? 'ok' : (r.eligiblePerson ? 'warn' : 'warn'));
      v.innerHTML = '<strong>' + esc(r.eligible2026 ? '① 감면 대상 · ' + r.catName : (r.eligiblePerson ? '① 감면 대상자 · 2026년 해당 없음' : '① 감면 대상 아님')) + '</strong> ' + esc(r.verdict)
        + (r.eligible2026 ? ' <span style="display:block;margin-top:6px">2026년 귀속 감면 대상은 ' + r.overlapMonths + '개월(2026.1.~2026.12. 중 겹치는 달)이고, 감면은 매 과세기간 ' + won(r.cap) + '을 한도로 적용됩니다.</span>' : '');
    }
    var period = el('periodNote');
    if (period) {
      period.textContent = r.cat && r.contract
        ? '감면기간: ' + r.periodLabel + ' · 총 ' + r.totalMonths + '개월 (취업일부터 ' + r.years + '년이 되는 날이 속하는 달까지) · 2026년 감면 대상 ' + r.overlapMonths + '개월'
        : '근로계약 체결일을 입력하면 감면기간(취업일부터 3년 또는 5년이 되는 날이 속하는 달까지)을 계산합니다.';
    }
  }

  function renderTax(r) {
    if (el('bigReduction')) el('bigReduction').textContent = won(r.reduction);
    if (el('bigSub')) {
      if (r.eligible2026) {
        el('bigSub').textContent = '산출세액 ' + won(r.calcTax) + ' × 감면대상 급여 비율 ' + (Math.round(r.ratio * 1000) / 10) + '% × 감면율 '
          + Math.round(r.rate * 100) + '% = ' + won(r.reductionRaw) + (r.cappedByLimit ? ' → 한도 ' + won(r.cap) + ' 적용' : '')
          + ' · 감면 후 근로소득세액공제 ' + won(r.postCredit) + ' · 결정세액 ' + won(r.determYes);
      } else if (r.cat) {
        el('bigSub').textContent = '감면 대상 요건 또는 2026년 감면기간·급여를 확인하세요. 현재 감면세액 0원.';
      } else {
        el('bigSub').textContent = '근로계약 체결일·출생일 등을 입력하면 감면 대상 여부와 감면세액을 계산합니다.';
      }
    }
    if (el('miniCalcTax')) el('miniCalcTax').textContent = won(r.calcTax) + (r.taxSource === 'auto' ? ' (추정)' : '');
    if (el('miniReduction')) el('miniReduction').textContent = won(r.reduction);
    if (el('miniPreCredit')) el('miniPreCredit').textContent = won(r.preCredit);
    if (el('miniPostCredit')) el('miniPostCredit').textContent = won(r.postCredit);
    if (el('miniSaving')) el('miniSaving').textContent = won(r.savingTotal);

    var v = el('verdictTax');
    if (v) {
      if (r.reduction > 0) {
        v.className = 'verdict ok';
        v.innerHTML = '<strong>2026년 귀속 중소기업 취업자 소득세 감면세액 ' + won(r.reduction) + '.</strong> '
          + '감면세액은 산출세액 ' + won(r.calcTax) + ' × (감면대상 급여 ' + won(r.qualified) + ' ÷ 총급여 ' + won(r.gross) + ') × 감면율 ' + Math.round(r.rate * 100) + '%'
          + (r.cappedByLimit ? ' 이지만 과세기간 한도 ' + won(r.cap) + '을 넘어 ' + won(r.cap) + '만 인정됩니다.' : '로 계산합니다.')
          + ' 감면이 있으면 근로소득세액공제도 시행령 제27조 제9항에 따라 ' + won(r.preCredit) + ' → ' + won(r.postCredit) + '으로 줄어듭니다.'
          + ' 감면이 없을 때보다 소득세 ' + won(r.savingTax) + ' + 지방소득세 ' + won(r.savingLocal) + ' = ' + won(r.savingTotal) + ' 줄어드는 것으로 계산됩니다.';
      } else if (r.cat) {
        v.className = 'verdict warn';
        v.innerHTML = '<strong>2026년 귀속 감면세액 0원.</strong> ' + esc(r.verdict) + ' 총급여·감면대상 급여·산출세액을 확인하세요.';
      } else {
        v.className = 'verdict';
        v.innerHTML = '<strong>감면 유형을 먼저 확인하세요.</strong> ①에서 근로계약 체결일·출생일 등으로 감면 대상 여부를 판정하면 ②에서 감면세액을 계산합니다.';
      }
    }

    var rows = [
      ['2026년 총급여액 (E)', won(r.gross), '모든 근무지의 2026년 근로소득 총급여 합계(비과세 제외)'],
      ['감면대상 중소기업체 급여 (D)', won(r.qualified), r.qualifiedOver ? '총급여보다 클 수 없어 총급여로 맞췄습니다' : '감면 대상 기간에 이 중소기업체에서 받은 급여. 2026년 취업·계속 근무면 보통 총급여와 같습니다'],
      ['감면대상 급여 비율 (D ÷ E)', (Math.round(r.ratio * 1000) / 10) + '%', '다른 근무지 급여가 있거나 감면기간이 연중 끝난 경우에만 100% 미만'],
      ['근로소득공제', won(r.earnedDed), '총급여 − 근로소득공제 = 근로소득금액 ' + won(r.earnedIncome) + ' (소득세법 제47조)'],
      ['기본공제 (본인 포함 ' + r.heads + '명 × 150만원)', won(r.basicDed), '추정 산출세액 계산에만 반영 (소득세법 제50조)'],
      ['국민연금 + 건강보험료', won(r.pension + r.health), '입력한 근로자 부담분 (연간)'],
      ['추정 과세표준', won(r.taxBaseEst), '근로소득금액 − 기본공제 − 국민연금 − 건강보험 (다른 소득공제·세액공제 미반영)'],
      ['추정 산출세액 (자동)', won(r.autoTax), '과세표준 × 세율 − 누진공제 (소득세법 제55조)'],
      ['적용 산출세액 (A)', won(r.calcTax), r.taxSource === 'manual' ? '직접 입력한 산출세액(원천징수영수증 59번)' : '위 자동 추정값 사용'],
      ['감면율 (F)', Math.round(r.rate * 100) + '%', r.cat ? r.catName + ' · ' + r.years + '년 적용' : '—'],
      ['감면세액 (한도 전)', won(r.reductionRaw), 'A × (D ÷ E) × F — 근로소득만 있으면 시행령 §27⑧의 B/C = 1'],
      ['과세기간별 한도', r.cat ? won(r.cap) : '—', r.contract && r.contract.y >= 2023 ? '2023.1.1.~2026.12.31. 취업분 200만원' : '2023년 이전 취업분 150만원(적용 연혁)'],
      ['감면세액 (확정)', won(r.reduction), r.cappedByLimit ? '한도 적용' : '한도 이내'],
      ['근로소득세액공제 (감면 전)', won(r.preCredit), '소득세법 제59조 + 총급여 한도 ' + won(r.preCreditCap)],
      ['근로소득세액공제 (감면 후)', won(r.postCredit), '시행령 제27조 제9항: 공제액 × (1 − 감면세액 ÷ 산출세액)'],
      ['표준세액공제 (감면 후)', won(r.stdYes), '13만원 한도(잔여 산출세액 이내) — 소득세법 제59조의4⑨'],
      ['결정세액 (감면 적용)', won(r.determYes), '산출세액 − 감면세액 − 근로소득세액공제 − 표준세액공제'],
      ['결정세액 (감면 없음)', won(r.determNo), '같은 조건에서 감면을 적용하지 않았을 때'],
      ['절감 소득세', won(r.savingTax), '결정세액(감면 없음) − 결정세액(감면 적용)'],
      ['지방소득세 감소 (10%)', won(r.savingLocal), '개인지방소득세는 소득세액의 10%'],
      ['합계 절감액', won(r.savingTotal), '절감 소득세 + 지방소득세']
    ];
    if (el('detailBody')) {
      var html = '';
      rows.forEach(function (row, i) {
        var cls = i === rows.length - 1 ? ' class="total-row"' : '';
        html += '<tr' + cls + '><td>' + esc(row[0]) + '</td><td class="num">' + esc(row[1]) + '</td><td class="muted">' + esc(row[2]) + '</td></tr>';
      });
      el('detailBody').innerHTML = html;
    }
    if (el('estimateInfo')) {
      el('estimateInfo').textContent = r.taxSource === 'auto'
        ? '산출세액을 비워 두어 총급여 ' + won(r.gross) + '에서 근로소득공제·기본공제(' + r.heads + '명)·국민연금·건강보험만 반영해 추정했습니다(추정 산출세액 ' + won(r.autoTax) + '). 실제 산출세액은 다른 소득공제·세액공제에 따라 달라지므로 원천징수영수증 59번의 산출세액을 직접 넣으면 더 정확합니다.'
        : '원천징수영수증 59번 산출세액 ' + won(r.manualTax) + '을 직접 반영했습니다.';
    }
  }

  function syncVisibility(inp) {
    var cat = el('careerBox');
    if (cat) cat.hidden = !(inp.type === 'career' || inp.type === 'career_old' || inp.type === 'auto');
    var est = el('estimateFields');
    if (est) est.hidden = toInt(inp.calcTaxManual, 0) > 0;
  }

  function render() {
    var inp = readAll();
    syncVisibility(inp);
    var r = compute(inp);
    renderChecks(r);
    renderTax(r);
  }

  function bindMoneyInputs() {
    var inputs = document.querySelectorAll('input.money-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.addEventListener('blur', function () {
        inp.value = comma(inp.value);
        render();
      });
      inp.addEventListener('input', function () {
        var pos = inp.selectionStart;
        var before = inp.value.length;
        inp.value = comma(inp.value);
        var after = inp.value.length;
        if (pos != null && after !== before) {
          try { inp.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
        }
        render();
      });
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
    var same = el('sameAsGross');
    if (same) same.addEventListener('click', function () {
      if (el('qualifiedPay')) el('qualifiedPay').value = el('gross') ? el('gross').value : '';
      render();
    });
  }

  function setValues(obj) {
    Object.keys(obj).forEach(function (id) {
      var e = el(id);
      if (e) e.value = obj[id];
    });
    render();
  }

  function applyPreset(name) {
    var base = {
      contract: '2026-01-02', birth: '1995-05-15', serviceYears: '0', type: 'auto',
      disabled: 'no', careerYear: 'no', careerReason: 'no', quitDate: '2019-06-30',
      sme: 'yes', industry: 'ok', notExec: 'yes', notDaily: 'yes', insured: 'yes',
      gross: '36,000,000', qualifiedPay: '36,000,000', calcTaxManual: '',
      basicHeads: '1', pension: '0', health: '0'
    };
    if (name === 'nts2') {
      base.gross = '50,000,000'; base.qualifiedPay = '50,000,000'; base.calcTaxManual = '3,802,500';
    } else if (name === 'nts1') {
      base.contract = '2026-04-01'; base.gross = '50,000,000'; base.qualifiedPay = '20,000,000'; base.calcTaxManual = '3,802,500';
    } else if (name === 'ntstable') {
      base.gross = '36,000,000'; base.qualifiedPay = '36,000,000'; base.calcTaxManual = '';
      base.basicHeads = '2'; base.pension = '1,200,000'; base.health = '1,000,000';
    } else if (name === 'default') {
      // default 그대로
    }
    setValues(base);
  }

  function bindControls() {
    ['contract', 'birth', 'serviceYears', 'type', 'disabled', 'quitDate', 'sme', 'industry', 'notExec', 'notDaily', 'insured', 'basicHeads',
      'careerYear', 'careerReason'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', function () { applyPreset('default'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
  }

  function init() {
    if (!el('gross')) return;
    bindMoneyInputs();
    bindChips();
    bindControls();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 검증용(테스트)에서 계산 로직을 직접 호출할 수 있게 노출
  window.__smeTaxReductionCalc = {
    compute: compute,
    earnedIncomeDeduction: earnedIncomeDeduction,
    incomeTaxFor: incomeTaxFor,
    earnedTaxCredit: earnedTaxCredit,
    earnedTaxCreditRaw: earnedTaxCreditRaw,
    earnedTaxCreditCap: earnedTaxCreditCap,
    rateCapFor: rateCapFor,
    fullAge: fullAge,
    addYears: addYears,
    won: won,
    CONST: {
      CAP_HIGH: CAP_HIGH, CAP_LOW: CAP_LOW, BASIC_DEDUCTION: BASIC_DEDUCTION,
      STANDARD_CREDIT: STANDARD_CREDIT, LOCAL_RATE: LOCAL_RATE, SOLDIER_MAX: SOLDIER_MAX,
      TAX_BRACKETS: TAX_BRACKETS, CATEGORIES: CATEGORIES, CONTRACT_END: CONTRACT_END
    }
  };
})();
