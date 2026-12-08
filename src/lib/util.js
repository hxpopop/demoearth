/** 纯数学 / 缓动 / 确定性随机 —— 全部无副作用，可被任意 t 重复调用 */

export const TAU = Math.PI * 2;

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, p) => a + (b - a) * p;
export const inv = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a)));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (p) => p * p * (3 - 2 * p);

/** 带淡入淡出的可见度窗口 */
export const win = (t, a, b, fi = 0.35, fo = 0.35) =>
  Math.min(seg(t, a, a + fi), 1 - seg(t, b - fo, b));

export const E = {
  lin: (p) => p,
  in2: (p) => p * p,
  in3: (p) => p * p * p,
  out2: (p) => 1 - (1 - p) * (1 - p),
  out3: (p) => 1 - Math.pow(1 - p, 3),
  out4: (p) => 1 - Math.pow(1 - p, 4),
  out5: (p) => 1 - Math.pow(1 - p, 5),
  io3: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  io5: (p) => (p < 0.5 ? 16 * p * p * p * p * p : 1 - Math.pow(-2 * p + 2, 5) / 2),
  outExpo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
  inExpo: (p) => (p <= 0 ? 0 : Math.pow(2, 10 * p - 10)),
  outBack: (p, s = 1.5) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
  sine: (p) => 0.5 - 0.5 * Math.cos(Math.PI * p),
};

/** 整数哈希：跨浏览器、跨运行完全一致（禁止 Math.random 的替代品） */
export function hash(n) {
  let x = n | 0;
  x = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x ^ 0xc2b2ae35, 0x27d4eb2f);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** 确定性伪随机序列（只在初始化时用来铺粒子，不在渲染帧里使用） */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** hex -> rgba() */
export function rgba(hex, a = 1) {
  if (hex.startsWith('rgba')) return hex.replace(/,\s*[\d.]+\)$/, `,${a})`);
  const h = hex.replace('#', '');
  const n = h.length === 3
    ? parseInt(h.split('').map((c) => c + c).join(''), 16)
    : parseInt(h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

/** 颜色插值（rgb 空间，够用且稳定） */
export function mixHex(a, b, p) {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, p));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, p));
  const bl = Math.round(lerp(pa & 255, pb & 255, p));
  return `rgb(${r},${g},${bl})`;
}

/** 呼吸感：0..1 的平滑脉冲 */
export const breathe = (t, freq = 0.8, phase = 0) => 0.5 + 0.5 * Math.sin(t * freq * TAU + phase);

/** 节拍脉冲：距离最近一拍越近越亮，指数衰减 */
export function pulse(t, bpm, offset = 0, sharp = 5) {
  const beat = 60 / bpm;
  const x = (t - offset) / beat;
  const frac = x - Math.floor(x);
  return Math.exp(-frac * sharp);
}
