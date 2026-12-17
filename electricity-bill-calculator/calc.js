/* 2026 전기요금 계산기 (주택용 저압·고압 누진제)
   100% 자체 작성. 서버 전송·저장·추적 없음(브라우저 안에서만 계산).
   근거: 한국전력공사 전기요금표(주택용-저압/고압, 적용일 2023-11-09) · 기본공급약관 별표 1
         한전ON 전기요금계산/비교(online.kepco.co.kr/PRM033D00) 산식
         기후환경요금 9.0원/kWh(2023-01-01) · 2026년 4분기 연료비조정단가 +5.0원/kWh(2026-09-21 공지)
         전기사업법 시행령 제36조(부담금 = 전기요금의 1,000분의 27)
   확인일: 2026-12-17 */

(function (root) {
  'use strict';

  var RATES = {
    low: { name: '주택용 전력(저압)', base: [910, 1600, 7300], rate: [120.0, 214.6, 307.3], superRate: 736.2 },
    high: { name: '주택용 전력(고압)', base: [730, 1260, 6060], rate: [105.0, 174.0, 242.3], superRate: 601.3 }
  };

  var CLIMATE_RATE = 9.0;   // 기후환경요금 원/kWh (2023-01-01 적용, 2026년 4분기까지 동일)
  var FUEL_RATE = 5.0;      // 2026년 4분기(10~12월) 연료비조정단가 원/kWh
  var VAT_RATE = 0.10;      // 부가가치세 10% (원 미만 4사5입)
  var FUND_RATE = 0.027;    // 전력산업기반기금 2.7% (10원 미만 절사)
  var LOW_USE_CUT = 4000;   // 복지할인 대상 중 월 200kWh 이하 추가감액(구 필수사용량 보장공제)

  // 정액 감액 한도(원). 여름철(6~8월 사용분)은 한도가 높다.
  var WELFARE = {
    none:        { label: '해당 없음', cap: 0, summerCap: 0, pct: 0 },
    disabled:    { label: '장애인(장애 정도가 심한 장애인)', cap: 16000, summerCap: 20000, pct: 0 },
    veteran:     { label: '국가유공자(1~3급 상이자)', cap: 16000, summerCap: 20000, pct: 0 },
    independent: { label: '독립유공자(본인 또는 권리 이전 유족 1인)', cap: 16000, summerCap: 20000, pct: 0 },
    may18:       { label: '5·18민주유공자(1~3급 상이자)', cap: 16000, summerCap: 20000, pct: 0 },
    basic_live:  { label: '기초생활수급자(생계·의료급여)', cap: 16000, summerCap: 20000, pct: 0 },
    basic_house: { label: '기초생활수급자(주거·교육급여)', cap: 10000, summerCap: 12000, pct: 0 },
    near_poor:   { label: '차상위계층', cap: 8000, summerCap: 10000, pct: 0 },
    facility:    { label: '사회복지시설', cap: 0, summerCap: 0, pct: 0.30 }
  };

  var FAMILY = {
    none:    { label: '해당 없음', pct: 0, cap: 0 },
    five:    { label: '가구원 5인 이상', pct: 0.30, cap: 16000 },
    birth:   { label: '출산가구(출생일부터 3년 미만 영아 1인 이상)', pct: 0.30, cap: 16000 },
    three:   { label: '자녀 3인 이상', pct: 0.30, cap: 16000 },
    life:    { label: '생명유지장치 사용 가구', pct: 0.30, cap: 0 }
  };

  function floorWon(v) { return Math.floor(v + 1e-9); }
  function truncWon(v) { return v >= 0 ? Math.floor(v + 1e-9) : -Math.floor(-v + 1e-9); }
  function roundWon(v) { return Math.floor(v + 0.5); }
  function floor10(v) { return Math.floor(v / 10 + 1e-9) * 10; }

  // 7~8월 = 하계(구간 300/450), 12~2월 = 동계(구간 200/400 + 슈퍼유저), 그 밖은 기타계절(200/400)
  function seasonOf(month) {
    if (month === 7 || month === 8) return 'summer';
    if (month === 12 || month === 1 || month === 2) return 'winter';
    return 'other';
  }
  function seasonLabel(season) {
    return season === 'summer' ? '하계(7~8월)' : season === 'winter' ? '동계(12~2월)' : '기타계절(3~6월·9~11월)';
  }
  function boundsOf(season) {
    return season === 'summer' ? [300, 450] : [200, 400];
  }
  function isSummerBillMonth(month) { return month >= 6 && month <= 8; }

  function calcBill(input) {
    var supply = input.supply === 'high' ? 'high' : 'low';
    var month = Math.min(12, Math.max(1, Math.round(Number(input.month) || 1)));
    var kwh = Number(input.kwh);
    var familyKey = FAMILY[input.family] ? input.family : 'none';
    var welfareKey = WELFARE[input.welfare] ? input.welfare : 'none';
    var fuelRate = Number.isFinite(Number(input.fuel)) ? Number(input.fuel) : FUEL_RATE;

    var season = seasonOf(month);
    var table = RATES[supply];
    var b = boundsOf(season);
    var out = {
      supply: supply, supplyName: table.name, month: month, kwh: kwh,
      season: season, seasonLabel: seasonLabel(season), bounds: b,
      ok: false, error: ''
    };

    if (!Number.isFinite(kwh) || kwh <= 0) {
      out.error = '월 사용량을 1kWh 이상 입력해 주세요.';
      return out;
    }
    if (kwh > 5000) {
      out.error = '한 달 5,000kWh를 넘는 입력은 계산하지 않습니다. 고지서 사용량을 확인해 주세요.';
      return out;
    }

    var u1 = Math.min(kwh, b[0]);
    var u2 = Math.min(Math.max(kwh - b[0], 0), b[1] - b[0]);
    var u3 = Math.max(kwh - b[1], 0);
    var superKwh = 0;
    if ((season === 'summer' || season === 'winter') && kwh > 1000) {
      superKwh = kwh - 1000;
      u3 = Math.max(u3 - superKwh, 0);
    }
    var tier = kwh <= b[0] ? 0 : (kwh <= b[1] ? 1 : 2);

    var baseFee = table.base[tier];
    var c1 = floorWon(u1 * table.rate[0]);
    var c2 = floorWon(u2 * table.rate[1]);
    var c3 = floorWon(u3 * table.rate[2]);
    var cSuper = floorWon(superKwh * table.superRate);
    var energyFee = c1 + c2 + c3 + cSuper;
    var climateFee = floorWon(kwh * CLIMATE_RATE);
    var fuelFee = truncWon(kwh * fuelRate);
    var usageFee = energyFee + climateFee + fuelFee;   // ② 사용량요금
    var subtotal = baseFee + usageFee;                 // ① + ②

    var welfare = WELFARE[welfareKey];
    var family = FAMILY[familyKey];
    var discountOn = (welfareKey !== 'none') || (familyKey !== 'none');

    var lowUseCut = (discountOn && kwh <= 200) ? Math.min(LOW_USE_CUT, subtotal) : 0;
    var afterCut = subtotal - lowUseCut;

    var welfareCap = isSummerBillMonth(month) ? welfare.summerCap : welfare.cap;
    var welfareDisc = 0;
    if (welfare.pct > 0) welfareDisc = floorWon(afterCut * welfare.pct);
    else if (welfareCap > 0) welfareDisc = Math.min(welfareCap, afterCut);
    welfareDisc = Math.min(welfareDisc, afterCut);
    var afterWelfare = afterCut - welfareDisc;

    var familyDisc = 0;
    if (family.pct > 0) {
      familyDisc = floorWon(afterWelfare * family.pct);
      if (family.cap > 0) familyDisc = Math.min(familyDisc, family.cap);
      familyDisc = Math.min(familyDisc, afterWelfare);
    }
    var total = afterWelfare - familyDisc;                 // ③ 전기요금계
    if (total < 0) total = 0;

    var vat = roundWon(total * VAT_RATE);                  // ④
    var fund = floor10(total * FUND_RATE);                 // ⑤
    var bill = floor10(total + vat + fund);                // ⑥

    out.ok = true;
    out.tier = tier;
    out.superKwh = superKwh;
    out.superRate = table.superRate;
    out.u = [u1, u2, u3];
    out.rate = table.rate;
    out.baseFee = baseFee;
    out.energyParts = [c1, c2, c3, cSuper];
    out.energyFee = energyFee;
    out.climateFee = climateFee;
    out.fuelFee = fuelFee;
    out.fuelRate = fuelRate;
    out.usageFee = usageFee;
    out.subtotal = subtotal;
    out.lowUseCut = lowUseCut;
    out.welfareKey = welfareKey;
    out.welfareLabel = welfare.label;
    out.welfareDisc = welfareDisc;
    out.familyKey = familyKey;
    out.familyLabel = family.label;
    out.familyDisc = familyDisc;
    out.total = total;
    out.vat = vat;
    out.fund = fund;
    out.bill = bill;
    out.discount = lowUseCut + welfareDisc + familyDisc;
    out.unitPrice = kwh > 0 ? bill / kwh : 0;
    out.nextTierAt = kwh <= b[0] ? b[0] + 1 : (kwh <= b[1] ? b[1] + 1 : null);
    out.tierBaseJump = tier === 2 ? 0 : table.base[tier + 1] - baseFee;
    return out;
  }

  root.calcBill = calcBill;
  root.KEPCO_RULES = {
    RATES: RATES, CLIMATE_RATE: CLIMATE_RATE, FUEL_RATE: FUEL_RATE,
    VAT_RATE: VAT_RATE, FUND_RATE: FUND_RATE, LOW_USE_CUT: LOW_USE_CUT,
    WELFARE: WELFARE, FAMILY: FAMILY, seasonOf: seasonOf, boundsOf: boundsOf
  };

  /* ── 화면 연결 ───────────────────────────────────────────── */
  if (typeof document === 'undefined') return;

  function won(v) { return Math.round(v).toLocaleString('ko-KR'); }

  function state() {
    return {
      supply: currentSupply,
      month: Number(document.getElementById('month').value),
      kwh: parseKwh(document.getElementById('kwh').value),
      family: document.getElementById('family').value,
      welfare: document.getElementById('welfare').value,
      fuel: Number(document.getElementById('fuel').value)
    };
  }

  function parseKwh(raw) {
    var cleaned = String(raw).replace(/[^0-9.\-]/g, '');
    return cleaned === '' ? NaN : Number(cleaned);
  }

  var currentSupply = 'low';

  function render() {
    var s = state();
    var r = calcBill(s);
    var seasonEl = document.getElementById('seasonBadge');
    seasonEl.textContent = r.seasonLabel + ' · 구간 ' + r.bounds.join('/') + 'kWh';
    seasonEl.className = 'badge';

    var errBox = document.getElementById('errBox');
    if (!r.ok) {
      errBox.hidden = false;
      errBox.textContent = r.error;
      document.getElementById('billBig').textContent = '—';
      document.getElementById('sumTotal').textContent = '—';
      document.getElementById('sumTax').textContent = '—';
      document.getElementById('sumBase').textContent = '—';
      document.getElementById('detailBody').innerHTML =
        '<tr><td colspan="3">사용량을 입력하면 계산 내역이 표시됩니다.</td></tr>';
      document.getElementById('superBox').hidden = true;
      document.getElementById('discountBox').hidden = true;
      document.getElementById('unitLine').textContent = '';
      return;
    }
    errBox.hidden = true;

    document.getElementById('billBig').textContent = won(r.bill);
    document.getElementById('sumTotal').textContent = won(r.total);
    document.getElementById('sumTax').textContent = won(r.vat + r.fund);
    document.getElementById('sumBase').textContent = won(r.baseFee + r.energyFee);
    document.getElementById('unitLine').textContent =
      'kWh당 평균 ' + (r.unitPrice).toFixed(1) + '원 · 전기요금계의 ' +
      (r.total > 0 ? Math.round((r.vat + r.fund) / r.total * 100) : 0) + '%가 세금·기금입니다.';

    var rows = [];
    rows.push(['기본요금', (r.tier + 1) + '단계 · ' + r.supplyName, won(r.baseFee)]);
    rows.push(['전력량요금', stageText(r), won(r.energyFee)]);
    if (r.superKwh > 0) {
      rows.push(['　└ 슈퍼유저요금', r.superKwh + 'kWh × ' + r.superRate.toFixed(1) + '원', won(r.energyParts[3])]);
    }
    rows.push(['기후환경요금', r.kwh + 'kWh × ' + CLIMATE_RATE.toFixed(1) + '원', won(r.climateFee)]);
    rows.push(['연료비조정액', r.kwh + 'kWh × ' + (r.fuelRate >= 0 ? '+' : '') + r.fuelRate.toFixed(1) + '원', won(r.fuelFee)]);
    rows.push(['전기요금계', '기본요금 + 사용량요금', won(r.subtotal), 'total']);

    if (r.lowUseCut > 0) rows.push(['－ 200kWh 이하 추가감액', '복지할인 대상 · 월 200kWh 이하', '−' + won(r.lowUseCut)]);
    if (r.welfareDisc > 0) rows.push(['－ 복지할인', r.welfareLabel, '−' + won(r.welfareDisc)]);
    if (r.familyDisc > 0) rows.push(['－ 대가족·출산·생명유지장치 할인', r.familyLabel + ' 30%', '−' + won(r.familyDisc)]);
    if (r.discount > 0) rows.push(['전기요금계 (감액 반영)', '세금·기금을 붙이는 기준 금액', won(r.total), 'total']);
    rows.push(['부가가치세 10%', '원 미만 4사5입', won(r.vat)]);
    rows.push(['전력산업기반기금 2.7%', '10원 미만 절사', won(r.fund)]);
    rows.push(['청구금액', '10원 미만 절사', won(r.bill), 'grand']);

    document.getElementById('detailBody').innerHTML = rows.map(function (row) {
      var cls = row[3] === 'grand' ? ' class="total-row grand"' : (row[3] === 'total' ? ' class="total-row"' : '');
      return '<tr' + cls + '><th scope="row">' + row[0] + '</th><td class="per">' + row[1] +
        '</td><td class="num">' + row[2] + '원</td></tr>';
    }).join('');

    var superBox = document.getElementById('superBox');
    if (r.superKwh > 0) {
      superBox.hidden = false;
      superBox.innerHTML = '<strong>슈퍼유저요금 적용</strong> 하계·동계에는 1,000kWh를 넘는 사용분에 ' +
        '<strong>' + r.superRate.toFixed(1) + '원/kWh</strong>이 적용됩니다. 이번 계산에서는 ' +
        r.superKwh + 'kWh(' + won(r.energyParts[3]) + '원)가 슈퍼유저 구간입니다.';
    } else {
      superBox.hidden = true;
    }

    var discountBox = document.getElementById('discountBox');
    if (r.discount > 0) {
      discountBox.hidden = false;
      discountBox.innerHTML = '<strong>할인 합계 −' + won(r.discount) + '원</strong> ' +
        '세금·기금은 할인을 반영한 금액에 붙습니다. 실제 할인액은 자격 확인일수에 따라 일할 계산되므로 고지서와 차이가 날 수 있습니다.';
    } else {
      discountBox.hidden = true;
    }

    var nextLine = document.getElementById('nextTierLine');
    if (r.nextTierAt) {
      var nxt = calcBill(Object.assign({}, s, { kwh: r.nextTierAt }));
      nextLine.textContent = '한 단계 위 구간(' + r.nextTierAt + 'kWh)부터 기본요금이 ' +
        won(nxt.baseFee) + '원이 되어 ' + won(nxt.baseFee - r.baseFee) + '원 늘어납니다(전력량 단가도 인상).';
    } else {
      nextLine.textContent = '이미 3단계(최고 단가) 구간입니다.';
    }
  }

  function stageText(r) {
    var parts = [];
    parts.push(r.u[0] + 'kWh×' + r.rate[0].toFixed(1));
    if (r.u[1] > 0) parts.push(r.u[1] + 'kWh×' + r.rate[1].toFixed(1));
    if (r.u[2] > 0) parts.push(r.u[2] + 'kWh×' + r.rate[2].toFixed(1));
    return parts.join(' + ');
  }

  function setSupply(v) {
    currentSupply = v;
    Array.prototype.forEach.call(document.querySelectorAll('[data-supply]'), function (btn) {
      var on = btn.getAttribute('data-supply') === v;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-supply]'), function (btn) {
      btn.addEventListener('click', function () { setSupply(btn.getAttribute('data-supply')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-kwh]'), function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById('kwh').value = btn.getAttribute('data-kwh');
        render();
      });
    });
    ['month', 'kwh', 'family', 'welfare', 'fuel'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    setSupply('low');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
