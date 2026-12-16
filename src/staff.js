// 人手與機器：弟子（向鎚、代做重複的工序）、空氣鎚、電動砂輪
(function (G) {
  const ui = G.ui;
  const ST = (G.Staff = {});
  const C = () => G.Career;
  const NAMES = ['太郎', '次郎', '阿明', '阿強', '小春', '阿福', '健一', '阿英'];
  ST.HIRE = 250; ST.WAGE = 20; ST.MAX = 2;
  ST.MACHINES = {
    airHammer: { name: '空氣鎚', cost: 1500, desc: '按住 H 自動連續敲打，打長、塑形快很多。但落點粗、成品算「現代工法」：收藏家不收，鑑定最高 85 分。' },
    grinder: { name: '電動砂輪', cost: 900, desc: '研磨粗磨石階段時按 M 開啟，快四倍。磨太久會讓刃口過熱、回火變軟。也算「現代工法」。' },
  };
  // 可以交給弟子做的工序：重複、需要體力的部分。塗土、淬火是刀匠的命脈，只能親手做
  ST.DELEGABLE = { sort: '分選鋼片', fold: '折疊鍛打', togi: '研磨' };

  const career = () => G.S && G.S.mode === 'career';
  ST.list = () => (career() ? C().data.apprentices : []);
  ST.has = () => ST.list().length > 0;
  ST.best = () => ST.list().reduce((a, b) => (!a || b.skill > a.skill ? b : a), null);
  ST.machine = (k) => career() && C().data.machines[k];

  // ---------- 雇用 ----------
  ST.hire = function () {
    const d = C().data;
    if (d.apprentices.length >= ST.MAX) return ui.toast(`工房最多只容得下 ${ST.MAX} 個弟子。`, 'warn', 2000);
    if (d.money < ST.HIRE) return ui.toast('錢不夠。', 'bad', 1500);
    const used = d.apprentices.map((a) => a.name);
    const name = NAMES.find((n) => !used.includes(n)) || '新弟子';
    d.money -= ST.HIRE;
    d.apprentices.push({ name, skill: 15 + Math.random() * 15, day: d.day });
    C().save();
    ui.toast(`收了一個弟子：<b>${name}</b>。每天工錢 ${ST.WAGE} 文。`, 'good', 3000);
  };
  // 每過一天付工錢；付不出來就有弟子離開
  ST.payWages = function (days) {
    const d = C().data;
    if (!d.apprentices.length) return '';
    const cost = d.apprentices.length * ST.WAGE * days;
    if (d.money >= cost) { d.money -= cost; return `<p class="dim">付了弟子工錢 ${cost} 文。</p>`; }
    const gone = d.apprentices.pop();
    d.money = Math.max(0, d.money - d.apprentices.length * ST.WAGE * days);
    return `<p class="bad">付不出工錢，弟子「${gone.name}」離開了。</p>`;
  };
  ST.train = (a, amt) => { if (a) a.skill = Math.min(100, a.skill + amt); };

  // ---------- 向鎚 ----------
  ST.sakite = false;
  ST.sakiteAction = function () {
    if (!ST.has()) return [];
    const a = ST.best();
    return [{ label: `向鎚：${ST.sakite ? '開' : '關'}`, keyLabel: 'G', key: 'KeyG', active: ST.sakite, sub: `${a.name}（Lv ${Math.floor(a.skill / 20) + 1}）`, onClick: () => { ST.sakite = !ST.sakite; G.stage.setActions && G.stage.setActions(); if (ST.sakite) ui.learn('sakite'); } }];
  };
  // 你敲一鎚，弟子跟著揮大鎚。回傳 { power: 效果倍率, miss: 是否打偏 }
  ST.follow = function (x, y, temp) {
    if (!ST.sakite || !ST.has()) return { power: 1, miss: false };
    const a = ST.best(), sk = a.skill / 100;
    ST.train(a, 0.25);
    setTimeout(() => G.impact(x + 12, y, temp, 0.8), 160);
    if (Math.random() < 0.14 * (1 - sk)) {
      G.S.flaws.crack += 0.015;
      ui.toast(`${a.name}的大鎚打偏了一下。`, 'warn', 1300);
      return { power: 1, miss: true };
    }
    return { power: 1.5 + sk * 0.4, miss: false };
  };

  // ---------- 代做 ----------
  ST.canDelegate = (id) => career() && ST.has() && !!ST.DELEGABLE[id] && !!G.STAGES[id].autoDo;
  ST.delegate = function (id) {
    const a = ST.best(), sk = a.skill / 100;
    ST.train(a, 4);
    C().save();
    ui.toast(`把「${ST.DELEGABLE[id]}」交給了${a.name}。`, 'note', 2500);
    G.STAGES[id].autoDo(sk, a.name);
  };

  // ---------- 空氣鎚 ----------
  ST.airAction = () => (ST.machine('airHammer') ? [{ label: '空氣鎚', keyLabel: 'H', hold: 'air', sub: '按住' }] : []);
  ST.airTick = function (dt, stage) {
    if (!ST.machine('airHammer') || !G.holding('air', 'KeyH')) { ST._air = 0; return; }
    ST._air = (ST._air || 0) + dt;
    if (ST._air < 0.13) return;
    ST._air = 0;
    G.S.machine = true;
    stage.airStrike && stage.airStrike();
  };
})(window.G);
