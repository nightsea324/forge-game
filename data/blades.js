// 刀種與各刀種的工序流程。之後要加其他刀種：在這裡加一筆，flow 列出它要走的工序（G.STAGES 的 id）
(function (G) {
  G.BLADES = [
    {
      id: 'katana', name: '日本刀（打刀）', region: '日本', enabled: true,
      desc: '砂鐵精鋼（玉鋼）折疊鍛打、包鋼構造、塗土淬火出刃紋（刃文）與弧度（反り）。最後配上刀鎺（鎺）、刀鐔（鐔）、刀柄（柄）。',
      flow: ['sort', 'tsumi', 'fold', 'tsukuri', 'hizukuri', 'tsuchi', 'yaki', 'togi', 'mei', 'habaki', 'tsuba', 'tsuka', 'result'],
    },
    { id: 'longsword', name: '歐洲長劍', region: '中世紀歐洲', enabled: false, desc: '雙刃直劍，十字護手、配重劍首。整體淬火後回火。' },
    { id: 'jian', name: '中國劍', region: '中國', enabled: false, desc: '雙刃直劍，夾鋼或包鋼，劍格、劍首與劍鞘講究。' },
    { id: 'dao', name: '中國刀（柳葉刀）', region: '中國', enabled: false, desc: '單刃微彎的佩刀，常見夾鋼構造。' },
    { id: 'wootz', name: '烏茲鋼彎刀', region: '印度・波斯', enabled: false, desc: '坩堝鋼（烏茲鋼）鍛成的彎刀，表面有水波般的花紋。' },
  ];
  G.blade = (id) => G.BLADES.find((b) => b.id === id);

  // 依目前刀種的流程進入下一道工序
  G.nextStage = function () {
    const f = (G.S && G.S.flow) || G.blade('katana').flow;
    const i = f.indexOf(G.stageId);
    G.goto(f[Math.min(i + 1, f.length - 1)]);
  };

  // 選刀種
  G.chooseBlade = function () {
    const opt = (b) => `<div class="choice blade-choice${b.enabled ? '' : ' locked'}" data-id="${b.id}">
      <h4>${b.name}</h4><div class="region">${b.region}</div><p>${b.desc}</p>${b.enabled ? '' : '<div class="soon">尚未開放</div>'}</div>`;
    G.ui.card({
      kicker: '選擇刀種',
      title: '這一次要鍛造什麼？',
      wide: true,
      body: `<div class="choices blades">${G.BLADES.map(opt).join('')}</div>
        <p class="dim">每種刀的鋼材、工藝和刀裝都不一樣。目前先開放日本刀。</p>`,
      buttons: [],
      mount: (body) => body.querySelectorAll('.choice').forEach((el) => el.addEventListener('click', () => {
        const b = G.blade(el.dataset.id);
        if (!b.enabled) { G.ui.toast(`${b.name}還在準備中，敬請期待。`, '', 2200); return; }
        G.audio.ui(); G.ui.closeCard(); G.newGame(b.id);
      })),
    });
  };
})(window.G);
