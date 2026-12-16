// 刀裝（拵）：刀鎺（鎺）、刀鐔（鐔）、刀柄（柄）
(function (G) {
  const ui = G.ui, R = G.R, B = G.Blade;
  const POLISHED = { scale: 0, rough: 0, lustre: 1, hamonVis: 1, hadaVis: 1 };
  const NAGASA_CM = 90; // 畫面上整把刀身（含刀莖）約 90 cm

  // ---------------------------------------------------------------
  // 繪製刀裝零件（側視）。parts：{ habaki, seppa1, tsuba, seppa2, tsuka, maki: 已纏幾圈 or null=全部, mekugi }
  // ---------------------------------------------------------------
  const K = (G.Kosh = {});
  let samePat = null;
  function sameTex() {
    if (samePat) return samePat;
    const c = G.makeCanvas(64, 64), x = c.getContext('2d'), r = G.rng(77);
    x.fillStyle = '#d9d2bf'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 90; i++) {
      const px = r() * 64, py = r() * 64, s = 1 + r() * 2.2;
      const g = x.createRadialGradient(px - s * 0.3, py - s * 0.3, 0, px, py, s);
      g.addColorStop(0, '#fffaf0'); g.addColorStop(1, 'rgba(150,140,120,0.8)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill();
    }
    samePat = c; return c;
  }
  const MAT_COL = {
    iron: ['#3b3835', '#17140f'], shakudo: ['#3a2f3d', '#120d14'], brass: ['#c9a55a', '#6d5420'],
  };

  // 刀裝的局部座標：原點在刀肩（区）中線，+x 指向刀尖，單位 px；ppc = 每公分幾 px
  K.frame = function (g) {
    const p0 = g.at(0, 0.5), p1 = g.at(B.NAKAGO, 0.5);
    return { x: p1[0], y: p1[1], a: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), nak: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ppc: g.len / NAGASA_CM };
  };

  K.draw = function (ctx, g, parts, k) {
    k = k || {};
    const f = K.frame(g), c = f.ppc, wid = g.wid;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a);
    const tsubaT = Math.max(4, (k.tsubaThick || 5) / 10 * c);
    const seppaT = Math.max(1.5, 0.12 * c);
    let u = 0; // 由刀肩往刀莖方向排
    if (parts.habaki) {
      const L = 3.2 * c, h = wid * 1.12;
      const gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      const gold = k.habakiMat === 'copper' || !k.habakiMat;
      gr.addColorStop(0, gold ? '#f0c27a' : '#9a9a98'); gr.addColorStop(0.45, gold ? '#b46e34' : '#5d5d5b'); gr.addColorStop(1, gold ? '#5a2f12' : '#2b2b2a');
      ctx.fillStyle = gr; R.roundRect(ctx, -0.2 * c, -h / 2, L, h, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      for (let i = 0; i < L; i += 3) { ctx.beginPath(); ctx.moveTo(i, -h / 2); ctx.lineTo(i + h * 0.35, h / 2); ctx.stroke(); } // 猫掻き
    }
    const slab = (t, h, col1, col2) => {
      u -= t;
      const gr = ctx.createLinearGradient(u, 0, u + t, 0); gr.addColorStop(0, col2); gr.addColorStop(0.5, col1); gr.addColorStop(1, col2);
      ctx.fillStyle = gr; ctx.fillRect(u, -h / 2, t, h);
    };
    if (parts.seppa1) slab(seppaT, wid * 1.35, '#e2b56c', '#7a4a1c');
    if (parts.tsuba) {
      const col = MAT_COL[k.tsubaMat || 'iron'];
      slab(tsubaT, 7.5 * c, col[0], col[1]);
      ctx.strokeStyle = 'rgba(214,190,150,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(u + 0.5, -3.75 * c, tsubaT - 1, 7.5 * c);
    }
    if (parts.seppa2) slab(seppaT, wid * 1.35, '#e2b56c', '#7a4a1c');
    if (parts.tsuka) drawTsuka(ctx, u, f.nak + 3 * c, wid, c, parts.maki, k);
    ctx.restore();
  };

  // 刀柄：從 u0 往後延伸 len（比刀莖長一些）
  function drawTsuka(ctx, u0, len, wid, c, makiN, k) {
    const x1 = u0, x0 = u0 - len, h0 = wid * 1.25;
    const hAt = (x) => h0 * (0.92 + 0.08 * Math.abs((x - (x0 + x1) / 2) / (len / 2))); // 中間略細
    const fuchiL = 1.3 * c, kashiL = 1.8 * c;
    const bx0 = x0 + kashiL, bx1 = x1 - fuchiL;
    // 柄身外形
    const shape = () => { ctx.beginPath(); ctx.moveTo(bx0, -hAt(bx0) / 2); ctx.lineTo(bx1, -hAt(bx1) / 2); ctx.lineTo(bx1, hAt(bx1) / 2); ctx.lineTo(bx0, hAt(bx0) / 2); ctx.closePath(); };
    ctx.save(); shape(); ctx.clip();
    ctx.fillStyle = ctx.createPattern(sameTex(), 'repeat'); ctx.fillRect(bx0, -h0, bx1 - bx0, h0 * 2);
    // 纏柄：由刀鐔側往柄頭纏
    const N = 10, span = (bx1 - bx0) / N;
    const errs = k.makiErr || [];
    const n = makiN == null ? N : makiN;
    const ito = k.itoColor || '#1c1f2b';
    for (let i = 0; i < n; i++) {
      const xa = bx1 - (i + 1) * span, xb = bx1 - i * span, h = hAt((xa + xb) / 2);
      const e = errs[i] == null ? 0.1 : errs[i];
      ctx.fillStyle = ito; ctx.fillRect(xa, -h, span + 0.5, h * 2);
      // 菱形窗：拉力越不準，窗越歪、大小越不一
      const wob = (i % 2 ? 1 : -1) * e * span * 0.25;
      const cx = (xa + xb) / 2 + wob, dl = span * (0.36 + e * 0.18), dh = h * (0.17 - e * 0.07);
      ctx.save(); ctx.beginPath(); ctx.moveTo(cx - dl, 0); ctx.lineTo(cx, -dh); ctx.lineTo(cx + dl, 0); ctx.lineTo(cx, dh); ctx.closePath(); ctx.clip();
      ctx.fillStyle = ctx.createPattern(sameTex(), 'repeat'); ctx.fillRect(cx - dl, -dh, dl * 2, dh * 2);
      if (i === 3) { const gg = ctx.createRadialGradient(cx, 0, 0, cx, 0, dl); gg.addColorStop(0, '#f6d27a'); gg.addColorStop(1, '#7a5a1a'); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(cx, 0, dl * 0.8, dh * 0.8, 0, 0, 7); ctx.fill(); } // 柄飾（目貫）
      ctx.restore();
      // 繩子交叉處的扭轉與光澤
      ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1;
      for (let s = -1; s <= 1; s += 2) {
        ctx.beginPath(); ctx.moveTo(xa, -h / 2 * s); ctx.lineTo(cx - dl, 0); ctx.moveTo(xb, -h / 2 * s); ctx.lineTo(cx + dl, 0); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(xa, -h / 2, span, h * 0.18);
    }
    // 立體陰影
    const sh = ctx.createLinearGradient(0, -h0 / 2, 0, h0 / 2);
    sh.addColorStop(0, 'rgba(255,240,220,0.12)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = sh; ctx.fillRect(bx0, -h0, bx1 - bx0, h0 * 2);
    ctx.restore();
    // 柄口箍（縁）與柄頭（頭）
    const metal = (x, w, h) => {
      const gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#5a4d48'); gr.addColorStop(0.4, '#2a2224'); gr.addColorStop(1, '#0c0a0b');
      ctx.fillStyle = gr; R.roundRect(ctx, x, -h / 2, w, h, Math.min(6, w * 0.3)); ctx.fill();
      ctx.strokeStyle = 'rgba(214,180,110,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    };
    metal(bx1, fuchiL, hAt(bx1) * 1.04);
    metal(x0, kashiL, hAt(bx0) * 1.06);
    // 銷釘（目釘）
    if (k.mekugiDone) {
      const mx = -(len - 3 * c) * 0.35; // 與刀莖的孔同位置
      ctx.fillStyle = '#6b4a24'; ctx.beginPath(); ctx.arc(mx, -hAt(mx) * 0.05, Math.max(2, 0.3 * c), 0, 7); ctx.fill();
    }
  }

  // 刀鐔（鐔）正面圖
  K.drawTsubaFront = function (ctx, cx, cy, r, k) {
    const col = MAT_COL[k.tsubaMat || 'iron'];
    const shape = k.tsubaShape || 'maru';
    ctx.save(); ctx.translate(cx, cy);
    const outline = () => {
      ctx.beginPath();
      if (shape === 'maru') ctx.arc(0, 0, r, 0, Math.PI * 2);
      else if (shape === 'kaku') R.roundRect(ctx, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.25);
      else { // 木瓜形：四瓣
        for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, rr = r * (0.86 + 0.14 * Math.abs(Math.cos(2 * a))); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath();
      }
    };
    outline();
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = r * 0.07; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
    // 鍛鐵表面的鎚痕
    if ((k.tsubaMat || 'iron') === 'iron') {
      ctx.save(); outline(); ctx.clip(); const rr = G.rng(9);
      for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(0,0,0,${0.08 + rr() * 0.1})`; ctx.beginPath(); ctx.arc((rr() - 0.5) * 2 * r, (rr() - 0.5) * 2 * r, r * (0.04 + rr() * 0.08), 0, 7); ctx.fill(); }
      ctx.restore();
    }
    // 中心孔（中心穴）與兩側的孔（櫃穴）
    ctx.fillStyle = '#0a0806';
    ctx.beginPath(); ctx.moveTo(-r * 0.09, -r * 0.42); ctx.lineTo(r * 0.09, -r * 0.42); ctx.lineTo(r * 0.06, r * 0.3); ctx.quadraticCurveTo(0, r * 0.4, -r * 0.06, r * 0.3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r * 0.45, 0, r * 0.09, r * 0.2, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.45, 0, r * 0.09, r * 0.2, 0, 0, 7); ctx.fill();
    // 墊片（切羽）位置的光澤
    ctx.strokeStyle = 'rgba(226,181,108,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.17, r * 0.5, 0, 0, 7); ctx.stroke();
    ctx.restore();
  };

  // 共用：顯示一把完成的刀
  function swordGeom(W, H, cx, cy, len) {
    const S = G.S;
    return B.geom(cx - len / 2, cy, len, len * 0.072, (S.sori || 1.5) * len / 70);
  }
  function drawSword(ctx, g, parts) {
    const S = G.S;
    B.draw(ctx, g, { polish: POLISHED, hamon: S.hamon, hada: S.hada, folds: S.folds, mei: parts.tsuka ? '' : S.mei });
    K.draw(ctx, g, parts, S.k);
  }
  const choiceCard = (kicker, title, items, onPick, note) => ui.card({
    kicker, title, wide: true, buttons: [],
    body: `<div class="choices">${items.map((it) => `<div class="choice" data-id="${it.id}">${it.svg || ''}<h4>${it.name}</h4><p>${it.desc}</p></div>`).join('')}</div>${note ? `<p class="dim">${note}</p>` : ''}`,
    mount: (body) => body.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => { G.audio.ui(); ui.closeCard(); onPick(el.dataset.id); })),
  });
  const explain = (kicker, title, text, ok, then, label) => ui.card({
    kicker, title: (ok ? '✓ ' : '✗ ') + title, body: `<p>${text}</p>`,
    buttons: [{ label: label || '繼續', primary: true, onClick: then }],
  });
  const swatch = (c1, c2) => `<svg viewBox="0 0 80 60"><defs><linearGradient id="g${c1.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="8" y="8" width="64" height="44" rx="4" fill="url(#g${c1.slice(1)})"/></svg>`;

  // =====================================================
  // 刀鎺（鎺）
  // =====================================================
  G.STAGES.habaki = {
    enter() {
      this.phase = 'mat'; this.fit = 0.18; this.tests = 0; this.lastTest = null; this.hits = 0; this.shake = 0;
      ui.title(G.stageTitle('habaki'), '');
      ui.actions([]);
      G.intro('habaki', () => this.chooseMat());
    },
    chooseMat() {
      ui.objective('選擇刀鎺（鎺）的材料。');
      choiceCard('刀鎺（鎺）', '刀鎺（鎺）要用什麼材料？', [
        { id: 'copper', name: '銅', desc: '偏軟、好加工，帶溫暖的紅金色。', svg: swatch('#f0c27a', '#6a3612') },
        { id: 'iron', name: '鐵', desc: '堅硬耐用，和刀身同樣是鐵器。', svg: swatch('#8d8d8b', '#2b2b2a') },
        { id: 'tin', name: '錫', desc: '很軟、熔點低，容易塑形。', svg: swatch('#d8d8d4', '#8a8a86') },
      ], (id) => this.pickMat(id));
    },
    pickMat(id) {
      const k = G.S.k, ok = id === 'copper';
      k.habakiMatScore = ok ? 1 : 0.4; k.habakiMat = 'copper';
      const text = {
        copper: '銅比刀身的鋼軟，套在刀上、在鞘口（鯉口）裡進出都不會刮傷刀身，又夠強韌撐得住衝擊。講究的刀鎺（鎺）還會在銅上包金（金着）。',
        iron: '鐵太硬又會生鏽：和刀身磨擦會刮出傷痕，生鏽後還會卡死在鞘口（鯉口）。刀鎺匠（白銀師）幫你換成了銅。',
        tin: '錫太軟，鞘口（鯉口）一壓就變形，很快就鬆掉，也撐不住揮砍的衝擊。刀鎺匠（白銀師）幫你換成了銅。',
      }[id];
      explain('刀鎺（鎺）', ok ? '銅，正確' : '不太對', text, ok, () => this.startFit());
    },
    startFit() {
      this.phase = 'fit';
      ui.objective('調整刀鎺（鎺）的鬆緊：「敲緊」讓它貼緊刀身，「銼鬆」把內側銼掉一點。按「試裝」檢查。');
      this.setActions();
    },
    setActions() {
      ui.actions([
        { label: '敲緊', keyLabel: 'H', key: 'KeyH', sub: '用小鎚敲', onClick: () => this.adjust(1) },
        { label: '銼鬆', keyLabel: 'F', key: 'KeyF', sub: '銼內側', onClick: () => this.adjust(-1) },
        { label: '試裝', keyLabel: 'T', key: 'KeyT', onClick: () => this.test() },
        { label: '刀鎺完成', id: 'done', primary: true, disabled: !this.tests, onClick: () => this.finish() },
      ]);
    },
    adjust(dir) {
      if (this.phase !== 'fit') return;
      this.fit = G.clamp(this.fit + (dir > 0 ? G.rand(0.06, 0.12) : -G.rand(0.03, 0.07)), 0, 1.1);
      this.hits++; this.shake = 1; this.lastTest = null;
      dir > 0 ? G.audio.strike(0.35) : G.audio.scrape(30, 0.5);
    },
    test() {
      if (this.phase !== 'fit') return;
      this.tests++; this.lastTest = this.fit;
      const f = this.fit;
      let msg, kind = 'warn';
      if (f < 0.35) msg = '刀鎺（鎺）一推就滑到底，拿起來還會晃。這樣刀放在鞘裡會滑出來。';
      else if (f < 0.55) msg = '還有點鬆，刀尖朝下時刀鎺（鎺）會慢慢滑動。';
      else if (f <= 0.78) { msg = '推上刀肩（区）時有確實的阻力，倒過來也不會滑落。剛剛好！'; kind = 'good'; }
      else if (f <= 0.95) msg = '太緊了，要用力才推得上去，可能在刀身上留下擦痕。';
      else msg = '完全推不上去！硬推會刮傷刀身，要銼鬆一點。';
      ui.toast(msg, kind, 3200);
      this.setActions();
    },
    finish() {
      const k = G.S.k, f = this.fit;
      k.habakiFit = f;
      k.habakiScore = k.habakiMatScore * 0.4 + (1 - G.clamp(Math.abs(f - 0.66) / 0.3, 0, 1)) * 0.6;
      this.phase = 'done';
      const good = f >= 0.55 && f <= 0.78;
      ui.card({
        kicker: '刀鎺（鎺）', title: good ? '刀鎺完成' : '刀鎺勉強完成',
        body: `<p>${good ? '刀鎺（鎺）牢牢卡在刀肩（区）上。之後刀鐔（鐔）和刀柄（柄）都會頂著它固定。' : '鬆緊不太理想，但還能用。實際上刀鎺匠（白銀師）會反覆敲緊、銼修十幾次，直到手感剛好。'}</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) { this.shake = Math.max(0, this.shake - dt * 4); },
    geom() {
      const { W, H } = R.size(), len = W * 2.4;
      return B.geom(W * 0.5 - B.NAKAGO * len, H * 0.42, len, len * 0.05, (G.S.sori || 1.5) * len / 70);
    },
    render(ctx) {
      G.benchBg(ctx, 0.5);
      const { W, H } = R.size(), g = this.geom();
      ctx.save();
      if (this.shake) ctx.translate((Math.random() - 0.5) * 3 * this.shake, (Math.random() - 0.5) * 3 * this.shake);
      B.draw(ctx, g, { polish: POLISHED, hamon: G.S.hamon, hada: G.S.hada, folds: G.S.folds, mei: G.S.mei });
      if (this.phase !== 'mat') {
        // 鬆的時候刀鎺會離開刀肩、和刀身之間有縫
        const off = Math.max(0, 0.55 - this.fit) * 40;
        ctx.save(); const f = K.frame(g); ctx.translate(Math.cos(f.a) * off, Math.sin(f.a) * off);
        K.draw(ctx, g, { habaki: true }, G.S.k);
        ctx.restore();
      }
      ctx.restore();
      if (this.phase === 'fit') {
        // 鬆緊計（試裝後才標出位置）
        const x = W * 0.3, y = H * 0.64, w = W * 0.4;
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y, w, 10);
        ctx.fillStyle = 'rgba(143,199,154,0.5)'; ctx.fillRect(x + w * 0.55 / 1.1, y, w * 0.23 / 1.1, 10);
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '13px "Hiragino Mincho ProN", serif';
        ctx.fillText('鬆', x - 22, y + 10); ctx.fillText('緊', x + w + 8, y + 10);
        if (this.lastTest != null) { const px = x + w * this.lastTest / 1.1; ctx.fillStyle = '#ffc070'; ctx.fillRect(px - 2, y - 6, 4, 22); }
        else { ctx.textAlign = 'center'; ctx.fillText('按「試裝」確認鬆緊', x + w / 2, y + 32); ctx.textAlign = 'left'; }
      }
      R.vignette(ctx, 0.5);
    },
  };

  // =====================================================
  // 刀鐔（鐔）
  // =====================================================
  const DENS = { iron: 7.9, shakudo: 8.9, brass: 8.5 };
  const AREA = { maru: 44, mokko: 40, kaku: 47 };
  const BP_TARGET = 12.5;
  G.STAGES.tsuba = {
    enter() {
      this.phase = 'mat'; this.tilt = 0; this.adjusts = 0;
      G.S.k.tsubaThick = 3;
      ui.title(G.stageTitle('tsuba'), '');
      ui.actions([]);
      G.intro('tsuba', () => this.chooseMat());
    },
    chooseMat() {
      ui.objective('選擇刀鐔（鐔）的材料。');
      choiceCard('刀鐔（鐔）', '這把刀要配什麼材質的刀鐔（鐔）？', [
        { id: 'iron', name: '鍛鐵', desc: '刀鐔匠（鐔工）反覆鍛打的鐵板，表面留著鎚痕。', svg: swatch('#4a4642', '#17140f') },
        { id: 'shakudo', name: G.t('赤銅'), desc: '銅加少量金的合金，經過處理呈烏黑帶紫的光澤。', svg: swatch('#4a3a50', '#120d14') },
        { id: 'brass', name: '黃銅（真鍮）', desc: '銅鋅合金，金黃色、便宜好加工。', svg: swatch('#e0bd6a', '#6d5420') },
      ], (id) => this.pickMat(id), '提示：這是一把要實際使用的刀。');
    },
    pickMat(id) {
      const k = G.S.k; k.tsubaMat = id;
      k.tsubaMatScore = { iron: 1, shakudo: 0.75, brass: 0.45 }[id];
      const text = {
        iron: '鍛鐵強韌、受到刀刃撞擊也不易變形，是戰國時代以前實戰刀鐔（鐔）的主流。',
        shakudo: `${G.t('赤銅')}華美，常配金銀象嵌，是江戶時代武士身分的象徵。但它比鐵軟，擋刀時較容易凹損——比較適合禮裝用的刀。`,
        brass: '黃銅（真鍮）軟、容易變形，多用在便宜的量產刀裝，或只當作裝飾。實用性差。',
      }[id];
      explain('刀鐔（鐔）', { iron: '鍛鐵', shakudo: G.t('赤銅'), brass: '黃銅（真鍮）' }[id], text, id === 'iron', () => this.chooseShape(), '選擇形狀');
    },
    chooseShape() {
      const svg = (d) => `<svg viewBox="0 0 80 80"><path d="${d}" fill="#3d3935" stroke="#8a7a5a" stroke-width="2"/><path d="M37 22 H43 L42 50 Q40 54 38 50 Z" fill="#0a0806"/></svg>`;
      const mokko = (() => { let p = ''; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 34 * (0.86 + 0.14 * Math.abs(Math.cos(2 * a))); p += (i ? 'L' : 'M') + (40 + Math.cos(a) * r).toFixed(1) + ' ' + (40 + Math.sin(a) * r).toFixed(1); } return p + 'Z'; })();
      choiceCard('刀鐔（鐔）', '選擇形狀', [
        { id: 'maru', name: G.t('丸形'), desc: '最常見的形狀，各方向一樣耐撞。', svg: svg('M40 6 A34 34 0 1 1 39.9 6 Z') },
        { id: 'mokko', name: G.t('木瓜形'), desc: '四瓣的花形，取自木瓜切開的斷面，常見於古刀鐔。', svg: svg(mokko) },
        { id: 'kaku', name: G.t('角形'), desc: '圓角方形，看起來剛硬穩重。', svg: svg('M10 14 Q10 8 16 8 H64 Q70 8 70 14 V66 Q70 72 64 72 H16 Q10 72 10 66 Z') },
      ], (id) => { G.S.k.tsubaShape = id; this.startBalance(); }, '形狀主要是美感，也會稍微改變重量。');
    },
    startBalance() {
      this.phase = 'balance';
      ui.objective('調整刀鐔（鐔）厚度，讓刀在支點上保持水平：重心要落在刀鐔前約 10～15 cm。');
      ui.actions([
        { label: '削薄', keyLabel: 'S', key: 'KeyS', sub: '−0.5 mm', onClick: () => this.thick(-0.5) },
        { label: '加厚', keyLabel: 'W', key: 'KeyW', sub: '+0.5 mm', onClick: () => this.thick(0.5) },
        { label: '刀鐔完成', id: 'done', primary: true, onClick: () => this.finish() },
      ]);
    },
    thick(d) {
      const k = G.S.k;
      k.tsubaThick = G.clamp(k.tsubaThick + d, 2, 9);
      this.adjusts++;
      d > 0 ? G.audio.strike(0.25) : G.audio.scrape(30, 0.5);
    },
    mass() { const k = G.S.k; return AREA[k.tsubaShape || 'maru'] * k.tsubaThick / 10 * DENS[k.tsubaMat || 'iron']; },
    bp() { return 24 - this.mass() * 0.06; }, // 重心：刀鐔前幾公分（含預估的刀柄）
    finish() {
      const k = G.S.k, bp = this.bp();
      k.balance = bp;
      k.tsubaScore = k.tsubaMatScore * 0.3 + (1 - G.clamp((Math.abs(bp - BP_TARGET) - 1) / 5, 0, 1)) * 0.7;
      this.phase = 'done';
      const msg = bp > 15.5 ? '重心太靠前：揮下去很有力，但刀尖沉重、難以控制。' : bp < 9.5 ? '重心太靠後：拿起來輕快，但砍下去缺乏力道。' : '重心落在刀鐔前 10～15 cm，揮起來既有力又靈活。';
      ui.card({
        kicker: '刀鐔（鐔）', title: `重心：刀鐔前 ${bp.toFixed(1)} cm`,
        body: `<p>${msg}</p><p class="dim">厚度 ${k.tsubaThick.toFixed(1)} mm・重量約 ${Math.round(this.mass())} g</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) {
      if (this.phase !== 'balance' && this.phase !== 'done') return;
      const target = G.clamp((this.bp() - BP_TARGET) * 0.018, -0.22, 0.22);
      this.tilt = G.approach(this.tilt, target, 3, dt);
      const bp = this.bp();
      ui.status([
        ['厚度', `${G.S.k.tsubaThick.toFixed(1)} mm`],
        ['重量', `約 ${Math.round(this.mass())} g`],
        Object.assign(['重心', `刀鐔前 ${bp.toFixed(1)} cm`], { warn: bp < 9.5 || bp > 15.5, good: bp >= 10 && bp <= 15 }),
      ]);
    },
    render(ctx) {
      G.benchBg(ctx, 0.55);
      const { W, H } = R.size(), S = G.S;
      if (this.phase === 'mat') { R.vignette(ctx, 0.5); return; }
      const len = W * 0.78;
      const g = swordGeom(W, H, 0, 0, len);
      const f = K.frame(g);
      // 支點：刀鐔前 12.5 cm
      const px = W * 0.46, py = H * 0.55;
      const pivotLocal = f.x + BP_TARGET * f.ppc;
      ctx.save(); ctx.translate(px, py); ctx.rotate(this.tilt); ctx.translate(-pivotLocal, -f.y - g.wid * 0.5);
      drawSword(ctx, g, { habaki: true, seppa1: true, tsuba: true, seppa2: true });
      // 實際重心標記
      const bx = f.x + this.bp() * f.ppc;
      ctx.fillStyle = '#ffc070'; ctx.beginPath(); ctx.moveTo(bx, f.y - g.wid * 0.2); ctx.lineTo(bx - 6, f.y - g.wid * 0.2 - 10); ctx.lineTo(bx + 6, f.y - g.wid * 0.2 - 10); ctx.fill();
      ctx.restore();
      // 支點三角
      ctx.fillStyle = '#5b4a35'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 26, py + 60); ctx.lineTo(px + 26, py + 60); ctx.fill();
      ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText('支點：刀鐔前 12.5 cm　▼ 標記：目前重心', px, py + 80);
      // 刀鐔正面圖
      const r = Math.min(W, H) * 0.11;
      K.drawTsubaFront(ctx, W * 0.14, H * 0.28, r, S.k);
      ctx.fillText('刀鐔（鐔）正面', W * 0.14, H * 0.28 + r + 24);
      ctx.textAlign = 'left';
      R.vignette(ctx, 0.5);
    },
  };

  // =====================================================
  // 刀柄（柄）
  // =====================================================
  const ORDER = ['habaki', 'seppa', 'tsuba', 'seppa', 'tsuka'];
  const PART_NAME = { habaki: G.t('鎺'), seppa: G.t('切羽'), tsuba: G.t('鐔'), tsuka: G.t('柄') };
  const ORDER_HINT = [
    '刀鎺（鎺）要最先套上，卡在刀肩（区）——其他零件都靠它頂住。',
    '刀鐔（鐔）之前要先放一片墊片（切羽），讓刀鐔不直接磨到刀鎺（鎺）。',
    '接著套上刀鐔（鐔）。',
    '刀鐔（鐔）後面也要一片墊片（切羽），前後夾住刀鐔才不會晃。',
    '最後套上刀柄（柄），讓刀莖（茎）整個插進柄裡。',
  ];
  G.STAGES.tsuka = {
    enter() {
      this.phase = 'wood'; this.t = 0; this.wrapI = 0; this.orderI = 0;
      const k = G.S.k; k.makiErr = []; k.orderMistakes = 0; k.mekugiDone = false; k.pegMiss = 0;
      k.woodScore = k.sameScore = k.mekugiMatScore = 1;
      ui.title(G.stageTitle('tsuka'), '');
      ui.actions([]);
      G.intro('tsuka', () => this.chooseWood());
    },
    chooseWood() {
      ui.objective('選擇柄芯木（柄木）。');
      choiceCard('刀柄（柄）', '柄芯木（柄木）要用哪一種木頭？', [
        { id: 'ho', name: G.t('朴の木'), desc: '輕而軟，紋理細密均勻。', svg: swatch('#c9b48a', '#8a7650') },
        { id: 'sakura', name: '櫻木', desc: '堅硬耐磨，紋理漂亮，比較重。', svg: swatch('#a9603f', '#5a2a18') },
        { id: 'matsu', name: '松木', desc: '容易取得，帶有豐富的松脂香氣。', svg: swatch('#d8b072', '#8a5f28') },
      ], (id) => {
        const ok = id === 'ho'; G.S.k.woodScore = ok ? 1 : 0.35;
        const text = {
          ho: '朴木（朴の木）輕、不易變形，而且幾乎不含油脂，不會讓刀莖（茎）生鏽。刀柄（柄）和白鞘幾乎都用它。',
          sakura: '櫻木太硬太重，刀柄（柄）會讓重心往後跑；硬木也比較不容易貼合刀莖（茎）。師傅幫你換成了朴木（朴の木）。',
          matsu: '松木的松脂會滲出，讓刀莖（茎）生鏽，木頭也容易變形。師傅幫你換成了朴木（朴の木）。',
        }[id];
        explain('柄芯木（柄木）', ok ? '朴木，正確' : '不太對', text, ok, () => this.chooseSame());
      });
    },
    chooseSame() {
      ui.objective('柄芯木外面要包什麼？');
      choiceCard('刀柄（柄）', '在柄芯木（柄木）外面、纏繩之前，要先包一層什麼？', [
        { id: 'same', name: G.t('鮫皮'), desc: '表面佈滿堅硬的小顆粒。', svg: `<svg viewBox="0 0 80 60"><rect x="8" y="8" width="64" height="44" rx="4" fill="#dcd5c2"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${12 + (i * 37) % 58}" cy="${12 + (i * 23) % 38}" r="${1.5 + (i % 3)}" fill="#fff8ea" stroke="#b9b09a" stroke-width="0.6"/>`).join('')}</svg>` },
        { id: 'leather', name: '鞣製牛皮', desc: '平滑柔軟，握起來很舒服。', svg: swatch('#8a5a36', '#4a2c18') },
        { id: 'none', name: '什麼都不包', desc: '直接把繩子纏在木頭上。', svg: swatch('#c9b48a', '#8a7650') },
      ], (id) => {
        const ok = id === 'same'; G.S.k.sameScore = ok ? 1 : 0.3;
        const text = ok ? G.KNOW.samegawa.text : '平滑的表面咬不住纏柄繩（柄糸），用久了繩子會滑動、鬆脫；柄芯木（柄木）也少了一層保護。師傅幫你換成了魟魚皮（鮫皮）。';
        explain('魟魚皮（鮫皮）', ok ? '魟魚皮，正確' : '不太對', text, ok, () => this.startMaki());
      });
    },
    startMaki() {
      this.phase = 'maki'; this.wrapI = 0; this.t = 0;
      ui.objective('纏柄（柄巻）：指針進入綠色區間時，按空白鍵（或點擊畫面）收緊這一圈。共 10 圈。');
      ui.actions([{ label: '收緊', keyLabel: 'Space', key: 'Space', primary: true, onClick: () => this.pull() }]);
    },
    tension() { return 0.5 + 0.5 * Math.sin(this.t * (2.6 + this.wrapI * 0.18)); },
    pull() {
      if (this.phase !== 'maki') return;
      const v = this.tension(), err = G.clamp(Math.abs(v - 0.7) / 0.3, 0, 1);
      const k = G.S.k; k.makiErr[this.wrapI] = err < 0.27 ? err * 0.3 : err;
      G.audio.scrape(30, 0.5);
      if (err < 0.27) ui.toast('拉力剛好，菱形窗整齊。', 'good', 1100);
      else if (v < 0.7) ui.toast('太鬆：菱形會塌下去，握久了繩子會滑。', 'warn', 1600);
      else ui.toast('太緊：繩子被拉細、菱形窗變形。', 'warn', 1600);
      this.wrapI++;
      if (this.wrapI === 4) ui.toast(`第四圈下面纏進了柄飾（${'目貫'}），剛好在手掌握的位置。`, 'note', 2600);
      if (this.wrapI >= 10) this.startOrder();
    },
    startOrder() {
      this.phase = 'order'; this.orderI = 0;
      ui.objective('組裝：依正確順序把零件套上刀莖（茎）。');
      this.orderActions();
    },
    orderActions() {
      const list = G.shuffle(['habaki', 'seppa', 'tsuba', 'tsuka']);
      ui.actions(list.map((id) => ({ label: PART_NAME[id], id: 'part-' + id, onClick: () => this.place(id) })));
    },
    place(id) {
      if (this.phase !== 'order') return;
      const want = ORDER[this.orderI];
      if (id === want) {
        G.audio.strike(0.2); this.orderI++;
        if (this.orderI >= ORDER.length) { this.chooseMekugi(); return; }
      } else {
        G.S.k.orderMistakes++;
        ui.toast(`順序不對。${ORDER_HINT[this.orderI]}`, 'warn', 3200);
      }
    },
    chooseMekugi() {
      this.phase = 'mekugiMat'; ui.actions([]);
      choiceCard('銷釘（目釘）', '最後要用一根釘子穿過刀柄（柄）和刀莖（茎），固定整把刀。用什麼做？', [
        { id: 'susu', name: G.t('煤竹'), desc: '在民家屋頂下被炊煙燻了幾十年的竹子。', svg: swatch('#6b4a24', '#2e1e0c') },
        { id: 'iron', name: '鐵釘', desc: '堅固，不會斷。', svg: swatch('#8d8d8b', '#2b2b2a') },
        { id: 'green', name: '新砍的青竹', desc: '剛砍下來的竹子，韌性好。', svg: swatch('#8fb06a', '#3e5a24') },
      ], (id) => {
        const ok = id === 'susu'; G.S.k.mekugiMatScore = ok ? 1 : 0.3;
        const text = {
          susu: G.KNOW.mekugi.text,
          iron: '鐵釘太硬，揮砍的衝擊無處吸收，會把柄芯木（柄木）撐裂；而且會生鏽卡住，拆不下來保養。師傅幫你換成了煙燻老竹（煤竹）。',
          green: '青竹含水，乾了會收縮、鬆脫，整把刀會在柄裡晃動——非常危險。師傅幫你換成了煙燻老竹（煤竹）。',
        }[id];
        explain('銷釘（目釘）', ok ? '煙燻老竹，正確' : '不太對', text, ok, () => this.startPeg());
      });
    },
    startPeg() {
      this.phase = 'peg'; this.t = 0;
      ui.objective('刀柄（柄）的銷孔（目釘穴）要對準刀莖（茎）上的孔。孔對齊的瞬間按空白鍵（或點擊）打進銷釘（目釘）。');
      ui.actions([{ label: '打入銷釘', keyLabel: 'Space', key: 'Space', primary: true, onClick: () => this.peg() }]);
    },
    pegOff() { return Math.sin(this.t * 2.2) * 0.9 + Math.sin(this.t * 3.7) * 0.25; },
    peg() {
      if (this.phase !== 'peg') return;
      const err = G.clamp(Math.abs(this.pegOff()) / 0.6, 0, 1);
      const k = G.S.k;
      if (err > 0.5) { ui.toast('孔沒對準，銷釘（目釘）打不進去。再等一下。', 'warn', 1500); k.pegMiss = (k.pegMiss || 0) + 1; return; }
      k.pegErr = err; k.mekugiDone = true;
      G.audio.strike(0.3);
      this.finish();
    },
    finish() {
      const k = G.S.k;
      k.tsukaScore = (k.woodScore + k.sameScore) / 2;
      k.makiScore = 1 - k.makiErr.reduce((a, b) => a + b, 0) / Math.max(1, k.makiErr.length);
      k.assemblyScore = G.clamp(1 - k.orderMistakes * 0.15, 0, 1) * 0.4 + k.mekugiMatScore * 0.3 + (1 - Math.min(1, (k.pegErr || 0) + (k.pegMiss || 0) * 0.1)) * 0.3;
      this.phase = 'done'; ui.actions([]);
      ui.card({
        kicker: '刀裝（拵）', title: '刀裝完成',
        body: '<p>刀鎺（鎺）、墊片（切羽）、刀鐔（鐔）、刀柄（柄）都裝上了，一根銷釘（目釘）把它們固定在刀莖（茎）上。拔掉銷釘就能把刀裝全部拆下來保養——這也是日本刀刀裝的特色。</p><p class="dim">刀鞘（鞘）之後再做，先送去鑑定吧。</p>',
        buttons: [{ label: '鑑定', primary: true, onClick: () => G.nextStage() }],
      });
    },
    pointerDown() { if (this.phase === 'maki') this.pull(); else if (this.phase === 'peg') this.peg(); },
    update(dt) {
      this.t += dt;
      if (this.phase === 'maki') ui.status([['已纏', `${this.wrapI} / 10 圈`]]);
      else if (this.phase === 'order') ui.status([['已組裝', `${this.orderI} / ${ORDER.length}`]]);
      else ui.status([]);
    },
    render(ctx) {
      G.benchBg(ctx, 0.5);
      const { W, H } = R.size(), S = G.S, k = S.k;
      if (this.phase === 'maki' || this.phase === 'peg') {
        // 刀柄特寫
        const len = W * 2.2, g = B.geom(W * 0.66 - B.NAKAGO * len, H * 0.4, len, len * 0.05, 0);
        let dx = 0;
        if (this.phase === 'peg') dx = this.pegOff() * 18;
        ctx.save(); ctx.translate(dx, 0);
        drawSword(ctx, g, { habaki: true, seppa1: true, tsuba: true, seppa2: true, tsuka: true, maki: this.phase === 'maki' ? this.wrapI : null });
        ctx.restore();
        if (this.phase === 'maki') this.drawGauge(ctx, W, H);
        else {
          // 銷孔對位
          const f = K.frame(g), hx = f.x - f.nak * 0.35;
          ctx.strokeStyle = '#ffc070'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.arc(hx, f.y, 12, 0, 7); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.beginPath(); ctx.arc(hx + dx, f.y, 8, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(230,220,200,0.7)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
          ctx.fillText('虛線：刀莖（茎）的孔　黑點：刀柄（柄）的銷孔（目釘穴）', hx, f.y + 60); ctx.textAlign = 'left';
        }
      } else if (this.phase !== 'wood' && this.phase !== 'same') {
        const len = W * 0.82, g = swordGeom(W, H, W * 0.5, H * 0.45, len);
        const n = this.phase === 'order' ? this.orderI : 5;
        drawSword(ctx, g, { habaki: n >= 1, seppa1: n >= 2, tsuba: n >= 3, seppa2: n >= 4, tsuka: n >= 5 });
      }
      R.vignette(ctx, 0.5);
    },
    drawGauge(ctx, W, H) {
      const x = W * 0.3, y = H * 0.72, w = W * 0.4, v = this.tension();
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, 14);
      ctx.fillStyle = 'rgba(143,199,154,0.55)'; ctx.fillRect(x + w * 0.62, y, w * 0.16, 14);
      ctx.fillStyle = '#ffc070'; ctx.fillRect(x + w * v - 2, y - 6, 4, 26);
      ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '13px "Hiragino Mincho ProN", serif';
      ctx.fillText('鬆', x - 22, y + 12); ctx.fillText('緊', x + w + 8, y + 12);
      ctx.textAlign = 'center'; ctx.fillText(`纏柄繩（柄糸）拉力　第 ${this.wrapI + 1} 圈`, x + w / 2, y + 42); ctx.textAlign = 'left';
    },
  };

  // =====================================================
  // 刀鞘（鞘）
  // =====================================================
  const SAYA_COL = { ro: ['#2a2626', '#060505'], shu: ['#b8382a', '#4a0e08'], ishime: ['#4a4038', '#16120e'], shira: ['#e6d4a8', '#9c8458'] };
  // 沿著刀身外擴畫出刀鞘（從刀鎺處到刀尖外）
  K.drawSaya = function (ctx, g, color) {
    const n0 = Math.round(B.NAKAGO * g.n), m = g.wid * 0.2, col = SAYA_COL[color || 'shira'];
    ctx.save();
    ctx.beginPath();
    for (let i = n0; i <= g.n; i++) { const p = g.mune[i]; i === n0 ? ctx.moveTo(p[0], p[1] - m) : ctx.lineTo(p[0], p[1] - m); }
    const tip = g.mune[g.n], tipE = g.edge[g.n];
    ctx.quadraticCurveTo(tip[0] + g.wid * 0.9, (tip[1] + tipE[1]) / 2, g.edge[g.n - 6][0], g.edge[g.n - 6][1] + m); // 鞘尾圓頭
    for (let i = g.n - 6; i > n0; i--) { const p = g.edge[i]; ctx.lineTo(p[0], p[1] + m); }
    ctx.lineTo(g.edge[n0][0], g.edge[n0 + 1][1] + m);
    ctx.closePath();
    const top = g.y0 - g.wid, gr = ctx.createLinearGradient(0, top, 0, top + g.wid * 2.6);
    gr.addColorStop(0, col[0]); gr.addColorStop(0.45, col[1]); gr.addColorStop(1, col[0]);
    ctx.fillStyle = gr; ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(g.x0, top, g.len * 1.1, g.wid * 0.45); // 漆的反光
    if (color === 'ishime') { const r = G.rng(5); for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(0,0,0,${r() * 0.3})`; ctx.fillRect(g.x0 + g.len * (B.NAKAGO + r() * (1 - B.NAKAGO)), top + r() * g.wid * 2.4, 2, 2); } }
    if (color === 'shira') { ctx.strokeStyle = 'rgba(120,90,50,0.25)'; for (let i = 0; i < 8; i++) { ctx.beginPath(); const y = top + g.wid * (0.6 + i * 0.16); ctx.moveTo(g.x0, y); ctx.lineTo(g.x0 + g.len * 1.1, y + Math.sin(i) * 4); ctx.stroke(); } }
    ctx.restore();
    // 鞘口（鯉口）
    const a = g.mune[n0], b = g.edge[n0 + 1];
    ctx.fillStyle = color === 'shira' ? '#c8b088' : '#1c1612';
    ctx.fillRect(a[0], a[1] - m - 1, Math.max(4, g.len * 0.012), b[1] - a[1] + m * 2 + 2);
  };

  G.STAGES.saya = {
    enter() {
      this.phase = 'wood'; this.prog = B.NAKAGO; this.devs = []; this.trail = [];
      this.koshirae = (G.S.flow || []).includes('tsuka');
      ui.title(G.stageTitle('saya'), '');
      ui.actions([]);
      G.intro('saya', () => this.chooseWood());
    },
    chooseWood() {
      ui.objective('選擇刀鞘的木材。');
      choiceCard('刀鞘（鞘）', '刀鞘要用哪一種木頭？', [
        { id: 'ho', name: G.t('朴の木'), desc: '輕而軟，紋理細密。', svg: swatch('#d8c49a', '#9c8458') },
        { id: 'hinoki', name: G.t('檜'), desc: '香氣好、耐腐朽，是高級的建材。', svg: swatch('#e8cf9a', '#a88a50') },
        { id: 'take', name: '竹', desc: '堅韌、到處都有。', svg: swatch('#a8b878', '#5a6a30') },
      ], (id) => {
        const ok = id === 'ho'; G.S.k.sayaWood = ok ? 1 : 0.35;
        const text = {
          ho: '朴木（朴の木）軟，刀身進出都不會被刮傷；幾乎不含油脂，不會讓刀生鏽；還能隨天氣吸放濕氣，保護刀身。',
          hinoki: '檜木（檜）含有芳香的油脂，長期放在裡面的刀反而容易生鏽。刀鞘匠（鞘師）幫你換成了朴木（朴の木）。',
          take: '竹子乾燥時會裂，彎曲的槽也很難挖得平順。刀鞘匠（鞘師）幫你換成了朴木（朴の木）。',
        }[id];
        explain('刀鞘（鞘）', ok ? '朴木，正確' : '不太對', text, ok, () => this.startCarve(), '開始挖槽');
      });
    },
    startCarve() {
      this.phase = 'carve'; this.prog = B.NAKAGO + 0.01; this.devs = []; this.trail = [];
      ui.objective('沿著虛線挖槽：在鞘口（左邊）按住左鍵，一路拖到鞘尾（右邊）。越貼近虛線越好。');
    },
    geom() { const { W, H } = R.size(); return B.geom(W * 0.04, H * 0.42, W * 0.92, H * 0.12, (G.S.sori || 0) * (W * 0.92) / 70); },
    pointerDown(x, y) { if (this.phase === 'carve') this.pointerMove(x, y); },
    pointerMove(x, y) {
      if (this.phase !== 'carve' || !G.input.down) return;
      const g = this.geom(), s = (x - g.x0) / g.len;
      if (s < this.prog - 0.03 || s > this.prog + 0.06) return; // 要一路連續挖過去
      const c = g.at(G.clamp(s, 0, 1), 0.5), dev = Math.abs(y - c[1]) / g.wid;
      if (s > this.prog) { this.prog = s; this.devs.push(dev); this.trail.push([x, y]); if (Math.random() < 0.3) G.audio.scrape(20, 0.8); }
      if (this.prog >= 0.985) this.carved();
    },
    carved() {
      this.phase = 'glue';
      const mean = this.devs.reduce((a, b) => a + b, 0) / Math.max(1, this.devs.length);
      const sc = G.clamp(1 - (mean - 0.06) / 0.35, 0, 1);
      G.S.k.carveScore = sc;
      ui.toast(sc > 0.8 ? '槽挖得很順，刀身剛好貼合。' : sc > 0.5 ? '有些地方偏了，刀進出時會碰到鞘壁。' : '槽歪得厲害：刀會刮傷，鞘也可能裂開。', sc > 0.8 ? 'good' : 'warn', 3000);
      choiceCard('刀鞘（鞘）', '兩半挖好了，要用什麼把它們黏起來？', [
        { id: 'sokui', name: G.t('続飯'), desc: '把煮熟的飯粒搗成糊。', svg: swatch('#f0ece0', '#b8b0a0') },
        { id: 'nikawa', name: '動物膠（膠）', desc: '熬煮獸皮做成的膠，非常牢固。', svg: swatch('#c89a50', '#6a4a20') },
        { id: 'kugi', name: '鐵釘', desc: '用幾根細釘固定。', svg: swatch('#8d8d8b', '#2b2b2a') },
      ], (id) => {
        const ok = id === 'sokui'; G.S.k.sayaGlue = ok ? 1 : 0.3;
        const text = {
          sokui: '米糊（続飯）黏得牢，卻又能在需要保養、修理時用刀輕輕剖開，不傷木頭。刀鞘一直都是這樣黏的。',
          nikawa: '動物膠黏得太死，以後要剖開清理鞘裡的鏽或灰塵時，木頭會跟著裂。刀鞘匠（鞘師）幫你換成了米糊（続飯）。',
          kugi: '鐵釘會生鏽、讓刀身跟著生鏽，釘子也會把薄薄的鞘壁撐裂。刀鞘匠（鞘師）幫你換成了米糊（続飯）。',
        }[id];
        explain('刀鞘（鞘）', ok ? '米糊，正確' : '不太對', text, ok, () => (this.koshirae ? this.chooseColor() : this.finish('shira')), this.koshirae ? '上漆' : '完成');
      });
    },
    chooseColor() {
      const sw = (c) => swatch(c[0], c[1]);
      choiceCard('刀鞘（鞘）', '刀鞘要上什麼漆？', [
        { id: 'ro', name: G.t('呂色'), desc: '反覆塗黑漆再研磨，亮得像鏡子。最正式。', svg: sw(SAYA_COL.ro) },
        { id: 'shu', name: G.t('朱塗'), desc: '鮮豔的朱紅色，非常顯眼。', svg: sw(SAYA_COL.shu) },
        { id: 'ishime', name: G.t('石目'), desc: '表面做出石頭般的顆粒，耐刮、不滑手。', svg: sw(SAYA_COL.ishime) },
      ], (id) => this.finish(id), '漆可以防潮、保護木頭。顏色只是喜好，不影響分數。');
    },
    finish(color) {
      const k = G.S.k;
      k.sayaColor = color;
      k.sayaScore = (k.sayaWood + k.carveScore + k.sayaGlue) / 3;
      this.phase = 'done';
      ui.card({
        kicker: '刀鞘（鞘）', title: color === 'shira' ? '素木刀鞘（白鞘）完成' : '刀鞘完成',
        body: `<p>${color === 'shira' ? '素面的朴木刀鞘，適合長期保存刀身。' : '刀收進上了漆的刀鞘，整把刀完成了。'}</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update() { if (this.phase === 'carve') ui.status([['挖槽進度', `${Math.round(((this.prog - B.NAKAGO) / (0.985 - B.NAKAGO)) * 100)}%`]]); else ui.status([]); },
    render(ctx) {
      G.benchBg(ctx, 0.5);
      if (this.phase === 'wood' || this.phase === 'done') { R.vignette(ctx, 0.5); return; }
      const g = this.geom();
      K.drawSaya(ctx, g, 'shira');
      // 刀身中線（要挖的槽）
      ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let s = B.NAKAGO; s <= 0.99; s += 0.01) { const p = g.at(s, 0.5); s === B.NAKAGO ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
      ctx.stroke(); ctx.restore();
      // 已挖的槽
      if (this.trail.length > 1) {
        ctx.strokeStyle = 'rgba(70,45,20,0.85)'; ctx.lineWidth = g.wid * 0.35; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); this.trail.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      }
      if (this.phase === 'carve') {
        const p = g.at(this.prog, 0.5);
        ctx.fillStyle = '#ffc070'; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.fill();
      }
      R.vignette(ctx, 0.5);
    },
  };
})(window.G);
