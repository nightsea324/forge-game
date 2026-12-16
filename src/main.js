// 主迴圈、輸入、HUD、鍛冶帳
(function (G) {
  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;

  G.input = { mx: 0, my: 0, down: false, right: false, keys: {}, uiHold: {} };
  G.opts = { assist: true };

  // ---------- HUD ----------
  const $ = (id) => document.getElementById(id);
  const ui = G.ui;
  let actionList = [];

  ui.title = (t, obj) => { $('stage-title').textContent = t; $('objective').textContent = obj || ''; };
  ui.objective = (obj) => { $('objective').textContent = obj; };
  ui.status = (rows) => {
    $('status').innerHTML = rows
      .filter(Boolean)
      .map((r) => `<div class="row${r.warn ? ' warn' : ''}${r.good ? ' good' : ''}"><span>${r[0]}</span><b>${r[1]}</b></div>`)
      .join('');
  };
  ui.actions = (list) => {
    actionList = list;
    const el = $('actions');
    el.innerHTML = '';
    list.forEach((a) => {
      const b = document.createElement('button');
      b.className = 'act' + (a.primary ? ' primary' : '') + (a.active ? ' active' : '') + (a.cls ? ' ' + a.cls : '');
      b.disabled = !!a.disabled;
      b.dataset.k = a.id || a.key || a.hold || '';
      b.innerHTML = (a.keyLabel ? `<kbd>${a.keyLabel}</kbd>` : '') + `<span>${a.label}</span>` + (a.sub ? `<small>${a.sub}</small>` : '');
      if (a.hold) {
        const on = (e) => { e.preventDefault(); G.input.uiHold[a.hold] = true; b.classList.add('pressed'); };
        const off = () => { G.input.uiHold[a.hold] = false; b.classList.remove('pressed'); };
        b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off);
      } else b.addEventListener('click', () => { G.audio.ui(); a.onClick && a.onClick(); });
      el.appendChild(b);
    });
  };
  ui.refresh = () => ui.actions(actionList);

  ui.toast = (text, kind, dur) => {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.innerHTML = text;
    $('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), (dur || 3200));
    setTimeout(() => t.remove(), (dur || 3200) + 600);
  };

  // 卡片（說明／選擇題／結果）
  ui.card = (opt) => {
    const m = $('modal');
    m.innerHTML = '';
    const c = document.createElement('div');
    c.className = 'card' + (opt.wide ? ' wide' : '');
    c.innerHTML = (opt.kicker ? `<div class="kicker">${opt.kicker}</div>` : '') + `<h2>${opt.title}</h2><div class="body">${opt.body || ''}</div>`;
    if (opt.mount) opt.mount(c.querySelector('.body'));
    const bar = document.createElement('div'); bar.className = 'buttons';
    (opt.buttons || []).forEach((bt) => {
      const b = document.createElement('button');
      b.className = 'btn' + (bt.primary ? ' primary' : '');
      b.innerHTML = bt.label;
      b.addEventListener('click', () => { G.audio.init(); G.audio.ui(); if (!bt.keep) ui.closeCard(); bt.onClick && bt.onClick(); });
      bar.appendChild(b);
    });
    c.appendChild(bar);
    m.appendChild(c);
    m.classList.remove('hidden');
    G.modalOpen = true;
  };
  ui.closeCard = () => { $('modal').classList.add('hidden'); G.modalOpen = false; };

  // ---------- 鍛冶帳 ----------
  G.learned = [];
  ui.learn = (key, silent) => {
    if (!G.KNOW[key] || G.learned.includes(key)) return;
    G.learned.push(key);
    if (!silent) ui.toast(`📜 記入鍛冶筆記（鍛冶帳）：<b>${G.KNOW[key].title}</b>`, 'note', 2600);
    $('btn-notebook').classList.add('flash');
    setTimeout(() => $('btn-notebook').classList.remove('flash'), 1500);
  };
  ui.knowHtml = (keys) => keys.map((k) => `<div class="know"><h4>${G.KNOW[k].title}</h4><p>${G.KNOW[k].text}</p></div>`).join('');
  function openNotebook() {
    const nb = $('notebook');
    const list = G.learned.length ? ui.knowHtml(G.learned) : '<p class="dim">還沒有任何記錄。</p>';
    nb.innerHTML = `<div class="nb-inner"><h2>鍛冶筆記（鍛冶帳）</h2>
      <div class="chart"><div class="chart-bar"></div>
      <div class="chart-labels"><span>500°C</span><span>暗紅 650</span><span>櫻桃紅 750</span><span>橙 950</span><span>黃 1150</span><span>熔接溫度（沸く） 1300</span><span>鋼在燃燒（燃える） 1400</span></div></div>
      ${list}<button class="btn primary" id="nb-close">闔上（Tab）</button></div>`;
    nb.querySelector('.chart-bar').style.background = `linear-gradient(90deg, ${[500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400].map((t) => G.heatCss(t, 1) === 'rgba(0,0,0,0.000)' ? '#000' : `rgb(${G.heatColor(t).slice(0, 3).map((v) => v | 0)})`).join(',')})`;
    nb.classList.remove('hidden');
    $('nb-close').onclick = closeNotebook;
  }
  function closeNotebook() { $('notebook').classList.add('hidden'); }
  $('btn-notebook').onclick = () => ($('notebook').classList.contains('hidden') ? openNotebook() : closeNotebook());
  $('btn-assist').onclick = () => { G.opts.assist = !G.opts.assist; $('btn-assist').textContent = '看火色（色見）補助：' + (G.opts.assist ? '開' : '關'); };
  $('btn-tut').onclick = () => { G.tut.on = !G.tut.on; $('btn-tut').textContent = '教學：' + (G.tut.on ? '開' : '關'); if (G.tut.on && !G.tut.steps && G.stageId) G.tut.run(G.stageId); G.tut.render(); };
  $('btn-sound').onclick = () => { G.audio.enabled = !G.audio.enabled; $('btn-sound').textContent = '音：' + (G.audio.enabled ? '開' : '關'); G.audio.setBellows(false); };

  // 溫度讀數（只顯示顏色名；補助開啟時附近似溫度）
  // 溫度文字：沒開補助時，看火熟練度越高看得越準
  G.heatText = (temp) => {
    const fs = G.skill ? G.skill('fire') : 0;
    return G.opts.assist ? G.heatName(temp) + `　約 ${Math.round(temp / 10) * 10}°C`
      : fs >= 0.8 ? G.heatName(temp) + `　約 ${Math.round(temp / 50) * 50}°C` : fs >= 0.4 ? G.heatName(temp) : '（用眼睛看）';
  };
  ui.heat = (temp, label) => {
    const el = $('heat');
    if (temp == null) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    const c = G.heatColor(temp);
    const sw = c[3] > 0 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : '#151210';
    const txt = G.heatText(temp);
    el.innerHTML = `<i style="background:${sw}"></i><span>${label || '鋼'}：${txt}</span>`;
  };

  // ---------- 關卡管理 ----------
  G.stage = null;
  G.goto = function (id) {
    G.tut && G.tut.stop();
    G.stage && G.stage.exit && G.stage.exit();
    G.stage = G.STAGES[id];
    G.stageId = id;
    G.input.uiHold = {};
    ui.heat(null);
    ui.status([]);
    G.stage.enter();
  };
  // 顯示工序開場卡片
  G.intro = function (id, then) {
    const it = G.introFor(id);
    it.know.forEach((k) => ui.learn(k, true));
    ui.card({
      kicker: '工序',
      title: G.stageTitle(id),
      body: `<p class="lead">${it.body}</p>${ui.knowHtml(it.know)}<p class="how">操作：${it.how}</p>`,
      buttons: [
        { label: '開始', primary: true, onClick: () => { then(); G.tutStart(id); } },
        ...(G.Career && G.Career.canQuick(id) ? [{ label: `憑經驗快速完成（品質約 ${Math.round(G.Career.quickQ(id) * 100)}%）`, onClick: () => { then(); G.Career.quick(id); } }] : []),
        ...(G.Staff && G.Staff.canDelegate(id) ? [{ label: `交給弟子${G.Staff.best().name}做（Lv ${Math.floor(G.Staff.best().skill / 20) + 1}）`, onClick: () => { then(); G.Staff.delegate(id); } }] : []),
      ],
      wide: true,
    });
  };
  // 逐步教學：教學與自由模式每次都跑；工房裡每道工序只有第一次做時跑
  G.tutStart = function (id) {
    const key = G.curBlade().id + ':' + id;
    if (G.S && G.S.mode === 'career' && G.Career) {
      if (G.Career.data.seenTut[key] || G.Career.data.seenTut[id]) return;
      G.Career.data.seenTut[key] = true; G.Career.save();
    }
    G.tut.run(id);
  };

  // ---------- 輸入 ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.R.build(W, H);
    G.stage && G.stage.resize && G.stage.resize();
  }
  window.addEventListener('resize', () => { clearTimeout(resize._t); resize._t = setTimeout(resize, 150); });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    G.audio.init();
    if (G.modalOpen) return;
    G.input.down = true; G.input.right = e.button === 2 || e.shiftKey;
    G.stage && G.stage.pointerDown && G.stage.pointerDown(e.clientX, e.clientY, G.input.right);
  });
  window.addEventListener('pointermove', (e) => {
    const dx = e.clientX - G.input.mx;
    G.input.mx = e.clientX; G.input.my = e.clientY;
    if (G.modalOpen) return;
    G.stage && G.stage.pointerMove && G.stage.pointerMove(e.clientX, e.clientY, dx);
  });
  window.addEventListener('pointerup', () => {
    G.input.down = false;
    G.stage && G.stage.pointerUp && G.stage.pointerUp();
  });
  canvas.addEventListener('wheel', (e) => { G.stage && G.stage.wheel && G.stage.wheel(e.deltaY); }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Tab') { e.preventDefault(); $('notebook').classList.contains('hidden') ? openNotebook() : closeNotebook(); return; }
    if (G.modalOpen) { if (e.code === 'Enter') { const b = document.querySelector('#modal .btn.primary'); b && b.click(); } return; }
    if (e.code === 'Space') e.preventDefault();
    G.audio.init();
    if (e.repeat) { G.input.keys[e.code] = true; return; }
    G.input.keys[e.code] = true;
    const a = actionList.find((x) => x.key === e.code && !x.hold);
    if (a && !a.disabled && a.onClick) { a.onClick(); return; }
    G.stage && G.stage.key && G.stage.key(e.code);
  });
  window.addEventListener('keyup', (e) => { G.input.keys[e.code] = false; });
  window.addEventListener('blur', () => { G.input.keys = {}; G.input.uiHold = {}; G.input.down = false; });

  G.holding = (name, code) => !!(G.input.uiHold[name] || G.input.keys[code]);

  // ---------- 主迴圈 ----------
  let last = performance.now(), time = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; time += dt;
    // 滑鼠視差
    const c = G.R.cam;
    c.mx = G.approach(c.mx, (G.input.mx / (W || 1) - 0.5), 4, dt);
    c.my = G.approach(c.my, (G.input.my / (H || 1) - 0.5), 4, dt);
    c.x = G.approach(c.x, c.tx, 5, dt);
    G.R.updateParticles(dt);
    if (G.stage) {
      if (!G.modalOpen && !G.tut.paused()) G.stage.update && G.stage.update(dt, time);
      ctx.clearRect(0, 0, W, H);
      G.stage.render(ctx, time, dt);
      G.R.drawParticles(ctx);
    }
    G.tut.update();
    G.Career && G.Career.hud();
    requestAnimationFrame(frame);
  }

  window.addEventListener('load', () => {
    document.body.appendChild($('toasts')); // 提示放到最上層（不受 HUD 圖層限制）
    if (/dev/.test(location.hash) && G.Career) G.Career.devUnlock();
    if ($('version')) { $('version').textContent = G.VERSION || ''; $('version').onclick = G.showChangelog; }
    resize();
    // 除錯：#stage=fold 直接跳到某工序；#stage=fold&skip 會略過開場說明
    const m = location.hash.match(/stage=(\w+)/);
    if (m && G.STAGES[m[1]]) {
      const bm = location.hash.match(/blade=(\w+)/), mm = location.hash.match(/mode=(\w+)/);
      G.newGame(bm ? bm[1] : 'katana', { mode: mm ? mm[1] : 'free' });
      ui.closeCard();
      G.debugFill = () => {
        const S = G.S, t = G.STAGES.tsuchi;
        t.clay = { grid: new Float32Array(90 * 20), cols: 90, rows: 20 };
        t.preset('gunome');
        S.clay = t.clay; S.hamon = G.Blade.hamonFromClay(t.clay, 64); S.hamonInfo = G.Blade.classifyHamon(S.hamon);
        S.folds = 14; S.dirs = new Array(14).fill('十文字'); S.kawaCarbon = 0.68; S.impurity = 0.02;
        S.quench = { soft: 0, hot: 0, crack: false }; S.sori = 1.6; S.profileScore = 0.8; S.sortScore = 1; S.mei = '國光';
        S.construction = 'kobuse'; S.hada = '板目';
        S.sori = 1.6 * G.Blade.P.soriK;
        if (!S.flow.includes('tsuchi')) { S.hamon = null; S.hamonInfo = null; S.clay = null; }
        if (S.blade === 'baat') { S.temper = { te: 240, ts: 300, score: 1 }; S.pair = { dw: 3, db: 0.1 }; S.pairScore = 1; S.guardMat = 'brass'; S.jiaScore = 1; S.kaiScore = 1; }
      };
      if (['togi', 'yaki', 'mei', 'habaki', 'tsuba', 'tsuka', 'huihuo', 'hushou', 'result'].includes(m[1])) G.debugFill();
      if (/skip/.test(location.hash)) { const intro = G.intro; G.intro = (id, then) => { G.introFor(id).know.forEach((k) => ui.learn(k, true)); then(); G.tut.run(id); }; G.goto(m[1]); G.intro = intro; }
      else G.goto(m[1]);
    } else G.goto('title');
    requestAnimationFrame(frame);
  });
  // 更新紀錄：讀 CHANGELOG.md 顯示在卡片裡
  G.showChangelog = function () {
    fetch('CHANGELOG.md', { cache: 'no-cache' }).then((r) => r.text()).then((md) => {
      const html = md.split('\n').filter((l) => /^\s*- /.test(l)).map((l) => `<li class="${/^\s+-/.test(l) ? 'sub' : ''}">${l.replace(/^\s*- /, '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</li>`).join('');
      ui.card({ kicker: '更新紀錄', title: `目前版本：${G.VERSION}`, body: `<ul class="changelog">${html}</ul>`, buttons: [{ label: '關閉', primary: true }], wide: true });
    }).catch(() => ui.toast('讀不到更新紀錄。', 'warn', 2000));
  };
  G.size = () => ({ W, H });
})(window.G);
