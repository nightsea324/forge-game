// 試刀：斬切、砍豬肉、假人、耐用度、銳利度（參考鍛刀比賽節目的評測方式）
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
    katana: { cut: { name: '捲草蓆（巻藁）', col: ['#c9b27a', '#8a7448'], w: 0.07, stripes: true }, dura: '舊鐵盔的鐵片', rounds: ['cut', 'pork', 'dummy', 'dura', 'paper'], war: true },
    tanto: { cut: { name: '青竹', col: ['#7fa05a', '#3f5a24'], w: 0.05, nodes: true }, dura: '鹿角', rounds: ['cut', 'dummy', 'dura', 'paper'], war: true },
    baat: { cut: { name: '木樁', col: ['#9a7048', '#5a3a1c'], w: 0.075 }, dura: '鐵管', rounds: ['cut', 'pork', 'dummy', 'dura', 'paper'], war: true },
    kogatana: { cut: { name: '麻繩', col: ['#c8b080', '#7a6440'], w: 0.025, rope: true }, dura: '硬木的樹節', rounds: ['cut', 'pork', 'dura', 'paper'] },
    hocho: { cut: { name: '南瓜', col: ['#d88a3a', '#7a4010'], w: 0.12, round: true }, dura: '雞骨', rounds: ['cut', 'pork', 'dura', 'paper'] },
  };
  const ROUND_NAME = { cut: '斬切', pork: '砍豬肉', dummy: '假人', dura: '耐用度', paper: '銳利度' };
  const pick = (a) => a[(Math.random() * a.length) | 0];

  // 評審語音（瀏覽器內建的語音合成）
  G.say = function (text) {
    try {
      if (!G.audio.enabled || !window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW'; u.rate = 0.85; u.pitch = 0.7;
      const v = speechSynthesis.getVoices().find((x) => /zh[-_](TW|HK|CN)/i.test(x.lang));
      if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* 不支援語音就算了 */ }
  };

  G.STAGES.shito = {
    enter() {
      const S = G.S;
      this.T = TARGETS[S.blade] || TARGETS.katana;
      this.rounds = this.T.rounds;
      this.stats = G.bladeStats(S);
      this.round = 0; this.phase = 'idle'; this.t = 0; this.results = [];
      ui.title(G.stageTitle('shito'), '');
      ui.actions([]);
      G.intro('shito', () => this.startRound());
    },
    kind() { return this.rounds[this.round]; },
    startRound() {
      const k = this.kind(); this.t = 0; this.outcome = null; this.charge = 0; this.charging = false;
      const name = { cut: `斬切：${this.T.cut.name}`, pork: this.T.war ? '砍豬肉：吊著的半片豬' : '切肉：帶骨的豬肉', dummy: '假人：刺擊與劈砍', dura: `耐用度：劈${this.T.dura}`, paper: '銳利度：切懸空的紙' }[k];
      const how = { cut: '看刃筋表，指針進到綠色時按空白鍵（或點擊）揮刀。', pork: '按住空白鍵（或滑鼠）蓄力，力道條在綠色區間時放開。', dummy: '準星在假人身上移動，對準紅色的要害時按空白鍵（或點擊）出手。', dura: '', paper: '' }[k];
      ui.objective(`第 ${this.round + 1} 項（共 ${this.rounds.length} 項）　${name}　${how}`);
      if (k === 'dura' || k === 'paper') { this.phase = 'auto'; ui.actions([]); return; }
      this.phase = 'aim';
      ui.actions([{ label: k === 'pork' ? '蓄力（按住）' : k === 'dummy' ? '出手' : '揮刀', keyLabel: 'Space', ...(k === 'pork' ? { hold: 'charge' } : { key: 'Space', onClick: () => this.swing() }), primary: true }]);
    },
    needle() { return Math.sin(this.t * 2.4) * 0.9 + Math.sin(this.t * 5.1) * 0.15; },
    cross() { return [Math.sin(this.t * 1.9) * 0.8, Math.sin(this.t * 2.7 + 1) * 0.8]; }, // 假人準星（-1..1）
    pointerDown() { if (this.phase === 'aim' && this.kind() !== 'pork') this.swing(); },
    swing() {
      if (this.phase !== 'aim') return;
      const k = this.kind();
      if (k === 'cut') { const off = Math.abs(this.needle()); this.acc = G.clamp(1 - Math.max(0, off - 0.12) / 0.6, 0, 1); }
      else if (k === 'dummy') { const [x, y] = this.cross(), d = Math.hypot(x - 0.0, y + 0.25); this.acc = G.clamp(1 - Math.max(0, d - 0.12) / 0.5, 0, 1); }
      else if (k === 'pork') { const c = this.charge; this.acc = c >= 0.7 && c <= 0.88 ? 1 : c > 0.88 ? G.clamp(1 - (c - 0.88) * 3, 0.3, 1) : G.clamp(c / 0.7, 0, 1); }
      this.phase = 'swing'; this.t = 0; ui.actions([]);
      G.audio.scrape(80, 0.3);
    },
    // 依揮刀與刀的性質決定結果
    resolve() {
      const s = this.stats, k = this.kind(), a = this.acc == null ? 1 : this.acc;
      let score, text, mood, judge;
      if (k === 'cut') {
        const v = a * 0.5 + s.sharp * 0.3 + s.geo * 0.2 - (s.crack ? 0.4 : 0);
        this.outcome = v > 0.62 ? 'clean' : v > 0.42 ? 'part' : 'fail';
        score = { clean: 1, part: 0.6, fail: 0.2 }[this.outcome] * (0.85 + 0.15 * a);
        text = { clean: `一刀兩斷！斷面平整，${this.T.cut.name}的上半截滑了下來。`, part: '砍斷了，但斷面不整齊——刃筋有點歪，或刀不夠利。', fail: '刀卡在中間，沒有斬斷。刃筋沒有對準。' }[this.outcome];
        judge = { clean: ['「斷面像鏡子一樣。」', '「乾淨俐落。」'], part: ['「砍是砍斷了，但扯得很難看。」'], fail: ['「刀卡住了，這在實戰裡會要你的命。」'] }[this.outcome];
      } else if (k === 'pork') {
        const v = a * 0.45 + s.sharp * 0.3 + Math.min(1, s.tough) * 0.25 - (s.crack ? 0.4 : 0);
        this.outcome = v > 0.66 ? 'clean' : v > 0.45 ? 'part' : 'fail';
        score = { clean: 1, part: 0.6, fail: 0.25 }[this.outcome];
        text = { clean: this.T.war ? '一刀劈開肉和骨頭，深深地砍進去！' : '連骨頭一起切開了，切口平整。', part: '砍進了肉，但卡在骨頭上。', fail: '刀在肉上彈開了——力道不對，或刀不夠利。' }[this.outcome];
        judge = { clean: ['「連骨頭都斷了。」', '「這一刀造成的傷口，會非常致命。」'], part: ['「卡在骨頭上……還差一點。」'], fail: ['「這種傷，對方還能繼續打。」'] }[this.outcome];
      } else if (k === 'dummy') {
        const tipOk = s.geo > 0.5 && s.tough > 0.45;
        const v = a * 0.55 + s.sharp * 0.2 + s.geo * 0.25;
        this.outcome = !tipOk && Math.random() < 0.5 ? 'tip' : v > 0.68 ? 'deep' : v > 0.45 ? 'shallow' : 'miss';
        score = { deep: 1, shallow: 0.55, miss: 0.2, tip: 0.15 }[this.outcome];
        text = { deep: '刺穿了要害，劈砍也深深地切開了假人。', shallow: '刺中了，但不夠深、偏離了要害。', miss: '偏得太遠，只在假人身上留下一道淺痕。', tip: '「喀」——刀尖斷了！刀形不好或韌性不夠，刀尖撐不住刺擊。' }[this.outcome];
        judge = { deep: ['「正中要害。」', '「這一刺，對方不會再站起來。」'], shallow: ['「刺進去了，但沒有致命。」'], miss: ['「瞄準呢？」'], tip: ['「刀尖斷了……這是致命的缺陷。」'] }[this.outcome];
      } else if (k === 'dura') {
        this.outcome = s.crack || (s.hard > 1.02 && s.tough < 0.6) || s.tough < 0.35 ? 'chip' : s.hard < 0.55 ? 'roll' : 'ok';
        this.edge = this.outcome;
        score = { chip: 0.25, roll: 0.45, ok: 1 }[this.outcome];
        text = { chip: '「鏘」——刃口崩了一個缺口。太硬太脆（碳太高、沒有回火，或有裂紋）。', roll: '刃口被壓得捲起來了。太軟（碳不夠、沒燒硬，或回火過頭）。', ok: '劈完之後看刃口：沒有缺口，也沒有捲刃。' }[this.outcome];
        judge = { chip: ['「刃口崩了。」'], roll: ['「捲刃了，太軟。」'], ok: ['「刃口完好如初。」', '「硬度和韌性剛好。」'] }[this.outcome];
      } else {
        const v = s.sharp * (this.edge === 'ok' || !this.edge ? 1 : 0.55);
        this.outcome = v > 0.7 ? 'clean' : v > 0.45 ? 'part' : 'fail';
        score = { clean: 1, part: 0.6, fail: 0.2 }[this.outcome];
        text = { clean: '紙被俐落地切成兩半——經過前面幾項，還是一樣利。', part: '紙切開了，但邊緣有點毛。', fail: '紙被推開、撕破了，刀已經不利了。' }[this.outcome];
        judge = { clean: ['「還是很利。」'], part: ['「鈍了一點。」'], fail: ['「已經鈍了。」'] }[this.outcome];
      }
      mood = score >= 0.85 ? 'good' : score >= 0.5 ? 'warn' : 'bad';
      const jl = pick(judge);
      this.results.push({ name: ROUND_NAME[k], score, text, judge: jl });
      ui.toast(`${text}<br><b>評審：</b>${jl}`, mood, 4200);
      if (score >= 0.85) { G.pop(`${ROUND_NAME[k]}　過關！`, 'gold'); G.audio.chime(); if (k === 'cut') { G.celebrate(R.size().W * 0.42, R.size().H * 0.5, 40); G.achieve('cut'); } }
      else if (score < 0.4) { G.pop(`${ROUND_NAME[k]}　失敗`, 'bad'); }
      G.audio[k === 'dura' && this.outcome === 'chip' || this.outcome === 'tip' ? 'crack' : 'strike'](0.2);
    },
    verdict(total) {
      const war = this.T.war;
      if (total > 0.85) return war ? '這把刀，能取敵人性命。' : '這把刀，可以進最好的廚房。';
      if (total > 0.6) return war ? '這把刀能用，但在戰場上撐不久。' : '堪用，但還不夠好。';
      return war ? '這把刀，上不了戰場。' : '這把刀，連家裡的廚房都不夠格。';
    },
    finish() {
      const S = G.S, total = this.results.reduce((a, r) => a + r.score, 0) / this.results.length;
      S.test = { score: total, results: this.results, cut: (this.results[0] || {}).score };
      G.Career && G.Career.skillUp('hammer', 2);
      const v = this.verdict(total);
      setTimeout(() => G.say(v), 400);
      ui.card({
        kicker: '試刀・評審宣判', title: `評審：「${v}」`,
        body: this.results.map((r) => `<p><b>${r.name}</b>　${Math.round(r.score * 100)} 分　${r.text}<br><span class="dim">評審：${r.judge}</span></p>`).join('') + ui.knowHtml(['shito']),
        mount: () => { if (total > 0.85) setTimeout(() => { G.celebrate(null, null, 60, true); G.audio.chime(true); }, 200); },
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }], wide: true,
      });
    },
    quickDo(q) {
      for (this.round = 0; this.round < this.rounds.length; this.round++) { this.acc = q; this.resolve(); }
      this.finish();
    },
    update(dt) {
      this.t += dt;
      const k = this.kind();
      if (this.phase === 'aim' && k === 'pork') {
        const held = G.holding('charge', 'Space') || G.input.down;
        if (held) { this.charging = true; this.charge = (Math.sin(this.t * 2.2 - Math.PI / 2) + 1) / 2; }
        else if (this.charging) { this.charging = false; this.swing(); }
        else this.t = 0;
      }
      if (this.phase === 'swing' && this.t > 0.35) { this.resolve(); this.phase = 'show'; this.t = 0; }
      else if (this.phase === 'auto' && this.t > 1.2) { this.phase = 'swing'; this.t = 0; this.acc = 1; }
      else if (this.phase === 'show' && this.t > 2.6) {
        this.round++;
        if (this.round >= this.rounds.length) { this.phase = 'done'; this.finish(); } else this.startRound();
      }
      ui.status([['項目', `${Math.min(this.round + 1, this.rounds.length)} / ${this.rounds.length}`], ...this.results.map((r) => [r.name, `${Math.round(r.score * 100)}`])]);
    },
    render(ctx, time) {
      const { W, H } = R.size();
      G.benchBg(ctx, 0.7);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      const cx = W * 0.42, base = H * 0.78, k = this.kind() || 'paper', shown = this.phase === 'show';
      if (k === 'cut') this.drawTarget(ctx, cx, base, this.T.cut, shown ? this.outcome : null);
      else if (k === 'pork') this.drawPork(ctx, cx, base, shown ? this.outcome : null, time);
      else if (k === 'dummy') this.drawDummy(ctx, cx, base, shown ? this.outcome : null);
      else if (k === 'dura') this.drawBlock(ctx, cx, base);
      else this.drawPaper(ctx, cx, base, time);
      const sw = this.phase === 'swing' ? G.smooth(0, 0.35, this.t) : shown || this.phase === 'done' ? 1 : 0;
      if (k === 'dummy') { // 刺擊：刀從右邊往左刺
        const len = W * 0.5, x = G.lerp(W * 1.02, W * 0.78, sw);
        this.drawBlade(ctx, x, H * 0.5, Math.PI, len);
      } else {
        const ang = G.lerp(-1.75, -2.85, sw) + (this.phase === 'aim' && k === 'cut' ? this.needle() * 0.08 : 0) - (k === 'pork' ? this.charge * 0.5 : 0);
        this.drawBlade(ctx, W * 0.8, H * 0.95, ang, W * 0.55);
      }
      if (this.phase === 'aim') {
        if (k === 'cut') this.drawGauge(ctx, W, H);
        if (k === 'pork') this.drawPower(ctx, W, H);
        if (k === 'dummy') this.drawCross(ctx, cx, base);
      }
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
      ctx.fillStyle = '#2a2018'; ctx.fillRect(cx - w * 0.9, base, w * 1.8, H * 0.03);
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
      if (cut === 'clean' || cut === 'part') { body(mid, base, 0, 0); const s = cut === 'clean' ? 1 : 0.4; body(top, mid, -W * 0.03 * s, H * 0.025 * s, -0.3 * s); }
      else body(top, base, 0, 0);
      if (this.phase === 'aim' || this.phase === 'swing') { ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.beginPath(); ctx.moveTo(cx + w * 1.4, mid - w * 0.5); ctx.lineTo(cx - w * 1.4, mid + w * 0.5); ctx.stroke(); ctx.restore(); }
    },
    // 吊著的半片豬（或砧板上的帶骨肉）
    drawPork(ctx, cx, base, out, time) {
      const { H } = R.size(), sw = Math.sin(time * 1.2) * 0.03;
      const top = base - H * 0.55, w = H * 0.16, h = H * 0.42;
      ctx.strokeStyle = '#6a6460'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, top - 50); ctx.lineTo(cx, top); ctx.stroke();
      const piece = (y0, y1, rot, dx) => {
        ctx.save(); ctx.translate(cx + dx, top); ctx.rotate(sw + rot);
        const gr = ctx.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, '#e8b0a0'); gr.addColorStop(0.5, '#c86a5a'); gr.addColorStop(1, '#8a3a30');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, (y0 + y1) / 2, w, (y1 - y0) / 2, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(250,240,225,0.85)'; for (let y = y0 + 20; y < y1 - 10; y += 26) ctx.fillRect(-w * 0.85, y, w * 1.7, 5); // 肋骨
        ctx.fillStyle = 'rgba(255,245,235,0.6)'; ctx.fillRect(w * 0.55, y0 + 10, w * 0.25, y1 - y0 - 20); // 脂肪
        ctx.restore();
      };
      if (out === 'clean') { piece(0, h * 0.5, 0, 0); piece(h * 0.55, h, 0.25, -H * 0.03); ctx.fillStyle = '#7a1010'; ctx.fillRect(cx - w, top + h * 0.5, w * 2, 6); }
      else { piece(0, h, 0, 0); if (out) { ctx.strokeStyle = '#5a0a0a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + w, top + h * 0.5); ctx.lineTo(cx + w * (out === 'part' ? -0.1 : 0.6), top + h * 0.55); ctx.stroke(); } }
    },
    // 假人：上半身，紅色要害在胸口
    drawDummy(ctx, cx, base, out) {
      const { H } = R.size(), w = H * 0.14, top = base - H * 0.55;
      ctx.fillStyle = '#2a2018'; ctx.fillRect(cx - 8, base - H * 0.12, 16, H * 0.12);
      const gr = ctx.createLinearGradient(cx - w, 0, cx + w, 0); gr.addColorStop(0, '#8a7a62'); gr.addColorStop(0.5, '#c8b89a'); gr.addColorStop(1, '#7a6a52');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, top + w * 0.5, w * 0.45, 0, 7); ctx.fill(); // 頭
      ctx.beginPath(); ctx.moveTo(cx - w, top + w * 1.1); ctx.lineTo(cx + w, top + w * 1.1); ctx.lineTo(cx + w * 0.8, base - H * 0.12); ctx.lineTo(cx - w * 0.8, base - H * 0.12); ctx.closePath(); ctx.fill();
      const vy = top + w * 1.1 + (base - H * 0.12 - top - w * 1.1) * 0.375; // 要害
      ctx.strokeStyle = 'rgba(200,40,30,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, vy, w * 0.22, 0, 7); ctx.stroke();
      if (out) {
        const p = this.hit || [cx, vy];
        ctx.fillStyle = '#4a0a08'; ctx.beginPath(); ctx.ellipse(p[0], p[1], out === 'deep' ? 9 : 5, out === 'deep' ? 4 : 2, 0, 0, 7); ctx.fill();
        if (out === 'deep') { ctx.strokeStyle = '#6a1010'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - w * 0.8, top + w * 1.3); ctx.lineTo(cx + w * 0.6, top + w * 2.4); ctx.stroke(); }
      }
      this._dummy = { cx, vy, w, top, base };
    },
    drawCross(ctx) {
      const d = this._dummy; if (!d) return;
      const [x, y] = this.cross(), px = d.cx + x * d.w, py = d.vy + (y + 0.25) * d.w;
      this.hit = [px, py];
      ctx.strokeStyle = '#ffc070'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.moveTo(px - 20, py); ctx.lineTo(px + 20, py); ctx.moveTo(px, py - 20); ctx.lineTo(px, py + 20); ctx.stroke();
    },
    drawPower(ctx, W, H) {
      const x = W * 0.3, y = H * 0.12, w = W * 0.4, v = this.charge || 0;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 16);
      ctx.fillStyle = 'rgba(143,199,154,0.6)'; ctx.fillRect(x + w * 0.7, y, w * 0.18, 16);
      const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#8a5a20'); gr.addColorStop(1, '#ffd27a');
      ctx.fillStyle = gr; ctx.fillRect(x, y + 3, w * v, 10);
      ctx.fillStyle = 'rgba(230,220,200,0.85)'; ctx.font = '14px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText('力道：按住蓄力，在綠色區間放開', x + w / 2, y + 40); ctx.textAlign = 'left';
    },
    drawBlock(ctx, cx, base) {
      const { H } = R.size();
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(cx - 90, base - 40, 180, 40 + H * 0.03);
      ctx.fillStyle = '#7a7470'; ctx.fillRect(cx - 50, base - 52, 100, 12);
      ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '15px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText(this.T.dura, cx, base - 66); ctx.textAlign = 'left';
      if (this.phase === 'show' && this.edge) {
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
      const sw = Math.sin(time * 1.3) * 4, done = this.phase === 'show' && this.outcome;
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
