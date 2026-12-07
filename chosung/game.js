// 모아 초성퀴즈: 매일 5문제 + 연습 모드
(function () {
  const $ = (id) => document.getElementById(id);
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} if (window.__csBackup) window.__csBackup(); } };
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  const cho = (w) => [...w].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join("");
  const norm = (s) => (s || "").replace(/\s+/g, "").trim();
  const DAILY_N = 5, FREE_PRACT = 10, MAX_AD_PRACT = 5, HEARTS = 3;

  // 한국 시간 기준 날짜
  const kst = (off = 0) => new Date(Date.now() + 9 * 3600e3 + off * 86400e3).toISOString().slice(0, 10);
  const dayNum = (d) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse("2026-12-01T00:00:00Z")) / 86400e3);

  // 단어장 정리(한 글자 단어·중복 제외)
  const seen = new Set();
  const POOL = (window.WORDS || []).filter(([w]) => w.length >= 2 && !seen.has(w) && seen.add(w)).map(([w, c, d]) => ({ w, c, d, ch: cho(w) }));
  const BY_WORD = new Map(POOL.map((x) => [x.w, x]));
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffled(arr, seed) { const a = arr.slice(), r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const B2 = shuffled(POOL.filter((x) => x.w.length === 2), 20261201);
  const B3 = shuffled(POOL.filter((x) => x.w.length === 3), 777);
  const B4 = shuffled(POOL.filter((x) => x.w.length >= 4), 4242);
  function dailyWords(d) {
    const n = Math.max(0, dayNum(d));
    return [B2[n % B2.length], B3[(2 * n) % B3.length], B3[(2 * n + 1) % B3.length], B4[(2 * n) % B4.length], B4[(2 * n + 1) % B4.length]];
  }

  // 저장 상태
  let stats = LS.get("cs_stats", { streak: 0, best: 0, last: "", days: [], perfect: 0, solved: 0 });
  let opts = LS.get("cs_opts", { focus: true });
  function practInfo() { const p = LS.get("cs_pract", {}); if (p.date !== kst()) return { date: kst(), used: 0, bonus: 0, ads: 0 }; return p; }

  // 화면 전환
  function show(id) { document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("on", s.id === id)); window.scrollTo(0, 0); if (id === "home") renderHome(); }
  let toastT; function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2000); }

  // 홈
  function renderHome() {
    const today = kst();
    if (stats.last && stats.last !== today && stats.last !== kst(-1)) stats.streak = 0;
    $("streakN").textContent = stats.streak;
    const doneToday = stats.last === today;
    $("streakS").textContent = doneToday ? "오늘도 완료! 내일 또 만나요" : stats.streak ? "오늘 풀면 " + (stats.streak + 1) + "일 연속이에요" : "오늘 문제를 풀면 연속 기록이 시작돼요";
    const wk = $("week"); wk.innerHTML = "";
    const names = ["일", "월", "화", "수", "목", "금", "토"];
    for (let i = -6; i <= 0; i++) {
      const d = kst(i), dow = new Date(d + "T00:00:00Z").getUTCDay();
      const done = stats.days.includes(d);
      wk.insertAdjacentHTML("beforeend", `<div>${names[dow]}<i class="${done ? "done" : ""} ${i === 0 ? "today" : ""}">${done ? "✓" : ""}</i></div>`);
    }
    const [, m, dd] = today.split("-");
    $("todayLabel").textContent = `${+m}월 ${+dd}일`;
    const ds = LS.get("cs_daily", null);
    if (doneToday && ds && ds.date === today) { $("btnDaily").textContent = "오늘 결과 보기"; $("todayState").textContent = "오늘 점수 " + scoreOf(ds.res) + " / 5"; }
    else if (ds && ds.date === today && ds.idx > 0) { $("btnDaily").textContent = "이어서 풀기 (" + (ds.idx + 1) + "/5)"; $("todayState").textContent = "풀던 문제가 있어요"; }
    else { $("btnDaily").textContent = "오늘의 문제 풀기"; $("todayState").textContent = "모두에게 똑같은 5문제예요. 하루 한 번!"; }
    const p = practInfo(); $("practLeft").textContent = Math.max(0, FREE_PRACT + p.bonus - p.used);
    $("stPlayed").textContent = stats.days.length; $("stBest").textContent = stats.best; $("stPerfect").textContent = stats.perfect; $("stSolved").textContent = stats.solved;
  }

  // 문제 진행
  let game = null; // { mode, list, idx, res, hearts, usedDesc, open }
  const scoreOf = (res) => { const s = res.reduce((a, r) => a + (r === "g" ? 1 : r === "y" ? 0.5 : 0), 0); return Number.isInteger(s) ? s : s.toFixed(1); };
  const EMO = { g: "🟩", y: "🟨", r: "🟥" };

  function startDaily() {
    const today = kst();
    let ds = LS.get("cs_daily", null);
    if (stats.last === today && ds && ds.date === today) return showResult();
    if (!ds || ds.date !== today) ds = { date: today, idx: 0, res: [], hearts: HEARTS, usedDesc: false, open: [] };
    game = { mode: "daily", list: dailyWords(today), ...ds };
    show("play"); renderQ();
  }
  function startPract() {
    const p = practInfo();
    if (p.used >= FREE_PRACT + p.bonus) { LS.set("cs_pract", p); return showPractEnd(); }
    const exclude = new Set(dailyWords(kst()).map((x) => x.w));
    const r = rng(Date.now() & 0xffffff);
    const pool = POOL.filter((x) => !exclude.has(x.w));
    const list = []; while (list.length < 200) list.push(pool[Math.floor(r() * pool.length)]);
    game = { mode: "pract", list, idx: 0, res: [], hearts: HEARTS, usedDesc: false, open: [] };
    show("play"); renderQ();
  }
  function saveDaily() { if (game && game.mode === "daily") LS.set("cs_daily", { date: game.date, idx: game.idx, res: game.res, hearts: game.hearts, usedDesc: game.usedDesc, open: game.open }); }

  function renderQ() {
    const q = game.list[game.idx];
    const dots = $("dots"); dots.innerHTML = "";
    if (game.mode === "daily") for (let i = 0; i < DAILY_N; i++) dots.insertAdjacentHTML("beforeend", `<i class="${game.res[i] || (i === game.idx ? "cur" : "")}"></i>`);
    else { const p = practInfo(); dots.innerHTML = `<span class="muted">연습 ${p.used + 1} / ${FREE_PRACT + p.bonus}</span>`; }
    $("hearts").textContent = "❤️".repeat(game.hearts) + "🤍".repeat(HEARTS - game.hearts);
    $("cat").textContent = q.c;
    const t = $("tiles"); t.className = "tiles"; t.innerHTML = [...q.w].map((s, i) => `<div class="tile ${game.open.includes(i) ? "open" : ""}">${game.open.includes(i) ? s : q.ch[i]}</div>`).join("");
    const d = $("desc"); d.textContent = game.usedDesc ? q.d : "초성을 보고 단어를 맞혀 보세요"; d.className = "desc" + (game.usedDesc ? " show" : "");
    $("descCost").textContent = game.mode === "daily" ? "별 반 개" : "무료";
    $("btnDesc").disabled = game.usedDesc;
    $("btnReveal").disabled = game.open.length >= q.w.length - 1;
    $("msg").textContent = ""; $("msg").className = "msg";
    const a = $("ans"); a.value = ""; a.disabled = false;
    if (opts.focus) setTimeout(() => a.focus(), 50);
    busy = false;
  }

  let busy = false;
  function finishQ(r, msg) {
    busy = true;
    const q = game.list[game.idx];
    game.res[game.idx] = r;
    const t = $("tiles"); t.innerHTML = [...q.w].map((s) => `<div class="tile ${r === "r" ? "open" : "win"}">${s}</div>`).join("");
    if (r !== "r") { t.classList.add("pop"); Snd.play("ok"); if (game.mode === "daily" || true) { stats.solved++; LS.set("cs_stats", stats); } }
    $("desc").textContent = q.d; $("desc").className = "desc show";
    $("msg").textContent = msg; $("msg").className = "msg " + (r === "r" ? "bad" : "ok");
    $("ans").disabled = true;
    if (game.mode === "pract") { const p = practInfo(); p.used++; LS.set("cs_pract", p); }
    game.idx++; game.hearts = HEARTS; game.usedDesc = false; game.open = [];
    saveDaily();
    setTimeout(next, r === "r" ? 1900 : 1300);
  }
  function next() {
    if (game.mode === "daily" && game.idx >= DAILY_N) return completeDaily();
    if (game.mode === "pract") { const p = practInfo(); if (p.used >= FREE_PRACT + p.bonus) return showPractEnd(); }
    renderQ();
  }

  function submit(e) {
    e && e.preventDefault();
    if (busy || !game) return;
    const q = game.list[game.idx], v = norm($("ans").value);
    if (!v) return;
    if (v === q.w) return finishQ(game.usedDesc || game.open.length ? "y" : "g", game.usedDesc || game.open.length ? "정답! (힌트 사용)" : "정답! 완벽해요 🎉");
    const alt = BY_WORD.get(v);
    if (alt && alt.ch === q.ch && alt.c === q.c) return finishQ(game.usedDesc || game.open.length ? "y" : "g", "정답 인정! 출제 단어는 '" + q.w + "'");
    game.hearts--;
    Snd.play("bad"); try { navigator.vibrate && navigator.vibrate(80); } catch (_) {}
    const t = $("tiles"); t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake");
    $("hearts").textContent = "❤️".repeat(game.hearts) + "🤍".repeat(HEARTS - game.hearts);
    if (game.hearts <= 0) { Snd.play("skip"); return finishQ("r", "아쉬워요! 정답은 '" + q.w + "'"); }
    $("msg").textContent = cho(v) !== q.ch ? "초성이 달라요" : "아니에요, 다시!"; $("msg").className = "msg bad";
    $("ans").select(); saveDaily();
  }

  function useDesc() {
    if (busy || game.usedDesc) return;
    game.usedDesc = true; Snd.play("hint");
    const d = $("desc"); d.textContent = game.list[game.idx].d; d.className = "desc show"; $("btnDesc").disabled = true; saveDaily();
  }
  function reveal() {
    if (busy) return;
    const q = game.list[game.idx];
    const closed = [...q.w].map((_, i) => i).filter((i) => !game.open.includes(i));
    if (closed.length <= 1) return toast("마지막 글자는 직접 맞혀 보세요!");
    showAd(() => { game.open.push(closed[0]); Snd.play("hint"); saveDaily(); const keep = $("ans").value; renderQ(); $("ans").value = keep; }, () => toast("광고를 끝까지 봐야 글자가 열려요"));
  }
  function skip() { if (busy) return; Snd.play("skip"); finishQ("r", "정답은 '" + game.list[game.idx].w + "'"); }

  function completeDaily() {
    const today = kst();
    if (stats.last !== today) {
      stats.streak = stats.last === kst(-1) ? stats.streak + 1 : 1;
      stats.best = Math.max(stats.best, stats.streak);
      stats.last = today;
      if (!stats.days.includes(today)) stats.days.push(today);
      stats.days = stats.days.slice(-120);
      if (game.res.every((r) => r === "g")) stats.perfect++;
      LS.set("cs_stats", stats);
      if (window.__csScore) window.__csScore(stats);
    }
    Snd.play("clear");
    showResult();
  }
  function showResult() {
    const ds = LS.get("cs_daily", null); if (!ds) return show("home");
    const [, m, d] = ds.date.split("-");
    $("resDate").textContent = `${+m}월 ${+d}일 오늘의 초성`;
    const s = scoreOf(ds.res); $("resScore").textContent = s + " / 5";
    $("resGrid").textContent = ds.res.map((r) => EMO[r]).join("");
    $("resMsg").textContent = s == 5 ? "완벽해요! 초성 천재 🏆" : s >= 4 ? "아주 잘했어요! 🔥 " + stats.streak + "일 연속" : s >= 2.5 ? "괜찮아요! 내일은 만점 도전 🔥 " + stats.streak + "일 연속" : "내일 다시 도전해요 🔥 " + stats.streak + "일 연속";
    $("resList").innerHTML = dailyWords(ds.date).map((x, i) => `<li><span>${EMO[ds.res[i]] || "⬜"} ${x.ch} <span class="muted">· ${x.c}</span></span><b>${x.w}</b></li>`).join("");
    show("result"); tick();
  }
  function shareText() {
    const ds = LS.get("cs_daily", {}); const [, m, d] = (ds.date || kst()).split("-");
    return `모아 초성퀴즈 ${+m}월 ${+d}일\n${(ds.res || []).map((r) => EMO[r]).join("")} ${scoreOf(ds.res || [])}/5\n🔥 ${stats.streak}일 연속\n너도 맞혀 봐! 👉 `;
  }
  async function share() {
    Snd.play("tap");
    const text = shareText();
    if (window.__csShare) { try { if (await window.__csShare(text)) return; } catch (_) {} }
    const url = "https://junshiva5732.github.io/chosung/";
    try { if (navigator.share) { await navigator.share({ text: text + url }); return; } } catch (_) { return; }
    try { await navigator.clipboard.writeText(text + url); toast("결과를 복사했어요. 친구에게 붙여넣기 해 보세요!"); } catch (_) { toast("복사가 안 됐어요"); }
  }
  let tickT;
  function tick() {
    clearTimeout(tickT);
    if (!$("result").classList.contains("on")) return;
    const now = Date.now() + 9 * 3600e3, left = 86400e3 - (now % 86400e3);
    const h = Math.floor(left / 3600e3), mm = Math.floor((left % 3600e3) / 60e3), ss = Math.floor((left % 60e3) / 1e3);
    $("countdown").textContent = [h, mm, ss].map((x) => String(x).padStart(2, "0")).join(":");
    tickT = setTimeout(tick, 1000);
  }

  function showPractEnd() {
    const p = practInfo();
    $("pScore").textContent = p.used + "문제";
    $("pMsg").textContent = p.ads < MAX_AD_PRACT ? "광고를 보면 10문제를 더 풀 수 있어요" : "오늘은 여기까지! 내일 또 만나요";
    $("btnMore").style.display = p.ads < MAX_AD_PRACT ? "" : "none";
    show("presult");
  }
  function morePract() {
    showAd(() => { const p = practInfo(); p.bonus += 10; p.ads++; LS.set("cs_pract", p); startPract(); }, () => toast("광고를 끝까지 봐야 문제가 늘어나요"));
  }

  // 보상형 광고: 토스/안드로이드가 window.__csAd를 채움. 없으면(웹) 시험용 화면.
  function showAd(onEarn, onFail) {
    Snd.play("tap");
    if (window.__csAd) { Snd.pause(true); return window.__csAd((earned) => { Snd.pause(false); earned ? onEarn() : onFail && onFail(); }); }
    const o = $("adOverlay"); o.classList.add("on");
    setTimeout(() => { o.classList.remove("on"); onEarn(); }, 1200);
  }

  // 버튼 연결
  $("btnDaily").onclick = () => { Snd.init(); Snd.play("tap"); startDaily(); };
  $("btnPract").onclick = $("btnPract2").onclick = () => { Snd.init(); Snd.play("tap"); startPract(); };
  $("form").onsubmit = submit;
  $("ans").addEventListener("input", () => Snd.play("type"));
  $("btnDesc").onclick = useDesc; $("btnReveal").onclick = reveal; $("btnSkip").onclick = skip;
  $("btnQuit").onclick = () => { Snd.play("tap"); saveDaily(); show("home"); };
  ["btnHome1", "btnHome2", "btnHome3", "btnHome4"].forEach((id) => ($(id).onclick = () => { Snd.play("tap"); show("home"); }));
  $("btnShare").onclick = share; $("btnMore").onclick = morePract;
  $("btnSet").onclick = () => { Snd.init(); Snd.play("tap"); $("optBgm").checked = Snd.bgm; $("optSfx").checked = Snd.sfx; $("optFocus").checked = opts.focus; show("settings"); };
  $("optBgm").onchange = (e) => Snd.setBgm(e.target.checked);
  $("optSfx").onchange = (e) => Snd.setSfx(e.target.checked);
  $("optFocus").onchange = (e) => { opts.focus = e.target.checked; LS.set("cs_opts", opts); };
  document.addEventListener("pointerdown", () => Snd.init(), { once: true });

  window.__cs = { cho, dailyWords, POOL, kst, show, B2, B3, B4 };
  renderHome();
})();
