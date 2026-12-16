// 工房（生涯模式）：天數、金錢、名聲、庫存、設備、熟練度、訂單。存在 localStorage
(function (G) {
  const ui = G.ui;
  const KEY = 'forge-game.save.v1';
  const C = (G.Career = {});

  C.PRICE = { clay: 30, bar: 40, tama_low: 120, tama_mid: 220, tama_high: 380, jia: 160 };
  C.UPGRADE = {
    forge: [null, { lv: 2, cost: 600, name: '改良爐床', desc: '最高溫約 1400°C，熔接容易多了。' }, { lv: 3, cost: 1800, name: '大火床', desc: '最高溫約 1480°C，白熱也不費力。' }],
    bellows: [null, { lv: 2, cost: 400, name: '箱式風箱', desc: '火力比皮囊穩定得多。' }, { lv: 3, cost: 1200, name: '大型箱式風箱', desc: '火力幾乎不會忽大忽小。' }],
  };
  const FORGE_NAME = ['', '小土爐', '改良爐床', '大火床'], BELLOWS_NAME = ['', '皮囊風箱', '箱式風箱', '大型箱式風箱'];
  const MATERIAL_NAME = { clay: '陶土・瓷土（一份）', bar: '現成鋼條', tama_low: '雜鋼', tama_mid: '玉鋼（二級）', tama_high: '玉鋼（一級）', jia: '熟鐵＋高碳鋼（一對份）' };
  const TIER_REP = { chawan: 5, kabin: 7, seiji: 10, repair: 2, kogatana: 5, hocho: 5, tanto: 7, baat: 9, katana: 12 };

  const CLIENTS = [
    { id: 'farmer', name: '農夫', blades: ['kogatana', 'repair'], want: '耐用就好，別太貴。', min: 40, payK: 0.85 },
    { id: 'housewife', name: '主婦', blades: ['hocho', 'repair'], want: '好切、好磨，天天用的刀。', min: 45, payK: 0.9 },
    { id: 'cook', name: '料理人', blades: ['hocho', 'kogatana', 'tanto'], want: '要鋒利：淬火要均勻，不能有沒燒硬的地方。', min: 55, payK: 1.1, req: 'quench' },
    { id: 'kungfu', name: '武館師傅', blades: ['baat'], want: '兩把一定要配得一樣，左右手才同步。', min: 55, payK: 1.1, req: 'pair' },
    { id: 'samurai', name: '武士', blades: ['tanto', 'katana'], want: '絕對不能有裂紋。', min: 60, payK: 1.2, req: 'nocrack' },
    { id: 'chajin', name: '茶人', blades: ['chawan', 'seiji'], want: '茶碗要拿在手裡順手，釉色要有味道。', min: 55, payK: 1.15 },
    { id: 'ryotei', name: '料理店', blades: ['chawan'], want: '要一批耐用的碗，不能有裂。', min: 45, payK: 0.95, req: 'nocrack' },
    { id: 'kado', name: '花道家', blades: ['kabin'], want: '花瓶的形要挺，不能塌。', min: 55, payK: 1.15 },
    { id: 'collector', name: '收藏家', blades: ['tanto', 'baat', 'katana', 'seiji', 'kabin'], want: '只收高品質、完全手工的作品。', min: 78, payK: 1.6, req: 'hand' },
  ];
  const REQ_TEXT = { quench: '淬火均勻', pair: '雙刀配對', nocrack: '無裂紋', hand: '完全手工（不用機器）' };

  function fresh() {
    return {
      v: 1, day: 1, money: 300, rep: 0, tutorialDone: false, forge: 1, bellows: 1,
      skills: { hammer: 10, fire: 10, polish: 10, clay: 10, throw: 10 }, inv: { clay: 1, bar: 1, tama_low: 0, tama_mid: 0, tama_high: 0, jia: 0 },
      orders: [], active: null, seenTut: {}, made: 0, history: [],
      apprentices: [], machines: { airHammer: false, grinder: false }, mastery: {}, ach: {}, streak: 0, seenItems: {}, learnedItems: {},
    };
  }
  C.load = function () {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) {
      const f = fresh(); C.data = Object.assign(f, d);
      ['skills', 'inv', 'machines', 'mastery'].forEach((k) => (C.data[k] = Object.assign(fresh()[k], d[k])));
      delete C.data.inv.charcoal; delete C.data.inv.wood;
      return true;
    } } catch (e) { /* 沒有存檔 */ }
    C.data = fresh(); return false;
  };
  C.save = function () { try { localStorage.setItem(KEY, JSON.stringify(C.data)); } catch (e) { /* 無法存檔時忽略 */ } };
  C.hasSave = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  C.reset = function () { const seen = C.data.seenTut, tut = C.data.tutorialDone; C.data = fresh(); C.data.tutorialDone = tut; C.data.seenTut = seen; C.save(); };
  C.load();

  // ---------- 設備與熟練度 ----------
  C.equip = function () {
    if (!G.S || G.S.mode === 'tutorial') return { maxT: 1480, wob: 10 };
    return { maxT: [0, 1300, 1400, 1480][C.data.forge], wob: [0, 90, 45, 15][C.data.bellows] };
  };
  C.SKILL = {
    hammer: { name: '敲打', up: '落點更準、每一鎚更有效、熔接更不會失手。' },
    fire: { name: '看火', up: '不開補助也看得出火色，淬火更不容易裂、更容易燒硬。' },
    polish: { name: '研磨', up: '研磨更快，選錯砥石時更早想起正確的順序。' },
    throw: { name: '拉坯', up: '定心更快、坯體更不容易晃，練土的節奏也更穩。' },
    clay: { name: '塗土', up: '燒刃土塗得更勻，刃紋的顆粒（沸・匂）更細緻，鑑定時刃紋分數更高。' },
  };
  C.skillUp = function (k, amt) {
    if (!G.S || G.S.mode === 'tutorial') return;
    const before = Math.floor(C.data.skills[k] / 20);
    C.data.skills[k] = Math.min(100, C.data.skills[k] + amt * 0.12);
    if (Math.floor(C.data.skills[k] / 20) > before) ui.toast(`${C.SKILL[k].name}熟練度提升到 <b>Lv ${C.level(k)}</b>：${C.SKILL[k].up}`, 'good', 3500);
  };
  // 熟練度 0..1：師傅示範時是滿的；自由鍛造也用工房的熟練度
  G.skill = (k) => (G.S && G.S.mode === 'tutorial' ? 1 : C.data.skills[k] / 100);
  C.level = (k) => Math.floor(C.data.skills[k] / 20) + 1;
  C.unlocked = (b) => b.enabled; // 每一種都能做
  // 做出 70 分以上就算「做好過」；做好前一種，下一種就順手了
  C.learned = (id) => !!(C.data.learnedItems || {})[id];
  C.ready = (b) => !b.prereq || C.learned(b.prereq) || C.learned(b.id);
  C.hardOf = (b) => (C.ready(b) ? 0 : 1);
  C.learn = function (id) {
    const d = C.data; d.learnedItems = d.learnedItems || {};
    if (d.learnedItems[id]) return [];
    const before = G.BLADES.filter((x) => x.flow && C.ready(x)).map((x) => x.id);
    d.learnedItems[id] = d.day; C.save();
    return G.BLADES.filter((x) => x.flow && !x.orderOnly && C.ready(x) && !before.includes(x.id));
  };
  // 各條路線上下一個還不順手的
  C.nextChallenges = () => G.BLADES.filter((x) => x.enabled && x.flow && !x.orderOnly && !C.ready(x) && C.ready(G.blade(x.prereq)));


  // ---------- 工序熟練：做得好 3 次後可以憑經驗快速完成 ----------
  const QUALITY = {
    hizukuri: (S) => S.profileScore, kezuri: (S) => S.kezuriScore, sort: (S) => S.sortScore,
    yaki: (S) => (S.quench && !S.quench.crack && !S.quench.soft ? 1 : 0), togi: (S) => (S.polishMistakes ? 0.5 : 1),
    tsumi: (S) => 1 - (S.flaws.weld + S.flaws.crack + S.flaws.oxide) * 2, jiagang: (S) => (S.jiaScore || 0) - S.flaws.weld * 2,
    fold: (S) => 1 - Math.abs(S.kawaCarbon - 0.67) / 0.3, huihuo: (S) => S.temper && S.temper.score,
    neri: (S) => (S.pot.bubbles === 0 ? 1 : 0.5), rokuro: (S) => S.pot.throwScore, yuyaku: (S) => S.pot.dipScore, kama: (S) => S.pot.fire && S.pot.fire.score,
    tsuchi: (S) => (S.hamonInfo && S.hamonInfo.min >= 0.08 && S.hamonInfo.max <= 0.62 ? 1 : 0.4), shito: (S) => S.test && S.test.score,
  };
  const QUICK_SKILL = { neri: 'throw', rokuro: 'throw', yuyaku: 'throw', kama: 'fire', hizukuri: 'hammer', tsumi: 'hammer', jiagang: 'hammer', fold: 'hammer', sort: 'fire', yaki: 'fire', huihuo: 'fire', togi: 'polish', kezuri: 'polish', tsuchi: 'clay', shito: 'hammer' };
  C.MASTER_N = 3;
  C.noteStage = function (id) {
    const S = G.S;
    if (!S || S.mode !== 'career' || !QUALITY[id] || (S.quickDone && S.quickDone[id])) return;
    const q = QUALITY[id](S);
    if (q == null || q < 0.75) return;
    const m = C.data.mastery, before = m[id] || 0;
    m[id] = before + 1;
    if (before + 1 === C.MASTER_N) G.pop(`「${G.stageName(id)}」熟練了！`, 'gold');
    if (before + 1 === C.MASTER_N) ui.toast(`「${G.stageName(id)}」已經做得很熟了：之後可以選擇<b>憑經驗快速完成</b>。`, 'good', 4500);
    C.save();
  };
  C.canQuick = (id) => G.S && G.S.mode === 'career' && (C.data.mastery[id] || 0) >= C.MASTER_N && !!(G.STAGES[id] && G.STAGES[id].quickDo);
  C.quickQ = (id) => 0.72 + 0.23 * G.skill(QUICK_SKILL[id] || 'hammer');
  C.quick = function (id) {
    G.S.quickDone = G.S.quickDone || {}; G.S.quickDone[id] = true;
    G.STAGES[id].quickDo(C.quickQ(id));
  };

  // ---------- 訂單 ----------
  C.genOrders = function () {
    const d = C.data, avail = G.BLADES.filter((b) => C.unlocked(b) && b.flow);
    const out = [];
    for (let i = 0; i < 3; i++) {
      // 越高級的刀越常出現
      const pool = [];
      avail.forEach((b) => { const w = C.ready(b) ? 3 : C.ready(G.blade(b.prereq)) ? 1 : 0.3; for (let n = 0; n < w * 2; n++) if (n >= 1 || Math.random() < w * 2) pool.push(b); });
      const blade = pool[(Math.random() * pool.length) | 0];
      const cs = CLIENTS.filter((c) => c.blades.includes(blade.id));
      const cl = cs[(Math.random() * cs.length) | 0];
      out.push({
        id: d.day * 10 + i, client: cl.id, blade: blade.id, min: cl.min, req: cl.req || null,
        pay: Math.round(blade.basePay * cl.payK * G.rand(0.9, 1.15) / 10) * 10,
        deadline: d.day + blade.days + 2 + ((Math.random() * 3) | 0),
      });
    }
    d.orders = out;
  };
  const client = (id) => CLIENTS.find((c) => c.id === id);
  C.materialOk = function (b) {
    const inv = C.data.inv, q = b.matQty || 1;
    if (!b.material) return true;
    if (b.material === 'tama') return inv.tama_low >= q || inv.tama_mid >= q || inv.tama_high >= q;
    return inv[b.material] >= q;
  };

  C.accept = function (o, sure) {
    const b = G.blade(o.blade);
    if (!sure && !C.ready(b)) {
      ui.card({
        kicker: '挑戰', title: `你還沒做好過「${G.blade(b.prereq).name}」`,
        body: `<p>「${b.name}」需要的火候和手感，要先在「${G.blade(b.prereq).name}」上練熟才掌握得住。現在硬做的話：火會忽大忽小、敲打容易偏、淬火也更容易失敗或裂開——材料費可能就白花了。</p><p class="dim">建議先接「${G.blade(b.prereq).name}」的單，做出 70 分以上，這一種就會變順手。</p>`,
        buttons: [{ label: '還是要挑戰', onClick: () => C.accept(o, true) }, { label: '先不要', primary: true, onClick: () => G.STAGES.workshop.show() }],
      });
      return;
    }
    if (!C.materialOk(b)) { ui.toast(`材料不夠：需要「${b.material === 'tama' ? '玉鋼或雜鋼（同一等級）' : MATERIAL_NAME[b.material]}」×${b.matQty || 1}。先到採購買。`, 'warn', 3000); return; }
    const start = (grade) => {
      const key = b.material === 'tama' ? 'tama_' + grade : b.material;
      if (key) C.data.inv[key] -= b.matQty || 1;
      C.data.active = o; C.data.orders = C.data.orders.filter((x) => x !== o);
      C.save();
      G.newGame(b.id, { mode: 'career', order: o, grade });
    };
    if (b.material !== 'tama') { start('mid'); return; }
    const inv = C.data.inv, opts = ['high', 'mid', 'low'].filter((g) => inv['tama_' + g] >= (b.matQty || 1));
    if (opts.length === 1) { start(opts[0]); return; }
    ui.card({
      kicker: '選擇鋼材', title: '這把用哪一種鋼？',
      body: '<p class="dim">等級越高，選鋼時夾渣的鋼片越少。</p>',
      buttons: opts.map((g) => ({ label: `${MATERIAL_NAME['tama_' + g]}（庫存 ${inv['tama_' + g]}）`, primary: g === opts[0], onClick: () => start(g) })),
    });
  };

  // 交貨：回傳結算說明
  // 交貨：回傳結算資料（給鑑定畫面做動畫）
  const REACT = {
    great: ['「這……這是你打的？」客人捧著看了很久。', '「了不起！我要跟大家說是你做的。」', '客人說不出話，只是不停點頭。'],
    good: ['「不錯，很順手。」', '「下次還找你。」', '客人滿意地收下了。'],
    bad: ['「……跟我要的不太一樣。」', '客人皺著眉頭付了錢。'],
  };
  const pick = (a) => a[(Math.random() * a.length) | 0];
  C.deliver = function (r) {
    const d = C.data, S = G.S, o = d.active, b = G.blade(S.blade);
    if (!o) return null;
    d.day += b.days; d.made++;
    const cl = client(o.client), out = { lines: [], pay: 0, tip: 0, streakBonus: 0, rep: 0, repBefore: d.rep, moneyBefore: d.money, unlocks: [], ok: false };
    const broken = (S.quench && S.quench.crack) || (S.pot && S.pot.fire && S.pot.fire.burst);
    let reqOk = true;
    if (o.req === 'nocrack') reqOk = !broken && !(S.pot && S.pot.fire && S.pot.fire.crack);
    if (o.req === 'quench') reqOk = !!S.quench && !S.quench.soft && !broken;
    if (o.req === 'pair') reqOk = !!S.pair && S.pair.dw <= 6 && S.pair.db <= 0.3;
    if (o.req === 'hand') reqOk = !S.machine;
    const late = d.day > o.deadline;
    let pay = 0, rep = 0;
    if (broken) {
      pay = 20; rep = -2; d.streak = 0;
      out.lines.push(S.pot && S.pot.fire ? `<p class="bad">器物破了，沒辦法交貨。碎片只能拿去鋪路，換了 20 文。</p>` : `<p class="bad">刀裂了，沒辦法交貨。當廢鋼賣了 20 文。</p>`);
    } else if (r.total >= o.min && reqOk) {
      out.ok = true;
      pay = Math.round(o.pay * (0.8 + 0.4 * (r.total - o.min) / Math.max(1, 100 - o.min)));
      rep = TIER_REP[b.id] + (r.total >= 85 ? 3 : 0);
      d.seenItems = d.seenItems || {};
      if (!d.seenItems[b.id]) { d.seenItems[b.id] = true; rep += 3; out.lines.push(`<p class="good">第一次交出「${b.name}」！名聲額外 +3</p>`); }
      d.streak = (d.streak || 0) + 1;
      if (d.streak >= 2) out.streakBonus = Math.round(pay * Math.min(0.5, 0.1 * (d.streak - 1)));
      // 小費：做得越好越可能拿到，金額不固定
      if (r.total >= 90 || (r.total >= 78 && Math.random() < 0.5)) out.tip = Math.round((pay * G.rand(0.15, r.total >= 90 ? 0.6 : 0.35)) / 10) * 10;
      out.react = pick(r.total >= 88 ? REACT.great : REACT.good);
    } else {
      pay = Math.round(o.pay * 0.3); rep = -3; d.streak = 0;
      out.react = pick(REACT.bad);
      out.lines.push(`<p class="warn">${cl.name}不太滿意（${r.total < o.min ? `要求 ${o.min} 分以上` : `沒做到「${REQ_TEXT[o.req]}」`}），只肯付三成。</p>`);
    }
    if (late && !broken) { pay = Math.round(pay * 0.7); out.tip = 0; out.streakBonus = 0; rep -= 2; out.lines.push('<p class="warn">晚交了，酬勞打七折、名聲也受影響。</p>'); }
    out.pay = pay; out.rep = rep; out.client = cl.name;
    d.money += pay + out.tip + out.streakBonus; d.rep = Math.max(0, d.rep + rep);
    out.repAfter = d.rep;
    out.lines.push(G.Staff.payWages(b.days));
    out.unlocks = !broken && r.total >= 70 ? C.learn(b.id) : [];
    d.history.unshift({ day: d.day, blade: b.id, score: r.total, grade: r.grade, pay: pay + out.tip + out.streakBonus, client: o.client, mei: S.mei || '' });
    d.history = d.history.slice(0, 30);
    d.active = null;
    C.genOrders();
    C.save();
    // 成就
    if (!broken) G.achieve('first');
    if (out.ok && r.total >= 75) G.achieve('good');
    if (out.ok && r.total >= 90) G.achieve('master');
    if ((d.streak || 0) >= 3) G.achieve('streak3');
    if (d.made >= 10) G.achieve('ten');
    if (b.craft === 'pottery' && !broken) G.achieve('pottery');
    if (out.unlocks.some((x) => x.id === 'tanto')) G.achieve('tanto');
    if (out.unlocks.some((x) => x.id === 'katana')) G.achieve('katana');
    if (d.money >= 1000) G.achieve('rich');
    out.moneyAfter = d.money;
    return out;
  };

  // ---------- 工房畫面 ----------
  G.STAGES.workshop = {
    enter() {
      G.Blade.use('katana');
      G.S = null;
      ui.title('工房', '');
      ui.objective('');
      ui.actions([]); ui.status([]); ui.heat(null);
      if (!C.data.orders.length) C.genOrders();
      this.tab = this.tab || 'orders';
      this.show();
      if (!C.data.seenTut.workshop) {
        C.data.seenTut.workshop = true; C.save();
        ui.toast('這是你的工房。<br>① 在「訂單」接單（要有材料）<br>② 材料不夠就到「採購」買<br>③ 賺了錢到「設備」升級爐床和風箱<br>每一種刀都能做，但建議從小刀開始：做好一種，下一種就會順手。', 'note', 12000);
      }
    },
    show() {
      const d = C.data;
      const tab = (id, name) => `<a class="hub-tab${this.tab === id ? ' on' : ''}" data-tab="${id}">${name}</a>`;
      let body = `<div class="hub-stats">
          <span>第 <b>${d.day}</b> 天</span><span>💰 <b>${d.money}</b> 文</span><span>名聲 <b>${d.rep}</b></span>
          <span>敲打 Lv <b>${C.level('hammer')}</b>・看火 Lv <b>${C.level('fire')}</b>・研磨 Lv <b>${C.level('polish')}</b>・塗土 Lv <b>${C.level('clay')}</b>・拉坯 Lv <b>${C.level('throw')}</b></span><span>弟子 <b>${d.apprentices.length}</b></span><span>🔥 ${FORGE_NAME[d.forge]}・${BELLOWS_NAME[d.bellows]}</span>
        </div>${C.nextChallenges().map((x) => `<div class="repline"><span>下一個挑戰：<b>${x.name}</b></span><span class="dim">做出一件 70 分以上的「${G.blade(x.prereq).name}」就會順手</span></div>`).join('')}<div class="hub-tabs">${tab('orders', '訂單')}${tab('shop', '採購')}${tab('upgrade', '設備')}${tab('staff', '人手')}${tab('ach', '成就')}${tab('log', '紀錄')}</div><div class="hub-body">`;
      if (this.tab === 'orders') {
        body += d.orders.map((o, i) => {
          const b = G.blade(o.blade), cl = client(o.client), ok = C.materialOk(b);
          return `<div class="hub-row${C.ready(b) ? '' : ' hard'}"><div><h4>${b.craft === 'pottery' ? '〔陶藝〕' : '〔鍛冶〕'}${b.name}${C.ready(b) ? '' : '<span class="tag-hard">沒練過・很難</span>'}　<small>${cl.name}</small></h4>
            <p>${cl.want}</p><p class="dim">最低 ${o.min} 分${o.req ? `・要求：${REQ_TEXT[o.req]}` : ''}・${b.days ? `約 ${b.days} 天` : '當天完成'}・期限第 ${o.deadline} 天・材料：${!b.material ? '客人帶刀來' : (b.material === 'tama' ? '玉鋼或雜鋼' : MATERIAL_NAME[b.material]) + ((b.matQty || 1) > 1 ? ` ×${b.matQty}` : '')}${ok ? '' : '（缺）'}</p></div>
            <div class="hub-right"><b>${o.pay} 文</b><button class="btn primary" data-accept="${i}">接單</button></div></div>`;
        }).join('') || '<p class="dim">今天沒有訂單。休息一天看看。</p>';

      } else if (this.tab === 'shop') {
        body += ['bar', 'tama_low', 'tama_mid', 'tama_high', 'jia', 'clay'].map((k) => {
          const n = 1, price = C.PRICE[k] * n;
          return `<div class="hub-row"><div><h4>${MATERIAL_NAME[k]}${n > 1 ? ` ×${n}` : ''}</h4><p class="dim">庫存 ${Math.floor(d.inv[k])}${k === 'tama_low' ? '・便宜，但夾渣多' : k === 'tama_high' ? '・雜質最少' : ''}</p></div>
            <div class="hub-right"><b>${price} 文</b><button class="btn" data-buy="${k}" ${d.money < price ? 'disabled' : ''}>購買</button></div></div>`;
        }).join('');
      } else if (this.tab === 'upgrade') {
        body += ['forge', 'bellows'].map((k) => {
          const nxt = C.UPGRADE[k][d[k]];
          const cur = (k === 'forge' ? FORGE_NAME : BELLOWS_NAME)[d[k]];
          if (!nxt) return `<div class="hub-row"><div><h4>${cur}</h4><p class="dim">已經是最好的了。</p></div></div>`;
          return `<div class="hub-row"><div><h4>${cur} → ${nxt.name}</h4><p>${nxt.desc}</p></div>
            <div class="hub-right"><b>${nxt.cost} 文</b><button class="btn" data-up="${k}" ${d.money < nxt.cost ? 'disabled' : ''}>升級</button></div></div>`;
        }).join('');
        body += Object.entries(G.Staff.MACHINES).map(([k, m]) => d.machines[k]
          ? `<div class="hub-row"><div><h4>${m.name}（已購置）</h4><p class="dim">${m.desc}</p></div></div>`
          : `<div class="hub-row"><div><h4>${m.name}</h4><p>${m.desc}</p></div><div class="hub-right"><b>${m.cost} 文</b><button class="btn" data-machine="${k}" ${d.money < m.cost ? 'disabled' : ''}>購置</button></div></div>`).join('');
        body += Object.entries(C.SKILL).map(([k, sk]) => `<p class="dim">${sk.name}熟練度 ${Math.floor(d.skills[k])} / 100（Lv ${C.level(k)}）：${sk.up}</p>`).join('');
      } else if (this.tab === 'ach') {
        const got = d.ach || {};
        body += `<p class="dim">已達成 ${Object.keys(got).length} / ${G.ACH.length}</p>` + G.ACH.map((a) => `<div class="hub-row"><div><h4>${got[a.id] ? '🏆' : '🔒'} ${a.name}</h4><p class="dim">${a.desc}${got[a.id] ? `・第 ${got[a.id]} 天達成` : ''}</p></div><div class="hub-right">${a.reward ? `<b>${a.reward} 文</b>` : ''}</div></div>`).join('');
      } else if (this.tab === 'staff') {
        body += d.apprentices.map((a) => `<div class="hub-row"><div><h4>弟子　${a.name}</h4><p class="dim">熟練度 ${Math.floor(a.skill)} / 100（Lv ${Math.floor(a.skill / 20) + 1}）・第 ${a.day} 天入門・每天工錢 ${G.Staff.WAGE} 文</p></div></div>`).join('');
        if (d.apprentices.length < G.Staff.MAX) body += `<div class="hub-row"><div><h4>收弟子</h4><p>弟子可以幫你<b>向鎚</b>（你指點落點、他揮大鎚，打長和塑形快很多），也可以代做<b>分選鋼片、折疊鍛打、研磨</b>。做越多越熟練。塗土和淬火是刀匠的命脈，只能親手做。</p></div><div class="hub-right"><b>${G.Staff.HIRE} 文</b><button class="btn" data-hire="1" ${d.money < G.Staff.HIRE ? 'disabled' : ''}>收弟子</button></div></div>`;
      } else {
        body += d.history.length ? `<table class="score">${d.history.map((h) => `<tr><td>第 ${h.day} 天</td><td>${G.blade(h.blade).name}${h.mei ? `「${h.mei}」` : ''}</td><td>${h.grade}</td><td>${h.score}</td><td>${h.pay} 文</td></tr>`).join('')}</table>` : '<p class="dim">還沒有交過刀。</p>';
      }
      body += '</div>';
      ui.card({
        kicker: '我的工房', title: '鍛冶場・陶房', wide: true, body,
        buttons: [
          { label: '休息一天（換一批訂單）', keep: true, onClick: () => { d.day++; const w = G.Staff.payWages(1); C.genOrders(); C.save(); this.show(); if (w) ui.toast(w.replace(/<[^>]+>/g, ''), 'note', 2500); } },
          { label: '自由練習', onClick: () => G.chooseBlade() },
          { label: '回標題', onClick: () => G.goto('title') },
        ],
        mount: (b) => {
          b.querySelectorAll('[data-tab]').forEach((el) => (el.onclick = () => { G.audio.ui(); this.tab = el.dataset.tab; this.show(); }));
          b.querySelectorAll('[data-accept]').forEach((el) => (el.onclick = () => { G.audio.ui(); C.accept(d.orders[+el.dataset.accept]); }));
          b.querySelectorAll('[data-buy]').forEach((el) => (el.onclick = () => {
            const k = el.dataset.buy, n = 1, price = C.PRICE[k] * n;
            if (d.money < price) return;
            d.money -= price; d.inv[k] += n; C.save(); G.audio.ui(); this.show();
          }));
          b.querySelectorAll('[data-hire]').forEach((el) => (el.onclick = () => { G.Staff.hire(); this.show(); }));
          b.querySelectorAll('[data-machine]').forEach((el) => (el.onclick = () => {
            const k = el.dataset.machine, m = G.Staff.MACHINES[k];
            if (d.money < m.cost) return;
            d.money -= m.cost; d.machines[k] = true; C.save(); G.audio.strike(0.2);
            ui.toast(`購置了<b>${m.name}</b>。`, 'good', 2500); this.show();
          }));
          b.querySelectorAll('[data-up]').forEach((el) => (el.onclick = () => {
            const k = el.dataset.up, nxt = C.UPGRADE[k][d[k]];
            if (!nxt || d.money < nxt.cost) return;
            d.money -= nxt.cost; d[k] = nxt.lv; C.save(); G.audio.strike(0.2);
            ui.toast(`工房升級：<b>${nxt.name}</b>`, 'good', 2500); this.show();
          }));
        },
      });
    },
    update() {},
    render(ctx) { G.benchBg(ctx, 0.6); },
  };

  // 工房模式下製作時，上方顯示錢與熟練度
  let last = '';
  C.hud = function () {
    const el = document.getElementById('career-bar'); if (!el) return;
    const on = G.S && G.S.mode === 'career';
    const s = on ? `💰 ${C.data.money} 文　敲打 Lv ${C.level('hammer')}・看火 Lv ${C.level('fire')}${G.S.order ? `　訂單：${client(G.S.order.client).name}（${G.S.order.min} 分以上）` : ''}` : G.S && G.S.mode === 'tutorial' ? '師傅的工房（新手教學）' : '';
    if (s !== last) { last = s; el.textContent = s; el.style.display = s ? '' : 'none'; }
  };
})(window.G);
