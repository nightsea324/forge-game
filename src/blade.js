// 刀身渲染：形狀（反り）、地肌、刃文、研磨狀態、焼刃土、發光
(function (G) {
  const B = (G.Blade = {});
  // 刀型參數。nakago：刀莖（茎）比例；tip：刀尖開始的位置；tipShape：kissaki（日本刀）或 clip（刀背下收，八斬刀）
  // disp：畫面上的長度比例；widK：寬度倍率；soriK：淬火弧度倍率；hizuW：熱鍛塑形目標寬度倍率；shinogi：有無稜線（鎬筋）
  B.PROFILES = {
    katana: { nakago: 0.22, tip: 0.93, tipShape: 'kissaki', disp: 1, widK: 1, soriK: 1, hizuW: 1, shinogi: true, lenCm: 90,
      width: (s, n, t) => (s < n ? G.lerp(0.5, 0.66, s / n) : s < t ? G.lerp(1, 0.68, (s - n) / (t - n)) : 0.68) },
    tanto: { nakago: 0.3, tip: 0.9, tipShape: 'kissaki', disp: 0.62, widK: 1.5, soriK: 0.12, hizuW: 1.1, shinogi: false, lenCm: 40,
      width: (s, n, t) => (s < n ? G.lerp(0.55, 0.72, s / n) : s < t ? G.lerp(1, 0.84, (s - n) / (t - n)) : 0.84) },
    kogatana: { nakago: 0.38, tip: 0.86, tipShape: 'kissaki', disp: 0.5, widK: 1.7, soriK: 0, hizuW: 1.15, shinogi: false, lenCm: 25,
      width: (s, n, t) => (s < n ? G.lerp(0.45, 0.55, s / n) : s < t ? G.lerp(1, 0.86, (s - n) / (t - n)) : 0.86) },
    hocho: { nakago: 0.3, tip: 0.84, tipShape: 'clip', disp: 0.6, widK: 2.5, soriK: 0, hizuW: 1.45, shinogi: false, lenCm: 30,
      width: (s, n, t) => (s < n ? G.lerp(0.28, 0.34, s / n) : G.lerp(1, 0.92, Math.min(1, (s - n) / (t - n)))) },
    baat: { nakago: 0.26, tip: 0.8, tipShape: 'clip', disp: 0.62, widK: 2.2, soriK: 0.08, hizuW: 1.35, shinogi: false, lenCm: 45,
      width: (s, n, t) => (s < n ? G.lerp(0.32, 0.42, s / n) : G.lerp(0.95, 1.08, Math.min(1, (s - n) / (t - n)))) },
  };
  B.use = function (id) {
    const P = B.PROFILES[id] || B.PROFILES.katana;
    B.P = P; B.profileId = id; B.NAKAGO = P.nakago; B.TIP = P.tip;
  };
  B.use('katana');

  // 刀身寬度比例（相對於元幅），s: 0=茎尻 1=切っ先
  B.widthAt = (s) => B.P.width(s, B.NAKAGO, B.TIP);

  // 產生刀的輪廓點：回傳 {mune[], edge[], at(s,f)}
  // 版面：x0 為茎尻，往右延伸 len；刃朝下
  B.geom = function (x0, y0, len, wid, soriPx) {
    const P = B.P, T = B.TIP;
    len *= P.disp; wid *= P.widK * P.disp; soriPx *= P.disp;
    const n = 120, mune = [], edge = [];
    const yOff = (s) => -soriPx * 4 * s * (1 - s) * (0.7 + 0.3 * s);
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const x = x0 + s * len, y = y0 + yOff(s);
      let w = B.widthAt(s) * wid;
      let ey = y + w;
      if (s > T) {
        const k = (s - T) / (1 - T);
        let my;
        if (P.tipShape === 'clip') { // 刀背往下收到刀尖，刃口微微上翹
          my = y + w * 0.9 * (1 - Math.sqrt(Math.max(0, 1 - k * k)));
          ey = y + w - w * 0.1 * k * k;
        } else { // 切っ先：刃側向上收到刀尖，棟側微微下收
          const dm = w * 0.14 * k * k;
          my = y + dm;
          ey = y + dm + (w - dm) * Math.sqrt(Math.max(0, 1 - k * k));
        }
        mune.push([x, my]); edge.push([x, ey]);
        continue;
      }
      mune.push([x, y]); edge.push([x, ey]);
    }
    function at(s, f) { // f: 0=棟 1=刃
      const i = G.clamp(Math.round(s * n), 0, n);
      return [G.lerp(mune[i][0], edge[i][0], f), G.lerp(mune[i][1], edge[i][1], f)];
    }
    return { mune, edge, at, n, x0, y0, len, wid };
  };

  function pathBlade(ctx, g, fromS) {
    const i0 = Math.round((fromS || 0) * g.n);
    ctx.beginPath();
    ctx.moveTo(g.mune[i0][0], g.mune[i0][1]);
    for (let i = i0 + 1; i <= g.n; i++) ctx.lineTo(g.mune[i][0], g.mune[i][1]);
    for (let i = g.n; i >= i0; i--) ctx.lineTo(g.edge[i][0], g.edge[i][1]);
    ctx.closePath();
  }
  B.path = pathBlade;

  // 地肌紋理（依鍛錬方向與次數）
  const hadaCache = {};
  B.hadaTex = function (type, folds) {
    const key = type + folds;
    if (hadaCache[key]) return hadaCache[key];
    const w = 1024, h = 128, c = G.makeCanvas(w, h), x = c.getContext('2d');
    const img = x.createImageData(w, h), d = img.data, N = G.noise;
    const fine = 1 + Math.min(folds, 18) / 8;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let v;
        if (type === '柾目') v = N.fbm(i * 0.004, j * 0.18 * fine, 4);
        else if (type === '杢目') { const r = N.fbm(i * 0.02 * fine, j * 0.08 * fine, 3); v = (Math.sin(r * 40) + 1) / 2 * 0.5 + N.fbm(i * 0.03, j * 0.1, 3) * 0.5; }
        else { const warp = N.fbm(i * 0.006, j * 0.03, 3) * 6; v = (Math.sin((j * 0.09 * fine + warp * 3)) + 1) / 2 * 0.55 + N.fbm(i * 0.012 * fine, j * 0.08 * fine, 4) * 0.45; }
        const k = (i + j * w) * 4, c2 = 110 + v * 120;
        d[k] = c2; d[k + 1] = c2 * 1.01; d[k + 2] = c2 * 1.05; d[k + 3] = 255;
      }
    x.putImageData(img, 0, 0);
    hadaCache[key] = c;
    return c;
  };

  // 燒入後的黑皮（氧化皮＋殘土）
  let _scale = null;
  function scaleTex() {
    if (_scale) return _scale;
    const w = 800, h = 120, c = G.makeCanvas(w, h), x = c.getContext('2d');
    const img = x.createImageData(w, h), d = img.data, N = G.makeNoise(4242);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const n = N.fbm(i * 0.02, j * 0.06, 5), f = N.n(i * 0.4, j * 0.4);
        const flake = n > 0.62 ? 18 : 0; // 剝落處露出較亮的鋼
        const v = 22 + n * 26 + f * 8 + flake;
        const k = (j * w + i) * 4; d[k] = v; d[k + 1] = v * 0.94; d[k + 2] = v * 0.88; d[k + 3] = 255;
      }
    x.putImageData(img, 0, 0);
    return (_scale = c);
  }

  // 主繪製
  // opt: { hamon:[0..1]*(64) 從刃算起的高度比例, hada:'板目', folds, polish:{scale, rough, lustre, hamonVis, hadaVis}, temps:[...], clay:{grid,cols,rows}, mei:'' }
  B.draw = function (ctx, g, opt) {
    const P = opt.polish || { scale: 1, rough: 1, lustre: 0, hamonVis: 0, hadaVis: 0 };
    const nakS = B.NAKAGO;
    ctx.save();

    // ---- 茎 ----
    ctx.save();
    pathBlade(ctx, g, 0);
    ctx.clip();
    ctx.fillStyle = '#2f2a26'; ctx.fillRect(g.x0 - 10, g.y0 - g.wid * 3, g.len * nakS + 12, g.wid * 6);
    // 鑢目
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    for (let s = 0.02; s < nakS - 0.01; s += 0.006) {
      const a = g.at(s, 0), b = g.at(s + 0.01, 1);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // 目釘穴
    const mk = g.at(nakS * 0.55, 0.45);
    ctx.fillStyle = '#070605'; ctx.beginPath(); ctx.arc(mk[0], mk[1], g.wid * 0.08, 0, Math.PI * 2); ctx.fill();
    // 銘
    if (opt.mei) {
      const p = g.at(nakS * 0.32, 0.35);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(0.02);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.font = `${Math.max(10, g.wid * 0.22)}px "Hiragino Mincho ProN","Noto Serif JP",serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(opt.mei, -g.wid * 0.4, 0);
      ctx.restore();
    }
    ctx.restore();

    // ---- 刀身 ----
    ctx.save();
    pathBlade(ctx, g, nakS);
    ctx.clip();
    const top = g.y0 - g.wid * 3, hgt = g.wid * 6, x1 = g.x0 + g.len * nakS;
    // 底色：鋼
    let gr = ctx.createLinearGradient(0, g.y0 - g.wid * 0.6, 0, g.y0 + g.wid * 1.1);
    gr.addColorStop(0, '#6e737a'); gr.addColorStop(0.35, '#9ea4ab'); gr.addColorStop(0.36, '#5d636b'); gr.addColorStop(1, '#868c93');
    ctx.fillStyle = gr; ctx.fillRect(x1, top, g.len, hgt);
    // 地肌
    if (P.hadaVis > 0) {
      ctx.globalAlpha = 0.15 + P.hadaVis * 0.35;
      ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(B.hadaTex(opt.hada || '板目', opt.folds || 10), x1, g.y0 - g.wid * 1.6, g.len * (1 - nakS), g.wid * 2.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // 拭い後的地鐵（深藍黑光澤）
    if (P.lustre > 0) {
      ctx.globalAlpha = P.lustre * 0.35; ctx.fillStyle = '#20252d'; ctx.fillRect(x1, top, g.len, hgt);
      ctx.globalAlpha = 1;
    }
    // 刃文
    if (opt.hamon && P.hamonVis > 0) drawHamon(ctx, g, opt.hamon, P.hamonVis);
    // 鎬筋
    ctx.strokeStyle = `rgba(230,235,240,${0.1 + P.lustre * 0.3})`; ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (B.P.shinogi) for (let s = nakS; s <= B.TIP; s += 0.01) { const p = g.at(s, 0.3); s === nakS ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
    ctx.stroke();
    // 研磨傷
    if (P.rough > 0.02) drawScratches(ctx, g, P.rough);
    // 黑皮（燒入後的氧化皮）
    if (P.scale > 0.01) {
      ctx.globalAlpha = P.scale;
      ctx.fillStyle = '#1d1a18'; ctx.fillRect(x1, top, g.len, hgt);
      ctx.globalAlpha = P.scale * 0.9;
      ctx.drawImage(scaleTex(), x1, g.y0 - g.wid * 1.6, g.len * (1 - nakS), g.wid * 2.8);
      ctx.globalAlpha = 1;
    }
    // 焼刃土
    if (opt.clay) drawClay(ctx, g, opt.clay);
    // 高光帶
    gr = ctx.createLinearGradient(0, g.y0 - g.wid * 0.5, 0, g.y0 + g.wid);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.28, `rgba(255,255,255,${0.05 + P.lustre * 0.12})`); gr.addColorStop(0.32, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(x1, top, g.len, hgt);
    // 發光（加熱中）
    if (opt.temps) {
      ctx.globalCompositeOperation = 'lighter';
      const n = opt.temps.length;
      for (let i = 0; i < n; i++) {
        const s0 = nakS + (i / n) * (1 - nakS), s1 = nakS + ((i + 1) / n) * (1 - nakS);
        const a = g.at(s0, 0), b = g.at(s1, 1);
        ctx.fillStyle = G.heatCss(opt.temps[i], 0.95);
        ctx.fillRect(a[0] - 1, g.y0 - g.wid * 3, b[0] - a[0] + 2, g.wid * 6);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // 輪廓
    pathBlade(ctx, g, 0);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    // 鎺（はばき）位置的段差（区）
    const m0 = g.at(nakS, 0), m1 = g.at(nakS, 1);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
    ctx.restore();
  };

  function drawHamon(ctx, g, hamon, vis) {
    const nakS = B.NAKAGO, n = hamon.length;
    const hAt = (s) => { const u = G.clamp((s - nakS) / (1 - nakS), 0, 1) * (n - 1), i = Math.floor(u), k = u - i; return G.lerp(hamon[i], hamon[Math.min(n - 1, i + 1)], k); };
    ctx.beginPath();
    let first = true;
    for (let s = nakS; s <= 1.0001; s += 0.004) {
      let h = hAt(s);
      if (s > B.TIP - 0.01) h = Math.max(h, 0.3 + (s - B.TIP + 0.01) * 2); // 帽子
      const nie = (G.noise.n(s * 400, 3) - 0.5) * 0.03;
      const p = g.at(Math.min(s, 1), G.clamp(1 - h + nie, 0, 1));
      first ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); first = false;
    }
    for (let i = g.n; i >= Math.round(nakS * g.n); i--) ctx.lineTo(g.edge[i][0], g.edge[i][1] + 2);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = `rgba(232,236,240,${0.25 + vis * 0.5})`;
    ctx.fillRect(g.x0, g.y0 - g.wid * 3, g.len, g.wid * 6);
    // 沸（にえ）：邊界的細亮粒
    ctx.restore();
    ctx.save();
    ctx.lineWidth = Math.max(2, g.wid * 0.05);
    ctx.strokeStyle = `rgba(255,255,255,${vis * 0.35})`;
    ctx.filter = 'blur(1.5px)';
    ctx.beginPath(); first = true;
    for (let s = nakS; s <= B.TIP; s += 0.004) {
      const p = g.at(s, 1 - hAt(s));
      first ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); first = false;
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawScratches(ctx, g, rough) {
    ctx.save();
    const count = Math.round(40 + rough * 260);
    ctx.lineWidth = 0.6 + rough * 1.2;
    for (let i = 0; i < count; i++) {
      const s = B.NAKAGO + ((i * 0.7548) % 1) * (1 - B.NAKAGO), f = (i * 0.5698) % 1;
      const p = g.at(s, f), l = 6 + rough * 40;
      ctx.strokeStyle = i % 3 ? `rgba(30,32,36,${rough * 0.5})` : `rgba(220,225,230,${rough * 0.35})`;
      ctx.beginPath(); ctx.moveTo(p[0] - l, p[1] + l * 0.12); ctx.lineTo(p[0] + l, p[1] - l * 0.12); ctx.stroke();
    }
    ctx.restore();
  }

  function drawClay(ctx, g, clay) {
    const { grid, cols, rows } = clay;
    // 薄土底層
    ctx.fillStyle = 'rgba(92,84,74,0.55)';
    ctx.fillRect(g.x0, g.y0 - g.wid * 3, g.len, g.wid * 6);
    for (let c = 0; c < cols; c++) {
      const N0 = B.NAKAGO, s0 = N0 + (c / cols) * (1 - N0), s1 = N0 + ((c + 1) / cols) * (1 - N0);
      for (let r = 0; r < rows; r++) {
        const v = grid[c * rows + r];
        if (v <= 0) continue;
        const a = g.at(s0, r / rows), b = g.at(s1, (r + 1) / rows);
        const shade = 70 + G.noise.n(c * 0.7, r * 0.7) * 30;
        ctx.fillStyle = `rgba(${shade + 20},${shade + 10},${shade},${0.6 + v * 0.4})`;
        ctx.fillRect(a[0] - 0.5, Math.min(a[1], b[1]) - 0.5, b[0] - a[0] + 1.5, Math.abs(b[1] - a[1]) + 1.5);
      }
    }
  }

  // 從焼刃土網格計算刃文（每欄從刃往上，遇到厚土就是刃文邊界）
  B.hamonFromClay = function (clay, samples) {
    const { grid, cols, rows } = clay, out = [];
    for (let c = 0; c < cols; c++) {
      let r = rows - 1, h = rows;
      for (; r >= 0; r--) if (grid[c * rows + r] > 0.5) { h = rows - 1 - r; break; }
      if (r < 0) h = rows; // 沒有厚土：整片都燒硬
      out.push(h / rows);
    }
    // 平滑並重新取樣，並加入一點自然的「沸」起伏
    const res = [];
    for (let i = 0; i < samples; i++) {
      const u = (i / (samples - 1)) * (cols - 1);
      let sum = 0, wsum = 0;
      for (let k = -3; k <= 3; k++) { const j = G.clamp(Math.round(u) + k, 0, cols - 1), w = Math.exp(-(k * k) / 4); sum += out[j] * w; wsum += w; }
      res.push(G.clamp(sum / wsum + (G.noise.n(i * 0.8, 9) - 0.5) * 0.03, 0.02, 1));
    }
    return res;
  };

  // 刃文分類
  B.classifyHamon = function (h) {
    const mean = h.reduce((a, b) => a + b, 0) / h.length;
    let varr = 0, cross = 0;
    for (let i = 0; i < h.length; i++) { varr += (h[i] - mean) ** 2; if (i && (h[i] - mean) * (h[i - 1] - mean) < 0) cross++; }
    const sd = Math.sqrt(varr / h.length);
    let type;
    if (sd < 0.03) type = '直刃';
    else if (cross < 8) type = '湾れ';
    else if (sd < 0.09) type = '互の目';
    else type = '丁子';
    return { type, mean, sd, min: Math.min(...h), max: Math.max(...h) };
  };
})(window.G);
