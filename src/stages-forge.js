// 在鍛冶場（火床＋金床）進行的工序
(function (G) {
  const R = G.R, ui = G.ui;
  G.STAGES = G.STAGES || {};

  // ---------- 共用：火床與鋼的溫度模擬 ----------
  // 敲打熟練度 0..1：師傅示範時是滿的
  G.hammerSkill = () => G.skill('hammer') * (G.S && G.S.hard ? 0.4 : 1);

  const F = (G.Forge = {
    fire: 900, piece: null, night: 0,
    reset(piece) { this.fire = 920; this.piece = piece; },
    update(dt) {
      const bel = G.holding('bellows', 'Space');
      this.bellows = bel;
      G.audio.setBellows(bel);
      // 設備：爐床等級決定最高溫，風箱等級決定火力穩定度
      const eq = G.Career ? G.Career.equip() : { maxT: 1480, wob: 10 };
      this.t = (this.t || 0) + dt;
      const wob = eq.wob + (G.S && G.S.hard ? 80 : 0); // 沒練過的刀：火候更難掌握
      let target = bel ? eq.maxT + (Math.sin(this.t * 1.7) + Math.sin(this.t * 4.3) * 0.6) * wob : 860;
      this.fire = G.approach(this.fire, target, bel ? 0.5 : 0.16, dt);
      G.audio.setFire(G.clamp((this.fire - 800) / 600, 0, 1));
      const p = this.piece;
      if (p && !p.noSim) {
        if (p.loc === 'fire') p.temp = G.approach(p.temp, this.fire, 0.42, dt);
        else p.temp = G.approach(p.temp, 25, p.cool || 0.03, dt); // 冷卻速度依鋼的厚薄：厚鋼塊慢、薄刀條快
      }
      R.cam.tx = p && p.loc === 'fire' ? -1 : 0;
    },
    env() { return { fire: this.fire, bellows: this.bellows, night: this.night }; },
  });

  // 鎚的揮擊動畫
  const hammer = (G.hammer = {
    t: -1, tx: 0, ty: 0, cb: null,
    swing(tx, ty, cb) { if (this.t >= 0) return false; this.t = 0; this.tx = tx; this.ty = ty; this.cb = cb; return true; },
    update(dt) {
      if (this.t < 0) return;
      const before = this.t;
      this.t += dt;
      if (before < 0.11 && this.t >= 0.11 && this.cb) { const c = this.cb; this.cb = null; c(); }
      if (this.t > 0.32) this.t = -1;
    },
    value() { if (this.t < 0) return 0; return this.t < 0.11 ? (this.t / 0.11) ** 2 : 1 - (this.t - 0.11) / 0.21; },
  });

  // 敲擊的通用效果
  function impact(x, y, temp, power) {
    R.cam.shake = 0.35 * (power || 1);
    G.audio.strike(G.clamp((temp - 600) / 800, 0, 1));
    if (temp > 700) R.spark(x, y, 10 + ((temp - 700) / 30) | 0, temp, 'up');
  }

  // 共用的鍛冶場操作按鈕
  function forgeActions(extra) {
    const p = F.piece;
    return [
      { label: '風箱送風（鞴）', keyLabel: 'Space', hold: 'bellows', sub: '按住' },
      { label: p && p.loc === 'fire' ? '取出到鐵砧（金床）' : '放入爐床（火床）', keyLabel: 'E', key: 'KeyE', onClick: () => G.stage.toggleFire() },
      ...(G.Staff ? G.Staff.sakiteAction() : []),
      ...(G.Staff ? G.Staff.airAction() : []),
      ...(extra || []),
    ];
  }

  function renderForgeScene(ctx, time, drawPiece) {
    const env = F.env();
    R.drawForge(ctx, env, time);
    const lights = drawPiece(ctx) || [];
    R.drawLighting(ctx, env, lights, time);
    drawHeatTag(ctx);
  }

  // 在鋼的正上方顯示火色（不用一直看右上角）
  function drawHeatTag(ctx) {
    const p = F.piece;
    if (!p || p.noSim || p.temp == null) return;
    const { H } = R.size();
    let x, y;
    if (p.loc === 'fire') { const r = R._coalRect; if (!r) return; x = r.x + r.w / 2; y = r.y - H * 0.05; }
    else { const a = R.anvilPos(); x = a.x; y = a.y - H * 0.075; }
    const txt = G.heatText(p.temp), c = G.heatColor(p.temp);
    ctx.save();
    ctx.font = '17px "Hiragino Mincho ProN", "Noto Serif TC", serif';
    const w = ctx.measureText(txt).width + 46, h = 34;
    ctx.fillStyle = 'rgba(14,10,8,0.82)'; R.roundRect(ctx, x - w / 2, y - h / 2, w, h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(216,168,104,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = c[3] > 0 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : '#151210';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = c[3] > 0 ? 12 : 0;
    ctx.beginPath(); ctx.arc(x - w / 2 + 18, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f3e9d8'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x - w / 2 + 34, y + 1);
    ctx.restore();
  }

  // =====================================================
  // 標題
  // =====================================================
  G.STAGES.title = {
    enter() {
      F.reset(null); F.night = 0;
      G.S = null; G.Blade.use('katana');
      ui.title('鍛刀', '');
      ui.objective('');
      ui.actions([]);
      const C = G.Career, d = C.data, cont = C.hasSave() && d.tutorialDone;
      ui.card({
        kicker: '鍛刀',
        title: '鍛刀　—　從一塊鋼到一振名刀',
        body: `<p class="lead">你是一名見習工匠。先在師傅的工房看他示範最難的日本刀（打刀），從選鋼一路做到刀裝；之後開自己的工房，從小刀做起、接訂單、買材料、升級火爐，一步步做到名刀。工房也接陶藝的工作：練土、拉坯、施釉、窯燒。</p>
          <p>每一道工序背後都有它的道理。鍛冶場很暗：溫度不顯示數字，要靠<b>鋼的顏色</b>判斷（右上角可以開關「看火色（色見）補助」）。學到的知識會記在<b>鍛冶筆記（鍛冶帳）</b>（Tab 鍵）裡。</p>
          ${cont ? `<p class="dim">工房存檔：第 ${d.day} 天・${d.money} 文・名聲 ${d.rep}</p>` : ''}
          <p class="dim">建議戴耳機。第一次點擊後會開始播放聲音。　版本 ${G.VERSION}</p>`,
        buttons: [
          { label: d.tutorialDone ? '再看一次師傅示範' : '新手教學：師傅示範（打刀）', primary: !d.tutorialDone, onClick: () => G.newGame('katana', { mode: 'tutorial' }) },
          { label: cont ? '繼續工房' : d.tutorialDone ? '開設工房' : '跳過教學，直接開工房', primary: d.tutorialDone, onClick: () => { d.tutorialDone = true; C.save(); G.goto('workshop'); } },
          { label: '自由練習', onClick: () => G.chooseBlade() },
          ...(cont ? [{ label: '重新開始工房', onClick: () => { if (confirm('確定要清除工房存檔、從第一天重新開始嗎？')) { C.reset(); G.goto('workshop'); } } }] : []),
        ],
        wide: true,
      });
    },
    update(dt) { F.update(dt); },
    render(ctx, time) { renderForgeScene(ctx, time, () => []); },
  };

  // 開始鍛造一把刀。opts.mode：'tutorial'（師傅示範）、'career'（工房訂單）、'free'（自由鍛造）
  G.newGame = function (bladeId, opts) {
    opts = opts || {};
    const blade = G.blade(bladeId || 'katana');
    G.Blade.use(blade.profile || 'katana');
    const grade = opts.grade || 'mid'; // 鋼材等級
    G.S = {
      blade: blade.id, flow: blade.flow, mode: opts.mode || 'free', order: opts.order || null, grade,
      kawaCarbon: blade.material === 'bar' ? 0.75 : blade.material === 'jia' ? 0.8 : 1.25,
      shinCarbon: 0.5, impurity: blade.material === 'tama' ? { low: 0.45, mid: 0.3, high: 0.18 }[grade] : 0.05, sortScore: 0,
      folds: 0, dirs: [], flaws: { weld: 0, crack: 0, oxide: 0, burn: 0 },
      construction: null, profileScore: 0, hamon: null, hamonInfo: null,
      quench: null, sori: 1.5 * G.Blade.P.soriK, polishMistakes: 0, mei: '',
      k: {}, // 刀裝（拵）
      pot: {}, // 陶藝
    };
    G.S.hard = G.S.mode !== 'tutorial' && G.Career ? G.Career.hardOf(blade) : 0;
    G.learned.length = 0;
    if (G.Staff) G.Staff.sakite = false;
    if (G.S.hard) setTimeout(() => ui.toast(`⚠ 你還沒做好過「${G.blade(blade.prereq).name}」。這一把的火候和手感都很難掌握：火會忽大忽小、敲打容易偏、淬火容易失敗。`, 'warn', 7000), 600);
    G.goto(blade.flow[0]);
  };

  // =====================================================
  // 積み沸かし
  // =====================================================
  G.STAGES.tsumi = {
    enter() {
      F.night = 0;
      this.piece = { temp: 25, loc: 'anvil', len: 0.7, coated: false, cool: 0.016 };
      this.weld = 0; this.need = 8;
      this.burnWarned = false;
      F.reset(this.piece);
      ui.title(G.stageTitle('tsumi'), '');
      G.intro('tsumi', () => this.quiz());
      this.setActions();
    },
    quiz() {
      ui.card({
        kicker: '堆疊熔接（積み沸かし）',
        title: '砂鐵精鋼（玉鋼）片已經堆在托板（テコ台）上了。放進爐床（火床）之前，要怎麼處理？',
        body: '<p class="dim">提示：鋼要加熱到約 1300°C 的熔接溫度（沸く），而高溫下的鋼會一直接觸空氣。</p>',
        buttons: [
          { label: 'A　不做處理，直接放進爐床（火床）', onClick: () => this.answer(0) },
          { label: 'B　用濡和紙包好，淋泥漿（泥汁）、撒稻草灰（藁灰）', onClick: () => this.answer(1) },
          { label: 'C　在表面塗一層菜籽油', onClick: () => this.answer(2) },
        ],
      });
    },
    answer(i) {
      if (i === 1) {
        this.piece.coated = true;
        ui.toast('正確。沒有保護的話，鋼的表面在高溫下會氧化成一層氧化皮，鋼片就熔接不上。濡和紙把鋼片包住、不會散開；泥漿（泥汁）和稻草灰（藁灰）隔絕空氣，也像助熔劑一樣讓鋼片表面乾淨、容易熔接。', 'good', 6000);
      } else {
        this.piece.coated = true;
        G.S.flaws.oxide += 0.1;
        ui.toast((i === 0 ? '沒有保護的鋼在高溫下表面會氧化成一層氧化皮，夾在鋼片之間就熔接不上。' : '油在高溫下很快就燒光，擋不住空氣，鋼的表面一樣會氧化成氧化皮，鋼片熔接不上。') + '正確做法是用濡和紙包好，讓鋼片不散開；再淋泥漿（泥汁）、撒稻草灰（藁灰），隔絕空氣並幫助熔接。師傅幫你重新處理了。', 'bad', 7000);
      }
      ui.learn('wara');
      ui.objective('按 E 放入爐床（火床），送風加熱到熔接溫度（沸く）——淡黃到白，取出後在鐵砧（金床）上敲打熔接。');
      this.setActions();
    },
    setActions() {
      ui.actions(forgeActions());
    },
    toggleFire() {
      this.piece.loc = this.piece.loc === 'fire' ? 'anvil' : 'fire';
      this.setActions();
    },
    update(dt) {
      F.update(dt);
      hammer.update(dt);
      const p = this.piece;
      if (p.loc === 'fire' && p.temp > 1390) {
        G.S.kawaCarbon -= 0.06 * dt;
        G.S.flaws.burn += 0.05 * dt;
        if (Math.random() < 0.3) { const h = R.hearthPos(); R.spark(h.x, h.y - 20, 2, 1450, 'burn'); }
        if (!this.burnWarned) { this.burnWarned = true; ui.toast('🔥 鋼噴出星形火花——<b>鋼在燃燒（燃えている）！</b>鋼在燃燒，碳正在流失。快停止送風或取出！', 'bad', 5000); }
      }
      ui.heat(p.temp);
      ui.status([
        ['熔接進度', '■'.repeat(this.weld) + '□'.repeat(Math.max(0, this.need - this.weld))],
        ['保護膜', p.coated ? (this.coatName || '稻草灰（藁灰）・泥漿（泥汁）') : '無', ],
        G.opts.assist ? ['目標', '熔接溫度（沸く），約1250°C 以上'] : null,
      ]);
    },
    pointerDown(x, y) {
      const p = this.piece;
      if (p.loc !== 'anvil') return;
      const a = R.anvilPos();
      hammer.swing(a.x, a.y + 10, () => this.strike());
    },
    strike() {
      const p = this.piece, a = R.anvilPos();
      impact(a.x, a.y + 10, p.temp);
      if (p.temp < 800) {
        G.audio.crack();
        G.S.flaws.crack += 0.08;
        ui.toast('鏘！太冷了，鋼片沒有熔接，反而可能裂開。（暗紅以下不要硬敲）', 'bad');
        ui.learn('ware');
        return;
      }
      if (p.temp < 1230) {
        G.S.flaws.weld += 0.03;
        ui.toast('還沒「熔接溫度（沸く）」——顏色不夠白，鋼片還沒熔接上。', 'warn', 2000);
        return;
      }
      if (Math.random() < 0.3 * (1 - G.hammerSkill())) { ui.toast('敲偏了，這一鎚沒打在正中。（敲打熟練度越高越準）', 'warn', 1400); G.Career && G.Career.skillUp('hammer', 0.3); return; }
      this.weld++;
      { const sc = R.anvilPos(); G.pop(this.weld >= this.need ? '熔接完成！' : '熔接！', this.weld >= this.need ? 'gold' : 'small', sc.x + G.rand(-40, 40), sc.y - 80); }
      G.Career && (G.Career.skillUp('hammer', 1), G.Career.skillUp('fire', 0.6));
      const fw = G.Staff.follow(a.x, a.y + 10, p.temp);
      if (!fw.miss && fw.power > 1 && this.weld < this.need && Math.random() < 0.6) this.weld++;
      p.temp -= 25;
      if (this.weld >= this.need) this.done();
    },
    quickDo(q) { this.piece.coated = true; if (Math.random() > q) G.S.flaws.weld += 0.03; this.weld = this.need; this.done(); },
    done() {
      ui.card({
        kicker: '完成',
        title: '堆疊熔接（積み沸かし）完成',
        body: '<p>鋼片熔接成一整塊了。接下來是折疊鍛打（折り返し鍛錬）。</p>',
        buttons: [{ label: '下一步', primary: true, onClick: () => G.nextStage() }],
      });
    },
    render(ctx, time) {
      renderForgeScene(ctx, time, (c) => drawBilletPiece(c, this.piece));
    },
  };

  G.drawBilletPiece = (ctx, p) => drawBilletPiece(ctx, p);
  G.renderForgeScene = (ctx, t, fn) => renderForgeScene(ctx, t, fn);
  G.forgeActions = (x) => forgeActions(x);
  G.impact = (x, y, t, pw) => impact(x, y, t, pw);

  // 在火床或金床上畫鋼塊，回傳光源
  function drawBilletPiece(ctx, p) {
    if (p.loc === 'fire') {
      const r = R._coalRect || { x: 0, y: 0, w: 100, h: 50 };
      R.drawBillet(ctx, r.x + r.w * 0.5, r.y + r.h * 0.45, p, 0.85, false);
      return [{ x: r.x + r.w / 2, y: r.y, r: 300, t: p.temp }];
    }
    const a = R.anvilPos();
    R.drawBillet(ctx, a.x, a.y + R.size().H * 0.035, p, 1.2, true);
    R.drawHammer(ctx, hammer.t >= 0 ? hammer.tx : a.x, hammer.t >= 0 ? hammer.ty : a.y, hammer.value());
    return [{ x: a.x, y: a.y, r: 380, t: p.temp }];
  }

  // =====================================================
  // 折り返し鍛錬
  // =====================================================
  G.STAGES.fold = {
    enter() {
      F.night = 0;
      this.piece = { temp: 1000, loc: 'anvil', len: 0.75, coated: false, welded: true, weldHits: 0, cool: 0.016 };
      this.dir = '十文字';
      F.reset(this.piece);
      ui.title(G.stageTitle('fold'), '');
      G.intro('fold', () => this.help());
      this.setActions();
    },
    help() {
      ui.objective('敲長到一定長度後按 F 折返。每次折返後：R 撒稻草灰（藁灰） → E 加熱到熔接溫度（沸く） → 先敲幾下讓它熔接。');
    },
    setActions() {
      const p = this.piece, S = G.S;
      ui.actions(
        forgeActions([
          { label: '稻草灰（藁灰）・泥漿（泥汁）', keyLabel: 'R', key: 'KeyR', disabled: p.coated, onClick: () => this.coat() },
          { label: '折疊（折り返し）', keyLabel: 'F', key: 'KeyF', disabled: !(p.loc === 'anvil' && p.len >= 1.4 && p.welded), primary: p.loc === 'anvil' && p.len >= 1.4 && p.welded, onClick: () => this.fold() },
          { label: '同向折疊（一文字）', keyLabel: '1', key: 'Digit1', active: this.dir === '一文字', onClick: () => { this.dir = '一文字'; this.setActions(); } },
          { label: '交叉折疊（十文字）', keyLabel: '2', key: 'Digit2', active: this.dir === '十文字', onClick: () => { this.dir = '十文字'; this.setActions(); } },
          { label: '結束鍛打（鍛錬を終える）', disabled: S.folds < 5 || !p.welded, onClick: () => this.finish(), cls: 'end' },
        ])
      );
    },
    quickDo(q) { this.autoDo(q); },
    // 交給弟子折疊：次數 12～15，熟練度低時容易留下熔接不良
    autoDo(sk) {
      const S = G.S, n = 12 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        S.folds++; S.dirs.push('十文字');
        S.kawaCarbon -= 0.045 + G.rand(-0.004, 0.006);
        S.impurity *= 0.72;
        if (Math.random() < 0.25 * (1 - sk)) S.flaws.weld += 0.03;
      }
      this.finish();
    },
    coat() {
      this.piece.coated = true;
      ui.toast('撒上稻草灰（藁灰）、淋上泥漿（泥汁）。', 'note', 1500);
      this.setActions();
    },
    toggleFire() {
      const p = this.piece;
      if (p.loc === 'anvil' && !p.coated && !p.welded) {
        G.S.flaws.oxide += 0.12;
        ui.toast('沒撒稻草灰（藁灰）、淋泥漿（泥汁）就放進火裡——表面會氧化，層間會留下氧化皮。（下次記得先按 R）', 'bad', 4500);
        ui.learn('wara');
      }
      p.loc = p.loc === 'fire' ? 'anvil' : 'fire';
      this.setActions();
    },
    fold() {
      const p = this.piece, S = G.S;
      if (p.temp < 850) { ui.toast('太冷了，折不動。先回爐床（火床）加熱。', 'warn'); return; }
      S.folds++;
      S.dirs.push(this.dir);
      S.kawaCarbon -= 0.045;
      S.impurity *= 0.72;
      p.len = 0.75; p.welded = false; p.weldHits = 0; p.coated = false;
      G.audio.strike(0.5);
      R.cam.shake = 0.5;
      const layers = Math.pow(2, S.folds);
      G.pop(`${layers.toLocaleString()} 層`, S.folds >= 12 && S.folds <= 15 ? 'gold' : 'small');
      ui.toast(`第 ${S.folds} 次折疊（${this.dir === '一文字' ? '同向' : '交叉'}）——現在約 ${layers.toLocaleString()} 層。`, 'note', 2200);
      if (S.folds === 1) ui.learn('hada');
      if (S.folds === 7) ui.toast('初段鍛打（下鍛え）大致完成。一般會再組合鋼塊進行精段鍛打（上鍛え），外層鋼（皮鉄）總共大約折 12～15 次。', 'note', 5000);
      if (S.folds === 16) ui.toast('已經超過 15 次了。每次加熱都會脫碳，鋼可能會變得太軟。', 'warn', 5000);
      this.setActions();
    },
    finish() {
      const S = G.S;
      const c = S.kawaCarbon;
      let msg;
      if (c > 0.85) msg = '碳含量還偏高，鋼會太硬太脆。通常要再多折幾次。';
      else if (c >= 0.55) msg = '碳含量落在適合外層鋼（皮鉄）的範圍（約 0.6～0.7%）。';
      else msg = '碳流失太多，鋼偏軟，刃口不容易燒硬。';
      ui.card({
        kicker: '鍛打（鍛錬）終了',
        title: `外層鋼（皮鉄）：折返 ${S.folds} 次，約 ${Math.pow(2, S.folds).toLocaleString()} 層`,
        body: `<p>推定碳含量 <b>${c.toFixed(2)}%</b>——${msg}</p><p>芯鋼（心鉄）也由弟子鍛好了（較軟的低碳鋼，折返較少次）。</p>`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    airStrike() {
      const p = this.piece, a = R.anvilPos();
      if (p.loc !== 'anvil' || !p.welded) return;
      impact(a.x + G.rand(-20, 20), a.y + 10, p.temp, 0.5);
      if (p.temp < 850) { if (Math.random() < 0.15) { G.S.flaws.crack += 0.05; ui.toast('空氣鎚在冷鋼上猛敲——出現了細裂。', 'bad', 2000); } return; }
      const before = p.len >= 1.4;
      p.len += 0.045; p.temp -= 3;
      if (!before && p.len >= 1.4) this.setActions();
    },
    update(dt) {
      F.update(dt);
      hammer.update(dt);
      G.Staff.airTick(dt, this);
      const p = this.piece, S = G.S;
      if (p.loc === 'fire' && p.temp > 1250) S.kawaCarbon -= 0.0015 * dt;
      if (p.loc === 'fire' && p.temp > 1390) {
        S.kawaCarbon -= 0.05 * dt; S.flaws.burn += 0.04 * dt;
        if (Math.random() < 0.3) { const h = R.hearthPos(); R.spark(h.x, h.y - 20, 2, 1450, 'burn'); }
        if (!this.burnWarned) { this.burnWarned = true; ui.toast('🔥 鋼在燃燒（燃えている）！鋼在燒，碳正在大量流失。', 'bad', 4000); }
      }
      ui.heat(p.temp);
      const layers = Math.pow(2, S.folds);
      ui.status([
        ['折返次數', `${S.folds} 次`],
        ['層數', layers.toLocaleString()],
        ['推定炭素量', `${S.kawaCarbon.toFixed(2)} %`, ],
        ['長度', '▮'.repeat(Math.round((p.len - 0.7) / 0.1)) + (p.len >= 1.4 ? '　可以折返' : '')],
        ['熔接', p.welded ? '已熔接' : `未熔接（${p.weldHits}/3）`],
        ['保護膜', p.coated ? '有' : '無'],
        S.flaws.crack + S.flaws.oxide + S.flaws.weld > 0.15 ? Object.assign(['瑕疵', '有疑慮'], { warn: true }) : null,
      ]);
    },
    pointerDown() {
      const p = this.piece;
      if (p.loc !== 'anvil') return;
      const a = R.anvilPos();
      hammer.swing(a.x + G.rand(-30, 30), a.y + 10, () => this.strike());
    },
    strike() {
      const p = this.piece, S = G.S, a = R.anvilPos();
      impact(a.x, a.y + 10, p.temp);
      if (p.temp < 800) {
        G.audio.crack();
        if (Math.random() < 0.5) { S.flaws.crack += 0.1; ui.toast('啪——太冷還硬敲，鋼裂了一道細縫（鍛造裂紋（鍛え割れ））。', 'bad'); ui.learn('ware'); }
        else ui.toast('太冷了，鋼幾乎沒有變形。回爐床（火床）加熱吧。', 'warn', 1800);
        return;
      }
      if (!p.welded) {
        if (p.temp >= 1230) {
          p.weldHits++;
          if (p.weldHits >= 3) { p.welded = true; ui.toast('層與層熔接好了，可以開始打長。', 'good', 1800); const ap = R.anvilPos(); G.pop('熔接！', 'small', ap.x, ap.y - 80); }
        } else {
          S.flaws.weld += 0.04;
          ui.toast('折返後要先「熔接加熱（沸かし）」：溫度不夠，層與層沒熔接上。', 'warn', 2200);
        }
        this.setActions();
        return;
      }
      const fw = G.Staff.follow(a.x, a.y + 10, p.temp);
      p.len += (p.temp < 1000 ? 0.03 : 0.07) * fw.power;
      G.Career && G.Career.skillUp('hammer', 0.3);
      p.temp -= 12;
      if (p.len >= 1.4 && p.len < 1.48) ui.toast('夠長了——用鏨子（鏨）切出切口，按 F 折返。', 'note', 1800);
      this.setActions();
    },
    render(ctx, time) {
      this.piece.cut = this.piece.len >= 1.4 && this.piece.welded;
      renderForgeScene(ctx, time, (c) => drawBilletPiece(c, this.piece));
    },
  };

  // =====================================================
  // 素延べ・火造り（塑形）
  // =====================================================
  const NSEG = 36;
  // 目標長度與寬度依刀型（G.Blade.P）而定；初始長度讓鋼條面積剛好夠用
  let TARGET_LEN = 0.6, BASE = 0.27;
  const WSCALE = 0.065;    // 寬度 1.0 對應的畫面高度比例
  function targetW(u) { return Math.min(0.95, G.Blade.widthAt(u) * 0.62 * G.Blade.P.hizuW); }
  function tipK(u) { const T = G.Blade.TIP; return u > T ? Math.sqrt(Math.max(0, 1 - ((u - T) / (1 - T)) ** 2)) : 1; }
  function setupTargets() {
    TARGET_LEN = 0.6 * G.Blade.P.disp;
    let m = 0; for (let k = 0; k < 100; k++) { const u = (k + 0.5) / 100; m += targetW(u) * tipK(u); }
    BASE = TARGET_LEN * (m / 100) * 1.02;
  }
  G.hizukuriTarget = () => TARGET_LEN;
  const isJp = () => G.curBlade().profile !== 'baat';

  G.STAGES.hizukuri = {
    enter() {
      F.night = 0;
      this.piece = { temp: 1000, loc: 'anvil', cool: 0.03 };
      this.w = new Array(NSEG).fill(1);
      this.kissaki = false; this.hits = 0; this.quick = null;
      this.hotWarned = false;
      F.reset(this.piece);
      setupTargets();
      ui.title(G.stageTitle('hizukuri'), '');
      G.intro('hizukuri', () => ui.objective('點擊鋼條上比粉筆輪廓寬的地方敲打。溫度宜在櫻桃紅～橙（約 750～1100°C）。'));
      this.setActions();
    },
    setActions() {
      const len = this.length();
      ui.actions(forgeActions([
        { label: isJp() ? '切出刀尖（切っ先）' : '打出刀尖', keyLabel: 'K', key: 'KeyK', disabled: this.kissaki || len < TARGET_LEN * 0.93 || this.piece.loc !== 'anvil', onClick: () => this.cutTip() },
        { label: '塑形完成', id: 'done', primary: this.kissaki, disabled: !this.kissaki, onClick: () => this.finish() },
      ]));
    },
    toggleFire() { this.piece.loc = this.piece.loc === 'fire' ? 'anvil' : 'fire'; this.setActions(); },
    segLens() { return this.w.map((w) => (BASE / NSEG) / w); },
    length() { return this.segLens().reduce((a, b) => a + b, 0); },
    layout() {
      const { W, H } = R.size(), a = R.anvilPos(), lens = this.segLens();
      const total = lens.reduce((x, y) => x + y, 0);
      const x0 = a.x - TARGET_LEN * W * 0.38;
      return { x0, y: a.y + H * 0.018, lens, total, W, H };
    },
    pointerDown(x) {
      if (this.piece.loc !== 'anvil') return;
      const L = this.layout();
      let acc = L.x0, idx = -1;
      for (let i = 0; i < NSEG; i++) { const l = L.lens[i] * L.W; if (x >= acc && x < acc + l) { idx = i; break; } acc += l; }
      if (idx < 0) return;
      hammer.swing(x, L.y + 10, () => this.strike(idx, x, L.y));
    },
    strike(i, x, y) {
      const p = this.piece, S = G.S;
      impact(x, y + 10, p.temp, 0.6);
      this.hits++;
      if (p.temp < 700) {
        G.audio.crack();
        if (Math.random() < 0.4) { S.flaws.crack += 0.08; ui.toast('太冷了，刃側出現細裂。', 'bad'); }
        else ui.toast('太冷，敲不動。', 'warn', 1500);
        return;
      }
      if (p.temp > 1150 && !this.hotWarned) { this.hotWarned = true; ui.toast('熱鍛塑形（火造り）的溫度不必那麼高：過熱會脫碳、晶粒變粗。', 'warn', 3500); }
      if (p.temp > 1150) S.kawaCarbon -= 0.004;
      const sk = G.hammerSkill();
      if (Math.random() < 0.4 * (1 - sk)) i = G.clamp(i + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.3 ? 2 : 1), 0, NSEG - 1); // 落點偏移
      let k = Math.pow((p.temp > 900 ? 0.9 : 0.94) - 0.03 * sk, 1 / G.Blade.P.disp);
      if (!this._air) { G.Career && G.Career.skillUp('hammer', 0.4); const fw = G.Staff.follow(x, y + 10, p.temp); k = Math.pow(k, fw.power); }
      for (let j = -1; j <= 1; j++) {
        const n = i + j; if (n < 0 || n >= NSEG) continue;
        this.w[n] = Math.max(0.12, this.w[n] * (j === 0 ? k : 1 - (1 - k) * 0.4));
      }
      p.temp -= 8;
      if (!this.shapeHit && this.score() > 0.8) { this.shapeHit = true; G.pop('刀形對了！', 'gold'); G.audio.chime(); }
      this.setActions();
    },
    cutTip() {
      this.kissaki = true;
      G.audio.crack();
      ui.toast(isJp() ? '用鏨子（鏨）把前端斜切下來，再敲出刀尖（切っ先）的形狀。' : '把前端的刀背斜斜敲下去，收成八斬刀的刀尖。', 'note', 2500);
      this.setActions();
    },
    score() {
      const L = this.layout();
      const total = L.total;
      let err = 0, n = 0, acc = 0, seg = 0;
      for (let k = 0; k < 60; k++) {
        const u = (k + 0.5) / 60; const pos = u * TARGET_LEN;
        while (seg < NSEG - 1 && acc + L.lens[seg] < pos) { acc += L.lens[seg]; seg++; }
        const w = pos > total ? 0 : this.w[seg] * (this.kissaki ? tipK(u) : 1);
        err += Math.abs(w - targetW(u) * tipK(u)); n++;
      }
      const lenErr = Math.abs(total - TARGET_LEN) / TARGET_LEN;
      return G.clamp(1 - (err / n) * 2.2 - lenErr * 1.5, 0, 1);
    },
    quickDo(q) { this.quick = q * G.rand(0.92, 1); this.kissaki = true; this.finish(); },
    finish() {
      const sc = this.quick != null ? this.quick : this.score();
      G.S.profileScore = sc;
      ui.learn('hizukuri', true);
      ui.card({
        kicker: '熱鍛塑形（火造り）完成',
        title: '刀形打出來了',
        body: `<p>輪廓吻合度：<b>${Math.round(sc * 100)}</b> / 100</p><p>${sc > 0.75 ? '身幅與長度都很接近設計。' : sc > 0.5 ? '形狀大致成形，但有些地方寬窄不均，之後的粗整形（鍛冶押し）要多削一些。' : '形狀差距不小，需要大量研削修正，刀身會變薄。'}</p>${G.nextId() === 'tsuchi' ? '<p class="dim">接著鍛冶師會用鏟和銼刀整形（粗整形），讓表面平整，以便塗燒刃土（焼刃土）。</p>' : ''}`,
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
      });
    },
    airStrike() {
      if (this.piece.loc !== 'anvil') return;
      const L = this.layout(), x = G.input.mx;
      let acc = L.x0, idx = -1;
      for (let i = 0; i < NSEG; i++) { const l = L.lens[i] * L.W; if (x >= acc && x < acc + l) { idx = i; break; } acc += l; }
      if (idx < 0) return;
      this._air = true;
      this.strike(G.clamp(idx + ((Math.random() * 3) | 0) - 1, 0, NSEG - 1), x, L.y); // 空氣鎚落點粗
      this._air = false;
    },
    update(dt) {
      F.update(dt);
      hammer.update(dt);
      G.Staff.airTick(dt, this);
      ui.heat(this.piece.temp);
      const len = this.length();
      ui.status([
        ['長度', `${Math.round((len / TARGET_LEN) * 100)}%`],
        [isJp() ? '刀尖（切っ先）' : '刀尖', this.kissaki ? '已完成' : '未'],
        ['輪廓吻合', `${Math.round(this.score() * 100)}`],
      ]);
    },
    render(ctx, time) {
      renderForgeScene(ctx, time, (c) => this.drawBar(c));
    },
    drawBar(ctx) {
      const p = this.piece;
      const col = (k) => {
        const hc = G.heatColor(p.temp), d = [44, 40, 37];
        return `rgb(${(d[0] * (1 - hc[3]) + hc[0] * hc[3] * k) | 0},${(d[1] * (1 - hc[3]) + hc[1] * hc[3] * k) | 0},${(d[2] * (1 - hc[3]) + hc[2] * hc[3] * k) | 0})`;
      };
      if (p.loc === 'fire') {
        const r = R._coalRect || { x: 0, y: 0, w: 100, h: 50 };
        ctx.fillStyle = col(1);
        ctx.fillRect(r.x + r.w * 0.15, r.y + r.h * 0.4, r.w * 0.7, r.h * 0.12);
        R.drawTongs(ctx, r.x + r.w * 0.15, r.y + r.h * 0.46);
        return [{ x: r.x + r.w / 2, y: r.y, r: 300, t: p.temp }];
      }
      const L = this.layout(), Hh = L.H * WSCALE;
      // 鋼條
      ctx.beginPath(); ctx.moveTo(L.x0, L.y);
      let acc = L.x0;
      const pts = [];
      for (let i = 0; i < NSEG; i++) { const l = L.lens[i] * L.W; pts.push([acc, acc + l, this.w[i]]); acc += l; }
      const end = acc;
      ctx.lineTo(end, L.y);
      for (let i = NSEG - 1; i >= 0; i--) {
        let w = pts[i][2];
        const u = (pts[i][0] - L.x0) / (end - L.x0);
        if (this.kissaki) w *= tipK(u);
        ctx.lineTo(pts[i][1], L.y + w * Hh); ctx.lineTo(pts[i][0], L.y + w * Hh);
      }
      ctx.closePath();
      ctx.fillStyle = col(1); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      // 厚度側面
      ctx.fillStyle = col(0.7); ctx.fillRect(L.x0, L.y - 5, end - L.x0, 5);
      // 粉筆輪廓（目標）：畫在鋼條上面，還沒敲到的地方也看得到
      ctx.save();
      ctx.setLineDash([7, 5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 3; ctx.strokeStyle = 'rgba(245,240,225,0.9)';
      ctx.beginPath();
      for (let k = 0; k <= 80; k++) { const u = k / 80, x = L.x0 + u * TARGET_LEN * L.W; let w = targetW(u) * tipK(u); ctx.lineTo(x, L.y + w * Hh); }
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L.x0, L.y); ctx.lineTo(L.x0 + TARGET_LEN * L.W, L.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      R.drawTongs(ctx, L.x0 + 4, L.y + Hh * 0.3);
      R.drawHammer(ctx, hammer.t >= 0 ? hammer.tx : (L.x0 + end) / 2, hammer.t >= 0 ? hammer.ty : L.y, hammer.value());
      return [{ x: (L.x0 + end) / 2, y: L.y, r: 420, t: p.temp }];
    },
  };

  // =====================================================
  // 焼き入れ
  // =====================================================
  const NT = 10;
  G.STAGES.yaki = {
    enter() {
      F.night = 1;
      this.piece = { temp: 25, loc: 'fire', noSim: true };
      this.temps = new Array(NT).fill(30);
      this.pos = 0;   // 刀在火中的位移 -1..1
      this.phase = 'heat'; this.moved = false;
      F.reset(this.piece);
      F.fire = 820;
      R.cam.tx = -1; R.cam.x = -1;
      ui.title(G.stageTitle('yaki'), '');
      G.intro('yaki', () => ui.objective('均勻加熱整把刀（約 750～800°C，明亮的紅）。全長顏色一致時按 Q 入水。'));
      ui.actions([
        { label: '風箱送風（鞴）', keyLabel: 'Space', hold: 'bellows', sub: '按住' },
        { label: '入水！', keyLabel: 'Q', key: 'KeyQ', primary: true, onClick: () => this.quench() },
      ]);
    },
    update(dt) {
      if (this.phase !== 'heat') { this.updateReveal(dt); return; }
      F.update(dt);
      R.cam.tx = -1;
      // A/D 或滑鼠控制刀的位置
      const { W } = R.size();
      if (G.input.keys.KeyA) this.pos -= dt * 1.2;
      if (G.input.keys.KeyD) this.pos += dt * 1.2;
      this.pos = G.clamp(this.pos, -1, 1);
      if (Math.abs(this.pos) > 0.4) this.moved = true;
      for (let i = 0; i < NT; i++) {
        const segPos = (i / (NT - 1)) * 2 - 1 + this.pos * 1.2; // 相對火心
        const hf = Math.exp(-(segPos * segPos) / 0.35);
        const target = 30 + (F.fire - 30) * (0.25 + 0.75 * hf);
        this.temps[i] = G.approach(this.temps[i], target, 0.12 + 0.25 * hf, dt);
      }
      const mn = Math.min(...this.temps), mx = Math.max(...this.temps);
      const avg = this.temps.reduce((a, b) => a + b, 0) / NT;
      ui.heat(avg, '刀身平均');
      ui.status([
        ['最低', G.opts.assist ? `${G.heatName(mn)}` : '—'],
        ['最高', G.opts.assist ? `${G.heatName(mx)}` : '—'],
        ['溫差', G.opts.assist ? `約 ${Math.round(mx - mn)}°C` : '—', ],
      ]);
    },
    pointerMove(x) {
      if (this.phase !== 'heat') return;
      const { W } = R.size();
      this.pos = G.clamp((x / W - 0.5) * 2.4, -1, 1);
    },
    quickDo(q) { this.temps = this.temps.map(() => 780 + (Math.random() - 0.5) * 140 * (1 - q)); this.quench(); },
    quench() {
      if (this.phase !== 'heat') return;
      this.phase = 'quench';
      this.t = 0;
      const S = G.S, T = this.temps;
      const fs = G.skill('fire'), hd = S.hard || 0; // 看火熟練度：容許範圍更寬；沒練過的刀：更窄
      const soft = T.filter((t) => t < 730 - fs * 25 + hd * 35).length;
      const hot = T.filter((t) => t > 880 + fs * 25 - hd * 45).length;
      const max = Math.max(...T);
      const crack = max > 960 + fs * 30 - hd * 45 || (hot >= 3 && Math.random() < 0.5 - fs * 0.3 + hd * 0.2) || (S.flaws.crack > 0.25 && Math.random() < 0.5) || (hd && Math.random() < 0.12);
      G.Career && G.Career.skillUp('fire', !crack && !soft && !hot ? 25 : 8);
      const hi = S.hamonInfo || { mean: 0.3 };
      S.quench = { temps: T.slice(), soft, hot, crack, max };
      // 反り：燒硬的比例越高越彎（約 1.0～2.6cm）
      S.sori = G.clamp(0.9 + hi.mean * 2.4 * (1 - soft / NT), 0.6, 2.8) * G.Blade.P.soriK;
      G.audio.hiss();
      G.audio.setBellows(false);
      const { W, H } = R.size();
      R.steam(W / 2, H * 0.75, 40);
      R.cam.shake = 0.6;
      ui.actions([]);
      ui.heat(null);
    },
    updateReveal(dt) {
      this.t += dt;
      if (this.phase === 'quench' && this.t > 2.2) { this.phase = 'reveal'; this.t = 0; }
      if (this.phase === 'reveal' && this.t > 3.6 && !this.shown) { this.shown = true; this.result(); }
    },
    result() {
      const q = G.S.quench, S = G.S;
      const lines = [];
      if (q.crack) lines.push('<p class="bad">⚠ 入水的瞬間傳出「キン」的一聲——<b>淬火裂紋（焼き割れ）</b>。刃口出現裂痕。溫度太高或鋼裡有隱藏的裂縫時容易發生。</p>');
      if (q.soft) lines.push(`<p class="warn">有 ${q.soft} 段溫度不夠（低於約 730°C），那些地方<b>沒有淬硬（焼きが入らない）</b>（沒有燒硬）。</p>`);
      if (q.hot && !q.crack) lines.push(`<p class="warn">有 ${q.hot} 段過熱，晶粒會變粗，刃紋（刃文）的沸會變得粗大。</p>`);
      if (!q.crack && !q.soft && !q.hot) { lines.push('<p class="good">加熱均勻，溫度恰到好處。刃口確實燒硬了。</p>'); G.pop('淬火成功！', 'gold'); G.audio.chime(); }
      if (G.Blade.P.soriK > 0.5) lines.push(`<p>刀身產生了約 <b>${S.sori.toFixed(1)} cm</b> 的弧度（反り）。</p>`);
      else if (G.nextId() === 'huihuo') lines.push('<p>整把刀都淬硬了——現在它硬得像玻璃，也脆得像玻璃。下一步要回火。</p>');
      const jp = G.Blade.P.soriK > 0.5; if (jp) { ui.learn('sori'); ui.learn('aitori'); }
      ui.card({
        kicker: '淬火（焼き入れ）',
        title: q.crack ? '淬火裂紋（焼き割れ）……' : isJp() ? '焼きが入った' : '淬硬了',
        body: lines.join('') + (jp ? ui.knowHtml(['sori', 'aitori']) : ''),
        buttons: [{ label: G.nextLabel(), primary: true, onClick: () => G.nextStage() }],
        wide: true,
      });
    },
    render(ctx, time) {
      if (this.phase === 'heat' || (this.phase === 'quench' && this.t < 0.3)) {
        renderForgeScene(ctx, time, (c) => this.drawInFire(c));
        return;
      }
      // 入水之後：近景看反り出現
      const { W, H } = R.size();
      ctx.fillStyle = '#0b0a0a'; ctx.fillRect(0, 0, W, H);
      R.drawBench(ctx);
      ctx.fillStyle = 'rgba(0,0,10,0.55)'; ctx.fillRect(0, 0, W, H);
      const S = G.S;
      let sori;
      if (this.phase === 'quench') { const k = this.t / 2.2; sori = k < 0.3 ? -0.4 * (k / 0.3) : G.lerp(-0.4, S.sori * 0.6, (k - 0.3) / 0.7); }
      else sori = G.lerp(S.sori * 0.6, S.sori, G.smooth(0, 1.5, this.t));
      const g = G.Blade.geom(W * 0.06, H * 0.48, W * 0.88, H * 0.11, sori * (W * 0.88) / 70);
      G.Blade.draw(ctx, g, { polish: { scale: 1, rough: 1, lustre: 0, hamonVis: 0, hadaVis: 0 }, clay: this.phase === 'quench' ? G.S.clay : null, temps: this.phase === 'quench' ? this.temps.map((t) => t * Math.max(0, 1 - this.t * 1.5)) : null });
      ctx.fillStyle = 'rgba(220,220,230,0.8)'; ctx.font = '15px "Hiragino Mincho ProN", serif';
      ctx.fillText(G.Blade.P.soriK < 0.5 ? (this.phase === 'quench' ? '嘶——' : '整把刀淬硬了。') : this.phase === 'quench' ? '先往刃的方向彎（反向彎曲（下反り））……' : '……接著翻轉，產生弧度（反り）。', W * 0.06, H * 0.3);
      R.vignette(ctx, 0.6);
    },
    drawInFire(ctx) {
      const r = R._coalRect || { x: 0, y: 0, w: 100, h: 50 };
      const cx = r.x + r.w / 2;
      const len = r.w * 1.5, x0 = cx - len / 2 + this.pos * r.w * 0.55;
      const g = G.Blade.geom(x0, r.y + r.h * 0.35, len, r.h * 0.22, 0);
      G.Blade.draw(ctx, g, { polish: { scale: 1, rough: 1, lustre: 0, hamonVis: 0, hadaVis: 0 }, clay: G.S.clay, temps: this.temps });
      R.drawTongs(ctx, x0 + 6, r.y + r.h * 0.42);
      const avg = this.temps.reduce((a, b) => a + b, 0) / NT;
      return [{ x: cx, y: r.y, r: 260, t: avg }];
    },
  };
})(window.G);
