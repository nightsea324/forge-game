// 第一人稱 2.5D 鍛冶場：多層視差 + 程序化材質 + 火光
(function (G) {
  const R = (G.R = {});
  let W = 0, H = 0, tex = {};

  // ---------- 程序化材質（尺寸改變時重建）----------
  function paint(w, h, fn) {
    const c = G.makeCanvas(w, h), x = c.getContext('2d');
    const img = x.createImageData(c.width, c.height), d = img.data;
    for (let j = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++) {
        const p = (j * c.width + i) * 4, col = fn(i, j);
        d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = col[3] == null ? 255 : col[3];
      }
    x.putImageData(img, 0, 0);
    return c;
  }

  R.build = function (w, h) {
    W = w; H = h;
    const N = G.noise;
    const s = 0.5; // 材質以半解析度產生再放大，兼顧速度
    // 牆：舊木板 + 土牆
    tex.wall = paint(W * 1.7 * s, H * 0.75 * s, (i, j) => {
      const x = i / s, y = j / s;
      const plank = Math.floor(x / 110);
      const seam = (x % 110) < 3 ? 0.35 : 1;
      const grain = N.fbm(x * 0.004 + plank * 13, y * 0.06, 4);
      const knot = N.fbm(x * 0.02, y * 0.02, 2);
      const v = (0.55 + grain * 0.6 + knot * 0.2) * seam;
      const soot = G.smooth(0, H * 0.75, y) * 0.3 + 0.7; // 上方較黑（煤）
      return [42 * v * soot, 30 * v * soot, 22 * v * soot];
    });
    // 土間（地面）
    tex.floor = paint(W * 1.7 * s, H * 0.45 * s, (i, j) => {
      const x = i / s, y = j / s;
      const n = N.fbm(x * 0.01, y * 0.03, 5), f = N.n(x * 0.3, y * 0.3);
      const v = 0.6 + n * 0.6 + f * 0.15;
      return [48 * v, 38 * v, 30 * v];
    });
    // 金床頂面：研磨過的鋼
    tex.anvilTop = paint(320, 120, (i, j) => {
      const n = N.fbm(i * 0.05, j * 0.3, 3), sc = N.n(i * 0.8, j * 0.05);
      const v = 95 + n * 50 + sc * 25;
      return [v, v * 0.98, v * 0.96];
    });
    tex.anvilSide = paint(320, 160, (i, j) => {
      const n = N.fbm(i * 0.03 + 50, j * 0.03, 5), rust = N.fbm(i * 0.02, j * 0.02 + 9, 3);
      const v = 34 + n * 30;
      return [v + rust * 18, v + rust * 6, v];
    });
    // 炭床：一塊塊松炭，縫隙透出火光
    const rl = G.rng(77), lumps = [];
    for (let k = 0; k < 340; k++) {
      const a = rl() * Math.PI * 2, r = Math.sqrt(rl());
      const pts = [], n = 5 + ((rl() * 3) | 0), rad = 7 + rl() * 12;
      for (let q = 0; q < n; q++) { const b = (q / n) * Math.PI * 2 + rl() * 0.5; pts.push([Math.cos(b) * rad * (0.7 + rl() * 0.5), Math.sin(b) * rad * 0.6 * (0.7 + rl() * 0.5)]); }
      lumps.push({ x: 210 + Math.cos(a) * r * 200, y: 80 + Math.sin(a) * r * 72, pts, shade: 14 + rl() * 22, heat: rl() });
    }
    lumps.sort((p, q) => p.y - q.y);
    const lumpPath = (x, L) => { x.beginPath(); L.pts.forEach((p, q) => (q ? x.lineTo(L.x + p[0], L.y + p[1]) : x.moveTo(L.x + p[0], L.y + p[1]))); x.closePath(); };
    tex.coal = G.makeCanvas(420, 160);
    {
      const x = tex.coal.getContext('2d');
      for (const L of lumps) {
        lumpPath(x, L);
        const g = x.createLinearGradient(0, L.y - 12, 0, L.y + 10);
        g.addColorStop(0, `rgb(${L.shade + 26},${L.shade + 24},${L.shade + 22})`); g.addColorStop(1, `rgb(${L.shade * 0.4},${L.shade * 0.38},${L.shade * 0.36})`);
        x.fillStyle = g; x.fill();
        x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 1; x.stroke();
      }
    }
    tex.coalHot = [0, 1].map((k) => {
      const c = G.makeCanvas(420, 160), x = c.getContext('2d'), rk = G.rng(91 + k * 13);
      for (const L of lumps) {
        const h = (L.heat * 0.6 + rk() * 0.4) * (1 - Math.hypot((L.x - 210) / 210, (L.y - 80) / 80) * 0.7);
        if (h < 0.25) continue;
        lumpPath(x, L);
        x.strokeStyle = `rgba(255,${110 + h * 110},${30 + h * 40},${h})`; x.lineWidth = 1.5 + h * 2.5; x.stroke();
        x.fillStyle = `rgba(255,90,20,${h * 0.35})`; x.fill();
      }
      return c;
    });
    // 火床的土台
    tex.hearth = paint(520, 260, (i, j) => {
      const n = N.fbm(i * 0.02, j * 0.03, 5), c = N.n(i * 0.15, j * 0.15);
      const v = 0.6 + n * 0.5 + c * 0.1;
      return [70 * v, 52 * v, 40 * v];
    });
    // 研磨／工作台用的木桌
    tex.bench = paint(W * s, H * s, (i, j) => {
      const x = i / s, y = j / s;
      const g = N.fbm(x * 0.002, y * 0.03, 5), r = N.n(x * 0.004, y * 0.25);
      const v = 0.55 + g * 0.7 + r * 0.1;
      return [70 * v, 48 * v, 30 * v];
    });
  };

  // ---------- 攝影機 ----------
  // cam.x：0 = 看金床，-1 = 看火床
  R.cam = { x: 0, tx: 0, mx: 0, my: 0, shake: 0 };
  function off(depth) {
    const c = R.cam;
    const sx = (Math.random() - 0.5) * c.shake * 14 * depth;
    const sy = (Math.random() - 0.5) * c.shake * 14 * depth;
    return [-c.x * W * 0.42 * depth - c.mx * 26 * depth + sx, -c.my * 14 * depth + sy];
  }
  R.anvilPos = function () { const o = off(1); return { x: W * 0.55 + o[0], y: H * 0.62 + o[1] }; };
  R.hearthPos = function () { const o = off(0.82); return { x: W * 0.1 + o[0], y: H * 0.6 + o[1] }; };

  // ---------- 火花粒子 ----------
  const sparks = [];
  R.spark = function (x, y, n, temp, kind) {
    for (let i = 0; i < n; i++) {
      const a = kind === 'up' ? G.rand(-Math.PI * 0.9, -Math.PI * 0.1) : G.rand(-Math.PI, 0);
      const sp = kind === 'burn' ? G.rand(200, 700) : G.rand(150, 600);
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, life: G.rand(0.3, kind === 'burn' ? 1.4 : 0.9), t: temp + G.rand(-80, 80), kind });
    }
  };
  const steam = [];
  R.steam = function (x, y, n) {
    for (let i = 0; i < n; i++) steam.push({ x: x + G.rand(-W * 0.2, W * 0.2), y: y + G.rand(-10, 10), vx: G.rand(-20, 20), vy: G.rand(-160, -60), r: G.rand(20, 60), life: G.rand(1.5, 3), max: 3 });
  };
  R.updateParticles = function (dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.t -= 500 * dt;
      if (p.kind === 'burn' && Math.random() < 0.03 && p.life > 0.3) { // 燃燒中的鋼：星形分岔火花
        for (let k = 0; k < 4; k++) sparks.push({ x: p.x, y: p.y, vx: G.rand(-200, 200), vy: G.rand(-200, 200), life: 0.15, t: 1400, kind: 'star' });
      }
      if (p.life <= 0) sparks.splice(i, 1);
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const p = steam[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 30 * dt; p.life -= dt;
      if (p.life <= 0) steam.splice(i, 1);
    }
    R.cam.shake = Math.max(0, R.cam.shake - dt * 4);
  };
  R.drawParticles = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const p of sparks) {
      ctx.strokeStyle = G.heatCss(Math.max(p.t, 700), G.clamp(p.life * 2, 0, 1));
      ctx.lineWidth = p.kind === 'star' ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
    }
    ctx.restore();
    for (const p of steam) {
      const a = (p.life / p.max) * 0.25;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(200,200,205,${a})`); g.addColorStop(1, 'rgba(200,200,205,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  };

  // ---------- 鍛冶場 ----------
  // env: { fire: 爐溫, bellows: 0..1, night: 0..1 }
  R.drawForge = function (ctx, env, time) {
    const fireK = G.clamp((env.fire - 700) / 700, 0, 1);
    const flick = 0.85 + 0.15 * Math.sin(time * 13) * Math.sin(time * 7.3 + 1) + Math.random() * 0.05;
    const night = env.night || 0;

    // 牆
    let o = off(0.5);
    ctx.drawImage(tex.wall, -W * 0.35 + o[0], -H * 0.05 + o[1], W * 1.7, H * 0.75);
    // 窗（月光）
    drawWindow(ctx, W * 0.78 + o[0], H * 0.12 + o[1], night);
    // 牆上掛的工具剪影
    drawHangingTools(ctx, W * 0.3 + o[0], H * 0.1 + o[1]);

    // 地面
    o = off(0.9);
    ctx.drawImage(tex.floor, -W * 0.35 + o[0], H * 0.6 + o[1], W * 1.7, H * 0.45);
    // 牆與地面的過渡陰影
    let g = ctx.createLinearGradient(0, H * 0.55 + o[1], 0, H * 0.7 + o[1]);
    g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.55 + o[1], W, H * 0.15);

    // 水舟（右側）
    drawWaterTrough(ctx, W * 1.12 + off(0.95)[0], H * 0.74 + off(0.95)[1], env);

    // 火床
    drawHearth(ctx, env, fireK, flick, time);

    // 金床
    drawAnvil(ctx, fireK, flick);

    return { fireK, flick };
  };

  function drawWindow(ctx, x, y, night) {
    const w = W * 0.12, h = H * 0.18;
    const sky = night > 0.5 ? [18, 26, 48] : [60, 70, 90];
    ctx.fillStyle = `rgb(${sky})`; ctx.fillRect(x, y, w, h);
    if (night > 0.5) { ctx.fillStyle = 'rgba(230,235,255,0.9)'; ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.3, h * 0.08, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#140d08'; ctx.lineWidth = 5;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + (w * i) / 4, y); ctx.lineTo(x + (w * i) / 4, y + h); ctx.stroke(); }
    ctx.lineWidth = 8; ctx.strokeRect(x, y, w, h);
    // 光束
    const g = ctx.createLinearGradient(x, y, x - w, y + h * 3);
    g.addColorStop(0, night > 0.5 ? 'rgba(120,140,200,0.08)' : 'rgba(160,170,190,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x - w * 0.2, y + h * 3.2); ctx.lineTo(x - w * 1.5, y + h * 3.2); ctx.closePath(); ctx.fill();
  }

  function drawHangingTools(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = 'rgba(10,8,6,0.85)'; ctx.fillStyle = 'rgba(10,8,6,0.85)'; ctx.lineCap = 'round';
    // 箸（火鉗）
    for (let k = 0; k < 3; k++) {
      const bx = x + k * 38;
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx - 6, y + 170); ctx.moveTo(bx + 4, y); ctx.lineTo(bx + 12, y + 170); ctx.stroke();
    }
    // 鎚
    for (let k = 0; k < 2; k++) {
      const bx = x + 160 + k * 70;
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(bx, y + 10); ctx.lineTo(bx, y + 140); ctx.stroke();
      ctx.fillRect(bx - 22, y + 130, 44, 26);
    }
    ctx.restore();
  }

  function drawWaterTrough(ctx, x, y, env) {
    const w = W * 0.34, h = H * 0.16;
    ctx.fillStyle = '#2b1d12'; ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = '#1a120b'; ctx.fillRect(x - w / 2, y, w, 10);
    const g = ctx.createLinearGradient(0, y + 8, 0, y + 30);
    g.addColorStop(0, 'rgba(40,55,60,1)'); g.addColorStop(1, 'rgba(15,20,22,1)');
    ctx.fillStyle = g; ctx.fillRect(x - w / 2 + 12, y + 10, w - 24, 22);
  }

  function drawHearth(ctx, env, fireK, flick, time) {
    const p = R.hearthPos();
    const w = W * 0.46, h = H * 0.36;
    const x = p.x - w / 2, y = p.y - h * 0.35;
    // 鞴（左後方的木箱）
    const bx = x - W * 0.2, by = y - h * 0.05;
    ctx.fillStyle = '#3a2716'; ctx.fillRect(bx, by, W * 0.2, h * 0.75);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(bx, by + (i * h * 0.75) / 5, W * 0.2, 3);
    const push = env.bellows ? Math.sin(time * 9) * 0.5 + 0.5 : 0.5;
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(bx + W * 0.03 + push * W * 0.08, by + h * 0.35); ctx.lineTo(bx + W * 0.03 + push * W * 0.08, by + h * 0.75); ctx.stroke();
    // 火床本體（土）
    ctx.drawImage(tex.hearth, x, y, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y, w, 8);
    // 炭床凹槽
    const cx = x + w * 0.12, cy = y + h * 0.02, cw = w * 0.76, ch = h * 0.36;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx + cw / 2, cy + ch / 2, cw / 2, ch / 2, 0, 0, Math.PI * 2); ctx.clip();
    const glow = ctx.createRadialGradient(cx + cw / 2, cy + ch / 2, 0, cx + cw / 2, cy + ch / 2, cw / 2);
    glow.addColorStop(0, G.heatCss(env.fire + 50, (0.5 + fireK * 0.5) * flick)); glow.addColorStop(1, G.heatCss(env.fire - 250, 0.6));
    ctx.fillStyle = '#120804'; ctx.fillRect(cx, cy, cw, ch);
    ctx.fillStyle = glow; ctx.fillRect(cx, cy, cw, ch);
    ctx.drawImage(tex.coal, cx, cy, cw, ch);
    ctx.globalCompositeOperation = 'lighter';
    const a0 = (0.25 + fireK * 0.75) * flick;
    const mix = Math.sin(time * 2.1) * 0.5 + 0.5;
    ctx.globalAlpha = a0 * mix; ctx.drawImage(tex.coalHot[0], cx, cy, cw, ch);
    ctx.globalAlpha = a0 * (1 - mix); ctx.drawImage(tex.coalHot[1], cx, cy, cw, ch);
    ctx.globalAlpha = 1;
    // 炭火中心更亮
    const g = ctx.createRadialGradient(cx + cw / 2, cy + ch * 0.55, 0, cx + cw / 2, cy + ch * 0.55, cw * 0.4);
    g.addColorStop(0, G.heatCss(env.fire, 0.6 * flick)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(cx, cy, cw, ch);
    ctx.restore();
    // 火焰（送風時更高）
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fh = h * (0.15 + fireK * 0.35 + (env.bellows ? 0.12 : 0));
    for (let i = 0; i < 7; i++) {
      const fx = cx + cw * (0.2 + i * 0.1) + Math.sin(time * 5 + i) * 6;
      const hh = fh * (0.6 + 0.4 * Math.sin(time * (7 + i) + i * 2) * Math.random());
      const fg = ctx.createRadialGradient(fx, cy + ch * 0.4, 0, fx, cy + ch * 0.4 - hh * 0.4, hh);
      fg.addColorStop(0, G.heatCss(env.fire - 100, 0.35)); fg.addColorStop(1, 'rgba(120,30,0,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(fx, cy + ch * 0.4 - hh * 0.35, hh * 0.25, hh * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    R._coalRect = { x: cx, y: cy, w: cw, h: ch };
  }

  function drawAnvil(ctx, fireK, flick) {
    const p = R.anvilPos();
    const tw = W * 0.3, bw = W * 0.38, th = H * 0.1, fh = H * 0.2;
    const ty = p.y;
    // 前面
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p.x - bw / 2, ty + th); ctx.lineTo(p.x + bw / 2, ty + th); ctx.lineTo(p.x + bw / 2 * 0.98, ty + th + fh); ctx.lineTo(p.x - bw / 2 * 0.98, ty + th + fh); ctx.closePath();
    ctx.clip(); ctx.drawImage(tex.anvilSide, p.x - bw / 2, ty + th, bw, fh);
    let g = ctx.createLinearGradient(0, ty + th, 0, ty + th + fh);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)');
    ctx.fillStyle = g; ctx.fillRect(p.x - bw / 2, ty + th, bw, fh);
    ctx.restore();
    // 頂面（梯形）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p.x - tw / 2, ty); ctx.lineTo(p.x + tw / 2, ty); ctx.lineTo(p.x + bw / 2, ty + th); ctx.lineTo(p.x - bw / 2, ty + th); ctx.closePath();
    ctx.clip();
    ctx.drawImage(tex.anvilTop, p.x - bw / 2, ty, bw, th);
    // 火光反射（左側暖色）
    g = ctx.createLinearGradient(p.x - bw / 2, 0, p.x + bw / 2, 0);
    g.addColorStop(0, `rgba(255,120,40,${0.18 + fireK * 0.25 * flick})`); g.addColorStop(0.6, 'rgba(255,120,40,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = g; ctx.fillRect(p.x - bw / 2, ty, bw, th);
    ctx.restore();
    // 邊緣高光
    ctx.strokeStyle = 'rgba(210,200,190,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - bw / 2, ty + th); ctx.lineTo(p.x + bw / 2, ty + th); ctx.stroke();
    R._anvilRect = { x: p.x, y: ty, tw, bw, th };
  }

  // ---------- 火光與暗角 ----------
  R.drawLighting = function (ctx, env, extraLights, time) {
    const fireK = G.clamp((env.fire - 700) / 700, 0, 1);
    const flick = 0.9 + 0.1 * Math.sin(time * 11) + Math.random() * 0.04;
    const night = env.night || 0;
    // 環境暗化
    ctx.fillStyle = `rgba(0,0,8,${0.25 + night * 0.45})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const hp = R.hearthPos();
    const rad = W * (0.35 + fireK * 0.35);
    let g = ctx.createRadialGradient(hp.x, hp.y - H * 0.05, 0, hp.x, hp.y - H * 0.05, rad);
    g.addColorStop(0, `rgba(255,110,30,${(0.2 + fireK * 0.3) * flick})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const L of extraLights || []) {
      const c = G.heatColor(L.t);
      if (c[3] <= 0) continue;
      g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      g.addColorStop(0, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${c[3] * 0.35})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    ctx.restore();
    R.vignette(ctx, 0.75);
  };
  R.vignette = function (ctx, k) {
    const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.25, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };

  // ---------- 熱鋼塊（折返鍛錬用）----------
  // piece: { temp, len(0.6..1.6), coated, layers }
  R.drawBillet = function (ctx, x, y, piece, scale, onAnvil) {
    const L = 120 * scale * piece.len, T = 46 * scale / Math.sqrt(piece.len), D = 22 * scale;
    // テコ棒（從左下方伸向玩家）
    ctx.save();
    ctx.strokeStyle = '#2a2622'; ctx.lineWidth = 10 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - L / 2, y + D * 0.5); ctx.lineTo(x - L / 2 - W * 0.4, y + H * 0.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 3 * scale;
    ctx.beginPath(); ctx.moveTo(x - L / 2, y + D * 0.3); ctx.lineTo(x - L / 2 - W * 0.4, y + H * 0.48); ctx.stroke();
    // 鋼塊頂面與側面
    const c = G.heatColor(piece.temp);
    const dark = [46, 40, 37];
    const mix = (k) => `rgb(${(dark[0] * (1 - c[3]) + c[0] * c[3] * k) | 0},${(dark[1] * (1 - c[3]) + c[1] * c[3] * k) | 0},${(dark[2] * (1 - c[3]) + c[2] * c[3] * k) | 0})`;
    ctx.fillStyle = mix(0.75);
    roundRect(ctx, x - L / 2, y - T / 2 + D * 0.5, L, T, 6 * scale); ctx.fill();
    ctx.fillStyle = mix(1);
    roundRect(ctx, x - L / 2, y - T / 2, L, T * 0.8, 6 * scale); ctx.fill();
    // 氧化皮／藁灰紋理
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 14; i++) {
      const sx = x - L / 2 + ((i * 37) % 100) / 100 * L, sy = y - T / 2 + ((i * 53) % 70) / 100 * T;
      ctx.fillStyle = piece.coated ? 'rgba(120,110,95,1)' : 'rgba(10,8,8,1)';
      ctx.beginPath(); ctx.ellipse(sx, sy, 6 * scale, 3 * scale, 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 折返的切口線
    if (piece.cut) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - T / 2); ctx.lineTo(x, y + T * 0.3); ctx.stroke(); }
    // 發光
    if (c[3] > 0) {
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x, y, 0, x, y, L * 0.9);
      gg.addColorStop(0, G.heatCss(piece.temp, 0.4)); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - L, y - L, L * 2, L * 2);
    }
    ctx.restore();
    return { L, T };
  };

  // ---------- 鎚（第一人稱前景）----------
  R.drawHammer = function (ctx, tx, ty, swing) {
    // swing: 0 = 舉起, 1 = 擊中
    const restX = W * 0.86, restY = H * 0.56;
    const hx = G.lerp(restX, tx + 20, swing), hy = G.lerp(restY, ty - 26, swing);
    const ang = G.lerp(0.25, -0.05, swing);
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(ang);
    // 柄
    const hl = H * 0.75;
    let g = ctx.createLinearGradient(-10, 0, 10, 0);
    g.addColorStop(0, '#3b2a1a'); g.addColorStop(0.5, '#7a5a3a'); g.addColorStop(1, '#2a1c10');
    ctx.fillStyle = g; ctx.fillRect(40, -9, hl, 18);
    // 頭
    const hw = 90, hh = 54;
    g = ctx.createLinearGradient(0, -hh / 2, 0, hh / 2);
    g.addColorStop(0, '#6d6862'); g.addColorStop(0.3, '#3d3a37'); g.addColorStop(1, '#141312');
    ctx.fillStyle = g; roundRect(ctx, -hw / 2, -hh / 2, hw, hh, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,60,0.15)'; ctx.fillRect(-hw / 2, -hh / 2, hw, 6);
    ctx.restore();
  };

  // 鉗子（箸）從左下伸入
  R.drawTongs = function (ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = '#1e1b18'; ctx.lineCap = 'round';
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(W * 0.0, H * 1.05); ctx.stroke();
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(W * 0.06, H * 1.08); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(W * 0.0, H * 1.03); ctx.stroke();
    ctx.restore();
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  R.roundRect = roundRect;

  R.drawBench = function (ctx) {
    ctx.drawImage(tex.bench, 0, 0, W, H);
  };
  R.size = () => ({ W, H });
})(window.G);
