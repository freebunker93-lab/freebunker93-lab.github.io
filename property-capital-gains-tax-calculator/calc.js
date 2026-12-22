/* 2026 아파트·주택 양도소득세 & 1세대 1주택 비과세·장기보유특별공제 계산기 — 계산 로직
   근거(1차 출처, 확인일 2026-12-22):
     - 소득세법 [시행 2026. 7. 1.] [법률 제21221호, 2025. 12. 23., 일부개정]
       · 제89조 제1항 제3호(비과세 양도소득): 1세대 1주택 비과세, 양도 당시 실지거래가액 12억원 초과 고가주택은 제외
       · 제95조 제2항(장기보유특별공제): 표1 일반(보유 3년 6% ~ 15년 이상 30%),
         표2 1세대 1주택(보유기간별 12~40% + 거주기간별 8~40% 합산, 최대 80%)
         같은 항 괄호: 제104조 제7항 각 호(다주택 중과) 자산은 제외
       · 제95조 제3항·시행령 제160조(고가주택 양도차익·장특공 안분): × (양도가액 − 12억원) / 양도가액
       · 제97조(필요경비): 취득가액 + 자본적 지출 + 양도비 + 취득세 등
       · 제103조 제1항(양도소득 기본공제): 연 250만원(1인 1과세기간 1회)
         [법률 제22151호, 2026. 12. 22. 공포, 2027. 1. 1. 시행] 장기거주 1세대 1주택
         (거주 10년 이상·양도가액 30억원 이하)은 연 2,500만원
       · 제104조 제1항 제2·3호(단기세율): 주택 1년 미만 70%, 1년 이상 2년 미만 60%
       · 제104조 제1항 제1호·제55조 제1항(기본세율): 6% ~ 45% 8구간 누진
       · 제104조 제7항(다주택 중과): 조정대상지역 주택 — 1세대 2주택 +20%p, 3주택 이상 +30%p
         (보유 2년 미만이면 가산세율 산출세액과 단기세율 산출세액 중 큰 세액)
       · 제105조 제1항 제1호(예정신고): 양도일이 속하는 달의 말일부터 2개월 이내
     - 소득세법 시행령 [시행 2026. 12. 3.] [대통령령 제36878호, 2026. 12. 1., 타법개정]
       · 제154조 제1항(1세대 1주택 범위): 보유 2년 이상, 취득 당시 조정대상지역 주택은 거주 2년 이상
       · 제155조 제1항(일시적 2주택 특례): 신규 취득일부터 3년(조정대상지역 상호 취득 2년, 2026. 10. 1. 개정) 내 양도
       · 제159조의4(장특공 1세대 1주택): 양도일 현재 국내 1주택 + 보유기간 중 거주 2년 이상
       · 제167조의3~제167조의4(다주택 중과 대상·주택 수): 장기임대주택·지방 저가주택 등 제외
     - 중과 유예 종료: 2022. 5. 10.~2026. 5. 9. (2026. 5. 9. 매매계약·토지거래허가 신청분은 9. 9./11. 9. 한정 경과조치 종료)
     - 지방세법 [시행 2026. 7. 1.] [법률 제21308호] 제103조의3·제92조: 양도소득 개인지방소득세 = 양도소득세의 10%
   계산 결과는 참고용 모의 계산이며 원 미만은 버립니다. */
