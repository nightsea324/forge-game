// 以 WebAudio 即時合成音效（不需音檔）
(function (G) {
  let ac = null, master = null, fireGain = null, bellowsGain = null, bellowsFilter = null;
  G.audio = { enabled: true };

  function noiseBuffer(sec) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  G.audio.init = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);

    // 炭火的低沉環境聲
    const nb = noiseBuffer(3);
    const fire = ac.createBufferSource(); fire.buffer = nb; fire.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    fireGain = ac.createGain(); fireGain.gain.value = 0.05;
    fire.connect(lp).connect(fireGain).connect(master); fire.start();

    // 鞴（風箱）的風聲
    const bel = ac.createBufferSource(); bel.buffer = nb; bel.loop = true;
    bellowsFilter = ac.createBiquadFilter(); bellowsFilter.type = 'bandpass'; bellowsFilter.frequency.value = 500; bellowsFilter.Q.value = 0.8;
    bellowsGain = ac.createGain(); bellowsGain.gain.value = 0;
    bel.connect(bellowsFilter).connect(bellowsGain).connect(master); bel.start();
  };

  G.audio.setFire = function (level) {
    if (!ac || !fireGain) return;
    fireGain.gain.setTargetAtTime(G.audio.enabled ? 0.03 + level * 0.07 : 0, ac.currentTime, 0.2);
  };
  G.audio.setBellows = function (on) {
    if (!ac || !bellowsGain) return;
    bellowsGain.gain.setTargetAtTime(G.audio.enabled && on ? 0.22 : 0, ac.currentTime, on ? 0.05 : 0.15);
    bellowsFilter.frequency.setTargetAtTime(on ? 700 : 400, ac.currentTime, 0.2);
  };

  // 鎚打：不和諧泛音 + 衝擊雜訊。hot 越高聲音越悶
  G.audio.strike = function (hot) {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime;
    const damp = G.clamp(hot, 0, 1);
    const base = 820 * (1 - damp * 0.25) * G.rand(0.97, 1.03);
    [1, 2.76, 5.4, 8.93].forEach((m, i) => {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = base * m;
      const g = ac.createGain();
      const dur = (0.9 - i * 0.18) * (1 - damp * 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime((0.25 / (i + 1)) * (1 - damp * 0.5), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.08, dur));
      o.connect(g).connect(master); o.start(t); o.stop(t + 1);
    });
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(0.15);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    const g = ac.createGain(); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.connect(f).connect(g).connect(master); n.start(t);
  };

  // 淬火的嘶聲
  G.audio.hiss = function () {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime;
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(3);
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(600, t + 2.5);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
    n.connect(f).connect(g).connect(master); n.start(t);
    // 水沸騰的咕嘟聲
    for (let i = 0; i < 14; i++) {
      const o = ac.createOscillator(); o.type = 'sine';
      const st = t + Math.random() * 1.6;
      o.frequency.setValueAtTime(G.rand(120, 260), st); o.frequency.exponentialRampToValueAtTime(G.rand(300, 500), st + 0.06);
      const gg = ac.createGain(); gg.gain.setValueAtTime(0.0001, st); gg.gain.exponentialRampToValueAtTime(0.12, st + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, st + 0.08);
      o.connect(gg).connect(master); o.start(st); o.stop(st + 0.1);
    }
  };

  // 研磨：沙沙聲
  G.audio.scrape = function (amount, coarse) {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime;
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(0.2);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + (1 - coarse) * 3500; f.Q.value = 1.5;
    const g = ac.createGain(); g.gain.setValueAtTime(Math.min(0.15, amount * 0.004), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(f).connect(g).connect(master); n.start(t);
  };

  // 斷裂／敲碎的聲音
  G.audio.crack = function () {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime;
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(0.3);
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
    const g = ac.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    n.connect(f).connect(g).connect(master); n.start(t);
  };

  G.audio.ui = function () {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.frequency.value = 660;
    const g = ac.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.2);
  };
  // 獎勵音效：和弦琶音、錢幣、蓋印
  const tone = (freq, t, dur, vol, type) => {
    const o = ac.createOscillator(); o.type = type || 'triangle'; o.frequency.value = freq;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  G.audio.chime = function (big) {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime, notes = big ? [523, 659, 784, 1047, 1319] : [587, 740, 880];
    notes.forEach((f, i) => tone(f, t + i * 0.09, big ? 1.2 : 0.6, 0.08));
  };
  G.audio.coin = function () {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime; tone(1568, t, 0.12, 0.05, 'square'); tone(2093, t + 0.06, 0.18, 0.04, 'square');
  };
  G.audio.stamp = function () {
    if (!ac || !G.audio.enabled) return;
    const t = ac.currentTime; tone(90, t, 0.35, 0.3, 'sine'); tone(180, t, 0.15, 0.12, 'triangle');
  };
})(window.G);
