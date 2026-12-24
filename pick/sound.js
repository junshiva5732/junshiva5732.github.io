/* 배경음·효과음: 웹오디오로 직접 합성 (외부 음원 없음, 저작권 걱정 없음) */
(function () {
  'use strict';
  let ctx = null, master = null, bgmGain = null, sfxGain = null, bgmTimer = null, started = false, noiseBuf = null, paused = false;
  let on = localStorage.getItem('moa_pick_sound') !== 'off';

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0.14;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    bgmGain.connect(lp); lp.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(freq, t, dur, type, vol, dest, slide) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, freq, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxGain);
    s.start(t); s.stop(t + dur + 0.02);
  }

  // 통통 튀는 밝은 배경음 (116bpm): 베이스 + 마림바 느낌 아르페지오 + 가벼운 박수
  const PROG = [
    [261.63, 329.63, 392.0], // C
    [220.0, 261.63, 329.63], // Am
    [174.61, 220.0, 261.63], // F
    [196.0, 246.94, 293.66], // G
  ];
  const MEL = [
    [784, 0, 659, 0, 784, 880, 784, 0],
    [659, 0, 523, 0, 587, 659, 0, 523],
    [698, 0, 659, 0, 587, 523, 0, 440],
    [587, 0, 659, 0, 784, 0, 587, 0],
  ];
  let bar = 0, nextT = 0;
  const E = 60 / 116 / 2; // 8분음표

  function scheduleBar() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 2.5) {
      const ch = PROG[bar % 4];
      for (let s = 0; s < 8; s++) {
        const t = nextT + s * E;
        if (s % 2 === 0) tone(ch[0] / 2, t, E * 1.6, 'triangle', 0.16, bgmGain);
        tone(ch[(s * 2) % 3] * 2, t, E * 0.9, 'sine', 0.05, bgmGain);
        if (s === 2 || s === 6) noise(t, 0.06, 0.05, 2500, bgmGain);
        const m = MEL[bar % 4][s];
        if (m && bar % 8 >= 4) tone(m, t, E * 1.4, 'square', 0.018, bgmGain);
      }
      nextT += E * 8; bar++;
    }
  }

  function startBgm() {
    init(); if (!ctx || paused) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (bgmTimer) return;
    nextT = ctx.currentTime + 0.1;
    scheduleBar();
    bgmTimer = setInterval(scheduleBar, 500);
  }

  const sfx = {
    tap() { const t = ctx.currentTime; tone(880, t, 0.07, 'sine', 0.16); },
    add() { const t = ctx.currentTime; tone(660, t, 0.08, 'triangle', 0.18); tone(990, t + 0.06, 0.1, 'triangle', 0.16); },
    del() { const t = ctx.currentTime; tone(520, t, 0.1, 'triangle', 0.15, null, 300); },
    tick() { tone(1700, ctx.currentTime, 0.025, 'square', 0.04); },
    step() { tone(1046 + Math.random() * 200, ctx.currentTime, 0.06, 'triangle', 0.12); },
    flip() { const t = ctx.currentTime; noise(t, 0.12, 0.25, 3000); tone(500, t, 0.12, 'sine', 0.1, null, 900); },
    roll() { const t = ctx.currentTime; for (let i = 0; i < 18; i++) noise(t + i * 0.055, 0.05, 0.12 + i * 0.01, 900); },
    dice() { const t = ctx.currentTime; for (let i = 0; i < 7; i++) noise(t + i * 0.07 + Math.random() * 0.03, 0.04, 0.3, 1800 + Math.random() * 900); },
    coin() { const t = ctx.currentTime; for (let i = 0; i < 10; i++) tone(2600 + (i % 2) * 400, t + i * 0.08, 0.05, 'sine', 0.06); },
    win() {
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.09, 0.25, 'square', 0.07));
      [1046.5, 1318.5, 1568].forEach((f) => tone(f, t + 0.4, 0.7, 'triangle', 0.09));
      noise(t + 0.4, 0.4, 0.08, 6000);
    },
    fail() { const t = ctx.currentTime; [392, 370, 349.23, 293.66].forEach((f, i) => tone(f, t + i * 0.18, i === 3 ? 0.6 : 0.2, 'triangle', 0.16)); },
    done() { const t = ctx.currentTime; tone(784, t, 0.12, 'triangle', 0.18); tone(1175, t + 0.1, 0.3, 'triangle', 0.18); },
  };

  function setOn(v) {
    on = v; localStorage.setItem('moa_pick_sound', v ? 'on' : 'off');
    init();
    if (master) master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.05);
    if (v) startBgm();
  }
  // 앱이 뒤로 가면 멈춤 (WebView 앱에서 호출)
  function pause(v) {
    paused = !!v; if (!ctx) return;
    if (paused) ctx.suspend(); else if (on) { ctx.resume(); startBgm(); }
  }

  function kick() { if (started) return; started = true; if (on) startBgm(); else init(); }
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, kick, { once: true, passive: true }));
  window.addEventListener('load', () => { try { init(); if (on && ctx) { startBgm(); if (ctx.state === 'running') started = true; } } catch (e) {} });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on && !paused) ctx.resume();
  });

  window.MoaSound = {
    sfx: new Proxy(sfx, { get: (o, k) => () => { if (on && ctx && !paused) try { if (ctx.state === 'suspended') ctx.resume(); o[k](); } catch (e) {} } }),
    setOn, isOn: () => on, start: kick, pause,
  };
})();
