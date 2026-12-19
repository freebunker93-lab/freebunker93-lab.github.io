/* 2026 연말정산 인적공제·부양가족 & 자녀세액공제 판정 계산기
   근거(1차 출처, 확인일 2026-12-20):
     - 소득세법 제50조(기본공제) [법률 제21221호, 시행 2026. 1. 1.]
       · 본인·배우자·생계를 같이하는 부양가족 1명당 연 150만원
       · 직계존속 60세 이상(1966.12.31. 이전 출생), 직계비속·동거입양자 20세 이하(2006.1.1. 이후 출생),
         형제자매 20세 이하 또는 60세 이상, 국민기초생활보장법상 수급자, 6개월 이상 직접 양육한 위탁아동
       · 소득 요건: 연간 소득금액 합계액 100만원 이하(근로소득만 있는 경우 총급여 500만원 이하)
     - 소득세법 제51조(추가공제): 경로우대(70세 이상, 1956.12.31. 이전 출생) 100만원,
       장애인(나이 요건 없음) 200만원, 부녀자 50만원(종합소득금액 3천만원 이하,
       배우자 있는 여성 또는 배우자 없는 여성 세대주로서 기본공제대상 부양가족 있음),
       한부모 100만원(배우자 없는 근로자로서 기본공제대상 직계비속 또는 입양자 있음, 부녀자와 중복 시 한부모 우선)
       · 경로우대와 장애인 추가공제는 중복 가능(국세상담 Q&A)
     - 소득세법 제53조(공제 판정 시기): 12월 31일 현재, 과세기간 종료일 전 사망·치유는 그 전날 상황.
       나이 요건은 과세기간 중에 해당 나이에 해당되는 날이 있으면 공제대상자로 봄
       · "20세 이하" = 20세가 되는 날과 이전 기간(법제처 22-0472)
       · 인적공제 합계액이 종합소득금액(총급여 − 근로소득공제)을 초과하면 초과분은 없는 것으로 함
     - 소득세법 제47조(근로소득공제): 500만 이하 70% · 1,500만 이하 40% · 4,500만 이하 15% ·
       1억 이하 5% · 1억 초과 2%, 연 2,000만원 한도
     - 소득세법 제59조의2(자녀세액공제) [법률 제21548호, 2026. 4. 21. 개정]
       · 제1항 본문: 기본공제대상 자녀(입양자·위탁아동 포함) 및 손자녀 중 13세 이상 → 1명 25만원,
         2명 55만원, 3명 이상 55만원 + 2명 초과 1명당 40만원
       · 부칙 제2조 제2항: 2026년 9세 이상 · 2027년 10세 이상 · 2028년 11세 이상 · 2029년 12세 이상
       · 부칙 제2조 제3항: 2017.1.1.~2017.12.31. 출생 자녀·손자녀에는 제2항 미적용
         → 2026년 귀속 대상은 2016.12.31. 이전 출생(2017년생 제외)
       · 제3항: 해당 과세기간에 출산하거나 입양 신고한 공제대상자녀 → 첫째 30만원, 둘째 50만원,
         셋째 이상 70만원(나이 순서와 관계없이 출산·입양 신고 순서 기준, 가족관계등록부 기준)
     - 조세특례제한법 제92조(혼인에 대한 세액공제) [법률 제21467호, 시행 2026. 9. 18.]
       · 2026년 12월 31일 이전 혼인신고 거주자: 혼인신고를 한 날이 속하는 과세기간에
         생애 1회 50만원(인별 기준) 세액공제 · 제출서류: 혼인관계증명서
     - 국세청 「원천징수의무자를 위한 2026년 연말정산 신고안내」(2026. 12.)
       6~7쪽(개정세법 요약·세액계산 흐름), 12쪽(과다공제 유형), 94~101쪽(인적공제),
       162~164쪽(혼인세액공제·자녀세액공제), 400~403쪽(첨부서류)
     - 국세청 보도참고자료(2026. 12. 16.) · 국세상담 Q&A(자녀세액공제·경로우대자 공제)
*/
(function () {
  'use strict';

  var BASIC_PER = 1500000;              // 기본공제 1명당 150만원 (소득세법 §50)
  var SENIOR_BIRTH_MAX = 1956;          // 경로우대 70세 이상: 1956.12.31. 이전 출생
  var ELDER_BIRTH_MAX = 1966;           // 직계존속 60세 이상: 1966.12.31. 이전 출생
  var CHILD_BIRTH_MIN = 2006;           // 직계비속 20세 이하: 2006.1.1. 이후 출생
  var CHILD_CREDIT_BIRTH_MAX = 2016;    // 2026년 귀속 자녀세액공제: 2016.12.31. 이전 출생(2017년생 제외)
  var SENIOR_ADD = 1000000;             // 경로우대 100만원
  var DISABLED_ADD = 2000000;           // 장애인 200만원
  var WOMAN_ADD = 500000;               // 부녀자 50만원
  var SINGLE_ADD = 1000000;             // 한부모 100만원
  var WOMAN_INCOME_LIMIT = 30000000;    // 부녀자: 종합소득금액 3천만원 이하
  var MARRIAGE_CREDIT = 500000;         // 혼인세액공제 50만원(인별)
  var LOCAL_RATE = 0.10;                // 지방소득세 10%
  var MAX_MEMBERS = 12;

  var REL_LABEL = {
    spouse: '배우자',
    parent: '직계존속(부모·조부모·장인·장모)',
    child: '직계비속·동거입양자(자녀·손자녀)',
    sibling: '형제자매',
    recipient: '기초생활수급자',
    foster: '위탁아동'
  };
  var REL_SHORT = {
    spouse: '배우자',
    parent: '직계존속',
    child: '직계비속',
    sibling: '형제자매',
    recipient: '수급자',
    foster: '위탁아동'
  };

  var BRACKETS = [
    { rate: 0.06, label: '1,400만원 이하' },
    { rate: 0.15, label: '1,400만원 초과 ~ 5,000만원' },
    { rate: 0.24, label: '5,000만원 초과 ~ 8,800만원' },
    { rate: 0.35, label: '8,800만원 초과 ~ 1.5억원' },
    { rate: 0.38, label: '1.5억원 초과 ~ 3억원' },
    { rate: 0.40, label: '3억원 초과 ~ 5억원' },
    { rate: 0.42, label: '5억원 초과 ~ 10억원' },
    { rate: 0.45, label: '10억원 초과' }
  ];

  function floorWon(n) { return Math.floor((n || 0) + 1e-7); }

  function won(n) {
    var v = Math.round(n || 0);
    var sign = v < 0 ? '-' : '';
    return sign + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function manwon(n) {
    return (Math.round((n || 0) / 10000)).toLocaleString('ko-KR') + '만원';
  }

  function comma(v) {
    return String(v).replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function toInt(v, dflt) {
    var n = parseInt(String(v == null ? '' : v).replace(/[^0-9-]/g, ''), 10);
    return isNaN(n) ? (dflt || 0) : n;
  }

  function clampInt(v, lo, hi) {
    var n = toInt(v, lo);
    if (n < lo) n = lo;
    if (n > hi) n = hi;
    return n;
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

  /* ── 자녀세액공제 기본공제 금액 (소득세법 제59조의2 제1항) ─────────── */
  function childCreditAmount(n) {
    if (!n || n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + (n - 2) * 400000;
  }

  /* ── 출산·입양 세액공제 1명당 금액 (제59조의2 제3항) ──────────────── */
  function birthCreditAmount(rank) {
    if (rank === 1) return 300000;
    if (rank === 2) return 500000;
    return 700000;
  }

  /* ── 부양가족 1명 판정 ─────────────────────────────────────────── */
  function evaluateMember(m) {
    m = m || {};
    var relation = REL_LABEL[m.relation] ? m.relation : 'child';
    var birth = toInt(m.birth, 0);
    var age = birth > 0 ? (2026 - birth) : null;
    var disabled = !!m.disabled;
    var incomeOk = m.incomeOk !== 'over';
    var live = m.live !== 'no';
    var basicOk = true;
    var reasons = [];

    // 1) 소득 요건: 연간 소득금액 100만원(근로소득만 있으면 총급여 500만원) 이하
    if (!incomeOk) {
      basicOk = false;
      reasons.push('연간 소득금액이 100만원(근로소득만 있으면 총급여 500만원)을 넘어 기본공제 대상이 아닙니다');
    }
    // 2) 생계(동거)·양육 요건
    if (!live && (relation === 'sibling' || relation === 'recipient' || relation === 'foster')) {
      basicOk = false;
      reasons.push(relation === 'foster'
        ? '위탁아동은 해당 과세기간에 6개월 이상 직접 양육해야 합니다'
        : '생계를 같이하지 않아 부양가족에 해당하지 않습니다');
    }
    // 3) 나이 요건 (장애인은 나이 요건 없음)
    var ageOk = true;
    if (!disabled) {
      if (relation === 'parent') ageOk = birth > 0 && birth <= ELDER_BIRTH_MAX;
      else if (relation === 'child') ageOk = birth > 0 && birth >= CHILD_BIRTH_MIN;
      else if (relation === 'sibling') ageOk = birth > 0 && (birth >= CHILD_BIRTH_MIN || birth <= ELDER_BIRTH_MAX);
      else if (relation === 'foster') ageOk = birth > 0 && birth >= CHILD_BIRTH_MIN;
    }
    if (!ageOk) {
      basicOk = false;
      if (relation === 'parent') reasons.push('직계존속은 2026년 기준 60세 이상(1966년 12월 31일 이전 출생)이어야 합니다');
      else if (relation === 'child') reasons.push('직계비속·동거입양자는 2026년 기준 20세 이하(2006년 1월 1일 이후 출생)여야 합니다');
      else if (relation === 'sibling') reasons.push('형제자매는 20세 이하(2006년 이후 출생) 또는 60세 이상(1966년 이전 출생)이어야 합니다');
      else if (relation === 'foster') reasons.push('위탁아동은 20세 이하(2006년 이후 출생, 보호기간 연장 시 포함)여야 합니다');
    }
    if (birth <= 0) {
      basicOk = false;
      reasons.push('출생연도를 입력하세요');
    }

    var basic = basicOk ? BASIC_PER : 0;
    var seniorAdd = (basicOk && birth <= SENIOR_BIRTH_MAX) ? SENIOR_ADD : 0;
    var disabledAdd = (basicOk && disabled) ? DISABLED_ADD : 0;
    var add = seniorAdd + disabledAdd;

    var okReason = '';
    if (basicOk) {
      if (disabled) okReason = '기본공제 대상 · 장애인(나이 요건 없음)';
      else if (relation === 'spouse') okReason = '기본공제 대상 · 배우자(나이 요건 없음)';
      else if (relation === 'parent') okReason = '기본공제 대상 · 60세 이상 충족';
      else if (relation === 'child') okReason = '기본공제 대상 · 20세 이하 충족';
      else if (relation === 'sibling') okReason = '기본공제 대상 · 형제자매 나이 요건 충족';
      else if (relation === 'recipient') okReason = '기본공제 대상 · 기초생활수급자(나이 요건 없음)';
      else if (relation === 'foster') okReason = '기본공제 대상 · 위탁아동 6개월 이상 양육';
      if (seniorAdd) okReason += ' · 경로우대 70세 이상';
      if (disabledAdd) okReason += ' · 장애인 추가공제';
    }
    return {
      relation: relation,
      relLabel: REL_LABEL[relation],
      relShort: REL_SHORT[relation],
      birth: birth,
      age: age,
      disabled: disabled,
      incomeOk: incomeOk,
      live: live,
      ok: basicOk,
      basic: basic,
      seniorAdd: seniorAdd,
      disabledAdd: disabledAdd,
      add: add,
      reason: basicOk ? okReason : reasons.join(' / '),
      isChildLine: relation === 'child' || relation === 'foster'
    };
  }

  /* ── 전체 계산 ─────────────────────────────────────────────────── */
  function compute(inp) {
    inp = inp || {};
    var gross = Math.max(0, toInt(inp.gross, 0));
    var otherIncome = Math.max(0, toInt(inp.otherIncome, 0));
    var deduction = earnedIncomeDeduction(gross);
    var earnedIncome = Math.max(0, gross - deduction);
    var totalIncome = earnedIncome + otherIncome; // 추정 종합소득금액 = 인적공제 한도

    var rawMembers = (inp.members || []).slice(0, MAX_MEMBERS);
    var rows = rawMembers.map(evaluateMember);
    var eligible = rows.filter(function (r) { return r.ok; });
    var eligibleCount = eligible.length;

    var basicCount = 1 + eligibleCount;               // 본인 포함
    var basicTotal = BASIC_PER * basicCount;
    var familySenior = eligible.reduce(function (s, r) { return s + r.seniorAdd; }, 0);
    var familyDisabled = eligible.reduce(function (s, r) { return s + r.disabledAdd; }, 0);
    var familyAdd = familySenior + familyDisabled;

    var selfBirth = toInt(inp.selfBirth, 0);
    var selfSenior = (selfBirth > 0 && selfBirth <= SENIOR_BIRTH_MAX) ? SENIOR_ADD : 0;
    var selfNote = selfSenior ? '본인 70세 이상(1956년 12월 31일 이전 출생) 경로우대 100만원' : '';

    // 부녀자·한부모 추가공제 (거주자 본인 기준)
    var isWoman = inp.gender === 'f';
    var spouse = inp.spouse || 'yes';
    var head = inp.head === 'yes';
    var hasEligibleChild = eligible.some(function (r) { return r.relation === 'child'; });
    var womanEligible = false;
    if (isWoman && totalIncome <= WOMAN_INCOME_LIMIT) {
      if (spouse === 'yes' || spouse === 'dead') womanEligible = true;
      else if (spouse === 'no' && head && eligibleCount >= 1) womanEligible = true;
    }
    var singleEligible = (spouse === 'no' && hasEligibleChild);
    var singleApplied = singleEligible ? SINGLE_ADD : 0;
    var womanApplied = (womanEligible && !singleEligible) ? WOMAN_ADD : 0;
    var workerAdd = singleApplied + womanApplied;

    var rawTotal = basicTotal + familyAdd + selfSenior + workerAdd;
    var applied = Math.min(rawTotal, totalIncome);
    var excess = rawTotal - applied;

    // 자녀세액공제 (2026년 귀속: 2016.12.31. 이전 출생, 2017년생 제외)
    var childLine = rows.filter(function (r) { return r.isChildLine; });
    var creditKids = childLine.filter(function (r) { return r.ok && r.birth <= CHILD_CREDIT_BIRTH_MAX; });
    var childCount = creditKids.length;
    var childCredit = childCreditAmount(childCount);
    var kidExcluded = [];
    childLine.forEach(function (r) {
      if (!r.ok) {
        kidExcluded.push({ label: r.relShort + ' · ' + r.birth + '년생', reason: '기본공제 대상이 아니어서 자녀세액공제도 받을 수 없습니다 — ' + r.reason });
      } else if (r.birth > CHILD_CREDIT_BIRTH_MAX) {
        if (r.birth === 2017) {
          kidExcluded.push({ label: r.relShort + ' · 2017년생', reason: '2017년생은 2026년 귀속 자녀세액공제에서 제외됩니다(아동수당 수급, 13세가 되는 2030년 귀속분부터 다시 대상). 기본공제 150만원은 받을 수 있습니다.' });
        } else {
          kidExcluded.push({ label: r.relShort + ' · ' + r.birth + '년생', reason: '2026년 기준 9세 미만 — 자녀세액공제 대상이 아닙니다. 기본공제 150만원은 받을 수 있습니다.' });
        }
      }
    });

    // 출산·입양 세액공제
    var birthNew = clampInt(inp.birthNew, 0, 10);
    var birthPrev = clampInt(inp.birthPrev, 0, 15);
    var birthItems = [];
    for (var k = 1; k <= birthNew; k++) {
      var rank = birthPrev + k;
      birthItems.push({ rank: rank, amount: birthCreditAmount(rank) });
    }
    var birthCredit = birthItems.reduce(function (s, x) { return s + x.amount; }, 0);

    // 혼인세액공제
    var married = inp.married === 'yes';
    var marriageMe = (married && inp.marriageMe !== 'no') ? MARRIAGE_CREDIT : 0;
    var marriageSpouse = (married && inp.marriageSpouse === 'yes') ? MARRIAGE_CREDIT : 0;
    var marriageCredit = marriageMe + marriageSpouse;

    var creditsTotal = childCredit + birthCredit + marriageCredit;

    var brackets = BRACKETS.map(function (b) {
      var dedSaving = floorWon(applied * b.rate);
      var creditSaving = creditsTotal;
      var local = floorWon((dedSaving + creditSaving) * LOCAL_RATE);
      return {
        rate: b.rate,
        label: b.label,
        dedSaving: dedSaving,
        creditSaving: creditSaving,
        local: local,
        total: dedSaving + creditSaving + local
      };
    });

    return {
      gross: gross,
      otherIncome: otherIncome,
      deduction: deduction,
      earnedIncome: earnedIncome,
      totalIncome: totalIncome,
      rows: rows,
      eligibleCount: eligibleCount,
      basicCount: basicCount,
      basicTotal: basicTotal,
      familySenior: familySenior,
      familyDisabled: familyDisabled,
      familyAdd: familyAdd,
      selfSenior: selfSenior,
      selfNote: selfNote,
      womanEligible: womanEligible,
      womanApplied: womanApplied,
      singleEligible: singleEligible,
      singleApplied: singleApplied,
      workerAdd: workerAdd,
      rawTotal: rawTotal,
      applied: applied,
      excess: excess,
      kid: {
        count: childCount,
        credit: childCredit,
        eligible: creditKids,
        excluded: kidExcluded
      },
      birth: {
        newCount: birthNew,
        prevCount: birthPrev,
        items: birthItems,
        credit: birthCredit
      },
      marriage: {
        married: married,
        me: marriageMe,
        spouse: marriageSpouse,
        credit: marriageCredit
      },
      creditsTotal: creditsTotal,
      brackets: brackets
    };
  }

  /* ── DOM ───────────────────────────────────────────────────────── */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var DEFAULT_MEMBERS = [
    { relation: 'spouse', birth: 1985, disabled: false, incomeOk: 'ok', live: 'yes' },
    { relation: 'child', birth: 2014, disabled: false, incomeOk: 'ok', live: 'yes' },
    { relation: 'child', birth: 2018, disabled: false, incomeOk: 'ok', live: 'yes' },
    { relation: 'parent', birth: 1960, disabled: false, incomeOk: 'ok', live: 'yes' },
    { relation: 'parent', birth: 1954, disabled: false, incomeOk: 'ok', live: 'yes' }
  ];

  function memberRowHtml(m) {
    var relOpts = Object.keys(REL_LABEL).map(function (k) {
      return '<option value="' + k + '"' + (m.relation === k ? ' selected' : '') + '>' + esc(REL_LABEL[k]) + '</option>';
    }).join('');
    return '<div class="member">' +
      '<div class="m-field"><label class="lbl">관계</label><select class="m-rel" aria-label="관계">' + relOpts + '</select></div>' +
      '<div class="m-field"><label class="lbl">출생연도</label><input class="m-birth" type="number" inputmode="numeric" min="1920" max="2026" value="' + (m.birth || '') + '" aria-label="출생연도" /></div>' +
      '<div class="m-field m-chk"><label><input type="checkbox" class="m-dis"' + (m.disabled ? ' checked' : '') + ' /> 장애인</label></div>' +
      '<div class="m-field"><label class="lbl">소득 요건</label><select class="m-income" aria-label="소득 요건">' +
        '<option value="ok"' + (m.incomeOk !== 'over' ? ' selected' : '') + '>100만원 이하</option>' +
        '<option value="over"' + (m.incomeOk === 'over' ? ' selected' : '') + '>100만원 초과</option></select></div>' +
      '<div class="m-field"><label class="lbl">생계·양육</label><select class="m-live" aria-label="생계를 같이 하는지">' +
        '<option value="yes"' + (m.live !== 'no' ? ' selected' : '') + '>같이 함</option>' +
        '<option value="no"' + (m.live === 'no' ? ' selected' : '') + '>별거·안 함</option></select></div>' +
      '<button type="button" class="m-del" aria-label="부양가족 삭제" title="삭제">×</button>' +
      '</div>';
  }

  function readMembers() {
    var list = el('members');
    if (!list) return [];
    return Array.prototype.map.call(list.querySelectorAll('.member'), function (row) {
      return {
        relation: row.querySelector('.m-rel').value,
        birth: toInt(row.querySelector('.m-birth').value, 0),
        disabled: row.querySelector('.m-dis').checked,
        incomeOk: row.querySelector('.m-income').value,
        live: row.querySelector('.m-live').value
      };
    });
  }

  function readAll() {
    return {
      gross: toInt(el('gross').value, 0),
      otherIncome: toInt(el('otherIncome').value, 0),
      selfBirth: toInt(el('selfBirth').value, 0),
      gender: el('gender').value,
      spouse: el('spouse').value,
      head: el('head').value,
      members: readMembers(),
      birthNew: toInt(el('birthNew').value, 0),
      birthPrev: toInt(el('birthPrev').value, 0),
      married: el('married').value,
      marriageMe: el('marriageMe').value,
      marriageSpouse: el('marriageSpouse').value
    };
  }

  function renderDeduction(inp, r) {
    el('bigDeduction').textContent = won(r.applied);
    var sub = '기본공제 ' + won(r.basicTotal) + ' + 추가공제 ' + won(r.familyAdd + r.selfSenior + r.workerAdd) +
      ' · 공제대상 ' + r.basicCount + '명(본인 포함)';
    el('bigDeductionSub').textContent = sub;
    el('miniCount').textContent = r.basicCount + '명';
    el('miniBasic').textContent = won(r.basicTotal);
    el('miniAdd').textContent = won(r.familyAdd + r.selfSenior + r.workerAdd);
    el('miniApplied').textContent = won(r.applied);

    el('limitValue').textContent = won(r.totalIncome);
    var ld = el('limitDetail');
    if (r.rawTotal > 0 && r.excess > 0) {
      ld.className = 'limit-detail warn';
      ld.textContent = '인적공제 합계 ' + won(r.rawTotal) + '이 종합소득금액 ' + won(r.totalIncome) +
        '을 넘어 초과분 ' + won(r.excess) + '은 없는 것으로 봅니다(소득세법 제53조, 신고안내 100쪽).';
    } else if (r.gross > 0) {
      ld.className = 'limit-detail ok';
      ld.textContent = '인적공제 합계 ' + won(r.rawTotal) + '이 종합소득금액(한도) ' + won(r.totalIncome) + ' 이내입니다.';
    } else {
      ld.className = 'limit-detail';
      ld.textContent = '총급여액을 입력하면 근로소득금액(인적공제 한도)이 계산됩니다.';
    }
    el('cellEarned').textContent = won(r.earnedIncome);
    el('cellDed').textContent = won(r.deduction);
    el('cellRaw').textContent = won(r.rawTotal);
    el('cellApplied').textContent = won(r.applied);

    // 판정 요약 문장
    var v = el('verdictDeduction');
    var failRows = r.rows.filter(function (x) { return !x.ok; });
    var lines = [];
    if (r.gross <= 0) {
      v.className = 'verdict warn';
      lines.push('<strong>총급여액을 입력하세요</strong>총급여액이 0이면 근로소득금액과 인적공제 한도가 0으로 계산됩니다.');
    } else {
      v.className = failRows.length ? 'verdict warn' : 'verdict ok';
      if (r.rows.length === 0) {
        lines.push('<strong>입력한 부양가족이 없습니다</strong>본인 기본공제 150만원만 적용됩니다. 아래 "부양가족 추가"로 배우자·자녀·부모님을 넣어 보세요.');
      } else if (failRows.length === 0) {
        lines.push('<strong>부양가족 ' + r.rows.length + '명 모두 기본공제 대상입니다</strong>본인을 포함해 ' + r.basicCount + '명 · 기본공제 ' +
          won(r.basicTotal) + ' + 추가공제 ' + won(r.familyAdd + r.selfSenior + r.workerAdd) + ' = 인적공제 ' + won(r.applied) +
          '입니다(한도 ' + won(r.totalIncome) + ' 이내).');
      } else {
        lines.push('<strong>부양가족 ' + r.rows.length + '명 중 ' + r.eligibleCount + '명이 기본공제 대상입니다</strong>제외된 ' +
          failRows.length + '명은 아래 판정 사유를 확인하세요. 공제대상 인원은 본인 포함 ' + r.basicCount + '명입니다.');
      }
      if (r.workerAdd > 0) {
        if (r.singleApplied > 0) lines.push('한부모 추가공제 100만원 적용(부녀자 공제와 겹치면 한부모 공제 우선).');
        if (r.womanApplied > 0) lines.push('부녀자 추가공제 50만원 적용(여성·종합소득금액 3천만원 이하·요건 충족).');
      }
      if (r.selfSenior > 0) lines.push('본인 경로우대 추가공제 100만원 적용.');
      if (r.excess > 0) lines.push('인적공제가 종합소득금액을 넘어 초과분 ' + won(r.excess) + '은 공제하지 못합니다.');
    }
    v.innerHTML = lines.join(' ');

    // 상세표
    var html = '';
    html += '<tr><td><strong>본인</strong></td><td>근로자 본인' + (r.selfSenior ? ' · 70세 이상' : '') + '</td><td class="num">' +
      won(BASIC_PER) + '</td><td class="num">' + won(r.selfSenior) + '</td><td class="muted">본인 기본공제(나이·소득 요건 없음)' +
      (r.selfSenior ? ' · 경로우대 100만원' : '') + '</td></tr>';
    r.rows.forEach(function (x) {
      var addTxt = x.add > 0 ? won(x.add) : '—';
      var addNote = [];
      if (x.seniorAdd) addNote.push('경로우대 100만');
      if (x.disabledAdd) addNote.push('장애인 200만');
      html += '<tr' + (x.ok ? '' : ' style="background:#fef2f2"') + '><td>' + esc(x.relShort) + ' · ' + (x.birth || '?') + '년생</td>' +
        '<td>' + (x.age != null ? '2026년 ' + x.age + '세' : '—') + (x.disabled ? ' · 장애인' : '') + '</td>' +
        '<td class="num">' + (x.ok ? won(x.basic) : '0원') + '</td>' +
        '<td class="num">' + (x.ok ? addTxt : '—') + '</td>' +
        '<td class="muted">' + esc(x.reason) + (addNote.length ? ' <span class="chip-mini">' + addNote.join('·') + '</span>' : '') + '</td></tr>';
    });
    html += '<tr class="total-row"><td colspan="2">기본공제 합계 (' + r.basicCount + '명 × 150만원)</td><td class="num">' + won(r.basicTotal) + '</td><td class="num">—</td><td class="muted">본인 + 기본공제대상 부양가족 ' + r.eligibleCount + '명</td></tr>';
    html += '<tr><td colspan="2">추가공제 합계</td><td class="num">—</td><td class="num">' + won(r.familyAdd + r.selfSenior + r.workerAdd) + '</td><td class="muted">경로우대 ' + won(r.familySenior) + ' · 장애인 ' + won(r.familyDisabled) + (r.selfSenior ? ' · 본인 경로우대 ' + won(r.selfSenior) : '') + ' · 부녀자·한부모 ' + won(r.workerAdd) + '</td></tr>';
    html += '<tr class="total-row"><td colspan="2">인적공제 합계</td><td class="num">' + won(r.basicTotal) + '</td><td class="num">' + won(r.familyAdd + r.selfSenior + r.workerAdd) + '</td><td class="muted">' + won(r.rawTotal) + '</td></tr>';
    html += '<tr><td colspan="2">종합소득금액 (인적공제 한도)</td><td class="num" colspan="2">' + won(r.totalIncome) + '</td><td class="muted">근로소득금액 ' + won(r.earnedIncome) + (r.otherIncome ? ' + 기타 소득금액 ' + won(r.otherIncome) : '') + '</td></tr>';
    html += '<tr><td colspan="2">한도 초과 (없는 것으로 봄)</td><td class="num" colspan="2">' + won(r.excess) + '</td><td class="muted">' + (r.excess > 0 ? '초과분은 공제 불가' : '한도 이내') + '</td></tr>';
    html += '<tr class="total-row"><td colspan="2">적용 인적공제</td><td class="num" colspan="2">' + won(r.applied) + '</td><td class="muted">min(인적공제 합계, 종합소득금액)</td></tr>';
    el('detailBody').innerHTML = html;
  }

  function renderCredits(inp, r) {
    el('bigCredit').textContent = won(r.creditsTotal);
    var parts = [];
    if (r.kid.credit) parts.push('자녀세액공제 ' + won(r.kid.credit));
    if (r.birth.credit) parts.push('출산·입양 ' + won(r.birth.credit));
    if (r.marriage.credit) parts.push('혼인세액공제 ' + won(r.marriage.credit));
    el('bigCreditSub').textContent = parts.length ? parts.join(' + ') + ' — 산출세액 한도 내에서 공제됩니다.' : '자녀세액공제·출산·입양·혼인세액공제 대상이 없습니다.';
    el('miniChildCredit').textContent = won(r.kid.credit);
    el('miniBirthCredit').textContent = won(r.birth.credit);
    el('miniMarriageCredit').textContent = won(r.marriage.credit);
    var localRefund = floorWon(r.creditsTotal * LOCAL_RATE);
    el('miniCreditTotal').textContent = won(r.creditsTotal + localRefund);

    // 아이별 목록
    var list = '';
    r.kid.eligible.forEach(function (x) {
      list += '<li class="check-item"><span class="mark">✓</span><div><b>' + esc(x.relShort) + ' · ' + x.birth + '년생 (2026년 ' + x.age + '세)</b>' +
        '<span class="note">자녀세액공제 대상 — 기본공제대상 자녀이고 2026년 기준 9세 이상(2016년 12월 31일 이전 출생)입니다.</span></div>' +
        '<span class="state">대상</span></li>';
    });
    r.kid.excluded.forEach(function (x) {
      list += '<li class="check-item fail"><span class="mark">!</span><div><b>' + esc(x.label) + '</b>' +
        '<span class="note">' + esc(x.reason) + '</span></div><span class="state">제외</span></li>';
    });
    if (!list) {
      list = '<li class="check-item"><span class="mark">–</span><div><b>자녀·손자녀·위탁아동으로 등록된 부양가족이 없습니다</b>' +
        '<span class="note">①의 부양가족 목록에서 관계를 "직계비속·동거입양자(자녀·손자녀)"로 넣으면 자녀세액공제 대상 여부를 판정합니다.</span></div></li>';
    }
    el('kidList').innerHTML = list;

    // 상세표
    var html = '';
    html += '<tr><td>자녀세액공제 (기본)</td><td class="muted">2026년 귀속 대상 ' + r.kid.count + '명 · 1명 25만 / 2명 55만 / 3명 이상 55만+1명당 40만</td><td class="num">' + won(r.kid.credit) + '</td></tr>';
    if (r.birth.newCount > 0) {
      var bd = r.birth.items.map(function (x) { return (x.rank === 1 ? '첫째' : x.rank === 2 ? '둘째' : x.rank + '째') + ' ' + manwon(x.amount); }).join(' + ');
      html += '<tr><td>출산·입양 세액공제</td><td class="muted">' + esc(bd) + ' (출산·입양 신고 순서 기준)</td><td class="num">' + won(r.birth.credit) + '</td></tr>';
    } else {
      html += '<tr><td>출산·입양 세액공제</td><td class="muted">2026년에 출산하거나 입양 신고한 공제대상자녀 없음</td><td class="num">0원</td></tr>';
    }
    if (r.marriage.married) {
      var md = [];
      if (r.marriage.me) md.push('본인 50만원');
      if (r.marriage.spouse) md.push('배우자 50만원');
      html += '<tr><td>혼인세액공제</td><td class="muted">2026년 혼인신고 · ' + esc(md.join(' + ') || '공제 대상 없음') + ' (인별 생애 1회)</td><td class="num">' + won(r.marriage.credit) + '</td></tr>';
    } else {
      html += '<tr><td>혼인세액공제</td><td class="muted">2026년 혼인신고 아님 — 적용기간은 2026년 12월 31일 이전 혼인신고분까지</td><td class="num">0원</td></tr>';
    }
    html += '<tr class="total-row"><td>세액공제 합계</td><td class="muted">산출세액 한도 내에서 공제(초과분 공제 불가)</td><td class="num">' + won(r.creditsTotal) + '</td></tr>';
    el('creditBody').innerHTML = html;

    // 진단
    var vc = el('verdictCredit');
    var cl = [];
    if (r.creditsTotal > 0) {
      vc.className = 'verdict ok';
      cl.push('<strong>세액공제 합계 ' + won(r.creditsTotal) + '</strong>');
      if (r.kid.count > 0) {
        cl.push('자녀세액공제는 기본공제대상 자녀·손자녀 중 ' + r.kid.count + '명이 2026년 귀속 대상(9세 이상·2017년생 제외)이라 ' + won(r.kid.credit) + '입니다.');
      }
      if (r.kid.excluded.length > 0) {
        cl.push('자녀세액공제에서 빠지는 자녀 ' + r.kid.excluded.length + '명은 위 목록의 사유를 확인하세요.');
      }
      if (r.birth.credit > 0) cl.push('출산·입양 세액공제는 출산·입양 신고 순서 기준으로 ' + won(r.birth.credit) + '입니다.');
      if (r.marriage.credit > 0) cl.push('혼인세액공제는 50만원 × ' + (r.marriage.credit / MARRIAGE_CREDIT) + '명(본인·배우자 각각 생애 1회)입니다.');
      cl.push('지방소득세 10% 감소분까지 더한 절세 효과는 약 ' + won(r.creditsTotal + localRefund) + '입니다.');
    } else {
      vc.className = 'verdict';
      cl.push('<strong>세액공제 대상이 없습니다</strong>자녀세액공제는 기본공제대상 자녀·손자녀 중 2016년 12월 31일 이전 출생이 대상이고(2017년생 제외), 2026년 출산·입양 또는 2026년 혼인신고가 있으면 해당 금액이 더해집니다.');
    }
    vc.innerHTML = cl.join(' ');

    // 한계세율별 절세 효과 표
    var bh = '';
    r.brackets.forEach(function (b) {
      var pct = Math.round(b.rate * 100) + '%';
      bh += '<tr><td><strong>' + pct + '</strong></td><td class="muted">' + b.label + '</td><td class="num">' + won(b.dedSaving) + '</td><td class="num">' + won(b.creditSaving) + '</td><td class="num">' + won(b.total) + '</td></tr>';
    });
    el('bracketBody').innerHTML = bh;
    el('bracketNote').textContent = '인적공제 ' + won(r.applied) + ' × 한계세율 + 세액공제 ' + won(r.creditsTotal) + '의 절세 효과(지방소득세 10% 포함). 한계세율은 과세표준 구간으로 정해지며, 세액공제는 산출세액 한도 내에서만 적용됩니다.';
  }

  function render() {
    var inp = readAll();
    var r = compute(inp);
    renderDeduction(inp, r);
    renderCredits(inp, r);

    // 혼인세액공제 입력 표시 전환
    var marriedNow = inp.married === 'yes';
    ['marriageBox', 'marriageBox2'].forEach(function (id) {
      var b = el(id);
      if (b) b.hidden = !marriedNow;
    });
    var bBox = el('birthBox');
    if (bBox) bBox.hidden = inp.birthNew <= 0;
  }

  function bindMoneyInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('.money-input'), function (inp) {
      inp.addEventListener('blur', function () {
        inp.value = comma(inp.value);
        if (inp.value === '') inp.value = inp.getAttribute('data-default') || '0';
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
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-fill'));
        if (!target) return;
        target.value = comma(btn.getAttribute('data-value'));
        render();
      });
    });
  }

  function bindMembers() {
    var list = el('members');
    if (!list) return;
    el('addMember').addEventListener('click', function () {
      var rows = list.querySelectorAll('.member');
      if (rows.length >= MAX_MEMBERS) return;
      list.insertAdjacentHTML('beforeend', memberRowHtml({ relation: 'child', birth: 2015, disabled: false, incomeOk: 'ok', live: 'yes' }));
      render();
    });
    list.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.m-del') : null;
      if (btn && list.contains(btn)) {
        var row = btn.closest('.member');
        if (row) row.parentNode.removeChild(row);
        render();
      }
    });
    list.addEventListener('input', render);
    list.addEventListener('change', render);
  }

  function resetAll() {
    var defs = { gross: 50000000, otherIncome: 0, selfBirth: 1990, birthNew: 0, birthPrev: 0 };
    Object.keys(defs).forEach(function (id) {
      var e = el(id);
      if (e) e.value = comma(defs[id]);
    });
    el('gender').value = 'm';
    el('spouse').value = 'yes';
    el('head').value = 'yes';
    el('married').value = 'no';
    el('marriageMe').value = 'yes';
    el('marriageSpouse').value = 'no';
    el('members').innerHTML = DEFAULT_MEMBERS.map(memberRowHtml).join('');
    render();
  }

  function init() {
    if (!el('members')) return;
    el('members').innerHTML = DEFAULT_MEMBERS.map(memberRowHtml).join('');
    bindMoneyInputs();
    bindChips();
    bindMembers();
    ['gender', 'spouse', 'head', 'married', 'marriageMe', 'marriageSpouse', 'birthNew', 'birthPrev'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('change', render);
    });
    var rb = el('resetBtn');
    if (rb) rb.addEventListener('click', resetAll);
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  window.__dependentCalc = {
    compute: compute,
    evaluateMember: evaluateMember,
    earnedIncomeDeduction: earnedIncomeDeduction,
    childCreditAmount: childCreditAmount,
    birthCreditAmount: birthCreditAmount,
    won: won,
    REL_LABEL: REL_LABEL,
    DEFAULT_MEMBERS: DEFAULT_MEMBERS
  };
})();
