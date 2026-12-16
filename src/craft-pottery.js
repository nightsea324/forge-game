// 陶藝：選土・練土、拉坯、乾燥・施釉、窯燒，以及成品繪製
(function (G) {
  const ui = G.ui, R = G.R;
  const P = (G.Pottery = {});

  // ---------- 器形與釉 ----------
  // shape(v)：高度 v（0=底 1=口）處的外半徑（相對於最大半徑）；h：目標高度（相對值）
  P.SHAPES = {
    chawan: { h: 0.55, shape: (v) => 0.55 + 0.45 * Math.sin(Math.min(1, v * 1.15) * Math.PI / 2) },
    kabin: { h: 1.0, shape: (v) => (v < 0.6 ? 0.5 + 0.5 * Math.sin((v / 0.6) * Math.PI * 0.85) : v < 0.85 ? G.lerp(0.62, 0.3, (v - 0.6) / 0.25) : G.lerp(0.3, 0.42, (v - 0.85) / 0.15)) },
    seiji: { h: 0.5, shape: (v) => 0.45 + 0.55 * Math.sin(Math.min(1, v * 1.05) * Math.PI / 2) },
  };
  P.CLAYS = {
    stone: { name: '陶土（炻器土）', peak: 1230, desc: '含鐵與砂，燒成約 1200～1250°C，質感溫潤。' },
    porc: { name: '瓷土', peak: 1280, desc: '白而細，燒成約 1250～1300°C，燒成後半透明、敲起來清脆。' },
    red: { name: '紅土（低溫陶土）', peak: 1000, desc: '含鐵多、約 1000°C 就燒結，適合素燒的盆、磚瓦。燒到高溫會軟化變形。' },
  };
  P.GLAZES = {
    tomei: { name: '透明釉', col: ['#e8e2d6', '#b8b0a0'], desc: '燒成後透明光亮，看得到土的顏色。' },
    tenmoku: { name: G.t('天目釉'), col: ['#3a2418', '#120a06'], desc: '含大量鐵，燒成黑褐色，邊緣常透出褐色。' },
    seiji: { name: G.t('青磁釉'), col: ['#9cc2ae', '#5a8a74'], desc: '只含少量鐵，要用還原燒，才會呈現青綠色。', reduce: true },
    hai: { name: G.t('灰釉'), col: ['#a8a868', '#5a6a30'], desc: '用草木灰調成，燒成黃綠色，容易流成玻璃般的釉滴。' },
  };

  // 陶器的畫法：r 是 N 個高度的半徑（0..1），h 高度（0..1），cx 中心、by 底部、R0 最大半徑（px）、H0 最大高度（px）
  P.drawPot = function (ctx, r, h, cx, by, R0, H0, opt) {
    opt = opt || {};
    const n = r.length, pts = [];
    for (let i = 0; i < n; i++) pts.push([r[i] * R0, by - (i / (n - 1)) * h * H0]);
    const wob = opt.wobble || 0, t = opt.time || 0;
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, i) => { const x = cx + p[0] + Math.sin(t * 9 + i * 0.4) * wob * 6; i ? ctx.lineTo(x, p[1]) : ctx.moveTo(x, p[1]); });
    for (let i = n - 1; i >= 0; i--) { const p = pts[i]; ctx.lineTo(cx - p[0] + Math.sin(t * 9 + i * 0.4 + 2) * wob * 6, p[1]); }
    ctx.closePath();
    const c = opt.col || ['#9a7a60', '#5a4030'];
    const gr = ctx.createLinearGradient(cx - R0, 0, cx + R0, 0);
    gr.addColorStop(0, c[1]); gr.addColorStop(0.35, c[0]); gr.addColorStop(0.55, c[0]); gr.addColorStop(1, c[1]);
    ctx.fillStyle = gr; ctx.fill();
    ctx.clip();
    if (opt.wet) { // 拉坯時的轉動紋
      ctx.strokeStyle = 'rgba(40,25,15,0.25)'; ctx.lineWidth = 1;
      for (let y = by; y > by - h * H0; y -= 6) { ctx.beginPath(); ctx.moveTo(cx - R0, y + (t * 40) % 6); ctx.lineTo(cx + R0, y + (t * 40) % 6); ctx.stroke(); }
    }
    if (opt.gloss) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(cx - R0 * 0.45, by - h * H0, R0 * 0.18, h * H0); }
    if (opt.runs) { ctx.fillStyle = c[1]; for (let i = 0; i < 9; i++) { const x = cx - R0 * 0.8 + i * R0 * 0.2; ctx.beginPath(); ctx.ellipse(x, by - h * H0 * 0.25, 4, 10 + (i % 3) * 6, 0, 0, 7); ctx.fill(); } }
    if (opt.foot) { ctx.fillStyle = '#7a5a40'; ctx.fillRect(cx - R0, by - H0 * 0.05, R0 * 2, H0 * 0.05); } // 高台露胎
    if (opt.crack) { ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + R0 * 0.1, by - h * H0); ctx.lineTo(cx + R0 * 0.2, by - h * H0 * 0.6); ctx.lineTo(cx + R0 * 0.12, by - h * H0 * 0.35); ctx.stroke(); }
    if (opt.burst) { ctx.fillStyle = '#1a120c'; ctx.beginPath(); ctx.ellipse(cx - R0 * 0.3, by - h * H0 * 0.4, R0 * 0.12, R0 * 0.08, 0.3, 0, 7); ctx.fill(); }
    ctx.restore();
    // 口緣
    const top = pts[n - 1];
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, top[1], Math.max(2, top[0]), Math.max(2, top[0] * 0.18), 0, 0, 7); ctx.fill();
  };

  const item = () => G.curBlade();
  const shapeOf = () => P.SHAPES[item().shape] || P.SHAPES.chawan;
  const choiceCard = (kicker, title, items, onPick, note) => ui.card({
    kicker, title, wide: true, buttons: [],
    body: `<div class="choices">${items.map((it) => `<div class="choice" data-id="${it.id}">${it.svg || ''}<h4>${it.name}</h4><p>${it.desc}</p></div>`).join('')}</div>${note ? `<p class="dim">${note}</p>` : ''}`,
    mount: (body) => body.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => { G.audio.ui(); ui.closeCard(); onPick(el.dataset.id); })),
  });
  const sw = (c1, c2) => `<svg viewBox="0 0 80 60"><rect x="8" y="8" width="64" height="44" rx="6" fill="${c1}" stroke="${c2}" stroke-width="3"/></svg>`;
  const studioBg = (ctx, dark) => G.benchBg(ctx, dark == null ? 0.55 : dark);

  // =====================================================
  // 選土・練土
  // =====================================================
  G.STAGES.neri = {
    enter() {
      this.phase = 'clay'; this.bubbles = 14; this.presses = 0; this.t = 0; this.rot = 0; this.flash = 0;
      ui.title(G.stageTitle('neri'), '');
      ui.actions([]);
      G.intro('neri', () => this.chooseClay());
    },
    chooseClay() {
      ui.objective('選擇要用的土。');
      choiceCard('選土', `做「${item().name}」要用哪一種土？`, Object.entries(P.CLAYS).map(([id, c]) => ({ id, name: c.name, desc: c.desc, svg: sw(id === 'porc' ? '#eeeae0' : id === 'red' ? '#a8583a' : '#9a8068', '#5a4030') })), (id) => {
        const S = G.S, want = item().clay, ok = id === want;
        S.pot.clay = want; S.pot.clayScore = ok ? 1 : 0.4;
        const text = ok ? `${P.CLAYS[id].name}：${P.CLAYS[id].desc}` : `「${item().name}」要用${P.CLAYS[want].name}。${id === 'red' ? '紅土在高溫窯裡會軟化變形。' : id === 'porc' ? '瓷土要燒到更高溫才會緻密，一般的窯溫燒不熟。' : '陶土燒不出瓷器的白與透。'}師傅幫你換了土。`;
        ui.card({ kicker: '選土', title: ok ? '✓ 正確' : '✗ 不太對', body: `<p>${text}</p>`, buttons: [{ label: '開始練土', primary: true, onClick: () => this.startWedge() }] });
      });
    },
    startWedge() {
      this.phase = 'wedge'; this.t = 0;
      ui.objective('菊花揉土（菊練り）：圓圈縮到和外框重疊時，按空白鍵（或點擊）往前推壓。把氣泡揉出去。');
      ui.actions([
        { label: '推壓', keyLabel: 'Space', key: 'Space', primary: true, onClick: () => this.press() },
        { label: '練好了', id: 'done', onClick: () => this.finish() },
      ]);
    },
    ring() { return (this.t * 0.9) % 1; }, // 0..1，1 = 與外框重疊
    press() {
      if (this.phase !== 'wedge') return;
      const k = this.ring(), err = Math.min(Math.abs(k - 1), Math.abs(k)) ; // 越接近 0 或 1 越好
      this.presses++; this.rot += 0.5; this.flash = 1;
      G.audio.strike(0.9);
      if (err < 0.12) { G.pop('好！', 'small'); const n = Math.random() < 0.5 ? 2 : 1; this.bubbles = Math.max(0, this.bubbles - n); G.Career && G.Career.skillUp('throw', 0.5); }
      else if (err > 0.3 && Math.random() < 0.5) { this.bubbles++; ui.toast('節奏亂了，土折進了空氣。', 'warn', 1200); }
      if (this.bubbles === 0 && !this.cleanWarned) { this.cleanWarned = true; ui.toast('切開來看，斷面已經沒有氣泡了。', 'good', 2000); G.pop('氣泡清空！', 'gold'); G.audio.chime(); }
    },
    quickDo(q) { this.bubbles = Math.round((1 - q) * 5); this.finish(); },
    finish() {
      const S = G.S;
      S.pot.bubbles = this.bubbles;
      this.phase = 'done'; ui.actions([]);
      ui.learn('neri', true);
      ui.card({
        kicker: '練土', title: this.bubbles === 0 ? '土練好了' : `還有約 ${this.bubbles} 個氣泡`,
        body: `<p>${this.bubbles === 0 ? '土的硬度均勻，裡面沒有空氣。' : this.bubbles < 4 ? '還有少許氣泡。窯燒時若升溫太快，氣泡裡的空氣與水氣膨脹，可能讓坯體爆開。' : '氣泡很多，窯燒時很可能爆裂。'}</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt * 4);
      if (this.phase === 'wedge') ui.status([['氣泡', '●'.repeat(Math.min(this.bubbles, 20)) || '沒有了'], ['推壓次數', `${this.presses}`]]);
    },
    render(ctx, time) {
      studioBg(ctx, 0.5);
      const { W, H } = R.size(), cx = W * 0.45, cy = H * 0.5;
      // 揉土台與土塊（菊花紋）
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(W * 0.15, cy + H * 0.13, W * 0.6, H * 0.05);
      const sq = 1 - this.flash * 0.12;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1 / sq, sq);
      const gr = ctx.createRadialGradient(-30, -30, 10, 0, 0, H * 0.2); gr.addColorStop(0, '#b09070'); gr.addColorStop(1, '#6a5038');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, H * 0.22, H * 0.14, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,25,0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const a = this.rot + (i / 14) * Math.PI; ctx.beginPath(); ctx.ellipse(0, 0, H * 0.2 * Math.abs(Math.cos(a)) + 4, H * 0.12, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
      // 氣泡（剖面示意）
      const r = G.rng(3);
      for (let i = 0; i < this.bubbles; i++) { ctx.fillStyle = 'rgba(30,20,12,0.7)'; ctx.beginPath(); ctx.arc((r() - 0.5) * H * 0.3, (r() - 0.5) * H * 0.16, 3 + r() * 4, 0, 7); ctx.fill(); }
      ctx.restore();
      if (this.phase === 'wedge') { // 節奏圈
        const x = W * 0.82, y = H * 0.42, R0 = 60, k = this.ring();
        ctx.strokeStyle = 'rgba(143,199,154,0.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, R0, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#ffc070'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R0 * (1.9 - k * 0.9), 0, 7); ctx.stroke();
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '14px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center'; ctx.fillText('圓圈重疊時推壓', x, y + R0 * 2 + 30); ctx.textAlign = 'left';
      }
      R.vignette(ctx, 0.45);
    },
  };

  // =====================================================
  // 拉坯（轆轤）
  // =====================================================
  const NR = 22;
  G.STAGES.rokuro = {
    enter() {
      this.phase = 'center'; this.wobble = 1; this.t = 0; this.collapses = 0;
      this.h = 0.3; this.r = new Array(NR).fill(0.75); this.last = null;
      ui.title(G.stageTitle('rokuro'), '');
      ui.actions([]);
      G.intro('rokuro', () => ui.objective('定心：在土上按住左鍵，雙手穩住轉動的土，直到它不再晃動。'));
    },
    layout() { const { W, H } = R.size(); return { cx: W * 0.45, by: H * 0.74, R0: H * 0.22, H0: H * 0.5 }; },
    target(i) { const sh = shapeOf(); return sh.shape(i / (NR - 1)) * 0.9; },
    // 壁厚：土量固定，拉得越高、越寬，壁越薄
    thick() { const avg = this.r.reduce((a, b) => a + b, 0) / NR; return 0.09 / Math.max(0.05, this.h * avg); },
    pointerDown(x, y) { this.last = [x, y]; },
    pointerMove(x, y) {
      if (!G.input.down) { this.last = [x, y]; return; }
      const L = this.layout(), last = this.last || [x, y]; this.last = [x, y];
      if (this.phase !== 'shape') return;
      const dx = x - last[0], dy = y - last[1], sp = Math.hypot(dx, dy);
      const lim = G.S.hard ? 16 : 26;
      if (sp > lim) { this.wobble += (sp - lim) * 0.012 * (G.S.hard ? 1.8 : 1); } // 太急
      const i = Math.round(((L.by - y) / (this.h * L.H0)) * (NR - 1));
      if (dy < -1 && Math.abs(dx) < Math.abs(dy) * 1.5) { // 往上拉
        const th = this.thick();
        if (th < 0.11) { this.wobble += 0.04; if (!this.thinWarned) { this.thinWarned = true; ui.toast('壁已經很薄了，再拉會塌。', 'warn', 2000); } }
        this.h = Math.min(1.05, this.h + -dy / L.H0 * 0.35);
      }
      if (i >= 0 && i < NR) { // 左右塑形：讓那一段的半徑靠向滑鼠位置
        const rr = G.clamp(Math.abs(x - L.cx) / L.R0, 0.12, 1.1);
        for (let j = -3; j <= 3; j++) { const n = i + j; if (n < 0 || n >= NR) continue; const w = Math.exp(-(j * j) / 4) * 0.12; this.r[n] = G.lerp(this.r[n], rr, w); }
      }
      if (this.wobble > 1.1) this.collapse();
    },
    collapse() {
      this.collapses++; this.wobble = 0.4; this.h = Math.max(0.3, this.h * 0.55); this.r = this.r.map((v) => G.lerp(v, 0.75, 0.6));
      G.audio.crack(); ui.toast('坯體晃得太厲害，塌了！把土收回來重新拉。（動作慢一點、壁別太薄）', 'bad', 3500);
    },
    score() {
      let e = 0; for (let i = 0; i < NR; i++) e += Math.abs(this.r[i] - this.target(i));
      const sh = shapeOf();
      return G.clamp(1 - (e / NR) * 3 - Math.abs(this.h - sh.h) * 1.5 - this.collapses * 0.06, 0, 1);
    },
    quickDo(q) { const sh = shapeOf(); this.h = sh.h * G.rand(0.97, 1.03); for (let i = 0; i < NR; i++) this.r[i] = this.target(i) + (Math.random() - 0.5) * 0.1 * (1 - q); this.phase = 'shape'; this.finish(q); },
    finish(quick) {
      const S = G.S, sc = quick != null ? quick : this.score();
      S.pot.r = this.r.slice(); S.pot.h = this.h; S.pot.throwScore = sc; S.pot.collapses = this.collapses;
      S.pot.thin = this.thick() < 0.11;
      this.phase = 'done'; ui.actions([]);
      G.Career && G.Career.skillUp('throw', sc > 0.75 ? 12 : 5);
      ui.card({
        kicker: '拉坯', title: '坯體拉好了',
        body: `<p>器形吻合度：<b>${Math.round(sc * 100)}</b> / 100${this.collapses ? `（塌了 ${this.collapses} 次）` : ''}</p><p class="dim">用線把坯體從轆轤上切下來，放到板子上。</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) {
      this.t += dt;
      const sk = G.skill('throw');
      if (this.phase === 'center') {
        if (G.input.down) this.wobble = Math.max(0, this.wobble - dt * (0.35 + sk * 0.5));
        else this.wobble = Math.min(1, this.wobble + dt * 0.05);
        if (this.wobble <= 0.02) {
          this.phase = 'shape'; this.wobble = 0;
          ui.toast('土定心了，轉起來穩穩的。', 'good', 1800); G.pop('定心！', 'gold'); G.audio.chime();
          ui.objective('拉坯：在坯壁上往上拖＝拉高（壁會變薄）；左右拖＝把那一段往外推或往內收。對準虛線輪廓。動作別太急。');
          ui.actions([{ label: '拉坯完成', id: 'done', primary: true, onClick: () => this.finish() }]);
        }
      } else if (this.phase === 'shape') this.wobble = Math.max(0, this.wobble - dt * (0.25 + sk * 0.3));
      ui.status([
        ['晃動', '▮'.repeat(Math.round(Math.min(1, this.wobble) * 10)) || '穩定'],
        this.phase === 'shape' ? ['壁厚', this.thick() < 0.11 ? '很薄！' : this.thick() < 0.16 ? '適中' : '偏厚'] : null,
        this.phase === 'shape' ? ['器形吻合', `${Math.round(this.score() * 100)}`] : null,
      ]);
    },
    render(ctx, time) {
      studioBg(ctx, 0.5);
      const L = this.layout(), { W, H } = R.size();
      // 轆轤
      ctx.fillStyle = '#2a2420'; ctx.fillRect(L.cx - L.R0 * 1.6, L.by + 8, L.R0 * 3.2, H * 0.2);
      ctx.fillStyle = '#5a5048'; ctx.beginPath(); ctx.ellipse(L.cx, L.by + 6, L.R0 * 1.4, L.R0 * 0.22, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 6; i++) { const a = time * 6 + i; ctx.beginPath(); ctx.moveTo(L.cx, L.by + 6); ctx.lineTo(L.cx + Math.cos(a) * L.R0 * 1.4, L.by + 6 + Math.sin(a) * L.R0 * 0.22); ctx.stroke(); }
      P.drawPot(ctx, this.r, this.h, L.cx, L.by, L.R0, L.H0, { wet: true, time, wobble: this.wobble, col: ['#8a6a50', '#4a3424'] });
      // 目標輪廓
      if (this.phase !== 'center') {
        const sh = shapeOf();
        ctx.save(); ctx.setLineDash([7, 5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(245,240,225,0.85)';
        for (const s of [1, -1]) { ctx.beginPath(); for (let i = 0; i < NR; i++) { const x = L.cx + s * this.target(i) * L.R0, y = L.by - (i / (NR - 1)) * sh.h * L.H0; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.restore();
      }
      R.vignette(ctx, 0.45);
    },
  };

  // =====================================================
  // 乾燥・施釉
  // =====================================================
  G.STAGES.yuyaku = {
    enter() {
      this.phase = 'dry'; this.dip = 0; this.dipping = false;
      ui.title(G.stageTitle('yuyaku'), '');
      ui.actions([]);
      G.intro('yuyaku', () => this.chooseDry());
    },
    chooseDry() {
      choiceCard('乾燥', '剛拉好的坯體含很多水。要怎麼乾燥？', [
        { id: 'shade', name: G.t('陰干し'), desc: '放在通風的陰涼處，慢慢乾幾天。', svg: sw('#6a6458', '#3a342a') },
        { id: 'sun', name: '曬太陽', desc: '放在大太陽下，一天就乾。', svg: sw('#e8c060', '#a07820') },
        { id: 'fire', name: '放在火爐邊烤', desc: '最快，幾個小時就乾。', svg: sw('#c86030', '#6a2810') },
      ], (id) => {
        const S = G.S, ok = id === 'shade';
        S.pot.dryScore = ok ? 1 : 0.4; if (!ok) S.pot.dryCrack = Math.random() < 0.5;
        const text = ok ? '慢慢陰乾，坯體內外收縮一致，不會裂。乾到「皮革硬」時還會翻過來修底、削出高台（圈足）。' : `${id === 'sun' ? '向陽的一面乾得快、背陰的一面乾得慢，' : '外面先乾、裡面還濕，'}收縮不一致，坯體容易變形或開裂。${S.pot.dryCrack ? '……果然出現了一道細裂。' : '這次運氣好，沒有裂。'}`;
        ui.card({ kicker: '乾燥', title: ok ? '✓ 正確' : '✗ 不太對', body: `<p>${text}</p>`, buttons: [{ label: '選釉', primary: true, onClick: () => this.chooseGlaze() }] });
      });
    },
    chooseGlaze() {
      const want = item().glaze;
      choiceCard('施釉', want ? `「${item().name}」要上什麼釉？` : '要上什麼釉？', Object.entries(P.GLAZES).map(([id, g]) => ({ id, name: g.name, desc: g.desc, svg: sw(g.col[0], g.col[1]) })), (id) => {
        const S = G.S; S.pot.glaze = id;
        S.pot.glazeScore = !want || want === id ? 1 : 0.4;
        if (want && want !== id) ui.toast(`「${item().name}」應該用${P.GLAZES[want].name}。這次就照你選的燒。`, 'warn', 3500);
        this.startDip();
      }, item().glaze ? '' : '釉的選擇是喜好，不影響分數；但每種釉燒成的條件不同。');
    },
    startDip() {
      this.phase = 'dip'; this.dip = 0;
      ui.objective('浸釉：按住空白鍵把器物浸進釉桶，放開就拿起來。釉的厚度看浸的時間（目標：綠色區間）。');
      ui.actions([{ label: '浸釉', keyLabel: 'Space', hold: 'dip', sub: '按住' }]);
    },
    quickDo(q) { const S = G.S; S.pot.dryScore = 1; S.pot.glaze = S.pot.glaze || item().glaze || 'hai'; S.pot.glazeScore = 1; this.dip = 2.5 + (Math.random() - 0.5) * 1.6 * (1 - q); this.finish(); },
    finish() {
      const S = G.S, d = this.dip;
      S.pot.glazeThick = d;
      S.pot.dipScore = d < 1.5 ? 0.4 : d < 2 ? 0.75 : d <= 3 ? 1 : d <= 3.8 ? 0.7 : 0.35;
      this.phase = 'done'; ui.actions([]);
      ui.learn('yuyaku', true);
      ui.card({
        kicker: '施釉', title: `釉的厚度：${d < 2 ? '偏薄' : d <= 3 ? '剛好' : '偏厚'}`,
        body: `<p>${d < 2 ? '釉太薄，燒出來會乾澀、沒有光澤。' : d <= 3 ? '釉的厚度均勻。' : '釉太厚，燒的時候會往下流、在底部積成一圈，甚至黏在窯板上。'}</p><p class="dim">把高台（底部）的釉擦乾淨，免得燒的時候黏住。</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) {
      if (this.phase !== 'dip') return;
      const holding = G.holding('dip', 'Space');
      if (holding) { this.dipping = true; this.dip += dt; }
      else if (this.dipping) { this.dipping = false; this.finish(); }
      ui.status([['浸釉時間', `${this.dip.toFixed(1)} 秒`]]);
    },
    render(ctx, time) {
      studioBg(ctx, 0.5);
      const { W, H } = R.size(), S = G.S, cx = W * 0.45, pot = S.pot;
      const r = pot.r || new Array(NR).fill(0.7), h = pot.h || 0.5;
      // 釉桶
      const bx = cx, by = H * 0.82;
      const g = P.GLAZES[pot.glaze || 'tomei'];
      ctx.fillStyle = '#3a3028'; ctx.fillRect(bx - H * 0.3, by - H * 0.2, H * 0.6, H * 0.22);
      ctx.fillStyle = g.col[1]; ctx.fillRect(bx - H * 0.28, by - H * 0.18, H * 0.56, 10);
      const dipY = this.dipping ? H * 0.14 : 0;
      P.drawPot(ctx, r, h, cx, H * 0.5 + dipY, H * 0.16, H * 0.36, { col: this.dip > 0 ? [g.col[0], g.col[1]] : ['#c8b8a0', '#8a7a60'] });
      if (this.phase === 'dip') {
        const x = W * 0.72, y = H * 0.25, w = W * 0.2, k = Math.min(1, this.dip / 5);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, 14);
        ctx.fillStyle = 'rgba(143,199,154,0.6)'; ctx.fillRect(x + w * 0.4, y, w * 0.2, 14);
        ctx.fillStyle = '#ffc070'; ctx.fillRect(x + w * k - 2, y - 6, 4, 26);
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.fillText('薄　　　　　剛好　　　　　厚', x, y + 34);
      }
      R.vignette(ctx, 0.45);
    },
  };

  // =====================================================
  // 窯燒
  // =====================================================
  const SPEED = 40; // 遊戲中 1 秒 = 40 分鐘
  G.STAGES.kama = {
    enter() {
      const it = item();
      this.T = 30; this.time = 0; this.phase = 'fire'; this.reduce = false;
      this.peak = P.CLAYS[it.clay].peak; this.soak = 0; this.reduceTime = 0; this.fast = 0; this.over = 0; this.maxT = 30;
      this.hist = [];
      ui.title(G.stageTitle('kama'), '');
      G.intro('kama', () => ui.objective(`按住空白鍵添柴升溫。600°C 以前要慢（石英轉化）；到頂溫約 ${this.peak}°C 後保持一段時間${P.GLAZES[G.S.pot.glaze || 'tomei'].reduce ? '，並按 R 關小煙道做還原燒' : ''}；最後按「停火」讓窯慢慢冷卻。`));
      this.setActions();
    },
    setActions() {
      ui.actions([
        { label: '添柴', keyLabel: 'Space', hold: 'bellows', sub: '按住' },
        { label: `煙道：${this.reduce ? '關小（還原）' : '打開（氧化）'}`, keyLabel: 'R', key: 'KeyR', active: this.reduce, onClick: () => { this.reduce = !this.reduce; this.setActions(); if (this.reduce) ui.learn('kangen'); } },
        { label: '停火・冷卻', id: 'done', primary: this.soak >= 6, disabled: this.maxT < 600, onClick: () => this.stop() },
      ]);
    },
    update(dt) {
      if (this.phase !== 'fire') { this.updateCool(dt); return; }
      const fuel = G.holding('bellows', 'Space');
      G.audio.setBellows(fuel); G.audio.setFire(G.clamp((this.T - 300) / 1000, 0, 1));
      // 火勢：添柴時慢慢變旺，不添就慢慢變弱；窯溫跟著火勢走
      this.f = G.approach(this.f || 0, fuel ? 1 : 0, fuel ? 0.45 : 0.3, dt);
      const target = 120 + this.f * 1240;
      const before = this.T;
      this.T = G.approach(this.T, target, 0.06, dt);
      if (this.reduce) this.T -= dt * 4; // 還原時燃燒不完全，溫度較難升
      const rate = (this.T - before) / dt; // 每秒升溫
      this.time += dt; this.maxT = Math.max(this.maxT, this.T);
      if (this.T < 650 && rate > (G.S.hard ? 18 : 28)) { this.fast += dt; if (!this.fastWarned && this.fast > 0.6) { this.fastWarned = true; ui.toast('升溫太快了！600°C 以前坯體裡還有水氣，石英也在約 573°C 轉化膨脹——太急會裂。', 'warn', 4000); } }
      if (Math.abs(this.T - this.peak) <= 25) { this.soak += dt; if (this.reduce && this.T > 1000) this.reduceTime += dt; }
      if (this.T > this.peak + 40) { this.over += dt; if (!this.overWarned) { this.overWarned = true; ui.toast('溫度超過頂溫了，釉會流、坯體可能軟化變形。', 'bad', 3000); } }
      this.hist.push(this.T); if (this.hist.length > 600) this.hist.shift();
      if (this.soak >= 6 && !this.soakToast) { this.soakToast = true; ui.toast('頂溫保持夠久了，釉已經熔透。可以停火了。', 'good', 2500); G.pop('釉熔透了！', 'gold'); G.audio.chime(); this.setActions(); }
      if (Math.random() < dt * 2) this.setActions();
      ui.heat(this.T, '窯內');
      ui.status([
        ['火勢', '▮'.repeat(Math.round((this.f || 0) * 10)) || '—'],
        ['燒成時間', `${Math.floor((this.time * SPEED) / 60)} 小時 ${Math.floor((this.time * SPEED) % 60)} 分`],
        ['頂溫保持', `${Math.min(100, Math.round((this.soak / 6) * 100))}%`],
        P.GLAZES[G.S.pot.glaze || 'tomei'].reduce ? ['還原', `${Math.min(100, Math.round((this.reduceTime / 4) * 100))}%`] : null,
        this.fast > 0.6 ? Object.assign(['升溫過快', `${this.fast.toFixed(1)}`], { warn: true }) : null,
      ]);
    },
    quickDo(q) {
      this.fast = (1 - q) * 0.8; this.soak = 6; this.over = 0; this.maxT = this.peak;
      this.reduceTime = P.GLAZES[G.S.pot.glaze || 'tomei'].reduce ? 4 : 0;
      this.stop(); this.cool = 3;
    },
    stop() {
      if (this.phase !== 'fire') return;
      this.phase = 'cool'; this.cool = 0; ui.actions([]); G.audio.setBellows(false);
      ui.objective('停火了。封住窯口，讓窯慢慢冷卻……');
    },
    updateCool(dt) {
      if (this.phase !== 'cool') return;
      this.cool += dt; this.T = G.approach(this.T, 60, 0.9, dt);
      if (this.cool > 3) { this.phase = 'done'; this.result(); }
    },
    result() {
      const S = G.S, pot = S.pot, g = P.GLAZES[pot.glaze || 'tomei'];
      const under = this.soak < 3 || this.maxT < this.peak - 40;
      const burst = pot.bubbles > 0 && this.fast > 0.5 && Math.random() < 0.2 + pot.bubbles * 0.08;
      const crack = !burst && (pot.dryCrack || (this.fast > 1.2 && Math.random() < 0.5) || (pot.thin && Math.random() < 0.3));
      const reduced = !g.reduce || this.reduceTime >= 4;
      const runs = (pot.glazeThick > 3.5 || this.over > 1.5) && !under;
      const slump = item().clay !== 'red' && pot.clay === 'red' ? true : this.over > 4;
      let sc = 1;
      if (under) sc -= 0.4; if (!reduced) sc -= 0.3; if (runs) sc -= 0.15; if (this.over > 1.5) sc -= 0.15; if (this.fast > 0.6) sc -= 0.1;
      pot.fire = { under, burst, crack, reduced, runs, slump, score: G.clamp(sc, 0, 1) };
      G.Career && G.Career.skillUp('fire', !under && !crack && !burst ? 20 : 6);
      const lines = [];
      if (burst) lines.push('<p class="bad">打開窯，器物上破了一個洞——練土時留下的氣泡，在升溫太快時爆開了。</p>');
      if (crack) lines.push('<p class="bad">器物上有一道裂紋。乾燥不當、升溫太快或壁太薄都可能造成。</p>');
      if (under) lines.push('<p class="warn">釉沒有熔透，表面乾澀粗糙——頂溫不夠或保持時間太短（生燒）。</p>');
      if (!reduced) lines.push(`<p class="warn">青瓷釉沒有還原：燒成了黃綠色而不是青色。高溫時要關小煙道，讓窯裡缺氧，釉裡的鐵才會變成青色。</p>`);
      if (runs) lines.push('<p class="warn">釉流下來在底部積了一圈。</p>');
      if (slump) lines.push('<p class="warn">器形有點軟塌變形——溫度太高，或土耐不了這個溫度。</p>');
      if (!lines.length) { lines.push('<p class="good">開窯！釉面熔得剛好，顏色漂亮，沒有裂也沒有爆。</p>'); setTimeout(() => { G.celebrate(null, null, 50, true); G.audio.chime(true); }, 300); }
      ui.card({
        kicker: '開窯', title: burst ? '爆了……' : crack ? '有裂紋' : '出窯', wide: true,
        body: `<canvas id="kama-pot" width="500" height="240" style="width:100%;max-width:420px;display:block;margin:0 auto"></canvas>${lines.join('')}` + ui.knowHtml(['kama']),
        mount: (b) => setTimeout(() => P.drawFinal(b.querySelector('canvas')), 30),
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    render(ctx, time) {
      const { W, H } = R.size();
      ctx.fillStyle = '#0c0a09'; ctx.fillRect(0, 0, W, H);
      // 窯：磚砌的拱形
      const cx = W * 0.4, by = H * 0.82, kw = W * 0.42, kh = H * 0.55;
      ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.moveTo(cx - kw / 2, by); ctx.lineTo(cx - kw / 2, by - kh * 0.55); ctx.quadraticCurveTo(cx, by - kh * 1.25, cx + kw / 2, by - kh * 0.55); ctx.lineTo(cx + kw / 2, by); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
      for (let y = by; y > by - kh; y -= 18) { ctx.beginPath(); ctx.moveTo(cx - kw / 2, y); ctx.lineTo(cx + kw / 2, y); ctx.stroke(); }
      // 火口與觀火孔（色見穴）
      const hc = G.heatColor(this.T);
      const glow = hc[3] > 0 ? `rgba(${hc[0] | 0},${hc[1] | 0},${hc[2] | 0},${Math.min(1, hc[3] + 0.2)})` : '#0a0807';
      ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(cx, by - kh * 0.12, kw * 0.16, kh * 0.1, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - kw * 0.16, by - kh * 0.12, kw * 0.32, kh * 0.12);
      ctx.beginPath(); ctx.arc(cx, by - kh * 0.6, 14, 0, 7); ctx.fill();
      if (hc[3] > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(cx, by - kh * 0.2, 10, cx, by - kh * 0.2, kw * 0.6); gg.addColorStop(0, `rgba(${hc[0] | 0},${hc[1] | 0},${hc[2] | 0},${hc[3] * 0.35})`); gg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      if (G.holding('bellows', 'Space') && this.phase === 'fire') { // 火焰
        for (let i = 0; i < 6; i++) { ctx.fillStyle = `rgba(255,${140 + i * 15},60,${0.25 + Math.random() * 0.2})`; ctx.beginPath(); ctx.ellipse(cx + (Math.random() - 0.5) * kw * 0.25, by - kh * 0.08 - Math.random() * 30, 12, 26, 0, 0, 7); ctx.fill(); }
      }
      if (this.reduce && this.phase === 'fire') { ctx.fillStyle = 'rgba(30,30,30,0.5)'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(time * 2 + i) * 30, by - kh * 1.05 - ((time * 40 + i * 25) % 120), 14 + i, 0, 7); ctx.fill(); } }
      ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText('觀火孔（色見穴）', cx, by - kh * 0.6 - 24); ctx.textAlign = 'left';
      // 溫度曲線
      const gx = W * 0.66, gy = H * 0.42, gw = W * 0.3, gh = H * 0.36;
      ctx.fillStyle = 'rgba(14,11,9,0.85)'; ctx.fillRect(gx, gy, gw, gh);
      const yOf = (T) => gy + gh - (T / 1400) * gh;
      ctx.strokeStyle = 'rgba(255,200,120,0.25)'; ctx.setLineDash([4, 4]);
      [[573, '573°C 石英轉化'], [this.peak, `頂溫 ${this.peak}°C`]].forEach(([T, lab]) => { ctx.beginPath(); ctx.moveTo(gx, yOf(T)); ctx.lineTo(gx + gw, yOf(T)); ctx.stroke(); ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.fillText(lab, gx + 6, yOf(T) - 4); });
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffb060'; ctx.lineWidth = 2; ctx.beginPath();
      this.hist.forEach((T, i) => { const x = gx + (i / 600) * gw; i ? ctx.lineTo(x, yOf(T)) : ctx.moveTo(x, yOf(T)); });
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.fillText('窯溫曲線', gx + 6, gy + gh - 8);
      R.vignette(ctx, 0.4);
    },
  };

  // 成品圖（開窯與鑑定共用）
  P.drawFinal = function (cv) {
    if (!cv) return;
    const S = G.S, pot = S.pot, f = pot.fire || {}, x = cv.getContext('2d'), Wc = cv.width, Hc = cv.height;
    const gr = x.createLinearGradient(0, 0, 0, Hc); gr.addColorStop(0, '#1a1613'); gr.addColorStop(1, '#0d0b09');
    x.fillStyle = gr; x.fillRect(0, 0, Wc, Hc);
    let col = (P.GLAZES[pot.glaze || 'tomei'] || P.GLAZES.tomei).col;
    if (pot.glaze === 'seiji' && !f.reduced) col = ['#b8b070', '#7a7030']; // 沒還原的青瓷：黃綠
    if (f.under) col = [col[0], '#8a8070'];
    const r = (pot.r || new Array(NR).fill(0.7)).map((v, i) => (f.slump ? v * (1 + 0.15 * (i / NR)) : v));
    P.drawPot(x, r, (pot.h || 0.5) * (f.slump ? 0.85 : 1), Wc / 2, Hc * 0.9, Hc * 0.32, Hc * 0.75, { col, gloss: !f.under, runs: f.runs, foot: true, crack: f.crack, burst: f.burst });
  };
})(window.G);
