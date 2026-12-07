// 배경음·효과음: 웹오디오로 직접 만든 소리(외부 음원 없음, 저작권 걱정 없음)
(function () {
  let ctx = null, master = null, bgmGain = null, sfxGain = null, bgmTimer = null, step = 0;
  const st = { bgm: localStorage.getItem("cs_bgm") !== "0", sfx: localStorage.getItem("cs_sfx") !== "0" };
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    bgmGain = ctx.createGain(); bgmGain.gain.value = st.bgm ? 0.16 : 0; bgmGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = st.sfx ? 0.5 : 0; sfxGain.connect(master);
    startBgm();
  }
  function tone(freq, t, dur, type, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }
  // 잔잔한 오음계 루프(C 펜타토닉), 8마디 반복
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const MEL = [72,0,76,79, 81,0,79,76, 74,0,76,72, 69,0,72,0, 72,0,76,79, 84,0,81,79, 76,0,74,76, 72,0,0,0];
  const BASS = [48,55,45,52,41,48,43,50];
  function startBgm() {
    if (bgmTimer) return;
    const spb = 0.3; let next = ctx.currentTime + 0.1;
    bgmTimer = setInterval(() => {
      while (next < ctx.currentTime + 0.4) {
        const m = MEL[step % MEL.length];
        if (m) tone(N(m), next, 0.5, "triangle", 0.22, bgmGain);
        if (step % 4 === 0) tone(N(BASS[(step / 4) % BASS.length]), next, 1.1, "sine", 0.35, bgmGain);
        step++; next += spb;
      }
    }, 120);
  }
  const SFX = {
    tap()   { const t = ctx.currentTime; tone(880, t, 0.06, "square", 0.08); },
    ok()    { const t = ctx.currentTime; [72,76,79,84].forEach((m,i) => tone(N(m), t + i*0.07, 0.25, "triangle", 0.35)); },
    bad()   { const t = ctx.currentTime; tone(180, t, 0.18, "sawtooth", 0.18); tone(140, t+0.12, 0.22, "sawtooth", 0.16); },
    hint()  { const t = ctx.currentTime; tone(N(88), t, 0.12, "sine", 0.25); tone(N(91), t+0.08, 0.2, "sine", 0.25); },
    skip()  { const t = ctx.currentTime; tone(N(67), t, 0.12, "triangle", 0.2); tone(N(62), t+0.1, 0.2, "triangle", 0.2); },
    clear() { const t = ctx.currentTime; [72,76,79,84,79,84,88].forEach((m,i) => tone(N(m), t + i*0.11, 0.35, "triangle", 0.35)); tone(N(48), t, 0.9, "sine", 0.3); },
    type()  { const t = ctx.currentTime; tone(1200 + Math.random()*300, t, 0.03, "sine", 0.05); }
  };
  window.Snd = {
    init,
    play(n) { try { if (!ctx) init(); if (ctx && st.sfx && SFX[n]) SFX[n](); } catch (_) {} },
    get bgm() { return st.bgm; }, get sfx() { return st.sfx; },
    setBgm(v) { st.bgm = v; localStorage.setItem("cs_bgm", v ? "1" : "0"); if (bgmGain) bgmGain.gain.value = v ? 0.16 : 0; },
    setSfx(v) { st.sfx = v; localStorage.setItem("cs_sfx", v ? "1" : "0"); if (sfxGain) sfxGain.gain.value = v ? 0.5 : 0; },
    pause(p) { if (!ctx) return; p ? ctx.suspend() : ctx.resume(); }
  };
  document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
})();
