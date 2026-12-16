// 刀種與各刀種的工序流程、難度、材料與專屬說明
// 新增刀種：在 G.BLADES 加一筆（profile 對應 G.Blade.PROFILES），flow 列出它要走的工序（G.STAGES 的 id）
(function (G) {
  // 八斬刀用的中國磨刀石
  G.STONES_CN = [
    { id: 'cn_cu', name: '粗磨石', grit: '粗', note: '磨掉淬火後的黑皮與回火色，修平刀身。', coarse: 1.0 },
    { id: 'cn_zhong', name: '中磨石', grit: '中', note: '磨掉粗磨的痕跡，開出刃口的斜面。', coarse: 0.55 },
    { id: 'cn_xi', name: '細磨石', grit: '細', note: '把刃口磨鋒利，刀身磨出光澤。', coarse: 0.2 },
  ];

  G.BLADES = [
    {
      id: 'kogatana', name: '小刀', region: '日本・鄉間鐵匠（野鍛冶）', enabled: true, unlockRep: 0, profile: 'kogatana',
      desc: '用現成的鋼條直接打成小刀。只要熱鍛塑形、淬火、研磨三道工序，最適合入門。',
      flow: ['hizukuri', 'yaki', 'togi', 'shito', 'result'],
      material: 'bar', basePay: 120, days: 1, stones: ['kongo', 'nakanagura', 'koma'],
    },
    {
      id: 'hocho', name: '菜刀（包丁）', region: '日本・鄉間鐵匠（野鍛冶）', enabled: true, prereq: 'kogatana', matQty: 1, unlockRep: 0, profile: 'hocho',
      desc: '不用敲，直接拿鋼板用銼刀或砂輪「磨」出刀形（研削塑形），再淬火、研磨。',
      flow: ['kezuri', 'yaki', 'togi', 'shito', 'result'],
      material: 'bar', basePay: 150, days: 1, stones: ['kongo', 'nakanagura', 'koma'],
    },
    {
      id: 'repair', name: '修刀（研ぎ直し）', region: '客人帶來的舊刀', enabled: true, unlockRep: 0, profile: 'kogatana', orderOnly: true,
      desc: '刃口有缺口、鈍了的舊刀。重新研磨就好，當天交貨。',
      flow: ['togi', 'result'],
      material: null, basePay: 60, days: 0, stones: ['binsui', 'nakanagura', 'koma'],
    },
    {
      id: 'tanto', name: '短刀', region: '日本', enabled: true, prereq: 'hocho', matQty: 1, unlockRep: 0, profile: 'tanto',
      desc: '刀身約一尺（約 30 cm）以下、幾乎沒有弧度（反り）。要選鋼、折疊鍛打、塗土出刃紋（刃文）。',
      flow: ['sort', 'tsumi', 'fold', 'tsukuri', 'hizukuri', 'tsuchi', 'yaki', 'togi', 'mei', 'saya', 'shito', 'result'],
      material: 'tama', basePay: 420, days: 3,
    },
    {
      id: 'baat', name: '詠春八斬刀（一對）', region: '中國・廣東', enabled: true, prereq: 'tanto', matQty: 2, unlockRep: 0, profile: 'baat',
      desc: '詠春拳的雙刀。刀身短而寬、D 形護手。熟鐵夾鋼鍛接，整體淬火後看回火色回火，兩把要配得一樣重。',
      flow: ['jiagang', 'hizukuri', 'yaki', 'huihuo', 'togi', 'hushou', 'shito', 'result'],
      material: 'jia', basePay: 600, days: 3, stones: ['cn_cu', 'cn_zhong', 'cn_xi'],
    },
    {
      id: 'katana', name: '日本刀（打刀）', region: '日本', enabled: true, prereq: 'baat', matQty: 3, unlockRep: 0, profile: 'katana',
      desc: '砂鐵精鋼（玉鋼）折疊鍛打、包鋼構造、塗土淬火出刃紋（刃文）與弧度（反り）。最後配上刀鎺（鎺）、刀鐔（鐔）、刀柄（柄）與刀鞘（鞘）。',
      flow: ['sort', 'tsumi', 'fold', 'tsukuri', 'hizukuri', 'tsuchi', 'yaki', 'togi', 'mei', 'habaki', 'tsuba', 'tsuka', 'saya', 'shito', 'result'],
      material: 'tama', basePay: 1600, days: 6,
    },
    // ---------- 陶藝 ----------
    {
      id: 'chawan', craft: 'pottery', name: '茶碗', region: '陶藝', enabled: true, unlockRep: 0, shape: 'chawan', clay: 'stone',
      desc: '矮而寬的茶碗。練土、拉坯、施釉、窯燒，陶藝的入門。',
      flow: ['neri', 'rokuro', 'yuyaku', 'kama', 'result'], material: 'clay', basePay: 180, days: 3,
    },
    {
      id: 'kabin', craft: 'pottery', name: '花瓶', region: '陶藝', enabled: true, prereq: 'chawan', matQty: 1, unlockRep: 0, shape: 'kabin', clay: 'stone',
      desc: '高身、細頸的花瓶。拉得越高壁越薄，越容易塌。',
      flow: ['neri', 'rokuro', 'yuyaku', 'kama', 'result'], material: 'clay', basePay: 380, days: 4,
    },
    {
      id: 'seiji', craft: 'pottery', name: '青瓷碗', region: '陶藝', enabled: true, prereq: 'kabin', matQty: 2, unlockRep: 0, shape: 'seiji', clay: 'porc', glaze: 'seiji',
      desc: '用瓷土、上青瓷釉，燒到約 1280°C 並以還原燒呈現青色。',
      flow: ['neri', 'rokuro', 'yuyaku', 'kama', 'result'], material: 'clay', basePay: 760, days: 4,
    },
    { id: 'longsword', name: '歐洲長劍', region: '中世紀歐洲', enabled: false, desc: '雙刃直劍，十字護手、配重劍首。整體淬火後回火。' },
    { id: 'jian', name: '中國劍', region: '中國', enabled: false, desc: '雙刃直劍，夾鋼或包鋼，劍格、劍首與劍鞘講究。' },
    { id: 'dao', name: '中國刀（柳葉刀）', region: '中國', enabled: false, desc: '單刃微彎的佩刀，常見夾鋼構造。' },
    { id: 'wootz', name: '烏茲鋼彎刀', region: '印度・波斯', enabled: false, desc: '坩堝鋼（烏茲鋼）鍛成的彎刀，表面有水波般的花紋。' },
  ];
  G.blade = (id) => G.BLADES.find((b) => b.id === id);
  G.curBlade = () => G.blade((G.S && G.S.blade) || 'katana');
  G.stonesFor = () => {
    const b = G.curBlade();
    if (!b.stones) return G.STONES.slice();
    return b.stones.map((id) => G.STONES.concat(G.STONES_CN).find((s) => s.id === id));
  };

  // 各刀種對工序開場說明的覆寫
  G.BLADE_INTRO = {
    kogatana: {
      hizukuri: {
        title: '熱鍛塑形（火造り）',
        know: ['hizukuri'],
        body: '這次用的是現成的鋼條，不必選鋼、折疊。把它加熱、敲成小刀的形狀，最後打出刀尖。',
        how: '點擊鋼條上要敲的位置。溫度降下就按 E 回爐床（火床）加熱。長度夠了按 K 打出刀尖，完成後按「塑形完成」。',
      },
      yaki: {
        title: '淬火（焼き入れ）',
        know: ['yakiire'],
        body: '小刀不塗燒刃土（焼刃土），整把一起淬硬。均勻加熱到明亮的紅，一口氣放進水裡。',
        how: '按住空白鍵送風。左右移動滑鼠（或 A / D）讓刀在火中前後移動、均勻加熱。時機到了按 Q 入水。',
      },
      togi: {
        title: '研磨（研ぎ）',
        know: ['togi'],
        body: '小刀只要三顆砥石：由粗到細，把黑皮磨掉、磨出刃口。',
        how: '點下方的砥石選用。選對後，在刀身上按住滑鼠左右來回拖曳研磨。',
      },
    },
    baat: {
      hizukuri: {
        title: '鍛打成形',
        know: ['baat'],
        body: '八斬刀刀身短而寬，刀背平直，刀尖由刀背往下收。照粉筆輪廓把鋼條敲成寬刃，最後打出刀尖。',
        how: '點擊鋼條上要敲的位置。溫度降下就按 E 回爐加熱。長度夠了按 K 打出刀尖，完成後按「塑形完成」。',
      },
      yaki: {
        title: '淬火',
        know: ['yakiire'],
        body: '這裡不塗土，整把刀加熱到明亮的紅後入水，全部淬硬。淬硬的鋼又硬又脆，下一步一定要回火。',
        how: '按住空白鍵送風。左右移動滑鼠（或 A / D）讓刀在火中前後移動、均勻加熱。時機到了按 Q 入水。',
      },
      togi: {
        title: '開刃研磨',
        know: ['kairen'],
        body: '由粗到細研磨，開出刃口。八斬刀靠近護手的一段不開刃，留著格擋用。',
        how: '點下方的磨刀石選用。選對後，在刀身上按住滑鼠左右來回拖曳研磨。',
      },
    },
  };

  // 工序標題：依目前刀種的流程自動編號
  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
  G.introFor = (id) => {
    const b = G.curBlade(), o = G.BLADE_INTRO[b.id] && G.BLADE_INTRO[b.id][id];
    return o || G.STAGE_INTRO[id];
  };
  G.stageName = (id) => {
    const it = G.introFor(id);
    return it ? it.title.replace(/^.*?工序\s*/, '') : id === 'result' ? '鑑定' : id;
  };
  G.stageTitle = (id) => {
    const f = (G.S && G.S.flow) || G.blade('katana').flow, i = f.indexOf(id);
    return i < 0 ? G.stageName(id) : `第${CN[i + 1] || i + 1}道工序　${G.stageName(id)}`;
  };
  G.nextId = () => {
    const f = (G.S && G.S.flow) || G.blade('katana').flow;
    const i = f.indexOf(G.stageId);
    return f[Math.min(i + 1, f.length - 1)];
  };
  G.nextLabel = () => '下一步：' + G.stageName(G.nextId());

  // 依目前刀種的流程進入下一道工序
  G.nextStage = function () { G.Career && G.Career.noteStage(G.stageId); G.goto(G.nextId()); };

  // 選刀種（自由鍛造用）
  G.chooseBlade = function (onPick) {
    const unlocked = (b) => b.enabled;
    const list = G.BLADES.filter((b) => !b.orderOnly);
    const badge = (b) => (!b.enabled ? '<div class="soon">尚未開放</div>' : G.Career && !G.Career.ready(b) ? `<div class="soon hard">沒練過・很難</div>` : '');
    const opt = (b) => `<div class="choice blade-choice${b.enabled ? '' : ' locked'}" data-id="${b.id}">
      <h4>${b.name}</h4><div class="region">${b.region}</div><p>${b.desc}</p>${badge(b)}${G.Career && b.enabled && !G.Career.ready(b) ? `<p class="dim">建議先做好「${G.blade(b.prereq).name}」</p>` : ''}</div>`;
    G.ui.card({
      kicker: '自由鍛造',
      title: '這一次要做什麼？',
      wide: true,
      body: `<div class="choices blades">${list.map(opt).join('')}</div>
        <p class="dim">自由練習不花錢、不計名聲。每一種都能做，但還沒練熟前一種的話，火候、手感都很難掌握。</p>`,
      buttons: [{ label: '返回', onClick: () => G.goto('title') }],
      mount: (body) => body.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => {
        const b = G.blade(el.dataset.id);
        if (!b.enabled) { G.ui.toast(`${b.name}還在準備中，敬請期待。`, '', 2200); return; }
        G.audio.ui(); G.ui.closeCard();
        (onPick || ((id) => G.newGame(id, { mode: 'free' })))(b.id);
      })),
    });
  };
})(window.G);
