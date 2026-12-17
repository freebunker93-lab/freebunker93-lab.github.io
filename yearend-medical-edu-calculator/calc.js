/* 2026 연말정산 의료비·교육비 세액공제 계산기
   근거: 소득세법 제59조의4 제2항·제3항, 같은 법 시행령 제118조의5·제118조의6,
        국세청 「2026년 원천징수의무자를 위한 연말정산 신고안내」(2026.12.) 173~181쪽
   계산 순서(국세청 안내 173쪽 계산표 그대로):
     의료비 = 총급여액의 3%를 ①그 외 부양가족 → ②본인·6세 이하·65세 이상·장애인·산정특례
              → ③미숙아·선천성이상아 → ④난임시술비 순서로 채우고 남은 금액에 공제율 적용
*/
(function () {
  'use strict';

  var RATE = { general: 0.15, selfGroup: 0.15, preterm: 0.20, infertility: 0.30, edu: 0.15 };
  var CAP_GENERAL = 7000000;   // 그 외 부양가족 의료비 연 700만원
  var CAP_GLASSES = 500000;    // 안경·콘택트렌즈 1명당 연 50만원
  var CAP_POSTNATAL = 2000000; // 산후조리원 출산 1회당 200만원
  var EDU_LIMIT = { preschool: 3000000, school: 3000000, college: 9000000 };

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

  function sel(id, fallback) {
    var e = el(id);
    return e ? e.value : fallback;
  }

  function comma(v) {
    return String(v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ── 의료비 계산 ───────────────────────────────────────────── */
  function medical(input) {
    var L = Math.round(input.gross * 0.03); // 총급여 3% 문턱

    var selfGroup = input.mSelf + input.mChild6 + input.mSenior65 + input.mDisabled + input.mSpecial;
    var general = input.mGeneral;
    var preterm = input.mPreterm;
    var infertility = input.mInfertility;

    // 항목별 한도 적용
    var postnatalCap = CAP_POSTNATAL * input.postnatalBirths;
    var postnatalApplied = Math.min(input.mPostnatal, postnatalCap);
    if (input.postnatalWho === 'self') selfGroup += postnatalApplied;
    else general += postnatalApplied;

    var glassesCap = CAP_GLASSES * input.glassesPersons;
    var glassesApplied = Math.min(input.mGlasses, glassesCap);
    if (input.glassesWho === 'self') selfGroup += glassesApplied;
    else general += glassesApplied;

    // 실손보험금·본인부담상한제 환급금 차감
    var insurance = input.mInsurance;
    var insuranceApplied = 0;
    if (insurance > 0) {
      if (input.insuranceWho === 'self') {
        insuranceApplied = Math.min(insurance, selfGroup);
        selfGroup -= insuranceApplied;
      } else {
        insuranceApplied = Math.min(insurance, general);
        general -= insuranceApplied;
      }
    }

    var totalInput = input.mSelf + input.mChild6 + input.mSenior65 + input.mDisabled + input.mSpecial +
      input.mGeneral + input.mPreterm + input.mInfertility + input.mPostnatal + input.mGlasses;

    // 3% 문턱 배분
    var rem = Math.max(0, L - general);
    var dGeneral = Math.min(Math.max(0, general - L), CAP_GENERAL);
    var shortGeneral = Math.max(0, general - CAP_GENERAL); // 한도 초과분(표시용)
    var dSelf = Math.max(0, selfGroup - rem);
    rem = Math.max(0, rem - selfGroup);
    var dPreterm = Math.max(0, preterm - rem);
    rem = Math.max(0, rem - preterm);
    var dInfertility = Math.max(0, infertility - rem);

    var creditGeneral = dGeneral * RATE.general;
    var creditSelf = dSelf * RATE.selfGroup;
    var creditPreterm = dPreterm * RATE.preterm;
    var creditInfertility = dInfertility * RATE.infertility;

    return {
      threshold: L,
      totalInput: totalInput,
      totalAfterDeduction: Math.max(0, totalInput - insuranceApplied),
      pools: { general: general, selfGroup: selfGroup, preterm: preterm, infertility: infertility },
      deductible: { general: dGeneral, selfGroup: dSelf, preterm: dPreterm, infertility: dInfertility },
      credit: {
        general: creditGeneral, selfGroup: creditSelf, preterm: creditPreterm, infertility: creditInfertility
      },
      creditTotal: creditGeneral + creditSelf + creditPreterm + creditInfertility,
      deductibleTotal: dGeneral + dSelf + dPreterm + dInfertility,
      limitedGeneral: shortGeneral > 0,
      postnatalApplied: postnatalApplied,
      postnatalCap: postnatalCap,
      glassesApplied: glassesApplied,
      glassesCap: glassesCap,
      insuranceApplied: insuranceApplied,
      metThreshold: totalInput - insuranceApplied >= L && L >= 0
    };
  }

  /* ── 교육비 계산 ───────────────────────────────────────────── */
  function education(input) {
    var rows = [];
    function add(key, label, amount, cap, note) {
      if (amount <= 0) return;
      var applied = cap === null ? amount : Math.min(amount, cap);
      rows.push({
        key: key, label: label, input: amount, cap: cap, applied: applied,
        credit: applied * RATE.edu, note: note || '', limited: cap !== null && amount > cap
      });
    }
    add('self', '본인 교육비', input.eSelf, null, '한도 없음 · 대학원·직업능력개발훈련·학자금대출 원리금 포함');
    add('preschool', '취학 전 아동 교육비', input.ePreschool, EDU_LIMIT.preschool * input.ePreschoolN,
      '1명당 연 300만원 한도 · 어린이집·유치원·학원·체육시설');
    add('school', '초·중·고등학생 교육비', input.eSchool, EDU_LIMIT.school * input.eSchoolN,
      '1명당 연 300만원 한도 · 교복 50만원·체험학습비 30만원 포함');
    add('college', '대학생 교육비', input.eCollege, EDU_LIMIT.college * input.eCollegeN,
      '1명당 연 900만원 한도 · 대학원 교육비는 제외');
    add('disabled', '장애인 특수교육비', input.eDisabled, null, '한도 없음 · 직계존속 포함');

    var appliedTotal = rows.reduce(function (s, r) { return s + r.applied; }, 0);
    var creditTotal = rows.reduce(function (s, r) { return s + r.credit; }, 0);
    return { rows: rows, appliedTotal: appliedTotal, creditTotal: creditTotal };
  }

  function readInputs() {
    return {
      gross: num('gross'),
      spouseGross: num('spouseGross'),
      mSelf: num('mSelf'),
      mChild6: num('mChild6'),
      mSenior65: num('mSenior65'),
      mDisabled: num('mDisabled'),
      mSpecial: num('mSpecial'),
      mGeneral: num('mGeneral'),
      mPreterm: num('mPreterm'),
      mInfertility: num('mInfertility'),
      mPostnatal: num('mPostnatal'),
      postnatalBirths: parseInt(sel('postnatalBirths', '1'), 10) || 1,
      postnatalWho: sel('postnatalWho', 'self'),
      mGlasses: num('mGlasses'),
      glassesPersons: parseInt(sel('glassesPersons', '1'), 10) || 1,
      glassesWho: sel('glassesWho', 'self'),
      mInsurance: num('mInsurance'),
      insuranceWho: sel('insuranceWho', 'self'),
      eSelf: num('eSelf'),
      ePreschool: num('ePreschool'),
      ePreschoolN: parseInt(sel('ePreschoolN', '1'), 10) || 1,
      eSchool: num('eSchool'),
      eSchoolN: parseInt(sel('eSchoolN', '1'), 10) || 1,
      eCollege: num('eCollege'),
      eCollegeN: parseInt(sel('eCollegeN', '1'), 10) || 1,
      eDisabled: num('eDisabled')
    };
  }

  /* ── 맞벌이 몰아주기 비교 ──────────────────────────────────── */
  function splitting(input, med) {
    var spouse = input.spouseGross;
    if (spouse <= 0) return null;
    var L1 = Math.round(input.gross * 0.03);
    var L2 = Math.round(spouse * 0.03);
    var general = med.pools.general;      // 부양가족 몫(그 외 부양가족)
    var selfGroup = med.pools.selfGroup;  // 본인 몫(본인·6세 이하·65세 이상·장애인·산정특례)

    // A안: 본인이 부양가족 몫까지 공제
    var aGeneral = Math.min(Math.max(0, general - L1), CAP_GENERAL);
    var aSelf = Math.max(0, selfGroup - Math.max(0, L1 - general));
    // B안: 배우자가 부양가족 몫을 공제(배우자 본인 의료비는 0으로 가정)
    var bGeneral = Math.min(Math.max(0, general - L2), CAP_GENERAL);
    var bSelf = Math.max(0, selfGroup - L1);

    var fixed = med.credit.preterm + med.credit.infertility;
    var creditA = aGeneral * RATE.general + aSelf * RATE.selfGroup + fixed;
    var creditB = bGeneral * RATE.general + bSelf * RATE.selfGroup + fixed;
    return {
      spouseGross: spouse, L1: L1, L2: L2,
      creditA: creditA, creditB: creditB,
      diff: creditA - creditB,
      winner: creditA === creditB ? 'same' : (creditA > creditB ? 'self' : 'spouse')
    };
  }

  /* ── 화면 렌더 ─────────────────────────────────────────────── */
  function render() {
    var input = readInputs();
    var med = medical(input);
    var edu = education(input);
    var totalCredit = med.creditTotal + edu.creditTotal;
    var withLocal = totalCredit * 1.1;
    var split = splitting(input, med);

    // 문턱 막대
    var barMax = Math.max(med.threshold, med.totalInput, 1);
    var barThresholdPct = Math.round((med.threshold / barMax) * 1000) / 10;
    var barTotalPct = Math.round((med.totalInput / barMax) * 1000) / 10;
    setText('thresholdAmount', won(med.threshold));
    setText('thresholdNote', med.threshold > 0
      ? '총급여 ' + won(input.gross) + ' × 3%'
      : '총급여액을 입력하면 문턱이 계산됩니다');
    var barFill = el('barThreshold');
    if (barFill) barFill.style.width = (med.threshold > 0 ? barThresholdPct : 0) + '%';
    var barMed = el('barMedical');
    if (barMed) barMed.style.width = (med.totalInput > 0 ? barTotalPct : 0) + '%';
    setText('barMedicalLabel', '의료비 ' + won(med.totalInput));
    var stateText;
    if (input.gross <= 0) stateText = '총급여액을 먼저 입력하세요.';
    else if (med.totalInput === 0) stateText = '의료비를 입력하면 문턱 초과분이 계산됩니다.';
    else if (med.metThreshold) stateText = '문턱 초과 — ' + won(med.totalInput - med.threshold) + '부터 공제 대상입니다.';
    else stateText = '문턱 미달 — ' + won(med.threshold - med.totalInput) + '만 더 지출해야 공제가 시작됩니다.';
    setText('barState', stateText);
    var barStateEl = el('barState');
    if (barStateEl) barStateEl.className = 'bar-state ' + (input.gross > 0 && med.metThreshold ? 'ok' : 'muted');

    // 결과 히어로
    setText('bigCredit', won(totalCredit));
    setText('bigSub', '의료비 ' + won(med.creditTotal) + ' + 교육비 ' + won(edu.creditTotal) +
      (totalCredit > 0 ? ' · 지방소득세 10% 포함 시 약 ' + won(withLocal) : ''));
    setText('miniMedical', won(med.creditTotal));
    setText('miniEdu', won(edu.creditTotal));
    setText('miniDeductible', won(med.deductibleTotal + edu.appliedTotal));

    // 배지
    var badges = [];
    if (input.gross > 0) {
      badges.push({ cls: med.metThreshold && med.totalInput > 0 ? 'ok' : 'maybe',
        text: med.totalInput > 0
          ? (med.metThreshold ? '의료비 문턱 초과' : '의료비 문턱 미달')
          : '의료비 미입력' });
    }
    if (med.limitedGeneral) badges.push({ cls: 'maybe', text: '부양가족 의료비 700만원 한도 적용' });
    if (med.pools.infertility > 0) badges.push({ cls: 'ok', text: '난임시술비 30% 적용' });
    if (med.pools.preterm > 0) badges.push({ cls: 'ok', text: '미숙아·선천성이상아 20% 적용' });
    if (med.insuranceApplied > 0) badges.push({ cls: 'no', text: '실손보험금 ' + won(med.insuranceApplied) + ' 차감' });
    if (edu.rows.some(function (r) { return r.limited; })) badges.push({ cls: 'maybe', text: '교육비 1명당 한도 적용' });
    if (totalCredit === 0) badges.push({ cls: 'no', text: '세액공제 0원' });
    var badgeBox = el('verdict');
    if (badgeBox) {
      badgeBox.innerHTML = badges.map(function (b) {
        return '<span class="' + b.cls + '">' + b.text + '</span>';
      }).join('');
    }

    // 상세 표
    var body = el('detailBody');
    if (body) {
      var rows = [];
      function row(label, amount, applied, rate, note, cls) {
        rows.push('<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label +
          '</td><td class="num">' + won(amount) + '</td><td class="num">' + won(applied) +
          '</td><td class="per">' + (rate === 0 ? '—' : (rate * 100).toFixed(0) + '% · ' + won(applied * rate)) +
          '</td><td class="per">' + note + '</td></tr>');
      }
      if (input.gross > 0) {
        rows.push('<tr class="total-row"><td colspan="5">의료비 — 총급여 3% 문턱 ' + won(med.threshold) + '</td></tr>');
      }
      if (med.pools.general > 0) {
        row('그 외 부양가족 의료비', med.pools.general, med.deductible.general, RATE.general,
          med.limitedGeneral ? '연 700만원 한도 적용' : '문턱 초과분', '');
      }
      if (med.pools.selfGroup > 0) {
        row('본인·6세 이하·65세 이상·장애인·산정특례', med.pools.selfGroup, med.deductible.selfGroup,
          RATE.selfGroup, '한도 없음', '');
      }
      if (med.pools.preterm > 0) {
        row('미숙아·선천성이상아 의료비', med.pools.preterm, med.deductible.preterm, RATE.preterm, '한도 없음', '');
      }
      if (med.pools.infertility > 0) {
        row('난임시술비', med.pools.infertility, med.deductible.infertility, RATE.infertility, '한도 없음', '');
      }
      if (med.creditTotal > 0) {
        row('<strong>의료비 세액공제 소계</strong>', med.totalAfterDeduction, med.deductibleTotal, 0,
          '위 항목의 공제액 합계 ' + won(med.creditTotal), 'total-row');
      }
      if (edu.rows.length > 0) {
        rows.push('<tr class="total-row"><td colspan="5">교육비 — 공제율 15%</td></tr>');
        edu.rows.forEach(function (r) {
          row(r.label, r.input, r.applied, RATE.edu, (r.limited ? '한도 적용 · ' : '') + r.note, '');
        });
        row('<strong>교육비 세액공제 소계</strong>', edu.rows.reduce(function (s, r) { return s + r.input; }, 0),
          edu.appliedTotal, 0, '공제액 합계 ' + won(edu.creditTotal), 'total-row');
      }
      rows.push('<tr class="total-row"><td><strong>세액공제 합계</strong></td><td class="num">—</td><td class="num">' +
        won(med.deductibleTotal + edu.appliedTotal) + '</td><td class="num">' + won(totalCredit) +
        '</td><td class="per">지방소득세 포함 약 ' + won(withLocal) + '</td></tr>');
      body.innerHTML = rows.join('');
    }

    // 몰아주기 박스
    var splitBox = el('splitBox');
    if (splitBox) {
      if (!split) {
        splitBox.innerHTML = '<p class="split-empty">배우자 총급여액을 입력하면 부부 중 누가 공제받는 것이 유리한지 비교합니다. ' +
          '교육비는 공제율이 같아 차이가 없고, 의료비는 총급여 3% 문턱 때문에 차이가 납니다.</p>';
      } else {
        var msg;
        if (split.winner === 'self') {
          msg = '<strong>본인이 공제받는 쪽이 ' + won(Math.abs(split.diff)) + ' 유리</strong>';
        } else if (split.winner === 'spouse') {
          msg = '<strong>배우자가 공제받는 쪽이 ' + won(Math.abs(split.diff)) + ' 유리</strong>';
        } else {
          msg = '<strong>어느 쪽이 공제해도 금액이 같습니다</strong>';
        }
        splitBox.innerHTML =
          '<div class="split-grid">' +
          '<div class="split-card"><div class="k">본인 공제 (총급여 ' + won(input.gross) + ' · 문턱 ' + won(split.L1) + ')</div>' +
          '<div class="v">의료비 공제 ' + won(split.creditA) + '</div></div>' +
          '<div class="split-card"><div class="k">배우자 공제 (총급여 ' + won(split.spouseGross) + ' · 문턱 ' + won(split.L2) + ')</div>' +
          '<div class="v">의료비 공제 ' + won(split.creditB) + '</div></div>' +
          '</div>' +
          '<p class="split-msg">' + msg + '</p>' +
          '<p class="split-note">부양가족 의료비(그 외 부양가족 몫)만 옮겨 계산했습니다. 본인·6세 이하·65세 이상·장애인·산정특례 의료비는 각자만 공제할 수 있고, ' +
          '자녀를 기본공제받는 사람만 그 자녀의 의료비·교육비를 공제할 수 있습니다. 기본공제·자녀세액공제 이동 효과는 포함하지 않았습니다.</p>';
      }
    }

    setText('resultNote', '계산 기준일 2026-12-18 · 소득세법 제59조의4, 시행령 제118조의5·제118조의6, ' +
      '국세청 2026년 연말정산 신고안내(173~181쪽). 세액공제는 산출세액을 넘을 수 없습니다.');
  }

  function setText(id, text) {
    var e = el(id);
    if (e) e.textContent = text;
  }

  /* ── 이벤트 ────────────────────────────────────────────────── */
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
    var selects = document.querySelectorAll('select');
    Array.prototype.forEach.call(selects, function (s) {
      s.addEventListener('change', render);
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
  window.__mdCalc = { medical: medical, education: education, readInputs: readInputs, splitting: splitting };
})();
