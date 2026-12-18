/* 2026 연말정산 기부금·보장성보험 세액공제 계산기
   근거: 소득세법 제59조의4 제1항(보험료)·제4항(기부금), 같은 법 시행령 제118조의4,
        조세특례제한법 제58조(고향사랑)·제76조(정치자금)·제88조의4 제13항(우리사주),
        국세청 「2026년 원천징수의무자를 위한 연말정산 신고안내」(2026.12.)
        169~172쪽(보험료)·187~199쪽(기부금)·214~219쪽(근로소득공제 표·종합사례)
   공제 순서(국세청 안내 198쪽):
     정치자금 → 고향사랑 → 특례 → 우리사주조합 → 종교단체 외 일반 → 종교단체 일반
   - 정치자금: 10만원 이하 100/110, 10만원 초과~3천만원 15%, 3천만원 초과 25%
   - 고향사랑(2026년 개정): 10만원 이하 100/110, 10~20만원 40%,
       20만원 초과~2천만원 15% (특별재난지역 선포일부터 3개월 내 20만원 초과분 30%)
   - 특례+우리사주+일반: 합계 1천만원 이하 15%, 1천만원 초과분 30%
   - 보장성보험료: 연 100만원 한도 12% / 장애인전용 연 100만원 한도 15%
*/
(function () {
  'use strict';

  var CAP_INS = 1000000;            // 보장성보험료·장애인전용 각각 연 100만원 한도
  var RATE_INS = 0.12;              // 보장성보험료 12%
  var RATE_INS_DISABLED = 0.15;     // 장애인전용 15%
  var HOMETOWN_CAP = 20000000;      // 고향사랑기부금 연간 한도 2,000만원
  var BRACKET_CAP = 10000000;       // 특례+우리사주+일반 1천만원 초과분 30%
  var POLITICAL_HIGH_FROM = 30000000; // 정치자금 3천만원 초과분 25%

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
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

  /* ── 근로소득공제 (소득세법 제47조, 국세청 안내 214쪽) ────────────── */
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

  /* ── 정치자금기부금 세액공제 (조특법 제76조) ─────────────────────── */
  function creditPolitical(eligible) {
    if (eligible <= 0) return 0;
    var c = floorWon(Math.min(eligible, 100000) * 100 / 110);
    if (eligible > 100000) c += floorWon((Math.min(eligible, POLITICAL_HIGH_FROM) - 100000) * 0.15);
    if (eligible > POLITICAL_HIGH_FROM) c += floorWon((eligible - POLITICAL_HIGH_FROM) * 0.25);
    return c;
  }

  /* ── 고향사랑기부금 세액공제 (조특법 제58조, 2026년 개정 반영) ─────── */
  function creditHometown(eligible, specialEligible) {
    var r = { tier1: 0, tier2: 0, excessNormal: 0, excessSpecial: 0, credit: 0 };
    if (eligible <= 0) return r;
    r.tier1 = floorWon(Math.min(eligible, 100000) * 100 / 110);
    if (eligible > 100000) r.tier2 = floorWon((Math.min(eligible, 200000) - 100000) * 0.40);
    if (eligible > 200000) {
      var excess = eligible - 200000;
      var specialExcess = Math.min(Math.max(0, specialEligible || 0), excess);
      r.excessSpecial = specialExcess;
      r.excessNormal = excess - specialExcess;
    }
    r.credit = r.tier1 + r.tier2 +
      floorWon(r.excessNormal * 0.15) + floorWon(r.excessSpecial * 0.30);
    return r;
  }

  /* ── 전체 계산 ─────────────────────────────────────────────────── */
  function compute(input) {
    var gross = input.gross;
    var deduction = earnedIncomeDeduction(gross);
    var earned = Math.max(0, gross - deduction);

    /* 보장성보험료 */
    var insGenBase = Math.min(input.insGeneral, CAP_INS);
    var insGenCredit = floorWon(insGenBase * RATE_INS);
    var insDisBase = Math.min(input.insDisabled, CAP_INS);
    var insDisCredit = floorWon(insDisBase * RATE_INS_DISABLED);
    var insCredit = insGenCredit + insDisCredit;
    var insBaseTotal = insGenBase + insDisBase;

    /* ① 정치자금기부금 */
    var polLimit = earned;
    var polEligible = Math.min(input.political, polLimit);
    var polCredit = creditPolitical(polEligible);

    /* ② 고향사랑기부금 */
    var homLimit = Math.min(HOMETOWN_CAP, Math.max(0, earned - polEligible));
    var homInputTotal = input.hometown + input.hometownDisaster;
    var homEligible = Math.min(homInputTotal, homLimit);
    var homSpecialEligible = Math.min(input.hometownDisaster, homEligible);
    var hom = creditHometown(homEligible, homSpecialEligible);

    /* ③ 특례기부금 */
    var afterPolHom = Math.max(0, earned - polEligible - homEligible);
    var specLimit = afterPolHom;
    var specEligible = Math.min(input.special, specLimit);

    /* ④ 우리사주조합기부금 */
    var esopBase = Math.max(0, afterPolHom - specEligible);
    var esopLimit = floorWon(esopBase * 0.30);
    var esopEligible = Math.min(input.esop, esopLimit);

    /* ⑤⑥ 일반기부금 (종교단체 외 / 종교단체) */
    var genBase = Math.max(0, esopBase - esopEligible);
    var generalLimit, nonRelEligible, relEligible;
    if (input.religion > 0) {
      generalLimit = floorWon(genBase * 0.10) + Math.min(floorWon(genBase * 0.20), input.nonReligion);
      nonRelEligible = Math.min(input.nonReligion, generalLimit);
      relEligible = Math.min(input.religion, Math.max(0, generalLimit - nonRelEligible));
    } else {
      generalLimit = floorWon(genBase * 0.30);
      nonRelEligible = Math.min(input.nonReligion, generalLimit);
      relEligible = 0;
    }

    /* 15% / 1천만원 초과분 30% — 특례 → 우리사주 → 종교 외 일반 → 종교 일반 */
    var remaining15 = BRACKET_CAP;
    function bracket(eligible) {
      var at15 = Math.min(eligible, remaining15);
      remaining15 = Math.max(0, remaining15 - at15);
      var at30 = eligible - at15;
      return { at15: at15, at30: at30, credit: floorWon(at15 * 0.15) + floorWon(at30 * 0.30) };
    }
    var specB = bracket(specEligible);
    var esopB = bracket(esopEligible);
    var nonRelB = bracket(nonRelEligible);
    var relB = bracket(relEligible);
    var bracketEligible = specEligible + esopEligible + nonRelEligible + relEligible;
    var bracketCredit = specB.credit + esopB.credit + nonRelB.credit + relB.credit;

    var donationCredit = polCredit + hom.credit + bracketCredit;
    var donationEligible = polEligible + homEligible + specEligible + esopEligible + nonRelEligible + relEligible;
    var donationInput = input.political + homInputTotal + input.special + input.esop +
      input.nonReligion + input.religion;

    var totalCredit = insCredit + donationCredit;
    var totalEligible = insBaseTotal + donationEligible;
    var capped = {
      political: Math.max(0, input.political - polEligible),
      hometown: Math.max(0, homInputTotal - homEligible),
      special: Math.max(0, input.special - specEligible),
      esop: Math.max(0, input.esop - esopEligible),
      nonReligion: Math.max(0, input.nonReligion - nonRelEligible),
      religion: Math.max(0, input.religion - relEligible)
    };
    var cappedCarry = capped.special + capped.nonReligion + capped.religion; // 10년 이월 가능
    var cappedTotal = capped.political + capped.hometown + capped.special + capped.esop +
      capped.nonReligion + capped.religion;
    var insCapped = Math.max(0, input.insGeneral - CAP_INS) + Math.max(0, input.insDisabled - CAP_INS);

    return {
      gross: gross, deduction: deduction, earned: earned,
      ins: {
        genInput: input.insGeneral, genBase: insGenBase, genCredit: insGenCredit,
        disInput: input.insDisabled, disBase: insDisBase, disCredit: insDisCredit,
        credit: insCredit, baseTotal: insBaseTotal
      },
      political: { input: input.political, limit: polLimit, eligible: polEligible, credit: polCredit },
      hometown: {
        inputNormal: input.hometown, inputSpecial: input.hometownDisaster,
        input: homInputTotal, limit: homLimit, eligible: homEligible,
        specialEligible: homSpecialEligible, tier1: hom.tier1, tier2: hom.tier2,
        excessNormal: hom.excessNormal, excessSpecial: hom.excessSpecial, credit: hom.credit
      },
      special: { input: input.special, limit: specLimit, eligible: specEligible, b: specB },
      esop: { input: input.esop, limit: esopLimit, eligible: esopEligible, b: esopB },
      nonReligion: { input: input.nonReligion, eligible: nonRelEligible, b: nonRelB },
      religion: { input: input.religion, eligible: relEligible, b: relB },
      generalLimit: generalLimit,
      bracketEligible: bracketEligible, bracketCredit: bracketCredit,
      donationInput: donationInput, donationEligible: donationEligible, donationCredit: donationCredit,
      totalEligible: totalEligible, totalCredit: totalCredit,
      capped: capped, cappedCarry: cappedCarry, cappedTotal: cappedTotal, insCapped: insCapped
    };
  }

  function readInputs() {
    return {
      gross: num('gross'),
      insGeneral: num('insGeneral'),
      insDisabled: num('insDisabled'),
      political: num('political'),
      hometown: num('hometown'),
      hometownDisaster: num('hometownDisaster'),
      special: num('special'),
      esop: num('esop'),
      nonReligion: num('nonReligion'),
      religion: num('religion')
    };
  }

  /* ── 화면 렌더 ─────────────────────────────────────────────────── */
  function render() {
    var input = readInputs();
    var r = compute(input);
    var withLocal = r.totalCredit * 1.1;

    /* 한도 박스 */
    setText('earnedIncome', won(r.earned));
    setText('earnedDetail', input.gross > 0
      ? '총급여 ' + won(input.gross) + ' − 근로소득공제 ' + won(r.deduction) + ' = 근로소득금액 ' + won(r.earned)
      : '총급여액을 입력하면 근로소득금액(기부금 한도의 기준)이 계산됩니다.');
    setText('limitPolitical', won(r.political.limit));
    setText('limitHometown', won(r.hometown.limit));
    setText('limitGeneral', won(r.generalLimit));
    setText('limitGeneralLabel', input.religion > 0 ? '일반기부금 한도 (종교단체 있음)' : '일반기부금 한도 (종교단체 없음)');
    setText('limitGeneralNote', input.religion > 0
      ? '소득금액×10% + min(소득금액×20%, 종교단체 외 지급액)'
      : '소득금액×30%');
    setText('giftEligibleTotal', won(r.donationEligible));
    setText('giftInputTotal', '기부금 입력 합계 ' + won(r.donationInput));

    /* 결과 히어로 */
    setText('bigCredit', won(r.totalCredit));
    setText('bigSub', '보장성보험료 ' + won(r.ins.credit) + ' + 기부금 ' + won(r.donationCredit) +
      (r.totalCredit > 0 ? ' · 지방소득세 10% 포함 시 약 ' + won(withLocal) : ''));
    setText('miniInsurance', won(r.ins.credit));
    setText('miniDonation', won(r.donationCredit));
    setText('miniDeductible', won(r.totalEligible));

    /* 배지 */
    var badges = [];
    if (input.insGeneral > CAP_INS) badges.push({ cls: 'maybe', text: '일반 보장성보험료 100만원 한도 적용' });
    if (input.insDisabled > CAP_INS) badges.push({ cls: 'maybe', text: '장애인전용 100만원 한도 적용' });
    if (r.political.eligible > POLITICAL_HIGH_FROM) badges.push({ cls: 'ok', text: '정치자금 3천만원 초과 25% 적용' });
    if (r.hometown.eligible > 100000 && r.hometown.eligible <= 200000) badges.push({ cls: 'ok', text: '고향사랑 10~20만원 40% 적용' });
    if (r.hometown.eligible > 200000 && r.hometown.tier2 > 0) badges.push({ cls: 'ok', text: '고향사랑 40% 구간 적용' });
    if (r.hometown.excessSpecial > 0) badges.push({ cls: 'ok', text: '특별재난지역 20만원 초과분 30% 적용' });
    if (r.hometown.input > HOMETOWN_CAP) badges.push({ cls: 'maybe', text: '고향사랑 연 2,000만원 한도 적용' });
    if (r.bracketEligible > BRACKET_CAP) badges.push({ cls: 'ok', text: '기부금 1천만원 초과분 30% 적용' });
    if (r.cappedTotal > 0) badges.push({ cls: 'maybe', text: '기부금 한도 적용 ' + won(r.cappedTotal) });
    if (r.insCapped > 0) badges.push({ cls: 'maybe', text: '보험료 한도 초과 ' + won(r.insCapped) });
    if (r.totalCredit === 0) badges.push({ cls: 'no', text: '세액공제 0원' });
    var badgeBox = el('verdict');
    if (badgeBox) {
      badgeBox.innerHTML = badges.map(function (b) {
        return '<span class="' + b.cls + '">' + b.text + '</span>';
      }).join('');
    }

    /* 상세 표 */
    var body = el('detailBody');
    if (body) {
      var rows = [];
      function row(label, amount, applied, rateText, credit, note, cls) {
        rows.push('<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label +
          '</td><td class="num">' + won(amount) + '</td><td class="num">' + won(applied) +
          '</td><td class="per">' + rateText + (credit === null ? '' : ' · ' + won(credit)) +
          '</td><td class="per">' + note + '</td></tr>');
      }
      var any = false;

      if (input.insGeneral > 0) {
        any = true;
        row('보장성보험료', input.insGeneral, r.ins.genBase, '12%', r.ins.genCredit,
          input.insGeneral > CAP_INS ? '연 100만원 한도 적용' : '연 100만원 한도');
      }
      if (input.insDisabled > 0) {
        any = true;
        row('장애인전용 보장성보험료', input.insDisabled, r.ins.disBase, '15%', r.ins.disCredit,
          input.insDisabled > CAP_INS ? '연 100만원 한도 적용' : '연 100만원 한도 · 장애인 피보험자·수익자');
      }

      if (input.political > 0) {
        any = true;
        var pRate = '100/110';
        if (r.political.eligible > 100000) pRate += '·15%';
        if (r.political.eligible > POLITICAL_HIGH_FROM) pRate += '·25%';
        row('정치자금기부금', input.political, r.political.eligible, pRate, r.political.credit,
          '한도 근로소득금액 100%' + (r.capped.political > 0 ? ' · 한도 적용' : '') + ' · 본인 지출만');
      }

      if (r.hometown.input > 0) {
        any = true;
        var hRate = '100/110';
        if (r.hometown.eligible > 100000) hRate += '·40%';
        if (r.hometown.eligible > 200000) hRate += r.hometown.excessSpecial > 0 ? '·15/30%' : '·15%';
        var hNote = '10만원 이하 100/110';
        if (r.hometown.tier2 > 0) hNote += ' · 10~20만원 40%';
        if (r.hometown.excessNormal > 0) hNote += ' · 20만원 초과 15%';
        if (r.hometown.excessSpecial > 0) hNote += ' · 특별재난 20만원 초과 30%';
        if (r.capped.hometown > 0) hNote += ' · 연 2,000만원 한도 적용';
        row('고향사랑기부금' + (r.hometown.inputSpecial > 0 ? ' (특별재난지역 포함)' : ''),
          r.hometown.input, r.hometown.eligible, hRate, r.hometown.credit, hNote);
      }

      if (input.special > 0) {
        any = true;
        var sRate = r.special.b.at30 > 0 ? (r.special.b.at15 > 0 ? '15/30%' : '30%') : '15%';
        var sNote = '한도 (근로소득금액−정치−고향) 100%';
        if (r.special.b.at30 > 0) sNote += ' · 1천만원 초과분 30%';
        if (r.capped.special > 0) sNote += ' · 한도 초과 ' + won(r.capped.special) + '(10년 이월)';
        row('특례기부금', input.special, r.special.eligible, sRate, r.special.b.credit, sNote);
      }

      if (input.esop > 0) {
        any = true;
        var eRate = r.esop.b.at30 > 0 ? (r.esop.b.at15 > 0 ? '15/30%' : '30%') : '15%';
        var eNote = '한도 (근로소득금액−정치−고향−특례) 30% · 조합원 본인 기부는 제외';
        if (r.esop.b.at30 > 0) eNote += ' · 1천만원 초과분 30%';
        if (r.capped.esop > 0) eNote += ' · 한도 초과 ' + won(r.capped.esop);
        row('우리사주조합기부금', input.esop, r.esop.eligible, eRate, r.esop.b.credit, eNote);
      }

      if (input.nonReligion > 0) {
        any = true;
        var nRate = r.nonReligion.b.at30 > 0 ? (r.nonReligion.b.at15 > 0 ? '15/30%' : '30%') : '15%';
        var nNote = input.religion > 0
          ? '종교단체 있음: 소득금액×10% + min(20%, 종교 외) 한도 · 종교 외 먼저 공제'
          : '종교단체 없음: 소득금액×30% 한도';
        if (r.nonReligion.b.at30 > 0) nNote += ' · 1천만원 초과분 30%';
        if (r.capped.nonReligion > 0) nNote += ' · 한도 초과 ' + won(r.capped.nonReligion) + '(10년 이월)';
        row('일반기부금 (종교단체 외)', input.nonReligion, r.nonReligion.eligible, nRate,
          r.nonReligion.b.credit, nNote);
      }

      if (input.religion > 0) {
        any = true;
        var gRate = r.religion.b.at30 > 0 ? (r.religion.b.at15 > 0 ? '15/30%' : '30%') : '15%';
        var gNote = '종교단체 있음: 한도 = 소득금액×10% + min(소득금액×20%, 종교단체 외 지급액)';
        if (r.religion.b.at30 > 0) gNote += ' · 1천만원 초과분 30%';
        if (r.capped.religion > 0) gNote += ' · 한도 초과 ' + won(r.capped.religion) + '(10년 이월)';
        row('종교단체 기부금', input.religion, r.religion.eligible, gRate, r.religion.b.credit, gNote);
      }

      if (!any) {
        rows.push('<tr><td colspan="5" class="per">금액을 입력하면 항목별 공제대상 금액과 세액이 여기에 표시됩니다.</td></tr>');
      } else {
        rows.push('<tr class="total-row"><td><strong>세액공제 합계</strong></td><td class="num">—</td>' +
          '<td class="num">' + won(r.totalEligible) + '</td><td class="num">' + won(r.totalCredit) +
          '</td><td class="per">지방소득세 10% 포함 약 ' + won(withLocal) + '</td></tr>');
      }
      body.innerHTML = rows.join('');
    }

    /* 안내 문 */
    var note = '계산 기준일 2026-12-19 · 소득세법 제59조의4 제1항·제4항, 시행령 제118조의4, ' +
      '조세특례제한법 제58조·제76조·제88조의4 제13항, 국세청 2026년 연말정산 신고안내 169~172·187~199·214~219쪽. ' +
      '세액공제는 종합소득산출세액을 넘을 수 없습니다.';
    if (r.cappedTotal > 0) {
      note += ' 한도 초과로 공제하지 않은 기부금 ' + won(r.cappedTotal);
      if (r.cappedCarry > 0) note += ' (이 중 특례·일반 ' + won(r.cappedCarry) + '은 10년 이월 가능)';
      note += ' · 정치자금·고향사랑·우리사주 초과분은 이월되지 않습니다.';
    }
    if (r.insCapped > 0) note += ' 보장성보험료는 각 연 100만원을 넘는 금액이 공제 대상에서 빠졌습니다.';
    setText('resultNote', note);
  }

  function setText(id, text) {
    var e = el(id);
    if (e) e.textContent = text;
  }

  /* ── 이벤트 ────────────────────────────────────────────────────── */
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
  window.__donCalc = {
    compute: compute, readInputs: readInputs,
    creditPolitical: creditPolitical, creditHometown: creditHometown,
    earnedIncomeDeduction: earnedIncomeDeduction
  };
})();
