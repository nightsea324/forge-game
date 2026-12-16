// 在工作台／近景進行的工序
(function (G) {
  const R = G.R, ui = G.ui, B = G.Blade;

  G.benchBg = benchBg;
  function benchBg(ctx, dark) {
    R.drawBench(ctx);
    const { W, H } = R.size();
    // 上方吊燈的光
    const g = ctx.createRadialGradient(W * 0.45, H * 0.35, 0, W * 0.45, H * 0.4, W * 0.7);
    g.addColorStop(0, 'rgba(255,190,120,0.10)'); g.addColorStop(1, `rgba(0,0,0,${dark == null ? 0.55 : dark})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // =====================================================
  // 選鋼：水へし・小割り
  // =====================================================
  const TYPES = {
    hi: { name: '高碳（硬而脆）', tap: '「啪」——一敲就斷，斷面閃著細密的銀白光。這是淬硬了的高碳鋼。' },
    lo: { name: '低碳（有韌性）', tap: '敲了只是彎曲，沒有斷開。斷面顆粒較粗、偏灰。碳含量較低，比較韌。' },
    slag: { name: '夾渣', tap: '斷面發黑、坑坑洞洞，夾著玻璃狀的雜質，稱為礦渣（ノロ・鉱滓）。這種會在刀裡留下瑕疵。' },
  };

  function fragTexture(type, seed) {
    const w = 160, h = 120, c = G.makeCanvas(w, h), x = c.getContext('2d');
    const N = G.makeNoise(seed), r = G.rng(seed);
    const img = x.createImageData(w, h), d = img.data;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let v, rr, gg, bb;
        if (type === 'hi') {
          const f = N.n(i * 0.9, j * 0.9), m = N.fbm(i * 0.05, j * 0.05, 2);
          v = 165 + f * 60 + m * 25 + (f > 0.93 ? 40 : 0);
          rr = v; gg = v * 1.01; bb = v * 1.05;
        } else if (type === 'lo') {
          const f = N.n(i * 0.22, j * 0.22), fib = N.fbm(i * 0.02, j * 0.25, 3), m = N.fbm(i * 0.04, j * 0.04, 2);
          v = 105 + f * 45 + fib * 30 + m * 15;
          rr = v; gg = v * 0.99; bb = v * 0.97;
        } else {
          const f = N.fbm(i * 0.1, j * 0.1, 3), pit = N.n(i * 0.3, j * 0.3), rust = N.fbm(i * 0.03 + 7, j * 0.03, 3);
          v = 55 + f * 45 - (pit > 0.8 ? 40 : 0);
          rr = v + rust * 35; gg = v + rust * 15; bb = v;
          if (N.n(i * 0.12 + 50, j * 0.12) > 0.88) { rr = 30; gg = 40; bb = 35; } // 玻璃狀夾渣
        }
        const k = (j * w + i) * 4; d[k] = rr; d[k + 1] = gg; d[k + 2] = bb; d[k + 3] = 255;
      }
    x.putImageData(img, 0, 0);
    // 不規則外形
    const pts = [], n = 9;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, rad = (type === 'lo' ? 0.42 : 0.36) + r() * 0.12;
      pts.push([w / 2 + Math.cos(a) * w * rad, h / 2 + Math.sin(a) * h * rad]);
    }
    const out = G.makeCanvas(w, h), o = out.getContext('2d');
    o.beginPath(); pts.forEach((p, k) => (k ? o.lineTo(p[0], p[1]) : o.moveTo(p[0], p[1]))); o.closePath();
    o.save(); o.clip(); o.drawImage(c, 0, 0);
    // 斷面的陰影與邊緣
    const g = o.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    o.restore();
    o.strokeStyle = type === 'lo' ? 'rgba(20,18,16,0.8)' : 'rgba(10,10,10,0.9)'; o.lineWidth = type === 'lo' ? 4 : 2; o.stroke();
    return { canvas: out, raw: c };
  }

  G.STAGES.sort = {
    enter() {
      const nHi = { low: 4, mid: 5, high: 6 }[(G.S && G.S.grade) || 'mid'], nSlag = 8 - nHi;
      const types = G.shuffle([...Array(nHi).fill('hi'), 'lo', 'lo', 'lo', 'lo', ...Array(nSlag).fill('slag')]);
      this.frags = types.map((t, i) => {
        const tex = fragTexture(t, 100 + i * 7 + ((Math.random() * 1000) | 0));
        return {
          type: t, tex, bin: null,
          carbon: t === 'hi' ? G.rand(1.15, 1.45) : t === 'lo' ? G.rand(0.35, 0.65) : G.rand(0.6, 1.0),
          rot: G.rand(-0.4, 0.4),
        };
      });
      this.sel = -1; this.tapped = false;
      R.cam.tx = 0;
      ui.title(G.stageTitle('sort'), '');
      G.intro('sort', () => ui.objective('點選鋼片看斷面 → 分到「外層鋼（皮鉄）」「芯鋼（心鉄）」或「剔除」。可以按 T 用小鎚敲敲看。'));
      this.setActions();
    },
    setActions() {
      const has = this.sel >= 0;
      const done = this.frags.every((f) => f.bin);
      ui.actions([
        { label: '敲敲看', keyLabel: 'T', key: 'KeyT', disabled: !has, onClick: () => this.tap() },
        { label: '外層鋼（皮鉄）', keyLabel: '1', key: 'Digit1', disabled: !has, onClick: () => this.assign('kawa'), sub: '外皮・刃' },
        { label: '芯鋼（心鉄）', keyLabel: '2', key: 'Digit2', disabled: !has, onClick: () => this.assign('shin'), sub: '內芯' },
        { label: '剔除', keyLabel: '3', key: 'Digit3', disabled: !has, onClick: () => this.assign('out'), sub: '不用' },
        { label: '分選（選別）完成', id: 'done', primary: done, disabled: !done, onClick: () => this.finish() },
      ]);
    },
    quickDo(q) { this.autoDo(q); },
    // 交給弟子分選：熟練度越高分得越準
    autoDo(sk) {
      const right = { hi: 'kawa', lo: 'shin', slag: 'out' }, wrong = { hi: 'shin', lo: 'kawa', slag: 'kawa' };
      this.frags.forEach((f) => (f.bin = Math.random() < 0.65 + 0.35 * sk ? right[f.type] : wrong[f.type]));
      const n = (b) => this.frags.filter((f) => f.bin === b).length;
      if (n('kawa') < 3 || n('shin') < 2) this.frags.forEach((f) => (f.bin = right[f.type]));
      this.finish();
    },
    layout() {
      const { W, H } = R.size();
      const cols = 4, rows = 3, cw = W * 0.13, ch = H * 0.17;
      const x0 = W * 0.1, y0 = H * 0.15;
      return this.frags.map((f, i) => ({ x: x0 + (i % cols) * cw * 1.08 + cw / 2, y: y0 + Math.floor(i / cols) * ch * 1.05 + ch / 2, w: cw, h: ch }));
    },
    pointerDown(x, y) {
      const L = this.layout();
      const i = L.findIndex((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(y - p.y) < p.h / 2);
      if (i >= 0) { this.sel = i; G.audio.ui(); this.setActions(); }
    },
    tap() {
      const f = this.frags[this.sel];
      this.tapped = true;
      if (f.type === 'hi') G.audio.crack(); else G.audio.strike(0.6);
      ui.toast(TYPES[f.type].tap, f.type === 'slag' ? 'warn' : 'note', 4200);
    },
    assign(bin) {
      this.frags[this.sel].bin = bin;
      const next = this.frags.findIndex((f) => !f.bin);
      this.sel = next;
      this.setActions();
    },
    finish() {
      const F = this.frags, S = G.S;
      const kawa = F.filter((f) => f.bin === 'kawa'), shin = F.filter((f) => f.bin === 'shin');
      if (kawa.length < 3 || shin.length < 2) {
        ui.toast('外層鋼（皮鉄）至少需要 3 片、芯鋼（心鉄）至少需要 2 片。', 'warn');
        return;
      }
      const right = { hi: 'kawa', lo: 'shin', slag: 'out' };
      const correct = F.filter((f) => right[f.type] === f.bin).length;
      const slagIn = F.filter((f) => f.type === 'slag' && f.bin !== 'out').length;
      const loInKawa = kawa.filter((f) => f.type === 'lo').length;
      const hiInShin = shin.filter((f) => f.type === 'hi').length;
      S.kawaCarbon = kawa.reduce((a, f) => a + f.carbon, 0) / kawa.length;
      S.shinCarbon = shin.reduce((a, f) => a + f.carbon, 0) / shin.length;
      S.impurity = 0.25 + slagIn * 0.25;
      S.sortScore = correct / F.length;
      const notes = [];
      if (loInKawa) notes.push(`有 ${loInKawa} 片低碳鋼混進了外層鋼（皮鉄）——刃口會偏軟。`);
      if (hiInShin) notes.push(`有 ${hiInShin} 片高碳鋼放進了芯鋼（心鉄）——芯鋼太硬就失去「軟芯防折」的作用。`);
      if (slagIn) notes.push(`有 ${slagIn} 片夾渣沒有剔除——要靠更多次的折返才能把雜質擠出去。`);
      if (!notes.length) notes.push('分得很準。');
      ui.card({
        kicker: '分選（選別）結果',
        title: `正確 ${correct} / ${F.length}`,
        body: `<p>${notes.join('</p><p>')}</p><p>外層鋼（皮鉄）推定碳含量：<b>${S.kawaCarbon.toFixed(2)}%</b>　芯鋼（心鉄）：<b>${S.shinCarbon.toFixed(2)}%</b></p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update() {},
    render(ctx, time) {
      const { W, H } = R.size();
      benchBg(ctx);
      const L = this.layout();
      this.frags.forEach((f, i) => {
        const p = L[i];
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(f.rot);
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
        ctx.globalAlpha = f.bin ? 0.55 : 1;
        ctx.drawImage(f.tex.canvas, -p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
        if (i === this.sel) { ctx.strokeStyle = 'rgba(255,200,120,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); ctx.setLineDash([]); }
        if (f.bin) {
          const lbl = { kawa: '外層鋼', shin: '芯鋼', out: '剔除' }[f.bin];
          ctx.fillStyle = f.bin === 'out' ? 'rgba(120,30,20,0.85)' : f.bin === 'kawa' ? 'rgba(40,60,90,0.9)' : 'rgba(80,60,30,0.9)';
          ctx.fillRect(p.x - 26, p.y + p.h / 2 - 26, 52, 22);
          ctx.fillStyle = '#f1e8d8'; ctx.font = '14px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
          ctx.fillText(lbl, p.x, p.y + p.h / 2 - 10); ctx.textAlign = 'left';
        }
      });
      // 放大鏡
      const mx = W * 0.8, my = H * 0.42, mr = Math.min(W * 0.15, H * 0.27);
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fillStyle = '#0c0b0a'; ctx.fill(); ctx.clip();
      if (this.sel >= 0) {
        const f = this.frags[this.sel];
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(f.tex.raw, 40, 30, 80, 60, mx - mr, my - mr * 0.75, mr * 2, mr * 1.5);
        ctx.imageSmoothingEnabled = true;
        const g = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.4, 0, mx, my, mr);
        g.addColorStop(0, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = g; ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      } else {
        ctx.fillStyle = 'rgba(200,190,170,0.5)'; ctx.font = '15px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
        ctx.fillText('點選鋼片看斷面', mx, my); ctx.textAlign = 'left';
      }
      ctx.restore();
      ctx.strokeStyle = '#5b4a35'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,190,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, mr - 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(230,220,200,0.6)'; ctx.font = '13px "Hiragino Mincho ProN", serif'; ctx.textAlign = 'center';
      ctx.fillText('斷面（拡大）', mx, my + mr + 26); ctx.textAlign = 'left';
      R.vignette(ctx, 0.6);
    },
  };

  // =====================================================
  // 造り込み
  // =====================================================
  const SVG = {
    kobuse: `<svg viewBox="0 0 80 120"><path d="M10 5 H70 V80 Q40 118 10 80 Z" fill="#8c9aad"/><path d="M24 5 H56 V70 Q40 95 24 70 Z" fill="#7a5b3c"/></svg>`,
    honsanmai: `<svg viewBox="0 0 80 120"><rect x="10" y="5" width="60" height="10" fill="#5d6b7a"/><path d="M10 15 H28 V85 H10 Z M52 15 H70 V85 H52 Z" fill="#8c9aad"/><rect x="28" y="15" width="24" height="70" fill="#7a5b3c"/><path d="M10 85 H70 Q40 120 10 85 Z" fill="#c9d2de"/></svg>`,
    maru: `<svg viewBox="0 0 80 120"><path d="M10 5 H70 V80 Q40 118 10 80 Z" fill="#8c9aad"/></svg>`,
  };
  G.STAGES.tsukuri = {
    enter() {
      ui.title(G.stageTitle('tsukuri'), '');
      ui.actions([]);
      G.intro('tsukuri', () => this.choose());
    },
    choose() {
      const opt = (id, name, desc) => `<div class="choice" data-id="${id}">${SVG[id]}<h4>${name}</h4><p>${desc}</p></div>`;
      ui.card({
        kicker: '鋼材組合（造り込み）',
        title: '選擇構造（刀的橫切面）',
        body: `<div class="choices">${opt('kobuse', G.t('甲伏せ'), '外層鋼（皮鉄）包住芯鋼（心鉄）。最普遍的做法。')}${opt('honsanmai', G.t('本三枚'), '芯鋼兩側貼外層鋼，刃另接刃口鋼（刃鉄），上有刀背鋼（棟鉄）。工序多，平衡最好。')}${opt('maru', G.t('丸鍛え'), '只用外層鋼一種鋼。')}</div>
          <p class="dim">圖例：<span style="color:#8c9aad">■</span> 外層鋼（皮鉄）　<span style="color:#7a5b3c">■</span> 芯鋼（心鉄）　<span style="color:#c9d2de">■</span> 刃口鋼（刃鉄）　<span style="color:#5d6b7a">■</span> 刀背鋼（棟鉄）</p>`,
        wide: true,
        buttons: [],
        mount: (body) => {
          body.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => { G.audio.ui(); ui.closeCard(); this.pick(el.dataset.id); }));
        },
      });
    },
    pick(id) {
      const S = G.S;
      S.construction = id;
      const name = G.t({ kobuse: '甲伏せ', honsanmai: '本三枚', maru: '丸鍛え' }[id]);
      let text;
      if (id === 'kobuse') text = '把外層鋼（皮鉄）打成 U 字形，放進芯鋼（心鉄），再熔接加熱（沸かし）熔接成一體。刃口與表面是硬的外層鋼，裡面是軟的芯鋼——又利又不易折。';
      else if (id === 'honsanmai') text = '四種鋼各司其職：最硬的刃口鋼（刃鉄）做刃口，外層鋼（皮鉄）護住側面，刀背鋼（棟鉄）讓刀背耐敲，芯鋼（心鉄）吸收衝擊。熔接的面多，每一面都必須確實熔接加熱（沸かし）。';
      else {
        text = '整把刀只有一種鋼。構造單純，熔接面少；但沒有軟的芯鋼（心鉄），刀身的韌性全靠燒刃土（焼刃土）的分佈，碳含量偏高時容易折斷。';
        if (S.kawaCarbon > 0.75) S.flaws.crack += 0.08;
      }
      if (id === 'honsanmai') S.flaws.weld += 0.02; // 熔接面多，稍有風險
      ui.card({
        kicker: '鋼材組合（造り込み）',
        title: name,
        body: `<p>${text}</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update() {},
    render(ctx, t) {
      benchBg(ctx, 0.75);
    },
  };

  // =====================================================
  // 土置き
  // =====================================================
  const CC = 90, CR = 20;
  G.STAGES.tsuchi = {
    quickDo() { this.preset(Math.random() < 0.5 ? 'suguha' : 'gunome'); this.finish(); },
    enter() {
      this.clay = { grid: new Float32Array(CC * CR), cols: CC, rows: CR };
      this.brush = 1.6;
      this.painting = false; this.touched = false; this.painted = 0;
      ui.title(G.stageTitle('tsuchi'), '');
      G.intro('tsuchi', () => ui.objective('在刀身上塗厚土（左鍵）。虛線＝預想的刃紋（刃文）。刃口要留薄，刀背要塗厚。'));
      ui.actions([
        { label: '範例：直線刃紋（直刃）', id: 'preset-suguha', onClick: () => this.preset('suguha') },
        { label: '範例：連續半圓刃紋（互の目）', onClick: () => this.preset('gunome') },
        { label: '範例：丁香花刃紋（丁子）', onClick: () => this.preset('choji') },
        { label: '刮掉全部', onClick: () => { this.clay.grid.fill(0); } },
        { label: '塗土完成', id: 'done', primary: true, onClick: () => this.finish() },
      ]);
    },
    geom() { const { W, H } = R.size(); return B.geom(W * 0.06, H * 0.36, W * 0.88, H * 0.2, 0); },
    preset(kind) {
      this.touched = true;
      const g = this.clay.grid;
      for (let c = 0; c < CC; c++) {
        let edgeRow; // 厚土的最下一列
        if (kind === 'suguha') edgeRow = 12;
        else if (kind === 'gunome') edgeRow = 11 + Math.round(Math.cos((c / CC) * Math.PI * 2 * 12) * 2);
        else edgeRow = 10 + Math.round((Math.abs(Math.sin((c / CC) * Math.PI * 16)) ** 3) * 5 - 2 + Math.sin(c * 1.7) * 1.2);
        for (let r = 0; r < CR; r++) g[c * CR + r] = r <= edgeRow ? 1 : 0;
      }
    },
    cell(x, y) {
      const g = this.geom();
      const s = (x - g.x0) / g.len;
      if (s < B.NAKAGO || s > 1) return null;
      const w = B.widthAt(s) * g.wid;
      const f = (y - g.y0) / w;
      return { c: ((s - B.NAKAGO) / (1 - B.NAKAGO)) * CC, r: f * CR };
    },
    paint(x, y, erase) {
      const p = this.cell(x, y);
      if (!p) return;
      this.touched = true; this.painted = (this.painted || 0) + 1;
      const rad = this.brush;
      for (let c = Math.floor(p.c - rad); c <= Math.ceil(p.c + rad); c++)
        for (let r = Math.floor(p.r - rad); r <= Math.ceil(p.r + rad); r++) {
          if (c < 0 || c >= CC || r < 0 || r >= CR) continue;
          if ((c - p.c) ** 2 + (r - p.r) ** 2 <= rad * rad) this.clay.grid[c * CR + r] = erase ? 0 : 1;
        }
    },
    pointerDown(x, y, right) { this.painting = true; this.erase = right; this.paint(x, y, right); },
    pointerMove(x, y) { if (this.painting && G.input.down) this.paint(x, y, this.erase); },
    pointerUp() { this.painting = false; },
    wheel(d) { this.brush = G.clamp(this.brush + (d > 0 ? -0.3 : 0.3), 0.8, 5); },
    finish() {
      const S = G.S;
      const h = B.hamonFromClay(this.clay, 64);
      const info = B.classifyHamon(h);
      if (info.mean > 0.85) {
        ui.toast('幾乎沒有塗厚土——整把刀都會燒硬，非常脆。請在刀背和地塗上厚土。', 'bad', 4500);
        return;
      }
      S.clay = this.clay; S.hamon = h; S.hamonInfo = info;
      S.clayQuality = 0.55 + 0.45 * G.skill('clay'); // 塗土熟練度：刃紋的沸・匂細不細緻
      const notes = [];
      if (info.min < 0.08) { notes.push('<p class="warn">有些地方厚土塗到刃口了——那裡刃口不會燒硬，稱為刃紋落出刃外（焼き落ち），容易捲刃。</p>'); S.flaws.weld += 0; }
      if (info.max > 0.62) notes.push('<p class="warn">有些地方刃紋（刃文）太高，接近刀背——那一段整個燒硬，容易折斷。</p>');
      if (!notes.length) notes.push('<p class="good">刃紋（刃文）的高度恰當：刃口會燒硬，刀背保持韌性。</p>');
      G.Career && G.Career.skillUp('clay', notes.length === 1 && info.min >= 0.08 && info.max <= 0.62 ? 30 : 10);
      ui.card({
        kicker: '塗土（土置き）',
        title: `預想刃紋（刃文）：${G.t(info.type)}`,
        body: notes.join('') + `<p>土乾了之後，就等夜裡淬火（焼き入れ）。</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    update() {
      if (this.painting && !G.input.down) this.painting = false;
      const info = B.classifyHamon(B.hamonFromClay(this.clay, 64));
      ui.status([
        ['預想刃紋（刃文）', info.mean > 0.85 ? '（尚未塗土）' : G.t(info.type)],
        ['平均高度', `${Math.round(info.mean * 100)}%`],
        ['筆刷', `${this.brush.toFixed(1)}`],
      ]);
    },
    render(ctx) {
      const { W, H } = R.size();
      benchBg(ctx);
      const g = this.geom();
      B.draw(ctx, g, { polish: { scale: 0.15, rough: 0.7, lustre: 0, hamonVis: 0, hadaVis: 0 }, clay: this.clay });
      // 預想刃文
      const h = B.hamonFromClay(this.clay, 64);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      h.forEach((v, i) => { const s = B.NAKAGO + (i / 63) * (0.93 - B.NAKAGO); const p = g.at(s, 1 - v); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.stroke(); ctx.restore();
      // 說明標記
      ctx.fillStyle = 'rgba(230,220,200,0.7)'; ctx.font = '13px "Hiragino Mincho ProN", serif';
      const m = g.at(0.5, 0), e = g.at(0.5, 1);
      ctx.fillText('棟（刀背）', m[0], m[1] - 10); ctx.fillText('刃', e[0], e[1] + 20);
      // 筆刷游標
      const cell = this.cell(G.input.mx, G.input.my);
      if (cell) {
        const r = (this.brush / CR) * g.wid;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(G.input.mx, G.input.my, r, 0, Math.PI * 2); ctx.stroke();
      }
      R.vignette(ctx, 0.5);
    },
  };

  // =====================================================
  // 研ぎ
  // =====================================================
  const TARGET = {
    kongo: { scale: 0, rough: 1, lustre: 0, hamonVis: 0, hadaVis: 0 },
    binsui: { scale: 0, rough: 0.8, lustre: 0, hamonVis: 0, hadaVis: 0 },
    kaisei: { scale: 0, rough: 0.6, lustre: 0, hamonVis: 0.05, hadaVis: 0 },
    nakanagura: { scale: 0, rough: 0.45, lustre: 0.1, hamonVis: 0.1, hadaVis: 0.05 },
    koma: { scale: 0, rough: 0.3, lustre: 0.15, hamonVis: 0.2, hadaVis: 0.1 },
    uchigumori: { scale: 0, rough: 0.14, lustre: 0.2, hamonVis: 0.55, hadaVis: 0.35 },
    hazuya: { scale: 0, rough: 0.05, lustre: 0.35, hamonVis: 0.85, hadaVis: 0.8 },
    nugui: { scale: 0, rough: 0, lustre: 1, hamonVis: 1, hadaVis: 1 },
    cn_cu: { scale: 0, rough: 0.85, lustre: 0, hamonVis: 0, hadaVis: 0 },
    cn_zhong: { scale: 0, rough: 0.35, lustre: 0.25, hamonVis: 0, hadaVis: 0.05 },
    cn_xi: { scale: 0, rough: 0.04, lustre: 0.8, hamonVis: 0.3, hadaVis: 0.25 },
  };
  G.STAGES.togi = {
    enter() {
      this.next = 0; this.active = null; this.progress = 0;
      this.from = { scale: 1, rough: 1, lustre: 0, hamonVis: 0, hadaVis: 0 };
      this.state = Object.assign({}, this.from);
      this.stones = G.stonesFor();
      this.rack = G.shuffle(this.stones.slice());
      this.wrong = 0;
      ui.title(G.stageTitle('togi'), '');
      G.intro('togi', () => ui.objective('從下方砥石架選出下一顆該用的砥石（由粗到細）。'));
      this.setActions();
      const S = G.S;
      S.hada = (() => {
        const d = S.dirs; if (!d.length) return '板目';
        if (d.every((x) => x === '一文字')) return '柾目';
        return '板目';
      })();
    },
    quickDo(q) { this.autoDo(q); },
    autoDo(sk) {
      this.wrong = 0;
      G.S.polishMistakes += Math.random() < 0.7 * (1 - sk) ? 1 : 0;
      const last = this.stones[this.stones.length - 1];
      this.next = this.stones.length - 1; this.active = last; this.progress = 1;
      for (const key in TARGET[last.id]) this.state[key] = TARGET[last.id][key];
      this.complete();
    },
    setActions() {
      const grind = G.Staff && G.Staff.machine('grinder') && this.active && this.active.coarse >= 0.5;
      if (!grind) this.grinderOn = false;
      ui.actions([...(grind ? [{ label: `電動砂輪：${this.grinderOn ? '開' : '關'}`, keyLabel: 'M', key: 'KeyM', active: this.grinderOn, onClick: () => { this.grinderOn = !this.grinderOn; this.setActions(); } }] : []), ...this.rack.map((st) => {
        const idx = this.stones.indexOf(st);
        return {
          label: st.name, sub: st.grit, cls: 'stone' + (idx < this.next ? ' used' : ''),
          active: this.active === st, disabled: idx < this.next,
          onClick: () => this.pick(st),
        };
      })]);
    },
    pick(st) {
      const idx = this.stones.indexOf(st);
      if (this.active) { ui.toast(`先把「${this.active.name}」研完。`, 'warn', 1800); return; }
      if (idx === this.next) {
        this.active = st; this.progress = 0;
        ui.toast(`<b>${st.name}</b>（${st.grit}）：${st.note}`, 'note', 4200);
        ui.objective(`用「${st.name}」研磨：在刀身上按住左鍵左右來回拖曳。`);
        this.burnt = false;
      } else {
        G.S.polishMistakes++;
        this.wrong++;
        const exp = this.stones[this.next];
        let msg = idx > this.next
          ? `「${st.name}」太細了。上一道的粗傷痕還在，細砥石磨不掉——會一直留在刀身上。`
          : `「${st.name}」比現在的砥石粗，會把剛研細的面又刮粗。`;
        if (this.wrong >= (G.skill('polish') >= 0.5 ? 1 : 2)) msg += `<br>（提示：下一顆是「${exp.name}」）`;
        ui.toast(msg, 'bad', 4500);
      }
      this.setActions();
    },
    inBlade(x, y) { const g = this.geom(); return x > g.x0 + g.len * B.NAKAGO && x < g.x0 + g.len && y > g.y0 - g.wid * 0.6 && y < g.y0 + g.wid * 1.2; },
    geom() { const { W, H } = R.size(); return B.geom(W * 0.06, H * 0.38, W * 0.88, H * 0.17, (G.S.sori || 1.5) * (W * 0.88) / 70); },
    pointerMove(x, y, dx) {
      if (!this.active || !G.input.down || !this.inBlade(x, y)) return;
      const { W } = R.size();
      const amt = Math.abs(dx);
      this.progress += (amt / (W * 2.4)) * (1 + G.skill('polish') * 0.8) * (this.grinderOn ? 4 : 1);
      if (Math.random() < 0.5) G.audio.scrape(amt, this.active.coarse);
      if (this.grinderOn) {
        G.S.machine = true;
        this.gheat = (this.gheat || 0) + amt / (W * 0.9);
        if (this.gheat > 1 && !this.burnt) { this.burnt = true; G.S.flaws.burn += 0.12; ui.toast('砂輪磨太久，刃口燒出了藍色——過熱讓那裡的回火變軟了。（磨一下停一下）', 'bad', 4000); }
      }
      const T = TARGET[this.active.id], k = G.clamp(this.progress, 0, 1);
      for (const key in T) this.state[key] = G.lerp(this.from[key], T[key], k);
      if (this.progress >= 1) this.complete();
    },
    complete() {
      const st = this.active;
      this.from = Object.assign({}, TARGET[st.id]);
      this.active = null; this.next++;
      G.Career && G.Career.skillUp('polish', this.grinderOn ? 1 : 5);
      G.pop('✓ ' + st.name, 'small');
      if (st.id === 'uchigumori') ui.toast('刃紋（刃文）開始泛白浮現了。', 'good', 2500);
      if (st.id === 'hazuya') ui.toast(`鋼面紋理（地肌）出現了——是「${G.t(G.S.hada)}」。`, 'good', 3000);
      if (this.next >= this.stones.length) {
        if (!G.S.polishMistakes) { G.achieve('polish'); G.pop('研磨完美！', 'gold'); G.audio.chime(); }
        ui.card({
          kicker: '研磨完成（研ぎ上がり）',
          title: '研磨完成',
          body: `<p>${G.S.hamon ? '刃紋（刃文）與鋼面紋理（地肌）都清楚地浮現出來了。' : '黑皮磨掉了，刃口也磨利了。'}${G.S.polishMistakes ? `選錯砥石 ${G.S.polishMistakes} 次。` : '砥石的順序完全正確。'}</p>`,
          buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
        });
      } else ui.objective('選下一顆砥石。');
      this.setActions();
    },
    update(dt) {
      this.gheat = Math.max(0, (this.gheat || 0) - (dt || 0) * 0.5);
      ui.status([
        this.grinderOn ? Object.assign(['砂輪溫度', '▮'.repeat(Math.round(Math.min(1, this.gheat) * 10)) || '—'], { warn: this.gheat > 0.7 }) : null,
        ['目前砥石', this.active ? this.active.name : '—'],
        ['進度', this.active ? `${Math.round(this.progress * 100)}%` : '—'],
        ['已完成', `${this.next} / ${this.stones.length}`],
      ]);
    },
    render(ctx) {
      benchBg(ctx, 0.45);
      const g = this.geom(), S = G.S;
      B.draw(ctx, g, { polish: this.state, hamon: S.hamon, hada: S.hada, folds: S.folds });
      if (this.active && this.inBlade(G.input.mx, G.input.my)) {
        const x = G.input.mx, y = G.input.my, c = this.active.coarse;
        ctx.save(); ctx.globalAlpha = 0.85;
        ctx.fillStyle = `rgb(${110 + (1 - c) * 120},${100 + (1 - c) * 110},${90 + (1 - c) * 90})`;
        const w = this.active.id === 'hazuya' ? 26 : 90, h = this.active.id === 'hazuya' ? 18 : 34;
        R.roundRect(ctx, x - w / 2, y - h / 2, w, h, 4); ctx.fill();
        ctx.restore();
      }
      R.vignette(ctx, 0.45);
    },
  };

  // =====================================================
  // 銘切り
  // =====================================================
  G.STAGES.mei = {
    enter() {
      ui.title(G.stageTitle('mei'), '');
      ui.actions([]);
      G.intro('mei', () => this.ask());
    },
    ask() {
      ui.card({
        kicker: '刻銘（銘切り）',
        title: '在刀莖（茎）上刻下你的銘',
        body: '<input id="mei-input" maxlength="8" placeholder="例：國光" autocomplete="off"><p class="dim">傳統上會刻「國名＋名字」，例如「備前國長船住○○」。這裡最多 8 個字。</p>',
        buttons: [{ label: '刻銘', primary: true, onClick: () => { G.S.mei = (document.getElementById('mei-input').value || '無銘').trim(); G.nextStage(); } }],
        mount: (b) => setTimeout(() => b.querySelector('input').focus(), 50),
      });
    },
    update() {},
    render(ctx) { benchBg(ctx, 0.6); },
  };

  // =====================================================
  // 鑑定
  // =====================================================
  G.STAGES.result = {
    enter() {
      ui.title('鑑定', '');
      ui.actions([]);
      ui.status([]);
      const S = G.S, r = this.score(), b = G.curBlade();
      this.r = r;
      const cls = (v) => (v >= 0.75 ? 'good' : v >= 0.45 ? 'warn' : 'bad');
      const rows = r.items.map((it, i) => `<tr class="rv" style="animation-delay:${0.15 + i * 0.09}s"><td>${it[0]}</td><td>${it[1]}</td><td class="${cls(it[2])}"><span class="bar"><i class="${cls(it[2])}" style="--w:${Math.round(it[2] * 100)}%;animation-delay:${0.2 + i * 0.09}s"></i></span>${Math.round(it[2] * 100)}</td></tr>`).join('');
      const desc = S.pot && S.pot.fire ? [b.name, G.Pottery.CLAYS[S.pot.clay].name, G.Pottery.GLAZES[S.pot.glaze] && G.Pottery.GLAZES[S.pot.glaze].name].filter(Boolean).join('・') : [S.mei ? `銘「${S.mei}」` : b.name, S.hamonInfo ? G.t(S.hada) : '', S.hamonInfo ? G.t(S.hamonInfo.type) : '',
        G.Blade.P.soriK > 0.5 ? `弧度（反り） ${S.sori.toFixed(1)} cm` : '', S.construction ? G.t({ kobuse: '甲伏せ', honsanmai: '本三枚', maru: '丸鍛え' }[S.construction]) : '',
        S.temper ? `回火：刃口${G.temperColor(S.temper.te).name}・刀背${G.temperColor(S.temper.ts).name}` : ''].filter(Boolean).join('・');
      let settle = '', buttons, out = null;
      if (S.mode === 'career') {
        out = G.Career.deliver(r);
        this.out = out;
        settle = out ? this.settleHtml(out) : '';
        buttons = [{ label: '回工房', primary: true, onClick: () => G.goto('workshop') }];
      } else if (S.mode === 'tutorial') {
        settle = '<p class="good">師傅：「全部的工序你都看過一遍了。不過這是我的火爐、我的鋼。你的工房要從小刀開始——先把火候練熟。」</p>';
        buttons = [{ label: '出師！開設自己的工房', primary: true, onClick: () => { G.Career.data.tutorialDone = true; G.Career.save(); G.goto('workshop'); } }];
      } else {
        const broken = (S.quench && S.quench.crack) || (S.pot && S.pot.fire && S.pot.fire.burst);
        const un = !broken && r.total >= 70 && G.Career ? G.Career.learn(b.id) : [];
        settle = this.unlockHtml(un);
        if (un.length) out = { unlocks: un, free: true };
        buttons = [{ label: b.craft === 'pottery' ? '再做一件' : '再鍛一振', primary: true, onClick: () => G.chooseBlade() }, { label: '回標題', onClick: () => G.goto('title') }];
      }
      const n = r.items.length, reveal = 300 + n * 90 + 500;
      ui.card({
        kicker: '鑑定書',
        title: `鑑定　<span id="res-total" class="res-total">0</span> 点`,
        wide: true,
        body: `<div class="final-wrap"><canvas id="final-blade" width="900" height="200"></canvas></div>
          <p class="center">${desc}</p>
          <table class="score">${rows}</table>
          ${settle}
          <p class="dim">鍛冶筆記（鍛冶帳）記錄了 ${G.learned.length} / ${Object.keys(G.KNOW).length} 項知識（Tab 查看）。</p>`,
        mount: (bd) => {
          setTimeout(() => this.drawFinal(bd.querySelector('canvas')), 30);
          // 揭曉：分數跳動 → 蓋印 → 結算
          const tot = document.getElementById('res-total');
          setTimeout(() => G.countUp(tot, 0, r.total, 900, null, () => {
            const good = r.total >= 75 && !/失敗|有傷/.test(r.grade);
            G.stamp(bd.parentNode, r.grade, good);
            if (good) setTimeout(() => G.audio.chime(r.total >= 90), 420);
            if (out && out.free) setTimeout(() => { G.celebrate(null, null, 60, true); G.audio.chime(true); G.pop(`${out.unlocks[0].name} 變順手了！`, 'gold'); }, 900);
            else if (out) setTimeout(() => this.animateSettle(bd, out), 900);
          }), reveal);
        },
        buttons,
      });
    },
    settleHtml(o) {
      const C = G.Career, lines = o.lines.filter(Boolean).join('');
      const row = (lab, v, cls, id) => v ? `<div class="srow ${cls || ''}"><span>${lab}</span><b data-to="${v}" id="${id}">0</b> 文</div>` : '';
      const nx = C.nextChallenges();
      return `<div class="settle${o.ok ? ' ok' : ''}">
        ${o.react ? `<p class="react">${o.client}：${o.react}</p>` : ''}${lines}
        ${row('酬勞', o.pay, '', 's-pay')}${row('小費', o.tip, 'tip', 's-tip')}${row(`連續好評 ×${C.data.streak}`, o.streakBonus, 'tip', 's-streak')}
        <div class="srow total"><span>存款</span><b id="s-money">${o.moneyBefore}</b> 文</div>
        <div class="repline"><span>名聲 ${o.rep >= 0 ? '+' : ''}${o.rep}　<b id="s-rep">${o.repBefore}</b></span></div>
        ${G.Staff ? '' : ''}${this.unlockHtml(o.unlocks)}
        ${!o.unlocks.length && nx.length ? `<p class="dim">下一個挑戰：${nx.map((x) => `「${x.name}」（先做好「${G.blade(x.prereq).name}」）`).join('、')}</p>` : ''}
      </div>`;
    },
    unlockHtml(list) { return (list || []).map((x) => `<div class="unlock">🔓 你掌握了訣竅——<b>${x.name}</b> 變順手了！去接它的單吧。</div>`).join(''); },
    animateSettle(bd, o) {
      let t = 0;
      ['s-pay', 's-tip', 's-streak'].forEach((id) => {
        const el = document.getElementById(id); if (!el) return;
        setTimeout(() => { G.countUp(el, 0, +el.dataset.to, 500); G.audio.coin(); if (id !== 's-pay') G.pop(`+${el.dataset.to} 文`, 'gold'); }, t); t += 450;
      });
      setTimeout(() => {
        G.countUp(document.getElementById('s-money'), o.moneyBefore, o.moneyAfter, 700);
        G.countUp(document.getElementById('s-rep'), o.repBefore, o.repAfter, 700);
        for (let i = 0; i < 4; i++) setTimeout(() => G.audio.coin(), i * 110);
      }, t);
      if (o.unlocks.length) setTimeout(() => { G.celebrate(null, null, 60, true); G.audio.chime(true); G.pop(`${o.unlocks[0].name} 變順手了！`, 'gold'); }, t + 900);
    },
    drawFinal(cv) {
      const S = G.S, x = cv.getContext('2d');
      const saya = S.k && S.k.sayaScore != null, CH = saya ? 260 : 200;
      const dpr = 2; cv.width = 900 * dpr; cv.height = CH * dpr; cv.style.aspectRatio = `900 / ${CH}`; x.scale(dpr, dpr);
      const g0 = x.createLinearGradient(0, 0, 0, CH); g0.addColorStop(0, '#1a1613'); g0.addColorStop(1, '#0d0b09');
      x.fillStyle = g0; x.fillRect(0, 0, 900, CH);
      const polish = { scale: 0, rough: 0, lustre: 1, hamonVis: 1, hadaVis: 1 };
      if (S.pot && S.pot.fire) { cv.width = 500 * 2; cv.height = 240 * 2; cv.style.aspectRatio = '500 / 240'; cv.style.maxWidth = '460px'; cv.style.margin = '0 auto'; G.Pottery.drawFinal(cv); return; }
      if (S.blade === 'baat') {
        [55, 125].forEach((y) => {
          const g = B.geom(150, y, 1000, 26, 0);
          B.draw(x, g, { polish: { scale: 0, rough: 0.04, lustre: 0.8, hamonVis: 0.3, hadaVis: 0.25 } });
          G.Kosh.drawBaat(x, g, S.guardMat || 'brass');
        });
        return;
      }
      const P = G.Blade.P, len = 830, gx = 40 + (1 - P.disp) * 830 * 0.5, gy = (saya ? 70 : 95) - 20 * (P.widK - 1) * P.disp;
      const g = B.geom(gx, gy, len, 58, S.sori * len / 70);
      if (saya) G.Kosh.drawSaya(x, B.geom(gx, gy + 130, len, 58, S.sori * len / 70), S.k.sayaColor);
      const k = S.k || {}, fitted = k.tsukaScore != null;
      B.draw(x, g, { polish, hamon: S.hamon, hada: S.hada, folds: S.folds, mei: fitted ? '' : S.mei });
      if (fitted) G.Kosh.draw(x, g, { habaki: true, seppa1: true, tsuba: true, seppa2: true, tsuka: true }, k);
      if (S.quench && S.quench.crack) {
        const p = g.at(0.6, 1);
        x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + 4, p[1] - 14); x.lineTo(p[0] + 1, p[1] - 22); x.stroke();
      }
    },
    score() {
      const S = G.S, c = S.kawaCarbon, f = S.folds, flow = S.flow || [];
      const has = (id) => flow.includes(id);
      const imp = S.impurity;
      const fl = S.flaws.weld + S.flaws.crack + S.flaws.oxide + S.flaws.burn;
      const hi = S.hamonInfo || { min: 0.3, max: 0.3 };
      const q = S.quench || { soft: 0, hot: 0, crack: false };
      const items = [];
      const add = (cond, it) => { if (cond) items.push(it); };
      add(has('sort'), ['選鋼', S.sortScore >= 0.99 ? '完全正確' : `${Math.round(S.sortScore * 12)} / 12`, S.sortScore, 10]);
      add(has('fold'), ['外層鋼（皮鉄）的碳含量', `${c.toFixed(2)}%（理想約 0.6～0.75）`, 1 - G.clamp(Math.abs(c - 0.67) / 0.3, 0, 1), 15]);
      add(has('fold'), ['折返次數', `${f} 次`, f >= 12 && f <= 16 ? 1 : f < 12 ? f / 12 : Math.max(0, 1 - (f - 16) / 8), 10]);
      add(has('sort'), ['雜質殘留', imp < 0.05 ? '幾乎沒有' : imp < 0.15 ? '少' : '多', 1 - G.clamp(imp * 4, 0, 1), 10]);
      add(has('jiagang'), ['夾鋼構造', S.jiaScore >= 1 ? '鋼在中間，正確' : '疊法有誤', S.jiaScore == null ? 1 : S.jiaScore, 10]);
      add(!(S.pot && S.pot.fire), ['鍛造瑕疵（裂紋、熔接不良、氧化、過燒）', fl < 0.05 ? '無' : fl < 0.25 ? '輕微' : '明顯', 1 - G.clamp(fl * 1.5, 0, 1), 15]);
      add(has('hizukuri'), ['刀形（熱鍛塑形）', '', S.profileScore, has('fold') ? 10 : 25]);
      add(has('tsuchi'), ['刃紋（刃文）', (hi.type ? G.t(hi.type) : '') + (S.clayQuality != null ? `・刃紋顆粒（沸・匂）${S.clayQuality > 0.85 ? '細緻' : S.clayQuality > 0.7 ? '尚可' : '粗'}` : ''), (1 - (hi.min < 0.08 ? 0.5 : 0) - (hi.max > 0.62 ? 0.4 : 0)) * (0.8 + 0.2 * (S.clayQuality == null ? 1 : S.clayQuality)), 10]);
      add(has('yaki'), ['淬火', q.crack ? '淬火裂紋' : q.soft ? '淬火不均' : q.hot ? '過熱' : '良好', q.crack ? 0 : G.clamp(1 - q.soft * 0.12 - q.hot * 0.06, 0, 1), has('fold') ? 15 : 25]);
      add(has('huihuo'), ['回火', S.temper ? `刃口${G.temperColor(S.temper.te).name}・刀背${G.temperColor(S.temper.ts).name}` : '', S.temper ? S.temper.score : 0, 15]);
      add(has('togi'), ['研磨', S.polishMistakes ? `選錯 ${S.polishMistakes} 次` : '完美', G.clamp(1 - S.polishMistakes * 0.15, 0, 1), has('fold') ? 5 : 15]);
      add(has('hushou'), ['開刃範圍', S.kaiScore >= 1 ? '護手前一段不開刃' : '有誤', S.kaiScore == null ? 1 : S.kaiScore, 5]);
      add(has('hushou'), ['護手', { brass: '黃銅', iron: '鐵' }[S.guardMat] || '', S.guardScore == null ? 1 : S.guardScore, 5]);
      add(has('hushou'), ['雙刀配對', S.pair ? `重量差 ${S.pair.dw.toFixed(0)} g・重心差 ${S.pair.db.toFixed(2)} cm` : '', S.pairScore || 0, 15]);
      // 刀裝（拵）：有做才計分
      const k = S.k || {};
      if (k.habakiScore != null) items.push(['刀鎺（鎺）', k.habakiFit >= 0.55 && k.habakiFit <= 0.78 ? '鬆緊剛好' : k.habakiFit < 0.55 ? '偏鬆' : '偏緊', k.habakiScore, 4]);
      if (k.tsubaScore != null) items.push(['刀鐔（鐔）與重心', `刀鐔前 ${k.balance.toFixed(1)} cm`, k.tsubaScore, 4]);
      if (k.tsukaScore != null) {
        items.push(['刀柄（柄）的材料', k.tsukaScore >= 0.99 ? '朴木（朴の木）・魟魚皮（鮫皮）' : '有選錯', k.tsukaScore, 4]);
        items.push(['纏柄（柄巻）', k.makiScore >= 0.85 ? '菱形整齊' : k.makiScore >= 0.6 ? '稍有不齊' : '鬆緊不一', k.makiScore, 4]);
        items.push(['組裝・銷釘（目釘）', k.orderMistakes ? `順序錯 ${k.orderMistakes} 次` : '順序正確', k.assemblyScore, 4]);
      }
      add(has('shito'), ['試刀', S.test ? S.test.results.map((r) => `${r.name}${Math.round(r.score * 100)}`).join('・') : '', S.test ? S.test.score : 0, 15]);
      add(has('kezuri'), ['刀形（研削塑形）', '', S.kezuriScore || 0, 25]);
      if (S.pot && S.pot.fire) {
        const pt = S.pot, f = pt.fire;
        items.push(['選土', pt.clayScore >= 1 ? G.Pottery.CLAYS[pt.clay].name : '選錯土', pt.clayScore, 5]);
        items.push(['練土', pt.bubbles ? `殘留氣泡 ${pt.bubbles}` : '沒有氣泡', 1 - Math.min(1, (pt.bubbles || 0) / 8), 10]);
        items.push(['拉坯（器形）', pt.collapses ? `塌了 ${pt.collapses} 次` : '', pt.throwScore || 0, 25]);
        items.push(['乾燥', pt.dryScore >= 1 ? '陰乾' : '乾燥不當', pt.dryScore == null ? 1 : pt.dryScore, 5]);
        items.push(['施釉', `${G.Pottery.GLAZES[pt.glaze] ? G.Pottery.GLAZES[pt.glaze].name : ''}・${pt.glazeThick < 2 ? '偏薄' : pt.glazeThick <= 3 ? '厚度剛好' : '偏厚'}`, (pt.dipScore || 0) * (pt.glazeScore == null ? 1 : pt.glazeScore), 15]);
        items.push(['窯燒', f.burst ? '爆裂' : f.crack ? '有裂紋' : f.under ? '生燒' : !f.reduced ? '沒有還原' : '良好', f.burst ? 0 : f.crack ? f.score * 0.4 : f.score, 25]);
      }
      if (k.sayaScore != null) items.push(['刀鞘（鞘）', k.carveScore > 0.8 ? '槽挖得平順' : '槽有偏差', k.sayaScore, 5]);
      const wsum = items.reduce((a, it) => a + it[3], 0);
      let total = Math.round(items.reduce((a, it) => a + G.clamp(it[2], 0, 1) * it[3], 0) / wsum * 100);
      if (S.machine) { total = Math.min(total, 85); items.push(['工法', '現代工法（使用機器）：最高 85 分', 0.85, 0]); }
      let grade;
      const pf = S.pot && S.pot.fire;
      if (pf && pf.burst) { total = Math.min(total, 25); grade = '失敗之作——窯裡爆裂'; }
      else if (pf && pf.crack) { total = Math.min(total, 55); grade = total >= 40 ? '有傷的作品' : '鈍作'; }
      else if (q.crack) { total = Math.min(total, 30); grade = '失敗之作——淬火裂紋'; }
      else if (pf) grade = total >= 90 ? '名品' : total >= 75 ? '佳作' : total >= 60 ? '良品' : total >= 40 ? '日用品' : '次品';
      else if (total >= 90) grade = '名刀';
      else if (total >= 75) grade = '利刃';
      else if (total >= 60) grade = '良匠之作';
      else if (total >= 40) grade = '量產品';
      else grade = '鈍刀';
      return { items: items.map((it) => [it[0], it[1], G.clamp(it[2], 0, 1)]), total, grade };
    },
    update() {},
    render(ctx) { benchBg(ctx, 0.7); },
  };
})(window.G);
