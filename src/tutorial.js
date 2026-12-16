// 新手訓練：每個工序一步一步帶領，圈出要按的按鈕或要點的位置
(function (G) {
  const T = (G.tut = { on: true, steps: null, i: 0, id: null, doneAt: 0 });
  const R = G.R;
  const S = (id) => G.STAGES[id];
  const act = (k) => `#actions [data-k="${k}"]`;
  const anvil = () => { const a = R.anvilPos(); return { x: a.x, y: a.y + 30, r: 90 }; };
  const hearth = () => { const r = R._coalRect; return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2, r: r.w * 0.45 } : null; };

  // 每個工序的步驟。text：說明；el：要圈的 DOM；at：要圈的畫面位置；done：完成條件；next：顯示「下一步」按鈕
  T.SCRIPTS = {
    sort: [
      { text: '先看看桌上的鋼片。有的<b>銀白發亮、顆粒細</b>，有的<b>偏灰、顆粒粗</b>，有的<b>發黑、有孔洞</b>。<br>點任一片鋼片。', at: () => { const L = S('sort').layout(); const i = S('sort').frags.findIndex((f) => f.type === 'hi'); return { x: L[i].x, y: L[i].y, r: L[i].w * 0.55 }; }, done: () => S('sort').sel >= 0 },
      { text: '右邊的放大鏡會顯示這片的<b>斷面</b>。<br>碳越多，淬火後越硬越脆，斷面就越細、越亮。', at: () => { const { W, H } = R.size(); return { x: W * 0.8, y: H * 0.42, r: Math.min(W * 0.15, H * 0.27) + 12 }; }, next: true },
      { text: '按 <kbd>T</kbd> 用小鎚敲敲看，聽聽它是斷掉還是彎曲。', el: () => act('KeyT'), done: () => S('sort').tapped },
      { text: '開始分類：<br>銀亮細緻、一敲就斷 → <kbd>1</kbd> 外層鋼<br>偏灰粗糙、敲了會彎 → <kbd>2</kbd> 芯鋼<br>發黑有孔 → <kbd>3</kbd> 剔除', el: () => '#actions', done: () => S('sort').frags.some((f) => f.bin) },
      { text: '分完一片會自動選下一片。把<b>全部 12 片</b>分好。<br>分錯了可以再點那片重新分。', done: () => S('sort').frags.every((f) => f.bin) },
      { text: '全部分好了！按「分選完成」。', el: () => act('done') },
    ],
    tsumi: [
      { text: '鋼塊已經包好、塗好泥漿了。<br>按 <kbd>E</kbd> 把它放進<b>爐床</b>。', el: () => act('KeyE'), done: () => S('tsumi').piece.loc === 'fire' },
      { text: '<b>按住 <kbd>Space</kbd></b>（或按住按鈕）拉風箱送風，炭火會越來越熱。<br>注意看鋼的顏色：暗紅 → 紅 → 橙 → 黃。', el: () => act('bellows'), done: () => S('tsumi').piece.temp >= 1100 },
      { text: '繼續加熱，直到變成<b>淡黃～白色</b>（熔接溫度，約 1250°C）。<br>鋼的正上方會顯示目前的火色。<br>⚠ 別太久：冒出星形火花就是鋼在燃燒。', el: () => '#heat', done: () => S('tsumi').piece.temp >= 1250 },
      { text: '夠熱了！放開 Space，按 <kbd>E</kbd> 把鋼塊取出到<b>鐵砧</b>上。', el: () => act('KeyE'), done: () => S('tsumi').piece.loc === 'anvil' },
      { text: '趁還是白熱，<b>在鐵砧上點滑鼠</b>敲打，讓鋼片熔接在一起。', at: anvil, done: () => S('tsumi').weld >= 1 },
      { text: '很好！顏色一變暗（黃色以下）就熔接不上了：<br>按 <kbd>E</kbd> 放回爐床 → 送風加熱到白 → 取出再敲。<br>總共要成功敲 <b>8 下</b>（右邊「熔接進度」）。', el: () => '#status', done: () => S('tsumi').weld >= 8 },
    ],
    fold: [
      { text: '接下來是折疊鍛打。鋼塊現在還熱，<b>在鐵砧上連續點擊</b>把它敲長。<br>顏色暗了就按 <kbd>E</kbd> 放回爐床加熱。', at: anvil, done: () => S('fold').piece.len >= 1.4 },
      { text: '夠長了。先選折疊方向：<kbd>1</kbd> 同向 / <kbd>2</kbd> 交叉（會影響最後的紋路）。<br>然後按 <kbd>F</kbd> 折疊。', el: () => act('KeyF'), done: () => G.S.folds >= 1 },
      { text: '折好了，層數變成 2 倍！<br>下一次加熱前，要先按 <kbd>R</kbd> 撒<b>稻草灰、淋泥漿</b>，防止氧化。', el: () => act('KeyR'), done: () => S('fold').piece.coated },
      { text: '按 <kbd>E</kbd> 放入爐床，按住 <kbd>Space</kbd> 送風，加熱到<b>熔接溫度（淡黃～白）</b>。', el: () => act('bellows'), done: () => S('fold').piece.loc === 'fire' && S('fold').piece.temp >= 1230 },
      { text: '取出（<kbd>E</kbd>），趁白熱<b>先敲 3 下</b>讓折起來的兩層熔接在一起。', at: anvil, done: () => S('fold').piece.welded },
      { text: '這就是一個循環：<br><b>敲長 → F 折疊 → R 撒灰 → E 加熱 → 敲 3 下熔接</b><br>自己再做一輪看看。', el: () => '#status', done: () => G.S.folds >= 2 && S('fold').piece.welded },
      { text: '注意右邊的<b>推定碳量</b>：每折一次碳就會流失一些。<br>外層鋼的理想值約 0.6～0.7%，大約折 12～15 次。<br>覺得夠了就按「結束鍛打」。', el: () => '#status', next: true, pause: false },
    ],
    tsukuri: [],
    hizukuri: [
      { text: '鐵砧上的<b>白色虛線</b>是目標刀形（左邊窄的是刀莖，右邊是刀尖）。<br>現在鋼條又短又寬。', at: () => { const L = S('hizukuri').layout(); return { x: L.x0 + L.W * 0.3, y: L.y + 20, r: L.W * 0.32 }; }, next: true },
      { text: '<b>點擊鋼條上比虛線寬的地方</b>敲打。<br>敲哪裡，哪裡就變窄、整條變長。', at: anvil, done: () => (S('hizukuri').hits || 0) >= 4 },
      { text: '顏色變暗紅就按 <kbd>E</kbd> 回爐床，送風加熱到<b>櫻桃紅～橙</b>再拿出來。<br>（塑形不需要像熔接那麼熱）', el: () => act('KeyE'), done: () => S('hizukuri').piece.loc === 'fire' },
      { text: '加熱好了按 <kbd>E</kbd> 取出，繼續敲。讓鋼條沿著虛線變長、變窄。<br>右邊「長度」到 <b>93% 以上</b>就能切出刀尖。', el: () => '#status', done: () => S('hizukuri').length() >= G.hizukuriTarget() * 0.93 },
      { text: '夠長了！按 <kbd>K</kbd> 切出<b>刀尖</b>。', el: () => act('KeyK'), done: () => S('hizukuri').kissaki },
      { text: '還可以再修整寬度（看「輪廓吻合」分數）。滿意了就按「塑形完成」。', el: () => act('done') },
    ],
    tsuchi: [
      { text: '燒刃土塗得<b>厚</b>的地方會冷得慢、保持柔韌；<b>薄</b>的地方會變得極硬。<br>先按「範例：直刃」看看。', el: () => act('preset-suguha'), done: () => S('tsuchi').touched },
      { text: '刀上的<b>白色虛線</b>就是預想的刃紋。<br>虛線以下（刃口）會燒硬，以上（刀背）保持柔韌。', at: () => { const g = S('tsuchi').geom(); return { x: g.x0 + g.len * 0.6, y: g.y0 + g.wid * 0.5, r: g.wid * 0.9 }; }, next: true },
      { text: '自己畫畫看：<b>按住左鍵</b>塗厚土，<b>按住右鍵</b>刮掉。<br>試著在刃口附近畫出起伏，刃紋就會變成波浪。<br>（滾輪可調筆刷大小）', done: () => S('tsuchi').painted >= 30 },
      { text: '刃紋高度最好在刀寬的 <b>20～50%</b>：太低刃口不夠硬，太高整把刀容易斷。<br>滿意後按「塗土完成」。', el: () => act('done') },
    ],
    yaki: [
      { text: '夜深了，熄掉燈才能看準火色。<br>刀在爐床上：<b>中間</b>正對火、比較熱，<b>兩端</b>比較冷。', at: hearth, next: true },
      { text: '<b>左右移動滑鼠</b>（或按 <kbd>A</kbd> <kbd>D</kbd>），讓刀在火中前後移動，兩端也要加熱到。', at: hearth, done: () => S('yaki').moved },
      { text: '火不夠就<b>按住 <kbd>Space</kbd></b> 送風，但小心太熱。<br>看右邊的<b>最低／最高</b>：兩者都要是<b>櫻桃紅～明紅</b>（約 750～800°C），溫差越小越好。', el: () => '#status', done: () => Math.min(...S('yaki').temps) >= 700 },
      { text: '整把刀的顏色一致時，按 <kbd>Q</kbd> 一口氣放進水槽！', el: () => act('KeyQ'), done: () => S('yaki').phase !== 'heat' },
    ],
    togi: [
      { text: '研磨要<b>由粗到細</b>。每顆砥石下方標著粒度（數字越小越粗）。<br>先找出<b>最粗</b>的那一顆。', el: () => '#actions', done: () => !!S('togi').active },
      { text: '<b>在刀身上按住左鍵，左右來回拖曳</b>研磨。<br>右邊會顯示進度。', at: () => { const g = S('togi').geom(); return { x: g.x0 + g.len * 0.6, y: g.y0 + g.wid * 0.4, r: g.wid * 1.2 }; }, done: () => S('togi').next >= 1 },
      { text: '黑皮磨掉了！接下來依序選<b>下一顆更細的</b>砥石，重複研磨。<br>選錯會有提示。', el: () => '#actions', done: () => S('togi').next >= 3 },
      { text: '很好，繼續到最後。用到「極細磨石（内曇砥）」後，刃紋會開始浮現。', done: () => S('togi').next >= S('togi').stones.length },
    ],
    jiagang: [
      { text: '鋼條已經疊好了。<br>按 <kbd>E</kbd> 把它放進<b>爐床</b>。', el: () => act('KeyE'), done: () => S('jiagang').piece.loc === 'fire' },
      { text: '<b>按住 <kbd>Space</kbd></b> 拉風箱送風，加熱到<b>淡黃～白色</b>（熔接溫度）。<br>⚠ 冒出星形火花就是鋼在燃燒。', el: () => act('bellows'), done: () => S('jiagang').piece.temp >= 1230 },
      { text: '夠熱了！按 <kbd>E</kbd> 取出到鐵砧上。', el: () => act('KeyE'), done: () => S('jiagang').piece.loc === 'anvil' },
      { text: '趁白熱<b>在鐵砧上點擊</b>敲打。顏色變暗就放回去加熱。<br>總共要成功敲 <b>6 下</b>。', at: anvil, done: () => S('jiagang').weld >= 6 },
    ],
    huihuo: [
      { text: '刀背下面是一根燒紅的鐵條。<b>按住 <kbd>Space</kbd></b> 加熱，熱會從刀背慢慢傳到刃口。', el: () => act('bellows'), done: () => S('huihuo').ts > 200 },
      { text: '看刀面出現的<b>回火色</b>：淡黃 → 稻草黃 → 金褐 → 褐 → 紫 → 藍。<br>下面有色票可以對照。刀背的顏色會比刃口先變。', at: () => { const { W, H } = R.size(); return { x: W * 0.37, y: H * 0.74, r: W * 0.27 }; }, next: true },
      { text: '刃口到<b>黃～褐</b>、刀背到<b>藍</b>的時候，按 <kbd>Q</kbd> 入水停住。<br>放開 Space 顏色還會慢慢往前推進，要提早一點。', el: () => act('KeyQ'), done: () => S('huihuo').phase !== 'heat' },
    ],
    hushou: [
      { text: '兩把刀放在一起：<b>▼</b> 是各自的重心，下面的天平顯示重量差。', at: () => { const { W, H } = R.size(); return { x: W * 0.5, y: H * 0.84, r: 110 }; }, next: true },
      { text: '磨<b>前段</b>（離護手遠）會讓重心往手邊移；磨<b>後段</b>會讓重心往前移。兩種都會減輕重量。<br>先磨比較重的那一把。', el: () => '#actions', done: () => S('hushou').grinds >= 3 },
      { text: '看右邊：<b>重量差 6 g 以內、重心差 0.3 cm 以內</b>都變綠色，就按「配對完成」。', el: () => '#status' },
    ],
    neri: [
      { text: '右邊的<b>橘色圓圈</b>會一直縮小。縮到和<b>綠色外框重疊</b>的瞬間按 <kbd>Space</kbd>（或點擊）推壓。', el: () => act('Space'), done: () => S('neri').presses >= 3 },
      { text: '節奏抓準了，氣泡就會一個個被擠出去；亂按反而會把空氣折進去。<br>右邊的「氣泡」清空後按「練好了」。', el: () => '#status', done: () => S('neri').bubbles === 0 },
      { text: '氣泡揉乾淨了！按「練好了」。', el: () => act('done') },
    ],
    rokuro: [
      { text: '<b>定心</b>：在轉動的土上<b>按住左鍵</b>不放，直到它不再晃動。', at: () => { const L = S('rokuro').layout(); return { x: L.cx, y: L.by - L.H0 * 0.15, r: L.R0 }; }, done: () => S('rokuro').phase !== 'center' },
      { text: '<b>拉高</b>：在坯壁上按住左鍵<b>往上拖</b>，坯體會長高、壁變薄。<br>動作慢一點，太急會晃。', at: () => { const L = S('rokuro').layout(); return { x: L.cx + L.R0 * 0.7, y: L.by - L.H0 * 0.2, r: 50 }; }, done: () => S('rokuro').h >= 0.45 },
      { text: '<b>塑形</b>：在某個高度<b>左右拖</b>，那一段就會往外推或往內收。<br>對準白色虛線，滿意了按「拉坯完成」。', el: () => '#status', done: () => S('rokuro').score() > 0.7 },
    ],
    yuyaku: [
      { text: '<b>按住 <kbd>Space</kbd></b> 把器物浸進釉桶，<b>放開</b>就拿起來。浸的時間決定釉的厚度，看右上方的綠色區間。', el: () => act('dip'), done: () => S('yuyaku').phase === 'done' },
    ],
    kama: [
      { text: '<b>按住 <kbd>Space</kbd></b> 添柴，窯溫就會上升；放開會慢慢降。<br>右邊是溫度曲線。<b>600°C 以前</b>要慢慢來：添一下、停一下。', el: () => act('bellows'), done: () => S('kama').maxT > 650 },
      { text: '過了 600°C 就可以加快，升到<b>頂溫線</b>附近並保持住。看觀火孔的顏色：越接近白黃越熱。', el: () => '#status', done: () => S('kama').soak >= 3 },
      { text: '保持到「頂溫保持」100%（青瓷還要按 <kbd>R</kbd> 關小煙道還原），然後按「停火・冷卻」。', el: () => act('done'), done: () => S('kama').phase !== 'fire' },
    ],
    kezuri: [
      { text: '虛線是目標刀形。把滑鼠移到<b>鋼板下緣（刃口那一邊）</b>，按住左鍵左右來回拖曳，就會磨掉一點鋼。', at: () => { const L = S('kezuri').layout(); return { x: L.x0 + L.len * 0.6, y: L.y0 + L.hh, r: 70 }; }, done: () => S('kezuri').strokes >= 15 },
      { text: '沿著整條邊緣磨，左邊的刀莖（握柄的部分）也要磨細。右邊「多餘的鋼」越少越好，別磨進虛線裡。', el: () => '#status', done: () => S('kezuri').excess() < 0.05 },
      { text: '差不多了就按「研削完成」。', el: () => act('done') },
    ],
    shito: [
      { text: '上面是<b>刃筋表</b>：指針會左右晃，代表刀刃的方向。<b>進到綠色的瞬間</b>按 <kbd>Space</kbd> 揮刀。', el: () => act('Space'), done: () => S('shito').phase !== 'aim' },
      { text: '接下來的耐用度和銳利度測試會自動進行，結果取決於你前面每一道工序。', el: () => '#status', next: true, pause: false },
    ],
    saya: [
      { text: '從<b>鞘口</b>（左邊的亮點）按住左鍵，沿著<b>虛線</b>一路拖到右邊的鞘尾。<br>要連續拖過去，越貼近虛線，刀身越貼合。', at: () => { const st = S('saya'), g = st.geom(), p = g.at(st.prog, 0.5); return { x: p[0], y: p[1], r: 40 }; }, done: () => S('saya').phase !== 'carve' },
    ],
    habaki: [
      { text: '刀鎺（鎺）剛套上，還很鬆，和刀肩（区）之間有縫。<br>按 <kbd>H</kbd> 用小鎚<b>敲緊</b>。', el: () => act('KeyH'), done: () => S('habaki').hits >= 1 },
      { text: '敲緊之後按 <kbd>T</kbd> <b>試裝</b>，看看手感。<br>下方的鬆緊計會標出目前的位置。', el: () => act('KeyT'), done: () => S('habaki').tests >= 1 },
      { text: '目標是<b>綠色區間</b>：推上去有阻力、倒過來也不會滑落。<br>太緊就按 <kbd>F</kbd> 銼鬆一點。調好後按「刀鎺完成」。', el: () => act('done') },
    ],
    tsuba: [
      { text: '刀架在支點上，支點在刀鐔（鐔）前 12.5 cm。<br><b>刀尖往下沉</b>＝重心太前面，<b>刀柄往下沉</b>＝重心太後面。', at: () => { const { W, H } = R.size(); return { x: W * 0.46, y: H * 0.55, r: 70 }; }, next: true },
      { text: '刀鐔（鐔）越厚越重，重心就越往手邊移。<br>按 <kbd>W</kbd> 加厚、<kbd>S</kbd> 削薄，讓刀保持水平。', el: () => '#actions', done: () => S('tsuba').adjusts >= 3 },
      { text: '看右邊的「重心」：落在 <b>10～15 cm</b> 就是好的平衡。<br>滿意了按「刀鐔完成」。', el: () => '#status' },
    ],
    tsuka: [
      { text: '指針會左右擺動。等它進入<b>綠色區間</b>時，按 <kbd>Space</kbd> 或點擊畫面收緊這一圈。', el: () => act('Space'), done: () => S('tsuka').wrapI >= 2 },
      { text: '每一圈的拉力一致，菱形窗才會大小整齊。指針會越擺越快，專心！', el: () => '#status', done: () => S('tsuka').phase !== 'maki' },
      { text: '組裝：從刀身往手邊，依序套上零件。<br>先想想哪個零件要最先卡在刀肩（区）上？', el: () => '#actions', done: () => S('tsuka').phase !== 'order' },
      { text: '黑點（刀柄的銷孔）在晃動。<b>黑點移進虛線圈的瞬間</b>按 <kbd>Space</kbd> 打入銷釘（目釘）。', el: () => act('Space'), done: () => S('tsuka').phase === 'done' },
    ],
  };

  // ---------- DOM ----------
  const box = document.createElement('div'); box.id = 'tutor'; box.className = 'hidden';
  const ring = document.createElement('div'); ring.id = 'tut-ring'; ring.className = 'hidden';
  document.body.appendChild(ring); document.body.appendChild(box);

  T.run = function (id) {
    T.id = id;
    T.steps = T.SCRIPTS[id] && T.SCRIPTS[id].length ? T.SCRIPTS[id] : null;
    T.go(0);
  };
  // 只需閱讀的步驟（有「下一步」按鈕）會暫停遊戲，讓玩家看完再繼續
  T.paused = () => !!(T.on && T.steps && !T.min && T.steps[T.i].next && T.steps[T.i].pause !== false);
  T.stop = function () { T.steps = null; box.classList.add('hidden'); ring.classList.add('hidden'); };

  const isDone = (st) => { if (!st.done) return false; try { return !!st.done(); } catch (e) { return false; } };

  // 跳到第 i 步（可前後切換）。進入時就已完成的步驟不會自動跳走，讓玩家可以回頭重看
  T.go = function (i) {
    if (!T.steps) return;
    if (i >= T.steps.length) { T.stop(); return; }
    T.i = Math.max(0, i); T.doneAt = 0;
    T.entryDone = isDone(T.steps[T.i]);
    box.classList.remove('ok');
    T.render();
  };
  T.advance = function () { G.audio.ui(); T.go(T.i + 1); };
  T.back = function () { if (T.i > 0) { G.audio.ui(); T.go(T.i - 1); } };

  T.render = function () {
    if (!T.on || !T.steps) { box.classList.add('hidden'); ring.classList.add('hidden'); return; }
    const st = T.steps[T.i], last = T.i === T.steps.length - 1;
    const dots = T.steps.map((_, k) => `<i class="${k === T.i ? 'cur' : k < T.i ? 'past' : ''}" data-i="${k}"></i>`).join('');
    const nextLabel = st.next ? (st.pause === false ? '知道了' : '下一步') : (T.entryDone ? '已完成，下一步' : '跳過此步');
    box.classList.toggle('min', !!T.min);
    box.innerHTML = `<div class="tut-head"><span>新手訓練　步驟 ${T.i + 1} / ${T.steps.length}</span>
        <span class="tut-dots">${dots}</span>
        <span class="tut-links"><a id="tut-min">${T.min ? '展開' : '收合'}</a><a id="tut-off">關閉教學</a></span></div>
      <div class="tut-body"><div class="tut-text">${st.text}</div>
      ${st.next && st.pause !== false ? '<div class="tut-paused">遊戲暫停中</div>' : ''}
      <div class="tut-nav"><button class="btn" id="tut-prev" ${T.i === 0 ? 'disabled' : ''}>◀ 上一步</button>
        <button class="btn ${st.next || T.entryDone ? 'primary' : ''}" id="tut-next">${last && (st.next || T.entryDone) ? '結束教學' : nextLabel} ▶</button></div></div>`;
    box.querySelector('#tut-off').onclick = () => { T.on = false; document.getElementById('btn-tut').textContent = '教學：關'; T.render(); };
    box.querySelector('#tut-min').onclick = () => { T.min = !T.min; T.render(); };
    box.querySelector('#tut-prev').onclick = T.back;
    box.querySelector('#tut-next').onclick = T.advance;
    box.querySelectorAll('.tut-dots i').forEach((d) => (d.onclick = () => { G.audio.ui(); T.go(+d.dataset.i); }));
  };

  // 讓教學框永遠在下方按鈕列的上面，不擋按鈕
  // 若圈選的目標（例如鐵砧）會被教學框蓋住，就把教學框移到左下角
  function place(target) {
    const a = document.getElementById('actions');
    let bottom = 18;
    if (a && a.offsetParent !== null && a.children.length) bottom = window.innerHeight - a.getBoundingClientRect().top + 12;
    box.style.bottom = bottom + 'px';
    const w = box.offsetWidth, h = box.offsetHeight, top = window.innerHeight - bottom - h;
    const cx = (window.innerWidth - w) / 2;
    const hit = target && target.x < cx + w && target.x + target.w > cx && target.y < top + h && target.y + target.h > top;
    box.classList.toggle('side', !!hit);
  }

  // 每幀：檢查完成條件、更新圈選位置
  T.update = function () {
    if (!T.on || !T.steps || G.modalOpen) { box.classList.add('hidden'); ring.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const st = T.steps[T.i];
    if (st.done && !T.doneAt && !T.entryDone) {
      if (isDone(st)) { T.doneAt = performance.now(); box.classList.add('ok'); }
    }
    if (T.doneAt && performance.now() - T.doneAt > 650) { T.advance(); return; }
    // 圈選
    let rect = null;
    if (st.el) {
      const el = document.querySelector(st.el());
      if (el && el.offsetParent !== null) { const b = el.getBoundingClientRect(); rect = { x: b.left - 6, y: b.top - 6, w: b.width + 12, h: b.height + 12, round: false }; }
    } else if (st.at) {
      const p = st.at();
      if (p) rect = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2, round: true };
    }
    place(rect);
    if (rect) {
      ring.classList.remove('hidden');
      ring.style.left = rect.x + 'px'; ring.style.top = rect.y + 'px';
      ring.style.width = rect.w + 'px'; ring.style.height = rect.h + 'px';
      ring.style.borderRadius = rect.round ? '50%' : '6px';
    } else ring.classList.add('hidden');
  };
})(window.G);
