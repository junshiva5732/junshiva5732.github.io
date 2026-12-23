/* 배경음·효과음: 웹오디오로 직접 합성 (외부 음원 없음, 저작권 걱정 없음) */
(function () {
  'use strict';
  let ctx = null, master = null, bgmGain = null, sfxGain = null, bgmTimer = null, started = false;
  let on = localStorage.getItem('moa_tax_sound') !== 'off';

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0.16;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    bgmGain.connect(lp); lp.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
  }

  function tone(freq, t, dur, type, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  // 잔잔한 로파이 느낌 배경음: 코드 4개 반복 + 펜타토닉 멜로디
  const CHORDS = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0],  // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
  ];
  const MELO = [523.25, 587.33, 659.25, 783.99, 880.0];
  let bar = 0, nextT = 0;
  const BEAT = 0.6; // 100bpm

  function scheduleBar() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 2.5) {
      const ch = CHORDS[bar % 4];
      ch.forEach((f, i) => tone(f, nextT + i * 0.03, BEAT * 4, 'triangle', 0.05, bgmGain));
      tone(ch[0] / 2, nextT, BEAT * 2, 'sine', 0.09, bgmGain);
      tone(ch[0] / 2, nextT + BEAT * 2, BEAT * 2, 'sine', 0.07, bgmGain);
      // 멜로디: 박자마다 가끔
      for (let b = 0; b < 8; b++) {
        if (((bar * 7 + b * 3) % 5) < 2) {
          const f = MELO[(bar * 3 + b * 2) % MELO.length];
          tone(f, nextT + b * BEAT / 2, BEAT * 0.9, 'sine', 0.035, bgmGain);
        }
      }
      nextT += BEAT * 4; bar++;
    }
  }

  function startBgm() {
    init(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (bgmTimer) return;
    nextT = ctx.currentTime + 0.1;
    scheduleBar();
    bgmTimer = setInterval(scheduleBar, 500);
  }

  const sfx = {
    tap() { if (!ctx) return; const t = ctx.currentTime; tone(880, t, 0.08, 'sine', 0.18); },
    step() { if (!ctx) return; const t = ctx.currentTime; tone(660, t, 0.1, 'triangle', 0.2); tone(990, t + 0.07, 0.14, 'triangle', 0.18); },
    back() { if (!ctx) return; const t = ctx.currentTime; tone(660, t, 0.1, 'triangle', 0.18); tone(495, t + 0.07, 0.12, 'triangle', 0.15); },
    coin() {
      if (!ctx) return; const t = ctx.currentTime;
      [987.77, 1318.5, 1567.98, 2093].forEach((f, i) => tone(f, t + i * 0.08, 0.35, 'square', 0.06));
      tone(523.25, t, 0.6, 'triangle', 0.15);
    },
    sad() { if (!ctx) return; const t = ctx.currentTime; [440, 392, 349.23].forEach((f, i) => tone(f, t + i * 0.16, 0.3, 'triangle', 0.15)); },
    tick() { if (!ctx) return; tone(1500, ctx.currentTime, 0.03, 'square', 0.03); },
  };

  function setOn(v) {
    on = v; localStorage.setItem('moa_tax_sound', v ? 'on' : 'off');
    init();
    if (master) master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.05);
    if (v) startBgm();
  }

  // 첫 터치 때 시작 (웹 브라우저 자동재생 규칙). 앱(WebView)은 바로 시작 시도.
  function kick() { if (started) return; started = true; if (on) startBgm(); else init(); }
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, kick, { once: true, passive: true }));
  window.addEventListener('load', () => { try { init(); if (on && ctx) { startBgm(); if (ctx.state === 'running') started = true; } } catch (e) {} });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });

  window.MoaSound = { sfx: new Proxy(sfx, { get: (o, k) => () => { if (on && ctx) try { o[k](); } catch (e) {} } }), setOn, isOn: () => on, start: kick,
    pause: (v) => { if (!ctx) return; if (v) ctx.suspend(); else if (on) ctx.resume(); } };
})();
