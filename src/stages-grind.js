// 研削塑形：不用敲，直接把鋼板磨出刀形（銼刀或電動砂輪）
(function (G) {
  const ui = G.ui, R = G.R, B = G.Blade;
  const NSEG = 48;

  function target(u) { // 目標寬度（0..1，相對於鋼板寬）
    const T = B.TIP;
    const tk = u > T ? Math.sqrt(Math.max(0, 1 - ((u - T) / (1 - T)) ** 2)) : 1;
    return B.widthAt(u) * 0.85 * tk;
  }

  G.STAGES.kezuri = {
    enter() {
      this.w = []; this.heat = []; this.burnt = [];
      for (let i = 0; i < NSEG; i++) { const u = (i + 0.5) / NSEG; this.w.push(Math.min(1, target(u) + 0.16 + Math.random() * 0.04)); this.heat.push(0); this.burnt.push(false); }
      this.grinder = false; this.over = 0; this.strokes = 0;
      ui.title(G.stageTitle('kezuri'), '');
      G.intro('kezuri', () => ui.objective('沿著刀身邊緣按住左鍵來回拖曳，把虛線外多出來的鋼磨掉。別磨進虛線裡面。'));
      this.setActions();
    },
    setActions() {
      const has = G.Staff && G.Staff.machine('grinder');
      ui.actions([
        ...(has ? [{ label: `電動砂輪：${this.grinder ? '開' : '關'}`, keyLabel: 'M', key: 'KeyM', active: this.grinder, sub: this.grinder ? '快，但會發熱' : '目前用銼刀', onClick: () => { this.grinder = !this.grinder; this.setActions(); } }] : []),
        { label: '研削完成', id: 'done', primary: this.excess() < 0.04, disabled: this.excess() > 0.09, onClick: () => this.finish() },
      ]);
    },
    layout() {
      const { W, H } = R.size();
      return { x0: W * 0.1, y0: H * 0.3, len: W * 0.8, hh: H * 0.3 };
    },
    excess() { let e = 0; for (let i = 0; i < NSEG; i++) e += Math.max(0, this.w[i] - target((i + 0.5) / NSEG)); return e / NSEG; },
    pointerDown(x, y) { this.last = [x, y]; },
    pointerMove(x, y) {
      if (!G.input.down || !this.last) { this.last = [x, y]; return; }
      const L = this.layout(), amt = Math.hypot(x - this.last[0], y - this.last[1]);
      this.last = [x, y];
      const i = Math.floor(((x - L.x0) / L.len) * NSEG);
      if (i < 0 || i >= NSEG || amt < 1) return;
      const edgeY = L.y0 + this.w[i] * L.hh;
      if (Math.abs(y - edgeY) > L.hh * 0.12) return; // 要貼著邊緣磨
      const rate = (this.grinder ? 4 : 1) * (1 + G.skill('polish') * 0.5) * 0.0011;
      for (let j = -1; j <= 1; j++) {
        const n = i + j; if (n < 0 || n >= NSEG) continue;
        const t = target((n + 0.5) / NSEG);
        this.w[n] = Math.max(0.05, this.w[n] - rate * amt * (j ? 0.45 : 1));
        if (this.w[n] < t - 0.025 && !this.overWarned) { this.overWarned = true; ui.toast('磨進虛線裡了——那裡的刀身會比設計的窄。', 'warn', 2200); }
        if (this.grinder) {
          this.heat[n] += amt * 0.0035;
          if (this.heat[n] > 1 && !this.burnt[n]) { this.burnt[n] = true; G.S.flaws.burn += 0.04; ui.toast('鋼磨到變藍了！過熱讓那一段退火變軟。砂輪要磨一下、停一下，或沾水冷卻。', 'bad', 3500); }
        }
      }
      this.strokes++;
      if (this.grinder) G.S.machine = true;
      if (Math.random() < (this.grinder ? 0.7 : 0.25)) { R.spark(x, edgeY, this.grinder ? 4 : 1, this.grinder ? 1150 : 900, 'up'); G.audio.scrape(this.grinder ? 60 : 25, this.grinder ? 0.9 : 0.6); }
      if (this.strokes % 10 === 0) this.setActions();
    },
    score() {
      let err = 0, over = 0;
      for (let i = 0; i < NSEG; i++) { const t = target((i + 0.5) / NSEG), d = this.w[i] - t; err += Math.abs(d); if (d < -0.025) over++; }
      return G.clamp(1 - (err / NSEG) * 6 - over * 0.02, 0, 1);
    },
    quickDo(q) {
      for (let i = 0; i < NSEG; i++) this.w[i] = target((i + 0.5) / NSEG) + (Math.random() - 0.5) * 0.06 * (1 - q);
      this.finish(q);
    },
    finish(quick) {
      const sc = quick != null ? quick : this.score();
      G.S.kezuriScore = sc; G.S.profileScore = sc;
      G.Career && G.Career.skillUp('polish', 6);
      ui.learn('kezuri', true);
      ui.card({
        kicker: '研削塑形', title: '刀形磨出來了',
        body: `<p>輪廓吻合度：<b>${Math.round(sc * 100)}</b> / 100</p><p>${sc > 0.8 ? '刀形和設計幾乎一樣。' : sc > 0.55 ? '大致成形，有些地方寬窄不太平均。' : '和設計差了不少。'}</p>${this.burnt.some(Boolean) ? '<p class="warn">有些地方磨到過熱變藍，那裡淬火前已經退火了。</p>' : ''}`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update(dt) {
      for (let i = 0; i < NSEG; i++) this.heat[i] = Math.max(0, this.heat[i] - dt * 0.35);
      ui.status([
        ['工具', this.grinder ? '電動砂輪' : '銼刀'],
        ['多餘的鋼', `${Math.round(this.excess() * 1000) / 10}`],
        ['輪廓吻合', `${Math.round(this.score() * 100)}`],
      ]);
    },
    render(ctx) {
      G.benchBg(ctx, 0.5);
      const L = this.layout(), sl = L.len / NSEG;
      // 鋼板
      ctx.beginPath(); ctx.moveTo(L.x0, L.y0);
      ctx.lineTo(L.x0 + L.len, L.y0);
      for (let i = NSEG - 1; i >= 0; i--) { const y = L.y0 + this.w[i] * L.hh; ctx.lineTo(L.x0 + (i + 1) * sl, y); ctx.lineTo(L.x0 + i * sl, y); }
      ctx.closePath();
      const gr = ctx.createLinearGradient(0, L.y0, 0, L.y0 + L.hh);
      gr.addColorStop(0, '#9aa0a6'); gr.addColorStop(0.5, '#6a7076'); gr.addColorStop(1, '#a4aab0');
      ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      // 過熱與燒藍
      for (let i = 0; i < NSEG; i++) {
        const x = L.x0 + i * sl, y = L.y0 + this.w[i] * L.hh;
        if (this.burnt[i]) { ctx.fillStyle = 'rgba(60,90,170,0.55)'; ctx.fillRect(x, y - L.hh * 0.25, sl + 0.5, L.hh * 0.25); }
        else if (this.heat[i] > 0.15) { ctx.fillStyle = G.heatCss(500 + this.heat[i] * 300, Math.min(0.8, this.heat[i])); ctx.fillRect(x, y - L.hh * 0.12, sl + 0.5, L.hh * 0.12); }
      }
      // 目標輪廓（畫在鋼板上面）
      ctx.save(); ctx.setLineDash([7, 5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(30,20,10,0.85)'; ctx.beginPath();
      for (let k = 0; k <= 120; k++) { const u = k / 120, x = L.x0 + u * L.len, y = L.y0 + target(u) * L.hh; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
      // 工具
      if (G.input.down) {
        const x = G.input.mx, y = G.input.my;
        ctx.fillStyle = this.grinder ? 'rgba(60,60,64,0.9)' : 'rgba(120,110,100,0.9)';
        if (this.grinder) { ctx.beginPath(); ctx.arc(x, y + 30, 30, 0, 7); ctx.fill(); }
        else { ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2); ctx.fillRect(-60, -6, 120, 12); ctx.restore(); }
      }
      R.vignette(ctx, 0.45);
    },
  };
})(window.G);
