/* 모아 랜덤 뽑기 — 사다리타기·제비뽑기·팀 나누기·순서·숫자·동전/주사위·룰렛 */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const view = $('#view');
  const S = window.MoaSound ? MoaSound.sfx : new Proxy({}, { get: () => () => {} });
  const SHARE_URL = 'https://junshiva5732.github.io/pick/';

  // ── 앱(WebView) 연결 훅: 앱이 덮어씀. 웹에서는 기본 동작
  window.__pickInter = window.__pickInter || function (cb) { cb(); };
  window.__pickShare = window.__pickShare || null;

  // ── 공정한 난수 (crypto, 치우침 없는 거절 표본)
  function rnd(n) {
    if (n <= 1) return 0;
    const lim = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  }
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('moa_pick_' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('moa_pick_' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const COLORS = ['#5B3DF5', '#F0466B', '#16B26E', '#FF8A00', '#0EA5E9', '#A855F7', '#E11D48', '#14B8A6', '#CA8A04', '#4F46E5', '#DB2777', '#059669'];
  const isFail = (s) => /꽝|탈락|벌칙|패배|x$/i.test(String(s));

  // ── 광고 관문: 3번째 뽑기부터, 2분에 한 번만 전면 광고
  let drawCount = 0, lastInter = Date.now();
  function gate(fn) {
    drawCount++;
    if (drawCount >= 3 && Date.now() - lastInter > 120e3) { lastInter = Date.now(); window.__pickInter(fn); }
    else fn();
  }

  // ── 공용 UI
  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }

  function share(text) {
    const full = text + '\n\n' + SHARE_URL;
    if (window.__pickShare) return window.__pickShare(full);
    if (navigator.share) return navigator.share({ text: full }).catch(() => {});
    (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(() => toast('결과를 복사했어요'), () => toast('공유를 할 수 없어요'));
  }

  const modal = $('#modal'), sheet = $('#sheet');
  function openModal(o) {
    // o: {title, big, list:[[a,b,win]], shareText, buttons:[{t,cls,fn}]}
    let h = '';
    if (o.title) h += `<h3>${esc(o.title)}</h3>`;
    if (o.big != null) h += `<div class="res">${esc(o.big)}</div>`;
    if (o.list) h += `<ul class="resl">${o.list.map((r) => `<li class="${r[2] ? 'win' : ''}"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></li>`).join('')}</ul>`;
    const btns = (o.buttons || []).slice();
    if (o.shareText) btns.unshift({ t: '결과 공유', cls: 'y', fn: () => share(o.shareText) });
    btns.push({ t: '닫기', cls: 'ghost', fn: closeModal });
    h += `<div class="row">${btns.map((b, i) => `<button class="btn sm ${b.cls || ''}" data-mb="${i}">${esc(b.t)}</button>`).join('')}</div>`;
    sheet.innerHTML = h;
    $$('[data-mb]', sheet).forEach((el) => el.addEventListener('click', () => { S.tap(); btns[+el.dataset.mb].fn(); }));
    modal.classList.add('on');
  }
  function closeModal() { modal.classList.remove('on'); }
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  // 꽃가루
  const cv = $('#confetti'), cx = cv.getContext('2d');
  let parts = [], confRAF = 0;
  function confetti() {
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
    for (let i = 0; i < 90; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * 0.4, vx: (Math.random() - .5) * 11, vy: -Math.random() * 12 - 4, r: Math.random() * 6 + 4, c: COLORS[i % COLORS.length], a: Math.random() * 6, life: 0 });
    if (!confRAF) confRAF = requestAnimationFrame(confStep);
  }
  function confStep() {
    const d = devicePixelRatio; cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.life < 110);
    parts.forEach((p) => {
      p.life++; p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += 0.2;
      cx.save(); cx.translate(p.x * d, p.y * d); cx.rotate(p.a); cx.globalAlpha = Math.max(0, 1 - p.life / 110);
      cx.fillStyle = p.c; cx.fillRect(-p.r * d / 2, -p.r * d / 4, p.r * d, p.r * d / 2); cx.restore();
    });
    confRAF = parts.length ? requestAnimationFrame(confStep) : 0;
    if (!parts.length) cx.clearRect(0, 0, cv.width, cv.height);
  }

  function stepper(label, val, min, max, onCh) {
    const el = document.createElement('div'); el.className = 'stepper';
    el.innerHTML = `<label>${esc(label)}</label><div class="ctl"><button data-d="-1">−</button><b>${val}</b><button data-d="1">+</button></div>`;
    const b = $('b', el);
    el.set = (v, lo, hi) => { if (lo != null) min = lo; if (hi != null) max = hi; val = Math.max(min, Math.min(max, v)); b.textContent = val; };
    $$('button', el).forEach((bt) => bt.addEventListener('click', () => {
      const nv = Math.max(min, Math.min(max, val + +bt.dataset.d));
      if (nv === val) return; val = nv; b.textContent = val; S.tap(); onCh(val);
    }));
    el.get = () => val;
    return el;
  }

  // 이름(항목) 편집기: 칩 + 입력, 쉼표로 여러 개 한 번에
  function listEditor(list, onCh, opt) {
    const el = document.createElement('div');
    const max = opt.max || 30;
    function render() {
      el.innerHTML = `<div class="chips">${list.map((n, i) => `<span class="chip" style="${opt.color ? 'background:' + COLORS[i % COLORS.length] + '1F' : ''}"><span>${esc(n)}</span><button data-i="${i}" aria-label="빼기">✕</button></span>`).join('') || `<span class="hint">아직 없어요. 아래에 입력해 주세요.</span>`}</div>
        <div class="addrow"><input maxlength="20" placeholder="${esc(opt.ph || '이름 입력 (쉼표로 여러 명)')}" enterkeyhint="done"><button class="btn sm" data-add>추가</button></div>
        <div class="quick">${(opt.quick || []).map((q, i) => `<button data-q="${i}">${esc(q.t)}</button>`).join('')}<button data-num>+ 번호로 추가</button><button data-clr>모두 지우기</button></div>`;
      const inp = $('input', el);
      const add = () => {
        const parts = inp.value.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean);
        if (!parts.length) { inp.focus(); return; }
        for (const p of parts) { if (list.length >= max) { toast(`최대 ${max}개까지 넣을 수 있어요`); break; } list.push(p.slice(0, 20)); }
        S.add(); save(); render(); $('input', el).focus();
      };
      $('[data-add]', el).addEventListener('click', add);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      $$('[data-i]', el).forEach((b) => b.addEventListener('click', () => { list.splice(+b.dataset.i, 1); S.del(); save(); render(); }));
      $('[data-num]', el).addEventListener('click', () => {
        if (list.length >= max) return toast(`최대 ${max}개까지 넣을 수 있어요`);
        let k = list.length + 1; while (list.includes(k + '번')) k++;
        list.push(k + '번'); S.add(); save(); render();
      });
      $('[data-clr]', el).addEventListener('click', () => { list.length = 0; S.del(); save(); render(); });
      $$('[data-q]', el).forEach((b) => b.addEventListener('click', () => { const q = opt.quick[+b.dataset.q]; list.length = 0; q.v.forEach((x) => list.push(x)); S.add(); save(); render(); }));
    }
    function save() { onCh(list); }
    render();
    el.refresh = render;
    return el;
  }

  function box(title, sub) {
    const el = document.createElement('section'); el.className = 'box';
    el.innerHTML = `<h2>${title}${sub ? `<em>${esc(sub)}</em>` : ''}</h2>`;
    return el;
  }
  function bigBtn(text, fn, cls) {
    const b = document.createElement('button'); b.className = 'btn big ' + (cls || ''); b.textContent = text;
    b.addEventListener('click', () => { S.tap(); fn(); });
    return b;
  }
  function btnRow(btns) {
    const r = document.createElement('div'); r.className = 'row'; r.style.marginTop = '10px';
    btns.forEach((b) => {
      const e = document.createElement('button'); e.className = 'btn sm ' + (b.cls || ''); e.textContent = b.t; e.style.flex = '1';
      e.addEventListener('click', () => { S.tap(); b.fn(); }); r.appendChild(e);
    });
    return r;
  }

  // ── 공용 데이터
  const names = store.get('names', ['민준', '서연', '도윤', '하은']);
  const saveNames = () => store.set('names', names);

  // ── 화면 이동
  const TOOLS = [
    { id: 'ladder', ic: '🪜', t: '사다리타기', d: '이름을 누르면 길 따라 내려가요' },
    { id: 'lots', ic: '🎟️', t: '제비뽑기', d: '당첨·꽝 카드를 한 장씩 뒤집기' },
    { id: 'team', ic: '👥', t: '팀 나누기', d: '공평하게 랜덤으로 편 가르기' },
    { id: 'order', ic: '🏁', t: '순서 정하기', d: '발표·청소 순서를 한 번에' },
    { id: 'number', ic: '🔢', t: '숫자 뽑기', d: '번호 추첨, 중복 없이' },
    { id: 'coin', ic: '🪙', t: '동전·주사위', d: '앞뒤 던지기, 주사위 굴리기' },
    { id: 'wheel', ic: '🎡', t: '룰렛 돌리기', d: '점심 메뉴·벌칙·당번을 돌려서 정해요', wide: 1 },
  ];
  let cur = 'home', backFn = null, cleanup = null;
  function go(id) {
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    backFn = null; cur = id; closeModal();
    view.innerHTML = ''; window.scrollTo(0, 0);
    $('#back').classList.toggle('hide', id === 'home');
    const t = TOOLS.find((x) => x.id === id);
    $('#title').textContent = t ? t.t : '모아 랜덤 뽑기';
    document.title = (t ? t.t + ' - ' : '') + '모아 랜덤 뽑기';
    store.set('last', id);
    R[id]();
  }
  $('#back').addEventListener('click', () => { S.tap(); window.__pickBack(); });
  window.__pickBack = function () {
    if (modal.classList.contains('on')) { closeModal(); return true; }
    if (backFn) { const f = backFn; backFn = null; f(); return true; }
    if (cur !== 'home') { go('home'); return true; }
    return false;
  };
  const sndBtn = $('#snd');
  const sndIcon = () => { sndBtn.textContent = window.MoaSound && MoaSound.isOn() ? '🔊' : '🔇'; };
  sndBtn.addEventListener('click', () => { if (!window.MoaSound) return; MoaSound.setOn(!MoaSound.isOn()); sndIcon(); toast(MoaSound.isOn() ? '소리 켬' : '소리 끔'); });
  sndIcon();

  const R = {};

  // ═════ 홈
  R.home = function () {
    view.innerHTML = `<div class="hero"><b>무엇을 정할까요?</b><span>사다리타기·제비뽑기·팀 나누기를 한 곳에서</span></div>
      <div class="grid">${TOOLS.map((t) => `<button class="tool ${t.wide ? 'wide' : ''}" data-go="${t.id}"><span class="ic">${t.ic}</span><span><b>${t.t}</b><br><small>${t.d}</small></span></button>`).join('')}</div>
      <div class="foot">모든 뽑기는 이 기기 안에서 공정한 무작위로 처리돼요.<br>입력한 이름은 이 기기에만 저장돼요.<br><a href="privacy.html">개인정보처리방침</a> · © 모아먼트</div>`;
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => { S.tap(); go(b.dataset.go); }));
  };

  // ═════ 사다리타기
  const lad = store.get('ladder', { mode: 'win', wins: 1, hide: true, custom: ['당첨', '꽝'] });
  R.ladder = function () {
    const b1 = box('참가자', '2~12명');
    b1.appendChild(listEditor(names, saveNames, { max: 12, color: 1 }));
    const b2 = box('아래 칸 (결과)');
    const seg = document.createElement('div'); seg.className = 'seg';
    seg.innerHTML = `<button data-m="win">당첨/꽝</button><button data-m="rank">순서 1·2·3</button><button data-m="custom">직접 입력</button>`;
    const area = document.createElement('div');
    const custom = lad.custom;
    function drawMode() {
      $$('button', seg).forEach((b) => b.classList.toggle('on', b.dataset.m === lad.mode));
      area.innerHTML = '';
      if (lad.mode === 'win') {
        area.appendChild(stepper('당첨 칸 수', lad.wins, 1, 11, (v) => { lad.wins = v; store.set('ladder', lad); }));
        area.insertAdjacentHTML('beforeend', '<p class="hint">나머지 칸은 모두 "꽝"이 돼요.</p>');
      } else if (lad.mode === 'rank') {
        area.innerHTML = '<p class="hint">아래 칸에 1, 2, 3 … 순서가 들어가요. 발표·청소 순서 정할 때 좋아요.</p>';
      } else {
        area.appendChild(listEditor(custom, () => store.set('ladder', lad), { max: 12, ph: '예: 커피 쏘기, 청소, 통과', quick: [{ t: '벌칙 모음', v: ['커피 쏘기', '청소 당번', '노래 한 곡', '통과', '통과', '통과'] }, { t: '간식 고르기', v: ['치킨', '피자', '떡볶이', '햄버거'] }] }));
        area.insertAdjacentHTML('beforeend', '<p class="hint">칸이 사람 수보다 적으면 나머지는 "통과"로 채워요.</p>');
      }
    }
    $$('button', seg).forEach((b) => b.addEventListener('click', () => { S.tap(); lad.mode = b.dataset.m; store.set('ladder', lad); drawMode(); }));
    b2.append(seg, area); drawMode();
    const chk = document.createElement('label'); chk.className = 'check';
    chk.innerHTML = `<input type="checkbox" ${lad.hide ? 'checked' : ''}> 결과 칸 가려두기 (한 명씩 공개)`;
    $('input', chk).addEventListener('change', (e) => { lad.hide = e.target.checked; store.set('ladder', lad); });
    b2.appendChild(chk);
    view.append(b1, b2, bigBtn('사다리 만들기', () => {
      if (names.length < 2) return toast('참가자를 2명 이상 넣어 주세요');
      gate(ladderPlay);
    }));
  };

  function ladderResults(n) {
    if (lad.mode === 'rank') return Array.from({ length: n }, (_, i) => `${i + 1}번째`);
    if (lad.mode === 'win') { const w = Math.min(lad.wins, n - 1); return Array.from({ length: n }, (_, i) => (i < w ? '당첨' : '꽝')); }
    const c = lad.custom.slice(0, n); while (c.length < n) c.push('통과'); return c;
  }

  function makeRungs(n, L) {
    const r = Array.from({ length: L }, () => new Array(Math.max(0, n - 1)).fill(false));
    for (let k = 0; k < L; k++) for (let i = 0; i < n - 1; i++) if (!(i > 0 && r[k][i - 1]) && rnd(100) < 42) r[k][i] = true;
    for (let i = 0; i < n - 1; i++) { // 모든 칸 사이에 가로줄 최소 2개
      let c = r.reduce((s, row) => s + (row[i] ? 1 : 0), 0), tries = 0;
      while (c < 2 && tries++ < 50) { const k = rnd(L); if (!r[k][i] && !(i > 0 && r[k][i - 1]) && !(i < n - 2 && r[k][i + 1])) { r[k][i] = true; c++; } }
    }
    return r;
  }

  function ladderPlay() {
    view.innerHTML = '';
    backFn = () => go('ladder');
    const ppl = names.slice(), n = ppl.length;
    const res = shuffle(ladderResults(n));
    const L = Math.max(8, Math.min(14, n + 6));
    const rungs = makeRungs(n, L);
    const wrap = document.createElement('div'); wrap.className = 'ladder-wrap';
    const inner = document.createElement('div');
    const minW = n * 56;
    inner.style.minWidth = minW + 'px';
    const cols = `repeat(${n},1fr)`;
    inner.innerHTML = `<div class="lnames" style="grid-template-columns:${cols}">${ppl.map((p, i) => `<button data-p="${i}" style="border-color:${COLORS[i % COLORS.length]}">${esc(p)}</button>`).join('')}</div>
      <canvas class="lad"></canvas>
      <div class="lres" style="grid-template-columns:${cols}">${res.map((r, i) => `<div data-r="${i}" class="${lad.hide ? 'cover' : (isFail(r) ? '' : 'win')}">${lad.hide ? '?' : esc(r)}</div>`).join('')}</div>`;
    wrap.appendChild(inner);
    const hint = document.createElement('p'); hint.className = 'hint'; hint.style.textAlign = 'center';
    hint.textContent = '위의 이름을 누르면 사다리를 타고 내려가요';
    view.append(wrap, hint);
    view.appendChild(btnRow([
      { t: '전체 결과', cls: 'y', fn: showAll },
      { t: '다시 섞기', fn: () => gate(ladderPlay) },
      { t: '설정', cls: 'ghost', fn: () => go('ladder') },
    ]));
    const canvas = $('canvas', inner), g = canvas.getContext('2d');
    let W = 0, H = 300, dpr = devicePixelRatio || 1;
    function size() { W = inner.clientWidth; H = Math.max(260, Math.min(420, L * 28)); canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.height = H + 'px'; }
    const X = (i) => ((i + 0.5) * W) / n;
    const Y = (k) => 8 + ((k + 1) * (H - 16)) / (L + 1);
    function pathOf(s) {
      let c = s; const pts = [[X(c), 0]];
      for (let k = 0; k < L; k++) {
        if (c < n - 1 && rungs[k][c]) { pts.push([X(c), Y(k)]); c++; pts.push([X(c), Y(k)]); }
        else if (c > 0 && rungs[k][c - 1]) { pts.push([X(c), Y(k)]); c--; pts.push([X(c), Y(k)]); }
      }
      pts.push([X(c), H]);
      return { pts, end: c };
    }
    const done = {}; // 시작번호 → 그린 길이 비율 1
    let anim = null;
    function base() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = '#D9D3F2';
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), H); g.stroke(); }
      for (let k = 0; k < L; k++) for (let i = 0; i < n - 1; i++) if (rungs[k][i]) { g.beginPath(); g.moveTo(X(i), Y(k)); g.lineTo(X(i + 1), Y(k)); g.stroke(); }
    }
    function strokePath(pts, upto, color) {
      g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      let left = upto, last = pts[0];
      for (let j = 1; j < pts.length; j++) {
        const p = pts[j], d = Math.hypot(p[0] - last[0], p[1] - last[1]);
        if (left >= d) { g.lineTo(p[0], p[1]); left -= d; last = p; }
        else { const t = left / d; g.lineTo(last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t); last = [last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t]; left = 0; break; }
      }
      g.stroke();
      return last;
    }
    const plen = (pts) => pts.reduce((s, p, j) => (j ? s + Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0), 0);
    function redraw(extra) {
      base();
      Object.keys(done).forEach((s) => { const pp = pathOf(+s); strokePath(pp.pts, 1e9, COLORS[s % COLORS.length]); });
      if (extra) {
        const head = strokePath(extra.pts, extra.len, extra.color);
        g.fillStyle = extra.color; g.beginPath(); g.arc(head[0], head[1], 8, 0, 7); g.fill();
      }
    }
    function reveal(s, sound) {
      const e = pathOf(s).end, cell = $(`[data-r="${e}"]`, inner), r = res[e];
      cell.classList.remove('cover'); cell.classList.toggle('win', !isFail(r)); cell.textContent = r;
      cell.style.boxShadow = `0 0 0 2px ${COLORS[s % COLORS.length]} inset`;
      $(`[data-p="${s}"]`, inner).classList.add('done');
      if (sound) { if (isFail(r)) S.fail(); else { S.win(); if (lad.mode !== 'rank') confetti(); } toast(`${ppl[s]} → ${r}`); }
    }
    function run(s) {
      if (anim || done[s]) { if (done[s]) toast(`${ppl[s]} → ${res[pathOf(s).end]}`); return; }
      const pp = pathOf(s), total = plen(pp.pts), color = COLORS[s % COLORS.length];
      const corners = []; let acc = 0; pp.pts.forEach((p, j) => { if (j) acc += Math.hypot(p[0] - pp.pts[j - 1][0], p[1] - pp.pts[j - 1][1]); corners.push(acc); });
      let t0 = performance.now(), ci = 1;
      const speed = Math.max(380, total / 2.4);
      anim = (now) => {
        const len = ((now - t0) / 1000) * speed;
        while (ci < corners.length - 1 && corners[ci] <= len) { ci++; S.step(); }
        if (len >= total) { anim = null; done[s] = 1; redraw(); reveal(s, true); if (Object.keys(done).length === n) setTimeout(showAll, 900); return; }
        redraw({ pts: pp.pts, len, color });
        raf = requestAnimationFrame(anim);
      };
      raf = requestAnimationFrame(anim);
    }
    let raf = 0;
    function showAll() {
      if (anim) return;
      for (let s = 0; s < n; s++) if (!done[s]) { done[s] = 1; reveal(s, false); }
      redraw(); S.done();
      const rows = ppl.map((p, s) => [p, res[pathOf(s).end], !isFail(res[pathOf(s).end])]);
      if (lad.mode === 'rank') rows.sort((a, b) => parseInt(a[1]) - parseInt(b[1]));
      openModal({ title: '사다리타기 결과', list: rows, shareText: '🪜 사다리타기 결과\n' + rows.map((r) => `${r[0]} → ${r[1]}`).join('\n') });
    }
    $$('[data-p]', inner).forEach((b) => b.addEventListener('click', () => run(+b.dataset.p)));
    size(); redraw();
    const onR = () => { size(); redraw(); };
    addEventListener('resize', onR);
    cleanup = () => { removeEventListener('resize', onR); cancelAnimationFrame(raf); anim = null; };
  }

  // ═════ 제비뽑기
  const lotCfg = store.get('lots', { total: 10, wins: 1, win: '당첨', lose: '꽝' });
  R.lots = function () {
    const b = box('제비 만들기');
    const st2 = stepper('당첨 개수', lotCfg.wins, 1, lotCfg.total, (v) => { lotCfg.wins = v; store.set('lots', lotCfg); });
    const st1 = stepper('전체 제비 수', lotCfg.total, 2, 60, (v) => { lotCfg.total = v; if (lotCfg.wins > v) lotCfg.wins = v; st2.set(lotCfg.wins, 1, v); store.set('lots', lotCfg); });
    b.append(st1, st2);
    b.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:8px"><div style="flex:1"><div class="hint" style="margin:0 0 4px">당첨 글자</div><input class="txt" data-w maxlength="10" value="${esc(lotCfg.win)}"></div><div style="flex:1"><div class="hint" style="margin:0 0 4px">꽝 글자</div><input class="txt" data-l maxlength="10" value="${esc(lotCfg.lose)}"></div></div>
      <div class="quick"><button data-pre="0">당첨 / 꽝</button><button data-pre="1">술래 / 통과</button><button data-pre="2">커피 쏘기 / 면제</button><button data-pre="3">O / X</button></div>`);
    const PRE = [['당첨', '꽝'], ['술래', '통과'], ['커피 쏘기', '면제'], ['O', 'X']];
    const wI = $('[data-w]', b), lI = $('[data-l]', b);
    const sv = () => { lotCfg.win = wI.value.trim() || '당첨'; lotCfg.lose = lI.value.trim() || '꽝'; store.set('lots', lotCfg); };
    wI.addEventListener('input', sv); lI.addEventListener('input', sv);
    $$('[data-pre]', b).forEach((x) => x.addEventListener('click', () => { const p = PRE[+x.dataset.pre]; wI.value = p[0]; lI.value = p[1]; S.tap(); sv(); }));
    view.append(b, bigBtn('제비 만들기', () => { sv(); gate(lotsPlay); }));
  };
  function lotsPlay() {
    view.innerHTML = ''; backFn = () => go('lots');
    const N = lotCfg.total, K = Math.min(lotCfg.wins, N);
    const deck = shuffle(Array.from({ length: N }, (_, i) => i < K));
    let opened = 0, found = 0;
    const status = document.createElement('p'); status.className = 'big-res'; status.style.fontSize = '17px';
    const upd = () => { status.textContent = `남은 ${lotCfg.win} ${K - found}개 · 연 제비 ${opened}/${N}`; };
    const grid = document.createElement('div'); grid.className = 'lots';
    grid.innerHTML = deck.map((w, i) => `<div class="lot" data-i="${i}"><div class="in"><div class="f">${i + 1}</div><div class="b ${w ? 'win' : ''}">${esc(w ? lotCfg.win : lotCfg.lose)}</div></div></div>`).join('');
    function open(el, quiet) {
      if (el.classList.contains('open')) return;
      el.classList.add('open'); opened++;
      const w = deck[+el.dataset.i]; if (w) found++;
      upd();
      if (quiet) return;
      S.flip();
      setTimeout(() => {
        if (w) { S.win(); confetti(); toast(`${+el.dataset.i + 1}번 → ${lotCfg.win}!`); } else S.fail();
        if (w && found === K) setTimeout(() => openModal({ title: '제비뽑기', big: `${lotCfg.win} 모두 나왔어요!`, shareText: `🎟️ 제비뽑기 ${N}개 중 ${lotCfg.win} ${K}개가 모두 나왔어요!`, buttons: [{ t: '다시 섞기', fn: () => gate(lotsPlay) }] }), 700);
      }, 420);
    }
    $$('.lot', grid).forEach((el) => el.addEventListener('click', () => open(el)));
    upd();
    view.append(status, grid, btnRow([
      { t: '모두 열기', cls: 'y', fn: () => { $$('.lot', grid).forEach((el) => open(el, true)); S.done(); } },
      { t: '다시 섞기', fn: () => gate(lotsPlay) },
      { t: '설정', cls: 'ghost', fn: () => go('lots') },
    ]));
  }

  // ═════ 팀 나누기
  const teamCfg = store.get('team', { mode: 'count', count: 2, per: 3 });
  const TEAM_NAMES = ['A팀', 'B팀', 'C팀', 'D팀', 'E팀', 'F팀', 'G팀', 'H팀', 'I팀', 'J팀'];
  R.team = function () {
    const b1 = box('참가자', '최대 30명');
    b1.appendChild(listEditor(names, saveNames, { max: 30 }));
    const b2 = box('나누는 방법');
    const seg = document.createElement('div'); seg.className = 'seg';
    seg.innerHTML = '<button data-m="count">팀 수로</button><button data-m="per">팀당 인원으로</button>';
    const area = document.createElement('div');
    function dm() {
      $$('button', seg).forEach((x) => x.classList.toggle('on', x.dataset.m === teamCfg.mode));
      area.innerHTML = '';
      area.appendChild(teamCfg.mode === 'count'
        ? stepper('팀 수', teamCfg.count, 2, 10, (v) => { teamCfg.count = v; store.set('team', teamCfg); })
        : stepper('한 팀 인원', teamCfg.per, 1, 15, (v) => { teamCfg.per = v; store.set('team', teamCfg); }));
    }
    $$('button', seg).forEach((x) => x.addEventListener('click', () => { S.tap(); teamCfg.mode = x.dataset.m; store.set('team', teamCfg); dm(); }));
    b2.append(seg, area); dm();
    view.append(b1, b2, bigBtn('팀 나누기', () => {
      const k = teamCfg.mode === 'count' ? teamCfg.count : Math.ceil(names.length / teamCfg.per);
      if (names.length < 2) return toast('참가자를 2명 이상 넣어 주세요');
      if (k < 2) return toast('팀이 2개 이상 나오도록 인원을 줄여 주세요');
      if (k > names.length) return toast('팀 수가 사람 수보다 많아요');
      gate(() => teamPlay(Math.min(k, 10)));
    }));
  };
  async function teamPlay(k) {
    view.innerHTML = ''; backFn = () => go('team');
    const roll = document.createElement('div'); roll.className = 'big-res'; view.appendChild(roll);
    S.roll();
    let alive = true; cleanup = () => { alive = false; };
    for (let i = 0; i < 14 && alive; i++) { roll.textContent = names[rnd(names.length)]; await sleep(60); }
    if (!alive) return;
    roll.remove();
    const sh = shuffle(names), teams = Array.from({ length: k }, () => []);
    sh.forEach((p, i) => teams[i % k].push(p));
    const wrap = document.createElement('div'); wrap.className = 'teams';
    wrap.innerHTML = teams.map((t, i) => `<div class="team" style="animation-delay:${i * 0.15}s"><h3 style="background:${COLORS[i % COLORS.length]}"><span>${TEAM_NAMES[i]}</span><span>${t.length}명</span></h3><ul>${t.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('');
    view.appendChild(wrap);
    teams.forEach((_, i) => setTimeout(() => alive && S.add(), i * 150));
    setTimeout(() => alive && S.win(), k * 150 + 100);
    const text = '👥 팀 나누기 결과\n' + teams.map((t, i) => `${TEAM_NAMES[i]}: ${t.join(', ')}`).join('\n');
    view.appendChild(btnRow([
      { t: '결과 공유', cls: 'y', fn: () => share(text) },
      { t: '다시 나누기', fn: () => gate(() => teamPlay(k)) },
      { t: '설정', cls: 'ghost', fn: () => go('team') },
    ]));
  }

  // ═════ 순서 정하기
  R.order = function () {
    const b1 = box('참가자', '최대 30명');
    b1.appendChild(listEditor(names, saveNames, { max: 30 }));
    view.append(b1, bigBtn('순서 정하기', () => { if (names.length < 2) return toast('참가자를 2명 이상 넣어 주세요'); gate(orderPlay); }));
  };
  async function orderPlay() {
    view.innerHTML = ''; backFn = () => go('order');
    let alive = true; cleanup = () => { alive = false; };
    const sh = shuffle(names);
    const ul = document.createElement('ol'); ul.className = 'olist'; view.appendChild(ul);
    const text = '🏁 순서 정하기 결과\n' + sh.map((p, i) => `${i + 1}. ${p}`).join('\n');
    const rowEl = btnRow([
      { t: '결과 공유', cls: 'y', fn: () => share(text) },
      { t: '다시 정하기', fn: () => gate(orderPlay) },
      { t: '설정', cls: 'ghost', fn: () => go('order') },
    ]);
    S.roll(); await sleep(700);
    for (let i = 0; i < sh.length && alive; i++) {
      const li = document.createElement('li'); if (i === 0) li.className = 'top';
      li.innerHTML = `<i>${i + 1}</i><span>${esc(sh[i])}</span>`; ul.appendChild(li); S.tick(); S.step();
      await sleep(sh.length > 12 ? 160 : 300);
    }
    if (!alive) return;
    S.win(); view.appendChild(rowEl);
  }

  // ═════ 숫자 뽑기
  const numCfg = store.get('number', { min: 1, max: 45, count: 6, uniq: true, sort: true });
  R.number = function () {
    const b = box('범위와 개수');
    b.insertAdjacentHTML('beforeend', `<div class="numin"><input type="number" inputmode="numeric" data-k="min" value="${numCfg.min}"><span>부터</span><input type="number" inputmode="numeric" data-k="max" value="${numCfg.max}"><span>까지</span></div>`);
    const st = stepper('뽑을 개수', numCfg.count, 1, 50, (v) => { numCfg.count = v; store.set('number', numCfg); });
    b.appendChild(st);
    b.insertAdjacentHTML('beforeend', `<label class="check"><input type="checkbox" data-c="uniq" ${numCfg.uniq ? 'checked' : ''}> 같은 숫자 다시 안 나오기</label><label class="check"><input type="checkbox" data-c="sort" ${numCfg.sort ? 'checked' : ''}> 작은 숫자부터 보여주기</label>
      <div class="quick"><button data-pre="1,45,6">1~45 중 6개</button><button data-pre="1,100,1">1~100 중 1개</button><button data-pre="1,30,1">출석번호 1~30</button><button data-pre="1,10,3">1~10 중 3개</button></div>`);
    $$('[data-k]', b).forEach((i) => i.addEventListener('input', () => { const v = parseInt(i.value, 10); if (!isNaN(v)) { numCfg[i.dataset.k] = v; store.set('number', numCfg); } }));
    $$('[data-c]', b).forEach((i) => i.addEventListener('change', () => { numCfg[i.dataset.c] = i.checked; store.set('number', numCfg); }));
    $$('[data-pre]', b).forEach((x) => x.addEventListener('click', () => {
      const [a, z, c] = x.dataset.pre.split(',').map(Number); numCfg.min = a; numCfg.max = z; numCfg.count = c;
      $('[data-k="min"]', b).value = a; $('[data-k="max"]', b).value = z; st.set(c); store.set('number', numCfg); S.tap();
    }));
    const balls = document.createElement('div'); balls.className = 'balls';
    const res = box('결과'); res.appendChild(balls); res.classList.add('hidden');
    let lastText = '';
    const shareRow = btnRow([{ t: '결과 공유', cls: 'y', fn: () => share(lastText) }]); shareRow.classList.add('hidden'); res.appendChild(shareRow);
    let busy = false;
    view.append(b, bigBtn('숫자 뽑기', () => {
      if (busy) return;
      let lo = Math.min(numCfg.min, numCfg.max), hi = Math.max(numCfg.min, numCfg.max);
      if (hi - lo > 1e9) return toast('범위가 너무 커요');
      const range = hi - lo + 1, c = numCfg.count;
      if (numCfg.uniq && c > range) return toast(`이 범위에선 최대 ${range}개까지 뽑을 수 있어요`);
      gate(() => numPlay(lo, hi, c));
    }), res);
    async function numPlay(lo, hi, c) {
      busy = true; res.classList.remove('hidden'); balls.innerHTML = ''; shareRow.classList.add('hidden');
      let alive = true; cleanup = () => { alive = false; };
      const pool = new Set(), out = [];
      while (out.length < c) { const v = lo + rnd(hi - lo + 1); if (numCfg.uniq && pool.has(v)) continue; pool.add(v); out.push(v); }
      const show = numCfg.sort ? out.slice().sort((a, b) => a - b) : out;
      res.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const per = c > 10 ? 120 : 420;
      for (let i = 0; i < show.length && alive; i++) {
        const el = document.createElement('div'); el.className = 'ball roll'; balls.appendChild(el);
        if (show.length > 1) el.style.background = `radial-gradient(circle at 35% 30%,#fff6,${COLORS[i % COLORS.length]})`;
        const t0 = Date.now();
        while (Date.now() - t0 < per && alive) { el.textContent = lo + rnd(hi - lo + 1); S.tick(); await sleep(50); }
        el.classList.remove('roll'); el.textContent = show[i]; S.step();
      }
      busy = false;
      if (!alive) return;
      S.win();
      const text = `🔢 숫자 뽑기 (${lo}~${hi}) 결과\n${show.join(', ')}`;
      lastText = text; shareRow.classList.remove('hidden');
    }
  };

  // ═════ 동전·주사위
  const coinCfg = store.get('coin', { tab: 'coin', dice: 2 });
  R.coin = function () {
    const seg = document.createElement('div'); seg.className = 'seg';
    seg.innerHTML = '<button data-m="coin">🪙 동전 던지기</button><button data-m="dice">🎲 주사위</button>';
    const area = document.createElement('div');
    view.append(seg, area);
    $$('button', seg).forEach((x) => x.addEventListener('click', () => { S.tap(); coinCfg.tab = x.dataset.m; store.set('coin', coinCfg); dm(); }));
    function dm() { $$('button', seg).forEach((x) => x.classList.toggle('on', x.dataset.m === coinCfg.tab)); area.innerHTML = ''; (coinCfg.tab === 'coin' ? coinUI : diceUI)(area); }
    dm();
  };
  function coinUI(area) {
    const b = box('동전 던지기');
    b.insertAdjacentHTML('beforeend', `<div class="stage"><div class="coin"><div class="h">앞</div><div class="t">뒤</div></div></div><div class="big-res" data-res></div><div class="hist" data-h></div>`);
    const coin = $('.coin', b), rEl = $('[data-res]', b), hEl = $('[data-h]', b);
    let rot = 0, busy = false; const hist = []; let cnt = [0, 0];
    area.append(b, bigBtn('던지기', () => { if (!busy) gate(flip); }));
    function flip() {
      busy = true; rEl.textContent = ''; const back = rnd(2) === 1;
      const base = Math.ceil(rot / 360) * 360 + 360 * 5; rot = base + (back ? 180 : 0);
      coin.style.transition = 'transform 1.3s cubic-bezier(.2,.7,.25,1)'; coin.style.transform = `rotateY(${rot}deg)`;
      S.coin();
      setTimeout(() => {
        busy = false; rEl.textContent = back ? '뒷면!' : '앞면!'; S.done(); cnt[back ? 1 : 0]++;
        hist.unshift(back ? '뒤' : '앞'); if (hist.length > 12) hist.pop();
        hEl.innerHTML = `<span>앞 ${cnt[0]} · 뒤 ${cnt[1]}</span>` + hist.map((h) => `<span>${h}</span>`).join('');
      }, 1350);
    }
  }
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dieHTML = (v) => `<div class="die ${v === 1 ? 'red' : ''}">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
  function diceUI(area) {
    const b = box('주사위 굴리기');
    const st = stepper('주사위 개수', coinCfg.dice, 1, 3, (v) => { coinCfg.dice = v; store.set('coin', coinCfg); paint(Array(v).fill(6)); });
    b.appendChild(st);
    b.insertAdjacentHTML('beforeend', `<div class="stage" style="min-height:150px"><div class="dice"></div></div><div class="big-res" data-res></div><div class="hist" data-h></div>`);
    const dEl = $('.dice', b), rEl = $('[data-res]', b), hEl = $('[data-h]', b);
    const hist = []; let busy = false, alive = true;
    cleanup = () => { alive = false; };
    function paint(vals, shake) { dEl.innerHTML = vals.map(dieHTML).join(''); if (shake) $$('.die', dEl).forEach((d) => d.classList.add('shake')); }
    paint(Array(coinCfg.dice).fill(6));
    area.append(b, bigBtn('굴리기', () => { if (!busy) gate(roll); }));
    async function roll() {
      busy = true; rEl.textContent = ''; S.dice();
      const n = coinCfg.dice;
      for (let i = 0; i < 10 && alive; i++) { paint(Array.from({ length: n }, () => 1 + rnd(6)), true); await sleep(70); }
      if (!alive) return;
      const v = Array.from({ length: n }, () => 1 + rnd(6)); paint(v);
      const sum = v.reduce((a, c) => a + c, 0);
      rEl.textContent = n > 1 ? `합계 ${sum}` : `${sum}!`; S.done(); busy = false;
      hist.unshift(n > 1 ? `${v.join('+')}=${sum}` : String(sum)); if (hist.length > 10) hist.pop();
      hEl.innerHTML = hist.map((h) => `<span>${h}</span>`).join('');
    }
  }

  // ═════ 룰렛
  const wheelItems = store.get('wheel', ['짜장면', '짬뽕', '김치찌개', '돈까스', '초밥', '햄버거']);
  R.wheel = function () {
    const wb = document.createElement('div'); wb.className = 'box';
    wb.innerHTML = '<div class="wheel-box"><div class="pin"></div><canvas width="640" height="640"></canvas></div><div class="big-res" data-res style="margin-top:10px"></div>';
    const canvas = $('canvas', wb), g = canvas.getContext('2d'), rEl = $('[data-res]', wb);
    let rot = 0, spinning = false, raf = 0;
    function draw() {
      const n = wheelItems.length, R0 = 310, C = 320; g.clearRect(0, 0, 640, 640);
      g.save(); g.translate(C, C); g.rotate(rot);
      if (!n) { g.fillStyle = '#E3DFF5'; g.beginPath(); g.arc(0, 0, R0, 0, 7); g.fill(); g.restore(); return; }
      const seg = (Math.PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + i * seg;
        g.fillStyle = COLORS[i % COLORS.length]; if (n % COLORS.length === 1 && i === n - 1) g.fillStyle = COLORS[5];
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R0, a0, a0 + seg); g.closePath(); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
        g.save(); g.rotate(a0 + seg / 2); g.fillStyle = '#fff'; g.textAlign = 'right'; g.textBaseline = 'middle';
        const fs = Math.max(18, Math.min(34, 260 / Math.max(4, n) + 10)); g.font = `800 ${fs}px sans-serif`;
        let t = wheelItems[i]; if (t.length > 8) t = t.slice(0, 7) + '…';
        g.fillText(t, R0 - 22, 0); g.restore();
      }
      g.restore();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(C, C, 42, 0, 7); g.fill();
      g.fillStyle = '#5B3DF5'; g.font = '900 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GO', C, C + 1);
    }
    const idxAt = (r) => { const n = wheelItems.length, seg = (Math.PI * 2) / n; const a = (((-r) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return Math.floor(a / seg) % n; };
    function spin() {
      const n = wheelItems.length;
      if (n < 2) return toast('항목을 2개 이상 넣어 주세요');
      if (spinning) return;
      gate(() => {
        spinning = true; rEl.textContent = '';
        const seg = (Math.PI * 2) / n, t = rnd(n), u = 0.15 + (rnd(700) / 1000);
        const TAU = Math.PI * 2, want = TAU - (t + u) * seg; // 최종 rot mod TAU
        const curMod = ((rot % TAU) + TAU) % TAU;
        let delta = want - curMod; if (delta < 0) delta += TAU;
        const from = rot, to = rot + delta + TAU * (5 + rnd(3)), dur = 4600, t0 = performance.now();
        let lastIdx = idxAt(rot);
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
          rot = from + (to - from) * e; draw();
          const ix = idxAt(rot); if (ix !== lastIdx) { lastIdx = ix; S.tick(); }
          if (k < 1) raf = requestAnimationFrame(step);
          else {
            spinning = false; const w = wheelItems[idxAt(rot)];
            rEl.textContent = w; if (isFail(w)) S.fail(); else { S.win(); confetti(); }
            openModal({ title: '룰렛 결과', big: w, shareText: `🎡 룰렛 결과: ${w}\n(후보: ${wheelItems.join(', ')})`, buttons: [{ t: '이 항목 빼기', fn: () => { const i = wheelItems.indexOf(w); if (i >= 0) wheelItems.splice(i, 1); store.set('wheel', wheelItems); ed.refresh(); draw(); closeModal(); } }] });
          }
        };
        raf = requestAnimationFrame(step);
      });
    }
    canvas.addEventListener('click', () => { S.tap(); spin(); });
    const eb = box('룰렛 항목', '2~20개');
    const ed = listEditor(wheelItems, () => { store.set('wheel', wheelItems); draw(); }, {
      max: 20, ph: '항목 입력 (쉼표로 여러 개)',
      quick: [
        { t: '점심 메뉴', v: ['짜장면', '짬뽕', '김치찌개', '돈까스', '초밥', '햄버거'] },
        { t: '저녁 메뉴', v: ['치킨', '피자', '삼겹살', '족발', '떡볶이', '마라탕'] },
        { t: '벌칙', v: ['커피 쏘기', '노래 한 곡', '애교 3초', '꽝', '통과', '설거지'] },
        { t: '예 / 아니오', v: ['예', '아니오'] },
      ],
    });
    eb.appendChild(ed);
    view.append(wb, bigBtn('룰렛 돌리기', spin), document.createElement('div'), eb);
    view.children[2].style.height = '12px';
    draw();
    cleanup = () => cancelAnimationFrame(raf);
  };

  // 시작
  go('home');
  window.__pick = { go, rnd, shuffle, names };
})();
