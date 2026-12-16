// 回饋：浮字、火花、蓋印、成就目前停用（demo 0.6.1：成就感要來自遊戲誘因，不靠特效）
// 介面保留成空函式，呼叫處不受影響
(function (G) {
  const ui = G.ui;
  const OFF = true;

  // 畫面上跳出的大字（例：「熔接！」「一刀兩斷！」）
  G.pop = function (text, kind, x, y) {
    if (OFF) return;
    const el = document.createElement('div');
    el.className = 'pop ' + (kind || 'good');
    el.textContent = text;
    el.style.left = (x == null ? window.innerWidth / 2 : x) + 'px';
    el.style.top = (y == null ? window.innerHeight * 0.32 : y) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  };

  // 從某個點噴出火花（DOM，會在卡片上面）
  G.celebrate = function (x, y, n, big) {
    if (OFF) return;
    x = x == null ? window.innerWidth / 2 : x; y = y == null ? window.innerHeight * 0.4 : y;
    for (let i = 0; i < (n || 36); i++) {
      const p = document.createElement('i');
      p.className = 'ember';
      const a = Math.random() * Math.PI * 2, d = (big ? 160 : 90) + Math.random() * (big ? 260 : 140);
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d - 60 + 'px');
      p.style.animationDelay = Math.random() * 0.12 + 's';
      p.style.background = ['#ffd27a', '#ffb04a', '#fff0c0', '#ff8a3a'][i % 4];
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1600);
    }
  };

  // 數字跳動
  G.countUp = function (el, from, to, ms, fmt, done) {
    if (!el) return;
    const t0 = performance.now();
    fmt = fmt || ((v) => Math.round(v));
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step); else done && done();
    };
    requestAnimationFrame(step);
  };

  // 在卡片上蓋一個等級印章
  G.stamp = function (host, text, good) {
    if (OFF || !host) return;
    const s = document.createElement('div');
    s.className = 'stamp' + (good ? '' : ' dull');
    s.textContent = text;
    host.appendChild(s);
    setTimeout(() => { G.audio.stamp(); const r = s.getBoundingClientRect(); if (good) G.celebrate(r.left + r.width / 2, r.top + r.height / 2, 40, true); }, 380);
  };

  // ---------- 成就 ----------
  G.ACH = [
    { id: 'first', name: '第一件作品', desc: '交出第一件作品', reward: 50 },
    { id: 'good', name: '小有所成', desc: '交出 75 分以上的作品', reward: 80 },
    { id: 'master', name: '名作誕生', desc: '交出 90 分以上的作品', reward: 200 },
    { id: 'streak3', name: '口碑', desc: '連續 3 次讓客人滿意', reward: 120 },
    { id: 'ten', name: '十件作品', desc: '累計交出 10 件作品', reward: 300 },
    { id: 'cut', name: '一刀兩斷', desc: '試刀時乾淨地斬斷目標', reward: 50 },
    { id: 'polish', name: '一顆不差', desc: '研磨時砥石順序完全正確', reward: 40 },
    { id: 'pottery', name: '第一窯', desc: '燒出第一件陶器', reward: 60 },
    { id: 'tanto', name: '能打短刀了', desc: '做好菜刀，短刀變得順手', reward: 100 },
    { id: 'katana', name: '刀匠', desc: '做好八斬刀，日本刀（打刀）變得順手', reward: 500 },
    { id: 'rich', name: '千文', desc: '存款達到 1000 文', reward: 0 },
  ];
  // 達成成就：只在工房模式算，回傳是否是新達成
  G.achieve = function (id) {
    if (OFF) return false;
    const C = G.Career;
    if (!C || !G.S || G.S.mode !== 'career') return false;
    C.data.ach = C.data.ach || {};
    if (C.data.ach[id]) return false;
    const a = G.ACH.find((x) => x.id === id); if (!a) return false;
    C.data.ach[id] = C.data.day;
    if (a.reward) C.data.money += a.reward;
    C.save();
    setTimeout(() => {
      ui.toast(`🏆 <b>成就解鎖：${a.name}</b><br>${a.desc}${a.reward ? `　獎金 +${a.reward} 文` : ''}`, 'ach', 5000);
      G.audio.chime(true);
    }, 900);
    return true;
  };
})(window.G);
