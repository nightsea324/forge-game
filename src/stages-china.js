// 中國刀劍的工序：夾鋼鍛接、回火、護手與雙刀配對（詠春八斬刀）
(function (G) {
  const ui = G.ui, R = G.R, B = G.Blade;

  // =====================================================
  // 夾鋼鍛接：沿用堆疊熔接的加熱與敲打
  // =====================================================
  G.STAGES.jiagang = Object.assign(Object.create(G.STAGES.tsumi), {
    enter() {
      const F = G.Forge;
      F.night = 0;
      this.piece = { temp: 25, loc: 'anvil', len: 0.7, coated: false, cool: 0.016 };
      this.weld = 0; this.need = 6; this.burnWarned = false; this.coatName = '泥漿';
      F.reset(this.piece);
      ui.title(G.stageTitle('jiagang'), '');
      G.intro('jiagang', () => this.quiz());
      this.setActions();
    },
    quiz() {
      const svg = (layers) => `<svg viewBox="0 0 80 70">${layers.map((c, i) => `<rect x="10" y="${8 + i * 18}" width="60" height="16" fill="${c}"/>`).join('')}</svg>`;
      const IRON = '#7a6a5a', STEEL = '#c9d2de';
      ui.card({
        kicker: '夾鋼鍛接', title: '兩片熟鐵和一片高碳鋼，要怎麼疊？', wide: true, buttons: [],
        body: `<div class="choices">
          <div class="choice" data-i="0">${svg([IRON, STEEL, IRON])}<h4>鋼在中間</h4><p>熟鐵｜高碳鋼｜熟鐵</p></div>
          <div class="choice" data-i="1">${svg([STEEL, IRON, STEEL])}<h4>鐵在中間</h4><p>高碳鋼｜熟鐵｜高碳鋼（另取一片鋼）</p></div>
          <div class="choice" data-i="2">${svg([IRON, IRON, STEEL])}<h4>鋼貼在一側</h4><p>熟鐵｜熟鐵｜高碳鋼</p></div>
        </div><p class="dim">圖例：<span style="color:${IRON}">■</span> 熟鐵（低碳、韌）　<span style="color:${STEEL}">■</span> 高碳鋼（淬火後硬）</p>`,
        mount: (b) => b.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => { G.audio.ui(); ui.closeCard(); this.answer(+el.dataset.i); })),
      });
    },
    answer(i) {
      const S = G.S;
      S.jiaScore = i === 0 ? 1 : 0.4;
      const text = [
        '正確。高碳鋼夾在中間，磨出刃口時剛好露在刃口上；兩側的熟鐵包住它，讓刀身有韌性、不易斷，也保護較脆的鋼。這就是「夾鋼」。',
        '這樣刀身表面都是硬鋼、中間是軟鐵，刃口反而是軟的熟鐵，砍不利。而且要用兩片鋼，成本加倍。師傅幫你改成鋼在中間。',
        '鋼只貼在一側，刃口一半是鋼、一半是鐵，磨出來的刃口不均勻，淬火時還容易因為兩側收縮不同而彎曲。師傅幫你改成鋼在中間。',
      ][i];
      ui.toast(text, i === 0 ? 'good' : 'bad', 6500);
      ui.learn('jiagang');
      this.piece.coated = true;
      ui.objective('按 E 放入爐床，送風加熱到熔接溫度（淡黃到白），取出後在鐵砧上敲打，讓三層鍛接在一起。');
      this.setActions();
    },
    quickDo(q) { G.S.jiaScore = 1; this.piece.coated = true; if (Math.random() > q) G.S.flaws.weld += 0.03; this.weld = this.need; this.done(); },
    done() {
      ui.card({
        kicker: '完成', title: '夾鋼鍛接完成',
        body: '<p>熟鐵與高碳鋼鍛接成一條了。接著把它打成八斬刀的形狀。</p>',
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
  });

  // =====================================================
  // 回火：看回火色
  // =====================================================
  const TEMPER = [ // [溫度, 顏色, 名稱]
    [180, [205, 210, 214], '銀白'], [200, [232, 220, 160], '淡黃'], [220, [217, 184, 90], '稻草黃'], [240, [190, 135, 58], '金褐'],
    [255, [140, 90, 58], '褐'], [270, [110, 62, 110], '紫'], [290, [47, 74, 138], '深藍'], [310, [95, 134, 184], '淺藍'], [340, [138, 144, 153], '灰'],
  ];
  function temperColor(t) {
    if (t <= TEMPER[0][0]) return { c: TEMPER[0][1], name: TEMPER[0][2], a: 0 };
    for (let i = 1; i < TEMPER.length; i++) {
      if (t <= TEMPER[i][0]) {
        const k = (t - TEMPER[i - 1][0]) / (TEMPER[i][0] - TEMPER[i - 1][0]), a = TEMPER[i - 1][1], b = TEMPER[i][1];
        return { c: a.map((v, j) => G.lerp(v, b[j], k)), name: (k < 0.5 ? TEMPER[i - 1] : TEMPER[i])[2], a: G.clamp((t - 180) / 30, 0, 1) };
      }
    }
    const L = TEMPER[TEMPER.length - 1]; return { c: L[1], name: L[2], a: 1 };
  }
  G.temperColor = temperColor;

  G.STAGES.huihuo = {
    enter() {
      this.ts = 30; this.te = 30; this.phase = 'heat'; this.heated = false; this.t = 0;
      ui.title(G.stageTitle('huihuo'), '');
      G.intro('huihuo', () => ui.objective('按住空白鍵加熱刀背。刃口到「黃～褐」、刀背到「藍」時按 Q 入水停止。'));
      ui.actions([
        { label: '加熱刀背', keyLabel: 'Space', hold: 'bellows', sub: '按住' },
        { label: '入水停止', keyLabel: 'Q', key: 'KeyQ', primary: true, onClick: () => this.stop() },
      ]);
    },
    update(dt) {
      this.t += dt;
      if (this.phase !== 'heat') return;
      const heat = G.holding('bellows', 'Space');
      G.audio.setFire(heat ? 0.4 : 0.15);
      if (heat) { this.heated = true; this.ts += 16 * dt; }
      else this.ts += Math.max(0, 3 - (this.ts - 30) * 0.004) * dt; // 鐵條的餘溫
      this.te = G.approach(this.te, Math.max(30, this.ts - 65), 0.35, dt);
      const cs = temperColor(this.ts), ce = temperColor(this.te);
      ui.status([
        ['刀背', G.opts.assist ? `${cs.name}（約 ${Math.round(this.ts)}°C）` : cs.name],
        ['刃口', G.opts.assist ? `${ce.name}（約 ${Math.round(this.te)}°C）` : ce.name],
        G.opts.assist ? ['目標', '刀背：藍（約 290～310°C）／刃口：黃～褐（約 220～255°C）'] : null,
      ]);
    },
    quickDo(q) { this.te = 238 + (Math.random() - 0.5) * 50 * (1 - q); this.ts = 300 + (Math.random() - 0.5) * 60 * (1 - q); this.stop(); },
    stop() {
      if (this.phase !== 'heat') return;
      this.phase = 'done';
      G.audio.hiss(); G.audio.setFire(0);
      const te = this.te, ts = this.ts;
      const eErr = te < 220 ? (220 - te) / 40 : te > 255 ? (te - 255) / 35 : 0;
      const sErr = ts < 280 ? (280 - ts) / 50 : ts > 320 ? (ts - 320) / 40 : 0;
      const score = G.clamp(1 - eErr * 0.6 - sErr * 0.4, 0, 1);
      G.S.temper = { te, ts, score };
      const lines = [];
      if (te < 210) lines.push('<p class="bad">刃口回火不足，還是太脆，砍到硬物容易崩缺。</p>');
      else if (te > 265) lines.push('<p class="bad">刃口回火過頭，變軟了，用一下就捲刃。</p>');
      else lines.push('<p class="good">刃口回到黃褐色，保持了足夠的硬度。</p>');
      if (ts < 270) lines.push('<p class="warn">刀背還沒回到藍色，韌性不夠，受到重擊可能斷。</p>');
      else if (ts > 330) lines.push('<p class="warn">刀背過了藍色變灰，偏軟，可能會彎。</p>');
      else lines.push('<p class="good">刀背回到藍色，有彈性、不易斷。</p>');
      ui.card({
        kicker: '回火', title: `刃口：${temperColor(te).name}　刀背：${temperColor(ts).name}`,
        body: lines.join('') + ui.knowHtml(['huihuo']),
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }], wide: true,
      });
    },
    geom() { const { W, H } = R.size(); return B.geom(W * 0.12, H * 0.36, W * 0.88, H * 0.17, 0); },
    render(ctx, time) {
      G.benchBg(ctx, 0.6);
      const { W, H } = R.size(), g = this.geom();
      // 燒紅的鐵條（在刀背下面）
      const bx0 = g.x0 + g.len * B.NAKAGO, bx1 = g.x0 + g.len * 0.95, by = g.y0 - 16;
      const heat = G.holding('bellows', 'Space') && this.phase === 'heat';
      const barT = heat ? 900 + Math.sin(time * 8) * 30 : 700;
      ctx.fillStyle = G.heatCss(barT, 1); ctx.fillRect(bx0, by - 12, bx1 - bx0, 12);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createLinearGradient(0, by - 60, 0, by + 30); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(0.6, G.heatCss(barT, heat ? 0.35 : 0.15)); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl; ctx.fillRect(bx0 - 40, by - 60, bx1 - bx0 + 80, 90); ctx.restore();
      // 磨亮的刀面
      B.draw(ctx, g, { polish: { scale: 0, rough: 0.25, lustre: 0.1, hamonVis: 0, hadaVis: 0 } });
      // 回火色：由刀背（f=0）到刃口（f=1）
      ctx.save(); B.path(ctx, g, B.NAKAGO); ctx.clip();
      const NF = 24;
      for (let j = 0; j < NF; j++) {
        const f0 = j / NF, f1 = (j + 1) / NF, t = G.lerp(this.ts, this.te, Math.pow((f0 + f1) / 2, 0.8));
        const c = temperColor(t + (G.noise.n(j * 0.7, time * 0.3) - 0.5) * 4);
        if (c.a <= 0) continue;
        ctx.fillStyle = `rgba(${c.c[0] | 0},${c.c[1] | 0},${c.c[2] | 0},${0.8 * c.a})`;
        ctx.beginPath();
        for (let s = B.NAKAGO; s <= 1.0001; s += 0.02) { const p = g.at(s, f0); s === B.NAKAGO ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
        for (let s = 1; s >= B.NAKAGO - 0.0001; s -= 0.02) { const p = g.at(s, f1); ctx.lineTo(p[0], p[1]); }
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // 色票
      const x = W * 0.12, y = H * 0.72, w = W * 0.5;
      ctx.font = '12px "Hiragino Mincho ProN", serif'; ctx.fillStyle = 'rgba(230,220,200,0.7)';
      ctx.fillText('回火色', x, y - 10);
      TEMPER.forEach((tc, i) => {
        const cx = x + (i / TEMPER.length) * w, cw = w / TEMPER.length - 4;
        ctx.fillStyle = `rgb(${tc[1].join(',')})`; ctx.fillRect(cx, y, cw, 16);
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.fillText(tc[2], cx, y + 32);
        if (G.opts.assist) ctx.fillText(`${tc[0]}°`, cx, y + 48);
      });
      R.vignette(ctx, 0.5);
    },
  };

  // =====================================================
  // 護手與雙刀配對
  // =====================================================
  const GUARD_COL = { brass: ['#e8c878', '#6d5420'], iron: ['#9a9a98', '#2b2b2a'], wood: ['#8a5a36', '#3a2210'] };
  // 畫八斬刀的木柄、D 形護手與鈎（局部座標：原點在護手、+x 指向刀尖）
  G.Kosh = G.Kosh || {};
  G.Kosh.drawBaat = function (ctx, g, mat) {
    const p0 = g.at(0, 0.5), p1 = g.at(B.NAKAGO, 0.5);
    const a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), w = g.wid;
    const col = GUARD_COL[mat || 'brass'];
    ctx.save(); ctx.translate(p1[0], p1[1]); ctx.rotate(a);
    // 木柄
    const hh = w * 0.5;
    let gr = ctx.createLinearGradient(0, -hh / 2, 0, hh / 2); gr.addColorStop(0, '#7a5232'); gr.addColorStop(0.5, '#4a2e18'); gr.addColorStop(1, '#24150a');
    ctx.fillStyle = gr; R.roundRect(ctx, -L - w * 0.12, -hh / 2, L + w * 0.12, hh, hh * 0.3); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    for (let x = -L; x < -w * 0.1; x += w * 0.09) { ctx.beginPath(); ctx.moveTo(x, -hh / 2); ctx.lineTo(x + w * 0.05, hh / 2); ctx.stroke(); } // 纏繩
    // 金屬件
    const metal = (draw, lw) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = col[1]; ctx.lineWidth = lw + 2; ctx.beginPath(); draw(); ctx.stroke();
      ctx.strokeStyle = col[0]; ctx.lineWidth = lw; ctx.beginPath(); draw(); ctx.stroke();
    };
    const t = Math.max(3, w * 0.1);
    // 護手橫檔
    metal(() => { ctx.moveTo(0, -w * 0.5); ctx.lineTo(0, w * 0.8); }, t);
    // D 形護手：從護手刃側繞到柄尾
    metal(() => { ctx.moveTo(0, w * 0.8); ctx.bezierCurveTo(-L * 0.25, w * 1.25, -L * 0.8, w * 1.15, -L - w * 0.1, hh * 0.45); }, t * 0.8);
    // 鈎：護手刀背側，往刀身方向彎
    metal(() => { ctx.moveTo(0, -w * 0.5); ctx.quadraticCurveTo(w * 0.05, -w * 0.78, w * 0.32, -w * 0.72); }, t * 0.8);
    // 柄尾
    ctx.fillStyle = col[0]; R.roundRect(ctx, -L - w * 0.2, -hh * 0.6, w * 0.14, hh * 1.2, 3); ctx.fill();
    ctx.restore();
  };

  const FRONT = 24, BACK = 4, GRIND = 4; // 磨削位置（距護手 cm）與每次磨掉的克數
  G.STAGES.hushou = {
    enter() {
      this.phase = 'q'; this.grinds = 0;
      const r = G.rng((Math.random() * 1e6) | 0);
      const wA = 690 + r() * 30, bpA = 9 + r() * 2;
      this.blades = [
        { w: wA, bp: bpA, removed: 0 },
        { w: wA + 22 + r() * 22, bp: bpA + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.4), removed: 0 },
      ];
      ui.title(G.stageTitle('hushou'), '');
      ui.actions([]);
      G.intro('hushou', () => this.quiz());
    },
    quiz() {
      ui.card({
        kicker: '開刃', title: '八斬刀的刃口，要開到哪裡？',
        body: '<p class="dim">提示：詠春的刀法有砍、有格擋。</p>',
        buttons: [
          { label: 'A　整把都開刃，越利越好', onClick: () => this.answer(0) },
          { label: 'B　靠近護手的一段不開刃，保持厚鈍', onClick: () => this.answer(1) },
          { label: 'C　只開刀尖的一小段', onClick: () => this.answer(2) },
        ],
      });
    },
    answer(i) {
      const S = G.S; S.kaiScore = i === 1 ? 1 : 0.4;
      ui.card({
        kicker: '開刃', title: i === 1 ? '✓ 正確' : '✗ 不太對',
        body: `<p>${i === 1 ? '' : i === 0 ? '整把都開刃的話，格擋時刃口直接撞上對方的兵器，很容易崩缺。' : '只開刀尖，斬切的距離太短，八斬刀的「斬」就發揮不出來。'}${G.KNOW.kairen.text}</p>`,
        buttons: [{ label: '選擇護手材料', primary: true, onClick: () => this.chooseMat() }],
      });
    },
    chooseMat() {
      const sw = (c) => `<svg viewBox="0 0 80 60"><path d="M20 10 V50 M20 50 Q40 62 64 40" stroke="${c[0]}" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`;
      ui.card({
        kicker: '護手', title: 'D 形護手用什麼材料？', wide: true, buttons: [],
        body: `<div class="choices">
          <div class="choice" data-id="brass">${sw(GUARD_COL.brass)}<h4>黃銅</h4><p>可以鑄造成形，不會生鏽。</p></div>
          <div class="choice" data-id="iron">${sw(GUARD_COL.iron)}<h4>鐵</h4><p>鍛打成形，堅固。</p></div>
          <div class="choice" data-id="wood">${sw(GUARD_COL.wood)}<h4>硬木</h4><p>輕，好加工。</p></div>
        </div>`,
        mount: (b) => b.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => { G.audio.ui(); ui.closeCard(); this.pickMat(el.dataset.id); })),
      });
    },
    pickMat(id) {
      const S = G.S; S.guardMat = id === 'wood' ? 'brass' : id;
      S.guardScore = { brass: 1, iron: 0.8, wood: 0.3 }[id];
      const msg = {
        brass: '黃銅可以鑄造出 D 形護手與鈎，不會生鏽、手感溫潤，是傳統八斬刀最常見的護手。',
        iron: '鐵護手也很堅固，只是比較重、會生鏽，要常保養。',
        wood: '木頭擋不住對方兵器的劈砍，D 形的細環一撞就斷。師傅幫你換成了黃銅。',
      }[id];
      ui.toast(msg, id === 'wood' ? 'bad' : 'good', 5000);
      this.startPair();
    },
    startPair() {
      this.phase = 'pair';
      ui.learn('pair');
      ui.objective('磨削左刀或右刀，讓兩把的重量差在 6 g 以內、重心差在 0.3 cm 以內。');
      const a = (lab, i, front) => ({ label: lab, sub: front ? '重心往後移' : '重心往前移', id: `g${i}${front ? 'f' : 'b'}`, onClick: () => this.grind(i, front) });
      ui.actions([
        a('左刀・磨前段', 0, true), a('左刀・磨後段', 0, false),
        a('右刀・磨前段', 1, true), a('右刀・磨後段', 1, false),
        { label: '配對完成', id: 'done', primary: true, onClick: () => this.finish() },
      ]);
    },
    grind(i, front) {
      if (this.phase !== 'pair') return;
      const b = this.blades[i], pos = front ? FRONT : BACK;
      b.bp = (b.w * b.bp - GRIND * pos) / (b.w - GRIND); b.w -= GRIND; b.removed += GRIND;
      this.grinds++;
      G.audio.scrape(30, 0.6);
      if (b.removed > 60 && !b.warned) { b.warned = true; ui.toast('這把已經磨掉不少了，再磨刀身會變薄。', 'warn', 2500); }
    },
    diffs() { const [A, Bb] = this.blades; return { dw: Math.abs(A.w - Bb.w), db: Math.abs(A.bp - Bb.bp) }; },
    finish() {
      const { dw, db } = this.diffs(), S = G.S;
      const over = Math.max(0, this.blades[0].removed + this.blades[1].removed - 80) / 80;
      S.pairScore = G.clamp(1 - Math.max(0, dw - 6) / 30 - Math.max(0, db - 0.3) / 1.5 - over * 0.3, 0, 1);
      S.pair = this.diffs();
      this.phase = 'done'; ui.actions([]);
      const good = dw <= 6 && db <= 0.3;
      ui.card({
        kicker: '雙刀配對', title: good ? '一對好刀' : '配得不太齊',
        body: `<p>重量差 ${dw.toFixed(0)} g・重心差 ${db.toFixed(2)} cm。</p><p>${good ? '兩把合在一起放進同一個刀鞘，左右手揮起來同步、順手。' : '左右手揮起來會有一點不同步，練拳的人拿起來就感覺得出來。'}</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update() {
      if (this.phase !== 'pair') return;
      const { dw, db } = this.diffs(), [A, Bb] = this.blades;
      ui.status([
        ['左刀', `${A.w.toFixed(0)} g・重心 ${A.bp.toFixed(2)} cm`],
        ['右刀', `${Bb.w.toFixed(0)} g・重心 ${Bb.bp.toFixed(2)} cm`],
        Object.assign(['重量差', `${dw.toFixed(0)} g`], { good: dw <= 6, warn: dw > 6 }),
        Object.assign(['重心差', `${db.toFixed(2)} cm`], { good: db <= 0.3, warn: db > 0.3 }),
      ]);
    },
    render(ctx) {
      G.benchBg(ctx, 0.5);
      const { W, H } = R.size();
      if (this.phase === 'q') { R.vignette(ctx, 0.5); return; }
      const S = G.S;
      this.blades.forEach((bl, i) => {
        const g = B.geom(W * 0.2, H * (0.26 + i * 0.26), W * 0.9, H * 0.07, 0);
        B.draw(ctx, g, { polish: { scale: 0, rough: 0.05, lustre: 0.7, hamonVis: 0, hadaVis: 0.2 } });
        G.Kosh.drawBaat(ctx, g, S.guardMat || 'brass');
        // 重心標記（距護手 cm → 畫面 x）
        const guard = g.at(B.NAKAGO, 0.5), ppc = (g.len * (1 - B.NAKAGO)) / 32;
        const bx = guard[0] + bl.bp * ppc;
        ctx.fillStyle = '#ffc070'; ctx.beginPath(); ctx.moveTo(bx, g.y0 - 6); ctx.lineTo(bx - 6, g.y0 - 18); ctx.lineTo(bx + 6, g.y0 - 18); ctx.fill();
        ctx.fillStyle = 'rgba(230,220,200,0.75)'; ctx.font = '13px "Hiragino Mincho ProN", serif';
        ctx.fillText(i ? '右刀' : '左刀', W * 0.06, g.y0 + g.wid * 0.4);
        if (this.phase === 'pair') {
          ctx.strokeStyle = 'rgba(255,192,112,0.25)'; ctx.setLineDash([3, 4]);
          [FRONT, BACK].forEach((d) => { const x = guard[0] + d * ppc; ctx.beginPath(); ctx.moveTo(x, g.y0 - 4); ctx.lineTo(x, g.y0 + g.wid * 1.2); ctx.stroke(); });
          ctx.setLineDash([]);
        }
      });
      // 天平：重量差
      if (this.phase !== 'q') {
        const { dw } = this.diffs(), tilt = G.clamp((this.blades[1].w - this.blades[0].w) / 120, -0.25, 0.25);
        const cx = W * 0.5, cy = H * 0.8;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
        ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(90, 0); ctx.stroke();
        ctx.fillStyle = '#6a5a40'; ctx.fillRect(-100, 2, 22, 6); ctx.fillRect(78, 2, 22, 6);
        ctx.restore();
        ctx.fillStyle = '#5b4a35'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 12, cy + 34); ctx.lineTo(cx + 12, cy + 34); ctx.fill();
        ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.font = '12px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
        ctx.fillText(`左　天平　右　（差 ${dw.toFixed(0)} g）`, cx, cy + 52); ctx.textAlign = 'left';
      }
      R.vignette(ctx, 0.45);
    },
  };
})(window.G);