(function () {
  'use strict';

  var EXEMPT_LIMIT = 1200000000;
  var BASIC_DEDUCTION = 2500000;
  var LONG_RESI_DEDUCTION = 25000000;
  var LONG_RESI_LIMIT = 3000000000;
  var LOCAL_RATE = 0.10;

  var BRACKETS = [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ];

  function floorWon(x) {
    return Math.floor((x || 0) + 1e-7);
  }

  function parseDate(s) {
    if (!s || typeof s !== 'string') return null;
    var p = s.split('-');
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    if (!y || !m || !d) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  function fullYears(a, b) {
    return b.getUTCFullYear() - a.getUTCFullYear() -
      ((b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) ? 1 : 0);
  }

  function monthsBetween(a, b) {
    return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) -
      (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
  }

  function periodText(a, b) {
    var y = Math.max(0, fullYears(a, b));
    var m = Math.max(0, monthsBetween(a, b) - y * 12);
    if (y > 0) return y + '년 ' + m + '개월';
    return m + '개월';
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function isoDate(dt) {
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }

  /* 양도일이 속하는 달의 말일부터 months개월이 되는 날(그 달 말일) */
  function addMonthsEndOfMonth(dt, months) {
    var eom = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0));
    var total = eom.getUTCFullYear() * 12 + eom.getUTCMonth() + months;
    var ry = Math.floor(total / 12);
    var rm = total % 12; // 0-based month
    return new Date(Date.UTC(ry, rm + 1, 0));
  }

  function basicTax(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i][0]) {
        return floorWon(taxBase * BRACKETS[i][1] - BRACKETS[i][2]);
      }
    }
    return 0;
  }

  function lthdRateTable1(holdY) {
    if (holdY < 3) return 0;
    return Math.min(6 + 2 * (holdY - 3), 30) / 100;
  }

  /* 1세대 1주택 표2: [보유율(%), 거주율(%)] 또는 null(거주 2년 미만·보유 3년 미만) */
  function lthdRateTable2(holdY, resY) {
    if (holdY < 3 || resY < 2) return null;
    var hold = Math.min(12 + 4 * (holdY - 3), 40);
    var res = resY < 3 ? 8 : Math.min(12 + 4 * (resY - 3), 40);
    return [hold, res];
  }

  function compute(inp) {
    var sale = Number(inp.sale) || 0;
    var acq = Number(inp.acq) || 0;
    var acqCosts = Number(inp.acqCosts) || 0;
    var capital = Number(inp.capital) || 0;
    var saleCosts = Number(inp.saleCosts) || 0;
    var acqDate = parseDate(inp.acqDate);
    var saleDate = parseDate(inp.saleDate);
    var res = Number(inp.residence) || 0;
    var houses = parseInt(inp.houses, 10) || 1;
    var adjusted = !!inp.adjusted;
    var adjustedAtAcq = !!inp.adjustedAtAcq;
    var resY = Math.floor(res + 1e-9);
    if (resY < 0) resY = 0;
    if (acqDate && saleDate) {
      resY = Math.min(resY, Math.max(0, fullYears(acqDate, saleDate)));
    }
    var holdY = 0, holdText = '—';
    var validDates = !!(acqDate && saleDate && saleDate > acqDate);
    if (acqDate && saleDate) {
      holdY = Math.max(0, fullYears(acqDate, saleDate));
      holdText = saleDate > acqDate ? periodText(acqDate, saleDate) : '0개월';
    }
    var necessary = acq + acqCosts + capital + saleCosts;
    var gain = sale - necessary;

    var out = {
      sale: sale, acq: acq, acqCosts: acqCosts, capital: capital, saleCosts: saleCosts,
      necessary: necessary, gainFull: gain, holdYears: holdY, holdText: holdText,
      resYears: resY, houses: houses, adjusted: adjusted, adjustedAtAcq: adjustedAtAcq,
      validDates: validDates,
      eligible: false, highValue: false, highRatio: 1, exempt: false,
      taxableGain: 0, lthdRate: 0, lthdHoldRate: 0, lthdResRate: 0, lthd: 0, lthdType: 'none',
      income: 0, basicDeduction: 0, taxBase: 0, shortTermRate: 0, heavy: false, addRate: 0,
      appliedType: 'exempt', tax: 0, localTax: 0, total: 0,
      filingDeadline: saleDate ? isoDate(addMonthsEndOfMonth(saleDate, 2)) : ''
    };

    // 1세대 1주택 비과세 요건: 보유 2년 이상 + (취득 당시 조정대상지역이면 거주 2년 이상)
    var eligible = false;
    if (houses === 1) {
      var reqHold = holdY >= 2;
      var reqRes = adjustedAtAcq ? (resY >= 2) : true;
      eligible = reqHold && reqRes;
    }
    out.eligible = eligible;
    var isHigh = sale > EXEMPT_LIMIT;
    out.highValue = eligible && isHigh;
    var highRatio = (eligible && isHigh && sale > 0) ? (sale - EXEMPT_LIMIT) / sale : 1;
    out.highRatio = highRatio;
    out.exempt = eligible && !isHigh;
    out.appliedType = 'exempt';

    if (out.exempt) return out;
    if (gain <= 0) {
      out.appliedType = 'nogain';
      return out;
    }

    // 단기세율 (주택): 보유 1년 미만 70%, 1년 이상 2년 미만 60%
    var shortRate = 0;
    if (validDates) {
      if (holdY < 1) shortRate = 0.70;
      else if (holdY < 2) shortRate = 0.60;
    }

    // 다주택 중과: 양도일 현재 조정대상지역 + 1세대 2주택(+20%p)/3주택 이상(+30%p)
    var heavy = houses >= 2 && adjusted;
    var addRate = heavy ? (houses === 2 ? 0.20 : 0.30) : 0;

    var taxableGain = floorWon(gain * highRatio);

    // 장기보유특별공제: 다주택 중과 자산은 배제(제95조 제2항 괄호)
    var lthdRate = 0, hrate = 0, rrate = 0, ltype = 'none';
    if (!heavy && holdY >= 3) {
      var t2 = (houses === 1) ? lthdRateTable2(holdY, resY) : null;
      if (t2) {
        hrate = t2[0]; rrate = t2[1];
        lthdRate = (hrate + rrate) / 100;
        ltype = 'table2';
      } else {
        lthdRate = lthdRateTable1(holdY);
        hrate = Math.round(lthdRate * 100);
        rrate = 0;
        ltype = 'table1';
      }
    }
    var lthd = floorWon(gain * lthdRate * highRatio);
    var income = taxableGain - lthd;

    // 양도소득 기본공제: 연 250만원 / 2027.1.1. 이후 양도 & 거주 10년 이상 & 양도가액 30억 이하 1세대 1주택은 2,500만원
    var basic = BASIC_DEDUCTION;
    if (saleDate && saleDate >= Date.UTC(2027, 0, 1) && houses === 1 && resY >= 10 && sale <= LONG_RESI_LIMIT) {
      basic = LONG_RESI_DEDUCTION;
    }
    var taxBase = Math.max(0, income - basic);

    var tax = 0, atype = 'basic';
    if (heavy) {
      var heavyTax = basicTax(taxBase) + floorWon(taxBase * addRate);
      if (shortRate > 0) {
        var stTax = floorWon(taxBase * shortRate);
        tax = Math.max(heavyTax, stTax);
        atype = (stTax > heavyTax) ? 'heavyShort' : 'heavy';
      } else {
        tax = heavyTax;
        atype = 'heavy';
      }
    } else if (shortRate > 0) {
      tax = floorWon(taxBase * shortRate);
      atype = 'short';
    } else {
      tax = basicTax(taxBase);
      atype = 'basic';
    }
    var local = floorWon(tax * LOCAL_RATE);

    out.taxableGain = taxableGain;
    out.lthdRate = lthdRate;
    out.lthdHoldRate = hrate;
    out.lthdResRate = rrate;
    out.lthd = lthd;
    out.lthdType = ltype;
    out.income = income;
    out.basicDeduction = basic;
    out.taxBase = taxBase;
    out.shortTermRate = shortRate;
    out.heavy = heavy;
    out.addRate = addRate;
    out.appliedType = atype;
    out.tax = tax;
    out.localTax = local;
    out.total = tax + local;
    return out;
  }

  var PRESETS = {
    p1: { sale: '1,500,000,000', acq: '600,000,000', acqCosts: '20,000,000', capital: '0', saleCosts: '15,000,000',
          acqDate: '2016-05-01', saleDate: '2026-12-15', residence: '10', houses: '1', adjusted: 'Y', adjustedAtAcq: 'N' },
    p2: { sale: '980,000,000', acq: '400,000,000', acqCosts: '12,000,000', capital: '0', saleCosts: '10,000,000',
          acqDate: '2014-03-10', saleDate: '2026-12-15', residence: '12', houses: '1', adjusted: 'Y', adjustedAtAcq: 'N' },
    p3: { sale: '500,000,000', acq: '440,000,000', acqCosts: '10,000,000', capital: '0', saleCosts: '5,000,000',
          acqDate: '2026-06-01', saleDate: '2026-11-10', residence: '0', houses: '1', adjusted: 'Y', adjustedAtAcq: 'Y' },
    p4: { sale: '1,200,000,000', acq: '500,000,000', acqCosts: '15,000,000', capital: '0', saleCosts: '12,000,000',
          acqDate: '2018-04-01', saleDate: '2026-12-10', residence: '0', houses: '2', adjusted: 'Y', adjustedAtAcq: 'Y' },
    p5: { sale: '800,000,000', acq: '400,000,000', acqCosts: '10,000,000', capital: '0', saleCosts: '8,000,000',
          acqDate: '2020-02-01', saleDate: '2026-12-10', residence: '0', houses: '2', adjusted: 'N', adjustedAtAcq: 'N' },
    p6: { sale: '1,100,000,000', acq: '500,000,000', acqCosts: '12,000,000', capital: '0', saleCosts: '11,000,000',
          acqDate: '2019-09-01', saleDate: '2026-12-10', residence: '1', houses: '1', adjusted: 'Y', adjustedAtAcq: 'Y' }
  };

  function num(v) { return (parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10) || 0); }

  function fmt(n) {
    n = Math.round(Number(n) || 0);
    return n.toLocaleString('en-US');
  }

  function won(n) { return fmt(n) + '원'; }

  function pct(r) {
    var v = Math.round(r * 1000) / 10;
    return (v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)) + '%';
  }

  function comma(str) {
    var digits = String(str == null ? '' : str).replace(/[^0-9]/g, '');
    if (!digits) return '';
    return parseInt(digits, 10).toLocaleString('en-US');
  }

  var $ = function (id) { return document.getElementById(id); };

  function readInputs() {
    return {
      sale: num($('sale') ? $('sale').value : 0),
      acq: num($('acq') ? $('acq').value : 0),
      acqCosts: num($('acqCosts') ? $('acqCosts').value : 0),
      capital: num($('capital') ? $('capital').value : 0),
      saleCosts: num($('saleCosts') ? $('saleCosts').value : 0),
      acqDate: $('acqDate') ? $('acqDate').value : '',
      saleDate: $('saleDate') ? $('saleDate').value : '',
      residence: $('residence') ? Number($('residence').value) || 0 : 0,
      houses: $('houses') ? parseInt($('houses').value, 10) || 1 : 1,
      adjusted: $('adjusted') ? $('adjusted').value === 'Y' : false,
      adjustedAtAcq: $('adjustedAtAcq') ? $('adjustedAtAcq').value === 'Y' : false
    };
  }

  function typeLabel(r) {
    if (r.appliedType === 'exempt') return '1세대 1주택 비과세';
    if (r.appliedType === 'nogain') return '양도차손 (과세 없음)';
    if (r.appliedType === 'heavy') return '다주택 중과 (기본세율 +' + (r.addRate * 100) + '%p)';
    if (r.appliedType === 'heavyShort') return '다주택 중과·단기 중 큰 세액 (' + (r.shortTermRate * 100) + '% 단기세율)';
    if (r.appliedType === 'short') return '단기세율 ' + (r.shortTermRate * 100) + '%';
    if (r.lthdType === 'table2') return '기본세율 (1세대 1주택 장특공)';
    if (r.lthdType === 'table1') return '기본세율 (일반 장특공)';
    return '기본세율 (누진 6~45%)';
  }

  function messages(r, inp) {
    var msgs = [];
    if (!r.validDates) {
      msgs.push(['warn', '취득일과 양도일을 올바르게 입력하세요. 양도일이 취득일보다 뒤여야 보유기간을 계산할 수 있습니다.']);
      return msgs;
    }
    if (r.appliedType === 'exempt') {
      msgs.push(['ok', '1세대 1주택 비과세 요건을 충족하고 양도가액이 12억원 이하입니다(소득세법 제89조 제1항 제3호). 양도소득세 0원 — 다만 같은 해 다른 양도가 있거나, 보유기간 중 실제 거주 요건(취득 당시 조정대상지역이면 거주 2년)을 확인하세요.']);
      return msgs;
    }
    if (r.appliedType === 'nogain') {
      msgs.push(['warn', '양도차익이 0원 이하입니다. 양도소득금액이 없어 낼 세금이 없습니다(양도차손). 다만 양도차익이 없거나 손실이어도 예정신고 대상입니다(소득세법 제105조 제3항).']);
      return msgs;
    }
    if (r.highValue) {
      msgs.push(['info', '1세대 1주택 비과세 요건은 충족했지만 양도가액이 12억원을 초과하는 고가주택입니다. 전체 양도차익과 장기보유특별공제액에 (양도가액 − 12억원) ÷ 양도가액 비율(' + pct(r.highRatio) + ')을 곱한 금액에만 과세합니다(시행령 제160조).']);
    }
    if (r.houses === 1 && !r.eligible) {
      var why = [];
      if (r.holdYears < 2) why.push('보유기간 2년 미만(' + r.holdText + ')');
      if (r.adjustedAtAcq && r.resYears < 2) why.push('취득 당시 조정대상지역 주택인데 거주기간 2년 미만(' + r.resYears + '년)');
      msgs.push(['warn', '1세대 1주택 비과세 요건을 충족하지 못했습니다: ' + why.join(' · ') + '. 양도차익 전부에 과세합니다(소득세법 시행령 제154조 제1항).']);
    }
    if (r.heavy) {
      msgs.push(['warn', '다주택자 중과 대상입니다: 양도일 현재 조정대상지역 주택 + 1세대 ' + (r.houses === 2 ? '2주택' : r.houses + '주택') + '. 기본세율에 ' + (r.addRate * 100) + '%p를 더하고 장기보유특별공제는 적용하지 않습니다(소득세법 제104조 제7항·제95조 제2항). 다주택자 중과 유예는 2026년 5월 9일 종료됐습니다(그날까지 계약·토지거래허가 신청을 마친 분의 경과조치도 2026년 9월 9일·11월 9일까지만 적용). 장기임대주택·지방 저가주택(기준시가 3억원 이하)·인구감소지역 주택 등 시행령상 제외 주택, 일시적 2주택 등 예외는 이 계산기에 반영하지 않았으니 해당 여부를 꼭 확인하세요.']);
    } else if (r.houses >= 2 && !r.adjusted) {
      msgs.push(['info', '다주택자이지만 양도 주택이 조정대상지역이 아니어서 중과세율(가산)은 적용되지 않습니다. 기본세율과 일반 장기보유특별공제(보유 연 2%, 최대 30%)를 적용합니다.']);
    }
    if (r.shortTermRate > 0) {
      msgs.push(['warn', '보유기간 ' + r.holdText + ' — 주택 단기양도 세율 ' + (r.shortTermRate * 100) + '%를 적용합니다(소득세법 제104조 제1항 ' + (r.holdYears < 1 ? '제3호' : '제2호') + '). 단기양도에는 장기보유특별공제가 없습니다.' + (r.heavy ? ' 다주택 중과 가산세율 산출세액과 비교해 큰 세액을 적용했습니다.' : '')]);
    }
    if (r.houses === 1 && r.adjustedAtAcq && r.resYears < 2 && r.holdYears >= 2 && r.appliedType !== 'exempt') {
      msgs.push(['info', '1세대 1주택이라도 거주기간이 2년 미만이면 장기보유특별공제는 1세대 1주택 표2(보유+거주 합산)가 아니라 일반 표1(보유 연 2%, 최대 30%)을 적용합니다(시행령 제159조의4).']);
    }
    if (r.basicDeduction === LONG_RESI_DEDUCTION) {
      msgs.push(['info', '양도일이 2027년 1월 1일 이후이고 거주 10년 이상·양도가액 30억원 이하인 1세대 1주택이라 기본공제를 연 2,500만원으로 적용했습니다(법률 제22151호, 2027. 1. 1. 시행).']);
    }
    msgs.push(['info', '신고·납부 기한은 양도일이 속하는 달의 말일부터 2개월 이내입니다(소득세법 제105조 제1항 제1호): ' + r.filingDeadline + ' (마지막 날이 토요일·공휴일이면 다음 영업일까지). 같은 해 다른 양도가 있으면 합산 신고 대상이며 기본공제(연 250만원)는 1인 1과세기간 1회만 적용됩니다.']);
    return msgs;
  }

  var lastResult = null;

  function renderHistogram(r) {
    var box = $('chartBox');
    if (!box) return;
    if (r.total <= 0) {
      box.innerHTML = '<div style="font-size:13px;color:#6b7280">세금이 0원이어서 구성비 막대를 표시하지 않습니다.</div>';
      return;
    }
    var w1 = r.total > 0 ? (r.tax / r.total) * 100 : 0;
    var w2 = 100 - w1;
    box.innerHTML =
      '<div style="font-size:12.5px;font-weight:700;color:#374151;margin-bottom:7px">총 세부담 ' + won(r.total) + ' 구성</div>' +
      '<div style="display:flex;height:22px;border-radius:7px;overflow:hidden;border:1px solid #d1d5db" role="img" aria-label="양도소득세와 지방소득세 구성비">' +
      '<div style="width:' + w1.toFixed(2) + '%;background:#2563eb"></div>' +
      '<div style="width:' + w2.toFixed(2) + '%;background:#93c5fd"></div>' +
      '</div>' +
      '<div class="lg">' +
      '<span class="lg-item"><i style="background:#2563eb"></i>양도소득세 ' + won(r.tax) + ' (' + w1.toFixed(1) + '%)</span>' +
      '<span class="lg-item"><i style="background:#93c5fd"></i>지방소득세 ' + won(r.localTax) + ' (' + w2.toFixed(1) + '%)</span>' +
      '</div>';
  }

  function detailRows(r, inp) {
    var rows = [];
    function add(label, val, cls) { rows.push('<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + label + '</th><td class="num">' + val + '</td></tr>'); }
    add('양도가액', won(r.sale));
    add('취득가액', won(r.acq));
    add('취득 부대비용 (취득세·법무사비 등)', won(r.acqCosts));
    add('자본적 지출 (수리·확장 등)', won(r.capital));
    add('양도 비용 (중개보수 등)', won(r.saleCosts));
    add('필요경비 합계', won(r.necessary));
    add('양도차익 (양도가액 − 필요경비)', won(r.gainFull));
    add('보유기간 · 거주기간', r.holdText + ' · ' + r.resYears + '년');
    var eligTxt = r.houses !== 1 ? '해당 없음 (1세대 ' + r.houses + '주택)' :
      (r.eligible ? '충족 (보유 2년 이상' + (r.adjustedAtAcq ? ' · 거주 2년 이상' : '') + ')' :
        '미충족 (보유 ' + r.holdYears + '년' + (r.adjustedAtAcq ? ' · 거주 ' + r.resYears + '년' : '') + ')');
    add('1세대 1주택 비과세 요건', eligTxt);

    if (r.appliedType === 'exempt') {
      add('결론', '1세대 1주택 비과세 — 양도소득세 0원', 'total-row');
      add('신고·납부 기한', r.filingDeadline + ' (비과세라도 필요 시 신고 확인)');
      return rows.join('');
    }
    if (r.appliedType === 'nogain') {
      add('결론', '양도차손 — 과세표준 0원 · 세액 0원', 'total-row');
      add('신고·납부 기한', r.filingDeadline + ' (양도차손도 예정신고 대상)');
      return rows.join('');
    }
    if (r.highValue) {
      add('고가주택 안분비율', '(양도가액 − 12억원) ÷ 양도가액 = ' + pct(r.highRatio));
      add('과세 양도차익', won(r.taxableGain));
    } else {
      add('과세 양도차익', won(r.taxableGain));
    }
    var lthdNote;
    if (r.lthdType === 'table2') lthdNote = '보유 ' + r.lthdHoldRate + '% + 거주 ' + r.lthdResRate + '% = ' + (r.lthdHoldRate + r.lthdResRate) + '%';
    else if (r.lthdType === 'table1') lthdNote = '일반 표1 보유 ' + r.lthdHoldRate + '%';
    else if (r.heavy) lthdNote = '다주택 중과 — 적용 배제';
    else lthdNote = '보유 3년 미만 또는 단기양도 — 적용 없음';
    add('장기보유특별공제', (r.lthd > 0 ? won(r.lthd) + ' (' + lthdNote + ')' : '0원 (' + lthdNote + ')'));
    add('양도소득금액', won(r.income));
    add('양도소득 기본공제', '− ' + won(r.basicDeduction));
    add('과세표준', won(r.taxBase));
    add('적용 세율 유형', typeLabel(r));
    add('양도소득세 (산출세액)', won(r.tax));
    add('지방소득세 (양도소득세의 10%)', won(r.localTax));
    add('합계 (양도소득세 + 지방소득세)', won(r.total), 'total-row');
    add('신고·납부 기한', r.filingDeadline + ' (양도일이 속한 달의 말일부터 2개월)');
    return rows.join('');
  }

  function render() {
    var inp = readInputs();
    var r = compute(inp);
    lastResult = { inp: inp, r: r };
    if ($('resBig')) {
      $('resHero').classList.toggle('win-region', r.appliedType === 'exempt' || r.appliedType === 'nogain');
      $('resCap').textContent = r.appliedType === 'exempt' ? '1세대 1주택 비과세 — 낼 양도소득세 없음' :
        (r.appliedType === 'nogain' ? '양도차손 — 낼 양도소득세 없음' : '예상 양도소득세 합계 (양도소득세 + 지방소득세)');
      $('resBig').textContent = won(r.total);
      if (r.appliedType === 'exempt') {
        $('resSub').textContent = '양도가액 ' + won(r.sale) + ' ≤ 12억원 · 보유 ' + r.holdText + (r.adjustedAtAcq ? ' · 거주 ' + r.resYears + '년' : '') + ' — 소득세법 제89조 제1항 제3호';
      } else if (r.appliedType === 'nogain') {
        $('resSub').textContent = '양도차익 ' + won(r.gainFull) + ' · 양도소득금액 없음 — 신고기한 ' + r.filingDeadline;
      } else {
        $('resSub').textContent = '양도소득세 ' + won(r.tax) + ' + 지방소득세 ' + won(r.localTax) + ' · 과세표준 ' + won(r.taxBase) + ' · 신고기한 ' + r.filingDeadline;
      }
      $('miniType').textContent = typeLabel(r);
      $('miniBase').textContent = won(r.taxBase);
      $('miniLthd').textContent = r.lthd > 0 ? won(r.lthd) : '0원';
      $('miniGain').textContent = won(r.appliedType === 'exempt' || r.appliedType === 'nogain' ? r.gainFull : r.taxableGain);
    }
    if ($('resMsg')) {
      $('resMsg').innerHTML = messages(r, inp).map(function (m) {
        return '<div style="margin-bottom:6px">' + (m[1]) + '</div>';
      }).join('');
      $('resMsg').className = 'warn' + (r.appliedType === 'exempt' ? ' elig-ok' : '');
    }
    if ($('detailBody')) $('detailBody').innerHTML = detailRows(r, inp);
    renderHistogram(r);
    return r;
  }

  function setValues(p) {
    var map = { sale: p.sale, acq: p.acq, acqCosts: p.acqCosts, capital: p.capital, saleCosts: p.saleCosts,
      acqDate: p.acqDate, saleDate: p.saleDate, residence: p.residence, houses: p.houses,
      adjusted: p.adjusted, adjustedAtAcq: p.adjustedAtAcq };
    Object.keys(map).forEach(function (k) {
      var el = $(k);
      if (el) el.value = map[k];
    });
    render();
  }

  function csvQuote(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadCsv() {
    if (!lastResult) return;
    var r = lastResult.r, i = lastResult.inp;
    var rows = [
      ['항목', '값'],
      ['양도가액', r.sale], ['취득가액', r.acq], ['취득 부대비용', r.acqCosts], ['자본적 지출', r.capital],
      ['양도 비용', r.saleCosts], ['필요경비 합계', r.necessary], ['양도차익', r.gainFull],
      ['취득일', i.acqDate], ['양도일', i.saleDate], ['보유기간', r.holdText], ['거주기간(년)', r.resYears],
      ['양도일 현재 주택 수', r.houses], ['조정대상지역 여부', r.adjusted ? '예' : '아니오'],
      ['취득 당시 조정대상지역 여부', r.adjustedAtAcq ? '예' : '아니오'],
      ['1세대 1주택 비과세 요건', r.eligible ? '충족' : '미충족'],
      ['고가주택 안분비율', r.highValue ? r.highRatio.toFixed(6) : '1'],
      ['과세 양도차익', r.taxableGain],
      ['장기보유특별공제', r.lthd], ['장특공 공제율(%)', (r.lthdRate * 100).toFixed(2)],
      ['양도소득금액', r.income], ['양도소득 기본공제', r.basicDeduction], ['과세표준', r.taxBase],
      ['적용 유형', typeLabel(r)], ['단기세율', r.shortTermRate], ['다주택 중과 가산율', r.addRate],
      ['양도소득세', r.tax], ['지방소득세', r.localTax], ['합계', r.total], ['신고기한', r.filingDeadline],
      ['기준일', '2026-12-22']
    ];
    var csv = '\ufeff' + rows.map(function (row) { return row.map(csvQuote).join(','); }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'capital-gains-tax-2026.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function init() {
    ['sale', 'acq', 'acqCosts', 'capital', 'saleCosts'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () {
        var raw = el.value;
        var atEnd = el.selectionStart === raw.length;
        el.value = comma(raw);
        if (atEnd) el.setSelectionRange(el.value.length, el.value.length);
        render();
      });
      el.addEventListener('blur', function () { el.value = comma(el.value); });
    });
    ['acqDate', 'saleDate', 'residence', 'houses', 'adjusted', 'adjustedAtAcq'].forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', render); el.addEventListener('change', render); }
    });
    var rb = $('resetBtn');
    if (rb) rb.addEventListener('click', function () { setValues(PRESETS.p1); });
    var pb = $('printBtn');
    if (pb) pb.addEventListener('click', function () { window.print(); });
    var cb = $('csvBtn');
    if (cb) cb.addEventListener('click', downloadCsv);
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-preset');
        if (PRESETS[k]) setValues(PRESETS[k]);
      });
    });
    render();
  }

  if (typeof window !== 'undefined') {
    window.CGT = { compute: compute, basicTax: basicTax, lthdRateTable1: lthdRateTable1, lthdRateTable2: lthdRateTable2, PRESETS: PRESETS };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { compute: compute };
  }
})();
