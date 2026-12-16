/* 2026 자동차 취득세·등록비용 계산 코어
   기준일 2026-12-16.
   근거: 지방세법 제12조(세율)·제10조의5(차량 과세표준)·제20조(신고납부),
         지방세법 시행령 제20조(취득 시기)·제23조(차종 범위),
         지방세특례제한법 제22조의2(다자녀)·제66조(친환경차)·제67조(경형차)·
         제177조의2(최소납부세제)·제180조(중복 특례 배제),
         행정안전부 훈령 제417호 제27조·별표 15(2026년 차량 잔가율).
   브라우저 안에서만 계산하며 어떤 값도 전송하지 않는다. */
(function (global) {
  'use strict';

  // 비영업용 차량 구분과 표준세율 (지방세법 제12조제1항제2호)
  var VEHICLES = {
    passenger:  { key: 'passenger',  label: '비영업용 승용 (6인승 이하)',     rate: 0.07, large: false },
    passenger7: { key: 'passenger7', label: '비영업용 승용 (7~10인승)',      rate: 0.07, large: true  },
    compact:    { key: 'compact',    label: '경형 승용 (경차)',              rate: 0.04, large: false },
    van:        { key: 'van',        label: '비영업용 승합 (15인승 이하)',    rate: 0.05, large: true  },
    truck:      { key: 'truck',      label: '비영업용 화물 (1톤 이하)',       rate: 0.05, large: true  }
  };

  var FUELS = {
    gas:      { key: 'gas',      label: '가솔린·디젤·LPG' },
    hybrid:   { key: 'hybrid',   label: '하이브리드' },
    ev:       { key: 'ev',       label: '전기' },
    hydrogen: { key: 'hydrogen', label: '수소전기' }
  };

  var HOUSEHOLDS = {
    none:  { key: 'none',  label: '해당 없음' },
    two:   { key: 'two',   label: '다자녀 2자녀 (18세 미만 2명)' },
    three: { key: 'three', label: '다자녀 3자녀 이상 (18세 미만 3명 이상)' }
  };

  // 2026년 차량 잔가율 — 행정안전부 훈령 제417호 별표 15 (비영업용 승용)
  // index 0 = 1년 미만, index 1 = 1년, ... index 20 = 20년
  var RESIDUAL = {
    domestic: [0.826, 0.725, 0.614, 0.518, 0.437, 0.368, 0.311, 0.262, 0.221, 0.186,
               0.157, 0.132, 0.112, 0.094, 0.079, 0.067, 0.063, 0.060, 0.057, 0.053, 0.050],
    imported: [0.842, 0.729, 0.605, 0.500, 0.412, 0.340, 0.281, 0.232, 0.172, 0.142,
               0.117, 0.097, 0.080, 0.066, 0.054, 0.050, 0.048, 0.046, 0.044, 0.042, 0.040]
  };

  // 자동차 취득세의 감면 한도·기한 (2026년 현행)
  var LIMITS = {
    compact: 750000,       // 제67조① 2027.12.31까지
    ev: 1400000,           // 제66조④ 2026.12.31까지
    hydrogen: 1400000,     // 제66조⑤ 2027.12.31까지
    hydrogenTruckRate: 0.5,// 제66조⑥ 2028.12.31까지
    familyPassenger: 1400000, // 제22조의2① 2027.12.31까지 (6인승 이하 승용)
    family2PassengerCap: 700000 // 제22조의2② (140만 원 초과 시 공제)
  };

  function floor10(v) { return Math.floor(v / 10) * 10; }

  function numOr0(v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  // 신차 과세표준: 부가세 포함 가격이면 1.1로 나눈 공급가액 (원 미만 반올림)
  function taxBaseNew(price, vatIncluded) {
    var p = numOr0(price);
    if (p <= 0) return null;
    return vatIncluded ? Math.round(p / 1.1) : Math.round(p);
  }

  // 중고차 과세표준: 취득가액(신고가액)과 시가표준액 중 큰 금액 (지방세법 제10조의5①2호)
  function taxBaseUsed(acqPrice, marketValue) {
    var a = numOr0(acqPrice);
    var m = numOr0(marketValue);
    if (a <= 0 && m <= 0) return null;
    return Math.max(a, m);
  }

  // 잔가율 (경과연수 0 = 1년 미만)
  function residualRate(origin, years) {
    var table = RESIDUAL[origin === 'imported' ? 'imported' : 'domestic'];
    var y = Math.round(numOr0(years));
    if (y < 0) y = 0;
    if (y > 20) y = 20;
    return table[y];
  }

  // 시가표준액 추정 = 기준가격 × 잔가율 (원 미만 절사)
  function marketValueFromBase(basePrice, origin, years) {
    var b = numOr0(basePrice);
    if (b <= 0) return null;
    return Math.floor(b * residualRate(origin, years));
  }

  // 조건에 해당하는 감면 후보 목록 (실제 적용은 그중 가장 큰 하나 — 지특법 제180조)
  function candidates(grossTax, o) {
    var list = [];
    var veh = VEHICLES[o.vehicle] || VEHICLES.passenger;
    var fuel = o.fuel || 'gas';
    var house = o.household || 'none';

    // 경형자동차 (제67조①)
    if (o.vehicle === 'compact') {
      list.push({
        key: 'compact', name: '경형자동차 (경차)',
        amount: Math.min(grossTax, LIMITS.compact), eligible: true,
        how: grossTax <= LIMITS.compact
          ? '취득세액 75만 원 이하 → 전액 면제'
          : '취득세액에서 75만 원 공제',
        basis: '지방세특례제한법 제67조① · 2027.12.31까지'
      });
    }

    // 전기자동차 (제66조④)
    if (fuel === 'ev') {
      if (o.after2026) {
        list.push({
          key: 'ev', name: '전기자동차', amount: 0, eligible: false,
          how: '2026.12.31 취득분까지 감면 — 2027년 취득은 현행 조문상 감면 없음(70만 원 연장안은 국회 심사 중)',
          basis: '지방세특례제한법 제66조④'
        });
      } else {
        list.push({
          key: 'ev', name: '전기자동차',
          amount: Math.min(grossTax, LIMITS.ev), eligible: true,
          how: grossTax <= LIMITS.ev
            ? '취득세액 140만 원 이하 → 전액 면제'
            : '취득세액에서 140만 원 공제',
          basis: '지방세특례제한법 제66조④ · 2026.12.31까지'
        });
      }
    }

    // 수소전기자동차 (제66조⑤·⑥)
    if (fuel === 'hydrogen') {
      if (o.vehicle === 'truck') {
        list.push({
          key: 'hydrogen_truck', name: '수소전기 화물자동차',
          amount: floor10(grossTax * LIMITS.hydrogenTruckRate), eligible: true,
          how: '취득세 50% 경감',
          basis: '지방세특례제한법 제66조⑥ · 2028.12.31까지'
        });
      } else {
        list.push({
          key: 'hydrogen', name: '수소전기자동차',
          amount: Math.min(grossTax, LIMITS.hydrogen), eligible: true,
          how: grossTax <= LIMITS.hydrogen
            ? '취득세액 140만 원 이하 → 전액 면제'
            : '취득세액에서 140만 원 공제',
          basis: '지방세특례제한법 제66조⑤ · 2027.12.31까지'
        });
      }
    }

    // 다자녀 양육자 (제22조의2①②)
    if (house === 'three') {
      if (veh.large) {
        // 7~10인승 승용 · 15인승 이하 승합 · 1톤 이하 화물: 면제. 산출세액 200만 원 초과 시 최소납부(85% 감면)
        if (grossTax > 2000000) {
          list.push({
            key: 'family3', name: '다자녀 3자녀 이상',
            amount: floor10(grossTax * 0.85), eligible: true,
            how: '취득세 면제 대상이지만 산출세액이 200만 원을 초과해 감면율 85% 적용(최소납부 15%)',
            basis: '지방세특례제한법 제22조의2① · 제177조의2① · 2027.12.31까지'
          });
        } else {
          list.push({
            key: 'family3', name: '다자녀 3자녀 이상',
            amount: grossTax, eligible: true,
            how: '취득세 전액 면제 (산출세액 200만 원 이하)',
            basis: '지방세특례제한법 제22조의2① · 2027.12.31까지'
          });
        }
      } else {
        list.push({
          key: 'family3', name: '다자녀 3자녀 이상',
          amount: Math.min(grossTax, LIMITS.familyPassenger), eligible: true,
          how: grossTax <= LIMITS.familyPassenger
            ? '취득세액 140만 원 이하 → 전액 면제'
            : '취득세액에서 140만 원 공제',
          basis: '지방세특례제한법 제22조의2① · 2027.12.31까지'
        });
      }
    } else if (house === 'two') {
      var fam2;
      if (veh.large) {
        fam2 = floor10(grossTax * 0.5);
      } else {
        fam2 = grossTax <= LIMITS.familyPassenger
          ? floor10(grossTax * 0.5)
          : LIMITS.family2PassengerCap;
      }
      list.push({
        key: 'family2', name: '다자녀 2자녀',
        amount: fam2, eligible: true,
        how: veh.large
          ? '취득세 50% 경감'
          : (grossTax <= LIMITS.familyPassenger ? '취득세 50% 경감 (140만 원 이하)' : '취득세 140만 원 초과 → 70만 원 공제'),
        basis: '지방세특례제한법 제22조의2② · 2027.12.31까지'
      });
    }

    // 하이브리드 (감면 종료 안내)
    if (fuel === 'hybrid') {
      list.push({
        key: 'hybrid', name: '하이브리드자동차', amount: 0, eligible: false,
        how: '감면 종료(2024.12.31) — 2026년 취득분은 감면 없음',
        basis: '지방세특례제한법 제66조③'
      });
    }

    return list;
  }

  // 등록 부대비용 (선택 입력값 기준 참고 계산)
  // bondRate: 공채 매입률(%), bondDiscount: 즉시 매도 할인율(%), stamp: 인지·증지, plate: 번호판·기타
  function extras(base, e) {
    e = e || {};
    var bondRate = numOr0(e.bondRate);
    var bondDiscount = numOr0(e.bondDiscount);
    var bondAmount = bondRate > 0 ? Math.floor(base * bondRate / 100) : 0;
    var bondCost = bondDiscount > 0 ? floor10(bondAmount * bondDiscount / 100) : 0;
    var stamp = Math.max(0, Math.round(numOr0(e.stamp)));
    var plate = Math.max(0, Math.round(numOr0(e.plate)));
    return {
      bondRate: bondRate, bondDiscount: bondDiscount,
      bondAmount: bondAmount, bondCost: bondCost,
      stamp: stamp, plate: plate,
      total: bondCost + stamp + plate
    };
  }

  /* compute(o)
     o = {
       mode: 'new' | 'used',
       price: 신차 가격(원), vatIncluded: true/false,
       acqPrice: 중고차 취득가액, marketValue: 중고차 시가표준액,
       vehicle: 'passenger' | 'passenger7' | 'compact' | 'van' | 'truck',
       fuel: 'gas' | 'hybrid' | 'ev' | 'hydrogen',
       household: 'none' | 'two' | 'three',
       after2026: true/false,
       bondRate, bondDiscount, stamp, plate
     }
  */
  function compute(o) {
    o = o || {};
    var veh = VEHICLES[o.vehicle] || VEHICLES.passenger;
    var base;
    if (o.mode === 'used') {
      base = taxBaseUsed(o.acqPrice, o.marketValue);
    } else {
      base = taxBaseNew(o.price, o.vatIncluded !== false);
    }
    if (base === null || base <= 0) return null;

    var grossTax = floor10(base * veh.rate);
    var cands = candidates(grossTax, o);
    var best = null;
    cands.forEach(function (c) {
      if (c.eligible && c.amount > 0 && (!best || c.amount > best.amount)) best = c;
    });
    var bestAmount = best ? Math.min(grossTax, best.amount) : 0;
    var finalTax = floor10(grossTax - bestAmount);
    var reduction = grossTax - finalTax;
    var ex = extras(base, o);

    return {
      mode: o.mode === 'used' ? 'used' : 'new',
      vehicle: veh, fuel: o.fuel || 'gas', household: o.household || 'none',
      after2026: !!o.after2026,
      base: base, rate: veh.rate, grossTax: grossTax,
      candidates: cands, appliedKey: best ? best.key : null, appliedName: best ? best.name : null,
      appliedHow: best ? best.how : null, appliedBasis: best ? best.basis : null,
      reduction: reduction, finalTax: finalTax,
      effectiveRate: base > 0 ? finalTax / base : 0,
      eduTax: 0, // 자동차 취득세에는 지방교육세가 붙지 않는다 (지방세법 제150조)
      extras: ex,
      grandTotal: finalTax + ex.total
    };
  }

  global.ACQTAX = {
    VEHICLES: VEHICLES, FUELS: FUELS, HOUSEHOLDS: HOUSEHOLDS,
    RESIDUAL: RESIDUAL, LIMITS: LIMITS,
    floor10: floor10,
    taxBaseNew: taxBaseNew, taxBaseUsed: taxBaseUsed,
    residualRate: residualRate, marketValueFromBase: marketValueFromBase,
    candidates: candidates, extras: extras, compute: compute
  };
})(typeof window !== 'undefined' ? window : this);
