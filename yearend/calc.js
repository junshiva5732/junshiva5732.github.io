/* 모아 연말정산 계산기 — 2026년 귀속(2027년 1~2월 정산) 계산 엔진
 * 근거: 소득세법·조특법 2026.1.1 시행분 (세무사회 '2026 달라지는 세금제도', 국세청 안내)
 * 금액 단위: 원
 */
(function (root) {
  'use strict';
  const M = 10000; // 만원

  // 근로소득공제
  function earnedDeduction(g) {
    let d;
    if (g <= 500 * M) d = g * 0.7;
    else if (g <= 1500 * M) d = 350 * M + (g - 500 * M) * 0.4;
    else if (g <= 4500 * M) d = 750 * M + (g - 1500 * M) * 0.15;
    else if (g <= 10000 * M) d = 1200 * M + (g - 4500 * M) * 0.05;
    else d = 1475 * M + (g - 10000 * M) * 0.02;
    return Math.min(Math.floor(d), 2000 * M);
  }

  // 종합소득세율 (2023년 귀속~)
  const BRACKETS = [
    [1400 * M, 0.06, 0],
    [5000 * M, 0.15, 126 * M],
    [8800 * M, 0.24, 576 * M],
    [15000 * M, 0.35, 1544 * M],
    [30000 * M, 0.38, 1994 * M],
    [50000 * M, 0.40, 2594 * M],
    [100000 * M, 0.42, 3594 * M],
    [Infinity, 0.45, 6594 * M],
  ];
  function taxOf(base) {
    if (base <= 0) return 0;
    for (const [up, r, minus] of BRACKETS) if (base <= up) return Math.floor(base * r - minus);
    return 0;
  }
  function marginalRate(base) {
    for (const [up, r] of BRACKETS) if (base <= up) return r;
    return 0.45;
  }

  // 근로소득세액공제 (한도 포함)
  function earnedCredit(calcTax, g) {
    let c = calcTax <= 130 * M ? calcTax * 0.55 : 71.5 * M + (calcTax - 130 * M) * 0.3;
    let lim;
    if (g <= 3300 * M) lim = 74 * M;
    else if (g <= 7000 * M) lim = Math.max(74 * M - (g - 3300 * M) * 0.008, 66 * M);
    else if (g <= 12000 * M) lim = Math.max(66 * M - (g - 7000 * M) * 0.5, 50 * M);
    else lim = Math.max(50 * M - (g - 12000 * M) * 0.5, 20 * M);
    return Math.floor(Math.min(c, lim));
  }

  // 4대보험 근로자 부담 추정 (2026년 요율)
  function estimateInsurance(g) {
    const monthly = g / 12;
    const pension = Math.min(Math.max(monthly, 40 * M), 637 * M) * 0.0475 * 12;
    const health = g * 0.03595;
    const care = health * 0.1314;
    const employ = g * 0.009;
    return { pension: Math.floor(pension), health: Math.floor(health + care), employ: Math.floor(employ) };
  }

  // 신용카드 등 소득공제
  function cardDeduction(d, g, kids) {
    const low = g <= 7000 * M;
    let credit = d.credit || 0, debit = d.debit || 0, culture = d.culture || 0;
    const market = d.market || 0, transit = d.transit || 0;
    if (!low) { credit += culture; culture = 0; }
    const thr = g * 0.25;
    const total = credit + debit + culture + market + transit;
    const info = { thr, total, used: 0, limitBase: 0, limitExtra: 0, value: 0 };
    if (total <= thr) return info;
    let full = credit * 0.15 + debit * 0.3 + culture * 0.3 + market * 0.4 + transit * 0.4;
    let rest = thr, minus = 0;
    const take = (amt, r) => { const t = Math.min(amt, rest); rest -= t; minus += t * r; };
    take(credit, 0.15); take(debit + culture, 0.3); take(market + transit, 0.4);
    const gross = Math.max(0, full - minus);
    const k = Math.min(kids, 2);
    const baseLim = low ? [300, 350, 400][k] * M : [250, 275, 300][k] * M;
    const extraLim = low ? 300 * M : 200 * M;
    const base = Math.min(gross, baseLim);
    const extraCap = market * 0.4 + transit * 0.4 + culture * 0.3;
    const extra = Math.min(Math.max(0, gross - base), extraLim, extraCap);
    info.limitBase = baseLim; info.limitExtra = extraLim;
    info.value = Math.floor(base + extra);
    info.gross = Math.floor(gross);
    return info;
  }

  function hometownCredit(a) {
    a = Math.min(a || 0, 2000 * M);
    const p1 = Math.min(a, 10 * M) * (100 / 110);
    const p2 = Math.max(0, Math.min(a, 20 * M) - 10 * M) * 0.4;
    const p3 = Math.max(0, a - 20 * M) * 0.15;
    return Math.floor(p1 + p2 + p3);
  }
  function generalDonationCredit(a, incomeAmt) {
    a = Math.min(a || 0, incomeAmt * 0.3);
    return Math.floor(Math.min(a, 1000 * M) * 0.15 + Math.max(0, a - 1000 * M) * 0.3);
  }

  function childCredit(n) {
    if (n <= 0) return 0;
    if (n === 1) return 25 * M;
    if (n === 2) return 55 * M;
    return 55 * M + (n - 2) * 40 * M;
  }

  /* d: 입력값. 반환: 상세 결과 */
  function compute(d) {
    const salary = Math.max(0, d.salary || 0);
    const g = Math.max(0, salary - (d.nontax || 0)); // 총급여
    const earnedDed = earnedDeduction(g);
    const incomeAmt = g - earnedDed; // 근로소득금액

    // 인적공제
    const kidsBasic = d.kidsBasic || 0;
    const people = 1 + (d.spouse ? 1 : 0) + kidsBasic + (d.elders || 0);
    let personal = people * 150 * M;
    personal += (d.over70 || 0) * 100 * M + (d.disabled || 0) * 200 * M;
    if (d.singleParent) personal += 100 * M;
    else if (d.woman && incomeAmt <= 3000 * M) personal += 50 * M;

    // 4대보험
    const est = estimateInsurance(g);
    const ins = d.insAuto === false ? { pension: d.pension || 0, health: d.health || 0, employ: d.employ || 0 } : est;

    const homeless = !!d.homeless;
    const subscription = homeless && g <= 7000 * M ? Math.floor(Math.min(d.subscription || 0, 300 * M) * 0.4) : 0;
    const card = cardDeduction(d, g, kidsBasic);
    const comboCap = 2500 * M; // 소득공제 종합한도(청약·카드 등)
    const capped = Math.min(subscription + card.value, comboCap);

    // 세액공제(특별세액 외)
    const kids8 = Math.min(d.kids8 || 0, kidsBasic);
    const child = childCredit(kids8);
    const birth = [0, 30 * M, 50 * M, 70 * M][d.birth || 0] || 0;
    const marriage = d.married ? 50 * M : 0;
    const pRate = g <= 5500 * M ? 0.15 : 0.12;
    const pensionBase = Math.min(Math.min(d.pensionSaving || 0, 600 * M) + (d.irp || 0), 900 * M);
    const pensionCr = Math.floor(pensionBase * pRate);
    const hometown = hometownCredit(d.donHometown);

    // 특별세액공제
    const insCr = Math.floor(Math.min(d.insurance || 0, 100 * M) * 0.12);
    const thr3 = g * 0.03;
    const other = (d.medOther || 0) - thr3;
    const medBase = other >= 0 ? Math.min(other, 700 * M) + (d.medSelf || 0) : Math.max(0, (d.medSelf || 0) + other);
    const medCr = Math.floor(medBase * 0.15);
    const eduBase = (d.eduSelf || 0) + Math.min(d.eduSchool || 0, 300 * M * Math.max(1, d.eduSchoolCnt || 1)) +
      Math.min(d.eduUniv || 0, 900 * M * Math.max(1, d.eduUnivCnt || 1));
    const eduCr = Math.floor(eduBase * 0.15);
    const donCr = generalDonationCredit(d.donGeneral, incomeAmt);
    const rentCr = homeless && g <= 8000 * M ? Math.floor(Math.min(d.rent || 0, 1000 * M) * (g <= 5500 * M ? 0.17 : 0.15)) : 0;

    function scenario(itemized) {
      const special = itemized ? ins.health + ins.employ : 0;
      const dedTotal = personal + ins.pension + special + capped;
      const base = Math.max(0, incomeAmt - dedTotal);
      const calc = taxOf(base);
      const credits = {
        earned: earnedCredit(calc, g), child, birth, marriage, pension: pensionCr, hometown,
        insurance: itemized ? insCr : 0, medical: itemized ? medCr : 0, education: itemized ? eduCr : 0,
        donation: itemized ? donCr : 0, rent: itemized ? rentCr : 0, standard: itemized ? 0 : 13 * M,
      };
      const sum = Object.values(credits).reduce((a, b) => a + b, 0);
      const decided = Math.max(0, Math.floor(calc - sum));
      return { itemized, special, dedTotal, base, calc, credits, creditSum: sum, decided };
    }
    const A = scenario(true), B = scenario(false);
    const best = B.decided < A.decided ? B : A;

    // 기납부세액
    let paid, paidEstimated = false;
    if (d.paidMode === 'month') paid = Math.floor((d.paidMonthly || 0) * (d.months || 12));
    else if (d.paidMode === 'year') paid = Math.floor(d.paidYear || 0);
    else { paid = estimateWithheld(g, incomeAmt, people, kids8, ins); paidEstimated = true; }

    const refundIncome = paid - best.decided; // +면 환급
    const refundTotal = Math.floor(refundIncome * 1.1); // 지방소득세 10% 포함
    return {
      salary, g, earnedDed, incomeAmt, people, personal, ins, card, subscription, capped,
      scenarioA: A, scenarioB: B, best, paid, paidEstimated, refundIncome, refundTotal,
      decidedTotal: Math.floor(best.decided * 1.1),
      marginal: marginalRate(best.base), pRate,
    };
  }

  // 간이세액표 방식으로 1년 원천징수액 추정 (특별소득공제 등은 간이세액표 산식 사용)
  function estimateWithheld(g, incomeAmt, people, kids8, ins) {
    let special;
    if (people <= 2) {
      if (g <= 3000 * M) special = 310 * M + g * 0.04;
      else if (g <= 4500 * M) special = 310 * M + g * 0.04 - (g - 3000 * M) * 0.05;
      else if (g <= 7000 * M) special = 310 * M + g * 0.015;
      else special = 310 * M + g * 0.005;
    } else {
      if (g <= 3000 * M) special = 500 * M + g * 0.07;
      else if (g <= 4500 * M) special = 500 * M + g * 0.07 - (g - 3000 * M) * 0.05;
      else if (g <= 7000 * M) special = 500 * M + g * 0.015;
      else special = 500 * M + g * 0.005;
      special += Math.max(0, g - 4000 * M) * 0.04;
    }
    const base = Math.max(0, incomeAmt - people * 150 * M - ins.pension - special);
    const calc = taxOf(base);
    const t = calc - earnedCredit(calc, g) - childCredit(kids8);
    return Math.max(0, Math.floor(t));
  }

  // 절세 팁: 입력을 조금 바꿨을 때 늘어나는 환급액
  function tips(d) {
    const now = compute(d);
    const out = [];
    const gain = (mod) => compute(Object.assign({}, d, mod)).refundTotal - now.refundTotal;
    const ps = d.pensionSaving || 0, irp = d.irp || 0;
    const room = Math.max(0, 900 * M - Math.min(ps, 600 * M) - irp);
    if (room > 0 && now.best.decided > 0) {
      const add = Math.min(room, 300 * M);
      const gv = gain({ irp: irp + add });
      if (gv > 0) out.push({ key: 'pension', add, gain: gv, text: `연금저축·IRP에 ${won(add)} 더 넣으면` });
    }
    if (!d.homeless && now.g <= 8000 * M && (d.rent || 0) === 0)
      out.push({ key: 'rent', text: '무주택 세대주로 월세를 살면 월세의 15~17%를 돌려받아요 (연 1,000만원까지).' });
    const credit = d.credit || 0;
    if (credit > now.g * 0.25) {
      const mv = Math.min(credit - now.g * 0.25, 500 * M);
      const gv = gain({ credit: credit - mv, debit: (d.debit || 0) + mv });
      if (gv > 0) out.push({ key: 'debit', add: mv, gain: gv, text: `카드 ${won(mv)}을 체크카드로 썼다면` });
    }
    if ((d.donHometown || 0) < 10 * M && now.best.decided > 0) {
      const gv = gain({ donHometown: 10 * M });
      if (gv > 0) out.push({ key: 'hometown', add: 10 * M, gain: gv, text: '고향사랑기부 10만원을 하면 (답례품 3만원도 받아요)' });
    }
    return out;
  }

  function won(n) {
    n = Math.round(n);
    const abs = Math.abs(n);
    if (abs >= 100000000) {
      const e = Math.floor(abs / 100000000), m = Math.round((abs % 100000000) / 10000);
      return (n < 0 ? '-' : '') + e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') + '만' : '') + '원';
    }
    if (abs >= 10000) return (n < 0 ? '-' : '') + Math.round(abs / 10000).toLocaleString('ko-KR') + '만원';
    return n.toLocaleString('ko-KR') + '원';
  }

  const api = { compute, tips, won, taxOf, earnedDeduction, earnedCredit, cardDeduction, estimateInsurance, childCredit };
  if (typeof module !== 'undefined') module.exports = api; else root.TaxCalc = api;
})(this);
