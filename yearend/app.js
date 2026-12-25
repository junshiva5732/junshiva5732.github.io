/* 모아 연말정산 계산기 화면 */
(function () {
  'use strict';
  const T = window.TaxCalc, S = window.MoaSound;
  const KEY = 'moa_tax_2026_v1';
  const MAN = 10000;

  // 앱(안드로이드)에서 덮어쓰는 훅
  window.__taxInter = window.__taxInter || function (cb) { cb(); };
  window.__taxShare = window.__taxShare || null;

  const DEF = { salary: 5000 * MAN, nontax: 240 * MAN, paidMode: 'auto', paidMonthly: 0, months: 12, paidYear: 0,
    spouse: false, kidsBasic: 0, kids8: 0, birth: 0, elders: 0, over70: 0, disabled: 0, woman: false, singleParent: false, married: false,
    credit: 0, debit: 0, market: 0, transit: 0, culture: 0,
    pensionSaving: 0, irp: 0, insurance: 0, medSelf: 0, medOther: 0, eduSelf: 0, eduSchool: 0, eduSchoolCnt: 1, eduUniv: 0, eduUnivCnt: 1,
    homeless: false, rent: 0, subscription: 0, donHometown: 0, donGeneral: 0, insAuto: true, pension: 0, health: 0, employ: 0 };
  let d = Object.assign({}, DEF);
  try { Object.assign(d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => localStorage.setItem(KEY, JSON.stringify(d));

  const STEPS = [
    { title: '월급 정보', lead: '원천징수영수증이 없어도 괜찮아요. 연봉만 알면 계산돼요.', fields: [
      { id: 'salary', t: 'man', l: '올해 연봉 (세전, 상여금 포함)', h: '1월~12월에 받은(받을) 급여 전체예요.' },
      { id: 'nontax', t: 'man', l: '비과세 수당 (1년 합계)', h: '식대 월 20만원이면 240만원. 6세 이하 자녀 보육수당은 2026년부터 자녀 1명당 월 20만원까지 비과세예요.' },
      { id: 'paidMode', t: 'sel', l: '올해 월급에서 떼인 소득세', opts: [['auto', '잘 몰라요 (자동 추정)'], ['month', '월급명세서의 소득세 금액을 알아요'], ['year', '1년 합계를 알아요']] },
      { id: 'paidMonthly', t: 'won', l: '한 달 소득세 (지방소득세 빼고)', h: '월급명세서 \'소득세\' 칸 금액이에요.', show: () => d.paidMode === 'month' },
      { id: 'months', t: 'cnt', l: '일한 개월 수', max: 12, show: () => d.paidMode === 'month' },
      { id: 'paidYear', t: 'won', l: '1년 소득세 합계 (지방소득세 빼고)', show: () => d.paidMode === 'year' },
    ] },
    { title: '가족', lead: '내가 공제받을 가족만 넣어 주세요. 부양가족은 연 소득 100만원(근로만 있으면 총급여 500만원) 이하여야 해요.', fields: [
      { g: '부양가족' },
      { id: 'spouse', t: 'chk', l: '배우자를 공제받아요', h: '배우자 소득이 기준 이하일 때' },
      { id: 'kidsBasic', t: 'cnt', l: '20세 이하 자녀 수', h: '2006년 이후 태어난 자녀' },
      { id: 'kids8', t: 'cnt', l: '그중 8세 이상 자녀 수', h: '자녀세액공제: 1명 25만원, 2명 55만원, 셋째부터 1명당 40만원 더', max: () => d.kidsBasic },
      { id: 'birth', t: 'sel', l: '올해 태어나거나 입양한 아이', opts: [[0, '없어요'], [1, '첫째 (30만원 공제)'], [2, '둘째 (50만원 공제)'], [3, '셋째 이상 (70만원 공제)']] },
      { id: 'elders', t: 'cnt', l: '부모님 등 60세 이상 부양가족 수', h: '1966년 12월 31일 이전 출생, 따로 살아도 실제로 부양하면 돼요' },
      { g: '추가 공제' },
      { id: 'over70', t: 'cnt', l: '위 가족 중 70세 이상인 사람 수', h: '1명당 100만원 더 공제' },
      { id: 'disabled', t: 'cnt', l: '장애인 (본인 포함)', h: '1명당 200만원 더 공제' },
      { id: 'woman', t: 'chk', l: '부녀자 공제', h: '여성이면서 배우자가 있거나, 부양가족이 있는 세대주 (근로소득금액 3천만원 이하)' },
      { id: 'singleParent', t: 'chk', l: '한부모 (배우자 없이 자녀 부양)', h: '100만원 공제 (부녀자 공제와 중복 안 됨)' },
      { id: 'married', t: 'chk', l: '2024~2026년에 혼인신고 했어요', h: '결혼세액공제 50만원, 평생 한 번. 2026년 혼인신고분이 마지막이에요' },
    ] },
    { title: '카드·현금 사용', lead: '1월~12월에 쓴 금액이에요. 카드 앱 \'연말정산 사용내역\'에서 볼 수 있어요. 총급여의 25%를 넘게 쓴 만큼 공제돼요.', fields: [
      { id: 'credit', t: 'man', l: '신용카드', h: '공제율 15%. 아래 전통시장·교통·문화에 쓴 건 빼고 넣어 주세요' },
      { id: 'debit', t: 'man', l: '체크카드·현금영수증', h: '공제율 30%' },
      { id: 'market', t: 'man', l: '전통시장', h: '공제율 40%' },
      { id: 'transit', t: 'man', l: '대중교통', h: '공제율 40%' },
      { id: 'culture', t: 'man', l: '도서·공연·박물관·영화·체육시설', h: '총급여 7천만원 이하만 30% (넘으면 신용카드로 계산돼요)' },
      { html: () => `<div class="what">2026년부터 자녀가 있으면 카드 공제 한도가 올라가요. 총급여 7천만원 이하: 기본 300만원 → 자녀 1명 350만원, 2명 이상 400만원.</div>` },
    ] },
    { title: '절세 항목', lead: '해당하는 것만 넣으면 돼요. 비워 두면 0원으로 계산해요.', fields: [
      { g: '연금 (환급 효과가 제일 커요)' },
      { id: 'pensionSaving', t: 'man', l: '연금저축 납입액', h: '600만원까지, IRP와 합쳐 900만원까지 13.2~16.5% 환급' },
      { id: 'irp', t: 'man', l: 'IRP·퇴직연금 개인 납입액' },
      { g: '보험·의료' },
      { id: 'insurance', t: 'man', l: '보장성 보험료 (실손·암보험 등)', h: '100만원까지 12%' },
      { id: 'medSelf', t: 'man', l: '의료비: 본인·65세 이상·장애인·6세 이하 자녀', h: '한도 없음. 실손보험으로 돌려받은 금액은 빼 주세요' },
      { id: 'medOther', t: 'man', l: '의료비: 그 밖의 가족', h: '총급여 3%를 넘는 금액의 15% (700만원 한도)' },
      { g: '교육비 (15%)' },
      { id: 'eduSelf', t: 'man', l: '본인 교육비 (대학원 포함)' },
      { id: 'eduSchool', t: 'man', l: '자녀 유치원·어린이집·초중고', h: '2026년부터 9세 미만(초2 이하) 예체능 학원·체육시설도 돼요. 1명당 300만원 한도' },
      { id: 'eduSchoolCnt', t: 'cnt', l: '↑ 해당 자녀 수', min: 1, show: () => d.eduSchool > 0 },
      { id: 'eduUniv', t: 'man', l: '대학생 자녀 등록금', h: '1명당 900만원. 2026년부터 자녀가 알바해서 소득이 있어도 공제돼요' },
      { id: 'eduUnivCnt', t: 'cnt', l: '↑ 대학생 자녀 수', min: 1, show: () => d.eduUniv > 0 },
      { g: '집' },
      { id: 'homeless', t: 'chk', l: '무주택 세대주예요', h: '세대원도 일부 가능. 2026년부터 주말부부는 각자 월세 공제 (부부 합산 1,000만원)' },
      { id: 'rent', t: 'man', l: '1년 월세 합계', h: '총급여 8천만원 이하, 15~17%', show: () => d.homeless },
      { id: 'subscription', t: 'man', l: '주택청약종합저축 납입액', h: '총급여 7천만원 이하, 300만원까지 40% 소득공제', show: () => d.homeless },
      { g: '기부' },
      { id: 'donHometown', t: 'man', l: '고향사랑기부금', h: '10만원까지 전액, 2026년부터 10~20만원 구간 40%' },
      { id: 'donGeneral', t: 'man', l: '일반 기부금 (종교단체·자선단체)', h: '15% (1천만원 넘는 부분 30%)' },
      { g: '4대보험' },
      { id: 'insAuto', t: 'chk', l: '국민연금·건강·고용보험료 자동 계산', h: '2026년 요율로 추정해요. 끄면 직접 넣을 수 있어요' },
      { id: 'pension', t: 'man', l: '국민연금 (1년, 내가 낸 금액)', show: () => !d.insAuto },
      { id: 'health', t: 'man', l: '건강보험 + 장기요양 (1년)', show: () => !d.insAuto },
      { id: 'employ', t: 'man', l: '고용보험 (1년)', show: () => !d.insAuto },
    ] },
  ];

  let step = 0, resultCount = 0, lastInter = 0;
  const view = document.getElementById('view'), stepsEl = document.getElementById('steps');
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const won = T.won;

  function dday() {
    const now = new Date(Date.now() + 9 * 3600e3); // KST
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const open = Date.UTC(2027, 0, 15);
    const diff = Math.round((open - today) / 864e5);
    let t;
    if (diff > 0) t = `📅 국세청 연말정산 간소화 서비스 열리는 날 <b>1월 15일 (D-${diff})</b>. 미리 계산해 두고 빠진 공제를 챙기세요.`;
    else if (diff > -45) t = '📅 간소화 서비스가 열렸어요. 회사 제출 전에 빠진 공제가 없는지 확인해 보세요.';
    else t = '📅 놓친 공제는 5월 종합소득세 신고나 경정청구(5년 안)로 돌려받을 수 있어요.';
    document.getElementById('dday').innerHTML = t;
  }

  function fieldHtml(f) {
    if (f.g) return `<div class="grp">${f.g}</div>`;
    if (f.html) return f.html();
    if (f.show && !f.show()) return '';
    const v = d[f.id];
    const h = f.h ? `<div class="h">${f.h}</div>` : '';
    if (f.t === 'man' || f.t === 'won') {
      const shown = v ? (f.t === 'man' ? +(v / MAN).toFixed(2) : v) : '';
      return `<div class="f"><label class="l" for="i_${f.id}">${f.l}</label><div class="in"><input id="i_${f.id}" data-id="${f.id}" data-t="${f.t}" inputmode="numeric" placeholder="0" value="${shown}"><span>${f.t === 'man' ? '만원' : '원'}</span></div><div class="conv" id="c_${f.id}">${v ? '= ' + won(v) : ''}</div>${h}</div>`;
    }
    if (f.t === 'cnt') return `<div class="f"><label class="l">${f.l}</label><div class="cnt"><button data-cnt="${f.id}" data-d="-1">−</button><b id="n_${f.id}">${v}</b><button data-cnt="${f.id}" data-d="1">＋</button><span style="color:var(--sub);font-size:14px">${f.id === 'months' ? '개월' : '명'}</span></div>${h}</div>`;
    if (f.t === 'chk') return `<div class="f"><label class="chk ${v ? 'on' : ''}"><input type="checkbox" data-id="${f.id}" ${v ? 'checked' : ''}><div>${f.l}${f.h ? `<small>${f.h}</small>` : ''}</div></label></div>`;
    if (f.t === 'sel') return `<div class="f"><label class="l">${f.l}</label><select data-id="${f.id}">${f.opts.map(([k, t]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${t}</option>`).join('')}</select>${h}</div>`;
    return '';
  }

  function renderSteps(n) {
    stepsEl.innerHTML = STEPS.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('') + `<i class="${n >= STEPS.length ? 'on' : ''}"></i>`;
  }

  function render() {
    renderSteps(step);
    const s = STEPS[step];
    view.innerHTML = `<h2>${step + 1}. ${s.title}</h2><p class="lead">${s.lead}</p>${s.fields.map(fieldHtml).join('')}
      <div class="nav">${step > 0 ? '<button class="btn sub" id="prev">이전</button>' : ''}<button class="btn ${step === STEPS.length - 1 ? 'mint' : ''}" id="next">${step === STEPS.length - 1 ? '환급액 계산하기' : '다음'}</button></div>
      ${step === 0 ? '<button class="btn sub" id="quick" style="width:100%;margin-top:10px;flex:none">연봉만으로 바로 계산</button>' : ''}`;
    bind();
  }

  function bind() {
    view.querySelectorAll('input[data-t]').forEach((el) => el.addEventListener('input', () => {
      const raw = el.value.replace(/[^0-9.]/g, '');
      const n = parseFloat(raw) || 0;
      d[el.dataset.id] = Math.round(el.dataset.t === 'man' ? n * MAN : n);
      document.getElementById('c_' + el.dataset.id).textContent = d[el.dataset.id] ? '= ' + won(d[el.dataset.id]) : '';
      save();
    }));
    view.querySelectorAll('input[type=checkbox]').forEach((el) => el.addEventListener('change', () => {
      d[el.dataset.id] = el.checked; save(); S.sfx.tap(); keepScroll(render);
    }));
    view.querySelectorAll('select').forEach((el) => el.addEventListener('change', () => {
      const v = el.value; d[el.dataset.id] = /^\d+$/.test(v) ? +v : v; save(); S.sfx.tap(); keepScroll(render);
    }));
    view.querySelectorAll('[data-cnt]').forEach((el) => el.addEventListener('click', () => {
      const id = el.dataset.cnt;
      const f = STEPS[step].fields.find((x) => x.id === id) || {};
      const max = typeof f.max === 'function' ? f.max() : (f.max ?? 20), min = f.min ?? 0;
      d[id] = Math.min(max, Math.max(min, (d[id] || 0) + +el.dataset.d));
      if (d.kids8 > d.kidsBasic) d.kids8 = d.kidsBasic;
      save(); S.sfx.tap(); keepScroll(render);
    }));
    const nx = document.getElementById('next'), pv = document.getElementById('prev'), q = document.getElementById('quick');
    nx && nx.addEventListener('click', () => {
      if (step === 0 && !d.salary) { alertField('i_salary'); return; }
      if (step < STEPS.length - 1) { step++; S.sfx.step(); render(); scrollTop(); } else showResult();
    });
    pv && pv.addEventListener('click', () => { step--; S.sfx.back(); render(); scrollTop(); });
    q && q.addEventListener('click', () => { if (!d.salary) { alertField('i_salary'); return; } showResult(); });
  }
  function alertField(id) { const el = document.getElementById(id); el.parentNode.style.borderColor = 'var(--red)'; el.focus(); }
  function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }
  function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

  function showResult() {
    resultCount++;
    const go = () => renderResult();
    // 전면 광고: 두 번째 계산부터, 2분 간격
    if (resultCount >= 2 && Date.now() - lastInter > 120e3) { lastInter = Date.now(); window.__taxInter(go); } else go();
  }

  function renderResult() {
    const r = T.compute(d), tips = T.tips(d), b = r.best;
    renderSteps(STEPS.length);
    const plus = r.refundTotal >= 0;
    const cr = b.credits;
    const crRows = [
      ['근로소득세액공제', cr.earned], ['자녀', cr.child], ['출산·입양', cr.birth], ['결혼', cr.marriage], ['연금저축·IRP', cr.pension],
      ['보험료', cr.insurance], ['의료비', cr.medical], ['교육비', cr.education], ['기부금', cr.donation + cr.hometown], ['월세', cr.rent], ['표준세액공제', cr.standard],
    ].filter((x) => x[1] > 0);
    view.innerHTML = `
      <div class="res-top pop">
        <div class="k">${plus ? '예상 환급액' : '추가로 낼 세금 (예상)'}</div>
        <div class="v ${plus ? 'plus' : 'minus'}" id="bigv">0원</div>
        <div class="s">지방소득세 포함 · 총급여 ${won(r.g)}</div>
        ${r.paidEstimated ? '<div class="badge">떼인 세금을 간이세액표로 추정했어요. 월급명세서 금액을 넣으면 더 정확해요.</div>' : ''}
      </div>
      <table>
        <tr><td>총급여</td><td>${fmt(r.g)}원</td></tr>
        <tr class="minor"><td>근로소득공제</td><td>−${fmt(r.earnedDed)}</td></tr>
        <tr class="minor"><td>인적공제 (${r.people}명)</td><td>−${fmt(r.personal)}</td></tr>
        <tr class="minor"><td>국민연금</td><td>−${fmt(r.ins.pension)}</td></tr>
        ${b.special ? `<tr class="minor"><td>건강·고용보험</td><td>−${fmt(b.special)}</td></tr>` : ''}
        ${r.capped ? `<tr class="minor"><td>카드·청약 소득공제</td><td>−${fmt(r.capped)}</td></tr>` : ''}
        <tr><td>과세표준</td><td>${fmt(b.base)}원</td></tr>
        <tr><td>산출세액 (세율 ${Math.round(r.marginal * 100)}%)</td><td>${fmt(b.calc)}원</td></tr>
        ${crRows.map(([k, v]) => `<tr class="minor"><td>${k}</td><td>−${fmt(v)}</td></tr>`).join('')}
        <tr><td>결정세액 (지방세 포함)</td><td>${fmt(r.decidedTotal)}원</td></tr>
        <tr><td>이미 떼인 세금 (지방세 포함)</td><td>${fmt(r.paid * 1.1)}원</td></tr>
        <tr class="sum"><td>${plus ? '돌려받을 돈' : '더 낼 돈'}</td><td>${fmt(Math.abs(r.refundTotal))}원</td></tr>
      </table>
      ${r.card.total > 0 && r.card.total <= r.card.thr ? `<div class="what">카드 사용액이 총급여의 25%(${won(r.card.thr)})를 넘지 않아서 카드 공제는 0원이에요. ${won(r.card.thr - r.card.total)} 더 쓰면 그때부터 공제가 시작돼요.</div>` : ''}
      ${b.itemized ? '' : '<div class="what">공제 항목이 적어서 표준세액공제 13만원이 더 유리해 그걸로 계산했어요.</div>'}
      ${tips.length ? `<div class="tips"><h2 style="font-size:16px">💡 이렇게 하면 더 돌려받아요</h2>${tips.map((t) => `<div class="tip">${t.gain ? `${t.text} <b>+${won(t.gain)}</b> 더 환급` : t.text}</div>`).join('')}
        <div class="h" style="font-size:12px;color:var(--sub)">연금저축·IRP·기부는 12월 31일까지 낸 금액만 올해 공제돼요.</div></div>` : ''}
      <div class="nav"><button class="btn sub" id="edit">고치기</button><button class="btn mint" id="share">결과 공유하기</button></div>
      <button class="btn sub" id="reset" style="width:100%;margin-top:10px;flex:none">처음부터 다시</button>
      <div class="note">이 결과는 2026년 귀속 세법(2026.1.1 시행 개정 포함)으로 계산한 예상치예요. 회사 연말정산 결과와 다를 수 있어요. 특히 떼인 세금, 공제 요건(부양가족 소득·나이 등), 감면(중소기업 취업자 소득세 감면 등)은 반영되지 않거나 단순하게 계산했어요. 정확한 금액은 <a href="https://www.hometax.go.kr">국세청 홈택스(hometax.go.kr)</a> 간소화 서비스와 회사 원천징수영수증으로 확인하세요. 세법 출처: <a href="https://www.nts.go.kr">국세청(nts.go.kr)</a>, <a href="https://www.law.go.kr/법령/소득세법">소득세법(law.go.kr)</a>. 이 앱은 정부 기관과 관련 없는 민간 계산기예요.</div>`;
    countUp(document.getElementById('bigv'), Math.abs(r.refundTotal));
    if (plus && r.refundTotal > 0) { S.sfx.coin(); rain(); } else S.sfx.sad();
    document.getElementById('edit').addEventListener('click', () => { step = 0; S.sfx.back(); render(); scrollTop(); });
    document.getElementById('reset').addEventListener('click', () => { d = Object.assign({}, DEF); save(); step = 0; S.sfx.back(); render(); scrollTop(); });
    document.getElementById('share').addEventListener('click', () => share(r));
    scrollTop();
  }

  function countUp(el, target) {
    const t0 = performance.now(), dur = 1100; let lastTick = 0;
    function f(t) {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * e) + '원';
      if (t - lastTick > 70 && p < 1) { S.sfx.tick(); lastTick = t; }
      if (p < 1) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  function rain() {
    for (let i = 0; i < 18; i++) {
      const c = document.createElement('div'); c.className = 'coin'; c.textContent = i % 3 ? '🪙' : '💸';
      c.style.left = Math.random() * 100 + 'vw'; c.style.animationDelay = Math.random() * 0.6 + 's';
      document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
    }
  }
  function share(r) {
    S.sfx.tap();
    const url = 'https://junshiva5732.github.io/yearend/';
    const text = r.refundTotal >= 0
      ? `내 2026년 연말정산 예상 환급액은 ${won(r.refundTotal)}! 1분 만에 계산해 봤어요.`
      : `내 연말정산, 오히려 ${won(-r.refundTotal)} 더 낼 수도 있대요 😱 너도 계산해 봐.`;
    if (window.__taxShare) return window.__taxShare(text + '\n' + url);
    if (navigator.share) navigator.share({ title: '모아 연말정산 계산기', text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => toast('링크를 복사했어요'));
  }
  function toast(m) {
    const t = document.createElement('div'); t.textContent = m;
    t.style.cssText = 'position:fixed;left:50%;bottom:40px;transform:translateX(-50%);background:#1b2333;color:#fff;padding:10px 16px;border-radius:20px;font-size:14px;z-index:10';
    document.body.appendChild(t); setTimeout(() => t.remove(), 1800);
  }

  const snd = document.getElementById('snd');
  const sndIcon = () => { snd.textContent = S.isOn() ? '🔊' : '🔇'; };
  snd.addEventListener('click', (e) => { e.stopPropagation(); S.setOn(!S.isOn()); sndIcon(); });
  sndIcon();

  // 안드로이드 뒤로가기: 이전 단계로. 처음 화면이면 false 반환(앱 종료)
  window.__taxBack = function () {
    if (stepsEl.querySelectorAll('i.on').length > STEPS.length) { step = STEPS.length - 1; render(); return true; }
    if (step > 0) { step--; render(); return true; }
    return false;
  };
  window.__tax = { d: () => d, compute: () => T.compute(d) };

  dday(); render();
})();
