// 試刀：斬切、耐用度、銳利度三項測試（參考鍛刀比賽節目的評測方式）
(function (G) {
  const ui = G.ui, R = G.R, B = G.Blade;

  // 依鍛造紀錄推算刀的性質：硬度、韌性、銳利度、刀形
  G.bladeStats = function (S) {
    const flow = S.flow || [], q = S.quench || { soft: 0, hot: 0, crack: false };
    const carbon = flow.includes('fold') ? S.kawaCarbon : flow.includes('jiagang') ? 0.8 : 0.75;
    let hard = G.clamp((carbon - 0.3) / 0.45, 0, 1.3) * (1 - q.soft * 0.08);
    let tough = { kobuse: 0.8, honsanmai: 0.9, maru: 0.5 }[S.construction] || (flow.includes('jiagang') ? 0.85 * (S.jiaScore == null ? 1 : S.jiaScore) : 0.6);
    if (S.hamonInfo && S.hamonInfo.max <= 0.62) tough += 0.15; // 刃紋：刀背沒燒硬，有韌性
    if (flow.includes('huihuo')) {
      const t = S.temper || { te: 150, ts: 150 };
      if (t.te < 210) { hard += 0.15; tough -= 0.35; } else hard -= Math.max(0, t.te - 240) / 120;
      if (t.ts >= 270 && t.ts <= 330) tough += 0.15;
    } // 小刀、菜刀這類簡單的刀，淬火後由師傅在爐邊用餘溫簡單回火
    const fl = S.flaws || {};
    tough -= (fl.crack || 0) * 2 + (fl.weld || 0) * 1.5 + (fl.burn || 0);
    if (fl.burn) hard -= fl.burn * 0.8;
    const geo = S.profileScore == null ? 0.7 : S.profileScore;
    const sharp = G.clamp((1 - (S.polishMistakes || 0) * 0.1) * Math.min(1, hard) * (0.7 + 0.3 * geo), 0, 1);
    return { hard: G.clamp(hard, 0, 1.3), tough: G.clamp(tough, 0, 1.2), sharp, geo, crack: !!q.crack };
  };

  // 各刀種的試刀項目
  const TARGETS = {
    katana: { cut: { name: '捲草蓆（巻藁）', col: ['#c9b27a', '#8a7448'], w: 0.07, stripes: true }, dura: '舊鐵盔的鐵片', paper: true },
    tanto: { cut: { name: '青竹', col: ['#7fa05a', '#3f5a24'], w: 0.05, nodes: true }, dura: '鹿角', paper: true },
    baat: { cut: { name: '木樁', col: ['#9a7048', '#5a3a1c'], w: 0.075 }, dura: '鐵管', paper: true },
    kogatana: { cut: { name: '麻繩', col: ['#c8b080', '#7a6440'], w: 0.025, rope: true }, dura: '硬木的樹節', paper: true },
    hocho: { cut: { name: '南瓜', col: ['#d88a3a', '#7a4010'], w: 0.12, round: true }, dura: '雞骨', paper: true },
  };

  G.STAGES.shito = {
    enter() {
      const S = G.S;
      this.T = TARGETS[S.blade] || TARGETS.katana;
      this.stats = G.bladeStats(S);
      this.round = 0; this.phase = 'aim'; this.t = 0; this.results = [];
      ui.title(G.stageTitle('shito'), '');
      ui.actions([]);
      G.intro('shito', () => this.startRound());
    },
    startRound() {
      this.phase = this.round === 0 ? 'aim' : 'auto'; this.t = 0; this.cutOk = null;
      const names = [`斬切：${this.T.cut.name}`, `耐用度：劈${this.T.dura}`, '銳利度：切懸空的紙'];
      ui.objective(this.round === 0 ? `第一項　${names[0]}。看刃筋表，指針進到綠色時按空白鍵（或點擊）揮刀。` : `第 ${this.round + 1} 項　${names[this.round]}`);
      ui.actions(this.round === 0 ? [{ label: '揮刀', keyLabel: 'Space', key: 'Space', primary: true, onClick: () => this.swing() }] : []);
    },
    needle() { return Math.sin(this.t * 2.4) * 0.9 + Math.sin(this.t * 5.1) * 0.15; },
    pointerDown() { if (this.phase === 'aim') this.swing(); },
    swing() {
      if (this.phase !== 'aim') return;
      const off = Math.abs(this.needle());
      this.align = G.clamp(1 - Math.max(0, off - 0.12) / 0.6, 0, 1);
      this.phase = 'swing'; this.t = 0; ui.actions([]);
      G.audio.scrape(80, 0.3);
    },
    // 依揮刀與刀的性質決定結果
    resolve() {
      const s = this.stats, S = G.S;
      if (this.round === 0) {
        const v = this.align * 0.5 + s.sharp * 0.3 + s.geo * 0.2 - (s.crack ? 0.4 : 0);
        this.cutOk = v > 0.62 ? 'clean' : v > 0.42 ? 'part' : 'fail';
        const msg = { clean: `一刀兩斷！斷面平整，${this.T.cut.name}的上半截滑了下來。`, part: '砍斷了，但斷面不整齊，有些纖維被扯斷——刃筋有點歪，或刀不夠利。', fail: '刀卡在中間，沒有斬斷。刃筋沒有對準，刀刃斜著撞上去。' }[this.cutOk];
        this.results.push({ name: '斬切', score: { clean: 1, part: 0.6, fail: 0.2 }[this.cutOk] * (0.85 + 0.15 * this.align), text: msg });
        ui.toast(msg, this.cutOk === 'clean' ? 'good' : this.cutOk === 'part' ? 'warn' : 'bad', 4000);
      } else if (this.round === 1) {
        let r;
        if (s.crack || (s.hard > 1.02 && s.tough < 0.6) || s.tough < 0.35) r = 'chip';
        else if (s.hard < 0.55) r = 'roll';
        else r = 'ok';
        this.edge = r;
        const msg = { chip: '「鏘」——刃口崩了一個缺口。刀太硬太脆（碳太高、沒有回火，或有裂紋）。', roll: '刃口沒有崩，但被壓得捲起來了。刀太軟（碳不夠、淬火沒燒硬，或回火過頭）。', ok: '劈完之後仔細看刃口：沒有缺口，也沒有捲刃。硬度與韌性剛好。' }[r];
        this.results.push({ name: '耐用度', score: { chip: 0.25, roll: 0.45, ok: 1 }[r], text: msg });
        ui.toast(msg, r === 'ok' ? 'good' : 'bad', 4500);
      } else {
        const v = s.sharp * (this.edge === 'ok' ? 1 : 0.55);
        const r = v > 0.7 ? 'clean' : v > 0.45 ? 'part' : 'fail';
        this.paperOk = r;
        const msg = { clean: '紙被俐落地切成兩半，幾乎沒有晃動——還是很利。', part: '紙切開了，但邊緣有點毛。', fail: '紙被推開、撕破了，刀刃已經不利了。' }[r];
        this.results.push({ name: '銳利度', score: { clean: 1, part: 0.6, fail: 0.2 }[r], text: msg });
        ui.toast(msg, r === 'clean' ? 'good' : r === 'part' ? 'warn' : 'bad', 4000);
      }
      G.audio[this.round === 1 && this.edge === 'chip' ? 'crack' : 'strike'](0.2);
    },
    finish() {
      const S = G.S, total = this.results.reduce((a, r) => a + r.score, 0) / this.results.length;
      S.test = { score: total, results: this.results, cut: this.cutOk, edge: this.edge };
      G.Career && G.Career.skillUp('hammer', 2);
      ui.card({
        kicker: '試刀', title: total > 0.85 ? '評審：「這把刀，經得起實戰。」' : total > 0.6 ? '評審：「還可以，但有改進的地方。」' : '評審：「這把刀撐不住實戰。」',
        body: this.results.map((r) => `<p><b>${r.name}</b>　${Math.round(r.score * 100)} 分　${r.text}</p>`).join('') + ui.knowHtml(['shito']),
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }], wide: true,
      });
    },
    quickDo(q) {
      this.align = q;
      for (this.round = 0; this.round < 3; this.round++) this.resolve();
      this.finish();
    },
    update(dt) {
      this.t += dt;
      if (this.phase === 'swing' && this.t > 0.35) { this.resolve(); this.phase = 'show'; this.t = 0; }
      else if (this.phase === 'auto' && this.t > 1.2) { this.phase = 'swing'; this.t = 0; this.align = 1; }
      else if (this.phase === 'show' && this.t > 2.4) {
        this.round++;
        if (this.round >= 3) { this.phase = 'done'; this.finish(); } else this.startRound();
      }
      ui.status([['項目', `${Math.min(this.round + 1, 3)} / 3`], ...this.results.map((r) => [r.name, `${Math.round(r.score * 100)}`])]);
    },
    render(ctx, time) {
      const { W, H } = R.size();
      G.benchBg(ctx, 0.7);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      const cx = W * 0.42, base = H * 0.78;
      // 目標物
      if (this.round === 0) this.drawTarget(ctx, cx, base, this.T.cut, this.phase === 'show' ? this.cutOk : null);
      else if (this.round === 1) this.drawBlock(ctx, cx, base);
      else this.drawPaper(ctx, cx, base, time);
      // 刀：從右下揮向左下
      const k = this.phase === 'swing' ? G.smooth(0, 0.35, this.t) : this.phase === 'show' || this.phase === 'done' ? 1 : 0;
      // 由上往左下斜斬（袈裟斬り）：刀尖從朝上掃到朝左下
      const ang = G.lerp(-1.75, -2.85, k) + (this.phase === 'aim' ? this.needle() * 0.08 : 0);
      this.drawBlade(ctx, W * 0.8, H * 0.95, ang, W * 0.55);
      if (this.phase === 'aim') this.drawGauge(ctx, W, H);
      R.vignette(ctx, 0.5);
    },
    drawBlade(ctx, px, py, ang, len) {
      const S = G.S;
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
      const g = B.geom(-len * B.NAKAGO, -len * 0.02, len, len * 0.035, (S.sori || 0) * len / 70);
      B.draw(ctx, g, { polish: { scale: 0, rough: 0.05, lustre: 0.8, hamonVis: 0.8, hadaVis: 0.5 }, hamon: S.hamon, hada: S.hada, folds: S.folds });
      if (S.blade === 'baat') G.Kosh.drawBaat(ctx, g, S.guardMat || 'brass');
      else if (S.k && S.k.tsukaScore != null) G.Kosh.draw(ctx, g, { habaki: true, seppa1: true, tsuba: true, seppa2: true, tsuka: true }, S.k);
      ctx.restore();
    },
    drawTarget(ctx, cx, base, t, cut) {
      const { W, H } = R.size(), w = W * t.w, h = t.round ? H * 0.16 : t.rope ? H * 0.5 : H * 0.42;
      const top = base - h;
      ctx.fillStyle = '#2a2018'; ctx.fillRect(cx - w * 0.9, base, w * 1.8, H * 0.03); // 台座
      const body = (y0, y1, dx, dy, rot) => {
        const my = (y0 + y1) / 2;
        ctx.save(); ctx.translate(cx + dx, my + dy); ctx.rotate(rot || 0); ctx.translate(-cx, -my);
        const gr = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); gr.addColorStop(0, t.col[1]); gr.addColorStop(0.4, t.col[0]); gr.addColorStop(1, t.col[1]);
        ctx.fillStyle = gr;
        if (t.round) { ctx.beginPath(); ctx.ellipse(cx, (y0 + y1) / 2, w / 2, (y1 - y0) / 2, 0, 0, 7); ctx.fill(); }
        else ctx.fillRect(cx - w / 2, y0, w, y1 - y0);
        if (t.stripes || t.rope) { ctx.strokeStyle = 'rgba(60,40,10,0.35)'; for (let y = y0; y < y1; y += 7) { ctx.beginPath(); ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx + w / 2, y + 3); ctx.stroke(); } }
        if (t.nodes) { ctx.fillStyle = 'rgba(30,50,10,0.6)'; for (let y = y0 + 30; y < y1; y += 70) ctx.fillRect(cx - w / 2, y, w, 4); }
        ctx.restore();
      };
      const mid = top + h * 0.45;
      if (cut === 'clean' || cut === 'part') {
        body(mid, base, 0, 0);
        const s = cut === 'clean' ? 1 : 0.4;
        body(top, mid, -W * 0.03 * s, H * 0.025 * s, -0.3 * s);
      } else body(top, base, 0, 0);
      if (this.phase === 'aim' || this.phase === 'swing') { // 斬切線
        ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.beginPath(); ctx.moveTo(cx + w * 1.4, mid - w * 0.5); ctx.lineTo(cx - w * 1.4, mid + w * 0.5); ctx.stroke(); ctx.restore();
      }
    },
    drawBlock(ctx, cx, base) {
      const { H } = R.size();
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(cx - 90, base - 40, 180, 40 + H * 0.03); // 木墩
      ctx.fillStyle = '#7a7470'; ctx.fillRect(cx - 50, base - 52, 100, 12);
      ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '15px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText(this.T.dura, cx, base - 66); ctx.textAlign = 'left';
      if (this.phase === 'show' && this.edge) { // 刃口特寫
        const x = cx + 160, y = base - 220;
        ctx.fillStyle = 'rgba(10,8,6,0.85)'; ctx.fillRect(x, y, 220, 120);
        ctx.fillStyle = '#b8bec4'; ctx.beginPath(); ctx.moveTo(x + 10, y + 30); ctx.lineTo(x + 210, y + 30); ctx.lineTo(x + 210, y + 80);
        if (this.edge === 'chip') { ctx.lineTo(x + 130, y + 80); ctx.lineTo(x + 115, y + 62); ctx.lineTo(x + 100, y + 80); }
        ctx.lineTo(x + 10, y + 80); ctx.closePath(); ctx.fill();
        if (this.edge === 'roll') { ctx.strokeStyle = '#d8dee4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 90, y + 80); ctx.quadraticCurveTo(x + 115, y + 92, x + 140, y + 80); ctx.stroke(); }
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.fillText('刃口特寫', x + 10, y + 110);
      }
    },
    drawPaper(ctx, cx, base, time) {
      const { H } = R.size(), top = base - H * 0.5;
      ctx.strokeStyle = '#6a5a40'; ctx.beginPath(); ctx.moveTo(cx, top - 20); ctx.lineTo(cx, top); ctx.stroke();
      const sw = Math.sin(time * 1.3) * 4, done = this.phase === 'show' && this.paperOk;
      ctx.fillStyle = '#ece6d6';
      if (done === 'clean' || done === 'part') {
        ctx.fillRect(cx - 50 + sw, top, 100, H * 0.13);
        ctx.save(); ctx.translate(cx + 10, top + H * 0.2); ctx.rotate(done === 'clean' ? 0.5 : 0.2); ctx.fillRect(-60, 0, 100, H * 0.12); ctx.restore();
      } else ctx.fillRect(cx - 50 + sw, top, 100, H * 0.28);
    },
    drawGauge(ctx, W, H) {
      const x = W * 0.3, y = H * 0.12, w = W * 0.4, v = this.needle();
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 14);
      ctx.fillStyle = 'rgba(143,199,154,0.6)'; ctx.fillRect(x + w * (0.5 - 0.06), y, w * 0.12, 14);
      ctx.fillStyle = '#ffc070'; ctx.fillRect(x + w * (0.5 + v * 0.5) - 2, y - 6, 4, 26);
      ctx.fillStyle = 'rgba(230,220,200,0.8)'; ctx.font = '14px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText('刃筋：刀刃的方向要和揮刀的方向一致', x + w / 2, y + 40); ctx.textAlign = 'left';
    },
  };
})(window.G);
