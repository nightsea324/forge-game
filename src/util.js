// 共用工具：亂數、雜訊、黑體輻射色、數學
window.G = window.G || {};
window.G.ui = window.G.ui || {};

(function (G) {
  // ---- 可重現亂數 ----
  G.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  };

  // ---- 2D value noise + fbm ----
  G.makeNoise = function (seed) {
    const r = G.rng(seed);
    const perm = new Float32Array(512 * 512);
    for (let i = 0; i < perm.length; i++) perm[i] = r();
    const fade = (t) => t * t * (3 - 2 * t);
    function n(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const x0 = xi & 511, y0 = yi & 511, x1 = (x0 + 1) & 511, y1 = (y0 + 1) & 511;
      const a = perm[y0 * 512 + x0], b = perm[y0 * 512 + x1];
      const c = perm[y1 * 512 + x0], d = perm[y1 * 512 + x1];
      const u = fade(xf), v = fade(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function fbm(x, y, oct) {
      let sum = 0, amp = 0.5, f = 1, norm = 0;
      for (let i = 0; i < (oct || 4); i++) {
        sum += n(x * f, y * f) * amp;
        norm += amp; amp *= 0.5; f *= 2;
      }
      return sum / norm;
    }
    return { n, fbm };
  };

  G.noise = G.makeNoise(1337);

  // ---- 鋼的發光色（以攝氏溫度近似黑體輻射，在昏暗鍛冶場中所見）----
  const HEAT = [
    [450, 0, 0, 0, 0],
    [550, 70, 4, 0, 0.25],
    [650, 135, 12, 2, 0.5],
    [750, 190, 32, 6, 0.7],
    [850, 232, 78, 12, 0.85],
    [950, 255, 128, 30, 0.95],
    [1050, 255, 176, 62, 1],
    [1150, 255, 214, 110, 1],
    [1250, 255, 238, 170, 1],
    [1350, 255, 252, 228, 1],
    [1500, 255, 255, 255, 1],
  ];
  // 回傳 [r,g,b,強度0..1]
  G.heatColor = function (t) {
    if (t <= HEAT[0][0]) return [0, 0, 0, 0];
    for (let i = 1; i < HEAT.length; i++) {
      if (t <= HEAT[i][0]) {
        const a = HEAT[i - 1], b = HEAT[i];
        const k = (t - a[0]) / (b[0] - a[0]);
        return [
          a[1] + (b[1] - a[1]) * k,
          a[2] + (b[2] - a[2]) * k,
          a[3] + (b[3] - a[3]) * k,
          a[4] + (b[4] - a[4]) * k,
        ];
      }
    }
    return [255, 255, 255, 1];
  };
  G.heatCss = function (t, alphaMul) {
    const c = G.heatColor(t);
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] * (alphaMul == null ? 1 : alphaMul)).toFixed(3)})`;
  };
  // 色名（鍛冶師的說法）
  G.heatName = function (t) {
    if (t < 550) return '無色（黑）';
    if (t < 680) return '暗紅';
    if (t < 780) return '櫻桃紅';
    if (t < 880) return '明紅～柿色';
    if (t < 1000) return '橙';
    if (t < 1120) return '黃橙';
    if (t < 1230) return '黃';
    if (t < 1330) return '淡黃～白（沸く）';
    return '耀白（燃える）';
  };

  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (a, b, t) => { const k = G.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  G.approach = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);
  G.rand = (a, b) => a + Math.random() * (b - a);
  G.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

  G.makeCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    return c;
  };
})(window.G);
