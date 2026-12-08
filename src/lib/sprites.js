/**
 * 预渲染精灵缓存
 * 发光 / 颗粒 / 暗角这类"每帧都要用"的位图只算一次，
 * 避免逐帧 createRadialGradient + shadowBlur 带来的抖动与掉帧。
 * 全部由固定参数生成，不包含随机数。
 */
import { rgba, rng } from './util.js';

const cache = new Map();

function make(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** 圆形辉光：中心 1 → 边缘 0 的四段衰减，比 shadowBlur 更可控 */
export function glowSprite(color) {
  const key = 'glow:' + color;
  if (cache.has(key)) return cache.get(key);
  const S = 256;
  const c = make(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0.00, rgba(color, 1.0));
  g.addColorStop(0.08, rgba(color, 0.62));
  g.addColorStop(0.22, rgba(color, 0.26));
  g.addColorStop(0.46, rgba(color, 0.075));
  g.addColorStop(0.72, rgba(color, 0.018));
  g.addColorStop(1.00, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  cache.set(key, c);
  return c;
}

/** 椭圆辉光（轨道 / 地平线用） */
export function ellipseGlow(color) {
  const key = 'eglow:' + color;
  if (cache.has(key)) return cache.get(key);
  const W = 512, H = 512;
  const c = make(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
  g.addColorStop(0, rgba(color, 0.85));
  g.addColorStop(0.35, rgba(color, 0.20));
  g.addColorStop(0.7, rgba(color, 0.035));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  cache.set(key, c);
  return c;
}

/** 胶片颗粒：256 的噪点贴图，确定性生成 */
export function grainTile(seed = 7) {
  const key = 'grain';
  if (cache.has(key)) return cache.get(key);
  const S = 256;
  const c = make(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const rnd = rng(seed);
  for (let i = 0; i < S * S; i++) {
    const v = rnd();
    const lum = v > 0.5 ? 255 : 0;
    const a = Math.pow(Math.abs(v - 0.5) * 2, 2.2) * 255 * 0.55;
    img.data[i * 4] = lum;
    img.data[i * 4 + 1] = lum;
    img.data[i * 4 + 2] = lum;
    img.data[i * 4 + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}

/** 暗角：一次性生成整幅渐变 */
export function vignetteSprite(w, h, strength = 0.55) {
  const key = `vig:${w}x${h}:${strength}`;
  if (cache.has(key)) return cache.get(key);
  const c = make(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(w / 2, h * 0.46, h * 0.18, w / 2, h * 0.5, h * 0.86);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.28})`);
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 上下的电影感压边
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, 'rgba(0,0,0,0.34)');
  v.addColorStop(0.18, 'rgba(0,0,0,0)');
  v.addColorStop(0.82, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  cache.set(key, c);
  return c;
}

/** 字幕托底：底部柔和暗场 */
export function scrimSprite(w, h) {
  const key = `scrim:${w}x${h}`;
  if (cache.has(key)) return cache.get(key);
  const c = make(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, h * 0.62, 0, h);
  g.addColorStop(0, 'rgba(2,4,8,0)');
  g.addColorStop(0.55, 'rgba(2,4,8,0.42)');
  g.addColorStop(1, 'rgba(2,4,8,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  cache.set(key, c);
  return c;
}

export function sprite(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}
